"""Add Zeoniq item codes to the menu and build draft Seloka menus (FE-109, 13 Nov 2026).

Inputs (both kept under tmp/, which git ignores):
  ZEONIQ_DIR   Zeoniq "Export Products" CSVs, one folder per outlet (Cathay, Fairpark, Meru, Station 18)
  ODARING_DIR  public Odaring menu responses captured on 13 Nov 2026 (158/1060 dine-in, 1641 takeaway)

Rules:
  - Odaring item codes are Zeoniq item codes (Odaring runs on Zeoniq), so every dish keeps that code as `code`.
  - Zeoniq prices: only the in-store price (empty SPTTag). FP = Foodpanda, GF = GrabFood are delivery prices.
  - Nifayyi prices are not changed: today's Odaring prices equal the 5 Nov snapshot. Zeoniq differences are reported only.
  - Seloka Meru comes from Odaring store 1641 (all its codes are Meru codes). Promotion-only sections are left out.
  - Seloka Station 18 has no Odaring store, so it is a Zeoniq-only draft: active, sellable, in-store priced items.
    Sets with Zeoniq choice structures have no captured choice rules, so they stay not orderable (verified False).
  - Seloka has no photos yet. The two SET JIMAT free-drink sets use their Odaring listing photo, saved by hand as
    assets/nifayyi/menu/nifayyi-warung/<code>.jpg (16 Nov 2026, user request); the script only links a file that exists.
  - Brands are kept apart (user decision, 16 Nov 2026): Nifayyi menus go to src/data/menu.json and menu-options.json,
    Seloka menus to src/data/seloka/menu.json and menu-options.json. The Nifayyi site never loads the Seloka files.
"""
import csv
import html
import json
import os
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ZQ = Path(os.environ.get('ZEONIQ_DIR', ROOT / 'tmp/zeoniq-2026-11-13'))
OD = Path(os.environ.get('ODARING_DIR', ROOT / 'tmp/odaring-research/2026-11-13'))
TODAY = '2026-11-13'
DATA = ROOT / 'customer-view/src/data'
PROMO_SECTIONS = {'BUY 1 FREE 1', 'ALL DAY SETS', 'TUESDAY SPECIAL', 'WEEKEND PROMO'}

menu = json.loads((DATA / 'menu.json').read_text(encoding='utf-8'))
options = json.loads((DATA / 'menu-options.json').read_text(encoding='utf-8'))
# Seloka menus are rebuilt from scratch on every run and written to their own files.
seloka_menu, seloka_options = {}, {}
report = []


def text(value):
    return html.unescape(value or '').strip()


def rows(outlet, name):
    folder = ZQ / outlet
    path = next(folder.glob(f'{name}/*.csv'))
    return list(csv.DictReader(path.open(encoding='utf-8-sig')))


def zeoniq(outlet):
    """Item rows and in-store price (sen) for one outlet."""
    items = {r['ItemCode']: r for r in rows(outlet, 'Products')}
    prices = {}
    for r in rows(outlet, 'ProductPrice'):
        if r['SPTTag'] or r['EffDate'] > TODAY:
            continue  # delivery-app price or not yet effective
        if r['ItemCode'] not in prices or r['EffDate'] >= prices[r['ItemCode']][0]:
            prices[r['ItemCode']] = (r['EffDate'], round(float(r['SellPrice']) * 100))
    return items, {code: sen for code, (_, sen) in prices.items()}


def odaring_items(store):
    raw = json.loads((OD / f'{store}.json').read_text(encoding='utf-8'))
    return [(text(c['title']), i) for s in raw[0]['menuSets'] for c in s['menuCatgs'] for i in c.get('menuItems') or []]


def groups(raw):
    """Same conversion as tools/prepare-menu-options.py."""
    return [dict(title=text(g['title']), minimum=int(g['minSelect']), maximum=int(g['maxSelect']),
                 options=[dict(code=o['itemCode'], name=text(o['title']), description=text(o.get('description')),
                               priceSen=int(o.get('price', 0)), available=o.get('status') == 'A',
                               units=int(o['minSelect']) if g['maxSelect'] == 1 and o.get('minSelect', 0) > 0 and o['minSelect'] == o.get('maxSelect') else 1,
                               maximum=1 if g['maxSelect'] == 1 else int(o.get('maxSelect', 0)), image=None,
                               groups=groups(o.get('subModifierGrps') or []))
                          for o in g.get('modifiers', g.get('subModifiers', []))])
            for g in raw if g.get('status') == 'A']


# 1. Nifayyi: add the code to every dish and compare against Zeoniq and today's Odaring.
for key, outlet, store in [('nifayyi-warung', 'Fairpark', '1060-dine-menu'), ('theater-source', 'Cathay', '158-dine-menu')]:
    items, prices = zeoniq(outlet)
    live = {i['itemCode'] for _, i in odaring_items(store)}
    for dish in menu[key]:
        config = options.get(dish['id'], {})
        code = config.get('sourceCode')
        if not code:
            continue
        dish['code'] = code
        if code not in items:
            report.append(f'{key}: {dish["name"]} ({code}) not in Zeoniq {outlet}')
        elif config.get('verified') and prices.get(code) not in (None, config['priceSen']):
            report.append(f'{key}: {dish["name"]} ({code}) app RM{config["priceSen"] / 100:.2f}, Zeoniq in-store RM{prices[code] / 100:.2f} (app kept)')
        if code not in live:
            report.append(f'{key}: {dish["name"]} ({code}) not on today\'s Odaring dine-in menu (kept for preorder)')

