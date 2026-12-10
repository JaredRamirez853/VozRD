import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { enviarReporte } from "../api.js";
import Aviso from "../componentes/Aviso.jsx";
import FormularioReporte from "../componentes/FormularioReporte.jsx";
import { useConexion } from "../hooks/conexion.js";
import { encolar } from "../offline/cola.js";
import { useSesion } from "../sesion.jsx";

export default function Reportar() {
  const { usuario } = useSesion();
  const enLinea = useConexion();
  const navegar = useNavigate();
  // El mismo identificador acompaña todos los reintentos: así un envío repetido no crea dos reportes.
  const [clienteId] = useState(() => crypto.randomUUID());

  async function guardarParaDespues(reporte) {
    await encolar(reporte);
    navegar("/en-espera", { state: { recienGuardado: true } });
  }

  async function alEnviar(datos) {
    const reporte = { ...datos, clienteId };
    if (!navigator.onLine) return guardarParaDespues(reporte);
    try {
      const creado = await enviarReporte(reporte);
      navegar(`/reporte-enviado/${creado.codigo}`, { state: { repetido: Boolean(creado.repetido) } });
    } catch (error) {
      if (error.sinConexion) return guardarParaDespues(reporte);
      throw error;
    }
    return undefined;
  }

  return (
    <div className="pagina pagina-angosta">
      <div className="cabecera-pagina">
        <div>
          <h1>Reportar un problema</h1>
          <p>Toma unos minutos. {usuario ? "Lo verás en Mis reportes." : "No necesitas cuenta."}</p>
        </div>
      </div>
      <FormularioReporte
        pedirCorreo={!usuario}
        textoBoton="Enviar reporte"
        textoEnviando="Enviando..."
        alEnviar={alEnviar}
        avisoPrevio={
          !enLinea && (
            <Aviso tipo="atencion">
              No tienes conexión. Si envías el reporte ahora, se guarda en este dispositivo y se manda solo cuando vuelva la señal.
            </Aviso>
          )
        }
      />
    </div>
  );
}
