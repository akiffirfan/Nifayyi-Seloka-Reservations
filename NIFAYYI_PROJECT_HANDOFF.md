# Nifayyi Reservation — project handoff to Codex

Prepared: 23 October 2026 (Malaysia).
Source: project conversation available in ChatGPT, including the supplied earlier conversation. This is a detailed contextual handoff, not a verbatim chat export. Screenshots themselves and unprovided source documents are not reproduced. No application code or laptop files have been inspected for this handoff.

## 1. Read this first

The user, Akiff, is preparing a proposal and planning development of a customer-facing private-event reservation and catering pre-order system. Private events involve buffet and/or à la carte arrangements. This project is called Nifayyi Reservation.

The current stage is REQUIREMENTS DISCOVERY. The most recent substantive project task was to list all information to obtain from the event coordinator, beyond the packages offered. Do not assume that those questions have already been answered. The subsequent discussion concerned moving ChatGPT context into Codex in VS Code.

Before implementing anything, inspect the actual local project and reconcile its current state with this dated handoff. Existing files or later user decisions may supersede this document. Ask about genuine conflicts. Do not claim the project has no code merely because none was developed in this conversation.

### Confirmed from the user

- The project concerns customer reservations for PRIVATE EVENTS involving buffet and à la carte.
- Walk-in ordering is already developed using odaring.com. Do not recreate that as the default project scope.
- A link with an existing system is expected; the user described the existing system as having a backend running with Vercel. Exact architecture and integration target are not established.
- The user initially suspected Supabase was the existing database; this was a guess, not a verified fact.
- The user favours using a free online database provider such as Supabase for development, then considering integration later.
- One person will develop the system with AI assistance and open-source examples.
- The user wants thorough research and examples before development, a strong proposal, and a staged implementation order.
- Local laptop development was discussed as the starting approach, followed by a preview for staff review.
- No specific repository, framework, language, database provider, hosting account, domain, or payment gateway was finally selected in the visible conversation.

### Proposed, not company-approved

- A standalone initial prototype using a separate development database and sample data.
- Staff review/approval instead of automatic confirmation.
- Predefined buffet packages and advance à la carte quantities.
- Manual quotation/deposit records in the first version, rather than immediate online payment integration.
- Separate customer-facing booking screens and a protected staff dashboard.
- Existing-system integration estimated separately after interfaces/access are known.
- Event-space conflict prevention as a core requirement.

### Unknown — do not invent answers

Exact outlets in scope; rooms/areas; capacities; opening times; event duration; setup/cleanup buffers; package prices; taxes/charges; deposit percentage; approval authority; cancellation/refund policies; pending-booking hold rules; customer account requirements; notification channels; definitive deadline/budget; production hosting ownership; integration API; required staff roles.

Do not infer event outlets from unrelated sales-report work. Do not turn example guest counts or package names into real business configuration.

## 2. How the understanding evolved

1. Initial request: a reservations and pre-orders website, described as linked with Vercel/current system. The user asked what information to gather for a proposal, including language, deployment accounts and requirements.
2. Database exploration: Wix CMS and Supabase were discussed as possibilities. No selection resulted. The user correctly pushed back against premature database design while the app concept was unclear.
3. Development preference: use a free-tier provider initially; implement detailed integration later. The assistant clarified that Docker packages/runs software; integration generally needs interfaces/APIs, authentication and data agreements. Docker is not itself a connection between systems.
4. Open-source research initially covered restaurant reservations and ordering broadly.
5. User clarified that walk-in ordering already exists through Odaring, narrowing the new project's purpose.
6. User clarified private events with buffet and à la carte, narrowing it further beyond ordinary dining-table bookings.
7. Discussed development time, local environment, implementation sequence and stakeholder questions.
8. Current need: carry all that context into the local VS Code/Codex workflow.

The later private-event clarification supersedes the earlier ordinary-table/ordering assumptions. None of the researched projects was established as a complete drop-in private-event buffet/à la carte solution.

## 3. Product purpose and candidate workflow

Working description: a private-event reservation and catering pre-order system supporting customer enquiries/bookings and staff coordination of event space, food and commercial arrangements.

Proposed customer journey:
Choose outlet/space → enter event type/date/start/end/guest count → choose buffet or à la carte arrangements → submit request → staff review availability and prepare quotation → customer accepts and fulfils agreed confirmation conditions → event preparation → arrival/event → completion and settlement.

