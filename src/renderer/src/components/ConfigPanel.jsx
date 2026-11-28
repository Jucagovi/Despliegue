import { useState } from 'react';
import { Bookmark, Network, Play, Square, Trash2, UserCog, UserPlus } from 'lucide-react';
import ConfirmModal from './ConfirmModal.jsx';
import SeccionColapsable from './SeccionColapsable.jsx';
import SeccionRedSsh from './SeccionRedSsh.jsx';
import SeccionExamen from './SeccionExamen.jsx';
import SeccionSesiones from './SeccionSesiones.jsx';

const ConfigPanel = ({
  configuracion,
  totalIps,
  totalSeleccionadosDespliegue,
  capacidadesAccion,
  enEjecucion,
  descubriendoRed,
  tipoOperacionActiva,
  gestorSesiones,
  alCambiarCampo,
  alSeleccionarZip,
  alDescubrirRed,
  alProbarConexion,
  alCrearUsuario,
  alDesplegar,
  alLimpiar,
  alCancelar
}) => {
  const [modalConfirmacionAbierto, setModalConfirmacionAbierto] = useState(false);

  const hayEquipos = totalIps > 0;
  const haySeleccionados = totalSeleccionadosDespliegue > 0;
  const hayExcluidos = totalSeleccionadosDespliegue < totalIps;
  const puedeDesplegar = haySeleccionados && capacidadesAccion.puedeDesplegar;
  const puedeCrearUsuario = haySeleccionados && capacidadesAccion.puedeCrearUsuario;
  const puedeLimpiar = haySeleccionados && capacidadesAccion.puedeEliminarUsuario;

  const manejarConfirmarLimpieza = () => {
    setModalConfirmacionAbierto(false);
    alLimpiar();
  };

  return (
    <>
      <aside className="w-full lg:w-[375px] xl:w-[400px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-800 bg-slate-900/60 flex flex-col">
        <div className="p-4 space-y-3 overflow-y-auto flex-1">
          <SeccionColapsable
            titulo="Sesiones guardadas"
            icono={<Bookmark className="w-4 h-4 text-violet-400 shrink-0" />}
            insignia={
              <span className="text-[10px] font-medium text-slate-400">
                {gestorSesiones.sesiones.length}
              </span>
            }
          >
            <SeccionSesiones
              configuracion={configuracion}
              sesiones={gestorSesiones.sesiones}
              sesionCargada={gestorSesiones.sesionCargada}
              enEjecucion={enEjecucion}
              procesandoSesion={gestorSesiones.procesandoSesion}
              alGuardarSesion={gestorSesiones.guardarSesionActual}
              alExportarSesion={gestorSesiones.exportarSesionArchivo}
              alImportarSesion={gestorSesiones.importarSesionArchivo}
              alCargarSesion={gestorSesiones.cargarSesionGuardada}
              alEliminarSesion={gestorSesiones.eliminarSesionGuardada}
            />
          </SeccionColapsable>

          <SeccionColapsable
            titulo="Red y credenciales SSH"
            icono={<Network className="w-4 h-4 text-sky-400 shrink-0" />}
            abiertaInicial={false}
            insignia={
              <span className="rounded-full bg-slate-800 border border-slate-700 px-2 py-0.5 text-[10px] font-medium text-sky-300">
                {totalIps} {totalIps === 1 ? 'IP' : 'IPs'}
              </span>
            }
          >
            <SeccionRedSsh
              configuracion={configuracion}
              totalIps={totalIps}
              enEjecucion={enEjecucion}
              descubriendoRed={descubriendoRed}
              probandoConexion={enEjecucion && tipoOperacionActiva === 'probar_conexion'}
              puedeProbarConexion={capacidadesAccion.puedeProbarConexion}
              alCambiarCampo={alCambiarCampo}
              alDescubrirRed={alDescubrirRed}
              alProbarConexion={alProbarConexion}
            />
          </SeccionColapsable>

          <SeccionColapsable
            titulo="Configuración del examen"
            icono={<UserCog className="w-4 h-4 text-emerald-400 shrink-0" />}
            abiertaInicial={false}
          >
            <SeccionExamen
              configuracion={configuracion}
              enEjecucion={enEjecucion}
              alCambiarCampo={alCambiarCampo}
              alSeleccionarZip={alSeleccionarZip}
            />
          </SeccionColapsable>
        </div>

        <div className="p-4 border-t border-slate-800 bg-slate-950/50 space-y-2.5">
          {hayEquipos && hayExcluidos && (
            <p className="text-[11px] text-amber-300/90 text-center">
              Seleccionados para operar: <strong>{totalSeleccionadosDespliegue}</strong> de {totalIps}{' '}
              equipos
            </p>
          )}

          <button
            type="button"
            onClick={alDesplegar}
            disabled={!puedeDesplegar}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed px-4 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4" />
            {enEjecucion && tipoOperacionActiva === 'despliegue'
              ? 'Desplegando examen...'
              : hayExcluidos
                ? `Desplegar Examen (${totalSeleccionadosDespliegue}/${totalIps})`
                : 'Desplegar Examen'}
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={alCrearUsuario}
              disabled={!puedeCrearUsuario}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/15 hover:bg-indigo-600 hover:text-white disabled:border-slate-800 disabled:bg-slate-900 disabled:text-slate-600 disabled:cursor-not-allowed px-3 py-2 text-xs font-semibold text-indigo-300 transition-colors cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Crear Usuario
            </button>

            <button
              type="button"
              onClick={() => setModalConfirmacionAbierto(true)}
              disabled={!puedeLimpiar}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-600/15 hover:bg-rose-600 hover:text-white disabled:border-slate-800 disabled:bg-slate-900 disabled:text-slate-600 disabled:cursor-not-allowed px-3 py-2 text-xs font-semibold text-rose-300 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Limpiar Aula
            </button>
          </div>

          {enEjecucion && (
            <button
              type="button"
              onClick={alCancelar}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500 hover:text-slate-950 px-3 py-2 text-xs font-semibold text-amber-300 transition-colors cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" />
              Detener operación en curso
            </button>
          )}
        </div>
      </aside>

      <ConfirmModal
        abierto={modalConfirmacionAbierto}
        usuarioAlumno={configuracion.usuarioAlumno.trim()}
        totalEquipos={totalSeleccionadosDespliegue}
        alConfirmar={manejarConfirmarLimpieza}
        alCancelar={() => setModalConfirmacionAbierto(false)}
      />
    </>
  );
};

export default ConfigPanel;
