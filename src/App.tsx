import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, HardDriveDownload, LayoutGrid, Moon, Search, Settings, SlidersHorizontal, Star, X } from 'lucide-react';
import { QuickCapture } from './components/QuickCapture';
import { ItemCard } from './components/ItemCard';
import { ItemEditor } from './components/ItemEditor';
import { FilterSheet } from './components/FilterSheet';
import { SettingsSheet } from './components/SettingsSheet';
import { TagChip } from './components/TagChip';
import { Toast } from './components/Toast';
import { WeekStrip } from './components/WeekStrip';
import { DailyShutdown } from './components/DailyShutdown';
import { shouldSuggestShutdown } from './lib/shutdown';
import { TagDashboard } from './components/TagDashboard';
import { backupOverdueDays, notifyBackupOverdue, registerPeriodicCheck, runScheduledBackupIfDue, writeBackup } from './lib/backup';
import { dashboardCards, loadCustomOrder, saveCustomOrder } from './lib/dashboard';
import { groupItems, useAllItems, useTags, weekCounts } from './hooks/useItems';
import { useTheme } from './hooks/useTheme';
import { completeItem, reopenItem, restoreItem } from './db/database';
import { DATE_FILTER_LABELS, DEFAULT_FILTERS, activeFilterCount, applyFilters, type Filters } from './lib/filter';
import { SIMPLE_STATUS_LABELS, type OrganizerItem } from './types/organizer';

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
  return [...new Set(parts)].join(' ').trim();
}

