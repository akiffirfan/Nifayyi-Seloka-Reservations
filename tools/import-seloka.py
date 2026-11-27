"""Build the Seloka menus from the live public menus (session 21, 27 Nov 2026). Replaces the Seloka part of import-zeoniq.py.

Inputs (git-ignored tmp/, captured in a real browser on 27 Nov 2026; no login, order or payment):
  tmp/zeoniq-eorder/2026-11-27/meru/storeMenuData   Odaring store 1641 (Seloka Meru), Dine-In
  tmp/zeoniq-eorder/2026-11-27/storeMenuData        Zeoniq e-Order store 9 (SELOKA AEON ST18), Dine-In (user's link)

Rules:
  - Each outlet now has its own menu (user, 27 Nov 2026: the e-Order link is Station 18's menu with its photos).
    This replaces the 13 Nov Zeoniq-only Station 18 draft and the rule that Station 18 shows Meru's items.
  - Promotion sections (ALL DAY SETS, TUESDAY SPECIAL, ...) are left out, as before: they are dated deals.
  - Prices: the item's displayed dine-in price, in sen. Choices use the same conversion as import-zeoniq.py.
  - Photos: each dish's listing photo is saved once as assets/seloka/menu/<outlet>/<code>.jpg (see ASSET_SOURCES.md).
  - Output: src/data/seloka/menu.json and menu-options.json only. The Nifayyi site never loads these files.
"""
import importlib.util
import json
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CAP = ROOT / 'tmp/zeoniq-eorder/2026-11-27'
DATA = ROOT / 'customer-view/src/data/seloka'
PHOTOS = ROOT / 'customer-view/assets/seloka/menu'
PROMO_SECTIONS = {'BUY 1 FREE 1', 'ALL DAY SETS', 'TUESDAY SPECIAL', 'WEEKEND PROMO'}

# Reuse text() and groups() from import-zeoniq.py without running that script.
src = (ROOT / 'tools/import-zeoniq.py').read_text(encoding='utf-8')
helpers = {'html': __import__('html')}
exec(src[src.index('def text('):src.index('def rows(')] + src[src.index('def groups('):src.index('# 1. Nifayyi')], helpers)
text, groups = helpers['text'], helpers['groups']


def photo(outlet, code, url):
    if not url:
        return None
    path = PHOTOS / outlet / f'{code.lower()}.jpg'
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        path.write_bytes(urllib.request.urlopen(req, timeout=30).read())
    return f'/menu/{outlet}/{code.lower()}.jpg'


menu, options, report = {}, {}, []
for outlet, capture in [('seloka-meru', CAP / 'meru/storeMenuData'), ('seloka-station-18', CAP / 'storeMenuData')]:
    raw = json.loads(capture.read_text(encoding='utf-8'))
    dishes, seen = [], set()
    for menu_set in raw[0]['menuSets']:
        for section in menu_set['menuCatgs']:
            title = text(section['title'])
            if title in PROMO_SECTIONS:
                continue
            for item in section.get('menuItems') or []:
                code = item['itemCode']
                if code in seen:
                    continue
                seen.add(code)
                dish_id = f'{outlet}-{code.lower()}'
                dishes.append(dict(id=dish_id, code=code, category=title, name=text(item['title']), priceSen=None,
                                   available=item.get('status') == 'A', description=text(item.get('description')),
                                   image=photo(outlet, code, item.get('thumbnail'))))
                options[dish_id] = dict(verified=True, sourceCode=code, sourceName=text(item['title']),
                                        priceSen=int(item['dispPrice']), groups=groups(item.get('modifierGrps') or []))
    menu[outlet] = dishes
    report.append(f'{outlet}: {len(dishes)} dishes, {sum(1 for d in dishes if d["image"])} with photos')

(DATA / 'menu.json').write_text(json.dumps(menu, ensure_ascii=False, indent=2), encoding='utf-8')
(DATA / 'menu-options.json').write_text(json.dumps(options, ensure_ascii=False, indent=2), encoding='utf-8')
print('\n'.join(report))
