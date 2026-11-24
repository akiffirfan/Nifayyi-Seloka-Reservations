// Parity between the database seed and the website's menu (QA-023-I2).
//
// The other repricing tests build the "database" snapshot from the frontend's own data, so their
// totals are equal by construction. This test builds the snapshot from the SEED instead
// (supabase/seeds/nifayyi.sql, the rows private.pricing_snapshot reads after an import), and checks
// that (1) every orderable dish has the same price and option groups in both, and (2) real baskets
// made by the frontend's own code are repriced by the Edge Function to the frontend's total.
// A later menu import or website change that drifts from the other side fails here.
//
// Needs read access to the seed only:
//   deno test --allow-read=supabase/seeds --config supabase/functions/submit-preorder-nifayyi/deno.json supabase/functions/tests/
import assert from 'node:assert/strict';
import { prepareRequest } from '@frontend/request.ts';
import { changeQuantity } from '@frontend/menu.ts';
import type { MenuItem } from '@frontend/menu.ts';
import { getMenu } from '@frontend/nifayyi-menu.ts';
import { evaluateChoices, initialChoices, setOption } from '@frontend/options.ts';
import type { Choices, OptionGroup } from '@frontend/options.ts';
import { reprice } from '../../_shared/submit-preorder/reprice.ts';
import type { Snapshot } from '../../_shared/submit-preorder/reprice.ts';
import { validateRequest } from '../../_shared/submit-preorder/validate.ts';
import { CONTACT, NOW } from './fixtures.ts';

const OUTLETS = ['nifayyi-warung', 'warung-theater'];
const rates = { sstRateBp: 600, serviceChargeRateBp: 600 };

interface SeedRow {
  outlet: string; slug: string; code: string | null; name: string;
  priceSen: number | null; groups: OptionGroup[]; available: boolean; verified: boolean;
}

/** Reads one SQL value at `at`: 'text' (quotes doubled), null, true/false or a number, each with
 *  an optional ::type cast. Only the literal forms the generator writes are accepted. */
function readValue(text: string, at: number): { value: string | number | boolean | null; next: number } {
  let value: string | number | boolean | null;
  let i = at;
  if (text[i] === "'") {
    let out = '';
    i++;
    for (;;) {
      if (i >= text.length) throw new Error('unterminated string in seed row');
      if (text[i] === "'") {
        if (text[i + 1] === "'") { out += "'"; i += 2; continue; }
        i++;
        break;
      }
      out += text[i++];
    }
    value = out;
  } else {
    const match = /^(null|true|false|-?\d+)/.exec(text.slice(i));
    if (!match) throw new Error(`unexpected token in seed row at ${i}`);
    value = match[1] === 'null' ? null : match[1] === 'true' ? true : match[1] === 'false' ? false : Number(match[1]);
    i += match[1].length;
  }
  const cast = /^::[a-z]+/.exec(text.slice(i));
  if (cast) i += cast[0].length;
  return { value, next: i };
}

async function readSeed(): Promise<SeedRow[]> {
  const sql = await Deno.readTextFile(new URL('../../../seeds/nifayyi.sql', import.meta.url));
  const start = sql.indexOf('insert into nifayyi_menu_import');
  assert.ok(start >= 0, 'seed has the menu import block');
  const rows: SeedRow[] = [];
  for (const line of sql.slice(start).split('\n').slice(2)) {
    const row = line.trim();
    if (!row.startsWith('(')) break; // end of the VALUES list
    const values: (string | number | boolean | null)[] = [];
    let i = 1;
    while (row[i] !== ')') {
      const read = readValue(row, i);
      values.push(read.value);
      i = read.next;
      if (row.startsWith(', ', i)) i += 2;
    }
    assert.equal(values.length, 10, `seed row has 10 values: ${values[1]}`);
    const [outlet, slug, code, name, , , priceSen, groups, available, verified] = values;
    rows.push({
      outlet: outlet as string, slug: slug as string, code: code as string | null, name: name as string,
      priceSen: priceSen as number | null, groups: JSON.parse(groups as string), available: available as boolean, verified: verified as boolean,
    });
  }
  return rows;
}

