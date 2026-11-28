import { Client } from 'ssh2';
import { RUTA_REMOTA_ZIP, subirArchivoSftp } from './sftpUploader.js';

const ESTADOS_EQUIPO = Object.freeze({
  PENDIENTE: 'PENDIENTE',
  CONECTANDO: 'CONECTANDO',
  SUBIENDO_ZIP: 'SUBIENDO_ZIP',
  CONFIGURANDO: 'CONFIGURANDO',
  COMPLETADO: 'COMPLETADO',
  ERROR: 'ERROR'
});

const ESTADOS_CONEXION = Object.freeze({
  DESCONOCIDA: 'DESCONOCIDA',
  PROBANDO: 'PROBANDO',
  CONECTADO: 'CONECTADO',
  SIN_CONEXION: 'SIN_CONEXION'
});

const MODOS_EJECUCION = Object.freeze({
  CREAR: 'crear',
  BORRAR: 'borrar',
  CREAR_USUARIO: 'crear_usuario',
  PROBAR_CONEXION: 'probar_conexion'
});

const TIMEOUT_DEFECTO_MS = 5000;
const CONCURRENCIA_DEFECTO = 12;
const PUERTO_SSH_DEFECTO = 22;
const EXPRESION_USUARIO_LINUX = /^[a-zA-Z0-9._-]+$/;
const EXPRESION_CARPETA_SEGURA = /^[a-zA-Z0-9._-]+$/;

/**
 * Se escapa una cadena de forma segura para su inclusión literal en comandos Bash.
 */
const escaparShell = (valor) => `'${String(valor).replace(/'/g, "'\\''")}'`;

/**
 * Se formatea un mensaje de error de red o SSH en castellano para facilitar el diagnóstico.
 */
const formatearErrorSsh = (error) => {
  const codigo = error?.code || '';
  const mensajeOriginal = error?.message || 'Error desconocido en la operación remota.';

  if (codigo === 'ABORTADO') {
    return 'Operación cancelada por el usuario.';
  }
  if (codigo === 'ECONNREFUSED') {
    return 'Conexión rechazada (puerto SSH cerrado o servicio inactivo).';
  }
  if (codigo === 'ETIMEDOUT' || /timed out/i.test(mensajeOriginal)) {
    return 'Tiempo de espera agotado (equipo apagado o inalcanzable).';
  }
  if (codigo === 'EHOSTUNREACH' || codigo === 'ENETUNREACH') {
    return 'Equipo inalcanzable en la red local.';
  }
  if (codigo === 'ECONNRESET') {
    return 'La conexión SSH fue reiniciada por el equipo remoto.';
  }
  if (/authentication methods failed/i.test(mensajeOriginal)) {
    return 'Error de autenticación SSH (usuario o contraseña incorrectos).';
  }

  return mensajeOriginal;
};

/**
 * Se validan los parámetros del alumno para evitar comandos mal formados o rutas inseguras.
 */
const validarParametrosModo = (modo, configuracion) => {
  if (modo === MODOS_EJECUCION.PROBAR_CONEXION) {
    return;
  }

  const { usuarioAlumno, contrasenaAlumno, carpetaProyecto, rutaZip, usuarioSsh } = configuracion;

  if (!usuarioAlumno || !EXPRESION_USUARIO_LINUX.test(usuarioAlumno)) {
    throw new Error(
      'El nombre de usuario del alumno solo puede contener letras, números, puntos, guiones y guiones bajos.'
    );
  }

  if (usuarioAlumno === 'root' || usuarioAlumno === usuarioSsh) {
    throw new Error(`Por seguridad, no se permite operar sobre el usuario '${usuarioAlumno}'.`);
  }

  if (modo === MODOS_EJECUCION.CREAR_USUARIO || modo === MODOS_EJECUCION.CREAR) {
    if (!contrasenaAlumno) {
      throw new Error('Debe indicarse una contraseña para el usuario del alumno.');
    }
  }

  if (modo === MODOS_EJECUCION.CREAR) {
    if (
      !carpetaProyecto ||
      !EXPRESION_CARPETA_SEGURA.test(carpetaProyecto) ||
      carpetaProyecto === '.' ||
      carpetaProyecto === '..'
    ) {
      throw new Error('El nombre de la carpeta destino del proyecto contiene caracteres no válidos.');
    }
    if (!rutaZip) {
      throw new Error('Debe seleccionarse un archivo ZIP de examen antes de desplegar.');
    }
  }
};

