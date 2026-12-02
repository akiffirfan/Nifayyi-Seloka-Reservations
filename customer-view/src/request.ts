import { basketLines } from './menu.ts';
import type { Basket, MenuItem } from './menu.ts';
import { chargesOn, validateVisit } from './visit.ts';
import type { Visit } from './visit.ts';
import { normalisePhone } from './phone.ts';
import { allowedExtras, extraLines, findRoom, noExtras, roomTerms } from './rooms.ts';
import type { Extras } from './rooms.ts';

export type Contact = { name: string; phone: string; notes: string };
export type ContactErrors = Partial<Record<keyof Contact, string>>;
export function validateContact(contact: Contact): ContactErrors {
  const errors: ContactErrors = {};
  if (!contact.name.trim()) errors.name = 'Enter your name.';
  else if (contact.name.trim().length > 120) errors.name = 'Use 120 characters or fewer.';
  if (!normalisePhone(contact.phone)) errors.phone = 'Enter a valid phone number, e.g. 012-345 6789.';
  if (contact.notes.length > 2000) errors.notes = 'Use 2,000 characters or fewer.';
  return errors;
}

export function prepareRequest(visit: Visit, outletIds: readonly string[], menu: MenuItem[], basket: Basket, contact: Contact, now = new Date(), extras: Extras = noExtras) {
  if (Object.keys(validateVisit(visit, outletIds, now)).length) throw new Error('Your visit details need updating. Please edit them before submitting.');
  if (Object.keys(validateContact(contact)).length) throw new Error('Check your contact details.');
  const lines = basketLines(menu, basket);
  if (lines.length !== Object.keys(basket).length) throw new Error('Some preorder items need updating. Please edit your preorder.');
  const subtotalSen = lines.reduce((sum, line) => sum + line.totalSen, 0);
  const room = findRoom(visit.outlet, visit.room);
  const extrasPriced = room ? extraLines(allowedExtras(room, extras)) : []; // extras belong to a room booking, and only those it allows
  const extrasSen = extrasPriced.reduce((sum, line) => sum + line.totalSen, 0);
  const { sstSen, serviceChargeSen } = chargesOn(subtotalSen + extrasSen, visit.outlet);
  const totalSen = subtotalSen + sstSen + serviceChargeSen + extrasSen;
  if (!Number.isSafeInteger(subtotalSen) || !Number.isSafeInteger(totalSen)) throw new Error('Your preorder total needs updating. Please edit your preorder.');
  return {
    outletId: visit.outlet,
    room: room ? { id: room.id, name: room.name, ...roomTerms(room, visit.date) } : null,
    visit: { date: visit.date, time: visit.time, guests: Number(visit.guests), timeZone: 'Asia/Kuala_Lumpur' },
    contact: { name: contact.name.trim(), phone: normalisePhone(contact.phone)! }, notes: contact.notes.trim(),
    items: lines.map(line => ({ itemId: line.item.id, name: line.item.name, quantity: line.quantity, choices: line.choices, selectionSummary: line.summary, ...(line.note ? { note: line.note } : {}), unitPriceSen: line.unitPriceSen, totalSen: line.totalSen })),
    extras: extrasPriced,
    currency: 'MYR', subtotalSen, sstSen, serviceChargeSen, extrasSen, totalSen,
  };
}

export async function sendRequest(endpoint: string, payload: ReturnType<typeof prepareRequest>, idempotencyKey: string): Promise<string> {
  if (!endpoint) throw new Error('Online requests are not available yet. Nothing has been sent.');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey }, body: JSON.stringify(payload), signal: controller.signal });
    // FE-346 (user, 2 Dec 2026): the server refuses a room booking below its minimum spend
    if (response.status === 422) {
      const refusal = await response.json().catch(() => null);
      if (refusal?.fields?.some((field: { code?: string }) => field?.code === 'below_min_spend')) throw new Error('Your dishes are below this room’s minimum spend. Add dishes, then submit again.');
    }
    if (!response.ok) throw new Error('We couldn’t submit your request. Your details are still here. Please try again.');
    let result;
    try { result = await response.json(); } catch { throw new Error('We couldn’t verify receipt of your request. Please contact the restaurant before trying again.'); }
    if (typeof result?.reference !== 'string' || !result.reference.trim()) throw new Error('We couldn’t verify receipt of your request. Please contact the restaurant before trying again.');
    return result.reference.trim();
  } catch (error) {
    if (error instanceof Error && (error.name === 'AbortError' || error instanceof TypeError)) throw new Error('We couldn’t verify whether your request arrived. Your details are still here. Please try again using this same form.');
    throw error;
  } finally { clearTimeout(timeout); }
}
