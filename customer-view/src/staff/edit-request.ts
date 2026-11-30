// FE-228, FE-230, FE-232: staff edits to a request. No React, so tests can import it directly.
// The rules come from PRODUCT.md: lines keep their original prices (16 Nov 2026), staff add equipment
// for Warung Theater's main dining area (20 Nov 2026) and may adjust an event room's minimum spend and deposit.
// Step 2c (BE-034): on the real site the edit is saved by api.staff_edit_preorder, which reprices everything itself;
// editChanges() below builds what is sent. The sums here are only the preview staff see before saving.
import { money } from '../menu.ts';
import { normalisePhone } from '../phone.ts';
import { avOptions, extraHourSen, findRoom, maxExtraHours, roomTerms, roomsFor } from '../rooms.ts';
import type { Room } from '../rooms.ts';
import { getMenu } from '../nifayyi-menu.ts';
import { evaluateChoices } from '../options.ts';
import type { Choices } from '../options.ts';
import type { PreorderItem } from './staff-logic.ts';
import { chargesOn } from '../visit.ts';
import { canTransition, isDayDate } from './staff-logic.ts';
import { phoneDisplay, shortDate } from './format.ts';
import { formatVisitTime } from '../visit.ts';
import type { PreorderExtra, StaffPreorder } from './staff-logic.ts';

export const equipmentOptions = avOptions.filter(option => option.id !== 'none');
export const maxCount = 9999; // technical limit only (BACKEND.md guest cap), not a restaurant rule
export const maxQuantity = 999; // technical limit of a dish line in the database (preorder_items.quantity)
export const maxNotesLength = 2000; // same as the customer form

/** What staff type. Kept as text until checked, so an empty field is not read as zero. */
export type EditDraft = {
  // FE-273 (user, 24 Nov 2026): staff may change everything except the outlet.
  date: string; // YYYY-MM-DD
  time: string; // HH:MM, 24-hour
  name: string;
  phone: string;
  /** FE-280: the outlet's room or area id, and the section or tables (staff choose the section). */
  roomId: string;
  section: string;
  /** FE-280: dishes staff add from the menu, priced at today's menu price. */
  added: AddedLine[];
  guests: string;
  /** One per order line, in the same order. 0 removes the line. */
  quantities: string[];
  notes: string;
  equipment: string[];
  /** BE-037: extra hours, 0 to 6, only for an event room with fixed hours. */
  extraHours: string;
  minSpend: string; // ringgit
  deposit: string; // ringgit
};

export type AddedLine = { itemId: string; choices: Choices; note: string; quantity: string };
/** Dishes staff can add: on this outlet's menu, available, checked and priced. */
export const addableMenu = (outletId: string) => getMenu(outletId).filter(item => item.available && item.verified && item.priceSen !== null);
/** Prices and describes an added dish exactly as the customer site would. */
export function priceAdded(outletId: string, line: AddedLine) {
  const item = addableMenu(outletId).find(menuItem => menuItem.id === line.itemId);
  if (!item) return null;
  const evaluated = evaluateChoices(item.groups, line.choices);
  return { item, evaluated, unitPriceSen: (item.priceSen ?? 0) + evaluated.priceSen };
}
/** A booking stored with no room sat in the main dining area (backend rule, 23 Nov 2026). */
const mainDiningOf = (outletId: string) => roomsFor(outletId).find(room => room.kind === 'main')?.id;
const equipmentAllowed = (outletId: string, room: Room | undefined) => !!room && (room.equipment || (outletId === 'warung-theater' && room.kind === 'main'));

const roomOf = (preorder: StaffPreorder) => preorder.roomId ? findRoom(preorder.outletId, preorder.roomId) : undefined;

