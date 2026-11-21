<#
.SYNOPSIS
    Production PostgreSQL Restore Script for Noorul Huda Academy LMS (PowerShell)
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$BackupFile,
    [string]$ContainerName = "noorulhuda_postgres",
    [string]$DatabaseName = "noorulhuda_prod",
    [string]$DatabaseUser = "noorulhuda_app"
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $BackupFile)) {
    Write-Error "Backup file '$BackupFile' does not exist."
}

Write-Host "================================================================================" -ForegroundColor Yellow
Write-Host "WARNING: THIS WILL OVERWRITE DATABASE '$DatabaseName'!" -ForegroundColor Red
Write-Host "Backup File: $BackupFile" -ForegroundColor Yellow
Write-Host "================================================================================" -ForegroundColor Yellow

$Confirm = Read-Host "Type 'RESTORE' to confirm"
if ($Confirm -ne "RESTORE") {
    Write-Host "Restore operation aborted by user." -ForegroundColor Gray
    exit 0
}

Write-Host "==> Restoring database '$DatabaseName'..." -ForegroundColor Cyan

$ContainerRunning = (docker ps --format "{{.Names}}" 2>$null) -contains $ContainerName

if ($ContainerRunning) {
    Get-Content $BackupFile | docker exec -i $ContainerName psql -U $DatabaseUser -d $DatabaseName
} else {
    Get-Content $BackupFile | psql -U $DatabaseUser -d $DatabaseName
}

Write-Host "==> SUCCESS: Database restored successfully." -ForegroundColor Green
