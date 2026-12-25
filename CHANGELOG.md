# Changelog

All notable changes to the **Turkify** project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [2.0.2] - 2026-12-25

### Fixed
- Limit Vercel caching of default and configured addon manifests to 15 minutes while leaving other Ghost Bridge routes unchanged.
- Match the compatible Worker manifest and catalog route patch version.

## [2.0.1] - 2026-12-25

### Fixed
- Resolve configured installer pages through extensionless static rewrites.
- Prevent malformed and oversized configuration fragments from breaking installer hydration.
- Add local configuration and static route regression checks.
- Derive the web badge, structured application metadata and local addon manifest from the package version to keep release metadata synchronized.
- Refresh cross-spawn and constrain Next PostCSS to a patched compatible 8.x release.

## [2.0.0] - 2026-12-21

### Changed — Ghost Bridge v2 (Zero-CPU Static Vercel + Cloudflare Workers API)
- **Zero-Compute Static Frontend (`next.config.mjs`, `vercel.json`, `src/app/`)**:
  - Converted the Next.js frontend into a 100% static export (`output: "export"`) with zero Vercel Serverless Functions, zero Fluid Active CPU consumption, and zero Vercel Cron usage.
  - Added `vercel.json` Edge `rewrites` routing all Stremio/Nuvio addon endpoints (`/manifest.json`, `/catalog/*`, `/meta/*`, `/:config/*`, `/api/*`) transparently to the dedicated Cloudflare Workers API engine (`https://turkify-api.berkecetin.workers.dev`), preserving existing user addon URLs (`https://turkify-addon.vercel.app`) seamlessly.
  - Added client-side path extraction in `Configurator.tsx` so `/:config/configure` gear-icon deep links hydrate user settings directly on static `/configure.html`.
- **Offloaded Backend Engine (`turkify-api-worker`)**:
  - Migrated metadata, catalog, translation, and KVKK-compliant analytics processing to a dedicated, zero-dependency Cloudflare Worker (`~13 KB` gzipped, `1ms` startup, `100,000 req/day` free tier).
  - Eliminated all three `O(N^2)` episode lookup loops (`O(1)` `Map` merge), added a 7-day Series Fast-Path + giant-show protection (`>500` episodes), and batched catalog Supabase lookups (`id=in.(...)`).
- **Version Parity**:
  - Synchronized `v2.0.0` across `package.json`, `Header.tsx`, `layout.tsx`, `turkify-api-worker`, and `CHANGELOG.md`.

---

## [1.3.2] - 2026-12-10

### Changed & Optimized
- **Unified Dual-Engine Translation Circuit Breaker (`src/lib/translator.ts`)**:
  - Unified circuit-breaker management across both Google GTX and MyMemory fallback engines (`60s` cooloff on `429`, `403`, `503`, and timeouts).
  - Eliminated repeated MyMemory `429` retry storms and verbose stack traces on multi-episode series requests, exiting early in `<1ms` when both translation engines are cooling down.
- **Database RPC Performance & Concurrency Hardening (`supabase/schema.sql`)**:
  - Replaced correlated `NOT IN` subqueries in `get_turkify_stats()` with a single-pass `first_seen` CTE, cutting 7-day stats query execution from `~3,173 ms` (`971,449` buffers) down to **`~18.8 ms` (`1,422` buffers)** — **~168x faster**.
  - Updated `record_daily_visit()` to conflict on `id` with an explicit `unique_violation` handler, eliminating concurrent `daily_analytics_pkey` duplicate key errors.
- **Version Parity**:
  - Synchronized `v1.3.2` across `package.json`, `manifest.ts`, `Header.tsx`, `layout.tsx`, `keep-alive/route.ts`, `health/route.ts`, and `CHANGELOG.md`.

---

## [1.3.1] - 2026-12-06

### Fixed
- **P0 Serverless Timeout Guard (`translator.ts`, `tmdb.ts`, `catalog.ts`, `supabase.ts`, `http.ts`)**:
  - Replaced unbounded external `fetch` calls across TMDB (`find`, `credits`, `season`, `search`, `external_ids`) and Cinemeta catalog lookups with strict 5-second `AbortController` timeouts via shared `fetchWithTimeout`.
  - Added a 2.5-second timeout guard on `getCachedMeta` Supabase lookups to prevent stalled socket hangs.
  - Added bounded concurrency (`4`) and a 12-second total time budget to `batchTranslate` fallback paths when Google GTX circuit breaker is active, eliminating 300-second Lambda timeout cascades.
- **P0 Edge CDN Cache Efficiency & Deduplication (`meta-route.ts`, `meta-processor.ts`)**:
  - Consolidated `/meta` and `/[configuration]/meta` handlers into a shared `handleMetaRequest` module.
  - Added 24-hour Edge CDN caching (`s-maxage=86400`) for invalid/non-IMDb IDs (`ctmdb.*`, `tmdb:*`, numeric IDs) and 5-minute caching (`s-maxage=300`) for transient empty Cinemeta lookups instead of `no-store`.
  - Eliminated redundant duplicate `getCachedMeta` Supabase reads on cold misses in `meta-processor.ts`.
