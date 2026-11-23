// Request detail: visit, customer, lines, room and extras, totals, actions, activity log,
// and a kitchen order sheet that appears only when printing (replaces the Excel sheet).
import { useRef, useState } from 'react';
import type { FormEvent, RefObject } from 'react';
import { money } from '../menu.ts';
import { findRoom } from '../rooms.ts';
import { formatVisitTime, guestRange } from '../visit.ts';
import { canTransition, hidePhone, itemCount, maxReasonLength, minSpendStatus, visitLabel, waLink } from './staff-logic.ts';
import type { StaffAction, StaffPreorder } from './staff-logic.ts';
import { endTime, outletName, phoneDisplay, receivedTime, shortDate } from './format.ts';
import { canAddEquipment, canEdit } from './edit-request.ts';
import type { EditDraft } from './edit-request.ts';
import { StatusBadge } from './RequestList';
import EditRequest from './EditRequest';

type Props = {
  headingRef: RefObject<HTMLHeadingElement | null>; preorder: StaffPreorder; today: string;
  leaveGuard: RefObject<(() => void) | null>;
  onChange: (reference: string, to: StaffAction, reason?: string) => void;
  onEdit: (reference: string, draft: EditDraft) => void;
};

const actionText = { submitted: 'Request received', confirmed: 'Confirmed', cancelled: 'Cancelled', completed: 'Completed', edited: 'Edited' } as const;
const sheetStatus = { confirmed: 'CONFIRMED', pending: 'PENDING: not yet confirmed', cancelled: 'CANCELLED: do not prepare', completed: 'COMPLETED: event is over' } as const;

function Lines({ preorder }: { preorder: StaffPreorder }) {
  return <table className="lines">
    <thead><tr><th scope="col" className="num">Qty</th><th scope="col">Item</th><th scope="col" className="num">Each</th><th scope="col" className="num">Total</th></tr></thead>
    <tbody>{preorder.items.map((line, index) => <tr key={index}>
      <td className="num qty">{line.quantity}</td>
      <td><span className="item-name">{line.itemName}</span>
        {line.zeoniqCode && <span className="code">{line.zeoniqCode}</span>}
        {line.selectionSummary.length > 0 && <ul className="choices">{line.selectionSummary.map((choice, i) => <li key={i} className={choice.startsWith('  ') ? 'nested' : undefined}>{choice.trim()}</li>)}</ul>}
        {line.note && <p className="item-note"><strong>Note:</strong> {line.note}</p>}</td>
      <td className="num nowrap">{money(line.unitPriceSen)}</td>
      <td className="num nowrap">{money(line.lineTotalSen)}</td>
    </tr>)}</tbody>
  </table>;
}

function Totals({ preorder }: { preorder: StaffPreorder }) {
  return <dl className="totals">
    <div><dt>Menu subtotal</dt><dd>{money(preorder.subtotalSen)}</dd></div>
    <div><dt>SST 6%</dt><dd>{money(preorder.sstSen)}</dd></div>
    <div><dt>Service charge 6%</dt><dd>{money(preorder.serviceChargeSen)}</dd></div>
    {preorder.extras.length > 0 && <div><dt>Extras</dt><dd>{money(preorder.extrasSen)}</dd></div>}
    <div className="grand"><dt>Estimated total</dt><dd>{money(preorder.totalSen)}</dd></div>
  </dl>;
}

