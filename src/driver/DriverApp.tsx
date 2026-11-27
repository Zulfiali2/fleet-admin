import { useState } from 'react';
import { Badge } from '../components/ui';
import { HOURS_LIMIT, fmtHours, type Tone } from '../data';
import './driver.css';

type Step = 'assigned' | 'driving' | 'done';
type Tab = 'today' | 'history' | 'documents';

// Sample assignment for the prototype; comes from the dispatch API once wired up.
const TRIP = {
  id: 'TR-1048',
  driver: 'Rashid M.',
  vehicle: 'J 48213',
  from: 'Jebel Ali Port',
  to: 'Dubai Industrial City',
  customer: 'Demo Cement Co.',
  km: 42,
  load: '18 t cement',
  pickup: '21:30',
};

const HOURS: Record<Step, number> = { assigned: 3.5, driving: 4.1, done: 4.3 };
const STATUS: Record<Step, { text: string; tone: Tone }> = {
  assigned: { text: 'Assigned', tone: 'mute' },
  driving: { text: 'In progress', tone: 'info' },
  done: { text: 'Completed', tone: 'ok' },
};

const CHECKS = ['Load is covered and secured', 'Load stays within vehicle size', 'Vehicle check done (tyres, lights)'];

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export default function DriverApp() {
  const [tab, setTab] = useState<Tab>('today');
  const [step, setStep] = useState<Step>('assigned');
  const [checks, setChecks] = useState<boolean[]>(CHECKS.map(() => false));
  const [fuel, setFuel] = useState('85.00');
  const [toll, setToll] = useState('8.00');
  const [receipt, setReceipt] = useState<File | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const hours = HOURS[step];
  const ready = checks.every(Boolean);
  const status = STATUS[step];

  return (
    <div className="phone">
      <header className="phone__head">
        <div className="phone__hello">{greeting()}</div>
        <div className="phone__who">{TRIP.driver} · {TRIP.vehicle}</div>
        <div className="phone__hours">
          <div className="phone__hours-row"><span>Driving today</span><span>{fmtHours(hours)} of 9 h</span></div>
          <div className="phone__track"><div className="phone__fill" style={{ width: `${(hours / HOURS_LIMIT) * 100}%` }} /></div>
        </div>
      </header>

      <div className="phone__body">
        {tab === 'today' ? (
          <>
            <section className="dcard">
              <div className="dcard__top">
                <span className="dcard__id">Trip {TRIP.id}</span>
                <Badge tone={status.tone}>{status.text}</Badge>
              </div>
              <div className="dcard__route">{TRIP.from} → {TRIP.to}</div>
              <div className="dcard__meta">{TRIP.customer} · {TRIP.km} km · {TRIP.load}</div>
              <div className="dcard__tags">
                <span className="dtag">Pickup {TRIP.pickup}</span>
                <span className="dtag">No truck restriction on route</span>
              </div>
            </section>

            {step === 'assigned' && (
              <>
                <fieldset className="dchecks">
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
                <button type="button" className="pbtn" disabled={!ready} onClick={() => setStep('driving')}>
                  {ready ? 'Start trip' : 'Tick all checks to start'}
                </button>
              </>
            )}

            {step === 'driving' && (
              <>
                <div className="dlive" role="status">
                  <div className="dlive__label">Trip in progress · GPS on</div>
                  <div className="dlive__timer">00:38</div>
                  <div className="dlive__sub">18 of {TRIP.km} km · ETA 22:45</div>
                </div>
                <div className="dnote">Your location is shared with dispatch only while a trip is running.</div>
                <button type="button" className="pbtn" onClick={() => setStep('done')}>End trip at drop-off</button>
              </>
            )}

            {step === 'done' && (
              <>
                <div className="dsection">Trip expenses</div>
                <label className="dfield">
                  Fuel (AED)
                  <input type="text" inputMode="decimal" value={fuel} onChange={(e) => setFuel(e.target.value)} disabled={submitted} />
                </label>
                <label className="dfield">
                  Tolls (AED)
                  <input type="text" inputMode="decimal" value={toll} onChange={(e) => setToll(e.target.value)} disabled={submitted} />
                </label>
                <label className="dphoto">
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    disabled={submitted}
                    onChange={(e) => setReceipt(e.target.files?.[0] ?? null)}
                  />
                  {receipt ? 'Receipt photo added ✓' : 'Add receipt photo'}
                </label>
                <button type="button" className="pbtn" disabled={submitted} onClick={() => setSubmitted(true)}>
                  {submitted ? 'Submitted' : 'Submit expenses'}
                </button>
                {submitted && (
                  <div className="dsuccess" role="status">
                    Sent for approval. Your manager approves it, then the bill and expenses go to Odoo.
                  </div>
                )}
              </>
            )}
          </>
        ) : (
          <div className="dnote">{tab === 'history' ? 'Trip history' : 'Documents'} isn't part of this prototype yet.</div>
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
