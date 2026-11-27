import { Badge, Card } from '../components/ui';
import { PINS } from '../data';

const moving = (speed: string) => speed.endsWith('km/h');

const ROADS: React.CSSProperties[] = [
  { left: 0, right: 0, top: '46%', height: 10 },
  { top: 0, bottom: 0, left: '38%', width: 10 },
  { top: 0, bottom: 0, left: '72%', width: 8 },
  { left: 0, right: 0, top: '18%', height: 6 },
];

const LABELS: [string, React.CSSProperties][] = [
  ['Arabian Gulf', { left: '3%', bottom: '8%' }],
  ['Jebel Ali', { left: '6%', top: '52%' }],
  ['Al Quoz', { left: '42%', top: '22%' }],
  ['Sharjah →', { left: '76%', top: '8%' }],
  ['Dubai Industrial City', { left: '50%', top: '60%' }],
];

export function LiveMap() {
  return (
    <div className="row">
      <div className="card" style={{ flex: '2 1 520px', padding: 0, overflow: 'hidden' }}>
        {/* Schematic placeholder: swap for a real map (e.g. MapLibre / Google Maps) fed by driver-app GPS. */}
        <div className="map" role="img" aria-label="Map of vehicles on trip around Dubai">
          {ROADS.map((s, i) => <div key={i} className="map__road" style={s} />)}
          <div className="map__sea" />
          {LABELS.map(([t, s]) => <span key={t} className="map__label" style={s}>{t}</span>)}
          {PINS.map((p) => (
            <div key={p.plate} className="map__pin" style={{ left: `${p.x}%`, top: `${p.y}%` }}>
              <div className="map__dot" style={{ background: moving(p.speed) ? 'var(--accent)' : 'var(--amber)' }} />
              <span className="map__tag">{p.plate}</span>
            </div>
          ))}
        </div>
      </div>
      <Card title="Vehicles on trip" style={{ flex: '1 1 280px' }}>
        <div>
          {PINS.map((p) => (
            <div key={p.plate} className="vlist__row">
              <div>
                <div className="strong" style={{ fontWeight: 600 }}>{p.plate} · {p.driver}</div>
                <div className="vlist__where">{p.where}</div>
              </div>
              <Badge tone={moving(p.speed) ? 'info' : 'mute'}>{p.speed}</Badge>
            </div>
          ))}
        </div>
        <p style={{ margin: '12px 0 0', fontSize: 12, color: 'var(--muted)' }}>
          Positions refresh every 30 seconds from the driver app. Heavy vehicles also carry the RTA monitoring device.
        </p>
      </Card>
    </div>
  );
}
