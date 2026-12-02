// FE-338 (1 Dec 2026): the Nifayyi menu file (~500 KB) is downloaded separately, started as the staff site opens, so
// the sign-in page, overview, list and calendar never wait for it. A booking's page, Edit, Add dish and the kitchen
// Excel use it; the site shows them only after loadStaffMenu() has finished (StaffApp waits for menuReady()).
import type { MenuItem } from '../menu.ts';

let lookup: ((outletId: string) => MenuItem[]) | null = null;
let loading: Promise<void> | null = null;

/** Starts (or reuses) the menu download. A failed download can be tried again. */
export function loadStaffMenu(): Promise<void> {
  loading ??= import('../nifayyi-menu.ts').then(module => { lookup = module.getMenu; }, error => { loading = null; throw error; });
  return loading;
}

export const menuReady = () => lookup !== null;

/** The outlet's menu. Throws if used before the menu has loaded, so a page can never silently show an empty menu. */
export function getMenu(outletId: string): MenuItem[] {
  if (!lookup) throw new Error('The menu has not loaded yet.');
  return lookup(outletId);
}
