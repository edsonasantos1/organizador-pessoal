import Dexie, { type EntityTable } from 'dexie';
import type { Attachment, ChecklistEntry, OrganizerItem, Tag } from '../types/organizer';
import type { ParsedCapture } from '../lib/parseCapture';
import { nextOccurrence } from '../lib/recurrence';
import { DEFAULT_TAGS, LEGACY_TAGS, TAG_COLORS, findTag } from '../lib/tags';

export const db = new Dexie('OrganizadorPessoal') as Dexie & {
  items: EntityTable<OrganizerItem, 'id'>;
  tags: EntityTable<Tag, 'id'>;
  meta: EntityTable<{ key: string; value: number }, 'key'>;
  attachments: EntityTable<Attachment, 'id'>;
};

db.version(1).stores({
  items: 'id, status, context, dueDate, updatedAt, deleted',
});

function makeTags(list: typeof DEFAULT_TAGS): Tag[] {
  const now = Date.now();
  return list.map((t, i) => ({ ...t, order: i, updatedAt: now, deleted: false }));
}

// v2: contextos fixos viram etiquetas editáveis; itens ganham tags[] e checklist.
db.version(2)
  .stores({
    items: 'id, status, dueDate, updatedAt, deleted, *tags',
    tags: 'id, order',
  })
  .upgrade(async (tx) => {
    // Bancos da v1 guardam o contexto pelo id antigo: convertemos usando as etiquetas antigas.
    await tx.table('tags').bulkPut(makeTags(LEGACY_TAGS));
    await tx
      .table('items')
      .toCollection()
      .modify((item: OrganizerItem & { context?: string }) => {
        item.tags = item.context && item.context !== 'inbox' ? [item.context] : [];
        delete item.context;
      });
  });

// v3: tabela de metadados (data do último backup, último aviso), lida também pelo service worker.
db.version(3).stores({ meta: 'key' });

// v4: anexos das anotações (fotos, imagens e áudios), guardados como Blob.
db.version(4).stores({ attachments: 'id, itemId, createdAt' });

db.on('populate', async (tx) => {
  await tx.table('tags').bulkAdd(makeTags(DEFAULT_TAGS));
});

// ---------- Anexos ----------

export async function addAttachment(a: Omit<Attachment, 'id' | 'createdAt'>): Promise<Attachment> {
  const att: Attachment = { ...a, id: crypto.randomUUID(), createdAt: Date.now() };
  await db.attachments.add(att);
  return att;
}

export async function deleteAttachment(id: string): Promise<void> {
  await db.attachments.delete(id);
}

// ---------- Etiquetas ----------

export async function createTag(name: string): Promise<Tag> {
  const all = await db.tags.toArray();
  const live = all.filter((t) => !t.deleted);
  const used = new Set(live.map((t) => t.color));
  const color = TAG_COLORS.find((c) => !used.has(c)) ?? TAG_COLORS[live.length % TAG_COLORS.length];
  const tag: Tag = {
    id: crypto.randomUUID(),
    name: name.trim(),
    color,
    order: all.length ? Math.max(...all.map((t) => t.order)) + 1 : 0,
    updatedAt: Date.now(),
    deleted: false,
  };
  await db.tags.add(tag);
  return tag;
}

export async function updateTag(id: string, changes: Partial<Tag>): Promise<void> {
  await db.tags.update(id, { ...changes, updatedAt: Date.now() });
}

/** Grava a nova ordem das etiquetas (posição na lista = order). */
export async function reorderTags(ids: string[]): Promise<void> {
  const now = Date.now();
  await db.transaction('rw', db.tags, async () => {
    await Promise.all(ids.map((id, i) => db.tags.update(id, { order: i, updatedAt: now })));
  });
}

