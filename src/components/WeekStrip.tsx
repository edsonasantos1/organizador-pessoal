import { addDays, startOfDay, toISODate } from '../lib/dates';

interface Props {
  counts: Map<string, number>;
  onPick: (iso: string) => void;
}

const SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

/** Faixa com os próximos 7 dias e quantos itens há em cada um. Tocar rola até o dia. */
export function WeekStrip({ counts, onPick }: Props) {
  const today = startOfDay(new Date());
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));

  return (
    <div className="grid grid-cols-7 gap-1" role="list" aria-label="Próximos 7 dias">
      {days.map((d, i) => {
        const iso = toISODate(d);
        const n = counts.get(iso) ?? 0;
        return (
          <button
            key={iso}
            type="button"
            role="listitem"
            onClick={() => onPick(iso)}
            aria-label={`${i === 0 ? 'Hoje' : SHORT[d.getDay()]} ${d.getDate()}: ${n} ${n === 1 ? 'item' : 'itens'}`}
            className={`flex flex-col items-center rounded-2xl py-1.5 transition active:scale-95 ${
              i === 0
                ? 'border border-transparent bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-md shadow-sky-600/30'
                : 'border border-slate-300 bg-transparent text-slate-700 active:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:active:bg-slate-800'
            }`}
          >
            <span className={`text-[11px] uppercase ${i === 0 ? 'text-sky-100' : 'text-slate-500 dark:text-slate-400'}`}>
              {i === 0 ? 'hoje' : SHORT[d.getDay()]}
            </span>
            <span className="text-base font-semibold leading-tight">{d.getDate()}</span>
            <span className="mt-0.5 flex h-1.5 items-center gap-0.5">
              {Array.from({ length: Math.min(n, 3) }, (_, k) => (
                <span key={k} className={`h-1.5 w-1.5 rounded-full ${i === 0 ? 'bg-white' : 'bg-sky-500'}`} />
              ))}
            </span>
          </button>
        );
      })}
    </div>
  );
}
