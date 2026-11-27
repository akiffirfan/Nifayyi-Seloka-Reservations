// Session 21 (27 Nov 2026): builds the Seloka seed SQL from the Seloka website's own data, the same way
// tools/build-nifayyi-seed.ts does for Nifayyi (BACKEND.md step 1b), so the database and the site share one source.
//
//   node --experimental-strip-types tools/build-seloka-seed.ts
//
// Outputs (Seloka only; Nifayyi data is never read here, BACKEND.md 2.4):
//   supabase/seeds/seloka.sql                       outlets and the menu, in one transaction
//   supabase/tests/database/11_seloka_seed_test.sql pgTAP checks whose expected values come from the same data
//
// Seloka has no event rooms or extras (user, 27 Nov 2026: main dining area only, like Warung Kafe). Outlets are
// only ADDED when missing and are added CLOSED (accepts_preorders false, S17): opening an outlet for website
// bookings is a separate, reviewed step, so a re-import never opens or closes one. Dishes are upserted; dishes a
// later import no longer lists are kept and marked off the menu (BACKEND.md 4.4).

import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getSelokaMenu, SELOKA_MENU_AS_OF } from '../customer-view/src/seloka-menu.ts';
import { selokaSite } from '../customer-view/src/seloka-site.ts';
import type { MenuItem } from '../customer-view/src/menu.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const BRAND = 'seloka';

// Standard '...' literal; exact only with standard_conforming_strings on, which both files set right after `begin`
// (same rule and self-check as build-nifayyi-seed.ts, QA-019-L3). NUL cannot be stored in text.
function text(value: string): string {
  if (value.includes('\0')) throw new Error('NUL character in a value');
  return `'${value.replaceAll("'", "''")}'`;
}
for (const value of [`Mak's "special"`, 'trailing backslash\\', "'); delete from app.menu_items; --", '$$ x $$', 'a\nb']) {
  if (text(value).slice(1, -1).replaceAll("''", "'") !== value) throw new Error(`text() does not round-trip: ${JSON.stringify(value)}`);
}
const int = (value: number | null) => {
  if (value === null) return 'null';
  if (!Number.isSafeInteger(value)) throw new Error(`not an integer: ${value}`);
  return String(value);
};
const bool = (value: boolean) => (value ? 'true' : 'false');

// ---------- Data checks (stop on any problem, never guess) ----------
const outlets = selokaSite.outlets.map(outlet => ({ slug: outlet.id, name: outlet.name }));
const menu: { outlet: string; item: MenuItem }[] = outlets.flatMap(outlet => getSelokaMenu(outlet.slug).map(item => ({ outlet: outlet.slug, item })));
const problems: string[] = [];
const slugPattern = /^[a-z0-9]+(-[a-z0-9]+)*$/;
for (const outlet of outlets) {
  if (!slugPattern.test(outlet.slug) || !outlet.slug.startsWith('seloka-')) problems.push(`outlet ${outlet.slug}: not a Seloka slug`);
  const items = menu.filter(row => row.outlet === outlet.slug).map(row => row.item);
  if (!items.length) problems.push(`${outlet.slug}: no dishes`);
  const seen = new Set<string>();
  for (const item of items) {
    if (seen.has(item.id)) problems.push(`${outlet.slug}: duplicate item id ${item.id}`);
    seen.add(item.id);
    if (!slugPattern.test(item.id) || item.id.length > 120 || !item.id.startsWith(`${outlet.slug}-`)) problems.push(`${item.id}: id is not a slug of ${outlet.slug}`);
    if (item.name.length < 1 || item.name.length > 200) problems.push(`${item.id}: name length`);
    if (item.category.length < 1 || item.category.length > 120) problems.push(`${item.id}: category length`);
    if ((item.description ?? '').length > 2000) problems.push(`${item.id}: description length`);
    if (item.code !== undefined && !/^[A-Za-z0-9_-]{1,40}$/.test(item.code)) problems.push(`${item.id}: Zeoniq code must be 1-40 letters, digits, _ or -`);
    if (item.verified && item.priceSen === null) problems.push(`${item.id}: verified without a price`);
  }
}
if (problems.length) {
  console.error('Stopped: the Seloka website data does not meet the table rules:\n- ' + problems.join('\n- '));
  process.exit(1);
}

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const [day, month, year] = SELOKA_MENU_AS_OF.split(' ');
const asOfDate = `${year}-${String(months.indexOf(month) + 1).padStart(2, '0')}-${day.padStart(2, '0')}`;
if (!/^\d{4}-\d{2}-\d{2}$/.test(asOfDate) || months.indexOf(month) < 0) throw new Error(`SELOKA_MENU_AS_OF not understood: ${SELOKA_MENU_AS_OF}`);
const sourceLabel = `Odaring store 1641 (Meru) and Zeoniq e-Order store 9 (Station 18), captured ${SELOKA_MENU_AS_OF} (customer-view/src/data/seloka)`;

