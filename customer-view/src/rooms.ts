/**
 * Event rooms and paid extras.
 * Source: Warung Theater "Event Package" weekday and weekend posters supplied by the user
 * (Desktop/Nifayyi Common Package, 26 Oct 2026), recorded in PRODUCT.md.
 * Private events are only at Warung Theater; the other outlets are preorder only, so they have no rooms.
 * Amounts are in sen (RM1 = 100 sen) to avoid rounding errors.
 */
export type Room = {
  id: string; outletId: string; name: string; kind: 'private' | 'hall' | 'section';
  /** Most guests allowed; null = no maximum (main dining area: staff choose the tables). */
  capacity: number | null;
  /** Fewest guests allowed (main dining area sections: 15, Dining Hall: 40). */
  minGuests?: number;
  /** FE-166: most guests on request, above the usual capacity (Private Room: 30, crowded). */
  maxOnRequest?: number;
  /** Included hours; null = no fixed time (main dining area: guests leave when they like), so no extra hours. */
  hours: number | null;
  /** Whether microphone/projector equipment can be added. */
  equipment: boolean;
  features: string[];
  minSpendSen: { weekday: number; weekend: number };
  depositSen: { weekday: number; weekend: number };
  image?: string; // card cover, served from assets/nifayyi (see ASSET_SOURCES.md)
  gallery: { src: string; caption: string }[]; // photos shown when the customer opens the room
};

// FE-160: Section S photos supplied by the user (WhatsApp, 11 Nov 2026; ASSET_SOURCES.md). Sections A and C have none yet.
const sectionSPhotos = {
  image: '/rooms/section-s.jpg',
  gallery: [
    { src: '/rooms/section-s-1.jpg', caption: 'Section S' },
    { src: '/rooms/section-s-2.jpg', caption: 'Long tables down the middle' },
    { src: '/rooms/section-s-3.jpg', caption: 'Wooden table for a larger group' },
    { src: '/rooms/section-s-4.jpg', caption: 'Shared tables' },
    { src: '/rooms/section-s-5.jpg', caption: 'Brick wall and screens' },
    { src: '/rooms/section-s-6.jpg', caption: 'Tables beside the stairs' },
  ],
};

export const rooms: Room[] = [
  // FE-166 (user, 18 Nov 2026): 15 guests minimum; best kept at 25; 30 only when asked for (crowded). Minimum spend still applies.
  { id: 'theater-private-room', outletId: 'warung-theater', name: 'Private Room', kind: 'private', capacity: 25, maxOnRequest: 30, hours: 3, equipment: true,
    features: ['PA system included', 'à la carte menu'], // FE-169: shown as one comma list, first letter capitalised
    minSpendSen: { weekday: 50000, weekend: 100000 }, depositSen: { weekday: 30000, weekend: 50000 }, image: '/rooms/private-room.jpg',
    gallery: [
      { src: '/rooms/private-room-1.jpg', caption: 'Long table and mural' },
      { src: '/rooms/private-room-2.jpg', caption: 'Woven pendant lights' },
      { src: '/rooms/private-room-3.jpg', caption: 'Seating for your group' },
      { src: '/rooms/private-room-4.jpg', caption: 'Window view' },
    ] },
  // FE-166 (user, 18 Nov 2026): Dining Hall minimum 40 guests (how it is usually booked).
  { id: 'theater-dining-hall', outletId: 'warung-theater', name: 'Dining Hall', kind: 'hall', capacity: 60, minGuests: 40, hours: 3, equipment: true,
    features: ['PA system included', 'à la carte menu'],
    minSpendSen: { weekday: 120000, weekend: 300000 }, depositSen: { weekday: 60000, weekend: 150000 }, image: '/rooms/dining-hall-cover.jpg',
    gallery: [
      { src: '/rooms/dining-hall-1.jpg', caption: 'Window seating' },
      { src: '/rooms/dining-hall-2.jpg', caption: 'Lounge seating' },
      { src: '/rooms/dining-hall-3.jpg', caption: 'Dining table' },
      { src: '/rooms/dining-hall-4.jpg', caption: 'Stairs to the Dining Hall' },
      { src: '/rooms/dining-hall-5.jpg', caption: 'Stairs to the Dining Hall' },
    ] },
  // FE-159: main dining area sections (user, 17 Nov 2026, PRODUCT.md). No minimum spend, RM300 deposit every day,
  // at least 15 guests, no maximum (staff choose the tables), no fixed time. Only section S can add equipment.
  ...(['A', 'C', 'S'] as const).map((letter): Room => ({
    id: `theater-section-${letter.toLowerCase()}`, outletId: 'warung-theater', name: `Section ${letter}`, kind: 'section',
    capacity: null, minGuests: 15, hours: null, equipment: letter === 'S',
    // FE-169: "Main dining area" dropped from the features; the group heading already says it
    features: letter === 'S' ? ['microphone and projector available', 'à la carte menu'] : ['à la carte menu'],
    minSpendSen: { weekday: 0, weekend: 0 }, depositSen: { weekday: 30000, weekend: 30000 },
    ...(letter === 'S' ? sectionSPhotos : { gallery: [] }),
  })),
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

/** FE-159: only the extras this room allows (equipment if `equipment`, extra hours only with fixed hours). */
export function allowedExtras(room: Room, extras: Extras): Extras {
  return { av: room.equipment ? extras.av : 'none', extraHours: room.hours === null ? 0 : extras.extraHours };
}

/** Priced extra lines for the review and the request payload. */
export function extraLines(extras: Extras) {
  const lines: { id: string; name: string; quantity: number; totalSen: number }[] = [];
  const av = avOptions.find(option => option.id === extras.av);
  if (av && av.priceSen) lines.push({ id: av.id, name: av.name, quantity: 1, totalSen: av.priceSen });
  const hours = Math.min(Math.max(Math.trunc(extras.extraHours) || 0, 0), maxExtraHours);
  if (hours) lines.push({ id: 'extra-hour', name: `Extra hour${hours === 1 ? '' : 's'}`, quantity: hours, totalSen: hours * extraHourSen });
  return lines;
}
