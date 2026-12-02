"""Make small copies of the dish photos for the menu cards (FE-334, 1 Dec 2026).

The originals are 1080-1600 px wide but a menu card shows them at about 104 px (phone) to 300 px
(desktop). Phones were downloading ~150 KB per photo, ~20 MB for one menu. This writes a copy whose
longest side is at most 480 px next to each original:

    customer-view/assets/<site>/menu/<outlet>/<file>  ->  customer-view/assets/<site>/menu-480/<outlet>/<file>

Same file name and format, so the website finds the copy by swapping "/menu/" for "/menu-480/".

Room gallery previews (FE-339): the strip under a room's photo shows 72 x 54 px buttons, so each room photo also
gets a copy whose longest side is at most 240 px:

    customer-view/assets/<site>/rooms/<file>  ->  customer-view/assets/<site>/rooms-240/<file>

Originals are never changed. Run again after adding or replacing dish or room photos:

    python tools/make-dish-thumbnails.py
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent / 'customer-view' / 'assets'
LONGEST_SIDE = 480

made = skipped = 0
jobs = [(o, o.parents[2] / 'menu-480' / o.parent.name / o.name, LONGEST_SIDE) for o in sorted(ROOT.glob('*/menu/*/*'))]
jobs += [(o, o.parents[1] / 'rooms-240' / o.name, 240) for o in sorted(ROOT.glob('*/rooms/*'))]
for original, target, longest in jobs:
    if original.suffix.lower() not in {'.jpg', '.jpeg', '.png'}:
        continue
    if target.exists() and target.stat().st_mtime >= original.stat().st_mtime:
        skipped += 1
        continue
    target.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(original) as image:
        image.thumbnail((longest, longest), Image.LANCZOS)  # keeps the shape; never enlarges
        if original.suffix.lower() == '.png':
            image.save(target, optimize=True)  # keeps transparency
        else:
            image.convert('RGB').save(target, quality=82, optimize=True, progressive=True)
    made += 1

print(f'{made} made, {skipped} already up to date')
