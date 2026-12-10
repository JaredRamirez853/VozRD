export default function Privacidad() {
  return (
    <div className="pagina pagina-angosta texto-largo">
      <h1>Privacidad y condiciones de uso</h1>
      <p>
        VozRD es un proyecto académico del ITLA. Esta página explica qué datos guarda la aplicación y para qué, tal como funciona hoy. Es un texto propuesto por el equipo del proyecto, y quien ponga VozRD en marcha de forma oficial debe revisarlo con asesoría legal.
      </p>

      <h2>Qué se guarda cuando reportas</h2>
      <p>
        Se guardan la categoría, la descripción, el punto marcado en el mapa, el sector o la referencia que escribas, hasta tres fotos y la fecha del reporte. Si reportas sin cuenta, se guarda además un identificador de tu dispositivo, que sirve para limitar cuántos reportes sin cuenta se pueden enviar por hora, y tu correo si decides escribirlo.
      </p>

      <h2>Quién ve qué</h2>
      <p>
        Cualquier persona con el código de un reporte ve su estado, su categoría, la institución que lo atiende y su historial, pero no la descripción, las fotos ni el lugar exacto. El mapa público muestra la ubicación, la categoría, el estado y la primera foto de los reportes activos, sin la descripción y sin datos de quien reportó. Las instituciones ven la descripción, las fotos y el lugar de los reportes que les corresponden, y nunca el nombre ni el correo de quien reportó.
      </p>

      <h2>Cuenta, correos y dispositivo</h2>
      <p>
        Con una cuenta se guardan tu nombre, tu correo y tu contraseña, que se almacena cifrada y no se puede leer. VozRD envía correos para entregar el código de un reporte y para avisar cuando cambia su estado. Con una cuenta puedes desactivar esos avisos en Mi cuenta. Para funcionar sin conexión, la aplicación guarda en tu dispositivo los reportes que aún no se enviaron y una copia de tus reportes; la copia se borra al cerrar sesión.
      </p>

      <h2>Qué pasa con un reporte cancelado, falso o duplicado</h2>
      <p>
        Los reportes no se borran: un reporte cancelado, marcado como falso o unido a otro queda en el historial con su motivo. Dejan de aparecer en el mapa público y en las estadísticas.
      </p>

      <h2>Condiciones de uso</h2>
      <p>
        VozRD es para reportar problemas reales de la comunidad. Evita fotografiar rostros, placas o documentos de personas. Las instituciones pueden marcar como falso un reporte que no sea real, y cuando una misma cuenta acumula tres reportes marcados como falsos, la administración recibe una alerta para revisarla. VozRD no reemplaza las líneas de emergencia: si hay un riesgo inmediato para alguien, llama al 911.
      </p>
    </div>
  );
}
