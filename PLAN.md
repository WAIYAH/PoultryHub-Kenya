# PoultryHub Kenya: Project Plan

| | |
|---|---|
| **Status** | Phases 0–2 merged into `main` (Phase 2 sign-off P2-18 still open). **Scope change approved 2026-12-02** (§11): Phase 2B (hardening: security, SEO, mobile) is next, then Phase 2C (the full admin dashboard on mock data), then the backend phases 3–7 |
| **Last updated** | 2026-12-02 |
| **Repository** | `github.com/WAIYAH/PoultryHub-Kenya` |
| **Related documents** | [REQUIREMENTS](REQUIREMENTS.md) · [ARCHITECTURE](ARCHITECTURE.md) · [DESIGN_SYSTEM](DESIGN_SYSTEM.md) · [DATABASE](DATABASE.md) · [API_AND_INTEGRATIONS](API_AND_INTEGRATIONS.md) · [TASKS](TASKS.md) · [TESTING](TESTING.md) · [.env.example](.env.example) |

---

## 1. What we are building

PoultryHub Kenya (working name) is a direct-to-customer online shop for **one** Kenyan poultry business. Three groups buy from it:

- **Households:** eggs and birds.
- **Small-scale farmers:** chicks, point-of-lay pullets, feeds and equipment.
- **Businesses** such as hotels, restaurants and shops: bulk eggs and birds, usually on a repeat basis.

Customers browse products with clear units and prices in KES. They order with or without an account, pay with M-Pesa (STK Push) or on delivery or collection, and track their order. The business runs everything from an admin dashboard: products, stock (including mortality and breakage), orders, payments, delivery rules, website content and reports.

The architecture leaves room to add outlets or farms later. Multi-vendor marketplace features are **out of scope** unless you add them to the approved scope.

## 2. Discovery findings

