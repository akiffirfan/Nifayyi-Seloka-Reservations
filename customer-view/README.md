# Nifayyi customer website

Requirements: [PRODUCT.md](../PRODUCT.md). UI decisions: [DESIGN.md](../DESIGN.md). Backend plan: [BACKEND.md](../BACKEND.md).

Current scope, 5 November 2026: focus exclusively on Nifayyi Warung Kafe and Warung Theater @ Cathay.

Run from `customer-view/`:

```powershell
npm.cmd run dev
npm.cmd test
npm.cmd run build
npm.cmd run preview
```

Development: http://127.0.0.1:5173/ . Build output: `dist/nifayyi/`, for hosting at a website root. `dev:nifayyi` and `build:nifayyi` remain available. No production domain is configured.

`nifayyi/` is the website entry; `src/nifayyi-site.ts` defines both outlets and their own images/copy. `src/App.tsx` owns the three steps and preserves visit, basket and contact drafts. `src/visit.ts` validates Malaysia-local dates, user-confirmed noon–11 PM times at any minute (FE-177) and whole guest counts. Local outlet keys are not Zeoniq identifiers.

Both outlets use the same white/light-grey palette and charcoal actions. Authentic logo/venue images and self-hosted font provenance are recorded in `ASSET_SOURCES.md`. Design references: Serai for branch clarity, OpenHouse for hospitality, Bijan for restraint and De.Wan/Inline for clear progression.

Valid Continue opens Preorder directly. Both outlet menus have category sections, dish details and source-based required options; see `src/data/README.md` for snapshot provenance. Arrival uses an hour / minute / AM-PM picker sheet (FE-171). Your visit details stays expanded at the bottom of every step. Step 3 collects a name and phone number, optional special requests, and reviews dishes, selected options and menu subtotal. Edit links preserve drafts. These are prototype contact defaults, pending business confirmation. Refresh clears state; customer information is not persisted or logged.

### Submission boundary

There is no reservation backend or database in this project yet. Submit is disabled by default, with an explicit preview notice. No success/reference is simulated. `src/request.ts` validates and prepares one request payload and contains a client adapter for a future API; it does not implement the server.

When an authorised backend is built, configure `VITE_RESERVATION_API_URL` (see `.env.example`). The proposed contract is JSON POST with an `Idempotency-Key` header, receiving a nonempty `{ "reference": "..." }` only after durable server acceptance. Cross-origin endpoints require appropriate CORS. No secrets belong in Vite variables. The backend must authenticate/authorise as appropriate, limit abusive requests, validate contact/visit/choices, recompute all prices from trusted source data, persist reservation and preorder atomically, and enforce idempotency. Client prices and IDs are not authoritative. This is an adapter proposal, not a verified external API.

**Pages (FE-146).** `src/main.tsx` reads the address: `/warung-kafe` and `/warung-theater` render `App` for that outlet only (outlet fixed, no chooser); anything else renders the front page `OutletChooser.tsx`. Each outlet's `path` and `logo` live in `src/nifayyi-site.ts`. Because these are real addresses, [vercel.json](vercel.json) has `rewrites` that serve `index.html` for them; add a rewrite when adding an outlet page. `npm run preview` already falls back to `index.html`.

**Deployment and security headers.** [vercel.json](vercel.json) tells Vercel to run `npm run build` and serve `dist/nifayyi`, and sets browser security headers: a Content Security Policy (scripts, styles, fonts and requests from this site only; images from this site only; the `cdn.evoloper.com` thumbnail host was removed with the option thumbnails, FE-213), no framing by other sites, `nosniff`, a strict referrer policy and camera/microphone/location turned off. `npm run preview` sends the same headers (read from vercel.json in vite.config.ts), so test a policy change there before deploying. When a backend on another origin is added (for example Supabase), add its origin to `connect-src`, and add any new image or font host to the matching directive, or the browser will block it.

