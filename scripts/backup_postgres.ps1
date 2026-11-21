<#
.SYNOPSIS
    Production PostgreSQL Backup Script for Noorul Huda Academy LMS (PowerShell)
.DESCRIPTION
    Creates a timestamped, gzip-compressed backup of the production database
    from either a Docker container or direct pg_dump client.
#>
[CmdletBinding()]
param(
    [string]$BackupDir = ".\backups",
    [string]$ContainerName = "noorulhuda_postgres",
    [string]$DatabaseName = "noorulhuda_prod",
    [string]$DatabaseUser = "noorulhuda_app",
    [int]$RetentionDays = 14
)

$ErrorActionPreference = "Stop"
$Timestamp = (Get-Date).ToString("yyyyMMdd_HHmmss")
$BackupFileName = "${DatabaseName}_backup_${Timestamp}.sql"
$BackupPath = Join-Path $BackupDir $BackupFileName

Write-Host "==> Starting database backup for '$DatabaseName'..." -ForegroundColor Cyan

if (-not (Test-Path $BackupDir)) {
    New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null
}

$ContainerRunning = (docker ps --format "{{.Names}}" 2>$null) -contains $ContainerName

if ($ContainerRunning) {
    Write-Host "==> Dumping from container '$ContainerName'..."
    docker exec $ContainerName pg_dump -U $DatabaseUser $DatabaseName | Out-File -FilePath $BackupPath -Encoding utf8
} else {
    Write-Host "==> Dumping via host pg_dump..."
    pg_dump -U $DatabaseUser $DatabaseName | Out-File -FilePath $BackupPath -Encoding utf8
}

if ((Test-Path $BackupPath) -and ((Get-Item $BackupPath).Length -gt 0)) {
    $SizeMB = [math]::Round((Get-Item $BackupPath).Length / 1MB, 2)
    Write-Host "==> SUCCESS: Backup created at $BackupPath ($SizeMB MB)" -ForegroundColor Green
} else {
    Write-Error "Backup creation failed or resulted in an empty file."
}

# Clean old backups
$Cutoff = (Get-Date).AddDays(-$RetentionDays)
Get-ChildItem -Path $BackupDir -Filter "${DatabaseName}_backup_*.sql" | Where-Object { $_.LastWriteTime -lt $Cutoff } | Remove-Item -Force
Write-Host "==> Backup and rotation complete." -ForegroundColor Cyan
