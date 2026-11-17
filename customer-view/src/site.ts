export type OutletIdentity = {
  appearance: 'nifayyi' | 'theater';
  image: string; imageAlt: string; caption: string;
  heading: string; description: string; welcome: string;
};
export type BrandSite = {
  id: 'nifayyi'; name: string; heading: string; description: string;
  image: string; imageLabel: string; imageAlt: string; caption: string; footer: string; welcome: string;
  /** FE-146: each outlet has its own page (path) and logo; the front page lists them. */
  outlets: readonly { id: string; name: string; detail: string; path: string; logo: string; summary: string; identity?: OutletIdentity }[];
};

// Look up appearance only inside this website's outlet list.
export function getOutletIdentity(site: BrandSite, outletId: string): OutletIdentity {
  return site.outlets.find((outlet) => outlet.id === outletId)?.identity ?? {
    appearance: site.id, image: site.image, imageAlt: site.imageAlt, caption: site.caption,
    heading: site.heading, description: site.description, welcome: site.welcome,
  };
}
