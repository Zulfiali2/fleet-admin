// HTTP API under /api. Used by the Vite dev server (vite.config.ts) and by server/index.ts in production.
//
//   GET  /api/state                     full shared state
//   GET  /api/events                    server-sent events: the full state after every change
//   POST /api/trips                     { customer, from, to, driver }        admin: create and assign
//   POST /api/trips/:id/start           { checks: [true, true, true] }        driver
//   POST /api/trips/:id/end                                                   driver (creates a bill)
//   POST /api/trips/:id/expenses        { fuel, toll, receipt?: { type, data(base64) } }   driver
//   POST /api/bills/:no/send                                                  admin
//   POST /api/expenses/:id/approve                                            admin
//   POST /api/sync/:index/retry                                               admin
//   GET  /api/receipts/:expenseId                                             receipt photo
//   POST /api/reset                                                           back to sample data

import { createReadStream } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import * as store from './store.ts';

const MAX_BODY = store.MAX_RECEIPT_BYTES * 1.4 + 64 * 1024; // base64 overhead + fields

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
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

function events(req: IncomingMessage, res: ServerResponse) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-store',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  const push = (s: unknown) => res.write(`data: ${JSON.stringify(s)}\n\n`);
  push(store.getState());
  const unsubscribe = store.subscribe(push);
  const ping = setInterval(() => res.write(': ping\n\n'), 25000);
  req.on('close', () => {
    clearInterval(ping);
    unsubscribe();
  });
}

/** Handles /api/* requests. Returns false for anything else so the caller can serve the app. */
export async function handleApi(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
  const url = new URL(req.url ?? '/', 'http://local');
  if (!url.pathname.startsWith('/api/')) return false;
  const parts = url.pathname.slice(5).split('/').map(decodeURIComponent); // after "/api/"
  const method = req.method ?? 'GET';

  try {
    if (method === 'GET' && parts[0] === 'state') return send(res, 200, store.getState()), true;
    if (method === 'GET' && parts[0] === 'events') return events(req, res), true;

    if (method === 'GET' && parts[0] === 'receipts' && parts[1]) {
      const file = store.receiptFile(parts[1]);
      if (!file) throw new store.ApiError(404, 'No receipt for that expense.');
      res.writeHead(200, { 'Content-Type': file.type, 'Cache-Control': 'private, max-age=3600' });
      createReadStream(file.path).on('error', () => res.destroy()).pipe(res);
      return true;
    }

    if (method === 'POST') {
      const body = await readJson(req);
      const [a, b, c] = parts;
      if (a === 'trips' && !b) return send(res, 201, store.createTrip(body)), true;
      if (a === 'trips' && b && c === 'start') return store.startTrip(b, body.checks), send(res, 200, { ok: true }), true;
      if (a === 'trips' && b && c === 'end') return store.endTrip(b), send(res, 200, { ok: true }), true;
      if (a === 'trips' && b && c === 'expenses') {
        return send(res, 201, store.submitExpenses(b, body as Parameters<typeof store.submitExpenses>[1])), true;
      }
      if (a === 'bills' && b && c === 'send') return store.sendBill(b), send(res, 200, { ok: true }), true;
      if (a === 'expenses' && b && c === 'approve') return store.approveExpense(b), send(res, 200, { ok: true }), true;
      if (a === 'sync' && b && c === 'retry') return store.retrySync(Number(b)), send(res, 200, { ok: true }), true;
      if (a === 'reset') return store.reset(), send(res, 200, { ok: true }), true;
    }

    send(res, 404, { error: 'Not found.' });
  } catch (err) {
    if (err instanceof store.ApiError) send(res, err.status, { error: err.message });
    else {
      console.error('[fleet] API error:', err);
      send(res, 500, { error: 'Something went wrong on the server.' });
    }
  }
  return true;
}
