// Pure logic for the staff view PROTOTYPE (FE-113): types, filters, sorting and status changes.
// No React and no network here, so tests can import it directly.
// Field and status names follow BACKEND.md section 4.2 (app.preorders, preorder_items,
// preorder_extras) and 4.3 (preorder_changes), written in camelCase for TypeScript.
import type { Choices } from '../options.ts';

/** BACKEND.md 4.2: `status check in ('pending','confirmed','cancelled','completed')` (user, 16 Nov 2026). */
export type PreorderStatus = 'pending' | 'confirmed' | 'cancelled' | 'completed';

export type PreorderItem = {
  itemId: string; itemName: string; zeoniqCode: string | null; quantity: number;
  choices: Choices; selectionSummary: string[]; note: string | null;
  unitPriceSen: number; lineTotalSen: number;
};
export type PreorderExtra = { extraId: string; extraName: string; quantity: number; unitPriceSen: number; lineTotalSen: number };

/** One line of the audit trail (BACKEND.md 4.3 `preorder_changes`: who, when, action). */
export type PreorderChange = { at: string; actor: string; action: 'submitted' | 'confirmed' | 'cancelled' | 'completed'; reason?: string };

export type StaffPreorder = {
  reference: string; brand: 'nifayyi'; outletId: string;
  roomId: string | null; roomName: string | null;
  visitDate: string; arrivalTime: string; guestCount: number;
  contactName: string; contactPhone: string; notes: string;
  status: PreorderStatus;
  // Set only when a room is booked (BACKEND.md: null without a room).
  isWeekendRate: boolean | null; minSpendSen: number | null; depositSen: number | null;
  items: PreorderItem[]; extras: PreorderExtra[];
  subtotalSen: number; sstSen: number; serviceChargeSen: number; extrasSen: number; totalSen: number;
  createdAt: string; // when the request was received (ISO, UTC)
  changes: PreorderChange[];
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
export type StaffFilters = { status: PreorderStatus | 'all'; outletId: string | 'all'; from: string; to: string; search: string };
export const noFilters: StaffFilters = { status: 'all', outletId: 'all', from: '', to: '', search: '' };

export function filterPreorders(list: StaffPreorder[], filters: StaffFilters) {
  const query = filters.search.trim().toLowerCase();
  return list.filter(preorder =>
    (filters.status === 'all' || preorder.status === filters.status)
    && (filters.outletId === 'all' || preorder.outletId === filters.outletId)
    && (!filters.from || preorder.visitDate >= filters.from)
    && (!filters.to || preorder.visitDate <= filters.to)
    && (!query || preorder.reference.toLowerCase().includes(query) || preorder.contactName.toLowerCase().includes(query)));
}

/** Sorts by visit date and arrival time (dates are YYYY-MM-DD and times HH:MM, so text order is time order). */
export function sortByVisit(list: StaffPreorder[], direction: 'asc' | 'desc' = 'asc') {
  const sign = direction === 'asc' ? 1 : -1;
  return [...list].sort((a, b) => sign * `${a.visitDate} ${a.arrivalTime}`.localeCompare(`${b.visitDate} ${b.arrivalTime}`) || a.reference.localeCompare(b.reference));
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
  if (preorder.minSpendSen === null) return null;
  const shortSen = Math.max(0, preorder.minSpendSen - preorder.subtotalSen);
  return { met: shortSen === 0, shortSen };
}

export const itemCount = (preorder: Pick<StaffPreorder, 'items'>) => preorder.items.reduce((sum, item) => sum + item.quantity, 0);
export const statusLabels: Record<PreorderStatus, string> = { pending: 'Pending', confirmed: 'Confirmed', cancelled: 'Cancelled', completed: 'Completed' };

/** WhatsApp chat link for a stored E.164 phone number (+60120000001 -> https://wa.me/60120000001). */
export function waLink(phoneE164: string) { return `https://wa.me/${phoneE164.replace(/\D/g, '')}`; }
