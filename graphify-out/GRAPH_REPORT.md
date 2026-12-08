# Graph Report - Tareeq  (2026-12-09)

## Corpus Check
- 253 files · ~189,640 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: (none) 9, .ico 1, .css 1)

## Summary
- 1283 nodes · 2837 edges · 57 communities (53 shown, 4 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 144 edges (avg confidence: 0.95)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `c048080e`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- verify/route.ts
- ai-prompts.ts
- summarize-place/route.ts
- 5. Last Verified Build & Test Status
- database.ts
- FamilyQrLinker.tsx
- @playwright/test
- Tareeq (طريق)
- compilerOptions
- TransitNetworkGraph.tsx
- package.json
- arabic-search.ts
- Phase 2: Enhanced Features Implementation Plan
- PlaceDetailDrawer
- طريق (Tareeq) — Project Architecture & Accessibility Rules
- Phase 2 Implementation Status Report
- dependencies
- vitest
- QA & Accessibility Audit Report — طريق (Tareeq)
- إعداد تسجيل الدخول بحساب Google (Supabase Auth) — طريق (Tareeq)
- MapExplorer.tsx
- postcss.config.mjs
- طريق (Tareeq) — Project Progress
- Phase 2: Implementation Complete! ✅
- scripts
- react
- طريق (Tareeq) — Project Progress
- طريق (Tareeq) — Project Architecture & Accessibility Rules
- قائمة التحقق للإطلاق الإنتاجي (Vercel + Supabase + MongoDB Atlas) — طريق (Tareeq)
- eslint.config.mjs
- getSupabaseServerClient
- scripts
- QA & Accessibility Audit Report — طريق (Tareeq)
- layout.tsx
- إعداد تسجيل الدخول بحساب Google (Supabase Auth) — طريق (Tareeq)
- vercel.json
- postcss.config.mjs
- verify-paths.sh
- ✅ Database Migration Fix - READY TO APPLY
- 🚀 Quick Start: Phase 2 Implementation
- Database Migration Instructions — Phase 2 Final Step
- طريق (Tareeq) — Expert Audit Report
- auth-guard.ts
- next
- Phase 2C: Performance Audit Results
- validators.ts
- ai-provider.ts
- FamilyQrLinker.tsx
- summarize-place/route.ts
- tts/route.ts
- transcribe/route.ts
- supabase.ts
- analyze-report/route.ts
- parse-search/route.ts
- 5. Session Summary
- sw.js

## God Nodes (most connected - your core abstractions)
1. `react` - 54 edges
2. `next` - 52 edges
3. `getSupabaseServerClient()` - 52 edges
4. `vitest` - 39 edges
5. `useAccessibility()` - 39 edges
6. `lucide-react` - 38 edges
7. `requireRole()` - 37 edges
8. `extractBearerToken()` - 35 edges
9. `6. Bug Fixes` - 33 edges
10. `getSupabaseBrowserClient()` - 31 edges

## Surprising Connections (you probably didn't know these)
- `2) الشلال المزدوج في جلب البيانات وإعادة الجلب غير المبرر (API Waterfall & Redundant Fetches)` --references--> `MapExplorer()`  [INFERRED]
  PRODUCT_AND_PERF_AUDIT.md → src/components/MapExplorer.tsx
- `21. Interactive Leaflet Map Fallback (Zero `<iframe>`)` --references--> `PlaceDetailDrawer()`  [INFERRED]
  PROGRESS.md → src/components/places/PlaceDetailDrawer.tsx
- `27. Clean In-Flow Map Replacement UX on Place Selection` --references--> `PlaceDetailDrawer()`  [INFERRED]
  PROGRESS.md → src/components/places/PlaceDetailDrawer.tsx
- `38. Multi-Provider AI & Voice Gateway (`src/lib/ai-provider.ts`, `src/app/api/v1/ai/transcribe/route.ts`)` --references--> `generateStructuredWithFallback()`  [INFERRED]
  PROGRESS.md → src/lib/ai-provider.ts
- `Parking Garages ("الجراجات") Deduplication Fix` --references--> `deduplicateParkingLots()`  [INFERRED]
  PROGRESS.md → src/lib/geo-utils.ts

## Import Cycles
- None detected.

## Communities (57 total, 4 thin omitted)

### Community 0 - "verify/route.ts"
Cohesion: 0.14
Nodes (19): POST(), OtpRow, POST(), verifySchema, FamilyOtpLinker(), FamilyOtpLinkerProps, ARABIC_INDIC_MAP, generateNumericOtp() (+11 more)

### Community 1 - "ai-prompts.ts"
Cohesion: 0.22
Nodes (12): InspectPhotoRequestSchema, PhotoInspectResponse, POST(), runtime, AnalyzeReportPromptInput, buildPhotoInspectorPrompt(), buildPlaceSummarizerPrompt(), PHOTO_INSPECTOR_SCHEMA (+4 more)

### Community 2 - "summarize-place/route.ts"
Cohesion: 0.05
Nodes (42): 1. إيه اللي مبطّأ الموقع فعلاً؟ (Real Performance Bottlenecks — Evidence-Backed), 2. المميزات والحلول الناقصة (Missing High-Impact Features & UX Gaps), 3. رأيك الصريح في المعمارية الحالية (Unfiltered Architectural Opinion), أ) أعطال وتداخلات واجهة المستخدم الفعلية (رُصدت حياً على الموقع والكود), الملخص التنفيذي الصريح (TL;DR), ب) ميزات "شكلية" (Placebo / Mock) تكسر ثقة المستخدم, تقرير المراجعة الهندسية والمنتج والأداء — طريق (Tareeq), قياسات البناء والحزم (`npm run build`) والموقع الحي (`https://tareeq-rouge.vercel.app`) (+34 more)

