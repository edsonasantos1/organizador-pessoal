import type { OrganizerItem } from '../types/organizer';
import type { ItemGroups } from '../hooks/useItems';
import { ItemCard } from './ItemCard';

interface Props {
  groups: ItemGroups;
  onComplete: (item: OrganizerItem) => void;
  onDelete: (item: OrganizerItem) => void;
}

/** Lista simples agrupada por quando cada item precisa de atenção. No passo 2 vira a tela "Minha Semana". */
export function ItemList({ groups, onComplete, onDelete }: Props) {
  const sections: Array<{ title: string; items: OrganizerItem[]; showDate?: boolean; tone?: string }> = [
    { title: 'Atrasados', items: groups.overdue, showDate: true, tone: 'text-rose-700' },
    { title: 'Hoje', items: groups.today },
    { title: 'Amanhã', items: groups.tomorrow },
    { title: 'Próximos dias', items: groups.upcoming, showDate: true },
    { title: 'Sem data', items: groups.noDate },
  ];
  const total = sections.reduce((n, s) => n + s.items.length, 0);

  if (total === 0) {
    return (
      <div className="px-6 pt-16 text-center text-slate-500">
        <p className="text-lg font-medium text-slate-700">Nada pendente por aqui.</p>
        <p className="mt-2 text-sm">
          Anote o que está na sua cabeça no campo abaixo. Escreva a data do seu jeito: "amanhã 14h", "sexta", "dia 20",
          "toda quarta 19h30". Use # para o contexto: #faculdade, #clt, #igreja, #saude.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5 px-3 py-4">
      {sections
        .filter((s) => s.items.length > 0)
        .map((s) => (
          <section key={s.title}>
            <h2 className={`mb-2 px-1 text-xs font-semibold uppercase tracking-wide ${s.tone ?? 'text-slate-500'}`}>
              {s.title} <span className="font-normal text-slate-400">· {s.items.length}</span>
            </h2>
            <ul className="space-y-2">
              {s.items.map((item) => (
                <ItemCard key={item.id} item={item} showDate={s.showDate} onComplete={onComplete} onDelete={onDelete} />
              ))}
            </ul>
          </section>
        ))}
    </div>
  );
}
