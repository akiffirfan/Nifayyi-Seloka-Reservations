// =========================================================================================
// SAMPLE DATA ONLY (FE-113 staff view prototype). These are NOT real customers or bookings.
// Names are "Sample Customer N" and phone numbers are fake (+60 12-000 00NN).
// Dishes and prices come from the real Nifayyi menu snapshot (getMenu + basketLines), and
// charges/extras from the existing customer logic (chargesOn, roomTerms, extraLines),
// so the totals match what the customer site would calculate. Nothing here is saved.
// =========================================================================================
import { basketLines, changeQuantity } from '../menu.ts';
import type { Basket } from '../menu.ts';
import { getMenu } from '../nifayyi-menu.ts';
import { initialChoices } from '../options.ts';
import type { Choices } from '../options.ts';
import { extraLines, findRoom, roomTerms } from '../rooms.ts';
import type { AvOption } from '../rooms.ts';
import { chargesOn } from '../visit.ts';
import type { PreorderStatus, StaffPreorder } from './staff-logic.ts';

type SampleLine = { itemId: string; quantity: number; choices?: 'default' | Choices; note?: string };
type SampleSpec = {
  n: number; outletId: 'nifayyi-warung' | 'warung-theater'; roomId?: string;
  daysAhead: number; time: string; guests: number; status: PreorderStatus; receivedDaysAgo: number;
  lines: SampleLine[]; notes?: string; av?: AvOption; extraHours?: number; cancelReason?: string;
};

