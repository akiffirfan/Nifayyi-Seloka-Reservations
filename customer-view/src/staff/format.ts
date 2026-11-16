// Display helpers shared by the staff screens.
import { nifayyiSite } from '../nifayyi-site.ts';
import { formatPhoneComplete } from '../phone.ts';
import type { OrderType } from '../visit.ts';

export const outlets = nifayyiSite.outlets.map(outlet => ({ id: outlet.id, name: outlet.name }));
export const outletName = (id: string) => outlets.find(outlet => outlet.id === id)?.name ?? id;
export const orderTypeLabel = (type: OrderType) => type === 'dine-in' ? 'Dine-in' : 'Takeaway';
export const phoneDisplay = formatPhoneComplete;

/** "Thu, 20 Nov 2026" for a YYYY-MM-DD visit date (a calendar date, so formatted in UTC). */
export function shortDate(date: string) {
  return new Intl.DateTimeFormat('en-MY', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
}
/** "16 Nov, 9:07 AM" for a stored timestamp, shown in Malaysia time. */
export function receivedTime(iso: string) {
  return new Intl.DateTimeFormat('en-MY', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kuala_Lumpur' }).format(new Date(iso));
}
/** Adds hours to an HH:MM time and formats it as 12-hour text (may pass midnight). */
export function endTime(time: string, hours: number) {
  const minutes = (Number(time.slice(0, 2)) * 60 + Number(time.slice(3)) + hours * 60) % (24 * 60);
  const hour = Math.floor(minutes / 60);
  return `${hour % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${hour >= 12 ? 'PM' : 'AM'}`;
}