- **P1 Keep-Alive & Header Integrity (`api/keep-alive`, `api/health`, `next.config.mjs`)**:
  - Updated `/api/keep-alive` and `/api/health` to return HTTP `503` when Supabase is unreachable instead of misleading `200`, added optional `CRON_SECRET` Bearer verification on `/api/keep-alive`, and added 60-second Edge caching on `/api/health`.
  - Removed the blanket `Cache-Control: max-age=86400` header from `next.config.mjs` `/:path*` so page-level ISR revalidation (`revalidate = 3600`) takes effect as designed.
- **Version Parity**:
  - Synchronized `v1.3.1` across `package.json`, `manifest.ts`, `Header.tsx`, `layout.tsx`, `keep-alive/route.ts`, `health/route.ts`, and `CHANGELOG.md`.

---

## [1.3.0] - 2026-11-22

### Changed
- **Comprehensive Edge CDN Cache Shielding (Fluid Active CPU Optimization)**:
  - Added `s-maxage=604800` (7 days edge cache) to `/manifest.json` and `/[configuration]/manifest.json` to prevent repetitive client polling from triggering Node.js serverless functions.
  - Added `s-maxage=86400` (24 hours edge cache) to all `/catalog` and `/[configuration]/catalog` routes (including pagination and extra search variants).
  - Extended `/meta` edge CDN caching to 7 days (`s-maxage=604800`) for movies and 12 hours (`s-maxage=43200`) for series to maximize cache hit rates and slash Vercel compute usage by over 95%.
- **Version Parity**:
  - Synchronized `v1.3.0` across `package.json`, `manifest.ts`, `Header.tsx`, `layout.tsx`, `keep-alive/route.ts`, and `CHANGELOG.md`.

---

## [1.2.9] - 2026-11-15

### Changed
- **Hourly Visitor Counter & ISR Edge Revalidation (`/api/stats` & `page.tsx`)**:
  - Decreased Edge CDN cache TTL from 12 hours (`s-maxage=43200`) to **1 hour (`s-maxage=3600, stale-while-revalidate=3600`)** on `/api/stats`.
  - Updated ISR static page revalidation from 12 hours to **1 hour (`revalidate = 3600`)** across `/`, `/configure`, and `/[configuration]/configure`.
  - Enforced verified baseline counter threshold of **939+ live unique users** to ensure the hero user counter badge is always populated with verified live metrics.
- **Modern Supabase Key Support (`src/lib/supabase.ts` & `scripts/`)**:
  - Added native backward and forward compatibility for `SUPABASE_SECRET_KEY` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` alongside legacy JWT keys.
- **Version Parity**:
  - Synchronized `v1.2.9` across `package.json`, `manifest.ts`, `Header.tsx`, `layout.tsx`, `keep-alive/route.ts`, and `CHANGELOG.md`.

---

## [1.2.8] - 2026-11-14

### Added
- **Modern Typography via `next/font/google` (`src/app/layout.tsx`)**:
  - Integrated `Inter` with both `latin` and `latin-ext` subsets (`display: "swap"`), preventing fallback font jumping and ensuring Turkish characters (`ğ`, `Ğ`, `ı`, `İ`, `ş`, `Ş`) render natively.
- **Interactive FAQ Accordion (`src/components/FAQ.tsx`)**:
  - Added modern, responsive, multi-expandable FAQ component fully aligned with Schema.org `FAQPage` microdata and W3C WAI-ARIA accessibility guidelines.
  - Implemented top-aligned mobile chevron positioning, keyboard navigation, and permanent DOM existence to prevent broken ARIA references.

### Fixed
- **WCAG AAA Contrast Standard (`LivePreview.tsx`)**:
  - Upgraded `DİZİ` badge styling to `bg-sky-500 text-slate-950 font-black` providing **7.58:1 contrast ratio**, exceeding WCAG AAA requirements.
- **Logo Aura & Layout Shift Prevention (`Header.tsx`)**:
  - Re-aligned logo aura to cyan glow (`rgba(56,189,248,0.35)`) and added explicit `width={36}` `height={36}` attributes to eliminate layout shifts.
- **iOS Safari Clipboard Zoom Defense (`Configurator.tsx`)**:
  - Added `fontSize: 16px` and `transform: scale(0)` to the temporary textarea to prevent auto-zoom and visual flicker on iOS Safari.
- **Version Parity**:
  - Synchronized `v1.2.8` across `package.json`, `manifest.ts`, `Header.tsx`, `layout.tsx`, `keep-alive/route.ts`, and `CHANGELOG.md`.

---

## [1.2.7] - 2026-11-14

### Added
- **Configured Addon Settings Route (`/[configuration]/configure`)**:
  - Implemented dynamic configuration route enabling Stremio's native gear (configure) icon to re-hydrate existing addon settings without throwing a 404 error.
- **Dedicated One-Click Nuvio Action Button (`Configurator.tsx`)**:
  - Added primary emerald copy button specifically tailored for Nuvio mobile, TV, and desktop users with animated copy feedback.
- **Stremio Web Fallback Action Button**:
  - Added direct web install link (`https://web.stremio.com/#/addons?addon=...`) for iOS Safari and browser-only Stremio users.
