// Step 2a (BACKEND.md 7.1, user 25 Nov 2026): the staff site signs in with Supabase Auth and reads its outlet's real
// bookings through the api views. Which rows an account sees is decided in the database (app.staff_members and RLS),
// not here: this file only asks.
//
// Without VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY (for example in tests, or before the dev project is
// set up) the site keeps its demo logins and sample bookings, and says so on screen.
import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';
import { findRoom, roomsFor } from '../rooms.ts';
import type { Choices } from '../options.ts';
import type { StaffAccount } from './format.ts';
import { shortDate } from './format.ts';
import { money } from '../menu.ts';
import { formatVisitTime } from '../visit.ts';
import { editChanges } from './edit-request.ts';
import type { EditDraft } from './edit-request.ts';
import type { PreorderChange, PreorderItem, PreorderStatus, StaffPreorder } from './staff-logic.ts';

// `import.meta.env` is filled in by Vite; under plain Node (the tests) it is missing, so the site counts as not connected.
const env: Partial<Record<string, string>> = import.meta.env ?? {};
const url = env.VITE_SUPABASE_URL;
const publishableKey = env.VITE_SUPABASE_PUBLISHABLE_KEY;

/** True when the site talks to a real Supabase project. */
export const isLive = Boolean(url && publishableKey);

type StaffClient = SupabaseClient<any, 'api', 'api'>; // eslint-disable-line @typescript-eslint/no-explicit-any
let client: StaffClient | null = null;
function api(): StaffClient {
  if (!url || !publishableKey) throw new Error('The staff site is not connected to Supabase.');
  // Stay signed in (user, 25 Nov 2026): the session is kept in this browser and renewed in the background.
  client ??= createClient(url, publishableKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    db: { schema: 'api' },
  });
  return client;
}

/** Supabase Auth needs an email, so each username maps to an internal address no email is ever sent to. */
export const staffEmail = (username: string) => `${username.trim().toLowerCase()}@staff.nifayyi.internal`;

/** Signs in; returns an error message for the screen, or null. The message never says which part was wrong. */
export async function signIn(username: string, password: string): Promise<string | null> {
  if (!username.trim() || !password) return 'Enter your username and password.';
  const { error } = await api().auth.signInWithPassword({ email: staffEmail(username), password });
  if (!error) return null;
  if (error.status === 429) return 'Too many tries. Wait a few minutes, then try again.';
  if (error.status === 400 || error.status === 401 || error.status === 422) return 'Wrong username or password.';
  return 'Could not sign in. Check the internet connection and try again.';
}

export async function signOut() {
  await api().auth.signOut();
}

/** True when this browser still holds a session (the staff member stays signed in between visits). */
export async function hasSession() {
  const { data } = await api().auth.getSession();
  return data.session !== null;
}

type MeRow = { username: string; display_name: string; role: 'staff' | 'admin'; outlet_slug: string | null };

/** The signed-in account, or null when the user has no active staff account (then they see nothing). */
export async function loadAccount(): Promise<StaffAccount | null> {
  const { data, error } = await api().from('staff_me').select('username, display_name, role, outlet_slug').maybeSingle<MeRow>();
  if (error) throw new Error('Could not load your account.');
  return data ? { username: data.username, name: data.display_name, outletId: data.role === 'admin' ? null : data.outlet_slug } : null;
}

type PreorderRow = {
  reference: string; brand: 'nifayyi' | 'seloka'; outlet_slug: string; room_slug: string | null; room_name: string | null;
  visit_date: string; arrival_time: string; guest_count: number; contact_name: string; contact_phone: string; notes: string;
  status: PreorderStatus; confirmed_at: string | null; completed_at: string | null; cancelled_at: string | null;
  cancelled_by: 'customer' | 'staff' | null; cancel_reason: string | null;
  is_weekend_rate: boolean | null; min_spend_sen: number | null; deposit_sen: number | null;
  subtotal_sen: number; extras_sen: number; sst_sen: number; service_charge_sen: number; total_sen: number; created_at: string;
  seating_section: string | null; version?: number; item_count?: number;
};
type ItemRow = {
  reference: string; line_id: number; menu_item_slug: string; item_name: string; zeoniq_code: string | null; quantity: number;
  choices: Choices; selection_summary: string[]; note: string | null; unit_price_sen: number; line_total_sen: number;
};
type ExtraRow = { reference: string; extra_slug: string; extra_name: string; quantity: number; unit_price_sen: number; line_total_sen: number };

