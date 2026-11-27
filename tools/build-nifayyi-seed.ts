// BACKEND.md step 1b (BE-012, fixes BE-013): builds the Nifayyi seed SQL from the website's own data, so the
// database and the site always come from one source.
//
//   node --experimental-strip-types tools/build-nifayyi-seed.ts            write the seed and its test
//   node --experimental-strip-types tools/build-nifayyi-seed.ts --dry-run  compare with the LOCAL database
//
// Outputs (Nifayyi only; Seloka has its own data folder and is never read here, BACKEND.md 2.4):
//   supabase/seeds/nifayyi.sql                 outlets, rooms, extras and the menu, in one transaction
//   supabase/tests/database/04_seed_test.sql   pgTAP checks whose expected values come from the same data
//
// Reference rows (outlets, rooms, extras) are only ADDED when missing; a re-import never changes them, so a
// closed outlet stays closed and a room value changed by reviewed SQL is kept (QA-019-L2). Dishes are upserted.
//
// The dry run sends two read-only queries to the local stack (`supabase db query --local`) and prints: dishes
// new / changed / missing per outlet, reference rows that differ from the website data, and repeated Zeoniq
// codes whose listings differ ("needs approver check", QA-019-L1). Approvers (Ms Azreen and Mr Jon, BACKEND.md
// 4.4) read that report before the user applies the seed file to a hosted project.

import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getMenu } from '../customer-view/src/nifayyi-menu.ts';
import { MENU_AS_OF } from '../customer-view/src/menu.ts';
import type { MenuItem } from '../customer-view/src/menu.ts';
import { avOptions, extraHourSen, maxExtraHours, rooms } from '../customer-view/src/rooms.ts';
import { minGroupSize } from '../customer-view/src/visit.ts';
import { nifayyiSite } from '../customer-view/src/nifayyi-site.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const BRAND = 'nifayyi';

// ---------- SQL literals (QA-019-L3) ----------
// text(): a standard '...' literal; only the quote is doubled. It is exact ONLY with
// standard_conforming_strings on, so the seed and test files set it on themselves right after `begin`.
// escapedText(): an E'...' literal that doubles backslashes and quotes. It means the same under either
// setting, so it is used in the dry-run query, which cannot set anything first (one statement only).
// NUL cannot be stored in text, so both refuse it.
function text(value: string): string {
  if (value.includes('\0')) throw new Error('NUL character in a value');
  return `'${value.replaceAll("'", "''")}'`;
}
function escapedText(value: string): string {
  if (value.includes('\0')) throw new Error('NUL character in a value');
  return `E'${value.replaceAll('\\', '\\\\').replaceAll("'", "''")}'`;
}
type Quote = (value: string) => string;
const int = (value: number | null) => {
  if (value === null) return 'null';
  if (!Number.isSafeInteger(value)) throw new Error(`not an integer: ${value}`);
  return String(value);
};
const bool = (value: boolean) => (value ? 'true' : 'false');

// Self-check: decode both literal forms the way Postgres does and require an exact round trip.
const HOSTILE = [
  `Mak's "special"`,
  'trailing backslash\\',
  "ends with backslash then quote\\'",
  "backslash before quote \\' in the middle",
  '$$ dollar $$ and $tag$ tagged $tag$',
  '-- line comment; /* block */ ; drop table app.menu_items; --',
  "'); delete from app.menu_items; --",
  "E'not escape' \\n stays two characters \\t \\\\",
  'line one\nline two\r\nline three\ttab',
  'emoji 🍛🍜 and é ñ 中 \u2028 separator',
];
function decodeStandard(literal: string): string {
  if (!literal.startsWith("'") || !literal.endsWith("'")) throw new Error('bad standard literal');
  return literal.slice(1, -1).replaceAll("''", "'");
}
function decodeEscaped(literal: string): string {
  if (!literal.startsWith("E'") || !literal.endsWith("'")) throw new Error('bad escaped literal');
  const body = literal.slice(2, -1);
  let out = '';
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c === '\\') { out += body[i + 1]; i++; } // only \\ is emitted, so the next character is a backslash
    else if (c === "'") { if (body[i + 1] !== "'") throw new Error('unescaped quote'); out += "'"; i++; }
    else out += c;
  }
  return out;
}
for (const value of HOSTILE) {
  if (decodeStandard(text(value)) !== value) throw new Error(`text() does not round-trip: ${JSON.stringify(value)}`);
  if (decodeEscaped(escapedText(value)) !== value) throw new Error(`escapedText() does not round-trip: ${JSON.stringify(value)}`);
}

