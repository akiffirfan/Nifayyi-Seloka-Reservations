import { DoorClosed, Images, Maximize2, ShoppingBag, Users } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { bookingTimes, formatVisitDate, formatVisitTime, validateVisit, earliestBookingDate, minDaysAhead } from './visit';
import type { Visit, VisitErrors } from './visit';
import type { BrandSite } from './site';
import { getOutletIdentity } from './site';
import Preorder from './Preorder';
import ArrivalTime from './ArrivalTime';
import Review from './Review';
import { basketLines, changeQuantity, money } from './menu';
import { getMenu } from './nifayyi-menu';
import type { Basket, MenuItem } from './menu';
import type { Choices } from './options';
import type { Contact } from './request';
import { noExtras, roomTerms, roomsFor } from './rooms';
import type { Extras, Room } from './rooms';
import RoomGallery from './RoomGallery';
import ConfirmDialog from './ConfirmDialog';
import UndoToast from './UndoToast';
import { revealField } from './reveal';

/** Whole-ringgit amounts for room cards, e.g. RM1,200. */
const ringgit = (sen: number) => `RM${(sen / 100).toLocaleString('en-MY', { maximumFractionDigits: 2 })}`;
function Arrow() { return <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M4 12h15M13 5l7 7-7 7" /></svg>; }
function LocationPin() { return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" /><circle cx="12" cy="10" r="2.5" /></svg>; }

export default function App({ site }: { site: BrandSite }) {
  const [visit, setVisit] = useState<Visit>({ outlet: '', room: '', date: '', time: '', guests: '' });
  const [errors, setErrors] = useState<VisitErrors>({});
  const [step, setStep] = useState<1 | 2 | 3>(1);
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
  const times = bookingTimes(visit.date);
  // FE-137: changes that lose something ask first (in-app dialog); a dish removed from the basket offers Undo
  const [pendingOutlet, setPendingOutlet] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ message: string; basket: Basket } | null>(null);
  const clearUndo = useCallback(() => setUndo(null), []);
  // Leaving or reloading the page would lose an unsent preorder: let the browser ask first
  const hasDraft = Object.keys(basket).length > 0;
  useEffect(() => {
    if (!hasDraft) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasDraft]);
  function changeBasket(item: MenuItem, delta: number, choices?: Choices, note?: string) {
    const next = changeQuantity(basket, item, delta, choices, note);
    // a line disappeared: offer Undo; any other change ends the Undo offer so it never restores a stale basket
    setUndo(Object.keys(next).length < Object.keys(basket).length ? { message: `Removed ${item.name}.`, basket } : null);
    setBasket(next);
  }
  function update(field: keyof Visit, value: string) {
    if (field === 'outlet' && value !== visit.outlet && Object.keys(basket).length) { setPendingOutlet(value); return; }
    applyUpdate(field, value);
  }
  function applyUpdate(field: keyof Visit, value: string) {
    if (field === 'outlet' && value !== visit.outlet) setBasket({});
    setVisit((current) => ({ ...current, [field]: value, ...(field === 'date' && !bookingTimes(value).includes(current.time) ? { time: '' } : {}), ...(field === 'outlet' ? { room: '' } : {}) }));
    if (field === 'outlet') setExtras(noExtras);
    setErrors((current) => ({ ...current, [field]: undefined }));
  }
  function continueToReview() {
    const validation = validateVisit(visit, site.outlets.map(outlet => outlet.id));
    setErrors(validation);
    const firstError = (['outlet', 'room', 'date', 'time', 'guests'] as const).find((field) => validation[field]);
    moveToStep(firstError ? 1 : 3);
    // FE-128: back on step 1, bring the first missing field into view once the form has rendered
    if (firstError) requestAnimationFrame(() => requestAnimationFrame(() => revealField(formRef.current?.querySelector<HTMLElement>(`[name="${firstError}"]`) ?? formRef.current?.querySelector<HTMLElement>('#visit-date'))));
  }
  function moveToStep(target: 1 | 2 | 3) {
    // The visit stays in this parent state while either step is displayed.
    setStep(target);
    setBasketOpen(false);
    requestAnimationFrame(() => {
      headingRef.current?.focus({ preventScroll: true });
      panelRef.current?.scrollIntoView({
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
      <a className="brand-home" href="/" aria-label={`${site.name} home`}><img src="/logo.png" alt={site.name} width={128} height="72" /></a>
    </header>
    <main className={`restaurant-layout step-${step}`}>
      <section className="restaurant-scene" aria-label={identity.caption}>
        <img key={identity.image} className="scene-photo" src={identity.image} srcSet={identity.image.endsWith('-1600.jpg') ? `${identity.image.replace('-1600.jpg', '-800.jpg')} 800w, ${identity.image} 1600w` : undefined} sizes="(max-width: 760px) 100vw, 1300px" alt={identity.imageAlt} fetchPriority="high" />
        <div className="scene-caption"><span>{identity.caption}</span><span>Ipoh, Perak</span></div>
        <div className="scene-title"><p>{identity.welcome}</p></div>
        <button type="button" className="scene-open" onClick={() => setSceneOpen(true)} aria-label={`View photo of ${identity.caption} full size`}><span className="scene-open-icon" aria-hidden="true"><Maximize2 size={18} strokeWidth={1.8} /></span></button>
      </section>
      {sceneOpen && <RoomGallery title={identity.caption} photos={[{ src: identity.image, caption: 'Ipoh, Perak' }]} onClose={() => setSceneOpen(false)} />}
      <section className="reservation-panel" id="reservation" ref={panelRef} aria-labelledby="reservation-heading">
        <ol className="booking-progress" aria-label="Reservation progress">
          <li className={step === 1 ? 'current' : 'complete'} aria-current={step === 1 ? 'step' : undefined}><span aria-hidden="true">1</span>Visit details</li>
          <li className={step === 2 ? 'current' : step === 3 ? 'complete' : ''} aria-current={step === 2 ? 'step' : undefined}><span aria-hidden="true">2</span>Preorder</li>
          <li className={step === 3 ? 'current' : ''} aria-current={step === 3 ? 'step' : undefined}><span aria-hidden="true">3</span>Review &amp; Submit Request</li>
        </ol>
        <div className="step-content" key={step}>
        <div className="reservation-intro">
          <h1 id="reservation-heading" ref={headingRef} tabIndex={-1}>{step === 3 ? 'Review your request' : step === 2 ? 'Preorder' : identity.heading}</h1>
          <p>{step === 3 ? 'Bring it all together. Check your dishes and tell us how to reach you.' : step === 2 ? 'Your visit details stay with your preorder. You can edit them before submitting your request.' : identity.description}</p>
        </div>
        {step > 1 && <section className="visit-strip" aria-label="Your visit details">{summary}<button type="button" className="strip-edit" onClick={() => moveToStep(1)} aria-label="Edit visit details">Edit</button></section>}
        {step === 3 ? <Review visit={visit} outletIds={site.outlets.map(outlet => outlet.id)} menu={getMenu(visit.outlet)} basket={basket} contact={contact} onContact={setContact} extras={extras} onExtras={setExtras} onEditPreorder={() => moveToStep(2)} /> : step === 2 ? <><Preorder key={visit.outlet} outlet={visit.outlet} outletName={selected?.name ?? ''} basket={basket} onQuantity={changeBasket} onReplace={(item, from, to) => setBasket(current => { const removed = changeQuantity(current, item, -from.quantity, from.choices, from.note); const next = changeQuantity(removed, item, to.quantity, to.choices, to.note); return next === removed ? current : next; })} basketOpen={basketOpen} onBasketClose={() => setBasketOpen(false)} onContinue={continueToReview} /><div className="order-bar" role="region" aria-label="Order summary"><button type="button" className="order-bar-summary" onClick={() => setBasketOpen(true)} aria-label={orderCount ? `View your preorder: ${orderCount} ${orderCount === 1 ? 'item' : 'items'}, ${money(orderSubtotal)}` : 'View your preorder: no dishes yet'}><span className="order-bar-icon" aria-hidden="true"><ShoppingBag size={22} strokeWidth={1.8} /><span className="basket-count">{orderCount}</span></span><span className="order-bar-text" aria-hidden="true"><strong>{orderCount ? money(orderSubtotal) : 'No dishes yet'}</strong><span>{orderCount ? `View ${orderCount} ${orderCount === 1 ? 'item' : 'items'}` : 'Add dishes or continue'}</span></span></button><button type="button" className="primary-button order-bar-continue" onClick={continueToReview}><span><span className="wide-only">Continue to </span>Review</span><Arrow /></button></div></> : <form noValidate ref={formRef} onSubmit={continueToPreorder}>
          <fieldset className="outlet-section" aria-describedby={errors.outlet ? 'outlet-error' : undefined}>
            <legend>Where would you like to dine?<span className="req" aria-hidden="true">*</span></legend>
            <div className="outlet-options">{site.outlets.map((outlet) => <label key={outlet.id} className={`outlet-option${outlet.identity ? ' has-photo' : ''}${visit.outlet === outlet.id ? ' is-selected' : ''}`}>
              <input className="outlet-radio" type="radio" name="outlet" value={outlet.id} checked={visit.outlet === outlet.id} required onChange={() => update('outlet', outlet.id)} aria-invalid={Boolean(errors.outlet)} aria-describedby={errors.outlet ? 'outlet-error' : undefined} />
              {outlet.identity && <span className="outlet-photo"><img src={outlet.identity.image} alt="" loading="lazy" /></span>}
              <span className="outlet-card-top"><span className="location-badge"><LocationPin />{outlet.detail}</span><span className="selection-marker" aria-hidden="true">{visit.outlet === outlet.id && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>}</span></span>
              <strong className="outlet-name">{outlet.name}</strong>
              <span className="outlet-card-bottom"><span className="selection-label">{visit.outlet === outlet.id ? 'Selected' : 'Choose this outlet'}</span>{visit.outlet !== outlet.id && <Arrow />}</span>
            </label>)}</div>
            {errors.outlet && <p className="field-error" id="outlet-error" role="alert">{errors.outlet}</p>}
          </fieldset>
          {outletRooms.length > 0 && <fieldset className="room-section" aria-describedby={errors.room ? 'room-error' : 'room-help'}>
            <legend>Choose your room<span className="req" aria-hidden="true">*</span></legend>
            <p className="booking-notice" id="room-help">Each booking is for {outletRooms[0].hours} hours. {visit.date ? 'Prices shown for your chosen date.' : 'Weekend rates apply on Saturday and Sunday.'}</p>
            <div className="room-options">{outletRooms.map(room => { const terms = roomTerms(room, visit.date); return <div key={room.id} className={`room-option${visit.room === room.id ? ' is-selected' : ''}`}>
              {room.gallery.length
                ? <button type="button" className="room-photo" onClick={() => setGalleryRoom(room)} aria-label={`View ${room.gallery.length} photos of the ${room.name}`}>
                    <img src={room.image ?? room.gallery[0].src} alt="" width="960" height="540" loading="lazy" decoding="async" />
                    <span className="room-photo-count"><Images size={15} aria-hidden="true" />{room.gallery.length} photos</span>
                  </button>
                : <span className="room-photo" aria-hidden="true">{room.kind === 'private' ? <DoorClosed size={30} strokeWidth={1.5} /> : <Users size={30} strokeWidth={1.5} />}</span>}
              <label className="room-body">
              <input className="outlet-radio" type="radio" name="room" value={room.id} checked={visit.room === room.id} onChange={() => update('room', room.id)} aria-invalid={Boolean(errors.room)} />
                <span className="room-title"><strong>{room.name}</strong><span className="room-capacity">Up to {room.capacity} guests</span></span>
                <span className="room-features">{room.features.join(' · ')}</span>
                {visit.date
                  ? <span className="room-prices">
                      <span className="room-price-head">{terms.weekend ? 'Weekend rate' : 'Weekday rate'}</span><span />
                      <span>Min. spend</span><strong>{ringgit(terms.minSpendSen)}</strong>
                      <span>Deposit</span><strong>{ringgit(terms.depositSen)}</strong>
                    </span>
                  : <span className="room-prices three">
                      <span /><span className="room-price-head">Weekday</span><span className="room-price-head">Weekend</span>
                      <span>Min. spend</span><strong>{ringgit(room.minSpendSen.weekday)}</strong><strong>{ringgit(room.minSpendSen.weekend)}</strong>
                      <span>Deposit</span><strong>{ringgit(room.depositSen.weekday)}</strong><strong>{ringgit(room.depositSen.weekend)}</strong>
                    </span>}
                <span className="room-select-hint">{visit.room === room.id ? 'Selected' : 'Select this room'}</span>
              </label>
            </div>; })}</div>
            {galleryRoom && <RoomGallery title={galleryRoom.name} photos={galleryRoom.gallery} onClose={() => setGalleryRoom(null)} />}
            {errors.room && <p className="field-error" id="room-error" role="alert">{errors.room}</p>}
          </fieldset>}
          <fieldset className="visit-section">
            <legend>Make it a date.</legend>
            {!selected && <p className="selected-context">Select a restaurant, then tell us your plans.</p>}
            <p className="booking-notice" id="time-help">Bookings open {minDaysAhead} days in advance. Choose a date to see available times.</p>
            <div className="field-grid">
              <div className="field"><label htmlFor="visit-date">Visit date<span className="req" aria-hidden="true">*</span></label><div className={`date-input${visit.date ? '' : ' is-empty'}`}><input id="visit-date" name="date" type="date" required min={earliestBookingDate()} value={visit.date} onChange={(event) => update('date', event.target.value)} aria-invalid={Boolean(errors.date)} aria-describedby={errors.date ? 'date-error' : undefined} /><span className="date-placeholder" aria-hidden="true">{visit.date ? visit.date.split('-').reverse().join('/') : 'dd/mm/yyyy'}</span></div>{errors.date && <p className="field-error" id="date-error" role="alert">{errors.date}</p>}</div>
              <div className="field guest-field"><label htmlFor="visit-guests">Guests<span className="req" aria-hidden="true">*</span></label><div className="guest-stepper"><button type="button" aria-label="Fewer guests" disabled={Number(visit.guests) <= 1} onClick={() => update('guests', String(Math.max(1, (Number(visit.guests) || 1) - 1)))}>−</button><input id="visit-guests" name="guests" type="number" min="1" step="1" inputMode="numeric" required value={visit.guests} placeholder="0" onChange={(event) => update('guests', event.target.value)} aria-invalid={Boolean(errors.guests)} aria-describedby={errors.guests ? 'guests-error' : undefined} /><button type="button" aria-label="More guests" disabled={Boolean(chosenRoom) && Number(visit.guests) >= (chosenRoom?.capacity ?? 0)} onClick={() => update('guests', String((Number(visit.guests) || 0) + 1))}>+</button></div>{errors.guests && <p className="field-error" id="guests-error" role="alert">{errors.guests}</p>}</div>
              <div className="field time-field"><span className="field-label" id="visit-time-label">Arrival time<span className="req" aria-hidden="true">*</span></span><ArrivalTime labelId="visit-time-label" value={times.includes(visit.time) ? visit.time : ''} times={times} onChange={value => update('time', value)} invalid={Boolean(errors.time)} describedBy={errors.time ? 'time-error' : 'time-help'} />{errors.time && <p className="field-error" id="time-error" role="alert">{errors.time}</p>}</div>
            </div>
          </fieldset>
          <button type="submit" className="primary-button">Continue to Preorder <Arrow /></button>
        </form>}
        
        </div>
      </section>
      {pendingOutlet && <ConfirmDialog title="Change restaurant?"
        message={`Each restaurant has its own menu, so your preorder at ${selected?.name ?? 'this restaurant'} will be cleared.`}
        cancelLabel={`Keep ${selected?.name ?? 'current restaurant'}`} confirmLabel="Change and clear preorder"
        onCancel={() => setPendingOutlet(null)}
        onConfirm={() => { applyUpdate('outlet', pendingOutlet); setPendingOutlet(null); }} />}
      {undo && <UndoToast message={undo.message} onUndo={() => setBasket(undo.basket)} onDone={clearUndo} />}
    </main>
  </div>;
}
