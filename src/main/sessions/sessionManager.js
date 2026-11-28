import fs from 'fs';
import path from 'path';

const VERSION_ESQUEMA_SESION = 1;
const NOMBRE_CARPETA_SESIONES = 'sesiones';
const EXTENSION_SESION = '.json';
const PERMISOS_ARCHIVO_SESION = 0o600;

/**
 * Se normaliza el nombre de sesión para generar un nombre de archivo seguro sin caracteres conflictivos.
 */
const normalizarNombreArchivo = (nombreSesion) => {
  const limpio = String(nombreSesion || '')
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^\.+|\.+$/g, '');

  return limpio || 'sesion_examen';
};

/**
 * Se construye un objeto de sesión depurado excluyendo contraseñas SSH y archivos de proyecto.
 */
const construirObjetoSesion = (datos = {}) => {
  const usuarioAlumno = typeof datos.usuarioAlumno === 'string' ? datos.usuarioAlumno.trim() : '';
  const carpetaProyecto =
    typeof datos.carpetaProyecto === 'string' ? datos.carpetaProyecto.trim() : '';
  const nombreBase =
    typeof datos.nombreSesion === 'string' && datos.nombreSesion.trim()
      ? datos.nombreSesion.trim()
      : usuarioAlumno || carpetaProyecto || 'sesion_examen';

  return {
    version: VERSION_ESQUEMA_SESION,
    nombreSesion: nombreBase,
    fechaGuardado: new Date().toISOString(),
    rangoIps: typeof datos.rangoIps === 'string' ? datos.rangoIps.trim() : '',
    usuarioSsh: typeof datos.usuarioSsh === 'string' ? datos.usuarioSsh.trim() : 'mantenimiento',
    timeoutMs: Math.max(1000, Number(datos.timeoutMs) || 5000),
    usuarioAlumno,
    contrasenaAlumno: typeof datos.contrasenaAlumno === 'string' ? datos.contrasenaAlumno : '',
    carpetaProyecto
  };
};

/**
 * Se valida y normaliza un objeto de sesión leído desde disco.
 */
const validarSesionCargada = (contenidoCrudo) => {
  if (!contenidoCrudo || typeof contenidoCrudo !== 'object' || Array.isArray(contenidoCrudo)) {
    throw new Error('El fichero de sesión no tiene un formato JSON válido.');
  }

  const sesionNormalizada = construirObjetoSesion(contenidoCrudo);
  if (typeof contenidoCrudo.fechaGuardado === 'string' && contenidoCrudo.fechaGuardado.trim()) {
    sesionNormalizada.fechaGuardado = contenidoCrudo.fechaGuardado;
  }

  return sesionNormalizada;
};

/**
 * Se garantiza la existencia del directorio local donde se almacenan las sesiones guardadas.
 */
const obtenerDirectorioSesiones = async (rutaBaseUsuario) => {
  const directorio = path.join(rutaBaseUsuario, NOMBRE_CARPETA_SESIONES);
  await fs.promises.mkdir(directorio, { recursive: true });
  return directorio;
};

/**
 * Se listan todas las sesiones de despliegue almacenadas en el directorio de la aplicación.
 */
const listarSesiones = async (rutaBaseUsuario) => {
  const directorio = await obtenerDirectorioSesiones(rutaBaseUsuario);
  const entradas = await fs.promises.readdir(directorio, { withFileTypes: true });
  const sesiones = [];

  for (const entrada of entradas) {
    if (!entrada.isFile() || !entrada.name.endsWith(EXTENSION_SESION)) {
      continue;
    }

    const rutaArchivo = path.join(directorio, entrada.name);
    try {
      const texto = await fs.promises.readFile(rutaArchivo, 'utf8');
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
const guardarSesion = async (rutaBaseUsuario, datosSesion) => {
  const directorio = await obtenerDirectorioSesiones(rutaBaseUsuario);
  const sesion = construirObjetoSesion(datosSesion);
  const idArchivo = `${normalizarNombreArchivo(sesion.nombreSesion)}${EXTENSION_SESION}`;
  const rutaArchivo = path.join(directorio, idArchivo);

  await fs.promises.writeFile(rutaArchivo, `${JSON.stringify(sesion, null, 2)}\n`, {
    encoding: 'utf8',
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
const eliminarSesion = async (rutaBaseUsuario, idArchivo) => {
  const nombreSeguro = path.basename(String(idArchivo || ''));
  if (!nombreSeguro || !nombreSeguro.endsWith(EXTENSION_SESION)) {
    throw new Error('Identificador de fichero de sesión no válido.');
  }

  const directorio = await obtenerDirectorioSesiones(rutaBaseUsuario);
  const rutaArchivo = path.join(directorio, nombreSeguro);
  await fs.promises.unlink(rutaArchivo);
  return { idArchivo: nombreSeguro };
};

/**
 * Se exporta la configuración de una sesión a una ruta elegida por el usuario.
 */
const guardarSesionEnRuta = async (rutaDestino, datosSesion) => {
  const sesion = construirObjetoSesion(datosSesion);
  await fs.promises.writeFile(rutaDestino, `${JSON.stringify(sesion, null, 2)}\n`, {
    encoding: 'utf8',
    mode: PERMISOS_ARCHIVO_SESION
  });

  return {
    ...sesion,
    idArchivo: path.basename(rutaDestino),
    rutaArchivo: rutaDestino
  };
};

/**
 * Se carga y valida un fichero JSON de sesión desde una ruta elegida por el usuario.
 */
const cargarSesionDesdeRuta = async (rutaOrigen) => {
  const texto = await fs.promises.readFile(rutaOrigen, 'utf8');
  const contenido = JSON.parse(texto);
  const sesion = validarSesionCargada(contenido);

  return {
    ...sesion,
    idArchivo: path.basename(rutaOrigen),
    rutaArchivo: rutaOrigen
  };
};

export {
  cargarSesionDesdeRuta,
  construirObjetoSesion,
  eliminarSesion,
  guardarSesion,
  guardarSesionEnRuta,
  listarSesiones,
  normalizarNombreArchivo
};
