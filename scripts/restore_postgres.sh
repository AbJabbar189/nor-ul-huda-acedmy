#!/usr/bin/env bash
# ==============================================================================
# Noorul Huda Academy LMS — Production PostgreSQL Restore Script
# ==============================================================================
# Usage:
#   ./scripts/restore_postgres.sh /path/to/backup.sql.gz
# ==============================================================================

set -euo pipefail

if [ $# -lt 1 ]; then
    echo "Usage: $0 <path_to_backup_file.sql.gz>" >&2
    exit 1
fi

BACKUP_FILE="$1"
POSTGRES_CONTAINER="${POSTGRES_CONTAINER:-noorulhuda_postgres}"
POSTGRES_DB="${POSTGRES_DB:-noorulhuda_prod}"
POSTGRES_USER="${POSTGRES_USER:-noorulhuda_app}"

if [ ! -f "${BACKUP_FILE}" ]; then
    echo "ERROR: Backup file '${BACKUP_FILE}' not found." >&2
    exit 1
fi

echo "================================================================================"
echo "WARNING: RESTORATION OPERATION WILL OVERWRITE DATABASE '${POSTGRES_DB}'!"
echo "Target File: ${BACKUP_FILE}"
echo "================================================================================"
read -p "Type 'RESTORE' to confirm and proceed: " CONFIRM

if [ "${CONFIRM}" != "RESTORE" ]; then
    echo "Restoration aborted by user."
    exit 0
fi

echo "==> [$(date)] Commencing database restore..."

if docker ps --format '{{.Names}}' | grep -q "^${POSTGRES_CONTAINER}$"; then
    echo "==> Restoring into container '${POSTGRES_CONTAINER}'..."
    gunzip -c "${BACKUP_FILE}" | docker exec -i "${POSTGRES_CONTAINER}" psql -U "${POSTGRES_USER}" -d "${POSTGRES_DB}"
else
    echo "==> Restoring via host psql..."
    gunzip -c "${BACKUP_FILE}" | psql -U "${POSTGRES_USER}" -d "${POSTGRES_DB}"
fi

echo "==> [$(date)] SUCCESS: Database '${POSTGRES_DB}' restored from ${BACKUP_FILE}."
