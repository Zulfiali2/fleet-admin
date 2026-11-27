import { useEffect, useState } from 'react';
import { Badge } from '../components/ui';
import { api, useAction, useFleet } from '../api';
import { DRIVERS, HOURS_LIMIT, fmtHours, liveHours, money, type FleetState, type Tone, type Trip } from '../data';
import './driver.css';

type Tab = 'today' | 'history' | 'documents';

const CHECKS = ['Load is covered and secured', 'Load stays within vehicle size', 'Vehicle check done (tyres, lights)'];
const STATUS: Record<Trip['status'], Tone> = { Assigned: 'mute', Loading: 'warn', 'In progress': 'info', Completed: 'ok' };
const DRIVER_KEY = 'fleet.driver';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

const clock = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

function elapsed(fromIso: string, now: number) {
  const s = Math.max(0, Math.floor((now - Date.parse(fromIso)) / 1000));
  const hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
  return (hh ? `${hh}:${String(mm).padStart(2, '0')}` : String(mm).padStart(2, '0')) + ':' + String(ss).padStart(2, '0');
}

/** The trip to show: the oldest one not yet completed, else the last one finished in the app (for expenses). */
function currentTrip(state: FleetState, driver: string): Trip | undefined {
  const mine = state.trips.filter((t) => t.driver === driver);
  const open = mine.filter((t) => t.status !== 'Completed');
  if (open.length) return open[open.length - 1]; // trips are stored newest first
  return mine.filter((t) => t.endedAt).sort((a, b) => Date.parse(b.endedAt!) - Date.parse(a.endedAt!))[0];
}

function readDriver() {
  try {
    const name = localStorage.getItem(DRIVER_KEY);
    return DRIVERS.some((d) => d.name === name) ? name : null;
  } catch {
    return null;
  }
}

function saveDriver(name: string | null) {
  try {
    if (name) localStorage.setItem(DRIVER_KEY, name);
    else localStorage.removeItem(DRIVER_KEY);
  } catch {
    /* private mode: stays signed in for this visit only */
  }
}

export default function DriverApp() {
  const [me, setMe] = useState<string | null>(readDriver);
  const choose = (name: string | null) => {
    saveDriver(name);
    setMe(name);
  };
  return me ? <Signed driver={me} onSwitch={() => choose(null)} /> : <Picker onPick={choose} />;
}

