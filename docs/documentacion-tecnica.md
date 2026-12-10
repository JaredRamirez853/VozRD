# Documentación técnica de VozRD (VOZ-93 y VOZ-94)

## Introducción

Bajo esta premisa, el presente documento describe cómo está construido VozRD, con la intención de que una persona que no participó en el desarrollo pueda ponerlo en marcha, modificarlo y desplegarlo sin tener que deducir las decisiones a partir del código. Se abarcan la arquitectura general, la organización del backend y del frontend, las reglas de negocio que el servidor aplica por su cuenta, la forma de ejecutar las pruebas y los pasos para preparar un despliegue con datos de piloto. El contrato detallado de cada endpoint vive en [`api.md`](api.md) y el esquema de la base de datos en [`modelo-datos.md`](modelo-datos.md), por lo que aquí solo se resume lo necesario para entender cómo encajan las piezas.

Debe mencionarse que el sistema se diseñó con una prioridad clara, que es no perder un reporte aunque la señal falle. Gracias a esa decisión, buena parte de la complejidad se encuentra en el cliente (cola local, caché, service worker), y no tanto en el servidor, que se mantuvo deliberadamente sencillo.

## Desarrollo

### Arquitectura general

VozRD se compone de una aplicación de una sola página en React, una API REST en Node.js y una base de datos PostgreSQL. La aplicación se comunica con la API únicamente mediante rutas que empiezan con `/api`, y la API es la única pieza que habla con la base y con el servidor de correo. Debido a que el frontend usa rutas relativas, ambos pueden servirse desde el mismo origen, cosa que evita configurar CORS en producción y simplifica los enlaces de los correos.

```mermaid
flowchart LR
    N[Navegador o PWA] -->|/api| A[API Express]
    N -->|archivos estáticos| A
    A --> P[(PostgreSQL)]
    A --> C[Servidor SMTP]
    A --> F[Carpeta uploads]
    N --- Q[(IndexedDB y localStorage)]
```

| Capa | Tecnología | Detalle |
|---|---|---|
| Frontend | React 18, Vite 5, react-router-dom 6 | CSS propio sin librería de componentes |
| Mapas | Leaflet 1.9, markercluster, leaflet.heat | Zonas y marcadores dibujados con datos de la API |
| Offline | Service worker, IndexedDB, localStorage | Cola de envíos y copia de lo último consultado |
| Backend | Node 22, Express 4, módulos ES | Sin framework adicional ni ORM |
| Datos | PostgreSQL con el paquete `pg` | Consultas parametrizadas y sin PostGIS |
| Seguridad | JWT HS256, bcryptjs, multer | Contraseñas con hash, fotos validadas por contenido |
| Correo | nodemailer | Sin SMTP configurado, los correos se imprimen en consola |

La decisión de no usar PostGIS se tomó para que el esquema funcione en cualquier PostgreSQL. La pertenencia de un punto a una zona se calcula en Node con un algoritmo de punto en polígono sobre el GeoJSON guardado en cada zona, y la distancia entre reportes se calcula en la propia consulta SQL con la ley esférica de los cosenos. Esto resulta suficiente para el volumen de un municipio, aunque dejaría de serlo si se cubrieran decenas de miles de reportes activos, momento en que convendría pasar a índices espaciales.

### El backend

El servidor arranca en `backend/src/index.js`, que lee la configuración, abre el pool de conexiones y programa la revisión diaria de alertas. La aplicación Express se arma en `app.js`, separada del arranque para que las pruebas puedan levantarla sin abrir un puerto fijo. Las rutas se agrupan por tema en `src/routes`, la lógica compartida está en `src/servicios` y los utilitarios pequeños en `src/util`.

| Archivo | Responsabilidad |
|---|---|
| `routes/auth.js` | Registro, inicio de sesión, recuperación de contraseña y perfil |
| `routes/reportes.js` | Creación, consulta por código, bandeja, cambios de estado, marcas y reasignación |
| `routes/misReportes.js` | Lista, edición y cancelación de los reportes de una cuenta ciudadana |
| `routes/instituciones.js` | Registro, edición, cobertura e invitaciones |
| `routes/mapa.js`, `estadisticas.js`, `alertas.js` | Lectura agregada para el mapa público, el panel y las alertas |
| `servicios/asignacion.js` | Elige la institución según categoría y zona |
| `servicios/reportes.js` | Detección de posibles duplicados y armado del historial |
| `servicios/revision.js` | Revisión diaria que abre y cierra alertas |
| `servicios/notificaciones.js`, `correo.js` | Mensajes de cambio de estado y envío con reintentos |
| `middleware/auth.js`, `subirFotos.js` | Sesión por token, roles y carga de archivos |

