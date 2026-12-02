# Product — current scope

Updated: 23 November 2026 (Asia/Kuala_Lumpur). Current decisions supersede historical notes in the root handoffs. Scope decisions below were made by the user on 10 November 2026 during proposal work (CO-031 to CO-036); the frontend has not yet been changed to match them. The user's answers of 16 November 2026 to the backend questions (BACKEND.md section 9) are recorded below and in "Decided rules (user, 16 Nov 2026)".

## Purpose and outlets

One event reservation and preorder system for four outlets on the same system, with a separate website view per brand:

- Nifayyi brand: Nifayyi Warung Kafe (Fair Park) and Warung Theater @ Cathay. Same white/light-grey/charcoal palette.
  - One page and link per outlet (user, from their supervisor, 17 Nov 2026): many customers did not know Nifayyi has two outlets, and the two outlets have different logos. The site's front page `/` shows both outlets as large cards with their own photo and logo; `/warung-kafe` and `/warung-theater` open the same three-step booking for that outlet only, with no outlet choice inside the form. Staff send the outlet's own link on WhatsApp. One website for both, not two separate sites; Seloka stays a separate site.
- Seloka brand (restored by user decision, 10 Nov 2026): Seloka Station 18 and Seloka Meru, with Seloka's own branding. Meru menu is available from the user; Station 18 menu is pending.

Keep each outlet's imagery, dishes, prices and options separate. Customers organise their own events and preorder from the chosen outlet's existing a la carte menu in one request. Buffet menus and custom food packages are excluded (customised ordering too complex). This does not replace Odaring walk-in ordering. The existing website's Reservation page only presents outlet information and WhatsApp contacts; it is not an online reservation/preorder form.

## Business process and proposal problems

Confirmed by the user: customers arrange events through WhatsApp; staff manually key preorders into Excel (risk of wrong, wrong-quantity or missing items); staff calculate totals in Excel with a formula, so customers wait for prices. Proposal problems/objectives: (1) WhatsApp coordination, (2) manual Excel entry errors, (3) manual calculation of preorder totals. No measured error frequency or time saving exists.

## Decided rules (user, 10 Nov 2026)

