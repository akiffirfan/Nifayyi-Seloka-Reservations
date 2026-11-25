// FE-272, FE-279 (user, 24 Nov 2026; anti-AI-look review): the home page after sign-in, as a short to-do list:
// requests that need confirming, then today's bookings. Counts sit in the section headings; no number tiles.
import { useEffect, useState } from 'react';
import type { RefObject } from 'react';
import { History } from 'lucide-react';
import { formatVisitTime, kualaLumpurNow } from '../visit.ts';
import { loadOf } from './busy-days.ts';
import { daysUntil, filterPreorders, needsCompleting, sortByVisit, waitingFilter } from './staff-logic.ts';
import type { StaffFilters, StaffPreorder } from './staff-logic.ts';
import { receivedTime, dayLabel, shortDate } from './format.ts';
import { StatusBadge } from './RequestList';

type Props = {
  headingRef: RefObject<HTMLHeadingElement | null>; preorders: StaffPreorder[]; today: string;
  onOpenList: (filters: StaffFilters) => void;
};

const openRow = (reference: string) => (event: { target: EventTarget }) => {
  if (!(event.target as HTMLElement).closest('a')) window.location.hash = `/requests/${reference}`;
};

export default function Overview({ headingRef, preorders, today, onOpenList }: Props) {
  // FE-286: the Malaysia clock, checked every minute, so a booking joins "Mark as completed" once its time passes.
  const [now, setNow] = useState(() => kualaLumpurNow());
  useEffect(() => { const timer = window.setInterval(() => setNow(kualaLumpurNow()), 60_000); return () => window.clearInterval(timer); }, []);
  const toComplete = sortByVisit(needsCompleting(preorders, now));
  const agoLabel = (date: string) => { const days = -daysUntil(date, now.date); return days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`; };
  const waiting = sortByVisit(filterPreorders(preorders, waitingFilter(today)));
  const todayList = sortByVisit(preorders.filter(item => item.visitDate === today));
  const todayLoad = loadOf(todayList);
  const inDays = (date: string) => { const days = daysUntil(date, today); return days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`; };

  return <section className="staff-page overview" aria-labelledby="overview-title">
    <div className="page-head"><h1 id="overview-title" ref={headingRef} tabIndex={-1}>Overview</h1>
      <p className="page-sub">{shortDate(today)}</p></div>

    <section className="panel" aria-labelledby="waiting-title">
      <div className="panel-head"><h2 id="waiting-title">Needs your confirmation <span className="muted">({waiting.length})</span></h2>
        {waiting.length > 0 && <button type="button" className="text-button" onClick={() => onOpenList(waitingFilter(today))}>See all in Requests</button>}</div>
      {waiting.length === 0 ? <p className="panel-empty">Nothing to confirm. New website requests appear here.</p>
        : <ul className="mini-list">{waiting.map(item => <li key={item.reference} className="row-link" onClick={openRow(item.reference)}>
          <span className="mini-time">{dayLabel(item.visitDate)}<span className="muted">{formatVisitTime(item.arrivalTime)}, {inDays(item.visitDate)}</span></span>
          <span className="mini-main"><a href={`#/requests/${item.reference}`} className="mini-name">{item.contactName}</a>
            <span className="muted">{item.guestCount} pax, {item.roomName ?? 'seating not recorded'}, received {receivedTime(item.createdAt)}</span></span>
        </li>)}</ul>}
    </section>

    {/* FE-286 (user, 25 Nov 2026): staff must press Complete themselves, so confirmed bookings whose time has passed
        stay here until they do. Shown only when there is something to mark. */}
    {toComplete.length > 0 && <section className="panel" aria-labelledby="complete-title">
      <div className="panel-head"><h2 id="complete-title">Mark as completed <span className="muted">({toComplete.length})</span></h2></div>
      <p className="panel-note">These bookings have started or are over. Open each one and press Mark completed once the guests have been served.</p>
      <ul className="mini-list">{toComplete.map(item => <li key={item.reference} className="row-link" onClick={openRow(item.reference)}>
        <span className="mini-time">{dayLabel(item.visitDate)}<span className="muted">{formatVisitTime(item.arrivalTime)}, {agoLabel(item.visitDate)}</span></span>
        <span className="mini-main"><a href={`#/requests/${item.reference}`} className="mini-name">{item.contactName}</a>
          <span className="muted">{item.guestCount} pax, {item.roomName ?? 'seating not recorded'}</span></span>
        {item.visitDate < now.date && <span className="overdue-tag"><History size={15} aria-hidden="true" />Not marked yet</span>}
      </li>)}</ul>
    </section>}

    <section className="panel" aria-labelledby="today-title">
      <div className="panel-head"><h2 id="today-title">Today <span className="muted">({todayLoad.guests} pax, {todayLoad.bookings} {todayLoad.bookings === 1 ? 'booking' : 'bookings'})</span></h2>
        <a className="text-button" href={`#/days/${today}`}>Calendar</a></div>
      {todayList.length === 0 ? <p className="panel-empty">No bookings today.</p>
        : <ul className="mini-list">{todayList.map(item => <li key={item.reference} className={`row-link row-${item.status}`} onClick={openRow(item.reference)}>
          <span className="mini-time">{formatVisitTime(item.arrivalTime)}</span>
          <span className="mini-main"><a href={`#/requests/${item.reference}`} className="mini-name">{item.contactName}</a>
            <span className="muted">{item.guestCount} pax, {item.roomName ?? 'seating not recorded'}</span></span>
          <StatusBadge status={item.status} />
        </li>)}</ul>}
    </section>
  </section>;
}
