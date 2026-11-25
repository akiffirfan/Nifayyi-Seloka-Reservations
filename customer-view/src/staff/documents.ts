// FE-276/FE-278 (user, 24 Nov 2026): the kitchen and bar "PRE ORDER" Excel file, generated from a request in the
// restaurant's own layout (two sheets: the order, and the price list it looks prices up from). The quotation was
// dropped (FE-278): it is for buffets only. No React and no images here, so tests can import it.
import { getMenu } from '../nifayyi-menu.ts';
import type { StaffPreorder } from './staff-logic.ts';

export const defaultPosition = 'Event cum Sales Coordinator';

/** What staff confirm before downloading. Pre-filled from the request. */
export type DocumentDetails = { preorderNo: string; venue: string; preparedBy: string; position: string };

const utc = (date: string) => new Date(`${date}T00:00:00Z`);
/** Excel header date: "17 NOVEMBER 2026 (TUESDAY)". */
export function sheetDate(date: string) {
  const d = utc(date);
  const month = d.toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' }).toUpperCase();
  const weekday = d.toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' }).toUpperCase();
  return `${d.getUTCDate()} ${month} ${d.getUTCFullYear()} (${weekday})`;
}
/** "5.30PM" from "17:30", as the restaurant writes times. */
export function sheetTime(time: string) {
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 || 12}.${String(m).padStart(2, '0')}${h < 12 ? 'AM' : 'PM'}`;
}
/** File-name date: "17.11.2026". */
export const fileDate = (date: string) => `${date.slice(8, 10)}.${date.slice(5, 7)}.${date.slice(0, 4)}`;
/** Rounding to the nearest 5 sen (Malaysian cash rounding), in sen. */
export const roundingSen = (totalSen: number) => Math.round(totalSen / 5) * 5 - totalSen;
/** Characters Windows does not allow in file names are dropped. */
export const safeFileName = (name: string) => name.replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, ' ').trim();

/** The order lines grouped under their menu category (the sheet's orange station rows), in menu order. */
export function linesByCategory(preorder: StaffPreorder) {
  const menu = getMenu(preorder.outletId);
  const categoryOf = (itemId: string) => menu.find(item => item.id === itemId)?.category ?? 'OTHER';
  const order = [...new Set(menu.map(item => item.category))];
  const groups = new Map<string, StaffPreorder['items']>();
  for (const line of preorder.items) {
    const category = categoryOf(line.itemId);
    groups.set(category, [...(groups.get(category) ?? []), line]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (order.indexOf(a) + 1 || 999) - (order.indexOf(b) + 1 || 999))
    .map(([category, lines]) => ({ category: category.toUpperCase(), lines }));
}

/** Sheet2: the outlet's price list (name and price), first price of each name, in menu order. Sheet1 looks prices
 *  up here by exact name, like the restaurant's own file. Items without a fixed price (none, or RM 0 because the
 *  price comes from the choice made) are left out; their lines keep the booked price. */
export function priceList(outletId: string) {
  const list = new Map<string, number>();
  for (const item of getMenu(outletId)) if (item.priceSen !== null && item.priceSen > 0 && !list.has(item.name)) list.set(item.name, item.priceSen);
  return [...list.entries()].map(([name, priceSen]) => ({ name, priceSen }));
}
