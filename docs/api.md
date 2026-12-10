# Contrato de la API

Todas las rutas empiezan con `/api`. Las respuestas son JSON, salvo la exportación en CSV. Las rutas protegidas piden el encabezado `Authorization: Bearer <token>`. El token se firma con `JWT_SECRET` (HS256), dura 8 horas y lleva `{ id, rol, institucionId }`.

Los errores tienen la forma `{ "error": "mensaje" }`. Cuando falla una validación, la respuesta 400 agrega `campos` con qué corregir en cada uno:

    { "error": "Hay campos por corregir", "campos": { "correo": "Escribe un correo válido" } }

Códigos que se usan: 400 validación, 401 sin sesión o sesión vencida, 403 sin permiso, 404 no existe (también cuando el reporte es de otra persona), 409 la acción choca con el estado actual, 422 ubicación fuera de la cobertura, 429 límite alcanzado.

Quien cambie un endpoint actualiza este archivo en el mismo pull request.

## Resumen de rutas

| Método | Ruta | Qué hace | Acceso | Historia |
|---|---|---|---|---|
| GET | /api/health | Estado del servidor y de la base | Público | Base |
| GET | /api/categorias | Categorías de reportes | Público | HU-03 |
| GET | /api/zonas | Zonas cubiertas, con su contorno | Público | HU-06 |
| POST | /api/auth/register | Registro de ciudadano | Público | HU-01 |
| POST | /api/auth/login | Inicio de sesión | Público | HU-02 |
| POST | /api/auth/forgot-password | Pide el enlace de recuperación | Público | HU-02 |
| POST | /api/auth/reset-password | Crea una contraseña nueva con el enlace | Público | HU-02 |
| GET | /api/auth/me | Perfil de la sesión | Con sesión | HU-09 |
| PATCH | /api/auth/me | Cambia nombre o avisos por correo | Con sesión | HU-09 |
| POST | /api/reportes | Crea un reporte con fotos y ubicación | Público o ciudadano | HU-04 |
| GET | /api/reportes/codigo/:codigo | Consulta por código de seguimiento | Público | HU-05 |
| POST | /api/reportes/codigo/:codigo/correo | Envía el código a un correo | Público | HU-05 |
| GET | /api/reportes | Bandeja con filtros y paginación | Institución, administrador | HU-07 |
| GET | /api/reportes/:id | Detalle para el panel | Institución, administrador | HU-07 |
| PATCH | /api/reportes/:id/estado | Cambia el estado | Institución, administrador | HU-08 |
| PATCH | /api/reportes/:id/marca | Marca como falso o duplicado | Institución, administrador | HU-13, HU-14 |
| PATCH | /api/reportes/:id/asignacion | Reasigna a otra institución | Administrador | HU-06 |
| GET | /api/mis-reportes | Reportes del ciudadano | Ciudadano | HU-09 |
| GET | /api/mis-reportes/:id | Detalle de un reporte propio | Ciudadano | HU-09 |
| PATCH | /api/mis-reportes/:id | Edita un reporte propio | Ciudadano | HU-10 |
| POST | /api/mis-reportes/:id/cancelar | Cancela un reporte propio | Ciudadano | HU-10 |
| GET | /api/mapa | Puntos del mapa público | Público | HU-11 |
| GET | /api/instituciones | Lista de instituciones | Administrador | HU-03 |
| POST | /api/instituciones | Registra una institución | Administrador | HU-03 |
| PATCH | /api/instituciones/:id | Edita o desactiva una institución | Administrador | HU-03 |
| POST | /api/instituciones/invitacion | El encargado crea su contraseña | Público | HU-03 |
| GET | /api/estadisticas | Cifras del panel | Institución, administrador | HU-13 |
| GET | /api/estadisticas/exportar | Descarga en CSV | Institución, administrador | HU-13 |
| GET | /api/alertas | Alertas del sistema | Administrador | HU-15 |
| PATCH | /api/alertas/:id/cerrar | Marca una alerta como revisada | Administrador | HU-15 |
| POST | /api/alertas/revisar | Ejecuta la revisión de alertas ahora | Administrador | HU-15 |

