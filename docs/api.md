# Contrato de la API (Sprints 1 a 3)

Todas las rutas empiezan con `/api`. Las respuestas son JSON. Los errores tienen la forma `{ "error": "mensaje" }`. Las rutas protegidas piden el encabezado `Authorization: Bearer <token>`.

Si fallan las validaciones, la respuesta 400 trae además `campos`, con qué corregir en cada uno: `{ "error": "Hay campos por corregir", "campos": { "correo": "Escribe un correo válido" } }`.

El token se firma con `JWT_SECRET` (HS256) y lleva `{ id, rol, institucionId }`. Para proteger una ruta se usa `requiereRol("administrador")` de `backend/src/middleware/auth.js`, que deja esos datos en `req.usuario`.

Este documento es la propuesta inicial. Quien implementa un endpoint puede ajustarlo, pero debe actualizar este archivo en el mismo pull request y avisar al frontend.

| Método | Ruta | Qué hace | Acceso | Historia | Backend |
|---|---|---|---|---|---|
| GET | /api/health | Estado del servidor y de la base de datos | Público | Base | Listo |
| POST | /api/auth/register | Registro de ciudadano con correo y contraseña | Público | HU-01 | Yohanser |
| POST | /api/auth/login | Inicio de sesión, devuelve token y rol | Público | HU-02 | Yohanser |
| POST | /api/auth/forgot-password | Envía el enlace de recuperación (opcional) | Público | HU-02 | Yohanser |
| GET | /api/instituciones | Lista de instituciones | Administrador | HU-03 | Waldin |
| POST | /api/instituciones | Registra una institución con sus categorías y zonas | Administrador | HU-03 | Waldin |
| POST | /api/instituciones/invitacion | El encargado crea su contraseña con el token de la invitación | Público | HU-03 | Waldin |
| PATCH | /api/instituciones/:id | Edita o desactiva una institución | Administrador | HU-03 | Waldin |
| GET | /api/categorias | Categorías de reportes | Público | HU-03 | Waldin |
| GET | /api/zonas | Zonas del municipio | Público | HU-06 | Waldin |
| POST | /api/reportes | Crea un reporte con foto y ubicación, devuelve el código | Público o ciudadano | HU-04 | Waldin |
| GET | /api/reportes/codigo/:codigo | Consulta un reporte por su código de seguimiento | Público | HU-05 | Waldin |
| GET | /api/reportes | Bandeja con filtros y paginación | Institución | HU-07 | Yohanser |
| PATCH | /api/reportes/:id/estado | Cambia el estado con comentario y evidencia | Institución | HU-08 | Waldin |
| PATCH | /api/reportes/:id/asignacion | Reasigna a otra institución (opcional) | Administrador | HU-06 | Waldin |

## Cuerpos de ejemplo

Registro (HU-01):

    POST /api/auth/register
    { "nombre": "Ana Pérez", "correo": "ana@correo.com", "contrasena": "mínimo 8 caracteres" }
    201 { "id": 1, "nombre": "Ana Pérez", "rol": "ciudadano" }

Inicio de sesión (HU-02):

    POST /api/auth/login
    { "correo": "ana@correo.com", "contrasena": "..." }
    200 { "token": "...", "rol": "ciudadano" }

Registrar institución (HU-03). Crea también la cuenta del encargado con ese correo:

    POST /api/instituciones
    { "nombre": "Edesur", "correo": "encargado@edesur.com", "telefono": "opcional", "categorias": [4], "zonas": [1] }
    201 { "id": 3, "nombre": "Edesur", "correo": "...", "telefono": null, "activa": true,
          "cobertura": [{ "categoriaId": 4, "categoria": "Apagones", "zonaId": 1, "zona": "..." }],
          "enlaceInvitacion": "http://localhost:5173/crear-contrasena?token=..." }

`GET /api/instituciones` devuelve una lista con esa misma forma, sin `enlaceInvitacion`. Si otra institución activa ya cubre esa categoría y zona, no se guarda nada y se avisa:

    409 { "error": "...", "conflictos": [{ "categoriaId": 4, "categoria": "Apagones", "zonaId": 1, "zona": "...", "institucionId": 2, "institucion": "..." }] }

