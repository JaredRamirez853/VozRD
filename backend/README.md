# Backend

API REST en Node.js con Express y PostgreSQL. Todas las rutas empiezan con `/api`.

    cp .env.example .env
    npm install
    npm run dev      # http://localhost:4000
    npm test

Estructura: `src/app.js` registra las rutas, `src/routes/` tiene un archivo por módulo y `src/db.js` expone la conexión a PostgreSQL. El contrato de cada endpoint está en `../docs/api.md`.

## Crear las tablas

Primero `db/schema.sql` y después `db/ajustes-reportes.sql`, que agrega lo que necesita la API de reportes sin borrar datos.

## Pruebas con base de datos

Las pruebas de la API necesitan una base PostgreSQL. Crean un esquema temporal y lo borran al final, así que no tocan las tablas reales. Sin `TEST_DATABASE_URL` se omiten.

    docker run -d --name vozrd-db -e POSTGRES_USER=vozrd -e POSTGRES_PASSWORD=vozrd -e POSTGRES_DB=vozrd -p 127.0.0.1:5433:5432 postgres:16-alpine

    # PowerShell
    $env:TEST_DATABASE_URL = "postgresql://vozrd:vozrd@localhost:5433/vozrd"; npm test

    # Mac, Linux o Git Bash
    TEST_DATABASE_URL=postgresql://vozrd:vozrd@localhost:5433/vozrd npm test
