# Graph Report - Tareeq  (2026-12-09)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 1073 nodes · 2630 edges · 97 communities (49 shown, 48 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 49 edges (avg confidence: 0.94)
- Token cost: 4,348 input · 1,106 output

## Graph Freshness
- Built from commit: `fdd79eb9`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- OTP Authentication
- AI Prompt Templates
- Product and Performance Audit
- Admin Dashboard and Database
- Transcription and UI Filters
- Testing and Data Utilities
- E2E and Accessibility Testing
- Core UI and Onboarding
- Place Details and UI
- Transit Graph Visualization
- OSM Data and Accessibility
- User Profile and Preferences
- Journey Planning UI
- Transit Navigation Controls
- Transit Network API
- Transit Map Layers
- Project Documentation
- Transit Graph Logic
- TypeScript Configuration
- Parking Management and Roadmap
- Performance Audit and Progress
- Project Dependencies
- Core Library Dependencies
- Database Schema and Indexes
- Development Dependencies
- Kids Mode UI
- Graph Label Positioning
- Project Guidelines and Rules
- Deployment Checklist
- ESLint Configuration
- Auth and Role Middleware
- NPM Scripts
- QA and Audit Report
- Root Layout and Providers
- Auth Setup Documentation
- Vercel Configuration
- PostCSS Configuration
- Path Verification Script
- Spatial Database Initialization
- AI Photo Inspection
- Rate Limiting and Caching
- Spatial Database Functions
- JWT and Link Security
- System Health and Routes
- RBAC Database Schema
- Occupancy and Profile Validation
- AI Provider Integration
- Family QR Linking
- AI Place Summarization
- Text-to-Speech Service
- Transit Database Enhancements
- Authenticated Fetch Utility
- AI Report Analysis
- Search Parsing API
- User Profile Database Schema
- Service Worker
- Transit Stops Database Schema
- Transit Data Cleanup
- Family Link Database Schema
- Transit Network Database Schema
- Place Filtering Database Functions
- Parking Filtering Database Functions
- Parking Data Deduplication
- Transit Fare Database Schema
- Transit Stop Deduplication
- Simplified Transit Network Schema
- Simplified Transit Network Schema
- Transit Schedule Database Schema

## God Nodes (most connected - your core abstractions)
1. `react` - 59 edges
2. `next` - 53 edges
3. `getSupabaseServerClient()` - 52 edges
4. `useAccessibility()` - 39 edges
5. `vitest` - 39 edges
6. `lucide-react` - 39 edges
7. `requireRole()` - 36 edges
8. `extractBearerToken()` - 35 edges
9. `haversineMeters()` - 34 edges
10. `getSupabaseBrowserClient()` - 31 edges

## Surprising Connections (you probably didn't know these)
- `2. Public Transit Guide — Buses, Trams & Interactive Network Map (`المواصلات العامة`)` --references--> `cachedFetchJson()`  [INFERRED]
  README.md → src/lib/services/client-cache.ts
- `ما هو قوي فعلاً ويستحق البناء عليه` --references--> `usePlaceSpeech()`  [INFERRED]
  PRODUCT_AND_PERF_AUDIT.md → src/hooks/usePlaceSpeech.ts
- `Bundle Optimization` --references--> `LeafletFallbackMap()`  [INFERRED]
  README.md → src/components/map/LeafletFallbackMap.tsx
- `المرحلة 1: مكاسب سريعة — Quick Wins (أقل من يوم شغل — أعلى عائد فوري)` --references--> `MapLegend()`  [INFERRED]
  PRODUCT_AND_PERF_AUDIT.md → src/components/map/MapLegend.tsx
- `2) الشلال المزدوج في جلب البيانات وإعادة الجلب غير المبرر (API Waterfall & Redundant Fetches)` --references--> `MapExplorer()`  [INFERRED]
  PRODUCT_AND_PERF_AUDIT.md → src/components/MapExplorer.tsx

## Import Cycles
- None detected.

## Communities (97 total, 48 thin omitted)

### Community 0 - "OTP Authentication"
Cohesion: 0.16
Nodes (18): POST(), OtpRow, POST(), verifySchema, ARABIC_INDIC_MAP, generateNumericOtp(), hashOtp(), normalizeOtpDigits() (+10 more)

### Community 1 - "AI Prompt Templates"
Cohesion: 0.36
Nodes (7): AnalyzeReportPromptInput, buildSearchParserPrompt(), PHOTO_INSPECTOR_SCHEMA, REPORT_ANALYZER_SCHEMA, SEARCH_PARSER_SCHEMA, SummarizePlacePromptInput, TAREEQ_SYSTEM_CONTEXT

