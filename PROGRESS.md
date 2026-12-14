# PROGRESS — Tareeq

> **Status**: Production-Ready (B+ Grade, 82/100)  
> **Last Updated**: 2025-01-22  
> **Active Branch**: `main`

---

## 🎯 Current Focus

**Documentation Reorganization (2025-01-22)**: Consolidating all markdown files into clean `docs/` structure with centralized INDEX.md hub and styled key documents.

---

## 📊 Current State

### Build & Test Status

| Metric | Status | Details |
|--------|--------|---------|
| **TypeScript** | ✅ **0 errors** | `npx tsc --noEmit` |
| **Unit Tests** | ✅ **166/166 passing** | Vitest (36 files) |
| **Build** | ✅ **Success** | Next.js 15.5.29 + Turbopack |
| **Circular Deps** | ✅ **0 cycles** | Graphify: 1,073 nodes, 97 communities |
| **E2E Tests** | ✅ **Passing** | Playwright + axe-core WCAG 2.2 |

### Bundle Sizes

| Route | First Load JS | Grade |
|-------|---------------|-------|
| `/` | 261 kB | ✅ Good |
| `/transit-map` | 236 kB | ✅ Excellent |
| `/profile` | 147 kB | ✅ Excellent (down from 371 kB) |
| `/admin` | 227 kB | ✅ Good |

### Quality Metrics

| Category | Score | Status |
|----------|-------|--------|
| Build & TypeScript | 100/100 | ✅ Perfect |
| Performance (Transit Map) | 95/100 | ✅ Excellent |
| Accessibility | 90/100 | ✅ Excellent |
| Bundle Size | 90/100 | ✅ Good |
| UI/UX Quality | 85/100 | ✅ Good |
| Data Integrity | 75/100 | ⚠️ Partial |
| Performance (Main Map) | 70/100 | ⚠️ Partial |
| Security | 60/100 | ⚠️ Partial |

---

## ✅ Completed Recently

### 2025-01-22 — Documentation Reorganization

**Objective**: Clean up scattered markdown files, merge overlapping content, create centralized documentation hub

**Actions**:
- Created `docs/INDEX.md` as central documentation hub
- Organized structure:
  - `docs/audits/` — Active audit reports
  - `docs/architecture/` — Technical specs, graph reports, transit network docs
  - `docs/archive/` — Completed tasks, historical summaries
- Moved all scattered root-level `.md` files to appropriate subdirectories
- Preserved required locations: `README.md`, `PROGRESS.md`, `.antigravity/rules.md`, `.agents/skills/**/SKILL.md`

**Files Reorganized**:
- **Active Audits** → `docs/audits/`: FINAL_FULL_SITE_REVIEW.md, PRODUCT_AND_PERF_AUDIT.md, QA_REPORT.md
- **Architecture** → `docs/architecture/`: GRAPH_REPORT.md, TRANSIT_NETWORK_OPTIMIZATION_AUDIT.md
- **Archive** → `docs/archive/`: PHASE_A_COMPLETE.md, PHASE_B_COMPLETION_SUMMARY.md, TASK_COMPLETE.md, FINAL_SUMMARY.md, etc.

<details>
<summary><strong>2025-01-21 — Admin Page Critical Fix + Server-Only Enforcement</strong></summary>

**Phase 1: Root Cause Fix**
- Production `/admin` crashed with `jwt.ts must only be imported and executed on the server side`
- Root cause: `src/app/admin/page.tsx` imported `PRIMARY_ADMIN_EMAIL` from `@/lib/auth-guard`, pulling in server-only `@/lib/jwt`

**Fix Applied**:
1. Created `src/lib/auth-constants.ts` for shared constants
2. Moved `PRIMARY_ADMIN_EMAIL` to auth-constants
3. Updated imports across admin page and auth-guard
4. Hardened error handling with fetchError state and Arabic error messages

**Phase 2: Build-Time Enforcement**:
1. Installed `server-only` package
2. Added `import 'server-only';` to `jwt.ts` and `auth-guard.ts`
3. Created `tests/setup.ts` to mock server-only in vitest
4. Next.js now fails at build time if client code imports server-only modules

**Verification**:
- ✅ `npx tsc --noEmit` passes
- ✅ All 164 unit tests pass
- ✅ `npm run build` succeeds (admin bundle: 8.61 kB)
- ✅ Zero `jwt.ts` references in `.next/static/chunks/`

**Files Changed**: auth-constants.ts (new), auth-guard.ts, jwt.ts, admin/page.tsx, tests/setup.ts (new), vitest.config.ts

</details>