An example discussed was a birthday in a private room for 40 guests choosing buffet package A. This was illustrative only.

Clarify the difference between:
- A booking enquiry: customer interest, possibly no space blocked.
- A temporary hold: space reserved for a limited time under a company rule.
- A confirmed reservation: accepted under defined approval/payment conditions.
- A food pre-order for a private event.
- A product order for collection on a future date, which may be outside this project.
- Food ordered during the event, potentially continuing through Odaring.

The word "pre-order" originally could mean collection later today, collection days ahead, or dishes before a dining/event booking. For this project, confirm the private-event meaning instead of inheriting a generic takeaway flow.

## 4. Requirements interview — all 20 areas

Ask the event person to walk through one normal event, one amended event and one cancelled event. Capture actual process and exceptions. For each answer record: answer, confirmed/undecided/needs another person, source/person, date, priority, and follow-up owner. No answers have been supplied yet.

### 1. Current process and problems

Update from Akiff, 23 October 2026: His current understanding is that the event management team handles reservations manually, creating stress and a risk of forgetting tasks/details. He will obtain the detailed current workflow from the event department later. This is a user-reported problem statement, not a completed department interview; exact tools, manual steps, missed items and frequency remain unverified.

- How do enquiries arrive: WhatsApp, calls, walk-in, social media, website?
- Who handles enquiries, prepares quotations and records bookings?
- Where are records kept: Excel, calendar, paper, existing system?
- Main problems: missing details, conflicting bookings, slow replies, payment tracking, food arrangements?

### 2. Event types
- Which events are accepted: birthdays, corporate events, weddings, meetings, others?
- Are ordinary large-group dining bookings different from private events?
- Is external catering included?
- Can an event span several sessions or days?

### 3. Outlets and spaces
- Which outlets accept private events and belong in launch scope?
- Bookable unit: room, area, tables, entire outlet?
- Can spaces be combined or divided?
- Minimum and maximum guests per space?
- Does capacity vary with seating layout or buffet setup?

### 4. Exclusivity and ordinary operations
- Does the booking provide exclusive use?
- Can simultaneous events occur at one outlet?
- Can normal walk-in dining continue?
- Does whole-outlet booking block individual rooms automatically?
- Who decides whether events and normal operations can coexist?

### 5. Dates, times and availability
- Allowed event days/hours?
- Fixed sessions or custom start/end times?
- Minimum/maximum duration?
- Setup and cleanup buffers?
- Blackouts, holidays, maintenance?
- Who maintains availability and how far ahead can customers book?

### 6. Lead times and deadlines
- Minimum advance notice?
- Are last-minute bookings accepted?
- Deadlines for menu, final guests and special arrangements?
- Different rules for buffet, à la carte or external catering?
- Who authorises exceptions?

### 7. Customer information
- Mandatory name, phone, email, company, event purpose, billing details?
- Can organiser and payer be different people?
- Can one customer manage multiple events?
- Guest submission or customer accounts?
- Attachments such as seating plans/event briefs?

### 8. Submission, approval and confirmation
- Does submission create an enquiry, hold or confirmed reservation?
- Who approves?
- Must quotation, acceptance and/or deposit precede confirmation?
- Do pending requests block space, and for how long?
- How are competing requests for the same slot handled?
- Which statuses reflect the actual workflow?

### 9. Guest counts
- Estimated versus guaranteed count?
- When is the final count required?
- Adult/child/other categories counted or charged differently?
- What if actual attendance is higher/lower?
- Minimum chargeable number?
- Who approves late count changes?

### 10. Buffet rules (beyond package names)
- Minimum guests or minimum spend?
- Fixed/customisable menus and approval rules?
- Restrictions on mixing dishes/packages?
- Replenishment, service duration and quantities?
- Kitchen capacity across simultaneous events?
- Dietary/allergen requests accepted versus requiring discussion?

### 11. À la carte
- Advance selections or orders placed during the event?
- Quantities per dish, person or table?
- Can buffet and à la carte coexist in one event?
- Substitution process for unavailable dishes?
- Additional orders handled through Odaring?
- How do advance selections reach the kitchen?

### 12. Pricing and extras
- Per-person, package, dish, room, hourly or minimum-spend calculation?
- Separate room, equipment, decorations and staffing charges?
- Company tax/service-charge/fee rules?
- Weekday/weekend/peak pricing?
- Overtime charges?
- Discount/price-override authority?

