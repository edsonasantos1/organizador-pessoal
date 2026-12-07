import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Clock, Mic, MicOff, Repeat, SendHorizontal, Tag } from 'lucide-react';
import { parseCapture } from '../lib/parseCapture';
import { friendlyDate } from '../lib/dates';
import { recurrenceLabel } from '../lib/recurrence';
import { CONTEXT_COLORS, CONTEXT_LABELS } from '../types/organizer';
import { addItem } from '../db/database';
import { getSpeechRecognition, type SpeechRecognitionLike } from '../lib/speech';

interface Props {
  initialText?: string;
  onSaved: (title: string) => void;
}

/** Campo de captura rápida, fixo na parte de baixo da tela (alcance do polegar). */
export function QuickCapture({ initialText = '', onSaved }: Props) {
  const [text, setText] = useState(initialText);
  const [listening, setListening] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const Speech = getSpeechRecognition();

  const parsed = useMemo(() => (text.trim() ? parseCapture(text) : undefined), [text]);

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

  async function save() {
    if (!parsed || !parsed.title) return;
    // Limpa antes de gravar para não perder o que for digitado em seguida.
    setText('');
    inputRef.current?.focus();
    await addItem(parsed);
    onSaved(parsed.title);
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

  return (
    <div className="border-t border-slate-200 bg-white px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(0,0,0,0.06)]">
      {parsed && (parsed.dueDate || parsed.context || parsed.recurrence) && (
        <div className="mb-2 flex flex-wrap gap-1.5 text-xs" aria-live="polite">
          {parsed.dueDate && (
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 font-medium text-sky-800">
              <CalendarDays size={12} /> {friendlyDate(parsed.dueDate)}
            </span>
          )}
          {parsed.dueTime && (
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 font-medium text-sky-800">
              <Clock size={12} /> {parsed.dueTime}
            </span>
          )}
          {parsed.recurrence && (
            <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-2 py-0.5 font-medium text-purple-800">
              <Repeat size={12} /> {recurrenceLabel(parsed.recurrence)}
            </span>
          )}
          {parsed.context && (
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${CONTEXT_COLORS[parsed.context]}`}>
              <Tag size={12} /> {CONTEXT_LABELS[parsed.context]}
            </span>
          )}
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
          className="min-h-11 flex-1 resize-none rounded-2xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-200"
        />
        {Speech && online && (
          <button
            type="button"
            onClick={toggleMic}
            aria-label={listening ? 'Parar ditado' : 'Ditar por voz'}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition active:scale-95 ${
              listening ? 'animate-pulse bg-rose-600 text-white' : 'bg-slate-100 text-slate-700'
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
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sky-600 text-white transition active:scale-95 disabled:bg-slate-200 disabled:text-slate-400"
        >
          <SendHorizontal size={20} />
        </button>
      </div>
    </div>
  );
}