// ---------- SQL ----------
const menuColumns = 'outlet_slug, slug, zeoniq_code, name, category, description, price_sen, option_groups, is_available, is_verified';
const menuValues = menu.map(({ outlet, item }) =>
  `(${text(outlet)}, ${text(item.id)}, ${item.code === undefined ? 'null' : text(item.code)}, ${text(item.name)}, ${text(item.category)}, ${text(item.description ?? '')}, ${int(item.priceSen)}::integer, ${text(JSON.stringify(item.groups))}::jsonb, ${bool(item.available)}, ${bool(item.verified)})`);

const brandCheckSql = `do $brand_check$
begin
  if exists (select 1 from app.outlets where slug in (${outlets.map(o => text(o.slug)).join(', ')}) and brand <> ${text(BRAND)}) then
    raise exception 'An outlet slug in the Seloka seed belongs to another brand; nothing was changed (BACKEND.md 2.4)';
  end if;
end
$brand_check$;`;

const referenceSql = `-- Outlets (Seloka only), added CLOSED when missing; never reopened or renamed by a re-import (S17, QA-019-L2).
${brandCheckSql}
insert into app.outlets (slug, brand, name, accepts_preorders)
values
${outlets.map(o => `  (${text(o.slug)}, ${text(BRAND)}, ${text(o.name)}, false)`).join(',\n')}
on conflict (slug) do nothing;
`;

const stagingSql = `-- The dishes of this import, staged in a temporary table.
create temporary table seloka_menu_import (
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

insert into seloka_menu_import (${menuColumns})
values
${menuValues.map(row => `  ${row}`).join(',\n')};
`;

// Same apply step as the Nifayyi seed: record the import, upsert changed dishes only, never delete.
const applySql = `-- Provenance: one row per import (BACKEND.md 4.4).
insert into app.menu_imports (brand, source_label, menu_as_of_date, item_count)
select ${text(BRAND)}, ${text(sourceLabel)}, date ${text(asOfDate)}, count(*)::integer from seloka_menu_import;

insert into app.menu_items (outlet_id, slug, zeoniq_code, name, category, description, price_sen, option_groups,
  is_available, is_verified, menu_import_id)
select o.id, s.slug, s.zeoniq_code, s.name, s.category, s.description, s.price_sen, s.option_groups,
  s.is_available, s.is_verified, currval(pg_get_serial_sequence('app.menu_imports', 'id'))
from seloka_menu_import s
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
   and o.slug in (select distinct outlet_slug from seloka_menu_import)
   and m.is_available
   and not exists (select 1 from seloka_menu_import s where s.outlet_slug = o.slug and s.slug = m.slug);
`;

const header = `-- GENERATED by tools/build-seloka-seed.ts from the Seloka website's own data (session 21, 27 Nov 2026).
-- Do not edit by hand: change the website data, then run the script again.
-- Menu snapshot: ${SELOKA_MENU_AS_OF}. Seloka only. Outlets are added closed; opening them is a separate reviewed step (S17).
`;
const seedSql = `${header}
begin;
set local standard_conforming_strings = on;

${referenceSql}
${stagingSql}
${applySql}
commit;
`;

// ---------- Test ----------
const counts = outlets.map(outlet => {
  const items = menu.filter(row => row.outlet === outlet.slug).map(row => row.item);
  return { slug: outlet.slug, items: items.length, orderable: items.filter(item => item.available && item.verified && item.priceSen !== null).length };
});
const md5 = (value: string) => createHash('md5').update(value, 'utf8').digest('hex');
const byOutletSlug = [...menu].sort((a, b) => (a.outlet + '\u0000' + a.item.id < b.outlet + '\u0000' + b.item.id ? -1 : 1));
const textDigest = md5(byOutletSlug.map(({ item }) => [item.name, item.category, item.description ?? '', item.code ?? ''].join('\u001f')).join('\u001e'));
const firstMeruDish = menu.filter(row => row.outlet === 'seloka-meru').map(row => row.item.id).sort()[0];
const plannedTests = counts.length * 2 + 1 + 2 + 1 + 3 + 2 + 2;

