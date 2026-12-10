# Modelo de datos (VOZ-20)

Responsable: Roinis Sanchez. Base de datos: PostgreSQL. El script que crea todo está en [`backend/db/schema.sql`](../backend/db/schema.sql).

El esquema final se arma con tres scripts que se corren en este orden: `schema.sql` (tablas base), `ajustes-reportes.sql` (fotos múltiples, correo de contacto, estados) y `ajustes-completo.sql` (estados finales, alertas, recuperación de contraseña, idempotencia y duplicados). Los dos ajustes no borran datos y se pueden repetir. Lo normal es no correrlos a mano, sino usar el sembrador:

    node db/seed.js esquema   crea las tablas
    node db/seed.js datos     vacía y carga la demostración
    node db/seed.js todo      las dos cosas
    node db/seed.js piloto    esquema, categorías, zona y una cuenta de administración (ADMIN_CORREO y ADMIN_CONTRASENA)

`esquema`, `todo` y `piloto` borran las tablas, así que no se deben correr sobre una base con datos reales. Con `NODE_ENV=production` el sembrador se niega a trabajar salvo que se agregue `--forzar`.

## Diagrama

```mermaid
erDiagram
    roles ||--o{ usuarios : tiene
    instituciones ||--o{ usuarios : "empleados (rol institucion)"
    instituciones ||--o{ cobertura : cubre
    categorias ||--o{ cobertura : ""
    zonas ||--o{ cobertura : ""
    categorias ||--o{ reportes : clasifica
    zonas ||--o{ reportes : ubica
    instituciones ||--o{ reportes : "asignado a"
    usuarios |o--o{ reportes : "crea (vacío = anónimo)"
    reportes ||--o{ reporte_fotos : "tiene de 1 a 3"
    reportes |o--o{ reportes : "duplicado de"
    reportes ||--o{ historial_estados : registra
    reportes ||--o{ alertas : "puede abrir"
    instituciones ||--o{ alertas : "puede abrir"
    usuarios ||--o{ alertas : "puede abrir"
    usuarios ||--o{ restablecimientos : "pide enlaces"
    usuarios |o--o{ historial_estados : "hace el cambio"
    reportes ||--o{ notificaciones : genera
```

## Tablas

| Tabla | Para qué sirve | Historia | Quién la usa |
|---|---|---|---|
| `roles` | `ciudadano`, `institucion`, `administrador` (ya vienen cargados) | HU-01, HU-02 | Yohanser |
| `usuarios` | Cuentas con contraseña cifrada, rol, bloqueo por intentos y si quiere avisos | HU-01, HU-02, HU-09 | Yohanser |
| `instituciones` | Ayuntamiento, EDEESTE, etc. Se desactivan con `activa = false`, no se borran | HU-03 | Waldin, Solin |
| `categorias` | Basura, Baches, Alumbrado, Agua... | HU-03 | Waldin |
| `zonas` | Zonas del municipio con su polígono en GeoJSON | HU-06 | Waldin |
| `cobertura` | Qué institución atiende qué categoría en qué zona | HU-03, HU-06 | Waldin |
| `reportes` | El reporte con ubicación, código, estado e institución asignada | HU-04 a HU-07, HU-10, HU-12, HU-14 | Waldin, Yohanser |
| `reporte_fotos` | De una a tres fotos por reporte, con su orden | HU-04 | Waldin |
| `historial_estados` | Cada cambio de estado con quién, cuándo, comentario y evidencia | HU-08 | Waldin, Solin |
| `notificaciones` | Correos enviados, fallidos y sus reintentos. `reporte_id` va vacío en los correos de cuenta | HU-09 | Yohanser |
| `restablecimientos` | Enlaces de recuperación de contraseña: se guarda el hash del token, no el token | HU-02 | Yohanser |
| `alertas` | Reporte estancado, institución inactiva y reincidencia, abiertas o cerradas | HU-15 | Solin |

## Columnas importantes

**usuarios**: `correo` es único sin importar mayúsculas. `contrasena_hash` guarda el hash (bcrypt), nunca la contraseña. `institucion_id` solo se llena cuando el rol es `institucion`. `intentos_fallidos` y `bloqueado_hasta` sirven para el bloqueo de HU-02: cinco intentos seguidos bloquean la cuenta 15 minutos. `ultimo_acceso` alimenta la alerta de institución inactiva. `recibir_avisos` es la opción del perfil (VOZ-58).

