import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Clock, Mic, MicOff, Plus, Repeat, SendHorizontal, X } from 'lucide-react';
import { parseCapture } from '../lib/parseCapture';
import { friendlyDate } from '../lib/dates';
import { recurrenceLabel } from '../lib/recurrence';
import type { Tag } from '../types/organizer';
import { TAG_CLASSES, TAG_DOT, findTag, suggestTags } from '../lib/tags';
import { addItem, db } from '../db/database';
import { getSpeechRecognition, type SpeechRecognitionLike } from '../lib/speech';

interface Props {
  tags: Tag[];
  initialText?: string;
  /** Etiquetas já marcadas para a próxima nota (ex.: a etiqueta do filtro aberto). */
  defaultTagIds?: string[];
  onSaved: (title: string, tagNames: string[]) => void;
}

const chip = 'inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium';

/** Campo de captura rápida, fixo na parte de baixo da tela (alcance do polegar). */
export function QuickCapture({ tags, initialText = '', defaultTagIds = [], onSaved }: Props) {
  const [text, setText] = useState(initialText);
  const defaultKey = defaultTagIds.join(',');
  const [picked, setPicked] = useState<string[]>(defaultTagIds);
  const [listening, setListening] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const Speech = getSpeechRecognition();

  // Ao trocar de filtro, a etiqueta padrão acompanha.
  useEffect(() => {
    setPicked(defaultKey ? defaultKey.split(',') : []);
  }, [defaultKey]);

  const parsed = useMemo(() => (text.trim() ? parseCapture(text) : undefined), [text]);
  const tagsById = useMemo(() => new Map(tags.map((t) => [t.id, t])), [tags]);
  const hashTags = (parsed?.tagWords ?? []).map((w) => ({ word: w, tag: findTag(w, tags) }));
  const chosen = new Set([...picked, ...hashTags.flatMap((h) => (h.tag ? [h.tag.id] : []))]);
  const suggestions = useMemo(() => {
    if (!text.trim()) return [];
    const matches = suggestTags(text, tags);
    const ids = new Set(matches.map((t) => t.id));
    return [...matches, ...tags.filter((t) => !ids.has(t.id))];
  }, [text, tags]);
  const matchIds = useMemo(() => new Set(suggestTags(text, tags).map((t) => t.id)), [text, tags]);

  useEffect(() => {
    inputRef.current?.focus();
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  // Cresce a caixa de texto conforme o conteúdo.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [text]);

  const togglePick = (id: string) => {
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
    inputRef.current?.focus();
  };

  async function save() {
    if (!parsed || !parsed.title) return;
    const extra = picked;
    // Limpa antes de gravar para não perder o que for digitado em seguida.
    setText('');
    setPicked(defaultKey ? defaultKey.split(',') : []);
    inputRef.current?.focus();
    const item = await addItem(parsed, extra);
    const names = (await db.tags.bulkGet(item.tags)).flatMap((t) => (t ? [t.name] : []));
    onSaved(parsed.title, names);
  }

  function toggleMic() {
    if (!Speech) return;
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const rec = new Speech();
    rec.lang = 'pt-BR';
    rec.interimResults = false;
    rec.continuous = false;
    rec.onresult = (e) => {
      let said = '';
      for (let i = e.resultIndex; i < e.results.length; i++) said += e.results[i][0].transcript;
      setText((t) => (t.trim() ? `${t.trim()} ${said}` : said));
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  }

  const hasPreview = Boolean(parsed?.dueDate || parsed?.recurrence || chosen.size || hashTags.some((h) => !h.tag));

  return (
    <div className="relative z-10 rounded-t-3xl border-t border-slate-200/80 bg-white/95 px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(15,23,42,0.08)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
      {hasPreview && (
        <div className="mb-2 flex flex-wrap gap-1.5" aria-live="polite">
          {parsed?.dueDate && (
            <span className={`${chip} bg-sky-100 text-sky-800 dark:bg-sky-900/60 dark:text-sky-200`}>
              <CalendarDays size={12} /> {friendlyDate(parsed.dueDate)}
            </span>
          )}
          {parsed?.dueTime && (
            <span className={`${chip} bg-sky-100 text-sky-800 dark:bg-sky-900/60 dark:text-sky-200`}>
              <Clock size={12} /> {parsed.dueTime}
            </span>
          )}
          {parsed?.recurrence && (
            <span className={`${chip} bg-purple-100 text-purple-800 dark:bg-purple-900/60 dark:text-purple-200`}>
              <Repeat size={12} /> {recurrenceLabel(parsed.recurrence)}
            </span>
          )}
          {[...chosen].map((id) => {
            const t = tagsById.get(id);
            if (!t) return null;
            const removable = picked.includes(id);
            return (
              <button
                key={id}
                type="button"
                disabled={!removable}
                onClick={() => togglePick(id)}
                aria-label={removable ? `Tirar etiqueta ${t.name}` : t.name}
                className={`${chip} ${TAG_CLASSES[t.color]}`}
              >
                {t.name} {removable && <X size={12} />}
              </button>
            );
          })}
          {hashTags
            .filter((h) => !h.tag)
            .map((h) => (
              <span key={h.word} className={`${chip} border border-dashed border-slate-400 text-slate-600 dark:text-slate-300`}>
                <Plus size={12} /> Nova etiqueta: {h.word}
              </span>
            ))}
        </div>
      )}

      {suggestions.length > 0 && (
        <div className="-mx-3 mb-2 flex items-center gap-1.5 overflow-x-auto px-3 py-0.5 [scrollbar-width:none]" aria-label="Sugestões de etiquetas">
          {suggestions
            .filter((t) => !chosen.has(t.id))
            .map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => togglePick(t.id)}
                className={`${chip} border transition active:scale-95 ${
                  matchIds.has(t.id)
                    ? 'border-sky-400 bg-sky-50 text-sky-800 dark:border-sky-600 dark:bg-sky-950 dark:text-sky-200'
                    : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${TAG_DOT[t.color]}`} />
                {t.name}
              </button>
            ))}
        </div>
      )}

      <div className="flex items-end gap-2">
        <textarea
          ref={inputRef}
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void save();
            }
          }}
          enterKeyHint="send"
          placeholder="Anotar algo…"
          aria-label="Anotar novo item"
          className="min-h-12 flex-1 resize-none rounded-3xl border border-slate-200 bg-slate-100 px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-sky-400 focus:bg-white focus:outline-none focus:ring-4 focus:ring-sky-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-800 dark:focus:ring-sky-900/60"
        />
        {Speech && online && (
          <button
            type="button"
            onClick={toggleMic}
            aria-label={listening ? 'Parar ditado' : 'Ditar por voz'}
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition active:scale-95 ${
              listening ? 'animate-pulse bg-rose-600 text-white' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            {listening ? <MicOff size={20} /> : <Mic size={20} />}
          </button>
        )}
        <button
          type="button"
          onClick={() => void save()}
          disabled={!parsed?.title}
          aria-label="Salvar"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-md shadow-sky-600/30 transition active:scale-95 disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-400 disabled:shadow-none dark:disabled:from-slate-800 dark:disabled:to-slate-800 dark:disabled:text-slate-600"
        >
          <SendHorizontal size={20} />
        </button>
      </div>
    </div>
  );
}