### 13. Quotations
- Existing template?
- Instant customer estimate or staff-issued price?
- Validity period?
- Revision process and need to preserve older versions?
- How does the customer accept?
- What agreed details must appear?

### 14. Deposits, payments and invoices
- Required deposit: fixed amount or percentage?
- Deposit and balance deadlines?
- Accepted payment methods?
- Who verifies payment?
- Is proof upload adequate for version one?
- Are invoices/receipts generated elsewhere?
- Late/incomplete payment handling?

### 15. Amendments, cancellation and refunds
- Which date/space/count/menu changes are allowed?
- Deadlines, fees and approvers?
- Revised quotation required?
- Can deposits transfer to a different date?
- Cancellation, refund and no-show rules?
- What if the company cancels or relocates an event?

### 16. Preparation and completion
- Kitchen information and timing?
- Outlet needs: seating, quantities, service times, equipment?
- Existing event instruction sheet?
- Who records arrival, extra guests, additional orders and overtime?
- Who marks complete and settles outstanding charges?

### 17. Roles and permissions
- Event coordinator, outlet manager, kitchen, finance, management roles?
- Outlet-only visibility or cross-outlet access?
- Who approves, cancels, changes prices, verifies payment and refunds?
- Must important edits record actor and reason?
- Who covers for an absent coordinator?

### 18. Communication
- Request receipt, quotation, deposit reminder, confirmation, amendment and cancellation messages?
- Email, WhatsApp or manual contact?
- Internal recipients?
- Languages?
- Customer status lookup/contact method?

### 19. Existing systems and connections
- Where must confirmed details appear?
- What stays in Odaring versus the new app?
- Are menus/prices already maintained elsewhere?
- Which reservation/payment/food data must move?
- Who knows the technical architecture and can provide documentation?
- Is manual export acceptable initially?

### 20. Reports, practical use and boundaries
- Essential calendar, upcoming events, outlet bookings, food requirements, outstanding balances?
- Required filters/exports?
- Approximate enquiry/event volumes?
- Phone/tablet/desktop use by customers and staff?
- Who maintains menus/prices/availability after handover?
- Launch essentials versus later features?
- Who tests and signs off?

### Materials to request
Customer-redacted booking/enquiry form; quotation, invoice and receipt examples; calendar/tracking spreadsheet; deposit/cancellation/amendment policies; room capacities/layouts/outlet information; kitchen/event preparation sheet; confirmation/reminder examples; package/menu/price information.

First meeting priority: areas 1–8, then buffet and à la carte operations. Do not overwhelm the stakeholder by demanding every technical detail immediately.

## 5. Development order previously proposed

| Part | Deliverable |
|---|---|
| 1 | Confirm business rules and basic scope using the interview above |
| 2 | Project setup, development database, staff authentication, layouts, Git |
| 3 | Outlet/space management, capacity, operating hours and blocked periods |
| 4 | Customer event-request form and reference number |
| 5 | Staff list/detail/filter/review/edit/approve/reject/cancel workflow |
| 6 | Availability/capacity/overlap checks, buffers and confirmation-time recheck |
| 7 | Buffet package management and booking selection |
| 8 | À la carte dishes/quantities/requests/deadlines |
| 9 | Pricing, quotation, adjustments, deposit and balance records |
| 10 | Customer summary/status lookup and agreed notifications |
| 11 | Calendar, preparation views and exports |
| 12 | Preview, staff testing, fixes, agreed integration and controlled pilot |

Parts 4–6 should grow together as one complete workflow, not isolated screens. First coding milestone: customer submits → staff reviews → availability checked → booking confirmed. Add food arrangements, commercial details and operational views afterwards.

Important design considerations discussed (business policies still require approval):
- Confirm whether the resource is a room, area or whole outlet.
- Confirm whether pending requests block availability.
- Keep booking status separate from payment status.
- Save agreed prices with a booking so later catalogue price changes do not rewrite old quotations.
- Recheck availability at confirmation; test competing confirmations rather than relying solely on a UI check.
- Confirm whether à la carte belongs in advance ordering or existing Odaring use.
- Test permissions and booking conflicts while building each part.

## 6. Technology and environment discussion

