<#
  Copies the local NexStep database (backend/.env PG_* settings) into an EMPTY
  Supabase database, then compares the row count of every table on both sides.

  Before running:
    Create backend\.env.supabase containing one line (git ignores this file):
      SUPABASE_DB_URL=postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres
    Use the "Session pooler" string from Supabase → Connect.

  Run from the repo root:
    powershell -ExecutionPolicy Bypass -File deploy\migrate-to-supabase.ps1

  The local database is only read, never changed.
#>
param(
  [string]$PgBin = 'C:\Program Files\PostgreSQL\18\bin',
  [string]$TargetUrl  # optional: overrides backend\.env.supabase (used for testing)
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $repo 'backend'
$pgDump = Join-Path $PgBin 'pg_dump.exe'
$psql = Join-Path $PgBin 'psql.exe'
foreach ($tool in $pgDump, $psql) { if (-not (Test-Path $tool)) { throw "Not found: $tool. Pass -PgBin with your PostgreSQL bin folder." } }

function Read-EnvFile([string]$path) {
  $vars = @{}
  if (-not (Test-Path $path)) { return $vars }
  foreach ($line in Get-Content $path) {
    if ($line -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$') { $vars[$Matches[1]] = $Matches[2].Trim('"', "'") }
  }
  return $vars
}

$local = Read-EnvFile (Join-Path $backend '.env')
$supabaseEnv = Read-EnvFile (Join-Path $backend '.env.supabase')
$target = if ($TargetUrl) { $TargetUrl } else { $supabaseEnv['SUPABASE_DB_URL'] }
if (-not $target) { throw 'backend\.env.supabase is missing or has no SUPABASE_DB_URL line. See the top of this script.' }
if ($target -match '\[YOUR-PASSWORD\]') {
  # The password can sit on its own line, so special characters need no escaping.
  if (-not $supabaseEnv['SUPABASE_DB_PASSWORD']) { throw 'Put your Supabase database password after SUPABASE_DB_PASSWORD= in backend\.env.supabase.' }
  $target = $target.Replace('[YOUR-PASSWORD]', [uri]::EscapeDataString($supabaseEnv['SUPABASE_DB_PASSWORD']))
}
if (-not $TargetUrl -and $target -notmatch 'sslmode=') { $target += $(if ($target.Contains('?')) { '&' } else { '?' }) + 'sslmode=require' }

$env:PGPASSWORD = $local['PG_PASSWORD']
$localArgs = @('-h', $(if ($local['PG_HOST']) { $local['PG_HOST'] } else { '127.0.0.1' }),
               '-p', $(if ($local['PG_PORT']) { $local['PG_PORT'] } else { '5432' }),
               '-U', $(if ($local['PG_USER']) { $local['PG_USER'] } else { 'postgres' }),
               '-d', $(if ($local['PG_DATABASE']) { $local['PG_DATABASE'] } else { 'nexstep_db' }))

function Invoke-Target([string]$sql) {
  $out = & $psql $target -At -v ON_ERROR_STOP=1 -c $sql 2>&1
  if ($LASTEXITCODE -ne 0) { throw "Supabase query failed: $out" }
  return $out
}

Write-Host 'Checking the Supabase database...'
$existing = [int](Invoke-Target "select count(*) from pg_tables where schemaname = 'public'")
if ($existing -gt 0) { throw "The Supabase database already has $existing tables in 'public'. This script only copies into an empty database." }

# Supabase keeps extensions in its own 'extensions' schema.
Invoke-Target 'create extension if not exists pg_trgm with schema extensions' | Out-Null
try { Invoke-Target 'create extension if not exists pgcrypto with schema extensions' | Out-Null }
catch { Write-Host 'Note: pgcrypto could not be enabled; NexStep only needs gen_random_uuid(), which is built in.' -ForegroundColor Yellow }
$trgmSchema = Invoke-Target "select n.nspname from pg_extension e join pg_namespace n on n.oid = e.extnamespace where e.extname = 'pg_trgm'"

$dump = Join-Path ([IO.Path]::GetTempPath()) ("nexstep-dump-{0}.sql" -f [guid]::NewGuid())
try {
  Write-Host 'Exporting the local database...'
  & $pgDump @localArgs --no-owner --no-privileges -f $dump
  if ($LASTEXITCODE -ne 0) { throw 'pg_dump failed.' }

  $sql = [IO.File]::ReadAllText($dump)
  $sql = [regex]::Replace($sql, '(?m)^(CREATE EXTENSION|COMMENT ON EXTENSION).*$', '-- (handled by migrate-to-supabase.ps1) $0')
  $sql = $sql.Replace('public.gin_trgm_ops', "$trgmSchema.gin_trgm_ops")
  [IO.File]::WriteAllText($dump, $sql, (New-Object Text.UTF8Encoding $false))

  Write-Host 'Importing into Supabase (about a minute)...'
  & $psql $target -q -v ON_ERROR_STOP=1 -o NUL -f $dump
  if ($LASTEXITCODE -ne 0) { throw 'Import into Supabase failed. Nothing else was changed locally.' }
}
finally {
  Remove-Item $dump -ErrorAction SilentlyContinue
}

Write-Host 'Comparing row counts...'
$countSql = @"
select table_name || '=' || (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from public.%I', table_name), false, true, '')))[1]::text
from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by 1
"@
$localCounts = & $psql @localArgs -At -c $countSql
$targetCounts = Invoke-Target $countSql
$diff = Compare-Object $localCounts $targetCounts
$tables = @($localCounts).Count
$rows = (@($localCounts) | ForEach-Object { [long]($_ -split '=')[1] } | Measure-Object -Sum).Sum
if ($diff) {
  $diff | Format-Table -AutoSize | Out-String | Write-Host
  throw 'Row counts differ between the local database and Supabase (see above).'
}
Write-Host "Done: $tables tables and $rows rows copied, and every table's row count matches." -ForegroundColor Green