/** Pending and confirmed requests can be edited; cancelled and completed ones are final. */
export const canEdit = (preorder: StaffPreorder) => canTransition(preorder.status, 'cancelled');
/** Equipment is offered in the event rooms and in Warung Theater's main dining area (Section S). */
export const canAddEquipment = (preorder: StaffPreorder) => equipmentAllowed(preorder.outletId, roomOf(preorder));
/** The same, for the seating chosen in the edit form (user, 27 Nov 2026: staff add equipment to room bookings too). */
export const canChooseEquipment = (outletId: string, roomId: string) => equipmentAllowed(outletId, findRoom(outletId, roomId));
/** A section or tables is only for the main dining area; a room is the whole space (user, 27 Nov 2026). */
export const takesSection = (outletId: string, roomId: string) => findRoom(outletId, roomId)?.kind === 'main';
export function canAdjustTerms(preorder: StaffPreorder) {
  const room = roomOf(preorder);
  return room !== undefined && room.kind !== 'main';
}

const isEquipment = (id: string) => equipmentOptions.some(option => option.id === id);
const extraHourId = 'extra-hour';
/** BE-037: extra hours belong only to an event room with fixed hours (not the main dining area). */
export const takesExtraHours = (room: Room | undefined) => !!room && room.kind !== 'main' && room.hours !== null;
const toRinggit = (sen: number | null) => {
  const value = sen ?? 0;
  return value % 100 ? (value / 100).toFixed(2) : String(value / 100);
};
const toSen = (ringgit: string) => Math.round(Number(ringgit) * 100);

export function draftOf(preorder: StaffPreorder): EditDraft {
  return {
    roomId: preorder.roomId ?? mainDiningOf(preorder.outletId) ?? '', section: preorder.section ?? '', added: [],
    date: preorder.visitDate, time: preorder.arrivalTime.slice(0, 5),
    name: preorder.contactName, phone: phoneDisplay(preorder.contactPhone),
    guests: String(preorder.guestCount),
    quantities: preorder.items.map(line => String(line.quantity)),
    notes: preorder.notes,
    equipment: preorder.extras.map(extra => extra.extraId).filter(isEquipment),
    extraHours: String(preorder.extras.find(extra => extra.extraId === extraHourId)?.quantity ?? 0),
    minSpend: toRinggit(preorder.minSpendSen),
    deposit: toRinggit(preorder.depositSen),
  };
}

/** Errors by the id of the field they belong to. */
export function editErrors(preorder: StaffPreorder, draft: EditDraft) {
  const errors: Record<string, string> = {};

  if (!isDayDate(draft.date)) errors.date = 'Choose a date.';
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.time)) errors.time = 'Choose a time.';
  if (!draft.name.trim()) errors.name = 'Enter the customer’s name.';
  else if (draft.name.trim().length > 120) errors.name = 'Use 120 characters or fewer.';
  if (!normalisePhone(draft.phone)) errors.phone = 'Enter a valid phone number, for example 012-345 6789.';

  const guests = Number(draft.guests);
  if (!/^\d+$/.test(draft.guests) || guests < 1 || guests > maxCount) errors.guests = 'Enter the number of guests.';
  // FE-239 (user, 23 Nov 2026): staff are admins, so no guest minimum or maximum applies here; 9999 only stops typos.

  draft.quantities.forEach((value, index) => {
    if (!/^\d+$/.test(value) || Number(value) > maxQuantity) errors[`quantity-${index}`] = `Enter a whole number from 0 to ${maxQuantity}.`;
  });
  if (draft.quantities.every(value => /^0+$/.test(value)) && !draft.added.length) errors['quantity-0'] = 'Keep at least one item. To drop the whole order, cancel the request.';

  if (!roomsFor(preorder.outletId).some(room => room.id === draft.roomId)) errors.roomId = 'Choose where the group sits.';
  if (draft.section.length > 60) errors.section = 'Use 60 characters or fewer.';
  draft.added.forEach((line, index) => {
    const priced = priceAdded(preorder.outletId, line);
    if (!priced) errors[`added-${index}`] = 'This dish is no longer on the menu. Remove it.';
    else if (priced.evaluated.errors.length) errors[`added-${index}`] = priced.evaluated.errors[0];
    else if (!/^\d+$/.test(line.quantity) || Number(line.quantity) < 1 || Number(line.quantity) > maxQuantity) errors[`added-${index}`] = `Enter a whole number from 1 to ${maxQuantity}.`;
    else if (line.note.length > 200) errors[`added-${index}`] = 'Keep the note to 200 characters.';
  });

  if (draft.notes.length > maxNotesLength) errors.notes = 'Use 2,000 characters or fewer.';

  // FE-236 (user, 23 Nov 2026): follow the package poster, one equipment option per booking.
  if (canChooseEquipment(preorder.outletId, draft.roomId) && (draft.equipment.length > 1 || !draft.equipment.every(isEquipment)))
    errors.equipment = 'Choose one equipment option.';

  if (takesExtraHours(findRoom(preorder.outletId, draft.roomId))
      && (!/^\d+$/.test(draft.extraHours) || Number(draft.extraHours) > maxExtraHours))
    errors.extraHours = `Enter a whole number from 0 to ${maxExtraHours}.`;

  if (canAdjustTerms(preorder)) for (const field of ['minSpend', 'deposit'] as const)
    if (!/^\d{1,6}(\.\d{1,2})?$/.test(draft[field])) errors[field] = 'Enter an amount in ringgit, for example 500 or 500.50.';

  return errors;
}