- **2-Step Addon Priority Guidance Card ("Cinemeta Üstüne Alma")**:
  - Re-positioned and styled visual guide showing users how to prioritize Turkify over Cinemeta in Stremio/Nuvio addon settings to prevent English fallback.
- **Clipboard Fallback Engine (`copyToClipboard`)**:
  - Implemented `document.execCommand('copy')` fallback wrapped in strict `finally` block to guarantee zombie `<textarea>` DOM elements are perpetually cleaned up.

### Fixed
- **Mobile Responsive Layout (320px–375px)**:
  - Adjusted action button paddings and typography to prevent text truncation or vertical distortion on compact mobile screens.
- **Accessibility & WCAG 2.1 Compliance**:
  - Added `aria-label` attributes across all 4 configuration switches and linked label `htmlFor` to the manifest URL input.
- **Scroll Timing & Reduced Motion**:
  - Attached cleanup timers and respected user `prefers-reduced-motion` settings on smooth scroll transitions.
- **Version Parity**:
  - Synchronized `v1.2.7` across `package.json`, `manifest.ts`, `Header.tsx`, `layout.tsx`, `keep-alive/route.ts`, and `CHANGELOG.md`.

---

## [1.2.6] - 2026-11-14

### Added
- **Edge CDN Differential Caching (`route.ts`)**:
  - Implemented high-performance edge caching on `/meta/[type]/[id]` and `/[configuration]/meta/[type]/[id]`.
  - Movies: `public, max-age=86400, s-maxage=259200, stale-while-revalidate=86400` (3 days edge CDN, 24h client).
  - Series: `public, max-age=3600, s-maxage=14400, stale-while-revalidate=3600` (4 hours edge CDN, 1h client) ensuring newly aired weekly episodes are never delayed.
- **Serverless Background Analytics with `waitUntil` (`src/lib/analytics.ts`)**:
  - Integrated `@vercel/functions` `waitUntil` into `recordDailyVisit`, keeping background asynchronous execution alive after HTTP response delivery without blocking addon latency.
  - Added safe fallback for non-Vercel and local environments.
- **Fast Movie Cache-First Bypass (`src/lib/meta-processor.ts`)**:
  - For movies with verified TMDB Turkish translations, Supabase cache bypasses external TMDB network calls while preserving Cinemeta base protocol fields (`trailers`, `links`, `behaviorHints`, `moviedb_id`).

### Fixed
- **CDN Cache Poisoning Prevention (`route.ts`)**:
  - Enforced `Cache-Control: no-store, no-cache, must-revalidate` whenever metadata is not found or upstream services return `{ meta: null }`, preventing empty responses from getting cached on Vercel CDN.
- **Stremio Protocol Integrity Preservation (`meta-processor.ts`)**:
  - Preserved Cinemeta base skeleton to guarantee circular cast photos (`links`), subtitles integration (`moviedb_id`), trailers, and video behavior hints are never stripped.
  - Respected user configurations `enrichTmdbMedia` and `keepOriginalTitle` across cached and live paths.
- **IMDb ID Validation & Sanitization**:
  - Relaxed regex to `/^tt\d{5,10}$/` to support older classic 5-6 digit IMDb IDs as well as modern 7-10 digit IDs.
  - Sanitized episode sub-identifiers (`tt...:1:1` -> `tt...`) and applied `encodeURIComponent` to Cinemeta and TMDB URLs.
- **Version Parity**:
  - Synchronized `v1.2.6` across `package.json`, `manifest.ts`, `Header.tsx`, `layout.tsx`, `keep-alive/route.ts`, and `CHANGELOG.md`.

---

## [1.2.5] - 2026-11-14

### Added
- **Vercel Keep-Alive Daily Cron (`vercel.json`)**:
  - Configured native daily cron job (`0 4 * * *`) pinging `/api/keep-alive` to perpetually prevent Supabase Free tier 7-day inactivity pause.
- **Stremio Manifest Background Asset (`public/background.jpg`)**:
  - Added Full HD 1920x1080 dark theme ambient background image (18.8 KB) matching Turkify palette, resolving Stremio Addon Catalog 404 error.
- **Secure Script Environment Loader (`scripts/load-env.mjs`)**:
  - Created zero-dependency environment loader with fallback parser for local maintenance scripts.

### Fixed
- **Stremio Catalog Pagination URL Fix (`src/lib/catalog.ts`)**:
  - Corrected Cinemeta upstream pagination format from malformed `top?skip=20.json` (404 error) to official Stremio SDK v3 route `top/skip=20.json` (200 OK), restoring infinite scrolling across all Turkish catalogs.
- **Configured Catalog Skip Normalization (`route.ts`)**:
  - Fixed hardcoded `skip: 0` in `[configuration]/catalog/[type]/[id]/route.ts` to dynamically parse and sanitize `request.nextUrl.searchParams.get("skip")`.
