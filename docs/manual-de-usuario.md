# Manual de usuario de VozRD (VOZ-92)

## Introducción

Bajo esta premisa, el presente manual se redactó para que cualquier persona pueda usar VozRD sin acompañamiento, tanto quien reporta un problema de su comunidad como quien debe atenderlo desde una institución o supervisar el sistema completo. Se abarcan los tres tipos de cuenta que existen (ciudadano, institución y administrador), indagando en qué puede hacer cada uno, en qué orden debe hacerlo y qué respuesta debe esperar de la aplicación en cada paso. Parece que un manual breve y ordenado por tareas resulta más útil que uno exhaustivo, debido a que quien consulta estas páginas casi siempre llega con una pregunta concreta, por ejemplo cómo se sigue un reporte o qué significa que esté Sin asignar.

VozRD es una aplicación web que se abre desde el navegador, tanto en computadora como en celular, y que además se puede instalar en el teléfono como una aplicación más. Gracias a esto, y a que guarda en el dispositivo lo último que se consultó, buena parte de la aplicación sigue disponible cuando la señal se pierde, cosa que se detalla más adelante en la sección dedicada al trabajo sin conexión.

## Desarrollo

### Conceptos que se repiten en todas las pantallas

Todo reporte pasa por un conjunto fijo de estados. Un reporte recién enviado queda Pendiente, lo que indica que la institución responsable todavía no lo ha tomado. Cuando alguien de esa institución comienza a atenderlo, pasa a En proceso, y cuando el problema se corrige queda Resuelto. Existe además el estado Sin asignar, que aparece cuando ninguna institución activa cubre la categoría y la zona del reporte, o cuando la institución asignada indica que el caso no le corresponde. En ese caso el administrador es quien decide a dónde va. Los estados Cancelado, Falso y Duplicado cierran un reporte sin resolverlo: el primero lo elige quien reportó, y los otros dos los marca una institución o el administrador. Estos tres estados no aparecen en el mapa público ni se cuentan en las estadísticas.

Cada reporte recibe un código de seguimiento con la forma VRD seguido de seis letras o números, por ejemplo VRD-A1B2C3. Este código es lo único que permite consultar un reporte hecho sin cuenta, por lo que conviene guardarlo en el momento en que se muestra. Las letras del código se aceptan en mayúsculas o minúsculas.

En el mapa y en las listas, cada estado se distingue por su color y también por su forma, de modo que no dependa solo del color: el círculo rojo es Pendiente, el rombo ámbar es En proceso, el cuadrado verde es Resuelto y el círculo gris hueco es Sin asignar.

### Para el ciudadano

#### Reportar un problema

La opción Reportar está siempre visible en el menú superior y no exige tener cuenta. Al abrirla se muestra el formulario Reportar un problema, que pide primero la categoría (Baches, Basura, Alumbrado, Apagones o Inseguridad) y después una descripción de lo que está pasando, que debe tener al menos diez caracteres. El campo Sector o punto de referencia es opcional, pero ayuda a quien debe llegar al lugar, así que se recomienda llenarlo con algo que cualquier vecino reconozca.

La ubicación se marca sobre el mapa tocando el punto exacto del problema, o con el botón Usar mi ubicación cuando la persona se encuentra en el lugar. El punto debe caer dentro del municipio que cubre el sistema; si queda fuera, la aplicación lo indica en el propio campo de ubicación y no guarda nada. En cuanto a las fotos, se debe subir al menos una y como máximo tres, en formato JPG, PNG o WebP y de hasta 5 MB cada una, y cualquiera de ellas se puede retirar con el botón Quitar antes de enviar.

Quien reporta sin cuenta puede dejar un correo en el campo Correo para recibir el código. Esto resulta cómodo porque el código llega a la bandeja de entrada y, además, ese correo recibe un aviso cada vez que el estado cambia. Quien tiene cuenta no necesita hacerlo, ya que el reporte queda ligado a ella.

