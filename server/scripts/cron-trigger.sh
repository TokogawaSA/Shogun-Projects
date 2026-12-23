#!/usr/bin/env bash
# ==============================================================================
# Shogun Projects — cPanel Scheduled Recurring Tasks Trigger (/api/v1/cron)
# ==============================================================================
set -euo pipefail

DOMAIN="${PUBLIC_API_URL:-https://yourdomain.co.za}"

if [[ -z "${CRON_SECRET:-}" ]]; then
  echo "ERROR: CRON_SECRET environment variable must be set." >&2
  exit 1
fi

curl -fsS --connect-timeout 10 --max-time 60 -X POST "${DOMAIN%/}/api/v1/cron/recurring-tasks" \
  -H "Content-Type: application/json" \
  -H "X-Cron-Secret: ${CRON_SECRET}"
