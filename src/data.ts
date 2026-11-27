// Sample data for the prototype. Replace with API / Odoo calls when wiring up a backend.

export type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'mute';

export const TODAY = Date.parse('2026-11-27');
export const daysTo = (d: string) => Math.round((Date.parse(d) - TODAY) / 864e5);
export const expiryTone = (d: string): Tone => (daysTo(d) <= 45 ? 'warn' : 'mute');

export const HOURS_LIMIT = 9;
export const HOURS_WARN = 8;

export interface Driver {
  name: string;
  vehicle: string;
  licence: string;
  permit: string;
  hours: number;
}

export const DRIVERS: Driver[] = [
  { name: 'Rashid M.', vehicle: 'J 48213', licence: '2027-08-14', permit: '2027-03-02', hours: 3.5 },
  { name: 'Bilal A.', vehicle: 'K 20977', licence: '2026-12-09', permit: '2027-01-20', hours: 8.4 },
  { name: 'Suresh K.', vehicle: 'L 31540', licence: '2028-02-11', permit: '2027-11-30', hours: 6.1 },
  { name: 'Joseph P.', vehicle: 'J 55102', licence: '2027-05-23', permit: '2026-12-18', hours: 9.0 },
  { name: 'Anwar S.', vehicle: 'M 10488', licence: '2028-06-30', permit: '2028-01-05', hours: 2.0 },
  { name: 'Faisal H.', vehicle: 'K 77315', licence: '2027-10-02', permit: '2027-09-14', hours: 7.6 },
  { name: 'Ravi T.', vehicle: 'L 66029', licence: '2026-12-31', permit: '2027-04-11', hours: 5.0 },
  { name: 'Tariq N.', vehicle: 'J 90412', licence: '2028-03-17', permit: '2027-07-27', hours: 8.8 },
];

export type VehicleStatus = 'On trip' | 'Available' | 'Maintenance';

export interface Vehicle {
  plate: string;
  type: string;
  weightClass: string;
  driver: string;
  odometer: number;
  registration: string;
  status: VehicleStatus;
}

const TYPES = ['Tipper 10t', 'Trailer 40ft', 'Flatbed 20t', 'Box truck 3t', 'Tanker 15t'];

export const FLEET: Vehicle[] = Array.from({ length: 80 }, (_, i) => {
  const k = i % 10;
  const status: VehicleStatus = k < 6 ? 'On trip' : k === 8 ? 'Maintenance' : 'Available';
  const registration =
    i % 13 === 0
      ? '2026-12-' + String(4 + (i % 20)).padStart(2, '0')
      : '2027-' + String(1 + (i % 12)).padStart(2, '0') + '-15';
  return {
    plate: ['J', 'K', 'L', 'M'][i % 4] + ' ' + (10000 + ((i * 7919) % 89999)),
    type: TYPES[i % 5],
    weightClass: 'Heavy (2.5t+)',
    driver: status === 'On trip' ? DRIVERS[i % 8].name : '—',
    odometer: 48000 + ((i * 3571) % 260000),
    registration,
    status,
  };
});

export type TripStatus = 'Assigned' | 'Loading' | 'In progress' | 'Completed';

export interface Trip {
  id: string;
  customer: string;
  from: string;
  to: string;
  vehicle: string;
  driver: string;
  km: number;
  status: TripStatus;
  load?: string;
  pickup?: string; // HH:MM
  startedAt?: string; // ISO, set when the driver starts the trip in the app
  endedAt?: string; // ISO, set when the driver ends the trip in the app
}

export const TRIPS: Trip[] = [
  { id: 'TR-1048', customer: 'Demo Cement Co.', from: 'Jebel Ali Port', to: 'Dubai Industrial City', vehicle: 'J 48213', driver: 'Rashid M.', km: 42, status: 'Assigned', load: '18 t cement', pickup: '21:30' },
  { id: 'TR-1047', customer: 'Sample Steel Trading', from: 'Al Quoz', to: 'Mussafah, Abu Dhabi', vehicle: 'K 77315', driver: 'Faisal H.', km: 128, status: 'In progress' },
  { id: 'TR-1046', customer: 'Demo Cement Co.', from: 'Jebel Ali Port', to: 'Al Qusais', vehicle: 'L 31540', driver: 'Suresh K.', km: 51, status: 'Loading' },
  { id: 'TR-1045', customer: 'Northline Builders (demo)', from: 'DIP', to: 'Sharjah Industrial Area', vehicle: 'J 90412', driver: 'Tariq N.', km: 47, status: 'Completed' },
  { id: 'TR-1044', customer: 'Sample Steel Trading', from: 'Jebel Ali Free Zone', to: 'Al Quoz', vehicle: 'K 20977', driver: 'Bilal A.', km: 33, status: 'Completed' },
  { id: 'TR-1043', customer: 'Demo Aggregates LLC', from: 'Hatta Quarry', to: 'Dubai South', vehicle: 'J 55102', driver: 'Joseph P.', km: 136, status: 'Completed' },
];

export type BillStatus = 'Ready' | 'Sent to Odoo' | 'Paid';

export interface Bill {
  no: string;
  trip: string;
  customer: string;
  km: number;
  status: BillStatus;
}

