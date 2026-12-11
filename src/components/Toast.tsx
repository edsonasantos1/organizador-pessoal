interface Props {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

/** Aviso curto. Fica logo acima da área de anotação, sem cobrir o campo de digitar. */
export function Toast({ message, actionLabel, onAction }: Props) {
  return (
    <div role="status" className="pointer-events-none absolute inset-x-0 bottom-full z-20 mb-2 flex justify-center px-4">
      <div className="pointer-events-auto flex max-w-full items-center gap-4 rounded-2xl bg-slate-900/95 px-4 py-2.5 text-sm text-white shadow-lg backdrop-blur dark:bg-white/95 dark:text-slate-900">
        <span className="min-w-0 flex-1 truncate">{message}</span>
        {actionLabel && onAction && (
          <button type="button" onClick={onAction} className="shrink-0 font-semibold text-sky-300 active:text-sky-100 dark:text-sky-700">
            {actionLabel}
          </button>
        )}
      </div>
    </div>
  );
}