Para confirmar se repite la petición agregando `"principal": "nueva"` (la que se registra reemplaza a la otra) o `"principal": "actual"` (se respeta la que estaba).

Editar o desactivar institución (HU-03). Se envía solo lo que cambia:

    PATCH /api/instituciones/3
    { "activa": false }

Aceptar la invitación (HU-03). El enlace vence en 7 días y sirve una sola vez:

    POST /api/instituciones/invitacion
    { "token": "el del enlace", "contrasena": "mínimo 8 caracteres" }
    200 { "correo": "encargado@edesur.com" }

Crear reporte (HU-04). Se envía como multipart/form-data por las fotos. Si hay sesión se manda el token; sin token el reporte es anónimo:

    POST /api/reportes
    categoriaId, descripcion (mínimo 10 caracteres), latitud, longitud
    fotos (de 1 a 3 archivos JPG, PNG o WebP de hasta 5 MB; se repite el campo "fotos" por cada uno)
    correo (opcional, para avisar a quien reporta sin cuenta)
    dispositivoId (opcional, un texto que el navegador genera y guarda; lo usa el límite anónimo)
    201 { "id": 10, "codigo": "VRD-A1B2C3", "estado": "Pendiente", "creadoEn": "2026-12-09T13:00:00.000Z", "institucion": "Ayuntamiento" }

La institución se asigna sola según la categoría y la zona. Si no hay una activa, `estado` es `"Sin asignar"`, `institucion` es `null` y queda un aviso para el administrador en la tabla `notificaciones`.

Los errores de ubicación llegan en `campos.ubicacion`. Si el punto está fuera del municipio no se crea el reporte:

    422 { "error": "Esa zona todavía no está cubierta por VozRD", "campos": { "ubicacion": "..." } }

Consulta por código (HU-05):

    GET /api/reportes/codigo/VRD-A1B2C3
    200 { "codigo": "VRD-A1B2C3", "estado": "Pendiente", "categoria": "Baches", "institucion": "Ayuntamiento", "creadoEn": "...",
          "historial": [{ "estado": "Pendiente", "comentario": null, "evidenciaUrl": null, "fecha": "..." }] }
    404 { "error": "No se encontró ningún reporte con ese código" }

El historial va del más antiguo al más reciente. No incluye datos personales y el código se acepta en minúsculas.

Reasignar (HU-06). El reporte vuelve a Pendiente en la institución nueva:

    PATCH /api/reportes/10/asignacion
    { "institucionId": 2 }
    200 { "id": 10, "estado": "Pendiente", "institucion": "Edesur" }

Cambio de estado (HU-08):

    PATCH /api/reportes/10/estado
    { "estado": "En proceso", "comentario": "Cuadrilla en camino" }
    200 { "id": 10, "estado": "En proceso", "comentario": "Cuadrilla en camino", "evidenciaUrl": null }

Para adjuntar una foto se envía como multipart/form-data con `estado`, `comentario` y `evidencia` (un archivo).

## Estados y reglas (HU-08)

Pendiente, En proceso, Resuelto y Sin asignar.

| Desde | Se puede pedir | Condición |
|---|---|---|
| Pendiente | En proceso | Comentario opcional |
| En proceso | Resuelto | Comentario o foto de evidencia |
| Pendiente o En proceso | No corresponde | Motivo en `comentario`. Queda Sin asignar y vuelve al administrador |
| Resuelto | Pendiente | Solo el administrador puede reabrir |
| Sin asignar | Nada | El administrador lo asigna con `/asignacion` y pasa a Pendiente |

La institución solo cambia sus reportes (403 si es de otra). Un cambio no permitido responde 409. Cada cambio guarda quién lo hizo y cuándo en el historial.

## Roles

`ciudadano`, `institucion` y `administrador`. Una institución solo ve los reportes asignados a ella (HU-07).
