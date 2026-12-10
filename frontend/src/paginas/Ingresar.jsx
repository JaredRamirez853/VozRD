import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import Aviso from "../componentes/Aviso.jsx";
import Campo from "../componentes/Campo.jsx";
import CampoContrasena from "../componentes/CampoContrasena.jsx";
import { inicioDelRol, useSesion } from "../sesion.jsx";

export default function Ingresar() {
  const { usuario, iniciarSesion } = useSesion();
  const navegar = useNavigate();
  const { state } = useLocation();
  const [correo, setCorreo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [errores, setErrores] = useState({});
  const [fallo, setFallo] = useState("");
  const [enviando, setEnviando] = useState(false);

  if (usuario) return <Navigate to={state?.desde ?? inicioDelRol(usuario.rol)} replace />;

  async function enviar(evento) {
    evento.preventDefault();
    const nuevos = {};
    if (!correo.trim()) nuevos.correo = "Escribe tu correo";
    if (!contrasena) nuevos.contrasena = "Escribe tu contraseña";
    setErrores(nuevos);
    setFallo("");
    if (Object.keys(nuevos).length) return;
    setEnviando(true);
    try {
      const perfil = await iniciarSesion(correo.trim(), contrasena);
      navegar(state?.desde ?? inicioDelRol(perfil.rol), { replace: true });
    } catch (error) {
      setFallo(error.message);
      setEnviando(false);
    }
  }

  return (
    <div className="pagina pagina-angosta">
      <h1>Ingresar</h1>
      <p>Entra para ver tus reportes, o para atender los de tu institución.</p>
      {state?.desde && <Aviso tipo="info">Necesitas ingresar para ver esa página.</Aviso>}
      {fallo && <Aviso tipo="error">{fallo}</Aviso>}
      <form onSubmit={enviar} noValidate>
        <Campo id="correo" type="email" etiqueta="Correo" value={correo} onChange={(e) => setCorreo(e.target.value)} error={errores.correo} autoComplete="username" />
        <CampoContrasena id="contrasena" autoComplete="current-password" value={contrasena} onChange={(e) => setContrasena(e.target.value)} error={errores.contrasena} />
        <button type="submit" className="boton boton-primario boton-ancho" disabled={enviando}>
          {enviando ? "Ingresando..." : "Ingresar"}
        </button>
      </form>
      <p className="separado"><Link to="/recuperar">Olvidé mi contraseña</Link></p>
      <p>¿No tienes cuenta? <Link to="/registro">Crea una gratis</Link>. También puedes <Link to="/reportar">reportar sin cuenta</Link>.</p>
    </div>
  );
}