/**
 * Se construye el bloque de comandos Bash para crear o actualizar únicamente el usuario alumno.
 */
const construirScriptCrearUsuario = ({ usuarioAlumno, contrasenaAlumno }) => {
  const usuarioEscapado = escaparShell(usuarioAlumno);
  const contrasenaEscapada = escaparShell(contrasenaAlumno);

  return [
    'set -e',
    `USUARIO_ALUMNO=${usuarioEscapado}`,
    `CONTRASENA_ALUMNO=${contrasenaEscapada}`,
    'RUTA_ESCRITORIO="/home/$USUARIO_ALUMNO/Escritorio"',
    'echo "Verificando existencia del usuario $USUARIO_ALUMNO..."',
    'if id -u "$USUARIO_ALUMNO" >/dev/null 2>&1; then',
    '  echo "El usuario $USUARIO_ALUMNO ya existe. Se actualizará su contraseña."',
    'else',
    '  useradd -m -s /bin/bash "$USUARIO_ALUMNO"',
    '  echo "Usuario $USUARIO_ALUMNO creado correctamente."',
    'fi',
    'echo "Estableciendo contraseña del alumno..."',
    'printf \'%s:%s\\n\' "$USUARIO_ALUMNO" "$CONTRASENA_ALUMNO" | chpasswd',
    'mkdir -p "$RUTA_ESCRITORIO"',
    'chown -R "$USUARIO_ALUMNO:$USUARIO_ALUMNO" "$RUTA_ESCRITORIO"',
    'echo "Usuario $USUARIO_ALUMNO preparado correctamente."'
  ].join('\n');
};

/**
 * Se construye el bloque de comandos Bash correspondiente al flujo de despliegue (--crear).
 */
const construirScriptDespliegue = ({ usuarioAlumno, contrasenaAlumno, carpetaProyecto }) => {
  const usuarioEscapado = escaparShell(usuarioAlumno);
  const contrasenaEscapada = escaparShell(contrasenaAlumno);
  const carpetaEscapada = escaparShell(carpetaProyecto);
  const zipEscapado = escaparShell(RUTA_REMOTA_ZIP);

  return [
    'set -e',
    `USUARIO_ALUMNO=${usuarioEscapado}`,
    `CONTRASENA_ALUMNO=${contrasenaEscapada}`,
    `CARPETA_PROYECTO=${carpetaEscapada}`,
    'RUTA_ESCRITORIO="/home/$USUARIO_ALUMNO/Escritorio"',
    'RUTA_DESTINO="$RUTA_ESCRITORIO/$CARPETA_PROYECTO"',
    'echo "Verificando existencia del usuario $USUARIO_ALUMNO..."',
    'if id -u "$USUARIO_ALUMNO" >/dev/null 2>&1; then',
    '  echo "El usuario $USUARIO_ALUMNO ya existe. Se actualizará su entorno."',
    'else',
    '  useradd -m -s /bin/bash "$USUARIO_ALUMNO"',
    '  echo "Usuario $USUARIO_ALUMNO creado correctamente."',
    'fi',
    'echo "Estableciendo contraseña del alumno..."',
    'printf \'%s:%s\\n\' "$USUARIO_ALUMNO" "$CONTRASENA_ALUMNO" | chpasswd',
    'echo "Preparando directorio destino $RUTA_DESTINO..."',
    'mkdir -p "$RUTA_DESTINO"',
    'echo "Extrayendo archivo ZIP del examen..."',
    `unzip -oq ${zipEscapado} -d "$RUTA_DESTINO"`,
    `rm -f ${zipEscapado}`,
    'echo "Ajustando permisos en el Escritorio del alumno..."',
    'chown -R "$USUARIO_ALUMNO:$USUARIO_ALUMNO" "$RUTA_ESCRITORIO"',
    'if [ -f "$RUTA_DESTINO/package.json" ]; then',
    '  echo "Se detectó package.json. Ejecutando npm install..."',
    '  sudo -u "$USUARIO_ALUMNO" bash -c \'cd "$1" && npm install\' _ "$RUTA_DESTINO"',
    '  echo "Dependencias instaladas correctamente."',
    'else',
    '  echo "No se encontró package.json en $RUTA_DESTINO. Se omite npm install."',
    'fi',
    'echo "Entorno de examen preparado correctamente."'
  ].join('\n');
};

/**
 * Se construye el bloque de comandos Bash correspondiente al flujo de limpieza (--borrar).
 */
