# Datos de prueba (PO-3)

Municipio de la demostración: Santo Domingo de Guzmán (Distrito Nacional). El archivo `datos-prueba.json` es la fuente. Roinis lo convierte en datos iniciales de la base (VOZ-38) y Waldin lo usa para probar la asignación (VOZ-39).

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

Un solo polígono aproximado del Distrito Nacional. No es el límite oficial: sirve para que la validación de cobertura (VOZ-40) distinga lo que está dentro de lo que está fuera. Si alguien consigue el límite oficial, se puede reemplazar sin cambiar nada más.

## Usuarios de prueba

Un administrador, un encargado por institución y una ciudadana (Ana Pérez). Todos usan la contraseña `Demo1234!`, que se cifra al cargar los datos. Es solo para la demostración, nunca para producción.

## Reportes de ejemplo

| Código | Categoría | Sector | Estado |
|---|---|---|---|
| VRD-A1B2C3 | Baches | Gazcue | Pendiente |
| VRD-D4E5F6 | Basura | Zona Colonial | En atención |
| VRD-G7H8J9 | Alumbrado | Naco | Resuelto (anónimo) |
| VRD-K2L3M4 | Apagones | Los Prados | Pendiente |
| VRD-N5P6Q7 | Inseguridad | Piantini | Pendiente (anónimo) |

Hay un reporte por categoría y los tres estados principales, para que la bandeja, los filtros y el cambio de estado se vean con datos reales. Los nombres de las fotos son ejemplos: cada quien puede usar cualquier imagen de menos de 5 MB.

## Casos para las pruebas de QA

La lista `casosPrueba` del JSON cubre los escenarios de HU-04 y HU-06: ubicación fuera del municipio, categoría sin institución, conflicto de cobertura y descripción demasiado corta.
