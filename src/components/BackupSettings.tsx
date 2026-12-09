import { useEffect, useRef, useState } from 'react';
import { Bell, BellOff, HardDriveDownload, RotateCcw, Share2, Upload } from 'lucide-react';
import {
  KIND_LABELS, backupSupported, enableBackupReminders, exportBackup, getFrequency, importBackupFile, listBackups, restoreBackup, setFrequency,
  writeBackup, type BackupFrequency, type BackupInfo,
} from '../lib/backup';

const label = 'mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400';
const FREQS: Array<{ id: BackupFrequency; label: string }> = [
  { id: 'semanal', label: 'Semanal' },
  { id: 'diario', label: 'Diário' },
  { id: 'manual', label: 'Manual' },
];

function when(ts: number): string {
  return new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(ts);
}

export function BackupSettings({ onMessage }: { onMessage: (m: string) => void }) {
  const [freq, setFreq] = useState<BackupFrequency>(getFrequency);
  const [list, setList] = useState<BackupInfo[]>([]);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [perm, setPerm] = useState<NotificationPermission | 'unsupported'>(
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
  );

  const refresh = () => void listBackups().then(setList);
  useEffect(refresh, []);

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    try {
      await fn();
      if (ok) onMessage(ok);
    } catch (e) {
      onMessage((e as Error).message || 'Algo deu errado.');
    } finally {
      setBusy(false);
      setConfirm(null);
      refresh();
    }
  };

  if (!backupSupported()) {
    return <p className="text-sm text-slate-500">Este navegador não permite backup no aparelho. Use o Chrome atualizado.</p>;
  }

  return (
    <div>
      <span className={label}>Backup no aparelho</span>
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
        {FREQS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={freq === f.id}
            onClick={() => {
              setFrequency(f.id);
              setFreq(f.id);
            }}
            className={`rounded-lg py-2 text-sm font-medium ${
              freq === f.id ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-600 dark:text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
        {freq === 'manual'
          ? 'Backup só quando você tocar em "Fazer backup agora".'
          : `Feito ${freq === 'diario' ? 'todo dia' : 'uma vez por semana'} de madrugada (na primeira vez que você abrir o app depois das 3h). Ficam guardados os 2 mais recentes de cada tipo.`}
      </p>

      <div className="mt-3 flex items-start gap-3 rounded-xl bg-slate-50 px-3 py-3 dark:bg-slate-800">
        {perm === 'granted' ? <Bell size={18} className="mt-0.5 shrink-0 text-emerald-600" /> : <BellOff size={18} className="mt-0.5 shrink-0 text-slate-400" />}
        <div className="flex-1 text-sm text-slate-600 dark:text-slate-300">
          <p className="font-medium text-slate-900 dark:text-slate-100">Aviso semanal de backup</p>
          {perm === 'granted' && <p>Ativado. Se ficar 7 dias sem backup, você recebe uma notificação (no máximo uma por semana).</p>}
          {perm === 'default' && <p>Receba uma notificação se ficar 7 dias sem backup.</p>}
          {perm === 'denied' && <p>Notificações bloqueadas. Libere em Configurações do Android → Apps → Organizador → Notificações. O aviso continua aparecendo dentro do app.</p>}
          {perm === 'unsupported' && <p>Este navegador não mostra notificações. O aviso aparece dentro do app.</p>}
        </div>
        {perm === 'default' && (
          <button
            type="button"
            onClick={() => void enableBackupReminders().then(setPerm)}
            className="shrink-0 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white"
          >
            Ativar
          </button>
        )}
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={() => void run(() => writeBackup('manual'), 'Backup feito.')}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
      >
        <HardDriveDownload size={18} /> Fazer backup agora
      </button>

      <ul className="mt-3 space-y-2">
        {list.length === 0 && <li className="text-sm text-slate-500 dark:text-slate-400">Nenhum backup ainda.</li>}
        {list.map((b) => (
          <li key={b.name} className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{KIND_LABELS[b.kind]}</span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {when(b.createdAt)} · {b.notes} {b.notes === 1 ? 'nota' : 'notas'}
              </span>
            </div>
            <div className="mt-2 flex gap-2">
              {confirm === b.name ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void run(() => restoreBackup(b.name), 'Backup restaurado.')}
                  className="flex-1 rounded-lg bg-rose-600 py-1.5 text-xs font-semibold text-white"
                >
                  Substituir dados atuais?
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setConfirm(b.name);
                    setTimeout(() => setConfirm((c) => (c === b.name ? null : c)), 4000);
                  }}
                  className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-slate-200 py-1.5 text-xs font-semibold text-slate-800 dark:bg-slate-700 dark:text-slate-100"
                >
                  <RotateCcw size={14} /> Restaurar
                </button>
              )}
              <button
                type="button"
                onClick={() => void run(() => exportBackup(b.name))}
                className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-slate-200 py-1.5 text-xs font-semibold text-slate-800 dark:bg-slate-700 dark:text-slate-100"
              >
                <Share2 size={14} /> Salvar cópia
              </button>
            </div>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-400 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200"
      >
        <Upload size={16} /> Restaurar de um arquivo
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void run(() => importBackupFile(f), 'Backup restaurado.');
        }}
      />
      <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
        Os backups ficam guardados dentro do app. Se você trocar de celular ou limpar os dados do Chrome, eles somem junto. Por
        isso, de vez em quando, use "Salvar cópia" para mandar um arquivo para Downloads ou para o seu Drive.
      </p>
    </div>
  );
}
