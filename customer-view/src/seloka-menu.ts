// Seloka menus only (Meru, Station 18), for the Seloka website view (not built yet).
// Only Seloka code may import this file; the Nifayyi site must never load it (user decision, 16 Nov 2026).
import data from './data/seloka/menu.json' with { type: 'json' };
import configurations from './data/seloka/menu-options.json' with { type: 'json' };
import { buildMenu } from './menu.ts';
import type { MenuItem, MenuOptions } from './menu.ts';

// Outlet id -> menu data key. Each outlet has its own menu (user, 27 Nov 2026: Station 18 from its Zeoniq e-Order page).
const MENU_KEYS: Record<string, keyof typeof data> = { 'seloka-meru': 'seloka-meru' , 'seloka-station-18': 'seloka-station-18' };
export function getSelokaMenu(outlet: string): MenuItem[] {
  const key = MENU_KEYS[outlet];
  return key ? buildMenu(data[key], configurations as MenuOptions) : [];
}

// Date of the Seloka menu snapshot (FE-324: Odaring store 1641 and Zeoniq e-Order store 9, captured 27 Nov 2026).
export const SELOKA_MENU_AS_OF = '27 Nov 2026';