// Statuses follow BACKEND.md 4.2 (user answers Q7/Q21, 16 Nov 2026): room requests start "pending" until
// staff confirm; requests without a room are "confirmed" on submission; staff mark past events "completed".
const specs: SampleSpec[] = [
  { n: 1, outletId: 'warung-theater', roomId: 'theater-private-room', daysAhead: 4, time: '19:30', guests: 18, status: 'pending', receivedDaysAgo: 1,
    lines: [{ itemId: 'theater-source-3', quantity: 4, choices: 'default' }, { itemId: 'theater-source-16', quantity: 1 }, { itemId: 'theater-source-34', quantity: 2, note: 'Serve first, for the children' }, { itemId: 'theater-source-30', quantity: 18 }],
    notes: 'Birthday dinner. We will bring our own cake at 9 PM.', av: 'projector-microphone', extraHours: 1 },
  { n: 2, outletId: 'warung-theater', roomId: 'theater-dining-hall', daysAhead: 6, time: '12:30', guests: 40, status: 'pending', receivedDaysAgo: 0,
    lines: [{ itemId: 'theater-source-17', quantity: 6 }, { itemId: 'theater-source-15', quantity: 4 }, { itemId: 'theater-source-12', quantity: 5 }, { itemId: 'theater-source-31', quantity: 20 }],
    notes: 'Company lunch. Please prepare a short welcome speech slot.', av: 'microphones' },
  { n: 3, outletId: 'warung-theater', roomId: 'theater-private-room', daysAhead: 3, time: '20:00', guests: 16, status: 'pending', receivedDaysAgo: 2,
    lines: [{ itemId: 'theater-source-10', quantity: 4 }, { itemId: 'theater-source-8', quantity: 3, note: 'Less spicy' }, { itemId: 'theater-source-33', quantity: 2 }],
    notes: 'Small family gathering.' }, // below minimum spend
  { n: 4, outletId: 'nifayyi-warung', daysAhead: 5, time: '13:00', guests: 15, status: 'confirmed', receivedDaysAgo: 3,
    lines: [{ itemId: 'nifayyi-warung-2', quantity: 2, choices: 'default' }, { itemId: 'nifayyi-warung-61', quantity: 1, choices: { 'g0/o0': 1 } }, { itemId: 'nifayyi-warung-17', quantity: 2 }] },
  { n: 5, outletId: 'nifayyi-warung', daysAhead: 3, time: '17:45', guests: 18, status: 'confirmed', receivedDaysAgo: 1,
    lines: [{ itemId: 'nifayyi-warung-27', quantity: 6, note: 'Sambal separate' }, { itemId: 'nifayyi-warung-28', quantity: 6 }, { itemId: 'nifayyi-warung-63', quantity: 2, choices: { 'g0/o0': 1 } }],
    notes: 'Office event, please seat us together.' },
  { n: 6, outletId: 'warung-theater', roomId: 'theater-dining-hall', daysAhead: 9, time: '12:00', guests: 25, status: 'confirmed', receivedDaysAgo: 4,
    lines: [{ itemId: 'theater-source-17', quantity: 5 }, { itemId: 'theater-source-35', quantity: 8 }], notes: 'Team lunch for 25.' },
  { n: 7, outletId: 'nifayyi-warung', daysAhead: 12, time: '19:00', guests: 15, status: 'confirmed', receivedDaysAgo: 2,
    lines: [{ itemId: 'nifayyi-warung-46', quantity: 2, note: 'Medium well' }, { itemId: 'nifayyi-warung-50', quantity: 2 }, { itemId: 'nifayyi-warung-56', quantity: 1 }, { itemId: 'nifayyi-warung-121', quantity: 6 }] },
  { n: 8, outletId: 'warung-theater', roomId: 'theater-dining-hall', daysAhead: 15, time: '18:30', guests: 55, status: 'confirmed', receivedDaysAgo: 6,
    lines: [{ itemId: 'theater-source-4', quantity: 8, choices: 'default' }, { itemId: 'theater-source-16', quantity: 4 }, { itemId: 'theater-source-32', quantity: 30 }],
    notes: 'Wedding reception (family side). Need a table near the entrance for gifts.', av: 'projector', extraHours: 2 },
  { n: 9, outletId: 'nifayyi-warung', daysAhead: 7, time: '12:15', guests: 20, status: 'cancelled', receivedDaysAgo: 5,
    lines: [{ itemId: 'nifayyi-warung-37', quantity: 2 }, { itemId: 'nifayyi-warung-38', quantity: 2 }], cancelReason: 'Customer asked to cancel on WhatsApp.' },
  { n: 10, outletId: 'warung-theater', roomId: 'theater-private-room', daysAhead: 10, time: '14:00', guests: 20, status: 'cancelled', receivedDaysAgo: 3,
    lines: [{ itemId: 'theater-source-3', quantity: 3, choices: 'default' }, { itemId: 'theater-source-13', quantity: 4 }],
    cancelReason: 'Duplicate of an earlier request.' },
  { n: 11, outletId: 'nifayyi-warung', daysAhead: -2, time: '20:30', guests: 17, status: 'confirmed', receivedDaysAgo: 8,
    lines: [{ itemId: 'nifayyi-warung-41', quantity: 2 }, { itemId: 'nifayyi-warung-45', quantity: 3 }] },
  { n: 13, outletId: 'warung-theater', roomId: 'theater-private-room', daysAhead: -5, time: '19:00', guests: 15, status: 'completed', receivedDaysAgo: 14,
    lines: [{ itemId: 'theater-source-3', quantity: 3, choices: 'default' }, { itemId: 'theater-source-16', quantity: 2 }, { itemId: 'theater-source-30', quantity: 15 }],
    notes: 'Anniversary dinner.' },
  { n: 12, outletId: 'warung-theater', roomId: 'theater-private-room', daysAhead: 20, time: '19:00', guests: 22, status: 'pending', receivedDaysAgo: 0,
    lines: [{ itemId: 'theater-source-4', quantity: 3, choices: 'default' }, { itemId: 'theater-source-17', quantity: 2 }, { itemId: 'theater-source-37', quantity: 4, note: 'No chilli sauce' }, { itemId: 'theater-source-20', quantity: 22 }],
    notes: 'Retirement dinner. Some guests use wheelchairs.', extraHours: 1 },
];

