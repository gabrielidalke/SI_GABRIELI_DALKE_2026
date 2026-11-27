import axios from 'axios';
import type { ContaPagar } from './contasPagarService';

const API = 'http://localhost:8080/api';

// Conta a Pagar Avulsa: documento do fornecedor sem nota (Modelo + Série + Número + Fornecedor), uma conta por parcela
export interface ContaPagarAvulsa {
  fornecedorId: number;
  fornecedorNome: string;
  modelo: string;
  serie: string;
  numero: string;
  dataEmissao: string;
  valorTotal: number;
  totalParcelas: number;
  parcelasPagas: number;
  situacao: 'ABERTA' | 'PAGA' | 'CANCELADA';
  observacoes?: string | null;
  parcelas: ContaPagar[];
}

export interface ContaPagarAvulsaRequest {
  fornecedorId: number;
  modelo: string;
  serie: string;
  numero: string;
  dataEmissao: string;
  valorOriginal: number;
  condicaoPagamentoId: number;
  observacoes?: string;
  parcelas: { dataVencimento: string; valor: number; formaPagamentoId?: number | null }[];
}

type Chave = Pick<ContaPagarAvulsa, 'fornecedorId' | 'modelo' | 'serie' | 'numero'>;

export const contaPagarAvulsaService = {
  listar:   () => axios.get<ContaPagarAvulsa[]>(`${API}/contas-pagar-avulsa`),
  criar:    (dto: ContaPagarAvulsaRequest) => axios.post<ContaPagarAvulsa>(`${API}/contas-pagar-avulsa`, dto),
  cancelar: (c: Chave) => axios.post<ContaPagarAvulsa>(
    `${API}/contas-pagar-avulsa/${c.fornecedorId}/${encodeURIComponent(c.modelo)}/${encodeURIComponent(c.serie)}/${encodeURIComponent(c.numero)}/cancelar`),
};
