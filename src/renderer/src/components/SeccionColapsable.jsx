import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

const SeccionColapsable = ({
  titulo,
  icono,
  insignia = null,
  abiertaInicial = true,
  children
}) => {
  const [abierta, setAbierta] = useState(abiertaInicial);

  return (
    <section className="rounded-xl border border-slate-800/90 bg-slate-950/35 overflow-hidden">
      <button
        type="button"
        onClick={() => setAbierta((anterior) => !anterior)}
        aria-expanded={abierta}
        className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 bg-slate-900/70 hover:bg-slate-800/70 transition-colors cursor-pointer text-left"
      >
        <div className="flex items-center gap-2 min-w-0">
          {icono}
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300 truncate">
            {titulo}
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {insignia}
          <ChevronDown
            className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
              abierta ? 'rotate-180' : ''
            }`}
          />
        </div>
      </button>

      {abierta && <div className="p-3.5 space-y-3.5 border-t border-slate-800/80">{children}</div>}
    </section>
  );
};

export default SeccionColapsable;
