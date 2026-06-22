# ============================================================
# Setup Docker pour Travel Booking - A EXECUTER EN ADMINISTRATEUR
# Clic droit PowerShell -> "Executer en tant qu'administrateur"
# puis: cd "C:\Users\guest 1\Desktop\SOA\travel-booking"
#       .\setup-docker.ps1
# ============================================================

$ErrorActionPreference = "Stop"

Write-Host "`n=== Setup Docker pour Travel Booking ===`n" -ForegroundColor Cyan

# 1. Activer les fonctionnalites Windows necessaires
Write-Host "[1/5] Activation WSL et Virtual Machine Platform..." -ForegroundColor Yellow
dism.exe /online /enable-feature /featurename:Microsoft-Windows-Subsystem-Linux /all /norestart | Out-Null
dism.exe /online /enable-feature /featurename:VirtualMachinePlatform /all /norestart | Out-Null

# 2. Mettre a jour le noyau WSL2
Write-Host "[2/5] Installation du noyau WSL2..." -ForegroundColor Yellow
wsl --update --web-download

# 3. Definir WSL2 par defaut
Write-Host "[3/5] Configuration WSL2 par defaut..." -ForegroundColor Yellow
wsl --set-default-version 2

# 4. Installer Ubuntu si aucune distribution
$distros = wsl -l -q 2>$null
if (-not $distros) {
    Write-Host "[4/5] Installation Ubuntu (premiere utilisation WSL)..." -ForegroundColor Yellow
    wsl --install -d Ubuntu --no-launch
} else {
    Write-Host "[4/5] Distribution WSL deja presente: $distros" -ForegroundColor Green
}

# 5. Verifier / reparer Docker Desktop
Write-Host "[5/5] Verification Docker Desktop..." -ForegroundColor Yellow
$dockerInstalled = winget list Docker.DockerDesktop 2>$null
if (-not $dockerInstalled) {
    Write-Host "Installation Docker Desktop via winget..." -ForegroundColor Yellow
    winget install Docker.DockerDesktop --accept-package-agreements --accept-source-agreements
} else {
    Write-Host "Docker Desktop deja installe." -ForegroundColor Green
}

Write-Host "`n=== Setup termine ===" -ForegroundColor Green
Write-Host @"

PROCHAINES ETAPES:
  1. REDEMARREZ Windows (obligatoire apres activation WSL)
  2. Ouvrez Docker Desktop et attendez 'Running'
  3. Dans PowerShell:
       cd "C:\Users\guest 1\Desktop\SOA\travel-booking"
       .\run.ps1

"@ -ForegroundColor White
