#!/bin/sh
set -e

echo "Waiting for MySQL to be ready..."
# depends_on healthcheck already ensures MySQL is up; brief extra wait for schema readiness
sleep 2

echo "Running database migrations (init-db)..."
node src/scripts/initDb.js || true

echo "Seeding database (if needed)..."
node src/scripts/seed.js || true

echo "Starting application..."
exec "$@"
