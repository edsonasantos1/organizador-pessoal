import type { Tag } from '../types/organizer';
import { TAG_CLASSES } from '../lib/tags';

interface Props {
  tag: Tag;
  selected?: boolean;
  onClick?: () => void;
  size?: 'sm' | 'md';
}

export function TagChip({ tag, selected, onClick, size = 'sm' }: Props) {
  const base = size === 'sm' ? 'px-1.5 py-px text-xs' : 'px-3 py-1.5 text-sm';
  const cls = `inline-flex items-center rounded-full font-medium ${base} ${TAG_CLASSES[tag.color]}`;
  if (!onClick) return <span className={cls}>{tag.name}</span>;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`${cls} transition active:scale-95 ${
        selected ? 'ring-2 ring-sky-500 ring-offset-1 dark:ring-offset-slate-900' : 'opacity-60'
      }`}
    >
      {tag.name}
    </button>
  );
}
