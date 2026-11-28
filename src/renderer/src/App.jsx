import { useEffect, useState } from 'react';
import { Monitor, Radio } from 'lucide-react';
import useDespliegueAula from './hooks/useDespliegueAula.js';
import useSesionesDespliegue from './hooks/useSesionesDespliegue.js';
import ConfigPanel from './components/ConfigPanel.jsx';
import ClassroomGrid from './components/ClassroomGrid.jsx';
import LogModal from './components/LogModal.jsx';
import { ESTADO_INICIAL_EQUIPO } from './utils/estadosEquipo.js';

const CLAVE_LOCAL_STORAGE = 'despliegue_examenes_preferencias_v1';

/**
 * Se recuperan desde localStorage únicamente las preferencias no sensibles del último uso.
 */
const cargarPreferenciasLocales = () => {
  try {
    const textoGuardado = window.localStorage.getItem(CLAVE_LOCAL_STORAGE);
    if (!textoGuardado) {
      return {};
    }
    const datos = JSON.parse(textoGuardado);
    return {
      rangoIps: typeof datos?.rangoIps === 'string' ? datos.rangoIps : '',
      usuarioSsh: typeof datos?.usuarioSsh === 'string' ? datos.usuarioSsh : '',
      carpetaProyecto: typeof datos?.carpetaProyecto === 'string' ? datos.carpetaProyecto : ''
    };
  } catch (error) {
    console.error('Error al leer preferencias de localStorage:', error);
    return {};
  }
};

const App = () => {
  const [preferenciasIniciales] = useState(cargarPreferenciasLocales);

  const {
    configuracion,
    ipsDetectadas,
    ipsSeleccionadasDespliegue,
    estadosEquipos,
    resumenContadores,
    capacidadesAccion,
    enEjecucion,
    descubriendoRed,
    tipoOperacionActiva,
    ultimaOperacion,
    mensajeSistema,
    setMensajeSistema,
    actualizarCampo,
    aplicarSesion,
    seleccionarArchivoZip,
    descubrirRed,
    probarConexionAula,
    crearUsuarioAula,
    iniciarDespliegue,
    iniciarLimpieza,
    ejecutarAccionEquipo,
    alternarDespliegueEquipo,
    reintentarFallidos,
    cancelarOperacion
  } = useDespliegueAula(preferenciasIniciales);

  const gestorSesiones = useSesionesDespliegue({
    alAplicarSesion: aplicarSesion,
    alNotificar: setMensajeSistema
  });

  const [ipConsolaActiva, setIpConsolaActiva] = useState(null);

  // Se persisten en localStorage solo el rango de IPs, el usuario SSH y la carpeta destino (sin contraseñas).
  useEffect(() => {
    try {
      const preferenciasSeguras = {
        rangoIps: configuracion.rangoIps,
        usuarioSsh: configuracion.usuarioSsh,
        carpetaProyecto: configuracion.carpetaProyecto
      };
      window.localStorage.setItem(CLAVE_LOCAL_STORAGE, JSON.stringify(preferenciasSeguras));
    } catch (error) {
      console.error('Error al guardar preferencias en localStorage:', error);
    }
  }, [configuracion.rangoIps, configuracion.usuarioSsh, configuracion.carpetaProyecto]);

  const datosConsolaActiva = ipConsolaActiva
    ? estadosEquipos[ipConsolaActiva] || ESTADO_INICIAL_EQUIPO
    : null;

  return (
    <div className="h-screen bg-slate-950 text-slate-100 flex flex-col overflow-hidden">
      <header className="shrink-0 border-b border-slate-800 bg-slate-900/90 px-6 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
            <Monitor className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-white">
              Despliegue de Exámenes
            </h1>
            <p className="text-xs text-slate-400">
              Control remoto del aula mediante SSH y SFTP paralelo
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${
            enEjecucion
              ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
          }`}
        >
          <Radio className={`w-3.5 h-3.5 ${enEjecucion ? 'animate-pulse' : ''}`} />
          {enEjecucion ? 'Operación en curso' : 'Listo para operar'}
        </span>
      </header>

      <main className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        <ConfigPanel
          configuracion={configuracion}
          totalIps={ipsDetectadas.length}
          totalSeleccionadosDespliegue={ipsSeleccionadasDespliegue.length}
          capacidadesAccion={capacidadesAccion}
          enEjecucion={enEjecucion}
          descubriendoRed={descubriendoRed}
          tipoOperacionActiva={tipoOperacionActiva}
          gestorSesiones={gestorSesiones}
          alCambiarCampo={actualizarCampo}
          alSeleccionarZip={seleccionarArchivoZip}
          alDescubrirRed={descubrirRed}
          alProbarConexion={probarConexionAula}
          alCrearUsuario={crearUsuarioAula}
          alDesplegar={iniciarDespliegue}
          alLimpiar={iniciarLimpieza}
          alCancelar={cancelarOperacion}
        />

        <ClassroomGrid
          ips={ipsDetectadas}
          estadosEquipos={estadosEquipos}
          resumenContadores={resumenContadores}
          capacidadesAccion={capacidadesAccion}
          usuarioAlumno={configuracion.usuarioAlumno.trim()}
          mensajeSistema={mensajeSistema}
          enEjecucion={enEjecucion}
          ultimaOperacion={ultimaOperacion}
          alReintentarFallidos={reintentarFallidos}
          alEjecutarAccionEquipo={ejecutarAccionEquipo}
          alAlternarDespliegueEquipo={alternarDespliegueEquipo}
          alSeleccionarEquipo={setIpConsolaActiva}
        />
      </main>

      <LogModal
        ip={ipConsolaActiva}
        datos={datosConsolaActiva}
        alCerrar={() => setIpConsolaActiva(null)}
      />
    </div>
  );
};

export default App;