/** Stand-in for driver sign-in: pick who is using this phone. */
function Picker({ onPick }: { onPick: (name: string) => void }) {
  return (
    <div className="phone">
      <header className="phone__head">
        <div className="phone__hello">Driver app</div>
        <div className="phone__who">Who's driving?</div>
      </header>
      <div className="phone__body">
        <div className="dnote">Choose your name. This phone remembers it until you switch.</div>
        {DRIVERS.map((d) => (
          <button key={d.name} type="button" className="dchk dpick" onClick={() => onPick(d.name)}>
            <span className="strong">{d.name}</span>
            <span className="dnote">{d.vehicle}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Signed({ driver: name, onSwitch }: { driver: string; onSwitch: () => void }) {
  const { state, connection, now } = useFleet(1000);
  const action = useAction();
  const [tab, setTab] = useState<Tab>('today');
  const [checks, setChecks] = useState<boolean[]>(CHECKS.map(() => false));
  const [fuel, setFuel] = useState('');
  const [toll, setToll] = useState('');
  const [receipt, setReceipt] = useState<File | null>(null);

  const profile = DRIVERS.find((d) => d.name === name)!;
  const trip = state ? currentTrip(state, name) : undefined;
  const expense = trip && state?.expenses.find((e) => e.trip === trip.id);
  const hours = state ? liveHours(state, name, now) : profile.hours;
  const overLimit = hours >= HOURS_LIMIT;
  const ready = checks.every(Boolean);

  // Fresh checklist and expense form for each new trip.
  useEffect(() => {
    setChecks(CHECKS.map(() => false));
    setFuel('');
    setToll('');
    setReceipt(null);
    action.clearError();
  }, [trip?.id]);

  return (
    <div className="phone">
      <header className="phone__head">
        <div className="phone__hello-row">
          <span className="phone__hello">{greeting()}</span>
          <button type="button" className="phone__switch" onClick={onSwitch}>Not {name.split(' ')[0]}?</button>
        </div>
        <div className="phone__who">{name} · {profile.vehicle}</div>
        <div className="phone__hours">
          <div className="phone__hours-row"><span>Driving today</span><span>{fmtHours(hours)} of 9 h</span></div>
          <div className="phone__track"><div className="phone__fill" style={{ width: `${Math.min(100, (hours / HOURS_LIMIT) * 100)}%` }} /></div>
        </div>
      </header>

      <div className="phone__body">
        {connection === 'offline' && <div className="callout callout--warn" role="status">No connection to dispatch. Reconnecting…</div>}
        {action.error && <div className="callout callout--bad" role="alert">{action.error}</div>}

        {tab !== 'today' ? (
          <div className="dnote">{tab === 'history' ? 'Trip history' : 'Documents'} isn't part of this prototype yet.</div>
        ) : !state ? (
          <div className="dnote">Loading your trip…</div>
        ) : !trip ? (
          <section className="dcard">
            <div className="dcard__route">No trip assigned</div>
            <div className="dcard__meta">When dispatch assigns you a trip it appears here straight away.</div>
          </section>
        ) : (
          <>
            <section className="dcard">
              <div className="dcard__top">
                <span className="dcard__id">Trip {trip.id}</span>
                <Badge tone={STATUS[trip.status]}>{trip.status}</Badge>
              </div>
              <div className="dcard__route">{trip.from} → {trip.to}</div>
              <div className="dcard__meta">{[trip.customer, `${trip.km} km`, trip.load].filter(Boolean).join(' · ')}</div>
              <div className="dcard__tags">
                {trip.pickup && <span className="dtag">Pickup {trip.pickup}</span>}
                <span className="dtag">No truck restriction on route</span>
              </div>
            </section>

            {(trip.status === 'Assigned' || trip.status === 'Loading') && (
              <>
                <fieldset className="dchecks" disabled={action.busy}>
                  <legend className="dsection">Before you start</legend>
                  {CHECKS.map((label, i) => (
                    <label key={label} className="dchk">
                      <input
                        type="checkbox"
                        checked={checks[i]}
                        onChange={() => setChecks((c) => c.map((v, j) => (j === i ? !v : v)))}
                      />
                      {label}
                    </label>
                  ))}
                </fieldset>
                {overLimit && (
                  <div className="callout callout--bad">You have driven 9 hours today, the UAE limit. Rest before starting this trip.</div>
                )}
                <button
                  type="button"
                  className="pbtn"
                  disabled={!ready || overLimit || action.busy}
                  onClick={() => action.run(() => api.startTrip(trip.id, checks))}
                >
                  {action.busy ? 'Starting…' : ready ? 'Start trip' : 'Tick all checks to start'}
                </button>
              </>
            )}

            {trip.status === 'In progress' && (
              <>
                <div className="dlive" role="status">
                  <div className="dlive__label">Trip in progress · GPS on</div>
                  <div className="dlive__timer">{trip.startedAt ? elapsed(trip.startedAt, now) : '—'}</div>
                  <div className="dlive__sub">
                    {trip.km} km trip · {trip.startedAt ? `started ${clock(trip.startedAt)}` : 'started before the app'}
                  </div>
                </div>
                <div className="dnote">Your location is shared with dispatch only while a trip is running.</div>
                <button type="button" className="pbtn" disabled={action.busy} onClick={() => action.run(() => api.endTrip(trip.id))}>
                  {action.busy ? 'Ending…' : 'End trip at drop-off'}
                </button>
              </>
            )}

            {trip.status === 'Completed' && !expense && (
              <form
                className="dform"
                onSubmit={(e) => {
                  e.preventDefault();
                  action.run(() => api.submitExpenses(trip.id, fuel || '0', toll || '0', receipt));
                }}
              >
                <div className="dsection">Trip expenses</div>
                <label className="dfield">
                  Fuel (AED)
                  <input type="text" inputMode="decimal" placeholder="0.00" value={fuel} onChange={(e) => setFuel(e.target.value)} />
                </label>
                <label className="dfield">
                  Tolls (AED)
                  <input type="text" inputMode="decimal" placeholder="0.00" value={toll} onChange={(e) => setToll(e.target.value)} />
                </label>
                <label className="dphoto">
                  <input type="file" accept="image/jpeg,image/png,image/webp,image/heic" capture="environment" onChange={(e) => setReceipt(e.target.files?.[0] ?? null)} />
                  {receipt ? 'Receipt photo added ✓' : 'Add receipt photo'}
                </label>
                <button type="submit" className="pbtn" disabled={action.busy}>{action.busy ? 'Sending…' : 'Submit expenses'}</button>
              </form>
            )}

            {expense && (
              <>
                <div className="dsection">Trip expenses</div>
                <div className="dcard dsummary">
                  <div><span>Fuel</span><span>AED {money(expense.fuel)}</span></div>
                  <div><span>Tolls</span><span>AED {money(expense.toll)}</span></div>
                  <div><span>Receipt</span><span>{expense.receipt ? 'Photo attached' : 'None'}</span></div>
                </div>
                <div className="dsuccess" role="status">
                  {expense.status === 'Approved'
                    ? 'Approved by your manager and sent to Odoo.'
                    : 'Sent for approval. Your manager approves it, then the bill and expenses go to Odoo.'}
                </div>
              </>
            )}
          </>
        )}
      </div>

      <nav className="phone__tabs" aria-label="Driver app">
        {(['today', 'history', 'documents'] as Tab[]).map((t) => (
          <button key={t} type="button" aria-current={tab === t ? 'page' : undefined} onClick={() => setTab(t)}>
            {t[0].toUpperCase() + t.slice(1)}
          </button>
        ))}
      </nav>
    </div>
  );
}
