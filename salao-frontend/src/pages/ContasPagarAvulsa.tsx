import { Fragment, useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { contaPagarAvulsaService, type ContaPagarAvulsa } from '../services/contaPagarAvulsaService';
import { contasPagarService, type ContaPagar } from '../services/contasPagarService';
import { condicaoPagamentoService } from '../services/condicaoPagamentoService';
import { mensagemDeErro } from '../services/notaEntradaService';
import CampoBusca from '../components/CampoBusca';
import CampoData from '../components/CampoData';
import CampoCondicaoPagamento from '../components/CampoCondicaoPagamento';
import BaixaContaModal from '../components/BaixaContaModal';
import { BuscarFornecedorModal } from '../components/BuscaCadastros';
import { ConsultaFormaPagamento } from '../components/Consultas';
import ModalCadastro from '../components/ModalCadastro';
import FornecedorForm from './fornecedor/FornecedorForm';
import { useAlteracoesPendentes } from '../utils/alteracoesPendentes';
import { arred, dataBR, fmt, hojeISO } from '../utils/itensCompra';
import { th, td, card, inputStyle, labelStyle, btnNew, btnPrimary, btnCancel, pageTitle, pageSubtitle, erroBanner } from '../styles/theme';
import CampoDecimal from '../components/CampoDecimal';

const sitCfg: Record<string, { label: string; bg: string; color: string }> = {
  ABERTA:    { label: 'Aberta',    bg: '#FFF3CD', color: '#856404' },
  PAGA:      { label: 'Paga',      bg: '#D4EDDA', color: '#2D6A4F' },
  CANCELADA: { label: 'Cancelada', bg: '#F0E6DC', color: '#8B6E63' },
};
const aBtn = (bg: string, color: string): CSSProperties => ({
  backgroundColor: bg, color, border: 'none', borderRadius: 6, padding: '5px 12px', cursor: 'pointer',
  fontSize: 12, fontWeight: 600, fontFamily: 'Lato, sans-serif', marginRight: 4,
});
const g12: CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 16, marginBottom: 20 };
const dica: CSSProperties = { fontSize: 11, color: '#8B6E63', marginTop: 4, marginBottom: 0 };
const badge = (s: string) => {
  const c = sitCfg[s] ?? sitCfg.ABERTA;
  return <span style={{ backgroundColor: c.bg, color: c.color, padding: '4px 12px', borderRadius: 20, fontSize: 12, fontWeight: 600 }}>{c.label}</span>;
};
const chaveDe = (c: ContaPagarAvulsa) => `${c.fornecedorId}-${c.modelo}-${c.serie}-${c.numero}`;

