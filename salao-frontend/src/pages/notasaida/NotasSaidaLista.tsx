import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  notaSaidaService, caminhoTelaNotaSaida, rotaNota,
  type NotaSaidaResumo, type SituacaoNotaSaida, type TipoNotaSaida,
} from '../../services/notaSaidaService';
import { mensagemDeErro } from '../../services/notaEntradaService';
import { dataBR, fmt } from '../../utils/itensCompra';
import { th, td, card, btnNew, pageTitle, pageSubtitle, erroBanner } from '../../styles/theme';

const situacaoCfg: Record<SituacaoNotaSaida, { label: string; bg: string; color: string }> = {
  PENDENTE:  { label: 'Pendente',  bg: '#FFF3CD', color: '#856404' },
  CONFERIDA: { label: 'Conferida', bg: '#D4EDDA', color: '#2D6A4F' },
  CANCELADA: { label: 'Cancelada', bg: '#F0E6DC', color: '#8B6E63' },
};
const aBtn = (bg: string, color: string): CSSProperties => ({
  backgroundColor: bg, color, border: 'none', borderRadius: 6, padding: '5px 12px', cursor: 'pointer',
  fontSize: 12, fontWeight: 600, fontFamily: 'Lato, sans-serif', marginRight: 4,
});

// Lista das Notas de Saída ou de Serviço: igual à de Notas de Entrada, só com "Cancelar"
export default function NotasSaidaLista({ tipo }: { tipo: TipoNotaSaida }) {
  const navigate = useNavigate();
  const [lista, setLista] = useState<NotaSaidaResumo[]>([]);
  const [erro, setErro] = useState('');
  const ehSaida = tipo === 'saida';
  const titulo = ehSaida ? 'Notas de Saída' : 'Notas de Serviço';

  useEffect(() => {
    notaSaidaService(tipo).listar()
      .then(r => { setLista(r.data); setErro(''); })
      .catch(e => setErro(mensagemDeErro(e, `Erro ao carregar as ${titulo.toLowerCase()}.`)));
  }, [tipo, titulo]);

  return (
    <div style={{ padding: 32, width: '100%', maxWidth: '100%', boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
        <div>
          <h2 style={pageTitle}>{titulo}</h2>
          <p style={pageSubtitle}>
            {ehSaida
              ? 'Venda de produtos ao cliente. Salva como Conferida, a nota baixa o estoque e gera as contas a receber'
              : 'Serviços prestados ao cliente. Salva como Conferida, a nota gera as contas a receber'}
          </p>
        </div>
        <button onClick={() => navigate(`${rotaNota(tipo)}/nova`)} style={btnNew}>+ Nova {ehSaida ? 'Nota de Saída' : 'Nota de Serviço'}</button>
      </div>

      {erro && <p style={erroBanner}>{erro}</p>}

      <div style={{ ...card, overflow: 'auto' }}>
        <table className="salon-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ backgroundColor: '#FDF0E8' }}>
              {['Modelo / Série / Número', 'Cliente', 'Emissão', 'Valor Total', 'Situação', 'Ações'].map(h => <th key={h} style={th}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {lista.map(n => {
              const sc = situacaoCfg[n.situacao] ?? situacaoCfg.PENDENTE;
              return (
                <tr key={`${n.modelo}-${n.serie}-${n.numero}-${n.clienteId}`} style={{ borderTop: '1px solid #F0E6DC' }}>
                  <td style={{ ...td, fontWeight: 600 }}>{n.modelo} / {n.serie} / {n.numero}</td>
                  <td style={td}>{n.clienteNome || `Cliente ${n.clienteId}`}</td>
                  <td style={td}>{dataBR(n.dataEmissao)}</td>
                  <td style={{ ...td, color: '#C97B6B', fontWeight: 600 }}>{fmt(n.valorTotal)}</td>
                  <td style={td}>
                    <span style={{ backgroundColor: sc.bg, color: sc.color, padding: '4px 12px', borderRadius: 20, fontSize: 12, fontWeight: 600 }}>{sc.label}</span>
                  </td>
                  <td style={td}>
                    {/* a nota não é editada nem excluída pela lista: só cancelada (com motivo) */}
                    {n.situacao !== 'CANCELADA' && (
                      <button style={aBtn('#F8D7DA', '#721C24')} onClick={() => navigate(`${caminhoTelaNotaSaida(tipo, n)}?cancelar=1`)}>Cancelar</button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {lista.length === 0 && (
          <div style={{ padding: 48, textAlign: 'center', color: '#8B6E63' }}>
            <p style={{ fontFamily: 'Playfair Display, serif', fontSize: 18 }}>Nenhuma {ehSaida ? 'nota de saída' : 'nota de serviço'} cadastrada</p>
          </div>
        )}
      </div>
    </div>
  );
}
