import axios from 'axios';
import type { ContaReceber } from './contasReceberService';
import type { TipoFrete } from './notaEntradaService';

const API = 'http://localhost:8080/api';

// Nota de Saída (produtos) e Nota de Serviço: mesma estrutura, rotas diferentes
export type TipoNotaSaida = 'saida' | 'servico';
export type SituacaoNotaSaida = 'PENDENTE' | 'CONFERIDA' | 'CANCELADA';

// Não tem ID: é identificada por Modelo + Série + Número + Cliente (texto; a série tem até 3 dígitos)
export interface NotaSaidaChave {
  modelo: string;
  serie: string;
  numero: string;
  clienteId: number;
}

export interface NotaSaidaResumo extends NotaSaidaChave {
  clienteNome?: string;
  dataEmissao: string;
  valorTotal: number;
  situacao: SituacaoNotaSaida;
}

export interface NotaSaidaItem {
  itemId: number;
  descricao: string;
  quantidade: number;
  valorUnitario: number;
  descontoPercentual: number;
  descontoUnitario: number;
  valorUnitarioLiquido: number;
  descontoValor: number;
  valorTotal: number;
}

export interface NotaSaida {
  modelo: string;
  serie: string;
  numero: string;
  cliente: { id: number; nome: string };
  dataEmissao: string;
  dataSaida?: string | null;
  tipoFrete?: TipoFrete | null;
  valorItens: number;
  valorFrete: number;
  valorSeguro: number;
  outrasDespesas: number;
  valorDesconto: number;
  valorTotal: number;
  condicaoPagamento?: { id: number; nome: string } | null;
  transportadora?: { id: number; nome: string } | null;
  observacoes?: string | null;
  situacao: SituacaoNotaSaida;
  motivoCancelamento?: string | null;
  itens: NotaSaidaItem[];
  contasReceber: ContaReceber[];
}

export interface NotaSaidaRequest extends NotaSaidaChave {
  dataEmissao: string;
  dataSaida?: string;
  tipoFrete?: TipoFrete;
  valorFrete?: number;
  valorSeguro?: number;
  outrasDespesas?: number;
  condicaoPagamentoId?: number | null;
  transportadoraId?: number | null;
  observacoes?: string;
  itens: { itemId: number; quantidade: number; valorUnitario: number; descontoPercentual: number; descontoUnitario: number }[];
}

export const rotaNota = (tipo: TipoNotaSaida) => (tipo === 'saida' ? '/notas-saida' : '/notas-servico');
export const caminhoTelaNotaSaida = (tipo: TipoNotaSaida, c: NotaSaidaChave) =>
  `${rotaNota(tipo)}/${c.modelo}/${c.serie}/${c.numero}/${c.clienteId}`;

export function notaSaidaService(tipo: TipoNotaSaida) {
  const base = `${API}${rotaNota(tipo)}`;
  const caminho = (c: NotaSaidaChave) =>
    `${base}/${encodeURIComponent(c.modelo)}/${encodeURIComponent(c.serie)}/${encodeURIComponent(c.numero)}/${c.clienteId}`;
  return {
    listar:    () => axios.get<NotaSaidaResumo[]>(base),
    existe:    (c: NotaSaidaChave) => axios.get<{ existe: boolean }>(`${base}/existe`, { params: c }),
    buscar:    (c: NotaSaidaChave) => axios.get<NotaSaida>(caminho(c)),
    criar:     (dto: NotaSaidaRequest) => axios.post<NotaSaida>(base, dto),
    atualizar: (c: NotaSaidaChave, dto: NotaSaidaRequest) => axios.put<NotaSaida>(caminho(c), dto),
    confirmar: (c: NotaSaidaChave) => axios.post<NotaSaida>(`${caminho(c)}/confirmar`),
    cancelar:  (c: NotaSaidaChave, motivo: string) => axios.post<NotaSaida>(`${caminho(c)}/cancelar`, { motivo }),
  };
}
