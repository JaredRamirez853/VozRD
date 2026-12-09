import { useEffect, useRef, useState } from "react";
import Logo from "../components/Logo.jsx";
import Boton from "../components/Boton.jsx";
import MapaUbicacion from "../components/MapaUbicacion.jsx";
import { leerSesion } from "../sesion.js";

// Prototipo del formulario de reporte (VOZ-27 / HU-04). Los límites coinciden con docs/api.md.
const MIN_TITULO = 5;
const MIN_DESCRIPCION = 15;
const MAX_FOTOS = 3;
const MAX_MB = 5;
const TIPOS = ["image/jpeg", "image/png", "image/webp"];

// El backend limita los reportes anónimos por dispositivo; este id vive en el navegador.
function dispositivoId() {
  try {
    let id = localStorage.getItem("vozrd_dispositivo");
    if (!id) { id = crypto.randomUUID(); localStorage.setItem("vozrd_dispositivo", id); }
    return id;
  } catch { return ""; }
}

function validar({ titulo, categoriaId, direccion, descripcion, coords, fotos }) {
  const e = {};
  if (titulo.trim().length < MIN_TITULO) e.titulo = `El título debe tener al menos ${MIN_TITULO} caracteres`;
  if (!categoriaId) e.categoriaId = "Elige una categoría";
  if (direccion.trim().length < 3) e.direccion = "Escribe la dirección, sector o una referencia";
  if (!coords) e.ubicacion = "Marca el punto en el mapa o usa tu ubicación actual";
  if (descripcion.trim().length < MIN_DESCRIPCION) e.descripcion = `Describe el problema con al menos ${MIN_DESCRIPCION} caracteres`;
  if (fotos.length === 0) e.fotos = "Agrega al menos una foto";
  return e;
}

function Error({ id, texto }) {
  return texto ? <p id={`${id}-error`} className="mensaje-error" role="alert">{texto}</p> : null;
}

