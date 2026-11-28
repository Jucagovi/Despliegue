import { useCallback, useEffect, useMemo, useState } from 'react';
import { parsearRangoIpsCliente } from '../utils/ipParser.js';
import {
  ESTADOS_ACTIVOS,
  ESTADOS_CONEXION,
  ESTADOS_EQUIPO,
  ESTADO_INICIAL_EQUIPO
} from '../utils/estadosEquipo.js';

const CONFIGURACION_DEFECTO = {
  rangoIps: '172.30.136.209-244',
  usuarioSsh: 'mantenimiento',
  contrasenaSsh: '',
  timeoutMs: 5000,
  usuarioAlumno: 'UT04',
  contrasenaAlumno: '',
  carpetaProyecto: 'UT04',
  archivoZip: null
};

const MAXIMO_LOGS_POR_EQUIPO = 400;

const ETIQUETAS_OPERACION = Object.freeze({
  probar_conexion: { cola: 'En cola para prueba de conexión...', fin: 'Prueba de conexión finalizada' },
  crear_usuario: { cola: 'En cola para crear usuario...', fin: 'Creación de usuario finalizada' },
  despliegue: { cola: 'En cola para despliegue...', fin: 'Despliegue finalizado' },
  limpieza: { cola: 'En cola para eliminar usuario...', fin: 'Limpieza finalizada' }
});

/**
 * Se gestiona el estado global del aula, las suscripciones IPC y las acciones generales o por equipo.
 */
