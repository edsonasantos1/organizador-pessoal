import { useRef, useState } from 'react';
import { Check, Plus, Trash2, X } from 'lucide-react';
import type { ChecklistEntry, OrganizerItem, Recurrence, SimpleStatus, Tag } from '../types/organizer';
import { SIMPLE_STATUS_LABELS, simpleStatus } from '../types/organizer';
import { createTag, deleteItem, saveItem } from '../db/database';
import { fromISODate, toISODate } from '../lib/dates';
import { Sheet } from './Sheet';
import { TagChip } from './TagChip';

interface Props {
  item: OrganizerItem;
  tags: Tag[];
  onClose: () => void;
  onDeleted: (previous: OrganizerItem) => void;
}

type RepeatKind = 'none' | Recurrence['kind'];

const label = 'mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400';
const input =
  'w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:ring-sky-900';

function statusToItem(s: SimpleStatus): OrganizerItem['status'] {
  return s === 'afazer' ? 'inbox' : s;
}

/** Tela de edição de uma nota. Salva sozinha ao fechar. */
export function ItemEditor({ item, tags, onClose, onDeleted }: Props) {
  const [draft, setDraft] = useState<OrganizerItem>(() => ({ ...item, checklist: item.checklist ?? [], tags: [...item.tags] }));
  const [newEntry, setNewEntry] = useState('');
  const [newTag, setNewTag] = useState<string | null>(null);
  const deleted = useRef(false);
  const newEntryRef = useRef<HTMLInputElement>(null);

  const set = (changes: Partial<OrganizerItem>) => setDraft((d) => ({ ...d, ...changes }));
  const checklist = draft.checklist ?? [];
  const setChecklist = (c: ChecklistEntry[]) => set({ checklist: c });

  async function close() {
    if (!deleted.current) {
      const title = draft.title.trim();
      const pending = newEntry.trim();
      const final: OrganizerItem = {
        ...draft,
        title: title || item.title,
        notes: draft.notes?.trim() ? draft.notes : undefined,
        waitingFor: draft.status === 'aguardando' && draft.waitingFor?.trim() ? draft.waitingFor.trim() : undefined,
        checklist: [
          ...checklist.filter((c) => c.text.trim()),
          ...(pending ? [{ id: crypto.randomUUID(), text: pending, done: false }] : []),
        ],
      };
      if (JSON.stringify(final) !== JSON.stringify({ ...item, checklist: item.checklist ?? [] })) await saveItem(final);
    }
    onClose();
  }

  async function remove() {
    deleted.current = true;
    const prev = await deleteItem(item);
    onDeleted(prev);
    onClose();
  }

  function setStatus(s: SimpleStatus) {
    set({ status: statusToItem(s), completedAt: s === 'concluido' ? Date.now() : undefined });
  }

  function setRepeat(kind: RepeatKind) {
    if (kind === 'none') return set({ recurrence: undefined });
    const dueDate = draft.dueDate ?? toISODate(new Date());
    const d = fromISODate(dueDate);
    const recurrence: Recurrence =
      kind === 'daily' ? { kind } : kind === 'weekly' ? { kind, weekday: d.getDay() } : { kind, day: d.getDate() };
    set({ recurrence, dueDate });
  }

  function setDate(value: string) {
    if (!value) return set({ dueDate: undefined, dueTime: undefined, recurrence: undefined });
    const d = fromISODate(value);
    const r = draft.recurrence;
    // Mantém a recorrência coerente com a nova data.
    const recurrence: Recurrence | undefined =
      r?.kind === 'weekly' ? { kind: 'weekly', weekday: d.getDay() } : r?.kind === 'monthly' ? { kind: 'monthly', day: d.getDate() } : r;
    set({ dueDate: value, recurrence });
  }

  function addEntry() {
    const text = newEntry.trim();
    if (!text) return;
    setChecklist([...checklist, { id: crypto.randomUUID(), text, done: false }]);
    setNewEntry('');
    newEntryRef.current?.focus();
  }

  function toggleTag(id: string) {
    set({ tags: draft.tags.includes(id) ? draft.tags.filter((t) => t !== id) : [...draft.tags, id] });
  }

  async function addTag() {
    const name = newTag?.trim();
    setNewTag(null);
    if (!name) return;
    const existing = tags.find((t) => t.name.toLowerCase() === name.toLowerCase());
    const tag = existing ?? (await createTag(name));
    if (!draft.tags.includes(tag.id)) set({ tags: [...draft.tags, tag.id] });
  }

  const status = simpleStatus(draft.status);

  return (
    <Sheet
      title="Editar nota"
      full
      onClose={() => void close()}
      footer={
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => void remove()}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-medium text-rose-600 active:bg-rose-50 dark:text-rose-400 dark:active:bg-rose-950"
          >
            <Trash2 size={18} /> Excluir
          </button>
          <button
            type="button"
            onClick={() => void close()}
            className="rounded-xl bg-sky-600 px-6 py-2.5 text-sm font-semibold text-white active:bg-sky-700"
          >
            Pronto
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        <textarea
          value={draft.title}
          onChange={(e) => set({ title: e.target.value })}
          rows={2}
          aria-label="Título"
          className="w-full resize-none border-0 bg-transparent p-0 text-lg font-semibold text-slate-900 focus:outline-none focus:ring-0 dark:text-slate-100"
        />

        <section>
          <span className={label}>Status</span>
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {(['afazer', 'aguardando', 'concluido'] as SimpleStatus[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatus(s)}
                aria-pressed={status === s}
                className={`rounded-lg py-2 text-sm font-medium transition ${
                  status === s
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-600 dark:text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {SIMPLE_STATUS_LABELS[s]}
              </button>
            ))}
          </div>
          {status === 'aguardando' && (
            <input
              value={draft.waitingFor ?? ''}
              onChange={(e) => set({ waitingFor: e.target.value })}
              placeholder="De quem ou do quê?"
              className={`${input} mt-2`}
            />
          )}
        </section>

        <section className="grid grid-cols-2 gap-3">
          <label>
            <span className={label}>Data</span>
            <input type="date" value={draft.dueDate ?? ''} onChange={(e) => setDate(e.target.value)} className={input} />
          </label>
          <label>
            <span className={label}>Hora</span>
            <input
              type="time"
              value={draft.dueTime ?? ''}
              onChange={(e) => set({ dueTime: e.target.value || undefined, dueDate: draft.dueDate ?? (e.target.value ? toISODate(new Date()) : undefined) })}
              className={input}
            />
          </label>
          <label className="col-span-2">
            <span className={label}>Repetir</span>
            <select value={draft.recurrence?.kind ?? 'none'} onChange={(e) => setRepeat(e.target.value as RepeatKind)} className={input}>
              <option value="none">Não repete</option>
              <option value="daily">Todo dia</option>
              <option value="weekly">Toda semana</option>
              <option value="monthly">Todo mês</option>
            </select>
          </label>
        </section>

        <section>
          <span className={label}>Checklist</span>
          <ul className="space-y-1">
            {checklist.map((c) => (
              <li key={c.id} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setChecklist(checklist.map((x) => (x.id === c.id ? { ...x, done: !x.done } : x)))}
                  aria-label={c.done ? 'Desmarcar' : 'Marcar como feito'}
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 ${
                    c.done ? 'border-emerald-500 bg-emerald-500' : 'border-slate-300 dark:border-slate-500'
                  }`}
                >
                  {c.done && <Check size={14} className="text-white" />}
                </button>
                <input
                  value={c.text}
                  onChange={(e) => setChecklist(checklist.map((x) => (x.id === c.id ? { ...x, text: e.target.value } : x)))}
                  aria-label="Ação do checklist"
                  className={`min-w-0 flex-1 border-0 border-b border-transparent bg-transparent px-1 py-1.5 text-[15px] focus:border-sky-500 focus:outline-none ${
                    c.done ? 'text-slate-400 line-through' : 'text-slate-900 dark:text-slate-100'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setChecklist(checklist.filter((x) => x.id !== c.id))}
                  aria-label="Remover ação"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 active:bg-slate-100 dark:active:bg-slate-800"
                >
                  <X size={16} />
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-1 flex items-center gap-2">
            <Plus size={18} className="ml-0.5 shrink-0 text-slate-400" />
            <input
              ref={newEntryRef}
              value={newEntry}
              onChange={(e) => setNewEntry(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addEntry();
                }
              }}
              enterKeyHint="next"
              placeholder="Adicionar ação"
              className="min-w-0 flex-1 border-0 border-b border-slate-200 bg-transparent px-1 py-1.5 text-[15px] text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:text-slate-100"
            />
          </div>
        </section>

        <section>
          <span className={label}>Etiquetas</span>
          <div className="flex flex-wrap gap-2">
            {tags.map((t) => (
              <TagChip key={t.id} tag={t} size="md" selected={draft.tags.includes(t.id)} onClick={() => toggleTag(t.id)} />
            ))}
            {newTag === null ? (
              <button
                type="button"
                onClick={() => setNewTag('')}
                className="inline-flex items-center gap-1 rounded-full border border-dashed border-slate-400 px-3 py-1.5 text-sm text-slate-600 dark:text-slate-300"
              >
                <Plus size={14} /> Nova
              </button>
            ) : (
              <input
                autoFocus
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                onBlur={() => void addTag()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void addTag();
                  }
                }}
                placeholder="Nome da etiqueta"
                className="w-40 rounded-full border border-sky-500 bg-transparent px-3 py-1.5 text-sm text-slate-900 focus:outline-none dark:text-slate-100"
              />
            )}
          </div>
        </section>

        <section>
          <span className={label}>Anotações</span>
          <textarea
            value={draft.notes ?? ''}
            onChange={(e) => set({ notes: e.target.value })}
            rows={5}
            placeholder="Detalhes, telefones, links…"
            className={`${input} resize-y`}
          />
        </section>
      </div>
    </Sheet>
  );
}
