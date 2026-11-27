import type { ReactNode } from 'react';
import type { Tone } from '../data';

export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}

export function Card({ title, action, className = '', style, children }: {
  title?: string;
  action?: ReactNode;
  className?: string;
  style?: React.CSSProperties;
  children: ReactNode;
}) {
  return (
    <section className={`card ${className}`} style={style}>
      {title && action ? (
        <div className="card__head"><h2>{title}</h2>{action}</div>
      ) : title ? (
        <h2>{title}</h2>
      ) : null}
      {children}
    </section>
  );
}

export function Stat({ label, value, sub, small }: { label: string; value: ReactNode; sub?: string; small?: boolean }) {
  return (
    <div className="card">
      <div className="stat__label">{label}</div>
      <div className={small ? 'stat__value stat__value--sm' : 'stat__value'}>{value}</div>
      {sub && <div className="stat__sub">{sub}</div>}
    </div>
  );
}

export interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
  align?: 'right';
  strong?: boolean;
  minWidth?: number;
}

export function DataTable<T>({ columns, rows, rowKey }: { columns: Column<T>[]; rows: T[]; rowKey: (row: T) => string }) {
  return (
    <div className="table-wrap">
      <table className="tbl">
        <thead>
          <tr>
            {columns.map((c, i) => (
              <th key={i} className={c.align === 'right' ? 'num' : undefined} style={c.minWidth ? { minWidth: c.minWidth } : undefined}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={rowKey(r)}>
              {columns.map((c, i) => (
                <td key={i} className={[c.align === 'right' && 'num', c.strong && 'strong'].filter(Boolean).join(' ') || undefined}>
                  {c.cell(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