Proposed local setup: laptop editor (VS Code), locally running app/backend as appropriate to the selected framework, separate cloud development database or local database, Git with remote backup, sample customers/data. Preview deployment after the core workflow works. Keep live company operations separate from development.

Supabase is a candidate, not a commitment. Wix was discussed because it has CMS collections and APIs, but it was not selected. Do not introduce extra databases merely because they were mentioned.

Ask about company constraints before choosing stack: existing language/framework/backend/database, required compatibility, repository access and documentation, supported APIs, authentication, data ownership, and maintenance expectations.

Deployment questions: company-owned GitHub/repository, Vercel team, database project, domain; who supplies access, approves release and maintains after internship; separate test environment. The fact Vercel was mentioned does not prove a particular backend architecture.

Docker is optional. It packages/runs an app and dependencies; it does not by itself perform integration. Establish integration expectations early, defer detailed work until interfaces/access are available. Do not assume the integration target is Odaring; it may be the separate management system.

Do not promise that a free tier will meet production needs without checking current limits and actual volumes when selecting the provider.

## 7. Open-source research carried forward

These are historical research findings reported in the earlier conversation, not fresh verification in this handoff. The earlier assistant reported screening 20 repositories and inspecting selected files in eight, without installing/running the apps. Recheck current code, licence and setup before adopting. Do not claim production readiness.

| Reference | Previously reported stack/licence | Learning value and limitations |
|---|---|---|
| https://github.com/tastyigniter/TastyIgniter | PHP/Laravel; MIT | Closest broad restaurant reference: reservations, ordering, menus, multiple locations. Full private-event package/quotation workflow not established. |
| https://github.com/tastyigniter/ti-ext-reservation | TastyIgniter extension; MIT | Tables, intervals, guest capacity, duration, cancellation and emails. Useful reservation rules; event adaptation required. |
| https://github.com/tastyigniter/ti-ext-cart | TastyIgniter extension; MIT | Pickup/delivery, menus, checkout, inventory, notifications. Not proof of food orders linked to an event booking. |
| https://github.com/karanshukla/openresto | C#/ASP.NET Core, SQLite, Expo/React Native; MIT | Availability, temporary holds, staff dashboard, Docker self-hosting. Catering module not established. |
| https://github.com/Pewaukee/open-table-clone | Next.js, Prisma, PostgreSQL/Supabase; MIT | Customer restaurant/date/time/party-size booking, Vercel example. Course project and older dependencies reported. |
| https://github.com/drewmt/lineweb-restaurant-orders | WordPress/PHP; GPL-2.0-or-later | Scheduled pickup/preparation/slots. Earlier selected-code inspection reported a 24-hour horizon; not evidence of week-ahead event orders. Secondary after scope clarification. |
| https://github.com/roshanx0/restaurant-ordering-saas | React/TypeScript/Supabase; MIT | Outlet dashboards, menu and live-order management. Future pickup and reservations not verified; authentication needs review. |
| https://github.com/Mustafa21102005/restaurant-reservation-system | Laravel/MySQL; MIT | Codes, reminders, edits/cancellation, staff actions/no-shows. Private-event food arrangements not established. |
| https://github.com/pjborowiecki/SEAT-FRENZY-Restaurant-Table-Booking-System | Next.js, Drizzle, MySQL; MIT | Forms/UI/schema ideas. Described as unfinished and not recommended for production, with incomplete setup. |
| https://github.com/openfoodfoundation/openfoodnetwork | Rails/PostgreSQL; AGPL-3.0 | Order opening/closing deadlines and collection information. Broad marketplace rather than private-event system. |
| https://github.com/LibreBooking/librebooking | Reverify stack/licence | Room/resource reservations over time. Food-package selection requires further work. |

Additional links from the discussion:
- https://tastyigniter.com/features
- https://guide.openfoodnetwork.org/basic-features/shopfront/order-cycle/order-cycles-for-producers

Previously excluded/cautioned:
- https://github.com/enatega/food-delivery-multivendor — earlier README review reported open frontend with paid backend/API licensing.
- https://github.com/Sajjad-Matin/Restaurant-Management-System — earlier licence review reported private/internal-use restrictions; do not assume open-source permission.

Initial recommended research order was TastyIgniter → OpenResto → Lineweb → OpenTable Clone. AFTER clarification, prioritise private dining, venue booking, banquet management and catering packages. Ordinary walk-in ordering examples are secondary. TastyIgniter and LibreBooking offer complementary references, not an established complete solution.

