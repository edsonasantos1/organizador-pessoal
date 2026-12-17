import { db, getMeta, setMeta } from '../db/database';
import type { Attachment, OrganizerItem, Tag } from '../types/organizer';

/**
 * Backup no próprio aparelho, em arquivos JSON na área de arquivos do app (Origin Private File System).
 * Cada tipo (diário, semanal, manual, segurança) guarda só o arquivo mais recente: um backup novo substitui o anterior.
 * Fotos e áudios das anotações vão junto, em base64.
 */
export type BackupKind = 'diario' | 'semanal' | 'manual' | 'seguranca';
export type BackupFrequency = 'semanal' | 'diario' | 'manual';

export const KIND_LABELS: Record<BackupKind, string> = {
  diario: 'Diário',
  semanal: 'Semanal',
  manual: 'Manual',
  seguranca: 'Antes da última restauração',
};

const FREQ_KEY = 'organizador.backup.frequencia';
const LAST_KEY = 'organizador.backup.ultimo.';
const DIR = 'backups';
const BACKUP_HOUR = 3; // madrugada
const DAY = 86_400_000;

export interface BackupPayload {
  app: 'organizador-pessoal';
  version: number;
  kind: BackupKind;
  createdAt: number;
  items: OrganizerItem[];
  tags: Tag[];
  /** Anexos com o conteúdo em base64 (a partir da versão 3). */
  attachments?: BackupAttachment[];
}

type BackupAttachment = Omit<Attachment, 'blob'> & { data: string };

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

function base64ToBlob(data: string, mime: string): Blob {
  const bin = atob(data);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export interface BackupInfo {
  name: string;
  kind: BackupKind;
  createdAt: number;
  notes: number;
  size: number;
}

export function backupSupported(): boolean {
  return typeof navigator !== 'undefined' && Boolean(navigator.storage?.getDirectory);
}

export function getFrequency(): BackupFrequency {
  return (localStorage.getItem(FREQ_KEY) as BackupFrequency | null) ?? 'semanal';
}

export function setFrequency(f: BackupFrequency): void {
  localStorage.setItem(FREQ_KEY, f);
}

async function dir(): Promise<FileSystemDirectoryHandle> {
  const root = await navigator.storage.getDirectory();
  return root.getDirectoryHandle(DIR, { create: true });
}

async function readFile(name: string): Promise<File | null> {
  try {
    const h = await (await dir()).getFileHandle(name);
    return await h.getFile();
  } catch {
    return null;
  }
}

async function snapshot(kind: BackupKind): Promise<BackupPayload> {
  const [items, tags, atts] = await Promise.all([db.items.toArray(), db.tags.toArray(), db.attachments.toArray()]);
  const live = new Set(items.filter((i) => !i.deleted).map((i) => i.id));
  const attachments = await Promise.all(
    atts
      .filter((a) => live.has(a.itemId))
      .map(async ({ blob, ...rest }) => ({ ...rest, data: await blobToBase64(blob) })),
  );
  return { app: 'organizador-pessoal', version: 3, kind, createdAt: Date.now(), items, tags, attachments };
}

const fileFor = (kind: BackupKind) => `backup-${kind}.json`;

/** Grava o backup do tipo indicado, substituindo o anterior do mesmo tipo. */
export async function writeBackup(kind: BackupKind): Promise<BackupInfo> {
  const payload = await snapshot(kind);
  const text = JSON.stringify(payload);
  const folder = await dir();
  const target = fileFor(kind);
  const handle = await folder.getFileHandle(target, { create: true });
  const w = await handle.createWritable();
  await w.write(text);
  await w.close();
  // Versões antigas guardavam 2 por tipo (backup-<tipo>-1.json e -2.json): remove depois de gravar o novo.
  for (const old of [`backup-${kind}-1.json`, `backup-${kind}-2.json`]) {
    await folder.removeEntry(old).catch(() => undefined);
  }
  localStorage.setItem(LAST_KEY + kind, String(payload.createdAt));
  if (kind !== 'seguranca') await setMeta('lastBackupAt', payload.createdAt);
  return { name: target, kind, createdAt: payload.createdAt, notes: payload.items.filter((i) => !i.deleted).length, size: text.length };
}

export async function listBackups(): Promise<BackupInfo[]> {
  if (!backupSupported()) return [];
  const out: BackupInfo[] = [];
  for await (const [name, handle] of (await dir()).entries()) {
    if (handle.kind !== 'file' || !name.endsWith('.json')) continue;
    const file = await (handle as FileSystemFileHandle).getFile();
    try {
      const p = JSON.parse(await file.text()) as BackupPayload;
      out.push({ name, kind: p.kind, createdAt: p.createdAt, notes: p.items.filter((i) => !i.deleted).length, size: file.size });
    } catch {
      // arquivo corrompido: ignora
    }
  }
  return out.sort((a, b) => b.createdAt - a.createdAt);
}

function validate(p: unknown): BackupPayload {
  const b = p as BackupPayload;
  if (!b || b.app !== 'organizador-pessoal' || !Array.isArray(b.items) || !Array.isArray(b.tags)) {
    throw new Error('Este arquivo não é um backup do Organizador.');
  }
  return b;
}

async function replaceAll(b: BackupPayload): Promise<void> {
  if ((await db.items.count()) > 0) await writeBackup('seguranca');
  const attachments = b.attachments?.map(({ data, ...rest }) => ({ ...rest, blob: base64ToBlob(data, rest.mime) }));
  await db.transaction('rw', db.items, db.tags, db.attachments, async () => {
    await db.items.clear();
    await db.tags.clear();
    await db.tags.bulkPut(b.tags);
    await db.items.bulkPut(b.items.map((i) => ({ ...i, tags: i.tags ?? [] })));
    // Backups antigos não têm anexos: nesse caso os anexos atuais ficam como estão.
    if (attachments) {
      await db.attachments.clear();
      await db.attachments.bulkPut(attachments);
    }
  });
}

/** Substitui os dados atuais pelo backup. Antes, guarda o estado atual como "Antes da última restauração". */
export async function restoreBackup(name: string): Promise<void> {
  const f = await readFile(name);
  if (!f) throw new Error('Backup não encontrado.');
  await replaceAll(validate(JSON.parse(await f.text())));
}

export async function importBackupFile(file: File): Promise<void> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    throw new Error('Não foi possível ler este arquivo.');
  }
  await replaceAll(validate(parsed));
}