Los errores esperados se lanzan como `ErrorApi(estado, mensaje, extras)` y un único manejador los convierte en la respuesta `{ error, campos? }`. Esto provoca que ninguna ruta tenga que armar sus propias respuestas de error, y que cualquier fallo inesperado termine en un 500 genérico sin exponer detalles internos.

#### Reglas que el servidor aplica

La creación de un reporte concentra casi todas las reglas. En primer lugar, se validan los campos y se rechaza con 400 lo que falte, con el detalle por campo. En segundo lugar, se comprueba que el punto caiga dentro de alguna zona cubierta, y si no, se responde 422 sin guardar nada. En tercer lugar, se busca la institución activa que cubre esa categoría en esa zona. Si no existe, el reporte se guarda igualmente con estado Sin asignar, de modo que ningún problema legítimo se pierde por un hueco de cobertura. Por último, se busca un posible duplicado, es decir, un reporte de la misma categoría a 50 metros o menos y de las últimas 48 horas, y solo se marca la sospecha, porque la decisión final le corresponde a una persona.

El límite de cinco reportes por hora para quien no tiene cuenta se calcula contando los reportes anónimos del mismo `dispositivoId`. Cuando el cliente no lo envía, se usa la IP como respaldo, y para que esa IP sea la real detrás de un proxy inverso debe definirse `TRUST_PROXY`. Además, la idempotencia se resuelve con el `clienteId` que genera el dispositivo: un segundo envío con el mismo identificador devuelve el reporte original con `repetido: true` en lugar de crear otro, que es lo que permite reintentar la cola sin riesgo.

El cambio de estado sigue una tabla de transiciones (en `api.md`) y se registra siempre en `historial_estados` con el autor y la hora. Una institución solo puede tocar los reportes asignados a ella, y el rol administrador es el único que reabre un reporte Resuelto o reasigna. Los reportes marcados como Falso o Duplicado salen del mapa y de las estadísticas, y tres falsos de una misma cuenta abren una alerta de reincidencia.

En cuanto a la seguridad, las contraseñas se guardan con bcrypt, cinco intentos fallidos bloquean la cuenta durante 15 minutos y la sesión se firma con `JWT_SECRET` y dura 8 horas. El enlace de recuperación guarda únicamente el hash del token, vence a los 30 minutos y solo sirve una vez. Las fotos no se aceptan por su extensión ni por el tipo que declara el navegador, sino por la firma binaria del archivo (JPEG, PNG o WebP), con un máximo de 5 MB cada una y entre una y tres por reporte. Las consultas SQL usan siempre parámetros, y las respuestas públicas, como el mapa y la consulta por código, omiten datos personales.

#### Correos

Cada correo se registra primero en la tabla `notificaciones` y luego se intenta enviar hasta tres veces con una espera creciente. El resultado queda guardado como enviado o fallido, con el último error. Un fallo de correo nunca interrumpe la acción que lo originó, cosa importante porque el cambio de estado de un reporte no debe depender de que el servidor SMTP esté disponible.

#### Alertas

Una vez al día, y al pedirlo el administrador, `revisarAlertas()` abre alertas por reportes Pendientes con más de 7 días sin cambios y por instituciones sin ingresar en 15 días, y cierra las que ya no aplican. Cada alerta nueva de reporte estancado genera además un correo de recordatorio para el encargado de la institución a la que se asignó el reporte, agrupado en un solo mensaje por institución. Un índice único parcial en la tabla `alertas` garantiza que no existan dos alertas abiertas por el mismo motivo y objeto, así que la revisión puede repetirse sin duplicar nada.

### El frontend

