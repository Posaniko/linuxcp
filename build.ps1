# LinuxCP build script
param(
    [string]$Server = "",
    [string]$User = ""
)

Write-Host ""
Write-Host "  LinuxCP Build Script" -ForegroundColor Cyan
Write-Host "  ====================" -ForegroundColor Cyan
Write-Host ""

# Frontend build
Write-Host "[1/3] Frontend fordítása..." -ForegroundColor Yellow
Set-Location frontend
npm run build
if ($LASTEXITCODE -ne 0) {
    Write-Host "Hiba: Frontend build sikertelen!" -ForegroundColor Red
    exit 1
}
Set-Location ..

# Csomag összeállítása
Write-Host "[2/3] Csomag összeállítása..." -ForegroundColor Yellow
$version = Get-Date -Format "yyyy.MM.dd-HHmm"
$package = "linuxcp-$version"

New-Item -ItemType Directory -Force -Path "dist\$package\frontend\dist" | Out-Null
Copy-Item -Recurse frontend\dist\* "dist\$package\frontend\dist\"
Copy-Item -Recurse backend "dist\$package\backend"
Copy-Item -Recurse frontend\dist "dist\$package\frontend"
Copy-Item install.sh "dist\$package\install.sh"

# Tar.gz készítése
Write-Host "[3/3] Tömörítés..." -ForegroundColor Yellow
Set-Location dist
tar -czf "$package.tar.gz" $package
Remove-Item -Recurse -Force $package
Set-Location ..

Write-Host ""
Write-Host "  Kész: dist\linuxcp-$version.tar.gz" -ForegroundColor Green
Write-Host ""

# Opcionális: feltöltés szerverre
if ($Server -ne "" -and $User -ne "") {
    Write-Host "  Feltöltés: $User@$Server..." -ForegroundColor Yellow
    scp "dist\$package.tar.gz" "${User}@${Server}:~/"
    
    Write-Host "  Telepítés indítása..." -ForegroundColor Yellow
    ssh "${User}@${Server}" "tar -xzf linuxcp-$version.tar.gz && cd linuxcp-$version && sudo bash install.sh"
    
    Write-Host ""
    Write-Host "  Telepítve: http://$Server" -ForegroundColor Green
}