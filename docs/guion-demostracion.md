# Guion de la demostración

Este guion sirve para presentar VozRD en unos doce minutos, con la aplicación corriendo en tu propia computadora, y para enseñar después la parte del Jira que corresponde al Sprint 5. Primero se explica cómo dejar todo listo, luego el recorrido por cada rol y, al final, qué mostrar en Jira.

## Antes de presentar

La primera vez, abre la carpeta del proyecto y haz doble clic en `iniciar-demo.bat`. Se abre una ventana negra que instala lo necesario (tarda un par de minutos y solo pasa una vez), prepara una base de datos propia con PostgreSQL incluido, carga 41 reportes de ejemplo, enciende el servidor y abre el navegador en `http://localhost:4000`. No hace falta instalar PostgreSQL ni crear ninguna base. Solo se necesita Node.js, que se descarga de https://nodejs.org (versión LTS). La 22 es la que se probó y la 20 debería servir. Si prefieres la terminal, desde la carpeta del proyecto sirve `node demo/iniciar.mjs`.

Para presentar conviene dejar los datos como recién salidos de fábrica, porque cualquier prueba que hagas antes cambia estados y alertas. Cierra la ventana con Ctrl+C y vuelve a abrirla con `iniciar-demo.bat --reiniciar`. Esa opción borra lo que hubiera y recarga los datos de ejemplo, que salen igual cada vez.

Prepara también estas tres cosas:

1. Una foto cualquiera en formato JPG o PNG de menos de 5 MB, para subirla al reporte.
2. Una ventana de incógnito del navegador, para entrar con otra cuenta sin cerrar sesión en la principal.
3. La ventana negra visible en un costado de la pantalla. Los correos que enviaría el sistema (código de seguimiento, cambio de estado, recordatorios) aparecen ahí, porque la demostración no tiene un servidor de correo conectado. Es una buena forma de enseñar que los avisos funcionan.

El mapa descarga sus mosaicos de OpenStreetMap, así que hace falta internet. Sin conexión los reportes siguen funcionando, pero el fondo del mapa se ve en blanco.

## Cuentas

Todas usan la contraseña `Demo1234!`.

| Rol | Correo |
|---|---|
| Administrador | admin@vozrd.test |
| Ayuntamiento (Baches, Basura, Alumbrado) | encargado.ayuntamiento@vozrd.test |
| Edesur (Apagones) | encargado.edesur@vozrd.test |
| Policía Nacional (Inseguridad) | encargado.policia@vozrd.test |
| Ciudadana | ana.perez@vozrd.test |

## Recorrido de la aplicación

### 1. El ciudadano reporta sin cuenta (HU-04 y HU-05)

Abre `http://localhost:4000` y pulsa Reportar. Elige la categoría Baches, escribe una descripción de más de diez caracteres, por ejemplo "Hueco grande frente a la escuela que ya dañó dos gomas", y en Sector escribe "Zona Colonial". Toca el mapa sobre la Zona Colonial o el Parque Independencia, que caen dentro del municipio, sube la foto y deja un correo tuyo. Al enviar aparece Tu reporte quedó registrado con el código `VRD-XXXXXX`. Pulsa Copiar el código.

Vale la pena mencionar dos cosas mientras ocurre. Primero, que el sistema asignó solo el reporte al Ayuntamiento porque ese cubre Baches en esa zona (HU-06). Segundo, que si tocas un punto fuera del municipio, por ejemplo en Santo Domingo Este, la aplicación lo rechaza en el propio campo de ubicación.

### 2. Consultar el estado con el código

Pulsa Consultar un código, pega el código y elige Ver el estado. Se ve la categoría, la institución y un historial con un solo paso, Pendiente. Esta pantalla no muestra ningún dato personal. Déjala abierta en una pestaña, porque se actualizará cuando la institución avance.

### 3. El mapa público (HU-11)

Pulsa Mapa. Los puntos cercanos se agrupan en círculos con un número, y al acercar se separan. Prueba el filtro por categoría y por estado y el botón Quitar filtros. Al tocar un punto se ve la categoría, el estado, la fecha y la primera foto, sin código ni descripción, y de eso se trata la privacidad. Los reportes falsos, duplicados y cancelados no aparecen.

### 4. La institución atiende el reporte (HU-07 y HU-08)

En la ventana de incógnito entra a Ingresar con `encargado.ayuntamiento@vozrd.test`. Llegas a la Bandeja, que solo muestra lo del Ayuntamiento. Escribe el código en la búsqueda para encontrar tu reporte y ábrelo. Pásalo a En proceso con el comentario "Cuadrilla asignada para el jueves". En la ventana negra aparece el correo que recibiría quien reportó.

Vuelve a la pestaña de Consultar un código y recárgala: el historial ya tiene el segundo paso con el comentario. Después regresa a la institución y pasa el reporte a Resuelto. Aquí la aplicación exige un comentario o una foto de evidencia, así que sube la foto. Esa constancia es lo que ve la persona al consultar su código.

### 5. Duplicados y reportes falsos (HU-14)

En la Bandeja del Ayuntamiento filtra por estado Pendiente y busca el reporte con la etiqueta Posible duplicado, que el sistema detectó porque hay otro de la misma categoría a menos de 50 metros y de las últimas 48 horas. Ábrelo y elige la opción de duplicado, selecciona el reporte original por su código y confirma. El reporte sale del mapa, queda en el historial con el motivo y el ciudadano ve el avance del original cuando consulta su código. Con la opción de falso ocurre lo mismo pero se exige explicar el motivo.