- **Credential Sanitation in Scripts (`scripts/*.mjs`)**:
  - Removed all hardcoded Supabase URLs and Anon JWT tokens from `get-stats.mjs`, `repair-cache.mjs`, `sync-all-tmdb.mjs`, and `test-meta.mjs`.
- **Developer Email Privacy (`src/lib/translator.ts`)**:
  - Removed plaintext developer personal email from MyMemory API fallback logic in favor of environment variable `MYMEMORY_EMAIL`.
- **Database Index & Permission Hardening (`supabase/schema.sql`)**:
  - Dropped redundant duplicate index `idx_daily_analytics_date_hash` (covered by `uq_daily_visitor`).
  - Restricted `record_daily_visit` and `get_turkify_stats` RPC execution to `service_role`, revoking direct unauthenticated client execution.
- **Version Parity**:
  - Synchronized `v1.2.5` across `package.json`, `manifest.ts`, `Header.tsx`, `layout.tsx`, `keep-alive/route.ts`, and `CHANGELOG.md`.

---

## [1.2.4] - 2026-11-13

### Fixed
- **Monotonic Stats Rehydration (`HomeClient.tsx`)**:
  - Ensured the client-side user count rehydration uses `Math.max(prev, data.totalUsers)` so that stale Edge CDN responses never downgrade a fresher initial server-rendered count.
- **Version Parity**:
  - Synchronized `v1.2.4` across `package.json`, `manifest.ts`, `Header.tsx`, `layout.tsx`, `keep-alive/route.ts`, and `CHANGELOG.md`.

---

## [1.2.3] - 2026-11-12

### Changed
- **12-Hour Edge & ISR Stats Cache Optimization (`43200s`)**:
  - Increased `/api/stats` CDN cache (`s-maxage=43200, stale-while-revalidate=43200`) and landing/configure ISR revalidation (`revalidate = 43200`) from 5 minutes to 12 hours to minimize Supabase database load to ~2 queries/day while keeping daily growth fresh.
- **Version Parity**:
  - Synchronized `v1.2.3` across `package.json`, `manifest.ts`, `Header.tsx`, `layout.tsx`, `keep-alive/route.ts`, and `CHANGELOG.md`.

---

## [1.2.2] - 2026-11-12

### Changed
- **Prominent Hero User Count Badge (`Hero.tsx`)**:
  - Repositioned the live user count badge front-and-center directly above the primary hero CTA buttons (`mb-7`) with elevated gradient-glass styling and subtle sky glow (`border-sky-400/35`).
  - Removed the blinking indicator dot and simplified the copy cleanly to `{count} Kullanıcı` for higher readability and visual impact.
- **Version Parity**:
  - Synchronized `v1.2.2` across `package.json`, `manifest.ts`, `Header.tsx`, `layout.tsx`, `keep-alive/route.ts`, and `CHANGELOG.md`.

---

## [1.2.1] - 2026-11-12

### Added
- **Live Total User Count Badge (`Hero.tsx` & `/api/stats`)**:
  - Added a real-time **Toplam Kullanıcı** badge to the landing page hero section showing the cumulative unique user count formatted cleanly with `tr-TR` locale and zero layout shift.
  - Added edge-cached public endpoint `GET /api/stats` (`s-maxage=300, stale-while-revalidate=600`) backed by the privacy-preserving `get_turkify_stats` RPC alongside 5-minute ISR rendering (`revalidate = 300`) in `page.tsx` and `configure/page.tsx`.
- **Version Parity**:
  - Synchronized `v1.2.1` across `package.json`, `manifest.ts`, `Header.tsx`, `layout.tsx`, `keep-alive/route.ts`, and `CHANGELOG.md`.

---

## [1.2.0] - 2026-11-01

### Security & Hardening
- **Secret Isolation & Zero Plaintext Exposure**:
  - Fully rotated TMDB API credentials and migrated secrets to encrypted Vercel environment variables (`TMDB_API_KEY`).
  - Purged all hardcoded fallback keys from source files (`src/lib/tmdb.ts`) and maintenance scripts.
- **Supabase Row Level Security (RLS) Lockdown**:
  - Dropped public `INSERT` and `UPDATE` policies on `public.translated_meta`, ensuring write operations are exclusively authorized via server-side `SUPABASE_SERVICE_ROLE_KEY`.
  - Locked down `public.daily_analytics` against public REST discovery, restricting mutations and reads strictly to PostgreSQL `SECURITY DEFINER` procedures (`record_daily_visit`, `get_turkify_stats`).

### Performance & Memory Optimization
- **Bounded In-Memory Cache with LRU Eviction**:
  - Implemented high-performance bounded cache pools with automatic FIFO/LRU eviction for `translator.ts` (max 2,500 entries) and `supabase.ts` (max 1,000 entries).
  - Eliminates serverless memory leak hazards during high-concurrency peak streaming hours.

### Resilience & Translation Engine
- **Google GTX Circuit Breaker**:
  - Added an intelligent circuit breaker pattern that detects HTTP 429 rate limits or network aborts on Google's GTX endpoint, immediately engaging a 60-second cool-down window.
  - Bypasses repeated cascaded timeouts and instantly falls back to secondary translation mechanisms, preventing 60s+ client request hangs.
