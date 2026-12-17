import type { Recurrence } from '../types/organizer';
import { normalize } from './text';
import { addDays, fromISODate, startOfDay, toISODate } from './dates';
import { nextOccurrence } from './recurrence';

export interface ParsedCapture {
  title: string;
  dueDate?: string;
  dueTime?: string;
  recurrence?: Recurrence;
  /** Termos escritos após # (como digitados, sem o #). */
  tagWords: string[];
}

const WEEKDAY_RE = '(domingo|segunda|terca|quarta|quinta|sexta|sabado)';
const WEEKDAY_INDEX: Record<string, number> = {
  domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6,
};
const MONTH_RE = '(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)';
const MONTH_INDEX: Record<string, number> = {
  janeiro: 0, fevereiro: 1, marco: 2, abril: 3, maio: 4, junho: 5,
  julho: 6, agosto: 7, setembro: 8, outubro: 9, novembro: 10, dezembro: 11,
};
// Preposições que podem vir antes de uma data e devem sair do título junto com ela.
const PREP = '(?:(?:a partir de|ate|para|pra|no|na|nesta|neste|nessa|nesse|em|de|dia)\\s+)?';

function nextWeekday(today: Date, weekday: number, forceNextWeek = false): Date {
  let diff = (weekday - today.getDay() + 7) % 7;
  if (forceNextWeek && diff === 0) diff = 7;
  return addDays(today, diff);
}

function nextMonthDay(today: Date, day: number): Date {
  const thisMonth = new Date(today.getFullYear(), today.getMonth(), day);
  if (thisMonth.getMonth() === today.getMonth() && thisMonth >= today) return thisMonth;
  // Próximo mês; se o dia não existir (ex.: 31), usa o último dia do mês.
  const y = today.getMonth() === 11 ? today.getFullYear() + 1 : today.getFullYear();
  const m = (today.getMonth() + 1) % 12;
  const last = new Date(y, m + 1, 0).getDate();
  return new Date(y, m, Math.min(day, last));
}

function validDate(y: number, m: number, d: number): Date | undefined {
  const r = new Date(y, m, d);
  return r.getFullYear() === y && r.getMonth() === m && r.getDate() === d ? r : undefined;
}

