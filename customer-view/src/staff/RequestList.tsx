// Request list. FE-277 (user, 24 Nov 2026: "confusing; status not visible; colour the whole row; staff who are not
// good with computers must understand it"): status tabs with counts and a plain line saying what each status means,
// two labelled choices (which dates, which order) instead of loose buttons, rows coloured by status with the status
// first, the full reference, and an Open button on every row. Phones get one coloured card per request.
import { useState } from 'react';
import type { RefObject } from 'react';
import { CheckCheck, CircleCheck, Clock, Search, X } from 'lucide-react';
import { money } from '../menu.ts';
import { formatVisitTime } from '../visit.ts';
import { addDays, filterPreorders, sortByVisit, statusLabels, visitLabel } from './staff-logic.ts';
import type { PreorderStatus, StaffFilters, StaffPreorder } from './staff-logic.ts';
import { receivedTime, dayLabel } from './format.ts';

type Props = {
  headingRef: RefObject<HTMLHeadingElement | null>; preorders: StaffPreorder[]; today: string;
  filters: StaffFilters; onFilters: (filters: StaffFilters) => void;
};

// FE-280 (user, 24 Nov 2026: colour blind; red and green look the same): every status has its own icon as well as its
// word, and the colours are told apart by lightness and hue (amber, blue, red, grey), never red against green.
const statusIcons = { pending: Clock, confirmed: CircleCheck, cancelled: X, completed: CheckCheck } as const;
export function StatusBadge({ status, large = false }: { status: PreorderStatus; large?: boolean }) {
  const Icon = statusIcons[status];
  return <span className={`status status-${status}${large ? ' status-large' : ''}`}><Icon size={large ? 15 : 13} strokeWidth={2.4} aria-hidden="true" />{statusLabels[status]}</span>;
}

const tabs: { status: StaffFilters['status']; label: string; help: string }[] = [
  { status: 'all', label: 'All', help: 'Every request for the dates shown.' },
  { status: 'pending', label: 'Pending', help: 'New requests from the website. Open one to confirm or cancel it.' },
  { status: 'confirmed', label: 'Confirmed', help: 'Booked and going ahead. After the event, open it and mark it completed.' },
  { status: 'completed', label: 'Completed', help: 'The event is over. Nothing more to do.' },
  { status: 'cancelled', label: 'Cancelled', help: 'These will not go ahead. They stay here for the record.' },
];

type DateChoice = 'upcoming' | 'today' | 'week' | 'past' | 'all' | 'custom';
const dateChoices: { value: DateChoice; label: string }[] = [
  { value: 'upcoming', label: 'Upcoming (from today)' }, { value: 'today', label: 'Today only' },
  { value: 'week', label: 'Next 7 days' }, { value: 'past', label: 'Past visits' },
  { value: 'all', label: 'All dates' }, { value: 'custom', label: 'Pick dates…' },
];
function rangeOf(choice: DateChoice, today: string) {
  switch (choice) {
    case 'upcoming': return { from: today, to: '' };
    case 'today': return { from: today, to: today };
    case 'week': return { from: today, to: addDays(today, 6) };
    case 'past': return { from: '', to: addDays(today, -1) };
    default: return { from: '', to: '' };
  }
}
function choiceOf(filters: StaffFilters, today: string): DateChoice {
  const match = dateChoices.find(choice => choice.value !== 'custom' && choice.value !== 'all'
    && rangeOf(choice.value, today).from === filters.from && rangeOf(choice.value, today).to === filters.to);
  if (match) return match.value;
  return !filters.from && !filters.to ? 'all' : 'custom';
}

