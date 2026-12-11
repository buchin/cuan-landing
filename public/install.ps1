#Requires -Version 5.1
<#
.SYNOPSIS
  Cuan installer for Windows (PowerShell).

.DESCRIPTION
  Checks that Docker Desktop is installed, on PATH, and running; bootstraps
  the Cuan source into the install directory when needed; creates a local
  .env with generated secrets; runs docker compose; waits for health and
  opens http://localhost:<PORT>.

.EXAMPLE
  irm https://cuan.work/install.ps1 | iex

.EXAMPLE
  .\install.ps1 -Domain cuan.example.com -Email admin@example.com
#>
param(
  [string]$Domain = "",
  [string]$Email = "",
  [int]$Port = 8080,
  [string]$InstallDir = (Join-Path $HOME "cuan"),
  [switch]$ExistingProxy
)

$ErrorActionPreference = "Stop"

function Write-Step([string]$Message) { Write-Host "==> $Message" -ForegroundColor Cyan }
function Write-Ok([string]$Message) { Write-Host "    [OK] $Message" -ForegroundColor Green }
function Fail([string]$Message) {
  Write-Host "[ERROR] $Message" -ForegroundColor Red
  exit 1
}

Write-Step "Cuan Installation Wizard (Windows)"

# --- 1. Docker Desktop / docker.exe on PATH -----------------------------------
$docker = Get-Command docker -ErrorAction SilentlyContinue
if (-not $docker) {
  Fail ("docker tidak ditemukan di PATH. Langkah 1: Install Docker Desktop dari " +
        "https://www.docker.com/products/docker-desktop/ lalu tunggu sampai statusnya Running, " +
        "kemudian buka PowerShell baru dan jalankan installer ini lagi.")
}
Write-Ok "Docker CLI ditemukan: $($docker.Source)"

try {
  $null = docker compose version 2>&1
  if ($LASTEXITCODE -ne 0) { throw "compose version failed" }
  Write-Ok "Docker Compose tersedia: $(docker compose version)"
} catch {
  Fail "Docker Compose tidak tersedia. Perbarui Docker Desktop ke versi terbaru, tunggu Running, lalu coba lagi."
}

try {
  $null = docker info 2>&1
  if ($LASTEXITCODE -ne 0) { throw "docker info failed" }
  Write-Ok "Docker daemon berjalan (Docker Desktop Running)."
} catch {
  Fail ("Docker daemon belum berjalan. Buka Docker Desktop dan tunggu sampai statusnya Running " +
        "(ikon paus di tray tidak lagi menampilkan 'starting'), lalu jalankan installer ini lagi.")
}

# --- 2. Bootstrap source --------------------------------------------------------
if (-not (Test-Path -LiteralPath $InstallDir)) {
  New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null
}
$composeFile = Join-Path $InstallDir "docker-compose.yml"
$dockerFile = Join-Path $InstallDir "Dockerfile"

if (-not (Test-Path -LiteralPath $composeFile) -and -not (Test-Path -LiteralPath $dockerFile)) {
  Write-Step "Fresh installation. Mengunduh Cuan ke $InstallDir ..."
  $git = Get-Command git -ErrorAction SilentlyContinue
  if ($git) {
    git clone --depth 1 https://github.com/buchin/cuan.git $InstallDir
    if ($LASTEXITCODE -ne 0) { Fail "git clone gagal. Periksa koneksi internet lalu coba lagi." }
  } else {
    $zip = Join-Path $env:TEMP "cuan-main.zip"
    try {
      Invoke-WebRequest -UseBasicParsing -Uri "https://github.com/buchin/cuan/archive/refs/heads/main.zip" -OutFile $zip
      $tmp = Join-Path $env:TEMP ("cuan-src-" + [guid]::NewGuid().ToString("N"))
      Expand-Archive -LiteralPath $zip -DestinationPath $tmp -Force
      $src = Join-Path $tmp "cuan-main"
      Get-ChildItem -LiteralPath $src -Force | ForEach-Object {
        Move-Item -LiteralPath $_.FullName -Destination $InstallDir -Force
      }
      Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
    } catch {
      Fail "Download Cuan gagal: $($_.Exception.Message)"
    }
  }
}

Set-Location -LiteralPath $InstallDir

