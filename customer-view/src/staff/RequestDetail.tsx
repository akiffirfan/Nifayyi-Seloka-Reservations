// Request detail: visit, customer, lines, room and extras, totals, actions, activity log,
// and a kitchen order sheet that appears only when printing (replaces the Excel sheet).
import { useRef, useState } from 'react';
import type { FormEvent, RefObject } from 'react';
import { ArrowLeft, MessageCircle, PencilLine, Phone } from 'lucide-react';
import { money } from '../menu.ts';
import { findRoom, roomsFor } from '../rooms.ts';
import { chargeRates, chargesNote, formatVisitTime, guestRange } from '../visit.ts';
import { canTransition, itemCount, maxReasonLength, minSpendStatus, visitLabel, waLink } from './staff-logic.ts';
import type { StaffAction, StaffPreorder } from './staff-logic.ts';
import { dishName, endTime, phoneDisplay, receivedTime, dayLabel } from './format.ts';
import { canAddEquipment, canEdit } from './edit-request.ts';
import type { EditDraft } from './edit-request.ts';
import { StatusBadge } from './RequestList';
import EditRequest from './EditRequest';
import { lineParts, partLabel } from './order-lines.ts';
import DocumentsDialog, { initialDetails } from './DocumentsDialog';
import { isLive } from './staff-api.ts';

// The demo site (not connected to Supabase) changes only this screen, and says so.
const notSaved = isLive ? '' : ' Prototype: not saved.';

type Props = {
  back: { href: string; label: string };
  headingRef: RefObject<HTMLHeadingElement | null>; preorder: StaffPreorder; today: string;
  leaveGuard: RefObject<(() => void) | null>;
  // Step 2b: resolves to null once the server saved the change, or to a message saying why it did not.
  onChange: (reference: string, to: StaffAction, extra?: { reason?: string; section?: string }) => Promise<string | null>;
  onSetSection: (reference: string, section: string) => Promise<string | null>;
  onEdit: (reference: string, draft: EditDraft) => Promise<string | null>;
  staffName: string; // FE-276: "Prepared by" on the documents
};

const nextStep: Record<StaffPreorder['status'], string> = {
  pending: 'Waiting for you to confirm.',
  confirmed: 'Going ahead. Mark it completed after the event.',
  completed: 'The event is over.',
  cancelled: 'Will not go ahead.',
};
const actionText = { submitted: 'Request received', confirmed: 'Confirmed', cancelled: 'Cancelled', completed: 'Completed', edited: 'Edited' } as const;

/** FE-280: one row per choice, indented inside a set, "2 × NAME" only when more than one, then "Note : …". */
export function ChoiceRows({ outletId, line }: { outletId: string; line: StaffPreorder['items'][number] }) {
  const parts = lineParts(outletId, line);
  return <>
    {parts.length > 0 && <ul className="choice-rows">{parts.map((part, i) => <li key={i} style={{ paddingLeft: `${(part.depth - 1) * 14}px` }}>{dishName(partLabel(part))}</li>)}</ul>}
    {line.note && <p className="item-note">Note : <strong>{line.note}</strong></p>}
  </>;
}

export function Lines({ preorder }: { preorder: StaffPreorder }) {
  return <table className="lines">
    <thead><tr><th scope="col" className="num">Qty</th><th scope="col">Item</th><th scope="col" className="num">Each</th><th scope="col" className="num">Total</th></tr></thead>
    <tbody>{preorder.items.map((line, index) => <tr key={index}>
      <td className="num qty">{line.quantity}</td>
      <td><span className="item-name">{dishName(line.itemName)}</span>
        {line.zeoniqCode && <span className="code">{line.zeoniqCode}</span>}
        {/* FE-280: the choices and note exactly as the customer saw them on the website */}
        <ChoiceRows outletId={preorder.outletId} line={line} /></td>
      <td className="num nowrap">{money(line.unitPriceSen)}</td>
      <td className="num nowrap">{money(line.lineTotalSen)}</td>
    </tr>)}</tbody>
  </table>;
}

function Totals({ preorder }: { preorder: StaffPreorder }) {
  const rates = chargeRates(preorder.outletId);
  return <dl className="totals">
    <div><dt>Menu subtotal</dt><dd>{money(preorder.subtotalSen)}</dd></div>
    {rates.sst > 0 && <div><dt>SST {rates.sst}%</dt><dd>{money(preorder.sstSen)}</dd></div>}
    <div><dt>Service charge {rates.serviceCharge}%</dt><dd>{money(preorder.serviceChargeSen)}</dd></div>
    {preorder.extras.length > 0 && <div><dt>Extras</dt><dd>{money(preorder.extrasSen)}</dd></div>}
    <div className="grand"><dt>Estimated total</dt><dd>{money(preorder.totalSen)}</dd></div>
  </dl>;
}