### Community 2 - "Product and Performance Audit"
Cohesion: 0.17
Nodes (11): 1. إيه اللي مبطّأ الموقع فعلاً؟ (Real Performance Bottlenecks — Evidence-Backed), 2. المميزات والحلول الناقصة (Missing High-Impact Features & UX Gaps), 3. رأيك الصريح في المعمارية الحالية (Unfiltered Architectural Opinion), أ) أعطال وتداخلات واجهة المستخدم الفعلية (رُصدت حياً على الموقع والكود), الملخص التنفيذي الصريح (TL;DR), ب) ميزات "شكلية" (Placebo / Mock) تكسر ثقة المستخدم, تقرير المراجعة الهندسية والمنتج والأداء — طريق (Tareeq), ج) الفجوات الحقيقية في حياة المستخدم المصري ذي الإعاقة (+3 more)

### Community 3 - "Admin Dashboard and Database"
Cohesion: 0.15
Nodes (18): AdminDashboardPage(), AuthenticatedUserWithRole, PRIMARY_ADMIN_EMAIL, AccessibilityReportRow, Database, KidsBadgeRow, ModerationStatus, ParkingLotRow (+10 more)

### Community 4 - "Transcription and UI Filters"
Cohesion: 0.10
Nodes (31): POST(), runtime, TranscribeRequestSchema, transcribeWithGroqWhisper(), FilterPopover(), ParkingSubFilters(), ParkingSubFiltersProps, FilterChipItem (+23 more)

### Community 5 - "Testing and Data Utilities"
Cohesion: 0.05
Nodes (60): @supabase/supabase-js, vitest, deduplicateNearbyStops(), fetchOverpassBbox(), loadEnvLocal(), main(), mapOverpassElement(), OverpassElement (+52 more)

### Community 6 - "E2E and Accessibility Testing"
Cohesion: 0.11
Nodes (10): @axe-core/playwright, @playwright/test, ROUTES, VIEWPORTS, AccessibilitySwitchId, closeAccessibilitySettings(), enableAccessibilitySwitch(), openAccessibilitySettings() (+2 more)

### Community 7 - "Core UI and Onboarding"
Cohesion: 0.15
Nodes (26): lucide-react, react, AuthCallbackPage(), EGYPT_CITIES, OnboardingPage(), TransitMapContent(), TransitMapPage(), TransitNetworkGraph (+18 more)

### Community 8 - "Place Details and UI"
Cohesion: 0.11
Nodes (29): PlaceAiSummaryCard(), PlaceAiSummaryCardProps, AnimatedTripTimeline, LocalReview, ParkingOccupancyControl, PlaceDetailDrawer(), ReportPlaceForm, ShowToDriverModal (+21 more)

### Community 9 - "Transit Graph Visualization"
Cohesion: 0.14
Nodes (29): clamp(), TransitGraphCanvas(), TransitGraphCanvasProps, ViewTransform, TransitGraphLegend(), TransitGraphZoomControls(), ZoomControlsProps, EdgesLayerProps (+21 more)

### Community 10 - "OSM Data and Accessibility"
Cohesion: 0.16
Nodes (11): main(), mapTier(), tierLabelAr(), PlaceAccessibilitySpecs(), StaffCommunicationCard(), formatLastVerifiedAr(), getHearingSupportStatus(), HearingSpecInput (+3 more)

### Community 11 - "User Profile and Preferences"
Cohesion: 0.18
Nodes (19): MODERATION_LABELS_AR, ProfilePage(), ROLE_LABELS_AR, AccessibilityContext, AccessibilityContextValue, ReducedMotionPref, ThemeMode, FavoritePlaceItem (+11 more)

### Community 12 - "Journey Planning UI"
Cohesion: 0.20
Nodes (16): EXAMPLE_TRIPS, JourneyPlannerSidebar(), JourneyPlannerSidebarProps, JourneyStepsPanel(), JourneyStepsPanelProps, ModeIcon(), TransitGraphStatus(), TransitNetworkGraph() (+8 more)

### Community 13 - "Transit Navigation Controls"
Cohesion: 0.20
Nodes (14): MODE_CHIPS, ModeIcon(), TransitGraphControls(), TransitGraphControlsProps, TransitGraphStatusProps, TransitPathPlanner(), TransitPathPlannerProps, TransitSearchBox() (+6 more)