// ---------- PRODUCT.md values: the website data must match these exactly ----------
// Each line names its PRODUCT.md source. A mismatch stops the script (BE-012: report, never pick one).
const PRODUCT = {
  // "Warung Theater packages": max 25 / 60 pax, 3 hours each, minimum spend and deposit weekday/weekend.
  // "Room guest numbers (user, 18 Nov 2026)": Dining Hall minimum 40; Private Room minimum 15, best 25, up to 30 on request.
  // "Gap between events" (17 Nov 2026): 3 hours for the Private Room and the Dining Hall.
  'theater-private-room': { kind: 'private', capacity: 25, maxOnRequest: 30, minGuests: 15, hours: 3, equipment: true,
    minSpend: [50000, 100000], deposit: [30000, 50000], turnaroundMinutes: 180 },
  'theater-dining-hall': { kind: 'hall', capacity: 60, maxOnRequest: null, minGuests: 40, hours: 3, equipment: true,
    minSpend: [120000, 300000], deposit: [60000, 150000], turnaroundMinutes: 180 },
  // The main dining area is NOT a room (user's supervisor, 20 Nov 2026; user, 23 Nov 2026, BACKEND.md 4.1): its
  // bookings are stored with no room, and Sections A, C and S were dropped, so neither is seeded here.
} as const;
// "Warung Theater packages" extras and "Extra hours: maximum 6", RM100/hour weekday and weekend.
const PRODUCT_EXTRAS = { microphones: 5000, projector: 10000, 'projector-microphone': 15000, extraHourSen: 10000, maxExtraHours: 6 };

const problems: string[] = [];
// Only event rooms are stored. The website's main dining area cards (and, on older website data, its section
// cards) are not rooms in the database, so they are left out instead of being reported as unknown rooms.
const eventRooms = rooms.filter(room => room.kind === 'private' || room.kind === 'hall');
const roomRows = eventRooms.map(room => {
  const expected = PRODUCT[room.id as keyof typeof PRODUCT];
  if (!expected) { problems.push(`room ${room.id} is not in PRODUCT.md`); return null; }
  const minSpend = room.minSpendSen.weekday === 0 && room.minSpendSen.weekend === 0 ? null : [room.minSpendSen.weekday, room.minSpendSen.weekend];
  const actual = {
    kind: room.kind, capacity: room.capacity, maxOnRequest: room.maxOnRequest ?? null, minGuests: room.minGuests ?? minGroupSize,
    hours: room.hours, equipment: room.equipment, minSpend, deposit: [room.depositSen.weekday, room.depositSen.weekend],
  };
  for (const [key, value] of Object.entries(actual)) {
    if (JSON.stringify(value) !== JSON.stringify(expected[key as keyof typeof expected]))
      problems.push(`room ${room.id}: website ${key} = ${JSON.stringify(value)}, PRODUCT.md = ${JSON.stringify(expected[key as keyof typeof expected])}`);
  }
  return { room, actual, turnaroundMinutes: expected.turnaroundMinutes };
}).filter(row => row !== null);
for (const id of Object.keys(PRODUCT)) if (!eventRooms.some(room => room.id === id)) problems.push(`PRODUCT.md room ${id} is missing from the website`);
const equipment = avOptions.filter(option => option.id !== 'none');
for (const option of equipment) {
  if (PRODUCT_EXTRAS[option.id as keyof typeof PRODUCT_EXTRAS] !== option.priceSen) problems.push(`extra ${option.id}: website ${option.priceSen}, PRODUCT.md ${PRODUCT_EXTRAS[option.id as keyof typeof PRODUCT_EXTRAS]}`);
}
if (extraHourSen !== PRODUCT_EXTRAS.extraHourSen) problems.push(`extra hour: website ${extraHourSen}, PRODUCT.md ${PRODUCT_EXTRAS.extraHourSen}`);
if (maxExtraHours !== PRODUCT_EXTRAS.maxExtraHours) problems.push(`max extra hours: website ${maxExtraHours}, PRODUCT.md ${PRODUCT_EXTRAS.maxExtraHours}`);

