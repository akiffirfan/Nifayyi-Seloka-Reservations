import { AsYouType, parsePhoneNumberFromString } from 'libphonenumber-js/max';

function parse(value: string) {
  if (!/^[+\d\s().-]+$/.test(value.trim())) return;
  return parsePhoneNumberFromString(value.trim(), { defaultCountry: 'MY', extract: false });
}

// Google's number list (inside libphonenumber-js) misses some real Malaysian mobile ranges,
// such as 0153, 0154, 0156 and 0158, so any Malaysian number shaped like a mobile number
// (01 then 8 or 9 more digits, e.g. 012-345 6789 or 0156-342 9736) is accepted as well.
function isMalaysianMobileShape(number: NonNullable<ReturnType<typeof parse>>) {
  return number.countryCallingCode === '60' && /^1\d{8,9}$/.test(number.nationalNumber);
}

export function normalisePhone(value: string): string | null {
  const number = parse(value);
  if (!number || number.ext) return null;
  return number.isValid() || isMalaysianMobileShape(number) ? number.number : null;
}
export function formatPhoneInput(value: string): string {
  return new AsYouType('MY').input(value);
}
export function formatPhoneComplete(value: string): string {
  const number = parse(value);
  if (!number || !(number.isValid() || isMalaysianMobileShape(number))) return value;
  // Malaysian numbers stay in the familiar local form (012-345 6789); others keep +country code.
  if (number.countryCallingCode === '60') {
    if (number.isValid()) return number.formatNational();
    // The library cannot lay out the ranges it does not know, so those are spaced here: 0156-342 9736.
    const local = `0${number.nationalNumber}`;
    return `${local.slice(0, local.length - 7)}-${local.slice(-7, -4)} ${local.slice(-4)}`;
  }
  return number.formatInternational();
}