export default function Reportar() {
  const sesion = leerSesion();
  const [categorias, setCategorias] = useState([]);
  const [datos, setDatos] = useState({ titulo: "", categoriaId: "", direccion: "", descripcion: "" });
  const [coords, setCoords] = useState(null);
  const [buscandoGps, setBuscandoGps] = useState(false);
  const [fotos, setFotos] = useState([]);
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState("");
  const [cargando, setCargando] = useState(false);
  const [creado, setCreado] = useState(null);
  const [seguimiento, setSeguimiento] = useState(null); // detalle del reporte creado (GET por código)
  const [cargandoSeg, setCargandoSeg] = useState(false);
  const inputFotos = useRef(null);

  useEffect(() => {
    fetch("/api/categorias")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setCategorias)
      .catch(() => setErrorGeneral("No se pudieron cargar las categorías. Recarga la página."));
  }, []);

  const cambiar = (e) => setDatos({ ...datos, [e.target.name]: e.target.value });

  function usarGps() {
    if (!navigator.geolocation) {
      setErrores((p) => ({ ...p, ubicacion: "Tu navegador no permite obtener la ubicación" }));
      return;
    }
    setBuscandoGps(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) => {
        setCoords({ latitud: c.latitude, longitud: c.longitude });
        setErrores((p) => ({ ...p, ubicacion: undefined }));
        setBuscandoGps(false);
      },
      () => {
        setErrores((p) => ({ ...p, ubicacion: "No pudimos obtener tu ubicación. Revisa el permiso del navegador." }));
        setBuscandoGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function elegirFotos(e) {
    const nuevas = [...fotos];
    let aviso;
    for (const f of e.target.files) {
      if (!TIPOS.includes(f.type)) aviso = "Solo se aceptan imágenes JPG, PNG o WebP";
      else if (f.size > MAX_MB * 1024 * 1024) aviso = `Cada foto debe pesar como máximo ${MAX_MB} MB`;
      else if (nuevas.length >= MAX_FOTOS) aviso = `Puedes adjuntar hasta ${MAX_FOTOS} fotos`;
      else nuevas.push(f);
    }
    e.target.value = "";
    setFotos(nuevas);
    setErrores((p) => ({ ...p, fotos: aviso }));
  }

  function elegirPunto(p) {
    setCoords(p);
    setErrores((prev) => ({ ...prev, ubicacion: undefined }));
  }

  async function verReporte() {
    setCargandoSeg(true);
    try {
      const r = await fetch(`/api/reportes/codigo/${encodeURIComponent(creado.codigo)}`);
      const cuerpo = await r.json().catch(() => ({}));
      setSeguimiento(r.ok ? cuerpo : { error: cuerpo.error || "No se pudo consultar el reporte" });
    } catch {
      setSeguimiento({ error: "No se pudo conectar con el servidor" });
    } finally {
      setCargandoSeg(false);
    }
  }

  const quitarFoto = (i) => setFotos(fotos.filter((_, n) => n !== i));

  async function enviar(e) {
    e.preventDefault();
    setErrorGeneral("");
    const encontrados = validar({ ...datos, coords, fotos });
    setErrores(encontrados);
    if (Object.keys(encontrados).length > 0) return;

    // La API no tiene campos de título ni dirección: se guardan al inicio de la descripción.
    const descripcion = `${datos.titulo.trim()}\nDirección: ${datos.direccion.trim()}\n\n${datos.descripcion.trim()}`;
    const form = new FormData();
    form.append("categoriaId", datos.categoriaId);
    form.append("descripcion", descripcion);
    form.append("latitud", coords.latitud);
    form.append("longitud", coords.longitud);
    const id = dispositivoId();
    if (id) form.append("dispositivoId", id);
    fotos.forEach((f) => form.append("fotos", f));

    setCargando(true);
    try {
      const respuesta = await fetch("/api/reportes", {
        method: "POST",
        headers: sesion?.token ? { Authorization: `Bearer ${sesion.token}` } : {},
        body: form,
      });
      const cuerpo = await respuesta.json().catch(() => ({}));
      if (respuesta.status === 201) { setCreado(cuerpo); return; }
      if (cuerpo.campos) setErrores(cuerpo.campos);
      setErrorGeneral(cuerpo.error || "No se pudo enviar el reporte");
    } catch {
      setErrorGeneral("No se pudo conectar con el servidor. Inténtalo de nuevo.");
    } finally {
      setCargando(false);
    }
  }

  function otroReporte() {
    setDatos({ titulo: "", categoriaId: "", direccion: "", descripcion: "" });
    setCoords(null); setFotos([]); setErrores({}); setCreado(null); setSeguimiento(null);
  }

  const campo = (id) => ({
    id, name: id,
    "aria-invalid": errores[id] ? "true" : "false",
    "aria-describedby": errores[id] ? `${id}-error` : undefined,
  });

  return (
    <div className="reporte-pagina">
      <header className="encabezado">
        <div className="encabezado-interior reporte-ancho">
          <Logo />
          <h1 className="reporte-titulo">Nuevo reporte<span className="solo-pc"> ciudadano</span></h1>
          <span className="reporte-usuario">{sesion?.rol ? `Sesión: ${sesion.rol}` : "Modo rápido"}</span>
        </div>
      </header>

      <main className="reporte-ancho reporte-main">
        {creado ? (
          <section className="tarjeta reporte-exito" role="status">
            <h2>Reporte <span className="acento">enviado</span></h2>
            <p>Guarda tu código de seguimiento:</p>
            <p className="reporte-codigo">{creado.codigo}</p>
            <p className="reporte-estado">Estado: <strong className="insignia-pendiente">{creado.estado}</strong></p>
            {creado.institucion && <p className="reporte-estado">Institución: {creado.institucion}</p>}
            {seguimiento && (seguimiento.error
              ? <p className="mensaje-error" role="alert">{seguimiento.error}</p>
              : (
                <div className="reporte-detalle">
                  <p><strong>{seguimiento.categoria}</strong> · {seguimiento.institucion ?? "Sin institución asignada"}</p>
                  <ol>
                    {seguimiento.historial.map((h, i) => (
                      <li key={i}>
                        <strong>{h.estado}</strong> — {new Date(h.fecha).toLocaleString("es-DO")}
                        {h.comentario && <em>{h.comentario}</em>}
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            <div className="reporte-acciones">
              {!seguimiento && (
                <button type="button" className="boton-secundario" onClick={verReporte} disabled={cargandoSeg}>
                  {cargandoSeg ? "Consultando…" : "Ver reporte"}
                </button>
              )}
              <Boton type="button" onClick={otroReporte}>Crear otro reporte</Boton>
            </div>
          </section>
        ) : (
          <form onSubmit={enviar} noValidate className="reporte-form">
            {errorGeneral && <p className="error-general" role="alert">{errorGeneral}</p>}

            <div className="reporte-columnas">
              <section className="tarjeta">
                <h2>Datos del <span className="acento">reporte</span></h2>
                <div className="campo o-titulo">
                  <label htmlFor="titulo">Título del reporte *</label>
                  <input {...campo("titulo")} type="text" placeholder="Ej. Bache profundo en la calle principal"
                    value={datos.titulo} onChange={cambiar} />
                  <Error id="titulo" texto={errores.titulo} />
                </div>
                <div className="campo o-categoria">
                  <label htmlFor="categoriaId">Categoría *</label>
                  <select {...campo("categoriaId")} value={datos.categoriaId} onChange={cambiar}>
                    <option value="">Seleccionar categoría</option>
                    {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                  </select>
                  <Error id="categoriaId" texto={errores.categoriaId} />
                </div>
                <div className="campo o-descripcion">
                  <label htmlFor="descripcion">Descripción *</label>
                  <textarea {...campo("descripcion")} rows={5} placeholder="Detalla el problema..."
                    value={datos.descripcion} onChange={cambiar} />
                  <Error id="descripcion" texto={errores.descripcion} />
                </div>
              </section>

              <section className="tarjeta">
                <h2>Ubicación y <span className="acento">evidencia</span></h2>
                <div className="campo o-direccion">
                  <label htmlFor="direccion">Dirección / Sector *</label>
                  <input {...campo("direccion")} type="text" placeholder="Ej. Alma Rosa II, Santo Domingo Este"
                    value={datos.direccion} onChange={cambiar} />
                  <Error id="direccion" texto={errores.direccion} />
                </div>

                <div className="campo o-ubicacion">
                  <MapaUbicacion punto={coords} alElegir={elegirPunto} />
                  <button type="button" className="boton-secundario" onClick={usarGps} disabled={buscandoGps}>
                    {buscandoGps ? "Buscando ubicación…" : "Usar mi ubicación actual (GPS)"}
                  </button>
                  <p className={coords ? "reporte-gps reporte-gps--ok" : "reporte-gps"}>
                    {coords
                      ? `Punto marcado: ${coords.latitud.toFixed(5)}, ${coords.longitud.toFixed(5)}`
                      : "Haz clic en el mapa para marcar el punto o usa el GPS"}
                  </p>
                  <Error id="ubicacion" texto={errores.ubicacion} />
                </div>

                <div className="campo o-fotos">
                  <label htmlFor="fotos">Fotos / Evidencia * <small>(1 a {MAX_FOTOS}, JPG, PNG o WebP, hasta {MAX_MB} MB)</small></label>
                  <input ref={inputFotos} id="fotos" type="file" accept={TIPOS.join(",")} multiple hidden onChange={elegirFotos} />
                  <button type="button" className="boton-secundario" onClick={() => inputFotos.current.click()}
                    disabled={fotos.length >= MAX_FOTOS}>
                    + Subir o tomar foto
                  </button>
                  {fotos.length > 0 && (
                    <ul className="reporte-fotos">
                      {fotos.map((f, i) => (
                        <li key={`${f.name}-${i}`}>
                          <span>{f.name}</span>
                          <button type="button" onClick={() => quitarFoto(i)} aria-label={`Quitar ${f.name}`}>×</button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <Error id="fotos" texto={errores.fotos} />
                </div>

                <Boton type="submit" cargando={cargando} className="o-enviar">Enviar reporte</Boton>
              </section>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
