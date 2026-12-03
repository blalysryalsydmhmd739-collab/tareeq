# Phase 2 Verification Script
# Run this to check implementation status

Write-Host "═══════════════════════════════════════════════════════════" -ForegroundColor Cyan
Write-Host "          Phase 2 Implementation Verification" -ForegroundColor Cyan
Write-Host "═══════════════════════════════════════════════════════════" -ForegroundColor Cyan
Write-Host ""

$root = "c:\Users\lenovo\Desktop\Tareeq"
Set-Location $root

# Phase 2A: Hybrid Arabic Search
Write-Host "Phase 2A: Hybrid Arabic Search" -ForegroundColor Yellow
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor DarkGray

$phase2a_files = @(
    "src\app\api\v1\ai\search\route.ts",
    "src\app\api\v1\ai\parse-search\route.ts",
    "src\lib\arabic-search.ts",
    "src\components\SearchFilterBar.tsx"
)

$phase2a_pass = 0
foreach ($file in $phase2a_files) {
    if (Test-Path $file) {
        Write-Host "  ✅ $file" -ForegroundColor Green
        $phase2a_pass++
    } else {
        Write-Host "  ❌ $file (missing)" -ForegroundColor Red
    }
}

# Check for key functions
$arabicSearch = Get-Content "src\lib\arabic-search.ts" -Raw
if ($arabicSearch -match "scoreArabicMatch" -and $arabicSearch -match "shouldTriggerAiSearch") {
    Write-Host "  ✅ Tier 1 + Tier 2 logic implemented" -ForegroundColor Green
    $phase2a_pass++
}

$searchBar = Get-Content "src\components\SearchFilterBar.tsx" -Raw
if ($searchBar -match "handleAiSearch" -and $searchBar -match "Sparkles") {
    Write-Host "  ✅ AI search UI integrated" -ForegroundColor Green
    $phase2a_pass++
}

$phase2a_pct = [math]::Round(($phase2a_pass / 6) * 100)
Write-Host "  Status: $phase2a_pass/6 checks passed ($phase2a_pct percent)" -ForegroundColor $(if ($phase2a_pct -eq 100) { "Green" } else { "Yellow" })
Write-Host ""

# Phase 2B: Transit Integration
Write-Host "Phase 2B: Transit Stops Layer" -ForegroundColor Yellow
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor DarkGray

$phase2b_files = @(
    "src\components\map\TransitStopsLayer.tsx",
    "src\components\map\LeafletFallbackMap.tsx",
    "src\components\MapExplorer.tsx",
    "src\components\SearchFilterBar.tsx"
)

$phase2b_pass = 0
foreach ($file in $phase2b_files) {
    if (Test-Path $file) {
        Write-Host "  ✅ $file" -ForegroundColor Green
        $phase2b_pass++
    } else {
        Write-Host "  ❌ $file (missing)" -ForegroundColor Red
    }
}

$leaflet = Get-Content "src\components\map\LeafletFallbackMap.tsx" -Raw
if ($leaflet -match "import.*TransitStopsLayer" -and $leaflet -match "<TransitStopsLayer") {
    Write-Host "  ✅ TransitStopsLayer rendered in LeafletFallbackMap" -ForegroundColor Green
    $phase2b_pass++
}

$explorer = Get-Content "src\components\MapExplorer.tsx" -Raw
if ($explorer -match "showTransitStops" -and $explorer -match "setShowTransitStops") {
    Write-Host "  ✅ Transit toggle state managed in MapExplorer" -ForegroundColor Green
    $phase2b_pass++
}

$phase2b_pct = [math]::Round(($phase2b_pass / 6) * 100)
Write-Host "  Status: $phase2b_pass/6 checks passed ($phase2b_pct percent)" -ForegroundColor $(if ($phase2b_pct -eq 100) { "Green" } else { "Yellow" })
Write-Host ""

# Phase 2C: Performance
Write-Host "Phase 2C: Performance Optimizations" -ForegroundColor Yellow
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor DarkGray

Write-Host "  ⏳ Virtualization: Status unknown (needs code inspection)" -ForegroundColor Yellow
Write-Host "  ⏳ Memoization: Status unknown (needs code inspection)" -ForegroundColor Yellow
Write-Host "  ⏳ D3 throttle: Status unknown (needs code inspection)" -ForegroundColor Yellow
Write-Host "  ⏳ Kids code-split: Status unknown (needs dynamic import check)" -ForegroundColor Yellow
Write-Host "  ❌ Lighthouse audit: Not run yet" -ForegroundColor Red
Write-Host "  Status: Performance audit pending" -ForegroundColor Yellow
Write-Host ""

