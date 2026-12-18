import { Fragment, useState } from 'react';
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, LayoutGrid, Monitor, Moon, Plus, Sun, Trash2 } from 'lucide-react';
import type { Tag, TagColor } from '../types/organizer';
import { TAG_COLORS, TAG_DOT } from '../lib/tags';
import { MAX_CARDS } from '../lib/dashboard';
import { createTag, deleteTag, reorderTags, updateTag } from '../db/database';
import { hasSavedCustomOrder, markCustomOrderSaved, setTagOrderMode, useTagOrderMode, type TagOrderMode } from '../lib/tagOrder';
import { FONT_LABELS, useNoteFont, type NoteFont } from '../hooks/useNoteFont';
import type { ThemeChoice } from '../hooks/useTheme';
import { Sheet } from './Sheet';
import { BackupSettings } from './BackupSettings';
import { TrelloImport } from './TrelloImport';

interface Props {
  theme: ThemeChoice;
  onTheme: (t: ThemeChoice) => void;
  tags: Tag[];
  customOrder: boolean;
  /** Ids dos cartões que o painel mostra agora, na ordem. */
  panelIds: string[];
  /** O painel passa a seguir a "Minha ordem". */
  onCustomizeOrder: () => void;
  onResetOrder: () => void;
  onMessage: (m: string) => void;
  onClose: () => void;
}

const label = 'mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400';

function TagRow({ tag, draggable, highlighted = false }: { tag: Tag; draggable: boolean; highlighted?: boolean }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: tag.id,
    disabled: !draggable,
  });
  const [name, setName] = useState(tag.name);
  const [picking, setPicking] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const commit = () => {
    const n = name.trim();
    if (n && n !== tag.name) void updateTag(tag.id, { name: n });
    else setName(tag.name);
  };

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`py-2 ${highlighted ? 'rounded-xl bg-sky-50 px-2 dark:bg-sky-950/40' : ''} ${isDragging ? 'relative z-10 rounded-xl bg-white shadow-lg dark:bg-slate-800' : ''}`}
    >
      <div className="flex items-center gap-2">
        {draggable && (
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            aria-label={`Arrastar ${tag.name}`}
            style={{ touchAction: 'none' }}
            className="-ml-1 flex h-8 w-6 shrink-0 cursor-grab items-center justify-center text-slate-400"
          >
            <GripVertical size={18} />
          </button>
        )}
        <button
          type="button"
          onClick={() => setPicking((p) => !p)}
          aria-label="Mudar cor"
          className={`h-7 w-7 shrink-0 rounded-full ${TAG_DOT[tag.color]} ring-2 ring-white dark:ring-slate-900`}
        />
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          aria-label="Nome da etiqueta"
          className="min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-[15px] text-slate-900 focus:border-sky-500 focus:outline-none dark:text-slate-100"
        />
        {confirm ? (
          <button
            type="button"
            onClick={() => void deleteTag(tag.id)}
            className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white"
          >
            Excluir?
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setConfirm(true);
              setTimeout(() => setConfirm(false), 3000);
            }}
            aria-label={`Excluir etiqueta ${tag.name}`}
            className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 active:bg-slate-100 dark:active:bg-slate-800"
          >
            <Trash2 size={16} />
          </button>
        )}
      </div>
      {picking && (
        <div className="mt-2 ml-9 flex flex-wrap gap-2">
          {TAG_COLORS.map((c: TagColor) => (
            <button
              key={c}
              type="button"
              aria-label={`Cor ${c}`}
              onClick={() => {
                void updateTag(tag.id, { color: c });
                setPicking(false);
              }}
              className={`h-7 w-7 rounded-full ${TAG_DOT[c]} ${c === tag.color ? 'ring-2 ring-sky-500 ring-offset-2 dark:ring-offset-slate-900' : ''}`}
            />
          ))}
        </div>
      )}
    </li>
  );
}

