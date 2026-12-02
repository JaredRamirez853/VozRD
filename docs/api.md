# Contrato de la API (borrador para acordar el 2 de diciembre)

Estados: `PENDIENTE`, `EN_PROCESO`, `RESUELTO`. Errores: `{ "error": "mensaje", "campos": {} }`.

| Método y ruta | Sesión | Envía | Responde | Tarea |
| --- | --- | --- | --- | --- |
| POST /api/auth/login | No | email, password | token, user (id, nombre, rol, institucionId) | VOZ-15 |
| GET /api/categorias | No | | lista de id y nombre | VOZ-38 |
| POST /api/reportes | No | multipart: categoriaId, descripcion, lat, lng, fotos (1 a 3), email opcional | 201 con codigo y estado | VOZ-28 |
| GET /api/reportes/codigo/:codigo | No | | categoría, estado, fecha, historial | VOZ-33 |
| GET /api/institucion/reportes | Sí | filtros: estado, categoriaId, desde, hasta, sector | lista de reportes propios | VOZ-45 |
| GET /api/institucion/reportes/:id | Sí | | detalle; 403 si es de otra institución | VOZ-46 |
| PATCH /api/institucion/reportes/:id/estado | Sí | multipart: estado, comentario, evidencia | reporte actualizado | VOZ-50 |
| GET /api/publico/reportes | No | filtros: categoriaId, estado | id, categoría, estado, lat, lng, fecha, foto | VOZ-66 |

Códigos de error: 400 datos inválidos, 401 sin sesión, 403 sin permiso, 404 no existe, 409 cambio de estado no permitido, 422 fuera del municipio.

El endpoint público y la consulta por código nunca devuelven nombre, correo ni teléfono.
