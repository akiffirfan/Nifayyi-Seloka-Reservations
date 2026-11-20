import test from 'node:test';
import assert from 'node:assert/strict';
import { nifayyiSite } from '../src/nifayyi-site.ts';
import { validateVisit } from '../src/visit.ts';
import { getOutletIdentity } from '../src/site.ts';
import { existsSync } from 'node:fs';

test('Nifayyi accepts both supported outlets and rejects unknown submissions', () => {
  const now = new Date('2026-11-04T00:00:00Z');
  for (const site of [nifayyiSite]) {
    const ids = site.outlets.map((outlet) => outlet.id);
    assert.equal(ids.length, 2);
    for (const outlet of site.outlets) assert.deepEqual(validateVisit({ outlet: outlet.id, room: outlet.id === 'warung-theater' ? 'theater-private-room' : 'kafe-main-dining', date: '2026-11-07', time: '12:00', guests: '20' }, ids, now), {});
    for (const outletId of ['unknown', 'unsupported-outlet']) assert.ok(validateVisit({ outlet: outletId, date: '2026-11-05', time: '12:00', guests: '20' }, ids, now).outlet);
  }
});

test('Warung Theater changes the outlet scene without inheriting the Fair Park photo', () => {
  const fairPark = getOutletIdentity(nifayyiSite, 'nifayyi-warung');
  const theater = getOutletIdentity(nifayyiSite, 'warung-theater');
  assert.equal(theater.appearance, 'theater');
  assert.notEqual(theater.image, fairPark.image);
  assert.match(theater.caption, /Warung Theater/);
  assert.match(theater.heading, /Warung Theater/);
  assert.equal(getOutletIdentity(nifayyiSite, 'nifayyi-warung').appearance, 'nifayyi');
});

test('unknown outlet IDs fall back to the Nifayyi identity', () => {
  for (const site of [nifayyiSite]) {
    for (const id of ['unknown', 'unsupported-outlet']) {
      const identity = getOutletIdentity(site, id);
      assert.equal(identity.appearance, site.id);
      assert.equal(identity.image, site.image);
      assert.equal(identity.heading, site.heading);
    }
  }
});

test('each website has its scene and all outlet image assets in its own public directory', () => {
  for (const site of [nifayyiSite]) {
    for (const id of ['', ...site.outlets.map((outlet) => outlet.id)]) {
      const identity = getOutletIdentity(site, id);
      assert.ok(existsSync(new URL(`../assets/${site.id}${identity.image}`, import.meta.url)), `${site.id}: ${identity.image}`);
    }
  }
});