export default function RequestList({ headingRef, preorders, today, filters, onFilters }: Props) {
  const [direction, setDirection] = useState<'asc' | 'desc'>('asc');
  const [picking, setPicking] = useState(false);
  const choice = picking ? 'custom' : choiceOf(filters, today);
  const activeTab = filters.status === 'not-cancelled' ? 'all' : filters.status;
  const rows = sortByVisit(filterPreorders(preorders, filters), direction);
  const countFor = (status: StaffFilters['status']) => filterPreorders(preorders, { ...filters, status }).length;
  const set = <K extends keyof StaffFilters>(key: K, value: StaffFilters[K]) => onFilters({ ...filters, [key]: value });
  const open = (reference: string) => { window.location.hash = `/requests/${reference}`; };
  const rowClass = (item: StaffPreorder) => `row-${item.status}${visitLabel(item.visitDate, today) === 'Past' ? ' row-past' : ''}`;

  return <section className="staff-page" aria-labelledby="list-title">
    {/* FE-279 (anti-AI-look review): plain underlined status tabs, controls on the page (no box), no Open buttons:
        the whole row or card opens the request; status shows as the row colour plus its badge. */}
    <div className="page-head"><h1 id="list-title" ref={headingRef} tabIndex={-1}>Requests</h1></div>

    <div className="status-tabs" role="group" aria-label="Show requests by status">
      {tabs.map(tab => <button key={tab.status} type="button" className={`status-tab tab-${tab.status}`} aria-pressed={activeTab === tab.status}
        title={tab.help} onClick={() => set('status', tab.status)}>{tab.label} <span className="tab-count">{countFor(tab.status)}</span></button>)}
    </div>

    <form className="list-tools" role="search" aria-label="Find requests" onSubmit={event => event.preventDefault()}>
      <label className="filter filter-search"><span className="visually-hidden">Search</span>
        <Search size={18} aria-hidden="true" className="search-icon" />
        <input type="search" value={filters.search} placeholder="Search customer name or reference" maxLength={60}
          onChange={event => set('search', event.target.value)} /></label>
      <label className="filter"><span>Show visits</span>
        <select value={choice} onChange={event => {
          const value = event.target.value as DateChoice;
          setPicking(value === 'custom');
          if (value !== 'custom') onFilters({ ...filters, ...rangeOf(value, today) });
        }}>{dateChoices.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
      <label className="filter"><span>Order</span>
        <select value={direction} onChange={event => setDirection(event.target.value as 'asc' | 'desc')}>
          <option value="asc">Soonest visit first</option><option value="desc">Latest visit first</option>
        </select></label>
      {choice === 'custom' && <div className="date-range">
        <label className="filter"><span>From</span>
          <input type="date" value={filters.from} max={filters.to || undefined} onChange={event => set('from', event.target.value)} /></label>
        <label className="filter"><span>To</span>
          <input type="date" value={filters.to} min={filters.from || undefined} onChange={event => set('to', event.target.value)} /></label>
      </div>}
    </form>

    <p className="list-count" role="status">{rows.length === 1 ? '1 request' : `${rows.length} requests`}</p>

    {rows.length === 0 ? <p className="empty">No requests here. Try another status tab or choose "All dates".</p> : <>
      <div className="table-wrap">
        <table className="req-table">
          <caption className="visually-hidden">Requests, {direction === 'asc' ? 'soonest' : 'latest'} visit first</caption>
          <thead><tr>
            <th scope="col">Status</th>
            <th scope="col" aria-sort={direction === 'asc' ? 'ascending' : 'descending'}>Visit</th>
            <th scope="col">Customer</th><th scope="col" className="num">Guests</th><th scope="col">Seating</th>
            <th scope="col" className="num">Estimated total</th><th scope="col">Reference</th>
          </tr></thead>
          <tbody>{rows.map(item => {
            const label = visitLabel(item.visitDate, today);
            // FE-275: the whole row opens the request; the Open link is there for keyboards and to show it can be opened
            return <tr key={item.reference} className={rowClass(item)} onClick={event => { if (!(event.target as HTMLElement).closest('a')) open(item.reference); }}>
              <td><StatusBadge status={item.status} large /></td>
              <td><span className="visit-date">{dayLabel(item.visitDate)}</span><span className="visit-time">{formatVisitTime(item.arrivalTime)}
                {label && <span className={`when when-${label === 'Past' ? 'past' : 'soon'}`}>{label}</span>}</span></td>
              <th scope="row" className="cust">{item.contactName}<span className="sub">Received {receivedTime(item.createdAt)}</span></th>
              <td className="num">{item.guestCount}</td>
              <td>{item.roomName ?? <span className="muted">Not recorded</span>}</td>
              <td className="num">{money(item.totalSen)}</td>
              <td className="nowrap ref-cell"><a href={`#/requests/${item.reference}`} className="ref">{item.reference}</a></td>
            </tr>;
          })}</tbody>
        </table>
      </div>

      <ul className="req-cards" aria-label="Requests">{rows.map(item => {
        const label = visitLabel(item.visitDate, today);
        return <li key={item.reference} className={`req-card ${rowClass(item)}`}>
          <p className="card-line1"><a href={`#/requests/${item.reference}`} className="card-link"><strong>{dayLabel(item.visitDate)}, {formatVisitTime(item.arrivalTime)}</strong></a>
            <StatusBadge status={item.status} /></p>
          <p className="card-name">{item.contactName}{label && <span className={`when when-${label === 'Past' ? 'past' : 'soon'}`}>{label}</span>}</p>
          <p className="card-meta">{item.guestCount} pax, {item.roomName ?? 'seating not recorded'}, {money(item.totalSen)}, {item.reference}</p>
        </li>;
      })}</ul>
    </>}
  </section>;
}