# 2. Kafe: SET JIMAT WESTERN (2 pax) is not in Zeoniq or Odaring; today's deals are the two free-drink sets.
old = next((d for d in menu['nifayyi-warung'] if d['name'] == 'SET JIMAT WESTERN (2 pax)'), None)
if old:
    menu['nifayyi-warung'].remove(old)
    options.pop(old['id'], None)
    report.append('nifayyi-warung: removed discontinued SET JIMAT WESTERN (2 pax)')
kafe_live = {i['itemCode']: (section, i) for section, i in odaring_items('1060-dine-menu')}
for code in ['KJDS01', 'KJDS01A']:
    if any(d.get('code') == code for d in menu['nifayyi-warung']):
        continue
    section, item = kafe_live[code]
    dish_id = f'nifayyi-warung-{code.lower()}'
    photo = f'/menu/nifayyi-warung/{code.lower()}.jpg'
    has_photo = (ROOT / 'customer-view/assets/nifayyi' / photo.lstrip('/')).exists()
    menu['nifayyi-warung'].insert(0, dict(id=dish_id, code=code, category='KONGSI JIMAT BERSAMA', name=text(item['title']),
                                         priceSen=None, available=item.get('status') == 'A', description=text(item.get('description')),
                                         image=photo if has_photo else None))
    options[dish_id] = dict(verified=True, sourceCode=code, sourceName=text(item['title']), priceSen=int(item['dispPrice']),
                            groups=groups(item.get('modifierGrps') or []))
    report.append(f'nifayyi-warung: added {text(item["title"])} ({code}) from today\'s Odaring' + ('' if has_photo else ', no photo'))

# 3. Seloka Meru from Odaring store 1641, one entry per code under its regular section.
meru_items, meru_prices = zeoniq('Meru')
seen, meru = set(), []
promo_only = Counter()
for section, item in odaring_items('1641-menu'):
    if section in PROMO_SECTIONS:
        promo_only[item['itemCode']] += 1
        continue
    if item['itemCode'] in seen:
        continue
    seen.add(item['itemCode'])
    code = item['itemCode']
    dish_id = f'seloka-meru-{code.lower()}'
    meru.append(dict(id=dish_id, code=code, category=section, name=text(item['title']), priceSen=None,
                     available=item.get('status') == 'A', description=text(item.get('description')), image=None))
    seloka_options[dish_id] = dict(verified=True, sourceCode=code, sourceName=text(item['title']), priceSen=int(item['dispPrice']),
                            groups=groups(item.get('modifierGrps') or []))
    if meru_prices.get(code) not in (None, int(item['dispPrice'])):
        report.append(f'seloka-meru: {text(item["title"])} ({code}) Odaring RM{int(item["dispPrice"]) / 100:.2f}, Zeoniq RM{meru_prices[code] / 100:.2f} (Odaring kept)')
for code in sorted(set(promo_only) - seen):
    report.append(f'seloka-meru: promotion-only item {code} left out')
seloka_menu['seloka-meru'] = meru

# 4. Seloka Station 18: Zeoniq-only draft. Section names borrowed from Meru dishes in the same Zeoniq category.
st_items, st_prices = zeoniq('Station 18')
sets = {r['ParentCode'] for r in rows('Station 18', 'ProductStructure')}
section_by_code = {d['code']: d['category'] for d in meru}
names = {}
for r in st_items.values():
    if r['ItemCode'] in section_by_code:
        names.setdefault(r['CatgCode'], Counter())[section_by_code[r['ItemCode']]] += 1
station = []
for code, r in st_items.items():
    sellable = r['InactiveFlag'] in ('0', 'False', '') and r['NonSalesFlag'] in ('0', 'False', '') and r['CatgCode'] not in ('MDF', 'OPEN', 'ZZAPI3', '')
    if not sellable or not st_prices.get(code):
        continue
    dish_id = f'seloka-station-18-{code.lower()}'
    section = names[r['CatgCode']].most_common(1)[0][0] if r['CatgCode'] in names else 'OTHER'
    station.append(dict(id=dish_id, code=code, category=section, name=text(r['ItemDesc']), priceSen=None,
                        available=True, description=text(r['Remark1']), image=None))
    seloka_options[dish_id] = dict(verified=code not in sets, sourceCode=code, sourceName=text(r['ItemDesc']),
                            priceSen=st_prices[code], groups=[])
    if code in sets:
        report.append(f'seloka-station-18: {text(r["ItemDesc"])} ({code}) is a set with choices; not orderable until its choices are known')
seloka_menu['seloka-station-18'] = station

(DATA / 'menu.json').write_text(json.dumps(menu, ensure_ascii=False, indent=2), encoding='utf-8')
(DATA / 'menu-options.json').write_text(json.dumps(options, ensure_ascii=False, indent=2), encoding='utf-8')
(DATA / 'seloka').mkdir(exist_ok=True)
(DATA / 'seloka/menu.json').write_text(json.dumps(seloka_menu, ensure_ascii=False, indent=2), encoding='utf-8')
(DATA / 'seloka/menu-options.json').write_text(json.dumps(seloka_options, ensure_ascii=False, indent=2), encoding='utf-8')
(ROOT / 'tmp/zeoniq-import-report.txt').write_text('\n'.join(report) + '\n', encoding='utf-8')
for key, items in {**menu, **seloka_menu}.items():
    print(key, len(items), 'dishes,', sum(1 for d in items if d.get('code')), 'with code')
print(len(report), 'report lines -> tmp/zeoniq-import-report.txt')