/** One entry of an edit's log row (step 2c). Name, phone and notes say only that they changed. */
type EditEntry = {
  field: string; from?: string | number | null; to?: string | number | null; line?: number; item_name?: string;
  choices?: string; quantity?: number; unit_price_sen?: number | null;
  to_min_spend_sen?: number | null; to_deposit_sen?: number | null;
};
type ChangeRow = {
  reference: string; change_id: number; action: 'confirm' | 'cancel' | 'complete' | 'set_section' | 'edit';
  from_status: PreorderStatus; to_status: PreorderStatus;
  details: { section?: string; previous_section?: string; reason?: string; changes?: EditEntry[] };
  changed_by_username: string; created_at: string;
};

/** An edit's log entry in the same words the editor's preview uses. */
function editLine(entry: EditEntry): string {
  const dish = `${entry.item_name ?? 'Dish'}${entry.choices ? ` (${entry.choices})` : ''}`;
  const sen = (value: unknown) => money(Number(value ?? 0));
  switch (entry.field) {
    case 'visit_date': return `Date: ${shortDate(String(entry.from))} to ${shortDate(String(entry.to))}`;
    case 'arrival_time': return `Arrival: ${formatVisitTime(String(entry.from))} to ${formatVisitTime(String(entry.to))}`;
    case 'guest_count': return `Guests: ${entry.from} to ${entry.to}`;
    case 'contact_name': return 'Customer name changed';
    case 'contact_phone': return 'Phone number changed';
    case 'notes': return 'Notes changed';
    case 'seating': return `Seating: ${entry.from ?? 'Main dining area'} to ${entry.to ?? 'Main dining area'}`;
    case 'extra_hours': return `Extra hours: ${entry.from} to ${entry.to}`;
    case 'room_terms': return `Minimum spend and deposit follow the room: ${sen(entry.to_min_spend_sen)} and ${sen(entry.to_deposit_sen)}`;
    case 'section': return `Section: ${entry.from || 'Not set'} to ${entry.to || 'Not set'}`;
    case 'line_quantity': return `Line ${entry.line}, ${dish}: ${entry.from} to ${entry.to}`;
    case 'line_removed': return `Removed Line ${entry.line}, ${dish}: was ${entry.quantity}`;
    case 'line_added': return `Added ${entry.quantity} × ${dish} at ${sen(entry.unit_price_sen)} each`;
    case 'equipment': return entry.to
      ? `${entry.from ? `Equipment: ${entry.from} to ` : 'Added '}${entry.to} (${sen(entry.unit_price_sen)})`
      : `Removed ${entry.from}`;
    case 'total_sen': return `Estimated total: ${sen(entry.from)} to ${sen(entry.to)}`;
    default: return 'Other change';
  }
}

/** The activity log: the website submission, then every staff change saved in app.preorder_changes (step 2b). */
function changesOf(row: PreorderRow, logRows: ChangeRow[]): PreorderChange[] {
  const changes: PreorderChange[] = [{ at: row.created_at, actor: 'Customer (website)', action: 'submitted' }];
  for (const log of logRows.filter(log => log.reference === row.reference).sort((a, b) => a.change_id - b.change_id)) {
    const at = log.created_at, actor = log.changed_by_username;
    if (log.action === 'confirm') changes.push({ at, actor, action: 'confirmed', ...(log.details.section ? { details: [`Section: ${log.details.section}`] } : {}) });
    else if (log.action === 'complete') changes.push({ at, actor, action: 'completed' });
    else if (log.action === 'cancel') changes.push({ at, actor, action: 'cancelled', ...(log.details.reason ? { reason: log.details.reason } : {}) });
    else if (log.action === 'edit') changes.push({ at, actor, action: 'edited', details: (log.details.changes ?? []).map(editLine) });
    else changes.push({ at, actor, action: 'edited', details: [log.details.previous_section
      ? `Section: ${log.details.previous_section} to ${log.details.section ?? ''}` : `Section: ${log.details.section ?? ''}`] });
  }
  return changes;
}

/** One stored dish line in the shape the staff screens use. */
const itemOf = (item: ItemRow): PreorderItem => ({
  lineId: item.line_id, itemId: item.menu_item_slug, itemName: item.item_name, zeoniqCode: item.zeoniq_code, quantity: item.quantity,
  choices: item.choices ?? {}, selectionSummary: item.selection_summary ?? [], note: item.note,
  unitPriceSen: item.unit_price_sen, lineTotalSen: item.line_total_sen });

