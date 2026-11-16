// Staff view PROTOTYPE shell: banner, header, simple hash routes and in-memory state.
// Routes: #/ (sign-in mock), #/requests (list), #/requests/NF-XXXXXXXX (detail).
// Everything lives in React state, so a reload starts again from the sample data.
import { useEffect, useMemo, useRef, useState } from 'react';
import { kualaLumpurNow } from '../visit.ts';
import { buildSamplePreorders } from './sample-data.ts';
import { applyTransition, noFilters } from './staff-logic.ts';
import type { StaffFilters, StaffPreorder } from './staff-logic.ts';
import SignIn from './SignIn';
import RequestList from './RequestList';
import RequestDetail from './RequestDetail';

const actor = 'Prototype staff'; // a real name will come from the staff sign-in (BACKEND.md step 2)

function readRoute() {
  const hash = window.location.hash.replace(/^#/, '');
  const detail = /^\/requests\/([A-Z0-9-]{1,20})$/.exec(hash);
  if (detail) return { name: 'detail' as const, reference: detail[1] };
  if (hash === '/requests') return { name: 'list' as const };
  return { name: 'sign-in' as const };
}

export default function StaffApp() {
  const today = useMemo(() => kualaLumpurNow().date, []);
  const [preorders, setPreorders] = useState<StaffPreorder[]>(() => buildSamplePreorders(today));
  const [filters, setFilters] = useState<StaffFilters>({ ...noFilters, from: today });
  const [signedIn, setSignedIn] = useState(false);
  const [route, setRoute] = useState(readRoute);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const onHash = () => setRoute(readRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  // Move focus to the new page heading so keyboard and screen-reader users start at the top.
  useEffect(() => { heading.current?.focus(); window.scrollTo(0, 0); }, [route, signedIn]);

  const go = (hash: string) => { window.location.hash = hash; };
  const signIn = () => { setSignedIn(true); go('/requests'); };
  const signOut = () => { setSignedIn(false); go('/'); };
  const change = (reference: string, to: 'confirmed' | 'cancelled', reason?: string) =>
    setPreorders(list => list.map(item => item.reference === reference ? applyTransition(item, to, actor, new Date(), reason) : item));

  const showSignIn = !signedIn || route.name === 'sign-in';
  const selected = route.name === 'detail' ? preorders.find(item => item.reference === route.reference) : undefined;

  return <div className="staff">
    <a className="skip-link" href="#main">Skip to content</a>
    <p className="prototype-banner" role="note"><strong>Prototype with sample data.</strong> Nothing is saved.</p>
    <header className="staff-header">
      <p className="staff-brand"><span>Nifayyi</span> Staff requests</p>
      {!showSignIn && <nav aria-label="Staff">
        <a href="#/requests" aria-current={route.name === 'list' ? 'page' : undefined}>Requests</a>
        <span className="staff-user">{actor}</span>
        <button type="button" className="link-button" onClick={signOut}>Sign out</button>
      </nav>}
    </header>
    <main id="main">
      {showSignIn ? <SignIn headingRef={heading} onSignIn={signIn} />
        : route.name === 'detail'
          ? (selected ? <RequestDetail headingRef={heading} preorder={selected} today={today} onChange={change} />
            : <section className="staff-page"><h1 ref={heading} tabIndex={-1}>Request not found</h1><p>There is no sample request {route.reference}.</p><p><a href="#/requests">Back to requests</a></p></section>)
          : <RequestList headingRef={heading} preorders={preorders} today={today} filters={filters} onFilters={setFilters} />}
    </main>
  </div>;
}
