# Graph Report - Tareeq  (2026-12-02)

## Corpus Check
- 148 files · ~86,908 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 1, .ico 1, .css 1)

## Summary
- 594 nodes · 1320 edges · 25 communities (24 shown, 1 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 48 edges (avg confidence: 0.95)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `16098e80`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- MapExplorer.tsx
- next
- summarize-place/route.ts
- 5. Last Verified Build & Test Status
- database.ts
- FamilyQrLinker.tsx
- @playwright/test
- Tareeq (طريق)
- compilerOptions
- route/route.ts
- package.json
- import-osm-transit.ts
- places-service.ts
- tts/route.ts
- طريق (Tareeq) — Project Architecture & Accessibility Rules
- قائمة التحقق للإطلاق الإنتاجي (Vercel + Supabase + MongoDB Atlas) — طريق (Tareeq)
- dependencies
- devDependencies
- QA & Accessibility Audit Report — طريق (Tareeq)
- إعداد تسجيل الدخول بحساب Google (Supabase Auth) — طريق (Tareeq)
- vercel.json
- postcss.config.mjs
- طريق (Tareeq) — Project Progress
- eslint.config.mjs
- scripts

## God Nodes (most connected - your core abstractions)
1. `next` - 34 edges
2. `useAccessibility()` - 31 edges
3. `6. Bug Fixes` - 31 edges
4. `getSupabaseServerClient()` - 29 edges
5. `react` - 28 edges
6. `vitest` - 27 edges
7. `@playwright/test` - 21 edges
8. `getSupabaseBrowserClient()` - 20 edges
9. `lucide-react` - 18 edges
10. `PlaceDetailDrawer()` - 17 edges

## Surprising Connections (you probably didn't know these)
- `Agent Skills Installation & Production Deployment` --references--> `ExplorerPlace`  [INFERRED]
  PROGRESS.md → src/components/MapExplorer.tsx
- `4. Interactive Kids Mode (`وضع الأطفال`)` --references--> `TareeqMascot()`  [INFERRED]
  README.md → src/components/kids/TareeqMascot.tsx
- `Weeks 1–6 (Foundation, APIs, Kids Mode, Auth/RBAC, Reporting, Live Parking, CI/CD)` --references--> `ParkingOccupancyControl()`  [INFERRED]
  PROGRESS.md → src/components/parking/ParkingOccupancyControl.tsx
- `21. Interactive Leaflet Map Fallback (Zero `<iframe>`)` --references--> `PlaceDetailDrawer()`  [INFERRED]
  PROGRESS.md → src/components/places/PlaceDetailDrawer.tsx
- `24. Leaflet Map z-index Stacking & Overlay Protection` --references--> `PlaceDetailDrawer()`  [INFERRED]
  PROGRESS.md → src/components/places/PlaceDetailDrawer.tsx

## Import Cycles
- None detected.

## Communities (25 total, 1 thin omitted)

### Community 0 - "MapExplorer.tsx"
Cohesion: 0.06
Nodes (79): 24. Leaflet Map z-index Stacking & Overlay Protection, 30. Comprehensive Documentation Synchronization (`README.md`), 36. Voice Search Native Microphone Permission Prompt (`SearchFilterBar.tsx` & `src/lib/voice-search.ts`), Brand Identity, Custom SVG Logo & Playful Framer Motion Animations, UI Craftsmanship, Zero-Emoji Audit & Profile Polish, framer-motion, lucide-react, react (+71 more)

### Community 1 - "next"
Cohesion: 0.09
Nodes (37): nextConfig, next, zod, GET(), ServiceStatus, moderateReportSchema, PATCH(), PATCH() (+29 more)

### Community 2 - "summarize-place/route.ts"
Cohesion: 0.09
Nodes (38): @google/genai, AnalyzeReportResponse, AnalyzeReportSchema, POST(), ruleBasedAnalysisFallback(), runtime, InspectPhotoRequestSchema, PhotoInspectResponse (+30 more)

### Community 3 - "5. Last Verified Build & Test Status"
Cohesion: 0.05
Nodes (58): 10. Mobile Responsiveness & Zero Horizontal Overflow (360px–430px), 11. Dedicated Accessible Parking Filters, 12. End-to-End Search & Filter Controls Fix, 13. Sleek SaaS Toolbar Redesign (`SearchFilterBar.tsx`), 14. Documentation (`README.md`), 15. Profile-Driven Adaptive Experience Engine, 16. Strict QA & Accessibility Audit (`QA_REPORT.md`), 17. Turn-by-Turn Navigation Handoff & Spoken Compass Guidance (+50 more)

### Community 4 - "database.ts"
Cohesion: 0.09
Nodes (27): AdminDashboardPage(), cairo, ibmPlexArabic, metadata, RootLayout(), MODE_OPTIONS, ModeOption, ModeSwitcher() (+19 more)

### Community 5 - "FamilyQrLinker.tsx"
Cohesion: 0.33
Nodes (7): jsqr, qrcode, FamilyQrLinker(), LinkedChild, QrPayload, THREE_DAYS_MS, validateFamilyQrPayload()

### Community 6 - "@playwright/test"
Cohesion: 0.11
Nodes (10): @axe-core/playwright, @playwright/test, ROUTES, VIEWPORTS, AccessibilitySwitchId, closeAccessibilitySettings(), enableAccessibilitySwitch(), openAccessibilitySettings() (+2 more)

### Community 7 - "Tareeq (طريق)"
Cohesion: 0.11
Nodes (18): 1. Clone & Install, 1. Interactive Maps, Smart Search & Parking (`الخرائط والبحث والجراجات`), 2. Configure Environment Variables, 2. Public Transit Guide — Buses & Trams (`المواصلات العامة`), 3. Adaptive Disability Modes, Voice & AI (`التخصيص حسب الإعاقة والصوت والذكاء الاصطناعي`), 3. Apply Supabase Migrations, 4. Interactive Kids Mode (`وضع الأطفال`), 4. Run Locally & Test (+10 more)

### Community 8 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 9 - "route/route.ts"
Cohesion: 0.24
Nodes (13): 26. 4 Public Transit Experience Upgrades (Fares, Low-Floor, Show-to-Driver, Route Options, Stop Reports), buildRouteOption(), computeLastDepartureAlert(), FALLBACK_LINES, FALLBACK_STOPS, findNearestStop(), GET(), haversineM() (+5 more)

### Community 10 - "package.json"
Cohesion: 0.12
Nodes (15): name, private, version, eslint, eslint-config-next, react-dom, tailwindcss, @tailwindcss/postcss (+7 more)

### Community 11 - "import-osm-transit.ts"
Cohesion: 0.12
Nodes (19): 34. Sea-Coordinate Sanitization & Egyptian Local Transit (`microbus` & `minibus`), @supabase/supabase-js, main(), mapTier(), tierLabelAr(), deduplicateNearbyStops(), fetchOverpassBbox(), haversineMeters() (+11 more)

### Community 12 - "places-service.ts"
Cohesion: 0.13
Nodes (24): Category & Accessibility Feature Filtering, vitest, GET(), NearbyPlacesResponsePayload, buildSpatialCellKey(), getCachedNearbyPlaces(), setCachedNearbyPlaces(), AccessibilityFeature (+16 more)

### Community 13 - "tts/route.ts"
Cohesion: 0.18
Nodes (13): mongodb, msedge-tts, computeCacheKey(), memoryCache, POST(), runtime, synthesizeAudio(), TtsRequestSchema (+5 more)

### Community 14 - "طريق (Tareeq) — Project Architecture & Accessibility Rules"
Cohesion: 0.22
Nodes (8): 0. Session Workflow (Mandatory), 1. Brand & Localization, 2. Accessibility (WCAG 2.2 AA/AAA), 3. Motion & Animation, 4. Security & Secrets, 5. Supabase Migrations & Remote Sync (Mandatory), 6. Git Commit, Push & Auto-Deploy (Mandatory), طريق (Tareeq) — Project Architecture & Accessibility Rules

### Community 15 - "قائمة التحقق للإطلاق الإنتاجي (Vercel + Supabase + MongoDB Atlas) — طريق (Tareeq)"
Cohesion: 0.25
Nodes (7): 1. النشر على Vercel وإعداد متغيرات البيئة, 2. تأمين MongoDB Atlas, 3. إعداد روابط Supabase Authentication, 4. تقييد مفاتيح Google Cloud Console, 5. تشغيل مخطط قاعدة البيانات (إلزامي قبل النشر), 6. التحقق بعد النشر, قائمة التحقق للإطلاق الإنتاجي (Vercel + Supabase + MongoDB Atlas) — طريق (Tareeq)

### Community 16 - "dependencies"
Cohesion: 0.12
Nodes (16): dependencies, framer-motion, @google/genai, jsqr, leaflet, lucide-react, mongodb, msedge-tts (+8 more)

### Community 17 - "devDependencies"
Cohesion: 0.14
Nodes (14): devDependencies, @axe-core/playwright, eslint, eslint-config-next, @eslint/eslintrc, @playwright/test, tailwindcss, @tailwindcss/postcss (+6 more)

### Community 18 - "QA & Accessibility Audit Report — طريق (Tareeq)"
Cohesion: 0.29
Nodes (6): 1. Executive Summary, 2. Coverage Summary, 3. Bugs Found & Fixed During Audit, API & Security Boundary (`tests/api-security.test.ts`), QA & Accessibility Audit Report — طريق (Tareeq), Strict E2E, Accessibility & Responsiveness (`tests/qa-strict-e2e.spec.ts`)

### Community 19 - "إعداد تسجيل الدخول بحساب Google (Supabase Auth) — طريق (Tareeq)"
Cohesion: 0.40
Nodes (4): إعداد تسجيل الدخول بحساب Google (Supabase Auth) — طريق (Tareeq), الخطوة 1: إعداد Google Cloud Console, الخطوة 2: تفعيل مزود Google في Supabase, الخطوة 3: تشغيل ترحيل قاعدة البيانات (SQL Migration)

### Community 20 - "vercel.json"
Cohesion: 0.50
Nodes (3): framework, headers, $schema

### Community 22 - "طريق (Tareeq) — Project Progress"
Cohesion: 0.17
Nodes (11): 1. Current Phase / Week, 2. Completed Tasks, 3. Pending / Next Immediate Step, 4. Known Issues / Manual Actions Required, 5. Last Verified Build & Test Status, Agent Skills Installation & Production Deployment, Extended User Accessibility Preferences (5 Settings), Split-Screen Map-First UI/UX Redesign (+3 more)

### Community 23 - "eslint.config.mjs"
Cohesion: 0.25
Nodes (5): compat, __dirname, eslintConfig, __filename, @eslint/eslintrc

### Community 24 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, start, test, test:e2e

## Knowledge Gaps
- **12 isolated node(s):** `@types/leaflet`, `@vis.gl/react-google-maps`, `react-dom`, `@tailwindcss/postcss`, `@types/node` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 236 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `MapExplorer.tsx`, `summarize-place/route.ts`, `5. Last Verified Build & Test Status`, `database.ts`, `route/route.ts`, `package.json`, `places-service.ts`, `tts/route.ts`?**
  _High betweenness centrality (0.210) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `6. Bug Fixes` (e.g. with `formatTransitNarration()` and `buildSearchParserPrompt()`) actually correct?**
  _`6. Bug Fixes` has 3 INFERRED edges - model-reasoned connections that need verification._
- **What connects `@types/leaflet`, `@vis.gl/react-google-maps`, `react-dom` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `MapExplorer.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.05563853622106049 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `places-service.ts` to `MapExplorer.tsx`, `next`, `summarize-place/route.ts`, `5. Last Verified Build & Test Status`, `database.ts`, `FamilyQrLinker.tsx`, `route/route.ts`, `package.json`, `import-osm-transit.ts`, `tts/route.ts`?**
  _High betweenness centrality (0.092) - this node is a cross-community bridge._
- **Should `next` be split into smaller, more focused modules?**
  _Cohesion score 0.09497882637628555 - nodes in this community are weakly interconnected._
- **Why does `react` connect `MapExplorer.tsx` to `package.json`, `5. Last Verified Build & Test Status`, `database.ts`, `FamilyQrLinker.tsx`?**
  _High betweenness centrality (0.079) - this node is a cross-community bridge._