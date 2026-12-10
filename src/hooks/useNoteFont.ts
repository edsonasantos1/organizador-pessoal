import { useEffect, useState } from 'react';

/** Tamanho do texto só nas notas (lista e editor): 0 = padrão do sistema, 1 = grande, 2 = muito grande. */
export type NoteFont = 0 | 1 | 2;
export const FONT_LABELS = ['Padrão do sistema', 'Grande', 'Muito grande'] as const;
const SCALE = [1, 1.15, 1.3];
const KEY = 'organizador.fonte';

export function applyNoteFont(f: NoteFont): void {
  document.documentElement.style.setProperty('--nota-fs', String(SCALE[f]));
}

export function useNoteFont(): [NoteFont, (f: NoteFont) => void] {
  const [font, setFont] = useState<NoteFont>(() => (Number(localStorage.getItem(KEY)) || 0) as NoteFont);
  useEffect(() => {
    applyNoteFont(font);
    localStorage.setItem(KEY, String(font));
  }, [font]);
  return [font, setFont];
}