Al enviar, la aplicación muestra la pantalla Tu reporte quedó registrado con el código, un botón Copiar el código y el enlace para ver el seguimiento. Si el sistema detecta que ya existía un reporte igual enviado desde el mismo dispositivo, lo indica y no crea uno nuevo, evitando de esta manera duplicados por un doble toque. Existe un límite de cinco reportes por hora desde un mismo dispositivo para quien no tiene cuenta; al alcanzarlo, la aplicación informa cuántos minutos faltan y propone crear una cuenta para seguir reportando.

Cuando el sistema encuentra otro reporte de la misma categoría a 50 metros o menos y hecho en las últimas 48 horas, el nuevo se envía igual, pero la institución lo verá con la etiqueta Posible duplicado para decidir si corresponde unirlo al anterior. Nada se descarta de forma automática.

#### Consultar el estado con el código

La opción Consultar un código del menú abre la pantalla Consultar un reporte. Al escribir el código y pulsar Ver el estado, se muestra la categoría, la institución que lo atiende y el historial completo de cambios, con la fecha de cada uno y el comentario que dejó la institución. Si la institución adjuntó una foto al resolverlo, también se ve allí. Esta pantalla no muestra datos personales de nadie. Cuando el código no se encuentra, la aplicación pide revisar que esté completo, con el VRD del inicio y las seis letras o números que siguen. Además, desde la misma pantalla se puede pedir que el código se envíe a un correo, hasta tres veces por reporte.

Si el reporte fue marcado como duplicado de otro, la consulta muestra el estado y el historial del reporte original e indica a cuál fue unido, de manera que quien reportó siempre ve cómo avanza el problema real.

#### Crear una cuenta, ingresar y recuperar la contraseña

Crear una cuenta es opcional, pero aporta tres ventajas: los reportes quedan reunidos en una lista, se pueden editar o cancelar mientras nadie los haya tomado, y no rige el límite de cinco por hora. Se hace desde Ingresar y luego Crea una cuenta, con nombre, correo y una contraseña de mínimo ocho caracteres. Al terminar, la sesión queda iniciada sin otro paso. La sesión dura ocho horas, pasadas las cuales la aplicación pide ingresar de nuevo.

Quien olvida la contraseña usa la opción Olvidé mi contraseña, escribe el correo de la cuenta y recibe un enlace para crear una nueva. La aplicación responde lo mismo exista o no el correo, para no revelar quién tiene cuenta. El enlace dura 30 minutos y funciona una sola vez, de modo que si no llega conviene revisar también la carpeta de correo no deseado y pedir otro.

#### Seguir, editar y cancelar los propios reportes

La opción Mis reportes reúne todo lo que la persona ha enviado desde su cuenta, con el estado de cada uno y el filtro Filtrar por estado. Al abrir un reporte se ve su historial completo. Mientras el reporte esté Pendiente o Sin asignar, aparecen los botones para Editar el reporte y para Cancelar el reporte; en cuanto una institución lo toma, ambas acciones desaparecen, debido a que el trabajo ya empezó y cambiarlo a medias confundiría a quien lo atiende. Esto significa que, si el lugar o la categoría se corrigen, el reporte puede pasar a otra institución, y la propia pantalla lo advierte antes de guardar. Cancelar no se puede deshacer: el reporte queda en el historial con el estado Cancelado.

En Mi cuenta se puede cambiar el nombre y decidir si se desea recibir un correo cuando cambie el estado de los reportes. Este último ajuste viene activado de forma predeterminada.

#### El mapa de reportes

La opción Mapa muestra, sin necesidad de cuenta, los problemas que la comunidad ha reportado. Los puntos cercanos se agrupan en círculos con un número y se separan al acercar el mapa. Se pueden filtrar por categoría, por estado y por rango de fechas, y el botón Quitar filtros restablece la vista completa. Al tocar un punto se ve la categoría, el estado, la fecha y la primera foto. Por privacidad, el mapa no muestra códigos, descripciones ni autores, y excluye los reportes cancelados, falsos y duplicados.