For each reference record: feature, company need, missing capability, proposed adaptation. Study workflows before choosing a code base. A source-visible repository is not automatically reusable under the required licence.

An earlier report was named Reservation_Preorder_Open_Source_Research_2026-10-23.md. Its complete current contents are not reproduced here. If available, add it as supplementary evidence; this handoff preserves the findings visible in the conversation without inventing the unlisted candidates.

## 8. Proposal structure

1. Background/problem: current process and real pain points.
2. Objectives: specific intended improvements.
3. Scope: features, users, outlets, clear exclusions.
4. Workflow/integration: customer submission, staff processing, target-system data movement.
5. Technical approach: confirmed constraints plus proposed stack/hosting/accounts.
6. Timeline/deliverables: build, test, deploy, documentation, handover.
7. Acceptance criteria: observable evidence of success.
8. Assumptions/dependencies: unknowns, required access and stakeholder input.

Suggested provisional wording from the discussion: "The technology stack, database, and deployment setup will be finalised after confirming the functional requirements and integration requirements of the existing system."

A standalone prototype with a free-tier database followed by agreed integration is a proposed approach. Do not write unknown architecture as fact.

Candidate acceptance criteria for stakeholder agreement: submitted event visible to authorised staff for its outlet; conflicting events cannot both be confirmed for the same exclusive space/time; food selections belong to the correct event; previously agreed prices remain stable; only authorised roles can verify payments/change prices. These are proposed tests, not approved requirements.

## 9. Estimates previously discussed

All estimates were planning estimates, not guarantees or commitments.

Overall at roughly 25–35 focused hours/week:
- Demonstration prototype: 2–3 weeks.
- Working MVP: 6–8 weeks.
- Tested pilot: 8–12 weeks.
- Wider production scope: 12–16+ weeks depending on online payments, complex pricing, notifications and integration.

Proposal schedule suggested: 12 weeks; demo around week 3, MVP around week 8. Example breakdown: requirements 1 week; screens/reuse choices 1; booking/availability 2; food/pricing/staff 2; staff testing/fixes 2; deployment/docs/contingency 2–4 (total 10–12).

When asked specifically for coding/development only: roughly 4–6 full-time weeks (20–30 working days), or 6–8 weeks if learning the framework or carrying other internship duties. Basic coding demo could be 1–2 weeks. Suggested personal target: six development weeks.

Coding breakdown previously quoted: setup/database/login 2–3 days; booking/availability 4–6; buffet/à la carte 4–5; staff management 4–6; pricing/confirmations/status 2–4; module integration/bugs 4–6. These individual ranges are rough and total 20–30 was rounded; re-estimate once scope is confirmed rather than treating all numbers as precise.

Assumptions: predefined packages, manual deposits, straightforward rules; external integration and payment gateway excluded. Open source and AI can accelerate implementation, but unfamiliar code, incorrect workflows and missing interfaces can add substantial work.

## 10. How Codex should continue

1. Read this whole file. Inspect the local project before inferring its state.
2. Summarise confirmed scope, proposed choices and open questions separately.
3. Preserve the private-event focus and existing Odaring boundary.
4. Current next project step: turn the interview checklist into recorded answers with the event person. Do not ask the user to repeat information already here.
5. If asked to code before answers arrive, explicitly identify provisional assumptions and build a small reviewable booking flow with sample data; do not silently invent company policy.
6. Keep changes understandable to a solo developer. Explain what changed, how to run it, and meaningful checks.
7. Maintain project context in files after milestones: decisions, evidence, open questions, implemented features, known issues and next action.
8. Do not mark suggestions as approvals or unrun tests as passed. Verify repositories/providers again before choosing them.

## 11. Continuity template for future sessions

After a material project decision or coding milestone append:

Date:
Task completed:
Files changed:
Confirmed business decisions and source:
Provisional assumptions:
Tests/checks actually performed and results:
Known issues/blockers:
Next action:

This avoids relying on chat recall alone. A file is durable context only when it remains in the project and is read/updated.

## 12. Transfer instructions for Akiff