/** Exclui a etiqueta e a retira de todas as notas. */
export async function deleteTag(id: string): Promise<void> {
  await db.transaction('rw', db.tags, db.items, async () => {
    await updateTag(id, { deleted: true });
    const now = Date.now();
    await db.items
      .where('tags')
      .equals(id)
      .modify((i) => {
        i.tags = i.tags.filter((t) => t !== id);
        i.updatedAt = now;
      });
  });
}

/** Converte os #termos digitados em ids, criando etiquetas novas quando não existirem. */
export async function resolveTagWords(words: string[]): Promise<string[]> {
  const ids: string[] = [];
  for (const w of words) {
    const tags = await db.tags.toArray();
    const found = findTag(w, tags) ?? (await createTag(w.replace(/[_-]+/g, ' ')));
    if (!ids.includes(found.id)) ids.push(found.id);
  }
  return ids;
}

// ---------- Notas ----------

export async function addItem(parsed: ParsedCapture, extraTagIds: string[] = []): Promise<OrganizerItem> {
  const now = Date.now();
  const tags = [...new Set([...extraTagIds, ...(await resolveTagWords(parsed.tagWords))])];
  const item: OrganizerItem = {
    id: crypto.randomUUID(),
    title: parsed.title,
    tags,
    status: 'inbox',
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

export async function saveItem(item: OrganizerItem): Promise<void> {
  await db.items.put({ ...item, updatedAt: Date.now() });
}

/**
 * Conclui o item. Se for recorrente, avança para a próxima data (e desmarca o checklist).
 * Retorna o estado anterior para permitir "Desfazer".
 */
export async function completeItem(item: OrganizerItem): Promise<OrganizerItem> {
  if (item.recurrence && item.dueDate) {
    await updateItem(item.id, {
      dueDate: nextOccurrence(item.recurrence, item.dueDate),
      checklist: item.checklist?.map((c) => ({ ...c, done: false })),
    });
  } else {
    await updateItem(item.id, { status: 'concluido', completedAt: Date.now() });
  }
  return item;
}

/** Cria uma cópia da nota (checklist desmarcado), como nova pendência. */
export async function duplicateItem(item: OrganizerItem): Promise<OrganizerItem> {
  const now = Date.now();
  const copy: OrganizerItem = {
    ...item,
    id: crypto.randomUUID(),
    title: `${item.title} (cópia)`,
    status: item.status === 'concluido' ? 'inbox' : item.status,
    checklist: item.checklist?.map((c) => ({ ...c, id: crypto.randomUUID(), done: false })),
    tags: [...item.tags],
    completedAt: undefined,
    priorityDate: undefined,
    createdAt: now,
    updatedAt: now,
    deleted: false,
  };
  await db.transaction('rw', db.items, db.attachments, async () => {
    await db.items.add(copy);
    const atts = await db.attachments.where('itemId').equals(item.id).toArray();
    await db.attachments.bulkAdd(atts.map((a) => ({ ...a, id: crypto.randomUUID(), itemId: copy.id })));
  });
  return copy;
}

export async function reopenItem(item: OrganizerItem): Promise<OrganizerItem> {
  await updateItem(item.id, { status: 'inbox', completedAt: undefined });
  return item;
}

/** Soft delete (necessário para o backup no Drive). */
export async function deleteItem(item: OrganizerItem): Promise<OrganizerItem> {
  await updateItem(item.id, { deleted: true });
  return item;
}

export async function restoreItem(previous: OrganizerItem): Promise<void> {
  await db.items.put({ ...previous, updatedAt: Date.now() });
}

export async function toggleChecklistEntry(item: OrganizerItem, entryId: string): Promise<void> {
  const checklist: ChecklistEntry[] = (item.checklist ?? []).map((c) =>
    c.id === entryId ? { ...c, done: !c.done } : c,
  );
  await updateItem(item.id, { checklist });
}

// ---------- Metadados ----------

export async function getMeta(key: string): Promise<number | undefined> {
  return (await db.meta.get(key))?.value;
}

export async function setMeta(key: string, value: number): Promise<void> {
  await db.meta.put({ key, value });
}
