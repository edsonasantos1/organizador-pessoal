export type ItemStatus =
  | 'inbox' // A fazer (padrão)
  | 'proximo_passo' // A fazer (legado da especificação)
  | 'aguardando' // Depende de terceiro, cliente, órgão ou data futura
  | 'agendado' // A fazer com data (legado)
  | 'concluido'; // Finalizado

export type Recurrence =
  | { kind: 'daily' }
  | { kind: 'weekly'; weekday: number } // 0 = domingo ... 6 = sábado
  | { kind: 'monthly'; day: number } // 1..31
  /** Personalizada: "A cada N dias/semanas/meses/anos", contando a partir da data da nota. */
  | { kind: 'interval'; every: number; unit: IntervalUnit; anchorDay?: number };

export type IntervalUnit = 'day' | 'week' | 'month' | 'year';

export interface ChecklistEntry {
  id: string;
  text: string;
  done: boolean;
}

export interface OrganizerItem {
  id: string;
  title: string;
  notes?: string;
  checklist?: ChecklistEntry[];
  tags: string[]; // ids de Tag
  status: ItemStatus;
  dueDate?: string; // YYYY-MM-DD (data local)
  dueTime?: string; // HH:mm (horário local)
  recurrence?: Recurrence;
  waitingFor?: string;
  completedAt?: number;
  /** Data (YYYY-MM-DD) em que este item é uma das 3 prioridades do dia. */
  priorityDate?: string;
  /** Origem de uma nota importada (ex.: "trello:<id do cartão>"), para não importar duas vezes. */
  importedFrom?: string;
  createdAt: number;
  updatedAt: number;
  deleted: boolean;
}

/** Foto, imagem ou gravação de áudio anexada às anotações de uma nota. */
export interface Attachment {
  id: string;
  itemId: string;
  kind: 'image' | 'audio';
  mime: string;
  blob: Blob;
  /** Duração da gravação, em segundos (só áudio). */
  duration?: number;
  createdAt: number;
}

export type TagColor =
  | 'slate' | 'blue' | 'indigo' | 'violet' | 'amber' | 'cyan'
  | 'yellow' | 'rose' | 'emerald' | 'orange' | 'teal' | 'pink';

export interface Tag {
  id: string;
  name: string;
  color: TagColor;
  order: number;
  updatedAt: number;
  deleted: boolean;
}

export interface DriveDatabasePayload {
  version: number;
  lastSyncedAt: number;
  items: OrganizerItem[];
  tags: Tag[];
}

/** Status como o usuário vê: A fazer, Aguardando, Concluído. */
export type SimpleStatus = 'afazer' | 'aguardando' | 'concluido';

export function simpleStatus(s: ItemStatus): SimpleStatus {
  if (s === 'aguardando') return 'aguardando';
  if (s === 'concluido') return 'concluido';
  return 'afazer';
}

export const SIMPLE_STATUS_LABELS: Record<SimpleStatus, string> = {
  afazer: 'A fazer',
  aguardando: 'Aguardando',
  concluido: 'Concluído',
};
