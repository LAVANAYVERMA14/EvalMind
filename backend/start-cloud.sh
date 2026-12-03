#!/bin/sh
set -eu

echo "Applying database migrations..."
alembic -c backend/alembic.ini upgrade head

exec uvicorn backend.app.main:app --host 0.0.0.0 --port "${PORT:-8000}" --workers 1
