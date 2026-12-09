import { useEffect, useState } from "react";

const institucionesDePrueba = [
  {
    id: 1,
    nombre: "Ayuntamiento de Santo Domingo Este",
    correo: "ayuntamiento@example.com",
    activa: true,
  },
  {
    id: 2,
    nombre: "Obras Públicas",
    correo: "obras@example.com",
    activa: false,
  },
];

const catalogosDePrueba = {
  categorias: [
    { id: 1, nombre: "Alumbrado" },
    { id: 2, nombre: "Vías públicas" },
  ],
  zonas: [
    { id: 1, nombre: "Zona norte" },
    { id: 2, nombre: "Zona sur" },
  ],
};

export default function Instituciones() {
  const [instituciones, setInstituciones] = useState(institucionesDePrueba);
  const [filtroEstado, setFiltroEstado] = useState("todas");
  const [busqueda, setBusqueda] = useState("");
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [institucionEnEdicion, setInstitucionEnEdicion] = useState(null);
  const [errorFormulario, setErrorFormulario] = useState("");
  const [catalogos, setCatalogos] = useState(null);
  const [errorCatalogos, setErrorCatalogos] = useState("");
  const [mensaje, setMensaje] = useState("");

  useEffect(() => {
    if (!mostrarFormulario) return;

    const controlador = new AbortController();
    const opciones = { signal: controlador.signal };

    async function cargarCatalogos() {
      try {
        const [respuestaCategorias, respuestaZonas] = await Promise.all([
          fetch("/api/categorias", opciones),
          fetch("/api/zonas", opciones),
        ]);

        if (!respuestaCategorias.ok || !respuestaZonas.ok) {
          const respuesta = !respuestaCategorias.ok
            ? respuestaCategorias
            : respuestaZonas;
          const datos = await respuesta.json().catch(() => null);
          throw new Error(
            datos?.error || "No se pudieron cargar las categorías y zonas."
          );
        }

        const [categorias, zonas] = await Promise.all([
          respuestaCategorias.json(),
          respuestaZonas.json(),
        ]);

        if (!Array.isArray(categorias) || !Array.isArray(zonas)) {
          throw new Error("La API devolvió un formato de catálogo inesperado.");
        }

        if (categorias.length === 0 || zonas.length === 0) {
          throw new Error("La base de datos debe tener categorías y zonas.");
        }

        if (!controlador.signal.aborted) {
          setCatalogos({ categorias, zonas });
        }
      } catch (error) {
        if (!controlador.signal.aborted) {
          setErrorCatalogos(error.message);
        }
      }
    }

    cargarCatalogos();

    return () => controlador.abort();
  }, [mostrarFormulario]);

  const textoBuscado = busqueda.trim().toLowerCase();

  const institucionesVisibles = instituciones.filter((institucion) => {
    const coincideNombre = institucion.nombre
      .toLowerCase()
      .includes(textoBuscado);

    const coincideEstado =
      filtroEstado === "todas" ||
      institucion.activa === (filtroEstado === "activas");

    return coincideNombre && coincideEstado;
  });

  function cerrarFormulario() {
    setMostrarFormulario(false);
    setInstitucionEnEdicion(null);
    setCatalogos(null);
    setErrorCatalogos("");
    setErrorFormulario("");
  }

  function abrirFormulario(institucion = null) {
    setInstitucionEnEdicion(institucion);
    setErrorFormulario("");
    setMensaje("");
    setMostrarFormulario(true);
  }

  function usarCatalogosDePrueba() {
    setCatalogos(catalogosDePrueba);
    setErrorCatalogos("");
  }

  function guardarInstitucion(evento) {
    evento.preventDefault();

    if (!catalogos) return;

    const datos = new FormData(evento.currentTarget);
    const categorias = datos.getAll("categorias").map(Number);
    const zonas = datos.getAll("zonas").map(Number);

    if (categorias.length === 0 || zonas.length === 0) {
      setErrorFormulario("Selecciona al menos una categoría y una zona.");
      return;
    }

    const datosInstitucion = {
      nombre: datos.get("nombre").trim(),
      correo: datos.get("correo").trim(),
      telefono: datos.get("telefono").trim(),
      categorias,
      zonas,
    };

    if (institucionEnEdicion) {
      const { id } = institucionEnEdicion;

      setInstituciones((lista) =>
        lista.map((institucion) =>
          institucion.id === id
            ? { ...institucion, ...datosInstitucion }
            : institucion
        )
      );
      setMensaje(`${datosInstitucion.nombre} se actualizó.`);
    } else {
      const nuevaInstitucion = {
        ...datosInstitucion,
        id: crypto.randomUUID(),
        activa: true,
      };

      setInstituciones((lista) => [...lista, nuevaInstitucion]);
      setMensaje(`${nuevaInstitucion.nombre} se agregó a la tabla.`);
    }

    setBusqueda("");
    setFiltroEstado("todas");
    cerrarFormulario();
  }

  function cambiarEstadoInstitucion(institucion) {
    const activa = !institucion.activa;

    setInstituciones((lista) =>
      lista.map((actual) =>
        actual.id === institucion.id ? { ...actual, activa } : actual
      )
    );

    setMensaje(
      `${institucion.nombre} pasó a ${activa ? "Activa" : "Inactiva"}.`
    );
  }

  return (
    <section>
      <h2>Instituciones</h2>

      <button
        type="button"
        aria-expanded={mostrarFormulario}
        onClick={
          mostrarFormulario ? cerrarFormulario : () => abrirFormulario()
        }
      >
        {mostrarFormulario ? "Cancelar" : "Nueva institución"}
      </button>

      {mostrarFormulario && (
        <form
          key={institucionEnEdicion?.id ?? "nueva"}
          onSubmit={guardarInstitucion}
        >
          <fieldset>
            <legend>
              {institucionEnEdicion ? "Editar institución" : "Nueva institución"}
            </legend>

            <label>
              Nombre{" "}
              <input
                name="nombre"
                defaultValue={institucionEnEdicion?.nombre ?? ""}
                required
                pattern={".*\\S.*"}
              />
            </label>

            <label>
              Correo del encargado{" "}
              <input
                name="correo"
                type="email"
                defaultValue={institucionEnEdicion?.correo ?? ""}
                required
              />
            </label>

            <label>
              Teléfono (opcional){" "}
              <input
                name="telefono"
                type="tel"
                defaultValue={institucionEnEdicion?.telefono ?? ""}
              />
            </label>
          </fieldset>

          {!catalogos && !errorCatalogos && (
            <p role="status">Cargando categorías y zonas…</p>
          )}

          {errorCatalogos && (
            <>
              <p role="alert">{errorCatalogos}</p>

              {import.meta.env.DEV && (
                <button type="button" onClick={usarCatalogosDePrueba}>
                  Usar catálogos de prueba
                </button>
              )}
            </>
          )}

          {catalogos && (
            <>
              {catalogos === catalogosDePrueba && (
                <p>Estás usando categorías y zonas de prueba.</p>
              )}

              <fieldset>
                <legend>Categorías</legend>

                {catalogos.categorias.map((categoria) => (
                  <label key={categoria.id}>
                    <input
                      type="checkbox"
                      name="categorias"
                      value={categoria.id}
                      defaultChecked={
                        institucionEnEdicion?.categorias?.includes(
                          Number(categoria.id)
                        ) ?? false
                      }
                    />
                    {categoria.nombre}
                  </label>
                ))}
              </fieldset>

              <fieldset>
                <legend>Zonas</legend>

                {catalogos.zonas.map((zona) => (
                  <label key={zona.id}>
                    <input
                      type="checkbox"
                      name="zonas"
                      value={zona.id}
                      defaultChecked={
                        institucionEnEdicion?.zonas?.includes(Number(zona.id)) ??
                        false
                      }
                    />
                    {zona.nombre}
                  </label>
                ))}
              </fieldset>
            </>
          )}

          {errorFormulario && <p role="alert">{errorFormulario}</p>}

          <button type="submit" disabled={!catalogos}>
            {institucionEnEdicion ? "Guardar cambios" : "Guardar"}
          </button>
        </form>
      )}

      {mensaje && <p role="status">{mensaje}</p>}

      <label>
        Buscar por nombre{" "}
        <input
          type="search"
          value={busqueda}
          onChange={(evento) => setBusqueda(evento.target.value)}
        />
      </label>

      <label>
        Estado{" "}
        <select
          value={filtroEstado}
          onChange={(evento) => setFiltroEstado(evento.target.value)}
        >
          <option value="todas">Todas</option>
          <option value="activas">Activas</option>
          <option value="inactivas">Inactivas</option>
        </select>
      </label>

      <table>
        <thead>
          <tr>
            <th scope="col">Nombre</th>
            <th scope="col">Correo del encargado</th>
            <th scope="col">Estado</th>
            <th scope="col">Acciones</th>
          </tr>
        </thead>

        <tbody>
          {institucionesVisibles.length === 0 && (
            <tr>
              <td colSpan={4}>No se encontraron instituciones.</td>
            </tr>
          )}

          {institucionesVisibles.map((institucion) => (
            <tr key={institucion.id}>
              <td>{institucion.nombre}</td>
              <td>{institucion.correo}</td>
              <td>{institucion.activa ? "Activa" : "Inactiva"}</td>
              <td>
                <button
                  type="button"
                  aria-label={`Editar ${institucion.nombre}`}
                  onClick={() => abrirFormulario(institucion)}
                >
                  Editar
                </button>{" "}
                <button
                  type="button"
                  aria-label={`${institucion.activa ? "Desactivar" : "Activar"} ${institucion.nombre}`}
                  onClick={() => cambiarEstadoInstitucion(institucion)}
                >
                  {institucion.activa ? "Desactivar" : "Activar"}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
