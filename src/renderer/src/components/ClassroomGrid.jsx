import { useCallback, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Monitor,
  RotateCcw,
  Server,
  Wifi
} from 'lucide-react';
import {
  ESTADOS_CONEXION,
  ESTADOS_EQUIPO,
  ESTADO_INICIAL_EQUIPO
} from '../utils/estadosEquipo.js';
import BarraFiltrosAula from './BarraFiltrosAula.jsx';
import ComputerCard from './ComputerCard.jsx';
import ConfirmModal from './ConfirmModal.jsx';

const FILTROS_INICIALES = {
  soloConectados: false,
  soloConUsuario: false,
  soloDesplegados: false,
  soloMarcadosDespliegue: false
};

const TARJETAS_RESUMEN = [
  {
    clave: 'total',
    etiqueta: 'Total',
    Icono: Server,
    clasesTexto: 'text-slate-100',
    clasesIcono: 'text-slate-400 bg-slate-800/80'
  },
  {
    clave: 'conectados',
    etiqueta: 'Conectados',
    Icono: Wifi,
    clasesTexto: 'text-emerald-300',
    clasesIcono: 'text-emerald-400 bg-emerald-500/15'
  },
  {
    clave: 'activos',
    etiqueta: 'Activos',
    Icono: Activity,
    clasesTexto: 'text-sky-300',
    clasesIcono: 'text-sky-400 bg-sky-500/15'
  },
  {
    clave: 'completados',
    etiqueta: 'Completados',
    Icono: CheckCircle2,
    clasesTexto: 'text-teal-300',
    clasesIcono: 'text-teal-400 bg-teal-500/15'
  },
  {
    clave: 'errores',
    etiqueta: 'Errores',
    Icono: AlertCircle,
    clasesTexto: 'text-rose-300',
    clasesIcono: 'text-rose-400 bg-rose-500/15'
  }
];

