import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import Aviso from "../componentes/Aviso.jsx";
import Dialogo from "../componentes/Dialogo.jsx";
import PantallaEstado from "../componentes/PantallaEstado.jsx";
import { useAvisos } from "../avisos.jsx";
import { useCatalogos } from "../hooks/catalogos.js";
import { useCola } from "../hooks/cola.js";
import { useConexion } from "../hooks/conexion.js";
import { mensajeDeSincronizacion, quitar, sincronizar } from "../offline/cola.js";
import { fechaHora, plural } from "../util/formato.js";

export default function EnEspera() {
  const cola = useCola();
  const { state } = useLocation();
  const { categorias } = useCatalogos();
  const enLinea = useConexion();
  const avisar = useAvisos();
  const [enviando, setEnviando] = useState(false);
  const [descartando, setDescartando] = useState(null);

  async function enviarAhora() {
    setEnviando(true);
    const resultado = await sincronizar();
    setEnviando(false);
    const mensaje = mensajeDeSincronizacion(resultado);
    if (mensaje) avisar(mensaje);
  }

  async function descartar() {
    await quitar(descartando.clienteId);
    setDescartando(null);
  }

  const nombreCategoria = (id) => categorias.find((c) => c.id === id)?.nombre ?? "Reporte";

  return (
    <div className="pagina pagina-media">
      <div className="cabecera-pagina">
        <div>
          <h1>Reportes en espera</h1>
          <p>Se guardaron en este dispositivo y se envían solos cuando hay conexión.</p>
        </div>
        {cola.length > 0 && (
          <button type="button" className="boton boton-primario" onClick={enviarAhora} disabled={enviando || !enLinea}>
            {enviando ? "Enviando..." : "Enviar ahora"}
          </button>
        )}
      </div>

      {state?.recienGuardado && (
        <Aviso tipo="exito">Guardamos tu reporte en este dispositivo. Mantén esta aplicación instalada o abierta y se enviará cuando vuelva la señal.</Aviso>
      )}
      {!enLinea && cola.length > 0 && <Aviso tipo="atencion">Sigues sin conexión. El envío empieza solo cuando vuelva.</Aviso>}

      {cola.length === 0 ? (
        <PantallaEstado titulo="No hay reportes esperando" acciones={<Link className="boton boton-primario" to="/reportar">Reportar un problema</Link>}>
          <p>Los reportes que hagas sin conexión aparecerán aquí hasta que se envíen.</p>
        </PantallaEstado>
      ) : (
        <ul className="lista-reportes">
          {cola.map((item) => (
            <li key={item.clienteId} className="tarjeta">
              <h3>{nombreCategoria(item.categoriaId)}</h3>
              <p>{item.descripcion}</p>
              <p className="suave pequeno">Guardado el {fechaHora(item.creadoLocal)}, con {plural(item.fotos.length, "foto", "fotos")}.</p>
              {item.estado === "rechazado" ? (
                <Aviso tipo="error">El servidor no aceptó este reporte: {item.ultimoError} Descártalo y vuelve a hacerlo con los datos corregidos.</Aviso>
              ) : item.ultimoError ? (
                <Aviso tipo="atencion">{item.ultimoError}</Aviso>
              ) : (
                <p className="pequeno">Esperando conexión.</p>
              )}
              <button type="button" className="boton boton-peligro" onClick={() => setDescartando(item)}>Descartar este reporte</button>
            </li>
          ))}
        </ul>
      )}

      <Dialogo abierto={Boolean(descartando)} onCerrar={() => setDescartando(null)} titulo="¿Descartar este reporte?">
        <p>Se borra de este dispositivo y no se enviará. No se puede deshacer.</p>
        <div className="acciones">
          <button type="button" className="boton boton-secundario" onClick={() => setDescartando(null)}>No, conservarlo</button>
          <button type="button" className="boton boton-peligro" onClick={descartar}>Sí, descartarlo</button>
        </div>
      </Dialogo>
    </div>
  );
}
