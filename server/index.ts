// Production server: serves the built app from dist/ and the API under /api.
// Run `npm run build` first, then `npm start`. PORT defaults to 8787.

import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleApi } from './api.ts';
import { demoMode, loadUsers } from './auth.ts';

const DIST = resolve(fileURLToPath(new URL('../dist', import.meta.url)));
const PORT = Number(process.env.PORT ?? 8787);
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json',
};

if (!existsSync(join(DIST, 'index.html'))) {
  console.error('[fleet] dist/ not found. Run `npm run build` first.');
  process.exit(1);
}

const accounts = loadUsers();
if (!accounts.some((u) => u.role === 'manager' && u.active && (!u.demo || demoMode()))) {
  console.warn('[fleet] No manager account can sign in yet. Create one:\n        npm run users -- add-manager <username> "<Full name>"');
}
if (accounts.some((u) => u.demo)) {
  console.warn(demoMode()
    ? '[fleet] WARNING: demo accounts with known passwords are enabled (FLEET_ALLOW_DEMO=1).'
    : '[fleet] Demo accounts exist but are blocked in production. Remove them: npm run users -- remove-demo');
}

createServer(async (req, res) => {
  if (await handleApi(req, res)) return;

  const pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://local').pathname);
  let file = normalize(join(DIST, pathname));
  if (!file.startsWith(DIST) || !existsSync(file) || statSync(file).isDirectory()) file = join(DIST, 'index.html');

  const isAsset = file.includes(`${join(DIST, 'assets')}`);
  res.writeHead(200, {
    'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
    'Cache-Control': isAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
  });
  createReadStream(file).pipe(res);
}).listen(PORT, () => console.log(`[fleet] Admin panel: http://localhost:${PORT}  ·  Driver app: http://localhost:${PORT}/#/driver`));
