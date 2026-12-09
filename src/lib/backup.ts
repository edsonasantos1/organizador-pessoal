import { db } from '../db/database';
import type { OrganizerItem, Tag } from '../types/organizer';

/**
 * Backup no próprio aparelho, em arquivos JSON na área de arquivos do app (Origin Private File System).
 * Cada tipo (diário, semanal, manual) tem 2 vagas; um backup novo substitui o mais antigo do mesmo tipo.
 */
export type BackupKind = 'diario' | 'semanal' | 'manual' | 'seguranca';
export type BackupFrequency = 'semanal' | 'diario' | 'manual';

export const KIND_LABELS: Record<BackupKind, string> = {
  diario: 'Diário',
  semanal: 'Semanal',
  manual: 'Manual',
  seguranca: 'Antes da última restauração',
};

const SLOTS: Record<BackupKind, number> = { diario: 2, semanal: 2, manual: 2, seguranca: 1 };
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
  const [items, tags] = await Promise.all([db.items.toArray(), db.tags.toArray()]);
  return { app: 'organizador-pessoal', version: 2, kind, createdAt: Date.now(), items, tags };
}

/** Grava um backup do tipo indicado na vaga livre ou na mais antiga. */
export async function writeBackup(kind: BackupKind): Promise<BackupInfo> {
  const payload = await snapshot(kind);
  const names = Array.from({ length: SLOTS[kind] }, (_, i) => `backup-${kind}-${i + 1}.json`);
  let target = names[0];
  let oldest = Infinity;
  for (const n of names) {
    const f = await readFile(n);
    if (!f) {
      target = n;
      break;
    }
    let created = f.lastModified;
    try {
      created = (JSON.parse(await f.text()) as BackupPayload).createdAt ?? created;
    } catch {
      created = 0; // arquivo ilegível: é o primeiro a ser substituído
    }
    if (created < oldest) {
      oldest = created;
      target = n;
    }
  }
  const text = JSON.stringify(payload);
  const handle = await (await dir()).getFileHandle(target, { create: true });
  const w = await handle.createWritable();
  await w.write(text);
  await w.close();
  localStorage.setItem(LAST_KEY + kind, String(payload.createdAt));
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
  await db.transaction('rw', db.items, db.tags, async () => {
    await db.items.clear();
    await db.tags.clear();
    await db.tags.bulkPut(b.tags);
    await db.items.bulkPut(b.items.map((i) => ({ ...i, tags: i.tags ?? [] })));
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
