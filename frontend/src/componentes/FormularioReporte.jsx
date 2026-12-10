import { useEffect, useMemo, useState } from "react";
import { ErrorDeApi } from "../api.js";
import Aviso from "./Aviso.jsx";
import Campo from "./Campo.jsx";
import SelectorUbicacion from "../mapa/SelectorUbicacion.jsx";
import { useCatalogos } from "../hooks/catalogos.js";
import { reducirFoto } from "../util/fotos.js";
import { pesoLegible } from "../util/formato.js";
import { zonaDe } from "../util/geo.js";

const MAX_FOTOS = 3;
const MAX_BYTES = 5 * 1024 * 1024;
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Formulario compartido por reportar y editar. `alEnviar` recibe los datos y puede lanzar un ErrorDeApi.
export default function FormularioReporte({ inicial, pedirCorreo = false, textoBoton, textoEnviando, alEnviar, avisoPrevio }) {
  const { categorias, zonas, cargando: cargandoCatalogos, error: errorCatalogos, recargar } = useCatalogos();
  const [categoriaId, setCategoriaId] = useState(inicial?.categoriaId ? String(inicial.categoriaId) : "");
  const [descripcion, setDescripcion] = useState(inicial?.descripcion ?? "");
  const [ubicacion, setUbicacion] = useState(inicial ? { latitud: inicial.latitud, longitud: inicial.longitud } : null);
  const [sector, setSector] = useState(inicial?.sector ?? "");
  const [correo, setCorreo] = useState("");
  const [existentes, setExistentes] = useState(inicial?.fotos ?? []);
  const [nuevas, setNuevas] = useState([]);
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [procesando, setProcesando] = useState(false);

  const previas = useMemo(() => nuevas.map((archivo) => URL.createObjectURL(archivo)), [nuevas]);
  useEffect(() => () => previas.forEach((url) => URL.revokeObjectURL(url)), [previas]);

  const totalFotos = existentes.length + nuevas.length;

  async function agregarFotos(evento) {
    const elegidas = [...evento.target.files];
    evento.target.value = "";
    if (!elegidas.length) return;
    setProcesando(true);
    const fallos = [];
    const aceptadas = [];
    for (const archivo of elegidas) {
      if (totalFotos + aceptadas.length >= MAX_FOTOS) {
        fallos.push(`Solo se admiten ${MAX_FOTOS} fotos por reporte.`);
        break;
      }
      if (!archivo.type.startsWith("image/")) {
        fallos.push(`${archivo.name} no es una imagen.`);
        continue;
      }
      const lista = await reducirFoto(archivo);
      if (lista.size > MAX_BYTES) {
        fallos.push(`${archivo.name} pesa ${pesoLegible(lista.size)} y el máximo es 5 MB.`);
        continue;
      }
      aceptadas.push(lista);
    }
    setNuevas((actuales) => [...actuales, ...aceptadas]);
    setErrores((e) => ({ ...e, fotos: fallos.join(" ") || undefined }));
    setProcesando(false);
  }

  function revisar() {
    const nuevos = {};
    if (!categoriaId) nuevos.categoriaId = "Elige una categoría";
    const largo = descripcion.trim().length;
    if (largo < 10) nuevos.descripcion = "Escribe al menos 10 caracteres para que la institución entienda qué pasa";
    if (largo > 2000) nuevos.descripcion = "Escribe como máximo 2000 caracteres";
    if (!ubicacion) nuevos.ubicacion = "Marca en el mapa dónde está el problema";
    else if (zonas.length && !zonaDe(ubicacion.latitud, ubicacion.longitud, zonas)) nuevos.ubicacion = "Esa zona todavía no está cubierta por VozRD";
    if (totalFotos < 1) nuevos.fotos = "Agrega al menos una foto del problema";
    if (correo.trim() && !CORREO.test(correo.trim())) nuevos.correo = "Escribe un correo válido";
    return nuevos;
  }

  async function enviar(evento) {
    evento.preventDefault();
    setErrorGeneral("");
    const nuevos = revisar();
    setErrores(nuevos);
    if (Object.keys(nuevos).length) {
      document.getElementById(`campo-${Object.keys(nuevos)[0]}`)?.focus();
      return;
    }
    setEnviando(true);
    try {
      await alEnviar({
        categoriaId: Number(categoriaId),
        descripcion: descripcion.trim(),
        latitud: ubicacion.latitud,
        longitud: ubicacion.longitud,
        sector: sector.trim(),
        correo: correo.trim(),
        fotos: nuevas,
        quitarFotos: inicial?.fotos?.filter((f) => !existentes.some((e) => e.id === f.id)).map((f) => f.id) ?? [],
      });
    } catch (error) {
      if (!(error instanceof ErrorDeApi)) throw error;
      setErrores(error.campos);
      setErrorGeneral(Object.keys(error.campos).length ? "Revisa los campos marcados." : error.message);
      setEnviando(false);
    }
  }

  if (cargandoCatalogos) return <p className="cargando" role="status">Cargando el formulario...</p>;
  if (errorCatalogos) {
    return (
      <Aviso tipo="error">
        <p>No pudimos cargar las categorías ni las zonas. {errorCatalogos.sinConexion ? "Para reportar por primera vez necesitas conexión: después se guardan en tu teléfono." : errorCatalogos.message}</p>
        <button type="button" className="boton boton-secundario" onClick={recargar}>Intentar de nuevo</button>
      </Aviso>
    );
  }

  return (
    <form onSubmit={enviar} noValidate>
      {avisoPrevio}
      {errorGeneral && <Aviso tipo="error">{errorGeneral}</Aviso>}

      <Campo id="campo-categoriaId" como="select" etiqueta="Categoría" value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)} error={errores.categoriaId} required>
        <option value="">Elige una categoría</option>
        {categorias.map((c) => (
          <option key={c.id} value={c.id}>{c.nombre}</option>
        ))}
      </Campo>

      <Campo
        id="campo-descripcion"
        como="textarea"
        etiqueta="Qué está pasando"
        value={descripcion}
        onChange={(e) => setDescripcion(e.target.value)}
        error={errores.descripcion}
        ayuda={`Cuenta qué ves y qué tan grave es. ${descripcion.trim().length} de 2000 caracteres.`}
        maxLength={2100}
        required
      />

      <SelectorUbicacion valor={ubicacion} alCambiar={setUbicacion} zonas={zonas} error={errores.ubicacion} />

      <Campo
        id="campo-sector"
        etiqueta="Sector o punto de referencia"
        opcional
        value={sector}
        onChange={(e) => setSector(e.target.value)}
        ayuda="Una calle o un lugar conocido cerca ayuda a encontrarlo más rápido."
        maxLength={120}
        autoComplete="off"
      />

      <fieldset className="campo">
        <legend className="etiqueta">Fotos del problema</legend>
        {(existentes.length > 0 || nuevas.length > 0) && (
          <ul className="previas">
            {existentes.map((foto, i) => (
              <li key={foto.id}>
                <img src={foto.url} alt={`Foto guardada ${i + 1}`} width="120" height="120" />
                <button type="button" aria-label={`Quitar la foto guardada ${i + 1}`} onClick={() => setExistentes((l) => l.filter((f) => f.id !== foto.id))}>Quitar</button>
              </li>
            ))}
            {nuevas.map((archivo, i) => (
              <li key={`${archivo.name}-${i}`}>
                <img src={previas[i]} alt={`Foto nueva ${i + 1}`} width="120" height="120" />
                <button type="button" aria-label={`Quitar la foto nueva ${i + 1}`} onClick={() => setNuevas((l) => l.filter((_, n) => n !== i))}>Quitar</button>
              </li>
            ))}
          </ul>
        )}
        {totalFotos < MAX_FOTOS && (
          <>
            <input id="campo-fotos" type="file" accept="image/*" multiple onChange={agregarFotos} disabled={procesando} aria-describedby="ayuda-fotos" aria-invalid={errores.fotos ? "true" : undefined} />
            <p className="ayuda" id="ayuda-fotos">
              {procesando ? "Preparando las fotos..." : `Entre 1 y ${MAX_FOTOS} fotos, de hasta 5 MB cada una. Puedes agregar ${MAX_FOTOS - totalFotos} más.`}
            </p>
          </>
        )}
        {errores.fotos && <p className="error-campo" role="alert">{errores.fotos}</p>}
      </fieldset>

      {pedirCorreo && (
        <Campo
          id="campo-correo"
          type="email"
          etiqueta="Correo para recibir el código"
          opcional
          value={correo}
          onChange={(e) => setCorreo(e.target.value)}
          error={errores.correo}
          ayuda="Te enviamos el código y avisamos cuando cambie el estado. Sin correo, guarda el código que verás al enviar."
          autoComplete="email"
        />
      )}

      <button type="submit" className="boton boton-primario boton-ancho" disabled={enviando || procesando}>
        {enviando ? textoEnviando : textoBoton}
      </button>
    </form>
  );
}