**Staff view deployment (BACKEND.md S25).** The staff view is a separate Vercel project from the same GitHub repo, never a path on the customer site. Create it with Root Directory `customer-view/staff` (keep "Include files outside the root directory" on) and no framework preset; [staff/vercel.json](staff/vercel.json) runs `npm ci` and `npm run build:staff` from `customer-view`, serves `staff/dist` and sets stricter headers (no external images, `no-referrer`, `noindex`, `no-store`). Give the project a name that does not hint at "admin" and turn on Deployment Protection. Both projects have an `ignoreCommand`: the customer site skips builds for staff-only changes; the staff site rebuilds when its own files or shared code (`src`, `assets`, `package.json`) change. Locally: `npm run dev:staff` (5174) or `build:staff` + `preview:staff` (4174).

**Seloka site deployment (FE-329, 30 Nov 2026).** A third Vercel project from the same repo, like the staff view: Root Directory `customer-view/seloka` (keep "Include files outside the root directory" on), no framework preset. [seloka/vercel.json](seloka/vercel.json) runs `npm ci` and `npm run build:seloka` from `customer-view`, serves `seloka/dist`, rewrites `/meru` and `/station-18`, and sets the same headers as the Nifayyi site; `npm run preview:seloka` (4175) reads that file. Env var `VITE_RESERVATION_API_URL` = the `submit-preorder-seloka` function URL. The Nifayyi project ignores Seloka-only changes.

**Current staff project setup (16 Nov 2026, Hobby plan).** Project `nifayyi-staff-view`. On Hobby, Vercel Authentication (Standard Protection) locks only preview deployments; the production address stays public and locking it needs Pro. So: Production Branch Tracking is set to `staff-production-off`, a GitHub branch pointing at a commit from before the staff folder existed (a push there could not build the staff site), and the `nifayyi-staff-view.vercel.app` domain was removed (now 404). Every push to master creates a login-protected preview deployment; open the staff view from the latest Preview in the Deployments tab. **Never push to `staff-production-off`, and do not re-add a production domain** unless the company moves to Pro or a custom domain with protection (BACKEND.md S25).

**Staff prototype structure (23 Nov 2026).** `npm run dev:staff` serves http://127.0.0.1:5174 with sample data only; a reload resets it. Dev sends the staff headers without the Content Security Policy (Vite needs inline scripts and styles); check the policy with `npm run build:staff` then `npm run preview:staff` (http://127.0.0.1:4174). In `src/staff`, rules and sums live in plain TypeScript with no React, so `tests/staff.test.mjs` can test them: `staff-logic.ts` (status, filters, dates), `busy-days.ts` (totals per day and hour) and `edit-request.ts` (edit checks, recalculation from stored prices, activity-log lines). The matching screens are `RequestList`, `RequestDetail`, `BusyDays` and `EditRequest`. Addresses use the hash (`#/requests`, `#/days/YYYY-MM-DD`), so in-page links such as the skip link must not change it.

Database persistence, staff retrieval, live availability/prices, payments and notifications remain unimplemented. Contact/preorder drafts remain on screen after a failed attempt; a reference can appear only after the configured API returns one. After a reference is returned, main dining area bookings show "Booking confirmed" and event rooms show "Request sent" (FE-225).

Optional equipment (event rooms only, FE-221): 2 microphones RM50, projector and white screen RM100, or projector, white screen and microphone RM150. Review offers one choice, none by default, includes it separately in totals/payload and preserves it during edits. For Warung Theater's main dining area, staff add equipment in the staff view (FE-228). Future backend must validate the package/price server-side.

## Development tooling

BrowserAct/uv were installed with user approval. BrowserAct CLI is available under the user's .local/bin (the current shell may need the full executable path); the BrowserAct skill must be read before reuse. The approved browser environment was named nifayyi-menu-research; discover current browser state rather than assuming a remembered session is live. Task-created QA/research sessions were closed. Image audit tools need Pillow/numpy/OpenCV (available in the installed BrowserAct Python environment); these are not frontend runtime dependencies.
