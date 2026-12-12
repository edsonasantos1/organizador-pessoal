import type { OrganizerItem, Tag } from '../types/organizer';
import { startOfDay, toISODate } from './dates';

const ORDER_KEY = 'organizador.painel.ordem';
export const MAX_CARDS = 9;

export interface TagStats {
  tag: Tag;
  total: number; // notas pendentes (a fazer + aguardando)
  today: number; // vencem hoje
  overdue: number; // atrasadas
}

/** Ordem antiga do painel (lista de ids), de versões anteriores; migrada para a ordem das etiquetas. */
export function readLegacyPanelOrder(): string[] | null {
  try {
    const v = JSON.parse(localStorage.getItem(ORDER_KEY) ?? 'null');
    return Array.isArray(v) ? v.map(String) : null;
  } catch {
    return null;
  }
}

/** O painel segue a "Minha ordem" das etiquetas (true) ou a ordem automática por quantidade (false). */
export function loadCustomOrder(): boolean {
  const raw = localStorage.getItem(ORDER_KEY);
  return raw !== null && raw !== 'null';
}

export function saveCustomOrder(on: boolean): void {
  if (on) localStorage.setItem(ORDER_KEY, '1');
  else localStorage.removeItem(ORDER_KEY);
}

/**
 * Estatísticas por etiqueta e os 9 cartões do painel.
 * Automático: maior número de notas primeiro.
 * Minha ordem: as 9 primeiras etiquetas da lista "Minha ordem" (Ajustes), tenham ou não notas.
 */
export function dashboardCards(items: OrganizerItem[], tags: Tag[], custom: boolean, now = new Date()): TagStats[] {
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
  if (!custom) return byCount.slice(0, MAX_CARDS);
  return [...byCount].sort((a, b) => a.tag.order - b.tag.order).slice(0, MAX_CARDS);
}
