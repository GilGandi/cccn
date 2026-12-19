#!/bin/bash
# Aplica as migrations antes de subir o site. Qualquer falha interrompe o deploy (exit 1):
# subir a aplicação com o esquema pela metade quebra recursos de segurança que dependem de
# colunas novas (ex.: passwordChangedAt, que invalida sessões depois da troca de senha).
echo "=== Iniciando migração ==="

PRISMA="./node_modules/.bin/prisma"
BASELINE="20240201000000_baseline_completo"

run_deploy() {
  OUTPUT=$($PRISMA migrate deploy 2>&1)
  CODE=$?
  echo "$OUTPUT"
  return $CODE
}

if run_deploy; then
  echo "=== OK ==="
  exit 0
fi

if echo "$OUTPUT" | grep -q "P3009"; then
  echo "=== P3009: marcando a baseline com falha como revertida e tentando de novo ==="
  $PRISMA migrate resolve --rolled-back "$BASELINE" 2>&1 || true
  if run_deploy; then echo "=== OK ==="; exit 0; fi
fi

if echo "$OUTPUT" | grep -q "P3005"; then
  echo "=== P3005: banco existente, marcando a baseline como aplicada ==="
  $PRISMA migrate resolve --applied "$BASELINE" 2>&1 || true
  # As migrations posteriores à baseline ainda precisam ser aplicadas
  if run_deploy; then echo "=== OK (baseline marcada e migrations aplicadas) ==="; exit 0; fi
fi

echo "=== ERRO: migração falhou; deploy interrompido ==="
exit 1
