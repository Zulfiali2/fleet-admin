import { Badge, Card, DataTable } from '../components/ui';
import { HOURS_LIMIT, HOURS_WARN, expiryTone, fmtHours, hoursStatus, hoursTone, type Driver } from '../data';

const barColor = (h: number) => (h >= HOURS_LIMIT ? 'var(--red)' : h >= HOURS_WARN ? 'var(--amber)' : 'var(--accent)');

export function HoursBar({ hours }: { hours: number }) {
  return (
    <div className="hours">
      <div className="hours__track">
        <div className="hours__fill" style={{ width: `${Math.min(100, (hours / HOURS_LIMIT) * 100)}%`, background: barColor(hours) }} />
      </div>
      <span className="hours__txt">{fmtHours(hours)}</span>
    </div>
  );
}

export function Drivers({ drivers }: { drivers: Driver[] }) {
  return (
    <Card>
      <p className="note">
        Driving hours count from trips and GPS. From 1 Jan 2027 UAE law allows at most 9 hours of driving in 24 hours: warning at 8, no new trips at 9.
      </p>
      <DataTable
        rows={drivers}
        rowKey={(d) => d.name}
        columns={[
          { header: 'Driver', cell: (d) => d.name, strong: true },
          { header: 'Vehicle', cell: (d) => d.vehicle },
          { header: 'Licence expiry', cell: (d) => <Badge tone={expiryTone(d.licence)}>{d.licence}</Badge> },
          { header: 'Professional permit', cell: (d) => <Badge tone={expiryTone(d.permit)}>{d.permit}</Badge> },
          { header: 'Driving today (of 9 h)', cell: (d) => <HoursBar hours={d.hours} />, minWidth: 200 },
          { header: 'Status', cell: (d) => <Badge tone={hoursTone(d.hours)}>{hoursStatus(d.hours)}</Badge> },
        ]}
      />
    </Card>
  );
}