if (-not (Test-Path -LiteralPath $composeFile)) {
  Write-Step "Mengunduh docker-compose.yml dari https://cuan.work/docker-compose.yml ..."
  try {
    Invoke-WebRequest -UseBasicParsing -Uri "https://cuan.work/docker-compose.yml" -OutFile $composeFile
  } catch {
    Fail "Download docker-compose.yml gagal: $($_.Exception.Message)"
  }
}

# --- 3. Environment (.env) --------------------------------------------------------
function New-Secret {
  $bytes = New-Object byte[] 24
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  ($bytes | ForEach-Object { $_.ToString("x2") }) -join ""
}

function Set-EnvValue([string]$Path, [string]$Key, [string]$Value) {
  if (Select-String -LiteralPath $Path -Pattern "^$Key=" -Quiet) {
    (Get-Content -LiteralPath $Path) -replace "^$Key=.*", "$Key=$Value" |
      Set-Content -LiteralPath $Path -Encoding ASCII
  } else {
    Add-Content -LiteralPath $Path -Value "$Key=$Value" -Encoding ASCII
  }
}

$envFile = Join-Path $InstallDir ".env"
if (-not (Test-Path -LiteralPath $envFile)) {
  Write-Step "Membuat .env baru dengan secret acak ..."
  $example = Join-Path $InstallDir ".env.example"
  if (Test-Path -LiteralPath $example) {
    Copy-Item -LiteralPath $example -Destination $envFile
    $content = Get-Content -LiteralPath $envFile -Raw
    $content = $content -replace "replace_with_strong_password_min_16_chars", (New-Secret)
    $content = $content -replace "replace_with_random_32_character_auth_secret_key", (New-Secret)
    Set-Content -LiteralPath $envFile -Value $content -Encoding ASCII
  } else {
    @(
      "POSTGRES_DB=cuan",
      "POSTGRES_USER=cuan",
      "POSTGRES_PASSWORD=$(New-Secret)",
      "CUAN_AUTH_SECRET=$(New-Secret)",
      "PORT=$Port"
    ) | Set-Content -LiteralPath $envFile -Encoding ASCII
  }
  Write-Ok ".env dibuat di $envFile"
} else {
  Write-Ok ".env yang ada dipertahankan."
}

Set-EnvValue $envFile "PORT" "$Port"
if ($Domain) { Set-EnvValue $envFile "CUAN_DOMAIN" $Domain; Write-Ok "CUAN_DOMAIN=$Domain" }
if ($Email) { Set-EnvValue $envFile "ACME_EMAIL" $Email; Write-Ok "ACME_EMAIL=$Email" }

# --- 4. Run compose ---------------------------------------------------------------
Write-Step "Menjalankan Cuan dengan docker compose ..."
$composeArgs = @("compose", "-f", "docker-compose.yml", "--env-file", ".env")
if ($Domain -and -not $ExistingProxy) { $composeArgs += @("--profile", "proxy") }
$composeArgs += @("up", "-d", "--build")

& docker @composeArgs
if ($LASTEXITCODE -ne 0) {
  Fail "docker compose up gagal. Periksa log dengan: docker compose -f docker-compose.yml --env-file .env logs app db"
}

# --- 5. Wait for health & open browser ---------------------------------------------
$url = "http://localhost:$Port"
Write-Step "Menunggu Cuan siap di $url ..."
$ready = $false
for ($i = 1; $i -le 30; $i++) {
  try {
    $resp = Invoke-WebRequest -UseBasicParsing -Uri "$url/healthz" -TimeoutSec 3
    if ($resp.StatusCode -ge 200 -and $resp.StatusCode -lt 500) { $ready = $true; break }
  } catch { Start-Sleep -Seconds 2 }
}

if ($ready) {
  Write-Ok "Cuan sehat di $url"
} else {
  Write-Host "    [WARN] Health check belum merespons. Container tetap berjalan;" -ForegroundColor Yellow
  Write-Host "           periksa dengan: docker compose -f docker-compose.yml --env-file .env logs app db" -ForegroundColor Yellow
}

Write-Step "Membuka $url di browser ..."
Start-Process $url
Write-Host "Selesai. Buat akun pemilik (owner) di halaman yang terbuka." -ForegroundColor Green
