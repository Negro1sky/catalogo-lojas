#!/usr/bin/env bash
# Roda todos os testes do servidor e do instalador. Precisa só do Node (sem instalar nada).
set -e -o pipefail
cd "$(dirname "$0")"
falhou=0
for t in test_server.js test_carrinho.js test_casca.js test_modos.js test_promocoes.js; do
  echo "== $t"
  if ! node "$t" | tail -1; then falhou=1; echo "   FALHOU: rode node testes/$t para ver os detalhes"; fi
done
exit $falhou
