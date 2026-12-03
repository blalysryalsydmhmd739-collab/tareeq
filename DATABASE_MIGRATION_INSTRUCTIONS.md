# Database Migration Instructions — Phase 2 Final Step

## Overview
This document provides step-by-step instructions to apply the consolidated Alexandria transit network migration to your live Supabase database.

**Migration File**: `supabase/migrations/CONSOLIDATED_ALEXANDRIA_NETWORK_SIMPLE.sql`  
**Estimated Time**: 5 minutes  
**Prerequisites**: Access to Supabase Dashboard with SQL Editor permissions

---

## Why This Migration Is Critical

Without this migration:
- ❌ Transit Stops Layer will show **0 stops** (feature non-functional)
- ❌ `/transit-map` will display **empty canvas** with no network
- ❌ Transit route API will return **no results**
- ❌ 2026 official Alexandria fares will be **missing or incorrect**

After migration:
- ✅ **77+ Alexandria transit stops** across all corridors
- ✅ **20+ transit lines** with exact 2026 official fares (4.00–15.00 EGP)
- ✅ Transit Stops Layer toggle fully functional
- ✅ `/transit-map` renders complete 3-corridor schematic
- ✅ All Phase 2B features operational

---

## Step-by-Step Instructions

### Step 1: Access Supabase SQL Editor
1. Go to: https://supabase.com/dashboard
2. Select your project: `kmnbdcdkbxmtveugajbz`
3. Click **SQL Editor** in the left sidebar
4. Click **+ New query** button (top right)

### Step 2: Open Migration File
1. In your code editor (VS Code, etc.), open:
   ```
   supabase/migrations/CONSOLIDATED_ALEXANDRIA_NETWORK_SIMPLE.sql
   ```
2. Select all contents: `Ctrl+A` (Windows/Linux) or `Cmd+A` (Mac)
3. Copy: `Ctrl+C` / `Cmd+C`

