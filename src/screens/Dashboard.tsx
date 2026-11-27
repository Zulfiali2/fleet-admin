import { Badge, Card, DataTable, Stat } from '../components/ui';
import { DRIVERS, FLEET, HOURS_LIMIT, HOURS_WARN, daysTo, fmtHours, tripTone, type SyncEntry, type Tone, type Trip } from '../data';

interface Alert { tag: string; tone: Tone; text: string }

function buildAlerts(log: SyncEntry[]): Alert[] {
  const alerts: Alert[] = [];
  DRIVERS.filter((d) => d.hours >= HOURS_WARN).forEach((d) =>
    alerts.push({
      tag: 'Hours',
      tone: d.hours >= HOURS_LIMIT ? 'bad' : 'warn',
      text: `${d.name} has driven ${fmtHours(d.hours)} today${d.hours >= HOURS_LIMIT ? ': no new trips until rest.' : ': near the 9-hour limit.'}`,
    }),
  );
  DRIVERS.filter((d) => daysTo(d.licence) <= 45).forEach((d) =>
    alerts.push({ tag: 'Licence', tone: 'warn', text: `${d.name}'s driving licence expires ${d.licence} (${daysTo(d.licence)} days).` }),
  );
  DRIVERS.filter((d) => daysTo(d.permit) <= 45).forEach((d) =>
    alerts.push({ tag: 'Permit', tone: 'warn', text: `${d.name}'s professional driving permit expires ${d.permit}.` }),
  );
  const regSoon = FLEET.filter((v) => daysTo(v.registration) <= 45).length;
  alerts.push({ tag: 'Vehicles', tone: 'warn', text: `${regSoon} vehicle registrations expire within 45 days.` });
  const failed = log.filter((l) => l.status.startsWith('Failed')).length;
  if (failed) alerts.push({ tag: 'Odoo', tone: 'bad', text: `${failed} record failed to sync to Odoo and is waiting for retry.` });
  return alerts;
}

export function Dashboard({ trips, log, extraTrips, onOpenDispatch }: {
  trips: Trip[];
  log: SyncEntry[];
  extraTrips: number;
  onOpenDispatch: () => void;
}) {
  const alerts = buildAlerts(log);
  const running = trips.filter((t) => t.status !== 'Completed').length;

  return (
    <>
      <div className="grid-tiles">
        <Stat label="On trip" value="48" sub="of 80 vehicles" />
        <Stat label="Available" value="24" sub="ready to assign" />
        <Stat label="In maintenance" value="8" sub="3 due back today" />
        <Stat label="Trips today" value={String(37 + extraTrips)} sub={`${running} still running`} />
        <Stat label="Billed today" value="AED 18,640" sub="excl. 5% VAT" />
      </div>
      <div className="row">
        <Card title="Compliance alerts" style={{ flex: '1 1 360px' }}>
          <div className="stack">
            {alerts.map((a, i) => (
              <div className="alert" key={i}>
                <Badge tone={a.tone}>{a.tag}</Badge>
                <div className="alert__text">{a.text}</div>
              </div>
            ))}
          </div>
        </Card>
        <Card
          title="Today's trips"
          style={{ flex: '1.4 1 420px' }}
          action={<button type="button" className="btn btn--secondary" onClick={onOpenDispatch}>Open dispatch</button>}
        >
          <DataTable
            rows={trips}
            rowKey={(t) => t.id}
            columns={[
              { header: 'Trip', cell: (t) => t.id, strong: true },
              { header: 'Customer', cell: (t) => t.customer },
              { header: 'Route', cell: (t) => `${t.from} → ${t.to}` },
              { header: 'Driver', cell: (t) => t.driver },
              { header: 'Status', cell: (t) => <Badge tone={tripTone(t.status)}>{t.status}</Badge> },
            ]}
          />
        </Card>
      </div>
    </>
  );
}
