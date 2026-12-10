// Pantalla para vacíos y errores: dice qué pasó y deja una acción para seguir.
export default function PantallaEstado({ titulo, children, acciones, principal = false }) {
  const Titulo = principal ? "h1" : "h2";
  return (
    <div className="pantalla-estado">
      <Titulo>{titulo}</Titulo>
      {children}
      {acciones && <div className="acciones">{acciones}</div>}
    </div>
  );
}

export function ErrorDeCarga({ error, alReintentar, que = "esto" }) {
  const sinConexion = error?.sinConexion;
  return (
    <PantallaEstado
      titulo={sinConexion ? "Sin conexión" : `No pudimos cargar ${que}`}
      acciones={
        alReintentar && (
          <button type="button" className="boton boton-primario" onClick={alReintentar}>
            Intentar de nuevo
          </button>
        )
      }
    >
      <p>{sinConexion ? `Para ver ${que} necesitas internet. Cuando vuelva la conexión, intenta de nuevo.` : error?.message}</p>
    </PantallaEstado>
  );
}
