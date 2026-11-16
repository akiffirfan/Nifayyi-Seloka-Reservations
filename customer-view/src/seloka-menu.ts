// Seloka menus only (Meru, Station 18), for the Seloka website view (not built yet).
// Only Seloka code may import this file; the Nifayyi site must never load it (user decision, 16 Nov 2026).
import data from './data/seloka/menu.json' with { type: 'json' };
import configurations from './data/seloka/menu-options.json' with { type: 'json' };
import { buildMenu } from './menu.ts';
import type { MenuItem, MenuOptions } from './menu.ts';

// Outlet id -> menu data key. Station 18 offers the same preorder items as Meru (user decision, 16 Nov 2026).
const MENU_KEYS: Record<string, keyof typeof data> = { 'seloka-meru': 'seloka-meru', 'seloka-station-18': 'seloka-meru' };
export function getSelokaMenu(outlet: string): MenuItem[] {
  const key = MENU_KEYS[outlet];
  return key ? buildMenu(data[key], configurations as MenuOptions) : [];
}
