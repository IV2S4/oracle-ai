$ErrorActionPreference = "Stop"
$appDir = Split-Path $PSScriptRoot -Parent
$installed = "C:\Users\mkzd4\AppData\Local\Programs\ORACLE\resources\app.asar"
$oracleExe = "C:\Users\mkzd4\AppData\Local\Programs\ORACLE\ORACLE.exe"

if (-not (Test-Path $appDir)) { throw "Source not found: $appDir" }
if (-not (Test-Path $installed)) { throw "Installed app.asar not found: $installed" }

Get-Process -Name "ORACLE" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 1

npx --yes @electron/asar pack $appDir $installed
Write-Host "ORACLE PC actualizado -> $installed"
Write-Host "Ejecutable: $oracleExe"
Write-Host "Version: 2.9.13 - Reinicia ORACLE.exe para aplicar cambios."


