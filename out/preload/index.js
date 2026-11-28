let electron = require("electron");
// src/preload/index.js
var CANAL_SELECCIONAR_ZIP = "dialog:selectZipFile";
var CANAL_PARSEAR_IPS = "ssh:parseIps";
var CANAL_DESCUBRIR_RED = "ssh:discoverNetwork";
var CANAL_PROBAR_CONEXION = "ssh:testConnection";
var CANAL_CREAR_USUARIO = "ssh:createUser";
var CANAL_DESPLEGAR_EXAMEN = "ssh:deploy";
var CANAL_LIMPIAR_AULA = "ssh:cleanup";
var CANAL_CANCELAR_OPERACION = "ssh:cancel";
var CANAL_LISTAR_SESIONES = "sessions:list";
var CANAL_GUARDAR_SESION = "sessions:save";
var CANAL_ELIMINAR_SESION = "sessions:delete";
var CANAL_EXPORTAR_SESION = "sessions:exportFile";
var CANAL_IMPORTAR_SESION = "sessions:importFile";
var EVENTO_PROGRESO_SSH = "ssh:progress";
var EVENTO_LOG_SSH = "ssh:log";
/**
* Se suscribe un callback a un canal de eventos IPC y se devuelve su función de limpieza.
*/
var suscribirEvento = (canal, callback) => {
	if (typeof callback !== "function") return () => {};
	const escuchador = (_evento, datos) => {
		callback(datos);
	};
	electron.ipcRenderer.on(canal, escuchador);
	return () => {
		electron.ipcRenderer.removeListener(canal, escuchador);
	};
};
var apiExamen = {
	selectZipFile: () => electron.ipcRenderer.invoke(CANAL_SELECCIONAR_ZIP),
	parseIpRange: (rangoTexto) => electron.ipcRenderer.invoke(CANAL_PARSEAR_IPS, rangoTexto),
	discoverNetwork: (opciones) => electron.ipcRenderer.invoke(CANAL_DESCUBRIR_RED, opciones),
	testConnection: (configuracion) => electron.ipcRenderer.invoke(CANAL_PROBAR_CONEXION, configuracion),
	createUser: (configuracion) => electron.ipcRenderer.invoke(CANAL_CREAR_USUARIO, configuracion),
	deployExam: (configuracion) => electron.ipcRenderer.invoke(CANAL_DESPLEGAR_EXAMEN, configuracion),
	cleanupClassroom: (configuracion) => electron.ipcRenderer.invoke(CANAL_LIMPIAR_AULA, configuracion),
	cancelOperation: () => electron.ipcRenderer.invoke(CANAL_CANCELAR_OPERACION),
	listSessions: () => electron.ipcRenderer.invoke(CANAL_LISTAR_SESIONES),
	saveSession: (datosSesion) => electron.ipcRenderer.invoke(CANAL_GUARDAR_SESION, datosSesion),
	deleteSession: (idArchivo) => electron.ipcRenderer.invoke(CANAL_ELIMINAR_SESION, idArchivo),
	exportSessionFile: (datosSesion) => electron.ipcRenderer.invoke(CANAL_EXPORTAR_SESION, datosSesion),
	importSessionFile: () => electron.ipcRenderer.invoke(CANAL_IMPORTAR_SESION),
	onProgress: (callback) => suscribirEvento(EVENTO_PROGRESO_SSH, callback),
	onLog: (callback) => suscribirEvento(EVENTO_LOG_SSH, callback)
};
try {
	electron.contextBridge.exposeInMainWorld("examAPI", apiExamen);
} catch (error) {
	console.error("Error al exponer window.examAPI mediante contextBridge:", error);
}
