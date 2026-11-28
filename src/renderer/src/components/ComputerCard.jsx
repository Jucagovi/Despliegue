import { memo } from 'react';
import { Loader2, Monitor, Terminal, Wifi, WifiOff } from 'lucide-react';
import {
  ESTADOS_CONEXION,
  ESTADOS_EQUIPO,
  ESTADO_INICIAL_EQUIPO,
  METADATOS_ESTADO
} from '../utils/estadosEquipo.js';
import AccionesTarjetaEquipo from './AccionesTarjetaEquipo.jsx';

/**
 * Se renderiza el icono de estado de conexión de red ubicado en la esquina superior derecha.
 */
const renderizarIconoConexion = (conexion, detalleConexion) => {
  if (conexion === ESTADOS_CONEXION.CONECTADO) {
    return (
      <span
        title={detalleConexion}
        className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-400"
      >
        <Wifi className="w-3.5 h-3.5" />
      </span>
    );
  }

  if (conexion === ESTADOS_CONEXION.SIN_CONEXION) {
    return (
      <span
        title={detalleConexion}
        className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-400"
      >
        <WifiOff className="w-3.5 h-3.5" />
      </span>
    );
  }

  if (conexion === ESTADOS_CONEXION.PROBANDO) {
    return (
      <span
        title={detalleConexion}
        className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-sky-500/15 border border-sky-500/40 text-sky-400"
      >
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
      </span>
    );
  }

  return (
    <span
      title={detalleConexion}
      className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-slate-800/80 border border-slate-700/80 text-slate-500"
    >
      <Wifi className="w-3.5 h-3.5" />
    </span>
  );
};

const ComputerCard = memo(
  ({
    ip,
    datos = ESTADO_INICIAL_EQUIPO,
    capacidadesAccion,
    enEjecucion,
    alSeleccionar,
    alEjecutarAccion,
    alAlternarDespliegue
  }) => {
    const estadoActual = datos?.estado || ESTADOS_EQUIPO.PENDIENTE;
    const progresoActual = typeof datos?.progreso === 'number' ? datos.progreso : 0;
    const mensajeActual = datos?.mensaje || ESTADO_INICIAL_EQUIPO.mensaje;
    const conexionActual = datos?.conexion || ESTADOS_CONEXION.DESCONOCIDA;
    const detalleConexion = datos?.detalleConexion || ESTADO_INICIAL_EQUIPO.detalleConexion;
    const habilitadoDespliegue = datos?.habilitadoDespliegue !== false;
    const cantidadLogs = Array.isArray(datos?.logs) ? datos.logs.length : 0;

    const metadatos = METADATOS_ESTADO[estadoActual] || METADATOS_ESTADO[ESTADOS_EQUIPO.PENDIENTE];
    const ultimoOcteto = ip.split('.').pop();
    const tituloEquipo = datos?.nombreEquipo || `.${ultimoOcteto}`;
    const estaConectado = conexionActual === ESTADOS_CONEXION.CONECTADO;
    const sinConexion = conexionActual === ESTADOS_CONEXION.SIN_CONEXION;
    const excluido = estaConectado && !habilitadoDespliegue;

    const manejarTeclaTarjeta = (evento) => {
      if (evento.key === 'Enter' || evento.key === ' ') {
        evento.preventDefault();
        alSeleccionar(ip);
      }
    };

    const claseTarjeta = excluido
      ? 'border-slate-700/80 bg-slate-900/40 opacity-65 hover:opacity-90'
      : estadoActual === ESTADOS_EQUIPO.PENDIENTE && estaConectado
        ? 'border-emerald-500/40 bg-slate-900/80 hover:border-emerald-400/70'
        : metadatos.clasesTarjeta;

    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => alSeleccionar(ip)}
        onKeyDown={manejarTeclaTarjeta}
        className={`group text-left rounded-xl border p-3.5 transition-all duration-150 flex flex-col gap-2.5 cursor-pointer focus:outline-none focus:ring-2 focus:ring-sky-500/70 ${claseTarjeta}`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <Monitor className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span
                className="text-sm font-bold text-white tracking-tight truncate"
                title={tituloEquipo}
              >
                {tituloEquipo}
              </span>
            </div>
            <p className="text-[11px] font-mono text-slate-400 truncate">{ip}</p>
          </div>
          <div className="shrink-0">{renderizarIconoConexion(conexionActual, detalleConexion)}</div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
              excluido
                ? 'bg-slate-800/90 text-slate-400 border-slate-700'
                : metadatos.clasesInsignia
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                excluido ? 'bg-slate-500' : metadatos.clasesPunto
              } ${!excluido && metadatos.animacionPulso ? 'animate-ping' : ''}`}
            />
            {excluido ? 'Excluido' : metadatos.etiqueta}
          </span>

          {estadoActual === ESTADOS_EQUIPO.SUBIENDO_ZIP ? (
            <span className="text-[11px] font-mono font-semibold text-cyan-300">
              {progresoActual}%
            </span>
          ) : (
            <span
              className="inline-flex items-center gap-1 text-[10px] font-mono text-slate-500 group-hover:text-sky-300 shrink-0 transition-colors"
              title="Abrir consola del puesto"
            >
              <Terminal className="w-3 h-3" />
              {cantidadLogs}
            </span>
          )}
        </div>

        {estadoActual === ESTADOS_EQUIPO.SUBIENDO_ZIP && (
          <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-cyan-400 transition-all duration-200"
              style={{ width: `${Math.min(100, Math.max(0, progresoActual))}%` }}
            />
          </div>
        )}

        <p className="text-[11px] text-slate-400 truncate" title={mensajeActual}>
          {excluido ? 'Despliegue deshabilitado en este equipo.' : mensajeActual}
        </p>

        <AccionesTarjetaEquipo
          ip={ip}
          estaConectado={estaConectado}
          sinConexion={sinConexion}
          excluido={excluido}
          habilitadoDespliegue={habilitadoDespliegue}
          capacidadesAccion={capacidadesAccion}
          enEjecucion={enEjecucion}
          alEjecutarAccion={alEjecutarAccion}
          alAlternarDespliegue={alAlternarDespliegue}
        />
      </div>
    );
  }
);

export default ComputerCard;
