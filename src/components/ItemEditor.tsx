import { useLayoutEffect, useRef, useState, type TextareaHTMLAttributes } from 'react';
import { Check, ChevronRight, Copy, CopyPlus, Image as ImageIcon, Mic, Plus, Trash2, X } from 'lucide-react';
import type { ChecklistEntry, IntervalUnit, OrganizerItem, Recurrence, SimpleStatus, Tag } from '../types/organizer';
import { SIMPLE_STATUS_LABELS, simpleStatus } from '../types/organizer';
import { createTag, deleteItem, duplicateItem, saveItem } from '../db/database';
import { friendlyDate } from '../lib/dates';
import { recurrenceLabel, unitName } from '../lib/recurrence';
import { fromISODate, toISODate } from '../lib/dates';
import { Sheet } from './Sheet';
import { TagChip } from './TagChip';
import { NotesEditor } from './NotesEditor';
import { useAttachments } from '../hooks/useAttachments';

interface Props {
  item: OrganizerItem;
  tags: Tag[];
  onClose: () => void;
  onDeleted: (previous: OrganizerItem) => void;
  onDuplicated: (copy: OrganizerItem) => void;
  onMessage: (m: string) => void;
}

type RepeatKind = 'none' | Recurrence['kind'];

/** Campo de texto que cresce com o conteúdo, para mostrar o texto inteiro em várias linhas. */
function AutoTextarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [props.value]);
  return <textarea {...props} rows={1} ref={ref} />;
}

const NEW_ENTRY_ID = 'nova-acao-checklist';
const UNITS: IntervalUnit[] = ['day', 'week', 'month', 'year'];

const label = 'mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400';
const input =
  'w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:ring-sky-900';

function statusToItem(s: SimpleStatus): OrganizerItem['status'] {
  return s === 'afazer' ? 'inbox' : s;
}

