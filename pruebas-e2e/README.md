# Recorridos de extremo a extremo

Seis guiones de Playwright que usan la aplicación como lo haría cada rol, en un navegador real. Cubren las páginas públicas, el reporte anónimo, el ciudadano con cuenta, la institución, el administrador y la vista móvil con teclado y sin conexión. Cada comprobación imprime `PASS` o `FAIL`.

## Cómo correrlos

Se necesita Python 3 con `playwright` y `pillow`, Chrome o Chromium, y `psql`.

    pip install playwright pillow
    cd backend && node db/seed.js todo          # base de demostración
    cd ../frontend && npm run build
    cd ../backend && PORT=4173 FRONTEND_URL=http://localhost:4173 JWT_SECRET=demo npm start
    E2E_DATABASE_URL="$DATABASE_URL" pruebas-e2e/ejecutar.sh

La aplicación debe estar sirviéndose en `http://localhost:4173` (otra dirección con `E2E_URL`). Si el navegador no se encuentra solo, se indica con `E2E_CHROME`. Las capturas quedan en `pruebas-e2e/capturas` (o en `E2E_CAPTURAS`) y no se versionan.

## Antes de cada corrida

Los recorridos crean, resuelven y desactivan cosas, así que se reinicia la demostración con `node db/seed.js datos`. Los guiones leen de la base los códigos de reportes sembrados, por eso necesitan `E2E_DATABASE_URL`.

## Errores de consola esperados

Algunos recorridos provocan a propósito un 404 (código inexistente), un 403 (reporte de otra institución) y un 409 (conflicto de cobertura), y el navegador los registra en la consola. También aparece un aviso de Canvas2D de `leaflet.heat`. Sin internet fallan los mosaicos del mapa, pero los guiones los ignoran.
