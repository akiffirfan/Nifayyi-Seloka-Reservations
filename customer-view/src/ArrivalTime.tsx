import { Clock } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { lockPageScroll } from './scroll-lock';
import { formatVisitTime } from './visit';

/**
 * FE-171: arrival time like a normal time input (user, 18 Nov 2026; replaces the FE-170 list).
 * The field looks like the visit date field and shows "--:-- --" until a time is chosen. It opens a picker with
 * three columns, hour / minute / AM-PM, as on a phone's or browser's own time input. Choices that are not
 * bookable (outside noon to 11 PM) are greyed out, so only times in `times` can be chosen.
 * A bottom sheet on phones and a card on desktop, the same as the calendar.
 */
type Parts = { hour: number | null; minute: string | null; period: 'AM' | 'PM' | null };
const hours = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const minutes = Array.from({ length: 60 }, (_, minute) => String(minute).padStart(2, '0')); // FE-177: every minute
const periods = ['AM', 'PM'] as const;
const to24 = (hour: number, minute: string, period: 'AM' | 'PM') => `${String((hour % 12) + (period === 'PM' ? 12 : 0)).padStart(2, '0')}:${minute}`;
const toParts = (time: string): Parts => {
  const h = Number(time.slice(0, 2));
  return { hour: h % 12 || 12, minute: time.slice(3), period: h < 12 ? 'AM' : 'PM' };
};

export default function ArrivalTime({ value, times, onChange, invalid, describedBy, labelId }: {
  value: string; times: string[]; onChange: (value: string) => void; invalid: boolean; describedBy: string; labelId: string;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Parts>({ hour: null, minute: null, period: null });
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!open) return;
    dialog.current?.showModal();
    // Bring each column's chosen value into view.
    dialog.current?.querySelectorAll<HTMLButtonElement>('[aria-pressed="true"]').forEach(button => button.scrollIntoView({ block: 'center' }));
    return lockPageScroll(); // FE-156: the page behind does not scroll while the picker is open
  }, [open]);

  if (!times.length) return <p className="time-empty" id="visit-time" aria-describedby={describedBy}>Choose a date first to see times.</p>;

  // With only afternoon/evening times, PM is chosen for the customer.
  const onlyPeriod = periods.filter(period => times.some(time => toParts(time).period === period));
  function openPicker() {
    setDraft(value ? toParts(value) : { hour: null, minute: null, period: onlyPeriod.length === 1 ? onlyPeriod[0] : null });
    setOpen(true);
  }
  function close() { dialog.current?.close(); setOpen(false); trigger.current?.focus({ preventScroll: true }); }

  const bookable = (parts: Parts) => times.some(time => {
    const t = toParts(time);
    return (parts.hour === null || t.hour === parts.hour) && (parts.minute === null || t.minute === parts.minute) && (parts.period === null || t.period === parts.period);
  });
  const chosen = draft.hour !== null && draft.minute !== null && draft.period !== null ? to24(draft.hour, draft.minute, draft.period) : '';
  const ready = Boolean(chosen && times.includes(chosen));
  function pick(change: Partial<Parts>) {
    const next = { ...draft, ...change };
    // Changing the hour can make the minute impossible (11 PM only has :00); clear it rather than keep a bad time.
    if (next.minute !== null && !bookable(next)) next.minute = null;
    setDraft(next);
  }
  function done() { if (ready) { onChange(chosen); close(); } }

  const column = <T extends string | number>(label: string, options: readonly T[], selected: T | null, key: keyof Parts, show: (option: T) => string) =>
    <div className="time-column" role="group" aria-label={label}>
      {options.map(option => {
        const possible = bookable({ ...draft, minute: key === 'hour' ? null : draft.minute, [key]: option });
        return <button key={option} type="button" className="time-cell" aria-pressed={selected === option} disabled={!possible}
          onClick={() => pick({ [key]: option } as Partial<Parts>)}>{show(option)}</button>;
      })}
    </div>;

  return <>
    <button ref={trigger} type="button" id="visit-time" name="time" className={`date-trigger time-trigger${value ? '' : ' is-empty'}`}
      aria-haspopup="dialog" aria-invalid={invalid} aria-describedby={describedBy}
      aria-labelledby={`${labelId} visit-time-value`} onClick={openPicker}>
      <span id="visit-time-value">{value ? formatVisitTime(value) : '--:-- --'}</span>
      <Clock size={20} strokeWidth={1.8} aria-hidden="true" />
    </button>
    {open && <dialog ref={dialog} className="date-sheet time-sheet" aria-labelledby="time-sheet-title"
      onCancel={event => { event.preventDefault(); close(); }}
      onClick={event => { if (event.target === dialog.current) close(); }}>
      <div className="date-sheet-head"><h2 id="time-sheet-title">Arrival time</h2></div>
      <p className="time-sheet-value" aria-live="polite">
        {draft.hour ?? '--'}:{draft.minute ?? '--'} {draft.period ?? '--'}
      </p>
      <div className="time-columns">
        {column('Hour', hours, draft.hour, 'hour', hour => String(hour))}
        {column('Minute', minutes, draft.minute, 'minute', minute => minute)}
        {column('AM or PM', periods, draft.period, 'period', period => period)}
      </div>
      <p className="date-sheet-note">Open from 12:00 PM to 11:00 PM.</p>
      <div className="time-sheet-actions">
        <button type="button" className="date-sheet-close" onClick={close}>Cancel</button>
        <button type="button" className="time-sheet-done" disabled={!ready} onClick={done}>Done</button>
      </div>
    </dialog>}
  </>;
}
