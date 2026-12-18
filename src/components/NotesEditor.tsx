import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Camera, ImagePlus, Mic, Square, Trash2, X } from 'lucide-react';
import type { Attachment } from '../types/organizer';
import { addAttachment, deleteAttachment } from '../db/database';
import { useAttachments } from '../hooks/useAttachments';
import { formatDuration, recordingSupported, shrinkImage, startRecording, type Recording } from '../lib/media';
import { useBackClose } from '../hooks/useBackClose';

interface Props {
  itemId: string;
  value: string;
  onChange: (v: string) => void;
  onClose: () => void;
  onMessage: (m: string) => void;
}

/** URL temporária para mostrar um Blob; liberada quando o componente sai da tela. */
function useBlobUrl(blob: Blob): string {
  const [url] = useState(() => URL.createObjectURL(blob));
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return url;
}

function ImageThumb({ att, onOpen }: { att: Attachment; onOpen: () => void }) {
  const url = useBlobUrl(att.blob);
  return (
    <button type="button" onClick={onOpen} aria-label="Ver imagem" className="aspect-square overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800">
      <img src={url} alt="" className="h-full w-full object-cover" />
    </button>
  );
}

function AudioRow({ att, onDelete }: { att: Attachment; onDelete: () => void }) {
  const url = useBlobUrl(att.blob);
  return (
    <div className="flex items-center gap-2 rounded-xl bg-slate-100 py-1 pr-1 pl-2 dark:bg-slate-800">
      <audio src={url} controls preload="metadata" className="h-10 min-w-0 flex-1" />
      <button
        type="button"
        onClick={onDelete}
        aria-label="Apagar gravação"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-500 active:bg-slate-200 dark:text-slate-400 dark:active:bg-slate-700"
      >
        <Trash2 size={18} />
      </button>
    </div>
  );
}

function ImageViewer({ att, onClose, onDelete }: { att: Attachment; onClose: () => void; onDelete: () => void }) {
  const url = useBlobUrl(att.blob);
  useBackClose(onClose);
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black">
      <div className="flex items-center justify-between px-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2">
        <button type="button" onClick={onClose} aria-label="Fechar imagem" className="flex h-11 w-11 items-center justify-center rounded-full text-white active:bg-white/10">
          <X size={24} />
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium text-rose-300 active:bg-white/10"
        >
          <Trash2 size={18} /> Apagar
        </button>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center p-2">
        <img src={url} alt="" className="max-h-full max-w-full object-contain" />
      </div>
    </div>
  );
}

/** Anotações em tela cheia, com fotos, imagens e gravações de áudio. */
export function NotesEditor({ itemId, value, onChange, onClose, onMessage }: Props) {
  useBackClose(onClose);
  const attachments = useAttachments(itemId);
  const images = attachments.filter((a) => a.kind === 'image');
  const audios = attachments.filter((a) => a.kind === 'audio');
  const [viewing, setViewing] = useState<Attachment | null>(null);
  const [recording, setRecording] = useState<{ rec: Recording; startedAt: number } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const recRef = useRef<Recording | null>(null);

  // Cancela a gravação se a tela fechar no meio.
  useEffect(() => () => recRef.current?.cancel(), []);

  useEffect(() => {
    if (!recording) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [recording]);
  const elapsed = recording ? Math.max(0, Math.floor((now - recording.startedAt) / 1000)) : 0;

  async function addImages(files: FileList | null) {
    if (!files?.length) return;
    for (const f of Array.from(files)) {
      const blob = await shrinkImage(f);
      await addAttachment({ itemId, kind: 'image', mime: blob.type || f.type, blob });
    }
  }

  async function toggleRecording() {
    if (recording) {
      recRef.current = null;
      setRecording(null);
      const { blob, duration } = await recording.rec.stop();
      if (blob.size) await addAttachment({ itemId, kind: 'audio', mime: blob.type, blob, duration });
      return;
    }
    try {
      const r = await startRecording();
      recRef.current = r;
      const startedAt = Date.now();
      setNow(startedAt);
      setRecording({ rec: r, startedAt });
    } catch {
      onMessage('Não foi possível usar o microfone. Verifique a permissão do app.');
    }
  }

  async function remove(att: Attachment) {
    await deleteAttachment(att.id);
    if (viewing?.id === att.id) setViewing(null);
  }

  const tool =
    'flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium text-slate-600 active:bg-slate-100 disabled:opacity-40 dark:text-slate-300 dark:active:bg-slate-800';

  return (
    <div role="dialog" aria-label="Anotações" className="fixed inset-0 z-40 flex flex-col bg-white dark:bg-slate-900">
      <div className="flex items-center justify-between border-b border-slate-200 px-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 dark:border-slate-800">
        <button
          type="button"
          onClick={onClose}
          aria-label="Voltar"
          className="flex h-10 w-10 items-center justify-center rounded-full text-slate-600 active:bg-slate-100 dark:text-slate-300 dark:active:bg-slate-800"
        >
          <ArrowLeft size={22} />
        </button>
        <h2 className="flex-1 px-1 text-base font-semibold text-slate-900 dark:text-slate-100">Anotações</h2>
        <button type="button" onClick={onClose} className="rounded-xl bg-sky-600 px-5 py-2 text-sm font-semibold text-white active:bg-sky-700">
          Pronto
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-4 py-3">
        <textarea
          autoFocus
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Detalhes, telefones, links…"
          style={{ fontSize: 'calc(16px * var(--nota-fs, 1))' }}
          className="min-h-[40dvh] w-full flex-1 resize-none border-0 bg-transparent p-0 leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-0 dark:text-slate-100"
        />

        {images.length > 0 && (
          <div className="mt-3 grid grid-cols-3 gap-2">
            {images.map((a) => (
              <ImageThumb key={a.id} att={a} onOpen={() => setViewing(a)} />
            ))}
          </div>
        )}
        {audios.length > 0 && (
          <div className="mt-3 space-y-2">
            {audios.map((a) => (
              <AudioRow key={a.id} att={a} onDelete={() => void remove(a)} />
            ))}
          </div>
        )}
      </div>

      {recording ? (
        <div className="flex items-center gap-3 border-t border-slate-200 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-slate-800">
          <span className="h-3 w-3 animate-pulse rounded-full bg-rose-500" />
          <span className="flex-1 text-sm font-medium text-slate-700 tabular-nums dark:text-slate-200">Gravando {formatDuration(elapsed)}</span>
          <button
            type="button"
            onClick={() => void toggleRecording()}
            className="flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white active:bg-rose-700"
          >
            <Square size={16} fill="currentColor" /> Parar
          </button>
        </div>
      ) : (
        <div className="flex gap-1 border-t border-slate-200 px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] dark:border-slate-800">
          <button type="button" onClick={() => cameraRef.current?.click()} className={tool}>
            <Camera size={22} /> Tirar foto
          </button>
          <button type="button" onClick={() => galleryRef.current?.click()} className={tool}>
            <ImagePlus size={22} /> Imagem
          </button>
          <button type="button" onClick={() => void toggleRecording()} disabled={!recordingSupported()} className={tool}>
            <Mic size={22} /> Gravar áudio
          </button>
        </div>
      )}

      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          void addImages(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={galleryRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          void addImages(e.target.files);
          e.target.value = '';
        }}
      />

      {viewing && <ImageViewer att={viewing} onClose={() => setViewing(null)} onDelete={() => void remove(viewing)} />}
    </div>
  );
}
