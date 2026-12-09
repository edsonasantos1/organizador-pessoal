import type { SimpleStatus, Tag } from '../types/organizer';
import { SIMPLE_STATUS_LABELS } from '../types/organizer';
import { DATE_FILTER_LABELS, DEFAULT_FILTERS, type DateFilter, type Filters } from '../lib/filter';
import { Sheet } from './Sheet';
import { TagChip } from './TagChip';

interface Props {
  filters: Filters;
  tags: Tag[];
  onChange: (f: Filters) => void;
  onClose: () => void;
}

const label = 'mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400';

function Option({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full px-3 py-1.5 text-sm font-medium transition active:scale-95 ${
        active ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
      }`}
    >
      {children}
    </button>
  );
}

export function FilterSheet({ filters, tags, onChange, onClose }: Props) {
  const set = (c: Partial<Filters>) => onChange({ ...filters, ...c });
  const statuses: Array<SimpleStatus | 'todos'> = ['afazer', 'aguardando', 'concluido', 'todos'];

  return (
    <Sheet
      title="Filtrar notas"
      onClose={onClose}
      footer={
        <div className="flex justify-between">
          <button
            type="button"
            onClick={() => onChange(DEFAULT_FILTERS)}
            className="rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 active:bg-slate-100 dark:text-slate-300 dark:active:bg-slate-800"
          >
            Limpar filtros
          </button>
          <button type="button" onClick={onClose} className="rounded-xl bg-sky-600 px-6 py-2.5 text-sm font-semibold text-white">
            Ver notas
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        <section>
          <span className={label}>Status</span>
          <div className="flex flex-wrap gap-2">
            {statuses.map((s) => (
              <Option key={s} active={filters.status === s} onClick={() => set({ status: s })}>
                {s === 'todos' ? 'Todos' : SIMPLE_STATUS_LABELS[s]}
              </Option>
            ))}
          </div>
        </section>
        <section>
          <span className={label}>Data</span>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(DATE_FILTER_LABELS) as DateFilter[]).map((d) => (
              <Option key={d} active={filters.date === d} onClick={() => set({ date: d })}>
                {DATE_FILTER_LABELS[d]}
              </Option>
            ))}
          </div>
        </section>
        <section>
          <span className={label}>Etiquetas {filters.tags.length === 0 && <span className="font-normal normal-case">(todas)</span>}</span>
          <div className="flex flex-wrap gap-2">
            {tags.map((t) => (
              <TagChip
                key={t.id}
                tag={t}
                size="md"
                selected={filters.tags.includes(t.id)}
                onClick={() =>
                  set({ tags: filters.tags.includes(t.id) ? filters.tags.filter((x) => x !== t.id) : [...filters.tags, t.id] })
                }
              />
            ))}
          </div>
        </section>
      </div>
    </Sheet>
  );
}
