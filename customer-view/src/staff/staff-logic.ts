// Pure logic for the staff view PROTOTYPE (FE-113): types, filters, sorting and status changes.
// No React and no network here, so tests can import it directly.
// Field and status names follow BACKEND.md section 4.2 (app.preorders, preorder_items,
// preorder_extras) and 4.3 (preorder_changes), written in camelCase for TypeScript.
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import type { Choices } from '../options.ts';

/** BACKEND.md 4.2: `status check in ('pending','confirmed','cancelled','completed')` (user, 16 Nov 2026). */
export type PreorderStatus = 'pending' | 'confirmed' | 'cancelled' | 'completed';

export type PreorderItem = {
  /** The line's database id (real site only); the edit names lines by it. */
  lineId?: number;
  itemId: string; itemName: string; zeoniqCode: string | null; quantity: number;
  choices: Choices; selectionSummary: string[]; note: string | null;
  unitPriceSen: number; lineTotalSen: number;
};
export type PreorderExtra = { extraId: string; extraName: string; quantity: number; unitPriceSen: number; lineTotalSen: number };

/** One line of the audit trail (BACKEND.md 4.3 `preorder_changes`: who, when, action). */
export type PreorderChange = { at: string; actor: string; action: 'submitted' | 'confirmed' | 'cancelled' | 'completed' | 'edited'; reason?: string; details?: string[] };

export type StaffPreorder = {
  reference: string; brand: 'nifayyi'; outletId: string;
  roomId: string | null; roomName: string | null;
  /** FE-280: the section or tables staff give the group typed in by staff at any outlet (user, 25 Nov 2026, FE-300). */
  section?: string | null;
  visitDate: string; arrivalTime: string; guestCount: number;
  contactName: string; contactPhone: string; notes: string;
  status: PreorderStatus;
  // Set only when a room is booked (BACKEND.md: null without a room).
  isWeekendRate: boolean | null; minSpendSen: number | null; depositSen: number | null;
  items: PreorderItem[]; extras: PreorderExtra[];
  /** FE-337: the live list holds summaries only (detailsLoaded false): items, extras and the change history are
   *  empty there and itemCount comes from the database. Opening a booking loads the full one. Sample data has no flag. */
  detailsLoaded?: boolean; itemCount?: number;
  subtotalSen: number; sstSen: number; serviceChargeSen: number; extrasSen: number; totalSen: number;
  createdAt: string; // when the request was received (ISO, UTC)
  changes: PreorderChange[];
  /** The database's version number (real site only); an edit sends it so a change made elsewhere is not overwritten. */
  version?: number;
};

// ---- Status changes -------------------------------------------------------------------
/** Allowed status changes: pending -> confirmed or cancelled; confirmed -> cancelled or completed;
 *  cancelled and completed are final. */
const allowed: Record<PreorderStatus, PreorderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['cancelled', 'completed'],
  cancelled: [],
  completed: [],
};
export function canTransition(from: PreorderStatus, to: PreorderStatus) { return allowed[from].includes(to); }

export const maxReasonLength = 300; // prototype limit; the real limit is a backend decision

/** The status changes staff can make (a request is never set back to pending). */
export type StaffAction = 'confirmed' | 'cancelled' | 'completed';

/** Returns a new preorder with the status changed and an audit entry added, or throws if not allowed. */
export function applyTransition(preorder: StaffPreorder, to: StaffAction, actor: string, at: Date, reason = ''): StaffPreorder {
  if (!canTransition(preorder.status, to)) throw new Error(`A ${preorder.status} request cannot be ${to}.`);
  const cleanReason = reason.trim();
  if (to === 'cancelled' && !cleanReason) throw new Error('Give a reason for cancelling.');
  if (cleanReason.length > maxReasonLength) throw new Error(`Use ${maxReasonLength} characters or fewer.`);
  const change: PreorderChange = { at: at.toISOString(), actor, action: to, ...(cleanReason ? { reason: cleanReason } : {}) };
  return { ...preorder, status: to, changes: [...preorder.changes, change] };
}

// ---- Filters and sorting --------------------------------------------------------------
export type StaffFilters = { status: PreorderStatus | 'all' | 'not-cancelled'; outletId: string | 'all'; from: string; to: string; search: string };
export const noFilters: StaffFilters = { status: 'all', outletId: 'all', from: '', to: '', search: '' };

// Phone numbers compared by digits only, with Malaysia's +60 read as a leading 0,
// so "012-348 1912", "0123481912" and "+60 12-348 1912" all match each other.
function phoneDigits(value: string) {
  const digits = value.replace(/\D/g, '');
  return digits.startsWith('60') ? `0${digits.slice(2)}` : digits;
}

// A search that is only digits, spaces, dashes and "+" is treated as a phone number.
const looksLikePhone = (query: string) => /^[\d\s+-]+$/.test(query) && query.replace(/\D/g, '').length >= 3;

