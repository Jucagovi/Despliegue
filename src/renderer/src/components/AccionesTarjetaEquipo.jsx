import { CheckSquare, Play, Square, UserMinus, UserPlus, Wifi } from 'lucide-react';

const AccionesTarjetaEquipo = ({
  ip,
  estaConectado,
  sinConexion,
  excluido,
  habilitadoDespliegue,
  capacidadesAccion,
  enEjecucion,
  alEjecutarAccion,
  alAlternarDespliegue
}) => {
  const puedeProbar = Boolean(capacidadesAccion?.puedeProbarConexion);
  const puedeCrearUsr = Boolean(capacidadesAccion?.puedeCrearUsuario) && !sinConexion;
  const puedeDesplegar =
    Boolean(capacidadesAccion?.puedeDesplegar) && !sinConexion && !excluido;
  const puedeEliminarUsr = Boolean(capacidadesAccion?.puedeEliminarUsuario) && !sinConexion;
  const puedeAlternarSeleccion = estaConectado && !enEjecucion;

  const lanzarAccion = (evento, tipoAccion) => {
    evento.stopPropagation();
    alEjecutarAccion(tipoAccion, ip);
  };

  const manejarAlternarSeleccion = (evento) => {
    evento.stopPropagation();
    alAlternarDespliegue(ip);
  };

  return (
    <div className="flex items-center justify-center gap-1 pt-2 border-t border-slate-800/80">
      <button
        type="button"
        disabled={!puedeProbar}
        onClick={(evento) => lanzarAccion(evento, 'probar_conexion')}
        title={
          puedeProbar
            ? `Probar conexión SSH en ${ip}`
            : 'Introduce usuario y contraseña SSH para probar la conexión'
        }
        aria-label={`Probar conexión en ${ip}`}
        className="p-1.5 rounded-lg border border-slate-700/80 bg-slate-950/80 text-sky-400 hover:bg-sky-500/20 hover:border-sky-500/50 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
      >
        <Wifi className="w-3.5 h-3.5" />
      </button>

      <button
        type="button"
        disabled={!puedeCrearUsr}
        onClick={(evento) => lanzarAccion(evento, 'crear_usuario')}
        title={
          sinConexion
            ? 'Equipo sin conexión: prueba la conexión primero'
            : puedeCrearUsr
              ? `Crear usuario alumno en ${ip}`
              : 'Completa credenciales SSH y usuario/contraseña del alumno'
        }
        aria-label={`Crear usuario en ${ip}`}
        className="p-1.5 rounded-lg border border-slate-700/80 bg-slate-950/80 text-indigo-400 hover:bg-indigo-500/20 hover:border-indigo-500/50 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
      >
        <UserPlus className="w-3.5 h-3.5" />
      </button>

      <button
        type="button"
        disabled={!puedeDesplegar}
        onClick={(evento) => lanzarAccion(evento, 'despliegue')}
        title={
          sinConexion
            ? 'Equipo sin conexión: prueba la conexión primero'
            : excluido
              ? 'Despliegue deshabilitado en este equipo: actívalo primero'
              : puedeDesplegar
                ? `Desplegar examen en ${ip}`
                : 'Completa todos los campos y selecciona un archivo .zip'
        }
        aria-label={`Desplegar examen en ${ip}`}
        className="p-1.5 rounded-lg border border-slate-700/80 bg-slate-950/80 text-emerald-400 hover:bg-emerald-500/20 hover:border-emerald-500/50 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
      >
        <Play className="w-3.5 h-3.5" />
      </button>

      <button
        type="button"
        disabled={!puedeEliminarUsr}
        onClick={(evento) => lanzarAccion(evento, 'limpieza')}
        title={
          sinConexion
            ? 'Equipo sin conexión: prueba la conexión primero'
            : puedeEliminarUsr
              ? `Eliminar usuario alumno en ${ip}`
              : 'Completa credenciales SSH y usuario alumno'
        }
        aria-label={`Eliminar usuario en ${ip}`}
        className="p-1.5 rounded-lg border border-slate-700/80 bg-slate-950/80 text-rose-400 hover:bg-rose-500/20 hover:border-rose-500/50 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
      >
        <UserMinus className="w-3.5 h-3.5" />
      </button>

      <button
        type="button"
        disabled={!puedeAlternarSeleccion}
        onClick={manejarAlternarSeleccion}
        title={
          sinConexion
            ? 'Sin conexión: excluido automáticamente del despliegue'
            : !estaConectado
              ? 'Disponible tras verificar la conexión en este equipo'
              : habilitadoDespliegue
                ? `Despliegue habilitado en ${ip} (clic para deshabilitar)`
                : `Despliegue deshabilitado en ${ip} (clic para habilitar)`
        }
        aria-label={
          habilitadoDespliegue
            ? `Deshabilitar despliegue en ${ip}`
            : `Habilitar despliegue en ${ip}`
        }
        aria-pressed={estaConectado && habilitadoDespliegue}
        className={`p-1.5 rounded-lg border transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
          estaConectado && habilitadoDespliegue
            ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
            : 'border-slate-700/80 bg-slate-950/80 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
        }`}
      >
        {estaConectado && habilitadoDespliegue ? (
          <CheckSquare className="w-3.5 h-3.5" />
        ) : (
          <Square className="w-3.5 h-3.5" />
        )}
      </button>
    </div>
  );
};

export default AccionesTarjetaEquipo;