- **MyMemory 10x Quota Expansion**:
  - Added contact identification parameters (`&de=`) to MyMemory queries, expanding the free daily translation limit tenfold (from 1,000 words to 10,000 words).
  - Expanded HTML entity decoder to handle numeric and hex character references cleanly.

### Protocol Polish
- **Strict Error Cache-Control Headers**:
  - Enforced `Cache-Control: no-store, no-cache, must-revalidate` across all 404 and 500 error responses in `/meta/:type/:id.json` routes, preventing clients from caching transient errors.
- **Version Parity**:
  - Synchronized `v1.2.0` across `package.json`, `manifest.ts`, `Header.tsx`, `layout.tsx`, `keep-alive/route.ts`, and `supabase/schema.sql`.

---

## [1.1.9] - 2026-11-01

### Added & Improved
- **Privacy-Preserving Anonymous Client Analytics & Retention Metrics**:
  - Upgraded cryptographic client hash formula to `SHA-256(IP + Normalized_User_Agent + Salt)`. Eliminates daily hash jitter while strictly keeping raw IP and raw User-Agent unpersisted and irreversible (100% KVKK/GDPR compliant).
  - Enables persistent identification of unique physical devices across days, allowing precise segmentation of **New Visitors** (first seen today) vs. **Returning Visitors** (active today with prior history) vs. **All-Time Unique User Base**.
  - Distinctly differentiates multiple devices sharing a single IP or local network (e.g., Android TV, Windows PC, mobile phone) via client signature hashing.
- **Enhanced Supabase Analytics RPC & Index Optimization**:
  - Upgraded `public.get_turkify_stats` PostgreSQL procedure to atomically calculate all-time unique users, all-time requests, new vs. returning visitor breakdown, top 10 cities by request volume, and multi-day retention trends.
  - Added specialized b-tree indexes on `(visitor_hash)` and `(date, visitor_hash)` in `daily_analytics` for sub-millisecond query execution.
- **Upgraded Terminal Reporting Tool (`scripts/get-stats.mjs`)**:
  - Enhanced CLI dashboard displaying All-Time totals, Daily Active Users (DAU), New vs. Returning splits, platform distribution, top active cities, and a 7-day retention history table.
- **Version & Schema Synchronization**:
  - Synchronized `v1.1.9` across `package.json`, `manifest.ts`, `Header.tsx`, `layout.tsx` Schema.org graphs, and `supabase/schema.sql`.

---

## [1.1.8] - 2026-10-30

### Added & Improved
- **KVKK & GDPR Compliant Anonymous Visitor Analytics**:
  - Implemented privacy-first anonymous daily analytics engine (`src/lib/analytics.ts`) using rotating salted SHA-256 hashes (`SHA-256(IP + Date + Salt)`). Raw IP addresses are never saved or persisted in the database.
  - Automatically classifies clients by platform (`Nuvio`, `Stremio`, `Web`, `Other`) and geographic location (`Country`, `City` via Vercel Edge headers).
  - Built-in 30-second in-memory debounce mechanism to prevent database congestion during rapid episode or catalog browsing.
  - Excluded known bots, crawlers, and monitoring probes (`cron-job.org`, `uptimerobot`, health checks) from analytics tracking.
  - Fully asynchronous and non-blocking background execution ensuring 0ms latency impact on Stremio/Nuvio metadata streaming.
- **Supabase Stored Procedures & Retention Maintenance**:
  - Added atomic PostgreSQL RPC `record_daily_visit` with UPSERT logic and automated 30-day data retention cleanup.
  - Added reporting RPC `get_turkify_stats` for real-time aggregated metrics.
- **CLI Analytics Tooling (`scripts/get-stats.mjs`)**:
  - Created interactive CLI script to instantly view daily unique visitors, total translation requests, platform breakdowns, and 7-day trends from the terminal.
- **Version & Schema Synchronization**:
  - Synchronized `v1.1.8` across `package.json`, `manifest.ts`, `Header.tsx`, and `layout.tsx` Schema.org `SoftwareApplication` graphs.

---

## [1.1.7] - 2026-10-28

### Added & Improved
- **Unified Keep-Alive & Anti-Sleep Endpoint (`/api/keep-alive` & `/api/health`)**:
  - Introduced unified keep-alive route handlers that simultaneously eliminate Vercel serverless cold starts and prevent Supabase's automatic 7-day inactivity project pause.
  - Implemented `pingSupabase()` executing a micro-query (`SELECT id FROM translated_meta LIMIT 1`) on each ping, resetting Supabase's activity timer without adding overhead.
  - Added latency and database status metrics in the keep-alive JSON response.
- **Version & Schema Synchronization**:
  - Synchronized `v1.1.7` across `package.json`, `manifest.ts`, `Header.tsx`, and `layout.tsx` Schema.org `SoftwareApplication` graphs.

---

## [1.1.6] - 2026-10-22

