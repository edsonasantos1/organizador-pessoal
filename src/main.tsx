import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './index.css';
import App from './App';
import { applyNoteFont, type NoteFont } from './hooks/useNoteFont';

applyNoteFont((Number(localStorage.getItem('organizador.fonte')) || 0) as NoteFont);

// Atualiza o app sozinho quando houver versão nova publicada.
registerSW({ immediate: true });

// Pede ao Android para não apagar os dados locais quando faltar espaço.
void navigator.storage?.persist?.();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
