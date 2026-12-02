// FE-268 (user, 24 Nov 2026): month calendar. Each day shows how many pax are booked; choosing a day opens its
// "day sheet" with every preorder that day in arrival order, dishes included. Replaces the busy-days page and
// keeps its route (#/days/YYYY-MM-DD) and its rule: cancelled bookings are listed but never counted.
import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { ChevronLeft, ChevronRight, SquarePen } from 'lucide-react';
import { money } from '../menu.ts';
import { formatVisitTime } from '../visit.ts';
import { loadOf } from './busy-days.ts';
import { addDays, itemCount, sortByVisit } from './staff-logic.ts';
import type { StaffPreorder } from './staff-logic.ts';
import { count } from './format.ts';
import { StatusBadge } from './RequestList';
import { Lines } from './RequestDetail';
import { loadDayLines } from './staff-api.ts';
import { loadStaffMenu, menuReady } from './staff-menu.ts';
import type { PreorderItem } from './staff-logic.ts';

type Props = { headingRef: RefObject<HTMLHeadingElement | null>; preorders: StaffPreorder[]; today: string; date: string };

const utc = (date: string) => new Date(`${date}T00:00:00Z`);
const monthTitle = (date: string) => utc(date).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const longDate = (date: string) => utc(date).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const dishes = (n: number) => `${n} ${n === 1 ? 'dish' : 'dishes'}`;
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** The Monday-to-Sunday weeks that cover the month of `date`, as YYYY-MM-DD strings. */
export function monthGrid(date: string) {
  const first = `${date.slice(0, 7)}-01`;
  const start = addDays(first, -((utc(first).getUTCDay() + 6) % 7)); // back to Monday
  const weeks: string[][] = [];
  for (let day = start; weeks.length < 6; ) {
    const week = Array.from({ length: 7 }, (_, index) => addDays(day, index));
    if (weeks.length >= 4 && week[0].slice(0, 7) !== date.slice(0, 7)) break; // stop once a week starts in the next month
    weeks.push(week);
    day = addDays(day, 7);
  }
  return weeks;
}

/** The same day number in the month before or after, clamped to that month's length. */
export function shiftMonth(date: string, by: number) {
  const d = utc(date);
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + by, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d.getUTCDate(), last));
  return target.toISOString().slice(0, 10);
}