### Community 14 - "Transit Network API"
Cohesion: 0.17
Nodes (16): ALEXANDRIA_CENTER, CACHE_HEADERS, GET(), loadLiveNetwork(), toMode(), buildRouteOption(), computeLastDepartureAlert(), FALLBACK_LINES (+8 more)

### Community 15 - "Transit Map Layers"
Cohesion: 0.17
Nodes (14): escapeHtml(), iconCache, MODE_COLORS, popupHtml(), transitIcon(), TransitStopsLayer(), TransitStopsLayerProps, EMPTY_GRAPH (+6 more)

### Community 16 - "Project Documentation"
Cohesion: 0.08
Nodes (24): 1. Clone & Install, 1. Interactive Maps, Smart Search & Parking (`الخرائط والبحث والجراجات`), 2. Configure Environment Variables, 2. Public Transit Guide — Buses, Trams & Interactive Network Map (`المواصلات العامة`), 3. Apply Supabase Migrations, 3. Hybrid Arabic Search — Local + AI Semantic Understanding (`البحث الذكي`), 4. Interactive Kids Mode (`وضع الأطفال`), 4. Run Locally & Test (+16 more)

### Community 17 - "Transit Graph Logic"
Cohesion: 0.16
Nodes (23): buildCurvedEdgePath(), buildTransitGraph(), clampNodePosition(), enforceMinDistance(), HUB_ANCHORS, MAJOR_INTERCHANGES, normalizeKey(), finiteCoord() (+15 more)

### Community 18 - "TypeScript Configuration"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 19 - "Parking Management and Roadmap"
Cohesion: 0.18
Nodes (13): 4. خطة العمل المقترحة (Prioritized Roadmap — Zero-Cost / No-Credit-Card), 5) تعطل/بطء سلسلة الذكاء الاصطناعي والمكونات المستوردة مبكراً (API Latency & Route Bloat), المرحلة 1: مكاسب سريعة — Quick Wins (أقل من يوم شغل — أعلى عائد فوري), المرحلة 2: ترقيات متوسطة المدى — Medium-Term Upgrades (أسبوع — إغلاق فجوات الثقة والميزات الناقصة), المرحلة 3: التوسع والجاهزية الإنتاجية — Scale & Production Polish (لآلاف المستخدمين — مجاناً), ParkingListCard, ParkingListCardComponent(), ParkingListCardProps (+5 more)

### Community 20 - "Performance Audit and Progress"
Cohesion: 0.06
Nodes (63): 1) تدمير وإعادة بناء خريطة Leaflet بالكامل مع كل نقرة أو تحديد موقع (INP & Tile Waterfall & Memory Leak), 2) الشلال المزدوج في جلب البيانات وإعادة الجلب غير المبرر (API Waterfall & Redundant Fetches), 3) تعليق الثغرة في `LazyMotion` وتحميل مكتبة `framer-motion` كاملة في الحزمة الأولى (TBT / Bundle Bloat), 4) تضخم الـ DOM والرسوميات: `235–410` علامة Leaflet غير مجمّعة + طبقات `backdrop-filter: blur(28px)` + خريطة ثانية داخل الـ Drawer (TBT, INP, Memory), أخطر 5 اختناقات (Top 5 Bottlenecks) بالأدلة والأسطر, Completed This Session, Current Focus, Next Steps (+55 more)

### Community 21 - "Project Dependencies"
Cohesion: 0.12
Nodes (16): name, private, version, eslint, eslint-config-next, jsqr, qrcode, react-dom (+8 more)

### Community 22 - "Core Library Dependencies"
Cohesion: 0.12
Nodes (16): dependencies, framer-motion, @google/genai, jose, jsqr, leaflet, lucide-react, mongodb (+8 more)

### Community 23 - "Database Schema and Indexes"
Cohesion: 0.28
Nodes (10): family_links_child_idx, family_links_parent_idx, place_reviews_key_created_idx, place_suggestions_status_created_idx, places_external_osm_id_uidx, public.family_links, public.place_reviews, public.place_suggestions (+2 more)

### Community 24 - "Development Dependencies"
Cohesion: 0.14
Nodes (14): devDependencies, @axe-core/playwright, eslint, eslint-config-next, @eslint/eslintrc, @playwright/test, tailwindcss, @tailwindcss/postcss (+6 more)

### Community 25 - "Kids Mode UI"
Cohesion: 0.15
Nodes (18): framer-motion, KidsBadgeDrawer(), KidsBadgeDrawerProps, KidsBadgeDrawer, KidsExplorer(), KidsPlaceCard(), TareeqMascot(), TareeqMascotProps (+10 more)

