import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import path from 'path';
import { esIpValida, parsearRangoIps } from './ssh/ipRangeParser.js';
import {
  CONCURRENCIA_DEFECTO,
  MODOS_EJECUCION,
  TIMEOUT_DEFECTO_MS,
  ejecutarEnAula
} from './ssh/examRunner.js';
import { descubrirEquiposRed } from './ssh/networkDiscovery.js';
import {
  cargarSesionDesdeRuta,
  eliminarSesion,
  guardarSesion,
  guardarSesionEnRuta,
  listarSesiones,
  normalizarNombreArchivo
} from './sessions/sessionManager.js';

const ANCHO_VENTANA = 1280;
const ALTO_VENTANA = 850;
const ANCHO_MINIMO_VENTANA = 1024;
const ALTO_MINIMO_VENTANA = 700;

const CANAL_SELECCIONAR_ZIP = 'dialog:selectZipFile';
const CANAL_PARSEAR_IPS = 'ssh:parseIps';
const CANAL_DESCUBRIR_RED = 'ssh:discoverNetwork';
const CANAL_PROBAR_CONEXION = 'ssh:testConnection';
const CANAL_CREAR_USUARIO = 'ssh:createUser';
const CANAL_DESPLEGAR_EXAMEN = 'ssh:deploy';
const CANAL_LIMPIAR_AULA = 'ssh:cleanup';
const CANAL_CANCELAR_OPERACION = 'ssh:cancel';
const CANAL_LISTAR_SESIONES = 'sessions:list';
const CANAL_GUARDAR_SESION = 'sessions:save';
const CANAL_ELIMINAR_SESION = 'sessions:delete';
const CANAL_EXPORTAR_SESION = 'sessions:exportFile';
const CANAL_IMPORTAR_SESION = 'sessions:importFile';
const EVENTO_PROGRESO_SSH = 'ssh:progress';
const EVENTO_LOG_SSH = 'ssh:log';

let ventanaPrincipal = null;
let controladorOperacionActiva = null;

/**
 * Se envía un mensaje IPC hacia el renderer comprobando que la ventana siga activa.
 */
const emitirAlRenderer = (destinatario, canal, datos) => {
  if (destinatario && !destinatario.isDestroyed()) {
    destinatario.send(canal, datos);
  }
};

/**
 * Se resuelve y valida la lista de direcciones IP recibidas desde la interfaz.
 */
const obtenerListaIps = (parametros) => {
  if (Array.isArray(parametros?.ips) && parametros.ips.length > 0) {
    return Array.from(new Set(parametros.ips.filter((ip) => esIpValida(ip))));
  }

  if (typeof parametros?.rangoIps === 'string') {
    return parsearRangoIps(parametros.rangoIps);
  }

  return [];
};

/**
 * Se coordina una operación masiva de despliegue o limpieza con control de concurrencia y cancelación.
 */
const ejecutarOperacionAula = async (evento, modo, parametros) => {
  if (controladorOperacionActiva) {
    return {
      ok: false,
      error: 'Ya existe una operación en curso. Cancélala o espera a que finalice.'
    };
  }

  const ips = obtenerListaIps(parametros);
  if (ips.length === 0) {
    return {
      ok: false,
      error: 'No se detectaron direcciones IP válidas para ejecutar la operación.'
    };
  }

  const usuarioSsh = typeof parametros?.usuarioSsh === 'string' ? parametros.usuarioSsh.trim() : '';
  const contrasenaSsh = typeof parametros?.contrasenaSsh === 'string' ? parametros.contrasenaSsh : '';

  if (!usuarioSsh || !contrasenaSsh) {
    return {
      ok: false,
      error: 'Debe proporcionarse el usuario y la contraseña SSH administrativos.'
    };
  }

  const controladorActual = new AbortController();
  controladorOperacionActiva = controladorActual;

  try {
    const resumen = await ejecutarEnAula({
      ips,
      modo,
      usuarioSsh,
      contrasenaSsh,
      timeoutMs: Number(parametros?.timeoutMs) || TIMEOUT_DEFECTO_MS,
      puerto: parametros?.puerto,
      usuarioAlumno: typeof parametros?.usuarioAlumno === 'string' ? parametros.usuarioAlumno.trim() : '',
      contrasenaAlumno: typeof parametros?.contrasenaAlumno === 'string' ? parametros.contrasenaAlumno : '',
      rutaZip: typeof parametros?.rutaZip === 'string' ? parametros.rutaZip.trim() : '',
      carpetaProyecto:
        typeof parametros?.carpetaProyecto === 'string' ? parametros.carpetaProyecto.trim() : '',
      concurrencia: Number(parametros?.concurrencia) || CONCURRENCIA_DEFECTO,
      signal: controladorActual.signal,
      alEstado: (estadoEquipo) => {
        emitirAlRenderer(evento.sender, EVENTO_PROGRESO_SSH, estadoEquipo);
      },
      alLog: (entradaLog) => {
        emitirAlRenderer(evento.sender, EVENTO_LOG_SSH, entradaLog);
      }
    });

    return {
      ok: true,
      resumen
    };
  } catch (error) {
    console.error(`Error al ejecutar la operación '${modo}' en el aula:`, error);
    return {
      ok: false,
      error: error?.message || 'Error inesperado durante la ejecución en el aula.'
    };
  } finally {
    if (controladorOperacionActiva === controladorActual) {
      controladorOperacionActiva = null;
    }
  }
};