### Community 3 - "5. Last Verified Build & Test Status"
Cohesion: 0.07
Nodes (41): AdminDashboardPage(), MODERATION_LABELS_AR, ProfilePage(), ROLE_LABELS_AR, KidsBadgeDrawerProps, AccessibilityContextValue, AuthenticatedUserWithRole, PRIMARY_ADMIN_EMAIL (+33 more)

### Community 4 - "database.ts"
Cohesion: 0.10
Nodes (34): 40. Fix False "Mic Blocked" Banner & Audio Device Release (`src/lib/voice-search.ts`, `src/components/SearchFilterBar.tsx`), FilterPopover(), FilterPopoverProps, CATEGORIES, FilterStudioPanel(), FilterStudioPanelProps, TactileSwitch(), FloatingAmenitiesDockProps (+26 more)

### Community 5 - "FamilyQrLinker.tsx"
Cohesion: 0.07
Nodes (42): 12. End-to-End Search & Filter Controls Fix, 2. Architecture Overview, 38. Fix West-Alexandria Sparse Places & `PGRST203` RPC Overload Regression, Architectural Hardening (Security, Rate Limiting, Caching & Guardrails), Behavior-Preserving Modular Refactoring, Category & Accessibility Feature Filtering, Extended User Accessibility Preferences (5 Settings), Google Maps Transit URL Removal (Alexandria GTFS Fix) (+34 more)

### Community 6 - "@playwright/test"
Cohesion: 0.11
Nodes (10): @axe-core/playwright, @playwright/test, ROUTES, VIEWPORTS, AccessibilitySwitchId, closeAccessibilitySettings(), enableAccessibilitySwitch(), openAccessibilitySettings() (+2 more)

### Community 7 - "Tareeq (طريق)"
Cohesion: 0.15
Nodes (29): 3) تعليق الثغرة في `LazyMotion` وتحميل مكتبة `framer-motion` كاملة في الحزمة الأولى (TBT / Bundle Bloat), 5) تعطل/بطء سلسلة الذكاء الاصطناعي والمكونات المستوردة مبكراً (API Latency & Route Bloat), المرحلة 1: مكاسب سريعة — Quick Wins (أقل من يوم شغل — أعلى عائد فوري), 0.1. Previous Session: Sprint 1 — Performance, UI Overlaps & AI Provider Fix, 24. Leaflet Map z-index Stacking & Overlay Protection, framer-motion, EGYPT_CITIES, OnboardingPage() (+21 more)

