import { Badge, Card, DataTable, Stat } from '../components/ui';
import type { SyncEntry } from '../data';

const failed = (l: SyncEntry) => l.status.startsWith('Failed');

export function OdooSync({ log, busy, onRetry }: { log: SyncEntry[]; busy: boolean; onRetry: (index: number) => void }) {
  const ok = log.filter((l) => l.status === 'Success').length;
  const bad = log.filter(failed).length;
  const rows = log.map((l, i) => ({ ...l, i }));

  return (
    <>
      <div className="grid-tiles grid-tiles--wide">
        <Stat small label="Connection" value="Odoo 19 · JSON-2 API" />
        <Stat small label="Synced today" value={`${37 + ok} records`} />
        <Stat small label="Needs attention" value={`${bad} record(s)`} />
      </div>
      <Card title="Sync log">
        <DataTable
          rows={rows}
          rowKey={(l) => `${l.i}-${l.record}`}
          columns={[
            { header: 'Time', cell: (l) => l.time },
            { header: 'Record', cell: (l) => l.record, strong: true },
            { header: 'Direction', cell: (l) => l.direction },
            { header: 'Status', cell: (l) => <Badge tone={failed(l) ? 'bad' : 'ok'}>{l.status}</Badge> },
            {
              header: '',
              cell: (l) =>
                failed(l) ? (
                  <button type="button" className="btn btn--secondary" disabled={busy} onClick={() => onRetry(l.i)}>Retry now</button>
                ) : null,
            },
          ]}
        />
      </Card>
    </>
  );
}
