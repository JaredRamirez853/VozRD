import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api.js";
import Aviso from "../componentes/Aviso.jsx";
import Cargando from "../componentes/Cargando.jsx";
import FormularioReporte from "../componentes/FormularioReporte.jsx";
import PantallaEstado, { ErrorDeCarga } from "../componentes/PantallaEstado.jsx";
import { useCargar } from "../hooks/cargar.js";
import { useConexion } from "../hooks/conexion.js";

export default function EditarReporte() {
  const { id } = useParams();
  const navegar = useNavigate();
  const enLinea = useConexion();
  const { datos, cargando, error, recargar } = useCargar(() => api.get(`/mis-reportes/${id}`), [id]);

  async function guardar(cambios) {
    const formulario = new FormData();
    formulario.append("categoriaId", cambios.categoriaId);
    formulario.append("descripcion", cambios.descripcion);
    formulario.append("latitud", cambios.latitud);
    formulario.append("longitud", cambios.longitud);
    formulario.append("sector", cambios.sector);
    for (const quitar of cambios.quitarFotos) formulario.append("quitarFotos", quitar);
    for (const foto of cambios.fotos) formulario.append("fotos", foto, foto.name);
    await api.enviar(`/mis-reportes/${id}`, "PATCH", formulario);
    navegar(`/mis-reportes/${id}`, { state: { guardado: true } });
  }

  if (cargando) return <div className="pagina"><Cargando texto="Cargando tu reporte..." /></div>;
  if (error) return <div className="pagina"><ErrorDeCarga error={error} alReintentar={recargar} que="tu reporte" /></div>;

  if (!datos.editable) {
    return (
      <div className="pagina pagina-angosta">
        <PantallaEstado principal titulo="Este reporte ya no se puede editar" acciones={<Link className="boton boton-primario" to={`/mis-reportes/${id}`}>Volver al reporte</Link>}>
          <p>Está {datos.estado.toLowerCase()}. Solo se editan los reportes que nadie ha tomado. Si algo cambió, envía un reporte nuevo.</p>
        </PantallaEstado>
      </div>
    );
  }

  return (
    <div className="pagina pagina-angosta">
      <p><Link to={`/mis-reportes/${id}`}>Volver al reporte</Link></p>
      <h1>Editar el reporte <span className="codigo">{datos.codigo}</span></h1>
      <p>Si cambias el lugar o la categoría, el reporte puede pasar a otra institución.</p>
      <FormularioReporte
        inicial={{ categoriaId: datos.categoriaId, descripcion: datos.descripcion, latitud: datos.latitud, longitud: datos.longitud, sector: datos.sector ?? "", fotos: datos.fotos }}
        textoBoton="Guardar cambios"
        textoEnviando="Guardando..."
        alEnviar={guardar}
        avisoPrevio={!enLinea && <Aviso tipo="atencion">Sin conexión no se pueden guardar los cambios. Espera a que vuelva la señal.</Aviso>}
      />
    </div>
  );
}
