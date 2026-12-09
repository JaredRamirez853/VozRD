import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const reportesDePrueba = [
  {
    id: 1,
    codigo: "VRD-A1B2C3",
    descripcion: "Bache en la vía principal",
    categoria: "Baches",
    fecha: "2026-12-08",
    sector: "Gazcue",
    ubicacion: "Av. Bolívar",
    estado: "Pendiente",
    fotoUrl: "reportes-prueba/bache.jpg",
    coordenadas: [18.4669, -69.9040],
  },
  {
    id: 2,
    codigo: "VRD-D4E5F6",
    descripcion: "Basura acumulada en la esquina",
    categoria: "Basura",
    fecha: "2026-12-09",
    sector: "Zona Colonial",
    ubicacion: "Calle El Conde",
    estado: "En proceso",
    fotoUrl: "reportes-prueba/basura.jpg",
    coordenadas: [18.4740, -69.8834],
  },
  {
    id: 3,
    codigo: "VRD-G7H8J9",
    descripcion: "Lámpara apagada frente al parque",
    categoria: "Alumbrado",
    fecha: "2026-12-09",
    sector: "Naco",
    ubicacion: "Av. Tiradentes",
    estado: "Resuelto",
    fotoUrl: "reportes-prueba/alumbrado.jpg",
    coordenadas: [18.4787, -69.9286],
  },
];

const estados = ["Pendiente", "En proceso", "Resuelto"];
const coloresEstado = {
  Pendiente: "#F59E0B",
  "En proceso": "#2563EB",
  Resuelto: "#10B981",
};

const categorias = [...new Set(reportesDePrueba.map((reporte) => reporte.categoria))];
const sectores = [...new Set(reportesDePrueba.map((reporte) => reporte.sector))];

function FotoReporte({ fotoUrl, descripcion }) {
  const [fallo, setFallo] = useState(false);

  if (!fotoUrl || fallo) return "Sin foto";

  return (
    <img
      src={import.meta.env.BASE_URL + fotoUrl}
      alt={descripcion}
      width={80}
      height={60}
      loading="lazy"
      style={{ objectFit: "cover", borderRadius: 4 }}
      onError={() => setFallo(true)}
    />
  );
}

function MapaReportes({ reportes, alElegirReporte }) {
  const contenedor = useRef(null);
  const capaReportes = useRef(null);

  useEffect(() => {
    const mapa = L.map(contenedor.current).setView([18.4715, -69.9055], 13);

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(mapa);

    const capa = L.layerGroup().addTo(mapa);
    capaReportes.current = capa;

    return () => mapa.remove();
  }, []);

  useEffect(() => {
    const capa = capaReportes.current;
    capa.clearLayers();

    for (const reporte of reportes) {
      const etiqueta = `${reporte.codigo} · ${reporte.estado}`;
      const punto = document.createElement("span");
      Object.assign(punto.style, {
        display: "block",
        width: "18px",
        height: "18px",
        boxSizing: "border-box",
        border: "2px solid #1E3A5F",
        borderRadius: "50%",
        backgroundColor: coloresEstado[reporte.estado],
      });

      const icono = L.divIcon({
        className: "marcador-reporte",
        iconSize: [18, 18],
        html: punto,
      });

      L.marker(reporte.coordenadas, { icon: icono, title: etiqueta })
        .on("click", () => alElegirReporte(reporte))
        .addTo(capa);
    }
  }, [reportes, alElegirReporte]);

  return (
    <>
      <ul aria-label="Colores de los estados">
        {estados.map((estado) => (
          <li key={estado}>
            <span
              aria-hidden="true"
              style={{
                display: "inline-block",
                width: 12,
                height: 12,
                marginRight: 6,
                border: "1px solid #1E3A5F",
                borderRadius: "50%",
                backgroundColor: coloresEstado[estado],
              }}
            />
            {estado}
          </li>
        ))}
      </ul>
      <div
        ref={contenedor}
        aria-label="Mapa de reportes"
        role="region"
        style={{ height: 360, width: "100%" }}
      />
    </>
  );
}