export function SettingsSheet({ theme, onTheme, tags, customOrder, panelIds, onCustomizeOrder, onResetOrder, onMessage, onClose }: Props) {
  const [newName, setNewName] = useState('');
  const orderMode = useTagOrderMode();
  const [font, setFont] = useNoteFont();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const chooseOrder = async (m: TagOrderMode) => {
    // Na primeira vez, a "Minha ordem" parte do que o painel mostra agora (para nada mudar de lugar),
    // seguido das demais etiquetas em ordem alfabética.
    if (m === 'personalizada' && !hasSavedCustomOrder()) {
      const rest = tags.filter((t) => !panelIds.includes(t.id)).map((t) => t.id);
      await reorderTags([...panelIds, ...rest]);
      markCustomOrderSaved();
      onCustomizeOrder();
    }
    setTagOrderMode(m);
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const ids = tags.map((t) => t.id);
    void reorderTags(arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))));
    // Mexer na "Minha ordem" também reordena o painel da tela inicial.
    onCustomizeOrder();
  };
  const themes: Array<{ id: ThemeChoice; label: string; icon: typeof Sun }> = [
    { id: 'claro', label: 'Claro', icon: Sun },
    { id: 'escuro', label: 'Escuro', icon: Moon },
    { id: 'sistema', label: 'Sistema', icon: Monitor },
  ];

  const add = async () => {
    const n = newName.trim();
    if (!n) return;
    await createTag(n);
    setNewName('');
  };

  return (
    <Sheet title="Ajustes" onClose={onClose} full>
      <div className="space-y-6">
        <section>
          <span className={label}>Tema</span>
          <div className="grid grid-cols-3 gap-2">
            {themes.map(({ id, label: l, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => onTheme(id)}
                aria-pressed={theme === id}
                className={`flex flex-col items-center gap-1 rounded-xl border-2 py-3 text-sm font-medium ${
                  theme === id
                    ? 'border-sky-600 text-sky-700 dark:text-sky-300'
                    : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                <Icon size={20} /> {l}
              </button>
            ))}
          </div>
        </section>

        <section>
          <span className={label}>Tamanho do texto das notas</span>
          <input
            type="range"
            min={0}
            max={2}
            step={1}
            value={font}
            onChange={(e) => setFont(Number(e.target.value) as NoteFont)}
            aria-label="Tamanho do texto das notas"
            aria-valuetext={FONT_LABELS[font]}
            className="w-full accent-sky-600"
          />
          <div className="mt-1 grid grid-cols-3 text-xs text-slate-500 dark:text-slate-400">
            {FONT_LABELS.map((l, i) => (
              <span key={l} className={`${i === 0 ? 'text-left' : i === 1 ? 'text-center' : 'text-right'} ${font === i ? 'font-semibold text-sky-700 dark:text-sky-300' : ''}`}>
                {l}
              </span>
            ))}
          </div>
          <div className="mt-3 rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800">
            <p className="text-slate-900 dark:text-slate-100" style={{ fontSize: 'calc(15px * var(--nota-fs, 1))' }}>Exemplo de nota</p>
            <p className="text-slate-500 dark:text-slate-400" style={{ fontSize: 'calc(12px * var(--nota-fs, 1))' }}>sex, 11 dez · 10:00</p>
          </div>
        </section>

        <section>
          <span className={label}>Painel</span>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Mostra até 9 etiquetas. {customOrder ? 'Segue a sua ordem: são as 9 primeiras de "Minha ordem", em Etiquetas, aqui embaixo. Arrastar um cartão na tela inicial também muda aquela lista.' : 'Ordem automática: mais notas primeiro. Segure e arraste um cartão para fixar a sua ordem.'}
          </p>
          {customOrder && (
            <button
              type="button"
              onClick={onResetOrder}
              className="mt-2 rounded-xl bg-slate-100 px-3 py-2 text-sm font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Voltar à ordem automática
            </button>
          )}
        </section>

        <section>
          <BackupSettings onMessage={onMessage} />
        </section>

        <section>
          <TrelloImport onMessage={onMessage} />
        </section>

        <section>
          <span className={label}>Etiquetas</span>
          <p className="mb-2 text-sm text-slate-500 dark:text-slate-400">
            Toque na bolinha para mudar a cor e no nome para renomear. Na anotação rápida, use # e a primeira palavra (ex.: #estudos).
          </p>
          <div className="mb-2 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {(['alfabetica', 'personalizada'] as TagOrderMode[]).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={orderMode === m}
                onClick={() => void chooseOrder(m)}
                className={`rounded-lg py-2 text-sm font-medium ${
                  orderMode === m ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-600 dark:text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {m === 'alfabetica' ? 'Ordem alfabética' : 'Minha ordem'}
              </button>
            ))}
          </div>
          {orderMode === 'personalizada' && (
            <p className="mb-1 text-sm text-slate-500 dark:text-slate-400">
              Arraste pelo ícone ⋮⋮ para mudar a ordem.{' '}
              {customOrder
                ? 'As 9 primeiras aparecem como cartões na tela inicial, mesmo sem notas.'
                : 'O painel está em ordem automática; ao arrastar aqui, ele passa a seguir esta lista.'}
            </p>
          )}
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={tags.map((t) => t.id)} strategy={verticalListSortingStrategy}>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {tags.map((t, i) => {
                  const mark = orderMode === 'personalizada' && customOrder;
                  return (
                    <Fragment key={t.id}>
                      {mark && i === 0 && (
                        <li className="flex items-center gap-1.5 pt-1 pb-1.5 text-xs font-bold tracking-wider text-sky-700 uppercase dark:text-sky-300">
                          <LayoutGrid size={13} /> Na tela inicial
                        </li>
                      )}
                      {mark && i === MAX_CARDS && (
                        <li className="pt-3 pb-1.5 text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">Demais etiquetas</li>
                      )}
                      <TagRow tag={t} draggable={orderMode === 'personalizada'} highlighted={mark && i < MAX_CARDS} />
                    </Fragment>
                  );
                })}
              </ul>
            </SortableContext>
          </DndContext>
          <div className="mt-2 flex items-center gap-2">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void add();
                }
              }}
              placeholder="Nova etiqueta"
              className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={() => void add()}
              aria-label="Adicionar etiqueta"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-sky-600 text-white"
            >
              <Plus size={20} />
            </button>
          </div>
        </section>
      </div>
    </Sheet>
  );
}
