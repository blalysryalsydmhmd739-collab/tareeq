<div align="center">

# Tareeq (طريق)

**An inclusive, WCAG 2.2 AA/AAA accessible web platform helping People of Determination and children discover fully accessible places, partially accessible venues, accessible parking, and public transit in Egypt.**

[![Next.js 15](https://img.shields.io/badge/Next.js-15.5-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19.1-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Framer Motion](https://img.shields.io/badge/Framer_Motion-14-0055FF?style=for-the-badge&logo=framer&logoColor=white)](https://www.framer.com/motion/)
[![Supabase PostGIS](https://img.shields.io/badge/Supabase-PostGIS-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![Google Gemini API](https://img.shields.io/badge/Google_Gemini-2.5_Flash-8E75C2?style=for-the-badge&logo=google-gemini&logoColor=white)](https://ai.google.dev/)
[![MongoDB Atlas](https://img.shields.io/badge/MongoDB-Atlas-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Google Maps API](https://img.shields.io/badge/Google_Maps-API-4285F4?style=for-the-badge&logo=google-maps&logoColor=white)](https://developers.google.com/maps)
[![Leaflet](https://img.shields.io/badge/Leaflet-1.9-199900?style=for-the-badge&logo=leaflet&logoColor=white)](https://leafletjs.com/)
[![Playwright + axe-core](https://img.shields.io/badge/Playwright_+_axe--core-E2E-2EAD33?style=for-the-badge&logo=playwright&logoColor=white)](https://playwright.dev/)
[![Deployed on Vercel](https://img.shields.io/badge/Deployed_on-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://tareeq-rouge.vercel.app)

</div>

---

## Key Features

### 1. Interactive Maps, Smart Search & Parking (`الخرائط والبحث والجراجات`)
- **Full-Viewport Split-Screen UI**: Modern `100dvh` synchronized layout pairing an interactive map with an accessible, keyboard-navigable semantic list (`aria-live="polite"` result announcements) with mobile-first responsive design and zero box clutter.
- **Resilient Interactive Mapping**: Primary **Google Maps JavaScript API** with an automatic, zero-`<iframe>` **Leaflet + OpenStreetMap** interactive fallback. Renders high-contrast, color-coded SVG markers (`Accessible`, `Partially Accessible`, `Parking`) that never rely on color alone. Leaflet internal panes are strictly isolated (`isolate z-0 relative`) so they can never overlap UI modals.
- **Clean In-Flow Place Detail Replacement**: When a venue is selected, the map area cleanly transforms into a full-width, scrollable place detail view on mobile (or a dedicated bounded column on desktop) with a prominent **"العودة للخريطة"** button and keyboard `Escape` shortcut, preventing all map-drawer stacking overlaps.
- **Three-Tier Venue Classification**: Evaluates places into **مجهز بالكامل (Accessible)**, **شبه مجهز (Partially Accessible)**, and **غير مجهز (Not Accessible)** by combining `Google Places API (New)` `accessibilityOptions`, community field reports, and a local PostGIS seed fallback.
- **AI Natural Language & Voice Search**:
  - **Gemini Search Parser (`POST /api/v1/ai/parse-search`)**: Interprets conversational Arabic search queries (e.g., *"عايز مطعم هادي في سموحة فيه منحدر وموقف قريب"*) and automatically extracts search keywords, categories, accessibility feature filters, city, and disability needs.
  - **Arabic Voice Search**: Hands-free search powered by the Web Speech API (`ar-EG`).
  - **Structured Multi-Filter Bar**: Quick filtering by Category (`صحة`, `مطاعم`, `بنوك`, `تسوق`, `حدائق`, `تعليم`), Accessibility Features (`منحدر آمن`, `حمام مجهز`, `موقف قريب`, `صديق للأطفال`), City, and Search Radius.
- **Dedicated Accessible Parking Finder**:
  - Contextual filters for **Available Now** (`متاح حالياً`), **Covered / Shaded** (`مغطى / مظلل`), **Wheelchair-Lift Van Height** (`≥ 220 cm`), and **Entrance Proximity** (`≤ 150 m`).
  - Real-time occupancy status tracking with live updates logged to MongoDB with a 7-day TTL.

### 2. Public Transit Guide — Buses, Trams & Interactive Network Map (`المواصلات العامة`)
- **PostGIS-Backed Transit Stop Matching**: Spatial RPC `find_nearby_transit_stops` finds the closest accessible transit boarding and alighting hubs within walking distance, complete with direct deep links to Google Transit.
- **Full Route Schedules & Waypoints**: Line numbers (e.g., `ترام 1`, `ترام 2`, `أتوبيس 215`), intermediate stop waypoint sequences, first and last departure schedules, departure frequencies, ticket fares in `EGP`, and Cairo local time last-departure warning banners.
- **Easiest vs. Fastest Route Switcher**: Compare and toggle between:
  - **الأسهل وصولاً (Most Accessible)**: Prioritizes wheelchair-accessible boarding platforms, low-floor vehicles, and shortest walking distances.
  - **الأسرع (Fastest)**: Optimized for minimum overall transit travel time.
- **Interactive Transit Network Map (`/transit-map`)**:
  - **77+ Alexandria transit stops** across 3 deterministic metro-style corridors (Coastal, Middle, Inland)
  - **3-track octilinear schematic layout** (like London Underground) with strict West→East geographic ordering
  - **20+ transit lines** with exact official 2026 fares (4.00–15.00 EGP)
  - **Thick, trackable metro lines** (4.5px→6.5px hover) with white halos for crisp visibility
  - **Crisp Arabic labels** (13px SemiBold with 4px white stroke halo) for zero overlap
  - **Major hubs** (≥3 lines): white-filled 11px circles with thick colored borders
  - Interactive zoom/pan, wheelchair filtering, Arabic search with auto-zoom
- **Transit Stops Layer on Main Map** (`محطات المواصلات`):
  - **Toggle button** in search bar to show/hide all transit stops directly on the main Leaflet map
  - **Color-coded icons** by mode (tram 🚋, bus 🚌, microbus 🚐, metro 🚇)
  - **Wheelchair accessibility overlay** icons
  - **Popups** with stop name, distance, serving lines with 2026 fares, and quick "Walk to Stop" Google Maps link
  - **Client-side caching** (`cachedFetchJson`) for instant toggle response
- **Show-to-Driver High-Contrast Card (`أرِها للسائق / المرافق`)**: Full-screen, high-contrast modal (`z-[2100]`) with extra-large typography designed to be shown directly to bus/tram drivers or companions, clearly stating the destination stop name, route number, and number of stops remaining.
- **Crowdsourced Stop Verification (`transit_stop_reports`)**: One-click community verification allowing passengers to confirm platform ramps and vehicle low-floor boarding accessibility.

### 3. Hybrid Arabic Search — Local + AI Semantic Understanding (`البحث الذكي`)
- **Tier 1: Instant Local Filtering (`src/lib/arabic-search.ts`)**:
  - Multi-layer scoring: exact > prefix > compact > tokens > contains
  - Arabic normalization: diacritics, letters (أإآ→ا), digits, synonyms
  - Egyptian dialect support (مكروباص → ميكروباص)
  - Levenshtein typo tolerance (1-edit distance)
  - Order-independent token matching
  - **Performance**: <50ms for 100+ results
  
- **Tier 2: AI Semantic Search (✨ Sparkles Button)**:
  - **Gemini 2.5 Flash** natural language parser (`POST /api/v1/ai/parse-search`)
  - Interprets conversational queries: *"كافيه مريح في سموحة فيه منحدر"*
  - Extracts: category, status, accessibility features, city, disability need
  - **Rule-based fallback**: Zero Gemini dependency for reliability
  - Smart trigger logic: activates only for descriptive/complex queries
  - **Zero-result AI suggestion pill**: "جرّب البحث الذكي ✨" when local search returns nothing
  
- **Voice Search**: Hands-free Arabic search powered by Web Speech API (`ar-EG`) with 🎤 button

### 4. Adaptive Disability Modes, Voice & AI (`التخصيص حسب الإعاقة والصوت والذكاء الاصطناعي`)
- **Visual Mode (`visual`)**:
  - **Microsoft Edge Neural TTS (`POST /api/v1/tts`)**: Zero-cloud-billing neural text-to-speech engine delivering lifelike Egyptian Arabic audio (`ar-EG-SalmaNeural`) cached in MongoDB `tts_cache` with a 30-day TTL index, with a seamless fallback to browser `speechSynthesis`.
  - **Arabic Phonetic & Diacritics Normalizer**: Expands metric units (`م` → `متر`, `سم` → `سنتيمتر`), applies targeted Tashkeel to Egyptian landmarks, and spaces brand names for natural pronunciation.
  - **Spoken Compass Guidance & Turn-by-Turn Handoff**: Calculates cardinal compass bearings (e.g., *"شمال شرق"*), walking travel times, and one-tap handoff to Google Maps walking or driving navigation.
  - **Companion Location Sharing**: One-tap native sharing (`navigator.share` or clipboard) with pre-formatted venue coordinates and accessibility notes.
- **Hearing Mode (`hearing`)**:
  - High-Clarity Visual Checklists with enlarged vector icons.
  - Badges for written communication support (`تواصل كتابي`), sign-language assistance, and clear visual signage (`لوحات إرشادية واضحة`).
  - Visual status banners and quick access to the Show-to-Driver card.
- **Wheelchair & Sensory Modes**:
  - Wheelchair mode elevates ramp slope status, accessible restrooms, and entrance step counts.
  - Sensory mode enforces vestibular-safe reduced motion (`reducedMotion="always"`) and flags quiet, low-sensory environments (`مكان هادئ`).
- **Google Gemini AI Accessibility Suite** (Server-Side `@google/genai`, zero client credential exposure):
  - **AI Vision Alt-Text & Inspector (`POST /api/v1/ai/inspect-photo`)**: Generates WCAG 1.1.1 compliant Arabic alt-text and inspects ramp slopes and door widths on uploaded venue photos.
  - **Adaptive Place Summary (`POST /api/v1/ai/summarize-place`)**: Generates a tailored 2-sentence Arabic summary synthesized specifically for the user's disability profile, cached in MongoDB for 24 hours.
  - **AI Moderation Assistant (`POST /api/v1/ai/moderate-report`)**: Analyzes community reports for contradictions between checklists, notes, and photos to assist moderators.
- **WCAG 2.2 AA/AAA Accessibility Core**:
  - Sticky 64px header with an accessible `role="switch"` quick settings popover.
  - High-Contrast Mode (`≥ 7:1` contrast ratio).
  - Dynamic Font Scaling (`100%`, `115%`, `130%`).
  - Bi-directional support with primary Arabic RTL (`dir="rtl"`) and English LTR (`dir="ltr"`).
  - Minimum `48×48px` touch targets across all interactive buttons and inputs.

### 4. Interactive Kids Mode (`وضع الأطفال`)
- **Child-Friendly Interface**: Extra-large `≥ 64×64px` touch targets, simplified accessible venue cards, and a vibrant, playful palette.
- **Custom Animated Guides**:
  - `TareeqWheelchairLoader`: Custom SVG loading animation with rotating spokes and gentle motion.
  - `TareeqMascot`: Animated guide offering encouragement and navigating tips.
- **Explorer Badges (`kids_badges`)**: Gamified achievement rewards celebrating kids discovering inclusive parks, playgrounds, and places.
- **Vestibular Safety**: Global Framer Motion `<MotionConfig reducedMotion="user">` preventing jarring animations.

### 5. Accounts, Parental QR Linking, Community & RBAC (`الحسابات والصلاحيات`)
- **Google OAuth & Guided Onboarding**: Seamless authentication with an onboarding flow that auto-activates Kids Mode for users under 13.
- **Parent-Child Family QR Linking**: Secure account pairing using a 3-day expiring QR code or 6-character pairing code (`family-qr.ts`), allowing guardians to oversee linked child accounts with one-click unlinking.
- **Community Field Reports**: Crowdsourced accessibility updates with photo uploads to Supabase Storage (`report-photos`) requiring descriptive Alt Text.
- **Role-Based Access Control (RBAC)**: Secure user levels (`user`, `moderator`, `admin`) enforced via Supabase PostGIS Row-Level Security (RLS) policies and Next.js server route guards.
- **Admin & Moderation Dashboard (`/admin`)**: Dedicated review queue with AI-assisted report analysis for approving or rejecting submissions.

---

## Tech Stack

| Layer | Technology | Description |
| :--- | :--- | :--- |
| **Framework & UI** | Next.js `15.5.29` (Turbopack, App Router) | React `19.1.0`, TypeScript `5`, Tailwind CSS `4` |
| **Motion & Icons** | Framer Motion `14.14.0`, Lucide React `1.82.0` | Accessible animations wrapped in `MotionConfig reducedMotion="user"`, zero raw emojis |
| **Maps** | Leaflet `1.9.4` + OpenStreetMap (Fallback), Google Maps API for directions | Zero-iframe interactive map with custom SVG markers; Google Maps for turn-by-turn directions only |
| **AI Engine** | `@google/genai` `3.6.1` (`gemini-2.5-flash`) | Server-side natural language search parsing, Vision Alt-Text, and adaptive summaries |
| **Neural TTS** | `msedge-tts` `2.1.1` (`ar-EG-SalmaNeural`) | Zero-cloud-cost Egyptian Arabic neural speech synthesis with MongoDB caching |
| **Auth & Spatial DB**| Supabase (`@supabase/supabase-js` `2.119.2`) | PostgreSQL `15` + PostGIS, Google OAuth, Storage (`report-photos`), RLS |
| **Cache & Audit Logs**| MongoDB Atlas (`mongodb` `7.9.1`) | Spatial `places_cache`, `tts_cache` (30-day TTL), `ai_summaries`, occupancy logs |
| **QR & Pairing** | `qrcode` `1.5.4`, `jsqr` `1.4.0` | Family account pairing via QR codes and 6-character shortcodes |
| **Validation** | Zod `4.6.7` | Strict runtime request and environment validation |
| **Testing** | Vitest `5.1.2`, Playwright `1.65.1`, `@axe-core/playwright` `4.14.1` | Comprehensive unit, E2E, mobile responsiveness, and WCAG 2.2 AA/AAA testing |
| **Deployment & CI** | Vercel, GitHub Actions CI | Automated CI/CD pipeline running linting, types, unit, and E2E suites |

---

## Project Structure

```text
tareeq/
├── .antigravity/                     # Project rules & WCAG accessibility guardrails
├── supabase/
│   └── migrations/                   # Ordered PostgreSQL + PostGIS migrations
│       ├── 001_init_postgis.sql
│       ├── 002_spatial_functions.sql
│       ├── 003_user_profile_fields.sql
│       ├── 004_rbac_and_profiles.sql
│       ├── 005_storage_and_parking_logs.sql
│       ├── 006_extended_preferences.sql
│       ├── 006_grants_repair.sql
│       ├── 007_category_feature_filters.sql
│       ├── 007_single_admin_email.sql
│       ├── 008_parking_filters.sql
│       ├── 008_remove_demo_seed.sql
│       ├── 009_disability_specific_attrs.sql
│       ├── 010_transit_stops.sql
│       ├── 011_transit_lines_schedules.sql
│       └── 012_transit_enhancements.sql
├── src/
│   ├── app/
│   │   ├── admin/                    # Moderator & Admin dashboard
│   │   ├── api/                      # 16 RESTful API endpoints
│   │   │   ├── health/route.ts
│   │   │   └── v1/
│   │   │       ├── admin/
│   │   │       │   ├── reports/[id]/route.ts
│   │   │       │   └── users/[id]/role/route.ts
│   │   │       ├── ai/
│   │   │       │   ├── inspect-photo/route.ts
│   │   │       │   ├── moderate-report/route.ts
│   │   │       │   ├── parse-search/route.ts
│   │   │       │   └── summarize-place/route.ts
│   │   │       ├── parking/
│   │   │       │   ├── [id]/occupancy/route.ts
│   │   │       │   └── available/route.ts
│   │   │       ├── places/nearby/route.ts
│   │   │       ├── profile/route.ts
│   │   │       ├── reports/
│   │   │       │   ├── route.ts
│   │   │       │   └── upload/route.ts
│   │   │       ├── transit/
│   │   │       │   ├── reports/route.ts
│   │   │       │   └── route/route.ts
│   │   │       └── tts/route.ts
│   │   ├── auth/callback/route.ts    # OAuth callback handler
│   │   ├── onboarding/page.tsx       # Accessibility & age onboarding flow
│   │   ├── profile/page.tsx          # Preferences, audio settings & family QR linking
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx                  # Main Split-Screen Map & Explorer
│   ├── components/
│   │   ├── kids/                     # KidsExplorer, TareeqMascot, KidsBadgeDrawer
│   │   ├── map/                      # LeafletFallbackMap (Zero-iframe OpenStreetMap)
│   │   ├── parking/                  # ParkingOccupancyControl
│   │   ├── places/                   # PlaceDetailDrawer, SuggestPlaceModal
│   │   ├── profile/                  # FamilyQrLinker UI
│   │   ├── reports/                  # ReportPlaceForm & AI photo analysis
│   │   ├── search/                   # SearchFilterBar, voice search, AI search controls
│   │   ├── transit/                  # AnimatedTripTimeline, transit-related UI
│   │   ├── transit-graph/            # TransitNetworkGraph, graph canvas, stop inspector
│   │   ├── ui/                       # TareeqLogo, TareeqWheelchairLoader
│   │   ├── AuthButton.tsx
│   │   ├── MapExplorer.tsx           # Split-screen orchestrator & view replacement
│   │   ├── Navbar.tsx                # Sticky navbar & quick accessibility popover
│   │   ├── Providers.tsx
│   │   └── [Deleted] AccessibilityToolbar.tsx, ModeSwitcher.tsx (merged into unified UI)
│   ├── context/
│   │   └── AccessibilityContext.tsx  # Global accessibility state provider
│   ├── hooks/
│   │   └── usePlaceSpeech.ts         # Edge Neural TTS + Web Speech narration hook
│   └── lib/
│       ├── arabic-speech-normalizer.ts # Phonetic diacritics & unit expander
│       ├── auth-guard.ts
│       ├── family-qr.ts
│       ├── favorites.ts
│       ├── gemini.ts                 # Server-only Google Gemini API client
│       ├── geo-directions.ts         # Compass bearings & navigation handoffs
│       ├── i18n.ts
│       ├── kids-badges.ts
│       ├── mongodb.ts                # Serverless MongoDB singleton
│       ├── places-cache.ts
│       ├── places-service.ts
│       ├── supabase.ts
│       └── validators.ts
├── tests/
│   ├── unit/                         # Vitest unit tests (AI, TTS, transit, etc.)
│   ├── e2e/                          # Playwright user flows
│   ├── accessibility.spec.ts         # axe-core WCAG 2.2 AA/AAA automated audits
│   ├── adaptive-experience.spec.ts   # Disability profile switching tests
│   ├── map-place-replacement.spec.ts # In-flow drawer replacement tests
│   ├── map-zindex.spec.ts            # Stacking context protection tests
│   ├── mobile-responsive.spec.ts     # 375×812 zero-overflow verification
│   ├── responsive-click-audit.spec.ts# Multi-device clickability audit
│   ├── search-filters.spec.ts        # Category, features & AI search tests
│   └── transit-drawer.spec.ts        # Public transit schedules & Show-to-Driver tests
└── package.json
```

---

## Performance Optimizations (Phase 2C)

Tareeq is optimized for fast load times and smooth interactions, especially on mobile devices:

### Bundle Optimization
- **Main page First Load JS**: 279 kB (optimized with tree-shaking and code splitting)
- **Shared chunks**: 168 kB (lucide-react and framer-motion optimized via `next.config.ts`)
- **Lazy-loaded heavy components**: `LeafletFallbackMap`, `PlaceDetailDrawer`, `KidsExplorer`, transit map (via `next/dynamic`)

### Rendering Performance
- **List virtualization**: Renders initial 20 cards, "+20 more" button for incremental loading
- **Memoized Leaflet markers**: Icon cache prevents re-creating L.divIcon on every render
- **Canvas rendering**: `preferCanvas: true` for 60fps map zoom/pan with 200+ markers
- **Reduced main-thread blocking**: Heavy operations debounced (search 250ms), markers memoized

### Font & Asset Optimization
- **Next.js Font Optimization**: `next/font/google` with `display: 'swap'` for zero render-blocking
- **Proper subsets**: `arabic` + `latin` only (no unused characters)
- **Image optimization**: All images use `next/image` with automatic WebP conversion

### Caching Strategy
- **Client-side**: 5-minute cache for API responses (`client-cache.ts`)
- **Server-side**: 
  - Places cache: 24 hours (MongoDB TTL)
  - TTS audio: 30 days (MongoDB)
  - AI summaries: 24 hours (MongoDB)
  - Transit network: 300s (CDN edge cache)

### Target Metrics (Phase 2C Goals)
| Metric | Target | Status |
|--------|--------|--------|
| **Performance Score** | 85-90+ | ⏳ Pending Lighthouse audit |
| **LCP** | < 2.5s | ⏳ Baseline: 4.4s |
| **TBT** | < 300ms | ⏳ Baseline: 1420ms |
| **TTI** | < 5s | ⏳ Baseline: 10.3s |
| **FCP** | < 1.8s | ✅ Current: 1.3s |
| **CLS** | < 0.1 | ✅ Current: 0.001 |

---

## Getting Started

### Prerequisites
- **Node.js** `20+` and `npm`
- **Supabase** project with PostGIS enabled and Google OAuth configured
- **MongoDB Atlas** cluster (for spatial cache, neural TTS audio, and AI summaries)
- **Google Cloud** project with **Maps JavaScript API** enabled
- **Google AI Studio** free API key for **Google Gemini API**

### 1. Clone & Install
```bash
git clone https://github.com/blalysryalsydmhmd739-collab/tareeq.git
cd tareeq
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` and populate the required keys:
```env
# Google Maps & Places
NEXT_PUBLIC_GOOGLE_MAPS_KEY=your_google_maps_key
GOOGLE_PLACES_SERVER_KEY=your_places_server_key

# Supabase (PostgreSQL + PostGIS)
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

# MongoDB Atlas (Caching, Neural TTS & Logs)
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/tareeq

# Google Gemini API (Free Tier via Google AI Studio — Server-Side Only)
GEMINI_API_KEY=your_gemini_api_key
```

### 3. Apply Supabase Migrations
Run the SQL migration scripts in `supabase/migrations/` in order (`001` through `022`) via the Supabase SQL Editor or Supabase CLI:
```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push --linked
```

**Critical**: For Phase 2 transit features to work, ensure `CONSOLIDATED_ALEXANDRIA_NETWORK_SIMPLE.sql` is applied to populate 77+ Alexandria transit stops and 20+ lines with official 2026 fares.

### 4. Run Locally & Test
```bash
# Start development server
npm run dev

# Run unit tests (Vitest)
npm test

# Run E2E & accessibility tests (Playwright + axe-core)
npm run test:e2e

# Production build
npm run build
```

---

## API Reference

The platform provides 16 RESTful endpoints supporting all spatial, transit, AI, and accessibility operations:

| Method | Route | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Service health check (Supabase & MongoDB status) |
| `GET` | `/api/v1/places/nearby` | Public | Spatial search for venues by `lat`, `lng`, `radius`, `status`, `category`, `features`, and `q` |
| `GET` | `/api/v1/parking/available` | Public | Search accessible parking by `onlyAvailable`, `coveredOnly`, `minHeightCm`, and `maxHubDistanceM` |
| `PATCH` | `/api/v1/parking/[id]/occupancy` | Authenticated | Update live accessible parking bay occupancy count |
| `GET` | `/api/v1/transit/route` | Public | Query accessible bus/tram routes, schedules, fares, waypoints, and last-departure alerts |
| `POST` | `/api/v1/transit/reports` | Authenticated | Submit crowdsourced transit stop ramp and vehicle low-floor reports |
| `POST` | `/api/v1/tts` | Public | Synthesize Egyptian Arabic audio via Microsoft Edge Neural TTS with MongoDB caching |
| `POST` | `/api/v1/ai/parse-search` | Public | Parse Arabic natural language search queries via Google Gemini structured JSON |
| `POST` | `/api/v1/ai/inspect-photo` | Authenticated | Analyze uploaded venue photos via Gemini Vision for Arabic Alt-Text and accessibility features |
| `POST` | `/api/v1/ai/summarize-place` | Public | Generate a 2-sentence Arabic accessibility summary tailored to user's disability need |
| `POST` | `/api/v1/ai/moderate-report` | Moderator / Admin | AI moderation assistant checking consistency between report notes, checklist, and photos |
| `POST` | `/api/v1/reports` | Authenticated | Submit a new venue accessibility field report |
| `POST` | `/api/v1/reports/upload` | Authenticated | Upload an accessibility photo with mandatory descriptive Alt-Text |
| `GET` / `PATCH` | `/api/v1/profile` | Authenticated | Read or update user profile, accessibility preferences, and family QR links |
| `PATCH` | `/api/v1/admin/reports/[id]` | Moderator / Admin | Approve or reject pending community field reports |
| `PATCH` | `/api/v1/admin/users/[id]/role` | Admin | Update a user's RBAC role (`user`, `moderator`, `admin`) |

---

## User Roles

| Role | Capabilities |
| :--- | :--- |
| `user` | Browse split-screen map & parking, query transit routes, submit reports & photos, use AI search & summaries, manage preferences, pair family QR |
| `moderator` | All `user` capabilities + access `/admin` dashboard, use AI report analysis, review, approve, and reject community reports |
| `admin` | All `moderator` capabilities + manage and assign user RBAC roles (`user`, `moderator`, `admin`) |

---

## Deployment & Support

- **Live Production**: [https://tareeq-rouge.vercel.app](https://tareeq-rouge.vercel.app) (automatically deployed from `main` on Vercel).
- **Architecture**: Next.js 15 App Router on Vercel + Supabase PostGIS + MongoDB Atlas.
- **Accessibility & Quality Gates**: Every commit and pull request is verified against strict TypeScript checks, Vitest unit suites, and Playwright + `@axe-core/playwright` E2E suites verifying zero WCAG 2.2 AA/AAA accessibility violations and zero mobile viewport clipping.

---

<div align="center">
  Built with accessibility first — <strong>طريق (Tareeq)</strong>
</div>
