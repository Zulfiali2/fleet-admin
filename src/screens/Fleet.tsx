import { useState } from 'react';
import { Badge, Card, DataTable } from '../components/ui';
import { FLEET, expiryTone, type VehicleStatus } from '../data';

const statusTone = (s: VehicleStatus) => (s === 'On trip' ? 'info' : s === 'Maintenance' ? 'warn' : 'ok');

export function Fleet() {
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const shown = FLEET.filter((v) => !needle || `${v.plate} ${v.type}`.toLowerCase().includes(needle)).slice(0, 14);

  return (
    <Card>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, alignItems: 'flex-end', marginBottom: 12 }}>
        <label className="field" style={{ flex: '0 1 320px' }}>
          Search plate or type
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. J 48213 or Tanker" />
        </label>
        <div className="fine">Showing {shown.length} of 80 vehicles · 48 on trip · 24 available · 8 in maintenance</div>
      </div>
      <DataTable
        rows={shown}
        rowKey={(v) => v.plate}
        columns={[
          { header: 'Plate', cell: (v) => v.plate, strong: true },
          { header: 'Type', cell: (v) => v.type },
          { header: 'Weight class', cell: (v) => v.weightClass },
          { header: 'Driver', cell: (v) => v.driver },
          { header: 'Odometer', cell: (v) => `${v.odometer.toLocaleString('en-US')} km` },
          { header: 'Registration expiry', cell: (v) => <Badge tone={expiryTone(v.registration)}>{v.registration}</Badge> },
          { header: 'Status', cell: (v) => <Badge tone={statusTone(v.status)}>{v.status}</Badge> },
        ]}
      />
    </Card>
  );
}
