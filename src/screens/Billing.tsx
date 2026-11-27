import { Badge, Card, DataTable } from '../components/ui';
import { api } from '../api';
import { RATE_BASE, RATE_PER_KM, VAT, money, type Bill, type BillStatus, type Expense } from '../data';

const tone = (s: BillStatus) => (s === 'Paid' ? 'ok' : s === 'Ready' ? 'warn' : 'info');
const amount = (km: number) => RATE_BASE + km * RATE_PER_KM;

export function Billing({ bills, expenses, busy, onSend, onApprove }: {
  bills: Bill[];
  expenses: Expense[];
  busy: boolean;
  onSend: (no: string) => void;
  onApprove: (id: string) => void;
}) {
  return (
    <div className="stack" style={{ gap: 20 }}>
      <Card>
        <p className="note">
          A bill is created when a trip is completed. After approval it is sent to Odoo, which issues the legal UAE tax invoice (5% VAT) through the e-invoicing provider.
        </p>
        <DataTable
          rows={bills}
          rowKey={(b) => b.no}
          columns={[
            { header: 'Bill no.', cell: (b) => b.no, strong: true },
            { header: 'Trip', cell: (b) => b.trip },
            { header: 'Customer', cell: (b) => b.customer },
            { header: 'Km', cell: (b) => b.km },
            { header: 'Amount (AED)', cell: (b) => money(amount(b.km)), align: 'right' },
            { header: 'VAT 5%', cell: (b) => money(amount(b.km) * VAT), align: 'right' },
            { header: 'Total (AED)', cell: (b) => money(amount(b.km) * (1 + VAT)), align: 'right', strong: true },
            { header: 'Status', cell: (b) => <Badge tone={tone(b.status)}>{b.status}</Badge> },
            {
              header: '',
              cell: (b) =>
                b.status === 'Ready' ? (
                  <button type="button" className="btn btn--secondary" disabled={busy} onClick={() => onSend(b.no)}>Approve and send to Odoo</button>
                ) : null,
            },
          ]}
        />
      </Card>

      <Card title="Driver expenses">
        {expenses.length === 0 ? (
          <p className="fine" style={{ margin: 0 }}>Fuel and toll claims that drivers submit from the app after a trip appear here for approval.</p>
        ) : (
          <DataTable
            rows={expenses}
            rowKey={(e) => e.id}
            columns={[
              { header: 'Claim', cell: (e) => e.id, strong: true },
              { header: 'Trip', cell: (e) => e.trip },
              { header: 'Driver', cell: (e) => `${e.driver} · ${e.vehicle}` },
              { header: 'Fuel (AED)', cell: (e) => money(e.fuel), align: 'right' },
              { header: 'Tolls (AED)', cell: (e) => money(e.toll), align: 'right' },
              { header: 'Total (AED)', cell: (e) => money(e.fuel + e.toll), align: 'right', strong: true },
              {
                header: 'Receipt',
                cell: (e) => (e.receipt ? <a href={api.receiptUrl(e.id)} target="_blank" rel="noreferrer">View photo</a> : <span className="fine">None</span>),
              },
              { header: 'Status', cell: (e) => <Badge tone={e.status === 'Approved' ? 'ok' : 'warn'}>{e.status}</Badge> },
              {
                header: '',
                cell: (e) =>
                  e.status === 'Pending approval' ? (
                    <button type="button" className="btn btn--secondary" disabled={busy} onClick={() => onApprove(e.id)}>Approve and send to Odoo</button>
                  ) : null,
              },
            ]}
          />
        )}
      </Card>
    </div>
  );
}
