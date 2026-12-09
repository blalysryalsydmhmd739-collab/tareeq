#!/usr/bin/env pwsh
# Deploy migration 026 to Supabase production

$ErrorActionPreference = "Stop"

Write-Host "🚀 Deploying migration 026_seed_alexandria_tier2_tier3_stops.sql..." -ForegroundColor Cyan

# Read the migration SQL
$migrationSQL = Get-Content -Path "supabase/migrations/026_seed_alexandria_tier2_tier3_stops.sql" -Raw

# Supabase credentials
$SUPABASE_URL = "https://kmnbdcdkbxmtveugajbz.supabase.co"
$SERVICE_ROLE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImttbmJkY2RrYnhtdHZldWdhamJ6Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTczMjU1MzUwNSwiZXhwIjoyMDQ4MTI5NTA1fQ.dLi50LNEUOyADlLJFiJUGRcw7tZvjDKvVlZShKUPiTQ"

try {
    # Execute via Supabase REST API
    $headers = @{
        "apikey" = $SERVICE_ROLE_KEY
        "Authorization" = "Bearer $SERVICE_ROLE_KEY"
        "Content-Type" = "application/json"
        "Prefer" = "return=representation"
    }
    
    $body = @{
        query = $migrationSQL
    } | ConvertTo-Json
    
    Write-Host "📡 Sending SQL to Supabase..." -ForegroundColor Yellow
    
    $response = Invoke-RestMethod `
        -Uri "$SUPABASE_URL/rest/v1/rpc/query" `
        -Method Post `
        -Headers $headers `
        -Body $body `
        -ErrorAction Stop
    
    Write-Host "✅ Migration deployed successfully!" -ForegroundColor Green
    Write-Host "Response: $response" -ForegroundColor Gray
    
} catch {
    Write-Host "❌ Migration failed!" -ForegroundColor Red
    Write-Host "Error: $($_.Exception.Message)" -ForegroundColor Red
    
    # Try alternative: execute directly via psql-compatible endpoint
    Write-Host "`n🔄 Trying alternative deployment method..." -ForegroundColor Yellow
    
    Write-Host @"

📋 Manual Deployment Steps:
1. Go to: https://supabase.com/dashboard/project/kmnbdcdkbxmtveugajbz/sql/new
2. Copy the SQL from: supabase/migrations/026_seed_alexandria_tier2_tier3_stops.sql
3. Paste into the SQL Editor
4. Click "Run" to execute

Alternatively, run:
  supabase db push --remote

"@ -ForegroundColor Cyan
    
    exit 1
}
