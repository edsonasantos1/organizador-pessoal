import { useEffect, useState } from 'react';
import type { Tag } from '../types/organizer';

/** Ordem das etiquetas nas listas: alfabética (padrão) ou personalizada (arrastando em Ajustes). */
export type TagOrderMode = 'alfabetica' | 'personalizada';

const KEY = 'organizador.etiquetas.ordem';
const SAVED_KEY = 'organizador.etiquetas.ordemSalva';
const EVENT = 'organizador:ordem-etiquetas';

export function getTagOrderMode(): TagOrderMode {
  return (localStorage.getItem(KEY) as TagOrderMode | null) ?? 'alfabetica';
}

export function setTagOrderMode(m: TagOrderMode): void {
  localStorage.setItem(KEY, m);
  window.dispatchEvent(new Event(EVENT));
}

/** Já existe uma ordem personalizada salva (para não sobrescrever ao alternar). */
export function hasSavedCustomOrder(): boolean {
  return localStorage.getItem(SAVED_KEY) === '1';
}

export function markCustomOrderSaved(): void {
  localStorage.setItem(SAVED_KEY, '1');
}

export function useTagOrderMode(): TagOrderMode {
  const [mode, setMode] = useState(getTagOrderMode);
  useEffect(() => {
    const on = () => setMode(getTagOrderMode());
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  return mode;
}

const collator = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true });

export function sortTags(tags: Tag[], mode: TagOrderMode): Tag[] {
  return [...tags].sort((a, b) => (mode === 'alfabetica' ? collator.compare(a.name, b.name) : a.order - b.order));
}
