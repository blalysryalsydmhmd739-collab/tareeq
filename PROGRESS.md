# طريق (Tareeq) — Project Progress

## 1. Current Phase / Week
- **UI/UX Redesign — Split-Screen Map-First Application (Airbnb Maps & Wheelmap Inspired)** (Completed — **MVP Launch Ready**)

## 2. Completed Tasks

### Weeks 1–6 (Foundation, APIs, Kids Mode, Auth/RBAC, Reporting, Live Parking, CI/CD)
- [x] Project rules (`.antigravity/rules.md`), Next.js 15 RTL shell, PostGIS migrations (`001`–`005`, `seed.sql`), MongoDB TTL cache, Google Places API (New) + fallback, Kids Mode (`وضع الأطفال`), Google OAuth (`/auth/callback`, `/onboarding`), `/profile`, `/admin` RBAC dashboard, field reporting (`ReportPlaceForm`, `/api/v1/reports/upload`), live parking occupancy (`ParkingOccupancyControl`, `/api/v1/parking/[id]/occupancy`), `/api/health`, GitHub Actions CI (`.github/workflows/ci.yml`), and `docs/DEPLOY_CHECKLIST.md`.

### Split-Screen Map-First UI/UX Redesign
- [x] Created sticky `64px` `src/components/Navbar.tsx` with **طريق** brand, nav links (`الخريطة`, `ملفي`, `الإدارة`), compact `48×48px` **إعدادات الوصول السريعة** popover button (containing 3 `role="switch"` toggles for **تباين عالٍ**, **تقليل الحركة**, **وضع الأطفال** with `Escape`/outside-click close and Supabase `/api/v1/profile` sync), and `<AuthButton />`.
- [x] Redesigned `src/components/SearchFilterBar.tsx` into a slim horizontal toolbar with pill search input + embedded **بحث صوتي** mic button, scrollable filter pills (`h-11 min-h-[44px] inline-flex items-center justify-center leading-none`), centered custom-chevron city selector, and **موقعي** button (removed `ارتفاع المركبة` from UI while keeping backend `vehicleHeight` support).
- [x] Rebuilt `src/components/MapExplorer.tsx` into a full-height (`100dvh - 128px`) split-screen layout (`400px` scrollable RTL list + `100%` height/width Google Map with custom color-coded SVG pins, floating legend pill, Slide-Over Place Detail & Report Drawer, and mobile floating toggle button).
- [x] Updated `src/app/page.tsx` to render `<Navbar />` + `<MapExplorer />` in a `100dvh` flex shell.

## 3. Pending / Next Immediate Step
- [ ] Follow `docs/DEPLOY_CHECKLIST.md` to deploy **طريق (Tareeq)** to Vercel, configure MongoDB Atlas Network Access & password rotation, and set Supabase/Google OAuth production URLs.

## 4. Known Issues / Manual Actions Required
- **Database migrations**: Run `supabase/migrations/001` through `005` and `supabase/seed.sql` in Supabase **SQL Editor**.
- **Google OAuth & Deployment**: Complete `docs/AUTH_SETUP.md` and `docs/DEPLOY_CHECKLIST.md`.

## 5. Last Verified Build & Test Status
- `npm run lint`: **Passed** (0 errors, 0 warnings).
- `npx tsc --noEmit`: **Passed** (0 TypeScript errors).
- `npx vitest run`: **Passed** (7 test files, 31/31 tests passed).
- `npm run build`: **Passed** (`next build --turbopack` compiled all 15 routes).
- `npx playwright test`: **Note** — `npm run dev` is running on port 3000; stop the dev server before running `npx playwright test` against `config.webServer`.
