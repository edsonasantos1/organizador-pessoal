import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import type { OrganizerItem, Tag } from '../types/organizer';
import { addDays, startOfDay, toISODate } from '../lib/dates';
import { nextOccurrence } from '../lib/recurrence';
import { sortTags, useTagOrderMode } from '../lib/tagOrder';

export function useAllItems(): OrganizerItem[] | undefined {
  return useLiveQuery(() => db.items.filter((i) => !i.deleted).toArray());
}

export function useTags(): Tag[] {
  const mode = useTagOrderMode();
  const tags = useLiveQuery(async () => (await db.tags.orderBy('order').toArray()).filter((t) => !t.deleted));
  return useMemo(() => sortTags(tags ?? [], mode), [tags, mode]);
}

/** Um item na lista. `virtualDate` marca uma repetição futura (prévia, não é um item próprio). */
export interface Entry {
  item: OrganizerItem;
  virtualDate?: string;
}

export interface ItemGroup {
  key: string;
  title: string;
  entries: Entry[];
  /** Data do grupo, quando ele representa um dia da semana. */
  date?: string;
  showDate?: boolean;
  tone?: string;
  icon?: 'star';
}

const WEEKDAY_TITLE = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export function dayTitle(d: Date, offset: number): string {
  if (offset === 0) return 'Hoje';
  if (offset === 1) return 'Amanhã';
  return `${WEEKDAY_TITLE[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

const time = (e: Entry) => e.item.dueTime ?? '99:99';
const byDateTime = (a: Entry, b: Entry) =>
  `${a.virtualDate ?? a.item.dueDate ?? ''}${time(a)}`.localeCompare(`${b.virtualDate ?? b.item.dueDate ?? ''}${time(b)}`);

interface Options {
  now?: Date;
  /** Mostrar repetições futuras dentro dos próximos 7 dias. */
  projectRecurring?: boolean;
  /** Separar as prioridades do dia num grupo próprio no topo. */
  showPriorities?: boolean;
}

/**
 * "Minha Semana": prioridades do dia, atrasados, um grupo para cada um dos próximos 7 dias,
 * mais adiante, sem data e concluídos.
 */
export function groupItems(items: OrganizerItem[], opts: Options = {}): ItemGroup[] {
  const now = opts.now ?? new Date();
  const todayDate = startOfDay(now);
  const today = toISODate(todayDate);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(todayDate, i);
    return { iso: toISODate(d), date: d, offset: i, entries: [] as Entry[] };
  });
  const lastDay = days[6].iso;
  const byDay = new Map(days.map((d) => [d.iso, d]));

  const priorities: Entry[] = [];
  const overdue: Entry[] = [];
  const later: Entry[] = [];
  const noDate: Entry[] = [];
  const done: Entry[] = [];

  for (const item of items) {
    if (item.status === 'concluido') {
      done.push({ item });
      continue;
    }
    if (opts.showPriorities && item.priorityDate === today) {
      priorities.push({ item });
    } else if (!item.dueDate) noDate.push({ item });
    else if (item.dueDate < today) overdue.push({ item });
    else if (item.dueDate <= lastDay) byDay.get(item.dueDate)!.entries.push({ item });
    else later.push({ item });

    // Próximas ocorrências da repetição dentro da semana (só para visualizar).
    if (opts.projectRecurring && item.recurrence && item.dueDate) {
      let next = nextOccurrence(item.recurrence, item.dueDate < today ? today : item.dueDate);
      while (next <= lastDay) {
        if (next >= today) byDay.get(next)?.entries.push({ item, virtualDate: next });
        next = nextOccurrence(item.recurrence, next);
      }
    }
  }

  [overdue, later, ...days.map((d) => d.entries)].forEach((l) => l.sort(byDateTime));
  priorities.sort(byDateTime);
  noDate.sort((a, b) => b.item.createdAt - a.item.createdAt);
  done.sort((a, b) => (b.item.completedAt ?? b.item.updatedAt) - (a.item.completedAt ?? a.item.updatedAt));

  const groups: ItemGroup[] = [
    { key: 'priorities', title: 'Prioridades de hoje', entries: priorities, icon: 'star', tone: 'text-amber-700 dark:text-amber-400' },
    { key: 'overdue', title: 'Atrasados', entries: overdue, showDate: true, tone: 'text-rose-700 dark:text-rose-400' },
    ...days.map((d) => ({ key: d.iso, title: dayTitle(d.date, d.offset), entries: d.entries, date: d.iso })),
    { key: 'later', title: 'Mais adiante', entries: later, showDate: true },
    { key: 'noDate', title: 'Sem data', entries: noDate },
    { key: 'done', title: 'Concluídos', entries: done, showDate: true },
  ];
  return groups.filter((g) => g.entries.length > 0);
}

/** Quantos itens (reais ou repetições) caem em cada um dos próximos 7 dias. */
export function weekCounts(groups: ItemGroup[]): Map<string, number> {
  return new Map(groups.filter((g) => g.date).map((g) => [g.date!, g.entries.length]));
}