export function parseCapture(raw: string, now: Date = new Date()): ParsedCapture {
  const text = raw;
  const norm = normalize(raw);
  const today = startOfDay(now);
  const removed: Array<[number, number]> = [];
  const result: ParsedCapture = { title: raw.trim(), tagWords: [] };

  const take = (re: RegExp): RegExpExecArray | null => {
    const m = re.exec(norm);
    if (!m) return null;
    const start = m.index;
    const end = start + m[0].length;
    if (removed.some(([a, b]) => start < b && end > a)) return null;
    removed.push([start, end]);
    return m;
  };

  // 1. Etiquetas: #faculdade, #saude, #e1, #qualquer_coisa
  const tagRe = /(^|\s)#([a-z0-9_-]+)/g;
  let tag: RegExpExecArray | null;
  while ((tag = tagRe.exec(norm))) {
    const start = tag.index + tag[1].length;
    const end = tag.index + tag[0].length;
    const word = text.slice(start + 1, end);
    if (!result.tagWords.includes(word)) result.tagWords.push(word);
    removed.push([start, end]);
  }

  // 2. Recorrência
  let m: RegExpExecArray | null;
  let date: Date | undefined;
  if ((m = take(/\btodo (?:santo )?dia (\d{1,2})\b(?! ?[:h/])/))) {
    const day = Number(m[1]);
    if (day >= 1 && day <= 31) {
      result.recurrence = { kind: 'monthly', day };
      date = nextMonthDay(today, day);
    }
  } else if ((m = take(new RegExp(`\\b(?:toda|todo|todas as|todos os) ${WEEKDAY_RE}s?(?:-feiras?)?\\b`)))) {
    const weekday = WEEKDAY_INDEX[m[1]];
    result.recurrence = { kind: 'weekly', weekday };
    date = nextWeekday(today, weekday);
  } else if ((m = take(/\ba cada (\d{1,3}) (dias?|semanas?|mes|meses|anos?)\b/))) {
    const every = Number(m[1]);
    const w = m[2];
    const unit = w.startsWith('dia') ? 'day' : w.startsWith('semana') ? 'week' : w.startsWith('mes') ? 'month' : 'year';
    if (every >= 1) {
      // A data de início pode vir no texto ("a cada 15 dias a partir de sexta"); senão, hoje.
      result.recurrence = { kind: 'interval', every, unit };
    }
  } else if ((m = take(/\b(?:todo dia|todos os dias|diariamente)\b/))) {
    result.recurrence = { kind: 'daily' };
    date = today;
  }

  // 3. Data
  if (!date) {
    if (take(new RegExp(`\\b${PREP}depois de amanha\\b`))) date = addDays(today, 2);
    else if (take(new RegExp(`\\b${PREP}amanha\\b`))) date = addDays(today, 1);
    else if (take(new RegExp(`\\b${PREP}hoje\\b`))) date = today;
    else if (take(new RegExp(`\\b${PREP}(?:semana que vem|proxima semana)\\b`))) {
      date = addDays(today, ((8 - today.getDay()) % 7) || 7); // próxima segunda
    } else if ((m = take(new RegExp(`\\b${PREP}(?:(proxima|proximo) )?${WEEKDAY_RE}(?:-feira)?(?: (que vem))?\\b`)))) {
      const forceNext = Boolean(m[1] || m[3]);
      date = nextWeekday(today, WEEKDAY_INDEX[m[2]], forceNext);
    } else if ((m = take(new RegExp(`\\b${PREP}(\\d{1,2}) de ${MONTH_RE}(?: de (\\d{4}))?\\b`)))) {
      const day = Number(m[1]);
      const month = MONTH_INDEX[m[2]];
      const year = m[3] ? Number(m[3]) : today.getFullYear();
      date = validDate(year, month, day);
      if (date && !m[3] && date < today) date = validDate(year + 1, month, day);
    } else if ((m = take(new RegExp(`\\b${PREP}(\\d{1,2})/(\\d{1,2})(?:/(\\d{2,4}))?\\b`)))) {
      const day = Number(m[1]);
      const month = Number(m[2]) - 1;
      let year = m[3] ? Number(m[3]) : today.getFullYear();
      if (year < 100) year += 2000;
      date = validDate(year, month, day);
      if (date && !m[3] && date < today) date = validDate(year + 1, month, day);
    } else if ((m = take(/\b(?:ate |para |pra |no |em )?dia (\d{1,2})\b(?! ?[:h])/))) {
      const day = Number(m[1]);
      if (day >= 1 && day <= 31) date = nextMonthDay(today, day);
    }
  }

  // Recorrência "a cada N": começa na data escrita ou hoje.
  if (result.recurrence?.kind === 'interval') {
    date ??= today;
    const { unit } = result.recurrence;
    if (unit === 'month' || unit === 'year') result.recurrence.anchorDay = date.getDate();
  }

  // 4. Horário: 10h, 10h30, 10:30, às 10, meio-dia
  let time: string | undefined;
  if (take(/\b(?:(?:as|a|ao) )?meio[- ]dia\b/)) time = '12:00';
  else if ((m = take(/\b(?:(?:as|a|ate|das) )?(\d{1,2})(?::(\d{2})|h(\d{2})?(?:rs?|s|oras?)?)(?![\w/])/))) {
    const h = Number(m[1]);
    const min = Number(m[2] ?? m[3] ?? 0);
    if (h < 24 && min < 60) time = `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
  } else if ((m = take(/\bas (\d{1,2})\b(?![\w/])/))) {
    const h = Number(m[1]);
    if (h < 24) time = `${String(h).padStart(2, '0')}:00`;
  }

  if (time) {
    result.dueTime = time;
    if (!date) {
      // Só horário: hoje, ou amanhã se o horário já passou.
      const [h, min] = time.split(':').map(Number);
      const at = new Date(today.getFullYear(), today.getMonth(), today.getDate(), h, min);
      date = at.getTime() > now.getTime() ? today : addDays(today, 1);
    }
  }
  // Recorrente cujo horário de hoje já passou: começa na próxima ocorrência.
  if (date && time && result.recurrence && toISODate(date) === toISODate(today)) {
    const [h, min] = time.split(':').map(Number);
    if (new Date(today.getFullYear(), today.getMonth(), today.getDate(), h, min) <= now) {
      date = fromISODate(nextOccurrence(result.recurrence, toISODate(today)));
    }
  }
  if (date) result.dueDate = toISODate(date);

  // Título = texto original sem os trechos reconhecidos.
  removed.sort((a, b) => b[0] - a[0]);
  let title = text;
  for (const [a, b] of removed) title = title.slice(0, a) + ' ' + title.slice(b);
  title = title
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/^[\s,;:\-–]+|[\s,;:\-–]+$/g, '')
    .trim();
  result.title = title || raw.trim();
  return result;
}
