import test from 'node:test';
import assert from 'node:assert/strict';
import { normalisePhone, formatPhoneComplete } from '../src/phone.ts';

test('Malaysian national and international numbers serialize identically', () => {
  for (const value of ['0123456789', '012-345 6789', '+60 12 345 6789']) assert.equal(normalisePhone(value), '+60123456789');
  assert.equal(formatPhoneComplete('0123456789'), '+60 12 345 6789');
  assert.equal(normalisePhone('01112345678'), '+601112345678');
});
test('international guests are supported and malformed numbers rejected', () => {
  assert.equal(normalisePhone('+44 20 7946 0018'), '+442079460018');
  for (const value of ['', '0000000000', '123', '++60123456789', 'call +60123456789', '+60 12 345 6789 ext 1']) assert.equal(normalisePhone(value), null);
});
