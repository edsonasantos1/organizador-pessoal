import type { Recurrence } from '../types/organizer';
import { addDays, fromISODate, toISODate, weekdayName } from './dates';

/** Próxima data da recorrência estritamente depois de `fromIso`. */
export function nextOccurrence(r: Recurrence, fromIso: string): string {
  const from = fromISODate(fromIso);
  if (r.kind === 'daily') return toISODate(addDays(from, 1));
  if (r.kind === 'weekly') {
    const diff = ((r.weekday - from.getDay() + 7) % 7) || 7;
    return toISODate(addDays(from, diff));
  }
  const y = from.getMonth() === 11 ? from.getFullYear() + 1 : from.getFullYear();
  const m = (from.getMonth() + 1) % 12;
  const last = new Date(y, m + 1, 0).getDate();
  return toISODate(new Date(y, m, Math.min(r.day, last)));
}

export function recurrenceLabel(r: Recurrence): string {
  if (r.kind === 'daily') return 'Todo dia';
  if (r.kind === 'weekly') {
    const name = weekdayName(r.weekday);
    return r.weekday === 0 || r.weekday === 6 ? `Todo ${name}` : `Toda ${name}`;
  }
  return `Todo dia ${r.day}`;
}