La aplicación arranca en `frontend/src/main.jsx`, donde se carga Leaflet de forma global antes que sus complementos, se registra el service worker (solo en producción) y se monta el router. Las rutas, el control de acceso por rol y la sesión están en `App.jsx`, `componentes/RutaProtegida.jsx` y `sesion.jsx`. Cuando la API responde 401 con una sesión guardada, la sesión se borra y la ruta protegida redirige a Ingresar recordando la pantalla de origen, así que quien vuelve a entrar regresa al mismo lugar.

Las pantallas viven en `src/paginas`, con las de panel en `src/paginas/panel`, y los componentes compartidos en `src/componentes`. Todas las pantallas que cargan datos resuelven los cuatro casos posibles (cargando, vacío, error y contenido), y los errores de red siempre ofrecen un botón para reintentar. Los estilos están en `src/estilos`, con las variables de color y espaciado en `base.css`, y la identidad (turquesa, marino y un ámbar reservado a lo que está En proceso o requiere atención) se describe en [`frontend/DESIGN.md`](../frontend/DESIGN.md). Los estados se distinguen por color y por forma, de manera que no dependan solo del color.

#### Trabajo sin conexión

Tres mecanismos se complementan. El service worker (`public/sw.js`) guarda los archivos de la compilación, las fotos y los mosaicos del mapa que ya se vieron, para que la aplicación abra sin red. La cola de envíos (`src/offline/cola.js`) guarda en IndexedDB cada reporte creado sin conexión, junto con sus fotos y su `clienteId`, y lo envía cuando regresa la señal. Y la caché de consultas (`src/offline/cache.js`) guarda en localStorage, separada por usuario, la última respuesta de Mis reportes y de cada reporte propio, con la fecha de descarga, para mostrarla con un aviso cuando no hay red. El mapa público no usa esa caché: sus puntos exigen conexión, aunque los mosaicos que ya se vieron los conserva el service worker. Los datos de la API en sí no se guardan en el service worker, y esto evita mostrar estados viejos como si fueran actuales.

### Pruebas

El backend tiene una suite de 107 pruebas con el ejecutor integrado de Node, que corren contra una base PostgreSQL real. Cada archivo de prueba crea un esquema temporal propio dentro de `TEST_DATABASE_URL`, carga allí las tablas y lo borra al terminar, de modo que no toca las tablas reales. Aun así, se recomienda apuntar a una base distinta de la de trabajo, debido a que se necesitan permisos para crear y borrar esquemas.

    cd backend
    TEST_DATABASE_URL="postgresql://usuario:clave@localhost:5432/vozrd_test" JWT_SECRET=prueba npm test

Las pruebas cubren los recorridos de cada rol de principio a fin: registro e inicio de sesión con bloqueo, recuperación de contraseña, creación de reportes con y sin cuenta, el límite anónimo, la idempotencia, la cobertura, los duplicados, la bandeja con filtros, cada transición de estado permitida y rechazada, las marcas de falso y duplicado, la reasignación, la cancelación, las estadísticas y su exportación, las alertas y el servicio del frontend compilado. El frontend no tiene pruebas automatizadas propias; su verificación se hizo con recorridos manuales de cada rol en el navegador, que se resumen en [`pruebas.md`](pruebas.md).

### Despliegue y carga de datos del piloto (VOZ-94)

El despliegue más sencillo es un solo proceso de Node que sirve la API y el frontend compilado, con una base PostgreSQL gestionada. Los pasos son los siguientes.

En primer lugar, se instalan las dependencias y se compila el frontend, ya que la carpeta `dist` no se versiona:

    cd frontend && npm ci && npm run build
    cd ../backend && npm ci

En segundo lugar, se crea el archivo `backend/.env` a partir de `.env.example`. Las variables obligatorias son `DATABASE_URL` y `JWT_SECRET`, y esta última debe ser un texto largo y único por entorno. Para que los correos salgan de verdad hay que definir `SMTP_HOST` (y, según el proveedor, `SMTP_PORT`, `SMTP_USER` y `SMTP_PASS`), con `CORREO_REMITENTE` como remitente. `FRONTEND_URL` debe ser la dirección pública, porque se usa en los enlaces de los correos y en CORS. Si hay un proxy inverso delante, se define `TRUST_PROXY` con el número de proxies.