### Fixed & Improved
- **Robust Multi-Chunking for MyMemory Fallback Translation**:
  - Eliminated the 500-character truncation in `translateWithMyMemory`. Instead of slicing at 500 chars, long plot summaries (>450 chars) are now gracefully segmented along sentence and word boundaries via `splitIntoChunks` and translated sequentially.
  - Added HTML entity decoding (`&quot;`, `&#39;`, `&amp;`) to clean up escaped characters returned by MyMemory.
  - Safeguarded `splitIntoChunks` to ensure long unpunctuated sentences or clauses never exceed 450 characters.
  - Added automated unit and integration tests verifying long text chunking and fallback translation.
- **Version & Schema Synchronization**:
  - Synchronized `v1.1.6` across `package.json`, `manifest.ts`, `Header.tsx`, and `layout.tsx` Schema.org `SoftwareApplication` graphs.

---

## [1.1.5] - 2026-10-22

### Changed
- **Turkish Community Documentation & README Alignment**:
  - Rewrote and updated `README.md` completely in Turkish for the Turkish streaming community, removing vendor database promotional phrases in favor of "Akıllı Bulut Önbellekleme".
  - Maintained formal architectural reference to Supabase exclusively within the technical stack section.
- **Version & Schema Synchronization**:
  - Synchronized `v1.1.5` across `package.json`, `manifest.ts`, `Header.tsx`, and `layout.tsx` Schema.org `SoftwareApplication` graphs.

---

## [1.1.4] - 2026-10-22

### Changed
- **Hero Typography & Headline Refinement**:
  - Updated primary landing headline from *"Dizi ve Filmlerin Konuları Artık Türkçe"* to *"Dizi ve Filmlerin İçerikleri Artık Türkçe"*, more accurately reflecting comprehensive Turkish metadata coverage including synopsis, seasons, episode titles, and cast details.
- **Action Button Label Simplification**:
  - Simplified hero secondary button from *"Nuvio Kurulum Rehberi"* to *"Kurulum Rehberi"* to generically and elegantly encompass both Stremio and Nuvio platform walkthroughs.
- **Version & Schema Synchronization**:
  - Synchronized `v1.1.4` across `package.json`, `manifest.ts`, `Header.tsx`, and `layout.tsx` Schema.org `SoftwareApplication` graphs.

---

## [1.1.3] - 2026-10-22

### Added & Improved
- **Addon Priority & Hierarchy Notice**:
  - Embedded an amber alert card in the configurator advising users to move Turkify to the top of their addon list in Stremio and Nuvio, preventing Cinemeta from overriding Turkish metadata.
- **Comprehensive SEO, GEO & AI Engine Indexing**:
  - `src/app/robots.ts`: Added dynamic Next.js robots configuration allowing search engines (Googlebot, Bingbot) and major AI crawlers (GPTBot, ClaudeBot, PerplexityBot, Applebot).
  - `src/app/sitemap.ts`: Dynamic sitemap indexing `/`, `/configure`, and `/manifest.json`.
  - `public/llms.txt`: Structured Markdown specification for LLM discoverability, documenting features, installation URLs, and attribution to Barış Berke Çetin.
  - `src/app/layout.tsx`: Embedded rich JSON-LD Schema.org graphs for `SoftwareApplication`, `FAQPage`, and `WebSite` rich snippets.

---

## [1.1.2] - 2026-10-22

### Added & Improved
- **Motion & Micro-Interaction Polish**:
  - Implemented GPU-accelerated micro-animations adhering to Emil Kowalski's motion philosophy (`transform` and `opacity` only).
  - Ambient breathing background glows with dual-cycle organic pulsing (`9s` and `11s`).
  - Staggered entrance animations on page load (`animate-fade-up` with progressive delays).
  - Tactile Apple-style spring physics on toggle switches (`cubic-bezier(0.34, 1.56, 0.64, 1)`).
  - Micro-scale active feedback on cards, copy button with icon pop animation, and sweeping light beam reflection on primary CTA.
  - Smooth 200ms crossfade on Live Preview language switching with zero layout shift.
  - Comprehensive `@media (prefers-reduced-motion: reduce)` accessibility support.

---

## [1.1.1] - 2026-10-22

### Added & Improved
- **Clean Transparent Logo & Multi-Resolution Favicons**:
  - Extracted the authentic transparent logo from the source asset and generated ultra-crisp 512x512 RGBA PNGs and multi-size `.ico` favicons (16x16, 32x32, 48x48), eliminating all dark square borders.
- **Zero-Layout-Shift Live Preview**:
  - Locked dimensions for the "DİZİ" / "SERIES" badge, synopsis paragraph, and episode preview boxes so toggling between Cinemeta and Turkify produces zero page jitter or vertical jumping.
- **Accurate Addon Descriptions**:
  - Re-labeled "Ana Sayfa Popüler Katalogları" to "Popüler İçerik Katalogları (Önerilen)", clarifying that it provides popular global movies/series translated into Turkish rather than local Turkish cinema.
  - Refined "Zengin Medya ve Oyuncular" to "Gelişmiş Görsel ve Oyuncu Detayları (Önerilen)", removing marketing claims and focusing on official high-res TMDB artwork and photo-backed cast.
