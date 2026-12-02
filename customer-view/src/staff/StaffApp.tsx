// Staff view PROTOTYPE shell: banner, header, simple hash routes and in-memory state.
// Routes: #/ (sign-in mock), #/requests (list), #/requests/NF-XXXXXXXX (detail),
// #/days and #/days/YYYY-MM-DD (calendar, FE-268), #/overview (FE-272).
// Everything lives in React state, so a reload starts again from the sample data.
import { useEffect, useRef, useState } from 'react';
import { CalendarDays, ClipboardList, LayoutDashboard, LogOut, Menu, X } from 'lucide-react';
import { kualaLumpurNow } from '../visit.ts';
import { loadStaffMenu, menuReady } from './staff-menu.ts';
import { applyTransition, countWaiting, isDayDate, noFilters, rollFilters } from './staff-logic.ts';
import type { StaffAction, StaffFilters, StaffPreorder } from './staff-logic.ts';
import { applyEdit, draftOf } from './edit-request.ts';
import type { EditDraft } from './edit-request.ts';
import SignIn from './SignIn';
import RequestList from './RequestList';
import Calendar from './Calendar';
import Overview from './Overview';
import RequestDetail from './RequestDetail';
import OutletMark from './OutletMark';
import { outletName, outlets } from './format.ts';
import type { StaffAccount } from './format.ts';
import { demoAllowed, signInWith } from './format.ts';
import * as staffApi from './staff-api.ts';