export function filterPreorders(list: StaffPreorder[], filters: StaffFilters) {
  const query = filters.search.trim().toLowerCase();
  const phoneQuery = looksLikePhone(query) ? phoneDigits(query) : '';
  const phoneMatches = (preorder: StaffPreorder) => phoneQuery !== '' && phoneDigits(preorder.contactPhone).includes(phoneQuery);
  // RC-04: customers WhatsApp staff to change or cancel, so a full reference or a full phone number
  // (9 digits or more) finds their bookings whatever the other filters say.
  const exact = query ? list.filter(preorder => preorder.reference.toLowerCase() === query
    || (phoneQuery.length >= 9 && phoneDigits(preorder.contactPhone) === phoneQuery)) : [];
  if (exact.length) return exact;
  return list.filter(preorder =>
    (filters.status === 'all' || (filters.status === 'not-cancelled' ? preorder.status !== 'cancelled' : preorder.status === filters.status))
    && (filters.outletId === 'all' || preorder.outletId === filters.outletId)
    && (!filters.from || preorder.visitDate >= filters.from)
    && (!filters.to || preorder.visitDate <= filters.to)
    && (!query || preorder.reference.toLowerCase().includes(query) || preorder.contactName.toLowerCase().includes(query) || phoneMatches(preorder)));
}

/** Sorts by visit date and arrival time (dates are YYYY-MM-DD and times HH:MM, so text order is time order). */
// FE-284: requests still waiting for staff, from today on (same rule as the Overview "Needs your confirmation" list).
export const waitingFilter = (today: string): StaffFilters => ({ ...noFilters, status: 'pending', from: today });
export function countWaiting(list: StaffPreorder[], today: string) {
  return filterPreorders(list, waitingFilter(today)).length;
}

// FE-286: confirmed bookings whose arrival time has passed and that nobody has marked completed yet, so the
// Overview can remind staff on the day and keep reminding on later days. `now` is Malaysia date and time.
export function needsCompleting(list: StaffPreorder[], now: { date: string; time: string }) {
  return list.filter(item => item.status === 'confirmed'
    && (item.visitDate < now.date || (item.visitDate === now.date && item.arrivalTime.slice(0, 5) <= now.time)));
}

export function sortByVisit(list: StaffPreorder[], direction: 'asc' | 'desc' = 'asc') {
  const sign = direction === 'asc' ? 1 : -1;
  return [...list].sort((a, b) => sign * `${a.visitDate} ${a.arrivalTime}`.localeCompare(`${b.visitDate} ${b.arrivalTime}`) || a.reference.localeCompare(b.reference));
}

