import { useState } from 'react';
import { BILLS, SYNC_LOG, TRIPS, type Bill, type SyncEntry, type Trip } from './data';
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

const nowHHMM = () => new Date().toTimeString().slice(0, 5);

export default function App() {
  const [screen, setScreen] = useState<Screen>('dash');
  const [trips, setTrips] = useState<Trip[]>(TRIPS);
  const [bills, setBills] = useState<Bill[]>(BILLS);
  const [log, setLog] = useState<SyncEntry[]>(SYNC_LOG);

  const createTrip = (t: Omit<Trip, 'id'>) =>
    setTrips((prev) => [{ ...t, id: `TR-${1049 + prev.length - TRIPS.length}` }, ...prev]);

  const sendBill = (no: string) => {
    setBills((prev) => prev.map((b) => (b.no === no ? { ...b, status: 'Sent to Odoo' } : b)));
    setLog((prev) => [{ time: nowHHMM(), record: `Invoice ${no}`, direction: 'App → Odoo (account.move)', status: 'Success' }, ...prev]);
  };

  const retrySync = (index: number) =>
    setLog((prev) => prev.map((l, i) => (i === index ? { ...l, status: 'Success', time: nowHHMM() } : l)));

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
          Signed in as Operations Manager<br />Sample data · prototype
        </div>
      </nav>

      <main className="main">
        <header className="page-head">
          <div>
            <h1>{title}</h1>
            <div className="page-head__meta">Friday 27 November 2026 · 80 vehicles · 50 staff</div>
          </div>
          <div className="chips">
            <span className="chip chip--accent">Odoo connected</span>
            <span className="chip">Hosted in UAE</span>
          </div>
        </header>

        {screen === 'dash' && (
          <Dashboard trips={trips} log={log} extraTrips={trips.length - TRIPS.length} onOpenDispatch={() => setScreen('trips')} />
        )}
        {screen === 'fleet' && <Fleet />}
        {screen === 'drivers' && <Drivers />}
        {screen === 'trips' && <Trips trips={trips} onCreate={createTrip} />}
        {screen === 'map' && <LiveMap />}
        {screen === 'billing' && <Billing bills={bills} onSend={sendBill} />}
        {screen === 'sync' && <OdooSync log={log} onRetry={retrySync} />}
      </main>
    </div>
  );
}