/** The request as it would be saved, and a line for each change. Call it only when editErrors finds nothing. */
export function previewEdit(preorder: StaffPreorder, draft: EditDraft) {
  const details: string[] = [];

  const visitDate = draft.date;
  if (visitDate !== preorder.visitDate) details.push(`Date: ${shortDate(preorder.visitDate)} to ${shortDate(visitDate)}`);
  const arrivalTime = draft.time;
  if (arrivalTime !== preorder.arrivalTime.slice(0, 5)) details.push(`Arrival: ${formatVisitTime(preorder.arrivalTime)} to ${formatVisitTime(arrivalTime)}`);
  // BACKEND.md 4.3: the log says that contact details changed, never what they are.
  const contactName = draft.name.trim();
  if (contactName !== preorder.contactName) details.push('Customer name changed');
  const contactPhone = normalisePhone(draft.phone) ?? preorder.contactPhone;
  if (contactPhone !== preorder.contactPhone) details.push('Phone number changed');
  // FE-280: seating and section. A new room or area brings its own minimum spend, deposit and rate for the date.
  const room = findRoom(preorder.outletId, draft.roomId) ?? roomOf(preorder);
  const roomChanged = (room?.id ?? null) !== (preorder.roomId ?? mainDiningOf(preorder.outletId) ?? null);
  if (roomChanged) details.push(`Seating: ${preorder.roomName ?? 'Not recorded'} to ${room?.name ?? 'Not recorded'}`);
  const section = takesSection(preorder.outletId, draft.roomId) ? draft.section.trim() || null : null;
  if (section !== (preorder.section ?? null)) details.push(`Section: ${preorder.section || 'Not set'} to ${section || 'Not set'}`);
  // A room's weekday or weekend rate follows the new date; the amounts stay as staff set them.
  const isWeekendRate = room && room.kind !== 'main' ? roomTerms(room, visitDate).weekend : null;

  const guestCount = Number(draft.guests);
  if (guestCount !== preorder.guestCount) details.push(`Guests: ${preorder.guestCount} to ${guestCount}`);

  const items = preorder.items.flatMap((line, index) => {
    const quantity = Number(draft.quantities[index]);
    if (quantity === line.quantity) return [line];
    // CR-05: the same dish can be on several lines, so name the line and its menu choices (never its note).
    const choices = line.selectionSummary.map(choice => choice.trim()).join(', ');
    const name = `Line ${index + 1}, ${line.itemName}${choices ? ` (${choices})` : ''}`;
    details.push(quantity ? `${name}: ${line.quantity} to ${quantity}` : `Removed ${name}: was ${line.quantity}`);
    return quantity ? [{ ...line, quantity, lineTotalSen: quantity * line.unitPriceSen }] : []; // the stored price, never the menu's
  });
  // FE-280: added dishes are priced at today's menu price, with the customer site's own choice rules. The log names
  // the dish and its choices, never the note.
  for (const line of draft.added) {
    const priced = priceAdded(preorder.outletId, line);
    if (!priced) continue;
    const quantity = Number(line.quantity);
    const item: PreorderItem = { itemId: priced.item.id, itemName: priced.item.name, zeoniqCode: priced.item.code ?? null, quantity,
      choices: priced.evaluated.canonical, selectionSummary: priced.evaluated.summary, note: line.note.trim() || null,
      unitPriceSen: priced.unitPriceSen, lineTotalSen: quantity * priced.unitPriceSen };
    items.push(item);
    const choices = priced.evaluated.summary.map(choice => choice.trim()).join(', ');
    details.push(`Added ${quantity} × ${priced.item.name}${choices ? ` (${choices})` : ''} at ${money(priced.unitPriceSen)} each`);
  }

  let extras: PreorderExtra[] = preorder.extras;
  if (!equipmentAllowed(preorder.outletId, room)) {
    // The new seating offers no equipment, so any stored equipment goes.
    extras = preorder.extras.filter(extra => {
      const keep = !isEquipment(extra.extraId);
      if (!keep) details.push(`Removed ${extra.extraName} (not offered in the new seating)`);
      return keep;
    });
  } else {
    const equipment: PreorderExtra[] = [];
    for (const option of equipmentOptions) {
      const stored = preorder.extras.find(extra => extra.extraId === option.id);
      const wanted = draft.equipment.includes(option.id);
      if (wanted) equipment.push(stored ?? { extraId: option.id, extraName: option.name, quantity: 1, unitPriceSen: option.priceSen, lineTotalSen: option.priceSen });
      if (wanted && !stored) details.push(`Added ${option.name} (${money(option.priceSen)})`);
      if (!wanted && stored) details.push(`Removed ${stored.extraName}`);
    }
    extras = [...equipment, ...preorder.extras.filter(extra => !isEquipment(extra.extraId))];
  }

  // BE-037: extra hours. A changed number keeps the stored hourly price; new hours take today's price (as the server).
  const storedHours = preorder.extras.find(extra => extra.extraId === extraHourId);
  const hours = takesExtraHours(room) ? Number(draft.extraHours) : 0;
  if (hours !== (storedHours?.quantity ?? 0)) {
    details.push(`Extra hours: ${storedHours?.quantity ?? 0} to ${hours}`);
    const unitPriceSen = storedHours?.unitPriceSen ?? extraHourSen;
    extras = extras.filter(extra => extra.extraId !== extraHourId);
    if (hours) extras.push({ extraId: extraHourId, extraName: storedHours?.extraName ?? 'Extra hour', quantity: hours, unitPriceSen, lineTotalSen: hours * unitPriceSen });
  }

  let { minSpendSen, depositSen } = preorder;
  // BE-037 review fix: a new date that crosses weekday/weekend in the same room also takes that day's terms, as the
  // server does, so the preview shows what will be saved.
  const weekendChanged = Boolean(room && room.kind !== 'main' && preorder.isWeekendRate !== null
    && roomTerms(room, visitDate).weekend !== preorder.isWeekendRate);
  if ((roomChanged || weekendChanged) && room) {
    const terms = roomTerms(room, visitDate);
    minSpendSen = terms.minSpendSen || null;
    depositSen = terms.depositSen || null;
    if (weekendChanged && !roomChanged) details.push(`${terms.weekend ? 'Weekend' : 'Weekday'} minimum spend and deposit`);
  } else if (canAdjustTerms(preorder)) {
    minSpendSen = toSen(draft.minSpend);
    depositSen = toSen(draft.deposit);
    if (minSpendSen !== preorder.minSpendSen) details.push(`Minimum spend: ${money(preorder.minSpendSen ?? 0)} to ${money(minSpendSen)}`);
    if (depositSen !== preorder.depositSen) details.push(`Deposit: ${money(preorder.depositSen ?? 0)} to ${money(depositSen)}`);
  }

  const notes = draft.notes.trim();
  const notesChanged = notes !== preorder.notes.trim();
  // The log never repeats what the notes say (BACKEND.md 4.3: no notes or contact details in the audit trail).
  if (notesChanged) details.push('Notes changed');

  const subtotalSen = items.reduce((sum, line) => sum + line.lineTotalSen, 0);
  const extrasSen = extras.reduce((sum, extra) => sum + extra.lineTotalSen, 0);
  const { sstSen, serviceChargeSen } = chargesOn(subtotalSen + extrasSen, preorder.outletId);
  const totalSen = subtotalSen + sstSen + serviceChargeSen + extrasSen;
  if (totalSen !== preorder.totalSen) details.push(`Estimated total: ${money(preorder.totalSen)} to ${money(totalSen)}`);

  const next: StaffPreorder = {
    ...preorder, roomId: room?.id ?? null, roomName: room?.name ?? null, section, visitDate, arrivalTime, contactName, contactPhone, isWeekendRate, guestCount, items, extras, minSpendSen, depositSen,
    notes: notesChanged ? notes : preorder.notes,
    subtotalSen, extrasSen, sstSen, serviceChargeSen, totalSen,
  };
  return { next, details };
}