Para mostrar la reincidencia no hace falta hacer nada: la cuenta de Carlos Mejía ya acumula tres reportes falsos y eso generó una alerta para el administrador.

### 6. Estadísticas (HU-13)

Con la misma cuenta pulsa Estadísticas. Se ve cuántos reportes hay por estado, el tiempo promedio hasta tomar y hasta resolver un reporte, el reparto por categoría y por zona, y el mapa de calor. Cambia el rango de fechas a uno sin reportes para enseñar que la pantalla lo dice en lugar de mostrar ceros, y pulsa Descargar en CSV para sacar los datos filtrados. Si entras con `encargado.edesur@vozrd.test` se comprueba que cada institución solo ve lo suyo.

### 7. El administrador (HU-15, conflictos y reasignación)

Entra como `admin@vozrd.test`. El menú tiene dos secciones más. En Alertas aparecen seis abiertas: cuatro reportes estancados (Pendientes de más de siete días), la Policía Nacional sin actividad y la reincidencia de Carlos. Pulsa Revisar ahora para mostrar que la revisión se puede lanzar a mano, aunque normalmente corre sola una vez al día. Cuando un reporte estancado cambia de estado, su alerta se cierra sola. Cada alerta de reporte estancado manda además un correo de recordatorio al encargado de esa institución, que se ve en la ventana negra.

En Instituciones, la Policía Nacional figura como Inactiva con la etiqueta Sin ingresar en 15 días, porque su encargado entró por última vez hace veinte. Pulsa Registrar una institución y marca una combinación de categoría y zona que ya tenga dueño: el cuadro de conflicto muestra el choque y pide elegir entre Mantener a la actual y Poner a esta como principal, sin guardar nada hasta decidir. Por último, en la Bandeja filtra por el estado Sin asignar y reasigna uno de los dos reportes que quedaron sin institución.

### 8. Sin conexión (HU-12)

En el navegador principal abre las herramientas de desarrollo con F12, ve a la pestaña Network y cambia Online por Offline. Aparece la marca Sin conexión en el menú. Haz un reporte nuevo: se guarda en el dispositivo y el contador En espera aparece en el menú. Vuelve a Online y el reporte se envía solo. Mis reportes también muestra lo último descargado, con su fecha y hora, cuando no hay señal. Esta parte conviene ensayarla antes, porque es la que más depende de la mano del presentador.

## La parte del Jira

Con las quince historias ya construidas, lo que corresponde al Sprint 5 son ocho elementos. Se pueden mostrar en el tablero del proyecto VOZ y relacionar cada uno con lo que acabas de ver en la aplicación.

| Clave | Elemento | Dónde se vio |
|---|---|---|
| VOZ-76 | HU-13 Panel de estadísticas | Paso 6 |
| VOZ-81 | HU-14 Marcar reportes falsos o duplicados | Paso 5 |
| VOZ-86 | HU-15 Alertas de instituciones inactivas | Paso 7 |
| VOZ-90 | Ejecutar pruebas de regresión completas del MVP | 107 pruebas del servidor y 109 comprobaciones de navegador, informe en `docs/pruebas.md` |
| VOZ-91 | Corregir los errores encontrados en las pruebas | Los diez defectos corregidos que lista el mismo informe |
| VOZ-92 | Redactar el manual de usuario | `docs/manual-de-usuario.md` |
| VOZ-93 | Redactar la documentación técnica | `docs/documentacion-tecnica.md`, `docs/api.md` y `docs/modelo-datos.md` |
| VOZ-94 | Preparar el despliegue y la carga de datos del piloto | `node db/seed.js piloto` y los pasos de `docs/documentacion-tecnica.md` |

Los ocho figuran en Listo en Jira. El sprint como tal aparece sin iniciar ("Iniciar sprint"), así que si quieres enseñarlo cerrado en el tablero, inícialo y complétalo tú antes de la presentación. Eso no se tocó para no alterar las fechas del sprint sin tu decisión. Las subtareas de las historias (por ejemplo VOZ-77 a VOZ-80 en HU-13) siguen en Por hacer o En curso, y se verán si abres una historia durante la presentación, así que conviene decidir antes si las marcas.

## Si algo falla

Si la ventana dice que la ruta de la carpeta tiene tildes o caracteres especiales, copia el proyecto a `C:\VozRD` (sin tildes y fuera de OneDrive) y abre `iniciar-demo.bat` desde esa copia. En una primera prueba en Windows, el PostgreSQL incluido falló justamente por una ruta con "Tecnológico" y "Introducción".

Si la ventana dice que el puerto 4000 está en uso, hay otra copia abierta o algún programa lo ocupa. Ciérrala, o arranca con otro puerto escribiendo en la terminal `set DEMO_PUERTO=4001` y luego `node demo/iniciar.mjs`. Si el puerto ocupado es el de la base de datos, se cambia igual con `DEMO_PUERTO_BD`.

Si el antivirus o el firewall de Windows pregunta por `postgres.exe` o por Node, hay que permitirlo, porque son las dos piezas que corren en local. Si Windows muestra un error por falta de bibliotecas de Visual C++, se instala el paquete "Visual C++ Redistributable" de Microsoft y se vuelve a abrir.

Si la página abre pero parece una versión vieja después de un `git pull`, ejecuta `iniciar-demo.bat --reconstruir` para volver a compilar la aplicación web. Y si ya tienes un PostgreSQL propio y prefieres usarlo, define `DEMO_DATABASE_URL` con su dirección antes de arrancar.