### Community 8 - "compilerOptions"
Cohesion: 0.13
Nodes (20): ج) الفجوات الحقيقية في حياة المستخدم المصري ذي الإعاقة, 33. Transit Same-Stop Fix, Tareeq-First Navigation, Exit Controls & 100% E2E Pass, PlaceAiSummaryCard(), PlaceAiSummaryCardProps, AnimatedTripTimeline, LocalReview, ShowToDriverModal, AnimatedTripTimeline (+12 more)

### Community 9 - "TransitNetworkGraph.tsx"
Cohesion: 0.06
Nodes (73): escapeHtml(), iconCache, MODE_COLORS, popupHtml(), transitIcon(), TransitStopsLayer(), TransitStopsLayerProps, EXAMPLE_TRIPS (+65 more)

### Community 10 - "package.json"
Cohesion: 0.08
Nodes (32): 34. Sea-Coordinate Sanitization & Egyptian Local Transit (`microbus` & `minibus`), @supabase/supabase-js, main(), mapTier(), tierLabelAr(), deduplicateNearbyStops(), fetchOverpassBbox(), haversineMeters() (+24 more)

### Community 11 - "arabic-search.ts"
Cohesion: 0.06
Nodes (43): 🎉 Achievements, 🚨 Critical Blocker, Database Migration Not Applied, Dependencies (Already Installed), 🚀 Deployment Status, 📚 Documentation, HIGH PRIORITY (This Week), IMMEDIATE (Do Today) (+35 more)

### Community 12 - "Phase 2: Enhanced Features Implementation Plan"
Cohesion: 0.05
Nodes (38): Before Starting Phase 2:, 🚨 Blocking Dependencies, ✅ Completed (Phase 1), Current Bottlenecks (From EXPERT_AUDIT_REPORT.md), Current State, Current State, 🎉 Expected Outcomes, Implementation Tasks (+30 more)

### Community 13 - "PlaceDetailDrawer"
Cohesion: 0.12
Nodes (23): P0 — Critical (Fix Before Next Deploy), ✅ Phase 2C: Performance Optimization (100%), 1) تدمير وإعادة بناء خريطة Leaflet بالكامل مع كل نقرة أو تحديد موقع (INP & Tile Waterfall & Memory Leak), 2) الشلال المزدوج في جلب البيانات وإعادة الجلب غير المبرر (API Waterfall & Redundant Fetches), 4) تضخم الـ DOM والرسوميات: `235–410` علامة Leaflet غير مجمّعة + طبقات `backdrop-filter: blur(28px)` + خريطة ثانية داخل الـ Drawer (TBT, INP, Memory), 4. خطة العمل المقترحة (Prioritized Roadmap — Zero-Cost / No-Credit-Card), أخطر 5 اختناقات (Top 5 Bottlenecks) بالأدلة والأسطر, المرحلة 2: ترقيات متوسطة المدى — Medium-Term Upgrades (أسبوع — إغلاق فجوات الثقة والميزات الناقصة) (+15 more)

### Community 14 - "طريق (Tareeq) — Project Architecture & Accessibility Rules"
Cohesion: 0.17
Nodes (18): 26. 4 Public Transit Experience Upgrades (Fares, Low-Floor, Show-to-Driver, Route Options, Stop Reports), ALEXANDRIA_CENTER, CACHE_HEADERS, GET(), loadLiveNetwork(), toMode(), buildRouteOption(), computeLastDepartureAlert() (+10 more)