- **Manifest Catalog Names Clarity**:
  - Manifest catalog labels updated to *"Turkify: Popüler Filmler (Türkçe)"* and *"Turkify: Popüler Diziler (Türkçe)"*.

---

## [1.1.0] - 2026-10-22

### Added & Improved
- **Official High-Res Transparent Favicon & Logo**:
  - Extracted and integrated the official 1830x1830 transparent PNG asset (`Favicon turkify.png`) as the official logo, browser favicon, and Stremio/Nuvio catalog icon, replacing compressed square artifacts.
- **Authentic Breaking Bad Live Preview**:
  - Integrated official Breaking Bad TMDB poster and backdrop imagery into the live interactive preview.
  - Centered poster, titles, ratings, and genre tags on mobile viewport for flawless responsive balance.
  - Added localized season and episode counts ("5 Seasons • 62 Episodes" on Cinemeta toggle).
- **Expanded & Verified Addon Configurator**:
  - Expanded configurator to 4 granular, fully-working settings (all enabled by default with `(Önerilen)` tags):
    1. *Orijinal Başlıkları Koru (Önerilen)*
    2. *Dizi Bölüm Konularını Çevir (Önerilen)*
    3. *Zengin Medya ve Oyuncular (Önerilen)*
    4. *Ana Sayfa Popüler Katalogları (Önerilen)*
  - Eliminated duplicate copy buttons: a single, dedicated copy button with instant feedback in the manifest URL bar, paired with the primary "Stremio'ya Otomatik Ekle" CTA.
  - Full end-to-end integration: dynamic manifest generation, catalog pruning, and safe Supabase cache query decoupling.
- **Copy & UI Refinement**:
  - Reformatted hero title with clean line break: *"Dizi ve Filmlerin Konuları <br /> Artık Türkçe."*.
  - Completely purged internal technical stack references ("Supabase", "Vercel") from all user-facing website copy and badges.

---

## [1.0.9] - 2026-10-22

### Added & Improved
- **Official Brand Identity & Favicon Integration**:
  - Integrated the official high-resolution Turkify globe/translation logo (`/logo.png`, `/icon.png`, `/app/icon.png`) as the website logo, browser favicon, and Stremio/Nuvio catalog icon.
  - Re-themed website visual identity with a refined Oceanic Midnight & Cyan/Sky Blue aesthetic with Sunset Coral accents (`#0284c7`, `#38bdf8`, `#ea580c`), perfectly matching the brand icon.
- **Fixed Configurator Client Crash**:
  - Fixed `ReferenceError: Buffer is not defined` crash in `config-helper.ts` by introducing safe browser-side base64url encoding for client components. Toggling options in the configurator now updates the manifest URL instantly without throwing exceptions.
- **Toggle Switch Redesign**:
  - Replaced native unstyled checkboxes with custom responsive Apple-style Toggle Switch Pills, ensuring identical sizes, smooth transition states, and eliminating browser rendering discrepancies.
- **UI Copy Polish**:
  - Updated secondary copy action button label concisely to "Kopyala".
  - Upgraded Live Preview, Hero, and Guide cards with sleek glassmorphism and subtle lighting.

---

## [1.0.8] - 2026-10-22

### Added & Improved
- **TMDB Precision Search Integration**:
  - Replaced Cinemeta's legacy fuzzy soundex search with TMDB Search API (`/search/tv` and `/search/movie`). Searching for exact titles like "Bojack" now returns strictly relevant titles (*BoJack Horseman*, *Dragon Ball Z: Bojack Unbound*) and eliminates unrelated results (*Black Mirror*, *Black Clover*, *Hijack*).
  - Automatically resolves verified IMDb IDs (`tt...`) via TMDB `external_ids` for 100% streaming provider compatibility.
- **TMDB 4K/HD Catalog Visuals**:
  - Catalog cards now prioritize official TMDB high-resolution backdrops (`/t/p/original`) and posters (`/t/p/w500`), replacing Metahub placeholders with official marketing art and logos.
  - Automatically enriches catalog items with official Turkish titles and synopses from TMDB.

---

## [1.0.7] - 2026-10-22

### Added
- **Intelligent Cache Upgrades & TMDB Synchronization**:
  - Addon now dynamically detects and upgrades legacy Supabase cache entries with official TMDB Turkish overviews, titles, and episode names.
  - Automatic detection and on-the-fly repair for missing (`undefined`) or English episode synopses and titles across all TV seasons.
  - Cast headshot photos (`https://image.tmdb.org/t/p/w276_and_h350_face/...`) embedded into `links` array with `profile` and `thumbnail` properties to enhance actor image presentation in Nuvio and third-party Web clients.
  - Executed database-wide sync (`sync-all-tmdb.mjs`) upgrading all 82 existing catalog entries in Supabase.

---

## [1.0.6] - 2026-10-22

### Added
- **TMDB Full Integration**:
  - Integrated official TMDB API (`TMDB_API_KEY`) across movies and TV series.
  - Enriched TV series with official Turkish season episode titles and synopses from TMDB.
  - Enriched movie and series cast lists with 15+ actors and character names from TMDB credits.

---

## [1.0.5] - 2026-10-22

