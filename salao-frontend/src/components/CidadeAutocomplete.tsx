import { ConsultaCidade } from './Consultas';

interface Props {
  value: number | null;
  onChange: (cidadeId: number | null) => void;
  placeholder?: string;
  permitirCadastro?: boolean; // botão "+ Nova Cidade" (com estado e país) dentro da consulta
}

// Cidade no padrão "Buscar ...": a lupa abre a lista com pesquisa (nome, UF, estado ou DDD)
// e o "+ Nova Cidade" cadastra sem sair do formulário
export default function CidadeAutocomplete({ value, onChange, placeholder = 'Clique para buscar a cidade', permitirCadastro = true }: Props) {
  return <ConsultaCidade value={value} onChange={id => onChange(id)} placeholder={placeholder} semNovo={!permitirCadastro} />;
}