export const BILLS: Bill[] = [
  { no: 'INV-2026-00414', trip: 'TR-1045', customer: 'Northline Builders (demo)', km: 47, status: 'Ready' },
  { no: 'INV-2026-00413', trip: 'TR-1044', customer: 'Sample Steel Trading', km: 33, status: 'Ready' },
  { no: 'INV-2026-00412', trip: 'TR-1043', customer: 'Demo Aggregates LLC', km: 136, status: 'Sent to Odoo' },
  { no: 'INV-2026-00411', trip: 'TR-1039', customer: 'Demo Cement Co.', km: 58, status: 'Paid' },
  { no: 'INV-2026-00410', trip: 'TR-1036', customer: 'Sample Steel Trading', km: 112, status: 'Paid' },
];

export interface SyncEntry {
  time: string;
  record: string;
  direction: string;
  status: string; // 'Success' or 'Failed: <reason>'
}

export const SYNC_LOG: SyncEntry[] = [
  { time: '22:04', record: 'Invoice INV-2026-00412', direction: 'App → Odoo (account.move)', status: 'Success' },
  { time: '21:52', record: 'Payment for INV-2026-00411', direction: 'Odoo → App', status: 'Success' },
  { time: '21:30', record: 'Fuel bill EXP-0388 (K 77315)', direction: 'App → Odoo (vendor bill)', status: 'Failed: Odoo timeout' },
  { time: '21:12', record: 'Customer Demo Aggregates LLC', direction: 'Odoo → App (res.partner)', status: 'Success' },
];

export type ExpenseStatus = 'Pending approval' | 'Approved';

export interface Expense {
  id: string; // EXP-0389 …
  trip: string;
  driver: string;
  vehicle: string;
  fuel: number;
  toll: number;
  receipt?: string; // stored file name, served at /api/receipts/<id>
  status: ExpenseStatus;
  submittedAt: string;
}

/** Everything the admin panel and driver app share, as served by GET /api/state. */
export interface FleetState {
  trips: Trip[];
  bills: Bill[];
  log: SyncEntry[];
  expenses: Expense[];
  hours: Record<string, number>; // driver name → hours driven today, excluding a trip still running
}

/** Hours driven today including the trip currently running, if any. */
export function liveHours(state: Pick<FleetState, 'trips' | 'hours'>, driver: string, now = Date.now()): number {
  const base = state.hours[driver] ?? 0;
  const running = state.trips.find((t) => t.driver === driver && t.status === 'In progress' && t.startedAt);
  return running ? base + Math.max(0, now - Date.parse(running.startedAt!)) / 36e5 : base;
}

export const PLACES = ['Jebel Ali Port', 'Jebel Ali Free Zone', 'Al Quoz', 'DIP', 'Dubai Industrial City', 'Dubai South', 'Al Qusais', 'Sharjah Industrial Area', 'Mussafah, Abu Dhabi', 'Hatta Quarry'];
export const CUSTOMERS = ['Demo Cement Co.', 'Sample Steel Trading', 'Northline Builders (demo)', 'Demo Aggregates LLC'];

export interface Pin {
  plate: string;
  driver: string;
  where: string;
  x: number; // % from left
  y: number; // % from top
  speed: string;
}

export const PINS: Pin[] = [
  { plate: 'J 48213', driver: 'Rashid M.', where: 'E11 near Jebel Ali', x: 14, y: 44, speed: '64 km/h' },
  { plate: 'K 77315', driver: 'Faisal H.', where: 'E11 towards Abu Dhabi', x: 4, y: 40, speed: '78 km/h' },
  { plate: 'L 31540', driver: 'Suresh K.', where: 'Loading at Jebel Ali Port', x: 10, y: 60, speed: 'Stopped' },
  { plate: 'K 20977', driver: 'Bilal A.', where: 'Al Quoz Industrial 3', x: 44, y: 26, speed: '22 km/h' },
  { plate: 'J 90412', driver: 'Tariq N.', where: 'E311 towards Sharjah', x: 70, y: 14, speed: '81 km/h' },
  { plate: 'M 10488', driver: 'Anwar S.', where: 'Dubai Industrial City', x: 52, y: 66, speed: '35 km/h' },
  { plate: 'L 66029', driver: 'Ravi T.', where: 'Truck rest stop, E611', x: 60, y: 50, speed: 'Resting' },
  { plate: 'J 55102', driver: 'Joseph P.', where: 'Depot, Al Quoz', x: 36, y: 34, speed: 'Off duty' },
];

export const RATE_BASE = 150;
export const RATE_PER_KM = 6.5;
export const VAT = 0.05;

export const money = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const tripTone = (s: TripStatus): Tone =>
  s === 'Completed' ? 'ok' : s === 'Assigned' ? 'mute' : s === 'Loading' ? 'warn' : 'info';

export const hoursTone = (h: number): Tone => (h >= HOURS_LIMIT ? 'bad' : h >= HOURS_WARN ? 'warn' : 'ok');
export const hoursStatus = (h: number) => (h >= HOURS_LIMIT ? 'Limit reached' : h >= HOURS_WARN ? 'Near limit' : 'Available');
export const fmtHours = (h: number) => h.toFixed(1) + ' h';
