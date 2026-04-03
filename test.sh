#!/bin/bash
set -e

echo "=== vscode-shopsavvy structural tests ==="

PASS=0
FAIL=0

assert_file() {
  if [ -f "$1" ]; then
    echo "  PASS: $1 exists"
    PASS=$((PASS + 1))
  else
    echo "  FAIL: $1 missing"
    FAIL=$((FAIL + 1))
  fi
}

assert_contains() {
  if grep -q "$2" "$1" 2>/dev/null; then
    echo "  PASS: $1 contains '$2'"
    PASS=$((PASS + 1))
  else
    echo "  FAIL: $1 does not contain '$2'"
    FAIL=$((FAIL + 1))
  fi
}

assert_not_contains() {
  if grep -qi "$2" "$1" 2>/dev/null; then
    echo "  FAIL: $1 should not contain '$2'"
    FAIL=$((FAIL + 1))
  else
    echo "  PASS: $1 does not contain '$2'"
    PASS=$((PASS + 1))
  fi
}

echo ""
echo "--- Required files ---"
assert_file "package.json"
assert_file "tsconfig.json"
assert_file "src/extension.ts"
assert_file "src/api.ts"
assert_file "src/hover-provider.ts"
assert_file "README.md"
assert_file "LICENSE"
assert_file ".gitignore"

echo ""
echo "--- package.json ---"
assert_contains "package.json" '"@shopsavvy/sdk"'
assert_contains "package.json" '"vscode"'
assert_contains "package.json" 'shopsavvy.searchProducts'
assert_contains "package.json" 'shopsavvy.checkPrice'
assert_contains "package.json" 'shopsavvy.setApiKey'
assert_contains "package.json" 'shopsavvy.recentSearches'
assert_contains "package.json" 'shopsavvy.enableHoverProvider'
assert_contains "package.json" '"contributes"'

echo ""
echo "--- src/extension.ts ---"
assert_contains "src/extension.ts" 'export function activate'
assert_contains "src/extension.ts" 'export function deactivate'
assert_contains "src/extension.ts" 'registerCommand'
assert_contains "src/extension.ts" 'SecretStorage\|context.secrets'
assert_contains "src/extension.ts" 'TreeDataProvider'
assert_contains "src/extension.ts" 'ShopSavvyHoverProvider'

echo ""
echo "--- src/api.ts ---"
assert_contains "src/api.ts" 'ShopSavvyDataAPI'
assert_contains "src/api.ts" 'initClient'
assert_contains "src/api.ts" 'getClient'

echo ""
echo "--- src/hover-provider.ts ---"
assert_contains "src/hover-provider.ts" 'HoverProvider'
assert_contains "src/hover-provider.ts" 'B0'
assert_contains "src/hover-provider.ts" 'provideHover'

echo ""
echo "--- README.md (no pricing language) ---"
assert_not_contains "README.md" 'credit'
assert_not_contains "README.md" 'pricing'
assert_not_contains "README.md" '\$[0-9]'

echo ""
echo "--- LICENSE ---"
assert_contains "LICENSE" 'MIT License'
assert_contains "LICENSE" 'Monolith Technologies'

echo ""
echo "=== Results: $PASS passed, $FAIL failed ==="
if [ "$FAIL" -gt 0 ]; then
  exit 1
fi
echo "All tests passed!"