// ---- Calendar dates (YYYY-MM-DD, Malaysia dates) ---------------------------------------
export function addDays(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
/** A real date in the years 2000 to 2099, so a typed or pasted address cannot break the day view. */
export function isDayDate(value: string) {
  if (!/^20\d\d-\d\d-\d\d$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/** RC-11: moves date filters that follow "today" on to the new day when Malaysia midnight passes. */
export function rollFilters(filters: StaffFilters, oldToday: string, newToday: string): StaffFilters {
  if (filters.from !== oldToday) return filters;
  let to = filters.to;
  if (to === oldToday) to = newToday;
  else if (to === addDays(oldToday, 6)) to = addDays(newToday, 6);
  else if (to && to < newToday) to = newToday;
  return { ...filters, from: newToday, to };
}

// ---- Helpers for the screens ----------------------------------------------------------
/** Whole days from today to the visit (negative = past). Both dates are Malaysia calendar dates. */
export function daysUntil(visitDate: string, today: string) {
  return Math.round((Date.parse(`${visitDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
}
export function visitLabel(visitDate: string, today: string) {
  const days = daysUntil(visitDate, today);
  if (days < 0) return 'Past';
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return days <= 7 ? `In ${days} days` : '';
}

/** Minimum spend is guidance only (PRODUCT.md): staff may accept a shortfall. Compared with the menu subtotal before SST and
 *  service charge (user, 16 Nov 2026), as the customer review does; whether extras count is still open (BACKEND.md Q25). */
export function minSpendStatus(preorder: Pick<StaffPreorder, 'minSpendSen' | 'subtotalSen'>) {
  if (!preorder.minSpendSen) return null; // 0 = the main dining area, which has no minimum spend
  const shortSen = Math.max(0, preorder.minSpendSen - preorder.subtotalSen);
  return { met: shortSen === 0, shortSen };
}

export const itemCount = (preorder: Pick<StaffPreorder, 'items' | 'detailsLoaded' | 'itemCount'>) =>
  preorder.detailsLoaded === false ? preorder.itemCount ?? 0 : preorder.items.reduce((sum, item) => sum + item.quantity, 0);
export const statusLabels: Record<PreorderStatus, string> = { pending: 'Pending', confirmed: 'Confirmed', cancelled: 'Cancelled', completed: 'Completed' };

/** The value (0-9) of a decimal digit in any script. Each script's ten digits sit together in Unicode, 0 first. */
function digitValue(digit: string) {
  const code = digit.codePointAt(0)!;
  let back = 0;
  while (/\p{Nd}/u.test(String.fromCodePoint(code - back - 1))) back++;
  return back % 10;
}

/**
 * RC-01: the kitchen sheet never shows the customer's phone number (PRODUCT.md, 16 Nov 2026), also when it was typed
 * into the notes or the name. Only digits are compared, so spacing, punctuation and the script of the digits do not
 * matter. RC-13: a match uses whole groups of digits, so a number before it ("pax: 20, 012...") is left as typed.
 * Limits: not hidden are a number written with words or letters in it, other people's numbers, and a foreign number
 * in local form that is run together with an extra digit ("9123 45671").
 */
export function hidePhone(text: string, phoneE164: string) {
  const phone = parsePhoneNumberFromString(phoneE164);
  if (!phone) return text;
  const national = String(phone.nationalNumber);
  const code = String(phone.countryCallingCode);
  // What may be in front of the national number: nothing, trunk 0, or the country code with or without 00.
  const prefixes = ['', '0', '00', code, `${code}0`, `${code}00`, `00${code}`, `00${code}0`];
  const hidden: [number, number][] = [];

  // A stretch has no letters in it. A group is the digits typed with nothing between them.
  for (const stretch of text.matchAll(/\p{Nd}(?:[^\p{L}\p{N}]*\p{Nd})*/gu)) {
    const groups = [...stretch[0].matchAll(/\p{Nd}+/gu)].map(match => ({
      from: stretch.index + match.index,
      to: stretch.index + match.index + match[0].length,
      digits: Array.from(match[0], digitValue).join(''),
    }));
    for (let first = 0; first < groups.length; first++) {
      // The number run together with other digits: that whole group is hidden.
      if (groups[first].digits.includes(`0${national}`) || groups[first].digits.includes(`${code}${national}`)) {
        hidden.push([groups[first].from, groups[first].to]);
        continue;
      }
      // Otherwise the number starts in this group and ends exactly at the end of this or a later one.
      let joined = '';
      for (let last = first; last < groups.length && joined.length < national.length + code.length + 3; last++) {
        joined += groups[last].digits;
        if (!joined.endsWith(national)) continue;
        const head = joined.slice(0, -national.length);
        if (head.length >= groups[first].digits.length) continue;
        if (!prefixes.includes(head)) {
          // The country code itself can be broken by a gap ("+6 5912..." for +65 912...): the groups before must complete it.
          let split = head, i = first - 1;
          while (i >= 0 && split.length < code.length + 3 && !prefixes.includes(split)) split = groups[i--].digits + split;
          if (!prefixes.includes(split)) continue;
        }

        // A prefix typed as its own group is taken only when it is unmistakable: after a +, or 00 and the country code.
        let begin = first, before = head;
        for (let i = first - 1; i >= 0; i--) {
          before = groups[i].digits + before;
          if (!prefixes.includes(before)) break;
          const plus = /[+\uFF0B][\s(\uFF08]*$/u.test(text.slice(0, groups[i].from));
          if (plus || groups[i].digits === `00${code}`) begin = i;
        }
        let from = groups[begin].from;
        while (from > 0 && '+(\uFF0B\uFF08'.includes(text[from - 1])) from--;
        hidden.push([from, groups[last].to]);
        first = last;
        break;
      }
    }
    // A slip with no gap ("012-345 67892", or pasted twice): hide every group the number touches. Its first two
    // digits must share a group, so a number that merely stands before it is still not borrowed (RC-13).
    const owner = groups.flatMap(group => Array<typeof group>(group.digits.length).fill(group));
    const all = groups.map(group => group.digits).join('');
    for (const typed of [`0${national}`, `${code}${national}`]) {
      for (let at = all.indexOf(typed); at >= 0; at = all.indexOf(typed, at + 1)) {
        if (owner[at] !== owner[at + 1]) continue;
        const from = owner[at].from, to = owner[at + typed.length - 1].to;
        if (!hidden.some(([start, stop]) => start < to && stop >= to)) hidden.push([from, to]); // skip a number already found above
      }
    }
  }
  // Join overlapping stretches so each is replaced once.
  hidden.sort((a, b) => a[0] - b[0]);
  for (let i = hidden.length - 1; i > 0; i--) if (hidden[i][0] < hidden[i - 1][1]) {
    hidden[i - 1][1] = Math.max(hidden[i - 1][1], hidden[i][1]);
    hidden.splice(i, 1);
  }
  return hidden.reduceRight((result, [from, to]) => `${result.slice(0, from)}[phone number removed]${result.slice(to)}`, text);
}

/** WhatsApp chat link for a stored E.164 phone number (+60120000001 -> https://wa.me/60120000001). */
export function waLink(phoneE164: string) { return `https://wa.me/${phoneE164.replace(/\D/g, '')}`; }
