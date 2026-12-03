#!/bin/bash
# verify-paths.sh — Verify all src/ paths referenced in docs are real
# Usage: ./scripts/verify-paths.sh
# Returns 0 if all paths exist, 1 if any path is stale/broken

set -e

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ERRORS=0

echo "🔍 Verifying src/ paths referenced in documentation..."

# Extract all src/ paths from markdown and config files
PATHS=$(grep -roh 'src/[^"`)\s]*' \
  "$REPO_ROOT/README.md" \
  "$REPO_ROOT/PROGRESS.md" \
  "$REPO_ROOT/.antigravity/rules.md" \
  "$REPO_ROOT/docs"/*.md 2>/dev/null | sort -u)

for path in $PATHS; do
  full_path="$REPO_ROOT/$path"
  
  # Check if path exists (file or directory)
  if [ ! -e "$full_path" ]; then
    echo "❌ STALE: $path (not found)"
    ERRORS=$((ERRORS + 1))
  fi
done

# Check for deleted components still in docs
DELETED_COMPONENTS=(
  "src/components/AccessibilityToolbar.tsx"
  "src/components/ModeSwitcher.tsx"
)

for deleted in "${DELETED_COMPONENTS[@]}"; do
  if grep -q "$deleted" "$REPO_ROOT/README.md" "$REPO_ROOT/PROGRESS.md" 2>/dev/null; then
    echo "❌ REFERENCE TO DELETED: $deleted"
    ERRORS=$((ERRORS + 1))
  fi
done

# Check for stale imports in package.json
if grep -q "@vis.gl/react-google-maps" "$REPO_ROOT/package.json"; then
  echo "⚠️  WARNING: @vis.gl/react-google-maps still in package.json but not used"
fi

if [ $ERRORS -eq 0 ]; then
  echo "✅ All paths verified successfully!"
  exit 0
else
  echo "❌ Found $ERRORS stale paths"
  exit 1
fi
