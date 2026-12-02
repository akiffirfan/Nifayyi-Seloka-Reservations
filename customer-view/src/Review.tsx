import ChoiceLines from './ChoiceLines';
import { Check, Pencil, Plus, TriangleAlert } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { basketLines, money, wholeMoney } from './menu';
import type { Basket, MenuItem } from './menu';
import { prepareRequest, sendRequest, validateContact } from './request';
import { revealField } from './reveal';
import { allowedExtras, avOptions, extraHourSen, extraLines, findRoom, maxExtraHours, roomTerms } from './rooms';
import type { AvOption, Extras } from './rooms';
import type { Contact, ContactErrors } from './request';
import { chargeRates, chargesNote, chargesOn, formatVisitDate, formatVisitTime, guestRange } from './visit';
import type { Visit } from './visit';
import { formatPhoneInput, formatPhoneComplete } from './phone';
import CopyReference from './CopyReference';
import { rememberRequest } from './recent-requests';
import { kualaLumpurNow } from './visit';

export default function Review({ visit, outletName, outletIds, menu, basket, contact, onContact, onEditPreorder, onEditLine, extras, onExtras, onSubmitted }: {
  visit: Visit; outletName: string; outletIds: string[]; menu: MenuItem[]; basket: Basket; contact: Contact;
  onContact: (contact: Contact) => void; onEditPreorder: () => void; onEditLine: (key: string) => void;
  extras: Extras; onExtras: (extras: Extras) => void; onSubmitted?: () => void;
}) {
  const [errors, setErrors] = useState<ContactErrors>({});
  const [failure, setFailure] = useState('');
  const [pending, setPending] = useState(false);
  const [reference, setReference] = useState('');
  const form = useRef<HTMLFormElement>(null);
  const notesRef = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const notes = notesRef.current;
    if (!notes) return;
    function resize() {
      if (!notes) return;
      notes.style.height = 'auto';
      const borders = notes.offsetHeight - notes.clientHeight;
      notes.style.height = `${notes.scrollHeight + borders}px`;
    }
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [contact.notes, reference]);
  const failureRef = useRef<HTMLParagraphElement>(null);
  // FE-346: pressing Submit below the minimum spend scrolls up to the room card and shows the warning there
  const minSpendRef = useRef<HTMLDivElement>(null);
  const [minSpendWarned, setMinSpendWarned] = useState(false);
  const successRef = useRef<HTMLHeadingElement>(null);
  const attempt = useRef({ payload: '', key: '' });
  const lines = basketLines(menu, basket);
  const endpoint = import.meta.env.VITE_RESERVATION_API_URL?.trim() ?? '';
  function update(field: keyof Contact, value: string) {
    onContact({ ...contact, [field]: value }); setErrors(current => ({ ...current, [field]: undefined })); setFailure('');
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    // FE-255 (user, 23 Nov 2026): an empty basket cannot be submitted
    // FE-346 (user, 2 Dec 2026): an event room booking below its minimum spend cannot be submitted
    if (pending || reference || !lines.length) return;
    if (belowMinSpend) { setMinSpendWarned(true); requestAnimationFrame(() => revealField(minSpendRef.current)); return; }
    const validation = validateContact(contact); setErrors(validation); setFailure('');
    const firstError = (['name', 'phone', 'notes'] as const).find(field => validation[field]);
    if (firstError) { revealField(form.current?.querySelector<HTMLElement>(`[name="${firstError}"]`)); return; }
    try {
      const payload = prepareRequest(visit, outletIds, menu, basket, contact, new Date(), extras);
      const serialised = JSON.stringify(payload);
      if (attempt.current.payload !== serialised) attempt.current = { payload: serialised, key: crypto.randomUUID() };
      setPending(true);
      const received = await sendRequest(endpoint, payload, attempt.current.key);
      setReference(received);
      // FE-311: remembered on this device (reference, outlet, date and time only) for a refresh or a later visit
      rememberRequest({ reference: received, outletId: visit.outlet, date: visit.date, time: visit.time }, kualaLumpurNow().date);
      onSubmitted?.();
      // Start the success screen at its top: on a phone the form was scrolled far down
      requestAnimationFrame(() => { successRef.current?.scrollIntoView({ block: 'start' }); successRef.current?.focus({ preventScroll: true }); });
    } catch (error) {
      setFailure(error instanceof Error ? error.message : 'We couldn’t submit your request. Please try again.');
      requestAnimationFrame(() => failureRef.current?.focus());
    } finally { setPending(false); }
  }
  const subtotalSen = lines.reduce((sum, line) => sum + line.totalSen, 0);
  const room = findRoom(visit.outlet, visit.room);
  const terms = room ? roomTerms(room, visit.date) : undefined;
  // FE-346 (user, 2 Dec 2026): minimum spend is now a strict rule. Dishes only (extras do not count), before charges.
  const belowMinSpend = Boolean(room && room.kind !== 'main' && terms && terms.minSpendSen > 0 && subtotalSen < terms.minSpendSen);
  const ready = lines.length > 0 && !Object.keys(validateContact(contact)).length;
  const extrasPriced = room ? extraLines(allowedExtras(room, extras)) : []; // FE-159: only extras this room/section allows
  const extrasSen = extrasPriced.reduce((sum, line) => sum + line.totalSen, 0);
  const charges = chargesOn(subtotalSen + extrasSen, visit.outlet);
  const rates = chargeRates(visit.outlet);
  const totalSen = subtotalSen + charges.sstSen + charges.serviceChargeSen + extrasSen;
  // FE-222/FE-225 (user, 20 Nov 2026): plain wording, no booking link. (BE-029, 25 Nov 2026: main dining area bookings now also wait for staff, who give the section);
  // event rooms wait for staff to decide. FE-226 (user, 20 Nov 2026): a summary of what was sent, so the customer can
  // check their booking and order again (not a receipt: no payment is taken).
  if (reference) { const isEventRoom = room?.kind !== 'main';
    const facts: [string, string][] = [
      ['Outlet', outletName], ['Date', formatVisitDate(visit.date)], ['Arrival time', formatVisitTime(visit.time)],
      ['Guests', visit.guests], ['Seating', room?.name ?? ''],
      ['Room time', room && room.hours !== null ? `${room.hours + extras.extraHours} hours, ${terms?.weekend ? 'weekend' : 'weekday'} rate` : ''], ['Name', contact.name.trim()], ['Phone', contact.phone.trim()],
      ...(contact.notes.trim() ? [['Notes', contact.notes.trim()] as [string, string]] : []),
    ];
    // FE-266 (user, 24 Nov 2026: crowded on a phone): the success screen stands alone (App hides the steps, heading
    // and visit strip), with the reference in its own block and the summary in two plain cards.
    return <section className="request-received">
      <div className="received-head"><span className="received-icon" aria-hidden="true"><Check size={22} strokeWidth={2.5} /></span>
        {/* BE-029 (user, 25 Nov 2026): every booking waits for staff (a section for the main dining area, the room
            for an event room), so the customer is never told it is confirmed here. */}
        <h1 ref={successRef} tabIndex={-1}>Request sent</h1>
        <p>{isEventRoom ? 'Our staff will WhatsApp you to confirm the room.' : 'Our staff will WhatsApp you to confirm your table.'}</p></div>
      <div className="received-reference"><span>Your reference</span><strong>{reference}</strong><CopyReference reference={reference} /><p>To change or cancel, WhatsApp us with this reference. This page also remembers it on this device.</p></div>
      <section className="received-card" aria-labelledby="received-booking"><h2 id="received-booking">Your booking</h2>
        <dl className="received-facts">{facts.filter(([, value]) => value).map(([label, value]) => <div key={label} className={label === 'Notes' || label === 'Outlet' ? 'wide' : undefined}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section>
      <section className="received-card" aria-labelledby="received-preorder"><h2 id="received-preorder">Your preorder</h2>
        {lines.length ? <ul className="review-lines">{lines.map(line => <li key={line.key}><div><strong>{line.quantity} × {line.item.name}</strong><ChoiceLines parts={line.parts} note={line.note} /></div><strong>{money(line.totalSen)}</strong></li>)}</ul> : <p className="review-help">No dishes selected.</p>}
        <dl className="request-totals"><div><dt>Menu subtotal</dt><dd>{money(subtotalSen)}</dd></div>{rates.sst > 0 && <div><dt>SST ({rates.sst}%)</dt><dd>{money(charges.sstSen)}</dd></div>}<div><dt>Service charge ({rates.serviceCharge}%)</dt><dd>{money(charges.serviceChargeSen)}</dd></div>{extrasPriced.map(line => <div key={line.id}><dt>{line.name}{line.quantity > 1 ? ` × ${line.quantity}` : ''}</dt><dd>{money(line.totalSen)}</dd></div>)}<div className="request-total"><dt>Estimated total</dt><dd>{money(totalSen)}</dd></div></dl>
        {room && terms && room.kind !== 'main' && (terms.minSpendSen > 0 || terms.depositSen > 0) && <dl className="request-totals">{terms.minSpendSen > 0 && <div><dt>Minimum spend</dt><dd>{wholeMoney(terms.minSpendSen)}</dd></div>}{terms.depositSen > 0 && <div><dt>Deposit</dt><dd>{wholeMoney(terms.depositSen)}</dd></div>}</dl>}
      </section></section>; }
  return <form ref={form} noValidate onSubmit={submit} className="review-form" aria-busy={pending}>
    <section className="review-order" aria-labelledby="review-order-heading"><div className="card-header"><h2 id="review-order-heading">Your preorder</h2><button type="button" disabled={pending} className="strip-edit" onClick={onEditPreorder} aria-label="Edit preorder"><Pencil size={15} strokeWidth={2} aria-hidden="true" />Edit</button></div>
      {/* FE-246 (user, 23 Nov 2026; Grab): no "each" price; a dish with options or a note gets an Edit link that opens it on the menu */}
      {lines.length ? <ul className="review-lines">{lines.map(line => <li key={line.key}><div><strong>{line.quantity} × {line.item.name}</strong><ChoiceLines parts={line.parts} note={line.note} />{<button type="button" className="review-line-edit" disabled={pending} onClick={() => onEditLine(line.key)} aria-label={`Edit ${line.item.name}`}>Edit</button>}</div><strong>{money(line.totalSen)}</strong></li>)}</ul> : <p className="review-help">No dishes selected.</p>}
      <div className="basket-subtotal"><span>Menu subtotal</span><strong>{money(lines.reduce((sum, line) => sum + line.totalSen, 0))}</strong></div><p className="review-help">Menu items only, before charges.</p>
    </section>
    {/* FE-224 (user, 20 Nov 2026): no card for the main dining area at all; staff tell the customer about the deposit
        when they ask about payment. Event rooms keep their card. */}
    {room && terms && room.kind !== 'main' && <section className="review-room" aria-labelledby="room-heading"><h2 id="room-heading">{room.name}</h2>
      {/* FE-221: no extra line for the main dining area (user: the card heading is enough) */}
      {room.hours !== null && <p className="review-help">{guestRange(room)} for {room.hours + extras.extraHours} hours, {terms.weekend ? 'weekend' : 'weekday'} rate.</p>}
      {/* FE-218: Warung Kafe has no stated minimum spend or deposit, so nothing is listed there */}
      {(terms.minSpendSen > 0 || terms.depositSen > 0) && <dl className="request-totals">{terms.minSpendSen > 0 && <div><dt>Minimum spend</dt><dd>{wholeMoney(terms.minSpendSen)}</dd></div>}{terms.depositSen > 0 && <div><dt>Deposit</dt><dd>{wholeMoney(terms.depositSen)}</dd></div>}</dl>}
      {terms.minSpendSen === 0 ? null : subtotalSen >= terms.minSpendSen
        ? <p className="min-spend-status met">Minimum spend reached.</p>
        : <div ref={minSpendRef} tabIndex={-1} className={`min-spend-status${minSpendWarned ? ' warn' : ''}`} role={minSpendWarned ? 'alert' : undefined}>{minSpendWarned
            ? <p><TriangleAlert size={18} strokeWidth={2} aria-hidden="true" /><span><strong>Minimum spend not reached.</strong> Add <strong>{money(terms.minSpendSen - subtotalSen)}</strong> more in dishes before you can submit.</span></p>
            : <p>Add <strong>{money(terms.minSpendSen - subtotalSen)}</strong> more to reach the minimum spend.</p>}<button type="button" className="strip-edit" disabled={pending} onClick={onEditPreorder}><Plus size={15} strokeWidth={2} aria-hidden="true" />Add dishes</button>{/* FE-199: same outlined button as Edit */}</div>}
      {terms.depositSen > 0 && <p className="review-help">The deposit is paid separately through the restaurant's payment method.</p>}
    </section>}
    {room && (room.equipment || room.hours !== null) && <section className="review-equipment" aria-labelledby="equipment-heading"><h2 id="equipment-heading">Extras</h2>
      {room.equipment && <fieldset className="extras-options" disabled={pending}><legend className="group-label">Equipment <span className="optional">(optional)</span></legend>{avOptions.map(option => <label key={option.id} className={`equipment-option${extras.av === option.id ? ' selected' : ''}`}><input type="radio" name="av" checked={extras.av === option.id} onChange={() => onExtras({ ...extras, av: option.id as AvOption })} /><span><strong>{option.name}</strong></span><strong>{option.priceSen ? money(option.priceSen) : ''}</strong></label>)}</fieldset>}
      {room.hours !== null && <><p className="group-label" id="extra-hours-label">Need more time? <span className="optional">(optional)</span></p><div className="extra-hours" role="group" aria-labelledby="extra-hours-label"><span><strong>{extras.extraHours ? `${extras.extraHours} extra ${extras.extraHours === 1 ? 'hour' : 'hours'}` : `No extra hours`}</strong><small>Includes {room.hours} hours. Add more at {money(extraHourSen)} per hour.</small></span><div className="quantity-control" aria-label="Extra hours"><button type="button" disabled={pending || !extras.extraHours} onClick={() => onExtras({ ...extras, extraHours: extras.extraHours - 1 })} aria-label="Remove one extra hour">−</button><span aria-live="polite">{extras.extraHours}</span><button type="button" disabled={pending || extras.extraHours >= maxExtraHours} onClick={() => onExtras({ ...extras, extraHours: extras.extraHours + 1 })} aria-label="Add one extra hour">+</button></div></div></>}
    </section>}
    <section className="review-totals" aria-labelledby="totals-heading"><h2 id="totals-heading" className="card-title">Estimated cost</h2>
      <dl className="request-totals"><div><dt>Menu subtotal</dt><dd>{money(subtotalSen)}</dd></div>{rates.sst > 0 && <div><dt>SST ({rates.sst}%)</dt><dd>{money(charges.sstSen)}</dd></div>}<div><dt>Service charge ({rates.serviceCharge}%)</dt><dd>{money(charges.serviceChargeSen)}</dd></div>{extrasPriced.map(line => <div key={line.id}><dt>{line.name}{line.quantity > 1 ? ` × ${line.quantity}` : ''}</dt><dd>{money(line.totalSen)}</dd></div>)}<div className="request-total"><dt>Estimated total</dt><dd>{money(subtotalSen + charges.sstSen + charges.serviceChargeSen + extrasSen)}</dd></div></dl><p className="review-help">{chargesNote(visit.outlet, extrasPriced.length > 0)}</p>
    </section>
    <fieldset disabled={pending} className="contact-details"><legend><span className="card-title">Your contact details</span></legend>
      <div className="contact-grid">{([
        ['name', 'Full name', 'text', 'name', true], ['phone', 'Phone number', 'tel', 'tel', true],
      ] as const).map(([field, label, type, autoComplete, required]) => <div className={`field contact-${field}`} key={field}><label htmlFor={`contact-${field}`}>{label}{required && <span className="req" aria-hidden="true">*</span>}</label><input id={`contact-${field}`} name={field} type={type} autoComplete={autoComplete} required={required} value={contact[field]} placeholder={field === 'name' ? 'Your full name' : '012-345 6789'} maxLength={field === 'name' ? 120 : 30} inputMode={field === 'phone' ? 'tel' : undefined} autoCapitalize={field === 'name' ? 'words' : undefined} onChange={event => {
        const value = event.target.value;
        if (field === 'phone') {
          if (!/^[+\d\s().-]*$/.test(value)) return;
          const deleting = (event.nativeEvent as InputEvent).inputType?.startsWith('delete');
          const atEnd = event.target.selectionStart === value.length;
          update(field, !deleting && atEnd ? formatPhoneInput(value) : value);
        // FE-264 (user, 24 Nov 2026): capitalise the first letter of each word in the name as it is typed.
        // Only lowercase first letters change, so "McDonald" or "bin" typed as "Bin" stay as written.
        } else update(field, value.replace(/(^|\s)(\p{Ll})/gu, (_, space: string, letter: string) => space + letter.toUpperCase()));
      }} onBlur={() => {
        const next = field === 'phone' ? { ...contact, phone: formatPhoneComplete(contact.phone) } : contact;
        if (field === 'phone') onContact(next);
        setErrors(current => ({ ...current, [field]: validateContact(next)[field] }));
      }} aria-invalid={Boolean(errors[field])} aria-describedby={errors[field] ? `contact-${field}-error` : undefined} />{errors[field] && <p className="field-error" id={`contact-${field}-error`} role="alert">{errors[field]}</p>}</div>)}</div>
      <div className="field review-notes"><label htmlFor="contact-notes">Special requests (optional)</label><textarea ref={notesRef} id="contact-notes" name="notes" rows={1} placeholder="Birthday cake, allergies or seating" maxLength={2000} value={contact.notes} onChange={event => update('notes', event.target.value)} aria-invalid={Boolean(errors.notes)} aria-describedby="notes-help" /><span className="field-help" id="notes-help">The restaurant will confirm your request.</span>{errors.notes && <p className="field-error">{errors.notes}</p>}</div>
    </fieldset>
    {!endpoint && <p className="submission-unavailable">Online requests are not available yet. Nothing will be sent from this preview.</p>}
    {failure && <p className="field-error submission-error" ref={failureRef} tabIndex={-1} role="alert">{failure}</p>}
    {/* FE-265 (user, 24 Nov 2026): the button stays grey until the required details are filled in */}
    {endpoint && !ready && <p className="review-help" id="submit-help">{lines.length ? 'Enter your name and a valid phone number to submit.' : 'Add at least one dish to submit.'}</p>}
    {/* FE-346 (user, 2 Dec 2026): grey below the minimum spend (FE-192 look) but still tappable: it scrolls to the warning */}
    <button type="submit" className={`primary-button review-submit${belowMinSpend ? ' is-incomplete' : ''}`} aria-disabled={belowMinSpend || undefined} disabled={pending || !endpoint || (!ready && !belowMinSpend)} aria-describedby={endpoint && !ready ? 'submit-help' : undefined}>{pending ? 'Sending request…' : 'Submit request'}</button>
  </form>;
}