Las fotos se sirven desde `/api/uploads/...` mientras no exista almacenamiento externo (VOZ-29).

## Autenticación

Registro. Devuelve un token para que la sesión empiece sin otro paso:

    POST /api/auth/register
    { "nombre": "Ana Pérez", "correo": "ana@correo.com", "contrasena": "mínimo 8 caracteres" }
    201 { "id": 1, "nombre": "Ana Pérez", "rol": "ciudadano", "token": "..." }

Inicio de sesión:

    POST /api/auth/login
    { "correo": "ana@correo.com", "contrasena": "..." }
    200 { "token": "...", "rol": "ciudadano",
          "usuario": { "id": 1, "nombre": "Ana Pérez", "correo": "...", "rol": "ciudadano",
                       "institucionId": null, "institucion": null, "recibirAvisos": true } }

Una cuenta de institución desactivada no entra. El mensaje de error no distingue entre correo desconocido y contraseña equivocada.

Recuperación. `forgot-password` responde siempre lo mismo, exista o no el correo, para no revelar quién tiene cuenta. El enlace dura 30 minutos:

    POST /api/auth/forgot-password   { "correo": "ana@correo.com" }
    200 { "mensaje": "..." }
    POST /api/auth/reset-password    { "token": "...", "contrasena": "nueva" }
    200 { "mensaje": "Tu contraseña se cambió. Ya puedes iniciar sesión." }

Perfil. `PATCH /api/auth/me` acepta `nombre` y `recibirAvisos` (booleano) y devuelve el perfil completo.

## Reportes públicos

Crear un reporte. Se envía como `multipart/form-data`. Con token el reporte queda ligado a la cuenta; sin token es anónimo:

    POST /api/reportes
    categoriaId, descripcion (mínimo 10 caracteres), latitud, longitud
    fotos            de 1 a 3 archivos JPG, PNG o WebP de hasta 5 MB, el campo se repite por archivo
    sector           opcional, calle o referencia
    correo           opcional, para avisar a quien reporta sin cuenta
    dispositivoId    opcional, texto que el navegador guarda; lo usa el límite anónimo
    clienteId        opcional, identificador del envío para que un reintento no duplique
    201 { "id": 10, "codigo": "VRD-A1B2C3", "estado": "Pendiente", "creadoEn": "...", "institucion": "Ayuntamiento" }

Reglas que aplican:

- La institución se asigna sola según categoría y zona. Si no hay una activa, `estado` es `"Sin asignar"` e `institucion` es `null`.
- Un reporte anónimo cuenta contra un límite de 5 por hora por dispositivo (variable `LIMITE_ANONIMOS_HORA`). Al pasarlo responde 429 con `reintentarEnMinutos`.
- Repetir el mismo `clienteId` no crea otro reporte: responde 200 con `"repetido": true` y el reporte original. Así funciona el envío desde la cola sin conexión.
- Un punto fuera del municipio responde `422 { "error": "...", "campos": { "ubicacion": "..." } }` y no guarda nada.
- Si ya existe un reporte de la misma categoría a 50 metros o menos en las últimas 48 horas, el nuevo queda con `posibleDuplicado` para la institución. No se descarta nada solo.

Consulta por código. El código se acepta en minúsculas. No incluye datos personales:

    GET /api/reportes/codigo/VRD-A1B2C3
    200 { "codigo": "VRD-A1B2C3", "estado": "Pendiente", "categoria": "Baches", "institucion": "Ayuntamiento", "creadoEn": "...",
          "historial": [{ "estado": "Pendiente", "comentario": null, "evidenciaUrl": null, "autor": "...", "fecha": "..." }] }
    404 { "error": "No se encontró ningún reporte con ese código" }