// ---------- Menu ----------
const outlets = nifayyiSite.outlets.map(outlet => ({ slug: outlet.id, name: outlet.name }));
const menu: { outlet: string; item: MenuItem }[] = outlets.flatMap(outlet => getMenu(outlet.slug).map(item => ({ outlet: outlet.slug, item })));
const slugPattern = /^[a-z0-9]+(-[a-z0-9]+)*$/;
for (const outlet of outlets) {
  if (!slugPattern.test(outlet.slug)) problems.push(`outlet ${outlet.slug}: not a valid slug`);
  const seen = new Set<string>();
  for (const { item } of menu.filter(row => row.outlet === outlet.slug)) {
    if (seen.has(item.id)) problems.push(`${outlet.slug}: duplicate item id ${item.id}`);
    seen.add(item.id);
    if (!slugPattern.test(item.id) || item.id.length > 120) problems.push(`${item.id}: id is not a valid slug`);
    if (item.id.startsWith('seloka')) problems.push(`${item.id}: Seloka item in the Nifayyi import`);
    if (item.name.length < 1 || item.name.length > 200) problems.push(`${item.id}: name length`);
    if (item.category.length < 1 || item.category.length > 120) problems.push(`${item.id}: category length`);
    if ((item.description ?? '').length > 2000) problems.push(`${item.id}: description length`);
    // QA-020-L1: codes also appear in the approver report's SQL comment lines, so only plain POS-code characters
    // are allowed; a line break or anything else stops the generator instead of reaching the seed file.
    if (item.code !== undefined && !/^[A-Za-z0-9_-]{1,40}$/.test(item.code)) problems.push(`${item.id}: Zeoniq code must be 1-40 letters, digits, _ or -`);
    if (item.verified && item.priceSen === null) problems.push(`${item.id}: verified without a price`);
  }
}
if (problems.length) {
  console.error('Stopped: the website data does not match PRODUCT.md or the table rules:\n- ' + problems.join('\n- '));
  process.exit(1);
}

// Repeated Zeoniq codes whose listings differ in name, price or options (QA-019-L1). Not an error: listed for
// the approvers to confirm with Zeoniq before go-live. Codes are never changed or mapped here.
const flagged = outlets.flatMap(outlet => {
  const byCode = new Map<string, MenuItem[]>();
  for (const { item } of menu.filter(row => row.outlet === outlet.slug)) {
    if (!item.code) continue;
    byCode.set(item.code, [...(byCode.get(item.code) ?? []), item]);
  }
  return [...byCode.entries()].filter(([, items]) => items.length > 1).flatMap(([code, items]) => {
    const differs = [
      new Set(items.map(item => item.name)).size > 1 ? 'name' : '',
      new Set(items.map(item => String(item.priceSen))).size > 1 ? 'price' : '',
      new Set(items.map(item => JSON.stringify(item.groups))).size > 1 ? 'options' : '',
    ].filter(Boolean);
    return differs.length ? [{ outlet: outlet.slug, code, differs, items }] : [];
  });
}).sort((a, b) => (a.outlet + a.code < b.outlet + b.code ? -1 : 1));
const oneLine = (value: string) => value.replace(/\s+/g, ' '); // \s covers CR, LF and the Unicode line separators
const flaggedLines = flagged.map(f => `${f.outlet} ${f.code} (differs in ${f.differs.join(', ')}): ${f.items.map(item => `${item.id} "${oneLine(item.name)}" ${item.priceSen === null ? 'unpriced' : `${item.priceSen} sen`}`).join('; ')}`);
const flaggedReport = flagged.length
  ? `Needs approver check (QA-019-L1): ${flagged.length} repeated Zeoniq codes whose listings differ. Confirm with Zeoniq which item each code is before go-live; the POS mapping must be per listing (slug), never by code alone.\n${flaggedLines.map(line => `  - ${line}`).join('\n')}`
  : 'Needs approver check (QA-019-L1): none; every repeated Zeoniq code has identical listings.';

// "13 Nov 2026" -> 2026-11-13
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const [day, month, year] = MENU_AS_OF.split(' ');
const asOfDate = `${year}-${String(months.indexOf(month) + 1).padStart(2, '0')}-${day.padStart(2, '0')}`;
if (!/^\d{4}-\d{2}-\d{2}$/.test(asOfDate) || months.indexOf(month) < 0) throw new Error(`MENU_AS_OF not understood: ${MENU_AS_OF}`);
const sourceLabel = `Odaring and Zeoniq snapshot of ${MENU_AS_OF} (customer-view/src/data/menu.json, menu-options.json)`;

// ---------- Values, built once and used by the seed, the test and the dry run ----------
const outletValues = (q: Quote) => outlets.map(o => `(${q(o.slug)}, ${q(BRAND)}, ${q(o.name)}, true)`);
const roomValues = (q: Quote) => roomRows.map(({ room, actual, turnaroundMinutes }) =>
  `(${q(room.outletId)}, ${q(room.id)}, ${q(room.name)}, ${q(room.kind)}, ${int(actual.capacity)}::integer, ${int(actual.maxOnRequest)}::integer, ${int(actual.minGuests)}, ${int(actual.hours)}::integer, ${bool(actual.equipment)}, ${int(actual.minSpend?.[0] ?? null)}::integer, ${int(actual.minSpend?.[1] ?? null)}::integer, ${int(actual.deposit[0])}, ${int(actual.deposit[1])}, ${int(turnaroundMinutes)}::integer)`);
