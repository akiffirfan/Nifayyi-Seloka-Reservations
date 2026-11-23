// FE-227: the numbers behind the busy-day view. No React, so tests can import it directly.
// There is deliberately no capacity or clash rule (PRODUCT.md, 20 Nov 2026): whether a day is
// too busy depends on times and quantities, so the view shows the numbers and staff decide.
import { addDays, daysUntil, itemCount, sortByVisit } from './staff-logic.ts';
import type { StaffPreorder } from './staff-logic.ts';

export type Load = { bookings: number; guests: number; items: number; pending: number };

/** Adds up bookings. Cancelled ones are left out; pending ones are included and also counted on their own. */
export function loadOf(list: StaffPreorder[]): Load {
  const counted = list.filter(item => item.status !== 'cancelled');
  return {
    bookings: counted.length,
    guests: counted.reduce((sum, item) => sum + item.guestCount, 0),
    items: counted.reduce((sum, item) => sum + itemCount(item), 0),
    pending: counted.filter(item => item.status === 'pending').length,
  };
}

/** One outlet's day: its totals, and its bookings grouped by the hour the guests arrive. */
export function outletDay(list: StaffPreorder[], date: string, outletId: string) {
  const all = list.filter(item => item.visitDate === date && item.outletId === outletId);
  const counted = sortByVisit(all.filter(item => item.status !== 'cancelled'));
  const hours = [...new Set(counted.map(item => item.arrivalTime.slice(0, 2)))].map(hour => {
    const bookings = counted.filter(item => item.arrivalTime.startsWith(hour));
    return { hour, bookings, load: loadOf(bookings) };
  });
  return { load: loadOf(counted), hours, cancelled: all.length - counted.length };
}

/** The seven days on screen: blocks of seven counted from today, so choosing a day does not move the list. */
export function weekAround(date: string, today: string) {
  const start = addDays(today, Math.floor(daysUntil(date, today) / 7) * 7);
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

/** The first date after `date` that has a booking which is not cancelled. */
export function nextBookedDay(list: StaffPreorder[], date: string, outletId: string) {
  const dates = list
    .filter(item => item.status !== 'cancelled' && item.visitDate > date && (outletId === 'all' || item.outletId === outletId))
    .map(item => item.visitDate);
  return dates.sort()[0];
}
