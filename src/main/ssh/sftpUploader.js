import fs from 'fs';

const RUTA_REMOTA_ZIP = '/tmp/examen_deploy.zip';

/**
 * Se crea un error tipificado para interrupciones solicitadas por el usuario.
 */
const crearErrorAbortado = () => {
  const error = new Error('Transferencia SFTP cancelada por el usuario.');
  error.code = 'ABORTADO';
  return error;
};

/**
 * Se sube un archivo ZIP local al equipo remoto mediante una sesión SSH2 activa reportando progreso.
 */
const subirArchivoSftp = async (clienteSsh, rutaLocal, opciones = {}) => {
  const {
    rutaRemota = RUTA_REMOTA_ZIP,
    alProgreso = null,
    alLog = null,
    signal = null
  } = opciones;

  if (!clienteSsh || typeof clienteSsh.sftp !== 'function') {
    throw new Error('La conexión SSH proporcionada no es válida para iniciar SFTP.');
  }

  if (typeof rutaLocal !== 'string' || !rutaLocal.trim()) {
    throw new Error('Debe especificarse una ruta local válida para el archivo ZIP.');
  }

  if (signal?.aborted) {
    throw crearErrorAbortado();
  }

  // Se comprueba la existencia y el tamaño del archivo local antes de abrir el canal SFTP.
  let estadisticasArchivo;
  try {
    estadisticasArchivo = await fs.promises.stat(rutaLocal);
  } catch (error) {
    console.error('No se pudo acceder al archivo ZIP local:', error);
    throw new Error(`No se encontró el archivo local: ${rutaLocal}`);
  }

  if (!estadisticasArchivo.isFile()) {
    throw new Error(`La ruta especificada no corresponde a un archivo válido: ${rutaLocal}`);
  }

  const tamanoTotal = estadisticasArchivo.size;

  return new Promise((resolver, rechazar) => {
    let finalizado = false;
    let canalSftp = null;
    let ultimoPorcentaje = -1;

    const limpiarRecursos = () => {
      if (signal && manejarAborto) {
        signal.removeEventListener('abort', manejarAborto);
      }
      if (canalSftp) {
        try {
          canalSftp.end();
        } catch (errorCierre) {
          console.error('Error al cerrar el canal SFTP:', errorCierre);
        }
        canalSftp = null;
      }
    };

    const terminarConError = (error) => {
      if (finalizado) {
        return;
      }
      finalizado = true;
      limpiarRecursos();
      rechazar(error);
    };

    const terminarConExito = (resultado) => {
      if (finalizado) {
        return;
      }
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
      signal.addEventListener('abort', manejarAborto, { once: true });
    }

    clienteSsh.sftp((errorSftp, sftp) => {
      if (finalizado) {
        if (sftp) {
          try {
            sftp.end();
          } catch (errorCierreTardio) {
            console.error('Error al cerrar un canal SFTP tras cancelación:', errorCierreTardio);
          }
        }
        return;
      }

      if (errorSftp) {
        console.error('Error al inicializar el subsistema SFTP:', errorSftp);
        terminarConError(new Error(`No se pudo iniciar el canal SFTP: ${errorSftp.message}`));
        return;
      }

      canalSftp = sftp;

      if (typeof alLog === 'function') {
        alLog('info', `Iniciando transferencia SFTP (${tamanoTotal} bytes) hacia ${rutaRemota}.`);
      }

      if (typeof alProgreso === 'function') {
        ultimoPorcentaje = 0;
        alProgreso(0, 0, tamanoTotal);
      }

      const opcionesTransferencia = {
        step: (totalTransferido, _tamanoBloque, total) => {
          if (finalizado) {
            return;
          }
          const referenciaTotal = total > 0 ? total : tamanoTotal;
          const porcentaje =
            referenciaTotal > 0
              ? Math.min(100, Math.round((totalTransferido / referenciaTotal) * 100))
              : 100;

          if (porcentaje !== ultimoPorcentaje) {
            ultimoPorcentaje = porcentaje;
            if (typeof alProgreso === 'function') {
              alProgreso(porcentaje, totalTransferido, referenciaTotal);
            }
          }
        }
      };

      sftp.fastPut(rutaLocal, rutaRemota, opcionesTransferencia, (errorSubida) => {
        if (errorSubida) {
          console.error('Error durante la transferencia SFTP:', errorSubida);
          terminarConError(new Error(`Error al subir el archivo ZIP por SFTP: ${errorSubida.message}`));
          return;
        }

        if (typeof alProgreso === 'function' && ultimoPorcentaje < 100) {
          alProgreso(100, tamanoTotal, tamanoTotal);
        }

        if (typeof alLog === 'function') {
          alLog('info', `Archivo transferido correctamente a ${rutaRemota}.`);
        }

        terminarConExito({
          rutaRemota,
          bytesTransferidos: tamanoTotal
        });
      });
    });
  });
};

export { RUTA_REMOTA_ZIP, subirArchivoSftp };
