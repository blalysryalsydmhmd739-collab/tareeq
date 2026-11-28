<div align="center">

# Tareeq (طريق)

**An inclusive, WCAG 2.2 AA/AAA accessible web platform helping People of Determination and children discover fully accessible places, partially accessible venues, and available accessible parking.**

[![Next.js 15](https://img.shields.io/badge/Next.js-15.5-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19.1-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Framer Motion](https://img.shields.io/badge/Framer_Motion-14-0055FF?style=for-the-badge&logo=framer&logoColor=white)](https://www.framer.com/motion/)
[![Supabase PostGIS](https://img.shields.io/badge/Supabase-PostGIS-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![MongoDB Atlas](https://img.shields.io/badge/MongoDB-Atlas-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Google Maps API](https://img.shields.io/badge/Google_Maps-API-4285F4?style=for-the-badge&logo=google-maps&logoColor=white)](https://developers.google.com/maps)
[![Playwright + axe-core](https://img.shields.io/badge/Playwright_+_axe--core-E2E-2EAD33?style=for-the-badge&logo=playwright&logoColor=white)](https://playwright.dev/)
[![Deployed on Vercel](https://img.shields.io/badge/Deployed_on-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://tareeq-rouge.vercel.app)

</div>

---

## Key Features

### For People of Determination & Visitors
- **Three-Tier Venue Classification**: Clear accessibility status for every venue — **Accessible** (`مجهز بالكامل`), **Partially Accessible** (`شبه مجهز`), and **Not Accessible** (`غير مجهز`).
- **Dedicated Accessible Parking & Garage Finder**: Real-time estimated available spots, covered/shaded bay filtering, wheelchair-lift van height clearance (`≥ 220 cm`), and proximity to main venue entrances (`≤ 150 m`).
- **Synchronized Split-Screen Explorer**: Interactive Google Map paired with a keyboard-navigable semantic list, skip-link navigation, and `aria-live="polite"` result announcements.
- **Arabic Voice Search & Auto Voice Readout**: Hands-free Arabic (`ar-EG`) speech recognition search and automatic text-to-speech (`speechSynthesis`) venue readouts.
- **WCAG 2.2 AA/AAA Accessibility Controls**: High-Contrast Mode (`≥ 7:1`), dynamic font scaling, minimum `48×48px` touch targets, and `prefers-reduced-motion` support.

### For Children (Kids Mode)
- **Child-Friendly Interface**: Extra-large `≥ 64×64px` touch targets, simplified cards, and playful visual hierarchy.
- **Custom Animated Guides**: `TareeqWheelchairLoader` and `TareeqMascot` guide characters wrapped in vestibular-safe `<MotionConfig reducedMotion="user">`.
- **Explorer Badges (`kids_badges`)**: Gamified achievement badges encouraging children to explore inclusive places.

### For Parents & Guardians
- **QR & 6-Character Code Linking**: Secure parent-child account linking with 3-day expiring invite codes (`family-qr.ts`).
- **Guardian Oversight**: View linked child accounts and unlink at any time from `/profile`.

### For Moderators & Admins
- **Role-Based Moderation Queue (`/admin`)**: Review, approve, or reject community accessibility field reports.
- **User Role Management**: Promote or manage user roles (`user`, `moderator`, `admin`) via protected API routes.

### Platform-Wide
- **Google OAuth & Onboarding**: Seamless sign-in with Google OAuth and guided `/onboarding` accessibility preference setup.
- **Bilingual RTL/LTR Support**: Native Arabic (`dir="rtl"`) primary experience with English (`dir="ltr"`) support.
- **Accessible Photo Uploads**: Community report photo uploads requiring descriptive Alt Text for screen readers.
- **Mobile-First Responsive Design**: Zero horizontal overflow across `360px–430px` viewports with a sleek single-row desktop / 2-row mobile toolbar.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework & UI** | Next.js `15.5.29` (App Router, Turbopack), React `19.1.0`, TypeScript `5`, Tailwind CSS `4` |
| **Motion & Icons** | Framer Motion `14.14.0` (`MotionConfig reducedMotion="user"`), Lucide React `1.82.0` |
| **Maps & Places** | `@vis.gl/react-google-maps` `1.10.2`, Google Places API (New) |
| **Auth & Spatial DB** | Supabase (`@supabase/supabase-js` `2.119.2`) — PostgreSQL + PostGIS, Google OAuth, Storage |
| **Cache & Logs** | MongoDB Atlas (`mongodb` `7.9.1`) — Spatial `places_cache` with TTL & audit logs |
| **Validation** | Zod `4.6.7` |
| **Testing** | Vitest `5.1.2`, Playwright `1.65.1`, `@axe-core/playwright` `4.14.1` |
| **Deployment & CI** | Vercel (`https://tareeq-rouge.vercel.app`), GitHub Actions CI |

---

## Project Structure

```text
tareeq/
├── .antigravity/                 # Project rules & accessibility guardrails
├── supabase/
│   └── migrations/               # Ordered PostgreSQL + PostGIS migrations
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
│       └── 008_remove_demo_seed.sql
├── src/
│   ├── app/
│   │   ├── admin/                # Moderator & Admin dashboard
│   │   ├── api/                  # REST API routes (health & v1 endpoints)
│   │   ├── auth/                 # OAuth callback handler
│   │   ├── onboarding/           # Accessibility & role onboarding flow
│   │   ├── profile/              # User profile, preferences & family QR linking
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx              # Main Split-Screen Map & Explorer
│   ├── components/
│   │   ├── kids/                 # KidsExplorer, TareeqMascot, badges
│   │   ├── parking/              # Parking occupancy controls
│   │   ├── places/               # PlaceDetailDrawer, SuggestPlaceModal
│   │   ├── profile/              # Profile settings & family QR linking UI
│   │   ├── reports/              # ReportPlaceForm & accessible photo upload
│   │   ├── ui/                   # TareeqWheelchairLoader & shared UI
│   │   ├── AccessibilityToolbar.tsx
│   │   ├── AuthButton.tsx
│   │   ├── MapExplorer.tsx
│   │   ├── ModeSwitcher.tsx
│   │   ├── Navbar.tsx
│   │   ├── Providers.tsx
│   │   └── SearchFilterBar.tsx
│   ├── context/
│   │   └── AccessibilityContext.tsx
│   └── lib/
│       ├── auth-guard.ts
│       ├── family-qr.ts
│       ├── favorites.ts
│       ├── i18n.ts
│       ├── kids-badges.ts
│       ├── places-cache.ts
│       ├── places-service.ts
│       ├── supabase.ts
│       └── validators.ts
├── tests/
│   ├── unit/                     # Vitest unit & API route tests
│   ├── e2e/                      # Playwright E2E flows
│   ├── helpers/
│   ├── accessibility.spec.ts     # axe-core WCAG 2.2 AA/AAA audits
│   ├── mobile-responsive.spec.ts # 375x812 zero-overflow checks
│   └── search-filters.spec.ts    # End-to-end filter & query param checks
└── package.json
```

---

## Getting Started

### Prerequisites
- **Node.js** `20+` and `npm`
- **Supabase** project with PostGIS enabled and Google OAuth configured
- **MongoDB Atlas** cluster (for spatial caching)
- **Google Cloud** project with **Maps JavaScript API** and **Places API (New)** enabled

### 1. Clone & Install
```bash
git clone https://github.com/blalysryalsydmhmd739-collab/tareeq.git
cd tareeq
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` and fill in your credentials:
```env
# Google Maps & Places
NEXT_PUBLIC_GOOGLE_MAPS_KEY=
GOOGLE_PLACES_SERVER_KEY=

# Supabase (PostgreSQL + PostGIS)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# MongoDB Atlas
MONGODB_URI=

# Google Gemini API (AI Studio Free Tier)
GEMINI_API_KEY=
```

### 3. Apply Supabase Migrations
Run the SQL files in `supabase/migrations/` in order (`001_init_postgis.sql` through `008_parking_filters.sql` / `008_remove_demo_seed.sql`) via the Supabase SQL Editor or Supabase CLI:
```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push --linked
```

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

| Method | Route | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Service health check |
| `GET` | `/api/v1/places/nearby` | Public | Search nearby places with `lat`, `lng`, `radius`, `status`, `category`, `features`, and `q` |
| `GET` | `/api/v1/parking/available` | Public | Find accessible parking with `onlyAvailable`, `coveredOnly`, `minHeightCm`, and `maxHubDistanceM` |
| `PATCH` | `/api/v1/parking/[id]/occupancy` | Authenticated | Update live accessible parking spot occupancy |
| `POST` | `/api/v1/reports` | Authenticated | Submit a new accessibility field report |
| `POST` | `/api/v1/reports/upload` | Authenticated | Upload an accessibility photo with mandatory Alt Text |
| `GET` / `PATCH` | `/api/v1/profile` | Authenticated | Read or update user profile, accessibility preferences, and family QR links |
| `PATCH` | `/api/v1/admin/reports/[id]` | Moderator / Admin | Approve or reject pending community reports |
| `PATCH` | `/api/v1/admin/users/[id]/role` | Admin | Update a user's RBAC role |

---

## User Roles

| Role | Capabilities |
| :--- | :--- |
| `user` | Browse map & parking, submit reports & photos, manage accessibility preferences, link family QR |
| `moderator` | All `user` capabilities + review, approve, and reject reports in `/admin` |
| `admin` | All `moderator` capabilities + manage user roles via `/admin` |

---

## Deployment & Support

- **Live Production**: [https://tareeq-rouge.vercel.app](https://tareeq-rouge.vercel.app) (auto-deployed from `main` on Vercel).
- **Architecture**: Vercel (Next.js App Router) + Supabase (PostGIS & Auth) + MongoDB Atlas (TTL spatial cache).
- **Quality Gates**: Every release is verified with `npm run build`, Vitest unit tests, and Playwright + `@axe-core/playwright` accessibility & mobile responsiveness suites.

---

<div align="center">
  Built with accessibility first — <strong>طريق (Tareeq)</strong>
</div>