| Area | Finding | Consequence |
|---|---|---|
| Repository | `README.md` (2 lines), untracked `Reference image.jpeg` (1122×1402), one commit `8aa88aa`, GitHub remote configured | Nothing has been built yet, so there are no code conventions to preserve |
| Local toolchain | Node 24.15.0 (LTS), pnpm 10.28.2, Git 2.54, **Docker 29.4**. Supabase CLI is not installed | Docker means the full Supabase stack (Postgres, Auth, Storage, Edge Functions, mail viewer) runs locally. Phases 3–5 can be built and tested **before** any cloud credentials exist. The CLI becomes a project dev dependency |
| Design reference | A premium landing page for a layer farm: deep green, cream and gold; pill buttons; rounded panels; icon cards; stats; testimonials; FAQ. It has **no commerce features** and contains placeholder claims ("10+ years", "50K+ layers") and a Bangladesh address | We adopt its visual language, add the shopping experience, and replace every claim with data an admin has entered and verified ([DESIGN_SYSTEM §2](DESIGN_SYSTEM.md#2-reference-analysis)) |
| Ecosystem (npm registry, checked 2026-10-13) | TypeScript 7.0 is the latest, but typescript-eslint only supports `<6.1`. ESLint 10 is the latest, but eslint-plugin-jsx-a11y only declares support up to ESLint 9. `vaul` has not been published since Dec 2024. React Router 8.4 supports SPA mode with build-time pre-rendering. Supabase is deprecating its legacy `anon`/`service_role` keys by the end of 2026 | We pin **TS 6.0.3** and **ESLint 9.39**, use Radix Dialog instead of vaul, use React Router framework mode (ADR-001), and use Supabase's new publishable/secret keys from day one ([ARCHITECTURE §3](ARCHITECTURE.md#3-technology-stack)) |

## 3. Key decisions at a glance

| # | Topic | Decision | Why | Details |
|---|---|---|---|---|
| 1 | Framework & rendering | Vite 8 + React 19 + React Router 8 in **framework mode** with `ssr: false`. Public pages are **pre-rendered at build time**; cart, checkout, account and admin render in the browser | Search engines and WhatsApp/Facebook link previews get real HTML without a running server. It is still one framework, with no Astro | [ARCHITECTURE §4](ARCHITECTURE.md#4-rendering-strategy-adr-001), **decision D1** |
| 2 | UI ↔ data seam | Typed service contracts. Mock implementation in Phase 2, Supabase implementation from Phase 3 | The frontend can be finished first, and swapping the data source doesn't touch any pages | [ARCHITECTURE §7.1](ARCHITECTURE.md#71-data-access-seam) |
| 3 | Where business rules live | Postgres enforces them through constraints, RLS and `SECURITY DEFINER` functions (orders, stock, payments). Edge Functions only handle secrets, third-party APIs and bot checks | Money and stock have one authoritative, transactional home | [ARCHITECTURE §8](ARCHITECTURE.md#8-backend-architecture) |
| 4 | Money | `bigint` minor units (cents), KES only, whole-shilling prices | No floating-point errors, and M-Pesa only accepts whole shillings | [DATABASE §1](DATABASE.md#1-conventions) |
| 5 | Product model | Each product has one or more **variants** (pack size or weight band). Every variant has its own unit, price, minimum order, step and stock | Eggs sell per tray, chicks per chick with a minimum, feeds per bag size and birds per weight band. No single pricing model is hard-coded | [DATABASE §4.2](DATABASE.md#42-catalogue) |
| 6 | Stock | Stock is reserved (decremented) when an order is placed, under row locks, and released on cancellation or expiry. Every change goes into an append-only ledger, and a `CHECK (stock_quantity >= 0)` constraint backs it up | Prevents overselling and keeps a full trail, including mortality and breakage | [DATABASE §7](DATABASE.md#7-inventory-integrity) |
| 7 | Payment truth | An order counts as paid only after a **verified** M-Pesa result (the callback *and* an STK status query) or a staff-recorded payment with a reference | Daraja callbacks are unsigned, and signals from the browser are never trusted | [API_AND_INTEGRATIONS §7](API_AND_INTEGRATIONS.md#7-m-pesa-daraja-integration) |
| 8 | Guest checkout | Allowed. Guests get a secret tracking link; checkout has a Turnstile bot check, stock holds expire, and each phone number has a cap on open orders | Many customers won't create an account | **decision D4** |
| 9 | Roles | A `user_roles` table (`admin`, `staff`) checked in RLS. Profiles have no role field. MFA for admins is recommended | Revoking access takes effect immediately, and users can't promote themselves | [DATABASE §9](DATABASE.md#9-row-level-security) |
| 10 | Supabase keys | Publishable/secret keys only. Secret keys never reach the browser | The legacy keys are deprecated by the end of 2026 | [API_AND_INTEGRATIONS §2](API_AND_INTEGRATIONS.md#2-supabase-client-usage) |
| 11 | Images | Admin uploads are resized in the browser to 480/960/1600 px WebP | Pages stay fast on slow networks, and we don't depend on paid image transformations | [DESIGN_SYSTEM §8](DESIGN_SYSTEM.md#8-imagery--photography) |
| 12 | Hosting | A static CDN host (Cloudflare recommended), with Supabase **Pro** in production | Low running cost. The Free plan pauses a project after 1 week of inactivity and has no backups | [ARCHITECTURE §13](ARCHITECTURE.md#13-environments-deployment--cicd) |

## 4. Phases

Every phase ends with a written summary that separates **what was verified** from **what was not**, with evidence: command output, screenshots, test reports. [TASKS.md](TASKS.md) holds the task-level checklist.

### Phase 0: Discovery & planning ✅

- **Deliverables:** this plan; REQUIREMENTS, ARCHITECTURE, DESIGN_SYSTEM, DATABASE, API_AND_INTEGRATIONS, TASKS and TESTING; `.env.example`.
- **Gate 🔒:** your approval of the plan and answers to decisions D1–D6 (§9). ✅ **Approved 2026-10-13.**

### Phase 1: Foundation & design system ✅

- **Goal:** a running, linted, tested skeleton. The design system exists, every route is stubbed, and the rendering architecture is proven.
- **Deliverables**
  - **Project setup:** pnpm project with pinned `packageManager` and `engines`, plus `.nvmrc`. React Router 8 framework mode (`ssr:false` + `prerender`), Vite 8, TypeScript 6 strict, `@/` alias.
  - **Styling and UI:** Tailwind 4 design tokens, self-hosted Plus Jakarta Sans, Lucide, Motion (LazyMotion), and shadcn/ui primitives themed to the brand.
  - **Layouts:** public, checkout, account and admin shells. Header with desktop navigation and a mobile sheet; footer; announcement bar; error boundary; 404; access denied.
  - **Routes:** every route in [ARCHITECTURE §6](ARCHITECTURE.md#6-route-map) registered with a titled placeholder page, clearly marked.
  - **Data plumbing:** service contracts and empty mock implementations, env validation, TanStack Query provider, cart store skeleton.
  - **Tooling:** ESLint 9 (typescript-eslint, react-hooks, jsx-a11y, import boundaries), Prettier (+ Tailwind plugin), Vitest + Testing Library, Playwright + axe smoke test, GitHub Actions CI.
  - **Design-system page:** a development-only `/dev/design-system` page showing every token, component and state.
  - **Spikes:** S1–S4 ([ARCHITECTURE §14.2](ARCHITECTURE.md#142-phase-1-spikes)).
- **Exit criteria**
  - [x] From a fresh clone, `pnpm install --frozen-lockfile && pnpm build` succeeds, and `build/client` contains pre-rendered HTML for the static routes plus `__spa-fallback.html`.
  - [x] `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e` and `pnpm preview` all work.
  - [x] Header, footer and mobile navigation work by keyboard and touch at 360, 768 and 1280 px, with no horizontal scroll at 360 px.
  - [x] axe reports zero serious or critical violations on the design-system page and the home stub.
  - [x] Spike results are recorded and ADR-001 is confirmed. If it needs revising, I'll come back to you first.

### Phase 2: Complete customer-facing frontend on mock data. Gate 🔒

- **Status:** delivered (P2-01 to P2-17, merged in PR #4). The sign-off (P2-18) is taken at the end of Phase 2B, so you approve the customer site with the hardening fixes in.
- **Goal:** every customer-facing page is complete, polished and navigable, running on typed mock services.
- **Deliverables**
  - **Sample data:** typed fixtures (all flagged `SAMPLE`) for categories, about 20 products across every product type (with variants, units and minimum orders), delivery zones and areas, pick-up points, content blocks, FAQs, blog posts and example orders.
  - **Pages:**
    - **Home:** all sections.
    - **Shopping:** Shop and category pages (filters, search, sort and pagination in the URL); product details for every product type; cart (drawer and page); checkout (validation, delivery or pick-up, payment choice); order status page with a demo payment panel; Track order.
    - **Account:** sign in, sign up, password reset, profile, addresses and orders, using mock auth.
    - **Content:** About, Services, Contact (validated form), FAQ, Blog index and posts, Search, policy templates.
    - **Errors:** 404, 403 and a general error page.
  - **States and polish:**
    - **States:** loading, empty, error-with-retry, success and offline for every data view. A development switch (`?mock=slow|empty|error`) shows each one.
    - **Motion:** follows [DESIGN_SYSTEM §12](DESIGN_SYSTEM.md#12-motion-system), and reduced-motion settings are respected.
    - **SEO:** meta tags, canonical URLs, Open Graph, JSON-LD, sitemap and robots.
    - **Demo labelling:** a demo-mode banner shows whenever mock data is in use, and checkout is labelled **"Demo: no payment is processed."**
- **Exit criteria**
  - [ ] Every public and customer route works, and an automated link crawl finds no dead links or buttons.
  - [ ] E2E tests pass on mobile (360×800) and desktop for: browse → filter → product → cart → checkout (demo) → confirmation; the mobile menu; the mock account flows.
  - [ ] Unit and component tests cover money, phone numbers, units and minimum orders, the cart store, the checkout schema, the quantity selector, product cards and filters.
  - [ ] Lighthouse (mobile, preview build) on Home, Shop and Product scores Performance ≥ 85, Accessibility ≥ 95, Best Practices ≥ 95 and SEO ≥ 95, with CLS ≤ 0.05.
  - [ ] Responsive screenshots at 360, 390, 768, 1024, 1280 and 1440 px are attached to the phase summary.
  - [x] 🔒 **You review and approve the frontend before backend work starts.** ✅ **Approved 2026-12-02** (PR #5), with the Lighthouse SEO exception (staging `is-crawlable`) as documented in Phase 2B.

### Phase 2B: Hardening (security, SEO, mobile). Gate 🔒

- **Goal:** fix what the 2026-12-02 audit found (§11.1) before anything else is built on top: known vulnerabilities, security headers that exist only on paper, SEO gaps, and the 320 px layout.
- **Branch:** `phase/2b-hardening`. Tasks P2B-01 to P2B-15 in [TASKS.md](TASKS.md).
- **Deliverables**
  - **Security:**
    - React Router upgraded to ≥ 8.5.1, fixing two high-severity advisories in code that ships to browsers.
    - Dev-tool advisories fixed (`cross-spawn`, `undici`, `minimatch`).
    - A dependency audit in CI (NFR-SEC-8) and Dependabot.
    - The security headers and CSP from [API_AND_INTEGRATIONS §14](API_AND_INTEGRATIONS.md#14-static-hosting-integration) shipped as `_headers` and `_redirects`, and applied by the preview server so every E2E run tests them. *As built:* both files are generated at build time from the route config (`scripts/write-host-files.mjs`), so they can't drift from the pre-rendered pages.
  - **SEO:**
    - Real 404 status codes instead of soft 404s (SEO-01).
    - `ProductGroup` structured data with shipping details from the delivery zones (SEO-02). *As built:* `ProductGroup` with variant links, but no shipping details. Google supports sub-country shipping regions only for the US, Australia and Japan, and would apply the lowest rate to all of Kenya (P2B-07).
    - LocalBusiness data once the business supplies an address (SEO-03).
    - Accurate sitemap `lastmod` plus image entries (SEO-04).
    - `X-Robots-Tag` on private paths (SEO-05).
    - Touch icons and a web manifest (SEO-06).
  - **Mobile:**
    - The minimum width drops from 360 to **320 px** (NFR-COMP-2), fixing the shop toolbar overflow.
    - An automated responsive suite checks every page at 320, 360, 768 and 1280 px.
  - **Performance:** Home LCP rechecked over HTTP/2 against NFR-PERF-1. tailwind-merge removed from the app bundle (ADR-019, P2B-16), saving 8.7 KB gzip on every public page and restoring headroom under the 170 KB budget after the React Router security upgrade.
- **Exit criteria**
  - [x] `pnpm audit` reports no high or critical advisories, and CI fails on new ones in production dependencies. *2026-12-02: no known vulnerabilities; the CI step runs `pnpm audit --prod --audit-level high`.*
  - [x] `pnpm check` and the full E2E suite pass, including the header, 404 and responsive specs. *2026-12-02: E2E 274 passed, 18 skipped by design (mobile-360 and desktop Chrome). The WebKit, Firefox and tablet matrix (`E2E_FULL_MATRIX=1`) was not run, because those browsers aren't installed on the dev laptop.*
  - [x] `pnpm preview` serves the production headers; an unknown URL returns 404 with the pre-rendered not-found page; a product published after the build still renders through the SPA shell (status 404 until the next build, because the host applies rewrites even over existing files; API_AND_INTEGRATIONS §14).
  - [x] Lighthouse (mobile, preview) on Home, Shop and Product: SEO and Best Practices ≥ 95 (the staging `is-crawlable` exception stays documented). *2026-12-02: Best Practices 100. SEO 69 on all three, with `is-crawlable` the only failing audit (P2B-14).*
  - [x] 🔒 **Phase 2 sign-off (P2-18):** you review and approve the customer site. ✅ **Approved 2026-12-02** (PR #5).

### Phase 2C: Admin dashboard on mock data. Gate 🔒

- **Goal:** the complete admin dashboard, built and approved on sample data before any backend exists. This is the same approach as the customer site (decision D8, ADR-016): the backend phases then implement contracts the UI already uses.
- **Branch:** `phase/2c-admin`. Milestones C1–C6 each ship as their own pull request. Tasks P2C-01 to P2C-30 in [TASKS.md](TASKS.md).
- **Deliverables**
  - **C1, foundation:**
    - Admin service contracts and a mock implementation (`DemoState` v2 with a migration).
    - About 6 months of seeded SAMPLE order history, so the charts have a realistic shape.
    - Demo admin and staff roles, and a UX-only role guard.
    - An admin UI kit: data tables that become cards on phones, KPI cards, accessible charts, an EAT date-range picker, filter bars, detail and form templates.
    - A command palette and keyboard shortcuts, notifications, and checks that keep admin code out of public bundles.
  - **C2, operations:** overview with a "needs attention" queue; orders, including manual and phone orders; payments with a daily cash-up view; inventory with mortality and breakage; customers; messages; notifications.
  - **C3, catalogue and website:** products (variants, images resized in the browser, SEO preview); categories; promotions; delivery; content; blog; settings (including KRA PIN and document settings); team; audit log.
  - **C4, analytics and reports:**
    - Analytics on sales, products, customers, payments, delivery, losses, promotions and a counts-only shop funnel (ADR-018).
    - A report catalogue with CSV and print/PDF output, including a monthly pack for the accountant.
  - **C5, documents:**
    - Receipts, invoices (with business-buyer details), quotations that convert to orders, credit notes and delivery notes.
    - Each one is an immutable, gaplessly numbered snapshot, printed as A4 or as an 80 mm receipt (ADR-017).
    - A document register.
  - **C6:** tests, an accessibility and mobile review, and the phase summary.
- **Exit criteria**
  - [ ] Every admin module works end to end on mock data as the demo admin, and the demo staff user sees only what ARCHITECTURE §6.2 allows.
  - [ ] Metric functions match hand-computed values on fixtures. Phase 5's SQL must reproduce the same numbers.
  - [ ] Document numbering is gapless per type and per year, documents can only be voided (never edited or deleted), and a credit note can't exceed its source.
  - [ ] E2E journeys J8–J12 (on mock data) and J15–J19 pass at 360 px and on desktop. axe reports no serious or critical violations on any admin template.
  - [ ] Every document template saves as a one-page A4 PDF (up to 15 lines), and the receipt prints at 80 mm.
  - [ ] Public-page JavaScript budgets are unchanged, and no public page preloads admin, chart or table code.
  - [ ] 🔒 **You review and approve the admin dashboard before backend work starts.**

### Phase 3: Supabase backend & authentication

- **Goal:** the real catalogue, content and accounts run on Supabase, with tested RLS.
- **Deliverables**
  - **Supabase setup:** CLI as a dev dependency, `supabase/config.toml`.
  - **Migrations:** extensions and types, identity and roles, catalogue, inventory ledger, delivery, content and settings, audit, storage buckets and policies. RLS is defined in the same migration as each table.
  - **Data and types:** `seed.sql` (sample data, clearly marked) and generated TypeScript types.
  - **Supabase services:** implementations for catalogue, content, delivery, account and auth.
  - **Auth:** email + password with confirmation, password reset, PKCE and Turnstile captcha; profiles and saved addresses.
  - **Build:** pre-rendering reads from Supabase at build time.
  - **Region measurement:** latency from Kenyan networks to the candidate Supabase regions.
  - **Added 2026-12-02:**
    - Roles in the session, read from `user_roles`.
    - The new `site_settings` columns (KRA PIN, VAT flag, document settings) and the `analytics_daily` funnel counters with the anonymous `record_event` RPC ([DATABASE §16](DATABASE.md#16-documents--analytics-added-2026-12-02)). The `documents` tables wait for Phase 4, because they reference orders, payments and refunds.
- **Exit criteria**
  - [ ] `pnpm db:reset` rebuilds the database from migrations and seed data without errors.
  - [ ] pgTAP tests pass: a meta-test proves RLS is enabled on every exposed table, and the RLS matrix (anonymous, customer A, customer B, staff, admin) passes for the Phase 3 tables, including the documents rules (customers read only their own; staff read; only admins void).
  - [ ] The Supabase security and performance advisors report no errors, and any warnings are triaged in DATABASE.md.
  - [ ] With `VITE_DATA_SOURCE=supabase` the experience is identical, and network failures still produce the correct states.
  - [ ] Auth flows are verified locally: confirmation email in the local mail viewer, sign-in, reset, sign-out.
  - [ ] A build scan shows no secret key or secret variable names anywhere in the client bundle.

### Phase 4: Orders, inventory, checkout & payments

- **Goal:** a trustworthy transaction workflow, from cart quote to verified payment.
- **Deliverables**
  - **Data:** tables for orders, order items, order events, promotions, payments, payment events and refunds.
  - **SQL functions:** `quote_cart`, `place_order`, status transitions, cancellation, payment application, expiry.
  - **Edge Functions:** `storefront`, `payments` and `payments-webhook`, with a mock provider and a Daraja client.
  - **Jobs:** pg_cron reconciliation and expiry.
  - **Customer side:** order history and tracking (session and token).
  - **Notifications:** transactional email, if a provider has been chosen.
  - **Documents (added 2026-12-02):**
    - The `documents` table with gapless numbering and the immutability trigger, plus the `orders` channel and billing columns ([DATABASE §16](DATABASE.md#16-documents--analytics-added-2026-12-02)).
    - A receipt is issued automatically when a payment is applied, and a credit note when a refund is recorded, in the same transaction.
    - The optional business-invoice details (company name, KRA PIN) are saved at checkout.
    - Emails carry the documents as PDF attachments generated on the server, once a provider is chosen (P4-09).
    - KRA eTIMS waits for the accountant's advice (P4-13 ⏳, BR-40).
- **Exit criteria**
  - [ ] Tampering with prices or totals in the request has no effect (tests send manipulated payloads).
  - [ ] A concurrency test sends 20 parallel orders for 5 units: exactly 5 succeed, stock never goes negative, and the ledger reconciles.
  - [ ] Unpaid M-Pesa orders expire after the hold window and release their stock. A payment that arrives late is flagged for review.
  - [ ] The webhook test suite passes: success, duplicate, unknown request, bad secret, amount mismatch, cancelled, timeout, malformed payload and late success.
  - [ ] Mock-mode E2E passes: place order → STK prompt → simulated callback → paid → confirmed, and the customer sees it.
  - [ ] A Daraja **sandbox** round trip has been executed and recorded. If sandbox credentials aren't available, this is listed as unverified.
  - [ ] Invalid status transitions are rejected, and every transition is logged with who made it and when.

### Phase 5: Admin dashboard on real data

- **Goal:** the business can run day-to-day operations from a secure, mobile-capable dashboard.
- **Re-scoped 2026-12-02:** the UI is built and approved in Phase 2C, so this phase connects it to the database and secures it.
- **Deliverables:**
  - Supabase implementations of the admin contracts for every module in [REQUIREMENTS §4.8](REQUIREMENTS.md#48-admin-dashboard-fr-adm).
  - The `admin_*` dashboard, analytics and report functions ([DATABASE §15](DATABASE.md#15-metric-definitions)).
  - Document issuing and voiding functions.
  - Image uploads to Storage.
  - Realtime new-order notifications, and MFA for admins if you approve it.
- **Exit criteria**
  - [ ] The permission matrix (customer vs staff vs admin) is tested for every admin read and write path.
  - [ ] Dashboard metrics match values computed by hand on the seeded data, and match the Phase 2C mock metric tests on the same fixtures.
  - [ ] Every module has an E2E happy path and a validation-error path.
  - [ ] The dashboard is usable at 360 px: tables collapse to cards and key actions stay reachable.

### Phase 6: Integration, security & testing

- **Goal:** prove the whole system end to end and fix what we find.
- **Exit criteria**
  - [ ] The full E2E suite passes against the local stack in Chromium, WebKit and Firefox, at mobile and desktop sizes.
  - [ ] The security checklist ([TESTING §10](TESTING.md#10-pre-release-checklist)) is complete; findings are fixed or documented. It now includes an admin review: no document or order can be read by changing an ID in a request, CSV exports neutralise spreadsheet formulas, and rate limits hold.
  - [ ] axe is clean on every page template, and keyboard and screen-reader spot checks (NVDA, TalkBack) pass.
  - [ ] Performance budgets are met, and SEO is validated (structured data, sitemap, canonical URLs, robots).
  - [ ] The known-issues list is published, with nothing hidden.

### Phase 7: Deployment & handover

- **Goal:** a production deployment and everything the business needs to run it.
- **Exit criteria**
  - [ ] **Supabase production:** Pro plan in the measured region. Migrations applied with the CLI; secrets, Auth URLs, SMTP, storage and cron configured; backups confirmed.
  - [ ] **Frontend:** deployed with rewrites and security headers, on the custom domain over HTTPS, with a deploy hook that re-renders pages when content changes.
  - [ ] **Admin access:** the first admin is provisioned with a documented one-off script. There are no default credentials anywhere.
  - [ ] **M-Pesa:** Daraja production go-live is done and verified with a real low-value payment that is then refunded. Otherwise we launch with offline payment methods and document M-Pesa as pending.
  - [ ] **Handover:** runbooks and handover docs delivered, a restore drill performed, and the final checklist signed off by you.
  - [ ] **Search (added 2026-12-02):** the domain is verified in Google Search Console and Bing Webmaster Tools, the sitemap is submitted, and the Rich Results Test passes on the product, blog and home templates (SEO-07). The business has set up a Google Business Profile (SEO-08).

## 5. Sequencing and critical path

1. **Daraja production approval** has the longest external lead time. Start it now (§8). Until then, development runs on the mock provider and the Daraja sandbox.
2. **Real content** (photos, product list, delivery rules, policies) is needed by Phase 6. Placeholders carry us through Phases 1–5.
3. **The frontend comes before the backend** (as you required). The service seam (decision 2) keeps that from causing rework. Since 2026-12-02 this covers the admin too: 2 → **2B → 2C** → 3 → 4 → 5 → 6 → 7.
4. **The schema is designed now** ([DATABASE.md](DATABASE.md)) even though it's built in Phases 3–5. The mock fixtures in Phases 2 and 2C follow the same shapes.
5. **Phase 2B is first** because it fixes known vulnerabilities in code that already ships, and the admin builds on the same dependencies.
6. **The accountant's advice on VAT and eTIMS** (§8) is needed before documents carry tax lines or go to KRA. It doesn't block Phase 2C, which builds documents without tax lines (BR-40).

## 6. Working agreements

- **Branches:** one branch per phase (`phase/1-foundation`, …), small commits with conventional-commit messages, and CI green before review. Pushing and pull requests depend on decision D6.
- **Tracking:** each task in TASKS.md is ticked as it lands, and the docs are updated in the same change as the code.
- **Rule references:** business rules are cited by ID (e.g., BR-08) in code comments and test names.
- **Secrets:** none in the repository. `.env*` files stay git-ignored, except `.env.example`.
- **Honest reporting:** a phase summary never claims an integration or test I haven't actually run.

## 7. Risk register

| ID | Risk | Likelihood | Impact | Mitigation | Phase |
|---|---|---|---|---|---|
| R1 | Daraja production go-live is delayed (needs a Paybill/Till, an M-Pesa org-portal admin and Safaricom approval) | High | High | Start the paperwork now. Build on the mock provider and sandbox. Be launch-ready with pay on delivery/collection and manual Paybill | 1→7 |
| R2 | Payment callbacks are lost, delayed or forged (they are unsigned) | Med | High | Secret callback path; CheckoutRequestID and amount must match; STK Query confirmation; idempotent apply; scheduled reconciliation | 4 |
| R3 | Overselling during concurrent checkouts | Med | High | Row locks taken in a fixed order, `CHECK (stock_quantity >= 0)`, the ledger, and a concurrency test | 4 |
| R4 | Bots or abusers reserving stock with fake guest orders | Med | Med | Turnstile; 30-minute hold for unpaid M-Pesa orders; at most 3 open unpaid orders per phone; staff confirmation for pay-later orders | 4 |
| R5 | Pre-rendering edge cases (a new product page not yet built, hydration mismatches) | Med | Med | Spikes S1 and S2 in Phase 1; SPA fallback with client loaders; rebuild via deploy hook on publish | 1, 7 |
| R6 | Slow mobile networks degrade the experience | High | Med | Static HTML, budgets (≤ 170 KB JS), responsive images, skeletons, retries, a cart that survives going offline | 2, 6 |
| R7 | No Supabase region in Africa, so latency | Med | Med | Measure Nairobi latency to eu-central-1, eu-west-2 and ap-south-1 before creating production; cache public data; use aggregate RPCs | 3, 7 |
| R8 | Account and receipt emails don't arrive | Med | Med | Custom SMTP with SPF/DKIM/DMARC (Supabase's built-in sender is for development only) | 3, 7 |
| R9 | Unverified claims, testimonials or images go live | Med | High | Placeholder flags, facts entered only by admins, a consent field, a pre-launch content checklist | 2, 6 |
| R10 | Regulatory gaps (live-bird movement, veterinary products, dressed meat, ODPC registration, eTIMS) | Med | High | Exclude regulated products until confirmed; compliance list in [REQUIREMENTS §8](REQUIREMENTS.md#8-compliance-considerations-for-professional-review) | 0→7 |
| R11 | Dependency churn (React Router 8, TypeScript 7, the ESLint 10 ecosystem lagging) | Med | Low | Exact pinned versions, a lockfile, compatibility notes, scheduled upgrade reviews | all |
| R12 | Mock or sandbox payments mistaken for real ones | Low | High | An `environment` column; mock mode refused when `APP_ENV=production`; TEST badges; excluded from revenue | 4 |
| R13 | Admin lock-out (lost MFA device, only one admin) | Low | High | At least 2 admins, a documented recovery procedure, last-admin protection | 5, 7 |
| R14 | Scope creep (marketplace, subscriptions, SMS) | Med | Med | MoSCoW scope in REQUIREMENTS; change control (§10) | all |
| R15 | Invoices don't meet KRA requirements (VAT status, eTIMS e-invoicing) | Med | High | No tax lines or compliance claims until the accountant confirms (BR-40); the document model reserves the eTIMS fields; integration is a separate task (P4-13) | 2C, 4 |
| R16 | Admin, chart or table code leaks into public bundles and slows the shop | Med | Med | Admin code only under `src/features/admin`; a test that the common-chunk rule can't match it; the budget script fails if a public page preloads admin chunks | 2C |
| R17 | Fake funnel events inflate the analytics counts | Med | Low | Counts only, a per-request cap, and analytics never drive money or stock decisions automatically | 2C, 3 |
| R18 | The larger admin scope delays launch | Med | Med | Milestones C1–C6 ship separately; Must items first; Should and Could items can move after launch without blocking it | 2C |

## 8. External dependencies and lead times

| Dependency | Needed by | Lead time / notes | Owner |
|---|---|---|---|
| **Safaricom Daraja production go-live** (Paybill or Till, M-Pesa org-portal admin, Lipa Na M-Pesa Online passkey) | Phase 4 sandbox (no wait); production before launch | Days to weeks. **Start now** | Business |
| Supabase account: staging project (Free) and production project (Pro) | Staging by Phase 4 (for sandbox callbacks); production by Phase 7 | Minutes. Pro is billed monthly | Business + me |
| Domain (`.co.ke` via a KENIC-accredited registrar, or `.com`) and DNS | Phase 7 | Hours to days | Business |
| Transactional email / SMTP provider (e.g., Resend, Brevo, Amazon SES) and its DNS records | Phase 3 (locally a mail viewer is enough); Phase 7 | Hours | Business + me |
| Cloudflare account (Turnstile; hosting if chosen) | Phase 3 (test keys before then) | Minutes | Business |
| WhatsApp Business number | Phase 2 (link target, placeholder until then) | Existing number | Business |
| **Real photography** of the farm and products | Phase 6 (before launch) | 1–2 weeks to arrange | Business |
| Product list, prices, units, minimum orders, delivery areas and fees, policies, FAQs | Phases 4–6 | — | Business |
| Legal and accounting review (privacy, terms, tax/eTIMS, licensing) | Before launch | 1–3 weeks | Business (advocate/accountant) |
| The business's KRA PIN and VAT status, and what invoices must show (BR-40) | Before real documents are issued (Phase 4); not needed for Phase 2C | Accountant's answer | Business (accountant) |
| Google Business Profile (address, hours, photos), and access to Google Search Console and Bing Webmaster Tools | Phase 7 | Profile verification can take days | Business + me |

## 9. Decisions needed from you

**Resolved 2026-10-13.** You approved the plan without changes, so the recommendations below are now the working decisions for D1–D5. You also authorised pushing to GitHub (D6). The repository is public, so the reference image stays out of version control (D2).

Still needed from the business, though none of it blocks Phase 1:
- Confirmation of the trading name, and any existing logo (D2).
- Whether chicks are sold from stock or booked by hatch date (D3).
- The Paybill or Till details, and the start of Daraja go-live (D5).

**Decision record** (the recommendation column is what was adopted):

| ID | Question | My recommendation (used as the default if you approve without changes) | Blocks |
|---|---|---|---|
| **D1** | Rendering architecture | React Router 8 framework mode, `ssr:false`, public pages pre-rendered at build time. The alternative, a plain SPA, is simpler but slower to get indexed, and product links shared on WhatsApp/Facebook show only a generic preview | Phase 1 |
| **D2** | Brand. Is "PoultryHub Kenya" the trading name? Is there an existing logo or brand colours? | Use "PoultryHub Kenya" with a placeholder wordmark, both centralised in config so they're easy to change. The reference image is a third-party design: keep it out of a public repo, or move it to `docs/design/` if the repo is private | Phase 1 (logo) |
| **D3** | Launch product range. Are chicks sold from stock or by booking a hatch date? | Eggs, day-old chicks, live birds (sold per bird in weight bands), point-of-lay pullets, feeds and equipment. Dressed chicken and veterinary products are excluded until licensing is confirmed. Chicks use "available from" dates as batch capacity | Phase 2 (navigation, sample data) |
| **D4** | Guest checkout | **Yes**, with a secret tracking link, Turnstile, a 30-minute stock hold for unpaid M-Pesa orders, and at most 3 open unpaid orders per phone | Phase 2 (checkout) |
| **D5** | Payment methods at launch. Do you already have a Paybill or Till? | M-Pesa STK Push when Daraja is live, plus pay on delivery, pay on collection, and manual Paybill confirmed by staff, each switchable in settings. Start the Daraja go-live now | Phase 4 configuration |
| **D6** | Git workflow | Commit on phase branches. Push and open PRs on GitHub **only if you say so**; otherwise commits stay local | Phase 1 |
| **D7** | Where the improvement plan lives (2026-12-02) | **Adopted:** in this file, with the scope recorded in REQUIREMENTS and TASKS (change control, §10) | — |
| **D8** | When the admin dashboard is built (2026-12-02) | **Adopted:** UI on mock data first (Phase 2C), then connected to Supabase in Phase 5 (ADR-016) | Phase 2C |
| **D9** | Credit accounts for business buyers (2026-12-02) | **Adopted:** not now. Documents are issued for normal orders; credit limits, statements and aging are recorded as later scope | Phase 2C |
| **D10** | Analytics scope (2026-12-02) | **Adopted:** business analytics from the database plus a cookieless, counts-only shop funnel. No visitor tracking, no cookies, no third-party script (ADR-018) | Phase 2C |

**Can wait until the phase shown:** delivery areas and fees (4) · email provider (3) · hosting provider and domain (7) · Supabase region after the latency test (3) · admin MFA (5, recommended on) · SMS notifications (after launch) · newsletter (after launch, needs double opt-in).

## 10. Change control

Any scope change (new feature, new integration, a different tech choice) goes in this file and in REQUIREMENTS.md, with a priority and its impact on the schedule, before it's built. Architecture changes get an ADR entry in [ARCHITECTURE §14](ARCHITECTURE.md#14-architecture-decision-records). Approved phases are never silently reworked. If later work forces a change to an approved phase, I'll tell you explicitly.

## 11. Change record: audit and scope change (2026-12-02)

You asked for a full analysis of the site and a phased plan for SEO, robots.txt, the sitemap, mobile responsiveness, security, and a large admin dashboard with analytics, reports, receipts and invoices. The decisions are D7–D10 (§9). The phases are 2B and 2C (§4), with additions to Phases 3–7.

### 11.1 Audit findings

Found by reading the code and docs, `pnpm audit`, and a live browser run of 22 pages at 320, 360, 414, 768 and 1280 px.

| Area | Already in place | Gaps found | Fixed in |
|---|---|---|---|
| **Security** | Env validation rejects secret keys and mock data in production; Markdown rendered without raw HTML; `?next=` limited to this site; a secret scan in CI; the header and CSP design in [API_AND_INTEGRATIONS §14](API_AND_INTEGRATIONS.md#14-static-hosting-integration) | **13 advisories.** `react-router@8.4.0`, which ships to browsers, has 2 high ones (fixed in ≥ 8.5.1). Dev tools: `cross-spawn` (critical, Windows), `undici` ×8, `minimatch`. **No audit step in CI** (NFR-SEC-8) and no Dependabot. **The headers aren't shipped:** no `_headers` or `_redirects`, and the preview server doesn't send them, so the CSP has never run against the app | P2B-01 to P2B-05 |
| **SEO** | Unique titles, descriptions, canonical URLs and Open Graph tags; Product, BreadcrumbList, BlogPosting and Organization JSON-LD; robots.txt and a 41-URL sitemap, both pre-rendered; `e2e/seo.spec.ts` | **Soft 404s:** the planned `/* → __spa-fallback.html 200` rewrite answers unknown URLs with 200. Product JSON-LD has flat offers, with no `ProductGroup`, brand, shipping or return policy. No LocalBusiness data. The sitemap's `lastmod` uses the publish date, with none for categories or policies and no images. No `X-Robots-Tag`. Only an SVG favicon, with no touch icons or manifest | P2B-06 to P2B-11 |
| **Mobile** | No overflow at 360 px and up on any page tested; 44 px controls; menu focus trap; sticky buy bar | **The shop and category pages overflow by 20 px at 320 px** (the Filters and Sort row). The supported minimum was 360 px. No automated overflow test. No admin mobile patterns yet | P2B-12, P2B-13, Phase 2C |
| **Performance** | 170 KB JavaScript budget in CI; AVIF/WebP images; Lighthouse over HTTP/2: Home 87, Shop 92, Product 96 | Home LCP 2.5–3.2 s against the 2.5 s target | P2B-14, P6-04 |
| **Admin** | Shell, navigation, route map, metric definitions, library choices | Every module is a placeholder. No admin contracts, no roles in the session, no admin data. No invoices, quotations, credit notes, document numbering, KRA PIN fields or analytics storage. The only receipt is the customer's printable order receipt (ORD-04) | Phase 2C, then 3–5 |
| **Docs** | Complete planning set | The README status line was out of date | P2B-15 |

### 11.2 Out of scope, recorded for later

Credit accounts, customer statements and aging; `.xlsx` export; scheduled report emails (until an email provider exists); visitor analytics (Cloudflare Web Analytics or GA4); admin dark mode; farm production records (flock, egg collection, feed); KRA eTIMS transmission until the accountant confirms; SMS.