### Community 26 - "Graph Label Positioning"
Cohesion: 0.40
Nodes (9): boxOverlaps(), buildCandidates(), buildGridSlots(), circleHitsBox(), clampBox(), estimateLabel(), isFree(), LabelBox (+1 more)

### Community 27 - "Project Guidelines and Rules"
Cohesion: 0.22
Nodes (8): 0. Session Workflow (Mandatory), 1. Brand & Localization, 2. Accessibility (WCAG 2.2 AA/AAA), 3. Motion & Animation, 4. Security & Secrets, 5. Supabase Migrations & Remote Sync (Mandatory), 6. Git Commit, Push & Auto-Deploy (Mandatory), طريق (Tareeq) — Project Architecture & Accessibility Rules

### Community 28 - "Deployment Checklist"
Cohesion: 0.25
Nodes (7): 1. النشر على Vercel وإعداد متغيرات البيئة, 2. تأمين MongoDB Atlas, 3. إعداد روابط Supabase Authentication, 4. تقييد مفاتيح Google Cloud Console, 5. تشغيل مخطط قاعدة البيانات (إلزامي قبل النشر), 6. التحقق بعد النشر, قائمة التحقق للإطلاق الإنتاجي (Vercel + Supabase + MongoDB Atlas) — طريق (Tareeq)

### Community 29 - "ESLint Configuration"
Cohesion: 0.25
Nodes (5): compat, __dirname, eslintConfig, __filename, @eslint/eslintrc

### Community 30 - "Auth and Role Middleware"
Cohesion: 0.16
Nodes (28): 7. Architecture & Code Quality Guardrails (Mandatory), zod, moderateReportSchema, PATCH(), PATCH(), updateUserRoleSchema, DELETE(), GET() (+20 more)

### Community 31 - "NPM Scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, start, test, test:e2e

### Community 32 - "QA and Audit Report"
Cohesion: 0.29
Nodes (6): 1. Executive Summary, 2. Coverage Summary, 3. Bugs Found & Fixed During Audit, API & Security Boundary (`tests/api-security.test.ts`), QA & Accessibility Audit Report — طريق (Tareeq), Strict E2E, Accessibility & Responsiveness (`tests/qa-strict-e2e.spec.ts`)

### Community 33 - "Root Layout and Providers"
Cohesion: 0.27
Nodes (7): cairo, ibmPlexArabic, metadata, RootLayout(), Providers(), useAccessibilityMode(), AccessibilityProvider()

### Community 34 - "Auth Setup Documentation"
Cohesion: 0.40
Nodes (4): إعداد تسجيل الدخول بحساب Google (Supabase Auth) — طريق (Tareeq), الخطوة 1: إعداد Google Cloud Console, الخطوة 2: تفعيل مزود Google في Supabase, الخطوة 3: تشغيل ترحيل قاعدة البيانات (SQL Migration)

### Community 35 - "Vercel Configuration"
Cohesion: 0.50
Nodes (3): framework, headers, $schema

### Community 39 - "Spatial Database Initialization"
Cohesion: 0.33
Nodes (8): accessibility_reports_place_created_idx, parking_lots_location_gist_idx, places_location_gist_idx, public.accessibility_reports, public.kids_badges, public.parking_lots, public.places, public.users

### Community 40 - "AI Photo Inspection"
Cohesion: 0.28
Nodes (8): InspectPhotoRequestSchema, PhotoInspectResponse, POST(), runtime, buildPhotoInspectorPrompt(), AccessibilityClassification, CommunityReportSummary, AccessibilityTier

### Community 41 - "Rate Limiting and Caching"
Cohesion: 0.47
Nodes (4): idx_ai_summaries_cache_expires, idx_api_rate_limits_window_start, public.ai_summaries_cache, public.api_rate_limits

### Community 43 - "JWT and Link Security"
Cohesion: 0.20
Nodes (13): jose, createLinkSchema, FamilyLinkRow, RoleGuardResult, getCachedJwks(), getSupabaseIssuer(), getTareeqJwtKey(), signScopedJwt() (+5 more)

### Community 44 - "System Health and Routes"
Cohesion: 0.12
Nodes (12): nextConfig, next, GET(), ServiceStatus, GET(), PUBLIC_CACHE_HEADERS, GET(), POST() (+4 more)

### Community 46 - "Occupancy and Profile Validation"
Cohesion: 0.18
Nodes (11): PATCH(), AvailableParkingQuery, clampParkingSpots(), CreateReportBody, createReportBodySchema, NearbyPlacesQuery, OnboardingProfileInput, onboardingProfileSchema (+3 more)

