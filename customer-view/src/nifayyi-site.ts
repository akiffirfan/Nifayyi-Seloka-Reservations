import type { BrandSite } from './site.ts';
export const nifayyiSite: BrandSite = {
  id: 'nifayyi', name: 'Nifayyi', wordmark: '/wordmark.png', loadMenu: () => import('./nifayyi-menu.ts').then(module => module.getMenu), heading: 'Book a group meal at Nifayyi',
  description: 'Choose a restaurant, a date and your group size, then preorder the food.',
  image: '/interior-1600.jpg', imageLabel: 'Inside Nifayyi Warung Kafe',
  imageAlt: 'Nifayyi Warung Kafe dining room with woven lights, greenery and guests sharing a meal.',
  caption: 'Nifayyi Warung Kafe', footer: 'A meal worth gathering for.', welcome: '',
  outlets: [
    { id: 'nifayyi-warung', name: 'Nifayyi Warung Kafe', detail: 'Fair Park', path: '/warung-kafe', logo: '/logo-kafe.png', shortName: 'Warung Kafe',
      summary: 'Plan your visit and preorder your dishes.', identity: {
      appearance: 'nifayyi', image: '/interior-1600.jpg', imageAlt: 'The greenery and woven lights of Nifayyi Warung Kafe in Fair Park.',
      // FE-169 (user, 18 Nov 2026): plain heading and a factual line; FE-172: photo tagline (welcome) and front-page wording restored
      caption: 'Nifayyi Warung Kafe, Fair Park', heading: 'Book Warung Kafe',
      description: 'Choose a date, a time and your group size, then preorder the food.', welcome: '',
    } },
    { id: 'warung-theater', name: 'Warung Theater @ Cathay', detail: 'Kampung Jawa', path: '/warung-theater', logo: '/logo-theater.png', shortName: 'Warung Theater',
      summary: 'Book an event room or the main dining area and preorder your dishes.', identity: {
      appearance: 'theater', image: '/warung-theater.jpg', imageAlt: 'The Warung Theater entrance under the CATHAY sign, with a woven bamboo blind printed with its logo and potted plants at the door.',
      caption: 'Warung Theater @ Cathay, Kampung Jawa', heading: 'Book Warung Theater',
      description: 'Choose a room or area, a date and your group size, then preorder the food.', welcome: '', // user, 27 Nov 2026: photo taglines removed (were "Good food. Better together." / "Set the scene for good company.")
    } },
  ],
};
