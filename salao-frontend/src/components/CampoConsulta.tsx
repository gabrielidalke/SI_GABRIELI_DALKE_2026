import { useState } from 'react';
import type { ReactNode } from 'react';
import CampoBusca from './CampoBusca';
import ModalBusca, { type ColunaBusca } from './ModalBusca';

// Campo de consulta de um cadastro, igual ao "Buscar Transportadora": mostra o registro escolhido,
// a lupa abre a lista com pesquisa (por nome, código, CPF/CNPJ...) e, quando há cadastro rápido,
// o botão "+ Novo" abre o cadastro sem sair da tela; o registro criado já fica escolhido.
export interface CampoConsultaProps<T> {
  titulo: string;                     // "Buscar Marca"
  descricao?: string;
  valor: string;                      // texto do registro escolhido ('' = nenhum)
  placeholder?: string;
  disabled?: boolean;
  carregar: () => Promise<T[]>;       // estável (função fora do componente ou useCallback)
  colunas: ColunaBusca<T>[];
  chave: (item: T) => string | number;
  texto: (item: T) => string;         // o que a caixa "Pesquisar" procura
  vazio?: string;
  onSelecionar: (item: T) => void;
  onLimpar?: () => void;
  rotuloNovo?: string;                // "+ Nova Marca"
  // janela de cadastro rápido: chamar criado(item) depois de salvar, ou fechar() para desistir
  cadastro?: (criado: (item: T) => void, fechar: () => void) => ReactNode;
}

export default function CampoConsulta<T>(p: CampoConsultaProps<T>) {
  const [buscando, setBuscando] = useState(false);
  const [cadastrando, setCadastrando] = useState(false);

  return (
    <>
      <CampoBusca valor={p.valor} placeholder={p.placeholder ?? 'Clique para buscar'} disabled={p.disabled}
        onBuscar={() => setBuscando(true)} onLimpar={p.onLimpar} />
      {buscando && (
        <ModalBusca<T>
          titulo={p.titulo} descricao={p.descricao} carregar={p.carregar} colunas={p.colunas}
          chave={p.chave} texto={p.texto} vazio={p.vazio}
          onSelecionar={item => { setBuscando(false); p.onSelecionar(item); }}
          onClose={() => setBuscando(false)}
          rotuloNovo={p.rotuloNovo}
          onNovo={p.cadastro ? () => { setBuscando(false); setCadastrando(true); } : undefined}
        />
      )}
      {cadastrando && p.cadastro?.(
        item => { setCadastrando(false); p.onSelecionar(item); },
        () => setCadastrando(false),
      )}
    </>
  );
}
