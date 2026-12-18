import { useRef, useState } from 'react';
import { Check, FileUp } from 'lucide-react';
import { importTrello, readTrelloBoard, type TrelloPreview } from '../lib/trelloImport';

interface Props {
  onMessage: (m: string) => void;
}

const label = 'mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400';

/** Importa pendências de um quadro do Trello (arquivo JSON exportado) como notas com uma etiqueta. */
export function TrelloImport({ onMessage }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<TrelloPreview | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [tagName, setTagName] = useState('Nydza');
  const [busy, setBusy] = useState(false);

  async function open(file: File | undefined) {
    if (!file) return;
    try {
      const p = readTrelloBoard(await file.text());
      setPreview(p);
      setSelected(new Set(p.lists.filter((l) => l.suggested).map((l) => l.id)));
    } catch (e) {
      onMessage((e as Error).message);
    }
  }

  function toggle(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  }

  const total = preview?.lists.filter((l) => selected.has(l.id)).reduce((n, l) => n + l.pending, 0) ?? 0;

  async function run() {
    if (!preview || !tagName.trim()) return;
    setBusy(true);
    try {
      const r = await importTrello(preview, [...selected], tagName.trim());
      const extra = r.skipped ? ` (${r.skipped} já tinham sido importadas)` : '';
      onMessage(`${r.imported} ${r.imported === 1 ? 'nota importada' : 'notas importadas'} com a etiqueta ${r.tag.name}${extra}.`);
      setPreview(null);
    } catch {
      onMessage('Não foi possível importar.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <span className={label}>Importar do Trello</span>
      {!preview ? (
        <>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No Trello (pelo navegador), abra o quadro → Menu → Imprimir, exportar e compartilhar → Exportar como JSON. Depois escolha o arquivo aqui. Só os cartões abertos (pendências) entram.
          </p>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-100 py-2.5 text-sm font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-100"
          >
            <FileUp size={18} /> Escolher arquivo do Trello
          </button>
        </>
      ) : (
        <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Quadro: {preview.boardName}</p>
          <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">Marque as listas a importar.</p>
          <ul className="space-y-1">
            {preview.lists.map((l) => {
              const on = selected.has(l.id);
              return (
                <li key={l.id}>
                  <button type="button" onClick={() => toggle(l.id)} aria-pressed={on} className="flex w-full items-center gap-2 py-1.5 text-left">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 ${
                        on ? 'border-sky-600 bg-sky-600' : 'border-slate-300 dark:border-slate-500'
                      }`}
                    >
                      {on && <Check size={14} className="text-white" />}
                    </span>
                    <span className="min-w-0 flex-1 break-words text-[15px] text-slate-900 dark:text-slate-100">{l.name}</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {l.pending} {l.pending === 1 ? 'pendência' : 'pendências'}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <label className="mt-3 block">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Etiqueta das notas importadas</span>
            <input
              value={tagName}
              onChange={(e) => setTagName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-[15px] text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
            />
          </label>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => setPreview(null)}
              className="flex-1 rounded-xl bg-slate-200 py-2.5 text-sm font-semibold text-slate-800 dark:bg-slate-700 dark:text-slate-100"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={busy || total === 0 || !tagName.trim()}
              onClick={() => void run()}
              className="flex-[2] rounded-xl bg-sky-600 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              Importar {total} {total === 1 ? 'pendência' : 'pendências'}
            </button>
          </div>
        </div>
      )}
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          void open(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </div>
  );
}
