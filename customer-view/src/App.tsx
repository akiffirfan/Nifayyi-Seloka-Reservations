import { DoorClosed, Images, Maximize2, Pencil, Store, Users } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { bookingTimes, kualaLumpurNow, formatVisitDate, formatVisitTime, validateVisit, earliestBookingDate, minDaysAhead, minGroupSize, roomGuestLimits, guestRange } from './visit';
import type { Visit, VisitErrors } from './visit';
import type { BrandSite } from './site';
import { getOutletIdentity } from './site';
import Preorder from './Preorder';
import ArrivalTime from './ArrivalTime';
import Review from './Review';
import { basketLines, changeQuantity, money, replaceLine, wholeMoney } from './menu';
import type { Basket, MenuItem } from './menu';
import type { Choices } from './options';
import type { Contact } from './request';
import { noExtras, roomTerms, roomsFor } from './rooms';
import type { Extras, Room } from './rooms';
import RoomGallery from './RoomGallery';
import { revealField } from './reveal';
import ConfirmDialog from './ConfirmDialog';
import DatePicker from './DatePicker';
import CopyReference from './CopyReference';
import { recentRequests } from './recent-requests';

// FE-169: room prices use money() like the rest of the site (RM 1,000.00); forward buttons have no arrow.

// FE-146: each outlet has its own page, so the outlet is fixed by the address and there is no outlet chooser.
export default function App({ site, outletId }: { site: BrandSite; outletId: string }) {
  // FE-335 (1 Dec 2026): this brand's menus only, downloaded in the background as the page opens so step 1 shows at once.
  // Until it arrives every outlet's menu is empty: the basket can only fill on step 2, and step 2 waits for the menu.
  const [menuLookup, setMenuLookup] = useState<((outletId: string) => MenuItem[]) | null>(null);
  const [menuFailed, setMenuFailed] = useState(false);
  const menuRef = useRef(menuLookup);
  menuRef.current = menuLookup;
  const getMenu = (outletId: string): MenuItem[] => menuRef.current ? menuRef.current(outletId) : [];
  function loadMenu() {
    setMenuFailed(false);
    site.loadMenu().then(lookup => setMenuLookup(() => lookup), () => setMenuFailed(true));
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(loadMenu, []);
  // FE-174: starts at the 15-guest minimum (user). FE-218: an outlet with only one card (Warung Kafe, later Seloka)
  // has its main dining area chosen on load.
  const [visit, setVisit] = useState<Visit>(() => { const only = roomsFor(outletId); return { outlet: outletId, room: only.length === 1 ? only[0].id : '', date: '', time: '', guests: String(minGroupSize) }; });
  const [errors, setErrors] = useState<VisitErrors>({});
  const [step, setStep] = useState<1 | 2 | 3>(1);
  // FE-246: a review-step line's Edit returns to the menu with that line open in place
  const [editKey, setEditKey] = useState<string | null>(null);
  // FE-266: once the booking is sent, the success screen stands alone (no steps, heading or Edit buttons)
  const [submitted, setSubmitted] = useState(false);
  const [contact, setContact] = useState<Contact>({ name: '', phone: '', notes: '' });
  const [extras, setExtras] = useState<Extras>(noExtras);
  const [galleryRoom, setGalleryRoom] = useState<Room | null>(null);
  // FE-132: the outlet photo opens full size
  const [sceneOpen, setSceneOpen] = useState(false);
  const [basket, setBasket] = useState<Basket>({});
  // FE-124: on phones and tablets the basket opens as its own screen (Odaring style); on desktop it sits on the right
  const [basketOpen, setBasketOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const selected = site.outlets.find((outlet) => outlet.id === visit.outlet);
  const identity = getOutletIdentity(site, visit.outlet);
  const times = bookingTimes(visit.date, undefined, visit.outlet);
  // FE-144: the app decides where each step starts. Without this, closing the phone basket screen (which goes one
  // history entry back) let the browser restore the old menu scroll position, so Review opened at its bottom.
  useEffect(() => { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; }, []);
  // FE-151: entries carry this page load's id. After a reload the React state is empty, so an older entry that says
  // "step 3" must not open step 3; it falls back to step 1. A step whose visit details are no longer valid
  // (changed after going back) also falls back to step 1 with the errors shown.
  const historySession = useRef(`${Date.now()}-${Math.random()}`);
  const visitRef = useRef(visit);
  visitRef.current = visit;
  const stepRef = useRef(step);
  stepRef.current = step;
  const draftRef = useRef(false);
  // F1 (test plan, 1 Dec 2026): once the booking is sent nothing is unsaved, so no leave warning after "Request sent".
  draftRef.current = Object.keys(basket).length > 0 && !submitted;
  // FE-258 (QA-025, 23 Nov 2026): Back/Forward must not reach the review step with an empty basket (after "Remove all")
  const basketRef = useRef(basket);
  basketRef.current = basket;
  // FE-154: iPhone Safari never shows the browser's "Leave site?" warning, so Back from step 1 (bottom button or
  // edge swipe) dropped a preorder silently. On the customer's first tap we put a "guard" entry under the page
  // (browsers skip history entries that were added without a tap, hence not on load). Back with dishes in the
  // basket lands on the guard: we stay, step forward again and ask with our own sheet. With no dishes, Back
  // simply continues past the guard and leaves as before.
  const guardArmed = useRef(false);
  useEffect(() => {
    const arm = () => {
      if (guardArmed.current) return;
      guardArmed.current = true;
      const current = history.state;
      history.replaceState({ nifayyiGuard: true, nifayyiSession: historySession.current }, '');
      history.pushState(current, '');
    };
    window.addEventListener('click', arm, true);
    window.addEventListener('keydown', arm, true);
    return () => { window.removeEventListener('click', arm, true); window.removeEventListener('keydown', arm, true); };
  }, []);
  useEffect(() => {
    history.replaceState({ ...history.state, nifayyiStep: 1, nifayyiSession: historySession.current }, '');
    const onPop = (event: PopStateEvent) => {
      const state = event.state as { nifayyiStep?: 1 | 2 | 3; nifayyiSession?: string; nifayyiGuard?: boolean } | null;
      if (state?.nifayyiGuard) {
        if (!draftRef.current) { history.back(); return; }
        history.pushState({ nifayyiStep: 1, nifayyiSession: historySession.current }, '');
        guardArmed.current = false; // re-arm on the next tap, so the following Back is guarded too
        if (stepRef.current !== 1) showStep(1);
        setConfirmLeave(true);
        return;
      }
      let target: 1 | 2 | 3 = state?.nifayyiSession === historySession.current ? state.nifayyiStep ?? 1 : 1;
      if (target > 1) {
        const validation = validateVisit(visitRef.current, site.outlets.map(outlet => outlet.id));
        if (Object.values(validation).some(Boolean)) { setErrors(validation); target = 1; }
        else if (target === 3 && !basketLines(getMenu(visitRef.current.outlet), basketRef.current).length) target = 2;
      }
      if (target !== state?.nifayyiStep || state?.nifayyiSession !== historySession.current) history.replaceState({ ...state, nifayyiStep: target, nifayyiSession: historySession.current }, '');
      if (stepRef.current !== target) showStep(target);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Leaving or reloading the page would lose an unsent preorder: let the browser ask first
  const hasDraft = Object.keys(basket).length > 0 && !submitted;
  // FE-154: the leave sheet opened by the phone's own Back (see the guard entry above). FE-155 removed the separate
  // on-page Back button (FE-150): the browser's Back already does this, and two back controls were repetitive.
  const [confirmLeave, setConfirmLeave] = useState(false);
  const leaving = useRef(false); // set once the customer confirmed, so the browser does not ask a second time
  useEffect(() => {
    if (!hasDraft) return;
    const warn = (event: BeforeUnloadEvent) => { if (leaving.current) return; event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasDraft]);
  function changeBasket(item: MenuItem, delta: number, choices?: Choices, note?: string) {
    setBasket(current => changeQuantity(current, item, delta, choices, note));
  }
  function update(field: Exclude<keyof Visit, 'outlet'>, value: string) {
    setVisit((current) => ({ ...current, [field]: value, ...(field === 'date' && !bookingTimes(value, undefined, current.outlet).includes(current.time) ? { time: '' } : {}) }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }
  // FE-215 (user, 19 Nov 2026: less confusing on phones): after a room or section is tapped, bring the "Date and
  // guests" card to the top of the screen. Only for a tap or click: arrow keys move between the choices, and
  // jumping away on every key press would lose the keyboard user's place. No scroll when the card is already
  // near the top of the screen.
  const visitSectionRef = useRef<HTMLFieldSetElement>(null);
  const roomTapped = useRef(false);
  function chooseRoom(roomId: string) {
    update('room', roomId);
    // FE-235 (user, 23 Nov 2026): choosing a room fills in its recommended group size (Dining Hall 40); customers may lower it.
    const fewest = roomsFor(visit.outlet).find(room => room.id === roomId)?.minGuests ?? 0;
    if (Number(visit.guests) < fewest) update('guests', String(fewest));
    if (!roomTapped.current) return;
    roomTapped.current = false;
    requestAnimationFrame(() => {
      const card = visitSectionRef.current;
      if (!card || card.getBoundingClientRect().top < window.innerHeight * 0.25) return;
      card.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    });
  }
  function continueToReview() {
    // FE-255 (user, 23 Nov 2026): an empty basket cannot be submitted, so the review step needs at least one dish
    if (!basketLines(getMenu(visit.outlet), basket).length) return;
    const validation = validateVisit(visit, site.outlets.map(outlet => outlet.id));
    setErrors(validation);
    const firstError = (['outlet', 'room', 'date', 'time', 'guests'] as const).find((field) => validation[field]);
    moveToStep(firstError ? 1 : 3);
    // FE-128: back on step 1, bring the first missing field into view once the form has rendered
    if (firstError) requestAnimationFrame(() => requestAnimationFrame(() => revealField(formRef.current?.querySelector<HTMLElement>(`[name="${firstError}"]`) ?? formRef.current?.querySelector<HTMLElement>('#visit-date'))));
  }
  // FE-151: every step change is a browser history entry, so the phone's Back (iPhone edge swipe, Android back)
  // returns to the previous step instead of leaving the outlet page and losing the preorder.
  // FE-258: `scroll: false` when the next step brings its own part into view (Edit on a review line opens that dish)
  function moveToStep(target: 1 | 2 | 3, scroll = true) {
    const entry = { ...history.state, nifayyiStep: target, nifayyiSession: historySession.current, nifayyiBasket: undefined };
    // From the phone basket screen, replace its entry so one Back still returns to the menu, not the closed basket.
    // F6 (test plan, 1 Dec 2026): a double tap calls this twice before the page redraws; when the current history entry
    // is already this step, replace it, so one phone Back still goes back one step.
    if (history.state?.nifayyiBasket || history.state?.nifayyiStep === target) history.replaceState(entry, ''); else history.pushState(entry, '');
    showStep(target, scroll);
  }
  function showStep(target: 1 | 2 | 3, scroll = true) {
    // The visit stays in this parent state while either step is displayed.
    setStep(target);
    setBasketOpen(false);
    requestAnimationFrame(() => {
      headingRef.current?.focus({ preventScroll: true });
      // FE-258 (QA-025, 23 Nov 2026): on phones this smooth scroll to the top of the step raced the opened dish's
      // own scroll (Preorder), so Edit on a dish far down the menu left the page at the top
      if (scroll) panelRef.current?.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        block: 'start',
      });
    });
  }
  function continueToPreorder(event: FormEvent) {
    event.preventDefault();
    const validation = validateVisit(visit, site.outlets.map((outlet) => outlet.id));
    setErrors(validation);
    const firstError = (['outlet', 'room', 'date', 'time', 'guests'] as const).find((field) => validation[field]);
    if (firstError) { revealField(formRef.current?.querySelector<HTMLElement>(`[name="${firstError}"]`) ?? (firstError === 'time' ? formRef.current?.querySelector<HTMLElement>('#visit-date') : null)); return; }
    moveToStep(2);
  }
  const outletRooms = roomsFor(visit.outlet);
  const chosenRoom = outletRooms.find(room => room.id === visit.room);
  // FE-347: the guest stepper stops at the chosen event room's lowest (Private Room 10, Dining Hall 35), else 15
  const fewestGuests = chosenRoom && chosenRoom.kind !== 'main' ? roomGuestLimits(chosenRoom).fewest : minGroupSize;
  const orderLines = step === 2 ? basketLines(getMenu(visit.outlet), basket) : [];
  const orderCount = orderLines.reduce((sum, line) => sum + line.quantity, 0);
  const orderSubtotal = orderLines.reduce((sum, line) => sum + line.totalSen, 0);
  // Visit strip (steps 2-3): restaurant, then when, then what. FE-080
  const summary = <div className="strip-text">
    <p className="strip-title">{selected?.name ?? 'Choose your outlet'}</p>
    <div className="strip-facts"><p className="strip-when"><span>{formatVisitDate(visit.date)}</span><span>{formatVisitTime(visit.time)}</span></p>
    <p className="strip-what">{[chosenRoom?.name, visit.guests ? `${visit.guests} ${visit.guests === '1' ? 'guest' : 'guests'}` : undefined].filter(Boolean).map(fact => <span key={fact}>{fact}</span>)}</p></div>
  </div>;
  return <div className={`brand-site ${site.id}`} data-outlet-theme={identity.appearance}>
    <a className="skip-link" href="#reservation">Skip to reservation</a>
    <header className="brand-header">
      <span className="brand-home"><img className={`outlet-logo ${visit.outlet}`} src={selected?.logo ?? '/logo.png'} alt={selected?.name ?? site.name} /></span>
    </header>
    <main className={`restaurant-layout step-${step}`}>
      <section className="restaurant-scene" aria-label={identity.caption}>
        <img key={identity.image} className="scene-photo" src={identity.image} srcSet={identity.image.endsWith('-1600.jpg') ? `${identity.image.replace('-1600.jpg', '-800.jpg')} 800w, ${identity.image} 1600w` : undefined} sizes="(max-width: 760px) 100vw, 1300px" alt={identity.imageAlt} fetchPriority="high" />
        {/* FE-169: the photo caption shows only where the outlet is. FE-172: the tagline on the photo is back (user: plain without it). */}
        <div className="scene-caption"><span>{selected?.detail ? `${selected.detail}, Ipoh, Perak` : 'Ipoh, Perak'}</span></div>
        {identity.welcome && <div className="scene-title"><p>{identity.welcome}</p></div>}
        <button type="button" className="scene-open" onClick={() => setSceneOpen(true)} aria-label={`View photo of ${identity.caption} full size`}><span className="scene-open-icon" aria-hidden="true"><Maximize2 size={18} strokeWidth={1.8} /></span></button>
      </section>
      {sceneOpen && <RoomGallery title={identity.caption} photos={[{ src: identity.image, caption: 'Ipoh, Perak' }]} onClose={() => setSceneOpen(false)} />}
      <section className="reservation-panel" id="reservation" ref={panelRef} aria-labelledby="reservation-heading">
        {!submitted && <ol className="booking-progress" aria-label="Reservation progress">
          <li className={step === 1 ? 'current' : 'complete'} aria-current={step === 1 ? 'step' : undefined}><span aria-hidden="true">1</span>Visit details</li>
          <li className={step === 2 ? 'current' : step === 3 ? 'complete' : ''} aria-current={step === 2 ? 'step' : undefined}><span aria-hidden="true">2</span>Preorder</li>
          <li className={step === 3 ? 'current' : ''} aria-current={step === 3 ? 'step' : undefined}><span aria-hidden="true">3</span>Review and submit</li>
        </ol>}
        <div className="step-content" key={step}>
        {/* FE-311 (user, 25 Nov 2026): a request sent from this device stays visible after a refresh or a later visit */}
        {step === 1 && !submitted && (() => {
          const recent = recentRequests(visit.outlet, kualaLumpurNow().date);
          return recent.length > 0 && <section className="recent-requests" aria-labelledby="recent-title">
            <h2 id="recent-title">{recent.length === 1 ? 'Your request' : 'Your requests'}</h2>
            <ul>{recent.map(item => <li key={item.reference}>
              <span className="recent-ref">{item.reference}</span>
              <span className="recent-when">{formatVisitDate(item.date)}, {formatVisitTime(item.time)}</span>
              <CopyReference reference={item.reference} /></li>)}</ul>
            <p>To change or cancel, WhatsApp us with the reference.</p>
          </section>;
        })()}
        {!submitted && <div className="reservation-intro">
          <h1 id="reservation-heading" ref={headingRef} tabIndex={-1}>{step === 3 ? 'Review your request' : step === 2 ? 'Preorder' : identity.heading}</h1>
          {step !== 2 && <p>{step === 3 ? 'Check your dishes and add your contact details.' : identity.description}</p>}
        </div>}
        {step > 1 && !submitted && <section className="visit-strip" aria-label="Your visit details">{summary}<button type="button" className="strip-edit" onClick={() => moveToStep(1)} aria-label="Edit visit details"><Pencil size={15} strokeWidth={2} aria-hidden="true" />Edit</button></section>}
        {step > 1 && !menuLookup ? <p className="menu-loading" role="status">{menuFailed ? <>The menu could not load. Check your connection, then <button type="button" onClick={loadMenu}>try again</button>.</> : 'Loading the menu…'}</p> : step === 3 ? <Review visit={visit} outletName={selected?.name ?? ''} outletIds={site.outlets.map(outlet => outlet.id)} menu={getMenu(visit.outlet)} basket={basket} contact={contact} onContact={setContact} extras={extras} onExtras={setExtras} onEditPreorder={() => moveToStep(2)} onEditLine={key => { setEditKey(key); moveToStep(2, false); }} onSubmitted={() => setSubmitted(true)} /> : step === 2 ? <><Preorder key={visit.outlet} menu={getMenu(visit.outlet)} editKey={editKey} onEditOpened={() => setEditKey(null)} outletName={selected?.name ?? ''} basket={basket} onQuantity={changeBasket} onReplace={(item, from, to) => setBasket(current => replaceLine(current, item, from, to))} onClear={() => setBasket({})} basketOpen={basketOpen} onBasketClose={() => setBasketOpen(false)} onContinue={continueToReview} />{/* FE-241 (user, 23 Nov 2026; foodpanda): below 1024px the order bar is a white strip fixed to the bottom edge with
            one button: count, "View your preorder", total. Continue to Review is on the basket screen. FE-255: no bar
            until there is a dish (an empty basket cannot be submitted). Hidden on desktop, where the basket panel is always shown. */}
        {orderCount > 0 && <div className="order-bar" role="region" aria-label="Order summary"><button type="button" className="primary-button order-bar-button" onClick={() => setBasketOpen(true)} aria-label={`View your preorder: ${orderCount} ${orderCount === 1 ? 'item' : 'items'}, ${money(orderSubtotal)}`}><span className="order-bar-count" aria-hidden="true">{orderCount}</span><span className="order-bar-label" aria-hidden="true">View your preorder</span><span className="order-bar-total" aria-hidden="true">{money(orderSubtotal)}</span></button></div>}</> : <form noValidate ref={formRef} onSubmit={continueToPreorder}>
          {outletRooms.length > 0 && <fieldset className="room-section" aria-describedby={errors.room ? 'room-error' : 'room-help'}>
            {/* FE-218: one card (Warung Kafe) is already chosen, so it is not a question there */}
            <legend>{outletRooms.length > 1 ? <>Choose your room or area<span className="req" aria-hidden="true">*</span></> : 'Seating'}</legend>
            {/* FE-182: the error sits under the heading (not below the last card) so it shows when the page scrolls here */}
            {errors.room && <p className="field-error" id="room-error" role="alert">{errors.room}</p>}
            {/* FE-159: two groups. Event rooms have a 3-hour slot, minimum spend and weekday/weekend rates; the main
                dining area has no time limit and no minimum spend (FE-218: one card, staff choose the section). */}
            {([
              // FE-162: the floor is part of the heading (user, 17 Nov 2026: rooms are upstairs, sections downstairs)
              ['rooms', 'Event rooms upstairs', outletRooms.filter(room => room.kind !== 'main'),
                `Each booking is for ${outletRooms.find(room => room.hours !== null)?.hours ?? 3} hours. ${visit.date ? 'Prices shown for your chosen date.' : 'Weekend rates apply on Saturday and Sunday.'}`],
              // FE-218: the card itself says staff choose the section (room.note). The group title is only needed beside
              // event rooms; an outlet with just this card shows it under the "Seating" legend alone.
              ['sections', outletRooms.some(room => room.kind !== 'main') ? 'Main dining area downstairs' : '', outletRooms.filter(room => room.kind === 'main'), ''],
            ] as const).filter(([, , group]) => group.length > 0).map(([key, title, group, notice], groupIndex) => <div key={key} className="room-group">
              {/* FE-205 (user, 18 Nov 2026: on phones the rooms, sections and date ran together): a grey band between parts */}
              {groupIndex > 0 && <div className="step-divider" aria-hidden="true" />}
              {title && <p className="room-group-title" id={`room-group-${key}`}>{title}</p>}
              {notice && <p className="booking-notice" id={key === 'rooms' ? 'room-help' : 'section-help'}>{notice}</p>}
              <div className="room-options" role="group" aria-labelledby={title ? `room-group-${key}` : undefined}>{group.map(room => { const terms = roomTerms(room, visit.date);
                // One price for every day (sections): no weekday/weekend columns.
                const sameEveryDay = room.minSpendSen.weekday === room.minSpendSen.weekend && room.depositSen.weekday === room.depositSen.weekend;
                return <div key={room.id} className={`room-option${visit.room === room.id ? ' is-selected' : ''}`}>
              {room.gallery.length
                ? <button type="button" className="room-photo" onClick={() => setGalleryRoom(room)} aria-label={`View ${room.gallery.length} photos of the ${room.name}`}>
                    <img src={room.image ?? room.gallery[0].src} alt="" width="960" height="540" loading="lazy" decoding="async" />
                    <span className="room-photo-count"><Images size={15} aria-hidden="true" />{room.gallery.length} photos</span>
                  </button>
                : room.kind === 'main' ? null // FE-159/FE-220: main dining area cards have no photo, so they are text only (no empty grey block)
                : <span className="room-photo" aria-hidden="true">{room.kind === 'private' ? <DoorClosed size={30} strokeWidth={1.5} /> : <Users size={30} strokeWidth={1.5} />}</span>}
              <label className="room-body" onPointerDown={() => { roomTapped.current = true; }}>
              <input className="outlet-radio" type="radio" name="room" value={room.id} checked={visit.room === room.id} onChange={() => chooseRoom(room.id)} onKeyDown={() => { roomTapped.current = false; }} aria-invalid={Boolean(errors.room)} />
                <span className="room-title"><span className="room-radio" aria-hidden="true" /><strong>{room.name}</strong><span className="room-capacity">{guestRange(room)}</span></span>
                {room.features.length > 0 && <span className="room-features">{(text => text.charAt(0).toUpperCase() + text.slice(1))(room.features.join(', '))}</span>}
                {room.note && <span className="room-note">{room.note}</span>}
                {/* FE-161: main dining area cards show no price box (user, 17 Nov 2026); a deposit shows on the review step */}
                {room.kind === 'main' ? null
                  : sameEveryDay
                  ? <span className="room-prices">
                      <span>Min. spend</span><strong>{room.minSpendSen.weekday ? wholeMoney(room.minSpendSen.weekday) : 'None'}</strong>
                      <span>Deposit</span><strong>{wholeMoney(room.depositSen.weekday)}</strong>
                    </span>
                  : visit.date
                  ? <span className="room-prices">
                      <span className="room-price-head">{terms.weekend ? 'Weekend rate' : 'Weekday rate'}</span><span />
                      <span>Min. spend</span><strong>{wholeMoney(terms.minSpendSen)}</strong>
                      <span>Deposit</span><strong>{wholeMoney(terms.depositSen)}</strong>
                    </span>
                  : <span className="room-prices three">
                      <span /><span className="room-price-head">Weekday</span><span className="room-price-head">Weekend</span>
                      <span>Min. spend</span><strong>{wholeMoney(room.minSpendSen.weekday)}</strong><strong>{wholeMoney(room.minSpendSen.weekend)}</strong>
                      <span>Deposit</span><strong>{wholeMoney(room.depositSen.weekday)}</strong><strong>{wholeMoney(room.depositSen.weekend)}</strong>
                    </span>}
                {/* FE-176: a radio circle by the name shows the choice (like the equipment options); the Select/Selected pill is gone */}
              </label>
            </div>; })}</div>
            </div>)}
            {galleryRoom && <RoomGallery title={galleryRoom.name} photos={galleryRoom.gallery} onClose={() => setGalleryRoom(null)} />}
          </fieldset>}
          {outletRooms.length > 0 && <div className="step-divider" aria-hidden="true" />}
          <fieldset className="visit-section" ref={visitSectionRef}>
            <legend>Date and guests</legend>
            <p className="booking-notice" id="time-help">For {minGroupSize} or more guests. Book at least {minDaysAhead} days ahead.</p>
            <div className="field-grid">
              <div className="field"><label id="visit-date-label" htmlFor="visit-date">Visit date<span className="req" aria-hidden="true">*</span></label><DatePicker id="visit-date" name="date" labelId="visit-date-label" value={visit.date} min={earliestBookingDate()} onChange={value => update('date', value)} invalid={Boolean(errors.date)} describedBy={errors.date ? 'date-error' : undefined} note={`Book at least ${minDaysAhead} days ahead.`} />{errors.date && <p className="field-error" id="date-error" role="alert">{errors.date}</p>}</div>
              <div className="field guest-field"><label htmlFor="visit-guests">Guests<span className="req" aria-hidden="true">*</span></label><div className="guest-stepper"><button type="button" aria-label="Fewer guests" disabled={Number(visit.guests) <= fewestGuests} onClick={() => update('guests', String(Math.max(fewestGuests, (Number(visit.guests) || fewestGuests) - 1)))}>−</button><input id="visit-guests" name="guests" type="number" min={fewestGuests} step="1" inputMode="numeric" required value={visit.guests} placeholder="0" onChange={(event) => update('guests', event.target.value)} aria-invalid={Boolean(errors.guests)} aria-describedby={errors.guests ? 'guests-error' : undefined} /><button type="button" aria-label="More guests" onClick={() => update('guests', String(Number(visit.guests) >= fewestGuests ? Number(visit.guests) + 1 : fewestGuests))}>+</button></div>{errors.guests && <p className="field-error" id="guests-error" role="alert">{errors.guests}</p>}</div>
              <div className="field time-field"><span className="field-label" id="visit-time-label">Arrival time<span className="req" aria-hidden="true">*</span></span><ArrivalTime labelId="visit-time-label" value={times.includes(visit.time) ? visit.time : ''} times={times} onChange={value => update('time', value)} invalid={Boolean(errors.time)} describedBy={errors.time ? 'time-error' : 'time-help'} />{errors.time && <p className="field-error" id="time-error" role="alert">{errors.time}</p>}</div>
            </div>
          </fieldset>
          {/* FE-192: grey until room, date, time and guests are all valid; tapping it still shows what is missing */}
          <button type="submit" className={`primary-button${Object.values(validateVisit(visit, site.outlets.map(outlet => outlet.id))).some(Boolean) ? ' is-incomplete' : ''}`}>Continue to Preorder</button>
        </form>}
        
        </div>
      </section>
      {confirmLeave && <ConfirmDialog icon={<Store size={22} strokeWidth={1.8} />}
        question={`Do you want to leave this page? Your preorder at ${selected?.name ?? 'this restaurant'} will be removed.`}
        danger confirmLabel="Leave" onCancel={() => setConfirmLeave(false)}
        onConfirm={() => { leaving.current = true; window.location.assign('/'); }} />}
    </main>
  </div>;
}
