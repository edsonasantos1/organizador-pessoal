export type LifeContext =
  | 'inbox'
  | 'clt_contabilidade'
  | 'empresa_1'
  | 'empresa_2'
  | 'faculdade'
  | 'atualizacao_ingles'
  | 'fe_igreja'
  | 'casamento_lazer'
  | 'saude_caminhada';

export type ItemStatus =
  | 'inbox' // Recém-capturado, ainda não triado
  | 'proximo_passo' // Ação concreta pronta para executar
  | 'aguardando' // Depende de terceiro, cliente, órgão ou data futura
  | 'agendado' // Tem data/prazo real definido
  | 'concluido'; // Finalizado

export type Recurrence =
  | { kind: 'daily' }
  | { kind: 'weekly'; weekday: number } // 0 = domingo ... 6 = sábado
  | { kind: 'monthly'; day: number }; // 1..31

export interface OrganizerItem {
  id: string;
  title: string;
  notes?: string;
  context: LifeContext;
  status: ItemStatus;
  dueDate?: string; // YYYY-MM-DD (data local)
  dueTime?: string; // HH:mm (horário local), só quando houver horário
  recurrence?: Recurrence;
  waitingFor?: string;
  createdAt: number;
  updatedAt: number;
  deleted: boolean;
}

export interface DriveDatabasePayload {
  version: number;
  lastSyncedAt: number;
  items: OrganizerItem[];
}

export const CONTEXT_LABELS: Record<LifeContext, string> = {
  inbox: 'Caixa de Entrada',
  clt_contabilidade: 'CLT & Contabilidade',
  empresa_1: 'Empresa 1',
  empresa_2: 'Empresa 2',
  faculdade: 'Faculdade (3º Ano)',
  atualizacao_ingles: 'Atualização & Inglês',
  fe_igreja: 'Fé & Igreja',
  casamento_lazer: 'Casamento & Lazer',
  saude_caminhada: 'Saúde & Caminhada',
};

/** Classes Tailwind da etiqueta de cada contexto. */
export const CONTEXT_COLORS: Record<LifeContext, string> = {
  inbox: 'bg-slate-100 text-slate-700',
  clt_contabilidade: 'bg-blue-100 text-blue-800',
  empresa_1: 'bg-indigo-100 text-indigo-800',
  empresa_2: 'bg-violet-100 text-violet-800',
  faculdade: 'bg-amber-100 text-amber-800',
  atualizacao_ingles: 'bg-cyan-100 text-cyan-800',
  fe_igreja: 'bg-yellow-100 text-yellow-800',
  casamento_lazer: 'bg-rose-100 text-rose-800',
  saude_caminhada: 'bg-emerald-100 text-emerald-800',
};

/** Atalhos aceitos após # na captura (sem acento, minúsculos). */
export const CONTEXT_ALIASES: Record<string, LifeContext> = {
  clt: 'clt_contabilidade',
  contabilidade: 'clt_contabilidade',
  trabalho: 'clt_contabilidade',
  empresa1: 'empresa_1',
  e1: 'empresa_1',
  empresa2: 'empresa_2',
  e2: 'empresa_2',
  faculdade: 'faculdade',
  facul: 'faculdade',
  ingles: 'atualizacao_ingles',
  estudos: 'atualizacao_ingles',
  atualizacao: 'atualizacao_ingles',
  fe: 'fe_igreja',
  igreja: 'fe_igreja',
  casamento: 'casamento_lazer',
  lazer: 'casamento_lazer',
  saude: 'saude_caminhada',
  caminhada: 'saude_caminhada',
};
