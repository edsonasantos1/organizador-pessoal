import type { Tag, TagColor } from '../types/organizer';
import { normalize } from './text';

export const TAG_COLORS: TagColor[] = [
  'blue', 'indigo', 'violet', 'amber', 'cyan', 'yellow', 'rose', 'emerald', 'orange', 'teal', 'pink', 'slate',
];

/** Classes completas (o Tailwind só gera classes escritas por inteiro no código). */
export const TAG_CLASSES: Record<TagColor, string> = {
  slate: 'bg-slate-100 text-slate-700 dark:bg-slate-700/60 dark:text-slate-200',
  blue: 'bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-200',
  indigo: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/60 dark:text-indigo-200',
  violet: 'bg-violet-100 text-violet-800 dark:bg-violet-900/60 dark:text-violet-200',
  amber: 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200',
  cyan: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/60 dark:text-cyan-200',
  yellow: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/60 dark:text-yellow-200',
  rose: 'bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-200',
  emerald: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200',
  orange: 'bg-orange-100 text-orange-800 dark:bg-orange-900/60 dark:text-orange-200',
  teal: 'bg-teal-100 text-teal-800 dark:bg-teal-900/60 dark:text-teal-200',
  pink: 'bg-pink-100 text-pink-800 dark:bg-pink-900/60 dark:text-pink-200',
};

/** Fundo dos cartões do painel (degradê suave) e cor do número. */
export const TAG_CARD: Record<TagColor, string> = {
  slate: 'from-slate-50 to-slate-200/80 text-slate-800 dark:from-slate-800 dark:to-slate-700/70 dark:text-slate-100',
  blue: 'from-blue-50 to-blue-100 text-blue-900 dark:from-blue-950 dark:to-blue-900/70 dark:text-blue-100',
  indigo: 'from-indigo-50 to-indigo-100 text-indigo-900 dark:from-indigo-950 dark:to-indigo-900/70 dark:text-indigo-100',
  violet: 'from-violet-50 to-violet-100 text-violet-900 dark:from-violet-950 dark:to-violet-900/70 dark:text-violet-100',
  amber: 'from-amber-50 to-amber-100 text-amber-900 dark:from-amber-950 dark:to-amber-900/70 dark:text-amber-100',
  cyan: 'from-cyan-50 to-cyan-100 text-cyan-900 dark:from-cyan-950 dark:to-cyan-900/70 dark:text-cyan-100',
  yellow: 'from-yellow-50 to-yellow-100 text-yellow-900 dark:from-yellow-950 dark:to-yellow-900/70 dark:text-yellow-100',
  rose: 'from-rose-50 to-rose-100 text-rose-900 dark:from-rose-950 dark:to-rose-900/70 dark:text-rose-100',
  emerald: 'from-emerald-50 to-emerald-100 text-emerald-900 dark:from-emerald-950 dark:to-emerald-900/70 dark:text-emerald-100',
  orange: 'from-orange-50 to-orange-100 text-orange-900 dark:from-orange-950 dark:to-orange-900/70 dark:text-orange-100',
  teal: 'from-teal-50 to-teal-100 text-teal-900 dark:from-teal-950 dark:to-teal-900/70 dark:text-teal-100',
  pink: 'from-pink-50 to-pink-100 text-pink-900 dark:from-pink-950 dark:to-pink-900/70 dark:text-pink-100',
};

/** Bolinha de cor usada no seletor. */
export const TAG_DOT: Record<TagColor, string> = {
  slate: 'bg-slate-500', blue: 'bg-blue-500', indigo: 'bg-indigo-500', violet: 'bg-violet-500',
  amber: 'bg-amber-500', cyan: 'bg-cyan-500', yellow: 'bg-yellow-400', rose: 'bg-rose-500',
  emerald: 'bg-emerald-500', orange: 'bg-orange-500', teal: 'bg-teal-500', pink: 'bg-pink-500',
};

/** Etiquetas criadas em uma instalação nova. Poucas e genéricas: a pessoa cria o resto em Ajustes. */
export const DEFAULT_TAGS: Array<Pick<Tag, 'id' | 'name' | 'color'>> = [
  { id: 'trabalho', name: 'Trabalho', color: 'blue' },
  { id: 'estudos', name: 'Estudos', color: 'amber' },
  { id: 'saude', name: 'Saúde', color: 'emerald' },
  { id: 'familia', name: 'Família', color: 'rose' },
  { id: 'pessoal', name: 'Pessoal', color: 'violet' },
];