| Variable | Obligatoria | Para qué sirve |
|---|---|---|
| `DATABASE_URL` | Sí | Conexión a PostgreSQL |
| `JWT_SECRET` | Sí | Firma de las sesiones y de las invitaciones |
| `FRONTEND_URL` | En producción | Enlaces de correos y origen permitido |
| `PORT` | No | Puerto del servidor, 4000 por defecto |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Para enviar correos | Servidor de correo saliente |
| `CORREO_REMITENTE` | No | Remitente de los correos |
| `LIMITE_ANONIMOS_HORA` | No | Reportes por hora sin cuenta, 5 por defecto |
| `TRUST_PROXY` | Detrás de un proxy | Número de proxies inversos |
| `FRONTEND_DIST` | No | Ruta del frontend compilado si no está junto al backend |
| `ADMIN_CORREO`, `ADMIN_CONTRASENA` | Solo al sembrar el piloto | Cuenta inicial de administración |

En tercer lugar, se prepara la base. Para un piloto con usuarios reales se usa el modo `piloto`, que crea el esquema y carga únicamente las cinco categorías, la zona del municipio y la cuenta de administración, sin reportes ni instituciones de ejemplo:

    cd backend
    ADMIN_CORREO=admin@ejemplo.com ADMIN_CONTRASENA='una-clave-larga' node db/seed.js piloto

Con `NODE_ENV=production` el sembrador se niega a ejecutarse salvo que se agregue `--forzar`, protección pensada para que nadie borre una base real por error. Para una demostración con datos de ejemplo se usa `node db/seed.js todo`, que carga 41 reportes en distintos estados y cuentas de prueba con la contraseña `Demo1234!`, datos que nunca deben llegar a producción.

En cuarto lugar, se arranca con `npm start` y se comprueba `GET /api/health`. A partir de ahí, el administrador ingresa con la cuenta sembrada y registra a cada institución desde Instituciones, y cada encargado recibe su enlace de invitación. Cargar otra zona o más categorías implica insertar filas en las tablas `zonas` (con el polígono GeoJSON en orden longitud y latitud) y `categorias`, porque el panel no tiene todavía pantallas para administrarlas.

#### Copias de respaldo y archivos

Debe hacerse una copia periódica de la base con `pg_dump`, y también de la carpeta `backend/uploads`, donde se guardan las fotos mientras no exista almacenamiento externo. En plataformas con disco efímero esa carpeta se pierde en cada despliegue, así que para un uso real conviene migrar las fotos a un almacenamiento de objetos (tarea VOZ-29, aún pendiente) antes de abrir el servicio al público.

### Limitaciones conocidas

Por honestidad con quien reciba el proyecto, estas son las limitaciones que se identificaron y que no se resolvieron. Las fotos se guardan en disco local, como se explicó. No se verificaron envíos de correo contra un servidor SMTP real, solo con un transporte de prueba, por lo que antes del piloto debe enviarse un correo real de recuperación de contraseña. Los mosaicos del mapa provienen de OpenStreetMap, cuya política de uso no está pensada para tráfico alto, de modo que un despliegue con muchos usuarios debería usar un proveedor de mosaicos propio. No hay cabeceras de seguridad adicionales (como las que añade Helmet) ni límite de peticiones general, y el límite por dispositivo depende de un identificador que el propio cliente genera, así que puede esquivarse y es un freno contra el descuido, no una defensa contra un ataque deliberado. La página de Privacidad es una propuesta de texto que requiere revisión legal. Por último, no existen pantallas para administrar zonas y categorías, ni para reenviar una invitación vencida. Esto último se resuelve hoy pidiendo al encargado que use Olvidé mi contraseña con el correo registrado, flujo que se comprobó de principio a fin con una cuenta recién invitada.

## Conclusión

En este documento se abarcó la arquitectura de VozRD, se habló acerca de la organización del backend y del frontend y se indagó en las reglas de negocio que el servidor aplica, desde la asignación automática hasta las alertas diarias, además de las variables, los comandos y los pasos para llevar el sistema a un piloto. Esto deja a la vista que la parte más delicada del proyecto no es el servidor, sino la experiencia sin conexión y la fidelidad de los datos que se muestran al ciudadano. Se piensa que, si hubiera habido más tiempo, el siguiente paso habría sido mover las fotos a un almacenamiento externo y escribir pruebas automatizadas para el frontend, dos mejoras que reducirían bastante el riesgo de un despliegue real.
