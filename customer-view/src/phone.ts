import { AsYouType, parsePhoneNumberFromString } from 'libphonenumber-js/max';

function parse(value: string) {
  if (!/^[+\d\s().-]+$/.test(value.trim())) return;
  return parsePhoneNumberFromString(value.trim(), { defaultCountry: 'MY', extract: false });
}
export function normalisePhone(value: string): string | null {
  const number = parse(value);
  return number?.isValid() && !number.ext ? number.number : null;
}
export function formatPhoneInput(value: string): string {
  return new AsYouType('MY').input(value);
}
export function formatPhoneComplete(value: string): string {
  const number = parse(value);
  return number?.isValid() ? number.formatInternational() : value;
}
