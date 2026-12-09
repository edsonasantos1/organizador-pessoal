/** Minúsculas e sem acentos, preservando o comprimento (índices batem com o original). */
export function normalize(s: string): string {
  return Array.from(s)
    .map((c) => (c.normalize('NFD')[0] ?? c).toLowerCase())
    .join('');
}
