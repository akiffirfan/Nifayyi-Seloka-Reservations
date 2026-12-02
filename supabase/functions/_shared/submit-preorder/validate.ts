// Allow-list validation of the request body (BACKEND.md 5.2, S3).
//
// Every nesting level lists the keys it accepts; any other key is refused (`unknown_field`), so a
// field the frontend removed (for example `orderType`, FE-116) can never slip through. Fields the
// server does not trust (names, summaries, client prices) are accepted only with the type
// prepareRequest() gives them, then ignored: the server rebuilds them from the database.
//
// Error answers name the path and a code word only, never the submitted value (5.4). An unknown
// key is reported on its parent path, because the key itself is client text.
import { normalisePhone } from '@frontend/phone.ts';

// Rules that mirror the frontend (visit.ts, request.ts). The function must not import visit.ts,
// because it imports rooms.ts with prices (5.1), so the values are repeated here and a unit test
// compares them with the frontend's own constants.
export const MIN_DAYS_AHEAD = 2; // user, 25 Nov 2026 (was 3); same as the website (customer-view/src/visit.ts)
export const MIN_GUESTS = 15;
// FE-347 / BE-045 (user, 2 Dec 2026): an event room takes 5 guests fewer than its usual minimum and 5 more than its
// capacity (Private Room 10-30, Dining Hall 35-65). Checked against the room in handler.ts; same as rooms.ts.
export const ROOM_GUEST_MARGIN = 5;
export const ARRIVAL_OPENS = '12:00';
export const ARRIVAL_CLOSES = '23:00';
// Earlier last arrival per outlet (user, 27 Nov 2026: Seloka until 10:00 PM). Same map as the website's
// lastArrivalByOutlet (visit.ts); a test compares them. Keyed by slug: the database check that the outlet belongs
// to this function's brand happens later, and an unknown slug falls back to ARRIVAL_CLOSES.
export const LAST_ARRIVAL_BY_OUTLET: Readonly<Record<string, string>> = { 'seloka-meru': '22:00', 'seloka-station-18': '22:00' };
export const TIME_ZONE = 'Asia/Kuala_Lumpur';

// Technical caps (5.2): they only stop absurd values, they are not restaurant rules.
export const MAX_GUESTS = 9999;
export const MAX_LINES = 100;
export const MAX_QUANTITY = 999;
export const MAX_CHOICE_KEYS = 50;
// Largest count for one choice (security review L2). Many options have no maximum of their own
// (option and group maximum both 0), so without this a free sauce could be sent 9,007,199,254,740,991
// times and printed on the kitchen sheet. The largest maximum in the real menu is 19 (a group), so
// 99 never refuses a count the menu allows; a test checks that against the menu data.
export const MAX_CHOICE_COUNT = 99;
const MAX_FIELD_ERRORS = 20;

export interface FieldError { path: string; code: string }

export interface ValidLine {
  itemSlug: string;
  quantity: number;
  choices: Record<string, number>;
  note: string | null;
}

export interface ValidRequest {
  outletSlug: string;
  roomSlug: string | null;
  visitDate: string;
  arrivalTime: string;
  guestCount: number;
  contactName: string;
  /** E.164, from the same libphonenumber-js rules as the frontend's phone.ts. */
  contactPhone: string;
  notes: string;
  items: ValidLine[];
  extras: { id: string; quantity: number }[];
  /** The browser's total, used ONLY for the price comparison (5.1 step 7). */
  clientTotalSen: number;
}

export type ValidationResult = { ok: true; value: ValidRequest } | { ok: false; fields: FieldError[] };

type Json = Record<string, unknown>;

const SLUG = /^[a-z0-9][a-z0-9-]{0,99}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const CHOICE_KEY = /^g\d{1,3}\/o\d{1,3}(\/g\d{1,3}\/o\d{1,3})*$/;
const PHONE_CHARACTERS = /^[+\d\s().-]+$/;
// Control characters. Notes may contain newline and tab; every other text field may contain none.
// deno-lint-ignore no-control-regex -- matching control characters is the point of this rule
const CONTROL_IN_NOTES = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/;
// deno-lint-ignore no-control-regex -- as above
const CONTROL_ANYWHERE = /[\u0000-\u001F\u007F-\u009F]/;

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isWholeNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value);

