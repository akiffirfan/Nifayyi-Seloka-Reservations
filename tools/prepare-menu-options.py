"""Prepare public Odaring modifier snapshots captured with BrowserAct.

Input: tmp/odaring-research/{warung,theater}-menu.json (decoded menu only).
Matching uses source image URL first, then unambiguous normalized name.
No authenticated request headers are included in the generated artifact.
"""
import html
import json
import os
import re
import zipfile
from pathlib import Path
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SOURCE = Path(os.environ.get('MENU_SOURCE_DIR', 'Image Menu (important)'))  # folder supplied by the restaurant (not in the repo)
NS = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
local = json.loads((ROOT / 'customer-view/src/data/menu.json').read_text(encoding='utf-8'))
result = {}

def text(value):
    return html.unescape(value or '')

def groups(raw):
    return [dict(title=text(g['title']), minimum=int(g['minSelect']), maximum=int(g['maxSelect']),
                 options=[dict(code=o['itemCode'], name=text(o['title']), description=text(o.get('description')),
                               priceSen=int(o.get('price', 0)), available=o.get('status') == 'A',
                               units=int(o['minSelect']) if g['maxSelect'] == 1 and o.get('minSelect', 0) > 0 and o['minSelect'] == o.get('maxSelect') else 1,
                               maximum=1 if g['maxSelect'] == 1 else int(o.get('maxSelect', 0)), image=o.get('thumbnail') or None,
                               groups=groups(o.get('subModifierGrps') or []))
                          for o in g.get('modifiers', g.get('subModifiers', []))])
            for g in raw if g.get('status') == 'A']

def norm(value):
    return re.sub(r'[^A-Z0-9]', '', text(value).upper())

for key, src, folder in [('nifayyi-warung', 'warung', 'Nifayyi Warung & Kafe Menu Image'),
                         ('theater-source', 'theater', 'Nifayyi Menu Image')]:
    with zipfile.ZipFile(next((SOURCE / folder).glob('*.xlsx'))) as archive:
        strings = [''.join(x.itertext()) for x in ET.fromstring(archive.read('xl/sharedStrings.xml'))] if 'xl/sharedStrings.xml' in archive.namelist() else []
        source_rows = {}
        for row in ET.fromstring(archive.read('xl/worksheets/sheet1.xml')).findall('.//m:row', NS)[1:]:
            cells = {}
            for c in row.findall('m:c', NS):
                v = c.find('m:v', NS)
                cells[re.sub(r'\d', '', c.attrib['r'])] = strings[int(v.text)] if c.attrib.get('t') == 's' else ''.join(c.find('m:is', NS).itertext()) if c.attrib.get('t') == 'inlineStr' and c.find('m:is', NS) is not None else v.text if v is not None else ''
            source_rows[cells['A']] = cells
    raw = json.loads((ROOT / f'tmp/odaring-research/{src}-menu.json').read_text(encoding='utf-8'))
    items = [i for c in raw[0]['menuSets'][0]['menuCatgs'] for i in c['menuItems']]
    by_code = {i['itemCode']: i for i in items}
    for item in local[key]:
        url = source_rows[item['id'].split('-')[-1]].get('K')
        matches = [i for i in items if url and i.get('thumbnail') == url]
        if not matches:
            matches = [i for i in items if norm(i['title']) == norm(item['name'])]
        if len({i['itemCode'] for i in matches}) != 1:
            result[item['id']] = dict(verified=False, groups=[])
            print('Needs mapping:', key, item['name'])
            continue
        match = matches[0]
        definitions = groups(match.get('modifierGrps') or [])
        if match.get('variations'):
            variants = [by_code[code] for code in match['variations'] if code in by_code]
            if len(variants) != len(match['variations']):
                result[item['id']] = dict(verified=False, groups=[])
                continue
            definitions = [dict(title='Choose your option', minimum=1, maximum=1,
                                options=[dict(code=v['itemCode'], name=text(v['title']), description=text(v.get('description')),
                                              priceSen=int(v['dispPrice']), available=v.get('status') == 'A', maximum=1,
                                              image=v.get('thumbnail') or None, groups=groups(v.get('modifierGrps') or [])) for v in variants])] + definitions
        result[item['id']] = dict(verified=True, sourceCode=match['itemCode'], sourceName=text(match['title']),
                                 priceSen=int(match['dispPrice']), groups=definitions)
    print(key, 'mapped', sum(result[i['id']]['verified'] for i in local[key]), '/', len(local[key]))
(ROOT / 'customer-view/src/data/menu-options.json').write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')