const extraValues = (q: Quote) => [
  ...equipment.map(option => `(${q('warung-theater')}, ${q(option.id)}, ${q(option.name)}, ${q('equipment')}, ${int(option.priceSen)}, 1)`),
  `(${q('warung-theater')}, ${q('extra-hour')}, ${q('Extra hour')}, ${q('extra_hour')}, ${int(extraHourSen)}, ${int(maxExtraHours)})`,
];
const menuValues = (q: Quote) => menu.map(({ outlet, item }) =>
  `(${q(outlet)}, ${q(item.id)}, ${item.code === undefined ? 'null' : q(item.code)}, ${q(item.name)}, ${q(item.category)}, ${q(item.description ?? '')}, ${int(item.priceSen)}::integer, ${q(JSON.stringify(item.groups))}::jsonb, ${bool(item.available)}, ${bool(item.verified)})`);
const roomColumns = 'outlet_slug, slug, name, kind, capacity, max_guests_on_request, min_guests, included_hours, accepts_equipment, min_spend_weekday_sen, min_spend_weekend_sen, deposit_weekday_sen, deposit_weekend_sen, turnaround_minutes';
const menuColumns = 'outlet_slug, slug, zeoniq_code, name, category, description, price_sen, option_groups, is_available, is_verified';

// ---------- SQL blocks ----------
// A seed must never move an existing outlet to another brand (BACKEND.md 2.4): it stops instead.
const brandCheckSql = `do $brand_check$
begin
  if exists (select 1 from app.outlets where slug in (${outlets.map(o => text(o.slug)).join(', ')}) and brand <> ${text(BRAND)}) then
    raise exception 'An outlet slug in the Nifayyi seed belongs to another brand; nothing was changed (BACKEND.md 2.4)';
  end if;
end
$brand_check$;`;

// Reference data: added when missing, never changed by a re-import (QA-019-L2). Later changes to an outlet,
// room or extra are made by reviewed SQL, and the dry run shows any difference from the website data.
const referenceSql = `-- Outlets (Nifayyi only; Seloka outlets are added when Seloka is approved, BACKEND.md 2.4).
${brandCheckSql}
insert into app.outlets (slug, brand, name, accepts_preorders)
values
${outletValues(text).map(row => `  ${row}`).join(',\n')}
on conflict (slug) do nothing;

-- Event rooms (PRODUCT.md values, checked by the generator; BACKEND.md 4.1). The main dining area is not a
-- room: its bookings are stored with no room (user, 23 Nov 2026). turnaround_minutes: 180 (user, 17 Nov 2026).
insert into app.rooms (outlet_id, slug, name, kind, capacity, max_guests_on_request, min_guests, included_hours,
  accepts_equipment, min_spend_weekday_sen, min_spend_weekend_sen, deposit_weekday_sen, deposit_weekend_sen, turnaround_minutes)
select o.id, v.slug, v.name, v.kind, v.capacity, v.max_guests_on_request, v.min_guests, v.included_hours,
  v.accepts_equipment, v.min_spend_weekday_sen, v.min_spend_weekend_sen, v.deposit_weekday_sen, v.deposit_weekend_sen, v.turnaround_minutes
from (values
${roomValues(text).map(row => `  ${row}`).join(',\n')}
) as v (${roomColumns})
join app.outlets o on o.slug = v.outlet_slug and o.brand = ${text(BRAND)}
on conflict (outlet_id, slug) do nothing;

-- Extras at Warung Theater: each equipment option at most once per booking (Q22), extra hours up to 6 (Q3).
insert into app.extras (outlet_id, slug, name, kind, unit_price_sen, max_quantity)
select o.id, v.slug, v.name, v.kind, v.unit_price_sen, v.max_quantity
from (values
${extraValues(text).map(row => `  ${row}`).join(',\n')}
) as v (outlet_slug, slug, name, kind, unit_price_sen, max_quantity)
join app.outlets o on o.slug = v.outlet_slug and o.brand = ${text(BRAND)}
on conflict (outlet_id, slug) do nothing;
`;

// The menu goes through a temporary staging table so the same "apply" step can be re-run in the tests.
const stagingSql = `-- The dishes of this import, staged in a temporary table.
create temporary table nifayyi_menu_import (
  outlet_slug text not null,
  slug text not null,
  zeoniq_code text,
  name text not null,
  category text not null,
  description text not null,
  price_sen integer,
  option_groups jsonb not null,
  is_available boolean not null,
  is_verified boolean not null
) on commit drop;

insert into nifayyi_menu_import (${menuColumns})
values
${menuValues(text).map(row => `  ${row}`).join(',\n')};
`;

