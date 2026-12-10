import { useState } from "react";
import { api } from "../api.js";
import Aviso from "../componentes/Aviso.jsx";
import Campo from "../componentes/Campo.jsx";
import { useSesion } from "../sesion.jsx";

const ETIQUETA_ROL = { ciudadano: "Ciudadano", institucion: "Encargado de institución", administrador: "Administrador" };

export default function Perfil() {
  const { usuario, actualizarUsuario } = useSesion();
  const [nombre, setNombre] = useState(usuario.nombre);
  const [avisos, setAvisos] = useState(usuario.recibirAvisos);
  const [errores, setErrores] = useState({});
  const [mensaje, setMensaje] = useState("");
  const [fallo, setFallo] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function guardar(evento) {
    evento.preventDefault();
    setMensaje("");
    setFallo("");
    if (nombre.trim().length < 2) {
      setErrores({ nombre: "Escribe tu nombre" });
      return;
    }
    setErrores({});
    setEnviando(true);
    try {
      const perfil = await api.patch("/auth/me", { nombre: nombre.trim(), recibirAvisos: avisos });
      actualizarUsuario(perfil);
      setMensaje("Cambios guardados.");
    } catch (error) {
      setErrores(error.campos);
      setFallo(error.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="pagina pagina-angosta">
      <h1>Mi cuenta</h1>
      <dl className="datos">
        <div><dt>Correo</dt><dd>{usuario.correo}</dd></div>
        <div><dt>Tipo de cuenta</dt><dd>{ETIQUETA_ROL[usuario.rol]}</dd></div>
        {usuario.institucion && <div><dt>Institución</dt><dd>{usuario.institucion}</dd></div>}
      </dl>
      {fallo && <Aviso tipo="error">{fallo}</Aviso>}
      {mensaje && <Aviso tipo="exito">{mensaje}</Aviso>}
      <form onSubmit={guardar} noValidate>
        <Campo id="nombre-perfil" etiqueta="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} error={errores.nombre} autoComplete="name" />
        <div className="opcion">
          <input id="avisos" type="checkbox" checked={avisos} onChange={(e) => setAvisos(e.target.checked)} />
          <label htmlFor="avisos">Recibir un correo cuando cambie el estado de mis reportes</label>
        </div>
        <button type="submit" className="boton boton-primario" disabled={enviando}>
          {enviando ? "Guardando..." : "Guardar cambios"}
        </button>
      </form>
    </div>
  );
}
