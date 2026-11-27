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

## Zeoniq codes and Seloka menus — 13 November 2026 (FE-109)

Odaring runs on Zeoniq, so Odaring item codes are Zeoniq item codes. `tools/import-zeoniq.py` adds that code to every dish as `code`. The company's live Vercel/Zeoniq link will match dishes by this code at go-live; until then the menu is a dated snapshot (`MENU_AS_OF` in `menu.ts`).

**Brands are kept apart (user decision, 16 Nov 2026).** Nifayyi menus are in `menu.json` and `menu-options.json`, loaded only by `src/nifayyi-menu.ts`. Seloka menus are in `seloka/menu.json` and `seloka/menu-options.json`, loaded only by `src/seloka-menu.ts`. `src/menu.ts` holds the shared logic and no data. A test fails if any other source file imports Seloka data, so the Nifayyi site never ships Seloka menus.

Inputs, both kept in git-ignored `tmp/`: Zeoniq Export Products CSVs per outlet (`tmp/zeoniq-2026-11-13`; Fairpark = Warung Kafe, Cathay = Warung Theater) and the public Odaring menu responses captured on 13 Nov 2026 (`tmp/odaring-research/2026-11-13`). Zeoniq stores several prices per item: only the untagged in-store price is used (FP = Foodpanda, GF = GrabFood).

- Nifayyi: today's Odaring dine-in prices equal the 5 Nov snapshot, so prices are unchanged. SET JIMAT WESTERN (2 pax) is in neither Zeoniq nor Odaring and is replaced by SET JIMAT WESTERN (free drink) and SET JIMAT LOKAL (free drink). Their photos (16 Nov 2026) are the Odaring listing images, saved as `assets/nifayyi/menu/nifayyi-warung/kjds01.jpg` and `kjds01a.jpg` (see ASSET_SOURCES.md). Odaring also lists SET JIMAT LOKAL as available Mon-Fri 12:00-18:00, 26 Oct to 31 Dec 2026; the site does not enforce item time windows (open question). Dulang Riuh Ayam/Lambshank and both family feasts are off today's Odaring dine-in menu but kept for preorder.
- Seloka Meru (`seloka-meru`): Odaring store 1641, whose codes all belong to Meru. Each dish appears once in its regular section; promotion sections (Buy 1 Free 1, Tuesday Special, Weekend Promo, All Day Sets) are left out.
- Seloka Station 18 (`seloka-station-18`): no Odaring store, so a Zeoniq-only draft of active, sellable, in-store-priced items. Section names are taken from Meru dishes in the same Zeoniq category, otherwise OTHER. Sets with Zeoniq choice structures stay unverified (not orderable). Which items customers may preorder is not yet confirmed.
- No Seloka photos exist yet. Choice thumbnails in the dish pop-up still load from Odaring's image host (`cdn.evoloper.com`, allowed only for images in the CSP).
- Nifayyi Warung Kafe (17 Nov 2026, user): NIFAYYI FIESTA FEAST (8-10 pax) (KJDS03) removed from `menu.json` and `menu-options.json` because it is not listed on Odaring; it was already marked unavailable. Its photo `nifayyi-warung/3.jpg` stays unused. A future import from the Zeoniq export must leave it out again.

## Menu update from Odaring — 27 November 2026 (FE-320)

User request: Odaring had a new menu and price rises. Both public Dine-In pages (Warung Theater store 158, Warung Kafe store 1060) were opened in a real browser and the menu data each page loads was saved to git-ignored `tmp/odaring-research/2026-11-27` (the stores show "Store Closed" but still list the menu). It was compared with the 13 Nov capture by item code; the one-off script `tmp/odaring-research/apply-2026-11-27.py` applied the differences (Zeoniq files were not needed: Odaring item codes are the Zeoniq codes).

- Cakes +RM1.00, both outlets: Kafe CK01, CK011, CK06, CK09, CK24, CK26, CK31, CK32, CK44, CK45 (10); Theater CK01, CK03 to CK08, CK18, CK19, CK24, CK33, CK34 (12).
- Kafe NIFAYYI KOPI O: the Cold choice RM5.40 to RM5.50 (inside dish nifayyi-warung-82).
- New MATCHA SERIES at both outlets: MATCHA GULA MELAKA (MC01) RM9.90, DIRTY MATCHA (MC02) RM9.90, MATCHA ESPRESSO (MC03) RM10.90; no choices; photos from Odaring saved as `<outlet>/mc01.jpg` to `mc03.jpg`; listed before OTHER DRINKS.
- Dropped because they are no longer on Odaring: Kafe SODA ESPRESSO (FB17); Theater KEPAK AYAM GORENG WITH SAMBAL 3PCS (SA017, two listings, both already marked unavailable).
- Counts now: Kafe 144, Theater 184. `MENU_AS_OF` is 27 Nov 2026. Every other verified price already matched Odaring. Seloka untouched.
- Database: `supabase/seeds/nifayyi.sql` and `04_seed_test.sql` rebuilt with `tools/build-nifayyi-seed.ts`; dry run before applying showed Kafe 10 price changes, 3 new, 1 missing and Theater 12 price changes, 3 new, 2 missing, 1 choice change; after applying locally the dry run shows no differences.

## Seloka menus from the live public menus — 27 November 2026 (FE-324)

User request (session 21): the Seloka site starts from fresh menus. `tools/import-seloka.py` now builds both Seloka outlets and replaces the 13 Nov Seloka part of `import-zeoniq.py` (do not rerun that part).

- Seloka Meru: Odaring store 1641, Dine-In (user link 27 Nov: https://www.odaring.com/Static/store/1641/Seloka-Naso-Lemak-Ipoh?OrderType=DineIn&tableNo=S10; same menu as without the table number, checked), captured in a real browser to git-ignored `tmp/zeoniq-eorder/2026-11-27/meru`. Since 13 Nov: MATCHA GULA MELAKA (MC01) and DIRTY MATCHA (MC02) added; NEW SATAY SELOKA (DAGING TENDERLOIN) 6PCS (S19) gone; S34/S35 renamed to ROTI BENGALI KAYA BUTTER TOAST (GOYANG); old S46 gone. 104 dishes.
- Seloka Station 18: the user's Zeoniq e-Order link (store 9, SELOKA AEON ST18), Dine-In, captured to `tmp/zeoniq-eorder/2026-11-27`. 76 dishes in 11 sections with prices and photos. Replaces the Zeoniq-only draft; Station 18 no longer shows Meru's menu (user, 27 Nov 2026).
- Promotion sections (ALL DAY SETS, TUESDAY SPECIAL, ...) are left out at both outlets, as before.
- Photos: every dish's listing photo saved as `customer-view/assets/seloka/menu/<outlet>/<code>.jpg` (originals, like Nifayyi's). Meru has one dish without a photo.
- Not yet done: `supabase/seeds/seloka.sql` still holds the 13 Nov prices; it must be regenerated before Seloka bookings can be submitted.
