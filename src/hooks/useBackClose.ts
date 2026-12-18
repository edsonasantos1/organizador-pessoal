import { useEffect, useRef } from 'react';

let nextId = 1;

/**
 * Faz o botão Voltar do Android fechar o painel/tela por cima, em vez de sair do app.
 * Cada camada tem seu id no histórico, então telas empilhadas fecham uma de cada vez.
 */
export function useBackClose(onClose: () => void): void {
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const id = nextId++;
    window.history.pushState({ ...(window.history.state ?? {}), overlay: id }, '');
    const onPop = () => {
      // Se a camada de cima foi fechada, esta continua aberta.
      if (window.history.state?.overlay === id) return;
      closeRef.current();
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      if (window.history.state?.overlay === id) window.history.back();
    };
  }, []);
}
