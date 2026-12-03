import { useEffect, useState } from 'react';
import type { SyntheticEvent } from 'react';

export const MENSAGEM_DESCARTAR = 'Existem alterações não salvas.\n\nDeseja descartar as alterações?';

const pendentes = new Set<symbol>();

export function podeSairDaTela(): boolean {
  if (pendentes.size === 0) return true;
  if (!window.confirm(MENSAGEM_DESCARTAR)) return false;
  pendentes.clear();
  return true;
}

export const fotografarPendentes = () => new Set(pendentes);

export function podeFecharModal(foto: Set<symbol>): boolean {
  const novos = [...pendentes].filter(p => !foto.has(p));
  if (novos.length === 0) return true;
  if (!window.confirm(MENSAGEM_DESCARTAR)) return false;
  novos.forEach(p => pendentes.delete(p));
  return true;
}

export function useAlteracoesPendentes() {
  const [id] = useState(() => Symbol('formulario'));
  const [sujo, setSujo] = useState(false);

  useEffect(() => {
    if (!sujo) return;
    pendentes.add(id);
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', avisar);
    return () => { pendentes.delete(id); window.removeEventListener('beforeunload', avisar); };
  }, [sujo, id]);

  const marcar = (e: SyntheticEvent) => {
    const alvo = e.target instanceof Element ? e.target : null;
    const fronteira = alvo?.closest('[data-ignorar-alteracoes]');
    if (fronteira && e.currentTarget !== fronteira && e.currentTarget.contains(fronteira)) return;
    if (!sujo) setSujo(true);
  };

  const limpar = () => {
    pendentes.delete(id);
    setSujo(false);
  };

  const sair = (acao?: () => void) => {
    if (sujo && !window.confirm(MENSAGEM_DESCARTAR)) return;
    limpar();
    acao?.();
  };

  return { sujo, sair, limpar, monitorar: { onInputCapture: marcar, onChangeCapture: marcar } };
}
