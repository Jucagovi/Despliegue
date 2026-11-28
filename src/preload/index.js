import { contextBridge, ipcRenderer } from 'electron';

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

/**
 * Se suscribe un callback a un canal de eventos IPC y se devuelve su función de limpieza.
 */
const suscribirEvento = (canal, callback) => {
  if (typeof callback !== 'function') {
    return () => {};
  }

  const escuchador = (_evento, datos) => {
    callback(datos);
  };

  ipcRenderer.on(canal, escuchador);
  return () => {
    ipcRenderer.removeListener(canal, escuchador);
  };
};

// Se define la interfaz segura expuesta al contexto aislado de React.
const apiExamen = {
  selectZipFile: () => ipcRenderer.invoke(CANAL_SELECCIONAR_ZIP),
  parseIpRange: (rangoTexto) => ipcRenderer.invoke(CANAL_PARSEAR_IPS, rangoTexto),
  discoverNetwork: (opciones) => ipcRenderer.invoke(CANAL_DESCUBRIR_RED, opciones),
  testConnection: (configuracion) => ipcRenderer.invoke(CANAL_PROBAR_CONEXION, configuracion),
  createUser: (configuracion) => ipcRenderer.invoke(CANAL_CREAR_USUARIO, configuracion),
  deployExam: (configuracion) => ipcRenderer.invoke(CANAL_DESPLEGAR_EXAMEN, configuracion),
  cleanupClassroom: (configuracion) => ipcRenderer.invoke(CANAL_LIMPIAR_AULA, configuracion),
  cancelOperation: () => ipcRenderer.invoke(CANAL_CANCELAR_OPERACION),
  listSessions: () => ipcRenderer.invoke(CANAL_LISTAR_SESIONES),
  saveSession: (datosSesion) => ipcRenderer.invoke(CANAL_GUARDAR_SESION, datosSesion),
  deleteSession: (idArchivo) => ipcRenderer.invoke(CANAL_ELIMINAR_SESION, idArchivo),
  exportSessionFile: (datosSesion) => ipcRenderer.invoke(CANAL_EXPORTAR_SESION, datosSesion),
  importSessionFile: () => ipcRenderer.invoke(CANAL_IMPORTAR_SESION),
  onProgress: (callback) => suscribirEvento(EVENTO_PROGRESO_SSH, callback),
  onLog: (callback) => suscribirEvento(EVENTO_LOG_SSH, callback)
};

try {
  contextBridge.exposeInMainWorld('examAPI', apiExamen);
} catch (error) {
  console.error('Error al exponer window.examAPI mediante contextBridge:', error);
}