function fileName(createdAt: number): string {
  const d = new Date(createdAt);
  const p = (n: number) => String(n).padStart(2, '0');
  return `organizador-backup-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`;
}

/** Envia uma cópia para fora do app (Downloads, Google Drive, WhatsApp...) pelo menu Compartilhar, ou baixa o arquivo. */
export async function exportBackup(name?: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  let text: string;
  let createdAt: number;
  if (name) {
    const f = await readFile(name);
    if (!f) throw new Error('Backup não encontrado.');
    text = await f.text();
    createdAt = (JSON.parse(text) as BackupPayload).createdAt;
  } else {
    const p = await snapshot('manual');
    text = JSON.stringify(p);
    createdAt = p.createdAt;
  }
  const file = new File([text], fileName(createdAt), { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Backup do Organizador' });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return 'downloaded';
}

/** Horário de backup mais recente que já passou (hoje às 3h, ou ontem às 3h se ainda não deu 3h). */
function lastSlot(now: Date): number {
  const s = new Date(now.getFullYear(), now.getMonth(), now.getDate(), BACKUP_HOUR);
  return now.getTime() >= s.getTime() ? s.getTime() : s.getTime() - DAY;
}

/**
 * Faz o backup agendado se estiver na hora. Um app web não roda com o celular parado,
 * então o backup acontece na primeira vez que o app é aberto depois das 3h do dia previsto.
 */
export async function runScheduledBackupIfDue(now = new Date()): Promise<BackupInfo | null> {
  const freq = getFrequency();
  if (freq === 'manual' || !backupSupported()) return null;
  const kind: BackupKind = freq;
  const last = Number(localStorage.getItem(LAST_KEY + kind) ?? 0);
  const slot = lastSlot(now);
  const due = kind === 'diario' ? last < slot : last < slot - 6 * DAY;
  if (!due) return null;
  // Nunca troca um backup bom por um banco vazio.
  if ((await db.items.filter((i) => !i.deleted).count()) === 0) return null;
  return writeBackup(kind);
}

// ---------- Aviso de backup atrasado ----------

export const REMINDER_DAYS = 7;

/** Data do último backup (de qualquer tipo, exceto o de segurança). */
export async function lastBackupAt(): Promise<number> {
  const meta = await getMeta('lastBackupAt');
  if (meta) return meta;
  // Backups feitos antes desta versão: procura nos arquivos.
  const list = (await listBackups()).filter((b) => b.kind !== 'seguranca');
  const last = list[0]?.createdAt ?? 0;
  if (last) await setMeta('lastBackupAt', last);
  return last;
}

/**
 * Dias sem backup, ou null se não há motivo para avisar.
 * Sem nenhum backup, conta a partir da primeira nota (só avisa quem já usa o app há 7 dias).
 */
export async function backupOverdueDays(now = Date.now()): Promise<number | null> {
  let since = await lastBackupAt();
  if (!since) {
    const first = await db.items.orderBy('updatedAt').first();
    if (!first) return null;
    since = Math.min(...(await db.items.toArray()).map((i) => i.createdAt));
  }
  const days = Math.floor((now - since) / DAY);
  return days >= REMINDER_DAYS ? days : null;
}

/** Notificação do Android no máximo uma vez por semana. */
export async function notifyBackupOverdue(days: number, now = Date.now()): Promise<boolean> {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
  const lastReminder = (await getMeta('lastReminderAt')) ?? 0;
  if (now - lastReminder < REMINDER_DAYS * DAY) return false;
  const reg = await navigator.serviceWorker?.getRegistration();
  const title = 'Organizador: faça um backup';
  const body = `Faz ${days} dias sem backup das suas notas. Toque para abrir e fazer agora.`;
  if (reg) await reg.showNotification(title, { body, icon: 'pwa-192x192.png', badge: 'pwa-192x192.png', tag: 'backup', data: { url: './?backup' } });
  else new Notification(title, { body });
  await setMeta('lastReminderAt', now);
  return true;
}

/** Pede permissão de notificação e agenda a verificação em segundo plano (quando o Chrome permitir). */
export async function enableBackupReminders(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof Notification === 'undefined') return 'unsupported';
  const perm = await Notification.requestPermission();
  if (perm === 'granted') await registerPeriodicCheck();
  return perm;
}

export async function registerPeriodicCheck(): Promise<void> {
  try {
    const reg = (await navigator.serviceWorker?.ready) as ServiceWorkerRegistration & {
      periodicSync?: { register: (tag: string, o: { minInterval: number }) => Promise<void> };
    };
    await reg?.periodicSync?.register('verificar-backup', { minInterval: DAY });
  } catch {
    // Chrome só libera a verificação em segundo plano para apps instalados e usados com frequência.
  }
}
