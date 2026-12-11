import { AlertTriangle, CalendarCheck, Star } from 'lucide-react';

interface Props {
  today: number;
  overdue: number;
  priorities: number;
  onToday: () => void;
  onOverdue: () => void;
  onPriorities: () => void;
}

/** Resumo do dia no topo do painel: o que precisa de atenção primeiro. */
export function TodaySummary({ today, overdue, priorities, onToday, onOverdue, onPriorities }: Props) {
  const stat = 'flex min-w-0 flex-1 items-center gap-2 rounded-xl px-2.5 py-2 text-left transition active:scale-[0.97]';
  return (
    <div className="mx-3 mt-3 flex shrink-0 gap-2">
      <button type="button" onClick={onToday} className={`${stat} bg-white shadow-sm ring-1 ring-slate-200/70 dark:bg-slate-800 dark:ring-slate-700`}>
        <CalendarCheck size={18} className="shrink-0 text-sky-600 dark:text-sky-400" />
        <span className="min-w-0">
          <span className="block text-lg leading-none font-bold text-slate-900 dark:text-white">{today}</span>
          <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">para hoje</span>
        </span>
      </button>
      <button
        type="button"
        onClick={onOverdue}
        className={`${stat} ${
          overdue > 0
            ? 'bg-rose-50 ring-1 ring-rose-200 dark:bg-rose-950/60 dark:ring-rose-900'
            : 'bg-white shadow-sm ring-1 ring-slate-200/70 dark:bg-slate-800 dark:ring-slate-700'
        }`}
      >
        <AlertTriangle size={18} className={`shrink-0 ${overdue > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'}`} />
        <span className="min-w-0">
          <span className={`block text-lg leading-none font-bold ${overdue > 0 ? 'text-rose-700 dark:text-rose-300' : 'text-slate-900 dark:text-white'}`}>
            {overdue}
          </span>
          <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">{overdue === 1 ? 'atrasada' : 'atrasadas'}</span>
        </span>
      </button>
      <button type="button" onClick={onPriorities} className={`${stat} bg-white shadow-sm ring-1 ring-slate-200/70 dark:bg-slate-800 dark:ring-slate-700`}>
        <Star size={18} className={`shrink-0 ${priorities > 0 ? 'fill-amber-400 text-amber-500' : 'text-slate-400'}`} />
        <span className="min-w-0">
          <span className="block text-lg leading-none font-bold text-slate-900 dark:text-white">{priorities}</span>
          <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">{priorities === 1 ? 'prioridade' : 'prioridades'}</span>
        </span>
      </button>
    </div>
  );
}
