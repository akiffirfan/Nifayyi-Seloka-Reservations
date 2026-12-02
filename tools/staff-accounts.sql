-- Staff site outlet accounts (user, 2 Dec 2026). One shared login per outlet; username + password only.
-- This file holds NO passwords. Passwords are typed only into Supabase's "Add user" screen, which stores
-- them scrambled (hashed). Works the same on the local stack, the dev project and any other project.
--
-- Step 1, for each outlet: Supabase Studio or Dashboard -> Authentication -> Users -> Add user -> Create new user.
--   Email: the address in the list below. Password: the outlet's password. Tick "Auto Confirm User".
--   (The staff site turns the username into this address, lowercase; no email is ever sent to it.)
--     NifayyiCathay     -> nifayyicathay@staff.nifayyi.internal     (Warung Theater @ Cathay)
--     NifayyiFairpark   -> nifayyifairpark@staff.nifayyi.internal   (Nifayyi Warung Kafe)
--     SelokaMeru        -> selokameru@staff.nifayyi.internal        (Seloka Meru)
--     SelokaStation18   -> selokastation18@staff.nifayyi.internal   (Seloka AEON Station 18)
-- Step 2: run this whole file in the SQL editor. It links each login to its outlet. Running it again is safe.
-- A login that exists in Authentication but is not linked here signs in and sees nothing.
-- To change a password later: Authentication -> Users -> the user -> reset/change password.

insert into app.staff_members (user_id, username, display_name, role, outlet_id)
select u.id, a.username, a.display_name, 'staff', o.id
from (values
  ('nifayyicathay',   'Warung Theater',    'warung-theater'),
  ('nifayyifairpark', 'Warung Kafe',       'nifayyi-warung'),
  ('selokameru',      'Seloka Meru',       'seloka-meru'),
  ('selokastation18', 'Seloka Station 18', 'seloka-station-18')
) as a (username, display_name, outlet_slug)
join auth.users u on u.email = a.username || '@staff.nifayyi.internal'
join app.outlets o on o.slug = a.outlet_slug
on conflict (user_id) do nothing;

-- The admin login sees every outlet (role 'admin', no outlet).
--     NifayyiAdmin      -> nifayyiadmin@staff.nifayyi.internal      (all outlets)
insert into app.staff_members (user_id, username, display_name, role, outlet_id)
select u.id, 'nifayyiadmin', 'Admin', 'admin', null
from auth.users u where u.email = 'nifayyiadmin@staff.nifayyi.internal'
on conflict (user_id) do nothing;

-- Check: shows each outlet login and whether it is linked. A row with linked = false means its
-- Step 1 user is missing or the email was typed differently.
select a.username, (m.user_id is not null) as linked
from (values ('nifayyicathay'), ('nifayyifairpark'), ('selokameru'), ('selokastation18'), ('nifayyiadmin')) as a (username)
left join app.staff_members m on m.username = a.username;