/** Tela de edição de uma nota. Salva sozinha ao fechar. */
export function ItemEditor({ item, tags, onClose, onDeleted, onDuplicated, onMessage }: Props) {
  const [draft, setDraft] = useState<OrganizerItem>(() => ({ ...item, checklist: item.checklist ?? [], tags: [...item.tags] }));
  const [newEntry, setNewEntry] = useState('');
  const [newTag, setNewTag] = useState<string | null>(null);
  const deleted = useRef(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const attachments = useAttachments(item.id);
  const imageCount = attachments.filter((a) => a.kind === 'image').length;
  const audioCount = attachments.length - imageCount;

  const set = (changes: Partial<OrganizerItem>) => setDraft((d) => ({ ...d, ...changes }));
  const checklist = draft.checklist ?? [];
  const setChecklist = (c: ChecklistEntry[]) => set({ checklist: c });

  function buildFinal(): OrganizerItem {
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
      return final;
  }

  async function persist(): Promise<OrganizerItem> {
    const final = buildFinal();
    if (JSON.stringify(final) !== JSON.stringify({ ...item, checklist: item.checklist ?? [] })) await saveItem(final);
    return final;
  }

  async function close() {
    if (!deleted.current) await persist();
    onClose();
  }

  async function duplicate() {
    const saved = await persist();
    const copy = await duplicateItem(saved);
    onDuplicated(copy);
  }

  /** Copia a nota como texto (para colar no WhatsApp, e-mail etc.). */
  async function copyText() {
    const f = buildFinal();
    const lines = [f.title];
    const when = [f.dueDate && friendlyDate(f.dueDate), f.dueTime, f.recurrence && recurrenceLabel(f.recurrence)].filter(Boolean).join(' · ');
    if (when) lines.push(when);
    if (f.checklist?.length) lines.push('', ...f.checklist.map((c) => `${c.done ? '☑' : '☐'} ${c.text}`));
    if (f.notes?.trim()) lines.push('', f.notes.trim());
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      onMessage('Nota copiada.');
    } catch {
      onMessage('Não foi possível copiar.');
    }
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
      kind === 'daily'
        ? { kind }
        : kind === 'weekly'
          ? { kind, weekday: d.getDay() }
          : kind === 'monthly'
            ? { kind, day: d.getDate() }
            : { kind, every: 2, unit: 'week' };
    set({ recurrence, dueDate });
  }

  /** "A cada [x] [dias/semanas/meses/anos]" */
  function setEvery(every: number, unit: IntervalUnit) {
    const dueDate = draft.dueDate ?? toISODate(new Date());
    const anchorDay = unit === 'month' || unit === 'year' ? fromISODate(dueDate).getDate() : undefined;
    set({ recurrence: { kind: 'interval', every, unit, ...(anchorDay ? { anchorDay } : {}) }, dueDate });
  }

  function setDate(value: string) {
    if (!value) return set({ dueDate: undefined, dueTime: undefined, recurrence: undefined });
    const d = fromISODate(value);
    const r = draft.recurrence;
    // Mantém a recorrência coerente com a nova data.
    const recurrence: Recurrence | undefined =
      r?.kind === 'weekly'
        ? { kind: 'weekly', weekday: d.getDay() }
        : r?.kind === 'monthly'
          ? { kind: 'monthly', day: d.getDate() }
          : r?.kind === 'interval' && r.anchorDay
            ? { ...r, anchorDay: d.getDate() }
            : r;
    set({ dueDate: value, recurrence });
  }

  function addEntry() {
    const text = newEntry.trim();
    if (!text) return;
    setChecklist([...checklist, { id: crypto.randomUUID(), text, done: false }]);
    setNewEntry('');
    document.getElementById(NEW_ENTRY_ID)?.focus();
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

  const interval = draft.recurrence?.kind === 'interval' ? draft.recurrence : null;

  return (
    <>
    <Sheet
      title="Editar nota"
      full
      onClose={() => void close()}
      footer={
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => void remove()}
              aria-label="Excluir nota"
              className="flex flex-col items-center rounded-xl px-2.5 py-1 text-[11px] font-medium text-rose-600 active:bg-rose-50 dark:text-rose-400 dark:active:bg-rose-950"
            >
              <Trash2 size={20} /> Excluir
            </button>
            <button
              type="button"
              onClick={() => void copyText()}
              aria-label="Copiar texto da nota"
              className="flex flex-col items-center rounded-xl px-2.5 py-1 text-[11px] font-medium text-slate-600 active:bg-slate-100 dark:text-slate-300 dark:active:bg-slate-800"
            >
              <Copy size={20} /> Copiar
            </button>
            <button
              type="button"
              onClick={() => void duplicate()}
              aria-label="Duplicar nota"
              className="flex flex-col items-center rounded-xl px-2.5 py-1 text-[11px] font-medium text-slate-600 active:bg-slate-100 dark:text-slate-300 dark:active:bg-slate-800"
            >
              <CopyPlus size={20} /> Duplicar
            </button>
          </div>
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
          style={{ fontSize: 'calc(18px * var(--nota-fs, 1))' }}
          className="w-full resize-none border-0 bg-transparent p-0 font-semibold text-slate-900 focus:outline-none focus:ring-0 dark:text-slate-100"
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
              <option value="interval">Personalizado…</option>
            </select>
          </label>
          {interval && (
            <div className="col-span-2 flex items-center gap-2">
              <span className="shrink-0 text-[15px] text-slate-700 dark:text-slate-200">A cada</span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={999}
                value={interval.every}
                onChange={(e) => {
                  const n = Math.min(999, Math.max(1, Math.floor(Number(e.target.value) || 1)));
                  setEvery(n, interval.unit);
                }}
                aria-label="Intervalo"
                className={`${input} w-20 text-center`}
              />
              <select value={interval.unit} onChange={(e) => setEvery(interval.every, e.target.value as IntervalUnit)} aria-label="Unidade" className={input}>
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {unitName(u, interval.every)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </section>

        <section>
          <span className={label}>Checklist</span>
          <ul className="space-y-1">
            {checklist.map((c) => (
              <li key={c.id} className="flex items-start gap-2">
                <button
                  type="button"
                  onClick={() => setChecklist(checklist.map((x) => (x.id === c.id ? { ...x, done: !x.done } : x)))}
                  aria-label={c.done ? 'Desmarcar' : 'Marcar como feito'}
                  className={`mt-1.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 ${
                    c.done ? 'border-emerald-500 bg-emerald-500' : 'border-slate-300 dark:border-slate-500'
                  }`}
                >
                  {c.done && <Check size={14} className="text-white" />}
                </button>
                <AutoTextarea
                  value={c.text}
                  onChange={(e) => setChecklist(checklist.map((x) => (x.id === c.id ? { ...x, text: e.target.value.replace(/\n/g, ' ') } : x)))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      document.getElementById(NEW_ENTRY_ID)?.focus();
                    }
                  }}
                  enterKeyHint="next"
                  aria-label="Ação do checklist"
                  style={{ fontSize: 'calc(15px * var(--nota-fs, 1))' }}
                  className={`min-w-0 flex-1 resize-none overflow-hidden break-words border-0 border-b border-transparent bg-transparent px-1 py-1.5 leading-snug focus:border-sky-500 focus:outline-none ${
                    c.done ? 'text-slate-400 line-through' : 'text-slate-900 dark:text-slate-100'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setChecklist(checklist.filter((x) => x.id !== c.id))}
                  aria-label="Remover ação"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-400 active:bg-slate-100 dark:active:bg-slate-800"
                >
                  <X size={16} />
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-1 flex items-start gap-2">
            <Plus size={18} className="mt-2 ml-0.5 shrink-0 text-slate-400" />
            <AutoTextarea
              id={NEW_ENTRY_ID}
              value={newEntry}
              onChange={(e) => setNewEntry(e.target.value.replace(/\n/g, ' '))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addEntry();
                }
              }}
              enterKeyHint="next"
              placeholder="Adicionar ação"
              className="min-w-0 flex-1 resize-none overflow-hidden break-words border-0 border-b border-slate-200 bg-transparent px-1 py-1.5 text-[15px] leading-snug text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:text-slate-100"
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
          <button
            type="button"
            onClick={() => setNotesOpen(true)}
            className="flex w-full items-start gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-left active:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:active:bg-slate-700"
          >
            <span className="min-w-0 flex-1">
              <span
                style={{ fontSize: 'calc(16px * var(--nota-fs, 1))' }}
                className={`line-clamp-5 block whitespace-pre-wrap break-words ${draft.notes?.trim() ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400'}`}
              >
                {draft.notes?.trim() ? draft.notes : 'Detalhes, telefones, links, fotos, áudios…'}
              </span>
              {attachments.length > 0 && (
                <span className="mt-1.5 flex gap-3 text-xs text-slate-500 dark:text-slate-400">
                  {imageCount > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <ImageIcon size={14} /> {imageCount} {imageCount === 1 ? 'imagem' : 'imagens'}
                    </span>
                  )}
                  {audioCount > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <Mic size={14} /> {audioCount} {audioCount === 1 ? 'áudio' : 'áudios'}
                    </span>
                  )}
                </span>
              )}
            </span>
            <ChevronRight size={18} className="mt-0.5 shrink-0 text-slate-400" />
          </button>
        </section>
      </div>
    </Sheet>
    {notesOpen && (
      <NotesEditor
        itemId={item.id}
        value={draft.notes ?? ''}
        onChange={(notes) => set({ notes })}
        onClose={() => setNotesOpen(false)}
        onMessage={onMessage}
      />
    )}
    </>
  );
}
