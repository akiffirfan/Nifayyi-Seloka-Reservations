// FE-227: busy-day view. Seven days with each outlet's totals, and the chosen day by arrival hour.
import { useEffect, useRef, useState } from 'react';
import type { MouseEvent, RefObject } from 'react';
import { findRoom } from '../rooms.ts';
import { formatVisitTime } from '../visit.ts';
import { loadOf, nextBookedDay, outletDay, weekAround } from './busy-days.ts';
import type { Load } from './busy-days.ts';
import { addDays, isDayDate, itemCount, visitLabel } from './staff-logic.ts';
import type { StaffPreorder } from './staff-logic.ts';
import { count, endTime, outletName, shortDate } from './format.ts';
import { StatusBadge } from './RequestList';

type Props = {
  headingRef: RefObject<HTMLHeadingElement | null>; preorders: StaffPreorder[]; today: string;
  date: string; outletId: string; // FE-238: the signed-in account's outlet; preorders are already only that outlet's
};

const dayHref = (date: string) => `#/days/${date}`;
/** Shows another day without adding a history entry (the date field changes it while staff type). */
function replaceDay(date: string) {
  window.history.replaceState(window.history.state, '', dayHref(date));
  window.dispatchEvent(new PopStateEvent('popstate'));
}

function LoadText({ load }: { load: Load }) {
  return <>
    <span>{count(load.bookings, 'booking')}</span>
    <span>{count(load.guests, 'guest')}</span>
    <span>{count(load.items, 'item')}</span>
    {load.pending > 0 && <span className="load-pending">{load.pending} pending</span>}
  </>;
}

function Booking({ booking }: { booking: StaffPreorder }) {
  const room = booking.roomId ? findRoom(booking.outletId, booking.roomId) : undefined;
  const extraHours = booking.extras.find(extra => extra.extraId === 'extra-hour')?.quantity ?? 0;
  return <li className={`day-booking row-${booking.status}`}>
    <p className="day-time">{formatVisitTime(booking.arrivalTime)}
      {room && room.hours !== null && <span>until {endTime(booking.arrivalTime, room.hours + extraHours)}</span>}</p>
    <p className="day-who"><a className="ref card-link" href={`#/requests/${booking.reference}`}>{booking.reference}</a>
      <span>{booking.contactName}</span>
      <span className="muted">{booking.roomName}</span></p>
    <p className="day-size"><span>{count(booking.guestCount, 'guest')}</span><span>{count(itemCount(booking), 'item')}</span></p>
    <StatusBadge status={booking.status} />
  </li>;
}