### Community 15 - "Phase 2 Implementation Status Report"
Cohesion: 0.05
Nodes (38): 1. AI Search API Endpoint, 1. Automated E2E Tests, 1. Database Migration Not Applied, 1. Transit Stops Layer Component, 2. Documentation Updates, 2. Map Controls Integration, 2. MapExplorer Transit Integration Unknown, 3. Main Map Integration (+30 more)

### Community 16 - "dependencies"
Cohesion: 0.09
Nodes (22): 1. Clone & Install, 1. Interactive Maps, Smart Search & Parking (`الخرائط والبحث والجراجات`), 2. Configure Environment Variables, 2. Public Transit Guide — Buses, Trams & Interactive Network Map (`المواصلات العامة`), 3. Apply Supabase Migrations, 3. Hybrid Arabic Search — Local + AI Semantic Understanding (`البحث الذكي`), 4. Run Locally & Test, 5. Accounts, Parental QR Linking, Community & RBAC (`الحسابات والصلاحيات`) (+14 more)

### Community 17 - "vitest"
Cohesion: 0.09
Nodes (36): vitest, deduplicateParkingLots(), haversineMeters(), boxOverlaps(), buildCandidates(), buildGridSlots(), circleHitsBox(), clampBox() (+28 more)

### Community 18 - "QA & Accessibility Audit Report — طريق (Tareeq)"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 19 - "إعداد تسجيل الدخول بحساب Google (Supabase Auth) — طريق (Tareeq)"
Cohesion: 0.18
Nodes (12): Weeks 1–6 (Foundation, APIs, Kids Mode, Auth/RBAC, Reporting, Live Parking, CI/CD), leaflet, LeafletFallbackMapProps, MARKER_COLORS, TransitStopsLayer, ParkingListCardComponent(), ParkingListCardProps, ExplorerParking (+4 more)

### Community 20 - "MapExplorer.tsx"
Cohesion: 0.13
Nodes (23): 1. Previous Session: iOS 26 / VisionOS Liquid Glass Spatial UI Refactor, Liquid Glass Spatial Interface (Complete), AuthCallbackPage(), HomePage(), TransitMapContent(), TransitMapPage(), TransitNetworkGraph, MapLegend() (+15 more)

### Community 21 - "postcss.config.mjs"
Cohesion: 0.13
Nodes (14): name, private, version, eslint, eslint-config-next, react-dom, tailwindcss, @tailwindcss/postcss (+6 more)

### Community 22 - "طريق (Tareeq) — Project Progress"
Cohesion: 0.12
Nodes (16): dependencies, framer-motion, @google/genai, jose, jsqr, leaflet, lucide-react, mongodb (+8 more)

### Community 23 - "Phase 2: Implementation Complete! ✅"
Cohesion: 0.05
Nodes (36): 1. Apply Database Migration (5 minutes) — BLOCKING, 2. Run E2E Tests (10 minutes), 3. Run Lighthouse Performance Audit (5 minutes), 🙏 Acknowledgments, 📈 Before/After Comparison, Build Status, Challenges & Solutions, 🚨 Critical Manual Actions Required (+28 more)

### Community 24 - "scripts"
Cohesion: 0.14
Nodes (14): devDependencies, @axe-core/playwright, eslint, eslint-config-next, @eslint/eslintrc, @playwright/test, tailwindcss, @tailwindcss/postcss (+6 more)

### Community 25 - "react"
Cohesion: 0.15
Nodes (16): lucide-react, react, KidsBadgeDrawer, KidsExplorerProps, KidsPlaceCard(), KidsPlaceCardProps, TareeqMascotProps, PlaceListCardProps (+8 more)

### Community 26 - "طريق (Tareeq) — Project Progress"
Cohesion: 0.06
Nodes (32): 0.1. Previous Session: Sprint 2 — DB Security, Zero-Placebo Features & Offline PWA, 0.1. Previous Session: Transit Map Graphify Redesign & Supabase UTF-8 Fix (`/transit-map`), 1. Apply Database Migration to Live Supabase (5 minutes), 1. Current Phase / Week, 1. Live Supabase UTF-8 & Hub Simplification (Complete), 1. Previous Session: Phase 2C Performance Optimization & Phase 2D E2E Tests, 1. Previous Session: Transit Map Visual Bug Fix (`/transit-map`), 2. Completed Tasks (+24 more)

