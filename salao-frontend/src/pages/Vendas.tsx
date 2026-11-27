import { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import type { CSSProperties } from 'react';
import axios from 'axios';
import { vendaService, type Venda, type VendaRequest } from '../services/vendaService';
import { th, td, inputStyle, labelStyle, card, modalOverlay, modalBox, btnPrimary, btnCancel, btnEdit, btnNew, pageTitle, pageSubtitle, erroBanner, sectionTitle } from '../styles/theme';
import CampoData from '../components/CampoData';
import { dataBR } from '../utils/itensCompra';
import CampoDecimal from '../components/CampoDecimal';
import { num2 } from '../utils/itensCompra';

const API = 'http://localhost:8080/api';
const g12: CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 16, marginBottom: 20 };
const sel = { ...inputStyle, cursor: 'pointer' };

const statusCfg: Record<string, { label: string; bg: string; color: string }> = {
  RASCUNHO:   { label: 'Rascunho',    bg: '#E8E8E8', color: '#555555' },
  VALIDADA:   { label: 'Validada',    bg: '#D1ECF1', color: '#0C5460' },
  NFE_GERADA: { label: 'NF-e Gerada', bg: '#D4EDDA', color: '#2D6A4F' },
  CANCELADA:  { label: 'Cancelada',   bg: '#F8D7DA', color: '#721C24' },
};

const aBtn = (bg: string, color: string): CSSProperties => ({
  backgroundColor: bg, color, border: 'none', borderRadius: 6,
  padding: '5px 12px', cursor: 'pointer', fontSize: 12, fontWeight: 600,
  fontFamily: 'Lato, sans-serif', marginRight: 4,
});

interface ClienteOpt { id: number; nome: string; }
interface ProdutoOpt { id: number; nome: string; precoVenda: number; }
interface CondicaoPagamentoOpt { id: number; condicao: string; }

// Quantidade/preço ficam como texto enquanto editados: guardar já como number faz o React
// reescrever o valor a cada tecla (o "." do decimal some assim que é digitado, "35.5" vira
// "35" na hora), e a única forma confiável de mudar o valor passa a ser a setinha.
interface ItemLocal {
  _key: number;
  produtoId: number | '';
  quantidade: string;
  precoUnitario: string;
}

const EMPTY_FORM = { numeroVenda: '', dataVenda: '', clienteId: '' as number | '', condicaoPagamentoId: '' as number | '', observacao: '' };

