import { useState } from "react";
import Campo from "../components/Campo.jsx";
import Boton from "../components/Boton.jsx";

const MIN_CONTRASENA = 8; // Igual que el backend (docs/api.md)
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validar({ nombre, correo, contrasena, confirmar }) {
  const errores = {};
  if (nombre.trim().length < 3) errores.nombre = "El nombre debe tener al menos 3 caracteres";
  if (!EMAIL.test(correo)) errores.correo = "Correo no válido";
  if (contrasena.length < MIN_CONTRASENA)
    errores.contrasena = `La contraseña debe tener al menos ${MIN_CONTRASENA} caracteres`;
  if (confirmar !== contrasena) errores.confirmar = "Las contraseñas no coinciden";
  return errores;
}

export default function Registro() {
  const [datos, setDatos] = useState({ nombre: "", correo: "", contrasena: "", confirmar: "" });
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState("");
  const [cargando, setCargando] = useState(false);
  const [exito, setExito] = useState(false);

  const cambiar = (e) => setDatos({ ...datos, [e.target.name]: e.target.value });

  async function enviar(e) {
    e.preventDefault();
    setErrorGeneral("");
    const encontrados = validar(datos);
    setErrores(encontrados);
    if (Object.keys(encontrados).length > 0) return;

    setCargando(true);
    try {
      const respuesta = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: datos.nombre.trim(),
          correo: datos.correo.trim(),
          contrasena: datos.contrasena,
        }),
      });
      const cuerpo = await respuesta.json().catch(() => ({}));

      if (respuesta.status === 201) {
        setExito(true);
        // Cuando exista la pantalla de acceso (VOZ-17), redirigir aquí.
        setTimeout(() => setExito(false), 4000);
        return;
      }
      // El backend devuelve { error, campos: { correo: "..." } } en validaciones.
      if (cuerpo.campos) {
        setErrores({
          nombre: cuerpo.campos.nombre,
          correo: cuerpo.campos.correo,
          contrasena: cuerpo.campos.contrasena,
        });
      }
      setErrorGeneral(cuerpo.error || "No se pudo crear la cuenta");
    } catch {
      setErrorGeneral("No se pudo conectar con el servidor. Inténtalo de nuevo.");
    } finally {
      setCargando(false);
    }
  }

  return (
    <div className="pagina">
      <header className="encabezado">
        <div className="encabezado-interior">
          <span className="marca">VozRD</span>
          <span className="lema">Tu comunidad habla, nosotros conectamos</span>
        </div>
      </header>

      <main className="contenido">
        <div className="bienvenida">
          <h1>Tu voz importa</h1>
          <p>
            Crea tu cuenta para reportar los problemas de tu comunidad
            y seguir cómo se atienden.
          </p>
        </div>

        <form className="tarjeta" onSubmit={enviar} noValidate>
          <h2>Crear una cuenta</h2>
          {errorGeneral && <p className="error-general" role="alert">{errorGeneral}</p>}

          <Campo id="nombre" etiqueta="Nombre completo" type="text" placeholder="Ej. Juan Pérez"
            autoComplete="name" value={datos.nombre} onChange={cambiar} error={errores.nombre} />
          <Campo id="correo" etiqueta="Correo electrónico" type="email" placeholder="usuario@ejemplo.com"
            autoComplete="email" value={datos.correo} onChange={cambiar} error={errores.correo} />
          <Campo id="contrasena" etiqueta="Contraseña" type="password" placeholder="Mínimo 8 caracteres"
            autoComplete="new-password" value={datos.contrasena} onChange={cambiar} error={errores.contrasena} />
          <Campo id="confirmar" etiqueta="Confirmar contraseña" type="password" placeholder="Repite la contraseña"
            autoComplete="new-password" value={datos.confirmar} onChange={cambiar} error={errores.confirmar} />

          <Boton type="submit" cargando={cargando}>Registrarse</Boton>
          <p className="nota-seguridad">
            Tu contraseña se guarda cifrada. Usamos tu correo solo para tu cuenta y el seguimiento de tus reportes.
          </p>

          <div className="alternativas">
            <p>¿Ya tienes cuenta? <a href="#/acceso">Iniciar sesión</a></p>
            <p>¿Quieres reportar rápido? <a href="#/reportar">Reportar sin registro</a></p>
          </div>
        </form>
      </main>

      <footer className="pie">Cada reporte cuenta.</footer>
      {exito && <div className="toast" role="status">Cuenta creada exitosamente</div>}
    </div>
  );
}
