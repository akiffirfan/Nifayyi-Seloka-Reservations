import type { MenuItem } from './menu.ts';

export type OutletIdentity = {
  appearance: 'nifayyi' | 'theater' | 'seloka';
  image: string; imageAlt: string; caption: string;
  heading: string; description: string; welcome: string; // FE-172: photo tagline restored (user, 18 Nov 2026)
};
export type BrandSite = {
  id: 'nifayyi' | 'seloka'; name: string;
  /** Front-page header image (Nifayyi: the plain NIFAYYI lettering; Seloka: its logo). */
  wordmark: string;
  /** This brand's menus only. Each site loads its own menu file, so one brand never ships the other's menu. */
  menu: (outletId: string) => MenuItem[]; heading: string; description: string;
  image: string; imageLabel: string; imageAlt: string; caption: string; footer: string; welcome: string;
  /** FE-146: each outlet has its own page (path) and logo; the front page lists them.
   *  FE-167: shortName is used in the front-page button ("Book Warung Kafe"). */
  outlets: readonly { id: string; name: string; shortName: string; detail: string; path: string; logo: string; summary: string; identity?: OutletIdentity }[];
};

// Look up appearance only inside this website's outlet list.
export function getOutletIdentity(site: BrandSite, outletId: string): OutletIdentity {
  return site.outlets.find((outlet) => outlet.id === outletId)?.identity ?? {
    appearance: site.id, image: site.image, imageAlt: site.imageAlt, caption: site.caption,
    heading: site.heading, description: site.description, welcome: site.welcome,
  };
}