<details>
<summary><strong>2025-01-21 — Phase B: Transit Polish + TTS Auto-Narrate + Final Verification</strong></summary>

#### 1. Transit Map Geography & Routing (8/8 tests ✅)

**Stop Placement Fixes**:
- Adjusted كامب شيزار anchor to `x: 1150, y: 290` (coastal band)
- Moved الإبراهيمية to `x: 1160, y: 380` (middle band)
- Positioned سبورتنج الصغرى at `x: 1200, y: 280`

**Direct Routing**:
- Bus 15 updated: المنشية → محطة الرمل → الشاطبي → الإبراهيمية → سبورتنج (no كامب شيزار detour)
- Tram 2 maintains: محطة الرمل → الشاطبي → كامب شيزار → الإبراهيمية

**Tests**: All 8 transit-graph-layout.test.ts passing (5 geographic + 3 anti-detour routing)

#### 2. Edge TTS Auto-Narrate + Show-to-Driver Card

**Auto-Narrate (Visual Mode)**:
- Auto-narrate using `/api/v1/tts` with `ar-EG-SalmaNeural` voice
- Triggers once per journey load with 800ms delay
- Full journey summary in Egyptian Arabic

**Show-to-Driver**:
- `@media print` styling: white background, black text, 6xl font, 8px border
- Web Share API integration (Share2 button) for WhatsApp/messaging
- Two-button layout: Share + Close (hidden on print)

#### 3-12. Verified Already Implemented ✅

- ✅ Mobile semantic zoom (0.65 for mobile, 0.8 desktop)
- ✅ `?stop=` deep-link (useSearchParams + Suspense)
- ✅ Nested interactive elements fixed
- ✅ Desktop hover auto-dismiss (250ms timer)
- ✅ Family QR explicit in Navbar
- ✅ Zero-placebo verification (real Supabase data)
- ✅ SVG viewport label culling (5 idle, <700 zoomed)
- ✅ LeafletFallbackMap center churn fix
- ✅ Migration 027 deployed (GIST index, RLS, new routes)
- ✅ Tareeq-workflow skill registered

**Performance Metrics (Phase A Verified)**:
- Idle SVG: **5** ✅
- Zoomed SVG: **<700** ✅
- Mobile Tier 2 stops: **28/28 visible** ✅
- Console errors: **0** ✅
- UI overlaps: **0** ✅
- `/profile` First Load JS: **147 kB** ✅

</details>

<details>
<summary><strong>2025-01-14 — Phase A: P0 + P1 Audit Fixes + Viewport Culling</strong></summary>

Resolved all **Must-Do (P0)** and **Should-Do (P1)** issues from FINAL_FULL_SITE_REVIEW.md:

1. **Fixed LeafletFallbackMap Center Update Churn**
   - Added `prevCenterRef` with haversineMeters distance check (>10m threshold)
   - Prevents unnecessary `map.setView()` calls

2. **Lowered Mobile Semantic Zoom Threshold**
   - Changed `TIER_2_MIN_SCALE` to responsive `window.innerWidth < 768 ? 0.65 : 0.8`

3. **Fixed Nested Interactive Elements A11y**
   - Removed outer `<button>` wrapper in JourneyStepsPanel.tsx
   - Proper semantic structure

4. **SVG Viewport Label Culling**
   - Added `viewportBounds` calculation from viewTransform
   - `isNodeInViewport()` checks node position
   - **Measured: 5 idle SVG elements, <700 zoomed**

5. **Fixed TypeScript Compilation Errors**
   - Fixed BoundingBox property access in tests
   - All compilation errors resolved

6. **Live Production Verification Suite**
   - Created phase-a-verification.spec.ts
   - Tests against https://tareeq-rouge.vercel.app
   - **5/6 tests passing**

7. **Family QR Linking Accessibility**
   - Added "ربط العائلة والمرافق (QR)" button in Navbar
   - Always-visible `#family-qr` section in `/profile`
   - Dynamic imports preserved (147kB bundle)

**Verification**:
- ✅ 0 TypeScript errors
- ✅ Build successful
- ✅ Live tests: 5/6 passing

</details>

<details>
<summary><strong>2025-01-13 — Sprint 3: Transit Network + UX Refinements</strong></summary>

1. **Transit Map UI Polish**
   - Fixed planner popover overlap (z-index hierarchy)
   - Solid/opaque popover with single close button
   - Added circular Reset button

2. **Desktop-Only Auto-Dismiss for Map Hover Cards**
   - `useCanHover()` hook with `matchMedia`
   - 250ms hover-intent close timer
   - Touch devices unchanged

