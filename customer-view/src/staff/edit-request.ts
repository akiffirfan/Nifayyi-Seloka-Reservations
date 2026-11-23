// FE-228, FE-230, FE-232: staff edits to a request. No React, so tests can import it directly.
// The rules come from PRODUCT.md: lines keep their original prices (16 Nov 2026), staff add equipment
// for Warung Theater's main dining area (20 Nov 2026) and may adjust an event room's minimum spend and deposit.
// Adding or swapping dishes is not here: the price of an added dish is still an open question (BACKEND.md Q6).
import { money } from '../menu.ts';
import { avOptions, findRoom } from '../rooms.ts';
import { chargesOn } from '../visit.ts';
import { canTransition } from './staff-logic.ts';
import type { PreorderExtra, StaffPreorder } from './staff-logic.ts';

export const equipmentOptions = avOptions.filter(option => option.id !== 'none');
export const maxCount = 9999; // technical limit only (BACKEND.md guest cap), not a restaurant rule
export const maxNotesLength = 2000; // same as the customer form

/** What staff type. Kept as text until checked, so an empty field is not read as zero. */
export type EditDraft = {
  guests: string;
  /** One per order line, in the same order. 0 removes the line. */
  quantities: string[];
  notes: string;
  equipment: string[];
  minSpend: string; // ringgit
  deposit: string; // ringgit
};

const roomOf = (preorder: StaffPreorder) => preorder.roomId ? findRoom(preorder.outletId, preorder.roomId) : undefined;

/** Pending and confirmed requests can be edited; cancelled and completed ones are final. */
export const canEdit = (preorder: StaffPreorder) => canTransition(preorder.status, 'cancelled');
/** Only Warung Theater has equipment (Section S). The section itself is not recorded (user's supervisor, 20 Nov 2026). */
export const canAddEquipment = (preorder: StaffPreorder) =>
  preorder.outletId === 'warung-theater' && roomOf(preorder)?.kind === 'main';
export function canAdjustTerms(preorder: StaffPreorder) {
  const room = roomOf(preorder);
  return room !== undefined && room.kind !== 'main';
}

const isEquipment = (id: string) => equipmentOptions.some(option => option.id === id);
const toRinggit = (sen: number | null) => {
  const value = sen ?? 0;
  return value % 100 ? (value / 100).toFixed(2) : String(value / 100);
};
const toSen = (ringgit: string) => Math.round(Number(ringgit) * 100);

export function draftOf(preorder: StaffPreorder): EditDraft {
  return {
    guests: String(preorder.guestCount),
    quantities: preorder.items.map(line => String(line.quantity)),
    notes: preorder.notes,
    equipment: preorder.extras.map(extra => extra.extraId).filter(isEquipment),
    minSpend: toRinggit(preorder.minSpendSen),
    deposit: toRinggit(preorder.depositSen),
  };
}

/** Errors by the id of the field they belong to. */
export function editErrors(preorder: StaffPreorder, draft: EditDraft) {
  const errors: Record<string, string> = {};

  const guests = Number(draft.guests);
  if (!/^\d+$/.test(draft.guests) || guests < 1 || guests > maxCount) errors.guests = `Enter a whole number from 1 to ${maxCount}.`;
  // FE-239 (user, 23 Nov 2026): staff are admins, so no guest minimum or maximum applies here; 9999 only stops typos.

  draft.quantities.forEach((value, index) => {
    if (!/^\d+$/.test(value) || Number(value) > maxCount) errors[`quantity-${index}`] = `Enter a whole number from 0 to ${maxCount}.`;
  });
  if (draft.quantities.every(value => /^0+$/.test(value))) errors['quantity-0'] = 'Keep at least one item. To drop the whole order, cancel the request.';

  if (draft.notes.length > maxNotesLength) errors.notes = 'Use 2,000 characters or fewer.';

  // FE-236 (user, 23 Nov 2026): follow the package poster, one equipment option per booking.
  if (canAddEquipment(preorder) && (draft.equipment.length > 1 || !draft.equipment.every(isEquipment)))
    errors.equipment = 'Choose one equipment option.';

  if (canAdjustTerms(preorder)) for (const field of ['minSpend', 'deposit'] as const)
    if (!/^\d{1,6}(\.\d{1,2})?$/.test(draft[field])) errors[field] = 'Enter an amount in ringgit, for example 500 or 500.50.';

  return errors;
}

/** The request as it would be saved, and a line for each change. Call it only when editErrors finds nothing. */
export function previewEdit(preorder: StaffPreorder, draft: EditDraft) {
  const details: string[] = [];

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

  let extras: PreorderExtra[] = preorder.extras;
  if (canAddEquipment(preorder)) {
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

  let { minSpendSen, depositSen } = preorder;
  if (canAdjustTerms(preorder)) {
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
  const { sstSen, serviceChargeSen } = chargesOn(subtotalSen + extrasSen);
  const totalSen = subtotalSen + sstSen + serviceChargeSen + extrasSen;
  if (totalSen !== preorder.totalSen) details.push(`Estimated total: ${money(preorder.totalSen)} to ${money(totalSen)}`);

  const next: StaffPreorder = {
    ...preorder, guestCount, items, extras, minSpendSen, depositSen,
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
