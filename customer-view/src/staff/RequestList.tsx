// Request list: filters, quick views, and a table that becomes cards on phones.
import { useState } from 'react';
import type { RefObject } from 'react';
import { money } from '../menu.ts';
import { formatVisitTime } from '../visit.ts';
import { addDays, daysUntil, filterPreorders, itemCount, noFilters, sortByVisit, statusLabels, visitLabel } from './staff-logic.ts';
import type { PreorderStatus, StaffFilters, StaffPreorder } from './staff-logic.ts';
import { receivedTime, shortDate } from './format.ts';

type Props = {
  headingRef: RefObject<HTMLHeadingElement | null>; preorders: StaffPreorder[]; today: string;
  filters: StaffFilters; onFilters: (filters: StaffFilters) => void;
};

export function StatusBadge({ status }: { status: PreorderStatus }) {
  return <span className={`status status-${status}`}>{statusLabels[status]}</span>;
}

export default function RequestList({ headingRef, preorders, today, filters, onFilters }: Props) {
  const [direction, setDirection] = useState<'asc' | 'desc'>('asc');
  const rows = sortByVisit(filterPreorders(preorders, filters), direction);
  const pendingCount = preorders.filter(item => item.status === 'pending' && daysUntil(item.visitDate, today) >= 0).length;
  // RC-03: the count and the list use the same seven days and both leave out cancelled requests.
  const week: StaffFilters = { ...noFilters, status: 'not-cancelled', from: today, to: addDays(today, 6) };
  const weekCount = filterPreorders(preorders, week).length;
  const set = <K extends keyof StaffFilters>(key: K, value: StaffFilters[K]) => onFilters({ ...filters, [key]: value });
  const rowClass = (item: StaffPreorder) => [`row-${item.status}`, daysUntil(item.visitDate, today) < 0 ? 'row-past' : ''].join(' ').trim();

  return <section className="staff-page" aria-labelledby="list-title">
    <div className="page-head">
      <h1 id="list-title" ref={headingRef} tabIndex={-1}>Requests</h1>
      <div className="quick-views" role="group" aria-label="Quick views">
        <button type="button" className="quick" aria-pressed={filters.status === 'pending' && filters.from === today && !filters.to}
          onClick={() => onFilters({ ...noFilters, status: 'pending', from: today })}>
          <strong>{pendingCount}</strong> pending, need confirmation</button>
        <button type="button" className="quick" aria-pressed={filters.status === week.status && filters.from === week.from && filters.to === week.to}
          onClick={() => onFilters(week)}>
          <strong>{weekCount}</strong> visits in the next 7 days</button>
      </div>
    </div>

    <form className="filters" role="search" aria-label="Filter requests" onSubmit={event => event.preventDefault()}>
      <label className="filter filter-search"><span>Search</span>
        <input type="search" value={filters.search} placeholder="Reference or customer name" maxLength={60}
          onChange={event => set('search', event.target.value)} /></label>
      <label className="filter"><span>Status</span>
        <select value={filters.status} onChange={event => set('status', event.target.value as StaffFilters['status'])}>
          <option value="all">All statuses</option>
          <option value="not-cancelled">Not cancelled</option>
          {Object.entries(statusLabels).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
        </select></label>
      <label className="filter"><span>Visit from</span>
        <input type="date" value={filters.from} max={filters.to || undefined} onChange={event => set('from', event.target.value)} /></label>
      <label className="filter"><span>Visit to</span>
        <input type="date" value={filters.to} min={filters.from || undefined} onChange={event => set('to', event.target.value)} /></label>
      <div className="filter-actions">
        <button type="button" className="secondary-button" onClick={() => onFilters({ ...noFilters, from: today })}>Upcoming</button>
        <button type="button" className="secondary-button" onClick={() => onFilters(noFilters)}>Show all</button>
      </div>
    </form>

    <div className="list-meta">
      <p role="status">{rows.length} of {preorders.length} requests shown</p>
      <button type="button" className="link-button" onClick={() => setDirection(direction === 'asc' ? 'desc' : 'asc')}>
        Visit date: {direction === 'asc' ? 'soonest first' : 'latest first'}<span className="visually-hidden"> (change order)</span></button>
    </div>

    {rows.length === 0 ? <p className="empty">No requests match these filters.</p> : <>
      <div className="table-wrap">
        <table className="req-table">
          <caption className="visually-hidden">Requests, sorted by visit date</caption>
          <thead><tr>
            <th scope="col">Reference</th>
            <th scope="col" aria-sort={direction === 'asc' ? 'ascending' : 'descending'}>Visit</th>
            <th scope="col">Seating</th><th scope="col" className="num">Guests</th><th scope="col">Customer</th>
            <th scope="col" className="num">Items</th><th scope="col" className="num">Subtotal</th>
            <th scope="col">Status</th><th scope="col">Received</th>
          </tr></thead>
          <tbody>{rows.map(item => {
            const label = visitLabel(item.visitDate, today);
            return <tr key={item.reference} className={rowClass(item)}>
              <th scope="row"><a href={`#/requests/${item.reference}`} className="ref">{item.reference}</a></th>
              <td className="nowrap"><span className="visit-date">{shortDate(item.visitDate)}</span> {formatVisitTime(item.arrivalTime)}
                {label && <span className={`when when-${label === 'Past' ? 'past' : 'soon'}`}>{label}</span>}</td>
              <td>{item.roomName ?? <span className="muted">Not recorded</span>}</td>
              <td className="num">{item.guestCount}</td>
              <td>{item.contactName}</td>
              <td className="num">{itemCount(item)}</td>
              <td className="num nowrap">{money(item.subtotalSen)}</td>
              <td><StatusBadge status={item.status} /></td>
              <td className="nowrap muted">{receivedTime(item.createdAt)}</td>
            </tr>;
          })}</tbody>
        </table>
      </div>

      <ul className="req-cards" aria-label="Requests, sorted by visit date">{rows.map(item => {
        const label = visitLabel(item.visitDate, today);
        return <li key={item.reference} className={`req-card ${rowClass(item)}`}>
          <div className="card-top">
            <a href={`#/requests/${item.reference}`} className="ref card-link">{item.reference}</a>
            <StatusBadge status={item.status} />
          </div>
          <p className="card-visit"><strong>{shortDate(item.visitDate)}, {formatVisitTime(item.arrivalTime)}</strong>
            {label && <span className={`when when-${label === 'Past' ? 'past' : 'soon'}`}>{label}</span>}</p>
          {item.roomName && <p>{item.roomName}</p>}
          <p>{item.contactName} · {item.guestCount} guests</p>
          <p className="card-foot"><span>{itemCount(item)} items · <strong>{money(item.subtotalSen)}</strong></span><span className="muted">Received {receivedTime(item.createdAt)}</span></p>
        </li>;
      })}</ul>
    </>}
  </section>;
}
