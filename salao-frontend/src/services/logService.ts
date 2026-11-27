import axios from 'axios';

const API = 'http://localhost:8080/api';

// Histórico das operações (CRIOU, EDITOU, EXCLUIU, CONFIRMOU, CANCELOU...): os 200 mais recentes
export interface LogSistema {
  id: number;
  entidade: string;
  acao: string;
  descricao?: string | null;
  criadoEm: string;
}

export const logService = {
  listar: () => axios.get<LogSistema[]>(`${API}/logs`),
};
