import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { logService, type LogSistema } from '../services/logService';
import { th, td, card, inputStyle, btnCancel, pageTitle, pageSubtitle, erroBanner } from '../styles/theme';

const corAcao: Record<string, [string, string]> = {
  CRIOU:     ['#D4EDDA', '#2D6A4F'],
  EDITOU:    ['#DCE8F7', '#1D4E89'],
  EXCLUIU:   ['#F8D7DA', '#721C24'],
  CANCELOU:  ['#F8D7DA', '#721C24'],
  CONFIRMOU: ['#D4EDDA', '#2D6A4F'],
};
const sel: CSSProperties = { ...inputStyle, cursor: 'pointer', width: 'auto', minWidth: 220 };

// "2026-11-06T14:03:22.123" -> "06/11/2026 14:03:22"
const dataHoraBR = (iso: string) => {
  const [data, hora = ''] = iso.split('T');
  return `${data.split('-').reverse().join('/')} ${hora.slice(0, 8)}`;
};

export default function Registros() {
  const [logs, setLogs] = useState<LogSistema[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [entidade, setEntidade] = useState('');
  const [acao, setAcao] = useState('');

  useEffect(() => {
    logService.listar()
      .then(r => setLogs(r.data))
      .catch(() => setErro('Erro ao carregar os registros.'))
      .finally(() => setCarregando(false));
  }, []);

  const entidades = [...new Set(logs.map(l => l.entidade))].sort();
  const acoes = [...new Set(logs.map(l => l.acao))].sort();
  const filtrados = logs.filter(l => (!entidade || l.entidade === entidade) && (!acao || l.acao === acao));

  return (
    <div style={{ padding: 32, width: '100%', maxWidth: '100%', boxSizing: 'border-box' }}>
      <div style={{ marginBottom: 32 }}>
        <h2 style={pageTitle}>Registros</h2>
        <p style={pageSubtitle}>Histórico das operações feitas no sistema (os 200 mais recentes)</p>
      </div>

      {erro && <p style={erroBanner}>{erro}</p>}

      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 16, flexWrap: 'wrap' }}>
        <select style={sel} value={entidade} onChange={e => setEntidade(e.target.value)}>
          <option value="">Todas as entidades</option>
          {entidades.map(e => <option key={e} value={e}>{e}</option>)}
        </select>
        <select style={sel} value={acao} onChange={e => setAcao(e.target.value)}>
          <option value="">Todas as ações</option>
          {acoes.map(a => <option key={a} value={a}>{a}</option>)}
        </select>
        {(entidade || acao) && (
          <button style={{ ...btnCancel, padding: '8px 16px' }} onClick={() => { setEntidade(''); setAcao(''); }}>Limpar</button>
        )}
        <span style={{ marginLeft: 'auto', fontSize: 12, color: '#8B6E63' }}>{filtrados.length} registro(s)</span>
      </div>

      <div style={{ ...card, overflow: 'auto' }}>
        <table className="salon-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ backgroundColor: '#FDF0E8' }}>
              {['Data/Hora', 'Entidade', 'Ação', 'Descrição'].map(h => <th key={h} style={th}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {filtrados.map(l => {
              const [bg, cor] = corAcao[l.acao] ?? ['#F0E6DC', '#8B6E63'];
              return (
                <tr key={l.id} style={{ borderTop: '1px solid #F0E6DC' }}>
                  <td style={{ ...td, whiteSpace: 'nowrap' }}>{dataHoraBR(l.criadoEm)}</td>
                  <td style={td}>{l.entidade}</td>
                  <td style={td}>
                    <span style={{ backgroundColor: bg, color: cor, padding: '3px 10px', borderRadius: 12, fontSize: 12, fontWeight: 600 }}>{l.acao}</span>
                  </td>
                  <td style={td}>{l.descricao ?? '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!carregando && filtrados.length === 0 && (
          <div style={{ padding: 48, textAlign: 'center', color: '#8B6E63' }}>
            <p style={{ fontFamily: 'Playfair Display, serif', fontSize: 18 }}>Nenhum registro encontrado</p>
          </div>
        )}
        {carregando && <div style={{ padding: 32, textAlign: 'center', color: '#8B6E63' }}>Carregando...</div>}
      </div>
    </div>
  );
}
