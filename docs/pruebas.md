# Pruebas de regresión de VozRD (VOZ-90 y VOZ-91)

## Introducción

Bajo esta premisa, el presente informe deja constancia de cómo se comprobó que el MVP completo funciona, qué se encontró en el camino y qué quedó sin verificar. Se abarcan dos niveles de prueba, uno automatizado en el servidor y otro de recorridos en un navegador real, gracias a los cuales cada historia de usuario, de HU-01 a HU-15, tiene al menos una comprobación que la ejercita. Parece importante dejar por escrito también los límites, debido a que una prueba que pasa en un entorno de desarrollo no demuestra por sí sola que el sistema se comporte igual con usuarios reales.

## Desarrollo

### Pruebas del backend

La suite del servidor tiene 107 pruebas, todas aprobadas en la última ejecución. Cada archivo corre contra PostgreSQL real, en un esquema temporal que se borra al terminar, y el envío de correo se sustituye por un transporte de prueba para poder comprobar qué mensajes se habrían enviado.

    cd backend
    TEST_DATABASE_URL="postgresql://usuario:clave@localhost:5432/vozrd_test" JWT_SECRET=prueba npm test

| Archivo | Qué comprueba | Historias |
|---|---|---|
| `auth.test.js` | Registro, inicio de sesión, bloqueo tras cinco intentos, recuperación de contraseña, perfil | HU-01, HU-02, HU-09 |
| `reportes.test.js` | Creación con fotos, validación de archivos, cobertura, asignación automática, consulta por código, transiciones de estado, reapertura, No corresponde y reasignación | HU-04, HU-05, HU-06, HU-08 |
| `reportesExtra.test.js` | Idempotencia con `clienteId`, sector, límite anónimo por dispositivo y por IP | HU-04, HU-12 |
| `bandeja.test.js` | Filtros, paginación, orden, permisos por institución y detalle | HU-07 |
| `duplicados.test.js` | Detección por distancia y tiempo, marcas de falso y duplicado, alerta de reincidencia | HU-13, HU-14 |
| `instituciones.test.js` | Alta con invitación de un solo uso, conflicto de cobertura, edición y desactivación | HU-03 |
| `misReportes.test.js` | Lista, edición y cancelación solo en los estados permitidos | HU-09, HU-10 |
| `mapa.test.js` | Datos públicos sin información personal, exclusión de descartados | HU-11 |
| `estadisticas.test.js` | Cifras, rango sin datos, exportación en CSV | HU-13 |
| `alertas.test.js` | Reporte estancado con recordatorio al encargado, institución inactiva, listado, cierre y revisión repetida sin duplicar | HU-15 |
| `correo.test.js` | Reintentos y registro de envíos fallidos | HU-09 |
| `geo.test.js`, `health.test.js` | Punto en polígono y estado del servidor | HU-06 |
| `frontend.test.js` | Servicio del frontend compilado desde la API | VOZ-94 |

### Recorridos en el navegador

El frontend no tiene pruebas unitarias. En su lugar se escribieron seis recorridos con Playwright, incluidos en [`pruebas-e2e`](../pruebas-e2e/README.md), que usan la aplicación compilada y servida por la propia API, tal como quedaría en un despliegue de un solo proceso. En la última ejecución se hicieron 109 comprobaciones, de las cuales 109 pasaron y ninguna falló.

| Recorrido | Comprobaciones | Qué cubre |
|---|---|---|
| Páginas públicas | 11 | Cada ruta pública tiene un solo encabezado principal y un contenedor principal, y no hay errores de consola |
| Reporte anónimo | 6 | Errores de validación con el foco en el primer campo, envío con foto, consulta por código, código inexistente y punto fuera de cobertura |
| Ciudadano con cuenta | 14 | Registro, lista vacía, reporte con sesión, edición, cancelación con confirmación, perfil, cierre de sesión y rutas protegidas |
| Institución | 28 | Bandeja con filtros en la dirección, vista de mapa, cada cambio de estado con sus reglas, marcas de falso y duplicado, permisos entre instituciones, estadísticas, CSV y rango sin datos o invertido |
| Administrador | 27 | Reasignación, reapertura, alta de institución con conflicto de cobertura, invitación y primera entrada, edición y desactivación, alertas y filtros |
| Móvil, teclado y conexión | 23 | Sin desborde horizontal a 390 píxeles en 9 pantallas, menú, enlace para saltar al contenido, recorrido con teclado, service worker, envío sin conexión y sincronización al volver la señal |

