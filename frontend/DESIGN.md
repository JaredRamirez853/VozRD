# Dirección de diseño de VozRD

Fuente: la guía visual de Juan (Jira, PR #73) y las historias de usuario. Este archivo la pasa a decisiones que el código puede seguir.

Lectura del diseño: aplicación cívica para ciudadanos que reportan en el teléfono y para encargados que revisan en la computadora, de estilo claro y sobrio, con las dos pantallas más usadas (reportar y bandeja) pensadas alrededor de una sola decisión cada una.

Dial: ENERGY 1 / RHYTHM 2 / MOTION 1.

## Paleta

| Uso | Color |
|---|---|
| Primario, acciones principales | turquesa `#0F766E` (hover `#115E59`) |
| Secundario, títulos y navegación | azul marino `#1E3A5F` |
| Acento, solo para "En proceso" y avisos de atención | ámbar `#F59E0B` |
| Fondo / superficie / borde | `#F8FAFC` / `#FFFFFF` / `#E2E8F0` |
| Texto / texto secundario | `#1E293B` / `#64748B` |

Los neutrales no cuentan en el límite de colores. Los estados de un reporte son la única paleta extra y se usan igual en lista, detalle y mapa:

| Estado | Marcador | Forma |
|---|---|---|
| Pendiente | rojo `#EF4444` | círculo |
| En proceso | ámbar `#F59E0B` | rombo |
| Resuelto | verde `#10B981` | cuadrado |
| Sin asignar | gris `#64748B` | círculo hueco |

La historia HU-11 pide rojo, amarillo y verde en el mapa. Por eso "En proceso" usa ámbar y no el azul de la guía, para que la lista y el mapa hablen el mismo idioma. El texto de cada estado va con fondo claro y color oscuro (contraste mayor a 7:1), y siempre acompañado de la palabra y de la forma, nunca solo con color.

## Tipografía

Pila del sistema (`system-ui`). Razón: la app se instala y funciona sin conexión, así que no depende de fuentes remotas, y en un teléfono dominicano de gama media la fuente nativa es la que más rápido se lee. Escala de la guía: base 16 px con interlineado 1.5, H1 2 rem, H2 1.5 rem, H3 1.25 rem. Los códigos de seguimiento (`VRD-A1B2C3`) van en monoespaciada porque se copian y se dictan, y ahí sí hace falta distinguir el 0 de la O.

## Forma

Radio de 8 px en campos, botones y tarjetas; 4 px en etiquetas de estado. Sin sombras en tarjetas: borde de 1 px. Solo el menú del móvil, los diálogos y las ventanas del mapa tienen sombra, porque esos sí flotan sobre el contenido. Alto mínimo táctil de 44 px.

## Motivo propio

El hilo de estados: una línea vertical con un punto por cada cambio, que aparece en el historial de un reporte y en la explicación de los estados del inicio. Es lo que el producto hace (llevar un reporte de un estado a otro), así que se repite en lugar de decorar.

## Lo que no hay a propósito

Logo: el nombre escrito (VozRD) hasta que el equipo decida uno. El ícono de la app instalada es provisional. Sin estadísticas ni testimonios inventados: todo número en pantalla sale de la base de datos.
