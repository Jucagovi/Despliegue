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

const ESTADOS_ACTIVOS = new Set([
  ESTADOS_EQUIPO.CONECTANDO,
  ESTADOS_EQUIPO.SUBIENDO_ZIP,
  ESTADOS_EQUIPO.CONFIGURANDO
]);

const ESTADO_INICIAL_EQUIPO = Object.freeze({
  estado: ESTADOS_EQUIPO.PENDIENTE,
  progreso: 0,
  mensaje: 'En espera de iniciar.',
  conexion: ESTADOS_CONEXION.DESCONOCIDA,
  latenciaMs: null,
  detalleConexion: 'Conexión sin verificar.',
  nombreEquipo: '',
  tieneUsuario: null,
  examenDesplegado: null,
  habilitadoDespliegue: true,
  logs: []
});

const METADATOS_ESTADO = Object.freeze({
  [ESTADOS_EQUIPO.PENDIENTE]: {
    etiqueta: 'Pendiente',
    clasesTarjeta: 'border-slate-800 bg-slate-900/70 hover:border-slate-700',
    clasesInsignia: 'bg-slate-800 text-slate-300 border-slate-700',
    clasesPunto: 'bg-slate-400',
    animacionPulso: false
  },
  [ESTADOS_EQUIPO.CONECTANDO]: {
    etiqueta: 'Conectando',
    clasesTarjeta: 'border-blue-500/60 bg-blue-950/35 hover:border-blue-400 animate-pulse',
    clasesInsignia: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
    clasesPunto: 'bg-blue-400',
    animacionPulso: true
  },
  [ESTADOS_EQUIPO.SUBIENDO_ZIP]: {
    etiqueta: 'Subiendo ZIP',
    clasesTarjeta: 'border-cyan-500/60 bg-cyan-950/30 hover:border-cyan-400',
    clasesInsignia: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
    clasesPunto: 'bg-cyan-400',
    animacionPulso: true
  },
  [ESTADOS_EQUIPO.CONFIGURANDO]: {
    etiqueta: 'Configurando',
    clasesTarjeta: 'border-amber-500/60 bg-amber-950/30 hover:border-amber-400',
    clasesInsignia: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    clasesPunto: 'bg-amber-400',
    animacionPulso: true
  },
  [ESTADOS_EQUIPO.COMPLETADO]: {
    etiqueta: 'Completado',
    clasesTarjeta: 'border-emerald-500/60 bg-emerald-950/30 hover:border-emerald-400',
    clasesInsignia: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    clasesPunto: 'bg-emerald-400',
    animacionPulso: false
  },
  [ESTADOS_EQUIPO.ERROR]: {
    etiqueta: 'Error',
    clasesTarjeta: 'border-rose-500/60 bg-rose-950/35 hover:border-rose-400',
    clasesInsignia: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    clasesPunto: 'bg-rose-400',
    animacionPulso: false
  }
});

export {
  ESTADOS_ACTIVOS,
  ESTADOS_CONEXION,
  ESTADOS_EQUIPO,
  ESTADO_INICIAL_EQUIPO,
  METADATOS_ESTADO
};
