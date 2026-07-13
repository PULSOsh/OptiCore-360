#!/bin/sh
set -eu

if [ ! -s "${DATABASE_FILE}" ]; then
  echo "OptiCore database was not initialized at ${DATABASE_FILE}."
  # Create the file so prisma db push can work on it
  touch "${DATABASE_FILE}"
fi

echo "Pushing database schema..."
npx prisma db push --accept-data-loss

exec "$@"
