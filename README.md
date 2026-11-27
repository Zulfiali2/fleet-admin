# Fleet & Transport — admin panel and driver app

Prototype of a fleet management system for a Dubai transport company: an admin web panel for operations managers and a mobile app for drivers, sharing one small backend. Uses sample data.

## Run it

Needs Node.js 22.18 or newer (the server runs TypeScript directly).

```bash
npm install
npm run dev
```

- Admin panel: http://localhost:5173
- Driver app: http://localhost:5173/#/driver (or "Open driver app →" in the sidebar)

The dev server also listens on your network address, so you can open the driver app on a phone on the same Wi‑Fi (Vite prints the URL).

For production:

```bash
npm run build
npm start          # serves app + API on PORT (default 8787)
```

## How the two apps connect

```
 Admin panel ──┐                         ┌── Driver app
               ├── /api (server/api.ts) ─┤
 live updates ◄┘   state in server/data  └► live updates
```

- `server/store.ts` holds the shared state and the business rules, and saves to `server/data/db.json` after every change. Receipt photos go to `server/data/receipts/`. Delete `server/data/` (or `POST /api/reset`) to go back to the sample data.
- Every screen subscribes to `GET /api/events` (server-sent events) and re-renders when anything changes, so there's no refresh needed on either side.
- In development the API runs inside the Vite dev server (see `vite.config.ts`); in production `server/index.ts` serves both.

### The trip flow

1. **Admin → Trips & dispatch:** create a trip and assign a driver. The server refuses drivers at the 9-hour limit.
2. **Driver app:** the trip appears. The driver ticks the three pre-start checks and taps **Start trip**. Admin sees *In progress*; the driver's hours start counting.
3. **Driver app:** **End trip at drop-off.** Admin sees *Completed*, and a bill is created on **Billing** with status *Ready*. The driving time is added to the driver's hours.
4. **Driver app:** enter fuel and tolls, optionally attach a receipt photo, and submit. Admin sees the claim under **Billing → Driver expenses**, and an alert on the Dashboard.
5. **Admin:** approve the claim (and send the bill). Both are logged on **Odoo sync**, and the driver app shows the claim as approved.

The driver app asks "Who's driving?" the first time; that stands in for real sign-in.

## Not real yet

- No authentication: anyone who can reach the server can use the API.
- Odoo sync is simulated (log entries only).
- The live map is a drawing with fixed sample positions, not GPS from the app.
- Trip distance is a placeholder number until routing is wired up.
- Fleet list, KPI tiles and most counts are sample data.

## Code map

| Path | What |
| --- | --- |
| `src/App.tsx`, `src/screens/` | Admin panel |
| `src/driver/` | Driver app |
| `src/api.ts` | `useFleet()` live state hook and API calls |
| `src/data.ts` | Types, sample data, shared rules (rates, 9-hour limit) |
| `src/components/ui.tsx` | Badge, Card, Stat, DataTable |
| `server/` | API, store, production server |