// Apply: record the import, upsert the dishes, and mark dishes missing from this import as not on the menu.
// Never delete (BACKEND.md 4.4). The comparison covers content only: menu_import_id and updated_at are left
// out, so an unchanged dish keeps its row (and its original import id) and price_version does not move.
const applySql = `-- Provenance: one row per import (BACKEND.md 4.4).
insert into app.menu_imports (brand, source_label, menu_as_of_date, item_count)
select ${text(BRAND)}, ${text(sourceLabel)}, date ${text(asOfDate)}, count(*)::integer from nifayyi_menu_import;

insert into app.menu_items (outlet_id, slug, zeoniq_code, name, category, description, price_sen, option_groups,
  is_available, is_verified, menu_import_id)
select o.id, s.slug, s.zeoniq_code, s.name, s.category, s.description, s.price_sen, s.option_groups,
  s.is_available, s.is_verified, currval(pg_get_serial_sequence('app.menu_imports', 'id'))
from nifayyi_menu_import s
join app.outlets o on o.slug = s.outlet_slug and o.brand = ${text(BRAND)}
on conflict (outlet_id, slug) do update
  set zeoniq_code = excluded.zeoniq_code, name = excluded.name, category = excluded.category,
      description = excluded.description, price_sen = excluded.price_sen, option_groups = excluded.option_groups,
      is_available = excluded.is_available, is_verified = excluded.is_verified, menu_import_id = excluded.menu_import_id
  where (app.menu_items.zeoniq_code, app.menu_items.name, app.menu_items.category, app.menu_items.description,
         app.menu_items.price_sen, app.menu_items.option_groups, app.menu_items.is_available, app.menu_items.is_verified)
        is distinct from
        (excluded.zeoniq_code, excluded.name, excluded.category, excluded.description,
         excluded.price_sen, excluded.option_groups, excluded.is_available, excluded.is_verified);

-- Dishes of these outlets that this import no longer lists: off the menu, kept for old orders.
update app.menu_items m
   set is_available = false, menu_import_id = currval(pg_get_serial_sequence('app.menu_imports', 'id'))
  from app.outlets o
 where m.outlet_id = o.id
   and o.brand = ${text(BRAND)}
   and o.slug in (select distinct outlet_slug from nifayyi_menu_import)
   and m.is_available
   and not exists (select 1 from nifayyi_menu_import s where s.outlet_slug = o.slug and s.slug = m.slug);
`;

const header = `-- GENERATED by tools/build-nifayyi-seed.ts from the website's own data (BACKEND.md step 1b, BE-012/BE-013).
-- Do not edit by hand: change the website data, then run the script again.
-- Menu snapshot: ${MENU_AS_OF}. Nifayyi only.
`;

// Literals in these files are standard '...' strings: the setting below makes them exact whatever the
// server default is (QA-019-L3).
const seedSql = `${header}${flaggedReport.split('\n').map(line => `-- ${line}`).join('\n')}

begin;
set local standard_conforming_strings = on;

${referenceSql}
${stagingSql}
${applySql}
commit;
`;

// ---------- Test: expected values come from the same data ----------
const counts = outlets.map(outlet => {
  const items = menu.filter(row => row.outlet === outlet.slug).map(row => row.item);
  return {
    slug: outlet.slug, items: items.length, verified: items.filter(item => item.verified).length,
    orderable: items.filter(item => item.available && item.verified && item.priceSen !== null).length,
  };
});
const md5 = (value: string) => createHash('md5').update(value, 'utf8').digest('hex');
// Round-trip check of every stored text value: the same concatenation hashed here and in Postgres.
const byOutletSlug = [...menu].sort((a, b) => (a.outlet + '\u0000' + a.item.id < b.outlet + '\u0000' + b.item.id ? -1 : 1));
const textDigest = md5(byOutletSlug.map(({ item }) => [item.name, item.category, item.description ?? '', item.code ?? ''].join('\u001f')).join('\u001e'));
const firstKafeDish = menu.filter(row => row.outlet === 'nifayyi-warung').map(row => row.item.id).sort()[0];
const firstTheaterDish = menu.filter(row => row.outlet === 'warung-theater').map(row => row.item.id).sort()[0];
const plannedTests = outlets.length * 3 + 1 + HOSTILE.length * 2 + 2 + 3 + 4 + 2 + 3 + 3;

