import type { OrganizerItem, SimpleStatus } from '../types/organizer';
import { simpleStatus } from '../types/organizer';
import { addDays, startOfDay, toISODate } from './dates';
import { normalize } from './text';

export type DateFilter = 'todas' | 'atrasados' | 'hoje' | 'semana' | 'sem_data';

export const DATE_FILTER_LABELS: Record<DateFilter, string> = {
  todas: 'Qualquer data',
  atrasados: 'Atrasados',
  hoje: 'Hoje',
  semana: 'Próximos 7 dias',
  sem_data: 'Sem data',
};

export interface Filters {
  date: DateFilter;
  tags: string[]; // vazio = todas
  status: SimpleStatus | 'todos';
}

export const DEFAULT_FILTERS: Filters = { date: 'todas', tags: [], status: 'afazer' };

export function activeFilterCount(f: Filters): number {
  return (f.date !== 'todas' ? 1 : 0) + (f.tags.length ? 1 : 0) + (f.status !== 'afazer' ? 1 : 0);
}

export function matchesSearch(item: OrganizerItem, query: string): boolean {
  const q = normalize(query.trim());
  if (!q) return true;
  const hay = normalize([item.title, item.notes ?? '', ...(item.checklist ?? []).map((c) => c.text), item.waitingFor ?? ''].join(' '));
  return q.split(/\s+/).every((w) => hay.includes(w));
}

export function applyFilters(items: OrganizerItem[], f: Filters, query: string, now = new Date()): OrganizerItem[] {
  const today = toISODate(startOfDay(now));
  const in7 = toISODate(addDays(now, 7));
  return items.filter((i) => {
    if (i.deleted) return false;
    if (f.status !== 'todos' && simpleStatus(i.status) !== f.status) return false;
    if (f.tags.length && !f.tags.some((t) => i.tags.includes(t))) return false;
    switch (f.date) {
      case 'atrasados': if (!i.dueDate || i.dueDate >= today) return false; break;
      case 'hoje': if (i.dueDate !== today) return false; break;
      case 'semana': if (!i.dueDate || i.dueDate < today || i.dueDate > in7) return false; break;
      case 'sem_data': if (i.dueDate) return false; break;
    }
    return matchesSearch(i, query);
  });
}
