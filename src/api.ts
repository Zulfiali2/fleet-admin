import { useCallback, useEffect, useState } from 'react';
import type { FleetState } from './data';

export class RequestError extends Error {}

/** Fired when the server says the session is gone; the app then shows the sign-in screen. */
export const AUTH_LOST = 'fleet:auth-lost';
const authLost = () => window.dispatchEvent(new Event(AUTH_LOST));

async function post<T = unknown>(path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body ?? {}),
    });
  } catch {
    throw new RequestError('No connection to the server. Check your signal and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== 'login') authLost();
  if (!res.ok) throw new RequestError(data.error ?? `Request failed (${res.status}).`);
  return data as T;
}

const enc = encodeURIComponent;

function toBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = () => reject(new RequestError('Could not read the receipt photo.'));
    r.readAsDataURL(file);
  });
}

export interface SessionUser {
  username: string;
  name: string;
  role: 'manager' | 'driver';
  driver?: string;
}

export interface SessionInfo {
  user: SessionUser | null;
  demo: boolean;
}

export async function fetchSession(): Promise<SessionInfo> {
  const res = await fetch('/api/session', { cache: 'no-store' });
  if (!res.ok) throw new RequestError('Cannot reach the server.');
  return res.json();
}

export const api = {
  login: (username: string, password: string) => post<{ user: SessionUser }>('login', { username, password }),
  logout: () => post('logout'),
  createTrip: (t: { customer: string; from: string; to: string; driver: string }) => post('trips', t),
  startTrip: (id: string, checks: boolean[]) => post(`trips/${enc(id)}/start`, { checks }),
  endTrip: (id: string) => post(`trips/${enc(id)}/end`),
  submitExpenses: async (id: string, fuel: string, toll: string, receipt: File | null) =>
    post(`trips/${enc(id)}/expenses`, {
      fuel, toll,
      receipt: receipt ? { type: receipt.type, data: await toBase64(receipt) } : null,
    }),
  sendBill: (no: string) => post(`bills/${enc(no)}/send`),
  approveExpense: (id: string) => post(`expenses/${enc(id)}/approve`),
  retrySync: (index: number) => post(`sync/${index}/retry`),
  receiptUrl: (expenseId: string) => `/api/receipts/${enc(expenseId)}`,
};

export type Connection = 'connecting' | 'live' | 'offline';

/**
 * Shared state from the server, kept up to date over server-sent events.
 * `now` ticks every `tickMs` so running-trip timers and driving hours stay current.
 */
export function useFleet(tickMs = 30000) {
  const [state, setState] = useState<FleetState | null>(null);
  const [connection, setConnection] = useState<Connection>('connecting');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const es = new EventSource('/api/events'); // reconnects on its own after a drop
    es.onmessage = (e) => {
      setState(JSON.parse(e.data));
      setConnection('live');
    };
    es.onerror = () => {
      setConnection('offline');
      // The stream also drops when the session ends: check, and go back to sign-in if so.
      fetchSession().then((s) => !s.user && (es.close(), authLost()), () => {});
    };
    return () => es.close();
  }, []);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), tickMs);
    return () => clearInterval(t);
  }, [tickMs]);

  return { state, connection, now };
}

/** Runs an API action, tracking whether it's in flight and its error message. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
      return false;
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, error, run, clearError: () => setError(null) };
}