export default function Calendar({ headingRef, preorders, today, date }: Props) {
  const sheetTitle = useRef<HTMLHeadingElement>(null);
  const chosenByTap = useRef(false);
  const month = date.slice(0, 7);
  const onDay = (day: string) => preorders.filter(item => item.visitDate === day);
  const dayList = sortByVisit(onDay(date));
  const counted = dayList.filter(item => item.status !== 'cancelled');
  const cancelled = dayList.filter(item => item.status === 'cancelled');
  const load = loadOf(dayList);

  // FE-341: the live list holds summaries, so the chosen day's dish lines (and the menu that names their choices) are
  // read when the day is shown. Demo bookings already carry their lines.
  const needLines = counted.filter(item => item.detailsLoaded === false);
  const linesKey = needLines.map(item => `${item.reference}:${item.version ?? ''}:${item.totalSen}`).join(',');
  const [dayLines, setDayLines] = useState<{ key: string; lines: Map<string, PreorderItem[]> | null; failed: boolean } | null>(null);
  const readLines = () => {
    const key = linesKey;
    setDayLines({ key, lines: null, failed: false });
    Promise.all([loadDayLines(needLines.map(item => item.reference)), loadStaffMenu()])
      .then(([lines]) => setDayLines(current => current?.key === key ? { key, lines, failed: false } : current),
        () => setDayLines(current => current?.key === key ? { key, lines: null, failed: true } : current));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (linesKey) readLines(); }, [linesKey]);
  const linesOf = (item: StaffPreorder) => item.detailsLoaded !== false ? item.items
    : dayLines?.key === linesKey && menuReady() ? dayLines.lines?.get(item.reference) ?? null : null;

  // A tapped day moves focus to its sheet, which on a phone sits below the month.
  useEffect(() => {
    if (!chosenByTap.current) return;
    chosenByTap.current = false;
    sheetTitle.current?.scrollIntoView({ block: 'start' });
    sheetTitle.current?.focus({ preventScroll: true });
  }, [date]);

  return <section className="staff-page calendar-page" aria-labelledby="calendar-title">
    <div className="page-head"><h1 id="calendar-title" ref={headingRef} tabIndex={-1}>Calendar</h1></div>
    <div className="calendar-layout">
      <div className="month panel">
        <div className="month-head">
          <h2 id="month-title">{monthTitle(date)}</h2>
          <nav className="month-move" aria-label="Change month">
            <a href={`#/days/${shiftMonth(date, -1)}`} aria-label="Previous month"><ChevronLeft size={20} aria-hidden="true" /></a>
            <a href={`#/days/${today}`} className="month-today" aria-current={date === today ? 'date' : undefined}>Today</a>
            <a href={`#/days/${shiftMonth(date, 1)}`} aria-label="Next month"><ChevronRight size={20} aria-hidden="true" /></a>
          </nav>
        </div>
        <table className="month-grid">
          <caption className="visually-hidden">Pax booked each day in {monthTitle(date)}. Cancelled bookings are not counted.</caption>
          <thead><tr>{weekdays.map(day => <th key={day} scope="col">{day}</th>)}</tr></thead>
          <tbody>{monthGrid(date).map(week => <tr key={week[0]}>{week.map(day => {
            const dayLoad = loadOf(onDay(day));
            const outside = day.slice(0, 7) !== month;
            const label = `${longDate(day)}${day === today ? ', today' : ''}: ${dayLoad.bookings ? `${dayLoad.guests} pax, ${count(dayLoad.bookings, 'booking')}${dayLoad.pending ? `, ${dayLoad.pending} waiting for confirmation` : ''}` : 'no bookings'}`;
            return <td key={day} className={[outside ? 'outside' : '', day === today ? 'is-today' : '', day < today ? 'is-past' : '', dayLoad.bookings ? 'has-bookings' : ''].join(' ').trim() || undefined}>
              <a href={`#/days/${day}`} aria-label={label} aria-current={day === date ? 'date' : undefined} onClick={() => { chosenByTap.current = true; }}>
                <span className="day-number">{utc(day).getUTCDate()}</span>
                {dayLoad.bookings > 0 && <span className="day-pax"><strong>{dayLoad.guests}</strong> pax</span>}
                {dayLoad.bookings > 0 && <span className="day-count">{count(dayLoad.bookings, 'booking')}</span>}
                {dayLoad.pending > 0 && <span className="day-waiting">{dayLoad.pending} waiting</span>}
              </a>
            </td>;
          })}</tr>)}</tbody>
        </table>
        {/* FE-279: says what the marks on a day mean */}
        <p className="month-legend"><span><strong>18</strong> pax booked</span><span><span className="legend-waiting" aria-hidden="true" />Waiting for confirmation</span></p>
      </div>

      <section className="day-sheet" aria-labelledby="sheet-title">
        <h2 id="sheet-title" ref={sheetTitle} tabIndex={-1}>{longDate(date)}{date === today && <span className="sheet-today">Today</span>}</h2>
        {counted.length === 0
          ? <p className="sheet-empty">No bookings on this day{cancelled.length ? ` (${count(cancelled.length, 'cancelled booking')} below)` : ''}.</p>
          : <p className="sheet-total"><strong>{load.guests} pax</strong> in {count(load.bookings, 'booking')}, {dishes(load.items)} to prepare{load.pending ? `. ${load.pending} still waiting for confirmation.` : '.'}</p>}
        <ol className="sheet-list">{[...counted, ...cancelled].map(item => <li key={item.reference} className={`sheet-event row-${item.status}`}>
          <div className="event-time"><strong>{formatVisitTime(item.arrivalTime)}</strong><span>{item.guestCount} pax</span></div>
          <div className="event-body">
            <p className="event-head"><a href={`#/requests/${item.reference}`} className="ref">{item.reference}</a><StatusBadge status={item.status} /></p>
            <p className="event-who">{item.contactName}<span className="muted">, {item.roomName ?? 'seating not recorded'}</span></p>
            {/* FE-341 (user, 1 Dec 2026): the section or tables given at confirmation, so staff need not open the request */}
            {item.section && <p className="event-section"><strong>Section:</strong> {item.section}</p>}
            {item.status === 'cancelled'
              ? <p className="muted">Cancelled. Not counted in the day's pax or dishes.</p>
              : <>
                {(() => {
                  const lines = linesOf(item);
                  if (lines) return <Lines preorder={{ ...item, items: lines }} />;
                  if (dayLines?.key === linesKey && dayLines.failed) return <p className="muted">The dishes could not load. <button type="button" className="text-button" onClick={readLines}>Try again</button></p>;
                  return <p className="muted" role="status">Loading dishes…</p>;
                })()}
                {item.notes && <p className="event-notes"><strong>Notes:</strong> {item.notes}</p>}
                <p className="event-total">{dishes(itemCount(item))}, estimated total <strong>{money(item.totalSen)}</strong></p>
              </>}
            {/* FE-309 (user, 25 Nov 2026): a clear button to open the request (to confirm, edit or complete it) */}
            <a className="small-button event-open" href={`#/requests/${item.reference}`} aria-label={`Open request ${item.reference}`}>
              <SquarePen size={15} aria-hidden="true" />Open request</a>
          </div>
        </li>)}</ol>
      </section>
    </div>
  </section>;
}
