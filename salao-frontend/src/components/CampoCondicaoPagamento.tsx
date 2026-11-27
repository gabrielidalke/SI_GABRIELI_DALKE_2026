import { useEffect, useRef, useState } from 'react';
import { condicaoPagamentoService, type CondicaoPagamento } from '../services/condicaoPagamentoService';
import CondicaoPagamentoForm from '../pages/condicao/CondicaoPagamentoForm';
import ModalCadastro from './ModalCadastro';
import CampoConsulta from './CampoConsulta';
import { num2 } from '../utils/itensCompra';

interface Props {
  value: number | null;
  // na condição recém-cadastrada vem também o objeto (para a tela que guarda a própria lista de condições)
  onChange: (id: number | null, criada?: CondicaoPagamento) => void;
  disabled?: boolean;
  placeholder?: string;
}

const todas = () => condicaoPagamentoService.listar().then(r => r.data);
const ativas = () => todas().then(l => l.filter(c => c.ativo !== false));

// Condição de pagamento no padrão "Buscar ...": lista com pesquisa e "+ Nova Condição" sem sair da tela
export default function CampoCondicaoPagamento({ value, onChange, disabled, placeholder = 'Clique para buscar a condição' }: Props) {
  const [condicoes, setCondicoes] = useState<CondicaoPagamento[]>([]);
  const criadas = useRef(new Set<number>());

  useEffect(() => { todas().then(setCondicoes).catch(() => setCondicoes([])); }, []);

  const escolher = (c: CondicaoPagamento) => {
    setCondicoes(prev => (prev.some(x => x.id === c.id) ? prev : [...prev, c]));
    onChange(c.id, criadas.current.has(c.id) ? c : undefined);
  };

  return (
    <CampoConsulta<CondicaoPagamento>
      titulo="Buscar Condição de Pagamento" valor={condicoes.find(c => c.id === value)?.condicao ?? ''}
      disabled={disabled} placeholder={placeholder === 'Selecione' ? 'Clique para buscar a condição' : placeholder}
      carregar={ativas} chave={c => c.id} texto={c => `${c.id} ${c.condicao}`} vazio="Nenhuma condição de pagamento ativa cadastrada."
      colunas={[
        { titulo: 'ID', render: c => c.id },
        { titulo: 'Condição', render: c => <strong>{c.condicao}</strong> },
        { titulo: 'Parcelas', render: c => c.parcelas?.length ?? 0 },
        { titulo: 'Multa %', render: c => num2(c.multa ?? 0) },
        { titulo: 'Juro %', render: c => num2(c.juro ?? 0) },
        { titulo: 'Desconto %', render: c => num2(c.desconto ?? 0) },
      ]}
      onSelecionar={escolher} onLimpar={() => onChange(null)}
      rotuloNovo="+ Nova Condição"
      cadastro={(criado, fechar) => (
        <ModalCadastro aberto onFechar={fechar}>
          <CondicaoPagamentoForm embutido onCancelar={fechar}
            onSalvo={c => { criadas.current.add(c.id); criado(c); }} />
        </ModalCadastro>
      )} />
  );
}
