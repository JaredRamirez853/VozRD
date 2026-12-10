#!/bin/bash
# Arranca la demostración de VozRD en Mac o Linux. Los argumentos pasan a demo/iniciar.mjs.
cd "$(dirname "$0")/demo" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Falta Node.js. Descarga la versión LTS desde https://nodejs.org y vuelve a ejecutar este archivo."
  exit 1
fi
[ -d node_modules ] || npm install --no-audit --no-fund || exit 1
exec node iniciar.mjs "$@"
