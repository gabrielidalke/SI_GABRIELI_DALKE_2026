import { useEffect, useState } from 'react';
import type { SyntheticEvent } from 'react';

// Regra do projeto de referência: sair de um formulário com alterações não salvas pergunta antes
export const MENSAGEM_DESCARTAR = 'Existem alterações não salvas.\n\nDeseja descartar as alterações?';

// Formulários abertos com alterações (um cadastro em modal pode estar aberto por cima de outro formulário)
const pendentes = new Set<symbol>();

// Menu lateral: antes de trocar de tela
export function podeSairDaTela(): boolean {
  if (pendentes.size === 0) return true;
  if (!window.confirm(MENSAGEM_DESCARTAR)) return false;
  pendentes.clear();
  return true;
}

// Modal de cadastro: guarda quem já estava com alterações quando ele abriu, para perguntar só pelo que foi
// mexido dentro dele
export const fotografarPendentes = () => new Set(pendentes);

export function podeFecharModal(foto: Set<symbol>): boolean {
  const novos = [...pendentes].filter(p => !foto.has(p));
  if (novos.length === 0) return true;
  if (!window.confirm(MENSAGEM_DESCARTAR)) return false;
  novos.forEach(p => pendentes.delete(p));
  return true;
}

/**
 * O formulário passa a ter alterações quando a pessoa digita ou escolhe algo dentro dele (carregar os dados
 * da edição não conta). Espalhe `monitorar` no elemento que envolve o formulário e use `sair` nos botões
 * Voltar/Cancelar. Campos dentro de um elemento com `data-ignorar-alteracoes` (popups de busca, modais de
 * cadastro) não contam para o formulário de fora.
 */
export function useAlteracoesPendentes() {
  const [id] = useState(() => Symbol('formulario'));
  const [sujo, setSujo] = useState(false);

  useEffect(() => {
    if (!sujo) return;
    pendentes.add(id);
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault(); // fechar/recarregar a aba
    window.addEventListener('beforeunload', avisar);
    return () => { pendentes.delete(id); window.removeEventListener('beforeunload', avisar); };
  }, [sujo, id]);

  const marcar = (e: SyntheticEvent) => {
    const alvo = e.target instanceof Element ? e.target : null;
    const fronteira = alvo?.closest('[data-ignorar-alteracoes]');
    if (fronteira && e.currentTarget !== fronteira && e.currentTarget.contains(fronteira)) return;
    if (!sujo) setSujo(true);
  };

  // depois de salvar, quando a tela continua aberta (formulário na mesma tela da lista)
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
