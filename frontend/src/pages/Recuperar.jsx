import { useState } from "react";
import Layout from "../components/Layout.jsx";
import Campo from "../components/Campo.jsx";
import Boton from "../components/Boton.jsx";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Recuperar() {
  const [correo, setCorreo] = useState("");
  const [error, setError] = useState("");
  const [errorGeneral, setErrorGeneral] = useState("");
  const [cargando, setCargando] = useState(false);
  const [enviado, setEnviado] = useState(false);

  const correoValido = EMAIL.test(correo.trim());

  async function enviar(e) {
    e.preventDefault();
    setErrorGeneral("");
    setEnviado(false);
    if (!correoValido) {
      setError("Correo no válido");
      return;
    }
    setError("");

    setCargando(true);
    try {
      const respuesta = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ correo: correo.trim() }),
      });
      if (respuesta.ok) {
        setEnviado(true);
      } else {
        const cuerpo = await respuesta.json().catch(() => ({}));
        setErrorGeneral(cuerpo.error || "No se pudo enviar el enlace. Inténtalo de nuevo.");
      }
    } catch {
      setErrorGeneral("No se pudo conectar con el servidor. Inténtalo de nuevo.");
    } finally {
      setCargando(false);
    }
  }

  return (
    <Layout>
      <form className="tarjeta" onSubmit={enviar} noValidate>
        <h2>Recuperar <span className="acento">contraseña</span></h2>
        <p className="texto-ayuda">
          Ingresa el correo asociado a tu cuenta para recibir instrucciones de restablecimiento.
        </p>
        {errorGeneral && <p className="error-general" role="alert">{errorGeneral}</p>}
        {enviado && (
          <p className="exito-general" role="status">
            Si el correo existe en el sistema, te enviamos las instrucciones para restablecer tu contraseña.
          </p>
        )}

        <Campo id="correo" etiqueta="Correo electrónico" type="email" placeholder="usuario@ejemplo.com"
          autoComplete="email" value={correo} onChange={(e) => setCorreo(e.target.value)} error={error} />

        <Boton type="submit" cargando={cargando} disabled={!correoValido}>Enviar enlace de recuperación</Boton>

        <div className="alternativas">
          <p><a href="#/acceso">← Volver a Iniciar Sesión</a></p>
        </div>
      </form>
    </Layout>
  );
}
