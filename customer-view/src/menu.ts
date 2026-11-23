// Shared menu logic only. This file holds no menu data: each brand loads its own menus
// (nifayyi-menu.ts, seloka-menu.ts) so one brand's site never ships the other brand's menu.
import { evaluateChoices } from './options.ts';
import type { Choices, OptionGroup } from './options.ts';

export interface MenuItem {
  id: string; code?: string; category: string; name: string; description: string;
  priceSen: number | null; available: boolean; image: string | null;
  groups: OptionGroup[]; verified: boolean;
}
export type Basket = Record<string, number>;
// FE-109: the menu is a dated snapshot (Odaring + Zeoniq codes) until the company's live Zeoniq link is connected at go-live.
export const MENU_AS_OF = '13 Nov 2026';
export type MenuRecord = Omit<MenuItem, 'groups' | 'verified'>;
export type MenuOptions = Record<string, { verified: boolean; priceSen?: number; groups: OptionGroup[] }>;
// Joins a brand's menu records with its choice/price configurations.
export function buildMenu(items: MenuRecord[], options: MenuOptions): MenuItem[] {
  return items.map(item => {
    const config = options[item.id];
    // FE-133 (user, 17 Nov 2026): preorders may include any dish on the menu, so the snapshot's daily "available" flag is ignored for dishes
    return { ...item, available: true, groups: config?.groups ?? [], verified: config?.verified ?? false, priceSen: config?.verified ? config.priceSen! : item.priceSen };
  });
}
// FE-169: one price format across the site, with thousands separators (RM 1,000.00)
export const money = (sen: number) => `RM ${(sen / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
/** FE-174: room minimum spend and deposit are whole ringgit, so they drop the ".00" (user: less crowded). */
export const wholeMoney = (sen: number) => sen % 100 ? money(sen) : `RM ${String(sen / 100).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
// FE-100: an optional per-item note ("Note to restaurant") is part of the line key, so different notes are separate lines
export function changeQuantity(basket: Basket, item: MenuItem, delta: number, choices: Choices = {}, note = ''): Basket {
  if (!item.available || !item.verified || item.priceSen === null || !Number.isSafeInteger(delta)) return basket;
  const selection = evaluateChoices(item.groups, choices);
  if (selection.errors.length) return basket;
  // QA-023-I7: slice() counts UTF-16 units, so the 200th unit can be the first half of an emoji;
  // a lone half makes encodeURIComponent throw and Add silently fails. Drop such a half.
  const cleanNote = note.trim().slice(0, 200).replace(/[\uD800-\uDBFF]$/, '');
  const encodedChoices = Object.keys(selection.canonical).length ? JSON.stringify(selection.canonical) : '';
  const key = cleanNote ? `${item.id}::${encodedChoices}::${encodeURIComponent(cleanNote)}` : encodedChoices ? `${item.id}::${encodedChoices}` : item.id;
  const quantity = Math.max(0, (basket[key] ?? 0) + delta);
  if (!Number.isSafeInteger(quantity) || !Number.isSafeInteger(quantity * (item.priceSen + selection.priceSen))) return basket;
  const next = { ...basket };
  if (quantity) next[key] = quantity;
  else delete next[key];
  return next;
}
// FE-104: Update swaps a basket line in one step, so a rejected new line never deletes the old one.
// FE-258 (QA-025, 23 Nov 2026): the updated line keeps the old line's place in the basket instead of moving to the end.
// If the new choices match another existing line, the two merge at that line's place.
export function replaceLine(basket: Basket, item: MenuItem, from: { choices: Choices; quantity: number; note: string }, to: { choices: Choices; quantity: number; note: string }): Basket {
  const removed = changeQuantity(basket, item, -from.quantity, from.choices, from.note);
  const next = changeQuantity(removed, item, to.quantity, to.choices, to.note);
  if (next === removed) return basket;
  const oldKey = Object.keys(basket).find(key => basket[key] !== removed[key]);
  const newKey = Object.keys(next).find(key => next[key] !== removed[key]);
  const ordered: Basket = {};
  for (const key of Object.keys(basket)) {
    if (key === oldKey && newKey && !(newKey in basket)) ordered[newKey] = next[newKey];
    if (key in next) ordered[key] = next[key];
  }
  for (const key of Object.keys(next)) if (!(key in ordered)) ordered[key] = next[key];
  return ordered;
}
// FE-243 (user, 23 Nov 2026): lines of the same dish sit together, in the order each dish was first added; within a
// dish they keep the order they were added (the card's − takes off the last-added line, FE-203).
export function basketLines(menu: MenuItem[], basket: Basket) {
  const firstSeen = new Map<string, number>();
  Object.keys(basket).forEach((key, index) => { const id = key.split('::')[0]; if (!firstSeen.has(id)) firstSeen.set(id, index); });
  const entries = Object.entries(basket).map((entry, index) => ({ entry, index }))
    .sort((a, b) => (firstSeen.get(a.entry[0].split('::')[0])! - firstSeen.get(b.entry[0].split('::')[0])!) || a.index - b.index)
    .map(({ entry }) => entry);
  return entries.flatMap(([key, quantity]) => {
    const [id, encoded, encodedNote] = key.split('::');
    const item = menu.find(item => item.id === id);
    if (!item?.available || !item.verified || item.priceSen === null || !Number.isSafeInteger(quantity) || quantity < 1) return [];
    try {
      const choices: Choices = encoded ? JSON.parse(encoded) : {};
      if (!choices || typeof choices !== 'object' || Array.isArray(choices)) return [];
      const evaluated = evaluateChoices(item.groups, choices);
      const unitPriceSen = item.priceSen + evaluated.priceSen;
      if (evaluated.errors.length || !Number.isSafeInteger(unitPriceSen * quantity)) return [];
      const note = encodedNote ? decodeURIComponent(encodedNote) : '';
      return [{ key, item, choices: evaluated.canonical, summary: evaluated.summary, parts: evaluated.parts, note, quantity, unitPriceSen, totalSen: unitPriceSen * quantity }];
    } catch { return []; }
  });
}

// FE-099 (Odaring): lowest possible price for items priced by a required choice (shown as "from RM x")
export function fromPriceSen(item: MenuItem): number | null {
  if (item.priceSen === null) return null;
  return item.priceSen + item.groups.reduce((sum, group) => {
    if (!group.minimum) return sum;
    const prices = group.options.filter(option => option.available).map(option => option.priceSen * (option.units ?? 1));
    return sum + (prices.length ? Math.min(...prices) * group.minimum : 0);
  }, 0);
}
