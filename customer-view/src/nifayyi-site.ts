import type { BrandSite } from './site';
export const nifayyiSite: BrandSite = {
  id: 'nifayyi', name: 'Nifayyi', heading: 'There’s room for good company.',
  description: 'Come together over a meal. Choose your Nifayyi restaurant and plan your visit.',
  image: '/interior-1600.jpg', imageLabel: 'Inside Nifayyi Warung Kafe',
  imageAlt: 'Nifayyi Warung Kafe dining room with woven lights, greenery and guests sharing a meal.',
  caption: 'Nifayyi Warung Kafe', footer: 'A meal worth gathering for.', welcome: 'Good food.\nBetter together.',
  outlets: [
    { id: 'nifayyi-warung', name: 'Nifayyi Warung Kafe', detail: 'Fair Park', path: '/warung-kafe', logo: '/logo-kafe.png',
      summary: 'Plan your visit and preorder your dishes.', identity: {
      appearance: 'nifayyi', image: '/interior-1600.jpg', imageAlt: 'The greenery and woven lights of Nifayyi Warung Kafe in Fair Park.',
      caption: 'Nifayyi Warung Kafe · Fair Park', heading: 'There’s room for good company.',
      description: 'Plan a gathering at our Fair Park restaurant. Pick your date, time and number of guests.', welcome: 'Good food.\nBetter together.',
    } },
    { id: 'warung-theater', name: 'Warung Theater @ Cathay', detail: 'Kampung Jawa', path: '/warung-theater', logo: '/logo-theater.png',
      summary: 'Book the Private Room or Dining Hall and preorder your dishes.', identity: {
      appearance: 'theater', image: '/warung-theater.jpg', imageAlt: 'Warung Theater dining room with warm woven lights, wood finishes and greenery, from its official venue gallery.',
      caption: 'Warung Theater @ Cathay · Kampung Jawa', heading: 'Gather at Warung Theater.',
      description: 'A different setting for good company. Plan your visit to Warung Theater @ Cathay.', welcome: 'Set the scene\nfor good company.',
    } },
  ],
};
