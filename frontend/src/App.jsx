import { lazy, Suspense, useEffect, useRef } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { useAvisos } from "./avisos.jsx";
import Cargando from "./componentes/Cargando.jsx";
import Encabezado from "./componentes/Encabezado.jsx";
import Pie from "./componentes/Pie.jsx";
import RutaProtegida from "./componentes/RutaProtegida.jsx";
import { useConexion } from "./hooks/conexion.js";
import { cargarLeaflet } from "./mapa/leaflet.js";
import { mensajeDeSincronizacion, pendientes, sincronizar } from "./offline/cola.js";
import CrearContrasena from "./paginas/CrearContrasena.jsx";
import EditarReporte from "./paginas/EditarReporte.jsx";
import EnEspera from "./paginas/EnEspera.jsx";
import Consultar from "./paginas/Consultar.jsx";
import Ingresar from "./paginas/Ingresar.jsx";
import Inicio from "./paginas/Inicio.jsx";
import Mapa from "./paginas/Mapa.jsx";
import MiReporte from "./paginas/MiReporte.jsx";
import MisReportes from "./paginas/MisReportes.jsx";
import NoEncontrada from "./paginas/NoEncontrada.jsx";
import Perfil from "./paginas/Perfil.jsx";
import Privacidad from "./paginas/Privacidad.jsx";
import Recuperar from "./paginas/Recuperar.jsx";
import Registro from "./paginas/Registro.jsx";
import ReporteEnviado from "./paginas/ReporteEnviado.jsx";
import Reportar from "./paginas/Reportar.jsx";

// El panel pesa más y lo usa poca gente, así que se descarga solo al entrar.
const Bandeja = lazy(() => import("./paginas/panel/Bandeja.jsx"));
const DetalleReporte = lazy(() => import("./paginas/panel/DetalleReporte.jsx"));
const Instituciones = lazy(() => import("./paginas/panel/Instituciones.jsx"));
const FormularioInstitucion = lazy(() => import("./paginas/panel/FormularioInstitucion.jsx"));
const Estadisticas = lazy(() => import("./paginas/panel/Estadisticas.jsx"));
const Alertas = lazy(() => import("./paginas/panel/Alertas.jsx"));

const DE_PANEL = ["institucion", "administrador"];
const SOLO_ADMIN = ["administrador"];

// Envía lo que quedó en espera al abrir la app y cada vez que vuelve la conexión.
function useSincronizacionAutomatica() {
  const enLinea = useConexion();
  const avisar = useAvisos();

  useEffect(() => {
    if (!enLinea) return;
    pendientes()
      .then((lista) => (lista.some((r) => r.estado !== "rechazado") ? sincronizar() : null))
      .then((resultado) => {
        const mensaje = resultado && mensajeDeSincronizacion(resultado);
        if (mensaje) avisar(mensaje);
      })
      .catch(() => {});
  }, [enLinea, avisar]);
}

// Descarga Leaflet cuando el navegador está libre para que el primer mapa abra rápido.
function useCalentarMapa() {
  const enLinea = useConexion();
  useEffect(() => {
    if (!enLinea) return undefined;
    const pedir = window.requestIdleCallback ?? ((f) => setTimeout(f, 2500));
    const cancelar = window.cancelIdleCallback ?? clearTimeout;
    const id = pedir(() => cargarLeaflet().catch(() => {}));
    return () => cancelar(id);
  }, [enLinea]);
}

function Estructura() {
  const { pathname } = useLocation();
  useSincronizacionAutomatica();
  useCalentarMapa();

  // Al cambiar de pantalla el foco vuelve al contenido, para quien navega con teclado o lector.
  // En la carga inicial no se mueve, o el primer Tab ya no llegaría al enlace de saltar.
  const rutaAnterior = useRef(pathname);
  useEffect(() => {
    if (rutaAnterior.current === pathname) return;
    rutaAnterior.current = pathname;
    document.getElementById("contenido")?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <>
      <a className="saltar" href="#contenido">Saltar al contenido</a>
      <Encabezado />
      <main id="contenido" tabIndex={-1}>
        <Suspense fallback={<div className="pagina"><Cargando /></div>}>
          <Outlet />
        </Suspense>
      </main>
      <Pie />
    </>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<Estructura />}>
        <Route index element={<Inicio />} />
        <Route path="reportar" element={<Reportar />} />
        <Route path="reporte-enviado/:codigo" element={<ReporteEnviado />} />
        <Route path="consultar/:codigo?" element={<Consultar />} />
        <Route path="mapa" element={<Mapa />} />
        <Route path="ingresar" element={<Ingresar />} />
        <Route path="registro" element={<Registro />} />
        <Route path="recuperar" element={<Recuperar />} />
        <Route path="restablecer" element={<CrearContrasena />} />
        <Route path="crear-contrasena" element={<CrearContrasena invitacion />} />
        <Route path="en-espera" element={<EnEspera />} />
        <Route path="privacidad" element={<Privacidad />} />

        <Route path="perfil" element={<RutaProtegida><Perfil /></RutaProtegida>} />
        <Route path="mis-reportes" element={<RutaProtegida roles={["ciudadano"]}><MisReportes /></RutaProtegida>} />
        <Route path="mis-reportes/:id" element={<RutaProtegida roles={["ciudadano"]}><MiReporte /></RutaProtegida>} />
        <Route path="mis-reportes/:id/editar" element={<RutaProtegida roles={["ciudadano"]}><EditarReporte /></RutaProtegida>} />

        <Route path="panel" element={<Navigate to="/panel/bandeja" replace />} />
        <Route path="panel/bandeja" element={<RutaProtegida roles={DE_PANEL}><Bandeja /></RutaProtegida>} />
        <Route path="panel/reportes/:id" element={<RutaProtegida roles={DE_PANEL}><DetalleReporte /></RutaProtegida>} />
        <Route path="panel/estadisticas" element={<RutaProtegida roles={DE_PANEL}><Estadisticas /></RutaProtegida>} />
        <Route path="panel/instituciones" element={<RutaProtegida roles={SOLO_ADMIN}><Instituciones /></RutaProtegida>} />
        <Route path="panel/instituciones/nueva" element={<RutaProtegida roles={SOLO_ADMIN}><FormularioInstitucion /></RutaProtegida>} />
        <Route path="panel/instituciones/:id" element={<RutaProtegida roles={SOLO_ADMIN}><FormularioInstitucion /></RutaProtegida>} />
        <Route path="panel/alertas" element={<RutaProtegida roles={SOLO_ADMIN}><Alertas /></RutaProtegida>} />

        <Route path="*" element={<NoEncontrada />} />
      </Route>
    </Routes>
  );
}
