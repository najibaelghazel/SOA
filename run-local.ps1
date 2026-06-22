# Lance les microservices SANS Docker (mode local Windows)
# Usage: .\run-local.ps1

$Root = $PSScriptRoot
$env:SKIP_KAFKA = "true"
$env:USE_JSON_DB = "true"
$env:GRPC_PORT_VOYAGES = "5051"
$env:GRPC_PORT_RESERVATIONS = "5052"
$env:VOYAGES_SERVICE_URL = "localhost:5051"
$env:RESERVATIONS_SERVICE_URL = "localhost:5052"

Write-Host "`n=== Travel Booking - Mode Local (sans Docker) ===`n" -ForegroundColor Cyan

function Start-ServiceWindow($Name, $Path, $Port, $ExtraEnv = "") {
    Write-Host "Demarrage $Name sur port $Port..." -ForegroundColor Yellow
    Start-Process powershell -ArgumentList @(
        "-NoExit", "-Command",
        "cd '$Path'; `$env:SKIP_KAFKA='true'; `$env:USE_JSON_DB='true'; $ExtraEnv `$Host.UI.RawUI.WindowTitle='$Name'; node index.js"
    )
    Start-Sleep -Seconds 2
}

# Verifier les dependances
$services = @(
    "$Root\service-voyages",
    "$Root\service-reservations",
    "$Root\service-notifications",
    "$Root\api-gateway"
)

foreach ($svc in $services) {
    if (-not (Test-Path "$svc\node_modules")) {
        Write-Host "Installation des dependances dans $svc..." -ForegroundColor Yellow
        Push-Location $svc
        if ($svc -like "*service-voyages*") {
            npm install --ignore-scripts 2>$null
        } else {
            npm install 2>$null
        }
        Pop-Location
    }
}

Write-Host "Fermez les anciennes fenetres de services si deja ouvertes.`n" -ForegroundColor Yellow

Start-ServiceWindow "service-voyages" "$Root\service-voyages" 5051 "`$env:GRPC_PORT='5051';"
Start-ServiceWindow "service-reservations" "$Root\service-reservations" 5052 "`$env:GRPC_PORT='5052';"
Start-ServiceWindow "service-notifications" "$Root\service-notifications" 3003 ""
Start-Sleep -Seconds 3
Start-ServiceWindow "api-gateway" "$Root\api-gateway" 3000 "`$env:VOYAGES_SERVICE_URL='localhost:5051'; `$env:RESERVATIONS_SERVICE_URL='localhost:5052';"

Write-Host "`nAttente demarrage des services (10s)..." -ForegroundColor Yellow
Start-Sleep -Seconds 10

Write-Host "`n=== Test automatique ===`n" -ForegroundColor Cyan
try {
    $health = Invoke-RestMethod http://localhost:3000/health -TimeoutSec 5
    Write-Host "Health: OK" -ForegroundColor Green
    $voyages = Invoke-RestMethod http://localhost:3000/voyages -TimeoutSec 5
    Write-Host "Voyages: $($voyages.Count) trouves" -ForegroundColor Green
    Write-Host "`nProjet demarre! Testez dans Postman:" -ForegroundColor Green
    Write-Host "  GET http://localhost:3000/voyages" -ForegroundColor White
    Write-Host "  GET http://localhost:3000/graphql" -ForegroundColor White
} catch {
    Write-Host "Services pas encore prets. Attendez 15s puis testez:" -ForegroundColor Yellow
    Write-Host "  Invoke-RestMethod http://localhost:3000/voyages" -ForegroundColor White
}
