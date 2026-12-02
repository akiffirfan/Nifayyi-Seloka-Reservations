import type { BrandSite } from './site.ts';

// Seloka Nasi Lemak website (session 21, 27 Nov 2026). Same booking as the Nifayyi site (user: the dish pop-up, basket,
// review and confirmation work exactly like the live Nifayyi site); only the brand, colours, photos and menus differ.
// No photo tagline (user, 27 Nov 2026: removed).
// Seloka outlet names are "Seloka Meru" and "Seloka AEON Station 18" as on the official site.
// Both outlets have only the main dining area, like Warung Kafe (user, 27 Nov 2026).
// Addresses are from the official site selokanasilemak.com; photos are its outlet photos (ASSET_SOURCES.md).
export const selokaSite: BrandSite = {
  id: 'seloka', name: 'Seloka Nasi Lemak', wordmark: '/logo.png', loadMenu: () => import('./seloka-menu.ts').then(module => module.getSelokaMenu),
  heading: 'Book a group meal at Seloka',
  description: 'Choose an outlet, a date and your group size, then preorder the food.',
  image: '/outlet-aeon.webp', imageLabel: 'Inside Seloka Nasi Lemak, AEON Station 18',
  imageAlt: 'Seloka Nasi Lemak dining room at AEON Station 18 with rattan pendant lights and white patterned tiles.',
  caption: 'Seloka Nasi Lemak', footer: '', welcome: '',
  outlets: [
    { id: 'seloka-meru', name: 'Seloka Meru', detail: 'Meru', path: '/meru', logo: '/logo.png', shortName: 'Meru',
      summary: 'Plan your visit and preorder your dishes.', identity: {
      appearance: 'seloka', image: '/outlet-meru.webp',
      imageAlt: 'The Seloka Nasi Lemak corner shop in Casa Kayangan, Meru, with its black SELOKA sign and plants at the door.',
      caption: 'Seloka Meru, Casa Kayangan', heading: 'Book Seloka Meru',
      description: 'Choose a date, a time and your group size, then preorder the food.', welcome: '',
    } },
    { id: 'seloka-station-18', name: 'Seloka AEON Station 18', detail: 'AEON Station 18', path: '/station-18', logo: '/logo.png', shortName: 'Station 18',
      summary: 'Plan your visit and preorder your dishes.', identity: {
      appearance: 'seloka', image: '/outlet-aeon.webp',
      imageAlt: 'Seloka Nasi Lemak dining room at AEON Station 18 with rattan pendant lights and white patterned tiles.',
      caption: 'Seloka AEON Station 18, ground floor', heading: 'Book Seloka Station 18',
      description: 'Choose a date, a time and your group size, then preorder the food.', welcome: '',
    } },
  ],
};
