import data from './data/menu.json' with { type: 'json' };
import configurations from './data/menu-options.json' with { type: 'json' };
import { evaluateChoices } from './options.ts';
import type { Choices, OptionGroup } from './options.ts';

export interface MenuItem {
  id: string; category: string; name: string; description: string;
  priceSen: number | null; available: boolean; image: string | null;
  groups: OptionGroup[]; verified: boolean;
}
export type Basket = Record<string, number>;
export function getMenu(outlet: string): MenuItem[] {
  const items = outlet === 'nifayyi-warung' ? data['nifayyi-warung'] : outlet === 'warung-theater' ? data['theater-source'] : [];
  const options = configurations as Record<string, { verified: boolean; priceSen?: number; groups: OptionGroup[] }>;
  return items.map(item => {
    const config = options[item.id];
    return { ...item, groups: config?.groups ?? [], verified: config?.verified ?? false, priceSen: config?.verified ? config.priceSen! : item.priceSen };
  });
}
export const money = (sen: number) => `RM ${(sen / 100).toFixed(2)}`;
export function changeQuantity(basket: Basket, item: MenuItem, delta: number, choices: Choices = {}): Basket {
  if (!item.available || !item.verified || item.priceSen === null || !Number.isSafeInteger(delta)) return basket;
  const selection = evaluateChoices(item.groups, choices);
  if (selection.errors.length) return basket;
  const key = Object.keys(selection.canonical).length ? `${item.id}::${JSON.stringify(selection.canonical)}` : item.id;
  const quantity = Math.max(0, (basket[key] ?? 0) + delta);
  if (!Number.isSafeInteger(quantity) || !Number.isSafeInteger(quantity * (item.priceSen + selection.priceSen))) return basket;
  const next = { ...basket };
  if (quantity) next[key] = quantity;
  else delete next[key];
  return next;
}
export function basketLines(menu: MenuItem[], basket: Basket) {
  return Object.entries(basket).flatMap(([key, quantity]) => {
    const [id, encoded] = key.split('::');
    const item = menu.find(item => item.id === id);
    if (!item?.available || !item.verified || item.priceSen === null || !Number.isSafeInteger(quantity) || quantity < 1) return [];
    try {
      const choices: Choices = encoded ? JSON.parse(encoded) : {};
      if (!choices || typeof choices !== 'object' || Array.isArray(choices)) return [];
      const evaluated = evaluateChoices(item.groups, choices);
      const unitPriceSen = item.priceSen + evaluated.priceSen;
      if (evaluated.errors.length || !Number.isSafeInteger(unitPriceSen * quantity)) return [];
      return [{ key, item, choices: evaluated.canonical, summary: evaluated.summary, quantity, unitPriceSen, totalSen: unitPriceSen * quantity }];
    } catch { return []; }
  });
}
