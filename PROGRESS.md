# PROGRESS — Tareeq

> Session log. Historical Phase 2 documents now live in `docs/archive/`.
> Keep this file short: current state, verification, and next steps only.

## Current Focus

Architecture cleanup (2026-12-09): remove duplicated utilities, slim `MapExplorer`, split the places data layer, and refresh the Graphify knowledge graph.

## Completed This Session

- **JWT environment sync**: added `SUPABASE_JWT_SECRET` and `TAREEQ_JWT_SECRET` to Vercel Production & Preview, redeployed production, and verified `/api/health` plus `/api/v1/family/links` accept locally signed HS256 Supabase/scoped tokens and reject tampered tokens.
- **Haversine single source of truth**: all distance math now imports `haversineMeters` from `src/lib/geo-utils.ts`. Removed local copies from:
  - `src/lib/places-service.ts`
  - `src/components/MapExplorer.tsx` (moved into `useMapExplorerData`)
  - `src/hooks/useLiveTripTracker.ts`
  - `src/app/api/v1/transit/route/route.ts`
  - `scripts/import-osm-transit.ts`
  - `src/lib/geo-directions.ts`
  - `src/components/places/PlaceDetailDrawer.tsx`
- **MapExplorer hooks extraction**:
  - `src/hooks/useMapGeolocation.ts` — center/fetch center/user location/geolocation bootstrap.
  - `src/hooks/useMapExplorerData.ts` — nearby places + parking fetching and background search; local filter changes no longer refetch.
  - `src/hooks/useExplorerFilters.ts` — local filter state.
  - `src/hooks/useExplorerResults.ts` — pure filtering/visible-list derivation.
  - `src/components/map/ExplorerSidebar.tsx` — extracted search/filter/list panel.
  - `src/types/explorer.ts` — shared `ExplorerPlace`, `ExplorerParking`, `ExplorerFilter`, `CityKey` types.
- **places-service split**: pure classification/filtering helpers moved to `src/lib/places-filtering.ts`; `places-service.ts` now only handles Google Places, Supabase fallback, caching, and community-report merging.
- **Drawer map**: confirmed `PlaceDetailDrawer` has no second Leaflet map (only the coordinate preview + “عرض على الخريطة الرئيسية”); inline distance math replaced with `haversineMeters`.
- **Docs archive**: moved `PROGRESS.md`, `PHASE_2_*`, `QUICK_START_PHASE_2.md`, `DATABASE_MIGRATION_*`, `PHASE_2C_PERFORMANCE_AUDIT.md`, and `EXPERT_AUDIT_REPORT.md` to `docs/archive/`. Root keeps `README.md` and `PRODUCT_AND_PERF_AUDIT.md`.

## Verification

- `npx tsc --noEmit` — ✅ 0 errors
- `npm test` — ✅ 36 files / 157 tests passed
- `npm run build` — ✅ compiled successfully (35 routes)
- Circular dependencies — ✅ 0 import cycles (Graphify: 1073 nodes, 2630 edges, 97 communities)

## Next Steps

1. Rebuild Graphify with `docs/archive/**` and `*.d.ts` excluded.
2. Apply community labels and regenerate `graph.json`, `GRAPH_REPORT.md`, `graph.html`.
3. Confirm 0 import cycles, commit, and push to `origin main`.

## Remaining Files > 350 Lines

- `src/components/places/PlaceDetailDrawer.tsx` — 1413
- `src/app/api/v1/transit/route/route.ts` — 754
- `src/app/profile/page.tsx` — 700
- `src/components/SearchFilterBar.tsx` — 502
- `src/components/transit-graph/TransitNetworkGraph.tsx` — 431
- `src/components/profile/FamilyQrLinker.tsx` — 417
- `src/components/Navbar.tsx` — 410
- `src/components/reports/ReportPlaceForm.tsx` — 395
- `src/components/transit-graph/JourneyPlannerSidebar.tsx` — 378
- `src/components/ui/LiquidSegmentedControl.tsx` — 376
- `src/lib/ai-prompts.ts` — 370
- `src/components/MapExplorer.tsx` — 365
- `src/app/admin/page.tsx` — 352

> `MapExplorer.tsx` is down from 811 lines; `places-service.ts` is 305 (was 453). The map panel, sidebar, and mobile toggle were extracted into `src/components/map/`.
