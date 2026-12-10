import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api.js";
import Aviso from "../componentes/Aviso.jsx";
import CampoContrasena from "../componentes/CampoContrasena.jsx";

// Sirve para dos enlaces que llegan por correo: recuperar la contraseña y aceptar la invitación de una institución.
export default function CrearContrasena({ invitacion = false }) {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [contrasena, setContrasena] = useState("");
  const [repetida, setRepetida] = useState("");
  const [errores, setErrores] = useState({});
  const [fallo, setFallo] = useState("");
  const [listo, setListo] = useState(null);
  const [enviando, setEnviando] = useState(false);

  const titulo = invitacion ? "Crea tu contraseña" : "Crea una contraseña nueva";

  async function enviar(evento) {
    evento.preventDefault();
    const nuevos = {};
    if (contrasena.length < 8) nuevos.contrasena = "Debe tener al menos 8 caracteres";
    if (repetida !== contrasena) nuevos.repetida = "Las contraseñas no coinciden";
    setErrores(nuevos);
    setFallo("");
    if (Object.keys(nuevos).length) return;
    setEnviando(true);
    try {
      const respuesta = invitacion
        ? await api.post("/instituciones/invitacion", { token, contrasena }, { sinSesion: true })
        : await api.post("/auth/reset-password", { token, contrasena }, { sinSesion: true });
      setListo(respuesta);
    } catch (error) {
      setErrores(error.campos);
      setFallo(error.message);
    } finally {
      setEnviando(false);
    }
  }

  if (!token) {
    return (
      <div className="pagina pagina-angosta">
        <h1>{titulo}</h1>
        <Aviso tipo="error">
          Este enlace está incompleto. Ábrelo de nuevo desde el correo que recibiste{invitacion ? "" : " o pide otro en la pantalla de recuperar contraseña"}.
        </Aviso>
        {!invitacion && <Link className="boton boton-secundario" to="/recuperar">Pedir un enlace nuevo</Link>}
      </div>
    );
  }

  if (listo) {
    return (
      <div className="pagina pagina-angosta">
        <h1>Contraseña guardada</h1>
        <Aviso tipo="exito">{invitacion ? `Tu cuenta ${listo.correo} ya está lista.` : listo.mensaje}</Aviso>
        <Link className="boton boton-primario" to="/ingresar">Ingresar</Link>
      </div>
    );
  }

  return (
    <div className="pagina pagina-angosta">
      <h1>{titulo}</h1>
      {invitacion && <p>Con ella entras a la bandeja de reportes de tu institución.</p>}
      {fallo && <Aviso tipo="error">{fallo}{!invitacion && <> <Link to="/recuperar">Pedir un enlace nuevo</Link>.</>}</Aviso>}
      <form onSubmit={enviar} noValidate>
        <CampoContrasena id="contrasena-nueva" etiqueta="Contraseña nueva" autoComplete="new-password" value={contrasena} onChange={(e) => setContrasena(e.target.value)} error={errores.contrasena} ayuda="Mínimo 8 caracteres." />
        <CampoContrasena id="contrasena-repetida" etiqueta="Repite la contraseña" autoComplete="new-password" value={repetida} onChange={(e) => setRepetida(e.target.value)} error={errores.repetida} />
        <button type="submit" className="boton boton-primario boton-ancho" disabled={enviando}>
          {enviando ? "Guardando..." : "Guardar contraseña"}
        </button>
      </form>
    </div>
  );
}
