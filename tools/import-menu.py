"""Import the user-supplied menu snapshots without changing the source files."""
import json
import os
import re
import shutil
import zipfile
from decimal import Decimal
from pathlib import Path
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SOURCE = Path(os.environ.get('MENU_SOURCE_DIR', 'Image Menu (important)'))  # folder supplied by the restaurant (not in the repo)
NS = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
menus = {}
for folder, key in [('Nifayyi Warung & Kafe Menu Image', 'nifayyi-warung'), ('Nifayyi Menu Image', 'theater-source')]:
    directory = SOURCE / folder
    workbook = next(directory.glob('*.xlsx'))
    with zipfile.ZipFile(workbook) as archive:
        strings = []
        if 'xl/sharedStrings.xml' in archive.namelist():
            strings = [''.join(s.itertext()) for s in ET.fromstring(archive.read('xl/sharedStrings.xml'))]
        rows = []
        for row in ET.fromstring(archive.read('xl/worksheets/sheet1.xml')).findall('.//m:row', NS):
            values = {}
            for cell in row.findall('m:c', NS):
                column = re.sub(r'\d', '', cell.attrib['r'])
                value = cell.find('m:v', NS)
                values[column] = (strings[int(value.text)] if cell.attrib.get('t') == 's' else ''.join(cell.find('m:is', NS).itertext()) if cell.attrib.get('t') == 'inlineStr' and cell.find('m:is', NS) is not None else value.text if value is not None else '')
            rows.append(values)
    print(folder, 'headers:', rows[0])
    items = []
    target = ROOT / 'customer-view/assets/nifayyi/menu' / key
    target.mkdir(parents=True, exist_ok=True)
    for row in rows[1:]:
        if not row.get('C'):
            continue
        raw_price = row.get('D', '')
        match = re.fullmatch(r'RM\s*(\d+(?:\.\d{1,2})?)', raw_price.strip())
        price = int(Decimal(match[1]) * 100) if match else None
        filename = row.get('G', '')
        candidates = list(directory.rglob(filename)) if filename else []
        image = None
        item_id = f'{key}-{row["A"]}'
        if candidates:
            output = target / f'{row["A"]}{candidates[0].suffix.lower()}'
            shutil.copyfile(candidates[0], output)
            image = f'/menu/{key}/{output.name}'
        items.append(dict(id=item_id, category=row.get('B', ''), name=row['C'], priceSen=price, available=row.get('E', '').strip().lower() == 'available', description=row.get('F', ''), image=image))
    menus[key] = items
    print(key, len(items), 'items;', sum(i['priceSen'] is None for i in items), 'missing prices;', sum(not i['available'] for i in items), 'unavailable;', sum(i['image'] is None for i in items), 'missing photos')
destination = ROOT / 'customer-view/src/data'
destination.mkdir(exist_ok=True)
(destination / 'menu.json').write_text(json.dumps(menus, ensure_ascii=False, indent=2), encoding='utf-8')
