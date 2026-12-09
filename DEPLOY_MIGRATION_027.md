# Deploy Migration 027: Transit Optimization

## Status: Ready to Deploy ✅

Migration 027 has been committed and is ready for manual deployment to Supabase production.

## What's in Migration 027

### Performance Optimization
- **Spatial GIST Index**: `idx_transit_stops_location_gist` on `location` column for 10-100x faster radius queries
- **RPC LIMIT Parameter**: Updated `find_nearby_transit_stops` to accept `p_limit` (default 100) to prevent unbounded queries
- **Query Plan Analysis**: `ANALYZE` commands for optimal query planner statistics

### Security Hardening
- **RLS Policies**: Proper `WITH CHECK` on INSERT to prevent user_id spoofing
- **No Anonymous Writes**: Only authenticated users can submit transit_stop_reports
- **Admin Moderation**: Separate policies for users (own reports) vs admins (all reports)

### Data Completeness
- **Egypt-Wide Bounds**: Replace Alexandria-only constraint with Egypt-wide (lat 22-31.6, lng 25-35) for Cairo expansion
- **Missing Routes**: 701 (الأنفوشي—العوايد), 711 (ونجت—العوايد), المحمودية, برج العرب, كينج مريوط
- **Mode Fix**: Abu Qir corrected from 'tram' to 'bus'

### New Transit Stops
- المحمودية (bus, tier 2, rural west)
- برج العرب (bus, tier 2, airport connector)
- كينج مريوط (train, tier 2, west Alexandria)

### New Transit Lines
- خط 701: الأنفوشي—العوايد (8 stops, 12min frequency, 10 EGP)
- خط 711: ونجت—العوايد (6 stops, 10min frequency, 8 EGP)
- مطار برج العرب—محطة مصر (8 stops, 60min frequency, 25 EGP)
- المحمودية—محطة مصر (7 stops, 45min frequency, 20 EGP)

## Why Manual Deployment?

`supabase db push` tries to re-apply all 32 historical migrations (001-027), causing policy conflicts. Migration 027 is **idempotent** and safe to run directly in SQL Editor.

## Deployment Steps

### Option A: Supabase SQL Editor (Recommended)

1. **Open Supabase Dashboard**
   - Go to https://supabase.com/dashboard/project/kmnbdcdkbxmtveugajbz
   - Navigate to **SQL Editor**

2. **Create New Query**
   - Click **+ New Query**
   - Name it: "Migration 027: Transit Optimization"

3. **Copy Migration SQL**
   - Open `supabase/migrations/027_transit_optimization_and_routes.sql`
   - Copy entire contents (all 253 lines)
   - Paste into SQL Editor

4. **Run Migration**
   - Click **Run** (or Ctrl+Enter)
   - Wait for success confirmation (~5-10 seconds)

5. **Verify Results**
   ```sql
   -- Check spatial index
   SELECT indexname, tablename 
   FROM pg_indexes 
   WHERE indexname = 'idx_transit_stops_location_gist';

   -- Check new routes
   SELECT route_number, line_name_ar 
   FROM transit_lines 
   WHERE route_number IN ('701', '711');

   -- Check RLS policies
   SELECT policyname, cmd, roles 
   FROM pg_policies 
   WHERE tablename = 'transit_stop_reports';
   ```

### Option B: Supabase CLI (If Migration History is Clean)

```powershell
# Reset local migrations to match remote (destructive!)
supabase db reset --remote --yes

# Then push migration 027
supabase db push --remote --yes
```

⚠️ **Warning**: This will drop and recreate the entire database. Only use in development or if you have full backups.

## Post-Deployment Verification

### 1. API Performance Test
```bash
curl "https://kmnbdcdkbxmtveugajbz.supabase.co/rest/v1/rpc/find_nearby_transit_stops" \
  -H "apikey: YOUR_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "p_lat": 31.2,
    "p_lng": 29.92,
    "p_radius_m": 50000,
    "p_wheelchair_only": false,
    "p_limit": 100
  }'
```

**Expected**: Returns exactly 100 stops in <200ms (down from 500ms+)

### 2. Check New Routes in UI
- Visit https://tareeq-rouge.vercel.app/transit-map
- Search for "المحمودية" - should appear as tier-2 stop
- Plan route from "الأنفوشي" to "العوايد" - should show route 701 as option

### 3. RLS Security Test
```bash
# Try to insert report without auth (should fail)
curl -X POST "https://kmnbdcdkbxmtveugajbz.supabase.co/rest/v1/transit_stop_reports" \
  -H "apikey: YOUR_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{"stop_id": "...", "report_type": "test", "description": "test"}'
```

**Expected**: 403 Forbidden (anonymous users cannot insert)

## Rollback Plan

If migration 027 causes issues, rollback with:

```sql
-- Drop spatial index
DROP INDEX IF EXISTS public.idx_transit_stops_location_gist;

-- Restore Alexandria-only bounds
ALTER TABLE public.transit_stops DROP CONSTRAINT IF EXISTS stops_in_egypt;
ALTER TABLE public.transit_stops ADD CONSTRAINT stops_in_alexandria CHECK (
  ST_Y(location::geometry) BETWEEN 30.8 AND 31.6
  AND ST_X(location::geometry) BETWEEN 29.5 AND 30.3
);

-- Restore old RPC (without p_limit)
CREATE OR REPLACE FUNCTION public.find_nearby_transit_stops(
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION,
  p_radius_m INTEGER,
  p_wheelchair_only BOOLEAN
) RETURNS TABLE (...) AS $$ ... $$;

-- Delete new routes
DELETE FROM public.transit_lines WHERE route_number IN ('701', '711');
DELETE FROM public.transit_stops WHERE name_ar IN ('المحمودية', 'برج العرب', 'كينج مريوط');
```

## Related Changes Already Deployed

✅ Frontend code (committed af24bea):
- journey-bridge.ts: Grid-based spatial bucketing for bridge generation
- useTransitNetwork: Memoize bridgeEdges (compute once per load, not per query)
- API cache: LRU cache on AI optimizer (100 entries, 5min TTL, in-flight deduplication)
- API limits: network endpoint uses LIMIT 100, stale-while-revalidate reduced to 600s

## Next Steps After Migration 027

**Part 2: React Optimization** (Target: <400 SVG elements at idle)
- [ ] Update semantic-zoom.ts: Fix BAND_Y_RANGES overlaps, mobile TIER_2_MIN_SCALE=0.65
- [ ] Viewport-cull labels in TransitGraphNodeLayer
- [ ] Collapse wheelchair rings into +N badges
- [ ] Add willChange: 'transform' to canvas <g>
- [ ] React.memo on node/edge layers

**Part 3: Accessibility** (WCAG 2.1 AA)
- [ ] Edge TTS auto-narration in JourneyStepsPanel
- [ ] Show-to-Driver modal with @media print
- [ ] Mobile touch gestures (double-tap zoom, long-press)

**Part 4: Testing & Monitoring**
- [ ] Update tests for new routes
- [ ] Run audit-transit-performance.spec.ts
- [ ] Measure bundle size impact
- [ ] Monitor Vercel Analytics for LCP/FID/CLS

## Timeline

- **Migration 027 Deploy**: 10 minutes (manual SQL Editor)
- **Part 2 React Optimization**: 2-3 hours
- **Part 3 Accessibility**: 3-4 hours
- **Part 4 Testing**: 1-2 hours

**Total remaining**: ~8 hours for complete optimization plan

## Questions?

Check TRANSIT_NETWORK_OPTIMIZATION_AUDIT.md for full technical analysis and audit findings.
