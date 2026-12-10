import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import Aviso from "../componentes/Aviso.jsx";
import Campo from "../componentes/Campo.jsx";
import CampoContrasena from "../componentes/CampoContrasena.jsx";
import { inicioDelRol, useSesion } from "../sesion.jsx";

export default function Registro() {
  const { usuario, registrar } = useSesion();
  const navegar = useNavigate();
  const [nombre, setNombre] = useState("");
  const [correo, setCorreo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [errores, setErrores] = useState({});
  const [fallo, setFallo] = useState("");
  const [enviando, setEnviando] = useState(false);

  if (usuario) return <Navigate to={inicioDelRol(usuario.rol)} replace />;

  async function enviar(evento) {
    evento.preventDefault();
    const nuevos = {};
    if (nombre.trim().length < 2) nuevos.nombre = "Escribe tu nombre";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) nuevos.correo = "Escribe un correo válido";
    if (contrasena.length < 8) nuevos.contrasena = "Debe tener al menos 8 caracteres";
    setErrores(nuevos);
    setFallo("");
    if (Object.keys(nuevos).length) return;
    setEnviando(true);
    try {
      await registrar(nombre.trim(), correo.trim(), contrasena);
      navegar("/mis-reportes", { replace: true });
    } catch (error) {
      setErrores(error.campos);
      setFallo(Object.keys(error.campos).length ? "Revisa los campos marcados." : error.message);
      setEnviando(false);
    }
  }

  return (
    <div className="pagina pagina-angosta">
      <h1>Crear cuenta</h1>
      <p>Con una cuenta ves todos tus reportes en un solo lugar y puedes editarlos mientras nadie los haya tomado.</p>
      {fallo && <Aviso tipo="error">{fallo}</Aviso>}
      <form onSubmit={enviar} noValidate>
        <Campo id="nombre" etiqueta="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} error={errores.nombre} autoComplete="name" />
        <Campo id="correo-registro" type="email" etiqueta="Correo" value={correo} onChange={(e) => setCorreo(e.target.value)} error={errores.correo} autoComplete="email" />
        <CampoContrasena id="contrasena-registro" autoComplete="new-password" value={contrasena} onChange={(e) => setContrasena(e.target.value)} error={errores.contrasena} ayuda="Mínimo 8 caracteres." />
        <button type="submit" className="boton boton-primario boton-ancho" disabled={enviando}>
          {enviando ? "Creando tu cuenta..." : "Crear cuenta"}
        </button>
      </form>
      <p className="separado">¿Ya tienes cuenta? <Link to="/ingresar">Ingresa</Link>.</p>
    </div>
  );
}
