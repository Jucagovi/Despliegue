import { useState } from 'react';
import { Eye, EyeOff, Loader2, Radar, Wifi } from 'lucide-react';

const SeccionRedSsh = ({
  configuracion,
  totalIps,
  enEjecucion,
  descubriendoRed,
  probandoConexion,
  puedeProbarConexion,
  alCambiarCampo,
  alDescubrirRed,
  alProbarConexion
}) => {
  const [mostrarContrasenaSsh, setMostrarContrasenaSsh] = useState(false);
  const bloqueado = enEjecucion || descubriendoRed;

  return (
    <div className="space-y-3.5">
      <div className="space-y-1.5">
        <label htmlFor="campo-rango-ips" className="block text-xs font-medium text-slate-300">
          Rango o lista de IPs
        </label>
        <input
          id="campo-rango-ips"
          type="text"
          value={configuracion.rangoIps}
          onChange={(evento) => alCambiarCampo('rangoIps', evento.target.value)}
          disabled={bloqueado}
          placeholder="172.30.136.209-244"
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm font-mono text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none disabled:opacity-60"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label htmlFor="campo-usuario-ssh" className="block text-xs font-medium text-slate-300">
            Usuario SSH (sudo)
          </label>
          <input
            id="campo-usuario-ssh"
            type="text"
            value={configuracion.usuarioSsh}
            onChange={(evento) => alCambiarCampo('usuarioSsh', evento.target.value)}
            disabled={bloqueado}
            placeholder="mantenimiento"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none disabled:opacity-60"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="campo-timeout" className="block text-xs font-medium text-slate-300">
            Timeout (ms)
          </label>
          <input
            id="campo-timeout"
            type="number"
            min={1000}
            max={60000}
            step={500}
            value={configuracion.timeoutMs}
            onChange={(evento) => alCambiarCampo('timeoutMs', evento.target.value)}
            disabled={bloqueado}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none disabled:opacity-60"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="campo-contrasena-ssh" className="block text-xs font-medium text-slate-300">
          Contraseña SSH / sudo
        </label>
        <div className="relative">
          <input
            id="campo-contrasena-ssh"
            type={mostrarContrasenaSsh ? 'text' : 'password'}
            value={configuracion.contrasenaSsh}
            onChange={(evento) => alCambiarCampo('contrasenaSsh', evento.target.value)}
            disabled={bloqueado}
            placeholder="No se guarda en disco"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-3.5 pr-10 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none disabled:opacity-60"
          />
          <button
            type="button"
            onClick={() => setMostrarContrasenaSsh((anterior) => !anterior)}
            className="absolute inset-y-0 right-2.5 flex items-center text-slate-400 hover:text-slate-200 cursor-pointer"
            aria-label={mostrarContrasenaSsh ? 'Ocultar contraseña SSH' : 'Mostrar contraseña SSH'}
          >
            {mostrarContrasenaSsh ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={alDescubrirRed}
          disabled={bloqueado}
          title="Escanear la subred local buscando equipos con SSH (puerto 22)"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-600 hover:text-white disabled:border-slate-800 disabled:bg-slate-900 disabled:text-slate-600 disabled:cursor-not-allowed px-3 py-2 text-xs font-semibold text-cyan-300 transition-colors cursor-pointer"
        >
          {descubriendoRed ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Buscando...
            </>
          ) : (
            <>
              <Radar className="w-3.5 h-3.5" />
              Descubrir red
            </>
          )}
        </button>

        <button
          type="button"
          onClick={alProbarConexion}
          disabled={!puedeProbarConexion || totalIps === 0 || descubriendoRed}
          title="Comprobar conexión SSH, hostname y estado en todos los equipos"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 hover:bg-sky-600 hover:text-white disabled:border-slate-800 disabled:bg-slate-900 disabled:text-slate-600 disabled:cursor-not-allowed px-3 py-2 text-xs font-semibold text-sky-300 transition-colors cursor-pointer"
        >
          {probandoConexion ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Probando...
            </>
          ) : (
            <>
              <Wifi className="w-3.5 h-3.5" />
              Probar conexión
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default SeccionRedSsh;
