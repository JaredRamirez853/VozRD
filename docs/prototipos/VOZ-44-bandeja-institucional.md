# Prototipo: Bandeja Institucional (VOZ-44 / HU-07)

## 1. Descripción de la Vista
Interfaz para que las instituciones asignadas revisen, filtren, actualicen el estado y den seguimiento a los reportes ciudadanos que corresponden a su competencia.

---

## 2. Layout y Estructura Visual (Wireframe)

+-----------------------------------------------------------------------+
|  [Logo VozRD] Bandeja Institucional — [Nombre Institución]  [Salir]   |
+-----------------------------------------------------------------------+
|  Resumen de Institución                                               |
|  +-----------------+ +-----------------+ +-------------------------+  |
|  | Asignados: 24   | | Pendientes: 9   | | En Proceso: 11          |  |
|  +-----------------+ +-----------------+ +-------------------------+  |
|                                                                       |
|  Filtros y Búsqueda                                                   |
|  [ Buscar reporte / ID... ]  [ Estado: Todos v ]  [ Prioridad v ]     |
|                                                                       |
|  Listado de Reportes Asignados                                        |
|  +-----------------------------------------------------------------+  |
|  | Código  | Asunto / Sector       | Estado     | Acciones         |  |
|  | #1042   | Bache en Av. Sabana L.| Pendiente  | [ Ver ] [Estado] |  |
|  | #1039   | Alumbrado en Los Mina | En Proceso | [ Ver ] [Estado] |  |
|  +-----------------------------------------------------------------+  |
|                                                                       |
|  Panel Lateral / Detalle del Reporte Seleccionado                     |
|  * Descripción ciudadana, ubicación y evidencia adjunta               |
|  * Selector de nuevo estado (Pendiente / En Proceso / Resuelto)       |
|  * Nota de seguimiento / respuesta institucional                        |
|  * [ Guardar Actualización ] (Teal)                                   |
+-----------------------------------------------------------------------+

---

## 3. Especificaciones de Componentes (Guía Visual aplicada)

* **Encabezado / Identidad Institucional:** Azul Marino (`#1E3A5F`) sobre fondo general `#F8FAFC`.
* **Contenedores y Filas:** Fondo blanco (`#FFFFFF`), bordes `#E2E8F0` y esquinas redondeadas de `8px` (`rounded-lg`).
* **Botón Principal (Guardar Actualización):** Fondo turquesa `#0F766E` con texto blanco (`#FFFFFF`).
* **Indicadores de Estado:** Ámbar (`#F59E0B`) para *Pendiente*, Azul (`#2563EB`) para *En Proceso*, Verde Esmeralda (`#10B981`) para *Resuelto* y Rojo (`#EF4444`) para *Rechazado*.

---

## 4. Secciones y Acciones Clave

| Elemento | Función | Comportamiento Esperado |
| :--- | :--- | :--- |
| **Contadores superiores** | Métricas rápidas | Reflejan la carga actual de reportes de la institución. |
| **Filtros y buscador** | Localizar reportes | Filtra por texto, estado o urgencia sin perder el contexto. |
| **Detalle y cambio de estado** | Gestión operativa | Permite revisar el caso y actualizar su estado o comentario. |

---

## 5. Estados de la Pantalla

1. **Cargando Bandeja:** Muestra placeholders o spinner mientras se cargan los reportes asignados.
2. **Bandeja Vacía:** Indica que no hay reportes asignados o que ningún resultado coincide con los filtros actuales.
3. **Actualización Guardada:** Muestra confirmación en verde (`#10B981`) al actualizar el estado o nota del reporte.
4. **Error al Actualizar:** Alerta en rojo (`#EF4444`) si falla el envío de la actualización, conservando los datos ingresados.
