# Datos de prueba (PO-3)

Municipio de la demostración: Santo Domingo de Guzmán (Distrito Nacional). El archivo `datos-prueba.json` es la fuente. Roinis lo convierte en datos iniciales de la base (VOZ-38) y Waldin lo usa para probar la asignación (VOZ-39). Los nombres de campos siguen el esquema de `backend/db/schema.sql` (PR #65): la zona separa `nombre` y `municipio`, los usuarios llevan el rol como texto para buscar su `rol_id`, cada reporte trae `zonaId`, `institucionId`, `fotos` e `historial`.

## Categorías

Baches, Basura, Alumbrado, Apagones e Inseguridad, las cinco del documento de historias.

## Instituciones (todas activas en la zona 1)

| Institución | Categorías | Correo del encargado |
|---|---|---|
| Ayuntamiento del Distrito Nacional | Baches, Basura, Alumbrado | encargado.ayuntamiento@vozrd.test |
| Edesur Dominicana | Apagones | encargado.edesur@vozrd.test |
| Policía Nacional | Inseguridad | encargado.policia@vozrd.test |

Los correos terminan en `.test` y no existen. Son datos inventados para la demostración.

## Zona

Un solo polígono con el contorno del Distrito Nacional, de 145 puntos y 91.4 km². Sale de datos públicos de límites provinciales (repositorio `jeasoft/provinces_geojson`), simplificados desde 3,521 puntos sin cambiar el área. Sirve para que la validación de cobertura (VOZ-40) distinga lo que está dentro del municipio de lo que está fuera. Se comprobó que los 5 reportes, el Parque Independencia, la Zona Colonial, el Obelisco y el Mirador Sur quedan dentro, y que Santo Domingo Este, Santo Domingo Norte, Santo Domingo Oeste y Boca Chica quedan fuera.

## Usuarios de prueba

Un administrador, un encargado por institución y una ciudadana (Ana Pérez). Todos usan la contraseña `Demo1234!`, que se cifra al cargar los datos. Es solo para la demostración, nunca para producción.

## Reportes de ejemplo

| Código | Categoría | Sector | Estado |
|---|---|---|---|
| VRD-A1B2C3 | Baches | Gazcue | Pendiente |
| VRD-D4E5F6 | Basura | Zona Colonial | En proceso |
| VRD-G7H8J9 | Alumbrado | Naco | Resuelto (anónimo) |
| VRD-K2L3M4 | Apagones | Los Prados | Pendiente |
| VRD-N5P6Q7 | Inseguridad | Piantini | Pendiente (anónimo) |

Los estados son Pendiente, En proceso, Resuelto y Sin asignar (este último solo lo toma un reporte sin institución activa). Hay un reporte por categoría y los tres estados principales, para que la bandeja, los filtros y el cambio de estado se vean con datos reales. Los nombres de las fotos son ejemplos: cada quien puede usar cualquier imagen de menos de 5 MB.

## Casos para las pruebas de QA

La lista `casosPrueba` del JSON cubre los escenarios de HU-04 y HU-06: ubicación fuera del municipio, categoría sin institución, conflicto de cobertura y descripción demasiado corta.


## Comprobación

Se cargaron todos los datos en un PostgreSQL 16 con `schema.sql` y `ajustes-reportes.sql`: 5 categorías, 3 instituciones, 5 coberturas, 5 usuarios, 5 reportes, 8 cambios de historial y 5 fotos, sin errores. La consulta `GET /api/reportes/codigo/VRD-G7H8J9` devuelve el historial completo, y la asignación de Waldin elige la institución esperada para los 5 reportes.