export default function Vendas() {
  const navigate = useNavigate();
  const keyRef = useRef(0);
  const nextKey = () => ++keyRef.current;
  const emptyItem = (): ItemLocal => ({ _key: nextKey(), produtoId: '', quantidade: '1', precoUnitario: '' });

  const [lista,    setLista]    = useState<Venda[]>([]);
  const [modal,    setModal]    = useState(false);
  const [modoVer,  setModoVer]  = useState(false);
  const [editId,   setEditId]   = useState<number | null>(null);
  const [form,     setForm]     = useState(EMPTY_FORM);
  const [itens,    setItens]    = useState<ItemLocal[]>([]);
  const [erro,     setErro]     = useState('');
  const [clientes, setClientes] = useState<ClienteOpt[]>([]);
  const [produtos, setProdutos] = useState<ProdutoOpt[]>([]);
  const [condicoes, setCondicoes] = useState<CondicaoPagamentoOpt[]>([]);

  useEffect(() => { carregar(); }, []);

  const carregar = async () => {
    try { const r = await vendaService.listar(); setLista(r.data); }
    catch (e) { console.error('Erro ao carregar vendas:', e); }
  };

  const carregarOpcoes = async () => {
    try {
      const [c, p, cp] = await Promise.all([
        axios.get<ClienteOpt[]>(`${API}/clientes`),
        axios.get<ProdutoOpt[]>(`${API}/produtos`),
        axios.get<CondicaoPagamentoOpt[]>(`${API}/condicoes-pagamento`),
      ]);
      setClientes(c.data);
      setProdutos(p.data);
      setCondicoes(cp.data);
    } catch (e) { console.error('Erro ao carregar opções:', e); }
  };

  const abrirNovo = () => {
    carregarOpcoes();
    setForm(EMPTY_FORM);
    setItens([emptyItem()]);
    setErro(''); setModoVer(false); setEditId(null); setModal(true);
  };

  const abrirVer = (venda: Venda, ver = false) => {
    carregarOpcoes();
    setForm({
      numeroVenda: venda.numeroVenda,
      dataVenda:   venda.dataVenda,
      clienteId:   venda.cliente?.id ?? '',
      condicaoPagamentoId: venda.condicaoPagamento?.id ?? '',
      observacao:  venda.observacao || '',
    });
    setItens(
      (venda.itens || []).map(i => ({
        _key:          nextKey(),
        produtoId:     i.produto?.id ?? i.produtoId ?? '',
        quantidade:    String(i.quantidade),
        precoUnitario: String(i.precoUnitario),
      }))
    );
    setErro(''); setModoVer(ver); setEditId(venda.id); setModal(true);
  };

  const addItem = () => setItens(prev => [...prev, emptyItem()]);
  const removeItem = (key: number) => setItens(prev => prev.filter(i => i._key !== key));

  const updateItem = (key: number, updates: Partial<Omit<ItemLocal, '_key'>>) => {
    setItens(prev => prev.map(i => {
      if (i._key !== key) return i;
      const next = { ...i, ...updates };
      if ('produtoId' in updates && updates.produtoId && !i.precoUnitario) {
        const prod = produtos.find(p => p.id === Number(updates.produtoId));
        if (prod) next.precoUnitario = String(prod.precoVenda);
      }
      return next;
    }));
  };

  const total = itens.reduce((s, i) => s + (Number(i.quantidade) || 0) * (Number(i.precoUnitario) || 0), 0);

  const salvar = async () => {
    if (!form.numeroVenda.trim()) { setErro('Nº Venda é obrigatório.'); return; }
    if (!form.dataVenda)          { setErro('Data é obrigatória.'); return; }
    if (!form.clienteId)          { setErro('Cliente é obrigatório.'); return; }
    if (itens.length === 0)       { setErro('Adicione pelo menos um item.'); return; }
    if (itens.some(i => !i.produtoId)) { setErro('Selecione o produto em todos os itens.'); return; }
    if (itens.some(i => !i.quantidade || Number(i.quantidade) <= 0)) { setErro('Quantidade deve ser maior que zero em todos os itens.'); return; }
    if (itens.some(i => i.precoUnitario === '' || Number(i.precoUnitario) < 0)) { setErro('Preço unitário é obrigatório em todos os itens.'); return; }
    const dto: VendaRequest = {
      numeroVenda: form.numeroVenda,
      dataVenda:   form.dataVenda,
      clienteId:   form.clienteId ? Number(form.clienteId) : null,
      condicaoPagamentoId: form.condicaoPagamentoId ? Number(form.condicaoPagamentoId) : null,
      observacao:  form.observacao,
      itens: itens.map(i => ({
        produtoId:     Number(i.produtoId),
        quantidade:    Number(i.quantidade),
        precoUnitario: Number(i.precoUnitario),
      })),
    };
    try {
      editId
        ? await vendaService.atualizar(editId, dto)
        : await vendaService.criar(dto);
      setModal(false); carregar();
    } catch (e: any) { setErro(e?.response?.data?.mensagem || e?.response?.data?.message || 'Erro ao salvar.'); }
  };

  const handleValidar = async (id: number) => {
    if (!confirm('Validar esta venda?')) return;
    try { await vendaService.validar(id); carregar(); }
    catch (e: any) { alert(e?.response?.data?.mensagem || e?.response?.data?.message || 'Erro ao validar.'); }
  };

  const handleGerarNfe = async (id: number) => {
    if (!confirm('Gerar NF-e para esta venda?')) return;
    try { await vendaService.gerarNfe(id); carregar(); }
    catch (e: any) { alert(e?.response?.data?.mensagem || e?.response?.data?.message || 'Erro ao gerar NF-e.'); }
  };

  const handleCancelar = async (id: number) => {
    if (!confirm('Cancelar esta venda?')) return;
    try { await vendaService.cancelar(id); carregar(); }
    catch (e: any) { alert(e?.response?.data?.mensagem || e?.response?.data?.message || 'Erro ao cancelar.'); }
  };

  return (
    <div style={{ padding: 32, width: '100%', maxWidth: '100%', boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
        <div>
          <h2 style={pageTitle}>Vendas</h2>
          <p style={pageSubtitle}>Gerencie as vendas do salão</p>
        </div>
        <button onClick={abrirNovo} style={btnNew}>+ Nova Venda</button>
      </div>

      <div style={{ ...card, overflow: 'auto' }}>
        <table className="salon-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ backgroundColor: '#FDF0E8' }}>
              {['Nº Venda', 'Data', 'Cliente', 'Valor Total (R$)', 'Status'].map(h => (
                <th key={h} style={th}>{h}</th>
              ))}
              <th style={{ ...th, minWidth: 230 }}>Ações</th>
            </tr>
          </thead>
          <tbody>
            {lista.map(venda => {
              const sc = statusCfg[venda.status] ?? statusCfg.RASCUNHO;
              return (
                <tr key={venda.id} style={{ borderTop: '1px solid #F0E6DC' }}>
                  <td style={{ ...td, fontWeight: 600 }}>{venda.numeroVenda}</td>
                  <td style={td}>{dataBR(venda.dataVenda)}</td>
                  <td style={td}>{venda.cliente?.nome || '—'}</td>
                  <td style={{ ...td, color: '#C97B6B', fontWeight: 600 }}>R$ {num2(Number(venda.valorTotal))}</td>
                  <td style={td}>
                    <span style={{ backgroundColor: sc.bg, color: sc.color, padding: '4px 12px', borderRadius: 20, fontSize: 12, fontWeight: 600 }}>
                      {sc.label}
                    </span>
                  </td>
                  <td style={td}>
                    {venda.status === 'RASCUNHO' && (<>
                      <button style={{ ...btnEdit, marginRight: 4 }} onClick={() => abrirVer(venda)}>Editar</button>
                      <button style={aBtn('#D1ECF1', '#0C5460')} onClick={() => handleValidar(venda.id)}>Validar</button>
                      <button style={aBtn('#F8D7DA', '#721C24')} onClick={() => handleCancelar(venda.id)}>Cancelar</button>
                    </>)}
                    {venda.status === 'VALIDADA' && (<>
                      <button style={aBtn('#FDF0E8', '#8B6E63')} onClick={() => abrirVer(venda, true)}>Ver</button>
                      <button style={aBtn('#D4EDDA', '#2D6A4F')} onClick={() => handleGerarNfe(venda.id)}>Gerar NF-e</button>
                      <button style={aBtn('#F8D7DA', '#721C24')} onClick={() => handleCancelar(venda.id)}>Cancelar</button>
                    </>)}
                    {venda.status === 'NFE_GERADA' && (<>
                      <button style={aBtn('#FDF0E8', '#8B6E63')} onClick={() => abrirVer(venda, true)}>Ver</button>
                      <button style={aBtn('#D4EDDA', '#2D6A4F')} onClick={() => navigate('/notas-fiscais-saida')}>Ver NF-e</button>
                    </>)}
                    {venda.status === 'CANCELADA' && (
                      <button style={aBtn('#FDF0E8', '#8B6E63')} onClick={() => abrirVer(venda, true)}>Ver</button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {lista.length === 0 && (
          <div style={{ padding: 48, textAlign: 'center', color: '#8B6E63' }}>
            <p style={{ fontFamily: 'Playfair Display, serif', fontSize: 18 }}>Nenhuma venda cadastrada</p>
          </div>
        )}
      </div>

      {modal && (
        <div style={modalOverlay}>
          <div style={{ ...modalBox, maxWidth: 900, width: '94%', maxHeight: '92vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
              <h3 style={{ fontFamily: 'Playfair Display, serif', fontSize: 22, color: '#3D2B1F', margin: 0 }}>
                {modoVer ? 'Detalhes da Venda' : (editId ? 'Editar Venda' : 'Nova Venda')}
              </h3>
              <button onClick={() => setModal(false)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: '#8B6E63', lineHeight: 1 }}>✕</button>
            </div>
            {erro && <p style={erroBanner}>{erro}</p>}

            <div style={g12}>
              <div style={{ gridColumn: 'span 4' }}>
                <label style={labelStyle}>Nº Venda *</label>
                <input style={inputStyle} placeholder="Ex: V-2024-001" value={form.numeroVenda} onChange={e => setForm({ ...form, numeroVenda: e.target.value })} disabled={modoVer} />
              </div>
              <div style={{ gridColumn: 'span 4' }}>
                <label style={labelStyle}>Data *</label>
                <CampoData value={form.dataVenda} onChange={v => setForm({ ...form, dataVenda: v })} disabled={modoVer} />
              </div>
              <div style={{ gridColumn: 'span 4' }}>
                <label style={labelStyle}>Cliente *</label>
                <select style={sel} value={form.clienteId} onChange={e => setForm({ ...form, clienteId: e.target.value ? Number(e.target.value) : '' })} disabled={modoVer}>
                  <option value="">Selecione o cliente</option>
                  {clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
                </select>
              </div>
              <div style={{ gridColumn: 'span 4' }}>
                <label style={labelStyle}>Condição de Pagamento</label>
                <select style={sel} value={form.condicaoPagamentoId} onChange={e => setForm({ ...form, condicaoPagamentoId: e.target.value ? Number(e.target.value) : '' })} disabled={modoVer}>
                  <option value="">Selecione</option>
                  {condicoes.map(c => <option key={c.id} value={c.id}>{c.condicao}</option>)}
                </select>
              </div>
              <div style={{ gridColumn: 'span 12' }}>
                <label style={labelStyle}>Observação</label>
                <textarea
                  style={{ ...inputStyle, minHeight: 56, resize: 'vertical' }}
                  placeholder="Observações sobre a venda..."
                  value={form.observacao}
                  onChange={e => setForm({ ...form, observacao: e.target.value })}
                  disabled={modoVer}
                />
              </div>
            </div>

            <p style={{ ...sectionTitle, marginTop: 4 }}>Itens da Venda</p>
            <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 12 }}>
              <thead>
                <tr style={{ backgroundColor: '#FDF0E8' }}>
                  {['Produto *', 'Quantidade *', 'Preço Unit. (R$) *', 'Subtotal'].map(h => (
                    <th key={h} style={{ ...th, padding: '8px 12px' }}>{h}</th>
                  ))}
                  {!modoVer && <th style={{ ...th, padding: '8px 12px', width: 36 }} />}
                </tr>
              </thead>
              <tbody>
                {itens.map(item => {
                  const sub = (Number(item.quantidade) || 0) * (Number(item.precoUnitario) || 0);
                  return (
                    <tr key={item._key} style={{ borderTop: '1px solid #F0E6DC' }}>
                      <td style={{ padding: '8px 10px' }}>
                        <select
                          style={{ ...sel, fontSize: 13, padding: '7px 10px' }}
                          value={item.produtoId}
                          onChange={e => updateItem(item._key, { produtoId: e.target.value ? Number(e.target.value) : '' })}
                          disabled={modoVer}
                        >
                          <option value="">Selecione</option>
                          {produtos.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}
                        </select>
                      </td>
                      <td style={{ padding: '8px 10px' }}>
                        <input
                          type="number" min={1} step={1}
                          style={{ ...inputStyle, fontSize: 13, padding: '7px 10px' }}
                          value={item.quantidade}
                          onChange={e => updateItem(item._key, { quantidade: e.target.value })}
                          disabled={modoVer}
                        />
                      </td>
                      <td style={{ padding: '8px 10px' }}>
                        <CampoDecimal min={0} step={0.01}
                          style={{ ...inputStyle, fontSize: 13, padding: '7px 10px' }}
                          value={item.precoUnitario}
                          onChange={e => updateItem(item._key, { precoUnitario: e.target.value })}
                          disabled={modoVer}
                        />
                      </td>
                      <td style={{ padding: '8px 10px', fontWeight: 600, color: '#C97B6B', whiteSpace: 'nowrap', fontSize: 14 }}>
                        R$ {num2(sub)}
                      </td>
                      {!modoVer && (
                        <td style={{ padding: '8px 10px', textAlign: 'center' }}>
                          <button
                            onClick={() => removeItem(item._key)}
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#C97B6B', fontSize: 18, lineHeight: 1 }}
                          >✕</button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {!modoVer && (
              <button
                onClick={addItem}
                style={{ backgroundColor: 'transparent', border: '1px dashed #C97B6B', color: '#C97B6B', borderRadius: 6, padding: '6px 16px', cursor: 'pointer', fontSize: 13, fontWeight: 600, marginBottom: 20 }}
              >
                + Adicionar Item
              </button>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 20 }}>
              <div style={{ backgroundColor: '#FDF0E8', padding: '12px 28px', borderRadius: 10, display: 'flex', alignItems: 'center', gap: 16 }}>
                <span style={{ fontFamily: 'Lato, sans-serif', fontSize: 13, color: '#8B6E63', fontWeight: 600, letterSpacing: 0.5, textTransform: 'uppercase' }}>Total Geral</span>
                <span style={{ fontFamily: 'Playfair Display, serif', fontSize: 22, color: '#C97B6B', fontWeight: 700 }}>R$ {num2(total)}</span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 12 }}>
              {!modoVer && <button onClick={salvar} style={btnPrimary}>Salvar</button>}
              <button onClick={() => setModal(false)} style={btnCancel}>{modoVer ? 'Fechar' : 'Cancelar'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
