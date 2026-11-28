import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Terminal, X } from 'lucide-react';
import {
  ESTADOS_EQUIPO,
  ESTADO_INICIAL_EQUIPO,
  METADATOS_ESTADO
} from '../utils/estadosEquipo.js';

/**
 * Se formatea una marca temporal ISO a hora legible HH:MM:SS.
 */
const formatearHora = (marcaTiempo) => {
  if (!marcaTiempo) {
    return '--:--:--';
  }
  try {
    return new Date(marcaTiempo).toLocaleTimeString('es-ES', { hour12: false });
  } catch (error) {
    console.error('Error al formatear marca temporal de log:', error);
    return '--:--:--';
  }
};

/**
 * Se determina el estilo de texto según el canal de salida del registro.
 */
const obtenerClasesLineaLog = (tipo) => {
  switch (tipo) {
    case 'stderr':
      return 'text-amber-300';
    case 'error':
      return 'text-rose-400 font-medium';
    case 'info':
      return 'text-sky-300';
    default:
      return 'text-slate-200';
  }
};

const LogModal = ({ ip, datos = ESTADO_INICIAL_EQUIPO, alCerrar }) => {
  const [copiado, setCopiado] = useState(false);
  const referenciaFinalLogs = useRef(null);

  const estadoActual = datos?.estado || ESTADOS_EQUIPO.PENDIENTE;
  const progresoActual = typeof datos?.progreso === 'number' ? datos.progreso : 0;
  const logs = Array.isArray(datos?.logs) ? datos.logs : [];
  const metadatos = METADATOS_ESTADO[estadoActual] || METADATOS_ESTADO[ESTADOS_EQUIPO.PENDIENTE];

  // Se desplaza automáticamente la consola al final conforme llegan nuevas salidas en tiempo real.
  useEffect(() => {
    if (ip && referenciaFinalLogs.current) {
      referenciaFinalLogs.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [ip, logs.length]);

  useEffect(() => {
    if (!ip) {
      return undefined;
    }

    const manejarTecla = (evento) => {
      if (evento.key === 'Escape') {
        alCerrar();
      }
    };

    window.addEventListener('keydown', manejarTecla);
    return () => window.removeEventListener('keydown', manejarTecla);
  }, [ip, alCerrar]);

  if (!ip) {
    return null;
  }

  const manejarCopiarLogs = async () => {
    try {
      const contenido = logs
        .map((entrada) => `[${formatearHora(entrada.marcaTiempo)}] [${entrada.tipo}] ${entrada.mensaje}`)
        .join('\n');
      await navigator.clipboard.writeText(contenido);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1800);
    } catch (error) {
      console.error('Error al copiar los logs al portapapeles:', error);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-4"
      onClick={alCerrar}
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-modal-logs"
    >
      <div
        className="w-full max-w-3xl h-[78vh] rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl flex flex-col overflow-hidden"
        onClick={(evento) => evento.stopPropagation()}
      >
        <header className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-800 bg-slate-950/70">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-slate-800 text-sky-400">
              <Terminal className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h3 id="titulo-modal-logs" className="text-base font-bold font-mono text-white">
                  {datos?.nombreEquipo ? `${datos.nombreEquipo} (${ip})` : ip}
                </h3>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase ${metadatos.clasesInsignia}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${metadatos.clasesPunto}`} />
                  {metadatos.etiqueta}
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate mt-0.5">{datos?.mensaje}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {logs.length > 0 && (
              <button
                type="button"
                onClick={manejarCopiarLogs}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors cursor-pointer"
              >
                {copiado ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copiar
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={alCerrar}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Cerrar consola"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        {estadoActual === ESTADOS_EQUIPO.SUBIENDO_ZIP && (
          <div className="px-5 py-2.5 bg-cyan-950/30 border-b border-cyan-500/20 flex items-center gap-3">
            <span className="text-xs text-cyan-300 font-medium">Transferencia SFTP</span>
            <div className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-cyan-400 transition-all duration-200"
                style={{ width: `${Math.min(100, Math.max(0, progresoActual))}%` }}
              />
            </div>
            <span className="text-xs font-mono font-semibold text-cyan-200">{progresoActual}%</span>
          </div>
        )}

        <div className="flex-1 overflow-y-auto bg-slate-950 p-4 font-mono text-xs leading-relaxed">
          {logs.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-500 gap-2">
              <Terminal className="w-6 h-6 opacity-60" />
              <p>Todavía no hay salida registrada para {ip}.</p>
            </div>
          ) : (
            <div className="space-y-1">
              {logs.map((entrada, indice) => (
                <div key={`${entrada.marcaTiempo}-${indice}`} className="flex items-start gap-2.5">
                  <span className="text-slate-600 shrink-0 select-none">
                    {formatearHora(entrada.marcaTiempo)}
                  </span>
                  <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400 shrink-0 select-none">
                    {entrada.tipo}
                  </span>
                  <pre className={`whitespace-pre-wrap break-words flex-1 ${obtenerClasesLineaLog(entrada.tipo)}`}>
                    {entrada.mensaje}
                  </pre>
                </div>
              ))}
              <div ref={referenciaFinalLogs} />
            </div>
          )}
        </div>

        <footer className="px-5 py-2.5 border-t border-slate-800 bg-slate-900 flex items-center justify-between text-[11px] text-slate-400">
          <span>
            Registros capturados: <strong className="text-slate-200">{logs.length}</strong>
          </span>
          <span>Pulsa ESC o haz clic fuera para cerrar</span>
        </footer>
      </div>
    </div>
  );
};

export default LogModal;