const construirScriptLimpieza = ({ usuarioAlumno }) => {
  const usuarioEscapado = escaparShell(usuarioAlumno);

  return [
    'set -e',
    `USUARIO_ALUMNO=${usuarioEscapado}`,
    'echo "Comprobando existencia del usuario $USUARIO_ALUMNO..."',
    'if id -u "$USUARIO_ALUMNO" >/dev/null 2>&1; then',
    '  echo "Deteniendo procesos activos del usuario $USUARIO_ALUMNO..."',
    '  pkill -u "$USUARIO_ALUMNO" || true',
    '  sleep 1',
    '  echo "Eliminando usuario $USUARIO_ALUMNO y su directorio personal..."',
    '  userdel -r "$USUARIO_ALUMNO"',
    '  echo "Limpieza completada correctamente."',
    'else',
    '  echo "El usuario $USUARIO_ALUMNO no existe en este equipo. No hay nada que borrar."',
    'fi'
  ].join('\n');
};

/**
 * Se abre una conexión SSH con timeout configurable y soporte de cancelación mediante AbortSignal.
 */
const conectarSsh = ({ ip, puerto, usuarioSsh, contrasenaSsh, timeoutMs, signal }) =>
  new Promise((resolver, rechazar) => {
    if (signal?.aborted) {
      const errorAbortado = new Error('Operación cancelada por el usuario.');
      errorAbortado.code = 'ABORTADO';
      rechazar(errorAbortado);
      return;
    }

    const cliente = new Client();
    let resuelta = false;

    const limpiarListeners = () => {
      if (signal && manejarAborto) {
        signal.removeEventListener('abort', manejarAborto);
      }
    };

    const manejarAborto = () => {
      if (resuelta) {
        return;
      }
      resuelta = true;
      limpiarListeners();
      try {
        cliente.destroy();
      } catch (errorDestroy) {
        console.error(`Error al destruir la conexión SSH hacia ${ip}:`, errorDestroy);
      }
      const errorAbortado = new Error('Operación cancelada por el usuario.');
      errorAbortado.code = 'ABORTADO';
      rechazar(errorAbortado);
    };

    if (signal) {
      signal.addEventListener('abort', manejarAborto, { once: true });
    }

    cliente.once('ready', () => {
      if (resuelta) {
        return;
      }
      resuelta = true;
      limpiarListeners();
      resolver(cliente);
    });

    cliente.once('error', (error) => {
      if (resuelta) {
        return;
      }
      resuelta = true;
      limpiarListeners();
      rechazar(error);
    });

    cliente.once('close', () => {
      if (resuelta) {
        return;
      }
      resuelta = true;
      limpiarListeners();
      rechazar(new Error('La conexión SSH se cerró antes de completar la autenticación.'));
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
const obtenerInformacionEquipoSsh = (clienteSsh, { usuarioAlumno, carpetaProyecto, signal } = {}) =>
  new Promise((resolver) => {
    const resultadoVacio = { nombreEquipo: null, tieneUsuario: null, examenDesplegado: null };

    if (signal?.aborted) {
      resolver(resultadoVacio);
      return;
    }

    let finalizado = false;
    let salida = '';

    const finalizar = (valor) => {
      if (finalizado) {
        return;
      }
      finalizado = true;
      clearTimeout(temporizador);
      resolver(valor);
    };

    const temporizador = setTimeout(() => finalizar(resultadoVacio), 3500);

    const lineasComando = ['printf "HOST=%s\\n" "$(hostname -s 2>/dev/null || hostname)"'];
    const usuarioValido =
      typeof usuarioAlumno === 'string' && EXPRESION_USUARIO_LINUX.test(usuarioAlumno.trim());
    const carpetaValida =
      typeof carpetaProyecto === 'string' &&
      EXPRESION_CARPETA_SEGURA.test(carpetaProyecto.trim()) &&
      carpetaProyecto.trim() !== '.' &&
      carpetaProyecto.trim() !== '..';

    if (usuarioValido) {
      const usuarioEscapado = escaparShell(usuarioAlumno.trim());
      lineasComando.push(`if id -u ${usuarioEscapado} >/dev/null 2>&1; then`);
      lineasComando.push('  echo "USER=1"');
      if (carpetaValida) {
        const rutaEscritorio = escaparShell(`/home/${usuarioAlumno.trim()}/Escritorio`);
        const rutaDestino = escaparShell(
          `/home/${usuarioAlumno.trim()}/Escritorio/${carpetaProyecto.trim()}`
        );
        lineasComando.push(`  if [ -r ${rutaEscritorio} ]; then`);
        lineasComando.push(`    if [ -d ${rutaDestino} ]; then echo "DEPLOY=1"; else echo "DEPLOY=0"; fi`);
        lineasComando.push('  fi');
      }
      lineasComando.push('else');
      lineasComando.push('  echo "USER=0"');
      lineasComando.push('  echo "DEPLOY=0"');
      lineasComando.push('fi');
    }

    try {
      clienteSsh.exec(lineasComando.join('\n'), (errorExec, flujo) => {
        if (errorExec || !flujo) {
          if (errorExec) {
            console.error('No se pudo consultar la información remota del equipo:', errorExec);
          }
          finalizar(resultadoVacio);
          return;
        }

        flujo.on('data', (bloque) => {
          salida += bloque.toString('utf8');
        });

        flujo.stderr.resume();

        flujo.on('error', (errorFlujo) => {
          console.error('Error en flujo al consultar información del equipo:', errorFlujo);
          finalizar(resultadoVacio);
        });

        flujo.on('close', () => {
          const info = { nombreEquipo: null, tieneUsuario: null, examenDesplegado: null };
          const lineas = salida.split(/\r?\n/).map((linea) => linea.trim());

          for (const linea of lineas) {
            if (linea.startsWith('HOST=')) {
              const nombre = linea.slice(5).trim();
              if (nombre) {
                info.nombreEquipo = nombre;
              }
            } else if (linea === 'USER=1') {
              info.tieneUsuario = true;
            } else if (linea === 'USER=0') {
              info.tieneUsuario = false;
            } else if (linea === 'DEPLOY=1') {
              info.examenDesplegado = true;
            } else if (linea === 'DEPLOY=0') {
              info.examenDesplegado = false;
            }
          }

          finalizar(info);
        });
      });
    } catch (error) {
      console.error('Excepción al consultar la información remota del equipo:', error);
      finalizar(resultadoVacio);
    }
  });

/**
 * Se ejecuta un script Bash con privilegios sudo inyectando la contraseña por entrada estándar.
 */
const ejecutarComandoSudo = (clienteSsh, scriptBash, contrasenaSsh, { alLog, signal }) =>
  new Promise((resolver, rechazar) => {
    if (signal?.aborted) {
      const errorAbortado = new Error('Operación cancelada por el usuario.');
      errorAbortado.code = 'ABORTADO';
      rechazar(errorAbortado);
      return;
    }

    const comandoRemoto = `sudo -S -p '' bash -c ${escaparShell(scriptBash)}`;

    clienteSsh.exec(comandoRemoto, (errorExec, flujo) => {
      if (errorExec) {
        rechazar(new Error(`No se pudo iniciar la ejecución remota: ${errorExec.message}`));
        return;
      }

      let finalizado = false;
      let ultimasLineasError = '';

      const limpiarListeners = () => {
        if (signal && manejarAborto) {
          signal.removeEventListener('abort', manejarAborto);
        }
      };

      const manejarAborto = () => {
        if (finalizado) {
          return;
        }
        finalizado = true;
        limpiarListeners();
        try {
          flujo.close();
          clienteSsh.destroy();
        } catch (errorCierre) {
          console.error('Error al abortar comando remoto:', errorCierre);
        }
        const errorAbortado = new Error('Operación cancelada por el usuario.');
        errorAbortado.code = 'ABORTADO';
        rechazar(errorAbortado);
      };

      if (signal) {
        signal.addEventListener('abort', manejarAborto, { once: true });
      }

      flujo.on('data', (bloque) => {
        const texto = bloque.toString('utf8');
        if (texto && typeof alLog === 'function') {
          alLog('stdout', texto);
        }
      });

      flujo.stderr.on('data', (bloque) => {
        const texto = bloque.toString('utf8');
        if (texto) {
          ultimasLineasError = `${ultimasLineasError}${texto}`.slice(-1000);
          if (typeof alLog === 'function') {
            alLog('stderr', texto);
          }
        }
      });

      flujo.on('error', (errorFlujo) => {
        if (finalizado) {
          return;
        }
        finalizado = true;
        limpiarListeners();
        rechazar(errorFlujo);
      });

      flujo.on('close', (codigoSalida, senalSalida) => {
        if (finalizado) {
          return;
        }
        finalizado = true;
        limpiarListeners();

        if (codigoSalida === 0) {
          resolver({ codigoSalida: 0 });
          return;
        }

        const detalleError = ultimasLineasError.trim();
        const mensaje =
          codigoSalida !== null && codigoSalida !== undefined
            ? `El comando remoto finalizó con código ${codigoSalida}.${detalleError ? ` Detalle: ${detalleError}` : ''}`
            : `El comando remoto fue interrumpido (${senalSalida || 'señal desconocida'}).`;
        rechazar(new Error(mensaje));
      });

      // Se envía la contraseña por stdin para sudo -S y se cierra la entrada estándar.
      flujo.write(`${contrasenaSsh}\n`);
      flujo.end();
    });
  });

/**
 * Se orquesta la operación solicitada sobre una única IP emitiendo estados, conexión y logs en vivo.
 */
const ejecutarEnEquipo = async (ip, configuracion) => {
  const {
    modo = MODOS_EJECUCION.CREAR,
    usuarioSsh,
    contrasenaSsh,
    timeoutMs = TIMEOUT_DEFECTO_MS,
    puerto = PUERTO_SSH_DEFECTO,
    usuarioAlumno,
    contrasenaAlumno,
    rutaZip,
    carpetaProyecto,
    alEstado = null,
    alLog = null,
    signal = null
  } = configuracion;

  const emitirEstado = (estado, progreso = 0, mensaje = '', extras = {}) => {
    if (typeof alEstado === 'function') {
      alEstado({ ip, estado, progreso, mensaje, ...extras });
    }
  };

  const emitirLog = (tipo, mensaje) => {
    if (typeof alLog === 'function') {
      alLog({
        ip,
        tipo,
        mensaje,
        marcaTiempo: new Date().toISOString()
      });
    }
  };

  const tiempoEsperaMs = Math.max(1000, Number(timeoutMs) || TIMEOUT_DEFECTO_MS);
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

    emitirEstado(ESTADOS_EQUIPO.CONECTANDO, 0, 'Estableciendo conexión SSH...', {
      conexion: ESTADOS_CONEXION.PROBANDO,
      detalleConexion: 'Comprobando conexión SSH...'
    });
    emitirLog('info', `Conectando a ${usuarioSsh}@${ip}:${puertoSsh} (timeout: ${tiempoEsperaMs} ms)...`);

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

    // Se registra un manejador de error en la sesión activa para evitar excepciones no capturadas.
    clienteSsh.on('error', (errorSesion) => {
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
      ...(nombreEquipo ? { nombreEquipo } : {}),
      ...(infoRemota.tieneUsuario !== null ? { tieneUsuario: infoRemota.tieneUsuario } : {}),
      ...(infoRemota.examenDesplegado !== null
        ? { examenDesplegado: infoRemota.examenDesplegado }
        : {})
    };

    emitirLog(
      'info',
      `Sesión SSH establecida con ${ip}${nombreEquipo ? ` (${nombreEquipo})` : ''} en ${latenciaMs} ms.`
    );

    if (modo === MODOS_EJECUCION.PROBAR_CONEXION) {
      emitirEstado(
        ESTADOS_EQUIPO.PENDIENTE,
        100,
        `${detalleConectado}. Listo para operar.`,
        datosConexion
      );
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
      emitirEstado(
        ESTADOS_EQUIPO.SUBIENDO_ZIP,
        0,
        'Transfiriendo archivo ZIP vía SFTP...',
        datosConexion
      );

      await subirArchivoSftp(clienteSsh, rutaZip, {
        rutaRemota: RUTA_REMOTA_ZIP,
        signal,
        alLog: (tipo, texto) => emitirLog(tipo, texto),
        alProgreso: (porcentaje) => {
          emitirEstado(
            ESTADOS_EQUIPO.SUBIENDO_ZIP,
            porcentaje,
            `Subiendo archivo ZIP (${porcentaje}%)...`,
            datosConexion
          );
        }
      });
    }

    const mensajeConfiguracion =
      modo === MODOS_EJECUCION.CREAR
        ? 'Creando usuario, extrayendo ZIP e instalando dependencias...'
        : modo === MODOS_EJECUCION.CREAR_USUARIO
          ? `Creando o actualizando usuario '${usuarioAlumno}'...`
          : `Eliminando usuario '${usuarioAlumno}' y limpiando entorno...`;

    emitirEstado(ESTADOS_EQUIPO.CONFIGURANDO, 100, mensajeConfiguracion, datosConexion);
    emitirLog('info', mensajeConfiguracion);

    const scriptRemoto =
      modo === MODOS_EJECUCION.CREAR
        ? construirScriptDespliegue({ usuarioAlumno, contrasenaAlumno, carpetaProyecto })
        : modo === MODOS_EJECUCION.CREAR_USUARIO
          ? construirScriptCrearUsuario({ usuarioAlumno, contrasenaAlumno })
          : construirScriptLimpieza({ usuarioAlumno });

    await ejecutarComandoSudo(clienteSsh, scriptRemoto, contrasenaSsh, {
      alLog: (tipo, texto) => emitirLog(tipo, texto),
      signal
    });

    const extrasFinales = {
      ...datosConexion,
      ...(modo === MODOS_EJECUCION.CREAR ? { tieneUsuario: true, examenDesplegado: true } : {}),
      ...(modo === MODOS_EJECUCION.CREAR_USUARIO ? { tieneUsuario: true } : {}),
      ...(modo === MODOS_EJECUCION.BORRAR ? { tieneUsuario: false, examenDesplegado: false } : {})
    };

    emitirEstado(ESTADOS_EQUIPO.COMPLETADO, 100, 'Proceso completado con éxito.', extrasFinales);
    emitirLog('info', 'Operación finalizada correctamente (código de salida 0).');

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
    emitirLog('error', mensajeLegible);

    const estadoConexionFinal = sesionConectada
      ? ESTADOS_CONEXION.CONECTADO
      : ESTADOS_CONEXION.SIN_CONEXION;
    const detalleConexionFinal = sesionConectada
      ? `Conectado (${latenciaMs} ms)`
      : `Sin conexión: ${mensajeLegible}`;

    emitirEstado(ESTADOS_EQUIPO.ERROR, 0, mensajeLegible, {
      conexion: estadoConexionFinal,
      latenciaMs,
      detalleConexion: detalleConexionFinal,
      ...(nombreEquipo ? { nombreEquipo } : {})
    });

    return {
      ip,
      ok: false,
      estado: ESTADOS_EQUIPO.ERROR,
      conexion: estadoConexionFinal,
      nombreEquipo,
      cancelado: error?.code === 'ABORTADO',
      error: mensajeLegible
    };
  } finally {
    if (clienteSsh) {
      try {
        clienteSsh.end();
      } catch (errorCierre) {
        console.error(`Error al cerrar la conexión SSH con ${ip}:`, errorCierre);
      }
    }
  }
};

/**
 * Se ejecuta la operación indicada sobre un listado de IPs con concurrencia controlada.
 */
const ejecutarEnAula = async (configuracion) => {
  const {
    ips = [],
    concurrencia = CONCURRENCIA_DEFECTO,
    signal = null
  } = configuracion;

  if (!Array.isArray(ips) || ips.length === 0) {
    return {
      total: 0,
      completados: 0,
      errores: 0,
      cancelados: 0,
      resultados: []
    };
  }

  const limiteConcurrencia = Math.max(
    1,
    Math.min(Number(concurrencia) || CONCURRENCIA_DEFECTO, ips.length)
  );
  const resultados = new Array(ips.length);
  let indiceActual = 0;

  const ejecutarTrabajador = async () => {
    while (indiceActual < ips.length) {
      const posicion = indiceActual;
      indiceActual += 1;
      const ip = ips[posicion];

      if (signal?.aborted) {
        const mensajeCancelacion = 'Operación cancelada antes de iniciar conexión.';
        if (typeof configuracion.alLog === 'function') {
          configuracion.alLog({
            ip,
            tipo: 'error',
            mensaje: mensajeCancelacion,
            marcaTiempo: new Date().toISOString()
          });
        }
        if (typeof configuracion.alEstado === 'function') {
          configuracion.alEstado({
            ip,
            estado: ESTADOS_EQUIPO.ERROR,
            progreso: 0,
            mensaje: mensajeCancelacion
          });
        }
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

export {
  CONCURRENCIA_DEFECTO,
  ESTADOS_CONEXION,
  ESTADOS_EQUIPO,
  MODOS_EJECUCION,
  TIMEOUT_DEFECTO_MS,
  construirScriptCrearUsuario,
  construirScriptDespliegue,
  construirScriptLimpieza,
  ejecutarEnAula,
  ejecutarEnEquipo,
  escaparShell
};
