#!/bin/bash
set -Eeuo pipefail

echo "Restaurando banco completo do SensiCare..."

pg_restore \
  --exit-on-error \
  --single-transaction \
  --no-owner \
  --no-privileges \
  --username "$POSTGRES_USER" \
  --dbname "$POSTGRES_DB" \
  /backups/projeto_mobile_com_rotas.dump

echo "Banco restaurado com sucesso!"