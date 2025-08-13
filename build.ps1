\
param(
  [switch]$CI
)

Write-Host "== HabitGridWin local build =="

# Verify Node
try {
  $ver = node -v
  Write-Host "Node version: $ver"
} catch {
  Write-Error "Node.js not found. Install from https://nodejs.org/"
  exit 1
}

# Clean install
if ($CI) {
  npm ci
} else {
  npm install
}

# Build renderer
npm run build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# Package for Windows (NSIS installer + portable exe)
npm run dist
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "`nDone! Look in the dist/ folder for:"
Write-Host " - Installer: *.Setup.exe (or similar)"
Write-Host " - Portable:  *.exe"
