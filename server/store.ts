// Shared state for the admin panel and the driver app.
// Kept in memory, saved to server/data/db.json after every change, and pushed to
// every connected screen through subscribe().

import { mkdirSync, readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BILLS, CUSTOMERS, DRIVERS, HOURS_LIMIT, PLACES, SYNC_LOG, TRIPS,
  liveHours, type Expense, type FleetState, type Trip,
} from '../src/data.ts';

export const DATA_DIR = process.env.FLEET_DATA_DIR ?? join(dirname(fileURLToPath(import.meta.url)), 'data');
export const RECEIPT_DIR = join(DATA_DIR, 'receipts');
const DB_FILE = join(DATA_DIR, 'db.json');

interface DB extends FleetState {
  seq: { trip: number; bill: number; expense: number };
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function seed(): DB {
  return {
    trips: structuredClone(TRIPS),
    bills: structuredClone(BILLS),
    log: structuredClone(SYNC_LOG),
    expenses: [],
    hours: Object.fromEntries(DRIVERS.map((d) => [d.name, d.hours])),
    seq: { trip: 1049, bill: 415, expense: 389 },
  };
}

function load(): DB {
  mkdirSync(RECEIPT_DIR, { recursive: true });
  if (!existsSync(DB_FILE)) return seed();
  try {
    return JSON.parse(readFileSync(DB_FILE, 'utf8')) as DB;
  } catch (err) {
    console.error(`[fleet] Could not read ${DB_FILE}, starting from sample data:`, err);
    return seed();
  }
}

let db = load();
const listeners = new Set<(s: FleetState) => void>();

export function getState(): FleetState {
  const { seq: _seq, ...state } = db;
  return state;
}

export function subscribe(fn: (s: FleetState) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function commit() {
  const tmp = DB_FILE + '.tmp';
  writeFileSync(tmp, JSON.stringify(db, null, 2));
  renameSync(tmp, DB_FILE);
  const state = getState();
  listeners.forEach((fn) => fn(state));
}

const dubaiTime = () =>
  new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Dubai', hour: '2-digit', minute: '2-digit' });

const findTrip = (id: string) => {
  const trip = db.trips.find((t) => t.id === id);
  if (!trip) throw new ApiError(404, `Trip ${id} not found.`);
  return trip;
};

// ---------- admin actions ----------

export function createTrip(input: { customer?: unknown; from?: unknown; to?: unknown; driver?: unknown }): Trip {
  const { customer, from, to, driver: name } = input;
  if (typeof customer !== 'string' || !CUSTOMERS.includes(customer)) throw new ApiError(400, 'Unknown customer.');
  if (typeof from !== 'string' || !PLACES.includes(from)) throw new ApiError(400, 'Unknown pickup.');
  if (typeof to !== 'string' || !PLACES.includes(to)) throw new ApiError(400, 'Unknown drop-off.');
  if (from === to) throw new ApiError(400, 'Pickup and drop-off must differ.');
  const driver = DRIVERS.find((d) => d.name === name);
  if (!driver) throw new ApiError(400, 'Unknown driver.');
  if (liveHours(db, driver.name) >= HOURS_LIMIT) {
    throw new ApiError(409, `${driver.name} has reached the 9-hour driving limit today.`);
  }

  const trip: Trip = {
    id: `TR-${db.seq.trip++}`,
    customer, from, to,
    vehicle: driver.vehicle,
    driver: driver.name,
    km: 25 + ((from.length * 7 + to.length * 3) % 90), // placeholder until routing is wired up
    status: 'Assigned',
  };
  db.trips.unshift(trip);
  commit();
  return trip;
}

export function sendBill(no: string) {
  const bill = db.bills.find((b) => b.no === no);
  if (!bill) throw new ApiError(404, `Bill ${no} not found.`);
  if (bill.status !== 'Ready') throw new ApiError(409, `Bill ${no} has already been sent.`);
  bill.status = 'Sent to Odoo';
  db.log.unshift({ time: dubaiTime(), record: `Invoice ${no}`, direction: 'App → Odoo (account.move)', status: 'Success' });
  commit();
}

export function approveExpense(id: string) {
  const exp = db.expenses.find((e) => e.id === id);
  if (!exp) throw new ApiError(404, `Expense ${id} not found.`);
  if (exp.status !== 'Pending approval') throw new ApiError(409, `Expense ${id} is already approved.`);
  exp.status = 'Approved';
  db.log.unshift({ time: dubaiTime(), record: `Trip expenses ${id} (${exp.vehicle})`, direction: 'App → Odoo (vendor bill)', status: 'Success' });
  commit();
}

export function retrySync(index: number) {
  const entry = db.log[index];
  if (!entry) throw new ApiError(404, 'Sync entry not found.');
  if (!entry.status.startsWith('Failed')) throw new ApiError(409, 'That record already synced.');
  entry.status = 'Success';
  entry.time = dubaiTime();
  commit();
}

// ---------- driver actions ----------

export function startTrip(id: string, checks: unknown) {
  const trip = findTrip(id);
  if (trip.status !== 'Assigned' && trip.status !== 'Loading') throw new ApiError(409, `Trip ${id} is ${trip.status.toLowerCase()}.`);
  if (!Array.isArray(checks) || checks.length !== 3 || !checks.every((c) => c === true)) {
    throw new ApiError(400, 'All pre-start checks must be ticked.');
  }
  if (db.trips.some((t) => t.driver === trip.driver && t.status === 'In progress')) {
    throw new ApiError(409, `${trip.driver} already has a trip in progress.`);
  }
  if (liveHours(db, trip.driver) >= HOURS_LIMIT) {
    throw new ApiError(409, 'You have reached the 9-hour driving limit today. Rest before starting.');
  }
  trip.status = 'In progress';
  trip.startedAt = new Date().toISOString();
  commit();
}

export function endTrip(id: string) {
  const trip = findTrip(id);
  if (trip.status !== 'In progress') throw new ApiError(409, `Trip ${id} is not in progress.`);
  db.hours[trip.driver] = liveHours(db, trip.driver); // bank the time driven before marking it ended
  trip.status = 'Completed';
  trip.endedAt = new Date().toISOString();
  // A bill is created when a trip is completed; the manager approves it on the Billing screen.
  db.bills.unshift({ no: `INV-2026-${String(db.seq.bill++).padStart(5, '0')}`, trip: trip.id, customer: trip.customer, km: trip.km, status: 'Ready' });
  commit();
}

const RECEIPT_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic' };
export const MAX_RECEIPT_BYTES = 8 * 1024 * 1024;

export function submitExpenses(
  id: string,
  input: { fuel?: unknown; toll?: unknown; receipt?: { type?: unknown; data?: unknown } | null },
): Expense {
  const trip = findTrip(id);
  if (trip.status !== 'Completed') throw new ApiError(409, 'Expenses can be submitted once the trip is completed.');
  if (db.expenses.some((e) => e.trip === id)) throw new ApiError(409, 'Expenses for this trip were already submitted.');

  const amount = (v: unknown, label: string) => {
    const n = typeof v === 'number' ? v : Number(String(v ?? '').replace(',', '.'));
    if (!Number.isFinite(n) || n < 0 || n > 100000) throw new ApiError(400, `${label} must be a number of AED.`);
    return Math.round(n * 100) / 100;
  };
  const fuel = amount(input.fuel, 'Fuel');
  const toll = amount(input.toll, 'Tolls');

  const expId = `EXP-${String(db.seq.expense).padStart(4, '0')}`;
  let receipt: string | undefined;
  if (input.receipt) {
    const ext = RECEIPT_TYPES[String(input.receipt.type)];
    if (!ext || typeof input.receipt.data !== 'string') throw new ApiError(400, 'Receipt must be a JPEG, PNG, WebP or HEIC photo.');
    const bytes = Buffer.from(input.receipt.data, 'base64');
    if (bytes.length === 0 || bytes.length > MAX_RECEIPT_BYTES) throw new ApiError(400, 'Receipt photo must be under 8 MB.');
    receipt = `${expId}.${ext}`;
    writeFileSync(join(RECEIPT_DIR, receipt), bytes);
  }

  db.seq.expense++;
  const exp: Expense = {
    id: expId, trip: id, driver: trip.driver, vehicle: trip.vehicle,
    fuel, toll, receipt, status: 'Pending approval', submittedAt: new Date().toISOString(),
  };
  db.expenses.unshift(exp);
  commit();
  return exp;
}

export function receiptFile(expenseId: string): { path: string; type: string } | null {
  const exp = db.expenses.find((e) => e.id === expenseId);
  if (!exp?.receipt) return null;
  const ext = exp.receipt.split('.').pop()!;
  const type = Object.entries(RECEIPT_TYPES).find(([, e]) => e === ext)?.[0] ?? 'application/octet-stream';
  return { path: join(RECEIPT_DIR, exp.receipt), type };
}

/** Back to the sample data (used by POST /api/reset during demos). */
export function reset() {
  db = seed();
  commit();
}
