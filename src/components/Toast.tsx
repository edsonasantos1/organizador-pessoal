interface Props {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function Toast({ message, actionLabel, onAction }: Props) {
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-28 z-20 flex justify-center px-4">
      <div className="pointer-events-auto flex max-w-md items-center gap-4 rounded-xl bg-slate-900 px-4 py-3 text-sm text-white shadow-lg dark:bg-slate-100 dark:text-slate-900">
        <span className="min-w-0 flex-1 truncate">{message}</span>
        {actionLabel && onAction && (
          <button type="button" onClick={onAction} className="font-semibold text-sky-300 active:text-sky-100 dark:text-sky-700">
            {actionLabel}
          </button>
        )}
      </div>
    </div>
  );
}