function KitchenSheet({ preorder }: { preorder: StaffPreorder }) {
  const room = preorder.roomId ? findRoom(preorder.outletId, preorder.roomId) : undefined;
  const extraHours = preorder.extras.find(extra => extra.extraId === 'extra-hour')?.quantity ?? 0;
  const printable = (text: string) => hidePhone(text, preorder.contactPhone);
  return <section className="kitchen-sheet" aria-hidden="true">
    <p className="sheet-flag">Prototype with sample data. Nothing is saved.</p>
    <header>
      <h2>Order sheet · {preorder.reference}</h2>
      <p className={`sheet-status sheet-${preorder.status}`}>{sheetStatus[preorder.status]}</p>
    </header>
    <dl className="sheet-facts">
      <div><dt>Outlet</dt><dd>{outletName(preorder.outletId)}</dd></div>
      <div><dt>Date</dt><dd>{shortDate(preorder.visitDate)}</dd></div>
      <div><dt>Arrival</dt><dd>{formatVisitTime(preorder.arrivalTime)}</dd></div>
      <div><dt>Guests</dt><dd>{preorder.guestCount}</dd></div>
      <div><dt>Customer</dt><dd>{printable(preorder.contactName)}</dd></div>
      {room && <div><dt>{room.kind === 'main' ? 'Seating' : 'Room'}</dt><dd>{room.name}{room.hours === null ? ', no time limit' : `, until ${endTime(preorder.arrivalTime, room.hours + extraHours)}`}</dd></div>}
      {preorder.extras.length > 0 && <div><dt>Setup</dt><dd>{preorder.extras.map(extra => extra.extraId === 'extra-hour' ? `${extra.quantity} extra hour${extra.quantity === 1 ? '' : 's'}` : extra.extraName).join(', ')}</dd></div>}
    </dl>
    <table className="sheet-lines">
      <thead><tr><th scope="col" className="num">Qty</th><th scope="col">Item and choices</th><th scope="col">Note</th><th scope="col" className="num">Total</th></tr></thead>
      <tbody>{preorder.items.map((line, index) => <tr key={index}>
        <td className="num qty">{line.quantity}</td>
        <td><strong>{line.itemName}</strong>{line.selectionSummary.length > 0 && <ul className="choices">{line.selectionSummary.map((choice, i) => <li key={i} className={choice.startsWith('  ') ? 'nested' : undefined}>{choice.trim()}</li>)}</ul>}</td>
        <td className="sheet-text">{printable(line.note ?? '')}</td>
        <td className="num">{money(line.lineTotalSen)}</td>
      </tr>)}</tbody>
      <tfoot><tr><th scope="row" className="num">{itemCount(preorder)}</th><td colSpan={3}>items in total</td></tr></tfoot>
    </table>
    {preorder.notes && <p className="sheet-notes sheet-text"><strong>Notes:</strong> {printable(preorder.notes)}</p>}
    <Totals preorder={preorder} />
    {!!preorder.depositSen && <p>Deposit {money(preorder.depositSen)} (paid separately; not tracked here).</p>}
  </section>;
}

