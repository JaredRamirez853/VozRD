#!/bin/bash
# Corre todos los recorridos y termina con error si alguna comprobación marca FAIL.
# Antes: base sembrada con `node db/seed.js todo`, la app sirviéndose en E2E_URL y
# E2E_DATABASE_URL apuntando a esa misma base.
cd "$(dirname "$0")" || exit 1
: "${E2E_DATABASE_URL:?Define E2E_DATABASE_URL}"

pasaron=0
fallaron=0
for recorrido in publicas ciudadano_anonimo ciudadano institucion administrador movil_y_conexion; do
  echo "== $recorrido"
  salida=$(python3 "$recorrido.py" 2>&1)
  echo "$salida" | grep -E "^(PASS|FAIL)|^ERRORES|^  (console|pageerror|requestfailed)|Traceback|Error"
  pasaron=$((pasaron + $(echo "$salida" | grep -c "^PASS")))
  fallaron=$((fallaron + $(echo "$salida" | grep -c "^FAIL")))
  echo "$salida" | grep -q "Traceback" && fallaron=$((fallaron + 1))
done
echo
echo "Comprobaciones que pasaron: $pasaron. Que fallaron: $fallaron."
[ "$fallaron" -eq 0 ]
