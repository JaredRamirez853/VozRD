# Prototipo: Inicio de Sesión y Recuperación de Contraseña (VOZ-14 / HU-02)

## 1. Descripción de la Vista
Pantallas de autenticación para que ciudadanos, instituciones y administradores accedan a VozRD con su correo y contraseña, además del flujo para recuperar el acceso en caso de olvido.

---

## 2. Layout y Estructura Visual (Wireframe)

### Pantalla A: Inicio de Sesión
+---------------------------------------------------+
|                 [Logo VozRD]                      |
|               Iniciar Sesión                      |
|                                                   |
|  Correo electrónico *                             |
|  [ usuario@ejemplo.com                          ] |
|                                                   |
|  Contraseña *                                     |
|  [ ••••••••••••                           (Ver) ] |
|                                                   |
|  [x] Recordarme          ¿Olvidaste tu contraseña?|
|                                                   |
|  [            Iniciar Sesión            ] (Teal)  |
|                                                   |
|  ¿No tienes cuenta? Regístrate aquí               |
+---------------------------------------------------+

### Pantalla B: Recuperar Contraseña
+---------------------------------------------------+
|                 [Logo VozRD]                      |
|            Recuperar Contraseña                   |
|                                                   |
|  Ingresa el correo asociado a tu cuenta para      |
|  recibir instrucciones de restablecimiento.       |
|                                                   |
|  Correo electrónico *                             |
|  [ usuario@ejemplo.com                          ] |
|                                                   |
|  [       Enviar enlace de recuperación  ] (Teal)  |
|                                                   |
|  <- Volver a Iniciar Sesión                       |
+---------------------------------------------------+

---

## 3. Especificaciones de Componentes (Guía Visual aplicada)

* **Contenedor Central:** Tarjeta blanca (`#FFFFFF`) centrada sobre fondo `#F8FAFC`, con borde `#E2E8F0` y bordes redondeados (`8px`).
* **Encabezados:** Azul Marino (`#1E3A5F`).
* **Botón Principal:** Fondo turquesa `#0F766E` con texto blanco `#FFFFFF` y ancho completo dentro de la tarjeta.
* **Enlaces Secundarios:** Color turquesa `#0F766E` con subrayado al pasar el cursor.

---

## 4. Campos y Validaciones

| Pantalla | Campo | Requerido | Validación Frontend |
| :--- | :--- | :--- | :--- |
| **Login** | Correo electrónico | Sí | Formato de correo válido (`@` y dominio). |
| **Login** | Contraseña | Sí | Campo no vacío; opción para mostrar/ocultar texto. |
| **Recuperación** | Correo electrónico | Sí | Formato de correo válido antes de habilitar envío. |

---

## 5. Estados de la Pantalla

1. **Cargando (Loading):** Botón deshabilitado con indicador de carga mientras valida credenciales o envía el correo.
2. **Error de Credenciales / Cuenta Inactiva:** Alerta en rojo (`#EF4444`) indicando credenciales inválidas o cuenta desactivada sin revelar datos sensibles.
3. **Recuperación Enviada:** Mensaje de confirmación en verde (`#10B981`) indicando que se enviaron las instrucciones si el correo existe en el sistema.
