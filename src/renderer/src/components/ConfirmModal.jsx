import { useEffect } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';

const ConfirmModal = ({
  abierto,
  usuarioAlumno,
  totalEquipos,
  ipObjetivo = null,
  alConfirmar,
  alCancelar
}) => {
  useEffect(() => {
    if (!abierto) {
      return undefined;
    }

    const manejarTecla = (evento) => {
      if (evento.key === 'Escape') {
        alCancelar();
      }
    };

    window.addEventListener('keydown', manejarTecla);
    return () => window.removeEventListener('keydown', manejarTecla);
  }, [abierto, alCancelar]);

  if (!abierto) {
    return null;
  }

  const esIndividual = Boolean(ipObjetivo);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-4"
      onClick={alCancelar}
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-modal-limpieza"
    >
      <div
        className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-slate-900 shadow-2xl overflow-hidden"
        onClick={(evento) => evento.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-rose-950/25">
          <div className="flex items-center gap-2.5 text-rose-300">
            <AlertTriangle className="w-5 h-5 text-rose-400" />
            <h3 id="titulo-modal-limpieza" className="text-base font-semibold text-white">
              {esIndividual ? `Eliminar usuario en ${ipObjetivo}` : 'Confirmar limpieza del aula'}
            </h3>
          </div>
          <button
            type="button"
            onClick={alCancelar}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Cerrar confirmación"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-sm text-slate-300">
          <p className="leading-relaxed">
            Se cerrarán las sesiones activas y se eliminará de forma permanente el usuario{' '}
            <span className="font-mono font-semibold text-rose-300">{usuarioAlumno}</span> junto con
            todo su directorio <code className="text-slate-200">/home/{usuarioAlumno}</code>{' '}
            {esIndividual ? (
              <>
                en el equipo <strong className="font-mono text-white">{ipObjetivo}</strong>.
              </>
            ) : (
              <>
                en <strong className="text-white">{totalEquipos}</strong>{' '}
                {totalEquipos === 1 ? 'equipo' : 'equipos'}.
              </>
            )}
          </p>

          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            Esta acción ejecuta <code className="font-mono">pkill -u</code> y{' '}
            <code className="font-mono">userdel -r</code> y no se puede deshacer.
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-800 bg-slate-950/40">
          <button
            type="button"
            onClick={alCancelar}
            className="rounded-xl border border-slate-700 hover:bg-slate-800 px-4 py-2 text-sm font-medium text-slate-300 transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={alConfirmar}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-500 px-4 py-2 text-sm font-semibold text-white transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            {esIndividual ? 'Sí, eliminar usuario' : 'Sí, limpiar aula'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmModal;