const ClassroomGrid = ({
  ips,
  estadosEquipos,
  resumenContadores,
  capacidadesAccion,
  usuarioAlumno,
  mensajeSistema,
  enEjecucion,
  ultimaOperacion,
  alReintentarFallidos,
  alEjecutarAccionEquipo,
  alAlternarDespliegueEquipo,
  alSeleccionarEquipo
}) => {
  const [ipPendienteEliminar, setIpPendienteEliminar] = useState(null);
  const [filtros, setFiltros] = useState(FILTROS_INICIALES);

  const puedeReintentar = !enEjecucion && resumenContadores.errores > 0 && Boolean(ultimaOperacion);

  const alternarFiltro = useCallback((claveFiltro) => {
    setFiltros((anterior) => ({
      ...anterior,
      [claveFiltro]: !anterior[claveFiltro]
    }));
  }, []);

  const limpiarFiltros = useCallback(() => {
    setFiltros(FILTROS_INICIALES);
  }, []);

  const ipsFiltradas = useMemo(() => {
    return ips.filter((ip) => {
      const datos = estadosEquipos[ip] || ESTADO_INICIAL_EQUIPO;

      if (filtros.soloConectados && datos.conexion !== ESTADOS_CONEXION.CONECTADO) {
        return false;
      }
      if (filtros.soloConUsuario && datos.tieneUsuario !== true) {
        return false;
      }
      if (
        filtros.soloDesplegados &&
        datos.examenDesplegado !== true &&
        datos.estado !== ESTADOS_EQUIPO.COMPLETADO
      ) {
        return false;
      }
      if (filtros.soloMarcadosDespliegue && datos.habilitadoDespliegue === false) {
        return false;
      }

      return true;
    });
  }, [ips, estadosEquipos, filtros]);

  const manejarAccionTarjeta = useCallback(
    (tipoAccion, ip) => {
      if (tipoAccion === 'limpieza') {
        setIpPendienteEliminar(ip);
        return;
      }
      alEjecutarAccionEquipo(tipoAccion, ip);
    },
    [alEjecutarAccionEquipo]
  );

  const confirmarEliminacionIndividual = () => {
    const ipObjetivo = ipPendienteEliminar;
    setIpPendienteEliminar(null);
    if (ipObjetivo) {
      alEjecutarAccionEquipo('limpieza', ipObjetivo);
    }
  };

  return (
    <>
      <section className="flex-1 flex flex-col min-w-0 bg-slate-950">
        <div className="p-5 border-b border-slate-800/90 bg-slate-900/40 space-y-4">
          <div className="flex flex-col xl:flex-row xl:items-stretch gap-3">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 flex-1">
              {TARJETAS_RESUMEN.map(({ clave, etiqueta, Icono, clasesTexto, clasesIcono }) => (
                <div
                  key={clave}
                  className="rounded-xl border border-slate-800 bg-slate-900/80 px-3.5 py-3 flex items-center justify-between"
                >
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                      {etiqueta}
                    </p>
                    <p className={`text-xl font-bold mt-0.5 tabular-nums ${clasesTexto}`}>
                      {resumenContadores[clave]}
                    </p>
                  </div>
                  <div className={`p-2 rounded-lg ${clasesIcono}`}>
                    <Icono className="w-4 h-4" />
                  </div>
                </div>
              ))}
            </div>

            {resumenContadores.errores > 0 && (
              <button
                type="button"
                onClick={alReintentarFallidos}
                disabled={!puedeReintentar}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-500/50 bg-rose-600/20 hover:bg-rose-600 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed px-4 py-3 text-xs font-semibold text-rose-200 transition-colors cursor-pointer shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
                Reintentar fallidos ({resumenContadores.errores})
              </button>
            )}
          </div>

          {mensajeSistema && (
            <div
              className={`rounded-xl border px-4 py-2.5 text-xs font-medium flex items-center gap-2 ${
                mensajeSistema.tipo === 'error'
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                  : mensajeSistema.tipo === 'aviso'
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                    : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              }`}
            >
              <span>{mensajeSistema.texto}</span>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {ips.length > 0 && (
            <BarraFiltrosAula
              totalMostrados={ipsFiltradas.length}
              totalEquipos={ips.length}
              filtros={filtros}
              alAlternarFiltro={alternarFiltro}
              alLimpiarFiltros={limpiarFiltros}
            />
          )}

          {ips.length === 0 ? (
            <div className="h-full min-h-[260px] rounded-2xl border border-dashed border-slate-800 flex flex-col items-center justify-center text-center p-8">
              <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 text-slate-500 mb-3">
                <Monitor className="w-7 h-7" />
              </div>
              <h3 className="text-sm font-semibold text-slate-200">
                Sin equipos detectados en el rango actual
              </h3>
              <p className="text-xs text-slate-400 mt-1 max-w-md">
                Introduce un rango válido como{' '}
                <code className="text-sky-300">172.30.136.209-244</code> o pulsa{' '}
                <strong>Descubrir red</strong> para localizar equipos automáticamente.
              </p>
            </div>
          ) : ipsFiltradas.length === 0 ? (
            <div className="min-h-[220px] rounded-2xl border border-dashed border-slate-800 flex flex-col items-center justify-center text-center p-8 gap-3">
              <p className="text-sm font-medium text-slate-300">
                Ningún equipo coincide con los filtros seleccionados.
              </p>
              <button
                type="button"
                onClick={limpiarFiltros}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Mostrar todos los equipos
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
              {ipsFiltradas.map((ip) => (
                <ComputerCard
                  key={ip}
                  ip={ip}
                  datos={estadosEquipos[ip] || ESTADO_INICIAL_EQUIPO}
                  capacidadesAccion={capacidadesAccion}
                  enEjecucion={enEjecucion}
                  alSeleccionar={alSeleccionarEquipo}
                  alEjecutarAccion={manejarAccionTarjeta}
                  alAlternarDespliegue={alAlternarDespliegueEquipo}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      <ConfirmModal
        abierto={Boolean(ipPendienteEliminar)}
        usuarioAlumno={usuarioAlumno}
        totalEquipos={1}
        ipObjetivo={ipPendienteEliminar}
        alConfirmar={confirmarEliminacionIndividual}
        alCancelar={() => setIpPendienteEliminar(null)}
      />
    </>
  );
};

export default ClassroomGrid;
