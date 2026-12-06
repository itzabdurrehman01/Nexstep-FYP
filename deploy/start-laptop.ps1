<#
  Runs the NexStep backend from this laptop in production mode and opens it to
  the internet through your free ngrok static domain. The website on Vercel
  forwards /api to that domain, and the phone app calls it directly.

  Before the first run:
    1. Install ngrok and run once:  ngrok config add-authtoken <your token>
    2. Claim your free static domain in the ngrok dashboard (Domains).
    3. Put that domain in frontend/vercel.json in place of YOUR-NGROK-DOMAIN.

  Run from the repo root (PostgreSQL must already be running):
    powershell -ExecutionPolicy Bypass -File deploy\start-laptop.ps1 `
      -NgrokDomain hydrant-wharf-showman.ngrok-free.dev -SiteUrl https://your-project.vercel.app

  Keep both windows it opens running. Closing either one takes the site down.
#>
param(
  [Parameter(Mandatory = $true)][string]$NgrokDomain,
  [Parameter(Mandatory = $true)][string]$SiteUrl,
  [int]$Port = 3001,
  [switch]$SkipBuild
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $repo 'backend'
$NgrokDomain = $NgrokDomain -replace '^https?://', '' -replace '/+$', ''
$SiteUrl = $SiteUrl.TrimEnd('/')

if (-not (Get-Command ngrok -ErrorAction SilentlyContinue)) {
  throw 'ngrok is not installed or not on PATH. Install it from https://ngrok.com/download first.'
}

$pg = Get-Service -Name 'postgresql*' -ErrorAction SilentlyContinue | Select-Object -First 1
if ($pg -and $pg.Status -ne 'Running') {
  throw "PostgreSQL ($($pg.Name)) is not running. Start it from Windows Services, then run this again."
}

# Reuse what is already running instead of failing or opening duplicates.
$startBackend = $true
if (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue) {
  $health = $null
  try { $health = Invoke-RestMethod "http://localhost:$Port/api/health" -TimeoutSec 5 } catch {}
  if ($health -and $health.environment -eq 'production') {
    Write-Host "The live backend is already running on port $Port. Keeping it."
    $startBackend = $false
  } else {
    throw "Port $Port is used by something else (probably the development backend from RUN_WEBSITE.bat or RUN_BACKEND.bat). Close that window, then run this again."
  }
}

$startTunnel = $true
try {
  $tunnels = (Invoke-RestMethod 'http://localhost:4040/api/tunnels' -TimeoutSec 3).tunnels
  if ($tunnels | Where-Object { $_.public_url -eq "https://$NgrokDomain" }) {
    Write-Host 'The ngrok tunnel is already running. Keeping it.'
    $startTunnel = $false
  }
} catch {}

if ($startBackend -and -not $SkipBuild) {
  Write-Host 'Building the backend...'
  Push-Location $backend
  try { npm run build; if ($LASTEXITCODE -ne 0) { throw 'Backend build failed.' } } finally { Pop-Location }
}

# These values override backend/.env for this run only; .env itself is not changed.
$envBlock = @"
`$env:NODE_ENV = 'production'
`$env:PORT = '$Port'
`$env:PG_SSL = 'false'
`$env:TRUST_PROXY = '2'
`$env:CORS_ORIGINS = '$SiteUrl'
`$env:PUBLIC_APP_URL = '$SiteUrl'
`$env:APP_URL = '$SiteUrl'
Set-Location '$backend'
Write-Host 'NexStep backend (production) on port $Port. Keep this window open.'
node dist/server.cjs
"@

if ($startBackend) {
  Start-Process powershell -ArgumentList '-NoExit', '-Command', $envBlock -WindowStyle Normal
  Start-Sleep -Seconds 4
}
if ($startTunnel) {
  Start-Process powershell -ArgumentList '-NoExit', '-Command', "Write-Host 'ngrok tunnel. Keep this window open.'; ngrok http --url=$NgrokDomain $Port" -WindowStyle Normal
}

# Check the whole chain the way a visitor reaches it.
Write-Host ''
Write-Host 'Checking the live link...'
$ok = $false
for ($i = 0; $i -lt 15 -and -not $ok; $i++) {
  Start-Sleep -Seconds 2
  try {
    $live = Invoke-RestMethod "$SiteUrl/api/health" -TimeoutSec 10
    $ok = $live.status -eq 'ok' -and $live.database.status -eq 'connected'
  } catch {}
}

Write-Host ''
Write-Host "Website:  $SiteUrl"
Write-Host "API:      https://$NgrokDomain/api/health"
if ($ok) {
  Write-Host 'NexStep is LIVE: website, API and database are all answering.' -ForegroundColor Green
} else {
  Write-Host 'The live link is not answering yet. Check the backend and ngrok windows for errors.' -ForegroundColor Yellow
  exit 1
}
