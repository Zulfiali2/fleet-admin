import { useState, type FormEvent } from 'react';
import { Badge, Card, DataTable } from '../components/ui';
import { CUSTOMERS, HOURS_LIMIT, HOURS_WARN, PLACES, fmtHours, tripTone, type Driver, type Trip } from '../data';

export function Trips({ trips, drivers, busy, onCreate }: {
  trips: Trip[];
  drivers: Driver[];
  busy: boolean;
  onCreate: (t: { customer: string; from: string; to: string; driver: string }) => void;
}) {
  const [customer, setCustomer] = useState(CUSTOMERS[0]);
  const [from, setFrom] = useState(PLACES[0]);
  const [to, setTo] = useState(PLACES[4]);
  const [driverName, setDriverName] = useState(drivers[0].name);

  const driver = drivers.find((d) => d.name === driverName) ?? drivers[0];
  const blocked = driver.hours >= HOURS_LIMIT;
  const warn = !blocked && driver.hours >= HOURS_WARN;
  const sameStop = from === to;

  const check = sameStop
    ? { tone: 'bad', text: 'Pickup and drop-off are the same place. Choose a different drop-off.' }
    : blocked
    ? { tone: 'bad', text: `Blocked: ${driver.name} has driven 9 hours today (UAE 9-hour limit). Choose another driver.` }
    : warn
      ? { tone: 'warn', text: `Warning: ${driver.name} has driven ${fmtHours(driver.hours)} today. Only a short trip fits under the 9-hour limit.` }
      : { tone: 'ok', text: `OK: ${driver.name} has driven ${fmtHours(driver.hours)} of 9 h today. Licence and permit valid.` };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (blocked || sameStop || busy) return;
    onCreate({ customer, from, to, driver: driver.name });
  };

  return (
    <div className="row">
      <form className="card" onSubmit={submit} style={{ flex: '1 1 300px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <h2 style={{ margin: 0 }}>New trip</h2>
        <label className="field">
          Customer
          <select value={customer} onChange={(e) => setCustomer(e.target.value)}>
            {CUSTOMERS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className="field">
          Pickup
          <select value={from} onChange={(e) => setFrom(e.target.value)}>
            {PLACES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
        <label className="field">
          Drop-off
          <select value={to} onChange={(e) => setTo(e.target.value)}>
            {PLACES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
        <label className="field">
          Driver and vehicle
          <select value={driverName} onChange={(e) => setDriverName(e.target.value)}>
            {drivers.map((d) => (
              <option key={d.name} value={d.name}>{d.name} · {d.vehicle} · {fmtHours(d.hours)} driven</option>
            ))}
          </select>
        </label>
        <div className={`callout callout--${check.tone}`} role="status">{check.text}</div>
        <div className="fine">Route check: no Dubai truck-restriction window on this route at the booking time. Rate: AED 150 + AED 6.50 per km.</div>
        <button type="submit" className="btn" disabled={blocked || sameStop || busy}>Create and assign trip</button>
        <div className="fine">The driver sees the trip in their app straight away.</div>
      </form>
      <Card title="Trips" style={{ flex: '2 1 480px' }}>
        <DataTable
          rows={trips}
          rowKey={(t) => t.id}
          columns={[
            { header: 'Trip', cell: (t) => t.id, strong: true },
            { header: 'Customer', cell: (t) => t.customer },
            { header: 'Route', cell: (t) => `${t.from} → ${t.to}` },
            { header: 'Vehicle', cell: (t) => t.vehicle },
            { header: 'Driver', cell: (t) => t.driver },
            { header: 'Km', cell: (t) => t.km },
            { header: 'Status', cell: (t) => <Badge tone={tripTone(t.status)}>{t.status}</Badge> },
          ]}
        />
      </Card>
    </div>
  );
}