export default function RequestDetail({ headingRef, preorder, today, leaveGuard, onChange, onEdit }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const completeDialog = useRef<HTMLDialogElement>(null);
  const completeButton = useRef<HTMLButtonElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const reasonBox = useRef<HTMLTextAreaElement>(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [message, setMessage] = useState('');
  const [editing, setEditing] = useState(false);
  const editOpener = useRef<HTMLButtonElement>(null); // the button that opened the editor gets focus back
  const room = preorder.roomId ? findRoom(preorder.outletId, preorder.roomId) : undefined;
  const extraHours = preorder.extras.find(extra => extra.extraId === 'extra-hour')?.quantity ?? 0;
  const minSpend = minSpendStatus(preorder);
  const label = visitLabel(preorder.visitDate, today);

  const confirm = () => {
    onChange(preorder.reference, 'confirmed');
    setMessage('Request confirmed. The customer is not told automatically: let them know on WhatsApp. Prototype: not saved.');
    requestAnimationFrame(() => headingRef.current?.focus()); // the button is gone now
  };
  // Proposal (BACKEND.md 4.2, not yet a user rule): an event can be marked completed only once its date has come.
  const canComplete = canTransition(preorder.status, 'completed') && preorder.visitDate <= today;
  const complete = (event: FormEvent) => {
    event.preventDefault();
    onChange(preorder.reference, 'completed');
    completeDialog.current?.close();
    setMessage('Request marked completed and added to the activity log. Prototype: not saved.');
  };
  const openEdit = (button: HTMLButtonElement) => { editOpener.current = button; setMessage(''); setEditing(true); };
  const closeEdit = () => { setEditing(false); requestAnimationFrame(() => editOpener.current?.focus()); };
  const saveEdit = (draft: EditDraft) => {
    onEdit(preorder.reference, draft);
    setMessage('Changes added to the request and the activity log. Prototype: not saved.');
  };
  const openCancel = () => { setReason(''); setReasonError(''); dialog.current?.showModal(); };
  const closeCancel = () => dialog.current?.close();
  // After the dialog closes, return focus to Cancel; if the request is now cancelled that button is gone, so use the heading.
  const restoreFocus = () => requestAnimationFrame(() => (cancelButton.current ?? headingRef.current)?.focus());
  const submitCancel = (event: FormEvent) => {
    event.preventDefault();
    if (!reason.trim()) {
      setReasonError('Enter a reason for cancelling.');
      requestAnimationFrame(() => reasonBox.current?.focus()); // A11Y-05: after the error is there to be read out
      return;
    }
    onChange(preorder.reference, 'cancelled', reason);
    dialog.current?.close();
    setMessage('Request cancelled and added to the activity log. Prototype: not saved.');
  };

  return <section className="staff-page detail" aria-labelledby="detail-title">
    <p className="back"><a href="#/requests">← All requests</a></p>
    <div className="detail-head">
      <div>
        <h1 id="detail-title" ref={headingRef} tabIndex={-1}>{preorder.reference}</h1>
        <p className="detail-sub">{outletName(preorder.outletId)}{preorder.roomName ? ` · ${preorder.roomName}` : ''}</p>
      </div>
      <StatusBadge status={preorder.status} />
    </div>

    {/* RC-12: the buttons move after Confirm, so the second click of a double-click must not press the next one. */}
    <div className="actions" role="group" aria-label="Request actions" onClickCapture={event => { if (event.detail > 1) event.stopPropagation(); }}>
      {canTransition(preorder.status, 'confirmed') && <button type="button" className="primary-button" onClick={confirm}>Confirm request</button>}
      {canTransition(preorder.status, 'cancelled') && <button type="button" ref={cancelButton} className="danger-button" onClick={openCancel}>Cancel request</button>}
      {canComplete && <button type="button" ref={completeButton} className="primary-button" onClick={() => completeDialog.current?.showModal()}>Mark completed</button>}
      <button type="button" className="secondary-button" onClick={() => window.print()}>Print order sheet</button>
      {canEdit(preorder) && <button type="button" className="secondary-button" onClick={event => openEdit(event.currentTarget)}>Edit request</button>}
    </div>
    <p className="action-message" role="status">{message}</p>

    <div className="detail-grid">
      <div className="detail-main">
        <section className="panel" aria-labelledby="order-title">
          <h2 id="order-title">Order <span className="muted">({itemCount(preorder)} items)</span></h2>
          <Lines preorder={preorder} />
          <Totals preorder={preorder} />
          <p className="fine">SST 6% and service charge 6%, each on the menu subtotal plus extras.</p>
        </section>
        <section className="panel" aria-labelledby="notes-title">
          <h2 id="notes-title">Notes</h2>
          <p className="notes">{preorder.notes || <span className="muted">No notes.</span>}</p>
        </section>
      </div>

      <div className="detail-side">
        <section className="panel" aria-labelledby="visit-title">
          <h2 id="visit-title">Visit</h2>
          <dl className="facts">
            <div><dt>Date</dt><dd>{shortDate(preorder.visitDate)}{label && <span className={`when when-${label === 'Past' ? 'past' : 'soon'}`}>{label}</span>}</dd></div>
            <div><dt>Arrival</dt><dd>{formatVisitTime(preorder.arrivalTime)}</dd></div>
            <div><dt>Guests</dt><dd>{preorder.guestCount}</dd></div>
            <div><dt>Outlet</dt><dd>{outletName(preorder.outletId)}</dd></div>
            <div><dt>Received</dt><dd>{receivedTime(preorder.createdAt)}</dd></div>
          </dl>
          <p className="day-link"><a href={`#/days/${preorder.visitDate}`}>See all bookings on this day</a></p>
        </section>

        <section className="panel" aria-labelledby="contact-title">
          <h2 id="contact-title">Customer</h2>
          <p className="contact-name">{preorder.contactName}</p>
          <p className="contact-links">
            <a href={`tel:${preorder.contactPhone}`}>Call {phoneDisplay(preorder.contactPhone)}</a>
            <a href={waLink(preorder.contactPhone)} target="_blank" rel="noopener noreferrer">WhatsApp<span className="visually-hidden"> (opens in a new tab)</span></a>
          </p>
        </section>

        {room && <section className="panel" aria-labelledby="room-title">
          <h2 id="room-title">{room.kind === 'main' ? room.name : `Room: ${room.name}`}</h2>
          <dl className="facts">
            {/* FE-159: main dining area sections have no fixed time and no maximum group */}
            <div><dt>Time</dt><dd>{room.hours === null ? <>From {formatVisitTime(preorder.arrivalTime)} <span className="muted">(no time limit)</span></> : <>{formatVisitTime(preorder.arrivalTime)} to {endTime(preorder.arrivalTime, room.hours + extraHours)} <span className="muted">({room.hours} h{extraHours ? ` + ${extraHours} extra` : ''})</span></>}</dd></div>
            <div><dt>Capacity</dt><dd>{guestRange(room)}</dd></div>
            {room.kind !== 'main' && <div><dt>Rate</dt><dd>{preorder.isWeekendRate ? 'Weekend' : 'Weekday'}</dd></div>}
            <div><dt>Minimum spend</dt><dd>{preorder.minSpendSen ? money(preorder.minSpendSen) : 'None'}</dd></div>
            <div><dt>Deposit</dt><dd>{preorder.depositSen ? <>{money(preorder.depositSen)} <span className="muted">(paid separately, not tracked)</span></> : 'None'}</dd></div>
          </dl>
          {minSpend && (minSpend.met
            ? <p className="min-spend met">Minimum spend met by the menu subtotal.</p>
            : <p className="min-spend short"><strong>{money(minSpend.shortSen)} below minimum spend.</strong> Guidance only: staff may accept the shortfall.</p>)}
          <h3>Extras</h3>
          {preorder.extras.length
            ? <ul className="extras">{preorder.extras.map(extra => <li key={extra.extraId}><span>{extra.quantity > 1 ? `${extra.quantity} × ` : ''}{extra.extraName}</span><span>{money(extra.lineTotalSen)}</span></li>)}</ul>
            : <p className="muted">No extras.</p>}
          {canEdit(preorder) && canAddEquipment(preorder) && <button type="button" className="secondary-button equipment-button" onClick={event => openEdit(event.currentTarget)}>
            {preorder.extras.length ? 'Change equipment' : 'Add equipment'}</button>}
          {room.kind !== 'main' && <p className="fine">Allow 3 hours between events in the same room.</p>}
        </section>}

        <section className="panel" aria-labelledby="log-title">
          <h2 id="log-title">Activity log</h2>
          <ol className="log">{[...preorder.changes].reverse().map((change, index) => <li key={index}>
            <p><strong>{actionText[change.action]}</strong> · {change.actor}</p>
            <p className="muted"><time dateTime={change.at}>{receivedTime(change.at)}</time></p>
            {change.reason && <p>Reason: {change.reason}</p>}
            {change.details && <ul className="log-details">{change.details.map((detail, i) => <li key={i}>{detail}</li>)}</ul>}
          </li>)}</ol>
        </section>
      </div>
    </div>

    <dialog ref={dialog} className="cancel-dialog" aria-labelledby="cancel-title" onClose={restoreFocus}>
      <form onSubmit={submitCancel} noValidate>
        <h2 id="cancel-title">Cancel {preorder.reference}?</h2>
        <p>The customer is not told automatically. Let them know on WhatsApp.</p>
        <label className="filter" htmlFor="cancel-reason"><span>Reason (required)</span></label>
        <textarea ref={reasonBox} id="cancel-reason" rows={3} maxLength={maxReasonLength} value={reason} aria-invalid={reasonError ? true : undefined}
          aria-describedby={reasonError ? 'cancel-error' : undefined} onChange={event => { setReason(event.target.value); setReasonError(''); }} />
        {reasonError && <p id="cancel-error" className="field-error" role="alert">{reasonError}</p>}
        <div className="dialog-actions">
          <button type="button" className="secondary-button" onClick={closeCancel}>Keep request</button>
          <button type="submit" className="danger-button">Cancel request</button>
        </div>
      </form>
    </dialog>

    {/* RC-06: completing is final, so ask first. */}
    <dialog ref={completeDialog} className="cancel-dialog" aria-labelledby="complete-title"
      onClose={() => requestAnimationFrame(() => (completeButton.current ?? headingRef.current)?.focus())}>
      <form onSubmit={complete}>
        <h2 id="complete-title">Mark {preorder.reference} completed?</h2>
        <p>Do this after the event is over. A completed request cannot be edited, cancelled or reopened.</p>
        <div className="dialog-actions">
          <button type="button" className="secondary-button" onClick={() => completeDialog.current?.close()}>Not yet</button>
          <button type="submit" className="primary-button">Mark completed</button>
        </div>
      </form>
    </dialog>

    {editing && <EditRequest preorder={preorder} leaveGuard={leaveGuard} onSave={saveEdit} onClose={closeEdit} />}
    <KitchenSheet preorder={preorder} />
  </section>;
}
