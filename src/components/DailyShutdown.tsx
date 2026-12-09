import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, HardDrive, Hourglass, Moon, Repeat, Star } from 'lucide-react';
import type { OrganizerItem } from '../types/organizer';
import { completeItem, updateItem } from '../db/database';
import { addDays, friendlyDate, startOfDay, toISODate } from '../lib/dates';
import { nextOccurrence } from '../lib/recurrence';
import { markShutdownDone } from '../lib/shutdown';
import { getFrequency, listBackups } from '../lib/backup';
import { Sheet } from './Sheet';

interface Props {
  items: OrganizerItem[];
  onClose: () => void;
}

const MAX_PRIORITIES = 3;
const label = 'mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400';
const row = 'flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800';

/** Revisão antes de dormir: resolver o que ficou de hoje, ver amanhã, escolher 3 prioridades e soltar o resto. */
export function DailyShutdown({ items, onClose }: Props) {
  const [finished, setFinished] = useState(false);
  const [lastBackup, setLastBackup] = useState<number | null>(null);
  useEffect(() => {
    void listBackups().then((l) => setLastBackup(l[0]?.createdAt ?? null)).catch(() => undefined);
  }, []);
  const now = new Date();
  const today = toISODate(startOfDay(now));
  const tomorrow = toISODate(addDays(now, 1));

  const pending = items.filter((i) => i.status !== 'concluido');
  const leftToday = pending.filter((i) => i.status !== 'aguardando' && i.dueDate && i.dueDate <= today);
  const doneToday = items.filter((i) => i.status === 'concluido' && i.completedAt && toISODate(new Date(i.completedAt)) === today).length;
  const tomorrowItems = pending.filter((i) => {
    if (i.dueDate === tomorrow) return true;
    // Repetição que também cai amanhã.
    return Boolean(i.recurrence && i.dueDate && i.dueDate <= today && nextOccurrence(i.recurrence, i.dueDate < today ? today : i.dueDate) === tomorrow);
  });
  const waiting = pending.filter((i) => i.status === 'aguardando');

  // Candidatas a prioridade: o que está para amanhã, atrasado, de hoje, da semana e sem data.
  const candidates = useMemo(() => {
    const in7 = toISODate(addDays(now, 7));
    const rank = (i: OrganizerItem) => (i.priorityDate === tomorrow ? 0 : i.dueDate === tomorrow ? 1 : i.dueDate && i.dueDate <= today ? 2 : i.dueDate ? 3 : 4);
    return pending
      .filter((i) => i.status !== 'aguardando' && (!i.dueDate || i.dueDate <= in7))
      .sort((a, b) => rank(a) - rank(b) || (a.dueDate ?? '9').localeCompare(b.dueDate ?? '9'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);
  const chosen = pending.filter((i) => i.priorityDate === tomorrow).length;

  const togglePriority = (i: OrganizerItem) => {
    if (i.priorityDate === tomorrow) void updateItem(i.id, { priorityDate: undefined });
    else if (chosen < MAX_PRIORITIES) void updateItem(i.id, { priorityDate: tomorrow });
  };

  const finish = () => {
    markShutdownDone();
    setFinished(true);
  };

  if (finished) {
    return (
      <Sheet title="Fechamento do dia" onClose={onClose} full>
        <div className="flex h-full flex-col items-center justify-center px-6 text-center">
          <Moon size={48} className="text-sky-500" />
          <p className="mt-4 text-xl font-semibold text-slate-900 dark:text-slate-100">Dia encerrado.</p>
          <p className="mt-2 text-slate-600 dark:text-slate-300">
            Tudo o que importa está anotado. Amanhã você começa pelas suas prioridades. Bom descanso.
          </p>
          <button type="button" onClick={onClose} className="mt-8 rounded-xl bg-sky-600 px-8 py-3 font-semibold text-white">
            Fechar
          </button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet
      title="Fechamento do dia"
      onClose={onClose}
      full
      footer={
        <button type="button" onClick={finish} className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 py-3 font-semibold text-white active:bg-sky-700">
          <Moon size={18} /> Encerrar o dia
        </button>
      }
    >
      <div className="space-y-7">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {doneToday > 0 ? `Você concluiu ${doneToday} ${doneToday === 1 ? 'item' : 'itens'} hoje. ` : ''}
          Revise rapidinho e deixe sua cabeça livre para descansar.
        </p>

        <section>
          <h3 className={label}>1. O que ficou de hoje</h3>
          {leftToday.length === 0 ? (
            <p className="text-sm text-emerald-700 dark:text-emerald-400">Nada pendente de hoje.</p>
          ) : (
            <ul className="space-y-2">
              {leftToday.map((i) => (
                <li key={i.id} className={row}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] text-slate-900 dark:text-slate-100">{i.title}</p>
                    {i.dueDate! < today && <p className="text-xs text-rose-600 dark:text-rose-400">{friendlyDate(i.dueDate!)}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => void completeItem(i)}
                    aria-label={`Concluir ${i.title}`}
                    className="flex h-9 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-xs font-semibold text-white"
                  >
                    <Check size={14} /> Feito
                  </button>
                  <button
                    type="button"
                    onClick={() => void updateItem(i.id, { dueDate: tomorrow })}
                    aria-label={`Passar ${i.title} para amanhã`}
                    className="flex h-9 items-center gap-1 rounded-lg bg-slate-200 px-2.5 text-xs font-semibold text-slate-800 dark:bg-slate-700 dark:text-slate-100"
                  >
                    Amanhã <ArrowRight size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h3 className={label}>2. Amanhã</h3>
          {tomorrowItems.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">Nada marcado para amanhã.</p>
          ) : (
            <ul className="space-y-1">
              {tomorrowItems
                .sort((a, b) => (a.dueTime ?? '99').localeCompare(b.dueTime ?? '99'))
                .map((i) => (
                  <li key={i.id} className="flex items-center gap-2 text-[15px] text-slate-800 dark:text-slate-200">
                    <span className="w-12 shrink-0 text-xs text-slate-500 dark:text-slate-400">{i.dueTime ?? ''}</span>
                    <span className="min-w-0 flex-1 truncate">{i.title}</span>
                    {i.recurrence && <Repeat size={14} className="text-purple-500" />}
                  </li>
                ))}
            </ul>
          )}
        </section>

        <section>
          <h3 className={label}>
            3. Suas 3 prioridades de amanhã <span className="font-normal normal-case">({chosen}/{MAX_PRIORITIES})</span>
          </h3>
          <p className="mb-2 text-sm text-slate-500 dark:text-slate-400">Toque na estrela. Elas aparecem no topo da tela amanhã.</p>
          {candidates.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">Nenhuma pendência para escolher.</p>
          ) : (
            <ul className="space-y-1.5">
              {candidates.map((i) => {
                const on = i.priorityDate === tomorrow;
                const blocked = !on && chosen >= MAX_PRIORITIES;
                return (
                  <li key={i.id}>
                    <button
                      type="button"
                      onClick={() => togglePriority(i)}
                      disabled={blocked}
                      aria-pressed={on}
                      className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left transition ${
                        on ? 'bg-amber-50 ring-1 ring-amber-300 dark:bg-amber-950/50 dark:ring-amber-700' : 'bg-slate-50 dark:bg-slate-800'
                      } ${blocked ? 'opacity-40' : ''}`}
                    >
                      <Star size={18} className={on ? 'shrink-0 fill-amber-400 text-amber-500' : 'shrink-0 text-slate-400'} />
                      <span className="min-w-0 flex-1 truncate text-[15px] text-slate-900 dark:text-slate-100">{i.title}</span>
                      <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">{i.dueDate ? friendlyDate(i.dueDate) : 'sem data'}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section>
          <h3 className={label}>
            <Hourglass size={13} /> 4. Aguardando
          </h3>
          {waiting.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">Nada esperando por outras pessoas.</p>
          ) : (
            <>
              <p className="mb-2 text-sm text-slate-500 dark:text-slate-400">Está tudo anotado. Não precisa ficar na sua cabeça.</p>
              <ul className="space-y-1">
                {waiting.map((i) => (
                  <li key={i.id} className="text-[15px] text-slate-800 dark:text-slate-200">
                    {i.title}
                    {i.waitingFor && <span className="text-slate-500 dark:text-slate-400"> · {i.waitingFor}</span>}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section className="flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-3 text-sm text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          <HardDrive size={18} className="mt-0.5 shrink-0" />
          <span>
            Tudo está salvo neste celular.{' '}
            {lastBackup
              ? `Último backup: ${new Intl.DateTimeFormat('pt-BR', { weekday: 'long', hour: '2-digit', minute: '2-digit' }).format(lastBackup)}.`
              : getFrequency() === 'manual'
                ? 'Nenhum backup ainda. Faça um em Ajustes.'
                : 'O primeiro backup automático acontece de madrugada.'}
          </span>
        </section>
      </div>
    </Sheet>
  );
}