const testSql = `${header}
begin;
set local standard_conforming_strings = on;
select plan(${plannedTests});

-- Per outlet: dishes, verified dishes and orderable dishes equal the website's buildMenu output.
${counts.map(c => `select is((select count(*)::int from app.menu_items m join app.outlets o on o.id = m.outlet_id where o.slug = ${text(c.slug)}), ${c.items}, ${text(`${c.slug}: ${c.items} dishes, as in the website data`)});
select is((select count(*)::int from app.menu_items m join app.outlets o on o.id = m.outlet_id where o.slug = ${text(c.slug)} and m.is_verified), ${c.verified}, ${text(`${c.slug}: ${c.verified} verified dishes`)});
select is((select count(*)::int from app.menu_items m join app.outlets o on o.id = m.outlet_id where o.slug = ${text(c.slug)} and m.is_available and m.is_verified and m.price_sen is not null), ${c.orderable}, ${text(`${c.slug}: ${c.orderable} orderable dishes, as buildMenu`)});`).join('\n')}

-- Every stored name, category, description and Zeoniq code matches the website data exactly.
select is((select md5(string_agg(concat_ws(chr(31), m.name, m.category, m.description, coalesce(m.zeoniq_code, '')), chr(30) order by o.slug collate "C", m.slug collate "C"))
             from app.menu_items m join app.outlets o on o.id = m.outlet_id where o.brand = ${text(BRAND)}), ${text(textDigest)}, 'all Nifayyi dish texts round-trip unchanged');

-- QA-019-L3: hostile values round-trip through both literal forms. Standard literals with the setting on
-- (as the seed sets it); E'' literals (the dry run's form) with the setting OFF, to prove they do not depend on it.
${HOSTILE.map((value, i) => `select is(md5(${text(value)}), ${text(md5(value))}, ${text(`hostile value ${i + 1}: standard literal round-trips`)});`).join('\n')}
set local standard_conforming_strings = off;
${HOSTILE.map((value, i) => `select is(md5(${escapedText(value)}), ${text(md5(value))}, ${text(`hostile value ${i + 1}: E'' literal round-trips with standard_conforming_strings off`)});`).join('\n')}
set local standard_conforming_strings = on;

-- No Seloka data in the Nifayyi import (BACKEND.md 2.4, S16). Seloka's own seed (seloka.sql) also runs on a reset
-- (session 21), so these check that no Nifayyi outlet holds Seloka data, not that Seloka is absent.
select is((select count(*)::int from app.outlets where slug in (${outlets.map(o => text(o.slug)).join(', ')}) and brand <> ${text(BRAND)}), 0, 'every Nifayyi outlet is a Nifayyi outlet');
select is((select count(*)::int from app.menu_items m join app.outlets o on o.id = m.outlet_id where o.brand = ${text(BRAND)} and m.slug like 'seloka%'), 0, 'no Seloka dish at a Nifayyi outlet');

-- Rooms and extras hold the PRODUCT.md values.
select results_eq(
  $$select slug, kind, capacity, max_guests_on_request, min_guests, included_hours, accepts_equipment,
           min_spend_weekday_sen, min_spend_weekend_sen, deposit_weekday_sen, deposit_weekend_sen, turnaround_minutes
      from app.rooms order by slug$$,
  $$select slug, kind, capacity, max_guests_on_request, min_guests, included_hours, accepts_equipment,
           min_spend_weekday_sen, min_spend_weekend_sen, deposit_weekday_sen, deposit_weekend_sen, turnaround_minutes
      from (values ${roomValues(text).join(',\n                   ')}) as v (${roomColumns}) order by slug$$,
  'rooms hold the PRODUCT.md values');
select results_eq(
  $$select slug, kind, unit_price_sen, max_quantity from app.extras order by slug$$,
  $$select slug, kind, unit_price_sen, max_quantity from (values ${extraValues(text).join(', ')}) as v (outlet_slug, slug, name, kind, unit_price_sen, max_quantity) order by slug$$,
  'extras hold the PRODUCT.md prices and limits');
select is((select count(*)::int from app.menu_imports where brand = ${text(BRAND)} and menu_as_of_date = date ${text(asOfDate)}), 1, 'one menu import recorded for the snapshot');

-- QA-019-L4: re-apply the seed's OWN values (not values read back from the database). Nothing may change.
create temporary table versions_before on commit drop as select slug, price_version from app.outlets;
create temporary table rooms_before on commit drop as select * from app.rooms;
${referenceSql}
${stagingSql}
${applySql}
select results_eq($$select slug, price_version from app.outlets order by slug$$, $$select slug, price_version from versions_before order by slug$$,
  'an unchanged re-import leaves every price_version as it was');
select is((select count(*)::int from app.menu_items m join app.outlets o on o.id = m.outlet_id where o.brand = ${text(BRAND)} and m.updated_at = now()), 0, 'an unchanged re-import rewrites no dish');
select set_eq($$select * from app.rooms$$, $$select * from rooms_before$$, 'an unchanged re-import rewrites no room');
create temporary table off_menu_before on commit drop as select id from app.menu_items where not is_available;
select is((select count(*)::int from app.menu_items m join app.outlets o on o.id = m.outlet_id where o.brand = ${text(BRAND)} and not m.is_available), 0, 'no Nifayyi dish marked off the menu by an unchanged re-import');

-- One price change through the real import path bumps that outlet once and leaves the other alone.
update nifayyi_menu_import set price_sen = price_sen + 100 where slug = ${text(firstKafeDish)};
${applySql}
select is((select price_version from app.outlets where slug = 'nifayyi-warung'),
          (select price_version + 1 from versions_before where slug = 'nifayyi-warung'), 'an imported price change bumps that outlet exactly once');
select is((select price_version from app.outlets where slug = 'warung-theater'),
          (select price_version from versions_before where slug = 'warung-theater'), 'the other outlet is unchanged');

-- A dish a later import no longer lists is kept but taken off the menu; another brand's dishes are untouched.
insert into app.outlets (slug, brand, name, accepts_preorders) values ('test-seloka-outlet', 'seloka', 'Test Seloka', false);
insert into app.menu_imports (brand, source_label, menu_as_of_date, item_count) values ('seloka', 'pgTAP test', date ${text(asOfDate)}, 1);
insert into app.menu_items (outlet_id, slug, name, category, price_sen, is_available, is_verified, menu_import_id)
select o.id, 'test-seloka-dish', 'Test Seloka Dish', 'Test', 1000, true, true, currval(pg_get_serial_sequence('app.menu_imports', 'id'))
  from app.outlets o where o.slug = 'test-seloka-outlet';
create temporary table seloka_before on commit drop as select * from app.menu_items where slug = 'test-seloka-dish';
delete from nifayyi_menu_import where slug = ${text(firstTheaterDish)};
${applySql}
select is((select is_available from app.menu_items where slug = ${text(firstTheaterDish)}), false, 'a dish missing from an import is kept, marked off the menu');
select is((select count(*)::int from app.menu_items where not is_available and id not in (select id from off_menu_before)), 1, 'only that dish is marked off the menu');
select set_eq($$select * from app.menu_items where slug = 'test-seloka-dish'$$, $$select * from seloka_before$$, 'another brand''s dish is untouched by the Nifayyi import');

-- QA-019-L2: a re-import never reopens a closed outlet or reverts a room value changed by reviewed SQL,
-- and a slug that now belongs to another brand stops the seed.
update app.outlets set accepts_preorders = false where slug = 'nifayyi-warung';
update app.rooms set min_guests = 20 where slug = 'theater-private-room';
${referenceSql}
select is((select accepts_preorders from app.outlets where slug = 'nifayyi-warung'), false, 'a re-import keeps a closed outlet closed');
select is((select min_guests from app.rooms where slug = 'theater-private-room'), 20, 'a re-import keeps a room value changed by reviewed SQL');
update app.outlets set brand = 'seloka' where slug = 'nifayyi-warung';
select throws_ok($brand_test$${brandCheckSql}$brand_test$, 'P0001', null, 'an outlet slug owned by another brand stops the seed');

select * from finish();
rollback;
`;

