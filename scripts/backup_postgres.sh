#!/usr/bin/env bash
# ==============================================================================
# Noorul Huda Academy LMS — Production PostgreSQL Backup Script
# ==============================================================================
# Usage:
#   ./scripts/backup_postgres.sh
# Can be run directly on the host or scheduled via cron:
#   0 2 * * * /path/to/scripts/backup_postgres.sh >> /var/log/noorulhuda_backup.log 2>&1
# ==============================================================================

set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/var/backups/noorulhuda}"
POSTGRES_CONTAINER="${POSTGRES_CONTAINER:-noorulhuda_postgres}"
POSTGRES_DB="${POSTGRES_DB:-noorulhuda_prod}"
POSTGRES_USER="${POSTGRES_USER:-noorulhuda_app}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_FILENAME="${POSTGRES_DB}_backup_${TIMESTAMP}.sql.gz"
BACKUP_PATH="${BACKUP_DIR}/${BACKUP_FILENAME}"

echo "==> [$(date)] Starting automated backup for database '${POSTGRES_DB}'..."

# Ensure destination directory exists
mkdir -p "${BACKUP_DIR}"

# Execute pg_dump from container or host
if docker ps --format '{{.Names}}' | grep -q "^${POSTGRES_CONTAINER}$"; then
    echo "==> Dumping database via container '${POSTGRES_CONTAINER}'..."
    docker exec "${POSTGRES_CONTAINER}" pg_dump -U "${POSTGRES_USER}" "${POSTGRES_DB}" | gzip > "${BACKUP_PATH}"
else
    echo "==> Docker container '${POSTGRES_CONTAINER}' not found. Attempting host pg_dump..."
    pg_dump -U "${POSTGRES_USER}" "${POSTGRES_DB}" | gzip > "${BACKUP_PATH}"
fi

# Verify backup was created and has non-zero size
if [ -s "${BACKUP_PATH}" ]; then
    BACKUP_SIZE=$(du -h "${BACKUP_PATH}" | cut -f1)
    echo "==> [$(date)] SUCCESS: Backup created at ${BACKUP_PATH} (Size: ${BACKUP_SIZE})"
else
    echo "==> [$(date)] ERROR: Backup file ${BACKUP_PATH} is empty or failed to generate!" >&2
    exit 1
fi

# Rotate backups older than retention policy
echo "==> Pruning backups older than ${RETENTION_DAYS} days..."
find "${BACKUP_DIR}" -name "${POSTGRES_DB}_backup_*.sql.gz" -type f -mtime +"${RETENTION_DAYS}" -exec rm -v {} \;

echo "==> [$(date)] Backup and retention cycle completed."