Si el reporte es un duplicado, la respuesta toma el estado y el historial del original y agrega `unidoA` con el código de ese original.

Enviar el código por correo: `POST /api/reportes/codigo/:codigo/correo` con `{ "correo": "..." }`. Hasta 3 envíos por reporte; el cuarto responde 429.

## Panel de instituciones y administración

Bandeja. La institución solo ve lo asignado a ella; el administrador ve todo:

    GET /api/reportes?estado=&categoriaId=&desde=&hasta=&sector=&q=&institucionId=&pagina=1&limite=20
    200 { "datos": [{ "id", "codigo", "estado", "descripcion", "sector", "latitud", "longitud", "creadoEn",
                      "categoriaId", "categoria", "institucion", "posibleDuplicado", "foto" }],
          "total": 29, "pagina": 1, "paginas": 2 }

`desde` y `hasta` van como `AAAA-MM-DD` según la hora de República Dominicana. `q` busca por código o por palabras de la descripción. `institucionId` lo usa solo el administrador y acepta `ninguna` para los reportes sin institución. `limite` llega hasta 100.

Detalle: `GET /api/reportes/:id` agrega `fotos`, `historial` con autor y rol, `posibleDuplicado` (`{ id, codigo, estado, sector, creadoEn }`), `vinculados`, `original`, `institucionId`, `zona` y `anonimo`. Un reporte de otra institución responde 403.

Cambio de estado. Se envía como `multipart/form-data` para poder adjuntar una foto de evidencia:

    PATCH /api/reportes/10/estado
    estado, comentario, evidencia (un archivo)
    200 { "id": 10, "estado": "En proceso", "comentario": "...", "evidenciaUrl": null }

| Desde | Se puede pedir | Condición |
|---|---|---|
| Pendiente | En proceso | Comentario opcional |
| En proceso | Resuelto | Comentario o foto de evidencia en `campos.evidencia` |
| Pendiente o En proceso | No corresponde | Comentario obligatorio. El reporte queda Sin asignar y vuelve al administrador |
| Resuelto | Pendiente | Solo el administrador puede reabrir |
| Sin asignar | Nada | El administrador lo asigna con `/asignacion` |

Un cambio no permitido responde 409. Cada cambio guarda quién lo hizo y cuándo. Quien reportó recibe un correo si dejó uno o tiene cuenta con avisos activos.

Marcar un reporte. Solo si está Pendiente, En proceso o Sin asignar. Sale del mapa y de las estadísticas, y queda en el historial:

    PATCH /api/reportes/10/marca
    { "tipo": "falso", "motivo": "mínimo 5 caracteres" }
    { "tipo": "duplicado", "duplicadoDe": 7, "motivo": "opcional" }

El original debe ser de la misma categoría y seguir activo. Cuando una cuenta acumula 3 reportes falsos se abre una alerta de reincidencia.

Reasignar: `PATCH /api/reportes/10/asignacion` con `{ "institucionId": 2 }`. No aplica a reportes Resuelto, Cancelado, Falso o Duplicado. El reporte pasa a Pendiente en la institución nueva.

## Instituciones

Registrar. Crea también la cuenta del encargado con ese correo y envía la invitación:

    POST /api/instituciones
    { "nombre": "Edesur", "correo": "encargado@edesur.com", "telefono": "opcional", "categorias": [4], "zonas": [1] }
    201 { "id": 3, "nombre": "Edesur", "correo": "...", "telefono": null, "activa": true, "sinActividad": false,
          "cobertura": [{ "categoriaId": 4, "categoria": "Apagones", "zonaId": 1, "zona": "..." }],
          "enlaceInvitacion": "http://localhost:5173/crear-contrasena?token=..." }

Si otra institución activa ya cubre una combinación de categoría y zona, no se guarda nada y se avisa:

    409 { "error": "...", "conflictos": [{ "categoriaId", "categoria", "zonaId", "zona", "institucionId", "institucion" }] }

