import { useCallback, useEffect, useState } from 'react';

/**
 * Se gestiona el almacenamiento, carga, exportación e importación de sesiones de despliegue en ficheros JSON.
 */
const useSesionesDespliegue = ({ alAplicarSesion, alNotificar }) => {
  const [sesiones, setSesiones] = useState([]);
  const [sesionCargada, setSesionCargada] = useState(null);
  const [procesandoSesion, setProcesandoSesion] = useState(false);

  const recargarSesiones = useCallback(async () => {
    if (!window.examAPI?.listSessions) {
      return;
    }

    try {
      const respuesta = await window.examAPI.listSessions();
      if (respuesta?.ok) {
        setSesiones(respuesta.sesiones || []);
      }
    } catch (error) {
      console.error('Error al cargar el listado de sesiones:', error);
    }
  }, []);

  useEffect(() => {
    recargarSesiones();
  }, [recargarSesiones]);

  const construirDatosGuardado = (nombreSesion, configuracion) => ({
    nombreSesion:
      (nombreSesion || '').trim() ||
      configuracion.usuarioAlumno.trim() ||
      configuracion.carpetaProyecto.trim() ||
      'sesion_examen',
    rangoIps: configuracion.rangoIps,
    usuarioSsh: configuracion.usuarioSsh,
    timeoutMs: Number(configuracion.timeoutMs) || 5000,
    usuarioAlumno: configuracion.usuarioAlumno,
    contrasenaAlumno: configuracion.contrasenaAlumno,
    carpetaProyecto: configuracion.carpetaProyecto
  });

  const guardarSesionActual = useCallback(
    async (nombreSesion, configuracion) => {
      setProcesandoSesion(true);
      try {
        const datos = construirDatosGuardado(nombreSesion, configuracion);
        const respuesta = await window.examAPI.saveSession(datos);

        if (!respuesta?.ok) {
          alNotificar({
            tipo: 'error',
            texto: respuesta?.error || 'No se pudo guardar el fichero de sesión.'
          });
          return false;
        }

        setSesionCargada(respuesta.sesion);
        await recargarSesiones();
        alNotificar({
          tipo: 'exito',
          texto: `Sesión '${respuesta.sesion.nombreSesion}' guardada en ${respuesta.sesion.idArchivo}.`
        });
        return true;
      } catch (error) {
        console.error('Error al guardar sesión:', error);
        alNotificar({
          tipo: 'error',
          texto: error?.message || 'Error inesperado al guardar la sesión.'
        });
        return false;
      } finally {
        setProcesandoSesion(false);
      }
    },
    [alNotificar, recargarSesiones]
  );

  const exportarSesionArchivo = useCallback(
    async (nombreSesion, configuracion) => {
      setProcesandoSesion(true);
      try {
        const datos = construirDatosGuardado(nombreSesion, configuracion);
        const respuesta = await window.examAPI.exportSessionFile(datos);

        if (!respuesta?.ok) {
          alNotificar({
            tipo: 'error',
            texto: respuesta?.error || 'No se pudo exportar la sesión a disco.'
          });
          return;
        }

        if (!respuesta.cancelado && respuesta.sesion) {
          setSesionCargada(respuesta.sesion);
          alNotificar({
            tipo: 'exito',
            texto: `Sesión '${respuesta.sesion.nombreSesion}' exportada en ${respuesta.sesion.rutaArchivo}.`
          });
        }
      } catch (error) {
        console.error('Error al exportar fichero de sesión:', error);
        alNotificar({
          tipo: 'error',
          texto: error?.message || 'Error inesperado al exportar la sesión.'
        });
      } finally {
        setProcesandoSesion(false);
      }
    },
    [alNotificar]
  );

  const importarSesionArchivo = useCallback(async () => {
    setProcesandoSesion(true);
    try {
      const respuesta = await window.examAPI.importSessionFile();
      if (!respuesta?.ok) {
        alNotificar({
          tipo: 'error',
          texto: respuesta?.error || 'No se pudo cargar el fichero de sesión.'
        });
        return;
      }

      if (!respuesta.cancelado && respuesta.sesion) {
        setSesionCargada(respuesta.sesion);
        alAplicarSesion(respuesta.sesion);
        alNotificar({
          tipo: 'exito',
          texto: `Sesión '${respuesta.sesion.nombreSesion}' cargada desde ${respuesta.sesion.idArchivo}.`
        });
      }
    } catch (error) {
      console.error('Error al importar fichero de sesión:', error);
      alNotificar({
        tipo: 'error',
        texto: error?.message || 'Error inesperado al abrir el fichero de sesión.'
      });
    } finally {
      setProcesandoSesion(false);
    }
  }, [alAplicarSesion, alNotificar]);

  const cargarSesionGuardada = useCallback(
    (sesion) => {
      if (!sesion) {
        return;
      }
      setSesionCargada(sesion);
      alAplicarSesion(sesion);
      alNotificar({
        tipo: 'exito',
        texto: `Sesión '${sesion.nombreSesion}' cargada (usuario: ${sesion.usuarioAlumno || 'sin definir'}).`
      });
    },
    [alAplicarSesion, alNotificar]
  );

  const eliminarSesionGuardada = useCallback(
    async (idArchivo) => {
      setProcesandoSesion(true);
      try {
        const respuesta = await window.examAPI.deleteSession(idArchivo);
        if (!respuesta?.ok) {
          alNotificar({
            tipo: 'error',
            texto: respuesta?.error || 'No se pudo eliminar la sesión.'
          });
          return;
        }

        setSesionCargada((actual) => (actual?.idArchivo === idArchivo ? null : actual));
        await recargarSesiones();
        alNotificar({
          tipo: 'aviso',
          texto: `Fichero de sesión '${idArchivo}' eliminado.`
        });
      } catch (error) {
        console.error('Error al eliminar sesión guardada:', error);
        alNotificar({
          tipo: 'error',
          texto: error?.message || 'Error inesperado al eliminar la sesión.'
        });
      } finally {
        setProcesandoSesion(false);
      }
    },
    [alNotificar, recargarSesiones]
  );

  return {
    sesiones,
    sesionCargada,
    procesandoSesion,
    guardarSesionActual,
    exportarSesionArchivo,
    importarSesionArchivo,
    cargarSesionGuardada,
    eliminarSesionGuardada
  };
};

export default useSesionesDespliegue;
