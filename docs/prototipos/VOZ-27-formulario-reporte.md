# Prototipo: Formulario de Reporte — Móvil y PC (VOZ-27 / HU-04)

## 1. Descripción de la Vista
Interfaz responsiva para registrar nuevos reportes ciudadanos en VozRD desde dispositivos móviles o de escritorio, permitiendo capturar título, categoría, ubicación, descripción y evidencia multimedia de forma ágil.

---

## 2. Layout y Estructura Visual (Wireframe)

### Vista PC (Escritorio — 2 Columnas)
+-----------------------------------------------------------------------+
|  [Logo VozRD] Nuevo Reporte Ciudadano       [Usuario / Modo Rápido]   |
+-----------------------------------------------------------------------+
|                                      |                                |
|  Datos del Reporte                   |  Ubicación y Evidencia         |
|  * Título del Reporte *              |  * Dirección / Sector *        |
|    [ Ej. Bache profundo en calle... ]|    [ Ej. Alma Rosa II, SDE    ] |
|                                      |                                |
|  * Categoría *                       |  [ Mapa Interactivo / Pin GPS ] |
|    [ Seleccionar categoría v      ]  |  (Usar ubicación actual)       |
|                                      |                                |
|  * Descripción *                     |  * Fotos / Evidencia (Opcional)|
|    [ Detalla el problema...       ]  |    [ + Subir o tomar foto     ] |
|                                      |                                |
|                                      |  [  Enviar Reporte  ] (Teal)  |
+-----------------------------------------------------------------------+

### Vista Móvil (Apilada / Vertical)
+-----------------------------------+
| [Logo VozRD] Nuevo Reporte        |
+-----------------------------------+
| Título *                          |
| [ Ej. Luminaria apagada...      ] |
|                                   |
| Categoría *                       |
| [ Seleccionar categoría v       ] |
|                                   |
| Dirección / Sector *              |
| [ Calle / Sector / Referencia   ] |
| [ Usar mi ubicación actual (GPS)  ] |
|                                   |
| Descripción *                     |
| [ Describe qué ocurre...        ] |
|                                   |
| Evidencia (Foto)                  |
| [ + Adjuntar imagen             ] |
|                                   |
| [      Enviar Reporte     ] (Teal)|
+-----------------------------------+

---

## 3. Especificaciones de Componentes (Guía Visual aplicada)

* **Fondo General:** `#F8FAFC` con secciones o tarjetas en `#FFFFFF`, bordes `#E2E8F0` y esquinas redondeadas de `8px` (`rounded-lg`).
* **Encabezados y Etiquetas:** `#1E3A5F` (Azul Marino) y `#1E293B` para texto principal.
* **Botón Principal (Enviar Reporte):** Fondo turquesa `#0F766E`, texto blanco `#FFFFFF`, altura cómoda para toque en móvil (`min-height: 44px`).
* **Alertas / Acciones Destacadas:** Acento ámbar `#F59E0B` para avisos o estado pendiente al crear.

---

## 4. Campos del Formulario y Validaciones

| Campo | Tipo | Requerido | Validaciones Frontend |
| :--- | :--- | :--- | :--- |
| **Título** | `text` | Sí | Mínimo 5 caracteres. |
| **Categoría** | `select` | Sí | Debe seleccionar una categoría válida. |
| **Dirección / Ubicación** | `text` / `map` | Sí | Dirección o coordenada/sector ingresado. |
| **Descripción** | `textarea` | Sí | Mínimo 15 caracteres. |
| **Evidencia (Imagen)** | `file` | No | Formatos permitidos: JPG, PNG, WEBP (tamaño máximo definido por el proyecto). |

---

## 5. Estados de la Pantalla

1. **Estado Inicial:** Campos listos para completar, con diseño adaptable a ancho móvil y de escritorio.
2. **Validación / Error:** Resalta en rojo `#EF4444` los campos obligatorios incompletos o inválidos antes de enviar.
3. **Enviando Reporte (Loading):** Deshabilita el botón de envío y muestra indicador de carga para evitar envíos duplicados.
4. **Reporte Enviado (Éxito):** Muestra confirmación en verde `#10B981` con código o resumen del reporte creado y opción para ver el reporte o crear otro.
