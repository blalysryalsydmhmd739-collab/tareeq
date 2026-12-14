# Coastal Coordinates Audit Tools

Tools for auditing and verifying that transit stops and places are on land (not in the Mediterranean Sea) along Alexandria's coastline.

## Quick Verification

**Fastest way to check coastal coordinates:**

```bash
node scripts/quick-coastal-verify.mjs
```

**Expected output:**
```
✅ SUCCESS: All checked stops are on land!
Results: 14 on land, 0 offshore
```

**What it checks:**
- 14 known coastal transit stops from Qaitbay to Abu Qir
- Uses piecewise-linear Alexandria coastline model
- Exit code 0 = all on land, Exit code 1 = offshore detected

---

## Comprehensive Audit

**Full database + migration file audit:**

```bash
npx tsx scripts/audit-coastal-coordinates.ts
```

**What it does:**
- Queries live Supabase database via RPC
- Scans all migration files for ST_MakePoint
- Checks both `transit_stops` and `places` tables
- Generates detailed report with distances

**Output:**
- Lists all offshore coordinates found
- Shows distance north of coastline in meters
- Suggests corrected coordinates

---

## Check Specific Stops

**Verify specific coastal stops:**

```bash
node scripts/check-coastal-stops.mjs
```

**What it checks:**
- Predefined list of 11 coastal stops
- Shows current vs. coastline latitude
- Flags offshore with distance in km
- Suggests fixed coordinates

---

## Windows PowerShell Audit

**For Windows users:**

```powershell
.\scripts\audit-migrations.ps1
```

**What it does:**
- Scans all SQL migration files
- Finds ST_MakePoint coordinates
- Checks if in Alexandria coastal area
- Identifies offshore coordinates

---

## Generate HTML Report

**Visual report with map links:**

```bash
node scripts/generate-coastal-report.mjs
```

**Output:**
- Creates `coastal-report.html` in project root
- Color-coded stops (on land / offshore / fixed)
- Google Maps links for each stop
- Statistics and summary

**View:** Open `coastal-report.html` in browser

---

## npm Scripts

Added to `package.json`:

```json
{
  "scripts": {
    "audit:coastal": "node scripts/check-coastal-stops.mjs"
  }
}
```

**Usage:**
```bash
npm run audit:coastal
```

---

## Coastline Model

Alexandria Corniche coastline approximation (piecewise linear):

```
Point 1: (29.880, 31.198) - Qaitbay area
Point 2: (29.915, 31.215) - Anfoushi
Point 3: (29.965, 31.245) - Shatby/Stanley
Point 4: (30.010, 31.275) - Eastern direction
```

**Offshore detection:**
- If `latitude > coastline_lat + 0.001` → IN WATER
- Tolerance: 1m (~111m) for GPS precision

**Implementation:** `src/lib/geo-bounds.ts`

---

## Files

| Script | Purpose | Speed | Output |
|--------|---------|-------|--------|
| `quick-coastal-verify.mjs` | Fast verification | ⚡ Instant | Pass/Fail |
| `check-coastal-stops.mjs` | Known stops check | ⚡ Fast | Table |
| `audit-coastal-coordinates.ts` | Full audit | 🐢 Slow | Detailed |
| `audit-migrations.ps1` | Migration files only | ⚡ Fast | List |
| `generate-coastal-report.mjs` | HTML report | ⚡ Fast | Visual |

---

## Integration with CI/CD

**Add to GitHub Actions:**

```yaml
- name: Verify coastal coordinates
  run: node scripts/quick-coastal-verify.mjs
```

**Add to pre-push hook:**

```bash
#!/bin/sh
node scripts/quick-coastal-verify.mjs || exit 1
```

---

## Database Protection

**Existing migrations:**
- **014**: `fix_sea_coords_and_local_transit.sql` - Moves offshore coords inland
- **015**: `cleanup_offshore_and_osm_sync.sql` - Deletes remaining offshore records

**Client-side validation:**
- `src/lib/geo-bounds.ts` - `isOffshoreAlexandria()` function
- Used by OSM import scripts to filter offshore data

**Future enhancement:**
- Add CHECK constraint to database
- Create `validate_coordinate()` RPC function

---

## Troubleshooting

**If offshore coordinates detected:**

1. **Identify stop:**
   ```bash
   node scripts/quick-coastal-verify.mjs
   ```

2. **Check database:**
   ```sql
   SELECT name_ar, 
          ST_Y(location::geometry) as lat,
          ST_X(location::geometry) as lng
   FROM transit_stops
   WHERE name_ar = 'STOP_NAME';
   ```

3. **Fix coordinate:**
   ```sql
   UPDATE transit_stops
   SET location = ST_SetSRID(ST_MakePoint(lng, fixed_lat), 4326)::geography
   WHERE name_ar = 'STOP_NAME';
   ```

4. **Re-verify:**
   ```bash
   node scripts/quick-coastal-verify.mjs
   ```

---

## Visual Verification

**Production visual check:**

See `VISUAL_VERIFICATION_GUIDE.md` for step-by-step instructions.

**Key locations to check:**
- Qaitbay/Anfoushi: `31.200, 29.870`
- Shatby Corniche: `31.208, 29.908`
- Abu Qir: `31.307, 30.064`

**URLs:**
- Transit Map: https://tareeq-rouge.vercel.app/transit-map
- Explore Map: https://tareeq-rouge.vercel.app/explore

---

## Test Suite

**Automated tests:**

```bash
npx playwright test offshore-coordinates
```

**What it tests:**
- Zero transit stops in sea (via RPC)
- Zero places in sea (via RPC)
- validate_coordinate() RPC function
- Previously offshore stops now on land

---

## Maintenance

**Run audit monthly:**
1. Check after any database migration
2. Verify after OSM data imports
3. Test after user-submitted stops approved

**Update coastline model if needed:**
- Edit `COASTLINE` array in scripts
- Update `ALEX_COASTLINE_POINTS` in `src/lib/geo-bounds.ts`
- Re-run audits to verify

---

**Last Updated**: 2025-01-22  
**Status**: ✅ All 14 coastal stops verified on land  
**Next Check**: After next migration or OSM import