/** Today's date (YYYY-MM-DD) in Malaysia, the same way the frontend computes it. */
export function malaysiaToday(now: Date): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const part = (type: string) => parts.find(value => value.type === type)!.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/** Earliest bookable date: Malaysia today + MIN_DAYS_AHEAD (no same-day bookings). */
export function earliestVisitDate(now: Date): string {
  const date = new Date(`${malaysiaToday(now)}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + MIN_DAYS_AHEAD);
  return date.toISOString().slice(0, 10);
}

function isRealDate(value: string): boolean {
  if (!DATE.test(value) || value.startsWith('0000')) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/** Collects field errors; stops adding after MAX_FIELD_ERRORS so the answer stays small. */
class Errors {
  list: FieldError[] = [];
  add(path: string, code: string) {
    if (this.list.length < MAX_FIELD_ERRORS) this.list.push({ path, code });
  }
}

/** Allow-list check of one object's keys. Returns false if anything was wrong. */
function checkKeys(errors: Errors, object: Json, path: string, required: string[], optional: string[] = []): boolean {
  let ok = true;
  const allowed = new Set([...required, ...optional]);
  if (Object.keys(object).some(key => !allowed.has(key))) {
    errors.add(path, 'unknown_field');
    ok = false;
  }
  for (const key of required) {
    if (!(key in object)) {
      errors.add(`${path}.${key}`, 'required');
      ok = false;
    }
  }
  return ok;
}

/** A trimmed text field with a length range and no control characters (newline/tab only in notes). */
function text(errors: Errors, value: unknown, path: string, min: number, max: number, isNotes = false): string | null {
  if (typeof value !== 'string') return errors.add(path, 'invalid_type'), null;
  const trimmed = value.trim();
  if ((isNotes ? CONTROL_IN_NOTES : CONTROL_ANYWHERE).test(value) || !isWellFormed(value)) return errors.add(path, 'invalid_character'), null;
  // `.length` counts like the frontend; the database's char_length check is the backstop.
  if (trimmed.length < min) return errors.add(path, min === 1 ? 'required' : 'too_short'), null;
  if (trimmed.length > max) return errors.add(path, 'too_long'), null;
  return trimmed;
}

/** An ignored field must still have the type prepareRequest() gives it (no nested junk). */
function ignored(errors: Errors, value: unknown, path: string, type: 'string' | 'number' | 'boolean' | 'strings') {
  const ok = type === 'strings'
    ? Array.isArray(value) && value.length <= 200 && value.every(line => typeof line === 'string')
    : type === 'string' ? typeof value === 'string' : type === 'number' ? typeof value === 'number' : typeof value === 'boolean';
  if (!ok) errors.add(path, 'invalid_type');
}

/**
 * A lone UTF-16 surrogate (half of an emoji pair) is not valid text: JSON.parse accepts "\ud800",
 * but Postgres cannot store it. Checked here so it is a clean 422, never a database error.
 */
function isWellFormed(value: string): boolean {
  return !/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(value);
}

/** Rejects a NUL character or lone surrogate anywhere, keys and ignored fields included (5.2 text rules). */
function hasBadText(value: unknown, depth = 0): boolean {
  if (depth > 6) return true; // validated shapes are at most 4 levels deep
  const bad = (text: string) => text.includes('\u0000') || !isWellFormed(text);
  if (typeof value === 'string') return bad(value);
  if (Array.isArray(value)) return value.some(entry => hasBadText(entry, depth + 1));
  if (isObject(value)) return Object.entries(value).some(([key, entry]) => bad(key) || hasBadText(entry, depth + 1));
  return false;
}

/**
 * Validates the parsed JSON body. `now` decides "today" for the 3-days-ahead rule; it is a
 * parameter so tests can fix the clock.
 */
export function validateRequest(body: unknown, now: Date): ValidationResult {
  const errors = new Errors();
  if (!isObject(body)) return { ok: false, fields: [{ path: 'body', code: 'invalid_type' }] };

  checkKeys(errors, body, 'body', [
    'outletId', 'room', 'visit', 'contact', 'notes', 'items', 'extras',
    'currency', 'subtotalSen', 'sstSen', 'serviceChargeSen', 'extrasSen', 'totalSen',
  ]);

  // outletId: a slug; whether it is an open outlet of this brand is checked against the database.
  let outletSlug: string | null = null;
  if (typeof body.outletId !== 'string' || !SLUG.test(body.outletId)) errors.add('outletId', 'invalid');
  else outletSlug = body.outletId;

  // room: null, or the room object; only `id` is read (5.2).
  let roomSlug: string | null = null;
  if (body.room !== null && body.room !== undefined) {
    if (!isObject(body.room)) errors.add('room', 'invalid_type');
    else {
      const room = body.room;
      checkKeys(errors, room, 'room', ['id'], ['name', 'weekend', 'minSpendSen', 'depositSen']);
      if (typeof room.id !== 'string' || !SLUG.test(room.id)) errors.add('room.id', 'invalid');
      else roomSlug = room.id;
      if ('name' in room) ignored(errors, room.name, 'room.name', 'string');
      if ('weekend' in room) ignored(errors, room.weekend, 'room.weekend', 'boolean');
      if ('minSpendSen' in room) ignored(errors, room.minSpendSen, 'room.minSpendSen', 'number');
      if ('depositSen' in room) ignored(errors, room.depositSen, 'room.depositSen', 'number');
    }
  }

  // visit
  let visitDate = '', arrivalTime = '', guestCount = 0;
  if (!isObject(body.visit)) errors.add('visit', 'invalid_type');
  else {
    const visit = body.visit;
    checkKeys(errors, visit, 'visit', ['date', 'time', 'guests', 'timeZone']);
    if (typeof visit.date !== 'string' || !isRealDate(visit.date)) errors.add('visit.date', 'invalid');
    else if (visit.date < earliestVisitDate(now)) errors.add('visit.date', 'too_early');
    else visitDate = visit.date;
    if (typeof visit.time !== 'string' || !TIME.test(visit.time)) errors.add('visit.time', 'invalid');
    // Own keys only: a slug such as `constructor` must not read Object.prototype (self-review, session 21).
    else if (visit.time < ARRIVAL_OPENS || visit.time > (outletSlug !== null && Object.hasOwn(LAST_ARRIVAL_BY_OUTLET, outletSlug) ? LAST_ARRIVAL_BY_OUTLET[outletSlug] : ARRIVAL_CLOSES)) errors.add('visit.time', 'out_of_range');
    else arrivalTime = visit.time;
    if (!isWholeNumber(visit.guests)) errors.add('visit.guests', 'invalid_type');
    // The room's own range is checked once the room is known (handler.ts); here only the lowest any booking may have.
    else if (visit.guests < MIN_GUESTS - ROOM_GUEST_MARGIN) errors.add('visit.guests', 'too_few');
    else if (visit.guests > MAX_GUESTS) errors.add('visit.guests', 'out_of_range');
    else guestCount = visit.guests;
    if (visit.timeZone !== TIME_ZONE) errors.add('visit.timeZone', 'invalid');
  }

  // contact: name and phone only (no email, S14).
  let contactName: string | null = null, contactPhone: string | null = null;
  if (!isObject(body.contact)) errors.add('contact', 'invalid_type');
  else {
    const contact = body.contact;
    checkKeys(errors, contact, 'contact', ['name', 'phone']);
    contactName = text(errors, contact.name, 'contact.name', 1, 120);
    if (typeof contact.phone !== 'string') errors.add('contact.phone', 'invalid_type');
    else if (contact.phone.length > 30 || !PHONE_CHARACTERS.test(contact.phone.trim())) errors.add('contact.phone', 'invalid');
    else if (!(contactPhone = normalisePhone(contact.phone))) errors.add('contact.phone', 'invalid');
  }

  const notes = text(errors, body.notes, 'notes', 0, 2000, true);

  // items: 1 to 100 lines.
  const items: ValidLine[] = [];
  if (!Array.isArray(body.items)) errors.add('items', 'invalid_type');
  else if (body.items.length < 1) errors.add('items', 'required');
  else if (body.items.length > MAX_LINES) errors.add('items', 'too_many');
  else {
    body.items.forEach((line: unknown, index) => {
      const path = `items[${index}]`;
      if (!isObject(line)) return errors.add(path, 'invalid_type');
      checkKeys(errors, line, path, ['itemId', 'quantity', 'choices'], ['name', 'selectionSummary', 'note', 'unitPriceSen', 'totalSen']);
      if ('name' in line) ignored(errors, line.name, `${path}.name`, 'string');
      if ('selectionSummary' in line) ignored(errors, line.selectionSummary, `${path}.selectionSummary`, 'strings');
      if ('unitPriceSen' in line) ignored(errors, line.unitPriceSen, `${path}.unitPriceSen`, 'number');
      if ('totalSen' in line) ignored(errors, line.totalSen, `${path}.totalSen`, 'number');

      const itemOk = typeof line.itemId === 'string' && SLUG.test(line.itemId);
      if (!itemOk) errors.add(`${path}.itemId`, 'invalid');
      const quantityOk = isWholeNumber(line.quantity) && line.quantity >= 1 && line.quantity <= MAX_QUANTITY;
      if (!quantityOk) errors.add(`${path}.quantity`, 'out_of_range');
      const choices = checkChoices(errors, line.choices, `${path}.choices`);
      const note = 'note' in line ? text(errors, line.note, `${path}.note`, 1, 200, true) : null;
      if (itemOk && quantityOk && choices && !('note' in line && note === null)) {
        items.push({ itemSlug: line.itemId as string, quantity: line.quantity as number, choices, note });
      }
    });
  }

  // extras: only with a room (5.2). The ids and quantities are shape-checked here; whether the
  // room allows them is a room rule (step 3).
  const extras: { id: string; quantity: number }[] = [];
  if (!Array.isArray(body.extras)) errors.add('extras', 'invalid_type');
  else {
    body.extras.forEach((extra: unknown, index) => {
      const path = `extras[${index}]`;
      if (!isObject(extra)) return errors.add(path, 'invalid_type');
      checkKeys(errors, extra, path, ['id', 'quantity'], ['name', 'totalSen']);
      if ('name' in extra) ignored(errors, extra.name, `${path}.name`, 'string');
      if ('totalSen' in extra) ignored(errors, extra.totalSen, `${path}.totalSen`, 'number');
      if (typeof extra.id !== 'string' || !SLUG.test(extra.id)) errors.add(`${path}.id`, 'invalid');
      else if (!isWholeNumber(extra.quantity) || extra.quantity < 1 || extra.quantity > 99) errors.add(`${path}.quantity`, 'out_of_range');
      else extras.push({ id: extra.id, quantity: extra.quantity });
    });
    if (body.extras.length > 0 && body.room == null) errors.add('extras', 'needs_room');
  }

  if (body.currency !== 'MYR') errors.add('currency', 'invalid');
  // Client money fields: integers, compared but never stored (S2).
  for (const field of ['subtotalSen', 'sstSen', 'serviceChargeSen', 'extrasSen', 'totalSen'] as const) {
    if (!isWholeNumber(body[field]) || (body[field] as number) < 0) errors.add(field, 'invalid_type');
  }

  if (!errors.list.length && hasBadText(body)) errors.add('body', 'invalid_character');
  if (errors.list.length) return { ok: false, fields: errors.list };

  return {
    ok: true,
    value: {
      outletSlug: outletSlug!, roomSlug, visitDate, arrivalTime, guestCount,
      contactName: contactName!, contactPhone: contactPhone!, notes: notes!,
      items, extras, clientTotalSen: body.totalSen as number,
    },
  };
}

/** Shape of a line's choices (5.2): at most 50 keys, each a whole number from 1 to 99. Whether
 *  they fit the dish is checked when repricing. */
function checkChoices(errors: Errors, value: unknown, path: string): Record<string, number> | null {
  if (!isObject(value)) return errors.add(path, 'invalid_type'), null;
  const entries = Object.entries(value);
  if (entries.length > MAX_CHOICE_KEYS) return errors.add(path, 'too_many'), null;
  for (const [key, count] of entries) {
    if (!CHOICE_KEY.test(key) || !isWholeNumber(count) || count < 1) return errors.add(path, 'choice_invalid'), null;
    if (count > MAX_CHOICE_COUNT) return errors.add(path, 'out_of_range'), null;
  }
  return value as Record<string, number>;
}
