// Accounts and sign-in sessions.
//
// - Accounts live in server/data/users.json. Manage them with `npm run users` (server/users-cli.ts);
//   the server re-reads the file when it changes, so new accounts, resets and disabling apply at once.
// - Passwords and PINs are stored as scrypt hashes.
// - A session is a random token in an HttpOnly cookie. Only its SHA-256 is stored (sessions.json),
//   so a copy of the data folder can't be used to sign in.
// - Resetting a password or disabling an account bumps `version`, which ends that user's sessions.

import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual, randomInt } from 'node:crypto';
import { existsSync, readFileSync, renameSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { DATA_DIR } from './store.ts';
import { DRIVERS } from '../src/data.ts';

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export type Role = 'manager' | 'driver';

export interface Account {
  username: string;
  name: string;
  role: Role;
  driver?: string; // for drivers: their name in the fleet data (src/data.ts DRIVERS)
  hash: string; // hex
  salt: string; // hex
  version: number;
  active: boolean;
  demo?: boolean; // created by the dev server; refused in production unless FLEET_ALLOW_DEMO=1
}

/** What the browser is told about the signed-in user. */
export interface SessionUser {
  username: string;
  name: string;
  role: Role;
  driver?: string;
}

const USERS_FILE = join(DATA_DIR, 'users.json');
const SESSIONS_FILE = join(DATA_DIR, 'sessions.json');
export const COOKIE = 'fleet_session';
const TTL: Record<Role, number> = { manager: 12 * 3600e3, driver: 30 * 24 * 3600e3 };

// ---------- accounts ----------

let usersCache: { mtime: number; users: Account[] } | null = null;

export function loadUsers(): Account[] {
  if (!existsSync(USERS_FILE)) return [];
  const mtime = statSync(USERS_FILE).mtimeMs;
  if (usersCache?.mtime !== mtime) {
    usersCache = { mtime, users: JSON.parse(readFileSync(USERS_FILE, 'utf8')).users ?? [] };
  }
  return usersCache.users;
}

export function saveUsers(users: Account[]) {
  mkdirSync(DATA_DIR, { recursive: true });
  const tmp = USERS_FILE + '.tmp';
  writeFileSync(tmp, JSON.stringify({ users }, null, 2), { mode: 0o600 });
  renameSync(tmp, USERS_FILE);
  usersCache = null;
}

export const normalizeUsername = (u: string) => u.trim().toLowerCase();

export async function hashSecret(secret: string) {
  const salt = randomBytes(16);
  return { salt: salt.toString('hex'), hash: (await scrypt(secret, salt, 64)).toString('hex') };
}

async function checkSecret(account: Account, secret: string) {
  const actual = await scrypt(secret, Buffer.from(account.salt, 'hex'), 64);
  return timingSafeEqual(actual, Buffer.from(account.hash, 'hex'));
}

export const newPassword = () => randomBytes(12).toString('base64url'); // 16 chars
export const newPin = () => String(randomInt(0, 1e6)).padStart(6, '0');

/** Demo accounts for `npm run dev` when no accounts exist yet. */
export async function ensureDemoUsers() {
  if (loadUsers().length) return;
  const { hash: mHash, salt: mSalt } = await hashSecret('fleet-demo');
  const users: Account[] = [
    { username: 'manager', name: 'Operations Manager', role: 'manager', hash: mHash, salt: mSalt, version: 1, active: true, demo: true },
  ];
  for (const d of DRIVERS) {
    const { hash, salt } = await hashSecret('1234');
    users.push({
      username: d.name.split(' ')[0].toLowerCase(), name: d.name, role: 'driver', driver: d.name,
      hash, salt, version: 1, active: true, demo: true,
    });
  }
  saveUsers(users);
  console.log('[fleet] Created demo accounts: manager / fleet-demo, drivers rashid, bilal, … / PIN 1234');
}

let demoAllowed = process.env.FLEET_ALLOW_DEMO === '1';
/** Called by the dev server so demo accounts work there. */
export function allowDemoAccounts() {
  demoAllowed = true;
}
export const demoMode = () => demoAllowed && loadUsers().some((u) => u.demo && u.active);

// ---------- sessions ----------

interface Session { username: string; version: number; expires: number }

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

function loadSessions(): Map<string, Session> {
  try {
    const raw = JSON.parse(readFileSync(SESSIONS_FILE, 'utf8')) as Record<string, Session>;
    const now = Date.now();
    return new Map(Object.entries(raw).filter(([, s]) => s.expires > now));
  } catch {
    return new Map();
  }
}

const sessions = loadSessions();

function saveSessions() {
  mkdirSync(DATA_DIR, { recursive: true });
  const tmp = SESSIONS_FILE + '.tmp';
  writeFileSync(tmp, JSON.stringify(Object.fromEntries(sessions)), { mode: 0o600 });
  renameSync(tmp, SESSIONS_FILE);
}

const toUser = (a: Account): SessionUser => ({ username: a.username, name: a.name, role: a.role, ...(a.driver ? { driver: a.driver } : {}) });

function parseCookies(req: IncomingMessage): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

export function sessionToken(req: IncomingMessage): string | null {
  return parseCookies(req)[COOKIE] ?? null;
}

/** The signed-in user for a request, or null. Re-checks the account on every call. */
export function userForToken(token: string | null): SessionUser | null {
  if (!token) return null;
  const key = sha256(token);
  const s = sessions.get(key);
  if (!s) return null;
  const account = loadUsers().find((u) => u.username === s.username);
  const valid = s.expires > Date.now() && account?.active && account.version === s.version && (!account.demo || demoAllowed);
  if (!valid || !account) {
    sessions.delete(key);
    saveSessions();
    return null;
  }
  return toUser(account);
}

const secureCookies = (req: IncomingMessage) =>
  process.env.FLEET_SECURE_COOKIES === '1' ||
  req.headers['x-forwarded-proto'] === 'https' ||
  Boolean((req.socket as { encrypted?: boolean }).encrypted);

function setCookie(req: IncomingMessage, res: ServerResponse, value: string, maxAgeMs: number) {
  const parts = [`${COOKIE}=${encodeURIComponent(value)}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${Math.floor(maxAgeMs / 1000)}`];
  if (secureCookies(req)) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

// ---------- sign in / out ----------

// Lock an account (per username + address) for 15 minutes after 5 wrong attempts.
const failures = new Map<string, { count: number; until: number }>();
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60e3;

export class AuthError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function signIn(req: IncomingMessage, res: ServerResponse, username: unknown, secret: unknown): Promise<SessionUser> {
  if (typeof username !== 'string' || typeof secret !== 'string' || !username.trim() || !secret) {
    throw new AuthError(400, 'Enter your username and password.');
  }
  const uname = normalizeUsername(username);
  const key = `${uname}|${req.socket.remoteAddress ?? ''}`;
  const f = failures.get(key);
  if (f && f.until > Date.now()) throw new AuthError(429, 'Too many attempts. Try again in 15 minutes or ask your manager.');

  const account = loadUsers().find((u) => u.username === uname);
  // Hash even for unknown users so response time doesn't reveal which usernames exist.
  const ok = account ? await checkSecret(account, secret) : (await hashSecret(secret), false);
  const usable = ok && account!.active && (!account!.demo || demoAllowed);

  if (!usable || !account) {
    const lockExpired = f !== undefined && f.until !== 0 && f.until <= Date.now();
    const count = (f && !lockExpired ? f.count : 0) + 1;
    failures.set(key, { count, until: count >= MAX_FAILS ? Date.now() + LOCK_MS : 0 });
    throw new AuthError(401, ok && account && !account.active ? 'This account is disabled. Ask your manager.' : 'Wrong username or password.');
  }
  failures.delete(key);

  const token = randomBytes(32).toString('base64url');
  const ttl = TTL[account.role];
  sessions.set(sha256(token), { username: account.username, version: account.version, expires: Date.now() + ttl });
  saveSessions();
  setCookie(req, res, token, ttl);
  return toUser(account);
}

export function signOut(req: IncomingMessage, res: ServerResponse) {
  const token = sessionToken(req);
  if (token && sessions.delete(sha256(token))) saveSessions();
  setCookie(req, res, '', 0);
}
