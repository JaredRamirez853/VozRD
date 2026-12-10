export default function Cargando({ texto = "Cargando..." }) {
  return (
    <div className="cargando" role="status">
      {texto}
    </div>
  );
}
