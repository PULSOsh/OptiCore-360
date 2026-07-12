#!/bin/sh
set -eu

if [ ! -s "${DATABASE_FILE}" ]; then
  echo "OptiCore database was not initialized at ${DATABASE_FILE}."
  echo "Initialize the persistent volume before starting the application."
  exit 1
fi

exec "$@"
