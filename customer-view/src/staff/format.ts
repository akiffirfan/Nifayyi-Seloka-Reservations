// Display helpers shared by the staff screens.
import { nifayyiSite } from '../nifayyi-site.ts';
import { formatPhoneComplete } from '../phone.ts';
import { kualaLumpurNow } from '../visit.ts';

export const outlets = nifayyiSite.outlets.map(outlet => ({ id: outlet.id, name: outlet.name, shortName: outlet.shortName ?? outlet.name }));
export const outletName = (id: string) => outlets.find(outlet => outlet.id === id)?.name ?? id;

/** FE-273 (user, 24 Nov 2026): username and password sign-in. A staff account belongs to one outlet and opens it
 *  directly; the admin account (outletId null) sees both outlets and switches between them.
 *  PROTOTYPE ONLY: these demo logins live in the page's code, so anyone can read them and they protect nothing.
 *  Real accounts and passwords come with staff sign-in on the server (BACKEND.md step 2, S15); never put a real
 *  password here. */
export type StaffAccount = { username: string; name: string; outletId: string | null };
const demoLogins: (StaffAccount & { password: string })[] = [
  { username: 'cathay', password: 'cathay123', name: 'Cathay staff', outletId: 'warung-theater' },
  { username: 'fairpark', password: 'fairpark123', name: 'Fair Park staff', outletId: 'nifayyi-warung' },
  { username: 'admin', password: 'admin123', name: 'Admin', outletId: null },
];
/** The account for this username and password, or null. The username ignores case and outer spaces. */
export function signInWith(username: string, password: string): StaffAccount | null {
  const found = demoLogins.find(login => login.username === username.trim().toLowerCase() && login.password === password);
  return found ? { username: found.username, name: found.name, outletId: found.outletId } : null;
}
export const phoneDisplay = formatPhoneComplete;
/** "1 guest", "18 guests". */
export const count = (value: number, word: string) => `${value} ${word}${value === 1 ? '' : 's'}`;

/** "Thu, 20 Nov 2026" for a YYYY-MM-DD visit date (a calendar date, so formatted in UTC). */
export function shortDate(date: string) {
  return new Intl.DateTimeFormat('en-MY', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
}
/** FE-279: "Fri, 27 Nov" on screens, with the year only when it is not this year (Malaysia time). The activity log
 *  keeps shortDate's full date. */
export function dayLabel(date: string, thisYear = kualaLumpurNow().date.slice(0, 4)) {
  if (date.slice(0, 4) !== thisYear) return shortDate(date);
  return new Intl.DateTimeFormat('en-MY', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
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
