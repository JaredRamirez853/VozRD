# VozRD

Plataforma web para que los ciudadanos de República Dominicana reporten problemas de su comunidad (basura, baches, alumbrado, agua) y las instituciones los atiendan. Proyecto final de Introducción a la ingeniería de software, ITLA.

El municipio de la demostración es Santo Domingo de Guzmán (Distrito Nacional). Los datos de prueba están en `docs/datos-prueba/`.

Este repositorio contiene el MVP de los Sprints 1 a 3 (HU-01 a HU-09), que se presenta el viernes 11 de diciembre de 2026.

## Estructura

    backend/    API en Node.js con Express y PostgreSQL
    frontend/   Aplicación en React con Vite
    docs/       Contrato de la API y modelo de datos
    .github/    Plantilla de pull request

## Cómo correrlo en tu computadora

Necesitas Node.js 20 o superior. Cada módulo se instala por separado.

    # Terminal 1: backend en http://localhost:4000
    cd backend
    cp .env.example .env
    npm install
    npm run dev

    # Terminal 2: frontend en http://localhost:5173
    cd frontend
    npm install
    npm run dev

Para comprobar que todo está conectado, abre http://localhost:5173. La página debe decir que el servidor responde. También puedes abrir http://localhost:4000/api/health.

El servidor arranca sin base de datos, pero las rutas que la usan responden 503. Para trabajar con datos, levanta la base local con los datos de prueba siguiendo [backend/README.md](backend/README.md#base-local-con-datos-de-prueba) y pon la cadena de conexión en `DATABASE_URL` dentro de `backend/.env`.

## Cómo trabajamos

Lee [CONTRIBUTING.md](CONTRIBUTING.md). Resumen: nadie sube a `main`, una rama por tarea, commits que empiezan con la clave de la tarea y un pull request revisado por alguien de otro módulo.

## Equipo

| Rol | Responsable |
|---|---|
| Product Owner | Jared Ramirez Sosa |
| Scrum Master | Pedro Emmanuel Rosario Sánchez |
| Base de datos e infraestructura | Roinis Sanchez |
| Backend: API de reportes | Waldin Ceballos Ramirez |
| Backend: usuarios, bandeja y avisos | Yohanser Ruben Arias Lopez |
| Frontend ciudadano | Jolfreilyn Amancio |
| Frontend del panel institucional | Solin Alexander Mordan |
| Diseño UX/UI | Juan Francisco Jimenez |
| QA y documentación | Jeremy Benjamin Rubio |

El detalle de tareas y fechas está en el Excel de organización del equipo y en los issues de este repositorio.
