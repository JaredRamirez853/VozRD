# Prototipo: Pantalla de Registro de Ciudadano (VOZ-8 / HU-01)

## 1. Descripción de la Vista
Pantalla centrada en interfaz limpia y accesible que permite a los ciudadanos crear una cuenta para gestionar y dar seguimiento a sus reportes en VozRD.

---

## 2. Layout y Estructura Visual (Wireframe)

+-----------------------------------------------------------------------+
|  [Logo VozRD] VozRD - Tu comunidad habla, nosotros conectamos         |
+-----------------------------------------------------------------------+
|                                                                       |
|                     +---------------------------+                     |
|                     |     Crear una Cuenta      |                     |
|                     |                           |                     |
|                     |  Nombre Completo *        |                     |
|                     |  [ Ej. Juan Pérez       ] |                     |
|                     |                           |                     |
|                     |  Correo Electrónico *     |                     |
|                     |  [ usuario@ejemplo.com  ] |                     |
|                     |                           |                     |
|                     |  Contraseña *             |                     |
|                     |  [ ••••••••             ] |                     |
|                     |                           |                     |
|                     |  Confirmar Contraseña *   |                     |
|                     |  [ ••••••••             ] |                     |
|                     |                           |                     |
|                     |  [  Registrarse  ] (Teal) |                     |
|                     |                           |                     |
|                     |  ¿Ya tienes cuenta?       |                     |
|                     |  [ Iniciar sesión ]       |                     |
|                     |                           |                     |
|                     |  ¿Quieres reportar rápido?|                     |
|                     |  [ Reportar sin registro ]|                     |
|                     +---------------------------+                     |
|                                                                       |
+-----------------------------------------------------------------------+

---

## 3. Especificaciones de Componentes (Guía Visual aplicada)

* **Contenedor Principal:** Fondo #F8FAFC, tarjeta centrada blanca (#FFFFFF) con bordes redondeados de 8px (rounded-lg) y sombra suave (box-shadow).
* **Encabezados:** Título de tarjeta en #1E3A5F (Azul Marino), peso Bold.
* **Inputs de Formulario:** Bordes #CBD5E1, texto #1E293B, focus visible con anillo en turquesa #0F766E.
* **Botón Principal (Registrarse):** Fondo turquesa #0F766E, texto blanco #FFFFFF, border-radius: 8px, ancho completo (width: 100%).
* **Enlaces de Alternativa:** Texto en turquesa #0F766E, hover subrayado.

---

## 4. Campos del Formulario y Validaciones

| Campo | Tipo | Requerido | Reglas de Validación Frontend |
| :--- | :--- | :--- | :--- |
| **Nombre Completo** | text | Sí | Mínimo 3 caracteres. |
| **Correo Electrónico** | email | Sí | Formato de correo válido (ejemplo@dominio.com). |
| **Contraseña** | password | Sí | Mínimo 6 caracteres. |
| **Confirmar Contraseña** | password | Sí | Debe coincidir exactamente con la contraseña. |

---

## 5. Estados de la Pantalla

1. **Estado Inicial (Vacío):** Formulario listo para escribir, botón de envío habilitado.
2. **Estado de Carga (Loading):** Al hacer clic en Registrarse, el botón muestra un spinner de carga y se deshabilita (disabled).
3. **Estado de Error (Validación):** Muestra texto en rojo #EF4444 debajo del campo correspondiente (ej. "Las contraseñas no coinciden" o "Correo no válido").
4. **Estado de Éxito:** Redirige a la pantalla de Inicio de Sesión o al perfil/formulario con mensaje flotante (Toast) verde #10B981: "Cuenta creada exitosamente".