- Download this Markdown file and place it in the root of the actual project folder opened in VS Code (the folder containing project files, not the VS Code installation folder).
- Start a Codex conversation in that folder and explicitly ask it to read NIFAYYI_PROJECT_HANDOFF.md in full.
- If the project already contains requirements/README/agent instructions, ask Codex to reconcile them; do not overwrite existing instructions blindly.
- Use the starter prompt below.
- For literal message-by-message preservation, separately copy/export the original conversation as an archive and add the original attachments/research file. This handoff is extensive but cannot guarantee preservation of unavailable messages or image details.

### Starter prompt

Read NIFAYYI_PROJECT_HANDOFF.md completely before doing anything else. It contains the context transferred from my ChatGPT discussion about Nifayyi Reservation. Inspect the current project files too. Explain: (1) what is confirmed, (2) what is proposed or undecided, (3) what is already implemented based on the actual files, and (4) the next step. Preserve the private-event buffet/à la carte scope; walk-in ordering already exists through Odaring. Do not treat Supabase, a framework, pricing rules or deposit policies as confirmed. We were gathering requirements from the event person. Do not start building the entire application yet. Tell me if the file is missing, unreadable, truncated or conflicts with the project. After future milestones, update this handoff with decisions, progress, checks and next steps so a new conversation can continue accurately.

## 13. Milestone log

### 23 October 2026 — Initial operational problem recorded

- Task completed: Recorded Akiff's current understanding of the reservation team's problems in section 4, area 1.
- Files changed: NIFAYYI_PROJECT_HANDOFF.md only.
- Confirmed business decisions and source: Akiff reports manual reservation handling, staff stress and risk of forgetting tasks/details. He plans to gather the current workflow from the event department later. Requirements discovery continues; no coding authorised.
- Provisional assumptions: A central reservation record, task checklist and reminders are possible responses to investigate, not approved features. No particular existing tools, missed tasks or business rules are assumed.
- Tests/checks actually performed and results: Reviewed the existing milestone log and checked that the new information remains distinguished from department-validated requirements. Documentation-only update; no application tests run.
- Known issues/blockers: Detailed workflow, examples of forgotten items, frequency and impact have not yet been supplied by the event department.
- Next action: When speaking with the department, trace a recent reservation from enquiry to completion; identify where information is stored, who owns each step, what is commonly forgotten and which manual work consumes the most time. Use the evidence to prioritise requirements.

### 23 October 2026 — Handoff review and workspace inspection

- Task completed: Read all 12 original sections in full and inspected the current workspace, including hidden files and recursive file inventory. Separated confirmed scope from suggestions and unanswered business questions. No application coding started.
- Files changed: NIFAYYI_PROJECT_HANDOFF.md only, appending this milestone.
- Confirmed business decisions and source: Akiff's current request reconfirms requirements discovery for private-event reservations involving buffet and à la carte, existing walk-in ordering through Odaring, no coding yet, and handoff updates after milestones. No new company operating policies were approved.
- Provisional assumptions: Earlier proposed workflows, prototype approach, staff approval, manual deposits, technology candidates and estimates remain provisional. Integration target and architecture remain unverified.
- Tests/checks actually performed and results: Read the entire handoff explicitly as UTF-8; all sections through the starter prompt were available without output truncation. Initial terminal decoding displayed accented characters incorrectly; explicit UTF-8 reading resolved this. Both file search and recursive inventory found only this handoff in C:\Users\akiff\Documents\Nifayyi Reservation Customer Project. No source code, build configuration, database files, tests, local Git directory, README or workspace AGENTS.md were found. Checked ancestor AGENTS.md paths; none were found. No application tests were run because no application files were available.
- Known issues/blockers: IDE context lists Hello.java, but that file is absent from the inspected workspace; it may be unsaved or elsewhere, and its implementation cannot be assessed. The supplementary research report and original attachments are absent. No substantive requirement conflict found: the later private-event scope supersedes earlier generic restaurant ordering assumptions. Existing Odaring functionality is user-reported, not locally inspected. No conclusion is made about code outside this workspace.
- Next action: Gather and record the event coordinator's answers using section 4, beginning with current process, launch outlets/spaces, availability, customer details and confirmation rules, then buffet and à la carte operations. Walk through one normal, one amended and one cancelled event; request redacted operational examples. Record source, date, confirmation status, priority and follow-up owner. Use the answers to agree initial scope and acceptance criteria before choosing technology or starting implementation. Locate/save Hello.java or identify the actual source folder if existing code is intended for review.
