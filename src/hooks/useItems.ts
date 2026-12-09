import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import type { OrganizerItem, Tag } from '../types/organizer';
import { addDays, startOfDay, toISODate } from '../lib/dates';

export function useAllItems(): OrganizerItem[] | undefined {
  return useLiveQuery(() => db.items.filter((i) => !i.deleted).toArray());
}

export function useTags(): Tag[] {
  return useLiveQuery(async () => (await db.tags.orderBy('order').toArray()).filter((t) => !t.deleted)) ?? [];
}

export interface ItemGroup {
  key: string;
  title: string;
  items: OrganizerItem[];
  showDate?: boolean;
  tone?: string;
}

const byDateTime = (a: OrganizerItem, b: OrganizerItem) =>
  `${a.dueDate ?? ''}${a.dueTime ?? '99:99'}`.localeCompare(`${b.dueDate ?? ''}${b.dueTime ?? '99:99'}`);

/** Agrupa por quando cada item precisa de atenção. Concluídos vão para um grupo próprio, mais recentes primeiro. */
export function groupItems(items: OrganizerItem[], now = new Date()): ItemGroup[] {
  const today = toISODate(startOfDay(now));
  const tomorrow = toISODate(addDays(now, 1));
  const g = {
    overdue: [] as OrganizerItem[], today: [] as OrganizerItem[], tomorrow: [] as OrganizerItem[],
    upcoming: [] as OrganizerItem[], noDate: [] as OrganizerItem[], done: [] as OrganizerItem[],
  };
  for (const item of items) {
    if (item.status === 'concluido') g.done.push(item);
    else if (!item.dueDate) g.noDate.push(item);
    else if (item.dueDate < today) g.overdue.push(item);
    else if (item.dueDate === today) g.today.push(item);
    else if (item.dueDate === tomorrow) g.tomorrow.push(item);
    else g.upcoming.push(item);
  }
  [g.overdue, g.today, g.tomorrow, g.upcoming].forEach((l) => l.sort(byDateTime));
  g.noDate.sort((a, b) => b.createdAt - a.createdAt);
  g.done.sort((a, b) => (b.completedAt ?? b.updatedAt) - (a.completedAt ?? a.updatedAt));
  return [
    { key: 'overdue', title: 'Atrasados', items: g.overdue, showDate: true, tone: 'text-rose-700 dark:text-rose-400' },
    { key: 'today', title: 'Hoje', items: g.today },
    { key: 'tomorrow', title: 'Amanhã', items: g.tomorrow },
    { key: 'upcoming', title: 'Próximos dias', items: g.upcoming, showDate: true },
    { key: 'noDate', title: 'Sem data', items: g.noDate },
    { key: 'done', title: 'Concluídos', items: g.done, showDate: true },
  ].filter((s) => s.items.length > 0);
}