const addDays = (date: string, days: number) => {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
};

/** Builds the sample requests with visit dates relative to `today` (YYYY-MM-DD, Malaysia date). */
export function buildSamplePreorders(today: string): StaffPreorder[] {
  return specs.map(spec => {
    const menu = getMenu(spec.outletId);
    let basket: Basket = {};
    for (const line of spec.lines) {
      const item = menu.find(entry => entry.id === line.itemId);
      if (!item) throw new Error(`Sample data: ${line.itemId} is not on the ${spec.outletId} menu.`);
      const choices = line.choices === 'default' ? initialChoices(item.groups) : line.choices ?? {};
      const next = changeQuantity(basket, item, line.quantity, choices, line.note);
      if (next === basket) throw new Error(`Sample data: ${line.itemId} could not be added (not orderable or choices incomplete).`);
      basket = next;
    }
    const lines = basketLines(menu, basket);
    const subtotalSen = lines.reduce((sum, line) => sum + line.totalSen, 0);
    const visitDate = addDays(today, spec.daysAhead);
    const room = spec.roomId ? findRoom(spec.outletId, spec.roomId) : undefined;
    const terms = room ? roomTerms(room, visitDate) : null;
    const extras = room ? extraLines({ av: spec.av ?? 'none', extraHours: spec.extraHours ?? 0 }) : [];
    const extrasSen = extras.reduce((sum, line) => sum + line.totalSen, 0);
    const { sstSen, serviceChargeSen } = chargesOn(subtotalSen + extrasSen);
    const received = new Date(`${addDays(today, -spec.receivedDaysAgo)}T${String(1 + spec.n % 9).padStart(2, '0')}:${String((spec.n * 7) % 60).padStart(2, '0')}:00Z`);
    const reference = `NF-SAMP${String(spec.n).padStart(4, '0')}`;
    const changes: StaffPreorder['changes'] = [{ at: received.toISOString(), actor: 'Customer (website)', action: 'submitted' }];
    if (spec.status === 'cancelled') changes.push({ at: new Date(received.getTime() + 3 * 3600000).toISOString(), actor: 'Sample Staff A', action: 'cancelled', reason: spec.cancelReason ?? 'Sample reason' });
    if ((spec.status === 'confirmed' || spec.status === 'completed') && room) changes.push({ at: new Date(received.getTime() + 2 * 3600000).toISOString(), actor: 'Sample Staff B', action: 'confirmed' });
    if (spec.status === 'completed') changes.push({ at: `${visitDate}T16:00:00Z`, actor: 'Sample Staff B', action: 'completed' });
    return {
      reference, brand: 'nifayyi', outletId: spec.outletId,
      roomId: room?.id ?? null, roomName: room?.name ?? null,
      visitDate, arrivalTime: spec.time, guestCount: spec.guests,
      contactName: `Sample Customer ${spec.n}`, contactPhone: `+6012000${String(spec.n).padStart(4, '0')}`,
      notes: spec.notes ?? '', status: spec.status,
      isWeekendRate: terms?.weekend ?? null, minSpendSen: terms?.minSpendSen ?? null, depositSen: terms?.depositSen ?? null,
      items: lines.map(line => ({
        itemId: line.item.id, itemName: line.item.name, zeoniqCode: line.item.code ?? null, quantity: line.quantity,
        choices: line.choices, selectionSummary: line.summary, note: line.note || null,
        unitPriceSen: line.unitPriceSen, lineTotalSen: line.totalSen,
      })),
      extras: extras.map(line => ({ extraId: line.id, extraName: line.name, quantity: line.quantity, unitPriceSen: line.totalSen / line.quantity, lineTotalSen: line.totalSen })),
      subtotalSen, sstSen, serviceChargeSen, extrasSen, totalSen: subtotalSen + sstSen + serviceChargeSen + extrasSen,
      createdAt: received.toISOString(), changes,
    };
  });
}
