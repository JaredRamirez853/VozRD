import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../../api.js";
import Aviso from "../../componentes/Aviso.jsx";
import Campo from "../../componentes/Campo.jsx";
import Cargando from "../../componentes/Cargando.jsx";
import Dialogo from "../../componentes/Dialogo.jsx";
import { ErrorDeCarga } from "../../componentes/PantallaEstado.jsx";
import { useCargar } from "../../hooks/cargar.js";
import { useCatalogos } from "../../hooks/catalogos.js";

const alternar = (lista, id) => (lista.includes(id) ? lista.filter((n) => n !== id) : [...lista, id]);

export default function FormularioInstitucion() {
  const { id } = useParams();
  const editando = Boolean(id);
  const navegar = useNavigate();
  const { categorias, zonas, cargando: cargandoCatalogos } = useCatalogos();
  const { datos, cargando, error, recargar } = useCargar(() => (editando ? api.get("/instituciones") : Promise.resolve(null)), [id]);
  const actual = editando ? datos?.find((i) => i.id === Number(id)) : null;

  const [nombre, setNombre] = useState("");
  const [correo, setCorreo] = useState("");
  const [telefono, setTelefono] = useState("");
  const [categoriasElegidas, setCategoriasElegidas] = useState([]);
  const [zonasElegidas, setZonasElegidas] = useState([]);
  const [activa, setActiva] = useState(true);
  const [errores, setErrores] = useState({});
  const [fallo, setFallo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [conflictos, setConflictos] = useState(null);
  const [creada, setCreada] = useState(null);
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    if (!actual) return;
    setNombre(actual.nombre);
    setCorreo(actual.correo);
    setTelefono(actual.telefono ?? "");
    setActiva(actual.activa);
    setCategoriasElegidas([...new Set(actual.cobertura.map((c) => c.categoriaId))]);
    setZonasElegidas([...new Set(actual.cobertura.map((c) => c.zonaId))]);
  }, [actual]);

  async function guardar(principal) {
    const cuerpo = { nombre: nombre.trim(), correo: correo.trim(), telefono: telefono.trim(), categorias: categoriasElegidas, zonas: zonasElegidas };
    if (editando) cuerpo.activa = activa;
    if (principal) cuerpo.principal = principal;
    setEnviando(true);
    setFallo("");
    try {
      if (editando) {
        await api.patch(`/instituciones/${id}`, cuerpo);
        navegar("/panel/instituciones");
      } else {
        setCreada(await api.post("/instituciones", cuerpo));
      }
      setConflictos(null);
    } catch (fallido) {
      if (fallido.status === 409 && fallido.cuerpo.conflictos) {
        setConflictos(fallido.cuerpo.conflictos);
      } else {
        setErrores(fallido.campos);
        setFallo(Object.keys(fallido.campos).length ? "Revisa los campos marcados." : fallido.message);
        setConflictos(null);
      }
    } finally {
      setEnviando(false);
    }
  }

  function enviar(evento) {
    evento.preventDefault();
    const nuevos = {};
    if (!nombre.trim()) nuevos.nombre = "Escribe el nombre de la institución";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) nuevos.correo = "Escribe un correo válido";
    if (!categoriasElegidas.length) nuevos.categorias = "Elige al menos una categoría";
    if (!zonasElegidas.length) nuevos.zonas = "Elige al menos una zona";
    setErrores(nuevos);
    if (Object.keys(nuevos).length) return;
    guardar(null);
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(creada.enlaceInvitacion);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  }

  if (cargando || cargandoCatalogos) return <div className="pagina"><Cargando /></div>;
  if (error) return <div className="pagina"><ErrorDeCarga error={error} alReintentar={recargar} que="la institución" /></div>;
  if (editando && !actual) {
    return (
      <div className="pagina pagina-angosta">
        <Aviso tipo="error">No existe esa institución.</Aviso>
        <Link className="boton boton-primario" to="/panel/instituciones">Volver a Instituciones</Link>
      </div>
    );
  }

  if (creada) {
    return (
      <div className="pagina pagina-angosta">
        <h1>{creada.nombre} quedó registrada</h1>
        <Aviso tipo="exito">Enviamos la invitación a {creada.correo}. El enlace dura 7 días y sirve una sola vez.</Aviso>
        <p>Si el correo no llega, copia este enlace y envíaselo al encargado:</p>
        <div className="campo">
          <label htmlFor="enlace-invitacion">Enlace de invitación</label>
          <input id="enlace-invitacion" type="text" readOnly value={creada.enlaceInvitacion} onFocus={(e) => e.target.select()} />
        </div>
        <div className="acciones">
          <button type="button" className="boton boton-secundario" onClick={copiar}>Copiar el enlace</button>
          <span role="status">{copiado && "Enlace copiado"}</span>
        </div>
        <div className="acciones separado">
          <Link className="boton boton-primario" to="/panel/instituciones">Ir a Instituciones</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="pagina pagina-angosta">
      <p><Link to="/panel/instituciones">Volver a Instituciones</Link></p>
      <h1>{editando ? `Editar ${actual.nombre}` : "Registrar una institución"}</h1>
      {!editando && <p>Al guardar, el encargado recibe un correo para crear su contraseña.</p>}
      {fallo && <Aviso tipo="error">{fallo}</Aviso>}
      <form onSubmit={enviar} noValidate>
        <Campo id="inst-nombre" etiqueta="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} error={errores.nombre} />
        <Campo id="inst-correo" type="email" etiqueta="Correo del encargado" value={correo} onChange={(e) => setCorreo(e.target.value)} error={errores.correo} ayuda="Recibe los avisos de reportes nuevos y entra con este correo." autoComplete="off" />
        <Campo id="inst-telefono" type="tel" etiqueta="Teléfono" opcional value={telefono} onChange={(e) => setTelefono(e.target.value)} autoComplete="off" />

        <fieldset className="campo">
          <legend className="etiqueta">Categorías que atiende</legend>
          {categorias.map((c) => (
            <div className="opcion" key={c.id}>
              <input id={`cat-${c.id}`} type="checkbox" checked={categoriasElegidas.includes(c.id)} onChange={() => setCategoriasElegidas((l) => alternar(l, c.id))} />
              <label htmlFor={`cat-${c.id}`}>{c.nombre}</label>
            </div>
          ))}
          {errores.categorias && <p className="error-campo" role="alert">{errores.categorias}</p>}
        </fieldset>

        <fieldset className="campo">
          <legend className="etiqueta">Zonas donde las atiende</legend>
          {zonas.map((z) => (
            <div className="opcion" key={z.id}>
              <input id={`zona-${z.id}`} type="checkbox" checked={zonasElegidas.includes(z.id)} onChange={() => setZonasElegidas((l) => alternar(l, z.id))} />
              <label htmlFor={`zona-${z.id}`}>{z.nombre}, {z.municipio}</label>
            </div>
          ))}
          {errores.zonas && <p className="error-campo" role="alert">{errores.zonas}</p>}
        </fieldset>

        {editando && (
          <div className="opcion">
            <input id="inst-activa" type="checkbox" checked={activa} onChange={(e) => setActiva(e.target.checked)} />
            <label htmlFor="inst-activa">Institución activa. Si la desactivas, su encargado no puede entrar y deja de recibir reportes nuevos; el historial se conserva.</label>
          </div>
        )}

        <button type="submit" className="boton boton-primario boton-ancho" disabled={enviando}>
          {enviando ? "Guardando..." : editando ? "Guardar cambios" : "Registrar y enviar invitación"}
        </button>
      </form>

      <Dialogo abierto={Boolean(conflictos)} onCerrar={() => setConflictos(null)} titulo="Ya hay una institución para esto">
        <p>Estas combinaciones de categoría y zona ya las atiende otra institución activa. Solo puede haber una por combinación.</p>
        <ul>
          {conflictos?.map((c) => <li key={`${c.categoriaId}-${c.zonaId}`}>{c.categoria} en {c.zona}: {c.institucion}</li>)}
        </ul>
        <div className="acciones">
          <button type="button" className="boton boton-secundario" onClick={() => setConflictos(null)}>Volver al formulario</button>
          <button type="button" className="boton boton-secundario" disabled={enviando} onClick={() => guardar("actual")}>Mantener a la actual</button>
          <button type="button" className="boton boton-primario" disabled={enviando} onClick={() => guardar("nueva")}>Poner a esta como principal</button>
        </div>
      </Dialogo>
    </div>
  );
}
