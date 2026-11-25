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
import type { PreorderChange, PreorderStatus, StaffPreorder } from './staff-logic.ts';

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
};
type ItemRow = {
  reference: string; line_id: number; menu_item_slug: string; item_name: string; zeoniq_code: string | null; quantity: number;
  choices: Choices; selection_summary: string[]; note: string | null; unit_price_sen: number; line_total_sen: number;
};
type ExtraRow = { reference: string; extra_slug: string; extra_name: string; quantity: number; unit_price_sen: number; line_total_sen: number };

/** The activity log the database can tell so far (2b adds a full change history). */
function changesOf(row: PreorderRow): PreorderChange[] {
  const changes: PreorderChange[] = [{ at: row.created_at, actor: 'Customer (website)', action: 'submitted' }];
  if (row.confirmed_at) changes.push({ at: row.confirmed_at, actor: 'Staff', action: 'confirmed' });
  if (row.completed_at) changes.push({ at: row.completed_at, actor: 'Staff', action: 'completed' });
  if (row.cancelled_at) changes.push({ at: row.cancelled_at, actor: row.cancelled_by === 'customer' ? 'Customer' : 'Staff',
    action: 'cancelled', ...(row.cancel_reason ? { reason: row.cancel_reason } : {}) });
  return changes;
}

/** Turns database rows into the shape the staff screens already use. */
export function toStaffPreorders(rows: PreorderRow[], items: ItemRow[], extras: ExtraRow[]): StaffPreorder[] {
  return rows.map(row => {
    // A main dining booking is stored with no room (BE-021); the screens show the outlet's main dining area.
    const main = row.room_slug ? null : roomsFor(row.outlet_slug).find(room => room.kind === 'main') ?? null;
    const room = row.room_slug ? findRoom(row.outlet_slug, row.room_slug) : main;
    return {
      reference: row.reference, brand: row.brand as 'nifayyi', outletId: row.outlet_slug,
      roomId: room?.id ?? row.room_slug, roomName: room?.name ?? row.room_name ?? null, section: null,
      visitDate: row.visit_date, arrivalTime: row.arrival_time.slice(0, 5), guestCount: row.guest_count,
      contactName: row.contact_name, contactPhone: row.contact_phone, notes: row.notes, status: row.status,
      isWeekendRate: row.is_weekend_rate, minSpendSen: row.min_spend_sen, depositSen: row.deposit_sen,
      items: items.filter(item => item.reference === row.reference).sort((a, b) => a.line_id - b.line_id).map(item => ({
        itemId: item.menu_item_slug, itemName: item.item_name, zeoniqCode: item.zeoniq_code, quantity: item.quantity,
        choices: item.choices ?? {}, selectionSummary: item.selection_summary ?? [], note: item.note,
        unitPriceSen: item.unit_price_sen, lineTotalSen: item.line_total_sen })),
      extras: extras.filter(extra => extra.reference === row.reference).map(extra => ({
        extraId: extra.extra_slug, extraName: extra.extra_name, quantity: extra.quantity,
        unitPriceSen: extra.unit_price_sen, lineTotalSen: extra.line_total_sen })),
      subtotalSen: row.subtotal_sen, sstSen: row.sst_sen, serviceChargeSen: row.service_charge_sen,
      extrasSen: row.extras_sen, totalSen: row.total_sen, createdAt: row.created_at, changes: changesOf(row),
    };
  });
}

/** Every booking this account may see (the database limits it to the account's outlet, or all for admin). */
export async function loadPreorders(): Promise<StaffPreorder[]> {
  const db = api();
  const [preorders, items, extras] = await Promise.all([
    db.from('staff_preorders').select('*').order('visit_date').order('arrival_time').returns<PreorderRow[]>(),
    db.from('staff_preorder_items').select('*').order('line_id').returns<ItemRow[]>(),
    db.from('staff_preorder_extras').select('*').returns<ExtraRow[]>(),
  ]);
  if (preorders.error || items.error || extras.error) throw new Error('Could not load the bookings.');
  return toStaffPreorders(preorders.data ?? [], items.data ?? [], extras.data ?? []);
}
