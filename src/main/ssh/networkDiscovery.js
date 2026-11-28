import net from 'net';
import os from 'os';

const PUERTO_SSH_DESCUBRIMIENTO = 22;
const TIMEOUT_SONDEO_MS = 650;
const CONCURRENCIA_SONDEO = 64;
const PREFIJOS_INTERFAZ_VIRTUAL = ['docker', 'br-', 'virbr', 'veth', 'tun', 'tap', 'tailscale', 'wg', 'vmnet', 'vbox'];

/**
 * Se convierte una dirección IPv4 en texto a entero sin signo de 32 bits.
 */
const ipAEntero = (ip) =>
  ip
    .split('.')
    .reduce((acumulado, octeto) => ((acumulado << 8) | (Number(octeto) & 255)) >>> 0, 0);

/**
 * Se convierte un entero sin signo de 32 bits en su dirección IPv4 en texto.
 */
const enteroAIp = (numero) =>
  [(numero >>> 24) & 255, (numero >>> 16) & 255, (numero >>> 8) & 255, numero & 255].join('.');

/**
 * Se determina si el nombre de una interfaz corresponde a una red virtual local.
 */
const esInterfazVirtual = (nombreInterfaz) => {
  const minusculas = String(nombreInterfaz || '').toLowerCase();
  return PREFIJOS_INTERFAZ_VIRTUAL.some((prefijo) => minusculas.startsWith(prefijo));
};

/**
 * Se selecciona la interfaz IPv4 activa más adecuada del equipo donde corre la aplicación.
 */
const obtenerInterfazLocalPreferida = (interfaces = os.networkInterfaces()) => {
  const candidatas = [];

  for (const [nombre, direcciones] of Object.entries(interfaces || {})) {
    if (!Array.isArray(direcciones)) {
      continue;
    }

    for (const info of direcciones) {
      const esIpv4 = info?.family === 'IPv4' || info?.family === 4;
      if (!esIpv4 || info.internal || !info.address || !info.netmask) {
        continue;
      }

      candidatas.push({
        nombre,
        ipLocal: info.address,
        mascara: info.netmask,
        virtual: esInterfazVirtual(nombre)
      });
    }
  }

  if (candidatas.length === 0) {
    return null;
  }

  // Se priorizan las interfaces físicas (Ethernet/Wi-Fi) frente a puentes virtuales.
  const fisica = candidatas.find((item) => !item.virtual);
  return fisica || candidatas[0];
};

/**
 * Se calcula la lista de direcciones IP objetivo dentro de la subred local excluyendo la IP propia.
 */
const calcularHostsSubred = (ipLocal, mascara) => {
  const enteroIp = ipAEntero(ipLocal);
  const enteroMascara = ipAEntero(mascara);
  const mascara24 = ipAEntero('255.255.255.0');

  // Si la subred es más amplia que un /24, se acota al /24 local para un escaneo ágil y seguro.
  const mascaraEfectiva = enteroMascara < mascara24 ? mascara24 : enteroMascara;
  const red = (enteroIp & mascaraEfectiva) >>> 0;
  const broadcast = (red | (~mascaraEfectiva >>> 0)) >>> 0;
  const prefijoCidr = mascaraEfectiva
    .toString(2)
    .split('')
    .filter((bit) => bit === '1').length;

  const hosts = [];
  for (let actual = red + 1; actual < broadcast; actual += 1) {
    if (actual === enteroIp) {
      continue;
    }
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
const sondearPuertoTcp = (ip, puerto, timeoutMs, signal) =>
  new Promise((resolver) => {
    if (signal?.aborted) {
      resolver(false);
      return;
    }

    const socket = new net.Socket();
    let resuelto = false;

    const finalizar = (abierto) => {
      if (resuelto) {
        return;
      }
      resuelto = true;
      if (signal && manejarAborto) {
        signal.removeEventListener('abort', manejarAborto);
      }
      socket.destroy();
      resolver(abierto);
    };

    const manejarAborto = () => finalizar(false);

    if (signal) {
      signal.addEventListener('abort', manejarAborto, { once: true });
    }

    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finalizar(true));
    socket.once('timeout', () => finalizar(false));
    socket.once('error', () => finalizar(false));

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
const formatearIpsARango = (ips) => {
  if (!Array.isArray(ips) || ips.length === 0) {
    return '';
  }

  const ordenadas = Array.from(new Set(ips)).sort((a, b) => ipAEntero(a) - ipAEntero(b));
  const grupos = [];

  let inicioGrupo = ordenadas[0];
  let finGrupo = ordenadas[0];

  const agregarGrupo = (inicio, fin) => {
    if (inicio === fin) {
      grupos.push(inicio);
      return;
    }
    const octetosInicio = inicio.split('.');
    const octetosFin = fin.split('.');
    const mismoPrefijo =
      octetosInicio[0] === octetosFin[0] &&
      octetosInicio[1] === octetosFin[1] &&
      octetosInicio[2] === octetosFin[2];

    if (mismoPrefijo) {
      grupos.push(`${inicio}-${octetosFin[3]}`);
    } else {
      grupos.push(`${inicio}-${fin}`);
    }
  };

  for (let i = 1; i < ordenadas.length; i += 1) {
    const actual = ordenadas[i];
    const esConsecutiva = ipAEntero(actual) === ipAEntero(finGrupo) + 1;
    const mismoPrefijo =
      actual.split('.').slice(0, 3).join('.') === finGrupo.split('.').slice(0, 3).join('.');

    if (esConsecutiva && mismoPrefijo) {
      finGrupo = actual;
    } else {
      agregarGrupo(inicioGrupo, finGrupo);
      inicioGrupo = actual;
      finGrupo = actual;
    }
  }

  agregarGrupo(inicioGrupo, finGrupo);
  return grupos.join(', ');
};

/**
 * Se descubren los equipos con SSH activo dentro de la red local del equipo donde corre la aplicación.
 */
const descubrirEquiposRed = async (opciones = {}) => {
  const {
    puerto = PUERTO_SSH_DESCUBRIMIENTO,
    timeoutMs = TIMEOUT_SONDEO_MS,
    concurrencia = CONCURRENCIA_SONDEO,
    hostsPersonalizados = null,
    signal = null
  } = opciones;

  let ipLocal = '127.0.0.1';
  let interfaz = 'local';
  let subred = 'personalizada';
  let hosts = hostsPersonalizados;

  if (!Array.isArray(hosts)) {
    const infoInterfaz = obtenerInterfazLocalPreferida();
    if (!infoInterfaz) {
      throw new Error('No se encontró ninguna interfaz de red IPv4 activa en este equipo.');
    }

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
      const responde = await sondearPuertoTcp(ip, puerto, timeoutMs, signal);
      if (responde) {
        encontradas.push(ip);
      }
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

export {
  calcularHostsSubred,
  descubrirEquiposRed,
  formatearIpsARango,
  obtenerInterfazLocalPreferida
};
