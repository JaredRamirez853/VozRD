import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import Aviso from "../componentes/Aviso.jsx";
import Campo from "../componentes/Campo.jsx";

export default function Recuperar() {
  const [correo, setCorreo] = useState("");
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviar(evento) {
    evento.preventDefault();
    setError("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) {
      setError("Escribe un correo válido");
      return;
    }
    setEnviando(true);
    try {
      const respuesta = await api.post("/auth/forgot-password", { correo: correo.trim() }, { sinSesion: true });
      setMensaje(respuesta.mensaje);
    } catch (fallo) {
      setError(fallo.campos?.correo ?? fallo.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="pagina pagina-angosta">
      <h1>Recuperar tu contraseña</h1>
      {mensaje ? (
        <>
          <Aviso tipo="exito">{mensaje}</Aviso>
          <p>Revisa también la carpeta de correo no deseado. El enlace funciona una sola vez.</p>
          <Link className="boton boton-secundario" to="/ingresar">Volver a ingresar</Link>
        </>
      ) : (
        <>
          <p>Escribe el correo de tu cuenta y te enviamos un enlace para crear una contraseña nueva.</p>
          <form onSubmit={enviar} noValidate>
            <Campo id="correo-recuperar" type="email" etiqueta="Correo" value={correo} onChange={(e) => setCorreo(e.target.value)} error={error} autoComplete="email" />
            <button type="submit" className="boton boton-primario boton-ancho" disabled={enviando}>
              {enviando ? "Enviando..." : "Enviar el enlace"}
            </button>
          </form>
          <p className="separado"><Link to="/ingresar">Volver a ingresar</Link></p>
        </>
      )}
    </div>
  );
}
