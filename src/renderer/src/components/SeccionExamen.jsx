import { FileArchive, FolderOpen } from 'lucide-react';

const SeccionExamen = ({ configuracion, enEjecucion, alCambiarCampo, alSeleccionarZip }) => {
  const rutaEscritorioPrevia = `/home/${configuracion.usuarioAlumno.trim() || '<USUARIO>'}/Escritorio/${
    configuracion.carpetaProyecto.trim() || '<CARPETA>'
  }`;

  return (
    <div className="space-y-3.5">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label htmlFor="campo-usuario-alumno" className="block text-xs font-medium text-slate-300">
            Usuario alumno
          </label>
          <input
            id="campo-usuario-alumno"
            type="text"
            value={configuracion.usuarioAlumno}
            onChange={(evento) => alCambiarCampo('usuarioAlumno', evento.target.value)}
            disabled={enEjecucion}
            placeholder="UT04"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none disabled:opacity-60"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="campo-contrasena-alumno" className="block text-xs font-medium text-slate-300">
            Contraseña alumno
          </label>
          <input
            id="campo-contrasena-alumno"
            type="text"
            value={configuracion.contrasenaAlumno}
            onChange={(evento) => alCambiarCampo('contrasenaAlumno', evento.target.value)}
            disabled={enEjecucion}
            placeholder="Contraseña del alumno"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-mono text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none disabled:opacity-60"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="campo-carpeta-proyecto" className="block text-xs font-medium text-slate-300">
          Carpeta destino del proyecto
        </label>
        <input
          id="campo-carpeta-proyecto"
          type="text"
          value={configuracion.carpetaProyecto}
          onChange={(evento) => alCambiarCampo('carpetaProyecto', evento.target.value)}
          disabled={enEjecucion}
          placeholder="UT04"
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none disabled:opacity-60"
        />
        <p className="text-[11px] font-mono text-slate-500 truncate" title={rutaEscritorioPrevia}>
          {rutaEscritorioPrevia}
        </p>
      </div>

      <div className="space-y-2">
        <span className="block text-xs font-medium text-slate-300">Archivo ZIP del examen</span>
        <button
          type="button"
          onClick={alSeleccionarZip}
          disabled={enEjecucion}
          className="w-full flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-600 hover:border-sky-500 hover:bg-slate-800/70 bg-slate-950/60 px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          <FolderOpen className="w-4 h-4 text-sky-400" />
          {configuracion.archivoZip ? 'Cambiar archivo .zip' : 'Seleccionar archivo .zip'}
        </button>

        {configuracion.archivoZip && (
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5">
            <FileArchive className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-emerald-200 truncate">
                {configuracion.archivoZip.nombre}
              </p>
              <p
                className="text-[11px] font-mono text-slate-400 truncate"
                title={configuracion.archivoZip.ruta}
              >
                {configuracion.archivoZip.ruta}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SeccionExamen;