export default function BusyDays({ headingRef, preorders, today, date, outletId }: Props) {
  const dayHeading = useRef<HTMLHeadingElement>(null);
  const focusDay = useRef(false);
  const strip = useRef<HTMLUListElement>(null);
  const [typed, setTyped] = useState(date); // CR-02: what is in the date field while it is being typed
  useEffect(() => setTyped(date), [date]);
  // RV-02: wait for a pause, because browsers limit how often a page may change its address.
  useEffect(() => {
    if (typed === date || !isDayDate(typed)) return;
    const timer = window.setTimeout(() => replaceDay(typed), 300);
    return () => window.clearTimeout(timer);
  }, [typed]); // not on [date]: a day chosen by link or Back must not be undone by the old typed value
  const shown = [{ id: outletId, name: outletName(outletId) }];
  const days = weekAround(date, today);
  const label = visitLabel(date, today);
  const dayLoad = loadOf(preorders.filter(item => item.visitDate === date && shown.some(outlet => outlet.id === item.outletId)));
  const next = nextBookedDay(preorders, date, outletId);

  // Only a chosen day moves focus; typing in the date field must not.
  useEffect(() => {
    if (focusDay.current) dayHeading.current?.focus();
    focusDay.current = false;
  }, [date]);
  // On narrower screens the seven days are a sideways strip: keep the chosen one in sight.
  useEffect(() => {
    const list = strip.current;
    const chosen = list?.querySelector('[aria-current]')?.parentElement;
    if (!list || !chosen) return;
    const box = list.getBoundingClientRect(), item = chosen.getBoundingClientRect();
    list.scrollLeft += item.left - box.left - (box.width - item.width) / 2;
  }, [date]);
  // CR-09: Ctrl, Shift or Cmd click opens another tab and does not choose the day here.
  const summary = `${shortDate(date)}: ${count(dayLoad.bookings, 'booking')}, ${count(dayLoad.guests, 'guest')}, ${count(dayLoad.items, 'item')}${dayLoad.pending ? `, ${dayLoad.pending} pending` : ''}`;
  // N5: announce after a pause, so typing a date does not read out every date on the way.
  const [announced, setAnnounced] = useState('');
  useEffect(() => {
    const timer = window.setTimeout(() => setAnnounced(summary), 800);
    return () => window.clearTimeout(timer);
  }, [summary]);
  const chooseDay = (event: MouseEvent) => { focusDay.current = !(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey); };

  return <section className="staff-page" aria-labelledby="days-title">
    <div className="page-head">
      <div>
        <h1 id="days-title" ref={headingRef} tabIndex={-1}>Busy days</h1>
        {/* A11Y-04: says the result when the day changes. */}
        <p className="visually-hidden" role="status">{announced}</p>
        <p className="print-only">Outlet: {shown[0].name}</p>
        <p className="page-note">Cancelled bookings are not counted.</p>
      </div>
      <div className="day-filters">
        <label className="filter"><span>Date</span>
          <input type="date" value={typed} min="2000-01-01" max="2099-12-31"
            onChange={event => setTyped(event.target.value)}
            onBlur={() => {
              if (!isDayDate(typed)) setTyped(date); // RV-03: an empty field goes back to the day on screen
              else if (typed !== date) replaceDay(typed);
            }} /></label>
      </div>
    </div>

    <div className="days-layout">
      <nav className="week" aria-label="Choose a day">
        <div className="week-move">
          <a href={dayHref(addDays(days[0], -7))}>← Earlier<span className="visually-hidden"> seven days</span></a>
          <a href={dayHref(today)}>Today</a>
          <a href={dayHref(addDays(days[0], 7))}>Later →<span className="visually-hidden"> seven days</span></a>
        </div>
        <ul ref={strip}>{days.map(day => {
          const loads = shown.map(outlet => ({ outlet, load: outletDay(preorders, day, outlet.id).load })).filter(entry => entry.load.bookings > 0);
          const dayLabel = visitLabel(day, today);
          return <li key={day}>
            <a className="week-day" href={dayHref(day)} aria-current={day === date ? 'date' : undefined}
              // A11Y-02: bring a keyboard-focused day fully into the sideways strip (not on a mouse press, which would move the target).
              onFocus={event => { if (event.currentTarget.matches(':focus-visible')) event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }}
              onClick={event => { if (day !== date) chooseDay(event); }}>
              <span className="week-date">{shortDate(day)}{(dayLabel === 'Today' || dayLabel === 'Tomorrow') && <span className="when when-soon">{dayLabel}</span>}</span>
              {loads.length === 0 ? <span className="muted">No bookings</span> : loads.map(({ outlet, load }) =>
                <span key={outlet.id} className="week-load"><LoadText load={load} /></span>)}
            </a>
          </li>;
        })}</ul>
      </nav>

      <div className="day">
        <h2 className="day-title" ref={dayHeading} tabIndex={-1}>{shortDate(date)}
          {label && <span className={`when when-${label === 'Past' ? 'past' : 'soon'}`}>{label}</span>}</h2>
        {dayLoad.bookings === 0 && <p className="empty">No bookings on this day.{' '}
          {next && <a className="next-day" href={dayHref(next)} onClick={chooseDay}>Go to the next day with bookings ({shortDate(next)})</a>}</p>}
        {shown.map(outlet => {
          const { load, hours, cancelled } = outletDay(preorders, date, outlet.id);
          if (!load.bookings && !cancelled) return null;
          return <section key={outlet.id} className="panel day-outlet" aria-label={`Bookings on ${shortDate(date)}`}>
            {load.bookings > 0 && <p className="load"><LoadText load={load} /></p>}
            {hours.map(({ hour, bookings, load: hourLoad }) => <div key={hour} className="hour">
              <h4>Arriving {formatVisitTime(`${hour}:00`)} to {formatVisitTime(`${hour}:59`)}
                {bookings.length > 1 && <span className="load"><LoadText load={hourLoad} /></span>}</h4>
              <ul>{bookings.map(booking => <Booking key={booking.reference} booking={booking} />)}</ul>
            </div>)}
            {cancelled > 0 && <p className="fine">{count(cancelled, 'cancelled booking')} not shown.</p>}
          </section>;
        })}
      </div>
    </div>
  </section>;
}
