-- Step 2a (user, 25 Nov 2026): Seloka's two outlets exist so their staff accounts have an outlet. Closed for website
-- bookings (accepts_preorders false, S17) until the Seloka site and menu are approved; no rooms, no menu yet.
insert into app.outlets (slug, brand, name, accepts_preorders)
values
  ('seloka-station-18', 'seloka', 'Seloka Station 18', false),
  ('seloka-meru', 'seloka', 'Seloka Meru', false)
on conflict (slug) do nothing;