**reportes**:
- `codigo`: único, formato `VRD-XXXXXX` como en `docs/api.md`.
- `latitud`, `longitud`: con 6 decimales (unos 10 cm de precisión).
- `foto_url`: columna heredada del esquema base que ya no se usa. Las fotos viven en `reporte_fotos`.
- `sector`: texto libre de quien reporta, para filtrar la bandeja. `correo_contacto`: correo opcional de quien reporta sin cuenta.
- `cliente_id`: lo genera el dispositivo para que un reenvío no cree un reporte repetido (índice único parcial, solo cuando no es nulo).
- `posible_duplicado_de` y `duplicado_de`: apuntan a otro reporte. El primero es una sospecha que decide la institución; el segundo es un duplicado confirmado.
- `usuario_id` vacío = reporte anónimo. `dispositivo_id` sirve para el límite de envíos anónimos (VOZ-34).
- `zona_id` e `institucion_id` vacíos = el punto cae fuera de la cobertura del municipio (VOZ-40).
- `estado`: `Pendiente`, `En proceso`, `Resuelto`, `Sin asignar`, `Cancelado`, `Falso` o `Duplicado`. La base rechaza cualquier otro valor.

**historial_estados**: `estado_anterior` va vacío en el primer registro (cuando se crea el reporte). `usuario_id` vacío = cambio hecho por el sistema o por quien reportó sin cuenta. `evidencia_url` guarda la foto que se adjunta al resolver.

**alertas**: un índice único parcial impide que haya dos alertas abiertas por el mismo motivo y el mismo objeto, de modo que la revisión diaria no duplica avisos.

## Reglas que ya aplica la base

- No puede haber dos instituciones con el mismo nombre (sin importar mayúsculas).
- No puede haber dos usuarios con el mismo correo.
- Una misma categoría en una misma zona solo la cubre una institución. Si se intenta repetir, la base da error: ese es el "conflicto" de HU-03.
- Un estado que no está en la lista da error.

## Reglas que van en la API (no en la base)

- Qué cambios de estado son válidos y quién puede hacerlos (tabla en `docs/api.md`). Solo el administrador reabre un reporte `Resuelto`.
- Guardar una fila en `historial_estados` cada vez que cambia el estado, y otra al crear el reporte.
- Saber en qué zona cae un punto y rechazar con 422 los que quedan fuera.
- El límite de cinco reportes por hora por dispositivo para quien no tiene cuenta, y el de tres envíos del código por correo.
- Detectar posibles duplicados: misma categoría, 50 metros o menos y 48 horas o menos.

## Cómo encontrar la zona y la institución de un reporte

El polígono se guarda en GeoJSON, con las coordenadas en orden `[longitud, latitud]`:

    { "type": "Polygon", "coordinates": [[[-69.90, 18.40], [-69.80, 18.40], [-69.80, 18.50], [-69.90, 18.50], [-69.90, 18.40]]] }

La API revisa en qué polígono cae el punto (con una función de punto en polígono en Node) y luego busca la institución:

    SELECT c.institucion_id
    FROM cobertura c JOIN instituciones i ON i.id = c.institucion_id
    WHERE c.categoria_id = $1 AND c.zona_id = $2 AND i.activa;

No usamos PostGIS para que el script funcione en cualquier PostgreSQL. Si hiciera falta, se puede agregar en una segunda fase.

## Consultas de ejemplo

Bandeja de una institución (HU-07):

    SELECT r.codigo, c.nombre AS categoria, r.estado, r.creado_en
    FROM reportes r JOIN categorias c ON c.id = r.categoria_id
    WHERE r.institucion_id = $1 AND ($2::text IS NULL OR r.estado = $2)
    ORDER BY r.creado_en DESC
    LIMIT 20 OFFSET $3;

Límite anónimo (VOZ-34), reportes del dispositivo en la última hora:

    SELECT count(*) FROM reportes
    WHERE dispositivo_id = $1 AND usuario_id IS NULL AND creado_en > now() - interval '1 hour';
