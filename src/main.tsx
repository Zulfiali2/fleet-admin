import { StrictMode, useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import DriverApp from './driver/DriverApp';
import { Login } from './Login';
import { AUTH_LOST, api, fetchSession, type SessionInfo, type SessionUser } from './api';
import './index.css';
import './driver/driver.css';

const useHash = () => {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const onHash = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  return hash;
};

// Two apps share one bundle: the admin panel at "/" (managers) and the driver app at "#/driver" (drivers).
function Root() {
  const isDriverRoute = useHash().startsWith('#/driver');
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [offline, setOffline] = useState(false);

  const refresh = useCallback(() => {
    fetchSession().then(
      (s) => {
        setSession(s);
        setOffline(false);
      },
      () => setOffline(true),
    );
  }, []);

  useEffect(() => {
    refresh();
    window.addEventListener(AUTH_LOST, refresh);
    return () => window.removeEventListener(AUTH_LOST, refresh);
  }, [refresh]);

  const signedIn = (user: SessionUser) => {
    setSession((s) => ({ demo: s?.demo ?? false, user }));
    if (user.role === 'driver' && !isDriverRoute) window.location.hash = '#/driver';
  };
  const signOut = () => {
    api.logout().catch(() => {}).finally(() => setSession((s) => ({ demo: s?.demo ?? false, user: null })));
  };

  // A driver who opens the admin address goes to their app.
  const user = session?.user ?? null;
  useEffect(() => {
    if (user?.role === 'driver' && !isDriverRoute) window.location.hash = '#/driver';
  }, [user, isDriverRoute]);

  if (!session) {
    return <div className="boot fine">{offline ? 'Cannot reach the server. Retrying when you reload.' : 'Loading…'}</div>;
  }

  if (isDriverRoute) {
    if (!user) return <Login variant="driver" demo={session.demo} onSignedIn={signedIn} />;
    if (user.role === 'manager') return <ManagerOnDriverApp name={user.name} onSignOut={signOut} />;
    return <DriverApp user={user} onSignOut={signOut} />;
  }
  if (!user) return <Login variant="admin" demo={session.demo} onSignedIn={signedIn} />;
  if (user.role !== 'manager') return null; // redirecting to the driver app
  return <App user={user} onSignOut={signOut} />;
}

function ManagerOnDriverApp({ name, onSignOut }: { name: string; onSignOut: () => void }) {
  return (
    <div className="phone">
      <header className="phone__head">
        <div className="phone__hello">Driver app</div>
        <div className="phone__who">You're signed in as a manager</div>
      </header>
      <div className="phone__body">
        <div className="dnote">The driver app is for drivers. {name}, you can manage trips from the admin panel, or sign out so a driver can sign in on this device.</div>
        <a className="pbtn pbtn--link" href="#/">Go to the admin panel</a>
        <button type="button" className="pbtn pbtn--secondary" onClick={onSignOut}>Sign out</button>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
