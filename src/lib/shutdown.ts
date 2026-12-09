import { startOfDay, toISODate } from './dates';

const KEY = 'organizador.fechamento';

export function lastShutdown(): string | null {
  return localStorage.getItem(KEY);
}

export function markShutdownDone(): void {
  localStorage.setItem(KEY, toISODate(startOfDay(new Date())));
}

/** Mostra o convite para fechar o dia a partir das 18h, se ainda não foi fechado hoje. */
export function shouldSuggestShutdown(now = new Date()): boolean {
  return now.getHours() >= 18 && lastShutdown() !== toISODate(startOfDay(now));
}