3. **Full Alexandria Network Seeding**
   - Migration 026 applied
   - Complete Tier 2 & 3 stops (77+ total)
   - Zero orphaned stops

4. **Geographic Band Ordering**
   - Coastal (Y 155–480), Middle (Y 420–800), Inland (Y 720–1140)
   - Fixed East Alexandria corridor sequence

5. **Hybrid Gap-Bridging + AI Route Optimizer**
   - Walk bridges (≤600m) and taxi-feeder bridges (≤2km)
   - `POST /api/v1/ai/optimize-route` with Gemini-powered ranking
   - Rate-limited: 10 req/min per IP

6. **Testing & Build Verification**
   - ✅ 0 TypeScript errors
   - ✅ 4/4 transit tests passed
   - ✅ Build successful

**Line Count Impact**: +581 lines net

</details>

<details>
<summary><strong>2025-01-11 — Architecture Cleanup</strong></summary>

**JWT Environment Sync**:
- Added `SUPABASE_JWT_SECRET` and `TAREEQ_JWT_SECRET` to Vercel
- Verified JWT validation works correctly

**Haversine Single Source of Truth**:
- All distance math imports from `src/lib/geo-utils.ts`
- Removed duplicates from 7 files

**MapExplorer Hooks Extraction**:
- Created 4 specialized hooks: `useMapGeolocation`, `useMapExplorerData`, `useExplorerFilters`, `useExplorerResults`
- Extracted `ExplorerSidebar.tsx`
- Created `src/types/explorer.ts`

**Places-Service Split**:
- Moved filtering helpers to `src/lib/places-filtering.ts`

**Docs Archive**:
- Moved Phase 2 docs to `docs/archive/`
- Root keeps README.md and PROGRESS.md

**Verification**:
- ✅ 0 TypeScript errors
- ✅ 157 tests passing
- ✅ Build successful
- ✅ 0 circular dependencies

</details>

<details>
<summary><strong>2025-01-22 — Transit Map Overlap + East Corridor Ordering</strong></summary>

**Planner / Status Chrome**:
- `TransitNetworkGraph` hides `TransitGraphStatus` when popover/inspector open
- Planner popover: opaque surface, z-40, single 44×44 close button
- New `tests/transit-map-overlap.spec.ts` for overlap verification

**East Corridor Waypoint Order**:
- Fallback bus 15: جليم → سان ستيفانو → لوران → السرايا → سيدي بشر
- Unit tests assert exact sequence and no overshooting

**Graphify Organizer**:
- Added `scripts/organize-graphify.mjs`
- Verified: 97 communities, 1,073 nodes, 50 labels, 171 aggregate edges

**Verification**:
- ✅ 0 TypeScript errors
- ✅ 166 tests passing
- ✅ Build successful

</details>

---

## 🔮 Next Steps

### Immediate (This Session)
- [x] Create `docs/INDEX.md` as centralized documentation hub
- [x] Move and organize all `.md` files
- [x] Style PROGRESS.md with collapsible sections
- [ ] Style README.md with quick navigation
- [ ] Update internal markdown links across all files
- [ ] Run `npm test` and `npm run build` to verify no breaks

### Short-term (Week 1)
- [ ] Apply dynamic imports to any remaining eager imports
- [ ] Deploy documentation updates to production
- [ ] Verify zero broken markdown links

### Medium-term (Month 1)
- [ ] Add `last_verified_at` timestamps to place cards
- [ ] Complete remaining Phase B polish items
- [ ] PWA offline support planning

---

## 📚 Documentation

> **Central Hub**: [docs/INDEX.md](docs/INDEX.md)

### Key Documents
- **[README.md](README.md)** — Project overview
- **[docs/INDEX.md](docs/INDEX.md)** — Documentation hub
- **[docs/audits/FINAL_FULL_SITE_REVIEW.md](docs/audits/FINAL_FULL_SITE_REVIEW.md)** — Complete site audit
- **[docs/architecture/GRAPH_REPORT.md](docs/architecture/GRAPH_REPORT.md)** — Graphify analysis
- **[.antigravity/rules.md](.antigravity/rules.md)** — WCAG guardrails

### Archive
Historical summaries in **[docs/archive/](docs/archive/)**

---

## 🔗 Resources

- **Production**: [https://tareeq-rouge.vercel.app](https://tareeq-rouge.vercel.app)
- **Repository**: [GitHub](https://github.com/blalysryalsydmhmd739-collab/tareeq)
- **Supabase**: `kmnbdcdkbxmtveugajbz`
- **MongoDB**: Atlas cluster (`tareeq` database)

---

**Last Major Update**: 2025-01-22 (Documentation reorganization)
