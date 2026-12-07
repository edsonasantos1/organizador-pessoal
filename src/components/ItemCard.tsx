import { Check, Clock, Repeat, Trash2 } from 'lucide-react';
import type { OrganizerItem } from '../types/organizer';
import { CONTEXT_COLORS, CONTEXT_LABELS } from '../types/organizer';
import { friendlyDate } from '../lib/dates';
import { recurrenceLabel } from '../lib/recurrence';

interface Props {
  item: OrganizerItem;
  showDate?: boolean;
  onComplete: (item: OrganizerItem) => void;
  onDelete: (item: OrganizerItem) => void;
}

export function ItemCard({ item, showDate, onComplete, onDelete }: Props) {
  return (
    <li className="flex items-start gap-3 rounded-xl bg-white px-3 py-2.5 shadow-sm ring-1 ring-slate-200">
      <button
        type="button"
        onClick={() => onComplete(item)}
        aria-label={`Concluir: ${item.title}`}
        className="group mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-slate-300 transition active:scale-90 active:border-emerald-500 active:bg-emerald-500"
      >
        <Check size={14} className="text-white opacity-0 group-active:opacity-100" />
      </button>
      <div className="min-w-0 flex-1">
        <p className="break-words text-[15px] leading-snug text-slate-900">{item.title}</p>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
          {showDate && item.dueDate && <span>{friendlyDate(item.dueDate)}</span>}
          {item.dueTime && (
            <span className="inline-flex items-center gap-0.5">
              <Clock size={12} /> {item.dueTime}
            </span>
          )}
          {item.recurrence && (
            <span className="inline-flex items-center gap-0.5 text-purple-700">
              <Repeat size={12} /> {recurrenceLabel(item.recurrence)}
            </span>
          )}
          {item.context !== 'inbox' && (
            <span className={`rounded-full px-1.5 py-px font-medium ${CONTEXT_COLORS[item.context]}`}>
              {CONTEXT_LABELS[item.context]}
            </span>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={() => onDelete(item)}
        aria-label={`Excluir: ${item.title}`}
        className="-mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-400 active:bg-slate-100 active:text-rose-600"
      >
        <Trash2 size={16} />
      </button>
    </li>
  );
}
