import { AVISO_REGISTRO_DEMO, DEMO_PUBLICA } from '../lib/demo';
import { usePageTitle } from '../lib/usePageTitle';

/** Política de privacidad de referencia. Estática: se puede abrir sin iniciar sesión (se enlaza desde el registro). */
export default function Privacidad() {
  usePageTitle('Política de privacidad');
  return (
    <main className="legal" id="contenido">
      <h1>Política de privacidad y tratamiento de datos</h1>
      <p className="notice aviso">
        Texto de referencia para un proyecto de portafolio con datos de demostración. Una clínica real debe revisarlo
        con asesoría jurídica antes de operar (Ley 1581 de 2012, Decreto 1377 de 2013 y Resolución 1995 de 1999).
      </p>
      {DEMO_PUBLICA && (
        <p role="note" className="notice error">
          {AVISO_REGISTRO_DEMO}
        </p>
      )}
      <h2>Qué datos recogemos</h2>
      <ul>
        <li>Identificación y contacto: nombre, apellido, correo electrónico y teléfono (opcional).</li>
        <li>Datos de uso del servicio: citas, penalizaciones y su estado.</li>
        <li>Datos de salud: diagnóstico y receta que registra el médico tratante en la historia clínica.</li>
      </ul>
      <h2>Para qué los usamos</h2>
      <p>
        Gestionar tus citas y la atención médica, contactarte sobre ellas y llevar la historia clínica. No vendemos ni
        compartimos tus datos con terceros para publicidad.
      </p>
      <h2>Quién puede verlos</h2>
      <ul>
        <li>Tú ves tus propias citas, penalizaciones e historia clínica.</li>
        <li>El médico tratante ve sus citas y las historias que él registró.</li>
        <li>Recepción y administración ven las citas y datos de contacto necesarios para operar la clínica.</li>
        <li>
          Las historias clínicas solo las leen el paciente y su médico tratante; la administración del sistema no.
        </li>
      </ul>
      <h2>Tus derechos</h2>
      <p>
        Puedes conocer, actualizar y rectificar tus datos (desde «Mi perfil»), solicitar prueba de la autorización, ser
        informado del uso que se les da, presentar quejas ante la Superintendencia de Industria y Comercio y revocar tu
        autorización o pedir la supresión de tus datos cuando no exista un deber legal de conservarlos. Las historias
        clínicas deben conservarse por el plazo que fija la ley.
      </p>
      <h2>Seguridad</h2>
      <p>
        Los datos se almacenan en la infraestructura de Google Firebase. Cada consulta pasa por reglas de seguridad en
        el servidor, la conexión va cifrada (HTTPS) y la sesión se cierra tras 30 minutos de inactividad.
      </p>
      <h2>Contacto</h2>
      <p>Para ejercer tus derechos, escribe a la clínica por los canales indicados en recepción.</p>
      <p>
        <a href="/">← Volver</a>
      </p>
    </main>
  );
}
