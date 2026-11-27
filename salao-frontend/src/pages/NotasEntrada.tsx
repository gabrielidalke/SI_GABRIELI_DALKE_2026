import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { notaEntradaService, mensagemDeErro, caminhoCancelarNota, type NotaEntradaResumo, type SituacaoNota } from '../services/notaEntradaService';
import { th, td, card, btnNew, pageTitle, pageSubtitle } from '../styles/theme';
import { num2 } from '../utils/itensCompra';

const situacaoCfg: Record<SituacaoNota, { label: string; bg: string; color: string }> = {
  PENDENTE:  { label: 'Pendente',  bg: '#FFF3CD', color: '#856404' },
  CONFERIDA: { label: 'Conferida', bg: '#D4EDDA', color: '#2D6A4F' },
  CANCELADA: { label: 'Cancelada', bg: '#F0E6DC', color: '#8B6E63' },
};

const aBtn = (bg: string, color: string): CSSProperties => ({
  backgroundColor: bg, color, border: 'none', borderRadius: 6,
  padding: '5px 12px', cursor: 'pointer', fontSize: 12, fontWeight: 600,
  fontFamily: 'Lato, sans-serif', marginRight: 4,
});

const dataBR = (iso?: string | null) => (iso ? iso.split('-').reverse().join('/') : '—');
const brl = (v: number) => `R$ ${num2(Number(v))}`;

export default function NotasEntrada() {
  const navigate = useNavigate();
  const [lista, setLista] = useState<NotaEntradaResumo[]>([]);
  const [erro, setErro] = useState('');

  useEffect(() => {
    notaEntradaService.listar()
      .then(r => setLista(r.data))
      .catch(e => setErro(mensagemDeErro(e, 'Erro ao carregar as notas de entrada.')));
  }, []);

  return (
    <div style={{ padding: 32, width: '100%', maxWidth: '100%', boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
        <div>
          <h2 style={pageTitle}>Notas de Entrada</h2>
          <p style={pageSubtitle}>Notas fiscais recebidas dos fornecedores. Salva como Conferida, a nota dá entrada no estoque e gera as contas a pagar</p>
        </div>
        <button onClick={() => navigate('/notas-entrada/nova')} style={btnNew}>+ Nova Nota de Entrada</button>
      </div>

      {erro && <p style={{ color: '#721C24', backgroundColor: '#F8D7DA', padding: '10px 14px', borderRadius: 8, fontSize: 13 }}>{erro}</p>}

      <div style={{ ...card, overflow: 'auto' }}>
        <table className="salon-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ backgroundColor: '#FDF0E8' }}>
              {['Modelo / Série / Número', 'Fornecedor', 'Emissão', 'Chegada', 'Valor Total', 'Pedido', 'Situação'].map(h => (
                <th key={h} style={th}>{h}</th>
              ))}
              <th style={th}>Ações</th>
            </tr>
          </thead>
          <tbody>
            {lista.map(n => {
              const sc = situacaoCfg[n.situacao] ?? situacaoCfg.PENDENTE;
              return (
                <tr key={`${n.modelo}-${n.serie}-${n.numero}-${n.fornecedorId}`} style={{ borderTop: '1px solid #F0E6DC' }}>
                  <td style={{ ...td, fontWeight: 600 }}>{n.modelo} / {n.serie} / {n.numero}</td>
                  <td style={td}>{n.fornecedorNome || `Fornecedor ${n.fornecedorId}`}</td>
                  <td style={td}>{dataBR(n.dataEmissao)}</td>
                  <td style={td}>{dataBR(n.dataChegada)}</td>
                  <td style={{ ...td, color: '#C97B6B', fontWeight: 600 }}>{brl(n.valorTotal)}</td>
                  <td style={td}>{n.pedido ? `${n.pedido.modelo}/${n.pedido.serie}/${n.pedido.numero}` : '—'}</td>
                  <td style={td}>
                    <span style={{ backgroundColor: sc.bg, color: sc.color, padding: '4px 12px', borderRadius: 20, fontSize: 12, fontWeight: 600 }}>
                      {sc.label}
                    </span>
                  </td>
                  <td style={td}>
                    {/* Nota de entrada não é editada nem excluída pela lista: só cancelada (com motivo) */}
                    {n.situacao !== 'CANCELADA' && (
                      <button style={aBtn('#F8D7DA', '#721C24')} onClick={() => navigate(caminhoCancelarNota(n))}>Cancelar</button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {lista.length === 0 && (
          <div style={{ padding: 48, textAlign: 'center', color: '#8B6E63' }}>
            <p style={{ fontFamily: 'Playfair Display, serif', fontSize: 18 }}>Nenhuma nota de entrada cadastrada</p>
          </div>
        )}
      </div>
    </div>
  );
}