### Community 27 - "طريق (Tareeq) — Project Architecture & Accessibility Rules"
Cohesion: 0.22
Nodes (8): 0. Session Workflow (Mandatory), 1. Brand & Localization, 2. Accessibility (WCAG 2.2 AA/AAA), 3. Motion & Animation, 4. Security & Secrets, 5. Supabase Migrations & Remote Sync (Mandatory), 6. Git Commit, Push & Auto-Deploy (Mandatory), طريق (Tareeq) — Project Architecture & Accessibility Rules

### Community 28 - "قائمة التحقق للإطلاق الإنتاجي (Vercel + Supabase + MongoDB Atlas) — طريق (Tareeq)"
Cohesion: 0.25
Nodes (7): 1. النشر على Vercel وإعداد متغيرات البيئة, 2. تأمين MongoDB Atlas, 3. إعداد روابط Supabase Authentication, 4. تقييد مفاتيح Google Cloud Console, 5. تشغيل مخطط قاعدة البيانات (إلزامي قبل النشر), 6. التحقق بعد النشر, قائمة التحقق للإطلاق الإنتاجي (Vercel + Supabase + MongoDB Atlas) — طريق (Tareeq)

### Community 29 - "eslint.config.mjs"
Cohesion: 0.25
Nodes (5): compat, __dirname, eslintConfig, __filename, @eslint/eslintrc

### Community 30 - "getSupabaseServerClient"
Cohesion: 0.17
Nodes (26): 7. Architecture & Code Quality Guardrails (Mandatory), PATCH(), PATCH(), createLinkSchema, DELETE(), FamilyLinkRow, GET(), POST() (+18 more)

### Community 31 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, start, test, test:e2e

### Community 32 - "QA & Accessibility Audit Report — طريق (Tareeq)"
Cohesion: 0.29
Nodes (6): 1. Executive Summary, 2. Coverage Summary, 3. Bugs Found & Fixed During Audit, API & Security Boundary (`tests/api-security.test.ts`), QA & Accessibility Audit Report — طريق (Tareeq), Strict E2E, Accessibility & Responsiveness (`tests/qa-strict-e2e.spec.ts`)

### Community 33 - "layout.tsx"
Cohesion: 0.33
Nodes (5): cairo, ibmPlexArabic, metadata, RootLayout(), Providers()

### Community 34 - "إعداد تسجيل الدخول بحساب Google (Supabase Auth) — طريق (Tareeq)"
Cohesion: 0.40
Nodes (4): إعداد تسجيل الدخول بحساب Google (Supabase Auth) — طريق (Tareeq), الخطوة 1: إعداد Google Cloud Console, الخطوة 2: تفعيل مزود Google في Supabase, الخطوة 3: تشغيل ترحيل قاعدة البيانات (SQL Migration)

### Community 35 - "vercel.json"
Cohesion: 0.50
Nodes (3): framework, headers, $schema

### Community 39 - "✅ Database Migration Fix - READY TO APPLY"
Cohesion: 0.07
Nodes (26): 🎯 After Migration: What Works, ✅ Database Migration Fix - READY TO APPLY, Error: "duplicate key value violates unique constraint", Error: "permission denied for table transit_stops", Error: "relation 'transit_stops' does not exist", 🚀 How to Apply (5 Minutes), 🆘 Need More Help?, New Transit Lines (20 Cross-City Connectors) (+18 more)

### Community 40 - "🚀 Quick Start: Phase 2 Implementation"
Cohesion: 0.08
Nodes (25): "Build fails with TypeScript errors", Day 1: Search & Testing (8 hours), Day 2: Transit Integration (6 hours), Day 3: Performance & Ship (10 hours), 🎉 Deployment Flow, 📚 Documentation, 🎯 Key Files to Work On, "Migration fails with duplicate key error" (+17 more)

