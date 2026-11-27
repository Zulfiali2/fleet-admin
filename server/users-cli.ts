// Manage sign-in accounts.  Usage: npm run users -- <command>
//
//   list
//   add-manager <username> "<Full name>"        prints a new password
//   add-driver  <username> "<Driver name>"      prints a new 6-digit PIN; name must match the fleet's driver list
//   reset       <username>                      new password / PIN, signs them out everywhere
//   disable     <username>                      blocks sign-in, signs them out everywhere
//   enable      <username>
//   remove-demo                                 deletes the demo accounts created by `npm run dev`
//
// Changes apply to a running server straight away.

import { DRIVERS } from '../src/data.ts';
import { hashSecret, loadUsers, newPassword, newPin, normalizeUsername, saveUsers, type Account } from './auth.ts';

const [cmd, rawUser, name] = process.argv.slice(2);

function fail(msg: string): never {
  console.error(msg);
  process.exit(1);
}

function find(users: Account[], u: string | undefined) {
  if (!u) fail('Give a username.');
  const account = users.find((x) => x.username === normalizeUsername(u));
  if (!account) fail(`No account "${u}". Run "npm run users -- list".`);
  return account;
}

function validUsername(u: string | undefined) {
  if (!u) fail('Give a username.');
  const n = normalizeUsername(u);
  if (!/^[a-z0-9._-]{3,40}$/.test(n)) fail('Usernames are 3–40 characters: letters, digits, dot, dash or underscore.');
  return n;
}

function printSecret(account: Account, secret: string) {
  const label = account.role === 'driver' ? 'PIN' : 'Password';
  console.log(`\n  Username: ${account.username}\n  ${label}:${' '.repeat(9 - label.length)}${secret}\n`);
  console.log(`Give these to ${account.name} privately. They are not shown again.`);
}

const users = loadUsers();

switch (cmd) {
  case 'list': {
    if (!users.length) console.log('No accounts yet.');
    for (const u of users) {
      const flags = [u.active ? '' : 'DISABLED', u.demo ? 'demo' : ''].filter(Boolean).join(', ');
      console.log(`${u.username.padEnd(16)} ${u.role.padEnd(8)} ${u.name}${flags ? `  (${flags})` : ''}`);
    }
    break;
  }

  case 'add-manager':
  case 'add-driver': {
    const role = cmd === 'add-manager' ? 'manager' : 'driver';
    const username = validUsername(rawUser);
    if (!name?.trim()) fail(`Give the person's name in quotes, e.g. npm run users -- ${cmd} ${username} "Sara K."`);
    if (users.some((u) => u.username === username)) fail(`"${username}" is already taken.`);
    if (role === 'driver' && !DRIVERS.some((d) => d.name === name)) {
      fail(`"${name}" is not in the driver list. Known drivers: ${DRIVERS.map((d) => d.name).join(', ')}`);
    }
    if (role === 'driver' && users.some((u) => u.driver === name && u.active)) fail(`${name} already has an account.`);
    const secret = role === 'driver' ? newPin() : newPassword();
    const account: Account = {
      username, name: name.trim(), role, ...(role === 'driver' ? { driver: name } : {}),
      ...(await hashSecret(secret)), version: 1, active: true,
    };
    saveUsers([...users, account]);
    printSecret(account, secret);
    break;
  }

  case 'reset': {
    const account = find(users, rawUser);
    const secret = account.role === 'driver' ? newPin() : newPassword();
    Object.assign(account, await hashSecret(secret), { version: account.version + 1, demo: false });
    saveUsers(users);
    printSecret(account, secret);
    break;
  }

  case 'disable':
  case 'enable': {
    const account = find(users, rawUser);
    account.active = cmd === 'enable';
    if (cmd === 'disable') account.version++;
    saveUsers(users);
    console.log(`${account.username} ${cmd}d.`);
    break;
  }

  case 'remove-demo': {
    const kept = users.filter((u) => !u.demo);
    saveUsers(kept);
    console.log(`Removed ${users.length - kept.length} demo account(s).`);
    break;
  }

  default:
    console.log(`Usage: npm run users -- <command>

  list
  add-manager <username> "<Full name>"
  add-driver  <username> "<Driver name>"
  reset       <username>
  disable     <username>
  enable      <username>
  remove-demo`);
}
