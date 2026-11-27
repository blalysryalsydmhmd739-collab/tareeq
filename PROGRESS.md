# طريق (Tareeq) — Project Progress

> **Mandatory:** read this file first at the start of every session, and update it before finishing.

## 1. Current Phase / Week
- **Week 6.1 — Post-MVP Hardening & Production Deployment** (code complete, deployment blocked on account-level actions).

## 2. Completed Tasks

### Weeks 1–6 (Foundation, APIs, Kids Mode, Auth/RBAC, Reporting, Live Parking, CI/CD)
- [x] Project rules (`.antigravity/rules.md`), Next.js 15 RTL shell, PostGIS migrations (`001`–`005`, `seed.sql`), MongoDB TTL cache, Google Places API (New) + free fallback, Kids Mode (`وضع الأطفال`), Google OAuth (`/auth/callback`, `/onboarding`), `/profile`, `/admin` RBAC dashboard, field reporting (`ReportPlaceForm`, `/api/v1/reports/upload`), live parking occupancy (`ParkingOccupancyControl`, `/api/v1/parking/[id]/occupancy`), `/api/health`, GitHub Actions CI (`.github/workflows/ci.yml`), and `docs/DEPLOY_CHECKLIST.md`.

### Split-Screen Map-First UI/UX Redesign
- [x] `src/components/Navbar.tsx` — sticky `64px` bar, brand + nav links, compact **إعدادات الوصول السريعة** popover (`48×48px`, `aria-expanded`, `aria-haspopup="dialog"`, Escape/outside-click close) with the 3 `role="switch"` toggles, plus `<AuthButton />`.
- [x] `src/components/SearchFilterBar.tsx` — slim toolbar: pill search + **بحث صوتي**, filter pills (`h-11 min-h-[44px] inline-flex items-center justify-center leading-none`), centered city `<select>` with custom chevron, **موقعي**; vehicle-height UI removed (backend `vehicleHeight` param kept).
- [x] `src/components/MapExplorer.tsx` — full-height (`100dvh - 128px`) split screen, `400px` RTL list + `100%` map, custom SVG pins, legend pill, slide-over detail drawer, mobile floating toggle.
- [x] `src/app/page.tsx` — `100dvh` shell with `<Navbar />` + `<MapExplorer />`.

### Week 6.1 Hardening (this session)
- [x] Fixed ESLint warning in `src/components/MapExplorer.tsx` (`setVehicleHeightCm` unused after removing the height UI).
- [x] Fixed a real WCAG 1.4.3 defect found by axe: **"التفاصيل والتقييم ←"** link and parking icon used `emerald-800` / `blue-700` on the black high-contrast background (2.75:1). Now `text-yellow-300` under `high_contrast`.
- [x] Created `tests/helpers/accessibility-settings.ts` (open popover, toggle a switch, close with Escape).
- [x] Updated all E2E specs to the new popover UI and drawer flow: `tests/e2e/home.spec.ts`, `tests/accessibility.spec.ts`, `tests/kids-mode.spec.ts`, `tests/reports-and-parking.spec.ts`, `tests/e2e-full-flow.spec.ts`.
- [x] Created `supabase/migrations/006_grants_repair.sql` — grants `USAGE`/`SELECT`/`INSERT`/`UPDATE`/`EXECUTE` to `anon`, `authenticated`, `service_role` (fixes `permission denied for table places` / `parking_lots`), plus default privileges and `notify pgrst, 'reload schema'`.
- [x] Hardened `src/lib/mongodb.ts` — the cached `globalThis` promise is cleared on connect failure so a later invocation can reconnect (no permanently poisoned cache).
- [x] Updated `docs/DEPLOY_CHECKLIST.md` with mandatory migration order (`001`→`006` + `seed.sql`) and post-deploy verification.

## 3. Pending / Next Immediate Step
- [ ] **Apply `supabase/migrations/006_grants_repair.sql`** in Supabase SQL Editor (requires dashboard login — see Known Issues).
- [ ] Verify with the anon key that `GET /rest/v1/places?select=id&limit=1` returns `200` and rows.
- [ ] Replace the dead `MONGODB_URI` with a working Atlas cluster (or run without it — the app degrades gracefully).
- [ ] Regenerate `SUPABASE_SERVICE_ROLE_KEY` (current value returns `401`).
- [ ] Finish Vercel identity verification, add env vars, deploy.
- [ ] Supabase `Authentication > URL Configuration` → live Vercel URL; restrict `NEXT_PUBLIC_GOOGLE_MAPS_KEY`.
- **Next session starts at:** the Supabase SQL Editor step above.

## 4. Known Issues / Manual Actions Required
- **Supabase privileges (blocking real data):** tables exist but PostgREST roles have no GRANTs. Run `006_grants_repair.sql`. Current symptom: `permission denied for table places` (`code 42501`) and `permission denied for table parking_lots`. Until fixed the UI silently shows built-in demo data.
- **MongoDB Atlas (blocking cache/logs):** `_mongodb._tcp.cluster0.ehznvmv.mongodb.net` does **not resolve** (`NXDOMAIN`) — the cluster was deleted or the hostname is wrong. Cache and `report_details` / `parking_occupancy_logs` writes are skipped gracefully.
- **`SUPABASE_SERVICE_ROLE_KEY` invalid:** `sb_secret_…` (41 chars) returns `401 Unauthorized` on PostgREST. Regenerate from Supabase > Project Settings > API and update `.env.local` + Vercel.
- **`GOOGLE_PLACES_SERVER_KEY` is empty:** intentional — app runs in free Supabase fallback mode. Optional for production.
- **Vercel:** project imported but deployment stopped at *Verify Your Identity* (6-digit email code to `blalysryalsydmhmd739@gmail.com`). Env vars are not set in Vercel yet.
- **Security:** the MongoDB password was pasted in chat; rotate it before launch. `.env.local` is gitignored and must stay out of git.
- **Supabase auth URLs:** Site URL / Redirect URLs still point to localhost.

## 5. Last Verified Build & Test Status
- `npm run lint`: **Passed** (0 errors, 0 warnings).
- `npx tsc --noEmit`: **Passed** (0 TypeScript errors).
- `npx vitest run`: **Passed** (7 files, 31/31 tests).
- `npm run build`: **Passed** (`next build --turbopack`, 15 routes).
- `npx playwright test`: **Passed** (13/13 tests, incl. axe WCAG 2.2 AA/AAA in standard / high_contrast / kids, keyboard-only flows, report dialog, parking controls).
- Backend probe: Supabase REST `places` → `401 permission denied` (see Known Issues); MongoDB SRV → `NXDOMAIN`.
