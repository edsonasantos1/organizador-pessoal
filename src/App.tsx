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
import { dashboardCards, loadCustomOrder, readLegacyPanelOrder, saveCustomOrder } from './lib/dashboard';
import { groupItems, useAllItems, useTags, weekCounts } from './hooks/useItems';
import { useTheme } from './hooks/useTheme';
import { completeItem, reopenItem, reorderTags, restoreItem } from './db/database';
import { markCustomOrderSaved } from './lib/tagOrder';
import { DATE_FILTER_LABELS, DEFAULT_FILTERS, activeFilterCount, applyFilters, type Filters } from './lib/filter';
import { SIMPLE_STATUS_LABELS, type OrganizerItem } from './types/organizer';
import { startOfDay, toISODate } from './lib/dates';
import { TodaySummary } from './components/TodaySummary';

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
  const [customOrder, setCustomOrder] = useState<boolean>(loadCustomOrder);

  // Migração única: a ordem que você tinha arrastado no painel vira a "Minha ordem" das etiquetas.
  useEffect(() => {
    const legacy = readLegacyPanelOrder();
    if (!legacy || tags.length === 0) return;
    const known = legacy.filter((id) => tags.some((t) => t.id === id));
    const rest = [...tags].sort((a, b) => a.order - b.order).map((t) => t.id).filter((id) => !known.includes(id));
    void reorderTags([...known, ...rest]).then(() => {
      markCustomOrderSaved();
      saveCustomOrder(true);
      setCustomOrder(true);
    });
  }, [tags]);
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
  const todayStats = useMemo(() => {
    const iso = toISODate(startOfDay(new Date()));
    const pending = (items ?? []).filter((i) => i.status !== 'concluido' && i.status !== 'aguardando');
    return {
      today: pending.filter((i) => i.dueDate === iso).length,
      overdue: pending.filter((i) => i.dueDate && i.dueDate < iso).length,
      priorities: pending.filter((i) => i.priorityDate === iso).length,
    };
  }, [items, tick]); // eslint-disable-line react-hooks/exhaustive-deps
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

  const now = new Date();
  const today = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).format(now);
  const greeting = now.getHours() < 5 ? 'Boa noite' : now.getHours() < 12 ? 'Bom dia' : now.getHours() < 18 ? 'Boa tarde' : 'Boa noite';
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
      <header className="relative z-10 space-y-3 rounded-b-3xl bg-white px-4 pt-[max(0.9rem,env(safe-area-inset-top))] pb-3 shadow-[0_6px_20px_rgba(15,23,42,0.06)] dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium tracking-wide text-sky-600 uppercase dark:text-sky-400">{today}</p>
            <h1 className="text-2xl leading-tight font-extrabold tracking-tight text-slate-900 dark:text-white">{greeting}</h1>
          </div>
          <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPanel('shutdown')}
            aria-label="Fechamento do dia"
            className="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-100 text-indigo-600 active:scale-95 dark:bg-slate-800 dark:text-indigo-300"
          >
            <Moon size={20} />
          </button>
          <button
            type="button"
            onClick={() => setPanel('settings')}
            aria-label="Ajustes"
            className="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-100 text-slate-600 active:scale-95 dark:bg-slate-800 dark:text-slate-300"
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
            className="w-full rounded-2xl bg-slate-100 py-2.5 pr-9 pl-10 text-base text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-300 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-800 dark:focus:ring-sky-800 [&::-webkit-search-cancel-button]:hidden"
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

        <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 py-1.5 [scrollbar-width:none]">
          {view === 'lista' && !searching && (
            <button
              type="button"
              onClick={backToPanel}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-slate-100 px-4 py-2 text-[15px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <LayoutGrid size={17} /> Painel
            </button>
          )}
          <button
            type="button"
            onClick={() => setPanel('filter')}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-[15px] font-medium ${
              nFilters
                ? 'bg-sky-600 text-white'
                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            <SlidersHorizontal size={17} /> Filtrar{nFilters ? ` · ${nFilters}` : ''}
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
            className="mx-3 mt-3 flex shrink-0 items-center gap-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-left text-white shadow-md shadow-indigo-600/25 active:scale-[0.99]"
          >
            <Moon size={20} className="shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">Hora de fechar o dia</span>
              <span className="block truncate text-xs text-indigo-100">Revise e escolha as prioridades de amanhã</span>
            </span>
            <ChevronRight size={18} className="shrink-0 opacity-80" />
          </button>
        )}
        {overdueDays !== null && !searching && (
          <div className="mx-3 mt-3 flex shrink-0 items-center gap-3 rounded-2xl bg-amber-100 px-4 py-2.5 text-amber-900 ring-1 ring-amber-200 dark:bg-amber-900/40 dark:text-amber-100 dark:ring-amber-800">
            <HardDriveDownload size={20} className="shrink-0" />
            <span className="min-w-0 flex-1 text-sm">
              <span className="block font-semibold">Faz {overdueDays} dias sem backup</span>
              <span className="block truncate text-xs opacity-80">Garanta suas notas em um toque</span>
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
              className="shrink-0 rounded-xl bg-amber-600 px-3 py-2 text-sm font-semibold text-white active:bg-amber-700"
            >
              Fazer agora
            </button>
          </div>
        )}
        {showPanel && items && (
          <TodaySummary
            today={todayStats.today}
            overdue={todayStats.overdue}
            priorities={todayStats.priorities}
            onToday={() => openList({ ...DEFAULT_FILTERS, date: 'hoje' })}
            onOverdue={() => openList({ ...DEFAULT_FILTERS, date: 'atrasados' })}
            onPriorities={() => openList(DEFAULT_FILTERS)}
          />
        )}
        {showPanel && items && (
          <div className="min-h-0 flex-1 p-3">
            <TagDashboard
              cards={cards}
              onOpen={(id) => openList({ ...DEFAULT_FILTERS, tags: [id] })}
              onReorder={(ids) => {
                // A ordem do painel é a "Minha ordem": os cartões mostrados vêm primeiro, o resto segue como estava.
                const rest = [...tags].sort((a, b) => a.order - b.order).map((t) => t.id).filter((id) => !ids.includes(id));
                void reorderTags([...ids, ...rest]);
                markCustomOrderSaved();
                saveCustomOrder(true);
                setCustomOrder(true);
              }}
            />
          </div>
        )}
        {!showPanel && items && total === 0 && <Empty filtered={searching || nFilters > 0} />}
        {!showPanel && total > 0 && (
          <div className="space-y-5 px-3 py-4">
            {groups.map((s) => (
              <section key={s.key} id={s.date ? `grupo-${s.date}` : undefined} className="scroll-mt-2">
                <h2 className={`mb-2 flex items-center gap-1.5 px-1 text-xs font-bold uppercase tracking-wider ${s.tone ?? 'text-slate-500 dark:text-slate-400'}`}>
                  {s.icon === 'star' && <Star size={13} className="fill-amber-400 text-amber-500" />}
                  {s.title}
                  <span className="rounded-full bg-slate-200/70 px-1.5 py-px text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">{s.entries.length}</span>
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

      <div className="relative">
        {toast && <Toast message={toast.message} actionLabel={toast.undo ? 'Desfazer' : undefined} onAction={undo} />}
      {showPanel && (
        <div className="px-3 pb-2">
          <button
            type="button"
            onClick={() => openList(DEFAULT_FILTERS)}
            className="flex w-full items-center justify-between rounded-2xl bg-gradient-to-r from-sky-600 to-indigo-600 px-4 py-3 text-left text-white shadow-md shadow-sky-700/25 active:scale-[0.99]"
          >
            <span className="font-semibold">Ver todas</span>
            <span className="flex items-center gap-1 text-sm text-sky-100">
              {pendingTotal} {pendingTotal === 1 ? 'nota' : 'notas'} <ChevronRight size={18} />
            </span>
          </button>
        </div>
      )}

      <QuickCapture
        tags={tags}
        initialText={sharedText}
        defaultTagIds={view === 'lista' && !searching && filters.tags.length ? [filters.tags[0]] : []}
        onSaved={(title, names) => showToast({ message: names.length ? `Anotado em ${names.join(', ')}: ${title}` : `Anotado: ${title}` })}
      />
      </div>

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
          customOrder={customOrder}
          panelIds={cards.map((c) => c.tag.id)}
          onCustomizeOrder={() => {
            saveCustomOrder(true);
            setCustomOrder(true);
          }}
          onResetOrder={() => {
            saveCustomOrder(false);
            setCustomOrder(false);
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
