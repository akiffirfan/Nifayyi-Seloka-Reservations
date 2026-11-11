import { findRoom, roomsFor } from './rooms.ts';

export const arrivalHours = { opens: '12:00', closes: '23:00' } as const;
/** Preorders must be made at least this many days before the visit (no same-day bookings). */
export const minDaysAhead = 3;

/** Earliest bookable date (YYYY-MM-DD) in Malaysia time: today + minDaysAhead. */
export function earliestBookingDate(now = new Date()) {
  const today = kualaLumpurNow(now).date;
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + minDaysAhead);
  return date.toISOString().slice(0, 10);
}

export type OrderType = 'dine-in' | 'takeaway';
export type Visit = { outlet: string; orderType: OrderType | ''; room: string; date: string; time: string; guests: string };

export const orderTypes: { id: OrderType; label: string; detail: string }[] = [
  { id: 'dine-in', label: 'Dine-in', detail: 'Eat at the outlet' },
  { id: 'takeaway', label: 'Takeaway', detail: 'Pick up at the outlet' },
];

/** Charges from PRODUCT.md: dine-in 6% SST + 6% service charge; takeaway 6% SST only.
 *  Applied to the menu subtotal only, because charges on extras are not yet confirmed. */
export function menuCharges(orderType: OrderType | '', subtotalSen: number) {
  const sstSen = orderType ? Math.round(subtotalSen * 0.06) : 0;
  const serviceChargeSen = orderType === 'dine-in' ? Math.round(subtotalSen * 0.06) : 0;
  return { sstSen, serviceChargeSen };
}
export type VisitErrors = Partial<Record<keyof Visit, string>>;

export function kualaLumpurNow(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kuala_Lumpur', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now);
  const part = (type: string) => parts.find((value) => value.type === type)!.value;
  return { date: `${part('year')}-${part('month')}-${part('day')}`, time: `${part('hour')}:${part('minute')}` };
}

export function bookingTimes(date: string, now = new Date()) {
  if (!isValidDate(date) || date < earliestBookingDate(now)) return [];
  return Array.from({ length: 45 }, (_, index) => {
    const minutes = 12 * 60 + index * 15;
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  });
}

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function validateVisit(visit: Visit, outletIds: readonly string[], now = new Date()): VisitErrors {
  const errors: VisitErrors = {};
  if (!outletIds.includes(visit.outlet)) errors.outlet = 'Choose an outlet to continue.';
  if (visit.orderType !== 'dine-in' && visit.orderType !== 'takeaway') errors.orderType = 'Choose dine-in or takeaway.';
  if (!isValidDate(visit.date)) errors.date = 'Enter a valid visit date.';
  else if (visit.date < earliestBookingDate(now)) errors.date = `Book at least ${minDaysAhead} days ahead. The earliest date is ${formatVisitDate(earliestBookingDate(now))}.`;
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(visit.time)) errors.time = 'Enter a valid time.';
  else if (visit.time < arrivalHours.opens || visit.time > arrivalHours.closes) errors.time = 'Choose a time between 12:00 PM and 11:00 PM.';
  else if (Number(visit.time.slice(3)) % 15 !== 0) errors.time = 'Choose a time in 15-minute intervals.';
  const needsRoom = visit.orderType === 'dine-in' && roomsFor(visit.outlet).length > 0;
  const room = needsRoom ? findRoom(visit.outlet, visit.room) : undefined;
  if (needsRoom && !room) errors.room = 'Choose a room for your event.';
  if (!/^\d+$/.test(visit.guests) || !Number.isSafeInteger(Number(visit.guests)) || Number(visit.guests) < 1)
    errors.guests = 'Enter a positive whole number of guests.';
  else if (room && Number(visit.guests) > room.capacity)
    errors.guests = `The ${room.name} holds up to ${room.capacity} guests.`;
  return errors;
}

export function formatVisitDate(date: string) {
  if (!isValidDate(date)) return 'Not entered';
  return new Intl.DateTimeFormat('en-MY', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${date}T00:00:00Z`));
}

export function formatVisitTime(time: string) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return 'Not entered';
  const [hour, minute] = time.split(':');
  return `${Number(hour) % 12 || 12}:${minute} ${Number(hour) >= 12 ? 'PM' : 'AM'}`;
}

