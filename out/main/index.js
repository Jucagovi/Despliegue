// \0rolldown/runtime.js
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
	if (from && typeof from === "object" || typeof from === "function") for (var keys = __getOwnPropNames(from), i = 0, n = keys.length, key; i < n; i++) {
		key = keys[i];
		if (!__hasOwnProp.call(to, key) && key !== except) __defProp(to, key, {
			get: ((k) => from[k]).bind(null, key),
			enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable
		});
	}
	return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", {
	value: mod,
	enumerable: true
}) : target, mod));
let electron = require("electron");
let path = require("path");
path = __toESM(path);
let ssh2 = require("ssh2");
let fs = require("fs");
fs = __toESM(fs);
let net = require("net");
net = __toESM(net);
let os = require("os");
os = __toESM(os);
// src/main/ssh/ipRangeParser.js
var EXPRESION_IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
var EXPRESION_RANGO_CORTO = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\s*-\s*(\d{1,3})$/;
var EXPRESION_RANGO_COMPLETO = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\s*-\s*(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
var MAXIMO_IPS_POR_RANGO = 1024;
/**
* Se valida que un número pertenezca al rango válido de un octeto IPv4 (0-255).
*/
var esOctetoValido = (valor) => Number.isInteger(valor) && valor >= 0 && valor <= 255;
/**
* Se convierte un bloque de cuatro octetos en un entero sin signo de 32 bits.
*/
var convertirOctetosAEntero = (octetos) => (octetos[0] << 24 | octetos[1] << 16 | octetos[2] << 8 | octetos[3]) >>> 0;
/**
* Se convierte un entero sin signo de 32 bits en su representación IPv4 en texto.
*/
var convertirEnteroAIp = (numero) => [
	numero >>> 24 & 255,
	numero >>> 16 & 255,
	numero >>> 8 & 255,
	numero & 255
].join(".");
/**
* Se comprueba si una cadena corresponde a una dirección IPv4 válida.
*/
var esIpValida = (cadenaIp) => {
	if (typeof cadenaIp !== "string") return false;
	const coincidencia = cadenaIp.trim().match(EXPRESION_IPV4);
	if (!coincidencia) return false;
	return coincidencia.slice(1).map((segmento) => Number(segmento)).every(esOctetoValido);
};
/**
* Se expande un segmento individual que puede ser una IP única, un rango corto o un rango completo.
*/
var expandirSegmento = (segmento, conjuntoIps) => {
	const textoLimpio = segmento.trim();
	if (!textoLimpio) return;
	const coincidenciaCorta = textoLimpio.match(EXPRESION_RANGO_CORTO);
	if (coincidenciaCorta) {
		const octetosBase = coincidenciaCorta.slice(1, 4).map((valor) => Number(valor));
		const inicio = Number(coincidenciaCorta[4]);
		const fin = Number(coincidenciaCorta[5]);
		if (!octetosBase.every(esOctetoValido) || !esOctetoValido(inicio) || !esOctetoValido(fin)) return;
		if (inicio > fin) return;
		const prefijo = octetosBase.join(".");
		for (let actual = inicio; actual <= fin; actual += 1) conjuntoIps.add(`${prefijo}.${actual}`);
		return;
	}
	const coincidenciaCompleta = textoLimpio.match(EXPRESION_RANGO_COMPLETO);
	if (coincidenciaCompleta) {
		const octetosInicio = coincidenciaCompleta.slice(1, 5).map((valor) => Number(valor));
		const octetosFin = coincidenciaCompleta.slice(5, 9).map((valor) => Number(valor));
		if (!octetosInicio.every(esOctetoValido) || !octetosFin.every(esOctetoValido)) return;
		const numeroInicio = convertirOctetosAEntero(octetosInicio);
		const numeroFin = convertirOctetosAEntero(octetosFin);
		if (numeroInicio > numeroFin || numeroFin - numeroInicio + 1 > MAXIMO_IPS_POR_RANGO) return;
		for (let actual = numeroInicio; actual <= numeroFin; actual += 1) conjuntoIps.add(convertirEnteroAIp(actual));
		return;
	}
	if (esIpValida(textoLimpio)) {
		const octetosNormalizados = textoLimpio.split(".").map((segmentoOcteto) => Number(segmentoOcteto)).join(".");
		conjuntoIps.add(octetosNormalizados);
	}
};
/**
* Se procesa una cadena de rangos o listas de IPs y se devuelve un array limpio sin duplicados.
*/
var parsearRangoIps = (entradaRangos) => {
	if (typeof entradaRangos !== "string" || !entradaRangos.trim()) return [];
	const conjuntoIps = /* @__PURE__ */ new Set();
	const segmentos = entradaRangos.split(/[,;\n]+/);
	for (const segmento of segmentos) expandirSegmento(segmento, conjuntoIps);
	return Array.from(conjuntoIps);
};
// src/main/ssh/sftpUploader.js
var RUTA_REMOTA_ZIP = "/tmp/examen_deploy.zip";
/**
* Se crea un error tipificado para interrupciones solicitadas por el usuario.
*/
var crearErrorAbortado = () => {
	const error = /* @__PURE__ */ new Error("Transferencia SFTP cancelada por el usuario.");
	error.code = "ABORTADO";
	return error;
};
/**
* Se sube un archivo ZIP local al equipo remoto mediante una sesión SSH2 activa reportando progreso.
*/
var subirArchivoSftp = async (clienteSsh, rutaLocal, opciones = {}) => {
	const { rutaRemota = RUTA_REMOTA_ZIP, alProgreso = null, alLog = null, signal = null } = opciones;
	if (!clienteSsh || typeof clienteSsh.sftp !== "function") throw new Error("La conexión SSH proporcionada no es válida para iniciar SFTP.");
	if (typeof rutaLocal !== "string" || !rutaLocal.trim()) throw new Error("Debe especificarse una ruta local válida para el archivo ZIP.");
	if (signal?.aborted) throw crearErrorAbortado();
	let estadisticasArchivo;
	try {
		estadisticasArchivo = await fs.default.promises.stat(rutaLocal);
	} catch (error) {
		console.error("No se pudo acceder al archivo ZIP local:", error);
		throw new Error(`No se encontró el archivo local: ${rutaLocal}`);
	}
	if (!estadisticasArchivo.isFile()) throw new Error(`La ruta especificada no corresponde a un archivo válido: ${rutaLocal}`);
	const tamanoTotal = estadisticasArchivo.size;
	return new Promise((resolver, rechazar) => {
		let finalizado = false;
		let canalSftp = null;
		let ultimoPorcentaje = -1;
		const limpiarRecursos = () => {
			if (signal && manejarAborto) signal.removeEventListener("abort", manejarAborto);
			if (canalSftp) {
				try {
					canalSftp.end();
				} catch (errorCierre) {
					console.error("Error al cerrar el canal SFTP:", errorCierre);
				}
				canalSftp = null;
			}
		};
		const terminarConError = (error) => {
			if (finalizado) return;
			finalizado = true;
			limpiarRecursos();
			rechazar(error);
		};
		const terminarConExito = (resultado) => {
			if (finalizado) return;
			finalizado = true;
			limpiarRecursos();
			resolver(resultado);
		};
		const manejarAborto = () => {
			terminarConError(crearErrorAbortado());
		};
		if (signal) {
			if (signal.aborted) {
				manejarAborto();
				return;
			}
			signal.addEventListener("abort", manejarAborto, { once: true });
		}
		clienteSsh.sftp((errorSftp, sftp) => {
			if (finalizado) {
				if (sftp) try {
					sftp.end();
				} catch (errorCierreTardio) {
					console.error("Error al cerrar un canal SFTP tras cancelación:", errorCierreTardio);
				}
				return;
			}
			if (errorSftp) {
				console.error("Error al inicializar el subsistema SFTP:", errorSftp);
				terminarConError(/* @__PURE__ */ new Error(`No se pudo iniciar el canal SFTP: ${errorSftp.message}`));
				return;
			}
			canalSftp = sftp;
			if (typeof alLog === "function") alLog("info", `Iniciando transferencia SFTP (${tamanoTotal} bytes) hacia ${rutaRemota}.`);
			if (typeof alProgreso === "function") {
				ultimoPorcentaje = 0;
				alProgreso(0, 0, tamanoTotal);
			}
			sftp.fastPut(rutaLocal, rutaRemota, { step: (totalTransferido, _tamanoBloque, total) => {
				if (finalizado) return;
				const referenciaTotal = total > 0 ? total : tamanoTotal;
				const porcentaje = referenciaTotal > 0 ? Math.min(100, Math.round(totalTransferido / referenciaTotal * 100)) : 100;
				if (porcentaje !== ultimoPorcentaje) {
					ultimoPorcentaje = porcentaje;
					if (typeof alProgreso === "function") alProgreso(porcentaje, totalTransferido, referenciaTotal);
				}
			} }, (errorSubida) => {
				if (errorSubida) {
					console.error("Error durante la transferencia SFTP:", errorSubida);
					terminarConError(/* @__PURE__ */ new Error(`Error al subir el archivo ZIP por SFTP: ${errorSubida.message}`));
					return;
				}
				if (typeof alProgreso === "function" && ultimoPorcentaje < 100) alProgreso(100, tamanoTotal, tamanoTotal);
				if (typeof alLog === "function") alLog("info", `Archivo transferido correctamente a ${rutaRemota}.`);
				terminarConExito({
					rutaRemota,
					bytesTransferidos: tamanoTotal
				});
			});
		});
	});
};
// src/main/ssh/examRunner.js
var ESTADOS_EQUIPO = Object.freeze({
	PENDIENTE: "PENDIENTE",
	CONECTANDO: "CONECTANDO",
	SUBIENDO_ZIP: "SUBIENDO_ZIP",
	CONFIGURANDO: "CONFIGURANDO",
	COMPLETADO: "COMPLETADO",
	ERROR: "ERROR"
});
var ESTADOS_CONEXION = Object.freeze({
	DESCONOCIDA: "DESCONOCIDA",
	PROBANDO: "PROBANDO",
	CONECTADO: "CONECTADO",
	SIN_CONEXION: "SIN_CONEXION"
});
var MODOS_EJECUCION = Object.freeze({
	CREAR: "crear",
	BORRAR: "borrar",
	CREAR_USUARIO: "crear_usuario",
	PROBAR_CONEXION: "probar_conexion"
});
var TIMEOUT_DEFECTO_MS = 5e3;
var PUERTO_SSH_DEFECTO = 22;
var EXPRESION_USUARIO_LINUX = /^[a-zA-Z0-9._-]+$/;
var EXPRESION_CARPETA_SEGURA = /^[a-zA-Z0-9._-]+$/;
/**
* Se escapa una cadena de forma segura para su inclusión literal en comandos Bash.
*/
var escaparShell = (valor) => `'${String(valor).replace(/'/g, "'\\''")}'`;
/**
* Se formatea un mensaje de error de red o SSH en castellano para facilitar el diagnóstico.
*/
var formatearErrorSsh = (error) => {
	const codigo = error?.code || "";
	const mensajeOriginal = error?.message || "Error desconocido en la operación remota.";
	if (codigo === "ABORTADO") return "Operación cancelada por el usuario.";
	if (codigo === "ECONNREFUSED") return "Conexión rechazada (puerto SSH cerrado o servicio inactivo).";
	if (codigo === "ETIMEDOUT" || /timed out/i.test(mensajeOriginal)) return "Tiempo de espera agotado (equipo apagado o inalcanzable).";
	if (codigo === "EHOSTUNREACH" || codigo === "ENETUNREACH") return "Equipo inalcanzable en la red local.";
	if (codigo === "ECONNRESET") return "La conexión SSH fue reiniciada por el equipo remoto.";
	if (/authentication methods failed/i.test(mensajeOriginal)) return "Error de autenticación SSH (usuario o contraseña incorrectos).";
	return mensajeOriginal;
};
/**
* Se validan los parámetros del alumno para evitar comandos mal formados o rutas inseguras.
*/
var validarParametrosModo = (modo, configuracion) => {
	if (modo === MODOS_EJECUCION.PROBAR_CONEXION) return;
	const { usuarioAlumno, contrasenaAlumno, carpetaProyecto, rutaZip, usuarioSsh } = configuracion;
	if (!usuarioAlumno || !EXPRESION_USUARIO_LINUX.test(usuarioAlumno)) throw new Error("El nombre de usuario del alumno solo puede contener letras, números, puntos, guiones y guiones bajos.");
	if (usuarioAlumno === "root" || usuarioAlumno === usuarioSsh) throw new Error(`Por seguridad, no se permite operar sobre el usuario '${usuarioAlumno}'.`);
	if (modo === MODOS_EJECUCION.CREAR_USUARIO || modo === MODOS_EJECUCION.CREAR) {
		if (!contrasenaAlumno) throw new Error("Debe indicarse una contraseña para el usuario del alumno.");
	}
	if (modo === MODOS_EJECUCION.CREAR) {
		if (!carpetaProyecto || !EXPRESION_CARPETA_SEGURA.test(carpetaProyecto) || carpetaProyecto === "." || carpetaProyecto === "..") throw new Error("El nombre de la carpeta destino del proyecto contiene caracteres no válidos.");
		if (!rutaZip) throw new Error("Debe seleccionarse un archivo ZIP de examen antes de desplegar.");
	}
};
/**
* Se construye el bloque de comandos Bash para crear o actualizar únicamente el usuario alumno.
*/
var construirScriptCrearUsuario = ({ usuarioAlumno, contrasenaAlumno }) => {
	const usuarioEscapado = escaparShell(usuarioAlumno);
	const contrasenaEscapada = escaparShell(contrasenaAlumno);
	return [
		"set -e",
		`USUARIO_ALUMNO=${usuarioEscapado}`,
		`CONTRASENA_ALUMNO=${contrasenaEscapada}`,
		"RUTA_ESCRITORIO=\"/home/$USUARIO_ALUMNO/Escritorio\"",
		"echo \"Verificando existencia del usuario $USUARIO_ALUMNO...\"",
		"if id -u \"$USUARIO_ALUMNO\" >/dev/null 2>&1; then",
		"  echo \"El usuario $USUARIO_ALUMNO ya existe. Se actualizará su contraseña.\"",
		"else",
		"  useradd -m -s /bin/bash \"$USUARIO_ALUMNO\"",
		"  echo \"Usuario $USUARIO_ALUMNO creado correctamente.\"",
		"fi",
		"echo \"Estableciendo contraseña del alumno...\"",
		"printf '%s:%s\\n' \"$USUARIO_ALUMNO\" \"$CONTRASENA_ALUMNO\" | chpasswd",
		"mkdir -p \"$RUTA_ESCRITORIO\"",
		"chown -R \"$USUARIO_ALUMNO:$USUARIO_ALUMNO\" \"$RUTA_ESCRITORIO\"",
		"echo \"Usuario $USUARIO_ALUMNO preparado correctamente.\""
	].join("\n");
};
/**
* Se construye el bloque de comandos Bash correspondiente al flujo de despliegue (--crear).
*/
var construirScriptDespliegue = ({ usuarioAlumno, contrasenaAlumno, carpetaProyecto }) => {
	const usuarioEscapado = escaparShell(usuarioAlumno);
	const contrasenaEscapada = escaparShell(contrasenaAlumno);
	const carpetaEscapada = escaparShell(carpetaProyecto);
	const zipEscapado = escaparShell(RUTA_REMOTA_ZIP);
	return [
		"set -e",
		`USUARIO_ALUMNO=${usuarioEscapado}`,
		`CONTRASENA_ALUMNO=${contrasenaEscapada}`,
		`CARPETA_PROYECTO=${carpetaEscapada}`,
		"RUTA_ESCRITORIO=\"/home/$USUARIO_ALUMNO/Escritorio\"",
		"RUTA_DESTINO=\"$RUTA_ESCRITORIO/$CARPETA_PROYECTO\"",
		"echo \"Verificando existencia del usuario $USUARIO_ALUMNO...\"",
		"if id -u \"$USUARIO_ALUMNO\" >/dev/null 2>&1; then",
		"  echo \"El usuario $USUARIO_ALUMNO ya existe. Se actualizará su entorno.\"",
		"else",
		"  useradd -m -s /bin/bash \"$USUARIO_ALUMNO\"",
		"  echo \"Usuario $USUARIO_ALUMNO creado correctamente.\"",
		"fi",
		"echo \"Estableciendo contraseña del alumno...\"",
		"printf '%s:%s\\n' \"$USUARIO_ALUMNO\" \"$CONTRASENA_ALUMNO\" | chpasswd",
		"echo \"Preparando directorio destino $RUTA_DESTINO...\"",
		"mkdir -p \"$RUTA_DESTINO\"",
		"echo \"Extrayendo archivo ZIP del examen...\"",
		`unzip -oq ${zipEscapado} -d "$RUTA_DESTINO"`,
		`rm -f ${zipEscapado}`,
		"echo \"Ajustando permisos en el Escritorio del alumno...\"",
		"chown -R \"$USUARIO_ALUMNO:$USUARIO_ALUMNO\" \"$RUTA_ESCRITORIO\"",
		"if [ -f \"$RUTA_DESTINO/package.json\" ]; then",
		"  echo \"Se detectó package.json. Ejecutando npm install...\"",
		"  sudo -u \"$USUARIO_ALUMNO\" bash -c 'cd \"$1\" && npm install' _ \"$RUTA_DESTINO\"",
		"  echo \"Dependencias instaladas correctamente.\"",
		"else",
		"  echo \"No se encontró package.json en $RUTA_DESTINO. Se omite npm install.\"",
		"fi",
		"echo \"Entorno de examen preparado correctamente.\""
	].join("\n");
};
/**
* Se construye el bloque de comandos Bash correspondiente al flujo de limpieza (--borrar).
*/
var construirScriptLimpieza = ({ usuarioAlumno }) => {
	return [
		"set -e",
		`USUARIO_ALUMNO=${escaparShell(usuarioAlumno)}`,
		"echo \"Comprobando existencia del usuario $USUARIO_ALUMNO...\"",
		"if id -u \"$USUARIO_ALUMNO\" >/dev/null 2>&1; then",
		"  echo \"Deteniendo procesos activos del usuario $USUARIO_ALUMNO...\"",
		"  pkill -u \"$USUARIO_ALUMNO\" || true",
		"  sleep 1",
		"  echo \"Eliminando usuario $USUARIO_ALUMNO y su directorio personal...\"",
		"  userdel -r \"$USUARIO_ALUMNO\"",
		"  echo \"Limpieza completada correctamente.\"",
		"else",
		"  echo \"El usuario $USUARIO_ALUMNO no existe en este equipo. No hay nada que borrar.\"",
		"fi"
	].join("\n");
};
/**
* Se abre una conexión SSH con timeout configurable y soporte de cancelación mediante AbortSignal.
*/
var conectarSsh = ({ ip, puerto, usuarioSsh, contrasenaSsh, timeoutMs, signal }) => new Promise((resolver, rechazar) => {
	if (signal?.aborted) {
		const errorAbortado = /* @__PURE__ */ new Error("Operación cancelada por el usuario.");
		errorAbortado.code = "ABORTADO";
		rechazar(errorAbortado);
		return;
	}
	const cliente = new ssh2.Client();
	let resuelta = false;
	const limpiarListeners = () => {
		if (signal && manejarAborto) signal.removeEventListener("abort", manejarAborto);
	};
	const manejarAborto = () => {
		if (resuelta) return;
		resuelta = true;
		limpiarListeners();
		try {
			cliente.destroy();
		} catch (errorDestroy) {
			console.error(`Error al destruir la conexión SSH hacia ${ip}:`, errorDestroy);
		}
		const errorAbortado = /* @__PURE__ */ new Error("Operación cancelada por el usuario.");
		errorAbortado.code = "ABORTADO";
		rechazar(errorAbortado);
	};
	if (signal) signal.addEventListener("abort", manejarAborto, { once: true });
	cliente.once("ready", () => {
		if (resuelta) return;
		resuelta = true;
		limpiarListeners();
		resolver(cliente);
	});
	cliente.once("error", (error) => {
		if (resuelta) return;
		resuelta = true;
		limpiarListeners();
		rechazar(error);
	});
	cliente.once("close", () => {
		if (resuelta) return;
		resuelta = true;
		limpiarListeners();
		rechazar(/* @__PURE__ */ new Error("La conexión SSH se cerró antes de completar la autenticación."));
	});
	cliente.connect({
		host: ip,
		port: puerto,
		username: usuarioSsh,
		password: contrasenaSsh,
		readyTimeout: timeoutMs,
		tryKeyboard: false
	});
});
/**
* Se consultan sin privilegios el hostname remoto y, si procede, la existencia del usuario y despliegue.
*/
var obtenerInformacionEquipoSsh = (clienteSsh, { usuarioAlumno, carpetaProyecto, signal } = {}) => new Promise((resolver) => {
	const resultadoVacio = {
		nombreEquipo: null,
		tieneUsuario: null,
		examenDesplegado: null
	};
	if (signal?.aborted) {
		resolver(resultadoVacio);
		return;
	}
	let finalizado = false;
	let salida = "";
	const finalizar = (valor) => {
		if (finalizado) return;
		finalizado = true;
		clearTimeout(temporizador);
		resolver(valor);
	};
	const temporizador = setTimeout(() => finalizar(resultadoVacio), 3500);
	const lineasComando = ["printf \"HOST=%s\\n\" \"$(hostname -s 2>/dev/null || hostname)\""];
	const usuarioValido = typeof usuarioAlumno === "string" && EXPRESION_USUARIO_LINUX.test(usuarioAlumno.trim());
	const carpetaValida = typeof carpetaProyecto === "string" && EXPRESION_CARPETA_SEGURA.test(carpetaProyecto.trim()) && carpetaProyecto.trim() !== "." && carpetaProyecto.trim() !== "..";
	if (usuarioValido) {
		const usuarioEscapado = escaparShell(usuarioAlumno.trim());
		lineasComando.push(`if id -u ${usuarioEscapado} >/dev/null 2>&1; then`);
		lineasComando.push("  echo \"USER=1\"");
		if (carpetaValida) {
			const rutaEscritorio = escaparShell(`/home/${usuarioAlumno.trim()}/Escritorio`);
			const rutaDestino = escaparShell(`/home/${usuarioAlumno.trim()}/Escritorio/${carpetaProyecto.trim()}`);
			lineasComando.push(`  if [ -r ${rutaEscritorio} ]; then`);
			lineasComando.push(`    if [ -d ${rutaDestino} ]; then echo "DEPLOY=1"; else echo "DEPLOY=0"; fi`);
			lineasComando.push("  fi");
		}
		lineasComando.push("else");
		lineasComando.push("  echo \"USER=0\"");
		lineasComando.push("  echo \"DEPLOY=0\"");
		lineasComando.push("fi");
	}
	try {
		clienteSsh.exec(lineasComando.join("\n"), (errorExec, flujo) => {
			if (errorExec || !flujo) {
				if (errorExec) console.error("No se pudo consultar la información remota del equipo:", errorExec);
				finalizar(resultadoVacio);
				return;
			}
			flujo.on("data", (bloque) => {
				salida += bloque.toString("utf8");
			});
			flujo.stderr.resume();
			flujo.on("error", (errorFlujo) => {
				console.error("Error en flujo al consultar información del equipo:", errorFlujo);
				finalizar(resultadoVacio);
			});
			flujo.on("close", () => {
				const info = {
					nombreEquipo: null,
					tieneUsuario: null,
					examenDesplegado: null
				};
				const lineas = salida.split(/\r?\n/).map((linea) => linea.trim());
				for (const linea of lineas) if (linea.startsWith("HOST=")) {
					const nombre = linea.slice(5).trim();
					if (nombre) info.nombreEquipo = nombre;
				} else if (linea === "USER=1") info.tieneUsuario = true;
				else if (linea === "USER=0") info.tieneUsuario = false;
				else if (linea === "DEPLOY=1") info.examenDesplegado = true;
				else if (linea === "DEPLOY=0") info.examenDesplegado = false;
				finalizar(info);
			});
		});
	} catch (error) {
		console.error("Excepción al consultar la información remota del equipo:", error);
		finalizar(resultadoVacio);
	}
});
/**
* Se ejecuta un script Bash con privilegios sudo inyectando la contraseña por entrada estándar.
*/
var ejecutarComandoSudo = (clienteSsh, scriptBash, contrasenaSsh, { alLog, signal }) => new Promise((resolver, rechazar) => {
	if (signal?.aborted) {
		const errorAbortado = /* @__PURE__ */ new Error("Operación cancelada por el usuario.");
		errorAbortado.code = "ABORTADO";
		rechazar(errorAbortado);
		return;
	}
	const comandoRemoto = `sudo -S -p '' bash -c ${escaparShell(scriptBash)}`;
	clienteSsh.exec(comandoRemoto, (errorExec, flujo) => {
		if (errorExec) {
			rechazar(/* @__PURE__ */ new Error(`No se pudo iniciar la ejecución remota: ${errorExec.message}`));
			return;
		}
		let finalizado = false;
		let ultimasLineasError = "";
		const limpiarListeners = () => {
			if (signal && manejarAborto) signal.removeEventListener("abort", manejarAborto);
		};
		const manejarAborto = () => {
			if (finalizado) return;
			finalizado = true;
			limpiarListeners();
			try {
				flujo.close();
				clienteSsh.destroy();
			} catch (errorCierre) {
				console.error("Error al abortar comando remoto:", errorCierre);
			}
			const errorAbortado = /* @__PURE__ */ new Error("Operación cancelada por el usuario.");
			errorAbortado.code = "ABORTADO";
			rechazar(errorAbortado);
		};
		if (signal) signal.addEventListener("abort", manejarAborto, { once: true });
		flujo.on("data", (bloque) => {
			const texto = bloque.toString("utf8");
			if (texto && typeof alLog === "function") alLog("stdout", texto);
		});
		flujo.stderr.on("data", (bloque) => {
			const texto = bloque.toString("utf8");
			if (texto) {
				ultimasLineasError = `${ultimasLineasError}${texto}`.slice(-1e3);
				if (typeof alLog === "function") alLog("stderr", texto);
			}
		});
		flujo.on("error", (errorFlujo) => {
			if (finalizado) return;
			finalizado = true;
			limpiarListeners();
			rechazar(errorFlujo);
		});
		flujo.on("close", (codigoSalida, senalSalida) => {
			if (finalizado) return;
			finalizado = true;
			limpiarListeners();
			if (codigoSalida === 0) {
				resolver({ codigoSalida: 0 });
				return;
			}
			const detalleError = ultimasLineasError.trim();
			const mensaje = codigoSalida !== null && codigoSalida !== void 0 ? `El comando remoto finalizó con código ${codigoSalida}.${detalleError ? ` Detalle: ${detalleError}` : ""}` : `El comando remoto fue interrumpido (${senalSalida || "señal desconocida"}).`;
			rechazar(new Error(mensaje));
		});
		flujo.write(`${contrasenaSsh}\n`);
		flujo.end();
	});
});
/**
* Se orquesta la operación solicitada sobre una única IP emitiendo estados, conexión y logs en vivo.
*/
var ejecutarEnEquipo = async (ip, configuracion) => {
	const { modo = MODOS_EJECUCION.CREAR, usuarioSsh, contrasenaSsh, timeoutMs = TIMEOUT_DEFECTO_MS, puerto = PUERTO_SSH_DEFECTO, usuarioAlumno, contrasenaAlumno, rutaZip, carpetaProyecto, alEstado = null, alLog = null, signal = null } = configuracion;
	const emitirEstado = (estado, progreso = 0, mensaje = "", extras = {}) => {
		if (typeof alEstado === "function") alEstado({
			ip,
			estado,
			progreso,
			mensaje,
			...extras
		});
	};
	const emitirLog = (tipo, mensaje) => {
		if (typeof alLog === "function") alLog({
			ip,
			tipo,
			mensaje,
			marcaTiempo: (/* @__PURE__ */ new Date()).toISOString()
		});
	};
	const tiempoEsperaMs = Math.max(1e3, Number(timeoutMs) || 5e3);
	const puertoSsh = Math.max(1, Number(puerto) || PUERTO_SSH_DEFECTO);
	let clienteSsh = null;
	let sesionConectada = false;
	let latenciaMs = null;
	let nombreEquipo = null;
	try {
		validarParametrosModo(modo, {
			usuarioAlumno,
			contrasenaAlumno,
			carpetaProyecto,
			rutaZip,
			usuarioSsh
		});
		emitirEstado(ESTADOS_EQUIPO.CONECTANDO, 0, "Estableciendo conexión SSH...", {
			conexion: ESTADOS_CONEXION.PROBANDO,
			detalleConexion: "Comprobando conexión SSH..."
		});
		emitirLog("info", `Conectando a ${usuarioSsh}@${ip}:${puertoSsh} (timeout: ${tiempoEsperaMs} ms)...`);
		const inicioConexion = Date.now();
		clienteSsh = await conectarSsh({
			ip,
			puerto: puertoSsh,
			usuarioSsh,
			contrasenaSsh,
			timeoutMs: tiempoEsperaMs,
			signal
		});
		latenciaMs = Date.now() - inicioConexion;
		sesionConectada = true;
		const detalleConectado = `Conectado (${latenciaMs} ms)`;
		clienteSsh.on("error", (errorSesion) => {
			console.error(`Error en sesión SSH activa con ${ip}:`, errorSesion);
		});
		const infoRemota = await obtenerInformacionEquipoSsh(clienteSsh, {
			usuarioAlumno,
			carpetaProyecto,
			signal
		});
		nombreEquipo = infoRemota.nombreEquipo;
		const datosConexion = {
			conexion: ESTADOS_CONEXION.CONECTADO,
			latenciaMs,
			detalleConexion: detalleConectado,
			...nombreEquipo ? { nombreEquipo } : {},
			...infoRemota.tieneUsuario !== null ? { tieneUsuario: infoRemota.tieneUsuario } : {},
			...infoRemota.examenDesplegado !== null ? { examenDesplegado: infoRemota.examenDesplegado } : {}
		};
		emitirLog("info", `Sesión SSH establecida con ${ip}${nombreEquipo ? ` (${nombreEquipo})` : ""} en ${latenciaMs} ms.`);
		if (modo === MODOS_EJECUCION.PROBAR_CONEXION) {
			emitirEstado(ESTADOS_EQUIPO.PENDIENTE, 100, `${detalleConectado}. Listo para operar.`, datosConexion);
			return {
				ip,
				ok: true,
				estado: ESTADOS_EQUIPO.PENDIENTE,
				conexion: ESTADOS_CONEXION.CONECTADO,
				latenciaMs,
				nombreEquipo,
				tieneUsuario: infoRemota.tieneUsuario,
				examenDesplegado: infoRemota.examenDesplegado
			};
		}
		if (modo === MODOS_EJECUCION.CREAR) {
			emitirEstado(ESTADOS_EQUIPO.SUBIENDO_ZIP, 0, "Transfiriendo archivo ZIP vía SFTP...", datosConexion);
			await subirArchivoSftp(clienteSsh, rutaZip, {
				rutaRemota: RUTA_REMOTA_ZIP,
				signal,
				alLog: (tipo, texto) => emitirLog(tipo, texto),
				alProgreso: (porcentaje) => {
					emitirEstado(ESTADOS_EQUIPO.SUBIENDO_ZIP, porcentaje, `Subiendo archivo ZIP (${porcentaje}%)...`, datosConexion);
				}
			});
		}
		const mensajeConfiguracion = modo === MODOS_EJECUCION.CREAR ? "Creando usuario, extrayendo ZIP e instalando dependencias..." : modo === MODOS_EJECUCION.CREAR_USUARIO ? `Creando o actualizando usuario '${usuarioAlumno}'...` : `Eliminando usuario '${usuarioAlumno}' y limpiando entorno...`;
		emitirEstado(ESTADOS_EQUIPO.CONFIGURANDO, 100, mensajeConfiguracion, datosConexion);
		emitirLog("info", mensajeConfiguracion);
		const scriptRemoto = modo === MODOS_EJECUCION.CREAR ? construirScriptDespliegue({
			usuarioAlumno,
			contrasenaAlumno,
			carpetaProyecto
		}) : modo === MODOS_EJECUCION.CREAR_USUARIO ? construirScriptCrearUsuario({
			usuarioAlumno,
			contrasenaAlumno
		}) : construirScriptLimpieza({ usuarioAlumno });
		await ejecutarComandoSudo(clienteSsh, scriptRemoto, contrasenaSsh, {
			alLog: (tipo, texto) => emitirLog(tipo, texto),
			signal
		});
		const extrasFinales = {
			...datosConexion,
			...modo === MODOS_EJECUCION.CREAR ? {
				tieneUsuario: true,
				examenDesplegado: true
			} : {},
			...modo === MODOS_EJECUCION.CREAR_USUARIO ? { tieneUsuario: true } : {},
			...modo === MODOS_EJECUCION.BORRAR ? {
				tieneUsuario: false,
				examenDesplegado: false
			} : {}
		};
		emitirEstado(ESTADOS_EQUIPO.COMPLETADO, 100, "Proceso completado con éxito.", extrasFinales);
		emitirLog("info", "Operación finalizada correctamente (código de salida 0).");
		return {
			ip,
			ok: true,
			estado: ESTADOS_EQUIPO.COMPLETADO,
			conexion: ESTADOS_CONEXION.CONECTADO,
			latenciaMs,
			nombreEquipo,
			tieneUsuario: extrasFinales.tieneUsuario ?? null,
			examenDesplegado: extrasFinales.examenDesplegado ?? null
		};
	} catch (error) {
		const mensajeLegible = formatearErrorSsh(error);
		console.error(`Fallo en equipo ${ip}:`, error);
		emitirLog("error", mensajeLegible);
		const estadoConexionFinal = sesionConectada ? ESTADOS_CONEXION.CONECTADO : ESTADOS_CONEXION.SIN_CONEXION;
		const detalleConexionFinal = sesionConectada ? `Conectado (${latenciaMs} ms)` : `Sin conexión: ${mensajeLegible}`;
		emitirEstado(ESTADOS_EQUIPO.ERROR, 0, mensajeLegible, {
			conexion: estadoConexionFinal,
			latenciaMs,
			detalleConexion: detalleConexionFinal,
			...nombreEquipo ? { nombreEquipo } : {}
		});
		return {
			ip,
			ok: false,
			estado: ESTADOS_EQUIPO.ERROR,
			conexion: estadoConexionFinal,
			nombreEquipo,
			cancelado: error?.code === "ABORTADO",
			error: mensajeLegible
		};
	} finally {
		if (clienteSsh) try {
			clienteSsh.end();
		} catch (errorCierre) {
			console.error(`Error al cerrar la conexión SSH con ${ip}:`, errorCierre);
		}
	}
};
/**
* Se ejecuta la operación indicada sobre un listado de IPs con concurrencia controlada.
*/
var ejecutarEnAula = async (configuracion) => {
	const { ips = [], concurrencia = 12, signal = null } = configuracion;
	if (!Array.isArray(ips) || ips.length === 0) return {
		total: 0,
		completados: 0,
		errores: 0,
		cancelados: 0,
		resultados: []
	};
	const limiteConcurrencia = Math.max(1, Math.min(Number(concurrencia) || 12, ips.length));
	const resultados = new Array(ips.length);
	let indiceActual = 0;
	const ejecutarTrabajador = async () => {
		while (indiceActual < ips.length) {
			const posicion = indiceActual;
			indiceActual += 1;
			const ip = ips[posicion];
			if (signal?.aborted) {
				const mensajeCancelacion = "Operación cancelada antes de iniciar conexión.";
				if (typeof configuracion.alLog === "function") configuracion.alLog({
					ip,
					tipo: "error",
					mensaje: mensajeCancelacion,
					marcaTiempo: (/* @__PURE__ */ new Date()).toISOString()
				});
				if (typeof configuracion.alEstado === "function") configuracion.alEstado({
					ip,
					estado: ESTADOS_EQUIPO.ERROR,
					progreso: 0,
					mensaje: mensajeCancelacion
				});
				resultados[posicion] = {
					ip,
					ok: false,
					estado: ESTADOS_EQUIPO.ERROR,
					cancelado: true,
					error: mensajeCancelacion
				};
				continue;
			}
			resultados[posicion] = await ejecutarEnEquipo(ip, configuracion);
		}
	};
	const trabajadores = Array.from({ length: limiteConcurrencia }, () => ejecutarTrabajador());
	await Promise.all(trabajadores);
	const completados = resultados.filter((item) => item?.ok).length;
	const cancelados = resultados.filter((item) => item?.cancelado).length;
	const errores = resultados.length - completados;
	return {
		total: resultados.length,
		completados,
		errores,
		cancelados,
		resultados
	};
};
// src/main/ssh/networkDiscovery.js
var PUERTO_SSH_DESCUBRIMIENTO = 22;
var TIMEOUT_SONDEO_MS = 650;
var CONCURRENCIA_SONDEO = 64;
var PREFIJOS_INTERFAZ_VIRTUAL = [
	"docker",
	"br-",
	"virbr",
	"veth",
	"tun",
	"tap",
	"tailscale",
	"wg",
	"vmnet",
	"vbox"
];
/**
* Se convierte una dirección IPv4 en texto a entero sin signo de 32 bits.
*/
var ipAEntero = (ip) => ip.split(".").reduce((acumulado, octeto) => (acumulado << 8 | Number(octeto) & 255) >>> 0, 0);
/**
* Se convierte un entero sin signo de 32 bits en su dirección IPv4 en texto.
*/
var enteroAIp = (numero) => [
	numero >>> 24 & 255,
	numero >>> 16 & 255,
	numero >>> 8 & 255,
	numero & 255
].join(".");
/**
* Se determina si el nombre de una interfaz corresponde a una red virtual local.
*/
var esInterfazVirtual = (nombreInterfaz) => {
	const minusculas = String(nombreInterfaz || "").toLowerCase();
	return PREFIJOS_INTERFAZ_VIRTUAL.some((prefijo) => minusculas.startsWith(prefijo));
};
/**
* Se selecciona la interfaz IPv4 activa más adecuada del equipo donde corre la aplicación.
*/
var obtenerInterfazLocalPreferida = (interfaces = os.default.networkInterfaces()) => {
	const candidatas = [];
	for (const [nombre, direcciones] of Object.entries(interfaces || {})) {
		if (!Array.isArray(direcciones)) continue;
		for (const info of direcciones) {
			if (!(info?.family === "IPv4" || info?.family === 4) || info.internal || !info.address || !info.netmask) continue;
			candidatas.push({
				nombre,
				ipLocal: info.address,
				mascara: info.netmask,
				virtual: esInterfazVirtual(nombre)
			});
		}
	}
	if (candidatas.length === 0) return null;
	return candidatas.find((item) => !item.virtual) || candidatas[0];
};
/**
* Se calcula la lista de direcciones IP objetivo dentro de la subred local excluyendo la IP propia.
*/
var calcularHostsSubred = (ipLocal, mascara) => {
	const enteroIp = ipAEntero(ipLocal);
	const enteroMascara = ipAEntero(mascara);
	const mascara24 = ipAEntero("255.255.255.0");
	const mascaraEfectiva = enteroMascara < mascara24 ? mascara24 : enteroMascara;
	const red = (enteroIp & mascaraEfectiva) >>> 0;
	const broadcast = (red | ~mascaraEfectiva >>> 0) >>> 0;
	const prefijoCidr = mascaraEfectiva.toString(2).split("").filter((bit) => bit === "1").length;
	const hosts = [];
	for (let actual = red + 1; actual < broadcast; actual += 1) {
		if (actual === enteroIp) continue;
		hosts.push(enteroAIp(actual));
	}
	return {
		subred: `${enteroAIp(red)}/${prefijoCidr}`,
		hosts
	};
};
/**
* Se comprueba mediante conexión TCP rápida si una IP responde en el puerto SSH indicado.
*/
var sondearPuertoTcp = (ip, puerto, timeoutMs, signal) => new Promise((resolver) => {
	if (signal?.aborted) {
		resolver(false);
		return;
	}
	const socket = new net.default.Socket();
	let resuelto = false;
	const finalizar = (abierto) => {
		if (resuelto) return;
		resuelto = true;
		if (signal && manejarAborto) signal.removeEventListener("abort", manejarAborto);
		socket.destroy();
		resolver(abierto);
	};
	const manejarAborto = () => finalizar(false);
	if (signal) signal.addEventListener("abort", manejarAborto, { once: true });
	socket.setTimeout(timeoutMs);
	socket.once("connect", () => finalizar(true));
	socket.once("timeout", () => finalizar(false));
	socket.once("error", () => finalizar(false));
	try {
		socket.connect(puerto, ip);
	} catch (errorConexion) {
		console.error(`Error al sondear ${ip}:${puerto}:`, errorConexion);
		finalizar(false);
	}
});
/**
* Se agrupan IPs consecutivas dentro del mismo /24 en rangos compactos compatibles con ipRangeParser.
*/
var formatearIpsARango = (ips) => {
	if (!Array.isArray(ips) || ips.length === 0) return "";
	const ordenadas = Array.from(new Set(ips)).sort((a, b) => ipAEntero(a) - ipAEntero(b));
	const grupos = [];
	let inicioGrupo = ordenadas[0];
	let finGrupo = ordenadas[0];
	const agregarGrupo = (inicio, fin) => {
		if (inicio === fin) {
			grupos.push(inicio);
			return;
		}
		const octetosInicio = inicio.split(".");
		const octetosFin = fin.split(".");
		if (octetosInicio[0] === octetosFin[0] && octetosInicio[1] === octetosFin[1] && octetosInicio[2] === octetosFin[2]) grupos.push(`${inicio}-${octetosFin[3]}`);
		else grupos.push(`${inicio}-${fin}`);
	};
	for (let i = 1; i < ordenadas.length; i += 1) {
		const actual = ordenadas[i];
		const esConsecutiva = ipAEntero(actual) === ipAEntero(finGrupo) + 1;
		const mismoPrefijo = actual.split(".").slice(0, 3).join(".") === finGrupo.split(".").slice(0, 3).join(".");
		if (esConsecutiva && mismoPrefijo) finGrupo = actual;
		else {
			agregarGrupo(inicioGrupo, finGrupo);
			inicioGrupo = actual;
			finGrupo = actual;
		}
	}
	agregarGrupo(inicioGrupo, finGrupo);
	return grupos.join(", ");
};
/**
* Se descubren los equipos con SSH activo dentro de la red local del equipo donde corre la aplicación.
*/
var descubrirEquiposRed = async (opciones = {}) => {
	const { puerto = PUERTO_SSH_DESCUBRIMIENTO, timeoutMs = TIMEOUT_SONDEO_MS, concurrencia = CONCURRENCIA_SONDEO, hostsPersonalizados = null, signal = null } = opciones;
	let ipLocal = "127.0.0.1";
	let interfaz = "local";
	let subred = "personalizada";
	let hosts = hostsPersonalizados;
	if (!Array.isArray(hosts)) {
		const infoInterfaz = obtenerInterfazLocalPreferida();
		if (!infoInterfaz) throw new Error("No se encontró ninguna interfaz de red IPv4 activa en este equipo.");
		ipLocal = infoInterfaz.ipLocal;
		interfaz = infoInterfaz.nombre;
		const resultadoSubred = calcularHostsSubred(infoInterfaz.ipLocal, infoInterfaz.mascara);
		subred = resultadoSubred.subred;
		hosts = resultadoSubred.hosts;
	}
	const encontradas = [];
	let indice = 0;
	const limite = Math.max(1, Math.min(concurrencia, hosts.length || 1));
	const trabajador = async () => {
		while (indice < hosts.length && !signal?.aborted) {
			const ip = hosts[indice];
			indice += 1;
			if (await sondearPuertoTcp(ip, puerto, timeoutMs, signal)) encontradas.push(ip);
		}
	};
	await Promise.all(Array.from({ length: limite }, () => trabajador()));
	const ipsOrdenadas = encontradas.sort((a, b) => ipAEntero(a) - ipAEntero(b));
	return {
		ipLocal,
		interfaz,
		subred,
		ips: ipsOrdenadas,
		rangoTexto: formatearIpsARango(ipsOrdenadas)
	};
};
// src/main/sessions/sessionManager.js
var VERSION_ESQUEMA_SESION = 1;
var NOMBRE_CARPETA_SESIONES = "sesiones";
var EXTENSION_SESION = ".json";
var PERMISOS_ARCHIVO_SESION = 384;
/**
* Se normaliza el nombre de sesión para generar un nombre de archivo seguro sin caracteres conflictivos.
*/
var normalizarNombreArchivo = (nombreSesion) => {
	return String(nombreSesion || "").trim().replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/^\.+|\.+$/g, "") || "sesion_examen";
};
/**
* Se construye un objeto de sesión depurado excluyendo contraseñas SSH y archivos de proyecto.
*/
var construirObjetoSesion = (datos = {}) => {
	const usuarioAlumno = typeof datos.usuarioAlumno === "string" ? datos.usuarioAlumno.trim() : "";
	const carpetaProyecto = typeof datos.carpetaProyecto === "string" ? datos.carpetaProyecto.trim() : "";
	return {
		version: VERSION_ESQUEMA_SESION,
		nombreSesion: typeof datos.nombreSesion === "string" && datos.nombreSesion.trim() ? datos.nombreSesion.trim() : usuarioAlumno || carpetaProyecto || "sesion_examen",
		fechaGuardado: (/* @__PURE__ */ new Date()).toISOString(),
		rangoIps: typeof datos.rangoIps === "string" ? datos.rangoIps.trim() : "",
		usuarioSsh: typeof datos.usuarioSsh === "string" ? datos.usuarioSsh.trim() : "mantenimiento",
		timeoutMs: Math.max(1e3, Number(datos.timeoutMs) || 5e3),
		usuarioAlumno,
		contrasenaAlumno: typeof datos.contrasenaAlumno === "string" ? datos.contrasenaAlumno : "",
		carpetaProyecto
	};
};
/**
* Se valida y normaliza un objeto de sesión leído desde disco.
*/
var validarSesionCargada = (contenidoCrudo) => {
	if (!contenidoCrudo || typeof contenidoCrudo !== "object" || Array.isArray(contenidoCrudo)) throw new Error("El fichero de sesión no tiene un formato JSON válido.");
	const sesionNormalizada = construirObjetoSesion(contenidoCrudo);
	if (typeof contenidoCrudo.fechaGuardado === "string" && contenidoCrudo.fechaGuardado.trim()) sesionNormalizada.fechaGuardado = contenidoCrudo.fechaGuardado;
	return sesionNormalizada;
};
/**
* Se garantiza la existencia del directorio local donde se almacenan las sesiones guardadas.
*/
var obtenerDirectorioSesiones = async (rutaBaseUsuario) => {
	const directorio = path.default.join(rutaBaseUsuario, NOMBRE_CARPETA_SESIONES);
	await fs.default.promises.mkdir(directorio, { recursive: true });
	return directorio;
};
/**
* Se listan todas las sesiones de despliegue almacenadas en el directorio de la aplicación.
*/
var listarSesiones = async (rutaBaseUsuario) => {
	const directorio = await obtenerDirectorioSesiones(rutaBaseUsuario);
	const entradas = await fs.default.promises.readdir(directorio, { withFileTypes: true });
	const sesiones = [];
	for (const entrada of entradas) {
		if (!entrada.isFile() || !entrada.name.endsWith(EXTENSION_SESION)) continue;
		const rutaArchivo = path.default.join(directorio, entrada.name);
		try {
			const texto = await fs.default.promises.readFile(rutaArchivo, "utf8");
			const sesion = validarSesionCargada(JSON.parse(texto));
			sesiones.push({
				...sesion,
				idArchivo: entrada.name,
				rutaArchivo
			});
		} catch (errorLectura) {
			console.error(`No se pudo leer el fichero de sesión '${entrada.name}':`, errorLectura);
		}
	}
	sesiones.sort((a, b) => String(b.fechaGuardado).localeCompare(String(a.fechaGuardado)));
	return sesiones;
};
/**
* Se guarda una sesión de configuración en un fichero JSON dentro del directorio de sesiones.
*/
var guardarSesion = async (rutaBaseUsuario, datosSesion) => {
	const directorio = await obtenerDirectorioSesiones(rutaBaseUsuario);
	const sesion = construirObjetoSesion(datosSesion);
	const idArchivo = `${normalizarNombreArchivo(sesion.nombreSesion)}${EXTENSION_SESION}`;
	const rutaArchivo = path.default.join(directorio, idArchivo);
	await fs.default.promises.writeFile(rutaArchivo, `${JSON.stringify(sesion, null, 2)}\n`, {
		encoding: "utf8",
		mode: PERMISOS_ARCHIVO_SESION
	});
	return {
		...sesion,
		idArchivo,
		rutaArchivo
	};
};
/**
* Se elimina una sesión almacenada comprobando que el nombre no salga del directorio permitido.
*/
var eliminarSesion = async (rutaBaseUsuario, idArchivo) => {
	const nombreSeguro = path.default.basename(String(idArchivo || ""));
	if (!nombreSeguro || !nombreSeguro.endsWith(EXTENSION_SESION)) throw new Error("Identificador de fichero de sesión no válido.");
	const directorio = await obtenerDirectorioSesiones(rutaBaseUsuario);
	const rutaArchivo = path.default.join(directorio, nombreSeguro);
	await fs.default.promises.unlink(rutaArchivo);
	return { idArchivo: nombreSeguro };
};
/**
* Se exporta la configuración de una sesión a una ruta elegida por el usuario.
*/
var guardarSesionEnRuta = async (rutaDestino, datosSesion) => {
	const sesion = construirObjetoSesion(datosSesion);
	await fs.default.promises.writeFile(rutaDestino, `${JSON.stringify(sesion, null, 2)}\n`, {
		encoding: "utf8",
		mode: PERMISOS_ARCHIVO_SESION
	});
	return {
		...sesion,
		idArchivo: path.default.basename(rutaDestino),
		rutaArchivo: rutaDestino
	};
};
/**
* Se carga y valida un fichero JSON de sesión desde una ruta elegida por el usuario.
*/
var cargarSesionDesdeRuta = async (rutaOrigen) => {
	const texto = await fs.default.promises.readFile(rutaOrigen, "utf8");
	return {
		...validarSesionCargada(JSON.parse(texto)),
		idArchivo: path.default.basename(rutaOrigen),
		rutaArchivo: rutaOrigen
	};
};
// src/main/index.js
var ANCHO_VENTANA = 1280;
var ALTO_VENTANA = 850;
var ANCHO_MINIMO_VENTANA = 1024;
var ALTO_MINIMO_VENTANA = 700;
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
var ventanaPrincipal = null;
var controladorOperacionActiva = null;
/**
* Se envía un mensaje IPC hacia el renderer comprobando que la ventana siga activa.
*/
var emitirAlRenderer = (destinatario, canal, datos) => {
	if (destinatario && !destinatario.isDestroyed()) destinatario.send(canal, datos);
};
/**
* Se resuelve y valida la lista de direcciones IP recibidas desde la interfaz.
*/
var obtenerListaIps = (parametros) => {
	if (Array.isArray(parametros?.ips) && parametros.ips.length > 0) return Array.from(new Set(parametros.ips.filter((ip) => esIpValida(ip))));
	if (typeof parametros?.rangoIps === "string") return parsearRangoIps(parametros.rangoIps);
	return [];
};
/**
* Se coordina una operación masiva de despliegue o limpieza con control de concurrencia y cancelación.
*/
var ejecutarOperacionAula = async (evento, modo, parametros) => {
	if (controladorOperacionActiva) return {
		ok: false,
		error: "Ya existe una operación en curso. Cancélala o espera a que finalice."
	};
	const ips = obtenerListaIps(parametros);
	if (ips.length === 0) return {
		ok: false,
		error: "No se detectaron direcciones IP válidas para ejecutar la operación."
	};
	const usuarioSsh = typeof parametros?.usuarioSsh === "string" ? parametros.usuarioSsh.trim() : "";
	const contrasenaSsh = typeof parametros?.contrasenaSsh === "string" ? parametros.contrasenaSsh : "";
	if (!usuarioSsh || !contrasenaSsh) return {
		ok: false,
		error: "Debe proporcionarse el usuario y la contraseña SSH administrativos."
	};
	const controladorActual = new AbortController();
	controladorOperacionActiva = controladorActual;
	try {
		return {
			ok: true,
			resumen: await ejecutarEnAula({
				ips,
				modo,
				usuarioSsh,
				contrasenaSsh,
				timeoutMs: Number(parametros?.timeoutMs) || 5e3,
				puerto: parametros?.puerto,
				usuarioAlumno: typeof parametros?.usuarioAlumno === "string" ? parametros.usuarioAlumno.trim() : "",
				contrasenaAlumno: typeof parametros?.contrasenaAlumno === "string" ? parametros.contrasenaAlumno : "",
				rutaZip: typeof parametros?.rutaZip === "string" ? parametros.rutaZip.trim() : "",
				carpetaProyecto: typeof parametros?.carpetaProyecto === "string" ? parametros.carpetaProyecto.trim() : "",
				concurrencia: Number(parametros?.concurrencia) || 12,
				signal: controladorActual.signal,
				alEstado: (estadoEquipo) => {
					emitirAlRenderer(evento.sender, EVENTO_PROGRESO_SSH, estadoEquipo);
				},
				alLog: (entradaLog) => {
					emitirAlRenderer(evento.sender, EVENTO_LOG_SSH, entradaLog);
				}
			})
		};
	} catch (error) {
		console.error(`Error al ejecutar la operación '${modo}' en el aula:`, error);
		return {
			ok: false,
			error: error?.message || "Error inesperado durante la ejecución en el aula."
		};
	} finally {
		if (controladorOperacionActiva === controladorActual) controladorOperacionActiva = null;
	}
};
/**
* Se crea y configura la ventana principal de la aplicación con aislamiento de contexto.
*/
var crearVentanaPrincipal = () => {
	ventanaPrincipal = new electron.BrowserWindow({
		width: ANCHO_VENTANA,
		height: ALTO_VENTANA,
		minWidth: ANCHO_MINIMO_VENTANA,
		minHeight: ALTO_MINIMO_VENTANA,
		show: false,
		autoHideMenuBar: true,
		title: "Despliegue de Exámenes",
		webPreferences: {
			preload: path.default.join(__dirname, "../preload/index.js"),
			contextIsolation: true,
			nodeIntegration: false,
			sandbox: true
		}
	});
	ventanaPrincipal.on("ready-to-show", () => {
		ventanaPrincipal.show();
	});
	ventanaPrincipal.on("closed", () => {
		ventanaPrincipal = null;
	});
	ventanaPrincipal.webContents.setWindowOpenHandler((detalles) => {
		electron.shell.openExternal(detalles.url);
		return { action: "deny" };
	});
	if (!electron.app.isPackaged && process.env["ELECTRON_RENDERER_URL"]) ventanaPrincipal.loadURL(process.env["ELECTRON_RENDERER_URL"]);
	else ventanaPrincipal.loadFile(path.default.join(__dirname, "../renderer/index.html"));
};
/**
* Se registran los canales IPC expuestos hacia el proceso de renderizado.
*/
var registrarManejadoresIpc = () => {
	electron.ipcMain.handle(CANAL_SELECCIONAR_ZIP, async () => {
		try {
			const ventanaActiva = electron.BrowserWindow.getFocusedWindow() || ventanaPrincipal;
			const opcionesDialogo = {
				title: "Seleccionar archivo ZIP del examen",
				properties: ["openFile"],
				filters: [{
					name: "Archivos comprimidos ZIP",
					extensions: ["zip"]
				}]
			};
			const resultado = ventanaActiva ? await electron.dialog.showOpenDialog(ventanaActiva, opcionesDialogo) : await electron.dialog.showOpenDialog(opcionesDialogo);
			if (resultado.canceled || resultado.filePaths.length === 0) return {
				cancelado: true,
				rutaArchivo: null,
				nombreArchivo: null
			};
			const rutaArchivo = resultado.filePaths[0];
			return {
				cancelado: false,
				rutaArchivo,
				nombreArchivo: path.default.basename(rutaArchivo)
			};
		} catch (error) {
			console.error("Error al seleccionar el archivo ZIP:", error);
			return {
				cancelado: true,
				rutaArchivo: null,
				nombreArchivo: null,
				error: error?.message || "Error inesperado al abrir el selector de archivos."
			};
		}
	});
	electron.ipcMain.handle(CANAL_PARSEAR_IPS, (_evento, rangoTexto) => {
		try {
			return {
				ok: true,
				ips: parsearRangoIps(rangoTexto)
			};
		} catch (error) {
			console.error("Error al interpretar el rango de IPs:", error);
			return {
				ok: false,
				ips: [],
				error: error?.message || "Error inesperado al analizar las direcciones IP."
			};
		}
	});
	electron.ipcMain.handle(CANAL_DESCUBRIR_RED, async (_evento, opciones = {}) => {
		try {
			return {
				ok: true,
				...await descubrirEquiposRed(opciones)
			};
		} catch (error) {
			console.error("Error al descubrir equipos en la red local:", error);
			return {
				ok: false,
				ips: [],
				rangoTexto: "",
				error: error?.message || "No se pudo escanear la red local."
			};
		}
	});
	electron.ipcMain.handle(CANAL_PROBAR_CONEXION, (evento, parametros) => ejecutarOperacionAula(evento, MODOS_EJECUCION.PROBAR_CONEXION, parametros));
	electron.ipcMain.handle(CANAL_CREAR_USUARIO, (evento, parametros) => ejecutarOperacionAula(evento, MODOS_EJECUCION.CREAR_USUARIO, parametros));
	electron.ipcMain.handle(CANAL_DESPLEGAR_EXAMEN, (evento, parametros) => ejecutarOperacionAula(evento, MODOS_EJECUCION.CREAR, parametros));
	electron.ipcMain.handle(CANAL_LIMPIAR_AULA, (evento, parametros) => ejecutarOperacionAula(evento, MODOS_EJECUCION.BORRAR, parametros));
	electron.ipcMain.handle(CANAL_CANCELAR_OPERACION, () => {
		if (!controladorOperacionActiva) return {
			ok: true,
			cancelado: false
		};
		controladorOperacionActiva.abort();
		return {
			ok: true,
			cancelado: true
		};
	});
	electron.ipcMain.handle(CANAL_LISTAR_SESIONES, async () => {
		try {
			return {
				ok: true,
				sesiones: await listarSesiones(electron.app.getPath("userData"))
			};
		} catch (error) {
			console.error("Error al listar sesiones guardadas:", error);
			return {
				ok: false,
				sesiones: [],
				error: error?.message || "No se pudieron leer las sesiones almacenadas."
			};
		}
	});
	electron.ipcMain.handle(CANAL_GUARDAR_SESION, async (_evento, datosSesion) => {
		try {
			return {
				ok: true,
				sesion: await guardarSesion(electron.app.getPath("userData"), datosSesion)
			};
		} catch (error) {
			console.error("Error al guardar la sesión de despliegue:", error);
			return {
				ok: false,
				error: error?.message || "No se pudo guardar el fichero de sesión."
			};
		}
	});
	electron.ipcMain.handle(CANAL_ELIMINAR_SESION, async (_evento, idArchivo) => {
		try {
			return {
				ok: true,
				...await eliminarSesion(electron.app.getPath("userData"), idArchivo)
			};
		} catch (error) {
			console.error("Error al eliminar la sesión guardada:", error);
			return {
				ok: false,
				error: error?.message || "No se pudo eliminar el fichero de sesión."
			};
		}
	});
	electron.ipcMain.handle(CANAL_EXPORTAR_SESION, async (_evento, datosSesion) => {
		try {
			const ventanaActiva = electron.BrowserWindow.getFocusedWindow() || ventanaPrincipal;
			const nombreSugerido = `${normalizarNombreArchivo(datosSesion?.nombreSesion || datosSesion?.usuarioAlumno || datosSesion?.carpetaProyecto)}.json`;
			const opcionesDialogo = {
				title: "Guardar fichero de configuración de sesión",
				defaultPath: path.default.join(electron.app.getPath("documents"), nombreSugerido),
				filters: [{
					name: "Sesiones de despliegue (JSON)",
					extensions: ["json"]
				}]
			};
			const resultado = ventanaActiva ? await electron.dialog.showSaveDialog(ventanaActiva, opcionesDialogo) : await electron.dialog.showSaveDialog(opcionesDialogo);
			if (resultado.canceled || !resultado.filePath) return {
				ok: true,
				cancelado: true
			};
			return {
				ok: true,
				cancelado: false,
				sesion: await guardarSesionEnRuta(resultado.filePath.endsWith(".json") ? resultado.filePath : `${resultado.filePath}.json`, datosSesion)
			};
		} catch (error) {
			console.error("Error al exportar el fichero de sesión:", error);
			return {
				ok: false,
				cancelado: false,
				error: error?.message || "No se pudo exportar la configuración de sesión."
			};
		}
	});
	electron.ipcMain.handle(CANAL_IMPORTAR_SESION, async () => {
		try {
			const ventanaActiva = electron.BrowserWindow.getFocusedWindow() || ventanaPrincipal;
			const opcionesDialogo = {
				title: "Cargar fichero de configuración de sesión",
				properties: ["openFile"],
				filters: [{
					name: "Sesiones de despliegue (JSON)",
					extensions: ["json"]
				}]
			};
			const resultado = ventanaActiva ? await electron.dialog.showOpenDialog(ventanaActiva, opcionesDialogo) : await electron.dialog.showOpenDialog(opcionesDialogo);
			if (resultado.canceled || resultado.filePaths.length === 0) return {
				ok: true,
				cancelado: true
			};
			return {
				ok: true,
				cancelado: false,
				sesion: await cargarSesionDesdeRuta(resultado.filePaths[0])
			};
		} catch (error) {
			console.error("Error al cargar el fichero de sesión:", error);
			return {
				ok: false,
				cancelado: false,
				error: error?.message || "No se pudo leer el fichero de sesión seleccionado."
			};
		}
	});
};
electron.app.whenReady().then(() => {
	registrarManejadoresIpc();
	crearVentanaPrincipal();
	electron.app.on("activate", () => {
		if (electron.BrowserWindow.getAllWindows().length === 0) crearVentanaPrincipal();
	});
});
electron.app.on("before-quit", () => {
	if (controladorOperacionActiva) controladorOperacionActiva.abort();
});
electron.app.on("window-all-closed", () => {
	if (process.platform !== "darwin") electron.app.quit();
});
