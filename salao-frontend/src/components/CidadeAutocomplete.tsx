import { ConsultaCidade } from './Consultas';

interface Props {
  value: number | null;
  onChange: (cidadeId: number | null) => void;
  placeholder?: string;
  permitirCadastro?: boolean;
}

export default function CidadeAutocomplete({ value, onChange, placeholder = 'Clique para buscar a cidade', permitirCadastro = true }: Props) {
  return <ConsultaCidade value={value} onChange={id => onChange(id)} placeholder={placeholder} semNovo={!permitirCadastro} />;
}