/**
 * Etiquetas das primeiras versões (os antigos contextos de vida). Só servem para converter
 * bancos antigos (v1) e para os ids continuarem valendo nos atalhos de quem já usa o app.
 */
export const LEGACY_TAGS: Array<Pick<Tag, 'id' | 'name' | 'color'>> = [
  { id: 'clt_contabilidade', name: 'CLT & Contabilidade', color: 'blue' },
  { id: 'empresa_1', name: 'Empresa 1', color: 'indigo' },
  { id: 'empresa_2', name: 'Empresa 2', color: 'violet' },
  { id: 'faculdade', name: 'Faculdade', color: 'amber' },
  { id: 'atualizacao_ingles', name: 'Atualização & Inglês', color: 'cyan' },
  { id: 'fe_igreja', name: 'Fé & Igreja', color: 'yellow' },
  { id: 'casamento_lazer', name: 'Casamento & Lazer', color: 'rose' },
  { id: 'saude_caminhada', name: 'Saúde & Caminhada', color: 'emerald' },
];

/**
 * Atalhos após #: cada um lista os ids candidatos, e vale o primeiro que existir.
 * Os ids antigos vêm primeiro para quem já usa as etiquetas das versões anteriores.
 */
const ALIASES: Record<string, string[]> = {
  // ids antigos
  clt: ['clt_contabilidade'], contabilidade: ['clt_contabilidade'],
  empresa1: ['empresa_1'], e1: ['empresa_1'], empresa2: ['empresa_2'], e2: ['empresa_2'],
  atualizacao: ['atualizacao_ingles'], fe: ['fe_igreja'], igreja: ['fe_igreja'],
  casamento: ['casamento_lazer'], caminhada: ['saude_caminhada'],
  // atalhos para as etiquetas novas (e para as antigas, quando existirem)
  trabalho: ['clt_contabilidade', 'trabalho'], work: ['trabalho'], emprego: ['trabalho'], empresa: ['trabalho'],
  estudos: ['atualizacao_ingles', 'estudos'], estudo: ['estudos', 'atualizacao_ingles'], estudar: ['estudos'],
  facul: ['faculdade', 'estudos'], faculdade: ['faculdade', 'estudos'], curso: ['estudos'], escola: ['estudos'],
  ingles: ['atualizacao_ingles', 'estudos'], idiomas: ['atualizacao_ingles', 'estudos'],
  saude: ['saude_caminhada', 'saude'], treino: ['saude_caminhada', 'saude'], academia: ['saude_caminhada', 'saude'], medico: ['saude_caminhada', 'saude'],
  familia: ['familia', 'casamento_lazer'], lazer: ['casamento_lazer', 'familia'], filhos: ['familia'],
  pessoal: ['pessoal'], casa: ['pessoal'], financas: ['pessoal'],
};

/** Chave de comparação: minúsculas, sem acento, só letras e números. */
export function tagKey(s: string): string {
  return normalize(s).replace(/[^a-z0-9]/g, '');
}

/** Encontra a etiqueta para um #termo: nome exato, primeira palavra do nome, id ou atalho. */
export function findTag(word: string, tags: Tag[]): Tag | undefined {
  const k = tagKey(word);
  if (!k) return undefined;
  const live = tags.filter((t) => !t.deleted);
  return (
    live.find((t) => tagKey(t.name) === k) ??
    live.find((t) => tagKey(t.id) === k) ??
    (ALIASES[k] ?? []).map((id) => live.find((t) => t.id === id)).find(Boolean) ??
    live.find((t) => tagKey(t.name.split(/[\s&]+/)[0]) === k)
  );
}

const STOP = new Set(['de', 'da', 'do', 'das', 'dos', 'em', 'no', 'na', 'nos', 'nas', 'para', 'pra', 'com', 'por', 'um', 'uma', 'as', 'os', 'ao', 'e', 'ou', 'que', 'se', 'meu', 'minha']);

/** Etiquetas cujo nome começa com alguma palavra digitada (2+ letras), para sugerir sem precisar do #. */
export function suggestTags(text: string, tags: Tag[]): Tag[] {
  const words = normalize(text)
    .split(/[^a-z0-9#]+/)
    .filter((w) => w.length >= 2 && !w.startsWith('#') && !STOP.has(w));
  if (!words.length) return [];
  return tags.filter((t) => {
    if (t.deleted) return false;
    const parts = normalize(t.name).split(/[^a-z0-9]+/).filter((p) => p.length >= 2 && !STOP.has(p));
    return words.some((w) => parts.some((p) => p.startsWith(w) || (w.length >= 4 && w.startsWith(p))));
  });
}