### Step 3: Paste & Execute
1. Return to Supabase SQL Editor in your browser
2. Paste the copied SQL: `Ctrl+V` / `Cmd+V`
3. Review the SQL (optional — it's idempotent and safe to re-run)
4. Click **RUN** button (bottom right, green button)
5. Wait for execution (typically 5-15 seconds)

### Step 4: Verify Success
You should see a success message: `Success. No rows returned` or similar.

Now run these verification queries one at a time:

#### Query 1: Count Transit Stops
```sql
SELECT COUNT(*) FROM transit_stops;
```
**Expected**: `77` or more

#### Query 2: Count Transit Lines
```sql
SELECT COUNT(*) FROM transit_lines;
```
**Expected**: `37` or more (includes both fallback lines + new consolidated lines)

#### Query 3: Verify 2026 Official Fares
```sql
SELECT route_number, estimated_fare_egp, mode
FROM transit_lines
WHERE route_number IN ('المنشية ↔ البيطاش', 'المنشية ↔ الهانوفيل', 'ترام 1', 'ترام المدينة 1')
ORDER BY route_number;
```
**Expected**:
- `المنشية ↔ البيطاش`: 8.50 EGP
- `المنشية ↔ الهانوفيل`: 9.50 EGP
- `ترام 1`: 5.00 EGP
- `ترام المدينة 1`: 4.00 EGP

#### Query 4: Verify Coastal Corridor Stops
```sql
SELECT name_ar, stop_type, 
       ST_Y(location::geometry) as lat,
       ST_X(location::geometry) as lng
FROM transit_stops
WHERE name_ar IN ('المنشية', 'محطة الرمل', 'سبورتنج', 'ستانلي', 'أبوقير')
ORDER BY name_ar;
```
**Expected**: 5 rows with valid coordinates (lat ~31.18-31.31, lng ~29.88-30.06)

### Step 5: Test on Production
1. Wait 1-2 minutes for Vercel to auto-deploy (or trigger manual deploy)
2. Visit: https://tareeq-rouge.vercel.app
3. Click **"محطات المواصلات"** (Transit Stops) toggle button
4. Verify transit stop markers appear on the map
5. Navigate to: https://tareeq-rouge.vercel.app/transit-map
6. Verify the full Alexandria network renders with 3 corridors

---

## Troubleshooting

### Issue: "relation 'transit_stops' does not exist"
**Cause**: Earlier migrations (001-005) haven't been applied yet.  
**Solution**: 
1. Run migrations in order starting from `001_initial_schema.sql`
2. Apply all migrations up to `021_full_alexandria_network.sql`
3. Then apply `CONSOLIDATED_ALEXANDRIA_NETWORK_SIMPLE.sql`

### Issue: "duplicate key value violates unique constraint"
**Cause**: Migration was already partially applied.  
**Solution**: This is safe — the migration is idempotent. The SQL uses `WHERE NOT EXISTS` clauses to prevent duplicates. Simply verify counts in Step 4.

### Issue: Some stops show offshore/in Mediterranean
**Cause**: Coordinate validation may need adjustment.  
**Solution**: 
1. Check if any stops have `lat > 31.35` (too far north into sea)
2. Run coordinate validation query:
   ```sql
   SELECT name_ar, ST_Y(location::geometry) as lat, ST_X(location::geometry) as lng
   FROM transit_stops
   WHERE ST_Y(location::geometry) > 31.35
   ORDER BY ST_Y(location::geometry) DESC;
   ```
3. If results appear, manually update coordinates based on `021_full_alexandria_network.sql` values

### Issue: Transit Stops Layer toggle shows "0 stops"
**Possible Causes**:
1. Migration not applied → Apply migration
2. API endpoint error → Check browser console for `/api/v1/transit/network` errors
3. Vercel not redeployed → Trigger manual deploy or wait for auto-deploy
4. RLS policy blocking anonymous access → Verify Supabase RLS allows `SELECT` on `transit_stops` for `anon` role

**Debug Steps**:
```bash
# Test API endpoint directly
curl https://tareeq-rouge.vercel.app/api/v1/transit/network | jq '.stops | length'
# Should return: 77 or more
```

### Issue: `/transit-map` shows empty canvas
**Possible Causes**: Same as above, plus:
- GraphQL/RPC `find_nearby_transit_stops` not returning results
- Frontend graph-layout logic filtering out all stops

**Debug Steps**:
1. Open browser DevTools → Network tab
2. Navigate to `/transit-map`
3. Find request to `/api/v1/transit/network`
4. Check response JSON — `stops` array should have 77+ items
5. If empty, check Supabase logs for RPC errors

---

## Rollback (If Needed)

If you need to undo this migration:

```sql
-- Remove consolidated stops (keeps original seeded stops)
DELETE FROM transit_stops
WHERE name_ar IN (
  'الهانوفيل', 'البيطاش', 'المكس', 'بحري', 'الأنفوشي',
  'سبورتنج', 'ستانلي', 'جليم', 'سان ستيفانو', 'ميامي',
  'الورديان', 'القباري', 'مينا البصل', 'كرموز',
  'الإبراهيمية', 'مصطفى كامل', 'بولكلي', 'فلمنج', 'باكوس',
  'شدس', 'جناكليس', 'لوران', 'السيوف', 'العصافرة',
  'العامرية', 'الكيلو 21', 'الدخيلة', 'وادي القمر',
  'غيط العنب', 'راغب', 'محرم بك', 'الموقف الجديد',
  'النزهة', 'العوايد', 'الساعة', 'أبو سليمان', 'طوسون',
  'خالد بن الوليد', 'الملاحة', '15 مايو'
);

-- Remove consolidated lines
DELETE FROM transit_lines
WHERE route_number LIKE '%↔%';

-- Verify counts
SELECT COUNT(*) FROM transit_stops; -- Should be back to original count
SELECT COUNT(*) FROM transit_lines; -- Should be back to original count
```

---

## Post-Migration Checklist

After successful migration, complete these tasks:

- [ ] **Verify counts**: 77+ stops, 37+ lines
- [ ] **Test Transit Stops Layer**: Toggle shows/hides markers on main map
- [ ] **Test `/transit-map`**: Full 3-corridor network renders
- [ ] **Test search**: Search for "محطة الرمل" on transit map auto-zooms to station
- [ ] **Test fares**: Hover over transit lines shows 2026 official fares
- [ ] **Run E2E tests**: `npx playwright test tests/e2e/phase2.spec.ts`
- [ ] **Update PROGRESS.md**: Mark migration as "Applied ✅"
- [ ] **Update EXPERT_AUDIT_REPORT.md**: Add Phase 2 completion notes

---

## Support & Contact

If you encounter issues:
1. Check Supabase logs: Dashboard → Logs → Postgres Logs
2. Check Vercel logs: Dashboard → Deployments → [Latest] → Logs
3. Review `PHASE_2C_PERFORMANCE_AUDIT.md` for troubleshooting steps
4. Create GitHub issue with error logs and verification query results

---

**Migration Status**: ⏳ Pending Application  
**Last Updated**: Phase 2C/2D completion session  
**Migration File**: `CONSOLIDATED_ALEXANDRIA_NETWORK_SIMPLE.sql` (427 lines)