/** Turns database rows into the shape the staff screens already use. */
export function toStaffPreorders(rows: PreorderRow[], items: ItemRow[], extras: ExtraRow[], logRows: ChangeRow[] = []): StaffPreorder[] {
  return rows.map(row => {
    // A main dining booking is stored with no room (BE-021); the screens show the outlet's main dining area.
    const main = row.room_slug ? null : roomsFor(row.outlet_slug).find(room => room.kind === 'main') ?? null;
    const room = row.room_slug ? findRoom(row.outlet_slug, row.room_slug) : main;
    return {
      reference: row.reference, brand: row.brand as 'nifayyi', outletId: row.outlet_slug,
      roomId: room?.id ?? row.room_slug, roomName: room?.name ?? row.room_name ?? null, section: row.seating_section ?? null,
      visitDate: row.visit_date, arrivalTime: row.arrival_time.slice(0, 5), guestCount: row.guest_count,
      contactName: row.contact_name, contactPhone: row.contact_phone, notes: row.notes, status: row.status,
      isWeekendRate: row.is_weekend_rate, minSpendSen: row.min_spend_sen, depositSen: row.deposit_sen,
      items: items.filter(item => item.reference === row.reference).sort((a, b) => a.line_id - b.line_id).map(itemOf),
      extras: extras.filter(extra => extra.reference === row.reference).map(extra => ({
        extraId: extra.extra_slug, extraName: extra.extra_name, quantity: extra.quantity,
        unitPriceSen: extra.unit_price_sen, lineTotalSen: extra.line_total_sen })),
      subtotalSen: row.subtotal_sen, sstSen: row.sst_sen, serviceChargeSen: row.service_charge_sen,
      extrasSen: row.extras_sen, totalSen: row.total_sen, createdAt: row.created_at, changes: changesOf(row, logRows), version: row.version,
    };
  });
}

// FE-337 (user, 1 Dec 2026): the list loads every booking's summary, never all dish lines and history at once.
// Supabase answers at most 1,000 rows per request (max_rows), so the list is read in pages of 1,000. Before this,
// a single request silently stopped at 1,000 bookings (and 1,000 dish lines), oldest first, so new ones went missing.
const PAGE_ROWS = 1000;
const summaryColumns = 'reference, brand, outlet_slug, room_slug, room_name, visit_date, arrival_time, guest_count, '
  + 'contact_name, contact_phone, notes, status, confirmed_at, completed_at, cancelled_at, cancelled_by, cancel_reason, '
  + 'is_weekend_rate, min_spend_sen, deposit_sen, subtotal_sen, extras_sen, sst_sen, service_charge_sen, total_sen, '
  + 'created_at, seating_section, version, item_count';

/** Every booking this account may see, as summaries (the database limits it to the account's outlet, or all for admin). */
export async function loadPreorders(): Promise<StaffPreorder[]> {
  // Visit date, time, then reference: a fixed order, so pages never overlap or skip a booking.
  const page = (from: number, withCount: boolean) => api().from('staff_preorders')
    .select(summaryColumns, withCount ? { count: 'exact' } : undefined)
    .order('visit_date').order('arrival_time').order('reference')
    .range(from, from + PAGE_ROWS - 1).returns<PreorderRow[]>();
  const first = await page(0, true);
  if (first.error) throw new Error('Could not load the bookings.');
  const total = first.count ?? first.data?.length ?? 0;
  const rest = await Promise.all(Array.from({ length: Math.max(0, Math.ceil(total / PAGE_ROWS) - 1) }, (_, index) => page((index + 1) * PAGE_ROWS, false)));
  if (rest.some(result => result.error)) throw new Error('Could not load the bookings.');
  const rows = [first, ...rest].flatMap(result => result.data ?? []);
  // toStaffPreorders keeps the row order, so rows[index] is the same booking.
  return toStaffPreorders(rows, [], []).map((preorder, index) => ({ ...preorder, detailsLoaded: false, itemCount: rows[index].item_count ?? 0 }));
}

/** FE-341: the dish lines of one calendar day's bookings (the day sheet lists every dish for the kitchen), read when
 *  that day is chosen. At most 100 lines per booking, so one request covers a day. Keyed by reference. */
export async function loadDayLines(references: string[]): Promise<Map<string, PreorderItem[]>> {
  const lines = new Map<string, PreorderItem[]>(references.map(reference => [reference, []]));
  if (!references.length) return lines;
  const { data, error } = await api().from('staff_preorder_items').select('*').in('reference', references)
    .order('reference').order('line_id').range(0, 4999).returns<ItemRow[]>();
  if (error) throw new Error('Could not load the dishes.');
  for (const row of data ?? []) lines.get(row.reference)?.push(itemOf(row));
  return lines;
}

/** One booking in full (dish lines, extras, change history), read when staff open it; null when not found here. */
export async function loadPreorder(reference: string): Promise<StaffPreorder | null> {
  const db = api();
  const [preorders, items, extras, changes] = await Promise.all([
    db.from('staff_preorders').select(summaryColumns).eq('reference', reference).returns<PreorderRow[]>(),
    db.from('staff_preorder_items').select('*').eq('reference', reference).order('line_id').returns<ItemRow[]>(),
    db.from('staff_preorder_extras').select('*').eq('reference', reference).returns<ExtraRow[]>(),
    db.from('staff_preorder_changes').select('*').eq('reference', reference).order('change_id').returns<ChangeRow[]>(),
  ]);
  if (preorders.error || items.error || extras.error || changes.error) throw new Error('Could not load the booking.');
  const found = toStaffPreorders(preorders.data ?? [], items.data ?? [], extras.data ?? [], changes.data ?? [])[0];
  return found ? { ...found, detailsLoaded: true } : null;
}

