// Los avisos de error se anuncian de inmediato a los lectores de pantalla; los demás esperan su turno.
export default function Aviso({ tipo = "info", children, ...resto }) {
  return (
    <div className={`aviso aviso-${tipo}`} role={tipo === "error" ? "alert" : "status"} {...resto}>
      {children}
    </div>
  );
}
