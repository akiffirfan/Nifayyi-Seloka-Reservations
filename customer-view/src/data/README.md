# Menu source

Imported 5 November 2026 (Malaysia) from the user-authorised Desktop `Image Menu (important)` folder using `tools/import-menu.py`.

- `Nifayyi Warung & Kafe Menu Image/Nifayyi_Warung_Kafe_Menu_Images.xlsx`: Nifayyi Warung Kafe, 142 rows.
- `Nifayyi Menu Image/Nifayyi_Menu_Images.xlsx`: Warung Theater @ Cathay, 183 rows. User explicitly confirmed this outlet mapping in chat.

Names, descriptions, categories, RM prices and availability in `menu.json` are copied from spreadsheet columns B–F. Photos are copied from the matching column G filenames into `assets/nifayyi/menu`, the configured Vite public directory, and served at `/menu/`. Originals remain untouched. Source snapshots are not live availability. No taxes or fees are inferred. IDs are local import identifiers, not approved POS mappings. Seloka files are excluded.

Reimport with `python tools/import-menu.py` from the project root while the source folder is available. JSON and copied assets are bundled locally; the customer app does not require Desktop access.

## Required choices and pricing — 5 November 2026

BrowserAct inspected the public Dine-In menus of [Warung Kafe, store 1060](https://www.odaring.com/Static/store/1060/Nifayyi-Warung-&-Kafe-Ipoh?OrderType=DineIn&tableNo=ST3) and [Warung Theater, store 158](https://www.odaring.com/Static/store/158/THE-WARUNG-THEATER?OrderType=DineIn&tableNo=AB1). Each page’s observed menu response was decoded into a local research snapshot; no login, contact details, order submission or payment was used.

`menu-options.json` contains only public item mappings, base prices and modifier/variation definitions. `tools/prepare-menu-options.py` prepares these from the decoded research snapshots and the source spreadsheets. Matching prioritises the exact source image URL, then an unambiguous normalized item name. It maps 141/142 Kafe records and 183/183 Theater records. The old Kafe `SET JIMAT WESTERN (2 pax)` is unmatched and cannot be ordered; it is not silently mapped to the new free-drink deal.

For verified items, displayed base prices now use this Odaring snapshot, including zero-base-price sets whose price comes from required choices. Option prices are integer sen. Required/minimum/maximum selection counts, active option statuses, nested customisations and hot/cold variations come from each outlet’s definitions. A zero maximum is treated as no upper limit, matching the source’s quantity validation. Single-option required groups are preselected; customers can adjust nested quantities such as sharing glasses. Different selections produce separate basket lines. Unavailable status from the existing imported listing is retained. These are captured menu rules, not a live POS or stock integration; promotional availability schedules, future availability, taxes, fees and service charges are not inferred or applied by this feature.

Observed examples: Kafe’s current free-drink deal has required FOOD/Beverage groups and nested sugar options. Theater’s `DULANG RIUH AYAM (3-4 pax)` has three required included dishes/drinks, with 1–6 sharing glasses inside its milk-tea jug. Its captured base price is RM103.55. The app preserves the existing listing and photos rather than adding newly discovered live-menu items without review.

## Card photo framing — final current state

All325 source photos were inspected on labelled contact sheets, followed by user corrections. photo-framing.json now has 138 card-only profiles. White-background drinks use conservative subject centring and bounded zoom; rice profiles remove plate-rim corners, portrait gelato uses full-image contain at 0.94 scale, and mixed grill has0.9 inset. The initial cover-crop gelato treatment was rejected and is superseded. Posters and unprofiled photos retain contain presentation. Full dish popup images use unchanged source assets at full width/natural height; the attempted viewport-height caps were reverted. No bitmap source was edited.

photo-framing.ts applies the profiles. tools/audit-photo-framing.py regenerates reviewed classifications and manual rice/grill overrides; inspect again if images change. Earlier gallery captures predate some final corrections and are not final acceptance evidence. See frontend FE-043–048 for chronology.
