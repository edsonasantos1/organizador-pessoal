import Dexie, { type EntityTable } from 'dexie';
import type { OrganizerItem } from '../types/organizer';
import type { ParsedCapture } from '../lib/parseCapture';
import { nextOccurrence } from '../lib/recurrence';

export const db = new Dexie('OrganizadorPessoal') as Dexie & {
  items: EntityTable<OrganizerItem, 'id'>;
};

db.version(1).stores({
  items: 'id, status, context, dueDate, updatedAt, deleted',
});

export async function addItem(parsed: ParsedCapture): Promise<OrganizerItem> {
  const now = Date.now();
  const item: OrganizerItem = {
    id: crypto.randomUUID(),
    title: parsed.title,
    context: parsed.context ?? 'inbox',
    status: parsed.dueDate ? 'agendado' : 'inbox',
    dueDate: parsed.dueDate,
    dueTime: parsed.dueTime,
    recurrence: parsed.recurrence,
    createdAt: now,
    updatedAt: now,
    deleted: false,
  };
  await db.items.add(item);
  return item;
}

export async function updateItem(id: string, changes: Partial<OrganizerItem>): Promise<void> {
  await db.items.update(id, { ...changes, updatedAt: Date.now() });
}

/**
 * Conclui o item. Se for recorrente, avança para a próxima data em vez de concluir.
 * Retorna o estado anterior para permitir "Desfazer".
 */
export async function completeItem(item: OrganizerItem): Promise<OrganizerItem> {
  if (item.recurrence && item.dueDate) {
    await updateItem(item.id, { dueDate: nextOccurrence(item.recurrence, item.dueDate) });
  } else {
    await updateItem(item.id, { status: 'concluido' });
  }
  return item;
}

/** Soft delete (necessário para a sincronização com o Drive no passo 3). */
export async function deleteItem(item: OrganizerItem): Promise<OrganizerItem> {
  await updateItem(item.id, { deleted: true });
  return item;
}

export async function restoreItem(previous: OrganizerItem): Promise<void> {
  await db.items.put({ ...previous, updatedAt: Date.now() });
}
