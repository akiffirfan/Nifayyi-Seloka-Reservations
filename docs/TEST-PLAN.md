# Test plan — Nifayyi and Seloka reservations (local)

Written 1 December 2026. For anyone testing this project on the local machine: the user, a teammate, or an AI agent
driving a browser. Every business rule in [PRODUCT.md](../PRODUCT.md) has at least one test below, most have several.
Run the whole plan before go-live and after any big change. Phone first, then desktop.

**Money is checked to the sen in every test that shows a price.** The expected amounts in section 2 were worked out
twice, by the website's own pricing code and by a separate plain formula, and they agree for every row. If the
screen, the saved booking or the Excel file differs by even 1 sen, the test fails.

---

## Contents

1. [How to run](#1-how-to-run)
2. [Money rules and worked answers](#2-money-rules-and-worked-answers)
3. [People (personas)](#3-people-personas)
4. [Devices and conditions](#4-devices-and-conditions)
5. [Customer site tests](#5-customer-site-tests)
6. [Staff site tests](#6-staff-site-tests)
7. [Server and security tests](#7-server-and-security-tests)
8. [Simulations: a day in the life](#8-simulations-a-day-in-the-life)
9. [Test data recipes](#9-test-data-recipes)
10. [Result sheet](#10-result-sheet)

---

## 1. How to run

### 1.1 Start everything (local only)

Everything here runs on the developer PC. Never test against the live or company Supabase.

| What | Command (from the project folder) | Address |
|---|---|---|
| Local Supabase (Docker must be running) | `npx supabase start` | API http://127.0.0.1:54321, Studio http://127.0.0.1:54323 |
| Nifayyi customer site | `cd customer-view` then `npm run dev` | http://127.0.0.1:5173 (`/warung-kafe`, `/warung-theater`) |
| Seloka customer site | `cd customer-view` then `npm run dev:seloka` | http://127.0.0.1:5175 (`/meru`, `/station-18`) |
| Staff site | `cd customer-view` then `npm run dev:staff` | http://127.0.0.1:5174 |
| Built versions (for speed tests) | `npm run build:nifayyi` then `npm run preview` | http://127.0.0.1:4173 |

Customer bookings only reach the local booking function from the development addresses above (ports 5173 and
5175). A built preview on port 4173 shows "We couldn't verify whether your request arrived" when submitting; that is
expected (its address is not on the allowed list) and nothing is saved.

### 1.2 Clean start

1. `npx supabase db reset` — rebuilds the database with the real menus and outlets and no bookings. This deletes every
   local staff account and booking.
2. Give the booking function its local database password again (a reset clears it). Ask the developer, or run the
   one-line `ALTER ROLE app_submitter PASSWORD ...` with the password from the git-ignored `supabase/functions/.env`.
3. Create the staff test accounts (recipe 9.1).
4. Seloka outlets start **closed** after a reset. Open them for Seloka tests (recipe 9.2), close them afterwards.

### 1.3 Automatic checks (run first, every time)

| Check | Command | Must show |
|---|---|---|
| Site tests | `cd customer-view` then `npm test` | `fail 0` |
| Type check | `npm run typecheck` | no errors |
| Booking server tests | `npx deno test --allow-all --config supabase/functions/submit-preorder-nifayyi/deno.json supabase/functions/tests/` | `0 failed` |
| Database tests (clean database only) | `npx supabase test db` | `Result: PASS` |
| Database checker | `npx supabase db advisors --local` | `No issues found` |

The database tests expect an empty database: run them right after `db reset`, before adding test bookings.

### 1.4 Phone testing

Use a real Android phone over USB (Chrome, USB debugging on): `adb reverse tcp:5173 tcp:5173` (and 5174, 5175, and
**54321** so the phone reaches local Supabase), then open `http://localhost:5173/warung-kafe` in the phone's Chrome.
An iPhone or a desktop browser's phone mode (DevTools device toolbar, 390 × 844) is the fallback; note which one you used.

### 1.5 How to record

Fill one row per test in the result sheet (section 10): test ID, device, PASS / FAIL, and for every FAIL what you saw,
a screenshot, and the booking reference if one was made. Money tests: write the amounts you saw next to the expected ones.

---

## 2. Money rules and worked answers

### 2.1 The rules (PRODUCT.md)

| Rule | Value |
|---|---|
| Nifayyi (Warung Kafe, Warung Theater) | **6% SST + 6% service charge** |
| Seloka (Meru, Station 18) | **No SST** (prices include tax) + **6% service charge** |
| What the charges apply to | Menu subtotal **plus** extras (equipment, extra hours) |
| Rounding | Each charge on its own, to the nearest sen; half a sen goes up |
| Total | Menu subtotal + extras + SST + service charge |
| Dish price | Base price + every chosen option's price × its count; a set "priced by its choice" has base RM0 |
| Minimum spend (Theater rooms only) | Guidance, not a block. Compared with the **menu subtotal only** (no extras, no SST, no service) |
| Weekend | Saturday and Sunday only (no Friday, no public holidays) |
| Private Room | Minimum spend RM500 weekday / RM1,000 weekend; deposit RM300 / RM500; 3 hours; usually 25 guests (30 on request) |
| Dining Hall | Minimum spend RM1,200 / RM3,000; deposit RM600 / RM1,500; 3 hours; 40 suggested, usually up to 60 |
| Theater main dining area | No minimum spend; RM300 deposit **not shown** to the customer and **not stored** per booking (undecided, BACKEND.md BE-020); staff tell customers when asked |
| Warung Kafe, Seloka | No minimum spend, no deposit, no rooms, no equipment |
| Equipment (rooms; staff can also add at Theater main dining) | One option: 2 microphones RM50, projector & white screen RM100, projector, white screen & microphone RM150 |
| Extra hours (rooms only) | RM100 per hour, 0 to 6 |
| Staff edits | Existing lines keep their ordered price; an added dish uses today's menu price |
| Kitchen Excel | Total rounded to the nearest 5 sen, with the rounding shown as its own line |

**Formula to check any total by hand:**
`base = menu subtotal + extras` → `SST = round(base × 6%)` (Seloka: 0) → `service = round(base × 6%)` →
`total = base + SST + service`. "round" means to the nearest sen; .5 sen goes up.

**Half a sen never happens with today's menus.** Every price ends in .90 or .00, so 6% of any basket never lands on
exactly x.5 sen. The rounding tests below cover rounding down (x.4) and up (x.8).

### 2.2 Customer bookings — expected amounts

Visit dates: **Wed 9 Dec 2026** (weekday), **Sat 12 Dec 2026** and **Sun 13 Dec 2026** (weekend). Pick a date at least
2 days after the day you test; if the dates above have passed, use any Wednesday and Saturday and the same amounts apply.

| ID | Where / seating / day | Order | Menu subtotal | Extras | SST | Service | **Total** | Min spend (shortfall) | Deposit |
|---|---|---|---|---|---|---|---|---|---|
| M01 | Warung Kafe, main dining, Wed | 1 × COLESLAW (RM7.90) | RM7.90 | — | RM0.47 (47.4 sen ↓) | RM0.47 | **RM8.84** | — | — |
| M02 | Warung Kafe, main dining, Wed | 2 × COLESLAW | RM15.80 | — | RM0.95 (94.8 sen ↑) | RM0.95 | **RM17.70** | — | — |
| M03 | Warung Kafe, main dining, Wed | 15 × COLESLAW | RM118.50 | — | RM7.11 | RM7.11 | **RM132.72** | — | — |
| M04 | Warung Kafe, main dining, **Sat** | 3 × SET JIMAT LOKAL (free drink): Salted Egg Yolk Chicken Rice (RM19.90) + Nifayyi White Coffee (Cold); 2 × COLESLAW | RM75.50 | — | RM4.53 | RM4.53 | **RM84.56** | — | — |
| M05 | Warung Kafe, main dining, Wed | 2 × EVIAN STILL WATER (750ML) RM14.00 with 4 sharing glasses (free); 1 × CHICKEN NUGGETS RM18.90 | RM46.90 | — | RM2.81 (281.4) | RM2.81 | **RM52.52** | — | — |
| M06 | Warung Kafe, main dining, **Sun**, 40 guests | 20 × NASI AYAM PENYET RM25.90; 10 × CHICKEN NUGGETS RM18.90; 10 × COLESLAW RM7.90 | RM786.00 | — | RM47.16 | RM47.16 | **RM880.32** | — | — |
| M07 | Warung Theater, main dining, Wed | 2 × CRISPY CHICKEN CHOP W SPAGHETTI AGLIO OLIO SPICY RM28.90; 1 × KANDAR KAW KAW (free drink): Nasi Kandar Ayam Varuval (RM17.90) + Teh O (Cold) | RM75.70 | — | RM4.54 (454.2) | RM4.54 | **RM84.78** | none | none on the booking (RM300 told by staff, **not shown**) |
| M08 | Warung Theater, **Private Room**, Wed, 25 guests | 15 × CRISPY CHICKEN CHOP … RM28.90 | RM433.50 | — | RM26.01 | RM26.01 | **RM485.52** | RM500 (**RM66.50 short**) | RM300 |
| M09 | Warung Theater, **Private Room**, **Sat**, 25 guests | same as M08 | RM433.50 | — | RM26.01 | RM26.01 | **RM485.52** | RM1,000 (**RM566.50 short**) | RM500 |
| M10 | Warung Theater, **Private Room**, Wed, 20 guests | 18 × CRISPY CHICKEN CHOP …; projector, white screen & microphone RM150; 2 extra hours RM200 | RM520.20 | RM350.00 | RM52.21 (5221.2) | RM52.21 | **RM974.62** | RM500 (**met**: RM520.20, extras not counted) | RM300 |
| M11 | Warung Theater, **Dining Hall**, Wed, 40 guests | 40 × CRISPY CHICKEN CHOP … | RM1,156.00 | — | RM69.36 | RM69.36 | **RM1,294.72** | RM1,200 (**RM44.00 short**) | RM600 |
| M12 | Warung Theater, **Dining Hall**, **Sun**, 60 guests | 104 × CRISPY CHICKEN CHOP …; 2 microphones RM50; 6 extra hours RM600 | RM3,005.60 | RM650.00 | RM219.34 (21933.6 ↑) | RM219.34 | **RM4,094.28** | RM3,000 (**met**) | RM1,500 |
| M13 | Warung Theater, **Dining Hall**, **Sat**, **15 guests** | 1 × CHEESE PASTA SALAD RM9.90; projector & white screen RM100; 1 extra hour RM100 | RM9.90 | RM200.00 | RM12.59 (1259.4) | RM12.59 | **RM235.08** | RM3,000 (**RM2,990.10 short**) | RM1,500 |
| M14 | Seloka **Station 18**, Wed | 1 × NASI LEMAK CLASSIC RM8.90 | RM8.90 | — | **RM0.00** | RM0.53 (53.4 ↓) | **RM9.43** | — | — |
| M15 | Seloka **Station 18**, **Sat**, 20 guests | 20 × NASI LEMAK CLASSIC | RM178.00 | — | **RM0.00** | RM10.68 | **RM188.68** | — | — |
| M16 | Seloka **Meru**, Wed | 3 × NASI LEMAK AYAM CRISPY PREMIUM (WHOLE LEG CHICKEN) RM16.90, each with SAMBAL SOTONG (+RM7.50) and TELUR MATA (+RM2.00) = RM26.40 a plate | RM79.20 | — | **RM0.00** | RM4.75 (475.2) | **RM83.95** | — | — |
| M17 | Warung Kafe, main dining, Wed | 999 × COLESLAW (highest quantity on one line) | RM7,892.10 | — | RM473.53 (47352.6 ↑) | RM473.53 | **RM8,839.16** | — | — |

Notes on reading the table: "↓" / "↑" show the exact unrounded charge in sen and which way it rounded.
On the customer site the **deposit and minimum spend show only for the Private Room and Dining Hall**; the Theater
main dining RM300 deposit must **not** appear anywhere on the customer site, and is not saved on the booking (undecided).

### 2.3 Staff edits — expected amounts

Start from the booking in the "From" column (make it with the customer site or recipe 9.3), make the change, save.

| ID | From | Change | Menu subtotal | Extras | SST | Service | **New total** | Also check |
|---|---|---|---|---|---|---|---|---|
| E01 | M03 | COLESLAW quantity 15 → 20 | RM158.00 | — | RM9.48 | RM9.48 | **RM176.96** | line keeps RM7.90 each |
| E02 | M01 | Add 2 × COLESLAW from the menu (new line) | RM23.70 | — | RM1.42 | RM1.42 | **RM26.54** | 2 lines: 1 + 2 |
| E03 | M08 | Add projector & white screen | RM433.50 | RM100.00 | RM32.01 | RM32.01 | **RM597.52** | shortfall still RM66.50 (equipment not counted) |
| E04 | M08 | Move date Wed → Sat (food unchanged) | RM433.50 | — | RM26.01 | RM26.01 | **RM485.52** | min spend → RM1,000, deposit → RM500 |
| E05 | M10 | Extra hours 2 → 6 | RM520.20 | RM750.00 | RM76.21 | RM76.21 | **RM1,422.62** | extra hour stays RM100 each |
| E06 | M11 | Move Dining Hall → Private Room | RM1,156.00 | — | RM69.36 | RM69.36 | **RM1,294.72** | min spend RM500 now **met**, deposit RM300 |
| E07 | M07 | Add 2 microphones (staff, Theater main dining) | RM75.70 | RM50.00 | RM7.54 | RM7.54 | **RM140.78** | allowed for staff only |
| E08 | M14 | NASI LEMAK CLASSIC 1 → 3 (Seloka) | RM26.70 | — | **RM0.00** | RM1.60 (160.2) | **RM28.30** | still no SST |
| E09 | M06 | CHICKEN NUGGETS 10 → 0 (line removed) | RM597.00 | — | RM35.82 | RM35.82 | **RM668.64** | 2 lines left |
| E10 | M04 | Add 1 × COLESLAW | RM83.40 | — | RM5.00 | RM5.00 | **RM93.40** | — |
| E11 | M10 | Remove the equipment | RM520.20 | RM200.00 | RM43.21 | RM43.21 | **RM806.62** | 2 extra hours stay |

### 2.4 Kitchen Excel rounding (nearest 5 sen)

| Booking total | Excel "Rounding" line | Excel total |
|---|---|---|
| RM8.84 (M01) | +RM0.01 | RM8.85 |
| RM17.70 (M02) | RM0.00 | RM17.70 |
| RM132.72 (M03) | −RM0.02 | RM132.70 |
| RM84.56 (M04) | −RM0.01 | RM84.55 |
| RM485.52 (M08) | −RM0.02 | RM485.50 |
| RM974.62 (M10) | −RM0.02 | RM974.60 |
| RM4,094.28 (M12) | +RM0.02 | RM4,094.30 |
| RM9.43 (M14) | +RM0.02 | RM9.45 |
| RM8,839.16 (M17) | −RM0.01 | RM8,839.15 |

Rule of thumb: last digit 1–2 rounds down to 0, 3–4 up to 5, 6–7 down to 5, 8–9 up to 10.

---

## 3. People (personas)

Each test names who is testing, so the tester behaves like that person.

**Customers**

| ID | Person | Device | How they behave |
|---|---|---|---|
| P1 | **Mak Cik Rosnah**, 58, first online booking, organising a family kenduri | Cheap Android, large text | Reads slowly, taps twice when nothing seems to happen, presses Back often, types phone as "012 3456789" |
| P2 | **Hafiz**, 24, student, booking for his batch | iPhone, mobile data | Fast, impatient, double-taps buttons, edits the order many times, uses search |
| P3 | **Ms Tan**, office admin booking a company dinner in the Dining Hall | Office desktop, Chrome | Careful, checks every price against a calculator, compares weekday vs weekend, adds a projector |
| P4 | **Encik Kamal**, regular customer at Warung Kafe | Android | Books the same order every month, wants it quick, writes long notes ("no MSG, 2 kids, 1 wheelchair") |
| P5 | **Jason**, visiting from Singapore | iPhone | Uses a +65 number, unfamiliar with Malay dish names, books Seloka |
| P6 | **Aina**, colour-blind (red/green) | Android | Relies on words and icons, not colours |
| P7 | **Pak Din**, uses a screen reader / keyboard only | Desktop with keyboard | Never uses the mouse; needs headings, labels and focus to work |
| P8 | **Siti**, on a weak connection in a kampung | Android, slow 3G, signal drops | Pages load slowly; sometimes goes offline mid-submit |
| P9 | **Prankster** | Any | Types nonsense, emoji names, 0 or 99999 guests, tries past dates, edits the page to change prices |
| P10 | **Indecisive Izzah** | Android | Changes outlet, date and dishes back and forth, leaves and comes back, refreshes the page |

**Staff**

| ID | Person | Device | How they behave |
|---|---|---|---|
| S1 | **Fair Park counter staff** (`fairpark` account) | Shop Android phone and the counter PC | Busy; confirms bookings between customers; types short sections like "B" or "C3-C5" |
| S2 | **Cathay event coordinator** (`cathay` account) | Office desktop | Handles rooms, equipment, extra hours, room clashes, the kitchen Excel |
| S3 | **Admin / manager** (`admin` account) | Desktop and phone | Switches between outlets, checks everything, edits totals, cancels on WhatsApp requests |
| S4 | **Seloka staff** (`station18`, `meru` accounts) | Phone | Only sees Seloka; checks no SST is added |
| S5 | **New staff on day one** | Phone | Tries wrong passwords, gets lost, presses Back, opens the wrong booking |
| S6 | **Two staff at once** | Two devices | Both open and change the same booking at the same time |

---

## 4. Devices and conditions

Run every customer test marked **[P]** on a phone, **[D]** on a desktop, **[PD]** on both. Phone is the priority:
customers come from a WhatsApp link.

| Code | Device | Size | Notes |
|---|---|---|---|
| PH1 | Real Android phone, Chrome | about 375 × 720 | main phone test (USB) |
| PH2 | iPhone Safari (or desktop Chrome phone mode, iPhone 12 Pro) | 390 × 844 | Safari: no browser "leave page" warning |
| PH3 | Small phone (DevTools) | 320 × 640 | nothing may spill sideways |
| TB1 | Tablet (DevTools iPad) | 820 × 1180 | basket panel switches at 1024 px |
| DT1 | Laptop | 1366 × 768 | |
| DT2 | Big screen | 1920 × 1080 | photo sharpness |

Conditions to repeat key tests under: **slow 4G** and **offline** (DevTools Network), **large text** (phone font size
largest), **landscape**, **dark mode on the phone** (site must still be readable), **refresh mid-way**.

---

## 5. Customer site tests

Format: **ID — title** · persona · device · rule. Steps. **Expect:** what must happen.

### 5.1 Front pages and outlet pages

- **C001 — Nifayyi front page** · P1 · [PD]. Open `/`. **Expect:** two large cards (Nifayyi Warung Kafe, Warung Theater @ Cathay), each with its own photo and logo and a "Book" button; no Seloka.
- **C002 — Outlet page from a WhatsApp link** · P1 · [P]. Open `/warung-kafe` directly. **Expect:** the booking for Warung Kafe only, no outlet chooser inside the form.
- **C003 — Theater page** · P3 · [PD]. Open `/warung-theater`. **Expect:** Theater photo (Cathay entrance), Theater logo, room choice (Private Room, Dining Hall, Main dining area).
- **C004 — Seloka front page** · P5 · [PD]. Open the Seloka site `/`. **Expect:** Meru and Station 18 cards in Seloka's black-and-white look; no Nifayyi outlets.
- **C005 — Brand separation** · P9 · [D]. On the Nifayyi site, type `/meru` or `/station-18`. **Expect:** the Nifayyi front page (not a Seloka outlet); a Seloka dish never appears on a Nifayyi page and the reverse.
- **C006 — Unknown address** · P9 · [P]. Open `/abc`. **Expect:** the front page, no error screen.
- **C007 — Tab icon and title** · P2 · [PD]. **Expect:** the right brand icon and a title like "Reservations | Nifayyi".
- **C008 — Dine-in only** · P9 · [PD] · rule: no takeaway. **Expect:** no takeaway, delivery or pick-up choice anywhere on any site.
- **C009 — Staff site hidden** · P9 · [PD] · rule: staff site separate. **Expect:** no link, button or text on any customer page leads to the staff site.
- **C010 — No payment** · P3 · [PD] · rule: payment deferred. **Expect:** no payment, card or deposit-collection step anywhere; deposits are only shown as information (rooms).

### 5.2 Step 1 — Visit details

- **C101 — Warung Kafe seating chosen for you** · P1 · [P]. **Expect:** one "Main dining area" card, already selected, with "Staff will choose a section for you."; legend "Seating".
- **C102 — Theater seating choice** · P3 · [PD]. **Expect:** "Choose your room or area": Private Room and Dining Hall (upstairs, 3 hours, weekday/weekend minimum spend and deposit shown) and Main dining area (no price, no deposit shown).
- **C103 — Earliest date is 2 days ahead** · P2 · [PD] · lead time 2 days. Open the date picker on day D. **Expect:** D and D+1 greyed and untappable, D+2 is the first tappable day; the month-back arrow is off on the first bookable month.
- **C104 — Date picker by keyboard** · P7 · [D]. Arrow keys, Page Up/Down, Escape. **Expect:** moves days/months, Escape closes, the chosen date fills the field (DD/MM/YYYY).
- **C105 — Arrival time limits** · P1 · [P] · noon–11 PM. Open the time picker. **Expect:** AM greyed; 12:00 PM to 10:59 PM any minute; at 11 PM only :00; PM preselected; Done enabled only once a bookable time is chosen.
- **C106 — Seloka last arrival** · P5 · [P] · Seloka 10 PM. **Expect:** latest time 10:00 PM at Meru and Station 18 (11 PM greyed).
- **C107 — Guest minimum** · P1 · [P] · rule 2 Dec 2026: main dining 15, Private Room 10, Dining Hall 35. **Expect:** main dining: "−" stops at 15; typing 14 shows "Minimum 15 guests. Smaller groups can walk in." and Continue does not move on. Private Room: "−" stops at 10. Dining Hall: "−" stops at 35.
- **C108 — Guests nonsense** · P9 · [PD]. Type 0, −5, 2.5, "abc", 100000. **Expect:** each is refused with a clear message; never moves on with an invalid number.
- **C109 — Private Room a little over** · P3 · [PD] · rule 2 Dec 2026. Private Room, 28 guests, then 12. **Expect:** no note and no error for either; can continue.
- **C110 — Private Room outside 10–30** · P3 · [D] · rule 2 Dec 2026. 31 guests, then 9. **Expect:** "The Private Room is for 15–25 guests." under Guests; Continue does not move on.
- **C111 — Dining Hall fills 40** · P3 · [PD] · rule 2 Dec 2026. Choose Dining Hall. **Expect:** guests jump to 40; 35 is allowed with no note; 34 shows "The Dining Hall is for 40–60 guests." and Continue does not move on.
- **C112 — Dining Hall above 60** · P3 · [D] · rule 2 Dec 2026. 65 guests, then 66. **Expect:** 65 accepted with no note; 66 shows "The Dining Hall is for 40–60 guests.".
- **C113 — Main dining no maximum** · P4 · [P]. 120 guests at Warung Kafe. **Expect:** accepted, no note.
- **C114 — Missing fields** · P2 · [P]. Tap Continue with no date. **Expect:** the page scrolls to the first missing field and names it; no move to step 2.
- **C115 — Today shown** · P10 · [P]. Leave the page open past midnight, then continue. **Expect:** a date that has become too close is refused (validation rechecks the date).
- **C116 — Room photos** · P3 · [PD]. Tap a room photo. **Expect:** gallery opens with large photo, small previews, next/previous, close by X, Escape or Back; photos sharp on desktop.
- **C117 — Large text** · P1 · [P]. Phone font largest. **Expect:** nothing cut off or overlapping; buttons still tappable.

### 5.3 Step 2 — Preorder (menu)

- **C201 — Menu appears** · P2 · [PD]. Continue from step 1. **Expect:** "Loading the menu…" at most briefly, then all category sections; Warung Kafe 144 dishes, Theater about 170 in the list.
- **C202 — Menu download fails** · P8 · [P]. Before tapping Continue, set Offline (DevTools) or block the menu file. **Expect:** "The menu could not load. Check your connection, then try again."; going online and tapping "try again" shows the menu; nothing in the basket is lost.
- **C203 — Category bar** · P2 · [P]. Scroll the menu. **Expect:** the tab of the section in view is underlined; tapping a tab jumps to that section; the chevron opens the full list.
- **C204 — Search** · P5 · [PD]. Search "nasi", then "COLESLAW", then "zzz". **Expect:** matching dishes only; "zzz" shows nothing found; clearing restores the menu; the first result appears just under the bar.
- **C205 — Plain dish add** · P4 · [P]. Add COLESLAW. **Expect:** bottom bar "1 · View your preorder · RM 7.90".
- **C206 — Set dish needs its choice** · P1 · [P]. Open SET JIMAT LOKAL (free drink), tap Add without choosing. **Expect:** the missing choice is highlighted with words (not colour alone); cannot add until chosen.
- **C207 — Set price display** · P3 · [PD]. Look at SET JIMAT LOKAL. **Expect:** shows "from RM 17.90"; choosing Salted Egg Yolk shows RM 19.90 with no "+" on that main choice.
- **C208 — Sharing glasses** · P4 · [P]. EVIAN STILL WATER (750ML). **Expect:** glasses start at 0, up to 4, add RM0.
- **C209 — Add-ons (Seloka)** · P5 · [P]. NASI LEMAK AYAM CRISPY PREMIUM, open the folded "Lagi Syok Bila Ada" group, tick SAMBAL SOTONG and TELUR MATA. **Expect:** each add-on is a tick box (one of each); plate price RM26.40 (RM16.90 + RM7.50 + RM2.00).
- **C210 — Same dish, different choices** · P2 · [P]. Add KANDAR KAW KAW with Madu, then with Varuval. **Expect:** two separate basket lines (RM19.90 and RM17.90).
- **C211 — Quantity stepper** · P2 · [P]. Double-tap "+" quickly. **Expect:** quantity follows each tap exactly; never jumps by mistake.
- **C212 — Note for the kitchen** · P4 · [P]. Add a note "no chili" to a dish. **Expect:** the note shows on the basket line and later on review and in the staff view.
- **C213 — Edit a basket line** · P10 · [P]. In the basket, tap a line, change its choice. **Expect:** the line updates in place; total recalculates.
- **C214 — Remove and clear** · P10 · [P]. Remove one line; then "Clear all". **Expect:** a confirmation before clearing; afterwards no order bar and Continue is not available.
- **C215 — Empty basket cannot continue** · P9 · [P] · rule: empty basket refused. **Expect:** "Continue to Review" is outlined/disabled with no dishes.
- **C216 — Basket on phone vs desktop** · P2/P3 · [P] [D]. **Expect:** phone: full-screen basket with a back arrow (phone Back closes it); desktop (≥1024 px): basket panel on the right.
- **C217 — Photos load as you scroll** · P8 · [P]. Slow 4G, scroll the whole menu. **Expect:** photos appear as you reach them; Network shows `/menu-480/` files of about 25–75 KB; total for the whole Warung Kafe menu about 5 MB (it was about 20 MB before 1 Dec 2026).
- **C218 — Money in the basket** · P3 · [PD]. Build M06's order. **Expect:** subtotal RM 786.00 on the bar and in the basket.
- **C219 — "Unavailable today" dishes still orderable** · P4 · [P] · rule: menu availability (17 Nov). **Expect:** a dish marked unavailable on Odaring today can still be added (the kitchen prepares it for the visit); an option marked unavailable inside a dish cannot be chosen.

### 5.4 Step 3 — Review and submit

- **C301 — Review shows everything** · P3 · [PD]. **Expect:** visit strip with Edit, every dish with its choices and line total, menu subtotal, SST, service charge, estimated total, contact form.
- **C302 — Money M01–M17** · P3 · [PD]. Build each order from section 2.2 (one at a time). **Expect:** every amount on the review step exactly as in the table, to the sen.
- **C303 — Seloka shows no SST** · P5 · [PD]. M14. **Expect:** no SST line (or RM0.00 if shown); the note under the totals reads "6% service charge on menu items. Prices include tax."
- **C304 — Nifayyi charges note** · P4 · [P]. **Expect:** "6% SST and 6% service charge on menu items." (with extras: "on menu items and extras.")
- **C305 — Minimum spend shortfall** · P3 · [PD] · rule 2 Dec 2026 (strict). M08 with name and phone filled. **Expect:** beige box "Add RM 66.50 more to reach the minimum spend." with "Add dishes"; Submit looks grey; tapping it sends nothing, scrolls up to the box and turns its line red with a warning icon: "Minimum spend not reached. Add RM 66.50 more in dishes before you can submit."; after adding 3 more chops the box says "Minimum spend reached." and Submit turns brown and sends.
- **C306 — Minimum spend ignores extras** · P3 · [D]. M10. **Expect:** minimum spend shows as met with RM 520.20 of food; the RM 350 of extras is not counted toward it.
- **C307 — Weekend vs weekday** · P3 · [D]. M08 then M09 (only the date changes), then a **Friday** and a public holiday on a weekday. **Expect:** Saturday and Sunday use RM 1,000 / RM 500; Friday and weekday holidays use the weekday RM 500 / RM 300; totals unchanged (RM 485.52).
- **C308 — Equipment only for rooms** · P9 · [PD]. **Expect:** equipment choice appears only for Private Room and Dining Hall; never at Theater main dining, Warung Kafe or Seloka.
- **C309 — One equipment option** · P3 · [D]. **Expect:** choosing projector replaces microphones (one option at a time); "No equipment" by default.
- **C310 — Extra hours 0–6** · P3 · [D]. **Expect:** 0 by default, cannot go above 6 or below 0; RM 100 each.
- **C311 — Theater main dining deposit hidden** · P9 · [PD]. M07. **Expect:** no deposit and no minimum spend anywhere on the customer site.
- **C312 — Name rules** · P9 · [P]. Empty name; 121 characters; emoji-only name; "  Ahmad  ". **Expect:** empty and over-long refused with a message; extra spaces trimmed; capitals kept as typed.
- **C313 — Phone formats accepted** · P1/P5 · [P]. Try each: `012-345 6789`, `0123456789`, `+60123456789`, `60123456789`, `011-1234 5678`, `015-6342 9736` (015 ranges), `03-2161 5000` (KL landline), `+65 9123 4567`. **Expect:** all accepted; Malaysian mobiles show as `012-345 6789` / `011-1234 5678`; the box lays out the number as you type.
- **C314 — Phone formats refused** · P9 · [P]. `12345`, `abc`, `0000000000`, `03-0739 1524` (not a real KL number), `012 345 6789 ext 2`. **Expect:** each refused with "Enter a valid phone number…" style message; no submit.
- **C315 — Long notes** · P4 · [P]. 2,000 characters. **Expect:** accepted; the box grows with the text; 2,001 refused or cut at 2,000.
- **C316 — Submit (Warung Kafe)** · P4 · [P]. Submit M03. **Expect:** "Request sent", the reference `NF-` + 8 characters, "Our staff will WhatsApp you to confirm…", and the summary list (booking details, dishes, money exactly as M03).
- **C317 — Submit (Theater room)** · P3 · [D]. Submit M10. **Expect:** "Request sent", reference, the room line, minimum spend and deposit in the summary.
- **C318 — Submit (Seloka)** · P5 · [P]. Submit M16 (outlets open, recipe 9.2). **Expect:** reference starts `SL-`; total RM 83.95.
- **C319 — Double-tap Submit** · P2 · [P]. Tap Submit twice fast. **Expect:** exactly one booking saved (check the staff list: one reference).
- **C320 — Offline at submit** · P8 · [P]. Go offline, tap Submit. **Expect:** "We couldn't verify whether your request arrived. Your details are still here. Please try again using this same form."; going online and submitting again saves **one** booking (no duplicate).
- **C321 — Reference copy** · P2 · [P]. Tap the copy button. **Expect:** reference copied; a short confirmation.
- **C322 — Remembered on this phone** · P10 · [P]. Refresh after submitting; come back the next day. **Expect:** the sent request (reference, outlet, date, time only) still shows on this outlet's page until the visit date passes; no name, phone or dishes are kept on the phone.
- **C323 — Review Edit buttons** · P10 · [P]. From review, Edit the visit, then a dish line. **Expect:** returns to the right step with drafts kept, then back to review with changes applied.
- **C324 — No customer cancel or status page** · P10 · [P] · rule: no booking link (20 Nov). **Expect:** the success screen has only the reference and "WhatsApp us with this reference"; no cancel button, status page or account.
- **C325 — Pending until staff confirm** · P4 · [P] · rule: every booking pending (25 Nov). **Expect:** every booking (main dining and rooms) says "Request sent" and arrives in the staff view as Pending.
- **C326 — Two requests, same room and time** · P3 · [D] · rule: pending blocks nobody. Submit two Private Room requests for the same Saturday 7:00 PM, each with at least RM 1,000 of food (weekend minimum spend). **Expect:** both are accepted and saved as Pending (staff decide later, T307).

### 5.5 Back button, leaving, refresh

- **C401 — Phone Back between steps** · P1 · [P]. Step 3 → Back → step 2 → Back → step 1. **Expect:** each Back goes one step back; the basket screen closes before leaving step 2.
- **C402 — Leaving with dishes** · P1 · [P]. On step 1 with dishes in the basket, press the phone's Back. **Expect:** a "leave this page?" sheet; Stay keeps everything.
- **C403 — Leaving with an empty basket** · P2 · [P]. **Expect:** Back leaves normally.
- **C404 — Refresh mid-booking** · P10 · [P]. Refresh on step 2. **Expect:** back to step 1 (nothing half-saved, no fake booking).
- **C405 — Back after "Clear all"** · P10 · [P]. Clear the basket on step 2, Back, Forward. **Expect:** never lands on review with an empty basket.

### 5.6 Accessibility and colour

- **C501 — Colour-blind check** · P6 · [P]. **Expect:** errors and states always have words or icons; nothing relies on red vs green.
- **C502 — Keyboard only** · P7 · [D]. Complete a whole booking with Tab, Enter, Space, arrows. **Expect:** every control reachable, visible focus ring, dialogs trap focus and Escape closes them.
- **C503 — Screen reader labels** · P7 · [D]. **Expect:** buttons and fields have spoken names (for example "Search the menu", "One more COLESLAW").
- **C504 — No sideways scrolling** · P1 · [P] at 320, 375, 390 px. **Expect:** page never wider than the screen on any step.

### 5.7 Speed

- **C601 — First screen** · P8 · [P] slow 4G, built site. **Expect:** step 1 visible in about 2 seconds or less; main code file about 155 KB compressed.
- **C602 — Theater menu data** · P8 · [P]. Scroll the whole Theater menu. **Expect:** about 6 MB in total (it was about 30 MB before 1 Dec 2026).
- **C603 — Room gallery** · P3 · [P]. Open the Dining Hall photos. **Expect:** about 310 KB (it was about 1 MB).

---

## 6. Staff site tests

### 6.1 Accounts and sign-in

- **T001 — Outlet account opens its outlet** · S1 · [PD]. Sign in as `fairpark`. **Expect:** Warung Kafe only; no outlet switch.
- **T002 — Admin switches outlets** · S3 · [PD]. Sign in as `admin`. **Expect:** "Outlet (admin)" box with every outlet; switching changes every page to that outlet.
- **T003 — Wrong password** · S5 · [P]. **Expect:** "Wrong username or password." (never says which part was wrong).
- **T004 — Too many tries** · S5 · [P]. Wrong password many times quickly. **Expect:** "Too many tries. Wait a few minutes, then try again."
- **T005 — Stays signed in** · S1 · [P]. Close the browser, reopen. **Expect:** still signed in.
- **T006 — Sign out** · S1 · [PD]. **Expect:** back to sign-in; Back button does not show bookings again.
- **T007 — Weak password refused** · S3 · [D] · rule: 12+ with lower, upper, number, symbol. In local Studio (Authentication → Add user) try `admin123`, `Admin1234567`, `abcdefghijk1!`. **Expect:** each refused as weak; `Kafe-Fairpark-2026!` accepted.
- **T008 — No sign-up** · S5 · [D]. Try to sign up through the auth endpoint (recipe 9.6). **Expect:** "Signups not allowed".
- **T009 — Demo logins never on a built site** · S5 · [D]. Build the staff site (`npm run build:staff`) and search the files for `admin123`. **Expect:** not found. In `npm run dev:staff` **without** Supabase settings, `admin` / `admin123` still works (development only).
- **T010 — Switched-off account** · S3 · [D]. Set `is_active = false` for `fairpark` (recipe 9.1). **Expect:** that account sees nothing / is refused after reload.

### 6.2 Overview, list, search

- **T101 — Waiting count** · S1 · [PD]. **Expect:** "Needs your confirmation (N)" equals the pending bookings for the outlet; the menu badge and tab title show the same N.
- **T102 — Today card** · S1 · [P]. **Expect:** today's pax and bookings correct.
- **T103 — Filters** · S3 · [D]. Status, date from/to. **Expect:** list matches the filter; cancelled bookings only when asked.
- **T104 — Search by reference** · S1 · [P]. **Expect:** exact match first.
- **T105 — Search by phone** · S1 · [P]. Type `0123456789`, `012-345 6789`, `+60123456789`, last 4 digits. **Expect:** the same booking found each way.
- **T106 — Search by name** · S1 · [P]. Part of the name, any capitals. **Expect:** found.
- **T107 — Other outlet hidden** · S1 · [P]. Search a Theater reference while signed in as `fairpark`. **Expect:** not found.
- **T108 — More than 1,000 bookings** · S3 · [D] (recipe 9.4, 2,000 bookings). **Expect:** upcoming bookings all appear; the waiting count is right (it was 0 before the 1 Dec 2026 fix).
- **T109 — Light list** · S3 · [D]. DevTools Network, filter `rest`. **Expect:** after sign-in only `staff_me` and `staff_preorders`; no `staff_preorder_items` or `staff_preorder_changes` until a booking is opened.
- **T110 — Tab return refresh** · S1 · [D]. Make a booking on the customer site, come back to the staff tab after 15 seconds. **Expect:** the new booking appears without reloading the page.

### 6.3 Calendar

- **T201 — Month view** · S2 · [PD]. **Expect:** each day shows pax, bookings, "N waiting"; cancelled bookings not counted.
- **T202 — Day sheet** · S2 · [PD]. Tap a day. **Expect:** "X pax in N bookings, D dishes to prepare"; each booking with time, pax, name, seating, **Section: X** if set, every dish line, dish count and estimated total; "Open request" button.
- **T203 — Dish count** · S2 · [D]. Compare the day's "dishes to prepare" with the sum of each booking's quantities. **Expect:** equal (drinks count as items).
- **T204 — Day dishes load per day** · S2 · [D]. Network tab: pick a day. **Expect:** one `staff_preorder_items` request for that day's bookings only.
- **T205 — Dishes fail to load** · S2 · [D]. Offline, pick another day. **Expect:** "The dishes could not load. Try again"; online + Try again shows them.

### 6.4 Booking page, confirm, cancel, complete

- **T301 — Booking page** · S1 · [PD]. Open a booking. **Expect:** "Loading…" briefly, then the order (quantities, dishes with choices exactly as the customer saw them, codes, line totals), totals equal to the customer's, contact, notes, seating, activity log starting "Request received by Customer (website)".
- **T302 — Booking fails to load** · S5 · [P]. Offline, open a booking. **Expect:** "Could not load this request. Check the internet connection." with Try again.
- **T303 — Confirm main dining needs a section** · S1 · [P]. Confirm request. **Expect:** asks for "Section or tables"; empty is refused ("Enter the section or tables first."); "B" or "C3-C5" accepted; status "Confirmed" (blue with icon and word); log "Confirmed by fairpark … Section: B".
- **T304 — Section length** · S5 · [P]. 61 characters. **Expect:** "The section is too long. Use 60 characters or fewer."
- **T305 — Change section later** · S1 · [P]. **Expect:** can change, cannot empty; log shows "Section: B to C".
- **T306 — Room has no section** · S2 · [D]. Confirm a Private Room booking. **Expect:** no section box.
- **T307 — Room clash refused** · S2 · [D] (recipe 9.5). Two Private Room bookings 30 minutes apart; confirm the first, then the second. **Expect:** second refused: "Another confirmed booking has the room for part of this time. A booking blocks the room for the event, its extra hours and 3 hours of cleanup…".
- **T308 — Noon and evening both fine** · S2 · [D]. Private Room 12:00 PM (3 h) and 7:00 PM same day. **Expect:** both can be confirmed (12:00–15:00 + 3 h gap ends 18:00).
- **T309 — Extra hours extend the block** · S2 · [D]. 12:00 PM with 2 extra hours, and 7:00 PM. **Expect:** second refused (12:00–17:00 + 3 h = 20:00).
- **T310 — Cancelled frees the room** · S2 · [D]. Cancel the first booking of T307, then confirm the second. **Expect:** allowed.
- **T311 — Cancel needs a reason** · S3 · [P]. **Expect:** empty reason refused; 201 characters refused; reason shown in the log; status "Cancelled".
- **T312 — Complete only from the visit day** · S1 · [P]. Try "Mark completed" before the visit date. **Expect:** "It can be marked completed from the day of the visit." On or after the date it works.
- **T313 — WhatsApp button** · S1 · [P]. **Expect:** opens a chat with the customer's number and **no prefilled message**.
- **T314 — Double-click protection** · S5 · [D]. Double-click Confirm. **Expect:** one confirm, the second click does not press the next button.

### 6.5 Editing

Every edit test also checks: the activity log lists the change in words, totals are recalculated by the server, and
a save with no changes is refused ("Nothing has been changed yet.").

- **T401–T411 — Money edits E01–E11** · S2/S3 · [PD]. Do each row of section 2.3. **Expect:** new total exactly as the table on the Edit window's "Estimated total", on the booking page after saving, and in the database; old lines keep their price.
- **T412 — Add a dish with choices** · S2 · [P]. Edit → search "kaw kaw" → choose Kandar Kaw Kaw with Madu and White Coffee → quantity 2 → Add to order → Save. **Expect:** new line RM 19.90 each; total = old base + RM 39.80 with SST and service recalculated.
- **T413 — Added dish uses today's price** · S3 · [D]. Change a dish price in the local menu data, add it to an old booking. **Expect:** new line at the new price; existing lines unchanged.
- **T414 — Cannot empty the order** · S2 · [P]. Set every quantity to 0. **Expect:** "Keep at least one item. To drop the whole order, cancel the request."
- **T415 — Quantity limits** · S5 · [D]. 1,000, −1, 2.5. **Expect:** "Each quantity must be a whole number from 0 to 999…".
- **T416 — No past dates** · S2 · [D]. Move to yesterday. **Expect:** "The new date is in the past. Choose today or a later date." Today and tomorrow are allowed (the 2-day rule does not bind staff).
- **T417 — Any guests for staff** · S3 · [D]. 5 guests, 200 guests. **Expect:** saved (staff are not limited by 15 or room size); 0 and 10,000 refused.
- **T418 — Arrival time** · S2 · [D]. 11:30 PM. **Expect:** "Choose an arrival time from 12:00 PM to 11:00 PM."
- **T419 — Name and phone kept as typed** · S2 · [D]. Change the phone to `012-987 6543`. **Expect:** saved in the same local format; log says "Phone number changed" without showing numbers.
- **T420 — Move seating** · S2 · [D]. Main dining → Private Room → Dining Hall. **Expect:** minimum spend and deposit follow the new room and the day (weekday/weekend); section cleared when moving into a room; equipment stays.
- **T421 — Extra hours only for rooms** · S2 · [D]. Main dining with extra hours. **Expect:** "Extra hours are only for the Private Room or the Dining Hall. Set them to 0 first."
- **T422 — Two staff at once** · S6 · [D]+[P]. Open the same booking on two devices, save on both. **Expect:** second save refused: "Someone else changed this booking. Reload to see their change."; nothing overwritten silently.
- **T423 — Seloka edit keeps no SST** · S4 · [P]. E08. **Expect:** SST stays RM 0.00.
- **T424 — Discard changes** · S5 · [P]. Change something, Close. **Expect:** "Discard your changes?" with Keep editing / Discard.
- **T425 — Outlet cannot be changed** · S3 · [D] · rule: staff change everything except the outlet. **Expect:** the Edit window has no outlet field; every other field listed in PRODUCT.md (date, time, guests, name, phone, seating, section, quantities, notes, equipment, room terms, add dishes) is editable.
- **T426 — Equipment on rooms** · S2 · [D] · rule 27 Nov. Add, change and remove equipment on a Private Room booking. **Expect:** one option at a time; totals follow E03/E11.

### 6.6 Kitchen Excel

- **T501 — File downloads** · S2 · [D]. Download kitchen Excel on M10 (fill Pre order no., Venue, Prepared by, Position, then Download Excel). **Expect:** a .xlsx file downloads and opens in Excel or Google Sheets.
- **T502 — Content** · S2 · [D]. **Expect:** one sheet (FE-321, 27 Nov: Sheet2 removed at Ms Azren's request) with the order, prices as values, the Sub Total / Service / SST / Rounding Adj. / Grand Total formulas, "Prepared by" and position filled. It shows the customer's phone, as the restaurant's own file does (user decision, 1 Dec 2026, finding F5).
- **T503 — Rounding** · S2 · [D]. Check the totals against section 2.4. **Expect:** rounding line and total exactly as the table.
- **T504 — Formulas agree** · S3 · [D]. **Expect:** Excel's own sum equals the booking's subtotal.

### 6.7 Privacy and separation

- **T601 — Outlet isolation** · S1 · [D]. As `fairpark`, open `#/requests/<a Theater reference>`. **Expect:** "Request not found".
- **T602 — Seloka staff** · S4 · [P]. As `station18`: only Station 18 bookings; no Nifayyi.
- **T603 — Admin switch on a booking page** · S3 · [D]. Switch outlet while a booking is open. **Expect:** goes back to Requests.
- **T604 — Log has no personal data** · S3 · [D]. **Expect:** name/phone/notes changes say only that they changed.

---

## 7. Server and security tests

Use `curl` or a small script against `http://127.0.0.1:54321/functions/v1/submit-preorder-nifayyi` with header
`Origin: http://localhost:5173`, `Content-Type: application/json` and an `Idempotency-Key` (a new UUID each time
unless the test says otherwise). Start from a real payload: submit once from the site with DevTools open and copy the
request body.

- **V001 — Tampered total** · P9. Change `totalSen` to 1. **Expect:** refused (409); nothing saved.
- **V002 — Tampered unit price / name** · P9. Change an item's `unitPriceSen` or `name`. **Expect:** saved at the **menu** price and name; the client's values are ignored.
- **V003 — Unknown dish** · P9. `itemId: "no-such-dish"`. **Expect:** refused (item unavailable).
- **V004 — Cheap option swap** · P9. Send a cheaper option id for an expensive choice. **Expect:** priced by the option actually chosen.
- **V005 — Cross-brand** · P9. Send a Seloka dish or outlet to the Nifayyi function, and the reverse. **Expect:** refused both ways.
- **V006 — Too soon / past / bad time** · P9. Date today, yesterday, `2026-02-30`; time `09:00`, `23:30`, `25:00`. **Expect:** each refused with a field error that does not echo the value.
- **V007 — Guests** · P9 · rule 2 Dec 2026. Main dining 14; Private Room 9 and 31; Dining Hall 34 and 66; 0, 10000, "15". **Expect:** refused (`visit.guests` too_few / out_of_range / invalid_type).
- **V008 — Empty basket** · P9. `items: []`. **Expect:** refused.
- **V009 — Over 100 lines / quantity 1000** · P9. **Expect:** refused.
- **V010 — Same Idempotency-Key twice** · P2. **Expect:** the same reference returned, one booking saved; same key with a different body → 409.
- **V011 — Rate limits** · P9. 21 submissions in 10 minutes from one connection; 11 bookings for one phone in one day. **Expect:** the 21st and the 11th refused (429); the earlier ones saved.
- **V012 — Wrong origin** · P9. `Origin: https://evil.example`. **Expect:** no CORS permission (browser blocks); never `*`.
- **V013 — Huge body** · P9. 1 MB body. **Expect:** refused without crashing.
- **V014 — Seloka closed** · P5. Submit to Seloka while outlets are closed. **Expect:** refused, nothing saved, and the site shows an error instead of a reference (write down the exact wording).
- **V015 — Server money equals site money** · P3. For M01–M17 compare the saved row (`app.preorders`: subtotal_sen, extras_sen, sst_sen, service_charge_sen, total_sen) with section 2.2. **Expect:** identical; `sst_rate_bp` 600 (Seloka 0), `service_charge_rate_bp` 600.
- **V016 — Saved lines add up** · P3. Sum of `quantity × unit_price_sen` over the booking's lines = `subtotal_sen`. **Expect:** equal for every booking.
- **V017 — Database refuses wrong totals** · P9. As postgres, insert a booking whose total ≠ lines + charges. **Expect:** refused at commit (totals check).
- **V018 — Staff can't read other outlets by API** · S1. With a `fairpark` session token, read `staff_preorders` for a Theater reference. **Expect:** no row.
- **V019 — Anonymous reads nothing** · P9. Call the staff views with only the publishable key. **Expect:** refused.

---

## 8. Simulations: a day in the life

Run these as stories, one person per role, with real devices, in order. They connect many tests and catch problems
between steps. Record every reference.

**SIM-1 — Mak Cik Rosnah's kenduri (P1, S1).** Rosnah gets the Warung Kafe link on WhatsApp, opens it on her phone
with large text, picks Sunday 13 Dec, 7:30 PM, 40 guests. She taps Continue twice (C211), searches "nasi", adds 20 ×
NASI AYAM PENYET, 10 × CHICKEN NUGGETS, 10 × COLESLAW (M06), presses Back by accident (C401) and comes back, types her
phone as "012 3456789" (C313), writes "no pedas for kids", submits (C316). **Check:** total RM 880.32 on review, on the
success screen and in the staff view. Fair Park staff confirm with section "C3-C5" on the shop phone (T303); the
calendar for 13 Dec shows "Section: C3-C5" and 40 dishes (T202).

**SIM-2 — Ms Tan's company dinner (P3, S2).** Desktop. Dining Hall, Wednesday, 40 guests, 40 × CRISPY CHICKEN CHOP
(M11): review shows RM 44.00 below the RM 1,200 minimum spend (C305). She adds a projector and 1 extra hour and checks
that the minimum spend does not change (C306). Submit is grey; tapping it scrolls to the red warning (rule 2 Dec 2026).
She adds 2 more chops and submits. The Cathay coordinator moves it to Saturday (T420): minimum
spend RM 3,000, deposit RM 1,500; downloads the Excel (T501–T504) and checks the rounding line.

**SIM-3 — Two parties, one room (P3, S2).** Two customers request the Private Room on the same Saturday at 12:00 PM
and 1:00 PM, each with at least RM 1,000 of food (weekend minimum spend, strict since 2 Dec 2026). Staff confirm the first; the second is refused (T307); staff move the second to 7:00 PM and confirm (T308).

**SIM-4 — Jason from Singapore at Seloka (P5, S4).** Seloka outlets open. iPhone, +65 number, Meru, Wednesday,
M16 order. **Check:** no SST anywhere, RM 83.95, reference `SL-…`, latest arrival 10:00 PM. `meru` staff confirm; the
staff page shows SST RM 0.00 and service RM 4.75.

**SIM-5 — Hafiz the impatient student (P2).** Builds an order, double-taps everything, edits a basket line three
times, removes all and re-adds, goes offline during submit (C320), comes back online and submits again. **Check:** one
booking only, money correct, the request remembered on his phone after refresh (C322).

**SIM-6 — The prankster (P9).** Tries every refused input in C108, C312, C314 and V001–V013. **Check:** nothing
strange is saved; every refusal is calm and clear; no error page; no stack trace.

**SIM-7 — A busy Saturday for staff (S1, S3, S6).** Load 30 bookings for one Saturday (recipe 9.3). Two staff
confirm, edit and cancel at the same time on a phone and the counter PC. **Check:** counts on Overview, list and
calendar always agree; T422 conflict message appears instead of silent overwrites; the cancelled ones drop out of
pax and dish counts.

**SIM-8 — Month end check (S3).** Admin switches between all four outlets, searches by phone, opens 10 random
bookings and recalculates each total by hand with the formula in 2.1. **Check:** every total agrees to the sen.

**SIM-9 — New staff day one (S5).** Wrong password three times, then right; opens the wrong outlet's reference
(not found); tries to complete a future booking (refused); cancels without a reason (refused); closes the edit window
with changes (discard question).

**SIM-10 — Weak signal (P8).** Slow 3G and offline switches at each step: menu loading (C202), photo loading
(C217), submit (C320), staff booking open (T302), calendar day (T205). **Check:** every failure says what happened
and offers a retry; no data lost; no duplicate booking.

---

## 9. Test data recipes

Run SQL with `docker exec -i supabase_db_Nifayyi_Reservation_Customer_Project psql -U postgres` or in local Studio
(http://127.0.0.1:54323 → SQL Editor). Local only. Use invented names and numbers only.

### 9.1 Staff test accounts

Create each user in Studio → Authentication → Add user (email `<username>@staff.nifayyi.internal`, a strong
password, "Auto confirm"), then link it:

```sql
insert into app.staff_members (user_id, username, display_name, role, outlet_id, is_active)
select u.id, v.username, v.display_name, v.role, o.id, true
  from (values ('fairpark', 'Fair Park staff', 'staff', 'nifayyi-warung'),
               ('cathay', 'Cathay staff', 'staff', 'warung-theater'),
               ('station18', 'Station 18 staff', 'staff', 'seloka-station-18'),
               ('meru', 'Meru staff', 'staff', 'seloka-meru'),
               ('admin', 'Admin', 'admin', null)) as v (username, display_name, role, outlet_slug)
  join auth.users u on u.email = v.username || '@staff.nifayyi.internal'
  left join app.outlets o on o.slug = v.outlet_slug;
-- Switch an account off (T010) and back on:
update app.staff_members set is_active = false where username = 'fairpark';
update app.staff_members set is_active = true where username = 'fairpark';
```

### 9.2 Open or close Seloka for testing

```sql
update app.outlets set accepts_preorders = true  where brand = 'seloka';  -- before Seloka tests
update app.outlets set accepts_preorders = false where brand = 'seloka';  -- afterwards
```

### 9.3 Realistic bookings in bulk

Best: make bookings through the real customer site (they carry real dish choices). For volume (busy days, calendar,
lists), insert simple bookings with plain dishes; the database refuses any booking whose totals do not add up, so
every row it accepts is arithmetically right. References use `NF-T` + 7 digits so they are easy to find and delete.
A ready-made script is kept by the developer (scratchpad `seed_load.sql`); ask for it, or adapt:
one booking = one `app.preorders` row (subtotal, SST = floor((subtotal × 600 + 5000) / 10000), same for service,
total) plus its `app.preorder_items` rows, all inside one transaction.

Delete test bookings afterwards:

```sql
delete from app.preorders where reference like 'NF-T%';
```

Do not use dishes that need choices (sets, drinks with glasses) in bulk SQL: without their choices they show RM 0.00
and are not like real website bookings.

### 9.4 Over 1,000 bookings

Use 9.3 with 2,000 bookings spread over the past year and the next two months (for T108). Expect the staff list and
overview to stay correct and quick.

### 9.5 Room clash setup (T307–T310)

Submit two Private Room requests from the customer site for the same Saturday: one at 12:00 PM, one at 1:00 PM
(and a third at 7:00 PM for T308). Then confirm in the staff view in the order the tests say.

### 9.6 Sign-up attempt (T008)

```bash
curl -s -X POST http://127.0.0.1:54321/auth/v1/signup -H "apikey: <local publishable key>" \
  -H "Content-Type: application/json" -d '{"email":"stranger@example.com","password":"Kafe-Fairpark-2026!"}'
```

Expect `signup_disabled`. The local publishable key is shown by `npx supabase status`.

---

## 10. Result sheet

Copy this table into a spreadsheet or a new file for each test run.

| Run date | Tester | Build / commit | Devices used |
|---|---|---|---|
| | | | |

| Test ID | Device | Result (PASS / FAIL / SKIP) | Amounts seen (money tests) | Reference | Notes / screenshot |
|---|---|---|---|---|---|
| C001 | PH1 | | | | |
| … | | | | | |

Summary at the end: number of tests run, passed, failed, skipped; every FAIL with its owner and a re-test date.
A run passes only when **every money test matches to the sen** and no test fails.