// ---------- Dry-run report (each query one statement; E'' literals, QA-019-L3) ----------
const dishReportSql = `-- Dishes per outlet: new / changed / missing compared with the database. Read-only.
with nifayyi_menu_import (${menuColumns}) as (
  values
${menuValues(escapedText).map(row => `  ${row}`).join(',\n')}
),
db as (
  select o.slug as outlet_slug, m.slug, m.zeoniq_code, m.name, m.category, m.description, m.price_sen, m.option_groups, m.is_available, m.is_verified
    from app.menu_items m join app.outlets o on o.id = m.outlet_id where o.brand = ${escapedText(BRAND)}
)
select coalesce(s.outlet_slug, d.outlet_slug) as outlet,
       count(*) filter (where d.slug is null) as new_dishes,
       count(*) filter (where s.slug is not null and d.slug is not null
         and (s.zeoniq_code, s.name, s.category, s.description, s.price_sen, s.option_groups, s.is_available, s.is_verified)
             is distinct from (d.zeoniq_code, d.name, d.category, d.description, d.price_sen, d.option_groups, d.is_available, d.is_verified)) as changed_dishes,
       count(*) filter (where s.slug is not null and d.slug is not null and s.name is distinct from d.name) as name_changes,
       count(*) filter (where s.slug is not null and d.slug is not null and s.price_sen is distinct from d.price_sen) as price_changes,
       count(*) filter (where s.slug is not null and d.slug is not null and s.option_groups is distinct from d.option_groups) as option_changes,
       count(*) filter (where s.slug is not null and d.slug is not null and s.is_verified is distinct from d.is_verified) as verified_changes,
       count(*) filter (where s.slug is null and d.is_available) as missing_dishes,
       count(*) filter (where s.slug is not null and d.slug is not null
         and (s.zeoniq_code, s.name, s.category, s.description, s.price_sen, s.option_groups, s.is_available, s.is_verified)
             is not distinct from (d.zeoniq_code, d.name, d.category, d.description, d.price_sen, d.option_groups, d.is_available, d.is_verified)) as unchanged_dishes
  from nifayyi_menu_import s
  full join db d on d.outlet_slug = s.outlet_slug and d.slug = s.slug
 group by 1
 order by 1;
`;

