import type { OrganizerItem, Tag } from '../types/organizer';
import { startOfDay, toISODate } from './dates';

const ORDER_KEY = 'organizador.painel.ordem';
export const MAX_CARDS = 7;

export interface TagStats {
  tag: Tag;
  total: number; // notas pendentes (a fazer + aguardando)
  today: number; // vencem hoje
  overdue: number; // atrasadas
}

export function loadCustomOrder(): string[] | null {
  try {
    const v = JSON.parse(localStorage.getItem(ORDER_KEY) ?? 'null');
    return Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}

export function saveCustomOrder(ids: string[] | null): void {
  if (ids) localStorage.setItem(ORDER_KEY, JSON.stringify(ids));
  else localStorage.removeItem(ORDER_KEY);
}

/**
 * Estatísticas por etiqueta e os 7 cartões do painel.
 * Sem ordem personalizada: maior número de notas primeiro.
 * Com ordem personalizada: a ordem escolhida; etiquetas novas entram depois, por quantidade.
 */
export function dashboardCards(items: OrganizerItem[], tags: Tag[], customOrder: string[] | null, now = new Date()): TagStats[] {
  const today = toISODate(startOfDay(now));
  const stats = new Map<string, TagStats>(tags.map((t) => [t.id, { tag: t, total: 0, today: 0, overdue: 0 }]));
  for (const i of items) {
    if (i.deleted || i.status === 'concluido') continue;
    for (const id of i.tags) {
      const s = stats.get(id);
      if (!s) continue;
      s.total++;
      if (i.dueDate === today) s.today++;
      else if (i.dueDate && i.dueDate < today) s.overdue++;
    }
  }
  const byCount = [...stats.values()].sort((a, b) => b.total - a.total || a.tag.order - b.tag.order);
  if (!customOrder) return byCount.slice(0, MAX_CARDS);
  const pos = new Map(customOrder.map((id, i) => [id, i]));
  const ordered = [
    ...byCount.filter((s) => pos.has(s.tag.id)).sort((a, b) => pos.get(a.tag.id)! - pos.get(b.tag.id)!),
    ...byCount.filter((s) => !pos.has(s.tag.id)),
  ];
  return ordered.slice(0, MAX_CARDS);
}
