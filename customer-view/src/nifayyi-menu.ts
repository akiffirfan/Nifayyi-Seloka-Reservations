// Nifayyi menus only (Warung Kafe, Warung Theater @ Cathay). Seloka menus live in seloka-menu.ts and
// must never be imported by the Nifayyi site (user decision, 16 Nov 2026: do not combine brands' menus).
import data from './data/menu.json' with { type: 'json' };
import configurations from './data/menu-options.json' with { type: 'json' };
import { buildMenu } from './menu.ts';
import type { MenuItem, MenuOptions } from './menu.ts';

// Outlet id -> menu data key.
const MENU_KEYS: Record<string, keyof typeof data> = { 'nifayyi-warung': 'nifayyi-warung', 'warung-theater': 'theater-source' };
export function getMenu(outlet: string): MenuItem[] {
  const key = MENU_KEYS[outlet];
  return key ? buildMenu(data[key], configurations as MenuOptions) : [];
}
