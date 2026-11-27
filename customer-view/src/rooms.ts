/**
 * Event rooms and paid extras.
 * Source: Warung Theater "Event Package" weekday and weekend posters supplied by the user
 * (Desktop/Nifayyi Common Package, 26 Oct 2026), recorded in PRODUCT.md.
 * Event rooms are only at Warung Theater. Every outlet has a main dining area card (FE-218); staff choose the section.
 * Amounts are in sen (RM1 = 100 sen) to avoid rounding errors.
 */
export type Room = {
  id: string; outletId: string; name: string; kind: 'private' | 'hall' | 'main';
  /** FE-218: short line under the card and on the review step (e.g. staff choose the section). */
  note?: string;
  /** Most guests allowed; null = no maximum (main dining area: staff choose the section). */
  capacity: number | null;
  /** Recommended fewest guests (Dining Hall: 40). Below it is allowed with a note (FE-235); 15 stays the group minimum. */
  minGuests?: number;
  /** FE-166: most guests on request, above the usual capacity (Private Room: 30, crowded). */
  maxOnRequest?: number;
  /** Included hours; null = no fixed time (main dining area: guests leave when they like), so no extra hours. */
  hours: number | null;
  /** Whether the customer can add microphone/projector equipment (event rooms only; FE-221). */
  equipment: boolean;
  features: string[];
  minSpendSen: { weekday: number; weekend: number };
  /** 0 = no deposit stated by the restaurant (Warung Kafe main dining area); nothing is shown then. */
  depositSen: { weekday: number; weekend: number };
  image?: string; // card cover, served from assets/nifayyi (see ASSET_SOURCES.md)
  gallery: { src: string; caption: string }[]; // photos shown when the customer opens the room
};

export const rooms: Room[] = [
  // FE-166 (user, 18 Nov 2026): 15 guests minimum; best kept at 25; 30 only when asked for (crowded). Minimum spend still applies.
  { id: 'theater-private-room', outletId: 'warung-theater', name: 'Private Room', kind: 'private', capacity: 25, maxOnRequest: 30, hours: 3, equipment: true,
    features: ['PA system included'], // FE-169: shown as one comma list, first letter capitalised
    minSpendSen: { weekday: 50000, weekend: 100000 }, depositSen: { weekday: 30000, weekend: 50000 }, image: '/rooms/private-room.jpg',
    gallery: [
      { src: '/rooms/private-room-1.jpg', caption: 'Long table and mural' },
      { src: '/rooms/private-room-2.jpg', caption: 'Woven pendant lights' },
      { src: '/rooms/private-room-3.jpg', caption: 'Seating for your group' },
      { src: '/rooms/private-room-4.jpg', caption: 'Window view' },
    ] },
  // FE-166 (user, 18 Nov 2026): Dining Hall usually 40 guests. FE-235 (user, 23 Nov 2026): a recommendation, not a block;
  // smaller groups may book but the minimum spend still applies.
  { id: 'theater-dining-hall', outletId: 'warung-theater', name: 'Dining Hall', kind: 'hall', capacity: 60, minGuests: 40, hours: 3, equipment: true,
    features: ['PA system included'],
    minSpendSen: { weekday: 120000, weekend: 300000 }, depositSen: { weekday: 60000, weekend: 150000 }, image: '/rooms/dining-hall-cover.jpg',
    gallery: [
      { src: '/rooms/dining-hall-1.jpg', caption: 'Window seating' },
      { src: '/rooms/dining-hall-2.jpg', caption: 'Lounge seating' },
      { src: '/rooms/dining-hall-3.jpg', caption: 'Dining table' },
      { src: '/rooms/dining-hall-4.jpg', caption: 'Stairs to the Dining Hall' },
      { src: '/rooms/dining-hall-5.jpg', caption: 'Stairs to the Dining Hall' },
    ] },
  // FE-218 (user's supervisor, 20 Nov 2026): one main dining area card instead of Sections A, C and S. Staff choose
  // the section. No minimum spend, RM300 deposit every day (FE-159; not shown to customers, staff tell them: FE-224),
  // at least 15 guests, no maximum, no fixed time.
  // FE-221 (user, 20 Nov 2026): no equipment choice here. Only Section S has a microphone and projector, and the
  // section is staff's call, so staff add equipment in the staff view when they give Section S or the customer asks.
  { id: 'theater-main-dining', outletId: 'warung-theater', name: 'Main dining area', kind: 'main',
    note: 'Staff will choose a section for you.',
    capacity: null, minGuests: 15, hours: null, equipment: false,
    features: [], // FE-312 (user, 25 Nov 2026): "à la carte menu" removed, customers know it already
    minSpendSen: { weekday: 0, weekend: 0 }, depositSen: { weekday: 30000, weekend: 30000 },
    // FE-220 (user, 20 Nov 2026): no photo. The Section S photos could make customers think they chose Section S;
    // the files stay in public/rooms (FE-160, ASSET_SOURCES.md) for possible later use.
    gallery: [] },
  // FE-218: Warung Kafe has only its main dining area, so the card is chosen for the customer on load. The restaurant
  // has not stated a deposit or minimum spend here, so none is shown (0 = not stated). No equipment.
  { id: 'kafe-main-dining', outletId: 'nifayyi-warung', name: 'Main dining area', kind: 'main',
    note: 'Staff will choose a section for you.',
    capacity: null, minGuests: 15, hours: null, equipment: false,
    features: [], // FE-312
    minSpendSen: { weekday: 0, weekend: 0 }, depositSen: { weekday: 0, weekend: 0 }, gallery: [] },
  // Seloka (user, 27 Nov 2026): both outlets are like Warung Kafe, main dining area only, chosen on load. No rooms,
  // deposit, minimum spend or equipment have been stated, so none are shown.
  ...(['seloka-meru', 'seloka-station-18'] as const).map((outletId): Room => ({
    id: `${outletId}-main-dining`, outletId, name: 'Main dining area', kind: 'main', note: 'Staff will choose a section for you.',
    capacity: null, minGuests: 15, hours: null, equipment: false, features: [],
    minSpendSen: { weekday: 0, weekend: 0 }, depositSen: { weekday: 0, weekend: 0 }, gallery: [] })),
];

export function roomsFor(outletId: string) { return rooms.filter(room => room.outletId === outletId); }
export function findRoom(outletId: string, roomId: string) { return roomsFor(outletId).find(room => room.id === roomId); }

/** Saturday and Sunday use the weekend rates (confirmed by the user's supervisor, 20 Nov 2026; no public-holiday rate). */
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
