/**
 * Event rooms and paid extras.
 * Source: Warung Theater "Event Package" weekday and weekend posters supplied by the user
 * (Desktop/Nifayyi Common Package, 26 Oct 2026), recorded in PRODUCT.md.
 * Private events are only at Warung Theater; the other outlets are preorder only, so they have no rooms.
 * Amounts are in sen (RM1 = 100 sen) to avoid rounding errors.
 */
export type Room = {
  id: string; outletId: string; name: string; kind: 'private' | 'hall';
  capacity: number; hours: number; features: string[];
  minSpendSen: { weekday: number; weekend: number };
  depositSen: { weekday: number; weekend: number };
  image?: string; // card cover, served from assets/nifayyi (see ASSET_SOURCES.md)
  gallery: { src: string; caption: string }[]; // photos shown when the customer opens the room
};

export const rooms: Room[] = [
  { id: 'theater-private-room', outletId: 'warung-theater', name: 'Private Room', kind: 'private', capacity: 25, hours: 3,
    features: ['PA system included', 'À la carte menu'],
    minSpendSen: { weekday: 50000, weekend: 100000 }, depositSen: { weekday: 30000, weekend: 50000 }, image: '/rooms/private-room.jpg',
    gallery: [
      { src: '/rooms/private-room-1.jpg', caption: 'Long table and mural' },
      { src: '/rooms/private-room-2.jpg', caption: 'Woven pendant lights' },
      { src: '/rooms/private-room-3.jpg', caption: 'Seating for your group' },
      { src: '/rooms/private-room-4.jpg', caption: 'Window view' },
    ] },
  { id: 'theater-dining-hall', outletId: 'warung-theater', name: 'Dining Hall', kind: 'hall', capacity: 60, hours: 3,
    features: ['PA system included', 'À la carte menu'],
    minSpendSen: { weekday: 120000, weekend: 300000 }, depositSen: { weekday: 60000, weekend: 150000 }, image: '/rooms/dining-hall-cover.jpg',
    gallery: [
      { src: '/rooms/dining-hall-1.jpg', caption: 'Window seating' },
      { src: '/rooms/dining-hall-2.jpg', caption: 'Lounge seating' },
      { src: '/rooms/dining-hall-3.jpg', caption: 'Dining table' },
      { src: '/rooms/dining-hall-4.jpg', caption: 'Stairs to the Dining Hall' },
      { src: '/rooms/dining-hall-5.jpg', caption: 'Stairs to the Dining Hall' },
    ] },
];

export function roomsFor(outletId: string) { return rooms.filter(room => room.outletId === outletId); }
export function findRoom(outletId: string, roomId: string) { return roomsFor(outletId).find(room => room.id === roomId); }

/** Saturday and Sunday use the weekend rates (assumed weekend days; confirm with the restaurant). */
export function isWeekend(date: string) {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return day === 0 || day === 6;
}

export function roomTerms(room: Room, date: string) {
  const weekend = /^\d{4}-\d{2}-\d{2}$/.test(date) && isWeekend(date);
  const rate = weekend ? 'weekend' : 'weekday';
  return { weekend, minSpendSen: room.minSpendSen[rate], depositSen: room.depositSen[rate] };
}

export const avOptions = [
  { id: 'none', name: 'No equipment', priceSen: 0 },
  { id: 'microphones', name: '2 microphones', priceSen: 5000 },
  { id: 'projector', name: 'Projector & white screen', priceSen: 10000 },
  { id: 'projector-microphone', name: 'Projector, white screen & microphone', priceSen: 15000 },
] as const;
export type AvOption = typeof avOptions[number]['id'];
export const extraHourSen = 10000;
export const maxExtraHours = 6; // UI limit only; the restaurant has not set a maximum

export type Extras = { av: AvOption; extraHours: number };
export const noExtras: Extras = { av: 'none', extraHours: 0 };

/** Priced extra lines for the review and the request payload. */
export function extraLines(extras: Extras) {
  const lines: { id: string; name: string; quantity: number; totalSen: number }[] = [];
  const av = avOptions.find(option => option.id === extras.av);
  if (av && av.priceSen) lines.push({ id: av.id, name: av.name, quantity: 1, totalSen: av.priceSen });
  const hours = Math.min(Math.max(Math.trunc(extras.extraHours) || 0, 0), maxExtraHours);
  if (hours) lines.push({ id: 'extra-hour', name: `Extra hour${hours === 1 ? '' : 's'}`, quantity: hours, totalSen: hours * extraHourSen });
  return lines;
}