const useDespliegueAula = (preferenciasIniciales = {}) => {
  const [configuracion, setConfiguracion] = useState(() => ({
    ...CONFIGURACION_DEFECTO,
    ...(preferenciasIniciales?.rangoIps ? { rangoIps: preferenciasIniciales.rangoIps } : {}),
    ...(preferenciasIniciales?.usuarioSsh ? { usuarioSsh: preferenciasIniciales.usuarioSsh } : {}),
    ...(preferenciasIniciales?.carpetaProyecto
      ? { carpetaProyecto: preferenciasIniciales.carpetaProyecto }
      : {})
  }));
  const [estadosEquipos, setEstadosEquipos] = useState({});
  const [enEjecucion, setEnEjecucion] = useState(false);
  const [descubriendoRed, setDescubriendoRed] = useState(false);
  const [tipoOperacionActiva, setTipoOperacionActiva] = useState(null);
  const [ultimaOperacion, setUltimaOperacion] = useState(null);
  const [mensajeSistema, setMensajeSistema] = useState(null);

  const ipsDetectadas = useMemo(
    () => parsearRangoIpsCliente(configuracion.rangoIps),
    [configuracion.rangoIps]
  );

  // Se suscribe el renderer a los eventos atómicos de progreso, conexión y logs emitidos por main.
  useEffect(() => {
    if (!window.examAPI) {
      return undefined;
    }

    const cancelarProgreso = window.examAPI.onProgress((evento) => {
      if (!evento?.ip) {
        return;
      }

      setEstadosEquipos((anterior) => {
        const actual = anterior[evento.ip] || ESTADO_INICIAL_EQUIPO;
        const conexionAnterior = actual.conexion;
        const nuevaConexion = evento.conexion || actual.conexion;
        let nuevoHabilitadoDespliegue = actual.habilitadoDespliegue !== false;

        // Los equipos que no responden quedan excluidos automáticamente del despliegue; si reconectan, se reactivan.
        if (nuevaConexion === ESTADOS_CONEXION.SIN_CONEXION) {
          nuevoHabilitadoDespliegue = false;
        } else if (
          nuevaConexion === ESTADOS_CONEXION.CONECTADO &&
          conexionAnterior === ESTADOS_CONEXION.SIN_CONEXION
        ) {
          nuevoHabilitadoDespliegue = true;
        }

        return {
          ...anterior,
          [evento.ip]: {
            ...actual,
            estado: evento.estado || actual.estado,
            progreso: typeof evento.progreso === 'number' ? evento.progreso : actual.progreso,
            mensaje: evento.mensaje || actual.mensaje,
            conexion: nuevaConexion,
            latenciaMs:
              evento.latenciaMs !== undefined ? evento.latenciaMs : actual.latenciaMs,
            detalleConexion: evento.detalleConexion || actual.detalleConexion,
            nombreEquipo: evento.nombreEquipo || actual.nombreEquipo,
            tieneUsuario:
              evento.tieneUsuario !== undefined ? evento.tieneUsuario : actual.tieneUsuario,
            examenDesplegado:
              evento.examenDesplegado !== undefined
                ? evento.examenDesplegado
                : actual.examenDesplegado,
            habilitadoDespliegue: nuevoHabilitadoDespliegue
          }
        };
      });
    });

    const cancelarLogs = window.examAPI.onLog((entrada) => {
      if (!entrada?.ip) {
        return;
      }

      setEstadosEquipos((anterior) => {
        const actual = anterior[entrada.ip] || ESTADO_INICIAL_EQUIPO;
        const nuevosLogs = [...actual.logs, entrada].slice(-MAXIMO_LOGS_POR_EQUIPO);
        return {
          ...anterior,
          [entrada.ip]: {
            ...actual,
            logs: nuevosLogs
          }
        };
      });
    });

    return () => {
      cancelarProgreso();
      cancelarLogs();
    };
  }, []);

  const { resumenContadores, ipsFallidas, ipsSeleccionadasDespliegue } = useMemo(() => {
    let activos = 0;
    let completados = 0;
    let conectados = 0;
    const fallidas = [];
    const seleccionadas = [];

    for (const ip of ipsDetectadas) {
      const datos = estadosEquipos[ip] || ESTADO_INICIAL_EQUIPO;
      if (datos.habilitadoDespliegue !== false) {
        seleccionadas.push(ip);
      }
      if (datos.conexion === ESTADOS_CONEXION.CONECTADO) {
        conectados += 1;
      }
      if (ESTADOS_ACTIVOS.has(datos.estado)) {
        activos += 1;
      } else if (datos.estado === ESTADOS_EQUIPO.COMPLETADO) {
        completados += 1;
      } else if (datos.estado === ESTADOS_EQUIPO.ERROR) {
        fallidas.push(ip);
      }
    }

    return {
      resumenContadores: {
        total: ipsDetectadas.length,
        conectados,
        activos,
        completados,
        errores: fallidas.length
      },
      ipsFallidas: fallidas,
      ipsSeleccionadasDespliegue: seleccionadas
    };
  }, [ipsDetectadas, estadosEquipos]);

  const capacidadesAccion = useMemo(() => {
    const credencialesSshOk =
      configuracion.usuarioSsh.trim().length > 0 && configuracion.contrasenaSsh.length > 0;
    const usuarioAlumnoOk = configuracion.usuarioAlumno.trim().length > 0;
    const contrasenaAlumnoOk = configuracion.contrasenaAlumno.length > 0;
    const carpetaOk = configuracion.carpetaProyecto.trim().length > 0;
    const zipOk = Boolean(configuracion.archivoZip?.ruta);

    return {
      puedeProbarConexion: !enEjecucion && credencialesSshOk,
      puedeCrearUsuario: !enEjecucion && credencialesSshOk && usuarioAlumnoOk && contrasenaAlumnoOk,
      puedeDesplegar:
        !enEjecucion &&
        credencialesSshOk &&
        usuarioAlumnoOk &&
        contrasenaAlumnoOk &&
        carpetaOk &&
        zipOk,
      puedeEliminarUsuario: !enEjecucion && credencialesSshOk && usuarioAlumnoOk
    };
  }, [configuracion, enEjecucion]);

  const actualizarCampo = useCallback((campo, valor) => {
    setConfiguracion((anterior) => ({
      ...anterior,
      [campo]: valor
    }));
  }, []);

  const aplicarSesion = useCallback((sesion) => {
    if (!sesion) {
      return;
    }

    setConfiguracion((anterior) => ({
      ...anterior,
      rangoIps: typeof sesion.rangoIps === 'string' ? sesion.rangoIps : anterior.rangoIps,
      usuarioSsh: typeof sesion.usuarioSsh === 'string' ? sesion.usuarioSsh : anterior.usuarioSsh,
      timeoutMs: Number(sesion.timeoutMs) || anterior.timeoutMs,
      usuarioAlumno:
        typeof sesion.usuarioAlumno === 'string' ? sesion.usuarioAlumno : anterior.usuarioAlumno,
      contrasenaAlumno:
        typeof sesion.contrasenaAlumno === 'string' ? sesion.contrasenaAlumno : '',
      carpetaProyecto:
        typeof sesion.carpetaProyecto === 'string'
          ? sesion.carpetaProyecto
          : anterior.carpetaProyecto,
      archivoZip: null
    }));
  }, []);

  const seleccionarArchivoZip = useCallback(async () => {
    setMensajeSistema(null);
    try {
      const resultado = await window.examAPI.selectZipFile();
      if (resultado?.error) {
        setMensajeSistema({ tipo: 'error', texto: resultado.error });
        return;
      }

      if (!resultado?.cancelado && resultado?.rutaArchivo) {
        setConfiguracion((anterior) => ({
          ...anterior,
          archivoZip: {
            nombre: resultado.nombreArchivo,
            ruta: resultado.rutaArchivo
          }
        }));
      }
    } catch (error) {
      console.error('Error al seleccionar archivo ZIP:', error);
      setMensajeSistema({
        tipo: 'error',
        texto: error?.message || 'No se pudo abrir el selector de archivos ZIP.'
      });
    }
  }, []);

  const prepararEstadosEquipos = useCallback((ips, textoCola, conservarResto = false) => {
    setEstadosEquipos((anterior) => {
      const siguiente = conservarResto ? { ...anterior } : {};
      for (const ip of ips) {
        const previo = anterior[ip] || ESTADO_INICIAL_EQUIPO;
        siguiente[ip] = {
          ...ESTADO_INICIAL_EQUIPO,
          conexion: previo.conexion,
          latenciaMs: previo.latenciaMs,
          detalleConexion: previo.detalleConexion,
          nombreEquipo: previo.nombreEquipo,
          tieneUsuario: previo.tieneUsuario,
          examenDesplegado: previo.examenDesplegado,
          habilitadoDespliegue: previo.habilitadoDespliegue !== false,
          estado: ESTADOS_EQUIPO.PENDIENTE,
          progreso: 0,
          mensaje: textoCola,
          logs: []
        };
      }
      return siguiente;
    });
  }, []);

  const alternarDespliegueEquipo = useCallback((ip) => {
    setEstadosEquipos((anterior) => {
      const actual = anterior[ip] || ESTADO_INICIAL_EQUIPO;
      if (actual.conexion !== ESTADOS_CONEXION.CONECTADO) {
        return anterior;
      }
      const nuevoEstadoHabilitado = actual.habilitadoDespliegue === false;
      return {
        ...anterior,
        [ip]: {
          ...actual,
          habilitadoDespliegue: nuevoEstadoHabilitado
        }
      };
    });
  }, []);

  const ejecutarAccionSobreIps = useCallback(
    async (tipo, ipsObjetivo, opciones = {}) => {
      const { esReintento = false, esIndividual = false } = opciones;
      if (!ipsObjetivo || ipsObjetivo.length === 0) {
        return;
      }

      const textos = ETIQUETAS_OPERACION[tipo] || ETIQUETAS_OPERACION.despliegue;
      setMensajeSistema(null);
      setEnEjecucion(true);
      setTipoOperacionActiva(tipo);
      setUltimaOperacion(tipo);

      const textoCola = esReintento ? 'En cola para reintento...' : textos.cola;
      const esSubconjunto = ipsObjetivo.length < ipsDetectadas.length;
      prepararEstadosEquipos(ipsObjetivo, textoCola, esReintento || esIndividual || esSubconjunto);

      const cargaBase = {
        ips: ipsObjetivo,
        usuarioSsh: configuracion.usuarioSsh,
        contrasenaSsh: configuracion.contrasenaSsh,
        timeoutMs: Number(configuracion.timeoutMs) || 5000
      };

      try {
        let respuesta;
        if (tipo === 'probar_conexion') {
          respuesta = await window.examAPI.testConnection({
            ...cargaBase,
            usuarioAlumno: configuracion.usuarioAlumno,
            carpetaProyecto: configuracion.carpetaProyecto
          });
        } else if (tipo === 'crear_usuario') {
          respuesta = await window.examAPI.createUser({
            ...cargaBase,
            usuarioAlumno: configuracion.usuarioAlumno,
            contrasenaAlumno: configuracion.contrasenaAlumno
          });
        } else if (tipo === 'despliegue') {
          respuesta = await window.examAPI.deployExam({
            ...cargaBase,
            usuarioAlumno: configuracion.usuarioAlumno,
            contrasenaAlumno: configuracion.contrasenaAlumno,
            rutaZip: configuracion.archivoZip?.ruta || '',
            carpetaProyecto: configuracion.carpetaProyecto
          });
        } else {
          respuesta = await window.examAPI.cleanupClassroom({
            ...cargaBase,
            usuarioAlumno: configuracion.usuarioAlumno
          });
        }

        if (!respuesta?.ok) {
          setMensajeSistema({
            tipo: 'error',
            texto: respuesta?.error || 'No se pudo completar la operación en el aula.'
          });
          return;
        }

        const { completados, errores, total } = respuesta.resumen;
        const prefijo = esReintento
          ? 'Reintento finalizado'
          : esIndividual
            ? `${textos.fin} (${ipsObjetivo[0]})`
            : textos.fin;

        const detalleResultado =
          tipo === 'probar_conexion'
            ? `${completados} de ${total} equipos conectados (${errores} sin conexión).`
            : `${completados} de ${total} equipos completados (${errores} con error).`;

        setMensajeSistema({
          tipo: errores > 0 ? 'aviso' : 'exito',
          texto: `${prefijo}: ${detalleResultado}`
        });
      } catch (error) {
        console.error(`Error al ejecutar la operación '${tipo}':`, error);
        setMensajeSistema({
          tipo: 'error',
          texto: error?.message || 'Error inesperado al ejecutar la operación.'
        });
      } finally {
        setEnEjecucion(false);
        setTipoOperacionActiva(null);
      }
    },
    [configuracion, ipsDetectadas.length, prepararEstadosEquipos]
  );

  const probarConexionAula = useCallback(
    () => ejecutarAccionSobreIps('probar_conexion', ipsDetectadas),
    [ejecutarAccionSobreIps, ipsDetectadas]
  );

  const crearUsuarioAula = useCallback(
    () => ejecutarAccionSobreIps('crear_usuario', ipsSeleccionadasDespliegue),
    [ejecutarAccionSobreIps, ipsSeleccionadasDespliegue]
  );

  const iniciarDespliegue = useCallback(
    () => ejecutarAccionSobreIps('despliegue', ipsSeleccionadasDespliegue),
    [ejecutarAccionSobreIps, ipsSeleccionadasDespliegue]
  );

  const iniciarLimpieza = useCallback(
    () => ejecutarAccionSobreIps('limpieza', ipsSeleccionadasDespliegue),
    [ejecutarAccionSobreIps, ipsSeleccionadasDespliegue]
  );

  const ejecutarAccionEquipo = useCallback(
    (tipo, ip) => ejecutarAccionSobreIps(tipo, [ip], { esIndividual: true }),
    [ejecutarAccionSobreIps]
  );

  const reintentarFallidos = useCallback(() => {
    if (!ultimaOperacion || ipsFallidas.length === 0) {
      return;
    }
    return ejecutarAccionSobreIps(ultimaOperacion, ipsFallidas, { esReintento: true });
  }, [ejecutarAccionSobreIps, ipsFallidas, ultimaOperacion]);

  const descubrirRed = useCallback(async () => {
    setMensajeSistema(null);
    setDescubriendoRed(true);

    try {
      const respuesta = await window.examAPI.discoverNetwork();
      if (!respuesta?.ok) {
        setMensajeSistema({
          tipo: 'error',
          texto: respuesta?.error || 'No se pudo descubrir la red local.'
        });
        return;
      }

      if (!respuesta.ips || respuesta.ips.length === 0) {
        setMensajeSistema({
          tipo: 'aviso',
          texto: `Sin equipos con SSH (puerto 22) detectados en ${respuesta.subred} (tu IP: ${respuesta.ipLocal}).`
        });
        return;
      }

      setConfiguracion((anterior) => ({
        ...anterior,
        rangoIps: respuesta.rangoTexto
      }));
      setMensajeSistema({
        tipo: 'exito',
        texto: `Red ${respuesta.subred} (${respuesta.interfaz}, tu IP: ${respuesta.ipLocal}): se detectaron ${respuesta.ips.length} equipos con SSH activo.`
      });
    } catch (error) {
      console.error('Error al descubrir la red local:', error);
      setMensajeSistema({
        tipo: 'error',
        texto: error?.message || 'Error inesperado al escanear la red local.'
      });
    } finally {
      setDescubriendoRed(false);
    }
  }, []);

  const cancelarOperacion = useCallback(async () => {
    try {
      await window.examAPI.cancelOperation();
      setMensajeSistema({
        tipo: 'aviso',
        texto: 'Cancelación solicitada: deteniendo conexiones activas y pendientes.'
      });
    } catch (error) {
      console.error('Error al cancelar operación:', error);
      setMensajeSistema({
        tipo: 'error',
        texto: error?.message || 'No se pudo enviar la señal de cancelación.'
      });
    }
  }, []);

  return {
    configuracion,
    ipsDetectadas,
    ipsFallidas,
    ipsSeleccionadasDespliegue,
    estadosEquipos,
    resumenContadores,
    capacidadesAccion,
    enEjecucion,
    descubriendoRed,
    tipoOperacionActiva,
    ultimaOperacion,
    mensajeSistema,
    setMensajeSistema,
    actualizarCampo,
    aplicarSesion,
    seleccionarArchivoZip,
    descubrirRed,
    probarConexionAula,
    crearUsuarioAula,
    iniciarDespliegue,
    iniciarLimpieza,
    ejecutarAccionEquipo,
    alternarDespliegueEquipo,
    reintentarFallidos,
    cancelarOperacion
  };
};

export default useDespliegueAula;
