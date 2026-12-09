# Guía Visual — VozRD (VOZ-7)

## 1. Identidad y Propósito
Guía visual base para el frontend de VozRD, diseñada para transmitir claridad, confianza cívica y legibilidad tanto en dispositivos móviles como en escritorio.

---

## 2. Paleta de Colores

| Rol | Color / Hex | Uso Principal |
| :--- | :--- | :--- |
| **Primario (Turquesa)** | `#0F766E` | Botones de acción principales, enlaces destacados y elementos interactivos clave. |
| **Secundario (Azul Marino)** | `#1E3A5F` | Encabezados, barras de navegación, títulos principales y estructura institucional. |
| **Acento (Ámbar)** | `#F59E0B` | Avisos, estados pendientes y llamadas de atención moderadas. |
| **Fondo General** | `#F8FAFC` | Fondo principal de las vistas y áreas de trabajo. |
| **Superficie / Tarjetas** | `#FFFFFF` | Tarjetas, contenedores, formularios y tablas (`borde: #E2E8F0`). |
| **Texto Principal** | `#1E293B` | Párrafos, etiquetas y contenido de lectura general. |
| **Texto Secundario** | `#64748B` | Subtítulos, ayudas, metadatos y marcas de tiempo. |
| **Éxito / Resuelto** | `#10B981` | Confirmaciones, envíos exitosos y reportes resueltos. |
| **Error / Rechazado** | `#EF4444` | Mensajes de error, validaciones inválidas y estados críticos. |
| **En Proceso** | `#2563EB` | Reportes o gestiones en curso. |

---

## 3. Tipografía y Escala

* **Familia Tipográfica:** `Inter`, `system-ui`, `-apple-system`, `Segoe UI`, `Roboto`, `sans-serif`.
* **Escala Base:** `16px` (`1rem`) en cuerpo de texto con interlineado (`line-height`) de `1.5` para mantener buena lectura.
* **Jerarquía de Títulos:**
  * `H1`: `2rem` (`32px`), peso `700` (`bold`), color `#1E3A5F`.
  * `H2`: `1.5rem` (`24px`), peso `700` (`bold`), color `#1E3A5F`.
  * `H3`: `1.25rem` (`20px`), peso `600` (`semibold`), color `#1E3A5F`.
  * `Body`: `1rem` (`16px`), peso `400` (`regular`), color `#1E293B`.
  * `Small / Caption`: `0.875rem` (`14px`), peso `400–500`, color `#64748B`.

---

## 4. Componentes UI Base

* **Botones:**
  * Esquinas redondeadas de `8px` (`rounded-lg`) y altura mínima táctil de `44px` en vistas móviles.
  * Botón primario: fondo `#0F766E`, texto `#FFFFFF`, estado hover ligeramente más oscuro (`#115E59`) y estado deshabilitado con opacidad reducida.
  * Botón secundario: fondo `#FFFFFF` o `#F8FAFC`, borde `1px solid #CBD5E1` y texto `#1E3A5F`.
* **Campos de Formulario (`input`, `select`, `textarea`):**
  * Fondo `#FFFFFF`, borde `1px solid #CBD5E1`, radio `8px` y padding cómodo.
  * Al enfocar (`focus`): borde o anillo visible en `#0F766E`.
  * Con error de validación: borde en `#EF4444` y mensaje de ayuda debajo en `#EF4444`.
* **Tarjetas y Contenedores:**
  * Fondo `#FFFFFF`, borde `1px solid #E2E8F0`, radio `8px` y espaciado interno consistente.
* **Badges de Estado:**
  * Formato píldora (`rounded-full`) o etiqueta compacta con contraste claro según el estado del reporte (*Pendiente*, *En Proceso*, *Resuelto*, *Rechazado*).

---

## 5. Lineamientos de Layout y Responsividad

* **Móvil primero en flujos ciudadanos:** Formularios y consultas apiladas en una columna sin desbordamiento horizontal.
* **Escritorio:** Uso de contenedores centrados, cuadrículas limpias y paneles laterales o tablas estructuradas cuando aplique.
