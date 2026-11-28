const EXPRESION_IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
const EXPRESION_RANGO_CORTO = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\s*-\s*(\d{1,3})$/;
const EXPRESION_RANGO_COMPLETO =
  /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\s*-\s*(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
const MAXIMO_IPS_POR_RANGO = 1024;

/**
 * Se valida que un número pertenezca al rango válido de un octeto IPv4 (0-255).
 */
const esOctetoValido = (valor) => Number.isInteger(valor) && valor >= 0 && valor <= 255;

/**
 * Se convierte un bloque de cuatro octetos en un entero sin signo de 32 bits.
 */
const convertirOctetosAEntero = (octetos) =>
  (((octetos[0] << 24) | (octetos[1] << 16) | (octetos[2] << 8) | octetos[3]) >>> 0);

/**
 * Se convierte un entero sin signo de 32 bits en su representación IPv4 en texto.
 */
const convertirEnteroAIp = (numero) =>
  [(numero >>> 24) & 255, (numero >>> 16) & 255, (numero >>> 8) & 255, numero & 255].join('.');

/**
 * Se comprueba si una cadena corresponde a una dirección IPv4 válida.
 */
const esIpValida = (cadenaIp) => {
  if (typeof cadenaIp !== 'string') {
    return false;
  }

  const coincidencia = cadenaIp.trim().match(EXPRESION_IPV4);
  if (!coincidencia) {
    return false;
  }

  const octetos = coincidencia.slice(1).map((segmento) => Number(segmento));
  return octetos.every(esOctetoValido);
};

/**
 * Se expande un segmento individual que puede ser una IP única, un rango corto o un rango completo.
 */
const expandirSegmento = (segmento, conjuntoIps) => {
  const textoLimpio = segmento.trim();
  if (!textoLimpio) {
    return;
  }

  const coincidenciaCorta = textoLimpio.match(EXPRESION_RANGO_CORTO);
  if (coincidenciaCorta) {
    const octetosBase = coincidenciaCorta.slice(1, 4).map((valor) => Number(valor));
    const inicio = Number(coincidenciaCorta[4]);
    const fin = Number(coincidenciaCorta[5]);

    if (!octetosBase.every(esOctetoValido) || !esOctetoValido(inicio) || !esOctetoValido(fin)) {
      return;
    }

    if (inicio > fin) {
      return;
    }

    const prefijo = octetosBase.join('.');
    for (let actual = inicio; actual <= fin; actual += 1) {
      conjuntoIps.add(`${prefijo}.${actual}`);
    }
    return;
  }

  const coincidenciaCompleta = textoLimpio.match(EXPRESION_RANGO_COMPLETO);
  if (coincidenciaCompleta) {
    const octetosInicio = coincidenciaCompleta.slice(1, 5).map((valor) => Number(valor));
    const octetosFin = coincidenciaCompleta.slice(5, 9).map((valor) => Number(valor));

    if (!octetosInicio.every(esOctetoValido) || !octetosFin.every(esOctetoValido)) {
      return;
    }

    const numeroInicio = convertirOctetosAEntero(octetosInicio);
    const numeroFin = convertirOctetosAEntero(octetosFin);

    if (numeroInicio > numeroFin || numeroFin - numeroInicio + 1 > MAXIMO_IPS_POR_RANGO) {
      return;
    }

    for (let actual = numeroInicio; actual <= numeroFin; actual += 1) {
      conjuntoIps.add(convertirEnteroAIp(actual));
    }
    return;
  }

  if (esIpValida(textoLimpio)) {
    const octetosNormalizados = textoLimpio
      .split('.')
      .map((segmentoOcteto) => Number(segmentoOcteto))
      .join('.');
    conjuntoIps.add(octetosNormalizados);
  }
};

/**
 * Se procesa una cadena de rangos o listas de IPs y se devuelve un array limpio sin duplicados.
 */
const parsearRangoIps = (entradaRangos) => {
  if (typeof entradaRangos !== 'string' || !entradaRangos.trim()) {
    return [];
  }

  const conjuntoIps = new Set();
  const segmentos = entradaRangos.split(/[,;\n]+/);

  for (const segmento of segmentos) {
    expandirSegmento(segmento, conjuntoIps);
  }

  return Array.from(conjuntoIps);
};

export { esIpValida, parsearRangoIps };