export default function RequestDetail({ back, headingRef, preorder, today, leaveGuard, onChange, onSetSection, onEdit, staffName }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const completeDialog = useRef<HTMLDialogElement>(null);
  const completeButton = useRef<HTMLButtonElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const reasonBox = useRef<HTMLTextAreaElement>(null);
  const [reason, setReason] = useState('');
  // FE-310 (user, 25 Nov 2026): the reason box grows with its text (like the editor's Notes), no drag handle.
  // Measured while typing only: the dialog is hidden until opened, and a hidden box measures 0.
  const growReason = (box: HTMLTextAreaElement) => {
    box.style.height = 'auto';
    box.style.height = `${box.scrollHeight + box.offsetHeight - box.clientHeight}px`;
  };
  const [reasonError, setReasonError] = useState('');
  const [message, setMessage] = useState('');
  // Step 2b: a refusal from the server, shown beside the buttons (and in the open dialog) until the next try.
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false); // one save at a time; the buttons wait for the server
  const run = async (save: () => Promise<string | null>, done: string): Promise<boolean> => {
    if (busy) return false;
    setBusy(true); setProblem(''); setMessage('');
    const refusal = await save();
    setBusy(false);
    if (refusal) { setProblem(refusal); return false; }
    setMessage(done + notSaved);
    return true;
  };
  const [editing, setEditing] = useState(false);
  const [docsOpen, setDocsOpen] = useState(false); // FE-276
  const [docDetails, setDocDetails] = useState(() => initialDetails(preorder, staffName));
  const editOpener = useRef<HTMLButtonElement>(null); // the button that opened the editor gets focus back
  const room = preorder.roomId ? findRoom(preorder.outletId, preorder.roomId) : undefined;
  const extraHours = preorder.extras.find(extra => extra.extraId === 'extra-hour')?.quantity ?? 0;
  const minSpend = minSpendStatus(preorder);
  const label = visitLabel(preorder.visitDate, today);

  // FE-283 (user, 25 Nov 2026): a group in a main dining area is given its section before the booking is confirmed.
  // Rooms need none: the room is the place. A booking stored with no room sat in the main dining area.
  const seating = room ?? roomsFor(preorder.outletId).find(option => option.kind === 'main');
  const needsSection = seating?.kind === 'main';
  const sectionDialog = useRef<HTMLDialogElement>(null);
  const [sectionMode, setSectionMode] = useState<'confirm' | 'save'>('confirm');
  const [sectionDraft, setSectionDraft] = useState('');
  const [sectionError, setSectionError] = useState('');
  const doConfirm = async (section?: string) => {
    const ok = await run(() => onChange(preorder.reference, 'confirmed', section ? { section } : {}),
      'Request confirmed. The customer is not told automatically: let them know on WhatsApp.');
    if (ok) requestAnimationFrame(() => headingRef.current?.focus()); // the button is gone now
    return ok;
  };
  const openSection = (mode: 'confirm' | 'save') => {
    setProblem(''); setSectionMode(mode); setSectionDraft(preorder.section ?? ''); setSectionError('');
    sectionDialog.current?.showModal();
  };
  const confirm = () => { if (needsSection && !preorder.section) openSection('confirm'); else void doConfirm(); };
  const submitSection = async (event: FormEvent) => {
    event.preventDefault();
    const section = sectionDraft.trim();
    if (!section) { setSectionError('Enter the section or tables.'); return; }
    // Confirming saves the section in the same server call; "Save section" saves only the section.
    const ok = sectionMode === 'confirm' ? await doConfirm(section)
      : section === (preorder.section ?? '') ? true
      : await run(() => onSetSection(preorder.reference, section), `Section set to ${section}.`);
    if (ok) sectionDialog.current?.close();
  };
  // Proposal (BACKEND.md 4.2, not yet a user rule): an event can be marked completed only once its date has come.
  const canComplete = canTransition(preorder.status, 'completed') && preorder.visitDate <= today;
  const complete = async (event: FormEvent) => {
    event.preventDefault();
    const ok = await run(() => onChange(preorder.reference, 'completed'), 'Request marked completed and added to the activity log.');
    if (ok) completeDialog.current?.close();
  };
  const openEdit = (button: HTMLButtonElement) => { editOpener.current = button; setMessage(''); setEditing(true); };
  const closeEdit = () => { setEditing(false); requestAnimationFrame(() => editOpener.current?.focus()); };
  // Returns the server's refusal for the editor to show, or null once it is saved (then the editor closes).
  const saveEdit = async (draft: EditDraft): Promise<string | null> => {
    const refusal = await onEdit(preorder.reference, draft);
    if (!refusal) setMessage('Changes saved and added to the activity log.' + notSaved);
    return refusal;
  };
  const openCancel = () => { setProblem(''); setReason(''); setReasonError(''); if (reasonBox.current) reasonBox.current.style.height = ''; dialog.current?.showModal(); };
  const closeCancel = () => dialog.current?.close();
  // After the dialog closes, return focus to Cancel; if the request is now cancelled that button is gone, so use the heading.
  const restoreFocus = () => requestAnimationFrame(() => (cancelButton.current ?? headingRef.current)?.focus());
  const submitCancel = async (event: FormEvent) => {
    event.preventDefault();
    if (!reason.trim()) {
      setReasonError('Enter a reason for cancelling.');
      requestAnimationFrame(() => reasonBox.current?.focus()); // A11Y-05: after the error is there to be read out
      return;
    }
    const ok = await run(() => onChange(preorder.reference, 'cancelled', { reason }), 'Request cancelled and added to the activity log.');
    if (ok) dialog.current?.close();
  };

  return <section className="staff-page detail" aria-labelledby="detail-title">
    {/* FE-287 (user, 25 Nov 2026): the breadcrumb was too easy to miss, so a plain outlined back button instead. */}
    <a className="back-button" href={back.href} aria-label={`Back to ${back.label.toLowerCase()}`}><ArrowLeft size={18} aria-hidden="true" />{back.label}</a>
    {/* FE-279 (anti-AI-look review, user, 24 Nov 2026): one main action at a time; Edit is a text button by the title;
        Print and the Excel sit under "More actions"; one grey hint line replaces the coloured banner. */}
    <div className="detail-top">
      <div className="detail-head">
        <div className="detail-title-row"><h1 id="detail-title" ref={headingRef} tabIndex={-1}>{preorder.reference}</h1>
          <StatusBadge status={preorder.status} />
          {canEdit(preorder) && <button type="button" className="text-button" onClick={event => openEdit(event.currentTarget)}>Edit</button>}</div>
        <p className="detail-sub">{preorder.roomName ?? 'Main dining area'}. {nextStep[preorder.status]}</p>
      </div>
      {/* RC-12: the buttons move after Confirm, so the second click of a double-click must not press the next one. */}
      <div className="actions" role="group" aria-label="Request actions" onClickCapture={event => { if (event.detail > 1) event.stopPropagation(); }}>
        {canTransition(preorder.status, 'confirmed') && <button type="button" className="primary-button" onClick={confirm} disabled={busy}>Confirm request</button>}
        {canComplete && <button type="button" ref={completeButton} className="primary-button" onClick={() => { setProblem(''); completeDialog.current?.showModal(); }}>Mark completed</button>}
        {canTransition(preorder.status, 'cancelled') && <button type="button" ref={cancelButton} className="danger-button" onClick={openCancel}>Cancel request</button>}
        {/* FE-282 (user, 25 Nov 2026): no printed order sheet; the kitchen Excel is the one document */}
        <button type="button" className="secondary-button" onClick={() => setDocsOpen(true)}>Download kitchen Excel</button>
      </div>
    </div>
    <p className="action-message" role="status">{message}</p>
    {problem && <p className="field-error" role="alert">Not saved. {problem}</p>}

    <div className="detail-grid">
      <div className="detail-main">
        <section className="panel" aria-labelledby="order-title">
          <h2 id="order-title">Order <span className="muted">({itemCount(preorder)} items)</span></h2>
          <Lines preorder={preorder} />
          <Totals preorder={preorder} />
          <p className="fine">{chargesNote(preorder.outletId, true)}</p>
        </section>
        {/* FE-290: the activity log sits under the order, so the left column is not left short and empty */}
        <section className="panel log-panel" aria-labelledby="log-title">
          <h2 id="log-title">Activity log</h2>
          <ol className="log">{[...preorder.changes].reverse().map((change, index) => <li key={index}>
            <p><strong>{actionText[change.action]}</strong> by {change.actor}</p>
            <p className="muted"><time dateTime={change.at}>{receivedTime(change.at)}</time></p>
            {change.reason && <p>Reason: {change.reason}</p>}
            {change.details && <ul className="log-details">{change.details.map((detail, i) => <li key={i}>{detail}</li>)}</ul>}
          </li>)}</ol>
        </section>
      </div>

      <div className="detail-side">
        <section className="panel details-card" aria-labelledby="details-title">
          <h2 id="details-title">Details</h2>
          <h3>Visit</h3>
          <dl className="facts">
            <div><dt>Date</dt><dd>{dayLabel(preorder.visitDate)}{label && <span className={`when when-${label === 'Past' ? 'past' : 'soon'}`}>{label}</span>}</dd></div>
            <div><dt>Arrival</dt><dd>{formatVisitTime(preorder.arrivalTime)}</dd></div>
            <div><dt>Guests</dt><dd>{preorder.guestCount}</dd></div>
            <div><dt>Seating</dt><dd>{preorder.roomName ?? 'Not recorded'}</dd></div>
            <div><dt>Section</dt><dd>{preorder.section
              || (needsSection
                ? <><span className="section-missing">Not chosen yet</span>{canEdit(preorder) && <button type="button" className="small-button" onClick={() => openSection('save')}><PencilLine size={15} aria-hidden="true" />Choose section</button>}</>
                : <span className="muted">Not needed for a room</span>)}</dd></div>
            <div><dt>Received</dt><dd>{receivedTime(preorder.createdAt)}</dd></div>
          </dl>
          <p className="day-link"><a href={`#/days/${preorder.visitDate}`}>See all bookings on this day</a></p>

          <h3>Customer</h3>
          {/* FE-304 (user, 25 Nov 2026): labelled rows like Visit, so the name and phone are clear */}
          <dl className="facts">
            <div><dt>Name</dt><dd className="contact-name">{preorder.contactName}</dd></div>
            <div><dt>Phone</dt><dd>{phoneDisplay(preorder.contactPhone)}</dd></div>
          </dl>
          {/* FE-305 (user): Call and WhatsApp under the phone number */}
          <p className="contact-links"><a href={`tel:${preorder.contactPhone}`}><Phone size={14} aria-hidden="true" />Call</a>
                <a href={waLink(preorder.contactPhone)} target="_blank" rel="noopener noreferrer"><MessageCircle size={14} aria-hidden="true" />WhatsApp<span className="visually-hidden"> (opens in a new tab)</span></a></p>
          {/* FE-306 (user, 25 Nov 2026): the customer's note sits with the customer details, under Call and WhatsApp */}
          {preorder.notes && <p className="customer-note"><strong>Customer note:</strong> {preorder.notes}</p>}

          {room && <>
            <h3>{room.kind === 'main' ? room.name : `Room: ${room.name}`}</h3>
            <dl className="facts">
              {/* FE-159: main dining area sections have no fixed time and no maximum group */}
              <div><dt>Time</dt><dd>{room.hours === null ? <>From {formatVisitTime(preorder.arrivalTime)}</> : <>{formatVisitTime(preorder.arrivalTime)} to {endTime(preorder.arrivalTime, room.hours + extraHours)} <span className="muted">({room.hours} h{extraHours ? ` + ${extraHours} extra` : ''})</span></>}</dd></div>
              <div><dt>Capacity</dt><dd>{guestRange(room)}</dd></div>
              {room.kind !== 'main' && <div><dt>Rate</dt><dd>{preorder.isWeekendRate ? 'Weekend' : 'Weekday'}</dd></div>}
              <div><dt>Minimum spend</dt><dd>{preorder.minSpendSen ? money(preorder.minSpendSen) : 'None'}</dd></div>
              <div><dt>Deposit</dt><dd>{preorder.depositSen ? <>{money(preorder.depositSen)} <span className="muted">(paid separately, not tracked)</span></> : 'None'}</dd></div>
              <div><dt>Extras</dt><dd>{preorder.extras.length
                ? <ul className="extras">{preorder.extras.map(extra => <li key={extra.extraId}><span>{extra.quantity > 1 ? `${extra.quantity} × ` : ''}{extra.extraName}</span><span>{money(extra.lineTotalSen)}</span></li>)}</ul>
                : 'None'}</dd></div>
            </dl>
            {minSpend && (minSpend.met
              ? <p className="min-spend met">Minimum spend met by the menu subtotal.</p>
              : <p className="min-spend short"><strong>{money(minSpend.shortSen)} below minimum spend.</strong> Guidance only: staff may accept the shortfall.</p>)}
            {canEdit(preorder) && canAddEquipment(preorder) && <button type="button" className="secondary-button equipment-button" onClick={event => openEdit(event.currentTarget)}>
              {preorder.extras.length ? 'Change equipment' : 'Add equipment'}</button>}
          </>}
        </section>

      </div>
    </div>

    <dialog ref={dialog} className="cancel-dialog" aria-labelledby="cancel-title" onClose={restoreFocus}>
      <form onSubmit={submitCancel} noValidate>
        <h2 id="cancel-title">Cancel {preorder.reference}?</h2>
        <p>The customer is not told automatically. Let them know on WhatsApp.</p>
        <label className="filter" htmlFor="cancel-reason"><span>Reason (required)</span></label>
        <textarea ref={reasonBox} id="cancel-reason" rows={2} maxLength={maxReasonLength} value={reason} aria-invalid={reasonError ? true : undefined}
          aria-describedby={reasonError ? 'cancel-error' : undefined} onChange={event => { setReason(event.target.value); setReasonError(''); growReason(event.target); }} />
        {reasonError && <p id="cancel-error" className="field-error" role="alert">{reasonError}</p>}
        {problem && <p className="field-error" role="alert">Not saved. {problem}</p>}
        <div className="dialog-actions">
          <button type="button" className="secondary-button" onClick={closeCancel}>Keep request</button>
          <button type="submit" className="danger-button" disabled={busy}>Cancel request</button>
        </div>
      </form>
    </dialog>

    {/* FE-283: the section is chosen before confirming a main dining booking (or set later from Details) */}
    <dialog ref={sectionDialog} className="cancel-dialog" aria-labelledby="section-title" onClose={() => requestAnimationFrame(() => headingRef.current?.focus())}>
      <form onSubmit={submitSection} noValidate>
        <h2 id="section-title">{sectionMode === 'confirm' ? `Confirm ${preorder.reference}` : 'Choose a section'}</h2>
        <p>{sectionMode === 'confirm' ? `Give the group a section in the ${seating?.name ?? 'main dining area'} before confirming.` : `Where the group sits in the ${seating?.name ?? 'main dining area'}.`}</p>
        {/* FE-300 (user, 25 Nov 2026): any section, typed in, at every outlet (not limited to fixed choices) */}
        <label className="filter"><span>Section or tables</span>
              <input value={sectionDraft} maxLength={60} placeholder="For example B, or C3-C5" onChange={event => { setSectionDraft(event.target.value); setSectionError(''); }} /></label>
        {sectionError && <p className="field-error" role="alert">{sectionError}</p>}
        {problem && <p className="field-error" role="alert">Not saved. {problem}</p>}
        <div className="dialog-actions">
          <button type="button" className="secondary-button" onClick={() => sectionDialog.current?.close()}>Not now</button>
          <button type="submit" className="primary-button" disabled={busy}>{sectionMode === 'confirm' ? 'Confirm request' : 'Save section'}</button>
        </div>
      </form>
    </dialog>

    {/* RC-06: completing is final, so ask first. */}
    <dialog ref={completeDialog} className="cancel-dialog" aria-labelledby="complete-title"
      onClose={() => requestAnimationFrame(() => (completeButton.current ?? headingRef.current)?.focus())}>
      <form onSubmit={complete}>
        <h2 id="complete-title">Mark {preorder.reference} completed?</h2>
        <p>Do this after the event is over. A completed request cannot be edited, cancelled or reopened.</p>
        {problem && <p className="field-error" role="alert">Not saved. {problem}</p>}
        <div className="dialog-actions">
          <button type="button" className="secondary-button" onClick={() => completeDialog.current?.close()}>Not yet</button>
          <button type="submit" className="primary-button" disabled={busy}>Mark completed</button>
        </div>
      </form>
    </dialog>

    {editing && <EditRequest preorder={preorder} leaveGuard={leaveGuard} onSave={saveEdit} onClose={closeEdit} />}
    {docsOpen && <DocumentsDialog preorder={preorder} details={docDetails} onDetails={setDocDetails} onClose={() => setDocsOpen(false)} />}
  </section>;
}
