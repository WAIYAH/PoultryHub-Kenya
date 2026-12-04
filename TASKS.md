# Tasks: PoultryHub Kenya

> **Legend:** `[x]` done · `[ ]` to do · ⏳ blocked on external input (owner in brackets).
> Task IDs are stable. Reference them in commit messages, e.g. `feat(cart): enforce quantity rules (P2-07)`.
> This file is updated in the same change as the work it tracks.

---

## Phase 0: Discovery & planning ✅ (2026-10-13)

- [x] **P0-01** Inspect the repository, git history and local toolchain (Node 24.15, pnpm 10.28.2, Git 2.54, Docker 29.4; no Supabase CLI)
- [x] **P0-02** Study the design reference; document what to keep, adapt and avoid ([DESIGN_SYSTEM §2](DESIGN_SYSTEM.md#2-reference-analysis))
- [x] **P0-03** Verify current package versions and peer compatibility (npm registry). Outcome: TypeScript 6.0.3, ESLint 9.39, no `vaul`
- [x] **P0-04** Verify docs for React Router 8 SPA + pre-rendering, Supabase API keys, Edge Function secrets, regions and plan limits
- [x] **P0-05** Compute WCAG contrast ratios for the palette ([DESIGN_SYSTEM §3.2](DESIGN_SYSTEM.md#32-measured-contrast))
- [x] **P0-06** Write PLAN, REQUIREMENTS, ARCHITECTURE, DESIGN_SYSTEM, DATABASE, API_AND_INTEGRATIONS, TASKS, TESTING and `.env.example`
- [x] **P0-07** Plan approved 2026-10-13 with the recommended defaults for D1–D5; pushing authorised (D6) ([PLAN §9](PLAN.md#9-decisions-needed-from-you))

## Phase 1: Foundation & design system ✅ (2026-10-13)

**Setup**
- [x] **P1-01** `phase/1-foundation` branch. `.gitignore` covers dependencies, build output, generated route types, `.env*` (except `.env.example`), Supabase local files and test reports
- [x] **P1-02** The repository is public, so `Reference image.jpeg` stays out of version control (git-ignored) per D2
- [x] **P1-03** React Router 8.4 framework app (Vite 8.3, React 19.3, TypeScript 6.0.3) with `appDirectory: "src"`, `ssr: false` and `prerender`. Every static route must be classified in `src/config/prerender.ts`, or the build fails
- [x] **P1-04** `package.json` with exact versions, `packageManager`, `engines` and scripts; `.nvmrc`; `pnpm-workspace.yaml` (holds the jsx-a11y peer-range rule; no dependency build scripts were needed yet)
- [x] **P1-05** TypeScript strict mode plus `noUncheckedIndexedAccess`; `@/*` and `@contracts/*` aliases (resolved natively by Vite 8); typegen runs inside `typecheck`
- [x] **P1-06** Linting and formatting. ESLint **10** flat config (ADR-003 revised, because npm marks ESLint 9 unsupported), with typed typescript-eslint, react-hooks 7 (React Compiler rules), jsx-a11y and the layering rules. Prettier with the Tailwind plugin
- [x] **P1-07** Vitest 5 (separate config) with Testing Library and jsdom: 12 files, 90 tests
- [x] **P1-08** Playwright 1.64 + axe. `mobile-360` and `desktop-chrome` run by default; `E2E_FULL_MATRIX=1` adds WebKit, Firefox and tablet. 154 tests (152 passed, 2 skipped by design)
- [x] **P1-09** `.github/workflows/ci.yml`: quality job (lint, format, types, tests, build, bundle budget, secret scan) and E2E job. **Green on GitHub** (PR #2): quality 35 s, E2E 1 min 18 s on Linux Chromium. The first run caught lint depending on locally generated route types; fixed with a `typegen` step before `lint` and `typecheck`

**Design system**
- [x] **P1-10** Tailwind 4 tokens with the default palette disabled. Base layer covers typography utilities, the focus ring (gold on dark surfaces) and reduced motion
- [x] **P1-11** Plus Jakarta Sans Variable, self-hosted with the Latin file preloaded. Lucide icons. Brand icons generated from Simple Icons 16.35 (CC0)
- [x] **P1-12** shadcn/ui (Radix) primitives, themed. Focus rings at full contrast, 44 px controls, 16 px inputs, brand button and badge variants. `sonner` is hand-written, because shadcn's version needs next-themes. The CLI's `cn` package was replaced by our local `cn()`
- [x] **P1-13** Shared components: Container, Section, SectionHeading, Eyebrow, PageHeader, PriceDisplay, StockBadge, EmptyState, ErrorState, QuantitySelector, ResponsiveImage, WhatsAppLink, Reveal, DemoModeBanner, PlaceholderNotice, MotionScope. JSON-LD goes through the React Router `meta` descriptor (`src/lib/seo.ts`), so no component is needed; status badges are Badge tones
- [x] **P1-14** Motion per spike S4: CSS hero keyframes, CSS + IntersectionObserver reveals, and `<MotionScope>` (async LazyMotion, `reducedMotion="user"`) for on-demand components; `useHydrated()`
- [x] **P1-15** Placeholder egg-and-sprout mark, wordmark and SVG favicon, replaced when the business supplies a logo (D2)

**App shell**
- [x] **P1-16** `routes.ts` registers all 59 routes in ARCHITECTURE §6. Unbuilt pages share a placeholder titled from `src/config/pages.ts`. `/dev/design-system` is excluded when `VITE_APP_ENV=production`
- [x] **P1-17** Layouts: Public (sticky frosted header, lazy mobile menu sheet, footer, demo banner), Checkout (minimal chrome), Account (tabs), Admin (sticky, scrollable sidebar plus mobile sheet). The announcement bar component is ready but not shown until content exists
- [x] **P1-18** Root ErrorBoundary (development-only config diagnostics), 404 route (`noindex`), access-denied route, HydrateFallback, route announcer with focus moved to the page heading, skip link
- [x] **P1-19** TanStack Query client (defaults per §7.2). Environment validation in `src/lib/env.ts` is hand-written, keeping 22 KB of Zod off every page. It rejects secret keys and mock data in production
- [x] **P1-20** Domain modules with tests: `money`, `phone`, `units` (BR-06), `counties` (47), `dates` (EAT), `whatsapp`, `availability`
- [x] **P1-21** Catalogue service contract with mock implementation and build-time implementation selection; cart store (persist v1, `skipHydration`). The remaining contracts (orders, payments, content, account) arrive with their Phase 2 screens

**Spikes & verification**
- [x] **P1-22** Spike S1 passed. See ARCHITECTURE §14.2
- [x] **P1-23** Spike S2 passed
- [x] **P1-24** Spike S3 passed
- [x] **P1-25** Spike S4 failed the budget as designed, then fixed: public pages went from 230 KB to 136–155 KB (ADR-014, ADR-015). Bundle-budget script in CI
- [x] **P1-26** All Phase 1 exit criteria verified (PLAN §4). Responsive review via screenshots at 360, 768 and 1280 px

## Phase 2: Customer-facing frontend on mock data ✅ (2026-12-02)

**Data**
- [x] **P2-01** Typed fixtures, all marked `SAMPLE`: 4 categories; 20 products across every type (variants, units, MOQ, step, pre-order batches, enquiry-only, pick-up-only, Swahili keywords); 3 zones, 17 areas and 2 pick-up points; settings; content blocks; 12 FAQs; testimonials (empty by default); 5 blog posts; 4 policy templates; 3 promo codes; a demo account with 3 example orders
- [x] **P2-02** Mock services for all nine contracts, each loaded on first use (`src/services/lazy.ts`) so fixtures stay out of initial bundles. Fixed 250 ms latency; `?mock=slow|empty|error` plus checkout scenarios `price-changed|low-stock|area-closed`; stock-aware quote with promos and zone fees; idempotent order placement with every recovery error; hold expiry; demo M-Pesa state machine; mock auth with email-link codes. Demo writes persist in `localStorage` (`phk-demo-state`). 47 tests named by rule ID
- [x] **P2-03** 12 illustrative photos, CC0 or Public Domain Mark only, each licence checked at the source; 3 are from Kenya. No identifiable people, no cages. `pnpm images` (sharp) downloads sources from `scripts/images/manifest.mjs`, writes 480/960 WebP crops, an AVIF art-directed hero and JPEGs for link previews, and generates `public/images/CREDITS.md` and the typed rendition list. Cards ≤ 40 KB at 480 px; desktop hero 62 KB AVIF

**Pages & features**
- [x] **P2-04** Home: every section in [DESIGN_SYSTEM §10.1](DESIGN_SYSTEM.md#101-home-page-blueprint). Content from the build-time loader; category prices and featured products revalidate in the browser. Testimonials are hidden while none are published (their carousel loads on demand)
- [x] **P2-05** Shop and category pages: grid, filters (sidebar on desktop, a lazy sheet on mobile), search, sort, numbered pagination, removable filter chips. Filters live in the URL (unit-tested); pre-rendered pages show the unfiltered view until hydration. Loading, empty and error states
- [x] **P2-06** Product details: gallery, variant picker, quantity rules (BR-06), sticky mobile buy bar, specifications, delivery and pick-up info, product FAQs, related products, WhatsApp enquiry; quote requests for enquiry-only products. Product and BreadcrumbList JSON-LD. Price and stock revalidate after hydration; related products load after the buy box
- [x] **P2-07** Cart: drawer and page, quantity rules, server-checked lines with one-tap fixes (price change, stock, quantity rule, unavailable), delivery estimate by county and area, promo field. Cart store v2 with migration saves the promo code and area. "Order again" is on the order page for orders that are no longer pending (P2-10)
- [x] **P2-08** Checkout: four numbered sections (details, delivery or pick-up, payment, review), with a sticky summary on desktop and a collapsible summary bar on mobile. County → configured area → town (prefilled from the area) → estate, street or building → directions → instructions, or a pick-up point. Pick-up-only items force pick-up (BR-14); only valid payment methods are offered (BR-17). React Hook Form with `zod/mini`: inline errors and a focused error summary that shrinks as fields are fixed. A session draft keeps the form and the idempotency key, which survives a network error and is renewed after a definite rejection. M-Pesa orders send the prompt straight away. Recovery screens for `PRICE_CHANGED`, `INSUFFICIENT_STOCK`/`QUANTITY_RULE`, `AREA_NOT_SERVED` and `TOO_MANY_OPEN_ORDERS`; inline fixes for promo codes and minimum orders. Signed-in customers get their profile and default address filled in, plus a saved-address picker (P2-10)
- [x] **P2-09** Order page: confirmation with next steps by payment method; M-Pesa panel (waiting with the hold countdown; cancelled, failed or timed out with retry and a changeable number; paid with the receipt), polling 3 s → 15 s → manual; Paybill instructions and code submission; TEST controls in non-production builds only; timeline, items and totals, delivery or pick-up details, copyable secret link, WhatsApp help, cancel while pending (ORD-02), printable receipt. Without access it shows "not found" (BR-28). Track Order page (pre-rendered): number + phone, status and timeline only
- [x] **P2-10** Auth screens on mock auth: sign in (demo account shortcut in demo builds), sign up with an emailed confirmation link (shown on screen in the demo), callback (each code used once), forgot and reset password. `?next=` only returns to pages on this site. The account area redirects to sign-in when signed out. Account overview (greeting, quick links, recent orders, default address), paginated order history, profile, saved addresses (up to 10, one default, any county with served areas only for delivery), security (change password, sign out here or everywhere, deletion requests). Checkout prefill and "Order again" (`OrderItem.variantId` added to the contract). Turnstile waits for Phase 3
- [x] **P2-11** About, Services (offered only), Contact (phone, WhatsApp, email, map link and hours; a validated form with mock submit, prefilled by `?subject=`, `?product=` and `?order=` links), FAQ grouped by topic with jump links, Blog index (tag filters and pages in the URL) and article pages (cover, reading time, tags, WhatsApp share, related articles, BlogPosting JSON-LD), Search across products (Swahili names), articles and FAQs, and the four policy pages showing their review status. Markdown is converted at build time (`marked` → JSON tree → `Prose`, no raw HTML); the parser loads in the browser only for articles published after the build
- [x] **P2-12** Announcement bar (in the pre-rendered HTML, so no layout shift), floating WhatsApp button (not in checkout or admin; lifts above sticky bars), footer with hours, payment methods and real social links only. Site settings load in the root loader. Without a configured number, demo builds use WhatsApp's share link and real builds hide WhatsApp
- [x] **P2-13** Loading, empty, error, success and offline states on every data view: offline banner; home, shop, category, product, cart, checkout, order, track order, auth, account, blog and search. Static content pages have nothing to load in the browser. Forced-state E2E (J14) is part of P2-16
- [x] **P2-14** Motion and micro-interactions per [DESIGN_SYSTEM §12](DESIGN_SYSTEM.md#12-motion-system): 150 ms page cross-fades (View Transitions; the header stays put), scroll reveals on About, Services and blog cards, slow hero shapes on desktop. All of it is off with reduced motion
- [x] **P2-15** SEO: meta per route, canonical URLs, OG images, JSON-LD (known fields only), sitemap, robots, `noindex` rules. `e2e/seo.spec.ts` checks every sitemap page (unique title, description and canonical; JPEG or PNG link preview; one h1; valid JSON-LD) and that private routes are `noindex`

**Verification**
- [x] **P2-16** Unit and component tests (TESTING §6.1–6.2), including product cards and the shop filters. E2E on 360 px and desktop: J1, J4, J5, J6 (demo email links in place of Mailpit), J7, J13 (menu focus trap), J14 (forced states) and the link crawl, plus the checkout recovery screens
- [x] **P2-17** Lighthouse, axe and responsive screenshots (360–1440 px); fix what they find.
  - **axe:** no serious violations on the pages tested.
  - **Lighthouse (mobile):** Accessibility and Best Practices 100, CLS ≤ 0.005. SEO 69 fails only `is-crawlable`, because staging's robots.txt blocks crawlers by design.
  - **Screenshots:** taken at all six widths. Fixed what they showed: the quote button overflowing its card at 360 px, Markdown tables being dropped, the cart's county and area selects being cut off, and egg and broiler FAQs showing on every product page.
  - **Performance:** the stylesheet was the last tag in `<head>`, after ~30 modulepreload links, so over HTTP/1.1 first paint waited behind the scripts. It now comes first (`precedence` in `root.tsx`). Medians of three runs: over the local HTTP/1.1 preview, Home 84, Shop 83, Product 86 (was 82, 83, 85). Over HTTP/2, as the production host serves it, Home 87, Shop 92, Product 96, with LCP 2.3–2.6 s on Shop and Product and 2.5–3.2 s on Home. The rest of the HTTP/1.1 gap is Lighthouse's simulation counting all ~165 KB of modulepreloaded JS before first paint. Lowering their priority cut simulated FCP but made LCP and blocking time worse, so it was dropped. Scores on this laptop swing by up to ±6 with its CPU speed. The "hero paints 900 ms late" lead is not about the hero. In headless Chrome on this laptop, the first frame reaches the screen 0.4–1.4 s after load, even with JavaScript blocked or animations off, and the delay swings with GPU flags and machine load. A plain HTML page shows a smaller delay (~120 ms). Not reproduced in Playwright (~150 ms); recheck on the staging host.
- [x] **P2-18** Phase 2 summary and demo walkthrough → 🔒 **approved 2026-12-02** (PR #5, together with Phase 2B)

## Phase 2B: Hardening (security, SEO, mobile) ✅ (2026-12-02)

Findings behind each task: [PLAN §11.1](PLAN.md#111-audit-findings). Branch `phase/2b-hardening`.

**Security**
- [x] **P2B-01** Upgraded `react-router`, `@react-router/dev` and `@react-router/node` 8.4.0 → **8.5.3** (fixes two high advisories, route-matching DoS and turbo-stream prototype pollution; release notes read, no breaking changes; 8.5.0 deprecates the `viewTransition` props, which keep working in v8). Spikes S1–S3 pass in the E2E suite
- [x] **P2B-02** Dev-tool advisories fixed without overrides: `eslint` 10.16.0, `typescript-eslint` 8.74.0 (its namespace-import check moved the shadcn primitives to `import type * as React`), `jsdom` 30.1.3, with `cross-spawn`, `minimatch` and `undici` re-resolved in range. **`pnpm audit`: no known vulnerabilities** (was 13: 1 critical, 7 high)
- [x] **P2B-03** CI: `pnpm audit --prod --audit-level high` fails the build; a full audit warns (`::warning::`) so a dev-tool advisory can't block an urgent fix. `.github/dependabot.yml`: npm and GitHub Actions, weekly (Monday 06:00 EAT), minor and patch grouped (NFR-SEC-8)
- [x] **P2B-04** Host rules generated at build time by `scripts/write-host-files.mjs` from `src/config/prerender.ts` (not hand-written in `public/`, so they can't drift): `_redirects` (client-rendered prefixes → SPA shell, 200), `_headers` (HSTS, nosniff, Referrer-Policy, Permissions-Policy, X-Frame-Options, COOP, CSP; cache rules; `X-Robots-Tag: noindex` on private paths, `.data` and the shell, SEO-05). The CSP run found a font inlined as `data:`; fonts are now never inlined (Vite `assetsInlineLimit`), keeping `font-src 'self'`. Cloudflare rule semantics checked against its docs
- [x] **P2B-05** `scripts/serve-static.mjs` applies `_redirects` (first match, rewrites even over files) and `_headers` (all matches, duplicates joined, `!` removal) like Cloudflare, and serves the nearest `404.html` with 404. `e2e/headers.spec.ts`: headers, noindex, caching, statuses, and zero CSP violations on 19 templates

**SEO**
- [x] **P2B-06** Real 404s (SEO-01): `/404` pre-rendered and moved to `404.html`. Because Cloudflare applies `_redirects` even when a file exists, dynamic sections aren't rewritten: `products/`, `shop/` and `blog/404.html` are the SPA shell, so pages published after the build render (404 status until the next build). Foundation and route specs updated to assert the statuses
- [x] **P2B-07** Product JSON-LD (SEO-02): a `ProductGroup` (`productGroupID`, `variesBy` size, `hasVariant`) when there are several variants, each with an offer URL that preselects it (`?variant=<sku>`, applied after hydration in `product-purchase.tsx`). No `shippingDetails` (Google supports sub-country regions only for the US, Australia and Japan, and applies the lowest rate) and no brand (none supplied). Checked against Google Search Central. Unit tests + E2E preselection test pass
- [x] **P2B-08** `businessJsonLd()` replaces `organizationJsonLd()`: one entity (`@id` `/#business`) on Home and Contact; a `LocalBusiness` with `PostalAddress`, `geo` and `hasMap` once `SiteSettings.address` (new, with `geo`) is supplied, else an `Organization`; the returns policy linked (`merchantReturnLink`) only once reviewed. Opening hours stay out until stored as structured data. Unit tests + E2E pass
- [x] **P2B-09** Sitemap (SEO-04): `lastmod` from `updatedAt` (new on products and posts; sample data defaults it to `publishedAt`), categories from their latest product, policies from `lastReviewedAt`, none for static pages; `image:image` entries; only pre-rendered pages listed (same source as pre-rendering), so every URL answers 200; robots also disallows `/__spa-fallback.html`. Spike S3 now expects 40 URLs and no `layers-mash` (it stands in for a product published after the build)
- [x] **P2B-10** `pnpm icons` (`scripts/build-icons.mjs`, offline, sharp) writes `apple-touch-icon.png` (cream background: iOS turns transparency black), `icon-192.png`, `icon-512.png` and `icon-maskable-512.png` (mark inside the safe zone); `public/site.webmanifest`; links in `root.tsx`; `og:image:width`/`height` for the default preview (1200×630)
- [x] **P2B-11** SEO tests: `src/lib/seo.test.ts`, `src/features/catalog/product-seo.test.ts`, `src/routes/system/robots.test.ts` (production robots.txt); E2E: sitemap URLs answer 200 with dates, every listed image is JPEG, PNG or WebP (some sample products have no photo by design) and at least one product lists one; ProductGroup variant links; one business entity

**Mobile & performance**
- [x] **P2B-12** Fixed the 20 px overflow at 320 px on Shop and category pages (`shop-view.tsx`: the Sort label may shrink, the select fills it; unchanged wherever it already fitted). The responsive suite passes at 320 px on every page
- [x] **P2B-13** `e2e/responsive.spec.ts`: every sitemap URL plus search, cart and checkout (with an item), auth, account and 404 at 320 and 360 px (phone emulation) and 768 and 1280 px: no sideways scroll, nothing cut off outside deliberate scroll areas, controls ≥ 24 px (toggles by their label). One spec loops the widths instead of a fourth Playwright project, to keep the run short. Passes
- [x] **P2B-14** Home LCP over HTTP/2 rechecked: **2.29 s**, within the 2.5 s target (NFR-PERF-1), so no hero or modulepreload changes were needed. The LCP element is the mobile hero AVIF.
  - **Method:** Lighthouse 13.5.0 mobile (simulated throttling), Chrome 158, staging build, median of three runs per page. HTTP/2 came from a throwaway local TLS proxy in front of `pnpm preview`, so the headers, rewrites and Brotli match the E2E runs. Headless Chrome here sometimes fails to record a trace (`NO_NAVSTART`); those runs were retried and not counted.
  - **Performance over HTTP/2:** Home 97, Shop 98, Product 98 (LCP 2.29, 2.02 and 2.15 s). Over the HTTP/1.1 preview: Home 88, Shop 88, Product 86 (P2-17: 84, 83, 86), so every page now scores at least 85 on both.
  - **Other categories:** Accessibility and Best Practices 100. SEO fails only `is-crawlable`, because staging's robots.txt blocks crawlers by design. CLS ≤ 0.004.
  - **Caveats:** P2-17 didn't record its HTTP/2 method, so the comparison with its 87 is indicative only; the gain fits P2B-16's −8.3 KB. These are lab numbers; field LCP on a mid-range phone over 4G is checked on the staging host (P6-04).

- [x] **P2B-16** Remove tailwind-merge from the app bundle (ADR-019, decided 2026-12-02): the React Router upgrade put Home at the 170 KB budget. `cn()` becomes `clsx`; the 46 class conflicts found by a crawl are removed at the source (Button and Badge variants, either/or nav states, `withDefaults()` for overridable defaults, `max-*:hidden`); a dev-only console check keeps them out. Verified: 269 screenshots (every page, state, menu, drawer and dialog at 320, 360, 768 and 1280 px) are pixel-identical apart from image-loading noise and one intended fix (link-styled buttons built with `buttonVariants()` had carried two font sizes, so `lg` and `sm` rendered at 15 px; they now get 16 px and 14 px like `<Button>`); a dev-mode crawl reports 0 conflicts (with positive controls). **Home 170.0 → 161.7 KB**; every page −8.3 KB

**Close-out**
- [x] **P2B-15** README status; Phase 2B summary (verified vs not tested); P2-18 walkthrough → 🔒 **approved 2026-12-02**; PR #5 merged

## Phase 2C: Admin dashboard on mock data 🔒

> **Status 2026-12-04:** C1 (P2C-01 to P2C-08) is complete on branch `phase/2c-admin` and goes up as the C1 pull request. Next: C2 (operations), starting with P2C-09.

Branch `phase/2c-admin`. One pull request per milestone. Design: [ARCHITECTURE ADR-016 to ADR-018](ARCHITECTURE.md#141-adr-log), [DATABASE §16](DATABASE.md#16-documents--analytics-added-2026-12-02), [DESIGN_SYSTEM §9.6](DESIGN_SYSTEM.md#96-admin-patterns-added-2026-12-02).

**C1: Foundation**
- [x] **P2C-01** Admin contracts (`src/services/admin-contracts.ts`) and `getAdminServices()` (`src/services/admin.ts`, each service a lazy chunk, imported only by admin code). The contract grows per milestone: C1 has the shell's services (notifications, command-palette search); C2–C5 add theirs. Admin domain types in `src/types/admin.ts`, mirroring DATABASE.md
- [x] **P2C-02** `DemoState` v2 with a stepwise migration chain (later milestones can add v3 the same way) and a tested v1 → v2 migration that keeps every visitor's orders, accounts and addresses. v2 adds order notes, movements, documents, sequences, audit, per-member notification "seen" times and funnel counts; roles live on users (the team). Edits use copy-on-write: a changed history order is copied into the state. Mock admin services in `src/services/mock/admin/` act as RLS (UNAUTHENTICATED, FORBIDDEN, staff limits). Notifications are derived, as there is no notifications table
- [x] **P2C-03** SAMPLE history generated in `src/mocks/fixtures/history.ts` (never stored: ~3.9 MB as JSON would overflow localStorage). Deterministic per end time: ~1,600 orders numbered from PH010001, payments, refunds, all four channels, promo codes, a BR-21 late payment, and ~2,900 stock movements from a time-ordered simulation (running balances never negative, ending at the catalogue stock, zone delivery days respected), plus funnel counts. 37 ms to generate. 24 tests check the DATABASE invariants
- [x] **P2C-04** Roles: `SessionUser.roles`; demo owner (`admin@poultryhub.example`) and staff (`staff@poultryhub.example`) with sign-in shortcuts, landing on `/admin`. Guard (UX only): the layout loader redirects signed-out visitors to sign-in and customers to `/access-denied`; `AdminGate` follows the live session; staff on owner-only pages get an in-shell explanation. Access rules in `src/features/admin/access.ts` (unknown admin pages fail closed) drive the navigation. The five route groups added on 2 Dec are registered. E2E: `e2e/admin.spec.ts`, and every admin route signed in
- [x] **P2C-05** Bundle isolation (R16). `scripts/bundle-isolation.mjs` walks the module graph: a module is admin-only when every import path leads through admin code, seeing through library re-export barrels (lucide icons, motion) by the names importers use. The common-chunk group leaves admin-only modules out; the build writes `build/admin-chunks.json`, and `check-bundle-budget.mjs` fails if any pre-rendered page loads one (verified with a deliberate leak: exit 1, page and modules named). 20 unit tests, including import cycles, nested barrels and React Router's route proxies. Current build: 45 pages within budget, 2 admin chunks, no leaks
- [x] **P2C-06** Dependencies checked on npm and pinned (ADR-020, decided 2026-12-04): added `recharts` 3.11.3 (with its `react-is` peer at 19.3.0, matching React) and `cmdk` 1.1.1 (reuses the installed Radix dialog, id, primitive and compose-refs); `pnpm audit --prod` clean. Not added: `@tanstack/react-table` (own typed DataTable) and `date-fns` + `@date-fns/tz` (EAT ranges, presets, comparison periods and UTC query bounds, with tests; moved to the admin-only `src/domain/date-ranges.ts` in P2C-07). The isolation check's admin-library list drops the table package
- [x] **P2C-07** UI kit in `src/features/admin/components` and `lib`, exported from `@/features/admin`:
  - **Lists:** `DataTable` (a real table from 768 px, cards below; sortable headers, page selection with a partial state, row links, loading, empty and error states), `useListState` (page, sort, search and filters in the URL, validated; changes return to page 1), `FilterBar` (debounced search, inline filters on desktop and a bottom sheet on phones, removable chips), `FilterSelect`, `SavedViewTabs` (ready-made views as links, plus views saved on this device), `BulkActionBar` (sticks to the bottom), `ListPagination`; formula-safe CSV with a BOM in `src/lib/csv.ts` (moved forward from P2C-23)
  - **Dashboards:** `KpiCard`/`KpiGrid` (arrow plus words for the change; inline SVG sparkline), `ChartCard` (one-sentence summary, chart or table view, fixed height), recharts `TrendChart`, `RankingChart` and `ColumnChart` loaded only when shown, `DateRangePicker` with `useDateRange` (EAT presets, custom days, comparison period, all in the URL)
  - **Records and forms:** `AdminPageHeader`, `DetailHeader` (actions in a bottom bar on phones), `DetailLayout`, `DetailPanel`, `FormSection`, `SaveBar`, `UnsavedChangesGuard` (in-app dialog and the browser prompt), `ConfirmDialog` with an optional required reason; admin order labels
  - **Review page:** `/admin/ui-kit` (development and staging builds only) shows the dashboard, list, detail and form templates on its own SAMPLE orders; reviewed at 360, 768 and 1280 px with no console warnings and no sideways scroll
  - **Tests:** unit tests for URL state, date ranges, change maths and CSV; DataTable component tests; `e2e/admin-kit.spec.ts` (each template on phone and desktop with axe, plus filters, saved views, selection, date range, reason dialog and unsaved-changes guard)
  - **Bundle finding:** admin chunks count toward the common-chunk share threshold, so the kit first put Radix Dialog on every public page (+13 KB). Overlays and form controls now never join that chunk (ADR-015, `vite.config.ts`), and admin-only date ranges moved out of `dates.ts`. Public pages end **+0.3 to +0.7 KB** against P2C-06 (two shared icons: `chevron-left` joined the common chunk, `calendar-days` split out of Home). Open item for C6: count only public chunks toward the share, so admin pages can't move public code at all
- [x] **P2C-08** Shell (ADM-01, ADM-17, ADM-29):
  - **Top bar:** breadcrumbs from the navigation (phones show the current page only), a search button, the notification bell, and a profile menu with the role badge, "View the shop", keyboard shortcuts, the demo role switch (demo builds only: signs in as the other demo team member and clears the admin cache) and sign-out
  - **Sidebar:** folds into an icon rail with tooltips on desktop, remembered per device; the menu sheet on phones and tablets is unchanged
  - **Command palette** (`cmdk`, its own dialog so no class overrides): Ctrl/⌘+K or `/`; Orders, Customers and Products from the search service, then Pages and Actions, each limited to what the role may open; loaded in the background once the admin is idle
  - **Shortcuts:** `?` lists them; `g` then a letter goes to a module (only modules the role may open); single keys never fire while typing. Logic in `src/features/admin/shell.ts`, with tests
  - **Bell:** unread count, items grouped by type, "Mark all as seen", polls every 60 s (`adminQueries`, everything under `["admin"]`)
  - **Verified:** templates reviewed at 360, 768 and 1280 px (P2C-07) and the shell at the same widths with no console warnings or sideways scroll; `e2e/admin-shell.spec.ts` (breadcrumbs, palette from the keyboard with axe while open, shortcuts, bell, role switch, sidebar)

**C2: Operations**
- [ ] **P2C-09** Overview: DATABASE §15 KPIs with period comparison, sales trend, best sellers, recent activity, "needs attention" queue; no revenue for staff (ADM-02)
- [ ] **P2C-10** Orders: list, filters, saved views, search; detail with timeline, notes, rider and ETA; transitions (BR-24); record payment; refund (admin, BR-22); cancel with stock release; bulk actions; CSV (ADM-06, ADM-30)
- [ ] **P2C-11** Manual and phone orders with the normal pricing rules and an audited admin discount (ADM-19)
- [ ] **P2C-12** Payments: list, detail, raw events (admin), review and unmatched queues, resolve actions, daily cash-up view (ADM-08)
- [ ] **P2C-13** Inventory: overview, adjustments with reasons (restock, mortality, breakage, return, count correction), movement ledger, CSV (ADM-05)
- [ ] **P2C-14** Customers: list, profile, orders, lifetime value, ban (ADM-07)
- [ ] **P2C-15** Messages inbox and notifications (polling in mock mode) (ADM-13, ADM-17)

**C3: Catalogue, website & administration**
- [ ] **P2C-16** Products: create and edit, variants, specifications, Swahili keywords, SEO fields with Google and WhatsApp previews, images resized in the browser (480/960/1600 WebP, alt required, reorder), archive (ADM-03)
- [ ] **P2C-17** Categories (reorder), promotions (with redemption stats), delivery zones, areas and pick-up points (ADM-04, ADM-09, ADM-10)
- [ ] **P2C-18** Content blocks, FAQs, testimonials (consent), policies (last reviewed), blog editor with preview, scheduling and SEO fields (ADM-11, ADM-12)
- [ ] **P2C-19** Settings, including KRA PIN, VAT flag (off; BR-40), document prefixes, invoice footer, payment instructions; team with last-admin protection; audit log viewer (ADM-15, ADM-16)

**C4: Analytics & reports**
- [ ] **P2C-20** Metric functions per DATABASE §15 in `src/services/mock/admin/metrics.ts`, with hand-computed fixture tests (the reference Phase 5 must match)
- [ ] **P2C-21** Analytics tabs: sales, products, customers, payments, delivery, losses, promotions (ADM-20)
- [ ] **P2C-22** Funnel: `src/lib/analytics.ts` `track()` (counts only, Global Privacy Control respected, < 1 KB), calls on product view, add to cart, checkout start and order placed; funnel tab (ADM-21, BR-39)
- [ ] **P2C-23** Report catalogue with CSV (`src/lib/csv.ts`: BOM, formula-safe) and print/PDF layouts; monthly accountant pack (ADM-22)

**C5: Documents**
- [ ] **P2C-24** Document model and numbering: immutable snapshots, gapless per type per year, void only (BR-35 to BR-38); `DocumentFrame` with A4 and 80 mm print rules
- [ ] **P2C-25** Receipts and invoices (ADM-23, ADM-24); checkout business-invoice section (CHK-08); documents on the order page and in the account (ORD-05)
- [ ] **P2C-26** Quotations with conversion to an order (ADM-25)
- [ ] **P2C-27** Credit notes on refund; delivery notes and packing slips (ADM-26, ADM-27)
- [ ] **P2C-28** Document register: search, reprint, void with reason (ADM-28)

**C6: Verification**
- [ ] **P2C-29** Unit and component tests (metrics, numbering, CSV, EAT ranges, guards, migration, DataTable, DateRangePicker, KpiCard); E2E J8–J12 on mock data and J15–J19; Playwright PDF check of every document template; axe on every admin template; keyboard-only J9; screenshots at 360, 768 and 1280 px; public budgets unchanged
- [ ] **P2C-30** Phase 2C summary and admin walkthrough → 🔒 **your approval**

## Phase 3: Supabase backend & authentication

- [ ] **P3-01** Add the `supabase` CLI as a dev dependency (approve its build script in pnpm), run `supabase init`, and configure `config.toml`: auth redirect URLs, captcha, email templates, and `verify_jwt = false` per function
- [ ] **P3-02** ⏳ Create the staging Supabase project and measure latency from Kenyan networks to the candidate regions *(business account; I run the test)*
- [ ] **P3-03** Migrations 1–8 ([DATABASE §13](DATABASE.md#13-migration-plan)), with RLS in the same file as each table
- [ ] **P3-04** `seed.sql` mirroring the Phase 2 fixtures (all `SAMPLE`)
- [ ] **P3-05** pgTAP helpers, meta-tests, and the RLS matrix for Phase 3 tables
- [ ] **P3-06** Generated types; Supabase service implementations (catalogue, content, delivery, account, auth) with mappers and tests
- [ ] **P3-07** Auth: sign-up (profile trigger), email confirmation, sign-in, PKCE password reset, sign-out (this device / all devices), Turnstile captcha
- [ ] **P3-08** Profiles and saved addresses under RLS; account pages wired to real data
- [ ] **P3-09** Storage buckets and policies; image URL and `srcset` helper
- [ ] **P3-10** Pre-render builds from Supabase (publishable key). The build fails loudly if Supabase is unreachable
- [ ] **P3-11** `db.yml` CI workflow
- [ ] **P3-12** Advisors clean and secret scan passing; Phase 3 summary
- [ ] **P3-13** Roles in the session from `user_roles` (replaces the Phase 2C demo roles)
- [ ] **P3-14** The `site_settings` document and tax columns (migration 6) and `analytics_daily` (migration 14) ([DATABASE §16](DATABASE.md#16-documents--analytics-added-2026-12-02)), with RLS and pgTAP tests
- [ ] **P3-15** `record_event` RPC (anonymous, capped per request) and the Supabase `track()` transport; headers updated with the Supabase and Turnstile origins

## Phase 4: Orders, inventory, checkout & payments

- [ ] **P4-01** Migrations 9–12: promotions, orders (with functions), payments (with functions), scheduled jobs
- [ ] **P4-02** SQL: `quote_cart`, `place_order` (locking, pricing, reservation, idempotency, token), status transitions, cancellation, expiry, stock release
- [ ] **P4-03** `storefront` function (orders, track, contact): shared contracts, Turnstile, CORS, error model
- [ ] **P4-04** `payments` function: STK push (mock and Daraja), reconciliation, mock simulation
- [ ] **P4-05** `payments-webhook` function: secret path, raw event storage, background verification and apply
- [ ] **P4-06** Daraja client: OAuth caching, password and timestamp (EAT), STK Push, STK Query, timeouts, result-code mapping
- [ ] **P4-07** Frontend on real data: cart quote, checkout submit, order page (session or token), payment polling, cancellation, account order history
- [ ] **P4-08** pg_cron jobs, plus documentation for setting up Vault secrets in each environment
- [ ] **P4-09** ⏳ Choose an email provider, then build transactional emails (Should) *(you)*
- [ ] **P4-10** Integration tests (oversell, idempotency, expiry, webhook suite) and pgTAP tests for order and payment functions
- [ ] **P4-11** ⏳ Daraja sandbox round trip on staging *(needs sandbox credentials and deployed functions)*
- [ ] **P4-12** Phase 4 summary, separating verified from unverified
- [ ] **P4-13** ⏳ KRA eTIMS: decide the route (KRA system-to-system integration or a certified integrator) and build it *(after the accountant confirms obligations, BR-40)*
- [ ] **P4-14** Migration 15 (`documents`, gapless numbering, immutability trigger) and the `orders` channel and billing columns, with RLS and pgTAP tests; issue receipts when a payment is applied and credit notes when a refund is recorded, in the same transaction; save the checkout billing details (CHK-08); PDF attachments in transactional emails (with P4-09)

## Phase 5: Admin dashboard on real data

> Re-scoped 2026-12-02: the screens are built in Phase 2C. Each task below now means the Supabase implementation of that module's admin contract, its SQL functions and RLS, and its permission tests.

- [ ] **P5-01** Admin shell; guards (roles, plus `aal2` if approved); MFA enrol and verify screens
- [ ] **P5-02** Overview: metrics (`admin_dashboard_summary`), charts, "needs attention" queues
- [ ] **P5-03** Products: CRUD, variants, specifications, SEO, activation rules. Image uploader with browser-side resizing, required alt text and reordering
- [ ] **P5-04** Categories
- [ ] **P5-05** Inventory: overview, adjustments, movement history, CSV export
- [ ] **P5-06** Orders: filters, detail view, status transitions, notes, delivery details, cancellation, payment recording, refunds, print, CSV export, realtime new-order alerts
- [ ] **P5-07** Customers: list, detail, ban and unban, deletion procedure (via the `admin` function)
- [ ] **P5-08** Payments: list, detail, raw events, review and unmatched queues, reinstate and link actions
- [ ] **P5-09** Delivery configuration: zones, areas, pick-up points
- [ ] **P5-10** Promotions
- [ ] **P5-11** Content (blocks, FAQs, testimonials with consent, policy pages with last-reviewed date), blog editor, site settings
- [ ] **P5-12** Messages inbox and notifications
- [ ] **P5-13** Reports with CSV export; team and roles; audit log viewer
- [ ] **P5-14** Permission-matrix tests; E2E J2, J3, J8–J12 and J15–J19 on the local stack; mobile admin review; Phase 5 summary
- [ ] **P5-15** Analytics and report functions (`admin_*`), matching the Phase 2C metric tests on the same fixtures (ADM-20, ADM-22)
- [ ] **P5-16** Document functions: issue, void and number allocation (`document_sequences` locked `FOR UPDATE`); quotations converted to orders; manual orders (ADM-19, ADM-23 to ADM-28)

## Phase 6: Integration, security & testing

- [ ] **P6-01** Full E2E matrix against the local stack; Slow-4G checkout; link crawl
- [ ] **P6-02** Security review ([TESTING §10](TESTING.md#10-pre-release-checklist)); evaluate a hash-based CSP; admin review (no document or order readable by changing an ID, formula-safe CSV, rate limits)
- [ ] **P6-03** Accessibility audit: axe on every template, plus manual NVDA and TalkBack passes
- [ ] **P6-04** Performance and SEO audit: budgets, Lighthouse, structured data, sitemap
- [ ] **P6-05** ⏳ Decide on error monitoring and analytics (optional) *(you)*
- [ ] **P6-06** Fix findings, publish the known-issues list, write the Phase 6 summary

## Phase 7: Deployment & handover

- [ ] **P7-01** ⏳ Production Supabase (Pro) in the measured region: migrations applied with the CLI; Vault and function secrets; Auth URLs; SMTP; storage; cron *(business account)*
- [ ] **P7-02** ⏳ Static host, domain and HTTPS: rewrites, security headers, deploy hook, `request-rebuild` job, nightly build *(business account and domain)*
- [ ] **P7-03** First-admin provisioning script and procedure; a second admin
- [ ] **P7-04** ⏳ Daraja production go-live, a live low-value transaction and its refund, or the documented fallback *(business, Safaricom)*
- [ ] **P7-05** Confirm backups and run a restore drill
- [ ] **P7-06** Enter real content with the business; check that no `SAMPLE` content remains
- [ ] **P7-07** Handover: README; runbooks (deploy, migrations, secret rotation, payment reconciliation, incidents, data-subject requests, admin recovery); troubleshooting; final checklist sign-off
- [ ] **P7-08** ⏳ Search Console and Bing verification, sitemap submission, Rich Results Test on staging and production (SEO-07); Google Business Profile *(business, SEO-08)*
