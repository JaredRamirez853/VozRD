# Prototipo: Panel de Administración (VOZ-22 / HU-03)

## 1. Descripción de la Vista
Interfaz administrativa desde donde el equipo administrador gestiona la operación general de VozRD: supervisión de reportes, administración de instituciones y gestión de usuarios o roles.

---

## 2. Layout y Estructura Visual (Wireframe)

+-------------------------------------------------------------------------+
|  [Logo VozRD] Panel de Administración         [Admin] [Cerrar sesión]   |
+-------------------------------------------------------------------------+
|               |                                                         |
|  [Menú Lat.]  |  Resumen General                                        |
|               |  +---------------+ +---------------+ +--------------+   |
|  * Resumen    |  | Total Reportes| | Pendientes    | | Instituciones|   |
|  * Reportes   |  |      128      | |      34       | |      12      |   |
|  * Institución|  +---------------+ +---------------+ +--------------+   |
|  * Usuarios   |                                                         |
|               |  Gestión de Instituciones / Reportes                    |
|               |  [ Buscar... ]  [ Filtro Estado v ]  [ + Nueva Inst. ]  |
|               |  +-------------------------------------------------+    |
|               |  | Nombre          | Tipo       | Estado   | Acciones|  |
|               |  | Ayuntamiento SDE| Municipal  | Activa   | [Editar]|  |
|               |  | Obras Públicas  | Nacional   | Activa   | [Editar]|  |
|               |  +-------------------------------------------------+    |
+-------------------------------------------------------------------------+

---

## 3. Especificaciones de Componentes

* Barra lateral y encabezados: Azul Marino (#1E3A5F) y fondo general en #F8FAFC.
* Tarjetas y tablas: Fondo blanco (#FFFFFF), bordes #E2E8F0 y esquinas redondeadas (8px).
* Botones de acción principal: Fondo turquesa (#0F766E) con texto blanco (#FFFFFF); badges de estado alineados con la guía visual (#F59E0B pendiente, #2563EB en proceso, #10B981 resuelto).

---

## 4. Secciones y Controles Clave

| Sección | Controles Principales | Propósito |
| :--- | :--- | :--- |
| Tarjetas de métricas | Contadores de reportes y entidades | Vista rápida del estado operativo. |
| Buscador y filtros | Campo de búsqueda y selector de estado | Filtrar registros rápidamente. |
| Tabla de gestión | Filas con datos clave y acciones (ver/editar/cambiar estado) | Administrar instituciones, usuarios o reportes. |

---

## 5. Estados de la Pantalla

1. Cargando datos: Skeleton o spinner en tarjetas y tabla mientras cargan los registros.
2. Sin resultados: Mensaje claro cuando un filtro o búsqueda no devuelve coincidencias.
3. Error de carga: Alerta en rojo (#EF4444) con opción para reintentar.
4. Acción exitosa: Confirmación visual en verde (#10B981) al guardar o actualizar un registro.
