# Arranca todo el monorepo en modo dev (web :3000, docs :3001, api :8000).
# Uso: pnpm dev:all   (o: pwsh -File scripts/dev.ps1)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

$ports = 3000, 3001, 8000

# 1. Liberar puertos ocupados por procesos huérfanos de este proyecto.
foreach ($port in $ports) {
    $conns = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
    foreach ($procId in ($conns.OwningProcess | Sort-Object -Unique)) {
        $proc = Get-CimInstance Win32_Process -Filter "ProcessId=$procId"
        if ($proc.CommandLine -like "*$root*") {
            Write-Host "Puerto $port ocupado por un proceso viejo del proyecto (PID $procId). Matándolo..." -ForegroundColor Yellow
            Stop-Process -Id $procId -Force
        }
        else {
            Write-Host "Puerto $port ocupado por otro programa (PID $procId, $($proc.Name)). Cerralo y reintentá." -ForegroundColor Red
            exit 1
        }
    }
}

# 2. Variables de entorno de web.
$envFile = Join-Path $root 'apps/web/.env.local'
if (-not (Test-Path $envFile)) {
    Write-Host 'Creando apps/web/.env.local con API_URL por defecto...' -ForegroundColor Yellow
    Set-Content -Path $envFile -Value 'API_URL=http://127.0.0.1:8000'
}

# 3. Dependencias (solo si faltan).
if (-not (Test-Path (Join-Path $root 'node_modules'))) {
    Write-Host 'Instalando dependencias de Node...' -ForegroundColor Cyan
    pnpm install
    if ($LASTEXITCODE) { exit $LASTEXITCODE }
}
if (-not (Test-Path (Join-Path $root 'apps/api/.venv'))) {
    Write-Host 'Instalando dependencias de Python (uv sync)...' -ForegroundColor Cyan
    Push-Location (Join-Path $root 'apps/api')
    uv sync
    $code = $LASTEXITCODE
    Pop-Location
    if ($code) { exit $code }
}

# 4. Levantar todo con turbo.
Write-Host "`nweb  -> http://localhost:3000`ndocs -> http://localhost:3001`napi  -> http://127.0.0.1:8000`n" -ForegroundColor Green
# --ui=stream: la TUI de turbo crashea (0xC0000409) cuando se anida pnpm -> pwsh -> pnpm.
pnpm exec turbo run dev --ui=stream
