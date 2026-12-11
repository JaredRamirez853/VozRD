# VozRD

Plataforma web para que los ciudadanos de República Dominicana reporten problemas de su comunidad (baches, basura, alumbrado, apagones e inseguridad) y las instituciones los atiendan. Proyecto final de Introducción a la ingeniería de software, ITLA.

El municipio de la demostración es Santo Domingo de Guzmán (Distrito Nacional). Los datos de prueba están en `docs/datos-prueba/`.

## Qué incluye

El producto completo cubre las 15 historias de usuario, de HU-01 a HU-15, en cinco épicas.

Un ciudadano reporta sin cuenta o con ella, con una a tres fotos y su ubicación en el mapa. Recibe un código de seguimiento (`VRD-XXXXXX`) con el que consulta el estado y el historial, y si tiene cuenta puede editar o cancelar sus reportes mientras nadie los haya tomado. Los reportes hechos sin conexión se guardan en el dispositivo y se envían solos cuando vuelve la señal, y la aplicación se puede instalar como PWA.

El sistema asigna cada reporte a la institución que cubre su categoría y su zona, avisa de posibles duplicados y rechaza los puntos fuera del municipio. Cada institución trabaja desde una bandeja con filtros, cambia el estado con comentario o evidencia, marca reportes falsos o duplicados y consulta sus estadísticas. El administrador registra instituciones, resuelve conflictos de cobertura, reasigna reportes y revisa las alertas (reporte estancado, institución inactiva y reincidencia). Un mapa público muestra los reportes por estado, con agrupación y mapa de calor en las estadísticas.

## Estructura

    backend/         API en Node.js con Express y PostgreSQL
    demo/            Arranque de la demostración con PostgreSQL incluido
    frontend/        Aplicación en React con Vite (PWA)
    pruebas-e2e/     Recorridos en navegador con Playwright
    docs/            API, modelo de datos, manual, documentación técnica y pruebas
    .github/         Plantilla de pull request

## Demostración con un solo clic

Para ver la aplicación funcionando sin instalar PostgreSQL ni configurar nada, hace falta únicamente Node.js (la versión 22 es la probada; la 20 debería servir). En Windows se hace doble clic en `iniciar-demo.bat`; en Mac o Linux se ejecuta `./iniciar-demo.sh`. El arranque instala las dependencias la primera vez, levanta una base de datos propia (PostgreSQL incluido, guardada en `demo/.datos`), carga 41 reportes de ejemplo, enciende el servidor y abre `http://localhost:4000`. Con `--reiniciar` se borran y recargan los datos, y con `--reconstruir` se vuelve a compilar la aplicación web. En Windows, la carpeta del proyecto no debe tener tildes ni caracteres especiales en la ruta, porque el PostgreSQL incluido falla al crear su base (se comprobó con "Tecnológico" en la ruta). Lo más simple es una copia en `C:\VozRD`, fuera de OneDrive; el lanzador avisa si detecta el problema. El paso a paso para presentarla está en [`docs/guion-demostracion.md`](docs/guion-demostracion.md).

## Cómo correrlo en tu computadora

Necesitas Node.js 22 y PostgreSQL (se probó con la 16).

    # 1. Base de datos con datos de demostración
    createdb vozrd
    cd backend
    cp .env.example .env          # pon DATABASE_URL y un JWT_SECRET propio
    npm install
    node db/seed.js todo

    # 2. Backend en http://localhost:4000
    npm run dev

    # 3. Frontend en http://localhost:5173 (otra terminal)
    cd frontend
    npm install
    npm run dev

El sembrador crea un administrador, un encargado por institución y dos ciudadanos de prueba, todos con la contraseña `Demo1234!`: `admin@vozrd.test`, `encargado.ayuntamiento@vozrd.test`, `encargado.edesur@vozrd.test`, `encargado.policia@vozrd.test`, `ana.perez@vozrd.test` y `carlos.mejia@vozrd.test`. Son datos inventados y nunca deben usarse en producción.

Sin `SMTP_HOST` en el `.env`, los correos (códigos, recuperación de contraseña, invitaciones) no se envían: se imprimen en la consola del backend.

## Un solo proceso

Con el frontend compilado, la API también sirve la aplicación, que es la forma más simple de desplegarla:

    cd frontend && npm run build
    cd ../backend && npm start      # API y aplicación en http://localhost:4000

Los pasos del piloto (base sin datos de ejemplo, variables, copias de respaldo) están en [`docs/documentacion-tecnica.md`](docs/documentacion-tecnica.md).

## Pruebas

    cd backend
    TEST_DATABASE_URL="postgresql://usuario:clave@localhost:5432/vozrd_test" JWT_SECRET=prueba npm test

La suite del servidor tiene 107 pruebas. Los recorridos de navegador están en [`pruebas-e2e`](pruebas-e2e/README.md) y el informe completo en [`docs/pruebas.md`](docs/pruebas.md).

## Documentación

| Documento | Para quién |
|---|---|
| [`docs/manual-de-usuario.md`](docs/manual-de-usuario.md) | Ciudadanos, instituciones y administración |
| [`docs/documentacion-tecnica.md`](docs/documentacion-tecnica.md) | Quien mantenga o despliegue el sistema |
| [`docs/api.md`](docs/api.md) | Contrato de cada endpoint |
| [`docs/modelo-datos.md`](docs/modelo-datos.md) | Tablas, reglas y consultas de la base |
| [`docs/pruebas.md`](docs/pruebas.md) | Resultados de la regresión y lo que no se pudo verificar |
| [`frontend/DESIGN.md`](frontend/DESIGN.md) | Identidad visual |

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