# Phase 2D: Verification
Write-Host "Phase 2D: Testing and Documentation" -ForegroundColor Yellow
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor DarkGray

$phase2d_pass = 0
if (Test-Path "tests\e2e\phase2.spec.ts") {
    Write-Host "  ✅ E2E tests exist" -ForegroundColor Green
    $phase2d_pass++
} else {
    Write-Host "  ❌ tests\e2e\phase2.spec.ts (not created)" -ForegroundColor Red
}

if (Test-Path "PHASE_2_STATUS_REPORT.md") {
    Write-Host "  ✅ PHASE_2_STATUS_REPORT.md" -ForegroundColor Green
    $phase2d_pass++
}

if (Test-Path "QUICK_START_PHASE_2.md") {
    Write-Host "  ✅ QUICK_START_PHASE_2.md" -ForegroundColor Green
    $phase2d_pass++
}

Write-Host "  Status: $phase2d_pass/3 documentation files ready" -ForegroundColor $(if ($phase2d_pass -ge 2) { "Green" } else { "Yellow" })
Write-Host ""

# Overall Summary
Write-Host "═══════════════════════════════════════════════════════════" -ForegroundColor Cyan
Write-Host "                     Summary" -ForegroundColor Cyan
Write-Host "═══════════════════════════════════════════════════════════" -ForegroundColor Cyan
Write-Host ""

$total_pass = $phase2a_pass + $phase2b_pass + $phase2d_pass
$total_checks = 6 + 6 + 3
$total_pct = [math]::Round(($total_pass / $total_checks) * 100)

Write-Host "Phase 2A (Hybrid Search):    $phase2a_pct percent complete" -ForegroundColor $(if ($phase2a_pct -eq 100) { "Green" } elseif ($phase2a_pct -ge 75) { "Yellow" } else { "Red" })
Write-Host "Phase 2B (Transit Layer):    $phase2b_pct percent complete" -ForegroundColor $(if ($phase2b_pct -eq 100) { "Green" } elseif ($phase2b_pct -ge 75) { "Yellow" } else { "Red" })
Write-Host "Phase 2C (Performance):      Pending audit" -ForegroundColor Yellow
Write-Host "Phase 2D (Testing/Docs):     $([math]::Round(($phase2d_pass / 3) * 100)) percent complete" -ForegroundColor Yellow
Write-Host ""
Write-Host "Overall: $total_pass/$total_checks checks passed ($total_pct percent)" -ForegroundColor $(if ($total_pct -ge 80) { "Green" } elseif ($total_pct -ge 60) { "Yellow" } else { "Red" })
Write-Host ""

# Next Steps
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor DarkGray
Write-Host "Next Steps:" -ForegroundColor Cyan
Write-Host ""

if (-not (Test-Path "supabase\migrations\CONSOLIDATED_ALEXANDRIA_NETWORK_SIMPLE.sql")) {
    Write-Host "  ❌ BLOCKING: Database migration script missing" -ForegroundColor Red
} else {
    Write-Host "  STEP 1: Apply database migration (5 min)" -ForegroundColor Yellow
    Write-Host "     - https://supabase.com/dashboard/project/kmnbdcdkbxmtveugajbz/sql/new" -ForegroundColor Gray
}

Write-Host "  STEP 2: Run build and tests" -ForegroundColor Yellow
Write-Host "     - npx tsc --noEmit" -ForegroundColor Gray
Write-Host "     - npm test" -ForegroundColor Gray
Write-Host "     - npm run build" -ForegroundColor Gray
Write-Host ""

Write-Host "  STEP 3: Performance audit" -ForegroundColor Yellow
Write-Host "     - npx lighthouse https://tareeq-rouge.vercel.app" -ForegroundColor Gray
Write-Host ""

Write-Host "  STEP 4: Manual smoke test" -ForegroundColor Yellow
Write-Host "     - Test hybrid search (type + AI button)" -ForegroundColor Gray
Write-Host "     - Test transit toggle (should show stops)" -ForegroundColor Gray
Write-Host "     - Test map performance (60fps zoom)" -ForegroundColor Gray
Write-Host ""

Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor DarkGray
Write-Host "For detailed instructions, see:" -ForegroundColor White
Write-Host "  • PHASE_2_STATUS_REPORT.md (full status)" -ForegroundColor Gray
Write-Host "  • QUICK_START_PHASE_2.md (execution guide)" -ForegroundColor Gray
Write-Host "  • DATABASE_MIGRATION_FIX.md (migration help)" -ForegroundColor Gray
Write-Host ""
