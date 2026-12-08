# Modelo de datos (VOZ-20)

Responsable: Roinis Sanchez. Base de datos: PostgreSQL. El script que crea todo está en [`backend/db/schema.sql`](../backend/db/schema.sql).

Para crear las tablas en tu base local o en la compartida:

    psql "$DATABASE_URL" -f backend/db/schema.sql

El script borra y vuelve a crear las tablas, así que **no lo corras sobre la base compartida sin avisar en el grupo**.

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
    reportes ||--o{ historial_estados : registra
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
| `reportes` | El reporte con foto, ubicación, código, estado e institución asignada | HU-04 a HU-07 | Waldin, Yohanser |
| `historial_estados` | Cada cambio de estado con quién, cuándo, comentario y evidencia | HU-08 | Waldin, Solin |
| `notificaciones` | Correos enviados, fallidos y sus reintentos | HU-09 | Yohanser |

## Columnas importantes

**usuarios**: `correo` es único sin importar mayúsculas. `contrasena_hash` guarda el hash (bcrypt), nunca la contraseña. `institucion_id` solo se llena cuando el rol es `institucion`. `intentos_fallidos` y `bloqueado_hasta` sirven para el bloqueo de HU-02. `recibir_avisos` es la opción del perfil (VOZ-58).

**reportes**:
- `codigo`: único, formato `VRD-XXXXXX` como en `docs/api.md`.
- `latitud`, `longitud`: con 6 decimales (unos 10 cm de precisión).
- `foto_url`: enlace a la foto en el almacenamiento externo (VOZ-29), no el archivo.
- `usuario_id` vacío = reporte anónimo. `dispositivo_id` sirve para el límite de envíos anónimos (VOZ-34).
- `zona_id` e `institucion_id` vacíos = el punto cae fuera de la cobertura del municipio (VOZ-40).
- `estado`: solo `Pendiente`, `En atención`, `Resuelto` o `Rechazado`. La base rechaza cualquier otro valor.

**historial_estados**: `estado_anterior` va vacío en el primer registro (cuando se crea el reporte). `usuario_id` vacío = cambio hecho por el sistema.

## Reglas que ya aplica la base

- No puede haber dos instituciones con el mismo nombre (sin importar mayúsculas).
- No puede haber dos usuarios con el mismo correo.
- Una misma categoría en una misma zona solo la cubre una institución. Si se intenta repetir, la base da error: ese es el "conflicto" de HU-03.
- Un estado que no está en la lista da error.

## Reglas que van en la API (no en la base)

- Que un reporte `Resuelto` o `Rechazado` no vuelva a cambiar (Waldin, VOZ-50).
- Guardar una fila en `historial_estados` cada vez que cambia el estado, y otra al crear el reporte (Waldin).
- Saber en qué zona cae un punto (Waldin, VOZ-39).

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

Límite anónimo (VOZ-34), reportes del dispositivo en las últimas 24 horas:

    SELECT count(*) FROM reportes
    WHERE dispositivo_id = $1 AND usuario_id IS NULL AND creado_en > now() - interval '24 hours';
