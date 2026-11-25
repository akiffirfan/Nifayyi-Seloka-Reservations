import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { lockPageScroll } from './scroll-lock';

/**
 * FE-153: our own calendar for the visit date. iPhone Safari ignores the `min` of a native date input, so its
 * picker offered today and earlier days although bookings open 2 days ahead (3 before 25 Nov 2026). Here days before `min` are greyed
 * out and cannot be chosen, the same on every phone and computer. A bottom sheet on phones, a card on desktop.
 * Keyboard: arrow keys move by day/week, Page Up/Down by month, Enter chooses, Escape closes.
 * Dates are plain "YYYY-MM-DD" strings, worked out in UTC so the device's time zone cannot shift a day.
 */
const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const toIso = (date: Date) => date.toISOString().slice(0, 10);
const fromIso = (iso: string) => new Date(`${iso}T00:00:00Z`);
const addDays = (iso: string, days: number) => { const date = fromIso(iso); date.setUTCDate(date.getUTCDate() + days); return toIso(date); };
const addMonths = (iso: string, months: number) => {
  const date = fromIso(iso); const day = date.getUTCDate();
  date.setUTCDate(1); date.setUTCMonth(date.getUTCMonth() + months);
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, last));
  return toIso(date);
};
const spoken = (iso: string) => fromIso(iso).toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const shown = (iso: string) => iso.split('-').reverse().join('/');

export default function DatePicker({ id, name, labelId, value, min, onChange, invalid, describedBy, note }: {
  id: string; name: string; labelId: string; value: string; min: string; onChange: (value: string) => void;
  invalid: boolean; describedBy?: string; note?: string;
}) {
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(min); // the day that keyboard focus sits on; its month is the one shown
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const grid = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    dialog.current?.showModal();
    return lockPageScroll(); // FE-156: the page behind does not scroll while the calendar is open
  }, [open]);
  useEffect(() => { if (open) grid.current?.querySelector<HTMLButtonElement>(`[data-day="${focused}"]`)?.focus(); }, [open, focused]);

  function openPicker() { setFocused(value && value >= min ? value : min); setOpen(true); }
  function close() { dialog.current?.close(); setOpen(false); trigger.current?.focus({ preventScroll: true }); }
  function choose(day: string) { onChange(day); close(); }
  const move = (day: string) => setFocused(day < min ? min : day);

  function onKeyDown(event: KeyboardEvent) {
    const steps: Record<string, () => string> = {
      ArrowLeft: () => addDays(focused, -1), ArrowRight: () => addDays(focused, 1),
      ArrowUp: () => addDays(focused, -7), ArrowDown: () => addDays(focused, 7),
      PageUp: () => addMonths(focused, -1), PageDown: () => addMonths(focused, 1),
    };
    if (!steps[event.key]) return;
    event.preventDefault();
    move(steps[event.key]());
  }

  // The month on screen, padded with blanks so the 1st falls under its weekday (weeks start on Monday).
  const first = fromIso(`${focused.slice(0, 8)}01`);
  const year = first.getUTCFullYear(); const month = first.getUTCMonth();
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const blanks = (first.getUTCDay() + 6) % 7;
  const days = Array.from({ length: lastDay }, (_, index) => toIso(new Date(Date.UTC(year, month, index + 1))));
  const canGoBack = `${focused.slice(0, 8)}01` > min;

  return <>
    <button ref={trigger} type="button" id={id} name={name} className={`date-trigger${value ? '' : ' is-empty'}`}
      aria-haspopup="dialog" aria-invalid={invalid} aria-describedby={describedBy}
      aria-labelledby={`${labelId} ${id}-value`} onClick={openPicker}>
      <span id={`${id}-value`}>{value ? shown(value) : 'dd/mm/yyyy'}</span>
      <CalendarDays size={20} strokeWidth={1.8} aria-hidden="true" />
    </button>
    {open && <dialog ref={dialog} className="date-sheet" aria-labelledby={`${id}-month`}
      onCancel={event => { event.preventDefault(); close(); }}
      onClick={event => { if (event.target === dialog.current) close(); }}>
      <div className="date-sheet-head">
        <h2 id={`${id}-month`} aria-live="polite">{monthNames[month]} {year}</h2>
        <button type="button" className="date-nav" aria-label="Previous month" disabled={!canGoBack} onClick={() => move(addMonths(focused, -1))}><ChevronLeft size={20} strokeWidth={2} aria-hidden="true" /></button>
        <button type="button" className="date-nav" aria-label="Next month" onClick={() => move(addMonths(focused, 1))}><ChevronRight size={20} strokeWidth={2} aria-hidden="true" /></button>
      </div>
      <div className="date-weekdays" aria-hidden="true">{weekdays.map(day => <span key={day}>{day}</span>)}</div>
      <div className="date-days" ref={grid} onKeyDown={onKeyDown}>
        {Array.from({ length: blanks }, (_, index) => <span key={`blank-${index}`} aria-hidden="true" />)}
        {days.map(day => {
          const closed = day < min;
          return <button key={day} type="button" data-day={day} className={`date-day${day === value ? ' is-selected' : ''}`}
            disabled={closed} tabIndex={day === focused ? 0 : -1} aria-pressed={day === value}
            aria-label={`${spoken(day)}${closed ? ', not available' : ''}`} onClick={() => choose(day)}>{Number(day.slice(8))}</button>;
        })}
      </div>
      {note && <p className="date-sheet-note">{note}</p>}
      <button type="button" className="date-sheet-close" onClick={close}>Cancel</button>
    </dialog>}
  </>;
}