function readRoute() {
  const hash = window.location.hash.replace(/^#/, '');
  const detail = /^\/requests\/([A-Z0-9-]{1,20})$/.exec(hash);
  if (detail) return { name: 'detail' as const, reference: detail[1] };
  if (hash === '/requests') return { name: 'list' as const };
  if (hash === '/overview') return { name: 'overview' as const };
  const days = /^\/days(?:\/(.*))?$/.exec(hash); // CR-11: a bad date opens today, not the sign-in page
  if (days) return { name: 'days' as const, date: days[1] && isDayDate(days[1]) ? days[1] : undefined };
  return { name: 'sign-in' as const };
}

export default function StaffApp() {
  const [today, setToday] = useState(() => kualaLumpurNow().date);
  // Step 2a: real bookings when the site is connected to Supabase, otherwise the demo bookings.
  const [preorders, setPreorders] = useState<StaffPreorder[]>([]);
  // FE-338: the menu downloads in the background from the start. The demo site (not connected) builds its sample
  // bookings from the menu, so it fills its list once the menu has arrived.
  const [menuState, setMenuState] = useState<'loading' | 'ready' | 'failed'>(() => menuReady() ? 'ready' : 'loading');
  const loadMenu = () => {
    setMenuState(menuReady() ? 'ready' : 'loading');
    loadStaffMenu().then(async () => {
      if (!staffApi.isLive && demoAllowed) {
        const { buildSamplePreorders } = await import('./sample-data.ts');
        setPreorders(current => current.length ? current : buildSamplePreorders(kualaLumpurNow().date, new Date()));
      }
      setMenuState('ready');
    }, () => setMenuState('failed'));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(loadMenu, []);
  const [checkingSession, setCheckingSession] = useState(staffApi.isLive);
  // FE-340: a deployed staff site without its Supabase settings must not fall back to the demo logins.
  const notSetUp = 'This staff site is not set up yet (its Supabase settings are missing). Ask the person who installed it.';
  const [notice, setNotice] = useState(() => !staffApi.isLive && !demoAllowed ? notSetUp : '');
  const [filters, setFilters] = useState<StaffFilters>({ ...noFilters, from: today });
  const [account, setAccount] = useState<StaffAccount | null>(null);
  // FE-273: a staff account is fixed to its outlet; the admin (outletId null) picks one in the top bar.
  const [outletChoice, setOutletChoice] = useState(outlets[0].id);
  const activeOutlet = account?.outletId ?? outletChoice;
  const signedIn = account !== null;
  const actor = account?.name ?? ''; // a real name will come from the staff sign-in (BACKEND.md step 2)
  const [route, setRoute] = useState(readRoute);
  // FE-288 (user, 25 Nov 2026): a request's back button returns to the page it was opened from (Overview, Requests or
  // Calendar), so staff are not dropped somewhere unexpected. Opened directly, it goes to Requests.
  const [backTo, setBackTo] = useState({ href: '#/requests', label: 'Requests' });
  useEffect(() => {
    if (route.name === 'overview') setBackTo({ href: '#/overview', label: 'Overview' });
    else if (route.name === 'list') setBackTo({ href: '#/requests', label: 'Requests' });
    else if (route.name === 'days') setBackTo({ href: window.location.hash, label: 'Calendar' });
  }, [route]);
  const [lastDay, setLastDay] = useState(today);
  // FE-337: on the live site the list holds summaries; the open booking is read in full when it is opened.
  const [opened, setOpened] = useState<{ reference: string; preorder: StaffPreorder | null; failed: boolean; done: boolean } | null>(null);
  // `done`: the server has answered. A finished read with no booking means "not found" (another outlet, or a wrong
  // reference), which must show "Request not found", never "Loading…" forever (FE-343, found by the test plan).
  const [menuOpen, setMenuOpen] = useState(false); // FE-272: the sidebar as a drawer on phones
  const heading = useRef<HTMLHeadingElement>(null);
  const main = useRef<HTMLElement>(null);
  const leaveGuard = useRef<(() => void) | null>(null); // set by the editor while it has unsaved changes

  useEffect(() => {
    // Each history entry gets a number, so a blocked Back or Forward can be undone exactly (RV-01).
    let position: number = window.history.state?.position ?? 0;
    let returning = false;
    window.history.replaceState({ position }, '');
    const onHash = () => {
      const reached: number | undefined = window.history.state?.position;
      if (returning && reached === position) { returning = false; return; }
      // CR-04: Back or Forward with unsaved changes returns to the request and asks first.
      if (returning || (leaveGuard.current && reached !== position)) {
        returning = true;
        if (reached === undefined) window.history.replaceState({ position: position + 1 }, ''); // RV-05
        window.history.go(position - (reached ?? position + 1)); // an entry without a number is a new one, just ahead
        leaveGuard.current?.();
        return;
      }
      position = reached ?? position + 1;
      window.history.replaceState({ position }, '');
      setRoute(readRoute());
    };
    // RV-04: popstate, not hashchange: it also fires when moving between two entries with the same address.
    window.addEventListener('popstate', onHash);
    return () => window.removeEventListener('popstate', onHash);
  }, []);
  // CR-06: a tab left open past Malaysia midnight moves on to the new day.
  useEffect(() => {
    const check = () => {
      const now = kualaLumpurNow().date;
      if (now === today) return;
      setToday(now);
      setFilters(current => rollFilters(current, today, now));
      setLastDay(current => current === today ? now : current);
    };
    const timer = window.setInterval(check, 60000);
    window.addEventListener('focus', check);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', check); };
  }, [today]);
  // Move focus to the new page heading so keyboard and screen-reader users start at the top.
  // Changing the day stays on the same page, so it does not count as a new page.
  const page = route.name === 'detail' ? route.reference : route.name;
  useEffect(() => { heading.current?.focus(); window.scrollTo(0, 0); setMenuOpen(false); }, [page, signedIn]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);
  useEffect(() => { if (route.name === 'days' && route.date) setLastDay(route.date); }, [route]);

  const go = (hash: string) => { window.location.hash = hash; };
  // Step 2a: load the signed-in account and its outlet's bookings. Returns an error message, or null.
  // FE-337: when the list was read in the last 15 seconds (for example just after signing in), coming back to the
  // tab does not read it again; the window focus event often fires right after sign-in.
  const lastLoad = useRef(0);
  const openReference = route.name === 'detail' ? route.reference : null;
  // FE-337: reads the open booking in full. A failure keeps what was shown and offers Try again.
  const loadOpened = async (reference: string) => {
    try {
      const preorder = await staffApi.loadPreorder(reference);
      setOpened(current => current && current.reference !== reference ? current : { reference, preorder, failed: false, done: true });
    } catch {
      setOpened(current => current && current.reference !== reference ? current
        : { reference, preorder: current?.preorder ?? null, failed: true, done: true });
    }
  };
  useEffect(() => {
    if (!staffApi.isLive || !account || !openReference) { setOpened(null); return; }
    setOpened(current => current?.reference === openReference ? current : { reference: openReference, preorder: null, failed: false, done: false });
    void loadOpened(openReference);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openReference, account]);
  const loadLive = async (): Promise<string | null> => {
    lastLoad.current = Date.now();
    try {
      const me = await staffApi.loadAccount();
      if (!me) { await staffApi.signOut(); return 'This account cannot use the staff site. Ask the admin.'; }
      setPreorders(await staffApi.loadPreorders());
      // The open booking is refreshed too, as before when everything was read again.
      const reading = window.location.hash.match(/^#\/requests\/([^/?#]+)/)?.[1];
      if (reading) void loadOpened(decodeURIComponent(reading));
      setAccount(current => current?.username === me.username ? current : me);
      return null;
    } catch {
      return 'Could not load the bookings. Check the internet connection and try again.';
    }
  };
  // Stay signed in (user, 25 Nov 2026): a session kept in this browser opens the site without signing in again.
  useEffect(() => {
    if (!staffApi.isLive) return;
    let active = true;
    (async () => {
      const problem = await staffApi.hasSession() ? await loadLive() : null;
      if (!active) return;
      if (problem) setNotice(problem);
      setCheckingSession(false);
    })();
    return () => { active = false; };
  }, []);
  // New website bookings show up when staff come back to the tab.
  useEffect(() => {
    if (!staffApi.isLive || !account) return;
    const refresh = () => { if (Date.now() - lastLoad.current > 15_000) void loadLive(); };
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [account]);
  // FE-238: a new account starts with fresh filters, so nothing carries over from another outlet's view.
  const signIn = (chosen: StaffAccount) => { setAccount(chosen); setOutletChoice(outlets[0].id); setFilters({ ...noFilters, from: today }); setLastDay(today); go('/overview'); };
  const submitSignIn = async (username: string, password: string): Promise<string | null> => {
    setNotice('');
    if (!staffApi.isLive) {
      if (!demoAllowed) return notSetUp;
      const demo = signInWith(username, password);
      if (!demo) return 'Wrong username or password.';
      signIn(demo); return null;
    }
    const problem = await staffApi.signIn(username, password) ?? await loadLive();
    if (problem) return problem;
    setOutletChoice(outlets[0].id); setFilters({ ...noFilters, from: today }); setLastDay(today); go('/overview');
    return null;
  };
  // FE-272: the overview's summary cards open the matching list or day.
  const openList = (next: StaffFilters) => { setFilters(next); go('/requests'); };
  const signOut = () => {
    if (staffApi.isLive) { void staffApi.signOut(); setPreorders([]); }
    setAccount(null); go('/');
  };
  // Step 2b (BE-033): on the real site a change is saved by the server first; the screen shows it only after the
  // server says OK, by reading the bookings again (so it is exactly what a reload would show). Returns an error
  // message, or null. The demo site (not connected) still changes only this screen.
  const saveLive = async (save: () => Promise<string | null>): Promise<string | null> => {
    const problem = await save();
    if (problem) return problem;
    try {
      const [list] = await Promise.all([staffApi.loadPreorders(), openReference ? loadOpened(openReference) : null]);
      setPreorders(list);
    } catch { return 'Saved, but the list could not be refreshed. Reload the page.'; }
    return null;
  };
  const change = async (reference: string, to: StaffAction, extra: { reason?: string; section?: string } = {}): Promise<string | null> => {
    if (staffApi.isLive) {
      return saveLive(() => to === 'confirmed' ? staffApi.confirmPreorder(reference, extra.section ?? null)
        : to === 'cancelled' ? staffApi.cancelPreorder(reference, extra.reason ?? '')
        : staffApi.completePreorder(reference));
    }
    setPreorders(list => list.map(item => item.reference !== reference ? item
      : applyTransition(extra.section ? { ...item, section: extra.section } : item, to, actor, new Date(), extra.reason)));
    return null;
  };
  const saveSection = async (reference: string, section: string): Promise<string | null> => {
    if (staffApi.isLive) return saveLive(() => staffApi.setSection(reference, section));
    const item = preorders.find(candidate => candidate.reference === reference);
    if (item) void edit(reference, { ...draftOf(item), section });
    return null;
  };
  // Step 2c (BE-034): the real site saves the edit on the server first, then reads the bookings again.
  const edit = async (reference: string, draft: EditDraft): Promise<string | null> => {
    if (staffApi.isLive) {
      // The edit needs the full booking (lines and version), which only the opened booking has.
      const item = opened?.reference === reference ? opened.preorder : null;
      return item ? saveLive(() => staffApi.editPreorder(item, draft)) : 'This request was not found. Reload the page.';
    }
    const at = new Date();
    setPreorders(list => list.map(item => item.reference === reference ? applyEdit(item, draft, actor, at) : item));
    return null;
  };

  const showSignIn = !signedIn || route.name === 'sign-in';
  // FE-238: everything below works on the signed-in account's outlet only (list, search, busy days, detail).
  const mine = account ? preorders.filter(item => item.outletId === activeOutlet) : [];
  // FE-284: the waiting count shows beside Requests in the menu, on the phone menu button and in the tab title,
  // so staff see new requests from any page or with the tab in the background. Numbers and words, not colour only.
  const waitingCount = countWaiting(mine, today);
  useEffect(() => {
    const base = account ? `Staff · ${outletName(activeOutlet)}` : 'Staff requests | Nifayyi';
    document.title = account && waitingCount > 0 ? `(${waitingCount}) ${base}` : base;
  }, [account, activeOutlet, waitingCount]);
  // Live: the booking read in full, shown only when it belongs to the outlet being viewed. Demo: from the sample list.
  const selected = route.name !== 'detail' ? undefined
    : staffApi.isLive ? (opened?.reference === route.reference && opened.preorder?.outletId === activeOutlet ? opened.preorder : undefined)
    : mine.find(item => item.reference === route.reference);
  const detailLoading = route.name === 'detail' && ((staffApi.isLive && !selected && (!opened || opened.reference !== route.reference || (!opened.done && !opened.failed)))
    || (menuState === 'loading' && !(staffApi.isLive && opened?.reference === route.reference && opened.failed)));
  const detailFailed = route.name === 'detail' && ((staffApi.isLive && !selected && opened?.reference === route.reference && opened.failed) || menuState === 'failed');
  // When the opened booking arrives its page heading is new, so keyboard and screen-reader focus moves to it.
  useEffect(() => { if (route.name === 'detail' && !detailLoading) heading.current?.focus({ preventScroll: true }); }, [detailLoading]); // eslint-disable-line react-hooks/exhaustive-deps

  // FE-272 (user, 24 Nov 2026: "a generic design that looks like an actual admin website, easy to learn"): a standard
  // admin shell. Desktop: a dark sidebar with the pages and a top bar with the signed-in staff member. Phones: the
  // sidebar slides in from the menu button.
  const nav = [
    { href: '#/overview', label: 'Overview', icon: LayoutDashboard, current: route.name === 'overview' },
    { href: '#/requests', label: 'Requests', icon: ClipboardList, count: waitingCount, current: route.name === 'list' || route.name === 'detail' },
    { href: `#/days/${lastDay}`, label: 'Calendar', icon: CalendarDays, current: route.name === 'days' },
  ];
  return <div className={`staff${showSignIn ? '' : ' signed-in'}${menuOpen ? ' menu-open' : ''}`}>
    {/* FE-231: the address hash is the router, so this link must not change it. */}
    <a className="skip-link" href="#main" onClick={event => { event.preventDefault(); main.current?.focus(); }}>Skip to content</a>
    {!showSignIn && <aside className="sidebar" id="staff-sidebar" aria-label="Staff menu">
      {/* FE-279 (anti-AI-look review): a light sidebar with the logo straight on it, and the outlet named once here.
          The admin picks the outlet here too. */}
      <div className="staff-brand"><OutletMark className="brand-logo" outletId={activeOutlet} />
        {account!.outletId
          ? <p className="brand-outlet">{outletName(activeOutlet)}</p>
          : <label className="outlet-switch"><span className="brand-outlet">Outlet (admin)</span>
          <select value={outletChoice} onChange={event => { setOutletChoice(event.target.value); if (route.name === 'detail') go('/requests'); }}>
            {outlets.map(outlet => <option key={outlet.id} value={outlet.id}>{outlet.shortName}</option>)}
          </select></label>}</div>
      <button type="button" className="sidebar-close" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={20} aria-hidden="true" /></button>
      <nav className="side-nav" aria-label="Staff">
        {nav.map(item => <a key={item.label} href={item.href} aria-current={item.current ? 'page' : undefined}>
          <item.icon size={19} strokeWidth={1.9} aria-hidden="true" />{item.label}
          {'count' in item && item.count ? <span className="nav-count">{item.count}<span className="visually-hidden"> waiting</span></span> : null}</a>)}
      </nav>
    </aside>}
    {menuOpen && <div className="sidebar-scrim" onClick={() => setMenuOpen(false)} aria-hidden="true" />}
    <div className="app-main">
    {!showSignIn && <header className="topbar">
      <button type="button" className="menu-button" aria-expanded={menuOpen} aria-controls="staff-sidebar" onClick={() => setMenuOpen(true)}><Menu size={22} aria-hidden="true" /><span className="visually-hidden">Open menu</span>
        {waitingCount > 0 && <span className="menu-count">{waitingCount}<span className="visually-hidden"> requests waiting</span></span>}</button>
      {/* On phones the sidebar is hidden, so the outlet is named here instead (hidden on wider screens). */}
      <p className="topbar-outlet">{outletName(activeOutlet)}</p>
      <div className="staff-account">
        <span className="staff-user">{actor}</span>
        <button type="button" className="sign-out" onClick={signOut}><LogOut size={18} strokeWidth={1.9} aria-hidden="true" /><span>Sign out</span></button>
      </div>
    </header>}
    <main id="main" ref={main} tabIndex={-1}>
      {checkingSession ? <section className="staff-page sign-in"><p role="status">Loading…</p></section>
        : showSignIn ? <SignIn headingRef={heading} onSubmit={submitSignIn} notice={notice} />
        : route.name === 'overview'
          ? <Overview headingRef={heading} preorders={mine} today={today} onOpenList={openList} />
        : route.name === 'days'
          ? <Calendar headingRef={heading} preorders={mine} today={today} date={route.date ?? today} />
        : route.name === 'detail'
          ? (detailLoading ? <section className="staff-page"><h1 ref={heading} tabIndex={-1}>Request {route.reference}</h1><p role="status">Loading…</p></section>
            : detailFailed ? <section className="staff-page"><h1 ref={heading} tabIndex={-1}>Request {route.reference}</h1><p role="alert">Could not load this request. Check the internet connection.</p><p><button type="button" className="small-button" onClick={() => { if (menuState === 'failed') loadMenu(); if (staffApi.isLive && opened?.failed) { setOpened({ reference: route.reference, preorder: null, failed: false, done: false }); void loadOpened(route.reference); } }}>Try again</button></p></section>
            : selected ? <RequestDetail key={selected.reference} back={backTo} headingRef={heading} preorder={selected} today={today} leaveGuard={leaveGuard} onChange={change} onSetSection={saveSection} onEdit={edit} staffName={actor} />
            : <section className="staff-page"><h1 ref={heading} tabIndex={-1}>Request not found</h1><p>There is no request {route.reference} at {outletName(activeOutlet)}.</p><p><a href="#/requests">Back to requests</a></p></section>)
          : <RequestList headingRef={heading} preorders={mine} today={today} filters={filters} onFilters={setFilters} />}
    </main>
    </div>
  </div>;
}
