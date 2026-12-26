#!/bin/sh
# Brings both sets of tables up to date: the azan service's, and the admin panel's.
set -e
cd "$(dirname "$0")/.."
(cd packages/adapters && node --run db:migrate)
(cd apps/web && node --run db:migrate)
