import { Badge, Card, DataTable } from '../components/ui';
import { RATE_BASE, RATE_PER_KM, VAT, money, type Bill, type BillStatus } from '../data';

const tone = (s: BillStatus) => (s === 'Paid' ? 'ok' : s === 'Ready' ? 'warn' : 'info');
const amount = (km: number) => RATE_BASE + km * RATE_PER_KM;

export function Billing({ bills, onSend }: { bills: Bill[]; onSend: (no: string) => void }) {
  return (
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
                <button type="button" className="btn btn--secondary" onClick={() => onSend(b.no)}>Approve and send to Odoo</button>
              ) : null,
          },
        ]}
      />
    </Card>
  );
}