- Order types: dine-in only at every outlet. **Takeaway is removed from scope for both brands** (user, 16 Nov 2026: "no need for reservation involving take away"; superseding the 10 Nov dine-in-or-takeaway rule). Private events with room booking, minimum spend, deposit and extras exist only at Warung Theater @ Cathay; Warung Kafe, Seloka Station 18 and Seloka Meru are preorder only, with no rooms (organisation staff, 11 Nov 2026).
- Lead time: bookings/preorders at least **2 days** before the visit date; no same-day (user, 25 Nov 2026; was 3 days, 11 Nov 2026).
- Charges: 6% SST + 6% service charge. Extras are charged SST and service charge the same way as the package (user, 16 Nov 2026).
- Seloka charges: no SST added (menu prices already include tax) and 6% service charge, as on Seloka's own Odaring dine-in cart and Zeoniq pick-up cart ("Net Total (incl.tax)"). Kept until the company explains how it works (user, 30 Nov 2026). Station 18 confirmed the same on 30 Nov: Zeoniq dine-in cart (store 9, `?OrderType=DineIn&tableNo=1`) priced "Service Charge @6%" (tax code SC, taxRate 6.00, exclusive) and RM0.00 tax; the admin Tax list has an unused SST8 code and the 29 Nov sales report shows Tax 0.00. Station 18 service charge 6% confirmed by the supervisor (user, 30 Nov 2026).
- Warung Theater packages (source: user's Desktop "Nifayyi Common Package" images): Private Room max 25 pax, Dining Hall max 60 pax, 3 hours each, PA system included, a la carte (Dining Hall buffet excluded from this project). Minimum spend weekday/weekend: Private Room RM500/RM1,000, Dining Hall RM1,200/RM3,000. Deposit weekday/weekend: Private Room RM300/RM500, Dining Hall RM600/RM1,500. Extras: extra hour RM100/hour, 2x microphone RM50, projector and white screen RM100, projector, white screen and microphone RM150.
- *Superseded 2 Dec 2026 (user, after asking staff): the minimum spend of the Private Room and Dining Hall is a strict rule. A website request whose dishes are below it cannot be submitted (button blocked, server refuses); shortfalls are rare. Staff can still lower a booking's dishes or terms by hand in the staff view. The rare customer who cannot reach the minimum is handled outside the system (WhatsApp, as today); no below-minimum request option, no extra label (every website request is already pending for staff) and no staff-created bookings (user, same day). Counted on dishes only, before SST and service charge; extras do not count.* Earlier: minimum spend is shown as guidance, not a hard block; staff may tolerate shortfalls (especially weekdays) and adjust minimum spend and deposit amounts in the admin view. It is checked against the amount **before** SST and service charge (user, 16 Nov 2026).
- Availability: a booking blocks the room for the event time plus a preparation/cleanup gap (cooking, cleanup, plates); the gap is 3 hours for both the Private Room and the Dining Hall when they are used twice on the same day (user, 17 Nov 2026). Dish availability is not tracked (kitchen is informed in advance).
- A room booking is saved as **pending** and does not block the room until staff confirm it in the staff view; staff then confirm back to the customer on WhatsApp (user, 16 Nov 2026; supersedes "a submitted request is a confirmed booking"). Preorders without a room are confirmed on submission. The deposit is paid separately through the organisation's payment method.
- Payment is deferred: no payment handling, deposit collection or deposit-paid tracking in the current scope.
- Staff admin view: authorised staff view and edit requests (dishes, quantities, guests, notes) with totals recalculated.
- *Superseded 19 Nov 2026 (own staff accounts; see "Decided rules (user, 19 Nov 2026)"):* Staff sign-in (user, 16 Nov 2026): staff use the account they already have in the company's attendance system; only staff who handle event management, Admin and **Manager** may sign in to the staff view (Manager added 16 Nov 2026). The attendance system is nfy-hub (coordinator research, 16 Nov 2026): a separate Supabase project where staff sign in with a staff PIN. How the staff view links to it, and whether PIN-only sign-in is strong enough, are not yet decided; the backend must not assume an integration exists (BACKEND.md Q10).
- Staff view screens (user, 16 Nov 2026): prototype them now with fake sample data and no backend, so the user, supervisor and company can agree what staff need (replacing the Excel sheet) before step 2 connects them to Supabase.
- Staff view address (user, 16 Nov 2026): the staff view must not be reachable or discoverable from the customer site. It will be a separate site on its own address: a separate Vercel project from the same GitHub repository during preview, and a company sub-domain (e.g. staff.<company-domain>) at go-live if the company agrees. See BACKEND.md S25.
- Prices should sync from the restaurant's nfy-hub system (already connected to Zeoniq), subject to access arranged via the supervisor. No access exists yet.
- Company confirmed (13 Nov 2026, via user): this app links to the company's Vercel system, which is already linked to Zeoniq; the menu is to auto-update live as Odaring does today. The app does not replace Odaring; it is separate, for preorders only, passed to customers like a Google Form in app form. The current menu is a dated snapshot until that link exists. Which Zeoniq items are preorderable, and how the Vercel link is accessed (API, owner), are not yet known.
- The Vercel/Zeoniq link was built by the head manager; API key access is unknown. Decision (user, 13 Nov 2026): build this system fully standalone with its own menu data now, and connect the API only at go-live. Store Zeoniq item codes with dishes so that switch is a mapping, not a rebuild.
- Current preorder process (user, 13 Nov 2026): staff send the customer an Odaring menu link (contents change daily); the customer reads it and types their order into the WhatsApp chat.

## Decided rules (user, 16 Nov 2026)

Answers to BACKEND.md section 9; the backend design for each is in BACKEND.md.

- Statuses: pending, confirmed, cancelled, completed (no no-show). Staff mark an event completed. Both staff and customers can cancel (staff for example when the customer forgets). Cancelling frees the room. *Changed 20 Nov 2026 (see "Decided rules (user, 20 Nov 2026)"):* customers no longer check status or cancel through a booking link; they message staff on WhatsApp with their reference and staff cancel for them. Not yet decided: a cancellation cut-off before the event and the list of reasons staff choose when cancelling.
- Notifications: none automated. Customers WhatsApp the outlet first and staff send them the link, so staff already know; staff confirm back to the customer on WhatsApp.
- Retention: no automatic deletion for now. A retention period must be agreed with the company before go-live (Malaysia's PDPA expects personal data not to be kept longer than needed). The company's personal-data contact is not yet known.
- Extra hours: maximum 6. Rates follow the package's weekday/weekend split; the extra-hour price is RM100/hour on both weekdays and weekends, as the Warung Theater weekday and weekend package sheets show (confirmed by user, 16 Nov 2026; settles the QA-015/QA-016 qualifier). Which days count as weekend is not yet confirmed.
- Equipment: one booking may have more than one equipment option.
- Guests: no business limit without a room, but absurd or negative numbers are rejected; with a room, its capacity applies (Private Room 25, Dining Hall 60). *Superseded 17 Nov 2026:* see the 17 Nov rules (minimum 15 guests at both outlets; room capacity is a soft limit).
- One booking per room per time slot, including the Dining Hall (no shared use).
- Gap between events: same-day reuse of a room is rare (realistic case: a noon event then a night event); the gap is 3 hours for each event, for both the Private Room and the Dining Hall (user, 17 Nov 2026: "3 jam gap for each event to clean up"). Stored as a per-room setting.
- Staff edits keep the original prices; they are not repriced from the current menu.
- Staff outputs: an Excel export is wanted, format provided by the user. *Changed 1 Dec 2026 (user, test plan finding F5):* the kitchen PRE ORDER Excel **keeps** the customer's phone number, exactly as the restaurant's own PRE ORDER file it copies (replaces the 16 Nov "must not show the phone" rule).
- Menu imports are approved by Ms Azreen and Mr Jon (company staff).
- Station 18 preorders the same items as Seloka Meru (whether prices are identical is to confirm).
- Menu availability (user, 17 Nov 2026, replaces the 16 Nov rule that followed Odaring's daily availability): a preorder may include any dish on the outlet's menu; the restaurant prepares it for the visit, so a dish's day-to-day "unavailable" status does not block it. Dishes not listed on Odaring at all are removed from the menu (e.g. Nifayyi Fiesta Feast, FE-131). Option choices inside a dish still follow their own availability.
- Abuse protection: Google reCAPTCHA, later (low priority).
- Accounts: development on the user's own Supabase and Vercel accounts; production moves to company accounts later. The Free plan has no backups, so backups are a go-live item. The user's Free project quota is used up, so a staging project needs either the free local Supabase stack or freeing a Free-plan slot (user to choose).
- Internship end date: 22 March 2027.

## Decided rules (user, 17 Nov 2026)

- Outlet pages: one website for both Nifayyi outlets with a front page and one page and link per outlet (`/warung-kafe`, `/warung-theater`), because customers did not know Nifayyi has two outlets (user, from their supervisor). Seloka stays a separate website.
- Minimum group (user, 17 Nov 2026): bookings at both Nifayyi outlets (Warung Kafe and Warung Theater, rooms and sections) are for 15 or more guests; groups under 15 are told to just walk in, no booking needed.
- Room capacity is a soft limit (user, 17 Nov 2026): staff can occasionally fit more than the Private Room's 25 or the Dining Hall's 60 upstairs (rare). The customer may still send a larger request; the page says the room usually holds 25 / 60 and staff will confirm whether the group fits. (User was fine with either a hard or soft limit; the primary agent chose soft so rare exceptions are not turned away.)
- Room guest numbers (user, 18 Nov 2026): Dining Hall minimum 40 guests (how it is usually booked), still up to 60. Private Room minimum 15; best kept at 25; up to 30 only when the customer asks for it (crowded); minimum spend still applies. Main dining area sections unchanged: minimum 15, no minimum spend (as far as the user knows).
- Warung Theater layout (user, 17 Nov 2026): the Private Room and Dining Hall are upstairs; the main dining area sections are downstairs.
- Warung Theater main dining area (the normal sections A, C and S), a third choice beside the Private Room and Dining Hall:
  - No minimum spend. Deposit RM300.
  - Minimum group: 15 guests.
  - *Superseded 20 Nov 2026 (see "Decided rules (user, 20 Nov 2026)"):* customers pick a section: Section A, Section C or Section S (user, 17 Nov 2026).
  - Only section S may add equipment: 2x microphone RM50, projector and white screen RM100, projector, white screen and microphone RM150 (same prices as the rooms, with SST and service charge). Sections B and C have no extras (customers there normally do not use them; A renamed B, user 25 Nov 2026).
  - No fixed time for any section, including S, so sections have no extra hours (user chose this on 17 Nov 2026, replacing the earlier "section S can use extra hour"). Guests leave when they like.
  - No maximum group: staff choose the tables when they check the booking; section S can hold large groups (size not known). The 15-guest minimum applies.
  - Deposit RM300 for every section, weekdays and weekends alike.
  - Not yet decided: whether a section booking blocks that section for other bookings on the same day, and whether sections need the 3-hour gap (backend availability, later step).

## Decided rules (user, 19 Nov 2026, proposal session)

- Staff editing is a committed feature, not "only if time remains": staff edit dishes, quantities, guests and notes, with totals recalculated from the stored original prices (Q6 rule unchanged).
- One staff site for both brands: Seloka keeps its own customer website, but its requests are handled in the same staff site as Nifayyi's. Each staff account sees only the outlet(s) it is assigned to. Customer menus and sites stay separate (brand separation still applies to customers).
- Staff sign-in: the system has its own staff accounts, created for each staff member (role-based: Event, Admin, Manager) during development. The nfy-hub attendance sign-in is dropped; linking to it is a later option only if the company asks. Supersedes the 16 Nov "use the attendance system account" rule.
- Seloka build order: Seloka is not built yet. Nifayyi is finished first, then its features are copied to the Seloka site with Seloka's own menu and theme.

## Decided rules (user, 20 Nov 2026)

- No customer booking link (user, after asking their supervisor, 20 Nov 2026; supersedes the 16 Nov booking-link answer to Q7). After submitting, the customer sees a confirmation with their reference number only: no status page, no self-service cancel, no extra page and no automated message. To check or cancel, the customer messages the outlet on WhatsApp with the reference, and staff look it up and cancel it in the staff view. Only staff change a booking's status. The success-screen wording still needs the user's approval.

## Decided rules (user's supervisor, via the user, 20 Nov 2026: rooms, sections, minimum group)

- Main dining area, every outlet: customers no longer choose a section. Step 1 shows one "Main dining area" card with a radio button and the note that staff choose a section for them. At Warung Kafe (and Seloka's outlets when built) it is the only card and is chosen automatically on load. At Warung Theater it sits beside the Private Room and Dining Hall, which customers can still request. Supersedes "customers pick a section" (17 Nov). The Warung Theater RM300 deposit stays but is not shown on the website (user, 20 Nov 2026): staff tell the customer when they ask about payment. Warung Kafe has no deposit.
- Equipment in the main dining area (changed the same day, user): customers cannot add equipment there on the website. Only Section S (and the upstairs rooms) has a microphone and projector, and the section is staff's call, so staff add equipment in the staff view when they give the group Section S or the customer asks for it (for example in the notes or on WhatsApp). Needs staff editing of extras (step 4).
- Private Room and Dining Hall keep a free arrival time (the customer chooses the minute). Same-day reuse is the supervisor's "one at noon and one at night": staff judge it when they confirm (room bookings stay pending until then), so the system does not force fixed sessions. The 3-hour gap per room (17 Nov) stays the backend's overlap rule.
- No earlier cut-off for event rooms (user, 20 Nov 2026): the Private Room and Dining Hall can be booked for any arrival from 12:00 PM to 11:00 PM, like the main dining area. A short-lived 8:00 PM limit (FE-219) was removed the same day; staff judge late starts when they confirm.
- Main dining area clashes (for example two large preorders at the same time): no capacity rule, because it depends on the time and the number of plates and needs human judgement. All times stay open; staff contact the customer on WhatsApp in the rare case of a clash. Proposed for the staff view (step 2, not yet built): a busy-day view showing each day's preorders, arrival times, guests and plates so staff spot clashes.
- Minimum group: 15 guests at every outlet, including Seloka's Station 18 and Meru.

## Decided rules (user's supervisor, via the user, 20 Nov 2026: open questions)

- Staff cancel reason: a free text box (no fixed list). Staff must type a reason when they cancel. The staff prototype already works this way.
- Cancellation cut-off: a customer may ask to cancel any time before the event day (up to the day before). Staff apply this when the customer asks on WhatsApp; the system does not check it.
- No prefilled WhatsApp message: the staff view only opens a WhatsApp chat with the customer; staff write the message themselves.
- Weekend rates apply on Saturday and Sunday only (confirms the earlier assumption; no public-holiday or Friday rate).
- Warung Kafe: no deposit (not sure, so none for now; the site shows none).
- Extras (equipment, extra hours) do not count toward the minimum spend; only the menu subtotal does (as the site already works).
- Confirmation (user's supervisor, 20 Nov 2026; *superseded 25 Nov 2026, see "Decided rules (user, 24 Nov 2026)"*): main dining area bookings are confirmed at once (all times are open); Private Room and Dining Hall bookings stay pending for staff to decide (unchanged).
- Sections are not recorded (user's supervisor, 20 Nov 2026): staff choose where to seat main dining area groups themselves, at both outlets; the system has no section names or section field. Supersedes the proposed staff "section field".
- Success screen wording (FE-222/FE-225): main dining area "Booking confirmed", "Your reference is NF-XXXX.", "To change or cancel, WhatsApp us with this reference."; event rooms "Request sent", the same reference line, "Our staff will WhatsApp you to confirm the room. To change or cancel, WhatsApp us with this reference."

## Decided rules (user, 23 Nov 2026)

- Review step: the line "Submitting sends a request. The restaurant confirms your reservation afterwards." is removed completely (FE-234).
- *Guest ranges (user, 2 Dec 2026; supersedes the Dining Hall line below and the Private Room 15 minimum):* an event room takes 5 guests fewer than its usual minimum up to 5 more than its usual capacity. Private Room 10 to 30, Dining Hall 35 to 65. Room cards still show the usual ranges (15–25, 40–60). Main dining area unchanged (15 or more). Website and booking server both check it; staff may still enter any number in the staff view.
- Dining Hall guests: 40 is the recommended group, not a block. Choosing the Dining Hall fills in 40; customers may lower it (down to the 15-guest group minimum, which stays) and still submit, with no note (user, same day). The minimum spend still applies as guidance. In the staff view any whole number of guests can be entered, because staff are admins (user, same day, FE-239). Supersedes "Dining Hall minimum 40 guests" (18 Nov).
- Equipment follows the Warung Theater package poster: one option per booking (2 microphones RM50, projector and white screen RM100, or projector, white screen and microphone RM150), on the customer site and in the staff view (FE-236). Supersedes "one booking may have more than one equipment option" (16 Nov, Q22).
- Busy-day counts follow Grab and Odaring: "x items" counts every item ordered, dishes and drinks (FE-237).
- Staff view: no combined view across outlets. Each staff account belongs to one outlet and sees only that outlet's requests, search results, busy days and request pages; Warung Theater @ Cathay and Warung Kafe are separate views (FE-238). Narrows the 19 Nov "outlet(s)" rule to one outlet per account until the user says otherwise.

## Decided rules (user, 23 Nov 2026, later)

- Main dining area bookings are stored in the backend with no room (no room record, no section, no equipment from the customer; staff add equipment). (Confirmed at once until 25 Nov 2026; now pending until staff give the section.) The Warung Theater RM300 deposit is not shown to the customer and whether it is stored per booking is undecided (BACKEND.md BE-020).
- Dining Hall 40 guests stays website wording only (not a stored value for now); the user may change this later (BACKEND.md Q28).
- An empty basket cannot be submitted (website and backend refuse it).
- Backend testing and first deploy use the user's own hosted dev project (personal account), not the company's live account; company accounts, plan, retention and production origins remain open (BACKEND.md Q9, Q17, Q18).
- Website look (FE-240 to FE-263): dishes open in place instead of a pop-up; a set priced by its main choice shows that choice's price without "+"; every basket and review line has Edit (blue); no "x1" or "-" before choices, no add-on price beside choices; sharing glasses start at 0 and must be chosen; forced scrolling only when the next part is off-screen. Details: DESIGN.md.

## Decided rules (user, 24 Nov 2026)

- Booking limits (Q16): 20 submissions per connection per 10 minutes and 10 bookings per phone per day, raised so a customer who makes a mistake can send again.
- Staff sign in with a username and password; the account decides the outlet (a Cathay account opens Warung Theater @ Cathay, a Fair Park account opens Nifayyi Warung Kafe), with no outlet choice at sign-in. One admin account (the user) sees both outlets and switches between them. This narrows the 23 Nov "one outlet per account" rule: staff accounts stay one outlet; the admin is the exception. How sign-in is linked to real accounts is still Q10.
- Staff can change everything on a request except its outlet: date, arrival time, guests, customer name and phone, seating (room or area), section, dish quantities, notes, equipment and room terms, and they can add dishes from the outlet's menu with their choices. Added dishes are priced at the menu price on the day they are added; existing lines keep the price they were ordered at (16 Nov rule). Staff choose the section (Warung Theater main dining: Section A, C or S; elsewhere free text such as tables). A new room or area brings its own minimum spend, deposit and rate, and drops extras it does not offer.
- Main dining area bookings arrive **pending** (user, 25 Nov 2026; replaces "confirmed at once" of 20 and 23 Nov): staff give the group its section (Warung Theater: Section A, C or S; Fair Park: tables or area) and then confirm. The staff view asks for the section when confirming. The customer sees "Request sent" and is told staff will WhatsApp to confirm the table. Event rooms are unchanged (pending until staff confirm).
- Staff set any number of guests when editing (user, 25 Nov 2026: ignore the limit); the website's 15-guest minimum and room capacities do not limit staff. Staff edits keep the customer form's name capitals and phone format. No printed order sheet: the kitchen Excel is the one document.
- Staff view colours work for colour-blind staff (user, 24 Nov 2026): no red against green; confirmed is blue, and every status also has its own icon and word.
- Staff view look: a standard admin layout (sidebar, top bar, cards, tables), the real Nifayyi logo, one system font, no green as a brand colour (green is Seloka's).
- Documents: staff generate the kitchen and bar PRE ORDER Excel file from a request, in the restaurant's own two-sheet layout (Sheet1 the order with VLOOKUP prices, Sheet2 the outlet's price list as Table1). No quotation: the restaurant's quotation is for buffets only (user, 24 Nov 2026). The original sheet's grand total left out the rounding adjustment; the generated sheet rounds the total to 5 sen and counts it.

## Decided rules (user, 25 Nov 2026: staff sign-in, Q10)

- Staff accounts are created by hand by the user (no sign-up page, no link to the attendance app for now; it may be integrated later).
- Sign-in is username and password only (no second step). Accepted by the user knowing it is weaker than password plus code.
- Staff stay signed in between visits (no constant sign-out/sign-in), with security controls kept: the session expires and renews safely, sign-in attempts are limited, and a switched-off account stops working.
- Main dining area section, every outlet (user, 25 Nov 2026): staff type the section or tables in a text box when confirming (any value, e.g. B or C3-C5); not limited to fixed sections. Replaces the A, C, S choice of 17 Nov (briefly B, C, S the same day).
- Staff accounts: one shared account per outlet for now, plus an admin account that can see and change bookings at every outlet (user, 25 Nov 2026).
- Test site (user, 25 Nov 2026; links renamed 26 Nov and again 2 Dec 2026): customer https://nifayyi-reservation-beta.vercel.app, Seloka https://seloka-reservation-beta.vercel.app and staff https://nifayyi-staff-reservation-beta.vercel.app on the user's own Vercel books into the user's own dev Supabase, for the user and their supervisor only; the company setup later starts with a fresh database and no test bookings.
- Leavers: not handled for now (user, 25 Nov 2026: keep it a simple login and logout). Later item.

## Decided rules (user, 1 Dec 2026: staff passwords)

- Staff passwords must be at least 12 characters with a lower-case letter, an upper-case letter, a number and a symbol; Supabase refuses weaker ones. No simple logins such as "Admin / Admin123" on the live site.
- No 2-step login (phone-app code) for now. No "Change password" screen on the staff site (user, 1 Dec 2026): the admin sets and changes passwords in Supabase, where the same rule applies.
- Nobody can sign themselves up; the admin creates every staff account.
- One shared staff account per outlet (user, 1 Dec 2026, option A): for example `fairpark` (Warung Kafe), `cathay` (Warung Theater), `station18`, `meru`, plus one `admin` for all outlets. Known gap the user raised: the activity log then shows the outlet account, not the person. Accepted by the user (1 Dec 2026): no "who is working" name entry (too much work for little practical gain); the log shows the outlet account. Per-person accounts (option B) stay a later option.

## Decided rules (user, 26 Nov 2026: staff changes and editing)

- Guest minimum stays 15 at every outlet on the website; the "−" button stops at 15 (staff are not limited). The exact number per outlet is to be confirmed with the supervisor.
- Staff status changes (step 2b): event rooms cannot be confirmed until step 3 (cancel is allowed); a section can be changed but not emptied; another outlet's booking shows as "not found"; sections up to 60 characters.
- Staff editing (step 2c): no past dates (the 2-day notice does not bind staff); seating, room minimum spend and deposit not editable until rooms open (step 3); equipment can be added to any Warung Theater booking, including the main dining area; a save with no changes is refused.
- Reference number stays as the booking's exact label, shown on the success screen with no extra wording; staff can also find bookings by phone number, so customers need not remember the reference.
- Demo staff passwords are deliberately simple on the user's own dev project (test data only); the company project must use strong passwords.

## Decided rules (user, 26 Nov 2026, session 19: room availability, step 3)

- Keep the existing plan (BACKEND.md 5.5, Q1, Q21): customers can send room requests freely; a pending request blocks nobody. When staff confirm, the room is held for the event time plus a 3-hour gap, so a noon and a 7 PM event in the same room can both be confirmed. A confirm that clashes with a confirmed booking is refused; staff decide (human judgement). Cancelling frees the time. (A whole-day block was considered and dropped the same day.)
- No availability calendar on the website for now.
- A pending room request stays until staff confirm or cancel it by hand; no automatic release. No separate room request limit; the site-wide limits apply (customers get the link from staff).
- Minimum spend counts food and drinks only, not equipment or extra hours. No extra hint about this on the website.

## Decided rules (user, 26 Nov 2026: staff edit of seating and extra hours, BE-037)

- Staff can move a booking between the main dining area, the Private Room and the Dining Hall, and set extra hours 0 to 6 (rooms only). The held time and totals follow; a clash with a confirmed booking is refused.
- Extra hour stays RM100, as on the Warung Theater event package poster. A changed number of hours keeps the booking's stored hourly price.
- Moving a room booking between a weekday and a weekend switches it to that day's minimum spend and deposit.
- Moving a booking into a room clears its section; equipment stays on the booking when it moves.

## Decided rules (user, 27 Nov 2026: staff edit of room bookings, FE-319)

- Staff can add, change or remove equipment on Private Room and Dining Hall bookings (one option, as on the website); Theater main dining keeps equipment for Section S.
- A room booking has no section or tables; the box shows only for the main dining area.

## Implemented frontend (unchanged)

1. Visit details: Nifayyi outlets only; outlet/date/arrival/guests. Malaysia timezone, noon–11 PM inclusive, any minute (user, 18 Nov 2026, FE-177; was 15-minute choices), AM/PM, positive whole guests. Dine-in or takeaway choice added (FE-061), takeaway since removed (FE-116, 16 Nov 2026); Theater room choice with capacity limit (FE-063); no availability yet.
2. Preorder: outlet-specific snapshot menus, search/category groups, image detail popups, required and nested customisations, quantities and calculated basket. No card add controls. Chef Recommendation browse section removed. Warn before outlet change clears basket.
3. Review: name, validated phone, optional auto-growing special requests; no email. Configured dishes and subtotal; optional RM150 equipment bundle only; SST and dine-in service charge shown on the menu subtotal (FE-061); Theater minimum spend (guidance) and deposit shown, extras selectable (FE-063). Copy currently says submission is a request, not a confirmation — must change once the backend enforces availability.

Submission is disabled without a real backend endpoint. No reference/success is fabricated. Reload clears React state; no customer data is persisted.

## Data and integration

142 Kafe and 183 Theater source records/photos imported; 324 of 325 Odaring mappings verified; SET JIMAT WESTERN (2 pax) since replaced by the two free-drink sets (FE-109). Seloka menu data imported 13 Nov 2026 (Meru from Odaring, Station 18 Zeoniq-only draft) but no Seloka website view is built yet. Station 18 has its own menu from its Zeoniq e-Order page (27 Nov 2026, FE-324; replaces the 16 Nov plan to use Meru's items). Each brand's menus are kept in separate files and never combined (user decision, 16 Nov 2026): the Nifayyi site cannot load Seloka menus. Snapshot data does not auto-sync; nfy-hub/Zeoniq integration not yet available. See customer-view/src/data/README.md.

PostgreSQL is selected. Backend: Supabase (Postgres, staff Auth, Row Level Security); the frontend is hosted on Vercel (user, 13 Nov 2026). Schema, server logic placement and credentials are not yet built; the plan is BACKEND.md (the 13 Nov draft in tmp/overnight-2026-11-13/ is history only). Prices, charges, availability and request contents must be validated/recalculated on a trusted server.

## Next milestone / unresolved

Focus: customer submits an order, server validates/reprices and saves it atomically with room-availability check, staff view and edit in a protected admin view.

To confirm: real room photos; gap length between events; nfy-hub/Zeoniq menu access (staff sign-in no longer depends on it, 19 Nov 2026); retention period and personal-data contact; Excel export format; production domains; reference format. Preserve original branding and the incremental React/TypeScript/CSS learning workflow.

- Entry route (user, 12 Nov 2026): customers first message the outlet on WhatsApp, and staff reply with the link to this website. So the site does not show a "WhatsApp us" fallback. Likely implication (not measured): most visitors open it on a phone; WhatsApp hands links to the phone's own browser (Chrome or Safari), not an in-app browser.
