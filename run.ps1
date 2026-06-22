# Lance tous les microservices via Docker Compose
# Usage: .\run.ps1

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

Write-Host "`n=== Travel Booking - Demarrage ===`n" -ForegroundColor Cyan

# Verifier Docker
$dockerOk = $false
try {
    $null = docker info 2>&1
    if ($LASTEXITCODE -eq 0) { $dockerOk = $true }
} catch {}

if (-not $dockerOk) {
    Write-Host "ERREUR: Docker n'est pas demarre." -ForegroundColor Red
    Write-Host "`nAlternative sans Docker:" -ForegroundColor Yellow
    Write-Host "  .\run-local.ps1`n" -ForegroundColor White
    exit 1
}

Write-Host "Docker OK. Build et demarrage des services...`n" -ForegroundColor Green
docker-compose up --build
