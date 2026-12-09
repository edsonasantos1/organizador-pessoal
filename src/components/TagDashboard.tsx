import { useState } from 'react';
import {
  DndContext, MouseSensor, TouchSensor, KeyboardSensor, closestCenter, useSensor, useSensors, type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import type { TagStats } from '../lib/dashboard';
import { TAG_CLASSES } from '../lib/tags';

interface Props {
  cards: TagStats[];
  onOpen: (tagId: string) => void;
  onReorder: (ids: string[]) => void;
}

function Card({ s, wide, onOpen }: { s: TagStats; wide: boolean; onOpen: () => void }) {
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
      className={`relative flex min-h-0 flex-col justify-between overflow-hidden rounded-2xl p-3 text-left shadow-sm ring-1 ring-black/5 transition-shadow select-none active:brightness-95 dark:ring-white/10 ${
        TAG_CLASSES[s.tag.color]
      } ${wide ? 'col-span-2' : ''} ${isDragging ? 'z-10 scale-105 shadow-xl' : ''}`}
    >
      <span className="flex items-start justify-between gap-1">
        <span className="line-clamp-2 text-sm leading-tight font-semibold">{s.tag.name}</span>
        <GripVertical size={14} className="shrink-0 opacity-40" aria-hidden />
      </span>
      <span className="flex items-end justify-between gap-2">
        <span className="text-3xl leading-none font-bold tabular-nums">{s.total}</span>
        <span className="text-right text-[11px] leading-tight font-medium opacity-80">
          {s.overdue > 0 && <span className="block text-rose-700 dark:text-rose-300">{s.overdue} {s.overdue === 1 ? 'atrasada' : 'atrasadas'}</span>}
          {s.today > 0 && <span className="block">{s.today} hoje</span>}
        </span>
      </span>
    </button>
  );
}

/** Painel com até 7 cartões de etiquetas. Toque abre as notas da etiqueta; segurar e arrastar muda a ordem. */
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

  // Grade de 2 colunas; com número ímpar de cartões, o primeiro ocupa a linha toda.
  const rows = Math.ceil(order.length / 2);
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={order.map((c) => c.tag.id)} strategy={rectSortingStrategy}>
        <div className="grid h-full grid-cols-2 gap-2.5" style={{ gridTemplateRows: `repeat(${rows}, minmax(5.5rem, 1fr))` }}>
          {order.map((s, i) => (
            <Card key={s.tag.id} s={s} wide={i === 0 && order.length % 2 === 1} onOpen={() => onOpen(s.tag.id)} />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
