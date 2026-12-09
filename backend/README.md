# Backend

API REST en Node.js con Express y PostgreSQL. Todas las rutas empiezan con `/api`.

    cp .env.example .env
    npm install
    npm run dev      # http://localhost:4000
    npm test

Estructura: `src/app.js` registra las rutas, `src/routes/` tiene un archivo por módulo y `src/db.js` expone la conexión a PostgreSQL. El contrato de cada endpoint está en `../docs/api.md`.

## Crear las tablas

Primero `db/schema.sql` y después `db/ajustes-reportes.sql`, que agrega lo que necesita la API de reportes sin borrar datos. Para tener datos con qué trabajar, al final `db/datos-prueba.sql` (VOZ-38).

## Base local con datos de prueba

Así `/api/health` dice `ok` y las pantallas tienen categorías, la zona del Distrito Nacional, las 3 instituciones, los usuarios y los 5 reportes de `docs/datos-prueba`. Se hace una sola vez; el contenedor sirve también para las pruebas.

    docker run -d --name vozrd-db -e POSTGRES_USER=vozrd -e POSTGRES_PASSWORD=vozrd -e POSTGRES_DB=vozrd -p 127.0.0.1:5433:5432 postgres:16-alpine

    # PowerShell, desde la carpeta backend
    Get-Content db/schema.sql, db/ajustes-reportes.sql, db/datos-prueba.sql | docker exec -i vozrd-db psql -q -U vozrd -d vozrd

    # Mac, Linux o Git Bash, desde la carpeta backend
    cat db/schema.sql db/ajustes-reportes.sql db/datos-prueba.sql | docker exec -i vozrd-db psql -q -U vozrd -d vozrd

En `backend/.env` pon `DATABASE_URL=postgresql://vozrd:vozrd@localhost:5433/vozrd` y reinicia `npm run dev`.

Todos los usuarios de prueba entran con la contraseña `Demo1234!`: `admin@vozrd.test` (administrador), `encargado.ayuntamiento@vozrd.test`, `encargado.edesur@vozrd.test`, `encargado.policia@vozrd.test` (institución) y `ana.perez@vozrd.test` (ciudadana).

Para volver a los datos de prueba originales basta con correr otra vez solo `db/datos-prueba.sql`: borra los datos y los carga de nuevo. Las fotos de los reportes de ejemplo apuntan a archivos que no existen, así que se ven vacías.

## Pruebas con base de datos

Las pruebas de la API necesitan una base PostgreSQL. Crean un esquema temporal y lo borran al final, así que no tocan las tablas reales. Sin `TEST_DATABASE_URL` se omiten.

    docker run -d --name vozrd-db -e POSTGRES_USER=vozrd -e POSTGRES_PASSWORD=vozrd -e POSTGRES_DB=vozrd -p 127.0.0.1:5433:5432 postgres:16-alpine

    # PowerShell
    $env:TEST_DATABASE_URL = "postgresql://vozrd:vozrd@localhost:5433/vozrd"; npm test

    # Mac, Linux o Git Bash
    TEST_DATABASE_URL=postgresql://vozrd:vozrd@localhost:5433/vozrd npm test
