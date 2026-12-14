# Migration 026 Deployment Guide

## ✅ Sprint 3 Complete - Ready for Production Deployment

All code changes have been committed and pushed to `origin main`. The migration file is ready for deployment.

## Deployment Options

### Option 1: Supabase Dashboard (Recommended - Easiest)

1. Go to Supabase SQL Editor:
   https://supabase.com/dashboard/project/kmnbdcdkbxmtveugajbz/sql/new

2. Open the migration file locally:
   `supabase/migrations/026_seed_alexandria_tier2_tier3_stops.sql`

3. Copy the entire SQL content

4. Paste into the Supabase SQL Editor

5. Click **"Run"** to execute

6. Verify success by running this query:
   ```sql
   SELECT name_ar, tier, parent_hub_id IS NOT NULL as has_parent
   FROM transit_stops 
   WHERE name_ar IN ('مصطفى كامل', 'الأزاريطة', 'العوايد', 'ونجت', 'السرايا', 'لوران')
   ORDER BY tier, name_ar;
   ```

   Expected: 6 rows with tiers 2 & 3, all with parents

### Option 2: Supabase CLI (If Docker/Podman Available)

```bash
# Install Docker Desktop first if not installed
# Then run:
supabase db push --remote
```

Note: Requires Docker or Podman to be running.

### Option 3: psql Direct Connection

If you have PostgreSQL client installed:

```bash
psql "postgresql://postgres:[YOUR_DB_PASSWORD]@db.kmnbdcdkbxmtveugajbz.supabase.co:5432/postgres" \
  -f supabase/migrations/026_seed_alexandria_tier2_tier3_stops.sql
```

## What This Migration Does

✅ Seeds 32 new Tier 2 & Tier 3 Alexandria stops  
✅ Establishes **بحري ↔ الشاطبي** Corniche connection  
✅ Connects **العوايد** via ميني باص 12 and ميكروباص 2  
✅ Updates line waypoints for complete coverage  
✅ Assigns parent_hub_id to all Tier 3 feeders  
✅ Zero orphaned stops guarantee  

## Verification After Deployment

Run these queries in Supabase SQL Editor:

### 1. Check new stops are seeded
```sql
SELECT COUNT(*) as tier3_count 
FROM transit_stops 
WHERE tier = 3;
```
Expected: At least 20 stops

### 2. Verify بحري ↔ الشاطبي connection
```sql
SELECT route_number, waypoints_ar 
FROM transit_lines 
WHERE 'بحري' = ANY(waypoints_ar) 
  AND 'الشاطبي' = ANY(waypoints_ar);
```
Expected: At least 2 lines (أتوبيس 15, مشروع كورنيش)

### 3. Verify العوايد connectivity
```sql
SELECT route_number, mode, waypoints_ar 
FROM transit_lines 
WHERE 'العوايد' = ANY(waypoints_ar);
```
Expected: At least 2 lines (ميني باص 12, ميكروباص 2)

### 4. Check zero orphans
```sql
SELECT name_ar, tier, parent_hub_id 
FROM transit_stops 
WHERE tier = 3 AND parent_hub_id IS NULL;
```
Expected: 0 rows

## Post-Deployment Steps

1. ✅ Verify migration in production
2. ✅ Test /transit-map page loads correctly
3. ✅ Confirm semantic zoom works (Tier 1/2/3 visibility)
4. ✅ Test route planning between new stops
5. ✅ Verify geographic ordering (coastal above inland)

## Troubleshooting

If migration fails with "already exists" errors:
- The migration may have been partially applied
- Use `supabase migration repair` to mark it as applied
- Or run only the failing sections manually

If stops are missing:
- Check the `normalize_transit_stop_name()` function exists
- Verify line waypoints match stop names exactly

## Current Project Status

- **Supabase Project**: Tareeq (kmnbdcdkbxmtveugajbz)
- **Environment**: Production
- **Migration Status**: Ready to deploy (026)
- **Last Deployed**: Migration 025 ✅
- **Next Migration**: 20261203040815_consolidated_alexandria_network_simple.sql

## Support

If issues occur during deployment, check:
- Supabase Dashboard → Logs
- Database → Reports for query errors
- Settings → API for connection status
