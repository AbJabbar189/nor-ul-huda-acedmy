#!/usr/bin/env bash
set -e

echo "==> Noorul Huda Academy Backend Initializing..."

# Run database migrations if RUN_MIGRATIONS is set to true or by default
if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
    echo "==> Running Alembic database migrations..."
    alembic upgrade head
    echo "==> Migrations completed successfully."
fi

echo "==> Starting application server..."
exec "$@"