#### Qué ocurre sin conexión

Cuando el dispositivo pierde la señal, aparece la marca Sin conexión en el menú. Un reporte que se envíe en ese momento no se pierde: se guarda en el dispositivo y se envía solo cuando la conexión regresa. La pantalla Reportes en espera, a la que se llega desde la opción En espera del menú mientras haya algo pendiente, lista lo que aún no salió y permite descartar un envío, cosa que lo borra del dispositivo y no se puede deshacer. Las pantallas Mis reportes y el detalle de cada reporte propio muestran lo último que se descargó e indican la fecha y la hora de esa copia, con la advertencia de que los estados pueden haber cambiado. El mapa, en cambio, necesita conexión para traer los puntos, así que sin ella lo dice y ofrece reintentar. Editar o cancelar sí exige conexión, y la aplicación lo dice con claridad en lugar de fallar en silencio.

### Para la institución

Las cuentas de institución no se crean desde la aplicación pública. El administrador registra a la institución y el sistema envía un enlace de invitación al correo del encargado. Ese enlace, que vence a los siete días y sirve una sola vez, abre la pantalla para crear la contraseña. Una vez creada, el encargado ingresa desde Ingresar y llega directamente a la Bandeja. Si la institución se desactiva, la cuenta deja de poder ingresar y no recibe reportes nuevos.

#### La bandeja

La Bandeja lista únicamente los reportes asignados a la institución, del más reciente al más antiguo, con veinte por página. Se puede filtrar por estado, categoría, rango de fechas, sector y por una búsqueda libre que acepta el código o palabras de la descripción, y los filtros quedan en la dirección de la página, así que se pueden compartir con un compañero. Un interruptor permite pasar de la lista al mapa con los mismos filtros. Los reportes con la etiqueta Posible duplicado se ven de inmediato, sin tener que abrirlos.

#### Atender un reporte

Al abrir un reporte se ven la descripción, las fotos, la ubicación, el historial y, a un costado, el panel de acciones. Desde un reporte Pendiente se puede pasar a En proceso, con un comentario opcional para informar a quien reportó qué se hará. Desde En proceso se puede pasar a Resuelto, y en ese paso se exige dejar un comentario o adjuntar una foto de evidencia, porque esa constancia es lo que la persona verá al consultar su código. Cada cambio guarda quién lo hizo y cuándo, y quien reportó recibe un correo si dejó uno o si tiene cuenta con los avisos activos.

Cuando el problema no es competencia de la institución, la opción No corresponde a mi institución exige explicar el motivo. El reporte queda Sin asignar, desaparece de la bandeja de esa institución y vuelve al administrador, que lo reasigna. Un reporte Resuelto no se puede reabrir desde una cuenta de institución, y esto se hizo así a propósito para que el cierre tenga peso.

Además, se pueden marcar los reportes que no sirven. La opción de falso se usa cuando la foto o la descripción no corresponden a un problema real, y la de duplicado cuando ya existe otro reporte igual, que se elige por su código. En ambos casos el reporte sale del mapa y de las estadísticas, pero se conserva en el historial con el motivo. Cuando una misma cuenta acumula tres reportes falsos, el sistema abre una alerta de reincidencia para el administrador.

#### Estadísticas

La opción Estadísticas resume lo atendido por la institución en un rango de fechas: cuántos reportes hay en cada estado, el tiempo promedio hasta tomar el reporte y hasta resolverlo, el reparto por categoría y por zona, y un mapa de calor con las concentraciones. El rango se puede cambiar, y si se invierte (con la fecha final antes de la inicial) la pantalla lo señala. El botón Descargar en CSV entrega un archivo que Excel abre con las tildes correctas. Cuando el rango no contiene reportes, la pantalla lo dice en lugar de mostrar ceros que parezcan un error.

### Para el administrador

