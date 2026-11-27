import { useMemo, useState } from 'react';
import { api, useAction, useFleet, type SessionUser } from './api';
import { DRIVERS, liveHours, type Driver } from './data';
import { Dashboard } from './screens/Dashboard';
import { Fleet } from './screens/Fleet';
import { Drivers } from './screens/Drivers';
import { Trips } from './screens/Trips';
import { LiveMap } from './screens/LiveMap';
import { Billing } from './screens/Billing';
import { OdooSync } from './screens/OdooSync';

type Screen = 'dash' | 'fleet' | 'drivers' | 'trips' | 'map' | 'billing' | 'sync';

const NAV: { id: Screen; label: string; title: string }[] = [
  { id: 'dash', label: 'Dashboard', title: 'Dashboard' },
  { id: 'fleet', label: 'Fleet', title: 'Fleet' },
  { id: 'drivers', label: 'Drivers & hours', title: 'Drivers & driving hours' },
  { id: 'trips', label: 'Trips & dispatch', title: 'Trips & dispatch' },
  { id: 'map', label: 'Live map', title: 'Live map' },
  { id: 'billing', label: 'Billing', title: 'Billing' },
  { id: 'sync', label: 'Odoo sync', title: 'Odoo sync' },
];

export default function App({ user, onSignOut }: { user: SessionUser; onSignOut: () => void }) {
  const [screen, setScreen] = useState<Screen>('dash');
  const { state, connection, now } = useFleet();
  const action = useAction();

  // Driving hours include any trip a driver is running in the app right now.
  const drivers: Driver[] = useMemo(
    () => (state ? DRIVERS.map((d) => ({ ...d, hours: liveHours(state, d.name, now) })) : DRIVERS),
    [state, now],
  );

  const title = NAV.find((n) => n.id === screen)!.title;

  return (
    <div className="shell">
      <nav className="sidenav" aria-label="Main">
        <div className="sidenav__brand">
          <div className="sidenav__title">Fleet &amp; Transport</div>
          <div className="sidenav__sub">[Company name] · Dubai</div>
        </div>
        {NAV.map((n) => (
          <button
            key={n.id}
            type="button"
            className="sidenav__item"
            aria-current={n.id === screen ? 'page' : undefined}
            onClick={() => setScreen(n.id)}
          >
            {n.label}
          </button>
        ))}
        <div className="sidenav__foot">
          <a href="#/driver" className="sidenav__link">Open driver app →</a>
          Signed in as {user.name}
          <button type="button" className="sidenav__signout" onClick={onSignOut}>Sign out</button>
          <span className="sidenav__note">Sample data · prototype</span>
        </div>
      </nav>

      <main className="main">
        <header className="page-head">
          <div>
            <h1>{title}</h1>
            <div className="page-head__meta">Friday 27 November 2026 · 80 vehicles · 50 staff</div>
          </div>
          <div className="chips">
            {connection === 'offline' && <span className="chip chip--bad" role="status">Server offline · reconnecting</span>}
            <span className="chip chip--accent">Odoo connected</span>
            <span className="chip">Hosted in UAE</span>
          </div>
        </header>

        {action.error && (
          <div className="callout callout--bad banner" role="alert">
            {action.error}
            <button type="button" className="banner__close" aria-label="Dismiss" onClick={action.clearError}>×</button>
          </div>
        )}

        {!state ? (
          <div className="card fine">{connection === 'offline' ? 'Cannot reach the server. Is it running?' : 'Loading…'}</div>
        ) : (
          <>
            {screen === 'dash' && (
              <Dashboard state={state} drivers={drivers} onOpenDispatch={() => setScreen('trips')} onOpenBilling={() => setScreen('billing')} />
            )}
            {screen === 'fleet' && <Fleet />}
            {screen === 'drivers' && <Drivers drivers={drivers} />}
            {screen === 'trips' && (
              <Trips trips={state.trips} drivers={drivers} busy={action.busy} onCreate={(t) => action.run(() => api.createTrip(t))} />
            )}
            {screen === 'map' && <LiveMap />}
            {screen === 'billing' && (
              <Billing
                bills={state.bills}
                expenses={state.expenses}
                busy={action.busy}
                onSend={(no) => action.run(() => api.sendBill(no))}
                onApprove={(id) => action.run(() => api.approveExpense(id))}
              />
            )}
            {screen === 'sync' && <OdooSync log={state.log} busy={action.busy} onRetry={(i) => action.run(() => api.retrySync(i))} />}
          </>
        )}
      </main>
    </div>
  );
}
