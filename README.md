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

The first `npm run dev` creates **demo accounts** (development only, blocked in production):

| Who | Username | Password / PIN |
| --- | --- | --- |
| Manager | `manager` | `fleet-demo` |
| Drivers | `rashid`, `bilal`, `suresh`, `joseph`, `anwar`, `faisal`, `ravi`, `tariq` | `1234` |

The dev server also listens on your network address, so you can open the driver app on a phone on the same Wi‑Fi (Vite prints the URL).

For production:

```bash
npm run build
npm run users -- remove-demo                       # if you ran npm run dev on this machine
npm run users -- add-manager sara "Sara K."        # prints a password once
npm start                                          # serves app + API on PORT (default 8787)
```

Put it behind HTTPS (a reverse proxy that sets `X-Forwarded-Proto: https`, or set `FLEET_SECURE_COOKIES=1`) so the sign-in cookie is only sent over HTTPS.

## Accounts and sign-in

- **Managers** sign in to the admin panel with a username and password. **Drivers** sign in to the driver app with a username and 6-digit PIN.
- Manage accounts with `npm run users -- <command>`; changes apply to a running server straight away:

  | Command | What it does |
  | --- | --- |
  | `list` | All accounts |
  | `add-manager <username> "<Full name>"` | New manager; prints a password once |
  | `add-driver <username> "<Driver name>"` | New driver; the name must match the fleet's driver list; prints a PIN once |
  | `reset <username>` | New password / PIN; signs them out everywhere |
  | `disable <username>` / `enable <username>` | Block or allow sign-in; disabling signs them out everywhere |
  | `remove-demo` | Delete the demo accounts |

- **What each role can do** (enforced by the server, not just hidden in the UI):
  - Managers: everything in the admin panel. They can't start, end or claim expenses on a driver's trip.
  - Drivers: only their own trips, hours and expense claims; they can't see bills, the sync log, other drivers or other drivers' receipts.
- Sessions last 12 hours for managers and 30 days for drivers. Five wrong attempts lock that username for 15 minutes.
- Passwords and PINs are stored as scrypt hashes; sessions as SHA-256 of a random token in an HttpOnly, SameSite=Lax cookie. The API only accepts JSON POSTs, which blocks cross-site form attacks.

## How the two apps connect

```
 Admin panel ──┐                         ┌── Driver app
               ├── /api (server/api.ts) ─┤
 live updates ◄┘   state in server/data  └► live updates
```

- `server/auth.ts` handles accounts and sessions; `server/api.ts` checks who is asking on every request.
- `server/store.ts` holds the shared state and the business rules, and saves to `server/data/db.json` after every change. Receipt photos go to `server/data/receipts/`. Delete `server/data/` (or `POST /api/reset`) to go back to the sample data.
- Every screen subscribes to `GET /api/events` (server-sent events) and re-renders when anything changes, so there's no refresh needed on either side.
- In development the API runs inside the Vite dev server (see `vite.config.ts`); in production `server/index.ts` serves both.

### The trip flow

1. **Admin → Trips & dispatch:** create a trip and assign a driver. The server refuses drivers at the 9-hour limit.
2. **Driver app:** the trip appears. The driver ticks the three pre-start checks and taps **Start trip**. Admin sees *In progress*; the driver's hours start counting.
3. **Driver app:** **End trip at drop-off.** Admin sees *Completed*, and a bill is created on **Billing** with status *Ready*. The driving time is added to the driver's hours.
4. **Driver app:** enter fuel and tolls, optionally attach a receipt photo, and submit. Admin sees the claim under **Billing → Driver expenses**, and an alert on the Dashboard.
5. **Admin:** approve the claim (and send the bill). Both are logged on **Odoo sync**, and the driver app shows the claim as approved.


## Not real yet

- No self-service password reset or user management screen yet: accounts are managed from the command line.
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
| `src/Login.tsx` | Sign-in screens (admin and driver) |
| `server/` | API, auth, store, account tool, production server |
