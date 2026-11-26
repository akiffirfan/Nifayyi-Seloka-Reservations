import { AsYouType, parsePhoneNumberFromString } from 'libphonenumber-js/max';

function parse(value: string) {
  if (!/^[+\d\s().-]+$/.test(value.trim())) return;
  return parsePhoneNumberFromString(value.trim(), { defaultCountry: 'MY', extract: false });
}

// Google's number list (inside libphonenumber-js) misses some real Malaysian mobile ranges,
// such as 0151, 0153, 0154, 0156 and 0158, so any Malaysian number shaped like a mobile number
// (01 then 8 or 9 more digits, e.g. 012-345 6789 or 015-6342 9736) is accepted as well.
function isMalaysianMobileShape(number: NonNullable<ReturnType<typeof parse>>) {
  return number.countryCallingCode === '60' && /^1\d{8,9}$/.test(number.nationalNumber);
}

// Malaysian mobile layout, the way people write it: 011 and 015 numbers have 11 digits and are
// written 3-4-4 (011-1234 5678, 015-1291 3719); the other 01x numbers have 10 and are written
// 3-3-4 (012-345 6789). Works on partly typed numbers too, so the box lays out as you type.
function layoutMalaysianMobile(local: string) {
  const long = /^01[15]/.test(local);
  const middle = long ? 4 : 3;
  const head = local.slice(0, 3);
  const mid = local.slice(3, 3 + middle);
  const tail = local.slice(3 + middle);
  return head + (mid ? `-${mid}` : '') + (tail ? ` ${tail}` : '');
}

export function normalisePhone(value: string): string | null {
  const number = parse(value);
  if (!number || number.ext) return null;
  return number.isValid() || isMalaysianMobileShape(number) ? number.number : null;
}
export function formatPhoneInput(value: string): string {
  // A local mobile number being typed (only digits, spaces and dashes, starting 01) gets our layout;
  // everything else, such as landlines and +country numbers, keeps the library's layout.
  const digits = value.replace(/[\s-]/g, '');
  if (/^01\d{0,9}$/.test(digits)) return layoutMalaysianMobile(digits);
  return new AsYouType('MY').input(value);
}
export function formatPhoneComplete(value: string): string {
  const number = parse(value);
  if (!number || !(number.isValid() || isMalaysianMobileShape(number))) return value;
  // Malaysian numbers stay in the familiar local form (012-345 6789); others keep +country code.
  if (number.countryCallingCode === '60') {
    const local = `0${number.nationalNumber}`;
    return /^01\d{8,9}$/.test(local) ? layoutMalaysianMobile(local) : number.formatNational();
  }
  return number.formatInternational();
}