// Step 2b (BE-033): status changes and the section are saved by checked database functions. The database decides
// whether a change is allowed; these messages only put its refusal into words for the screen.
const refusals: Record<string, string> = {
  not_staff: 'Your account cannot make changes. Sign out and sign in again.',
  not_found: 'This request was not found for your outlet. Reload the page.',
  status_not_allowed: 'This request has already changed (for example on another device). Reload the page.',
  section_required: 'Enter the section or tables first.',
  section_too_long: 'The section is too long. Use 60 characters or fewer.',
  section_not_for_rooms: 'Rooms have no section.',
  reason_required: 'Enter a reason for cancelling.',
  reason_too_long: 'The reason is too long. Use 200 characters or fewer.',
  too_early_to_complete: 'It can be marked completed from the day of the visit.',
  // Step 3 (BE-036): a confirmed room is held for the event, any extra hours and the 3-hour cleanup gap.
  room_unavailable: 'Another confirmed booking has the room for part of this time. A booking blocks the room for the event, its extra hours and 3 hours of cleanup. Pick another time or room.',
  room_booking_mismatch: 'The room booking could not be saved. Reload the page and try again.',
  // Step 2c (BE-034): the edit.
  validation_failed: 'Something in the edit could not be read. Check the fields and try again.',
  order_changed: 'The order was changed somewhere else (for example on another device). Reload the page.',
  date_invalid: 'Choose a valid date.',
  date_in_past: 'The new date is in the past. Choose today or a later date.',
  time_invalid: 'Choose an arrival time from 12:00 PM to 11:00 PM.',
  guests_invalid: 'Enter the number of guests as a whole number from 1 to 9999.',
  name_invalid: 'Enter the customer’s name (120 characters or fewer).',
  phone_invalid: 'Enter a valid phone number, for example 012-345 6789.',
  notes_too_long: 'The notes are too long. Use 2,000 characters or fewer.',
  quantity_invalid: 'Each quantity must be a whole number from 0 to 999 (an added dish needs at least 1).',
  item_unavailable: 'An added dish is no longer on the menu. Remove it.',
  choice_invalid: 'The choices of an added dish no longer match the menu. Remove it and add it again.',
  order_empty: 'Keep at least one item. To drop the whole order, cancel the request.',
  too_many_lines: 'An order can have at most 100 lines.',
  extra_unavailable: 'That equipment cannot be added to this booking.',
  // Step 3 seating (BE-037): moving the group and extra hours.
  room_booking_not_open: 'That room cannot be booked yet. Choose another seating.',
  extra_hours_invalid: 'Extra hours must be a whole number from 0 to 6.',
  extra_hours_need_room: 'Extra hours are only for the Private Room or the Dining Hall. Set them to 0 first.',
  room_terms_mismatch: 'The room’s minimum spend and deposit did not match the room. Reload the page and try again.',
  total_too_large: 'The total is too large to save. Check the quantities.',
  no_changes: 'Nothing has been changed yet.',
  booking_changed: 'Someone else changed this booking. Reload to see their change.',
  changes_too_large: 'The edit is too large to save. Remove some added dishes and try again.',
  totals_mismatch: 'The totals did not match the order. Reload the page and try again.',
};

/** Calls one staff function; returns null when the server saved it, or a message saying why not. */
async function callStaff(name: string, args: Record<string, string | null>): Promise<string | null> {
  if (!url || !publishableKey) return 'The staff site is not connected.';
  const { error } = await api().rpc(name, args);
  if (!error) return null;
  return refusals[error.message] ?? 'Could not save. Try again, and if it keeps failing, reload the page.';
}

export const confirmPreorder = (reference: string, section: string | null) =>
  callStaff('staff_confirm_preorder', { p_reference: reference, p_section: section });
export const cancelPreorder = (reference: string, reason: string) =>
  callStaff('staff_cancel_preorder', { p_reference: reference, p_reason: reason });
export const completePreorder = (reference: string) =>
  callStaff('staff_complete_preorder', { p_reference: reference });
export const setSection = (reference: string, section: string) =>
  callStaff('staff_set_section', { p_reference: reference, p_section: section });

/** Step 2c (BE-034): saves an edit. The server checks it and works out every price and total itself. */
export function editPreorder(preorder: StaffPreorder, draft: EditDraft): Promise<string | null> {
  const built = editChanges(preorder, draft);
  if ('refusal' in built) return Promise.resolve(built.refusal);
  return callStaff('staff_edit_preorder', { p_reference: preorder.reference, p_changes: JSON.stringify(built.changes) });
}