// Reference rows that differ from the website data. The seed never changes them (QA-019-L2); this makes a
// difference visible so it is fixed on purpose by reviewed SQL, or the website data is corrected.
const roomCompareColumns = ['name', 'kind', 'capacity', 'max_guests_on_request', 'min_guests', 'included_hours', 'accepts_equipment',
  'min_spend_weekday_sen', 'min_spend_weekend_sen', 'deposit_weekday_sen', 'deposit_weekend_sen', 'turnaround_minutes'];
const differsList = (columns: string[]) => `concat_ws(', ', ${columns.map(c => `case when w.${c} is distinct from d.${c} then ${escapedText(c)} end`).join(', ')})`;
const referenceReportSql = `-- Outlets, rooms and extras that are missing or differ from the website data. Read-only.
with website_outlets (slug, brand, name, accepts_preorders) as (values ${outletValues(escapedText).join(', ')}),
website_rooms (${roomColumns}) as (values ${roomValues(escapedText).join(', ')}),
website_extras (outlet_slug, slug, name, kind, unit_price_sen, max_quantity) as (values ${extraValues(escapedText).join(', ')}),
reference_rows as (
  select 'outlet' as kind, w.slug,
         case when d.slug is null then 'missing (the seed adds it)' else ${differsList(['brand', 'name', 'accepts_preorders'])} end as differs
    from website_outlets w left join app.outlets d on d.slug = w.slug
  union all
  select 'room', w.slug,
         case when d.slug is null then 'missing (the seed adds it)' else ${differsList(roomCompareColumns)} end
    from website_rooms w
    left join (select r.*, o.slug as outlet_slug from app.rooms r join app.outlets o on o.id = r.outlet_id) d
      on d.outlet_slug = w.outlet_slug and d.slug = w.slug
  union all
  select 'extra', w.slug,
         case when d.slug is null then 'missing (the seed adds it)' else ${differsList(['name', 'kind', 'unit_price_sen', 'max_quantity'])} end
    from website_extras w
    left join (select e.*, o.slug as outlet_slug from app.extras e join app.outlets o on o.id = e.outlet_id) d
      on d.outlet_slug = w.outlet_slug and d.slug = w.slug
)
select kind, slug, differs from reference_rows where differs <> '' order by kind, slug;
`;

if (process.argv.includes('--dry-run')) {
  // Run the project's pinned Supabase CLI (a Node script) with Node itself: no shell, so the folder's
  // spaces and the arguments need no quoting. Each file holds one read-only statement.
  const cli = join(root, 'node_modules', 'supabase', 'dist', 'supabase.js');
  const run = (name: string, sql: string) => {
    const file = join(root, 'supabase', '.temp', name);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, sql);
    const output = execFileSync(process.execPath, [cli, 'db', 'query', '--local', '--output-format', 'json', '-f', file], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); // the CLI's own notices stay out of the report
    return JSON.parse(output).rows as Record<string, unknown>[];
  };
  console.log(`Dry run against the LOCAL database (menu snapshot ${MENU_AS_OF}; nothing written).\n`);
  console.log('Dishes per outlet:');
  for (const row of run('nifayyi-dry-run-dishes.sql', dishReportSql)) console.log(`  ${JSON.stringify(row)}`);
  const differences = run('nifayyi-dry-run-reference.sql', referenceReportSql);
  console.log(`\nOutlets, rooms and extras that differ from the website data (the seed does not change them): ${differences.length ? '' : 'none'}`);
  for (const row of differences) console.log(`  ${row.kind} ${row.slug}: ${row.differs}`);
  console.log(`\n${flaggedReport}`);
} else {
  const seedFile = join(root, 'supabase', 'seeds', 'nifayyi.sql');
  const testFile = join(root, 'supabase', 'tests', 'database', '04_seed_test.sql');
  mkdirSync(dirname(seedFile), { recursive: true });
  writeFileSync(seedFile, seedSql);
  writeFileSync(testFile, testSql);
  console.log(`Wrote ${seedFile}\nWrote ${testFile}`);
  console.log(`Outlets ${outlets.length}, rooms ${roomRows.length}, extras ${equipment.length + 1}, dishes ${menu.length} (${counts.map(c => `${c.slug} ${c.items}`).join(', ')})`);
  console.log(flaggedReport);
}
