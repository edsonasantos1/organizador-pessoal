import { createTag, db } from '../db/database';
import type { ChecklistEntry, OrganizerItem, Tag } from '../types/organizer';
import { toISODate } from './dates';
import { normalize } from './text';

/** Partes do JSON exportado pelo Trello (Menu do quadro → Imprimir, exportar e compartilhar → Exportar como JSON). */
interface TrelloList {
  id: string;
  name: string;
  closed?: boolean;
}

interface TrelloCard {
  id: string;
  name: string;
  desc?: string;
  closed?: boolean;
  idList: string;
  due?: string | null;
  dueComplete?: boolean;
  attachments?: Array<{ name?: string; url?: string }>;
}

interface TrelloChecklist {
  id: string;
  idCard: string;
  name?: string;
  checkItems?: Array<{ name: string; state: 'complete' | 'incomplete'; pos?: number }>;
}

interface TrelloBoard {
  name: string;
  lists: TrelloList[];
  cards: TrelloCard[];
  checklists?: TrelloChecklist[];
}

export interface TrelloListSummary {
  id: string;
  name: string;
  /** Cartões abertos (pendências) nesta lista. */
  pending: number;
  /** Sugerida para importar (nome do quadro/lista contém o termo e não é lista de concluídos). */
  suggested: boolean;
}

export interface TrelloPreview {
  boardName: string;
  lists: TrelloListSummary[];
  board: TrelloBoard;
}

const DONE_LIST = /\b(concluid[oa]s?|feit[oa]s?|finalizad[oa]s?|done|arquivad[oa]s?)\b/;

/** Cartão é pendência: não arquivado e sem prazo marcado como concluído. */
function isPending(c: TrelloCard): boolean {
  return !c.closed && !c.dueComplete;
}

export function readTrelloBoard(text: string, focus = 'sociedade'): TrelloPreview {
  let b: TrelloBoard;
  try {
    b = JSON.parse(text) as TrelloBoard;
  } catch {
    throw new Error('Não foi possível ler este arquivo.');
  }
  if (!b || !Array.isArray(b.lists) || !Array.isArray(b.cards)) {
    throw new Error('Este arquivo não é uma exportação JSON de quadro do Trello.');
  }
  const term = normalize(focus.trim());
  const boardMatches = term !== '' && normalize(b.name ?? '').includes(term);
  const lists = b.lists
    .filter((l) => !l.closed)
    .map((l) => {
      const n = normalize(l.name);
      return {
        id: l.id,
        name: l.name,
        pending: b.cards.filter((c) => c.idList === l.id && isPending(c)).length,
        suggested: term !== '' && (boardMatches ? !DONE_LIST.test(n) : n.includes(term)),
      };
    });
  return { boardName: b.name ?? 'Quadro', lists, board: b };
}

function toChecklist(card: TrelloCard, all: TrelloChecklist[]): ChecklistEntry[] {
  return all
    .filter((cl) => cl.idCard === card.id)
    .flatMap((cl) => [...(cl.checkItems ?? [])].sort((a, b) => (a.pos ?? 0) - (b.pos ?? 0)))
    .map((ci) => ({ id: crypto.randomUUID(), text: ci.name, done: ci.state === 'complete' }));
}

function toNotes(card: TrelloCard): string | undefined {
  const parts: string[] = [];
  if (card.desc?.trim()) parts.push(card.desc.trim());
  const links = (card.attachments ?? []).filter((a) => a.url).map((a) => (a.name && a.name !== a.url ? `${a.name}: ${a.url}` : a.url!));
  if (links.length) parts.push(['Anexos do Trello:', ...links].join('\n'));
  return parts.length ? parts.join('\n\n') : undefined;
}

function dueParts(due: string | null | undefined): Pick<OrganizerItem, 'dueDate' | 'dueTime'> {
  if (!due) return {};
  const d = new Date(due);
  if (Number.isNaN(d.getTime())) return {};
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return { dueDate: toISODate(d), dueTime: time === '00:00' ? undefined : time };
}

/** Acha a etiqueta pelo nome (sem diferenciar maiúsculas/acentos) ou cria. */
async function ensureTag(name: string): Promise<Tag> {
  const tags = await db.tags.toArray();
  const found = tags.find((t) => !t.deleted && normalize(t.name.trim()) === normalize(name.trim()));
  return found ?? createTag(name);
}

export interface TrelloImportResult {
  imported: number;
  skipped: number;
  tag: Tag;
}

/** Importa as pendências das listas escolhidas como notas com a etiqueta indicada. Não duplica cartões já importados. */
export async function importTrello(preview: TrelloPreview, listIds: string[], tagName: string): Promise<TrelloImportResult> {
  const { board } = preview;
  const chosen = new Set(listIds);
  const cards = board.cards.filter((c) => chosen.has(c.idList) && isPending(c));
  const tag = await ensureTag(tagName);
  const existing = new Set((await db.items.toArray()).filter((i) => !i.deleted && i.importedFrom).map((i) => i.importedFrom));
  const now = Date.now();
  const items: OrganizerItem[] = [];
  let skipped = 0;
  cards.forEach((c, i) => {
    const source = `trello:${c.id}`;
    if (existing.has(source)) {
      skipped++;
      return;
    }
    const checklist = toChecklist(c, board.checklists ?? []);
    items.push({
      id: crypto.randomUUID(),
      title: c.name.trim() || 'Sem título',
      notes: toNotes(c),
      checklist: checklist.length ? checklist : undefined,
      tags: [tag.id],
      status: 'inbox',
      ...dueParts(c.due),
      importedFrom: source,
      createdAt: now + i,
      updatedAt: now + i,
      deleted: false,
    });
  });
  await db.items.bulkAdd(items);
  return { imported: items.length, skipped, tag };
}
