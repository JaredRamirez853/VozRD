import Logo from "./Logo.jsx";
import MapaReportes from "./MapaReportes.jsx";

// Estructura común: encabezado, panel de marca (solo en pantallas anchas),
// contenido de la pantalla y pie.
export default function Layout({ children }) {
  return (
    <div className="pagina">
      <header className="encabezado">
        <div className="encabezado-interior">
          <Logo />
          <span className="lema">Tu comunidad habla, nosotros conectamos.</span>
        </div>
      </header>

      <div className="escenario">
        <aside className="panel-marca">
          <MapaReportes />
          <h2>Cada reporte llega a quien puede <span className="acento">resolverlo</span></h2>
          <p>
            Reporta baches, basura, alumbrado, apagones e inseguridad con foto y ubicación,
            y sigue el estado de tu reporte hasta que se resuelva.
          </p>
          <ul className="leyenda">
            <li><span className="punto punto-pendiente" />Pendiente</li>
            <li><span className="punto punto-proceso" />En proceso</li>
            <li><span className="punto punto-resuelto" />Resuelto</li>
          </ul>
        </aside>
        <main className="contenido">{children}</main>
      </div>

      <footer className="pie">Introducción a la ingeniería de software · ITLA · Grupo 1</footer>
    </div>
  );
}
