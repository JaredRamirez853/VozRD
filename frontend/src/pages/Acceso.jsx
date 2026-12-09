import { useState } from "react";
import Layout from "../components/Layout.jsx";
import Campo from "../components/Campo.jsx";
import Boton from "../components/Boton.jsx";
import { guardarSesion } from "../sesion.js";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Acceso() {
  const [datos, setDatos] = useState({ correo: "", contrasena: "" });
  const [recordar, setRecordar] = useState(true);
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState("");
  const [cargando, setCargando] = useState(false);

  const cambiar = (e) => setDatos({ ...datos, [e.target.name]: e.target.value });

  async function enviar(e) {
    e.preventDefault();
    setErrorGeneral("");
    const encontrados = {};
    if (!EMAIL.test(datos.correo)) encontrados.correo = "Correo no válido";
    if (!datos.contrasena) encontrados.contrasena = "Escribe tu contraseña";
    setErrores(encontrados);
    if (Object.keys(encontrados).length > 0) return;

    setCargando(true);
    try {
      const respuesta = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ correo: datos.correo.trim(), contrasena: datos.contrasena }),
      });
      const cuerpo = await respuesta.json().catch(() => ({}));

      if (respuesta.ok) {
        guardarSesion({ token: cuerpo.token, rol: cuerpo.rol }, recordar);
        window.location.hash = "#/inicio";
        return;
      }
      if (cuerpo.campos) setErrores({ correo: cuerpo.campos.correo, contrasena: cuerpo.campos.contrasena });
      setErrorGeneral(cuerpo.error || "No se pudo iniciar sesión");
    } catch {
      setErrorGeneral("No se pudo conectar con el servidor. Inténtalo de nuevo.");
    } finally {
      setCargando(false);
    }
  }

  return (
    <Layout>
      <div className="bienvenida">
        <h1>Qué bueno verte de <span className="acento">nuevo</span></h1>
        <p>Inicia sesión para ver el seguimiento de tus reportes.</p>
      </div>

      <form className="tarjeta" onSubmit={enviar} noValidate>
        <h2>Iniciar <span className="acento">sesión</span></h2>
        {errorGeneral && <p className="error-general" role="alert">{errorGeneral}</p>}

        <Campo id="correo" etiqueta="Correo electrónico" type="email" placeholder="usuario@ejemplo.com"
          autoComplete="email" value={datos.correo} onChange={cambiar} error={errores.correo} />
        <Campo id="contrasena" etiqueta="Contraseña" type="password" placeholder="Tu contraseña"
          autoComplete="current-password" value={datos.contrasena} onChange={cambiar} error={errores.contrasena} />

        <div className="fila-opciones">
          <label className="recordarme">
            <input type="checkbox" checked={recordar} onChange={(e) => setRecordar(e.target.checked)} />
            Recordarme
          </label>
          <a href="#/recuperar">¿Olvidaste tu contraseña?</a>
        </div>

        <Boton type="submit" cargando={cargando}>Iniciar sesión</Boton>

        <div className="alternativas">
          <p>¿No tienes cuenta? <a href="#/registro">Regístrate aquí</a></p>
          <p>¿Quieres reportar rápido? <a href="#/reportar">Reportar sin registro</a></p>
        </div>
      </form>
    </Layout>
  );
}
