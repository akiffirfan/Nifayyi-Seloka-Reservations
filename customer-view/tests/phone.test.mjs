import test from 'node:test';
import assert from 'node:assert/strict';
import { normalisePhone, formatPhoneComplete, formatPhoneInput } from '../src/phone.ts';

test('Malaysian national and international numbers serialize identically', () => {
  for (const value of ['0123456789', '012-345 6789', '+60 12 345 6789']) assert.equal(normalisePhone(value), '+60123456789');
  assert.equal(formatPhoneComplete('0123456789'), '012-345 6789');
  assert.equal(normalisePhone('01112345678'), '+601112345678');
});
test('Malaysian mobile ranges missing from the library (0153, 0154, 0156, 0158) are accepted', () => {
  for (const value of ['0156-342 9736', '01563429736', '+60 156-342 9736']) assert.equal(normalisePhone(value), '+601563429736');
  // Layout as people write it: 011/015 numbers 3-4-4, other 01x numbers 3-3-4, also while typing.
  assert.equal(formatPhoneComplete('01563429736'), '015-6342 9736');
  assert.equal(formatPhoneComplete('+60 151-291 3719'), '015-1291 3719');
  assert.equal(formatPhoneComplete('01112345678'), '011-1234 5678');
  assert.equal(formatPhoneComplete('0123456789'), '012-345 6789');
  for (const [typed, shown] of [['01512913719', '015-1291 3719'], ['0151291', '015-1291'], ['0151', '015-1'], ['0123456789', '012-345 6789'], ['012345', '012-345'], ['01112345678', '011-1234 5678'], ['015-1291 3719', '015-1291 3719']]) {
    assert.equal(formatPhoneInput(typed), shown, typed);
  }
  for (const value of ['0153-123 4567', '0154-123 4567', '0158-123 4567']) assert.ok(normalisePhone(value), value);
  // Only the mobile shape is widened: too short, too long and non-mobile shapes still fail.
  for (const value of ['0156-342 97', '0156-342 97361', '0012345678']) assert.equal(normalisePhone(value), null, value);
});
test('international guests are supported and malformed numbers rejected', () => {
  assert.equal(normalisePhone('+44 20 7946 0018'), '+442079460018');
  for (const value of ['', '0000000000', '123', '++60123456789', 'call +60123456789', '+60 12 345 6789 ext 1']) assert.equal(normalisePhone(value), null);
});