### Community 41 - "Database Migration Instructions — Phase 2 Final Step"
Cohesion: 0.09
Nodes (22): Database Migration Instructions — Phase 2 Final Step, Issue: "duplicate key value violates unique constraint", Issue: "relation 'transit_stops' does not exist", Issue: Some stops show offshore/in Mediterranean, Issue: `/transit-map` shows empty canvas, Issue: Transit Stops Layer toggle shows "0 stops", Overview, Post-Migration Checklist (+14 more)

### Community 42 - "طريق (Tareeq) — Expert Audit Report"
Cohesion: 0.09
Nodes (21): 1.1 Design System Matrix (Desktop 1280×800 / Mobile 375×812), 1. UI/UX & Accessibility Expert Review, 2.1 API Endpoints & Route Handlers, 2.2 Security Checklist, 2. Backend, AI & Security Expert Review, 3.1 Supabase Migrations & RLS, 3.2 MongoDB Atlas (Caching & Logs), 3. Database Expert Review (Supabase PostGIS & MongoDB) (+13 more)

### Community 43 - "auth-guard.ts"
Cohesion: 0.18
Nodes (15): 0. Latest Session: Production `jose` JWT System & Auth Hardening, jose, POST(), submitStopSchema, getCurrentUserWithRole(), RoleGuardResult, getCachedJwks(), getSupabaseIssuer() (+7 more)

### Community 44 - "next"
Cohesion: 0.15
Nodes (9): nextConfig, next, zod, moderateReportSchema, updateUserRoleSchema, GET(), PUBLIC_CACHE_HEADERS, stopReportSchema (+1 more)

### Community 45 - "Phase 2C: Performance Audit Results"
Cohesion: 0.11
Nodes (18): 1. Code Splitting & Lazy Loading (Completed ✅), 2. Main Thread & Render Optimization (Completed ✅), 3. Bundle & Critical Path (Already Optimized ✅), After (Expected — Post Phase 2C), Before (Baseline — Lighthouse 61/100), 🚨 BLOCKING: Database Migration Required, Build Status, 📊 Expected Performance Improvements (+10 more)

### Community 46 - "validators.ts"
Cohesion: 0.18
Nodes (11): PATCH(), AvailableParkingQuery, clampParkingSpots(), CreateReportBody, createReportBodySchema, NearbyPlacesQuery, OnboardingProfileInput, onboardingProfileSchema (+3 more)

### Community 47 - "ai-provider.ts"
Cohesion: 0.22
Nodes (9): @google/genai, AIProviderName, assertServerOnly(), generateStructuredWithFallback(), StructuredFallbackOptions, StructuredFallbackResult, withTimeout(), GEMINI_FALLBACK_MODELS (+1 more)

### Community 48 - "FamilyQrLinker.tsx"
Cohesion: 0.26
Nodes (7): jsqr, qrcode, FamilyQrLinker(), LinkedChild, QrPayload, THREE_DAYS_MS, validateFamilyQrPayload()

### Community 49 - "summarize-place/route.ts"
Cohesion: 0.26
Nodes (10): mongodb, generateRuleBasedSummary(), memorySummaries, PlaceSummaryResponse, POST(), runtime, SummarizePlaceRequestSchema, ensureAiSummariesIndexes() (+2 more)

### Community 50 - "tts/route.ts"
Cohesion: 0.23
Nodes (10): msedge-tts, computeCacheKey(), memoryCache, POST(), runtime, synthesizeAudio(), TtsRequestSchema, TtsResponseFallback (+2 more)

### Community 51 - "transcribe/route.ts"
Cohesion: 0.31
Nodes (10): 0.1. Previous Session: Voice Search Whisper Hallucination Fix (`/api/v1/ai/transcribe` & `src/lib/voice-search.ts`), POST(), runtime, TranscribeRequestSchema, transcribeWithGroqWhisper(), getGeminiClient(), rateLimitExceededResponse(), filterWhisperResponse() (+2 more)