### Accesibilidad y contraste

Los pares de texto principales se midieron con el verificador de contraste del proyecto. El texto sobre el fondo da 13,98 a 1; el texto suave sobre el fondo, 4,55 a 1 y sobre blanco, 4,76 a 1; el blanco sobre el turquesa de los botones, 5,47 a 1; el texto de error, 6,47 a 1, y el de éxito, 5,48 a 1. Todos superan el mínimo de 4,5 a 1 para texto normal. El borde de los campos (3,46 a 1 sobre blanco) cumple el mínimo de 3 a 1 que se exige a los componentes que no son texto. Además, los estados no dependen solo del color, porque cada uno tiene su propia forma en el mapa y su etiqueta escrita en las listas.

### Defectos encontrados y corregidos (VOZ-91)

Durante los recorridos aparecieron los siguientes problemas reales de la aplicación, todos corregidos y vueltos a comprobar:

1. Los campos de texto sin tipo y el selector de archivos se veían sin estilo y sin borde visible.
2. Las pantallas de estado (cargando, vacío y error) no tenían encabezado principal, cosa que dejaba sin título a quien navega con lector de pantalla.
3. El pie de página no quedaba al fondo en las pantallas cortas.
4. El mapa lanzaba un error al cerrarse antes de terminar de cargar sus capas.
5. Una institución que devolvía un reporte con No corresponde veía un error 403 al recargar el detalle, porque el reporte ya no le pertenecía; ahora vuelve a la bandeja con un aviso.
6. El campo de comentario aparecía como opcional al marcar un reporte como Resuelto, aunque en ese paso es obligatorio.
7. En móvil, el panel de acciones del detalle quedaba al final de la página, lejos de lo que se estaba mirando.
8. Había un punto duplicado al final de un mensaje de confirmación.
9. El enlace para saltar al contenido dejaba de funcionar con el primer Tab.
10. El borde de los campos tenía un contraste insuficiente frente al fondo.

### Lo que no se pudo verificar

El entorno donde se desarrolló no tiene salida a internet, así que los mosaicos del mapa de OpenStreetMap no se descargaron: en las capturas el mapa aparece gris con el contorno de la zona, que es el respaldo previsto. Tampoco se probó el envío de correo contra un servidor SMTP real, solo con el transporte de prueba, ni se midió el rendimiento con muchos reportes simultáneos. Las pruebas se hicieron únicamente en Chrome, de modo que Safari y Firefox quedan sin comprobar. Y el comportamiento del service worker se verificó en una sola sesión de navegador, por lo que las actualizaciones de una versión nueva a una anterior ya instalada merecen una revisión manual antes de un lanzamiento. El arranque de la demostración (`iniciar-demo.bat` y `demo/iniciar.mjs`) se probó en Linux, con un usuario sin privilegios, desde una copia limpia del repositorio: instalación, primera carga de datos, segundo arranque con los datos intactos, reinicio con `--reiniciar`, reutilización de un PostgreSQL que quedó encendido tras un cierre forzado y apagado con Ctrl+C. Con esa misma instancia se corrieron los 109 recorridos de navegador. En una primera prueba en Windows, hecha por el equipo, la instalación de dependencias y la compilación funcionaron, pero el PostgreSQL incluido falló porque la ruta de la carpeta tenía tildes (estaba dentro de OneDrive y con nombres en español). El lanzador ahora detecta esa situación y pide copiar el proyecto a una ruta sencilla como `C:\VozRD`. La ejecución completa en Windows con esa ruta queda pendiente de confirmar, y el antivirus y el cortafuegos siguen siendo puntos por revisar.

## Conclusión

En este informe se abarcaron las pruebas automatizadas del servidor, los recorridos por rol en un navegador real, la medición de contraste y la lista de defectos corregidos, y se habló acerca de lo que quedó sin verificar. Esto permite afirmar que el MVP cumple lo definido para las quince historias en el entorno de desarrollo, aunque no que esté listo para el público sin antes probar el correo real, los mosaicos del mapa y otros navegadores. Se piensa que, si se hubiera contado con más tiempo, convendría incorporar estos recorridos a una integración continua para que cada cambio los ejecute de forma automática.