### Community 47 - "AI Provider Integration"
Cohesion: 0.22
Nodes (9): @google/genai, AIProviderName, assertServerOnly(), generateStructuredWithFallback(), StructuredFallbackOptions, StructuredFallbackResult, withTimeout(), GEMINI_FALLBACK_MODELS (+1 more)

### Community 48 - "Family QR Linking"
Cohesion: 0.26
Nodes (7): FamilyOtpLinker(), FamilyOtpLinkerProps, FamilyQrLinker(), LinkedChild, QrPayload, THREE_DAYS_MS, validateFamilyQrPayload()

### Community 49 - "AI Place Summarization"
Cohesion: 0.23
Nodes (10): generateRuleBasedSummary(), memorySummaries, PlaceSummaryResponse, POST(), runtime, SummarizePlaceRequestSchema, buildPlaceSummarizerPrompt(), NEIGHBORHOOD_TASHKEEL_MAP (+2 more)

### Community 50 - "Text-to-Speech Service"
Cohesion: 0.18
Nodes (13): mongodb, msedge-tts, computeCacheKey(), memoryCache, POST(), runtime, synthesizeAudio(), TtsRequestSchema (+5 more)

### Community 53 - "AI Report Analysis"
Cohesion: 0.29
Nodes (8): AnalyzeReportResponse, AnalyzeReportSchema, POST(), ruleBasedAnalysisFallback(), runtime, POST, runtime, buildReportAnalyzerPrompt()

### Community 54 - "Search Parsing API"
Cohesion: 0.31
Nodes (7): normalizeCity(), ParsedSearchResponse, ParseSearchRequestSchema, POST(), ruleBasedFallbackParse(), runtime, runtime

### Community 57 - "Transit Stops Database Schema"
Cohesion: 0.83
Nodes (3): idx_transit_stops_location, public.find_nearby_transit_stops(), public.transit_stops

## Knowledge Gaps
- **11 isolated node(s):** `eslint`, `eslint-config-next`, `react-dom`, `tailwindcss`, `@tailwindcss/postcss` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 369 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **48 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `System Health and Routes` to `OTP Authentication`, `Admin Dashboard and Database`, `Transcription and UI Filters`, `Testing and Data Utilities`, `Core UI and Onboarding`, `Place Details and UI`, `OSM Data and Accessibility`, `User Profile and Preferences`, `Transit Network API`, `Performance Audit and Progress`, `Project Dependencies`, `Kids Mode UI`, `Auth and Role Middleware`, `Root Layout and Providers`, `AI Photo Inspection`, `JWT and Link Security`, `Occupancy and Profile Validation`, `AI Place Summarization`, `Text-to-Speech Service`, `AI Report Analysis`, `Search Parsing API`?**
  _High betweenness centrality (0.167) - this node is a cross-community bridge._
- **What connects `eslint`, `eslint-config-next`, `react-dom` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Admin Dashboard and Database` be split into smaller, more focused modules?**
  _Cohesion score 0.14761904761904762 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Core UI and Onboarding` to `Root Layout and Providers`, `Admin Dashboard and Database`, `Transcription and UI Filters`, `Testing and Data Utilities`, `Place Details and UI`, `Transit Graph Visualization`, `OSM Data and Accessibility`, `User Profile and Preferences`, `Journey Planning UI`, `Transit Navigation Controls`, `Transit Map Layers`, `Family QR Linking`, `Parking Management and Roadmap`, `Performance Audit and Progress`, `Project Dependencies`, `Kids Mode UI`?**
  _High betweenness centrality (0.100) - this node is a cross-community bridge._
- **Should `Transcription and UI Filters` be split into smaller, more focused modules?**
  _Cohesion score 0.09743589743589744 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `Testing and Data Utilities` to `OTP Authentication`, `AI Prompt Templates`, `Admin Dashboard and Database`, `Transcription and UI Filters`, `Core UI and Onboarding`, `Place Details and UI`, `OSM Data and Accessibility`, `User Profile and Preferences`, `Transit Network API`, `Transit Graph Logic`, `Project Dependencies`, `Kids Mode UI`, `Auth and Role Middleware`, `JWT and Link Security`, `System Health and Routes`, `Occupancy and Profile Validation`, `AI Provider Integration`, `Family QR Linking`, `AI Place Summarization`, `Text-to-Speech Service`, `AI Report Analysis`?**
  _High betweenness centrality (0.058) - this node is a cross-community bridge._
- **Should `Testing and Data Utilities` be split into smaller, more focused modules?**
  _Cohesion score 0.0531883632089333 - nodes in this community are weakly interconnected._