export default function BandejaReportes() {
  const [vista, setVista] = useState("lista");
  const [estado, setEstado] = useState("");
  const [categoria, setCategoria] = useState("");
  const [fecha, setFecha] = useState("");
  const [sector, setSector] = useState("");
  const [reporteSeleccionado, setReporteSeleccionado] = useState(null);

  const reportesVisibles = useMemo(
    () =>
      reportesDePrueba.filter(
        (reporte) =>
          (!estado || reporte.estado === estado) &&
          (!categoria || reporte.categoria === categoria) &&
          (!fecha || reporte.fecha === fecha) &&
          (!sector || reporte.sector === sector)
      ),
    [estado, categoria, fecha, sector]
  );

  function limpiarFiltros() {
    setEstado("");
    setCategoria("");
    setFecha("");
    setSector("");
  }

  return (
    <section>
      <h2>Bandeja de reportes</h2>

      <fieldset>
        <legend>Filtros</legend>

        <label>
          Estado{" "}
          <select
            value={estado}
            onChange={(evento) => setEstado(evento.target.value)}
          >
            <option value="">Todos</option>
            {estados.map((opcion) => (
              <option key={opcion} value={opcion}>
                {opcion}
              </option>
            ))}
          </select>
        </label>{" "}

        <label>
          Categoría{" "}
          <select
            value={categoria}
            onChange={(evento) => setCategoria(evento.target.value)}
          >
            <option value="">Todas</option>
            {categorias.map((opcion) => (
              <option key={opcion} value={opcion}>
                {opcion}
              </option>
            ))}
          </select>
        </label>{" "}

        <label>
          Fecha{" "}
          <input
            type="date"
            value={fecha}
            onChange={(evento) => setFecha(evento.target.value)}
          />
        </label>{" "}

        <label>
          Sector{" "}
          <select
            value={sector}
            onChange={(evento) => setSector(evento.target.value)}
          >
            <option value="">Todos</option>
            {sectores.map((opcion) => (
              <option key={opcion} value={opcion}>
                {opcion}
              </option>
            ))}
          </select>
        </label>{" "}

        <button type="button" onClick={limpiarFiltros}>
          Limpiar filtros
        </button>
      </fieldset>

      <div aria-label="Vista de reportes" role="group">
        <button
          type="button"
          aria-pressed={vista === "lista"}
          onClick={() => setVista("lista")}
        >
          Lista
        </button>{" "}
        <button
          type="button"
          aria-pressed={vista === "mapa"}
          onClick={() => setVista("mapa")}
        >
          Mapa
        </button>
      </div>

      <p role="status">
        {reportesVisibles.length === 0
          ? "No se encontraron reportes con esos filtros."
          : `Reportes encontrados: ${reportesVisibles.length}`}
      </p>

      {vista === "lista" && reportesVisibles.length > 0 && (
        <table aria-label="Reportes asignados">
          <thead>
            <tr>
              <th scope="col">Código</th>
              <th scope="col">Foto</th>
              <th scope="col">Descripción</th>
              <th scope="col">Categoría</th>
              <th scope="col">Fecha</th>
              <th scope="col">Sector</th>
              <th scope="col">Ubicación</th>
              <th scope="col">Estado</th>
              <th scope="col">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {reportesVisibles.map((reporte) => (
              <tr key={reporte.id}>
                <th scope="row">{reporte.codigo}</th>
                <td>
                  <FotoReporte
                    fotoUrl={reporte.fotoUrl}
                    descripcion={reporte.descripcion}
                  />
                </td>
                <td>{reporte.descripcion}</td>
                <td>{reporte.categoria}</td>
                <td>
                  <time dateTime={reporte.fecha}>{reporte.fecha}</time>
                </td>
                <td>{reporte.sector}</td>
                <td>{reporte.ubicacion}</td>
                <td>{reporte.estado}</td>
                <td>
                  <button
                    type="button"
                    aria-label={`Ver detalle de ${reporte.codigo}`}
                    onClick={() => setReporteSeleccionado(reporte)}
                  >
                    Ver detalle
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {vista === "mapa" && (
        <MapaReportes
          reportes={reportesVisibles}
          alElegirReporte={setReporteSeleccionado}
        />
      )}

      {reporteSeleccionado && (
        <article aria-labelledby="detalle-reporte">
          <h3 id="detalle-reporte">Reporte {reporteSeleccionado.codigo}</h3>

          <FotoReporte
            key={reporteSeleccionado.id}
            fotoUrl={reporteSeleccionado.fotoUrl}
            descripcion={reporteSeleccionado.descripcion}
          />

          <p>{reporteSeleccionado.descripcion}</p>
          <p>Categoría: {reporteSeleccionado.categoria}</p>
          <p>
            Fecha:{" "}
            <time dateTime={reporteSeleccionado.fecha}>
              {reporteSeleccionado.fecha}
            </time>
          </p>
          <p>
            Ubicación: {reporteSeleccionado.ubicacion},{" "}
            {reporteSeleccionado.sector}
          </p>
          <p>Estado: {reporteSeleccionado.estado}</p>

          <button type="button" onClick={() => setReporteSeleccionado(null)}>
            Cerrar detalle
          </button>
        </article>
      )}
    </section>
  );
}
