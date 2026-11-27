import { useCallback, useEffect, useState } from 'react';
import CampoConsulta from './CampoConsulta';
import ModalCadastro from './ModalCadastro';
import ClienteForm from '../pages/cliente/ClienteForm';
import FornecedorForm from '../pages/fornecedor/FornecedorForm';
import { clienteService, type Cliente } from '../services/clienteService';
import { fornecedorService, type Fornecedor } from '../services/fornecedorService';
import { funcionarioService, type Funcionario } from '../services/funcionarioService';

// Consultas de pessoas (cliente, fornecedor, funcionário) no padrão "Buscar Transportadora":
// pesquisa por nome, CPF/CNPJ, cidade, telefone...; cliente e fornecedor com "+ Novo" sem sair da tela

type Id = number | '' | null | undefined;

interface Props<T> {
  value: Id;
  onChange: (id: number | null, item?: T) => void;
  disabled?: boolean;
  placeholder?: string;
  semNovo?: boolean;
  semLimpar?: boolean;
}

function useRotulos<T extends { id?: number }>(listar: () => Promise<T[]>) {
  const [lista, setLista] = useState<T[]>([]);
  useEffect(() => { listar().then(setLista).catch(() => setLista([])); }, [listar]);
  const incluir = useCallback((t: T) => setLista(prev => (prev.some(x => x.id === t.id) ? prev : [...prev, t])), []);
  return { lista, incluir };
}

const todosClientes = () => clienteService.listar().then(r => r.data);
const todosFornecedores = () => fornecedorService.listar().then(r => r.data);
const todosFuncionarios = () => funcionarioService.listar().then(r => r.data);
const clientesAtivos = () => todosClientes().then(l => l.filter(c => c.ativo !== false));
const fornecedoresAtivos = () => todosFornecedores().then(l => l.filter(f => f.ativo !== false));
const funcionariosAtivos = () => todosFuncionarios().then(l => l.filter(f => f.ativo !== false));

export function ConsultaCliente({ value, onChange, disabled, placeholder, semNovo, semLimpar }: Props<Cliente>) {
  const { lista, incluir } = useRotulos(todosClientes);
  const escolher = (c: Cliente) => { incluir(c); onChange(c.id!, c); };
  return (
    <CampoConsulta<Cliente>
      titulo="Buscar Cliente" valor={lista.find(c => c.id === value)?.nome ?? ''} disabled={disabled} placeholder={placeholder ?? 'Clique para buscar o cliente'}
      descricao="Escolha um cliente ativo."
      carregar={clientesAtivos} chave={c => c.id!} vazio="Nenhum cliente ativo cadastrado."
      texto={c => `${c.id} ${c.nome} ${c.cpfCnpj ?? ''} ${(c.cpfCnpj ?? '').replace(/\D/g, '')} ${c.telefone ?? ''} ${c.cidade?.nome ?? ''}`}
      colunas={[
        { titulo: 'ID', render: c => c.id },
        { titulo: 'Cliente', render: c => <strong>{c.nome}</strong> },
        { titulo: 'CPF/CNPJ', render: c => c.cpfCnpj || '—' },
        { titulo: 'Telefone', render: c => c.telefone || '—' },
        { titulo: 'Cidade', render: c => c.cidade?.nome || '—' },
      ]}
      onSelecionar={escolher} onLimpar={semLimpar ? undefined : () => onChange(null)}
      rotuloNovo="+ Novo Cliente"
      cadastro={semNovo ? undefined : (criado, fechar) => (
        <ModalCadastro aberto onFechar={fechar}>
          <ClienteForm embutido onCancelar={fechar} onSalvo={criado} />
        </ModalCadastro>
      )} />
  );
}

export function ConsultaFornecedor({ value, onChange, disabled, placeholder, semNovo, semLimpar }: Props<Fornecedor>) {
  const { lista, incluir } = useRotulos(todosFornecedores);
  const escolher = (f: Fornecedor) => { incluir(f); onChange(f.id, f); };
  return (
    <CampoConsulta<Fornecedor>
      titulo="Buscar Fornecedor" valor={lista.find(f => f.id === value)?.fornecedor ?? ''} disabled={disabled} placeholder={placeholder ?? 'Clique para buscar o fornecedor'}
      descricao="Escolha um fornecedor ativo."
      carregar={fornecedoresAtivos} chave={f => f.id} vazio="Nenhum fornecedor ativo cadastrado."
      texto={f => `${f.id} ${f.fornecedor} ${f.cpfCnpj ?? ''} ${(f.cpfCnpj ?? '').replace(/\D/g, '')} ${f.cidade?.nome ?? ''}`}
      colunas={[
        { titulo: 'ID', render: f => f.id },
        { titulo: 'Fornecedor', render: f => <strong>{f.fornecedor}</strong> },
        { titulo: 'CPF/CNPJ', render: f => f.cpfCnpj || '—' },
        { titulo: 'Cidade', render: f => f.cidade?.nome || '—' },
      ]}
      onSelecionar={escolher} onLimpar={semLimpar ? undefined : () => onChange(null)}
      rotuloNovo="+ Novo Fornecedor"
      cadastro={semNovo ? undefined : (criado, fechar) => (
        <ModalCadastro aberto onFechar={fechar}>
          <FornecedorForm embutido onCancelar={fechar} onSalvo={criado} />
        </ModalCadastro>
      )} />
  );
}

// Funcionário: só consulta (o cadastro tem muitos dados e fica na tela de Funcionários)
export function ConsultaFuncionario({ value, onChange, disabled, placeholder, semLimpar }: Props<Funcionario>) {
  const { lista, incluir } = useRotulos(todosFuncionarios);
  const escolher = (f: Funcionario) => { incluir(f); onChange(f.id!, f); };
  return (
    <CampoConsulta<Funcionario>
      titulo="Buscar Funcionário" valor={lista.find(f => f.id === value)?.nome ?? ''} disabled={disabled} placeholder={placeholder ?? 'Clique para buscar o funcionário'}
      descricao="Escolha um funcionário ativo."
      carregar={funcionariosAtivos} chave={f => f.id!} vazio="Nenhum funcionário ativo cadastrado."
      texto={f => `${f.id} ${f.nome} ${f.cpfCnpj ?? ''} ${(f.cpfCnpj ?? '').replace(/\D/g, '')} ${f.funcao?.funcao ?? ''} ${f.telefone ?? ''}`}
      colunas={[
        { titulo: 'ID', render: f => f.id },
        { titulo: 'Funcionário', render: f => <strong>{f.nome}</strong> },
        { titulo: 'CPF/CNPJ', render: f => f.cpfCnpj || '—' },
        { titulo: 'Função', render: f => f.funcao?.funcao || '—' },
        { titulo: 'Telefone', render: f => f.telefone || '—' },
      ]}
      onSelecionar={escolher} onLimpar={semLimpar ? undefined : () => onChange(null)} />
  );
}