/** What private.pricing_snapshot returns for an outlet: only available, verified, priced dishes. */
function snapshotFromSeed(rows: SeedRow[], outlet: string): Snapshot {
  return {
    outlet: { slug: outlet, name: outlet, price_version: 1, is_room_required: false },
    room: null,
    extras: [],
    items: rows.filter(row => row.outlet === outlet && row.available && row.verified && row.priceSen !== null)
      .map(row => ({ slug: row.slug, name: row.name, zeoniq_code: row.code, price_sen: row.priceSen!, option_groups: row.groups })),
  };
}

/** Default choices, plus every top-level option set to 1 and to its maximum when the frontend allows it. */
function choiceSets(item: MenuItem): Choices[] {
  const base = initialChoices(item.groups, '', true);
  const sets: Choices[] = [base];
  item.groups.forEach((group, gi) => group.options.forEach((option, oi) => {
    for (const quantity of new Set([1, option.maximum || 1])) {
      const next = setOption(item.groups, base, '', gi, oi, quantity);
      if (next !== base && !evaluateChoices(item.groups, next).errors.length) sets.push(next);
    }
  }));
  return sets;
}

Deno.test('seed parity: every orderable dish has the same price and option groups in the seed and the website', async () => {
  const rows = await readSeed();
  for (const outlet of OUTLETS) {
    const seeded = new Map(rows.filter(row => row.outlet === outlet).map(row => [row.slug, row]));
    const orderable = getMenu(outlet).filter(item => item.verified && item.priceSen !== null);
    assert.ok(orderable.length > 0, outlet);
    for (const item of orderable) {
      const row = seeded.get(item.id);
      assert.ok(row, `${item.id} is in the seed`);
      assert.ok(row.available && row.verified, `${item.id} is orderable in the seed`);
      assert.equal(row.priceSen, item.priceSen, `${item.id} price`);
      assert.deepEqual(row.groups, item.groups, `${item.id} option groups`);
    }
    // And the other way (QA-024-I4): every dish the seed makes orderable is an orderable website dish,
    // so the database never sells a dish the website does not offer.
    const orderableIds = new Set(orderable.map(item => item.id));
    for (const row of seeded.values()) {
      if (row.available && row.verified && row.priceSen !== null) assert.ok(orderableIds.has(row.slug), `${row.slug} is orderable on the website`);
    }
  }
});

Deno.test('seed parity: frontend baskets are repriced against the seed to the frontend total', async () => {
  const rows = await readSeed();
  let baskets = 0;
  for (const outlet of OUTLETS) {
    const snapshot = snapshotFromSeed(rows, outlet);
    const menu = getMenu(outlet);
    for (const item of menu.filter(dish => dish.verified && dish.priceSen !== null)) {
      for (const choices of choiceSets(item)) {
        if (evaluateChoices(item.groups, choices).errors.length) continue; // the frontend would not let it into the basket
        const basket = changeQuantity({}, item, 2, choices, 'Test item note');
        const payload = prepareRequest(
          // Every outlet needs a room card in the frontend (FE-218); the room only adds terms, not dish prices.
          { outlet, room: outlet === 'warung-theater' ? 'theater-private-room' : 'kafe-main-dining', date: '2026-11-10', time: '19:30', guests: '20' },
          [outlet], menu, basket, CONTACT, NOW,
        );
        const checked = validateRequest(payload, NOW);
        assert.ok(checked.ok, `${item.id} ${JSON.stringify(choices)} passes validation: ${checked.ok ? '' : JSON.stringify(checked.fields)}`);
        if (!checked.ok) continue;
        const priced = reprice(checked.value.items, snapshot, rates);
        assert.ok(priced.ok, `${item.id} ${JSON.stringify(choices)} reprices: ${priced.ok ? '' : JSON.stringify(priced.fields)}`);
        if (!priced.ok) continue;
        assert.equal(priced.value.totalSen, payload.totalSen, `${item.id} ${JSON.stringify(choices)} total`);
        baskets++;
      }
    }
  }
  assert.ok(baskets > 300, `enough baskets checked (${baskets})`);
});
