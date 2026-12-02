import { findRoom, roomsFor } from './rooms.ts';
import type { Room } from './rooms.ts';

export const arrivalHours = { opens: '12:00', closes: '23:00' } as const;
// Last arrival per outlet where it is earlier than arrivalHours.closes. Seloka (user, 27 Nov 2026): 10:00 PM, the
// outlets' closing time on selokanasilemak.com. The server repeats this map (validate.ts) and a test compares them.
export const lastArrivalByOutlet: Readonly<Record<string, string>> = { 'seloka-meru': '22:00', 'seloka-station-18': '22:00' };
export function arrivalCloses(outlet: string) { return Object.hasOwn(lastArrivalByOutlet, outlet) ? lastArrivalByOutlet[outlet] : arrivalHours.closes; }
/** Preorders must be made at least this many days before the visit (no same-day bookings). */
export const minDaysAhead = 2; // user, 25 Nov 2026 (was 3, 11 Nov)
/** FE-163: bookings are for groups of 15 or more at both Nifayyi outlets; smaller groups just walk in (user, 17 Nov 2026). */
export const minGroupSize = 15;
/** The most guests a booking can have; must equal the booking server's MAX_GUESTS (F3). */
export const maxGuests = 9999;

/** Earliest bookable date (YYYY-MM-DD) in Malaysia time: today + minDaysAhead. */
export function earliestBookingDate(now = new Date()) {
  const today = kualaLumpurNow(now).date;
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + minDaysAhead);
  return date.toISOString().slice(0, 10);
}

/** Every request is dine-in; there is no order-type choice (user decision, 16 Nov 2026). */
export type Visit = { outlet: string; room: string; date: string; time: string; guests: string };

/** Charge rates in percent for an outlet (PRODUCT.md). Nifayyi: 6% SST + 6% service charge (user, 16 Nov 2026).
 *  Seloka: no SST added, menu prices already include tax; 6% service charge (user, 30 Nov 2026, from Seloka's own
 *  Odaring and Zeoniq carts). Must match the booking function's SELOKA_ / NIFAYYI_ rate settings. */
export function chargeRates(outletId: string) {
  return outletId.startsWith('seloka-') ? { sst: 0, serviceCharge: 6 } : { sst: 6, serviceCharge: 6 };
}

/** Charges on the menu subtotal plus any room extras (extras are charged the same way as the package: user, 16 Nov 2026). */
export function chargesOn(chargeableSen: number, outletId: string) {
  const rates = chargeRates(outletId);
  const sstSen = Math.round(chargeableSen * rates.sst / 100);
  const serviceChargeSen = Math.round(chargeableSen * rates.serviceCharge / 100);
  return { sstSen, serviceChargeSen };
}

/** Plain note under the totals, e.g. "6% SST and 6% service charge on menu items." */
export function chargesNote(outletId: string, withExtras: boolean) {
  const rates = chargeRates(outletId);
  const what = withExtras ? 'menu items and extras' : 'menu items';
  return rates.sst ? `${rates.sst}% SST and ${rates.serviceCharge}% service charge on ${what}.`
    : `${rates.serviceCharge}% service charge on ${what}. Prices include tax.`;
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

export function bookingTimes(date: string, now = new Date(), outlet = '') {
  if (!isValidDate(date) || date < earliestBookingDate(now)) return [];
  // FE-177 (user, 18 Nov 2026): every minute from 12:00 PM to 11:00 PM can be chosen (was quarter-hours only).
  return Array.from({ length: 11 * 60 + 1 }, (_, index) => {
    const minutes = 12 * 60 + index;
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  }).filter(time => time <= arrivalCloses(outlet));
}

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function validateVisit(visit: Visit, outletIds: readonly string[], now = new Date()): VisitErrors {
  const errors: VisitErrors = {};
  if (!outletIds.includes(visit.outlet)) errors.outlet = 'Choose an outlet to continue.';
  if (!isValidDate(visit.date)) errors.date = 'Choose a visit date.';
  else if (visit.date < earliestBookingDate(now)) errors.date = `Book at least ${minDaysAhead} days ahead. The earliest date is ${formatVisitDate(earliestBookingDate(now))}.`;
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(visit.time)) errors.time = 'Choose an arrival time.';
  else if (visit.time < arrivalHours.opens || visit.time > arrivalCloses(visit.outlet)) errors.time = `Choose a time between 12:00 PM and ${formatVisitTime(arrivalCloses(visit.outlet))}.`;
  const needsRoom = roomsFor(visit.outlet).length > 0;
  const room = needsRoom ? findRoom(visit.outlet, visit.room) : undefined;
  if (needsRoom && !room) errors.room = 'Choose where you would like to sit.';
  if (!/^\d+$/.test(visit.guests) || !Number.isSafeInteger(Number(visit.guests)) || Number(visit.guests) < 1)
    errors.guests = 'Enter how many guests are coming.'; // FE-165: plain wording (user, 18 Nov 2026)
  // FE-347 (user, 2 Dec 2026): an event room takes 5 fewer than its usual minimum up to 5 more than its capacity
  // (Private Room 10-30, Dining Hall 35-65), checked by the booking server too (handler.ts, ROOM_GUEST_MARGIN).
  else if (room && room.kind !== 'main' && outsideRoomRange(room, Number(visit.guests)))
    errors.guests = `The ${room.name} is for ${guestRange(room)}.`; // user: show the usual range only, not the 5 either side
  else if (!(room && room.kind !== 'main') && Number(visit.guests) < minGroupSize)
    errors.guests = `Minimum ${minGroupSize} guests. Smaller groups can walk in.`; // FE-164: short wording (user)
  // F3 (test plan, 1 Dec 2026): the booking server refuses more than 9,999 guests (validate.ts MAX_GUESTS), so the
  // website stops there too with a clear message instead of failing at Submit with "Please try again".
  else if (Number(visit.guests) > maxGuests)
    errors.guests = 'Enter 9,999 guests or fewer.';
  // FE-235 (user, 23 Nov 2026): a room's own minimum (Dining Hall 40) is a recommendation, not a block, with no note (user).
  // FE-163: a room's capacity is not a hard limit (staff can sometimes fit more, user 17 Nov 2026); now limited to 5 over (FE-347).
  return errors;
}

/** FE-347 (user, 2 Dec 2026): 5 guests either side of an event room's usual range. Same margin as the server. */
export const roomGuestMargin = 5;
export function roomGuestLimits(room: Room) {
  return { fewest: (room.minGuests ?? minGroupSize) - roomGuestMargin, most: room.capacity === null ? Infinity : room.capacity + roomGuestMargin };
}
function outsideRoomRange(room: Room, guests: number) {
  const { fewest, most } = roomGuestLimits(room);
  return guests < fewest || guests > most;
}

// FE-347 (user, 2 Dec 2026): the "over the usual size" note (FE-163, FE-166) is removed; numbers inside the room's
// range are simply accepted.

/** FE-169: one guest-range wording for the room card, the review step and the staff view ("15–25 guests", "From 15 guests"). */
export function guestRange(room: Room) {
  const fewest = room.minGuests ?? minGroupSize;
  return room.capacity === null ? `From ${fewest} guests` : `${fewest}–${room.capacity} guests`;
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