### Community 52 - "supabase.ts"
Cohesion: 0.20
Nodes (7): GET(), ServiceStatus, GET(), authFetch(), resolveValidAccessToken(), getPublicSupabaseEnv(), TypedSupabaseClient

### Community 53 - "analyze-report/route.ts"
Cohesion: 0.29
Nodes (8): AnalyzeReportResponse, AnalyzeReportSchema, POST(), ruleBasedAnalysisFallback(), runtime, POST, runtime, buildReportAnalyzerPrompt()

### Community 54 - "parse-search/route.ts"
Cohesion: 0.29
Nodes (8): normalizeCity(), ParsedSearchResponse, ParseSearchRequestSchema, POST(), ruleBasedFallbackParse(), runtime, runtime, buildSearchParserPrompt()

### Community 55 - "5. Session Summary"
Cohesion: 0.50
Nodes (4): 37. Voice Search MediaRecorder + Gemini Transcription Fallback (`SearchFilterBar.tsx`, `src/lib/voice-search.ts`, `src/app/api/v1/ai/transcribe/route.ts`), 38. Multi-Provider AI & Voice Gateway (`src/lib/ai-provider.ts`, `src/app/api/v1/ai/transcribe/route.ts`), 39. Microphone Permissions-Policy & Native 1-Click Prompt (`next.config.ts`, `src/lib/voice-search.ts`), 5. Session Summary

## Knowledge Gaps
- **11 isolated node(s):** `@types/leaflet`, `react-dom`, `@tailwindcss/postcss`, `@types/node`, `@types/qrcode` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 537 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `verify/route.ts`, `ai-prompts.ts`, `5. Last Verified Build & Test Status`, `database.ts`, `FamilyQrLinker.tsx`, `Tareeq (طريق)`, `compilerOptions`, `package.json`, `طريق (Tareeq) — Project Architecture & Accessibility Rules`, `إعداد تسجيل الدخول بحساب Google (Supabase Auth) — طريق (Tareeq)`, `MapExplorer.tsx`, `postcss.config.mjs`, `react`, `getSupabaseServerClient`, `layout.tsx`, `auth-guard.ts`, `validators.ts`, `summarize-place/route.ts`, `tts/route.ts`, `transcribe/route.ts`, `supabase.ts`, `analyze-report/route.ts`, `parse-search/route.ts`?**
  _High betweenness centrality (0.152) - this node is a cross-community bridge._
- **What connects `@types/leaflet`, `react-dom`, `@tailwindcss/postcss` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `verify/route.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.1396011396011396 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `verify/route.ts`, `summarize-place/route.ts`, `5. Last Verified Build & Test Status`, `database.ts`, `Tareeq (طريق)`, `compilerOptions`, `TransitNetworkGraph.tsx`, `package.json`, `FamilyQrLinker.tsx`, `إعداد تسجيل الدخول بحساب Google (Supabase Auth) — طريق (Tareeq)`, `MapExplorer.tsx`, `postcss.config.mjs`?**
  _High betweenness centrality (0.085) - this node is a cross-community bridge._
- **Should `summarize-place/route.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05019607843137255 - nodes in this community are weakly interconnected._
- **Why does `PlaceDetailDrawer()` connect `PlaceDetailDrawer` to `summarize-place/route.ts`, `5. Last Verified Build & Test Status`, `Tareeq (طريق)`, `compilerOptions`, `package.json`, `Phase 2C: Performance Audit Results`, `إعداد تسجيل الدخول بحساب Google (Supabase Auth) — طريق (Tareeq)`, `MapExplorer.tsx`?**
  _High betweenness centrality (0.067) - this node is a cross-community bridge._
- **Should `5. Last Verified Build & Test Status` be split into smaller, more focused modules?**
  _Cohesion score 0.07265306122448979 - nodes in this community are weakly interconnected._