export default function App() {
  const items = useAllItems();
  const tags = useTags();
  const [theme, setTheme] = useTheme();
  const [sharedText] = useState(readSharedText);
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  // Tocar na notificação de backup abre o app com ?backup: vai direto para Ajustes.
  const [panel, setPanel] = useState<'filter' | 'settings' | 'shutdown' | null>(() => {
    if (!new URLSearchParams(window.location.search).has('backup')) return null;
    window.history.replaceState(null, '', window.location.pathname);
    return 'settings';
  });
  const [overdueDays, setOverdueDays] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [view, setView] = useState<'painel' | 'lista'>('painel');
  const [customOrder, setCustomOrder] = useState<string[] | null>(loadCustomOrder);
  const [toast, setToast] = useState<ToastState | null>(null);
  const timer = useRef<number | undefined>(undefined);
  // Recalcula "hoje" quando o app volta a ficar visível (ex.: aberto de um dia para o outro).
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const onVis = () => document.visibilityState === 'visible' && setTick((t) => t + 1);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // Voltar do Android na lista retorna ao painel.
  useEffect(() => {
    const onPop = () => {
      if (!window.history.state?.lista) {
        setView('painel');
        setFilters(DEFAULT_FILTERS);
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const openList = (f: Filters) => {
    setFilters(f);
    if (view !== 'lista') {
      window.history.pushState({ lista: true }, '');
      setView('lista');
    }
  };
  const backToPanel = () => {
    if (window.history.state?.lista) window.history.back();
    else {
      setView('painel');
      setFilters(DEFAULT_FILTERS);
    }
  };

  const tagsById = useMemo(() => new Map(tags.map((t) => [t.id, t])), [tags]);
  const searching = query.trim().length > 0;
  // Na pesquisa, procura também nos concluídos.
  const effective = searching && filters.status === 'afazer' ? { ...filters, status: 'todos' as const } : filters;
  const weekMode = !searching && filters.status === 'afazer';
  const groups = useMemo(
    () =>
      groupItems(applyFilters(items ?? [], effective, query), {
        projectRecurring: weekMode && (filters.date === 'todas' || filters.date === 'semana'),
        showPriorities: weekMode,
      }),
    [items, effective.date, effective.status, effective.tags, query, weekMode, tick], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const counts = useMemo(() => weekCounts(groups), [groups]);
  const showPanel = view === 'painel' && !searching;
  const cards = useMemo(() => dashboardCards(items ?? [], tags, customOrder), [items, tags, customOrder, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const pendingTotal = useMemo(() => (items ?? []).filter((i) => i.status !== 'concluido').length, [items]);
  const editing = editingId ? items?.find((i) => i.id === editingId) : undefined;
  const nFilters = activeFilterCount(filters);

  const showToast = useCallback((t: ToastState) => {
    window.clearTimeout(timer.current);
    setToast(t);
    timer.current = window.setTimeout(() => setToast(null), 4000);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Backup agendado: confere ao abrir e sempre que o app volta para a tela.
  // Depois, se estiver há 7 dias ou mais sem backup, mostra o aviso e manda a notificação (no máximo 1 por semana).
  const checkBackup = useCallback(async () => {
    try {
      await runScheduledBackupIfDue();
      const days = await backupOverdueDays();
      setOverdueDays(days);
      if (days !== null) await notifyBackupOverdue(days);
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') await registerPeriodicCheck();
    } catch {
      // sem suporte a arquivos no navegador: ignora
    }
  }, []);
  useEffect(() => {
    void checkBackup();
  }, [tick, checkBackup]);

  const onToggle = async (item: OrganizerItem) => {
    if (item.status === 'concluido') {
      const prev = await reopenItem(item);
      showToast({ message: 'Reaberto.', undo: prev });
    } else {
      const prev = await completeItem(item);
      showToast({ message: item.recurrence ? 'Feito. Próxima data agendada.' : 'Concluído.', undo: prev });
    }
  };
  const undo = async () => {
    if (toast?.undo) await restoreItem(toast.undo);
    setToast(null);
  };

  const today = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  const total = groups.reduce((n, g) => n + g.entries.length, 0);
  const suggestShutdown = weekMode && panel !== 'shutdown' && shouldSuggestShutdown();

  const scrollToDay = (iso: string) => {
    if (!counts.get(iso)) return showToast({ message: 'Nada marcado para esse dia.' });
    if (view === 'painel') openList(DEFAULT_FILTERS);
    // Espera a lista aparecer antes de rolar.
    window.setTimeout(() => document.getElementById(`grupo-${iso}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };

  return (
    <div className="mx-auto flex h-dvh max-w-md flex-col bg-slate-50 dark:bg-slate-950">
      <header className="space-y-2.5 border-b border-slate-200 bg-white px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">Organizador</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">{today.charAt(0).toUpperCase() + today.slice(1)}</p>
          </div>
          <div className="-mr-2 flex items-center">
          <button
            type="button"
            onClick={() => setPanel('shutdown')}
            aria-label="Fechamento do dia"
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 active:bg-slate-100 dark:text-slate-400 dark:active:bg-slate-800"
          >
            <Moon size={20} />
          </button>
          <button
            type="button"
            onClick={() => setPanel('settings')}
            aria-label="Ajustes"
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 active:bg-slate-100 dark:text-slate-400 dark:active:bg-slate-800"
          >
            <Settings size={20} />
          </button>
          </div>
        </div>

        <div className="relative">
          <Search size={18} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Pesquisar notas"
            aria-label="Pesquisar notas"
            enterKeyHint="search"
            className="w-full rounded-xl bg-slate-100 py-2.5 pr-9 pl-10 text-base text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-300 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-800 dark:focus:ring-sky-800 [&::-webkit-search-cancel-button]:hidden"
          />
          {searching && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Limpar pesquisa"
              className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 active:bg-slate-200 dark:active:bg-slate-700"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <div className="-mx-4 -my-1 flex items-center gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none]">
          {view === 'lista' && !searching && (
            <button
              type="button"
              onClick={backToPanel}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <LayoutGrid size={15} /> Painel
            </button>
          )}
          <button
            type="button"
            onClick={() => setPanel('filter')}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium ${
              nFilters
                ? 'bg-sky-600 text-white'
                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            <SlidersHorizontal size={15} /> Filtrar{nFilters ? ` · ${nFilters}` : ''}
          </button>
          {filters.status !== 'afazer' && (
            <ActiveChip onRemove={() => setFilters({ ...filters, status: 'afazer' })}>
              {filters.status === 'todos' ? 'Todos os status' : SIMPLE_STATUS_LABELS[filters.status]}
            </ActiveChip>
          )}
          {filters.date !== 'todas' && (
            <ActiveChip onRemove={() => setFilters({ ...filters, date: 'todas' })}>{DATE_FILTER_LABELS[filters.date]}</ActiveChip>
          )}
          {filters.tags.map((id) => {
            const t = tagsById.get(id);
            return t ? (
              <span key={id} className="shrink-0">
                <TagChip tag={t} size="md" selected onClick={() => setFilters({ ...filters, tags: filters.tags.filter((x) => x !== id) })} />
              </span>
            ) : null;
          })}
        </div>
        {weekMode && <WeekStrip counts={counts} onPick={scrollToDay} />}
      </header>

      <main className="flex flex-1 flex-col overflow-y-auto overscroll-contain">
        {suggestShutdown && (
          <button
            type="button"
            onClick={() => setPanel('shutdown')}
            className="mx-3 mt-3 flex w-[calc(100%-1.5rem)] shrink-0 items-center gap-3 rounded-xl bg-indigo-600 px-4 py-3 text-left text-white shadow-sm active:bg-indigo-700"
          >
            <Moon size={22} className="shrink-0" />
            <span className="flex-1">
              <span className="block font-semibold">Hora de fechar o dia</span>
              <span className="block text-sm text-indigo-100">2 minutos para revisar e escolher as prioridades de amanhã.</span>
            </span>
          </button>
        )}
        {overdueDays !== null && !searching && (
          <div className="mx-3 mt-3 flex shrink-0 items-center gap-3 rounded-xl bg-amber-100 px-4 py-3 text-amber-900 dark:bg-amber-900/50 dark:text-amber-100">
            <HardDriveDownload size={22} className="shrink-0" />
            <span className="flex-1 text-sm">
              <span className="block font-semibold">Faz {overdueDays} dias sem backup</span>
              Garanta suas notas em um toque.
            </span>
            <button
              type="button"
              onClick={async () => {
                try {
                  await writeBackup('manual');
                  showToast({ message: 'Backup feito.' });
                } catch {
                  showToast({ message: 'Não foi possível fazer o backup.' });
                }
                void checkBackup();
              }}
              className="shrink-0 rounded-lg bg-amber-600 px-3 py-2 text-sm font-semibold text-white active:bg-amber-700"
            >
              Fazer agora
            </button>
          </div>
        )}
        {showPanel && items && (
          <div className="min-h-0 flex-1 p-3">
            <TagDashboard
              cards={cards}
              onOpen={(id) => openList({ ...DEFAULT_FILTERS, tags: [id] })}
              onReorder={(ids) => {
                saveCustomOrder(ids);
                setCustomOrder(ids);
              }}
            />
          </div>
        )}
        {!showPanel && items && total === 0 && <Empty filtered={searching || nFilters > 0} />}
        {!showPanel && total > 0 && (
          <div className="space-y-5 px-3 py-4">
            {groups.map((s) => (
              <section key={s.key} id={s.date ? `grupo-${s.date}` : undefined} className="scroll-mt-2">
                <h2 className={`mb-2 flex items-center gap-1 px-1 text-xs font-semibold uppercase tracking-wide ${s.tone ?? 'text-slate-500 dark:text-slate-400'}`}>
                  {s.icon === 'star' && <Star size={13} className="fill-amber-400 text-amber-500" />}
                  {s.title} <span className="font-normal text-slate-400 dark:text-slate-500">· {s.entries.length}</span>
                </h2>
                <ul className="space-y-2">
                  {s.entries.map(({ item, virtualDate }) => (
                    <ItemCard
                      key={item.id + (virtualDate ?? '')}
                      item={item}
                      tagsById={tagsById}
                      showDate={s.showDate || s.icon === 'star'}
                      virtualDate={virtualDate}
                      onToggle={onToggle}
                      onOpen={(i) => setEditingId(i.id)}
                    />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </main>

      {showPanel && (
        <div className="px-3 pb-2">
          <button
            type="button"
            onClick={() => openList(DEFAULT_FILTERS)}
            className="flex w-full items-center justify-between rounded-xl bg-sky-600 px-4 py-3 text-left text-white shadow-sm active:bg-sky-700"
          >
            <span className="font-semibold">Ver todas</span>
            <span className="flex items-center gap-1 text-sm text-sky-100">
              {pendingTotal} {pendingTotal === 1 ? 'nota' : 'notas'} <ChevronRight size={18} />
            </span>
          </button>
        </div>
      )}

      <QuickCapture tags={tags} initialText={sharedText} onSaved={(title) => showToast({ message: `Anotado: ${title}` })} />

      {toast && <Toast message={toast.message} actionLabel={toast.undo ? 'Desfazer' : undefined} onAction={undo} />}

      {editing && (
        <ItemEditor
          key={editing.id}
          item={editing}
          tags={tags}
          onClose={() => setEditingId(null)}
          onDeleted={(prev) => showToast({ message: 'Excluído.', undo: prev })}
          onDuplicated={(copy) => {
            // Fecha a nota original e abre a cópia depois que o "Voltar" do painel anterior terminar.
            setEditingId(null);
            window.setTimeout(() => setEditingId(copy.id), 250);
            showToast({ message: 'Nota duplicada. Você está editando a cópia.' });
          }}
          onMessage={(m) => showToast({ message: m })}
        />
      )}
      {panel === 'filter' && <FilterSheet filters={filters} tags={tags} onChange={openList} onClose={() => setPanel(null)} />}
      {panel === 'shutdown' && items && <DailyShutdown items={items} onClose={() => setPanel(null)} />}
      {panel === 'settings' && (
        <SettingsSheet
          theme={theme}
          onTheme={setTheme}
          tags={tags}
          customOrder={customOrder !== null}
          onResetOrder={() => {
            saveCustomOrder(null);
            setCustomOrder(null);
          }}
          onMessage={(m) => showToast({ message: m })}
          onClose={() => {
            setPanel(null);
            void checkBackup();
          }}
        />
      )}
    </div>
  );
}

function ActiveChip({ children, onRemove }: { children: string; onRemove: () => void }) {
  return (
    <button
      type="button"
      onClick={onRemove}
      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-sky-100 px-3 py-1.5 text-sm font-medium text-sky-800 dark:bg-sky-900/60 dark:text-sky-200"
    >
      {children} <X size={14} />
    </button>
  );
}

function Empty({ filtered }: { filtered: boolean }) {
  if (filtered) {
    return <p className="px-6 pt-16 text-center text-slate-500 dark:text-slate-400">Nenhuma nota encontrada.</p>;
  }
  return (
    <div className="px-6 pt-16 text-center text-slate-500 dark:text-slate-400">
      <p className="text-lg font-medium text-slate-700 dark:text-slate-200">Nada pendente por aqui.</p>
      <p className="mt-2 text-sm">
        Anote o que está na sua cabeça no campo abaixo. Escreva a data do seu jeito: "amanhã 14h", "sexta", "dia 20",
        "toda quarta 19h30". Use # para a etiqueta: #faculdade, #clt, #igreja, #saude.
      </p>
    </div>
  );
}