const testSql = `${header}
begin;
set local standard_conforming_strings = on;
select plan(${plannedTests});

-- Per outlet: dishes and orderable dishes equal the website's buildMenu output.
${counts.map(c => `select is((select count(*)::int from app.menu_items m join app.outlets o on o.id = m.outlet_id where o.slug = ${text(c.slug)}), ${c.items}, ${text(`${c.slug}: ${c.items} dishes, as in the website data`)});
select is((select count(*)::int from app.menu_items m join app.outlets o on o.id = m.outlet_id where o.slug = ${text(c.slug)} and m.is_available and m.is_verified and m.price_sen is not null), ${c.orderable}, ${text(`${c.slug}: ${c.orderable} orderable dishes, as buildMenu`)});`).join('\n')}

-- Every stored Seloka name, category, description and Zeoniq code matches the website data exactly.
select is((select md5(string_agg(concat_ws(chr(31), m.name, m.category, m.description, coalesce(m.zeoniq_code, '')), chr(30) order by o.slug collate "C", m.slug collate "C"))
             from app.menu_items m join app.outlets o on o.id = m.outlet_id where o.brand = ${text(BRAND)}), ${text(textDigest)}, 'all Seloka dish texts round-trip unchanged');

-- Brands stay apart (BACKEND.md 2.4): Seloka outlets hold only Seloka dishes, and no Nifayyi outlet holds one.
select is((select count(*)::int from app.menu_items m join app.outlets o on o.id = m.outlet_id where o.brand = ${text(BRAND)} and m.slug not like 'seloka-%'), 0, 'Seloka outlets hold only Seloka dishes');
select is((select count(*)::int from app.menu_items m join app.outlets o on o.id = m.outlet_id where o.brand <> ${text(BRAND)} and m.slug like 'seloka-%'), 0, 'no Seloka dish at another brand''s outlet');
select is((select count(*)::int from app.menu_imports where brand = ${text(BRAND)} and menu_as_of_date = date ${text(asOfDate)}), 1, 'one Seloka menu import recorded for the snapshot');

-- An unchanged re-import changes nothing.
create temporary table versions_before on commit drop as select slug, price_version, accepts_preorders from app.outlets;
${referenceSql}
${stagingSql}
${applySql}
select results_eq($$select slug, price_version from app.outlets order by slug$$, $$select slug, price_version from versions_before order by slug$$,
  'an unchanged re-import leaves every price_version as it was');
select is((select count(*)::int from app.menu_items m join app.outlets o on o.id = m.outlet_id where o.brand = ${text(BRAND)} and m.updated_at = now()), 0, 'an unchanged re-import rewrites no dish');
select results_eq($$select slug, accepts_preorders from app.outlets order by slug$$, $$select slug, accepts_preorders from versions_before order by slug$$,
  'a re-import never opens or closes an outlet (S17)');

-- One price change bumps that outlet once; a dish missing from a later import is kept, off the menu.
update seloka_menu_import set price_sen = price_sen + 100 where slug = ${text(firstMeruDish)};
${applySql}
select is((select price_version from app.outlets where slug = 'seloka-meru'),
          (select price_version + 1 from versions_before where slug = 'seloka-meru'), 'an imported price change bumps that outlet exactly once');
delete from seloka_menu_import where slug = ${text(firstMeruDish)};
${applySql}
select is((select is_available from app.menu_items where slug = ${text(firstMeruDish)}), false, 'a dish missing from an import is kept, marked off the menu');

-- A slug that now belongs to another brand stops the seed.
update app.outlets set brand = 'nifayyi' where slug = 'seloka-meru';
select throws_ok($brand_test$${brandCheckSql}$brand_test$, 'P0001', null, 'an outlet slug owned by another brand stops the seed');
select is((select count(*)::int from app.outlets where slug like 'seloka-%' and brand = 'nifayyi'), 1, 'only the test change moved the outlet');

select * from finish();
rollback;
`;

const seedFile = join(root, 'supabase', 'seeds', 'seloka.sql');
const testFile = join(root, 'supabase', 'tests', 'database', '11_seloka_seed_test.sql');
writeFileSync(seedFile, seedSql);
writeFileSync(testFile, testSql);
console.log(`Wrote ${seedFile}\nWrote ${testFile}`);
console.log(`Outlets ${outlets.length}, dishes ${menu.length} (${counts.map(c => `${c.slug} ${c.items}, ${c.orderable} orderable`).join('; ')})`);
