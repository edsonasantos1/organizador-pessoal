import { useState } from 'react';
import { Monitor, Moon, Plus, Sun, Trash2 } from 'lucide-react';
import type { Tag, TagColor } from '../types/organizer';
import { TAG_COLORS, TAG_DOT } from '../lib/tags';
import { createTag, deleteTag, updateTag } from '../db/database';
import type { ThemeChoice } from '../hooks/useTheme';
import { Sheet } from './Sheet';
import { BackupSettings } from './BackupSettings';

interface Props {
  theme: ThemeChoice;
  onTheme: (t: ThemeChoice) => void;
  tags: Tag[];
  customOrder: boolean;
  onResetOrder: () => void;
  onMessage: (m: string) => void;
  onClose: () => void;
}

const label = 'mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400';

function TagRow({ tag }: { tag: Tag }) {
  const [name, setName] = useState(tag.name);
  const [picking, setPicking] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const commit = () => {
    const n = name.trim();
    if (n && n !== tag.name) void updateTag(tag.id, { name: n });
    else setName(tag.name);
  };

  return (
    <li className="py-2">
      <div className="flex items-center gap-2">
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

export function SettingsSheet({ theme, onTheme, tags, customOrder, onResetOrder, onMessage, onClose }: Props) {
  const [newName, setNewName] = useState('');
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
          <span className={label}>Painel</span>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Mostra até 7 etiquetas. {customOrder ? 'Você está usando a sua ordem (arrastando os cartões).' : 'Ordem automática: mais notas primeiro. Segure e arraste um cartão para mudar.'}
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
          <span className={label}>Etiquetas</span>
          <p className="mb-2 text-sm text-slate-500 dark:text-slate-400">
            Toque na bolinha para mudar a cor e no nome para renomear. Na anotação rápida, use # e a primeira palavra (ex.: #faculdade).
          </p>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {tags.map((t) => (
              <TagRow key={t.id} tag={t} />
            ))}
          </ul>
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
