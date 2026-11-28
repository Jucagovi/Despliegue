import { useState } from 'react';
import { Download, FolderInput, KeyRound, Save, Trash2 } from 'lucide-react';

const SeccionSesiones = ({
  configuracion,
  sesiones,
  sesionCargada,
  enEjecucion,
  procesandoSesion,
  alGuardarSesion,
  alExportarSesion,
  alImportarSesion,
  alCargarSesion,
  alEliminarSesion
}) => {
  const [nombreSesion, setNombreSesion] = useState('');
  const bloqueado = enEjecucion || procesandoSesion;

  const nombreEfectivo =
    nombreSesion.trim() ||
    configuracion.usuarioAlumno.trim() ||
    configuracion.carpetaProyecto.trim();

  const manejarGuardar = async () => {
    const guardado = await alGuardarSesion(nombreEfectivo, configuracion);
    if (guardado) {
      setNombreSesion('');
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={nombreSesion}
          onChange={(evento) => setNombreSesion(evento.target.value)}
          disabled={bloqueado}
          placeholder={`Nombre (ej. ${configuracion.usuarioAlumno.trim() || 'UT01'})`}
          className="flex-1 min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none disabled:opacity-60"
        />
        <button
          type="button"
          onClick={manejarGuardar}
          disabled={bloqueado || !nombreEfectivo}
          title="Guardar configuración de la sesión actual"
          className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed px-3 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer shrink-0"
        >
          <Save className="w-3.5 h-3.5" />
          Guardar
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => alExportarSesion(nombreEfectivo, configuracion)}
          disabled={bloqueado || !nombreEfectivo}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed px-2.5 py-1.5 text-[11px] font-medium text-slate-300 transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-violet-400" />
          Exportar .json
        </button>
        <button
          type="button"
          onClick={alImportarSesion}
          disabled={bloqueado}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed px-2.5 py-1.5 text-[11px] font-medium text-slate-300 transition-colors cursor-pointer"
        >
          <FolderInput className="w-3.5 h-3.5 text-sky-400" />
          Abrir .json
        </button>
      </div>

      {sesionCargada && (
        <div className="rounded-xl border border-violet-500/35 bg-violet-500/10 p-3 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-violet-200 truncate">
              <KeyRound className="w-3.5 h-3.5 text-violet-400 shrink-0" />
              Sesión activa: {sesionCargada.nombreSesion}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
            <div className="rounded-lg bg-slate-950/70 px-2 py-1 border border-slate-800 truncate">
              <span className="text-slate-500">Usr: </span>
              <span className="text-emerald-300">{sesionCargada.usuarioAlumno || '—'}</span>
            </div>
            <div className="rounded-lg bg-slate-950/70 px-2 py-1 border border-slate-800 truncate">
              <span className="text-slate-500">Pass: </span>
              <span className="text-amber-300">{sesionCargada.contrasenaAlumno || '—'}</span>
            </div>
          </div>
        </div>
      )}

      {sesiones.length > 0 && (
        <div className="max-h-32 overflow-y-auto space-y-1.5 pr-0.5">
          {sesiones.map((sesion) => {
            const seleccionada = sesionCargada?.idArchivo === sesion.idArchivo;
            return (
              <div
                key={sesion.idArchivo}
                className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 transition-colors ${
                  seleccionada
                    ? 'border-violet-500/50 bg-violet-500/15'
                    : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
                }`}
              >
                <button
                  type="button"
                  disabled={bloqueado}
                  onClick={() => alCargarSesion(sesion)}
                  className="flex-1 min-w-0 text-left cursor-pointer disabled:cursor-not-allowed"
                >
                  <p className="text-xs font-semibold text-slate-200 truncate">
                    {sesion.nombreSesion}
                  </p>
                  <p className="text-[10px] font-mono text-slate-400 truncate">
                    {sesion.usuarioAlumno || 'sin usuario'} · {sesion.carpetaProyecto || 'sin carpeta'}
                  </p>
                </button>
                <button
                  type="button"
                  disabled={bloqueado}
                  onClick={() => alEliminarSesion(sesion.idArchivo)}
                  title={`Eliminar sesión ${sesion.nombreSesion}`}
                  className="p-1 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-40"
                  aria-label={`Eliminar sesión ${sesion.nombreSesion}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default SeccionSesiones;