/** Returns a new preorder with the edit and an audit entry, or throws if it is not allowed. */
export function applyEdit(preorder: StaffPreorder, draft: EditDraft, actor: string, at: Date): StaffPreorder {
  if (!canEdit(preorder)) throw new Error(`A ${preorder.status} request cannot be edited.`);
  if (draft.quantities.length !== preorder.items.length) throw new Error('The order has changed. Open the editor again.');
  const error = Object.values(editErrors(preorder, draft))[0];
  if (error) throw new Error(error);
  const { next, details } = previewEdit(preorder, draft);
  if (!details.length) throw new Error('Nothing has been changed.');
  return { ...next, changes: [...preorder.changes, { at: at.toISOString(), actor, action: 'edited', details }] };
}


/** What the staff site sends to api.staff_edit_preorder: the whole edited booking, with no prices (the server works
 * them out from the database). Returns a plain reason instead when the edit includes something the server cannot
 * save yet. Call it only when editErrors finds nothing. */
export function editChanges(preorder: StaffPreorder, draft: EditDraft): { changes: Record<string, unknown> } | { refusal: string } {
  const original = draftOf(preorder);
  // BE-037: the seating and extra hours are saved; a new room's terms come from the server. Typed room terms are not
  // saved yet (the server sets them from the room and the date).
  if (draft.roomId === original.roomId && canAdjustTerms(preorder) && (draft.minSpend !== original.minSpend || draft.deposit !== original.deposit))
    return { refusal: 'Room minimum spend and deposit cannot be changed yet. Put them back.' };
  if (preorder.version === undefined || preorder.items.some(line => line.lineId === undefined)) return { refusal: 'The order has changed. Reload the page.' };
  const room = findRoom(preorder.outletId, draft.roomId);
  return { changes: {
    version: preorder.version,
    visit_date: draft.date, arrival_time: draft.time, guest_count: Number(draft.guests),
    contact_name: draft.name.trim(), contact_phone: normalisePhone(draft.phone) ?? draft.phone,
    notes: draft.notes, seating_section: takesSection(preorder.outletId, draft.roomId) ? draft.section.trim() || null : null,
    // A main dining booking is stored with no room (BE-021).
    room_slug: room && room.kind !== 'main' ? room.id : null,
    lines: preorder.items.map((line, index) => ({ line_id: line.lineId, quantity: Number(draft.quantities[index]) })),
    added: draft.added.map(line => ({
      menu_item_slug: line.itemId, quantity: Number(line.quantity),
      choices: priceAdded(preorder.outletId, line)?.evaluated.canonical ?? line.choices, note: line.note.trim() || null })),
    equipment_slug: canChooseEquipment(preorder.outletId, draft.roomId) ? draft.equipment[0] ?? null : null,
    extra_hours: takesExtraHours(room) ? Number(draft.extraHours) : 0,
  } };
}
