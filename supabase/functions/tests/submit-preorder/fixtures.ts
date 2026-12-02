// Test fixtures: a REAL prepareRequest() payload built from the frontend's own code and menu, so
// the server's allow-list is checked against what the browser actually sends (5.2, SEC-PLAN-16).
// Only tests import the menu JSON and rooms.ts; the function itself never does (5.1).
import { prepareRequest } from '@frontend/request.ts';
import { changeQuantity } from '@frontend/menu.ts';
import type { MenuItem } from '@frontend/menu.ts';
import { getMenu } from '@frontend/nifayyi-menu.ts';
import { evaluateChoices, initialChoices } from '@frontend/options.ts';
import { rooms } from '@frontend/rooms.ts';
import type { Extras } from '@frontend/rooms.ts';
import type { Snapshot } from '../../_shared/submit-preorder/reprice.ts';

// Fixed clock: 5 Nov 2026 08:00 in Malaysia. Earliest bookable date is 8 Nov 2026.
export const NOW = new Date('2026-11-05T00:00:00Z');
// Obviously fake contact details (never real customer data).
export const CONTACT = { name: ' Test Guest ', phone: '012-345 6789', notes: 'Test note' };

export const warungMenu = getMenu('nifayyi-warung');
/** A verified, priced dish with option groups whose default choices are complete (so it can go
 *  straight into the basket); its choices are really evaluated by the server. */
// FE-254 (master): fillCounts gives the complete default order meant for tests and sample data.
export const dishWithOptions = warungMenu.find(item => item.verified && item.priceSen !== null && item.groups.length > 0 &&
  !evaluateChoices(item.groups, initialChoices(item.groups, '', true)).errors.length && Object.keys(initialChoices(item.groups, '', true)).length > 0)!;
/** A verified, priced dish without options. */
export const plainDish = warungMenu.find(item => item.verified && item.priceSen !== null && item.groups.length === 0)!;

export function realPayload(options: { outlet?: string; room?: string; date?: string; items?: MenuItem[]; extras?: Extras; guests?: number } = {}) {
  let basket = {};
  for (const item of options.items ?? [dishWithOptions, plainDish]) {
    basket = changeQuantity(basket, item, 2, initialChoices(item.groups, '', true));
  }
  const outlet = options.outlet ?? 'nifayyi-warung';
  const menu = outlet === 'nifayyi-warung' ? warungMenu : getMenu(outlet);
  return prepareRequest(
    // Every outlet now has a main dining area card (FE-218), so the website always sends a room; default to it.
    { outlet, room: options.room ?? rooms.find(room => room.outletId === outlet && room.kind === 'main')?.id ?? '', date: options.date ?? '2026-11-10', time: '19:30',
      // FE-347: the Dining Hall takes 35-65 guests, so its default group is 40
      guests: String(options.guests ?? (options.room?.includes('dining-hall') ? 40 : 20)) },
    [outlet], menu, basket, CONTACT, NOW, options.extras,
  );
}

/** The snapshot private.pricing_snapshot would return for the warung menu (prices from the same data). */
export function snapshotFor(items: MenuItem[] = warungMenu, hasRooms = false): Snapshot {
  return {
    outlet: { slug: 'nifayyi-warung', name: 'Warung Kafe', price_version: 7, is_room_required: hasRooms },
    room: null,
    extras: [],
    items: items.filter(item => item.verified && item.priceSen !== null)
      .map(item => ({ slug: item.id, name: item.name, zeoniq_code: item.code ?? null, price_sen: item.priceSen!, option_groups: item.groups })),
  };
}

export const encoder = new TextEncoder();

// Step 3 (BE-036): Warung Theater with its event rooms, as the seed sets them (supabase/seeds/nifayyi.sql).
export const theaterMenu = getMenu('warung-theater');
/** A verified, priced dish without options on the Warung Theater menu. */
export const theaterDish = theaterMenu.find(item => item.verified && item.priceSen !== null && item.groups.length === 0)!;
export const THEATER_EXTRAS: Snapshot['extras'] = [
  { slug: 'extra-hour', name: 'Extra hour', kind: 'extra_hour', unit_price_sen: 10000, max_quantity: 6 },
  { slug: 'microphones', name: '2 microphones', kind: 'equipment', unit_price_sen: 5000, max_quantity: 1 },
  { slug: 'projector', name: 'Projector & white screen', kind: 'equipment', unit_price_sen: 10000, max_quantity: 1 },
  { slug: 'projector-microphone', name: 'Projector, white screen & microphone', kind: 'equipment', unit_price_sen: 15000, max_quantity: 1 },
];
/** The snapshot for a Warung Theater event room (Private Room or Dining Hall: 3 hours, equipment, 3-hour gap). */
export function theaterRoomSnapshot(roomSlug: string, turnaroundMinutes: number | null = 180): Snapshot {
  const snapshot = snapshotFor(theaterMenu, true);
  return {
    ...snapshot,
    outlet: { ...snapshot.outlet, slug: 'warung-theater', name: 'Warung Theater @ Cathay' },
    room: { slug: roomSlug, capacity: roomSlug.includes('hall') ? 60 : 25, min_guests: roomSlug.includes('hall') ? 40 : 15, included_hours: 3, accepts_equipment: true, turnaround_minutes: turnaroundMinutes },
    extras: THEATER_EXTRAS,
  };
}
/** A real website payload for a Warung Theater event room with the given extras. */
export function theaterRoomPayload(room: string, extras: Extras = { av: 'none', extraHours: 0 }) {
  return realPayload({ outlet: 'warung-theater', room, items: [theaterDish], extras });
}
