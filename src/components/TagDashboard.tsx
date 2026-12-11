import { useState } from 'react';
import {
  DndContext, MouseSensor, TouchSensor, KeyboardSensor, closestCenter, useSensor, useSensors, type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { TagStats } from '../lib/dashboard';
import { TAG_CARD } from '../lib/tags';

interface Props {
  cards: TagStats[];
  onOpen: (tagId: string) => void;
  onReorder: (ids: string[]) => void;
}

function Card({ s, onOpen }: { s: TagStats; onOpen: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: s.tag.id });
  return (
    <button
      ref={setNodeRef}
      type="button"
      onClick={onOpen}
      {...attributes}
      {...listeners}
      aria-roledescription="cartão arrastável"
      aria-label={`${s.tag.name}: ${s.total} ${s.total === 1 ? 'nota' : 'notas'}. Toque para ver, segure e arraste para mudar a ordem.`}
      style={{ transform: CSS.Transform.toString(transform), transition, touchAction: 'manipulation' }}
      className={`relative flex min-h-0 flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br p-2.5 text-left shadow-sm ring-1 ring-black/5 transition select-none active:scale-[0.97] dark:ring-white/10 ${
        TAG_CARD[s.tag.color]
      } ${isDragging ? 'z-10 scale-105 shadow-xl' : ''} ${s.total === 0 ? 'opacity-70' : ''}`}
    >
      <span className="line-clamp-3 text-[14.5px] leading-[1.15] font-semibold break-words hyphens-auto">{s.tag.name}</span>
      <span className="flex items-end justify-between gap-1">
        <span className="text-3xl leading-none font-extrabold tracking-tight tabular-nums">{s.total}</span>
        <span className="flex min-w-0 flex-col items-end gap-0.5">
          {s.overdue > 0 && (
            <span className="rounded-full bg-rose-600 px-1.5 py-px text-[10px] font-bold text-white" title="Atrasadas">
              {s.overdue} atras.
            </span>
          )}
          {s.today > 0 && (
            <span className="rounded-full bg-amber-500 px-1.5 py-px text-[10px] font-bold text-white" title="Para hoje">
              {s.today} hoje
            </span>
          )}
        </span>
      </span>
    </button>
  );
}

/** Painel com até 9 cartões (grade 3×3) de etiquetas. Toque abre as notas da etiqueta; segurar e arrastar muda a ordem. */
export function TagDashboard({ cards, onOpen, onReorder }: Props) {
  const [ids, setIds] = useState<string[] | null>(null);
  const order = ids && ids.length === cards.length && ids.every((id) => cards.some((c) => c.tag.id === id))
    ? ids.map((id) => cards.find((c) => c.tag.id === id)!)
    : cards;

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const current = order.map((c) => c.tag.id);
    const next = arrayMove(current, current.indexOf(String(active.id)), current.indexOf(String(over.id)));
    setIds(next);
    onReorder(next);
  };

  if (cards.length === 0) {
    return (
      <p className="px-6 pt-10 text-center text-sm text-slate-500 dark:text-slate-400">
        Crie etiquetas em Ajustes para ver o painel.
      </p>
    );
  }

  // Grade de 3 colunas com linhas da mesma altura ocupando a área disponível.
  const rows = Math.max(Math.ceil(order.length / 3), 1);
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={order.map((c) => c.tag.id)} strategy={rectSortingStrategy}>
        <div className="grid h-full grid-cols-3 gap-2" style={{ gridTemplateRows: `repeat(${rows}, minmax(5rem, 1fr))` }}>
          {order.map((s) => (
            <Card key={s.tag.id} s={s} onOpen={() => onOpen(s.tag.id)} />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