Para confirmar se repite la petición con `"principal": "nueva"` (la nueva reemplaza a la otra) o `"principal": "actual"` (se respeta la existente).

`GET /api/instituciones` devuelve la lista con la misma forma, sin `enlaceInvitacion`. `PATCH /api/instituciones/:id` acepta los mismos campos más `activa`; desactivar impide el inicio de sesión del encargado y la asignación de reportes nuevos.

Aceptar la invitación. El enlace vence en 7 días y sirve una sola vez:

    POST /api/instituciones/invitacion
    { "token": "el del enlace", "contrasena": "mínimo 8 caracteres" }
    200 { "correo": "encargado@edesur.com" }

## Ciudadano

`GET /api/mis-reportes?estado=` devuelve `{ "datos": [...], "total": n }` con código, estado, descripción, sector, categoría, institución, fechas, `editable` y la primera foto. El detalle agrega historial y, si el reporte fue unido a otro, `unidoA`.

Solo se puede editar o cancelar mientras el reporte esté Pendiente o Sin asignar:

    PATCH /api/mis-reportes/10      multipart: categoriaId, descripcion, sector, latitud, longitud, quitarFotos (ids), fotos (nuevas)
    POST  /api/mis-reportes/10/cancelar   { "motivo": "opcional" }

Después de ese punto responde 409. Un reporte ajeno responde 404.

## Mapa público

    GET /api/mapa?categoriaId=&estado=&desde=&hasta=
    200 { "datos": [{ "id", "estado", "categoriaId", "categoria", "fecha", "latitud", "longitud", "foto" }], "total": 36, "limite": 2000 }

Solo trae lo que no identifica a nadie: sin código, descripción ni autor. Excluye Cancelado, Falso y Duplicado.

## Estadísticas y alertas

    GET /api/estadisticas?desde=&hasta=&categoriaId=&institucionId=
    200 { "rango": { "desde", "hasta" }, "total": 22, "sinDatos": false,
          "estados": { "Pendiente": 3, "En proceso": 8, "Resuelto": 11, "Sin asignar": 0 }, "descartados": 7,
          "horasPromedioRespuesta": 28.4, "horasPromedioResolucion": 98.1,
          "porCategoria": [{ "categoriaId", "categoria", "total", "resueltos" }],
          "porZona": [{ "zonaId", "zona", "total", "resueltos" }],
          "puntosCalor": [{ "latitud", "longitud" }] }

La institución solo ve sus cifras; `institucionId` lo usa el administrador. No cuenta Cancelado, Falso ni Duplicado, que se reportan aparte en `descartados`. Con un rango sin reportes, `sinDatos` es `true`.

`GET /api/estadisticas/exportar` acepta los mismos filtros y descarga un CSV con BOM para que Excel lo abra con tildes. Responde 404 si no hay nada que exportar.

    GET   /api/alertas?estado=abiertas|cerradas|todas
    200 { "datos": [{ "id", "tipo", "mensaje", "abierta", "creadaEn", "cerradaEn", "reporteId", "reporteCodigo",
                      "institucionId", "institucion", "usuarioId", "usuario", "usuarioCorreo" }], "total": 6 }
    PATCH /api/alertas/:id/cerrar
    POST  /api/alertas/revisar      200 { "nuevas": 1, "cerradas": 0 }

Tipos de alerta: `reporte_estancado` (un reporte Pendiente con más de 7 días sin cambios), `institucion_inactiva` (15 días sin iniciar sesión) y `reincidencia` (3 reportes falsos de una cuenta). El servidor ejecuta la revisión una vez al día y el administrador puede lanzarla a mano. Al abrir alertas de reporte estancado, también envía un recordatorio por correo a los encargados de la institución.

## Roles

`ciudadano`, `institucion` y `administrador`. El middleware `requiereRol(...)` de `backend/src/middleware/auth.js` deja los datos de la sesión en `req.usuario`.
