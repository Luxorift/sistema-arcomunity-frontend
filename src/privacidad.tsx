export const VERSION_AVISO = '2026-12-02'
export const DECLARACION = 'He leído el aviso y acepto el uso de los datos de demostración para gestionar la cuenta, los pagos y el seguimiento preventivo descrito.'

export function AvisoDatos() {
  return <article className="aviso-datos" aria-label="Aviso de privacidad">
    <p><strong>Demostración universitaria.</strong> Arcomunity representa una administración vecinal ficticia. Usa una cuenta de prueba y datos simulados. Evita ingresar datos personales o comprobantes reales.</p>
    <h2>Qué información se utiliza</h2>
    <p>El nombre, correo, unidad y teléfono opcional identifican la cuenta. Las cuotas, fechas, importes, comprobantes y estados de pago permiten conciliar y rendir cuentas a la junta.</p>
    <h2>Cómo se decide un recordatorio</h2>
    <p>El historial de cuotas y atrasos anteriores al vencimiento permite estimar el riesgo de atraso. Solo la administración ve el riesgo y su explicación. La predicción orienta el seguimiento preventivo. El administrador decide si contacta al propietario por su canal habitual y registra la acción. El sistema no envía mensajes ni impone sanciones automáticamente.</p>
    <h2>Quién accede y por cuánto tiempo</h2>
    <p>El acceso requiere una sesión y permisos según la junta y el rol. Los comprobantes se guardan en almacenamiento privado. La bitácora de predicciones conserva los datos del cálculo durante doce meses, con depuración mensual. Este plazo es específico de la bitácora.</p>
    <h2>Tu decisión y tus derechos</h2>
    <p>Puedes salir antes de aceptar. En «Privacidad y consentimiento» puedes consultar el aviso y retirar tu aceptación. Al retirarla se cierra el acceso al panel en esta sesión y se conserva la constancia de la decisión. En las cuentas públicas la aceptación corresponde a la sesión de demostración.</p>
    <p>Los derechos de acceso, rectificación, cancelación y oposición permiten conocer los datos, corregirlos, solicitar su supresión u oponerse al tratamiento. Quien te facilitó la invitación puede orientarte sobre la demostración. Una junta que opere con datos reales deberá identificarse y habilitar un canal formal para estas solicitudes. <a href="https://www.gob.pe/9270-que-son-los-derechos-arco" target="_blank" rel="noreferrer">Orientación oficial sobre derechos ARCO</a>.</p>
    <p><small>Versión del aviso: 2 de diciembre de 2026.</small></p>
  </article>
}
