#!/bin/sh
set -e

# Multi-replica deploys should run migrations once, as a one-shot job (see the `migrate` service in
# docker-compose.yml), and start API replicas with RUN_MIGRATIONS=false.
#
# When several containers do migrate on start, Prisma's advisory lock keeps the database safe: one
# runner applies the plan and the others fail with MARKER_ORIGIN_MISMATCH, because they planned from
# the old marker. A retry re-plans from the new marker and is a no-op, so retry instead of exiting.
run_migrations() {
  attempts="${MIGRATION_ATTEMPTS:-3}"
  attempt=1
  while :; do
    if npm run db:migrate; then
      return 0
    fi
    if [ "$attempt" -ge "$attempts" ]; then
      echo "Database migrations failed after $attempt attempt(s)." >&2
      return 1
    fi
    echo "Migration attempt $attempt failed; retrying in ${attempt}s..." >&2
    sleep "$attempt"
    attempt=$((attempt + 1))
  done
}

if [ -n "${DATABASE_URL:-}" ] && [ "${RUN_MIGRATIONS:-true}" != "false" ]; then
  echo "Applying database migrations..."
  run_migrations
fi

exec "$@"
