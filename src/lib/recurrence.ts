import type { IntervalUnit, Recurrence } from '../types/organizer';
import { addDays, fromISODate, toISODate, weekdayName } from './dates';

/** Soma meses mantendo o dia (ou o último dia do mês, se ele não existir: 31 → 30/28). */
function addMonths(from: Date, months: number, day: number): Date {
  const total = from.getMonth() + months;
  const y = from.getFullYear() + Math.floor(total / 12);
  const m = ((total % 12) + 12) % 12;
  const last = new Date(y, m + 1, 0).getDate();
  return new Date(y, m, Math.min(day, last));
}

/** Próxima data da recorrência estritamente depois de `fromIso`. */
export function nextOccurrence(r: Recurrence, fromIso: string): string {
  const from = fromISODate(fromIso);
  if (r.kind === 'daily') return toISODate(addDays(from, 1));
  if (r.kind === 'weekly') {
    const diff = ((r.weekday - from.getDay() + 7) % 7) || 7;
    return toISODate(addDays(from, diff));
  }
  if (r.kind === 'interval') {
    const n = Math.max(1, Math.floor(r.every));
    if (r.unit === 'day') return toISODate(addDays(from, n));
    if (r.unit === 'week') return toISODate(addDays(from, 7 * n));
    const day = r.anchorDay ?? from.getDate();
    return toISODate(addMonths(from, r.unit === 'month' ? n : 12 * n, day));
  }
  return toISODate(addMonths(from, 1, r.day));
}

const UNIT_NAMES: Record<IntervalUnit, [string, string]> = {
  day: ['dia', 'dias'],
  week: ['semana', 'semanas'],
  month: ['mês', 'meses'],
  year: ['ano', 'anos'],
};

export function unitName(unit: IntervalUnit, n: number): string {
  return UNIT_NAMES[unit][n === 1 ? 0 : 1];
}

export function recurrenceLabel(r: Recurrence): string {
  if (r.kind === 'daily') return 'Todo dia';
  if (r.kind === 'weekly') {
    const name = weekdayName(r.weekday);
    return r.weekday === 0 || r.weekday === 6 ? `Todo ${name}` : `Toda ${name}`;
  }
  if (r.kind === 'interval') {
    if (r.every === 1) return r.unit === 'week' ? 'Toda semana' : `Todo ${unitName(r.unit, 1)}`;
    return `A cada ${r.every} ${unitName(r.unit, r.every)}`;
  }
  return `Todo dia ${r.day}`;
}
