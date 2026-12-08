# Backend

API REST en Node.js con Express y PostgreSQL. Todas las rutas empiezan con `/api`.

    cp .env.example .env
    npm install
    npm run dev      # http://localhost:4000
    npm test

Estructura: `src/app.js` registra las rutas, `src/routes/` tiene un archivo por módulo y `src/db.js` expone la conexión a PostgreSQL. El contrato de cada endpoint está en `../docs/api.md`.
