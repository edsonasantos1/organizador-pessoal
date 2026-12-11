import { Check, CheckSquare, Clock, Hourglass, Repeat, Star, StickyNote } from 'lucide-react';
import { startOfDay, toISODate } from '../lib/dates';
import type { OrganizerItem, Tag } from '../types/organizer';
import { friendlyDate } from '../lib/dates';
import { recurrenceLabel } from '../lib/recurrence';
import { TagChip } from './TagChip';
import { TAG_DOT } from '../lib/tags';

interface Props {
  item: OrganizerItem;
  tagsById: Map<string, Tag>;
  showDate?: boolean;
  /** Repetição futura mostrada só como prévia. */
  virtualDate?: string;
  onToggle: (item: OrganizerItem) => void;
  onOpen: (item: OrganizerItem) => void;
}

export function ItemCard({ item, tagsById, showDate, virtualDate, onToggle, onOpen }: Props) {
  const done = item.status === 'concluido';
  const checklist = item.checklist ?? [];
  const checked = checklist.filter((c) => c.done).length;
  const today = toISODate(startOfDay(new Date()));
  const overdue = !done && !virtualDate && Boolean(item.dueDate && item.dueDate < today);
  const accent = item.tags.map((id) => tagsById.get(id)).find(Boolean);
  const priority = !done && !virtualDate && item.priorityDate && item.priorityDate >= toISODate(startOfDay(new Date()));

  return (
    <li
      className={`relative flex items-start gap-3 overflow-hidden rounded-2xl py-3 pr-3 pl-4 ${
        virtualDate
          ? 'border border-dashed border-slate-300 bg-transparent dark:border-slate-700'
          : 'bg-white shadow-[0_1px_3px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/70 dark:bg-slate-800 dark:ring-slate-700'
      }`}
    >
      {accent && !virtualDate && (
        <span className={`absolute inset-y-0 left-0 w-1 ${done ? 'bg-slate-300 dark:bg-slate-600' : TAG_DOT[accent.color]}`} aria-hidden />
      )}
      {virtualDate ? (
        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center text-purple-500" aria-label="Repetição">
          <Repeat size={16} />
        </span>
      ) : (
      <button
        type="button"
        onClick={() => onToggle(item)}
        aria-label={done ? `Reabrir: ${item.title}` : `Concluir: ${item.title}`}
        className={`group mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition active:scale-90 ${
          done
            ? 'border-emerald-500 bg-emerald-500'
            : 'border-slate-300 active:border-emerald-500 active:bg-emerald-500 dark:border-slate-500'
        }`}
      >
        <Check size={14} className={`text-white ${done ? '' : 'opacity-0 group-active:opacity-100'}`} />
      </button>
      )}
      <button type="button" onClick={() => onOpen(item)} className="min-w-0 flex-1 text-left" aria-label={`Abrir: ${item.title}`}>
        <p
          style={{ fontSize: 'calc(15px * var(--nota-fs, 1))' }}
          className={`break-words leading-snug ${
            done
              ? 'text-slate-400 line-through dark:text-slate-500'
              : virtualDate
                ? 'text-slate-500 dark:text-slate-400'
                : 'text-slate-900 dark:text-slate-100'
          }`}
        >
          {priority && <Star size={14} className="mr-1 -mt-0.5 inline fill-amber-400 text-amber-500" aria-label="Prioridade" />}
          {item.title}
        </p>
        <div
          className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-500 dark:text-slate-400"
          style={{ fontSize: 'calc(12px * var(--nota-fs, 1))' }}
        >
          {showDate && item.dueDate && <span className={overdue ? 'font-semibold text-rose-600 dark:text-rose-400' : ''}>{friendlyDate(item.dueDate)}</span>}
          {item.dueTime && (
            <span className="inline-flex items-center gap-0.5">
              <Clock size={12} /> {item.dueTime}
            </span>
          )}
          {item.recurrence && (
            <span className="inline-flex items-center gap-0.5 text-purple-700 dark:text-purple-300">
              <Repeat size={12} /> {recurrenceLabel(item.recurrence)}
            </span>
          )}
          {item.status === 'aguardando' && (
            <span className="inline-flex items-center gap-0.5 text-orange-700 dark:text-orange-300">
              <Hourglass size={12} /> {item.waitingFor ? `Aguardando ${item.waitingFor}` : 'Aguardando'}
            </span>
          )}
          {checklist.length > 0 && (
            <span className={`inline-flex items-center gap-0.5 ${checked === checklist.length ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>
              <CheckSquare size={12} /> {checked}/{checklist.length}
            </span>
          )}
          {item.notes?.trim() && <StickyNote size={12} aria-label="Tem anotações" />}
          {item.tags.map((id) => {
            const tag = tagsById.get(id);
            return tag ? <TagChip key={id} tag={tag} scaled /> : null;
          })}
        </div>
      </button>
    </li>
  );
}
