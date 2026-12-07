import { useCallback, useEffect, useRef, useState } from 'react';
import { QuickCapture } from './components/QuickCapture';
import { ItemList } from './components/ItemList';
import { Toast } from './components/Toast';
import { useItemGroups } from './hooks/useItems';
import { completeItem, deleteItem, restoreItem } from './db/database';
import type { OrganizerItem } from './types/organizer';

interface ToastState {
  message: string;
  undo?: OrganizerItem;
}

/** Texto recebido pelo menu "Compartilhar" do Android (share_target do manifesto). */
function readSharedText(): string {
  const params = new URLSearchParams(window.location.search);
  const parts = [params.get('title'), params.get('text'), params.get('url')].filter(
    (p): p is string => Boolean(p && p.trim()),
  );
  if (params.has('title') || params.has('text') || params.has('url')) {
    window.history.replaceState(null, '', window.location.pathname);
  }
  // Evita repetir o link quando o app de origem já o colocou dentro do texto.
  return [...new Set(parts)].join(' ').trim();
}

export default function App() {
  const groups = useItemGroups();
  const [sharedText] = useState(readSharedText);
  const [toast, setToast] = useState<ToastState | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const showToast = useCallback((t: ToastState) => {
    window.clearTimeout(timer.current);
    setToast(t);
    timer.current = window.setTimeout(() => setToast(null), 4000);
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const onComplete = async (item: OrganizerItem) => {
    const prev = await completeItem(item);
    showToast({ message: item.recurrence ? 'Feito. Próxima data agendada.' : 'Concluído.', undo: prev });
  };
  const onDelete = async (item: OrganizerItem) => {
    const prev = await deleteItem(item);
    showToast({ message: 'Excluído.', undo: prev });
  };
  const undo = async () => {
    if (toast?.undo) await restoreItem(toast.undo);
    setToast(null);
  };

  const today = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());

  return (
    <div className="mx-auto flex h-dvh max-w-md flex-col bg-slate-50">
      <header className="flex items-center border-b border-slate-200 bg-white px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Organizador</h1>
          <p className="text-xs text-slate-500">{today.charAt(0).toUpperCase() + today.slice(1)}</p>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto overscroll-contain">
        {groups && <ItemList groups={groups} onComplete={onComplete} onDelete={onDelete} />}
      </main>

      <QuickCapture initialText={sharedText} onSaved={(title) => showToast({ message: `Anotado: ${title}` })} />

      {toast && <Toast message={toast.message} actionLabel={toast.undo ? 'Desfazer' : undefined} onAction={undo} />}
    </div>
  );
}