El administrador ve todos los reportes sin importar la institución, y a los filtros de la bandeja se suma uno por institución, que incluye la opción de ver los reportes que no tienen ninguna. Su menú incorpora, además de Bandeja y Estadísticas, las secciones Instituciones y Alertas.

#### Instituciones

La sección Instituciones lista a las instituciones registradas con las categorías y zonas que cubre cada una, y muestra como Inactiva a la que lleva 15 días o más sin que su encargado inicie sesión, con la etiqueta Sin ingresar en 15 días para distinguirla de una institución desactivada. Para registrar una nueva se escribe el nombre, el correo del encargado, un teléfono opcional y se marcan las categorías y zonas que cubrirá. Al guardar, el sistema crea la cuenta del encargado y muestra el enlace de invitación, que se puede copiar y enviar por otro medio si el correo no llega. Si el enlace llega a vencer, el encargado puede usar Olvidé mi contraseña con su correo para crear la contraseña por esa vía.

Una combinación de categoría y zona solo puede tener una institución principal. Si la nueva choca con una existente, la aplicación abre un cuadro que muestra cada conflicto y ofrece dos caminos: Mantener a la actual, que respeta la cobertura que ya existía, o Poner a esta como principal, que la reemplaza. Nada se guarda hasta elegir. Editar una institución usa el mismo formulario y permite desactivarla.

#### Reasignar y reabrir

Desde el detalle de un reporte Pendiente, En proceso o Sin asignar, el administrador puede reasignarlo a otra institución. Esto es lo que resuelve los reportes que quedaron Sin asignar. Es también el único rol que puede reabrir un reporte Resuelto, que vuelve a Pendiente. Los reportes Cancelado, Falso y Duplicado no se reasignan.

#### Alertas

La sección Alertas reúne lo que el sistema detecta por su cuenta. Un reporte Pendiente que lleva más de siete días sin cambios genera una alerta de reporte estancado, y el encargado de la institución recibe además un correo de recordatorio con sus reportes sin atender. Una institución que no ingresa desde hace quince días genera una de institución inactiva. Y tres reportes falsos de una misma cuenta generan una de reincidencia. La revisión se ejecuta una vez al día. Cada alerta se marca como revisada cuando ya se atendió, y las cerradas se pueden consultar cambiando el filtro de Abiertas a Cerradas. El botón Revisar ahora lanza la revisión sin esperar al día siguiente. La cifra junto al nombre de la sección indica cuántas siguen abiertas.

### Privacidad

La aplicación incluye una página de Privacidad, enlazada desde el pie, que explica qué datos se guardan y para qué. El texto es una propuesta redactada para el proyecto y debe revisarse con asesoría legal antes de un uso real con ciudadanos.

### Solución de problemas frecuentes

El código de seguimiento no se encuentra casi siempre por un error al copiarlo, y por eso conviene usar el botón Copiar el código en lugar de escribirlo. Cuando un correo no llega, lo primero es revisar la carpeta de no deseados y después, en el caso del código, pedir el reenvío desde la pantalla de consulta. Si la aplicación muestra Sin conexión, no hace falta repetir los envíos, porque lo pendiente se guarda y sale solo. Y cuando la sesión vence, la aplicación pide ingresar de nuevo y vuelve a la pantalla en la que se estaba.

## Conclusión

En este manual se abarcaron los tres tipos de cuenta de VozRD, se habló acerca de los estados que atraviesa un reporte y se indagó en cada una de las tareas habituales, desde enviar un reporte con fotos hasta resolver una alerta de reincidencia, dejando a la vista las reglas que la aplicación aplica por su cuenta, como la asignación automática, el aviso de posibles duplicados y el límite para quien reporta sin cuenta. Se piensa que, si hubiera existido un piloto con usuarios reales, este documento habría podido contrastarse con las dudas que de verdad aparecen, así que conviene tomarlo como una primera versión que debe ajustarse con esa experiencia.
