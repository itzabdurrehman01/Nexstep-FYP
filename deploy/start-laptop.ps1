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
if (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue) {
  throw "Port $Port is already in use (is the development backend still running?). Stop it, or pass -Port with a free port."
}

if (-not $SkipBuild) {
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

Start-Process powershell -ArgumentList '-NoExit', '-Command', $envBlock -WindowStyle Normal
Start-Sleep -Seconds 4
Start-Process powershell -ArgumentList '-NoExit', '-Command', "Write-Host 'ngrok tunnel. Keep this window open.'; ngrok http --url=$NgrokDomain $Port" -WindowStyle Normal

Write-Host ''
Write-Host "Backend:  http://localhost:$Port/api/health"
Write-Host "Public:   https://$NgrokDomain/api/health"
Write-Host "Website:  $SiteUrl"