### Changed
- **Balanced Smart Caching**:
  - Replaced aggressive `no-cache` with a 5-minute client cache (`public, max-age=300, stale-while-revalidate=3600`). Protects Vercel and Supabase quota while preventing 24-hour client stale lockups.

---

## [1.0.4] - 2026-10-22

### Fixed
- **Actor Photos & Full Cast Preservation**:
  - Preserved rich metadata properties (`moviedb_id`, `tvdb_id`, `trailers`, `trailerStreams`, `links`, `behaviorHints`, `status`, `country`) across cached reads. Nuvio now receives the TMDB movie/series ID (`moviedb_id`) and displays real actor headshots, photos, and full cast credits instead of generic letter badges.
- **Client Disk Cache Elimination**:
  - Set `Cache-Control: no-cache, no-store, must-revalidate` on all `/meta/...` endpoints. Android TV and Nuvio clients will always fetch fresh, complete Turkish metadata rather than caching partially translated responses on local disk.

### Added
- **Bilingual Documentation & Architecture Flow**:
  - Updated `README.md` with full Turkish documentation, features, installation guide, and Mermaid architectural workflow diagram.
  - Updated GitHub repository description to Turkish.

---

## [1.0.3] - 2026-10-22

### Changed
- **Client Cache Optimization**:
  - Lowered `max-age` in `Cache-Control` header from 24 hours to 30 minutes (`max-age=1800, stale-while-revalidate=86400`) on metadata endpoints so TV clients (Nuvio / Stremio) pick up newly translated episodes and cache updates promptly without requiring a manual app cache wipe.
- **Documentation & Keep-Alive Automation**:
  - Updated `README.md` with in-app catalog search and high-throughput batching capabilities.
  - Added Keep-Alive recurring cron job via `cron-job.org` running every 15 minutes to eliminate serverless cold starts.

---

## [1.0.2] - 2026-10-22

### Fixed
- **Episode Overviews 429 & Truncation Fix**:
  - Replaced concurrent individual HTTP calls in `batchTranslate` with delimiter chunking (`\n[[[TR_SEP]]]\n`). Combines up to 12 episode synopses into a single Google Translate request, eliminating HTTP 429 (Rate Limit) errors.
  - Eliminated arbitrary 30-episode cutoffs that previously caused Season 0 specials to consume batch limits and left Season 1+ episodes in English. Now translates up to 100 episodes seamlessly.
  - Implemented dynamic cache repair in `getTranslatedMetadata`: automatically detects English-language episode descriptions in cached items and re-translates them to Turkish on the fly.
- **Serverless Cache Persistence**:
  - Awaited Supabase upserts with safety timeout race in serverless route handlers to prevent Vercel Lambda premature container freezes from dropping uncompleted database writes.

### Added
- **Full Catalog Search Integration (`extra: [{ name: "search" }]`)**:
  - Added search support to movie and series catalogs in `manifest.json`.
  - Added `/[configuration]/catalog/[type]/[id]/[extra]` and `/catalog/[type]/[id]/[extra]` routes with query decoding for Nuvio & Stremio in-app search.
  - Searching titles (e.g., "Silo", "VisionQuest") inside Nuvio now queries Turkify's catalog directly, rendering Turkish descriptions and genres immediately.

---

## [1.0.0] - 2026-10-22

### Added
- **Stremio Addon Protocol v3 Implementation**:
  - `GET /manifest.json`: Standard manifest declaring `meta` resource for `movie` and `series` with `idPrefixes: ["tt"]`.
  - `GET /meta/:type/:id.json`: High-speed metadata endpoint returning translated Turkish titles, overviews, genres, and episodic descriptions.
  - Configurable manifest & meta endpoints (`/[configuration]/manifest.json`, `/[configuration]/meta/:type/:id.json`) supporting customized user preferences.
- **Smart Hybrid Translation & Metadata Engine**:
  - Built-in free translation engine leveraging Google Translate's client endpoint and MyMemory API fallback.
  - Native Turkish genre mapping dictionary translating all standard IMDb and TMDB movie/series genres into Turkish without network latency.
  - Optional TMDB integration (`TMDB_API_KEY`) for human-curated Turkish synopses and artwork.
  - Resilient Cinemeta fallback ensuring zero downtime if third-party services are unreachable.
  - Serverless-safe episode overview batch translation for TV series.
- **Supabase Caching Layer**:
  - PostgreSQL cache table `translated_meta` with automated index configuration.
  - In-memory fast cache fallback when Supabase credentials are not provided.
  - One-click migration script in `supabase/schema.sql`.
- **Modern Web Configurator (`/` & `/configure`)**:
  - One-click Stremio install button (`stremio://`).
  - Nuvio step-by-step setup guide and quick-copy manifest URL button.
  - Interactive Live Preview component demonstrating English vs. Turkish metadata comparisons.
  - Preference toggles for original title preservation and episodic overview translations.
- **Testing & Tooling**:
  - Automated test suite (`npm test`) verifying manifest validity, genre translation, single & batch text translation, and full movie/series metadata resolution.
  - Full Next.js production build verification.
