import { CheckCircle2, CheckSquare, Filter, RotateCcw, UserCheck, Wifi } from 'lucide-react';

const OPCIONES_FILTRO = [
  {
    clave: 'soloConectados',
    etiqueta: 'Conectados',
    Icono: Wifi,
    clasesActivo: 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200'
  },
  {
    clave: 'soloConUsuario',
    etiqueta: 'Con usuario',
    Icono: UserCheck,
    clasesActivo: 'border-indigo-500/60 bg-indigo-500/20 text-indigo-200'
  },
  {
    clave: 'soloDesplegados',
    etiqueta: 'Desplegados',
    Icono: CheckCircle2,
    clasesActivo: 'border-teal-500/60 bg-teal-500/20 text-teal-200'
  },
  {
    clave: 'soloMarcadosDespliegue',
    etiqueta: 'Para desplegar',
    Icono: CheckSquare,
    clasesActivo: 'border-sky-500/60 bg-sky-500/20 text-sky-200'
  }
];

const BarraFiltrosAula = ({
  totalMostrados,
  totalEquipos,
  filtros,
  alAlternarFiltro,
  alLimpiarFiltros
}) => {
  const hayFiltrosActivos = Object.values(filtros).some(Boolean);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 pb-4">
      <div className="flex items-center gap-2 text-xs text-slate-400">
        <Filter className="w-3.5 h-3.5 text-slate-500" />
        <span>
          Mostrando <strong className="text-slate-200">{totalMostrados}</strong> de{' '}
          <strong className="text-slate-200">{totalEquipos}</strong>{' '}
          {totalEquipos === 1 ? 'equipo' : 'equipos'}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-1.5">
        {OPCIONES_FILTRO.map(({ clave, etiqueta, Icono, clasesActivo }) => {
          const activo = Boolean(filtros[clave]);
          return (
            <button
              key={clave}
              type="button"
              onClick={() => alAlternarFiltro(clave)}
              aria-pressed={activo}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                activo
                  ? clasesActivo
                  : 'border-slate-800 bg-slate-900/80 text-slate-400 hover:border-slate-700 hover:text-slate-200'
              }`}
            >
              <Icono className="w-3.5 h-3.5" />
              {etiqueta}
            </button>
          );
        })}

        {hayFiltrosActivos && (
          <button
            type="button"
            onClick={alLimpiarFiltros}
            title="Mostrar todos los equipos"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Todos
          </button>
        )}
      </div>
    </div>
  );
};

export default BarraFiltrosAula;
