// HTTP API under /api. Used by the Vite dev server (vite.config.ts) and by server/index.ts in production.
//
// Every route except session/login needs a signed-in user. Managers see and do everything;
// drivers only see their own trips, hours and expense claims, and can only act on their own trips.
//
//   GET  /api/session                   { user | null, demo }           anyone
//   POST /api/login                     { username, password }           anyone
//   POST /api/logout                                                     anyone
//   GET  /api/state                     shared state (filtered for drivers)
//   GET  /api/events                    server-sent events: the state after every change
//   POST /api/trips                     { customer, from, to, driver }   manager
//   POST /api/trips/:id/start           { checks: [true, true, true] }   the trip's driver
//   POST /api/trips/:id/end                                              the trip's driver
//   POST /api/trips/:id/expenses        { fuel, toll, receipt? }         the trip's driver
//   POST /api/bills/:no/send                                             manager
//   POST /api/expenses/:id/approve                                       manager
//   POST /api/sync/:index/retry                                          manager
//   GET  /api/receipts/:expenseId                                        manager, or the claim's driver
//   POST /api/reset                                                      manager (back to sample data)

import { createReadStream } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import * as store from './store.ts';
import * as auth from './auth.ts';
import type { FleetState } from '../src/data.ts';

const MAX_BODY = store.MAX_RECEIPT_BYTES * 1.4 + 64 * 1024; // base64 overhead + fields

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  // Every POST must say it's JSON. A cross-site form can't send that, and a cross-site fetch
  // that does needs a CORS preflight this server never grants; with SameSite cookies, that blocks CSRF.
  if (!(req.headers['content-type'] ?? '').startsWith('application/json')) {
    throw new store.ApiError(415, 'Body must be JSON.');
  }
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new store.ApiError(413, 'Request too large.');
    chunks.push(chunk);
  }
  if (!size) return {};
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    throw new store.ApiError(400, 'Body must be JSON.');
  }
}

/** What a user may see: everything for managers, only their own work for drivers. */
function viewFor(user: auth.SessionUser, state: FleetState): FleetState {
  if (user.role === 'manager') return state;
  const me = user.driver ?? '';
  return {
    trips: state.trips.filter((t) => t.driver === me),
    expenses: state.expenses.filter((e) => e.driver === me),
    hours: { [me]: state.hours[me] ?? 0 },
    bills: [],
    log: [],
  };
}

// Open event streams per session token, so signing out (or an expired session) closes them.
const streams = new Map<string, Set<ServerResponse>>();

function closeStreams(token: string | null) {
  if (!token) return;
  streams.get(token)?.forEach((r) => r.end());
  streams.delete(token);
}

function events(res: ServerResponse, token: string, user: auth.SessionUser) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-store',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  const set = streams.get(token) ?? new Set();
  streams.set(token, set.add(res));

  const stillSignedIn = () => {
    if (auth.userForToken(token)) return true;
    res.end();
    return false;
  };
  const push = (s: FleetState) => {
    if (stillSignedIn()) res.write(`data: ${JSON.stringify(viewFor(user, s))}\n\n`);
  };
  push(store.getState());
  const unsubscribe = store.subscribe(push);
  const ping = setInterval(() => stillSignedIn() && res.write(': ping\n\n'), 25000);
  res.on('close', () => {
    clearInterval(ping);
    unsubscribe();
    set.delete(res);
  });
}

const forbidden = () => new store.ApiError(403, 'You do not have access to that.');

function requireManager(user: auth.SessionUser) {
  if (user.role !== 'manager') throw forbidden();
}

/** Drivers may only act on their own trips. Managers can't act as a driver. */
function requireTripDriver(user: auth.SessionUser, tripId: string) {
  const trip = store.getState().trips.find((t) => t.id === tripId);
  if (user.role !== 'driver' || !trip || trip.driver !== user.driver) throw forbidden();
}

/** Handles /api/* requests. Returns false for anything else so the caller can serve the app. */
export async function handleApi(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
  const url = new URL(req.url ?? '/', 'http://local');
  if (!url.pathname.startsWith('/api/')) return false;
  const parts = url.pathname.slice(5).split('/').map(decodeURIComponent); // after "/api/"
  const method = req.method ?? 'GET';
  const [a, b, c] = parts;

  try {
    const token = auth.sessionToken(req);

    // ---- no sign-in needed ----
    if (method === 'GET' && a === 'session') {
      return send(res, 200, { user: auth.userForToken(token), demo: auth.demoMode() }), true;
    }
    if (method === 'POST' && a === 'login') {
      const body = await readJson(req);
      const user = await auth.signIn(req, res, body.username, body.password);
      return send(res, 200, { user }), true;
    }
    if (method === 'POST' && a === 'logout') {
      closeStreams(token);
      auth.signOut(req, res);
      return send(res, 200, { ok: true }), true;
    }

    // ---- signed in ----
    const user = auth.userForToken(token);
    if (!user || !token) throw new store.ApiError(401, 'Please sign in.');

    if (method === 'GET' && a === 'state') return send(res, 200, viewFor(user, store.getState())), true;
    if (method === 'GET' && a === 'events') return events(res, token, user), true;

    if (method === 'GET' && a === 'receipts' && b) {
      const claim = store.getState().expenses.find((e) => e.id === b);
      if (user.role !== 'manager' && claim?.driver !== user.driver) throw forbidden();
      const file = store.receiptFile(b);
      if (!file) throw new store.ApiError(404, 'No receipt for that expense.');
      res.writeHead(200, { 'Content-Type': file.type, 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' });
      createReadStream(file.path).on('error', () => res.destroy()).pipe(res);
      return true;
    }

    if (method === 'POST') {
      const body = await readJson(req);
      if (a === 'trips' && !b) return requireManager(user), send(res, 201, store.createTrip(body)), true;
      if (a === 'trips' && b && c === 'start') return requireTripDriver(user, b), store.startTrip(b, body.checks), send(res, 200, { ok: true }), true;
      if (a === 'trips' && b && c === 'end') return requireTripDriver(user, b), store.endTrip(b), send(res, 200, { ok: true }), true;
      if (a === 'trips' && b && c === 'expenses') {
        requireTripDriver(user, b);
        return send(res, 201, store.submitExpenses(b, body as Parameters<typeof store.submitExpenses>[1])), true;
      }
      if (a === 'bills' && b && c === 'send') return requireManager(user), store.sendBill(b), send(res, 200, { ok: true }), true;
      if (a === 'expenses' && b && c === 'approve') return requireManager(user), store.approveExpense(b), send(res, 200, { ok: true }), true;
      if (a === 'sync' && b && c === 'retry') return requireManager(user), store.retrySync(Number(b)), send(res, 200, { ok: true }), true;
      if (a === 'reset') return requireManager(user), store.reset(), send(res, 200, { ok: true }), true;
    }

    send(res, 404, { error: 'Not found.' });
  } catch (err) {
    if (err instanceof store.ApiError || err instanceof auth.AuthError) send(res, err.status, { error: err.message });
    else {
      console.error('[fleet] API error:', err);
      send(res, 500, { error: 'Something went wrong on the server.' });
    }
  }
  return true;
}
