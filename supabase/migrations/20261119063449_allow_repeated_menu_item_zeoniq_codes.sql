-- BACKEND.md step 1b (BE-012): one Zeoniq code may appear on several menu listings of the same outlet.
--
-- Step 1a assumed one menu row per Zeoniq code per outlet (unique (outlet_id, zeoniq_code)). The real
-- Nifayyi menu breaks that: Odaring lists the same POS item under more than one category, e.g.
-- SPAGHETTI SMOKED DUCK PESTO (IT28) under both CHEF'S SPECIAL and ITALIAN MENU at Warung Kafe, with the
-- same price but its own website id. 15 codes repeat at Warung Kafe and 10 at Warung Theater (13 Nov 2026
-- snapshot). Each listing stays its own row, keyed by its slug (the website id): unique (outlet_id, slug).
--
-- So the unique rule becomes a plain index: lookups by code (the go-live Zeoniq link, 4.4) stay fast,
-- and one code may map to several listings. No privilege or policy changes.

alter table app.menu_items drop constraint menu_items_outlet_id_zeoniq_code_key;

create index menu_items_outlet_id_zeoniq_code_idx on app.menu_items (outlet_id, zeoniq_code);