/**
 * Se crea y configura la ventana principal de la aplicación con aislamiento de contexto.
 */
const crearVentanaPrincipal = () => {
  ventanaPrincipal = new BrowserWindow({
    width: ANCHO_VENTANA,
    height: ALTO_VENTANA,
    minWidth: ANCHO_MINIMO_VENTANA,
    minHeight: ALTO_MINIMO_VENTANA,
    show: false,
    autoHideMenuBar: true,
    title: 'Despliegue de Exámenes',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  ventanaPrincipal.on('ready-to-show', () => {
    ventanaPrincipal.show();
  });

  ventanaPrincipal.on('closed', () => {
    ventanaPrincipal = null;
  });

  // Se redirigen los enlaces externos al navegador predeterminado del sistema.
  ventanaPrincipal.webContents.setWindowOpenHandler((detalles) => {
    shell.openExternal(detalles.url);
    return { action: 'deny' };
  });

  // Se carga el servidor de desarrollo de Vite o el HTML compilado en producción.
  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    ventanaPrincipal.loadURL(process.env['ELECTRON_RENDERER_URL']);
  } else {
    ventanaPrincipal.loadFile(path.join(__dirname, '../renderer/index.html'));
  }
};

/**
 * Se registran los canales IPC expuestos hacia el proceso de renderizado.
 */
const registrarManejadoresIpc = () => {
  ipcMain.handle(CANAL_SELECCIONAR_ZIP, async () => {
    try {
      const ventanaActiva = BrowserWindow.getFocusedWindow() || ventanaPrincipal;
      const opcionesDialogo = {
        title: 'Seleccionar archivo ZIP del examen',
        properties: ['openFile'],
        filters: [
          {
            name: 'Archivos comprimidos ZIP',
            extensions: ['zip']
          }
        ]
      };

      const resultado = ventanaActiva
        ? await dialog.showOpenDialog(ventanaActiva, opcionesDialogo)
        : await dialog.showOpenDialog(opcionesDialogo);

      if (resultado.canceled || resultado.filePaths.length === 0) {
        return {
          cancelado: true,
          rutaArchivo: null,
          nombreArchivo: null
        };
      }

      const rutaArchivo = resultado.filePaths[0];
      return {
        cancelado: false,
        rutaArchivo,
        nombreArchivo: path.basename(rutaArchivo)
      };
    } catch (error) {
      console.error('Error al seleccionar el archivo ZIP:', error);
      return {
        cancelado: true,
        rutaArchivo: null,
        nombreArchivo: null,
        error: error?.message || 'Error inesperado al abrir el selector de archivos.'
      };
    }
  });

  ipcMain.handle(CANAL_PARSEAR_IPS, (_evento, rangoTexto) => {
    try {
      const ips = parsearRangoIps(rangoTexto);
      return { ok: true, ips };
    } catch (error) {
      console.error('Error al interpretar el rango de IPs:', error);
      return {
        ok: false,
        ips: [],
        error: error?.message || 'Error inesperado al analizar las direcciones IP.'
      };
    }
  });

  ipcMain.handle(CANAL_DESCUBRIR_RED, async (_evento, opciones = {}) => {
    try {
      const resultado = await descubrirEquiposRed(opciones);
      return { ok: true, ...resultado };
    } catch (error) {
      console.error('Error al descubrir equipos en la red local:', error);
      return {
        ok: false,
        ips: [],
        rangoTexto: '',
        error: error?.message || 'No se pudo escanear la red local.'
      };
    }
  });

  ipcMain.handle(CANAL_PROBAR_CONEXION, (evento, parametros) =>
    ejecutarOperacionAula(evento, MODOS_EJECUCION.PROBAR_CONEXION, parametros)
  );

  ipcMain.handle(CANAL_CREAR_USUARIO, (evento, parametros) =>
    ejecutarOperacionAula(evento, MODOS_EJECUCION.CREAR_USUARIO, parametros)
  );

  ipcMain.handle(CANAL_DESPLEGAR_EXAMEN, (evento, parametros) =>
    ejecutarOperacionAula(evento, MODOS_EJECUCION.CREAR, parametros)
  );

  ipcMain.handle(CANAL_LIMPIAR_AULA, (evento, parametros) =>
    ejecutarOperacionAula(evento, MODOS_EJECUCION.BORRAR, parametros)
  );

  ipcMain.handle(CANAL_CANCELAR_OPERACION, () => {
    if (!controladorOperacionActiva) {
      return { ok: true, cancelado: false };
    }

    controladorOperacionActiva.abort();
    return { ok: true, cancelado: true };
  });

  ipcMain.handle(CANAL_LISTAR_SESIONES, async () => {
    try {
      const sesiones = await listarSesiones(app.getPath('userData'));
      return { ok: true, sesiones };
    } catch (error) {
      console.error('Error al listar sesiones guardadas:', error);
      return {
        ok: false,
        sesiones: [],
        error: error?.message || 'No se pudieron leer las sesiones almacenadas.'
      };
    }
  });

  ipcMain.handle(CANAL_GUARDAR_SESION, async (_evento, datosSesion) => {
    try {
      const sesion = await guardarSesion(app.getPath('userData'), datosSesion);
      return { ok: true, sesion };
    } catch (error) {
      console.error('Error al guardar la sesión de despliegue:', error);
      return {
        ok: false,
        error: error?.message || 'No se pudo guardar el fichero de sesión.'
      };
    }
  });

  ipcMain.handle(CANAL_ELIMINAR_SESION, async (_evento, idArchivo) => {
    try {
      const resultado = await eliminarSesion(app.getPath('userData'), idArchivo);
      return { ok: true, ...resultado };
    } catch (error) {
      console.error('Error al eliminar la sesión guardada:', error);
      return {
        ok: false,
        error: error?.message || 'No se pudo eliminar el fichero de sesión.'
      };
    }
  });

  ipcMain.handle(CANAL_EXPORTAR_SESION, async (_evento, datosSesion) => {
    try {
      const ventanaActiva = BrowserWindow.getFocusedWindow() || ventanaPrincipal;
      const nombreSugerido = `${normalizarNombreArchivo(
        datosSesion?.nombreSesion || datosSesion?.usuarioAlumno || datosSesion?.carpetaProyecto
      )}.json`;
      const opcionesDialogo = {
        title: 'Guardar fichero de configuración de sesión',
        defaultPath: path.join(app.getPath('documents'), nombreSugerido),
        filters: [{ name: 'Sesiones de despliegue (JSON)', extensions: ['json'] }]
      };

      const resultado = ventanaActiva
        ? await dialog.showSaveDialog(ventanaActiva, opcionesDialogo)
        : await dialog.showSaveDialog(opcionesDialogo);

      if (resultado.canceled || !resultado.filePath) {
        return { ok: true, cancelado: true };
      }

      const rutaFinal = resultado.filePath.endsWith('.json')
        ? resultado.filePath
        : `${resultado.filePath}.json`;
      const sesion = await guardarSesionEnRuta(rutaFinal, datosSesion);
      return { ok: true, cancelado: false, sesion };
    } catch (error) {
      console.error('Error al exportar el fichero de sesión:', error);
      return {
        ok: false,
        cancelado: false,
        error: error?.message || 'No se pudo exportar la configuración de sesión.'
      };
    }
  });

  ipcMain.handle(CANAL_IMPORTAR_SESION, async () => {
    try {
      const ventanaActiva = BrowserWindow.getFocusedWindow() || ventanaPrincipal;
      const opcionesDialogo = {
        title: 'Cargar fichero de configuración de sesión',
        properties: ['openFile'],
        filters: [{ name: 'Sesiones de despliegue (JSON)', extensions: ['json'] }]
      };

      const resultado = ventanaActiva
        ? await dialog.showOpenDialog(ventanaActiva, opcionesDialogo)
        : await dialog.showOpenDialog(opcionesDialogo);

      if (resultado.canceled || resultado.filePaths.length === 0) {
        return { ok: true, cancelado: true };
      }

      const sesion = await cargarSesionDesdeRuta(resultado.filePaths[0]);
      return { ok: true, cancelado: false, sesion };
    } catch (error) {
      console.error('Error al cargar el fichero de sesión:', error);
      return {
        ok: false,
        cancelado: false,
        error: error?.message || 'No se pudo leer el fichero de sesión seleccionado.'
      };
    }
  });
};

app.whenReady().then(() => {
  registrarManejadoresIpc();
  crearVentanaPrincipal();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      crearVentanaPrincipal();
    }
  });
});

app.on('before-quit', () => {
  if (controladorOperacionActiva) {
    controladorOperacionActiva.abort();
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
