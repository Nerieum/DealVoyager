#!/bin/sh
set -e

echo "🔄 Syncing database schema..."
# Sans --accept-data-loss : un changement destructeur doit bloquer le démarrage,
# pas effacer les abonnements Discord ou les réglages des opérateurs.
npx prisma db push

echo "🚀 Starting backend server..."
exec "$@"
