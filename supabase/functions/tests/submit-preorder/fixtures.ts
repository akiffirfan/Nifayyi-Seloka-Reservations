// Test fixtures: a REAL prepareRequest() payload built from the frontend's own code and menu, so
// the server's allow-list is checked against what the browser actually sends (5.2, SEC-PLAN-16).
// Only tests import the menu JSON and rooms.ts; the function itself never does (5.1).
import { prepareRequest } from '@frontend/request.ts';
import { changeQuantity } from '@frontend/menu.ts';
import type { MenuItem } from '@frontend/menu.ts';
import { getMenu } from '@frontend/nifayyi-menu.ts';
import { evaluateChoices, initialChoices } from '@frontend/options.ts';
import { rooms } from '@frontend/rooms.ts';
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

export function realPayload(options: { outlet?: string; room?: string; date?: string; items?: MenuItem[] } = {}) {
  let basket = {};
  for (const item of options.items ?? [dishWithOptions, plainDish]) {
    basket = changeQuantity(basket, item, 2, initialChoices(item.groups, '', true));
  }
  const outlet = options.outlet ?? 'nifayyi-warung';
  const menu = outlet === 'nifayyi-warung' ? warungMenu : getMenu(outlet);
  return prepareRequest(
    // Every outlet now has a main dining area card (FE-218), so the website always sends a room; default to it.
    { outlet, room: options.room ?? rooms.find(room => room.outletId === outlet && room.kind === 'main')?.id ?? '', date: options.date ?? '2026-11-10', time: '19:30', guests: '20' },
    [outlet], menu, basket, CONTACT, NOW,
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