export default function ContasPagarAvulsa() {
  const [lista, setLista] = useState<ContaPagarAvulsa[]>([]);
  const [erro, setErro] = useState('');
  const [formAberto, setFormAberto] = useState(false);
  const [expandida, setExpandida] = useState<string | null>(null);
  const [contaEmBaixa, setContaEmBaixa] = useState<ContaPagar | null>(null);

  const carregar = () => contaPagarAvulsaService.listar()
    .then(r => { setLista(r.data); setErro(''); })
    .catch(e => setErro(mensagemDeErro(e, 'Erro ao carregar as contas a pagar avulsas.')));

  useEffect(() => { carregar(); }, []);

  const cancelar = async (c: ContaPagarAvulsa) => {
    if (c.parcelasPagas > 0) { alert('Não é possível cancelar: existe parcela paga nesta conta.'); return; }
    if (!confirm(`Cancelar a conta avulsa ${c.numero}/${c.serie} (mod. ${c.modelo}) de ${c.fornecedorNome}?\n\nTodas as ${c.totalParcelas} parcela(s) serão canceladas.`)) return;
    try { await contaPagarAvulsaService.cancelar(c); await carregar(); }
    catch (e) { alert(mensagemDeErro(e, 'Erro ao cancelar a conta.')); }
  };

  return (
    <div style={{ padding: 32, width: '100%', maxWidth: '100%', boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
        <div>
          <h2 style={pageTitle}>Contas a Pagar Avulsa</h2>
          <p style={pageSubtitle}>Contas de fornecedores sem nota de entrada (aluguel, energia, serviços...), lançadas nas parcelas da condição de pagamento</p>
        </div>
        {!formAberto && <button style={btnNew} onClick={() => setFormAberto(true)}>+ Nova Conta Avulsa</button>}
      </div>

      {formAberto && (
        <FormularioAvulsa onCancelar={() => setFormAberto(false)} onSalvo={() => { setFormAberto(false); carregar(); }} />
      )}

      {erro && <p style={erroBanner}>{erro}</p>}

      <div style={{ ...card, overflow: 'auto' }}>
        <table className="salon-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ backgroundColor: '#FDF0E8' }}>
              {['Modelo / Série / Número', 'Fornecedor', 'Emissão', 'Valor Total', 'Parcelas', 'Situação', 'Ações'].map(h => <th key={h} style={th}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {lista.map(c => {
              const k = chaveDe(c);
              return (
                <Fragment key={k}>
                  <tr style={{ borderTop: '1px solid #F0E6DC' }}>
                    <td style={{ ...td, fontWeight: 600 }}>{c.modelo} / {c.serie} / {c.numero}</td>
                    <td style={td}>{c.fornecedorNome}</td>
                    <td style={td}>{dataBR(c.dataEmissao)}</td>
                    <td style={{ ...td, color: '#C97B6B', fontWeight: 600 }}>{fmt(c.valorTotal)}</td>
                    <td style={td}>{c.parcelasPagas}/{c.totalParcelas} paga(s)</td>
                    <td style={td}>{badge(c.situacao)}</td>
                    <td style={{ ...td, whiteSpace: 'nowrap' }}>
                      <button style={aBtn('#FDF0E8', '#8B6E63')} onClick={() => setExpandida(expandida === k ? null : k)}>
                        {expandida === k ? 'Ocultar parcelas' : 'Parcelas'}
                      </button>
                      {c.situacao !== 'CANCELADA' && c.parcelasPagas === 0 && (
                        <button style={aBtn('#F8D7DA', '#721C24')} onClick={() => cancelar(c)}>Cancelar</button>
                      )}
                    </td>
                  </tr>
                  {expandida === k && (
                    <tr>
                      <td colSpan={7} style={{ padding: '4px 16px 16px', backgroundColor: '#FFFBF8' }}>
                        {c.observacoes && <p style={{ ...dica, marginBottom: 8 }}>Observações: {c.observacoes}</p>}
                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                          <thead>
                            <tr>{['Parcela', 'Vencimento', 'Forma', 'Valor', 'Situação', 'Pago em', 'Valor pago', ''].map(h => <th key={h} style={{ ...th, padding: '8px 12px' }}>{h}</th>)}</tr>
                          </thead>
                          <tbody>
                            {c.parcelas.map(p => (
                              <tr key={p.id} style={{ borderTop: '1px solid #F0E6DC' }}>
                                <td style={{ padding: '8px 12px', fontSize: 13 }}>{p.avulsa?.numeroParcela}/{p.avulsa?.totalParcelas}</td>
                                <td style={{ padding: '8px 12px', fontSize: 13 }}>{dataBR(p.dataVencimento)}</td>
                                <td style={{ padding: '8px 12px', fontSize: 13 }}>{p.formaPagamento?.formaPagamento ?? '—'}</td>
                                <td style={{ padding: '8px 12px', fontSize: 13, fontWeight: 600, color: '#C97B6B' }}>{fmt(p.valor)}</td>
                                <td style={{ padding: '8px 12px' }}>{badge(p.situacao)}</td>
                                <td style={{ padding: '8px 12px', fontSize: 13 }}>{p.dataPagamento ? dataBR(p.dataPagamento) : '—'}</td>
                                <td style={{ padding: '8px 12px', fontSize: 13 }}>{p.valorPago != null ? fmt(p.valorPago) : '—'}</td>
                                <td style={{ padding: '8px 12px' }}>
                                  {p.situacao === 'ABERTA' && <button style={aBtn('#D4EDDA', '#2D6A4F')} onClick={() => setContaEmBaixa(p)}>Pagar</button>}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
        {lista.length === 0 && (
          <div style={{ padding: 48, textAlign: 'center', color: '#8B6E63' }}>
            <p style={{ fontFamily: 'Playfair Display, serif', fontSize: 18 }}>Nenhuma conta avulsa cadastrada</p>
          </div>
        )}
      </div>

      {contaEmBaixa && (
        <BaixaContaModal
          tipo="pagamento"
          descricao={contaEmBaixa.descricao}
          calcular={data => contasPagarService.calcularBaixa(contaEmBaixa.id, data).then(r => r.data)}
          confirmar={data => contasPagarService.pagar(contaEmBaixa.id, data)}
          onClose={() => setContaEmBaixa(null)}
          onConcluido={() => { setContaEmBaixa(null); carregar(); }}
        />
      )}
    </div>
  );
}

// ------------------------------------------------------------------ formulário

interface LinhaParcela { dataVencimento: string; valor: string; formaPagamentoId: number | '' }

function FormularioAvulsa({ onSalvo, onCancelar }: { onSalvo: () => void; onCancelar: () => void }) {
  const { sair, monitorar } = useAlteracoesPendentes(); // "Descartar alterações?" ao sair com algo alterado
  const hoje = hojeISO();
  const [chave, setChave] = useState({ modelo: '', serie: '', numero: '' });
  const [fornecedor, setFornecedor] = useState<{ id: number; nome: string } | null>(null);
  const [buscandoFornecedor, setBuscandoFornecedor] = useState(false);
  const [cadastrandoFornecedor, setCadastrandoFornecedor] = useState(false);
  const [dataEmissao, setDataEmissao] = useState(hoje);
  const [valorOriginal, setValorOriginal] = useState('');
  const [condicaoId, setCondicaoId] = useState<number | ''>('');
  const [observacoes, setObservacoes] = useState('');
  const [parcelas, setParcelas] = useState<LinhaParcela[] | null>(null);
  const [gerando, setGerando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');

  // mudar o que define as parcelas descarta as parcelas já geradas
  const mudouBase = () => {
    setErro('');
    if (parcelas) { setParcelas(null); setAviso('Os dados da conta mudaram: clique em "Gerar Parcelas" de novo.'); }
  };

  const gerarParcelas = async () => {
    setErro(''); setAviso('');
    if (condicaoId === '') { setErro('Selecione uma Condição de Pagamento.'); return; }
    const valor = Number(valorOriginal);
    if (!(valor > 0)) { setErro('Informe o Valor Original antes de gerar as parcelas.'); return; }
    if (!dataEmissao) { setErro('Informe a Data de Emissão antes de gerar as parcelas.'); return; }
    setGerando(true);
    try {
      const [previa, condicao] = await Promise.all([
        condicaoPagamentoService.previaParcelas(condicaoId, valor, dataEmissao),
        condicaoPagamentoService.buscarPorId(condicaoId),
      ]);
      if (previa.data.length === 0) { setErro('A condição de pagamento não possui parcelas cadastradas.'); return; }
      const formasCondicao = [...(condicao.data.parcelas ?? [])]
        .sort((a, b) => a.numeroParcela - b.numeroParcela).map(p => p.formaPagamento?.id ?? '');
      setParcelas(previa.data.map((p, i) => ({
        dataVencimento: p.dataVencimento, valor: arred(p.valor).toFixed(2), formaPagamentoId: formasCondicao[i] ?? '',
      })));
    } catch (e) {
      setErro(mensagemDeErro(e, 'Não foi possível carregar as parcelas da condição de pagamento.'));
    } finally {
      setGerando(false);
    }
  };

  const mudarParcela = (i: number, mudanca: Partial<LinhaParcela>) => {
    setParcelas(prev => prev && prev.map((p, idx) => (idx === i ? { ...p, ...mudanca } : p)));
    setErro('');
  };

  const somaParcelas = arred((parcelas ?? []).reduce((s, p) => s + (Number(p.valor) || 0), 0));

  const salvar = async () => {
    const digitos = (t: string, max: number) => new RegExp(`^\\d{1,${max}}$`).test(t.trim());
    if (!fornecedor) { setErro('Selecione o fornecedor.'); return; }
    if (!chave.modelo.trim() || !chave.serie.trim() || !chave.numero.trim()) { setErro('Informe número, modelo e série da conta.'); return; }
    if (!digitos(chave.modelo, 3)) { setErro('Modelo deve ter só números (até 3 dígitos).'); return; }
    if (!digitos(chave.serie, 3)) { setErro('A Série tem no máximo 3 dígitos (só números).'); return; }
    if (!digitos(chave.numero, 9)) { setErro('Número deve ter só números (até 9 dígitos).'); return; }
    if (!(Number(valorOriginal) > 0)) { setErro('Informe o valor original.'); return; }
    if (!dataEmissao) { setErro('Informe a data de emissão.'); return; }
    if (dataEmissao > hoje) { setErro('Data de emissão não pode ser posterior à data atual.'); return; }
    if (condicaoId === '') { setErro('Selecione a condição de pagamento.'); return; }
    if (!parcelas || parcelas.length === 0) { setErro('Clique em "Gerar Parcelas" antes de salvar.'); return; }
    if (parcelas.some(p => !p.dataVencimento)) { setErro('Informe o vencimento de todas as parcelas.'); return; }
    if (parcelas.some(p => p.dataVencimento < dataEmissao)) { setErro('Nenhum vencimento pode ser anterior à emissão.'); return; }
    if (parcelas.some(p => !(Number(p.valor) > 0))) { setErro('O valor de cada parcela deve ser maior que zero.'); return; }
    if (Math.abs(somaParcelas - arred(Number(valorOriginal))) > 0.001) {
      setErro(`A soma das parcelas (${fmt(somaParcelas)}) deve ser igual ao Valor Original (${fmt(Number(valorOriginal))}).`); return;
    }
    setSalvando(true);
    try {
      await contaPagarAvulsaService.criar({
        fornecedorId: fornecedor.id, modelo: chave.modelo.trim(), serie: chave.serie.trim(), numero: chave.numero.trim(),
        dataEmissao, valorOriginal: Number(valorOriginal), condicaoPagamentoId: condicaoId,
        observacoes: observacoes.trim() || undefined,
        parcelas: parcelas.map(p => ({ dataVencimento: p.dataVencimento, valor: Number(p.valor), formaPagamentoId: p.formaPagamentoId || null })),
      });
      onSalvo();
    } catch (e) {
      setErro(mensagemDeErro(e, 'Erro ao salvar a conta.'));
      setSalvando(false);
    }
  };

  return (
    <div {...monitorar} style={{ ...card, padding: 32, marginBottom: 32 }}>
      <h3 style={{ fontFamily: 'Playfair Display, serif', fontSize: 18, color: '#3D2B1F', marginTop: 0 }}>Nova Conta a Pagar Avulsa</h3>
      {erro && <p style={erroBanner}>{erro}</p>}

      <div style={g12}>
        <div style={{ gridColumn: 'span 1' }}>
          <label style={labelStyle}>Modelo *</label>
          <input inputMode="numeric" maxLength={3} style={inputStyle} value={chave.modelo}
            onChange={e => { setChave({ ...chave, modelo: e.target.value.replace(/\D/g, '') }); setErro(''); }} />
        </div>
        <div style={{ gridColumn: 'span 1' }}>
          <label style={labelStyle}>Série *</label>
          <input inputMode="numeric" maxLength={3} style={inputStyle} value={chave.serie}
            onChange={e => { setChave({ ...chave, serie: e.target.value.replace(/\D/g, '') }); setErro(''); }} />
        </div>
        <div style={{ gridColumn: 'span 2' }}>
          <label style={labelStyle}>Número *</label>
          <input inputMode="numeric" maxLength={9} style={inputStyle} value={chave.numero}
            onChange={e => { setChave({ ...chave, numero: e.target.value.replace(/\D/g, '') }); setErro(''); }} />
        </div>
        <div style={{ gridColumn: 'span 5' }}>
          <label style={labelStyle}>Fornecedor *</label>
          <CampoBusca valor={fornecedor ? `#${fornecedor.id} — ${fornecedor.nome}` : ''} placeholder="Clique para buscar o fornecedor"
            onBuscar={() => setBuscandoFornecedor(true)} onLimpar={() => setFornecedor(null)} />
        </div>
        <div style={{ gridColumn: 'span 3' }}>
          <label style={labelStyle}>Emissão *</label>
          <CampoData value={dataEmissao} max={hoje} onChange={v => { setDataEmissao(v); mudouBase(); }} />
        </div>
      </div>

      <div style={{ ...g12, alignItems: 'end' }}>
        <div style={{ gridColumn: 'span 3' }}>
          <label style={labelStyle}>Valor Original (R$) *</label>
          <CampoDecimal min={0} step={0.01} style={{ ...inputStyle, textAlign: 'right' }} placeholder="0,00" value={valorOriginal}
            onChange={e => { setValorOriginal(e.target.value); mudouBase(); }} />
        </div>
        <div style={{ gridColumn: 'span 5' }}>
          <label style={labelStyle}>Condição de Pagamento *</label>
          <CampoCondicaoPagamento value={condicaoId === '' ? null : condicaoId}
            onChange={v => { setCondicaoId(v ?? ''); mudouBase(); }} />
        </div>
        <div style={{ gridColumn: 'span 4' }}>
          <button type="button" onClick={gerarParcelas} disabled={gerando}
            style={{ ...btnPrimary, width: '100%', padding: '11px 20px', opacity: gerando ? 0.6 : 1 }}>
            {gerando ? 'Gerando...' : 'Gerar Parcelas'}
          </button>
        </div>
      </div>

      {aviso && <p style={{ backgroundColor: '#FFF3CD', color: '#856404', padding: '10px 14px', borderRadius: 8, fontSize: 13 }}>{aviso}</p>}
      {parcelas && (
        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 16 }}>
          <thead>
            <tr style={{ backgroundColor: '#FDF0E8' }}>
              {['Parcela', 'Vencimento', 'Forma de Pagamento', 'Valor (R$)'].map(h => <th key={h} style={{ ...th, padding: '8px 12px' }}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {parcelas.map((p, i) => (
              <tr key={i} style={{ borderTop: '1px solid #F0E6DC' }}>
                <td style={{ padding: '8px 12px', fontSize: 13, fontWeight: 600 }}>{i + 1}/{parcelas.length}</td>
                <td style={{ padding: '6px 12px', width: 220 }}>
                  <CampoData value={p.dataVencimento} min={dataEmissao} onChange={v => mudarParcela(i, { dataVencimento: v })} />
                </td>
                <td style={{ padding: '6px 12px' }}>
                  <ConsultaFormaPagamento value={p.formaPagamentoId}
                    onChange={id => mudarParcela(i, { formaPagamentoId: id ?? '' })} />
                </td>
                <td style={{ padding: '6px 12px', width: 180 }}>
                  <CampoDecimal min={0} step={0.01} style={{ ...inputStyle, textAlign: 'right' }} value={p.valor}
                    onChange={e => mudarParcela(i, { valor: e.target.value })} />
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr style={{ borderTop: '2px solid #E8D5CC', backgroundColor: '#FDF0E8' }}>
              <td colSpan={3} style={{ padding: '8px 12px', fontWeight: 700, fontSize: 13 }}>
                Total {Math.abs(somaParcelas - arred(Number(valorOriginal) || 0)) > 0.001 && (
                  <span style={{ color: '#721C24', fontWeight: 400 }}> — diferente do Valor Original ({fmt(Number(valorOriginal) || 0)})</span>
                )}
              </td>
              <td style={{ padding: '8px 12px', fontWeight: 700, fontSize: 14, color: '#C97B6B', textAlign: 'right' }}>{fmt(somaParcelas)}</td>
            </tr>
          </tfoot>
        </table>
      )}
      {parcelas && <p style={{ ...dica, marginTop: -8, marginBottom: 16 }}>Vencimentos e valores podem ser ajustados; a soma precisa fechar com o Valor Original.</p>}

      <div style={{ marginBottom: 20 }}>
        <label style={labelStyle}>Observações</label>
        <textarea style={{ ...inputStyle, minHeight: 60, resize: 'vertical' }} maxLength={500} value={observacoes}
          placeholder="Ex.: conta de energia de outubro" onChange={e => setObservacoes(e.target.value)} />
      </div>

      <div style={{ display: 'flex', gap: 12 }}>
        <button onClick={salvar} disabled={salvando} style={{ ...btnPrimary, opacity: salvando ? 0.6 : 1 }}>{salvando ? 'Salvando...' : 'Salvar'}</button>
        <button onClick={() => sair(onCancelar)} style={btnCancel}>Cancelar</button>
      </div>

      {buscandoFornecedor && (
        <BuscarFornecedorModal onClose={() => setBuscandoFornecedor(false)}
          onSelecionar={f => { setFornecedor({ id: f.id, nome: f.fornecedor }); setBuscandoFornecedor(false); setErro(''); }}
          onNovo={() => { setBuscandoFornecedor(false); setCadastrandoFornecedor(true); }} />
      )}
      {cadastrandoFornecedor && (
        <ModalCadastro aberto onFechar={() => setCadastrandoFornecedor(false)}>
          <FornecedorForm embutido onCancelar={() => setCadastrandoFornecedor(false)}
            onSalvo={f => { setCadastrandoFornecedor(false); setFornecedor({ id: f.id, nome: f.fornecedor }); setErro(''); }} />
        </ModalCadastro>
      )}
    </div>
  );
}
