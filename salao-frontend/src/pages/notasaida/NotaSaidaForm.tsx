import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  notaSaidaService, caminhoTelaNotaSaida, rotaNota,
  type NotaSaidaChave, type NotaSaidaRequest, type SituacaoNotaSaida, type TipoNotaSaida,
} from '../../services/notaSaidaService';
import { mensagemDeErro, type TipoFrete } from '../../services/notaEntradaService';
import { condicaoPagamentoService, type ParcelaPrevia } from '../../services/condicaoPagamentoService';
import { produtoService } from '../../services/produtoService';
import { servicoService } from '../../services/servicoService';
import { clienteService, type Cliente } from '../../services/clienteService';
import { contasReceberService, type ContaReceber } from '../../services/contasReceberService';
import CampoBusca from '../../components/CampoBusca';
import CampoData from '../../components/CampoData';
import CampoCondicaoPagamento from '../../components/CampoCondicaoPagamento';
import BaixaContaModal from '../../components/BaixaContaModal';
import { BuscarClienteModal, BuscarTransportadoraModal } from '../../components/BuscaCadastros';
import ModalCadastro from '../../components/ModalCadastro';
import ClienteForm from '../cliente/ClienteForm';
import TransportadoraForm from '../transportadora/TransportadoraForm';
import { ConsultaProduto, ConsultaServico } from '../../components/Consultas';
import { useAlteracoesPendentes } from '../../utils/alteracoesPendentes';
import { arred, dataBR, fmt, hojeISO } from '../../utils/itensCompra';
import { inputStyle, labelStyle, card, pageTitle, pageSubtitle, th, erroBanner, btnPrimary, btnCancel } from '../../styles/theme';
import CampoDecimal from '../../components/CampoDecimal';
import { num2 } from '../../utils/itensCompra';

const sel: CSSProperties = { ...inputStyle, cursor: 'pointer' };
const g12: CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 16, marginBottom: 20 };
const somenteExibicao: CSSProperties = { ...inputStyle, backgroundColor: '#F5F0ED', color: '#8B6E63' };
const valorFechamento: CSSProperties = { ...somenteExibicao, textAlign: 'right', fontWeight: 600, color: '#3D2B1F' };
const dica: CSSProperties = { fontSize: 11, color: '#8B6E63', marginTop: 4, marginBottom: 0 };
const dicaErro: CSSProperties = { fontSize: 11, color: '#721C24', marginTop: 4, marginBottom: 0 };
const aviso: CSSProperties = { backgroundColor: '#FFF3CD', color: '#856404', padding: '10px 14px', borderRadius: 8, fontSize: 13 };
const tdP: CSSProperties = { padding: '8px 12px', fontSize: 13 };

const TIPOS_FRETE: { valor: TipoFrete; rotulo: string }[] = [
  { valor: 'CIF', rotulo: 'CIF' }, { valor: 'FOB', rotulo: 'FOB' }, { valor: 'OUT', rotulo: 'Outros' },
];

const SectionHeader = ({ label }: { label: string }) => (
  <div style={{ borderBottom: '1px solid #E8D5CC', paddingBottom: 8, marginBottom: 20, marginTop: 28 }}>
    <h3 style={{ fontFamily: 'Playfair Display, serif', fontSize: 16, color: '#3D2B1F', margin: 0, fontWeight: 600 }}>{label}</h3>
  </div>
);

// produto ou serviço que pode entrar na nota
interface Opcao { id: number; nome: string; preco: number; estoque?: number }

interface ItemTela {
  key: number;
  itemId: number;
  descricao: string;
  quantidade: string;
  valorUnitario: string;
  descontoModo: 'pct' | 'rs';    // desconto em % ou em R$ por unidade (sempre sobre o valor unitário)
  descontoInput: string;
}

const novoItemVazio = { itemId: '' as number | '', quantidade: '1', valorUnitario: '', descontoModo: 'rs' as 'pct' | 'rs', descontoInput: '' };

function calcular(i: Pick<ItemTela, 'quantidade' | 'valorUnitario' | 'descontoModo' | 'descontoInput'>) {
  const q = Number(i.quantidade) || 0;
  const vu = Number(i.valorUnitario) || 0;
  const entrada = Number(i.descontoInput) || 0;
  const descontoUnitario = i.descontoModo === 'pct' ? arred(vu * entrada / 100) : arred(entrada);
  const descontoPercentual = i.descontoModo === 'pct' ? entrada : vu > 0 ? arred(descontoUnitario * 100 / vu) : 0;
  const bruto = arred(q * vu);
  const descontoTotal = arred(descontoUnitario * q);
  return { q, vu, descontoUnitario, descontoPercentual, liquidoUnitario: arred(vu - descontoUnitario), bruto, descontoTotal, total: arred(bruto - descontoTotal) };
}

const digitos = (t: string, max: number) => new RegExp(`^\\d{1,${max}}$`).test(t.trim());

export default function NotaSaidaForm({ tipo }: { tipo: TipoNotaSaida }) {
  const params = useParams();
  const navigate = useNavigate();
  const [busca] = useSearchParams();
  const topoRef = useRef<HTMLDivElement>(null);
  const { sair, monitorar } = useAlteracoesPendentes(); // "Descartar alterações?" ao sair com algo alterado
  const api = notaSaidaService(tipo);
  const ehSaida = tipo === 'saida';
  const nomeNota = ehSaida ? 'Nota de Saída' : 'Nota de Serviço';
  const nomeItem = ehSaida ? 'produto' : 'serviço';
  const lista = rotaNota(tipo);

  const isNovo = !params.modelo;
  const chaveEdicao: NotaSaidaChave | null = isNovo ? null : {
    modelo: params.modelo!, serie: params.serie!, numero: params.numero!, clienteId: Number(params.clienteId),
  };
  const modoCancelamento = !isNovo && busca.get('cancelar') === '1';
  const hoje = hojeISO();

  const [chave, setChave] = useState({ modelo: '', serie: '', numero: '' });
  const [cliente, setCliente] = useState<{ id: number; nome: string; cpfCnpj?: string } | null>(null);
  const [chaveValidada, setChaveValidada] = useState(false);
  const [erroChave, setErroChave] = useState('');
  const [validando, setValidando] = useState(false);
  const [buscandoCliente, setBuscandoCliente] = useState(false);
  const [buscandoTransportadora, setBuscandoTransportadora] = useState(false);
  // cadastro rápido sem sair da nota (como no projeto de referência)
  const [cadastrando, setCadastrando] = useState<'' | 'cliente' | 'transportadora'>('');

  const [form, setForm] = useState({
    dataEmissao: hoje, dataSaida: '', tipoFrete: 'CIF' as TipoFrete,
    condicaoPagamentoId: '' as number | '', observacoes: '',
    situacaoAlvo: 'CONFERIDA' as 'PENDENTE' | 'CONFERIDA',
  });
  const [transportadora, setTransportadora] = useState<{ id: number; nome: string } | null>(null);
  const [despesas, setDespesas] = useState({ valorFrete: '', valorSeguro: '', outrasDespesas: '' });

  const [opcoes, setOpcoes] = useState<Opcao[]>([]);
  const [itens, setItens] = useState<ItemTela[]>([]);
  const [novoItem, setNovoItem] = useState(novoItemVazio);
  const [erroItem, setErroItem] = useState('');
  const proximaChave = useRef(1);

  const [parcelas, setParcelas] = useState<ParcelaPrevia[] | null>(null);
  const [gerandoParcelas, setGerandoParcelas] = useState(false);
  const [erroParcelas, setErroParcelas] = useState('');
  const [avisoParcelas, setAvisoParcelas] = useState('');

  const [situacao, setSituacao] = useState<SituacaoNotaSaida | null>(null);
  const [motivoCancelamento, setMotivoCancelamento] = useState('');
  const [motivoNovo, setMotivoNovo] = useState('');
  const [contas, setContas] = useState<ContaReceber[]>([]);
  const [contaEmBaixa, setContaEmBaixa] = useState<ContaReceber | null>(null);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(!isNovo);
  const [salvando, setSalvando] = useState(false);

  const cancelada = situacao === 'CANCELADA';
  const somenteLeitura = situacao === 'CONFERIDA' || cancelada || modoCancelamento;
  const parcelasGeradas = parcelas != null && !somenteLeitura;   // nota travada até remover um item
  const formLiberado = chaveValidada && !somenteLeitura && !parcelasGeradas;

  const mostrarErro = (msg: string) => { setErro(msg); topoRef.current?.scrollIntoView({ behavior: 'smooth' }); };
  const setCampo = (mudanca: Partial<typeof form>) => { setForm(prev => ({ ...prev, ...mudanca })); setErro(''); };

  useEffect(() => {
    const carregar = ehSaida
      ? produtoService.listar().then(r => r.data.filter(p => p.ativo !== false)
          .map(p => ({ id: p.id!, nome: p.nome, preco: p.precoVenda ?? 0, estoque: p.quantidade })))
      : servicoService.listar().then(r => r.data.filter(s => s.ativo !== false)
          .map(s => ({ id: s.id!, nome: s.nome, preco: s.preco })));
    carregar.then(setOpcoes).catch(e => setErro(mensagemDeErro(e, `Erro ao carregar os ${nomeItem}s.`)));
  }, [ehSaida, nomeItem]);

  useEffect(() => {
    if (!chaveEdicao) return;
    api.buscar(chaveEdicao).then(r => {
      const n = r.data;
      setSituacao(n.situacao);
      setMotivoCancelamento(n.motivoCancelamento ?? '');
      setChave({ modelo: n.modelo, serie: n.serie, numero: n.numero });
      setCliente({ id: n.cliente.id, nome: n.cliente.nome });
      setChaveValidada(true);
      setForm({
        dataEmissao: n.dataEmissao, dataSaida: n.dataSaida ?? '', tipoFrete: n.tipoFrete ?? 'CIF',
        condicaoPagamentoId: n.condicaoPagamento?.id ?? '', observacoes: n.observacoes ?? '',
        situacaoAlvo: n.situacao === 'PENDENTE' ? 'PENDENTE' : 'CONFERIDA',
      });
      setTransportadora(n.transportadora ?? null);
      setDespesas({
        valorFrete: n.valorFrete ? String(n.valorFrete) : '', valorSeguro: n.valorSeguro ? String(n.valorSeguro) : '',
        outrasDespesas: n.outrasDespesas ? String(n.outrasDespesas) : '',
      });
      setItens(n.itens.map(i => ({
        key: proximaChave.current++, itemId: i.itemId, descricao: i.descricao, quantidade: String(i.quantidade),
        valorUnitario: String(i.valorUnitario), descontoModo: 'rs', descontoInput: i.descontoUnitario ? String(i.descontoUnitario) : '',
      })));
      setContas(n.contasReceber ?? []);
      setCarregando(false);
    }).catch(e => { setErro(mensagemDeErro(e, 'Erro ao carregar a nota.')); setCarregando(false); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.modelo, params.serie, params.numero, params.clienteId]);

  // ------------------------------------------------------------------ chave

  const validarChave = async (c = cliente) => {
    setErroChave('');
    if (!chave.modelo.trim() || !chave.serie.trim() || !chave.numero.trim()) { setErroChave('Informe número, série e modelo.'); return; }
    if (!digitos(chave.modelo, 3)) { setErroChave('Modelo deve ter só números (até 3 dígitos).'); return; }
    if (!digitos(chave.serie, 3)) { setErroChave('A Série da nota fiscal tem no máximo 3 dígitos.'); return; }
    if (!digitos(chave.numero, 9)) { setErroChave('Número da nota deve ter só números (até 9 dígitos).'); return; }
    if (!c) { setErroChave('Selecione o cliente.'); return; }
    setValidando(true);
    try {
      const r = await api.existe({ ...chave, clienteId: c.id });
      if (r.data.existe) { setErroChave(`Já existe uma ${nomeNota} com este Modelo / Série / Número para este cliente.`); return; }
      setChaveValidada(true);
    } catch (e) {
      setErroChave(mensagemDeErro(e, 'Não foi possível validar a chave.'));
    } finally {
      setValidando(false);
    }
  };

  const aoSelecionarCliente = (c: Cliente) => {
    setBuscandoCliente(false);
    const escolhido = { id: c.id!, nome: c.nome, cpfCnpj: c.cpfCnpj ?? '' };
    setCliente(escolhido);
    setErroChave('');
    // a condição de pagamento do cliente é sugerida (a pessoa pode trocar)
    if (form.condicaoPagamentoId === '' && c.condicaoPagamento?.id) setForm(prev => ({ ...prev, condicaoPagamentoId: c.condicaoPagamento!.id }));
    if (chave.modelo && chave.serie && chave.numero) validarChave(escolhido);
  };

  useEffect(() => {
    if (!cliente || cliente.cpfCnpj !== undefined) return;
    clienteService.buscar(cliente.id)
      .then(r => setCliente(prev => (prev && prev.id === r.data.id ? { ...prev, cpfCnpj: r.data.cpfCnpj ?? '' } : prev)))
      .catch(() => { /* sem o documento a nota continua funcionando */ });
  }, [cliente]);

  // ------------------------------------------------------------------ itens

  const opcaoDe = (id: number | '') => opcoes.find(o => o.id === id);

  // produto/serviço escolhido na consulta (ou cadastrado pelo "+ Novo" dela): entra na lista e já vem com o preço
  const escolherDaConsulta = (o: Opcao | null) => {
    setErroItem('');
    if (!o) { setNovoItem(prev => ({ ...prev, itemId: '', valorUnitario: '' })); return; }
    setOpcoes(prev => (prev.some(x => x.id === o.id) ? prev.map(x => (x.id === o.id ? o : x)) : [...prev, o]));
    setNovoItem(prev => ({ ...prev, itemId: o.id, valorUnitario: String(o.preco) }));
  };



  const adicionarItem = () => {
    const c = calcular(novoItem);
    if (novoItem.itemId === '') { setErroItem(`Selecione um ${nomeItem}.`); return; }
    if (!novoItem.quantidade.trim() || c.q <= 0) { setErroItem('Informe a quantidade.'); return; }
    if (!Number.isInteger(c.q)) { setErroItem('A quantidade deve ser um número inteiro.'); return; }
    if (novoItem.valorUnitario === '' || c.vu < 0) { setErroItem('Informe o valor unitário.'); return; }
    if (itens.some(i => i.itemId === novoItem.itemId)) { setErroItem(`Este ${nomeItem} já foi adicionado à nota.`); return; }
    if (Number(novoItem.descontoInput) < 0) { setErroItem('Desconto não pode ser negativo.'); return; }
    if (c.descontoUnitario > c.vu) { setErroItem('O desconto não pode ser maior que o valor unitário.'); return; }
    const o = opcaoDe(novoItem.itemId)!;
    setItens(prev => [...prev, { key: proximaChave.current++, itemId: o.id, descricao: o.nome, quantidade: String(c.q),
      valorUnitario: novoItem.valorUnitario, descontoModo: novoItem.descontoModo, descontoInput: novoItem.descontoInput }]);
    setNovoItem(novoItemVazio);
    setErroItem('');
    setErro('');
  };

  // remover é a única ação liberada com as parcelas geradas: descarta as parcelas e destrava a nota
  const removerItem = (key: number) => {
    setItens(prev => prev.filter(i => i.key !== key));
    if (parcelasGeradas) {
      setParcelas(null);
      setAvisoParcelas('Um item foi removido: as parcelas foram descartadas e a nota voltou a ser editável. Gere as parcelas de novo depois de ajustar.');
    }
  };

  // ------------------------------------------------------------------ totais

  const calculados = itens.map(i => ({ i, c: calcular(i) }));
  const totalItens = arred(calculados.reduce((s, x) => s + x.c.bruto, 0));
  const totalDesconto = arred(calculados.reduce((s, x) => s + x.c.descontoTotal, 0));
  const valorDe = (t: string) => Number(t) || 0;
  const totalDespesas = ehSaida ? arred(valorDe(despesas.valorFrete) + valorDe(despesas.valorSeguro) + valorDe(despesas.outrasDespesas)) : 0;
  const totalNota = arred(totalItens - totalDesconto + totalDespesas);

  // ------------------------------------------------------------------ datas

  const erroEmissao = !form.dataEmissao ? '' : form.dataEmissao > hoje ? 'A Data de Emissão não pode ser futura.' : '';
  const erroSaida = !ehSaida || !form.dataSaida ? ''
    : form.dataSaida > hoje ? 'A Data de Saída não pode ser futura.'
    : form.dataEmissao && form.dataSaida < form.dataEmissao ? 'A Data de Saída não pode ser anterior à Data de Emissão.' : '';

  // ------------------------------------------------------------------ parcelas

  const problemaAntesDeGerar = (): string => {
    if (!chaveValidada) return 'Informe Modelo, Série, Número e Cliente e valide a chave.';
    if (!form.dataEmissao) return 'Informe a Data de Emissão antes.';
    if (erroEmissao || erroSaida) return erroEmissao || erroSaida;
    if (itens.length === 0) return `Adicione ao menos um ${nomeItem} antes de gerar as parcelas.`;
    if (totalNota <= 0) return 'O valor total da nota precisa ser maior que zero.';
    if (form.condicaoPagamentoId === '') return 'Selecione uma Condição de Pagamento antes.';
    return '';
  };
  const pendenciaParaGerar = somenteLeitura || parcelasGeradas ? '' : problemaAntesDeGerar();

  const gerarParcelas = async () => {
    setErroParcelas('');
    const problema = problemaAntesDeGerar();
    if (problema) { setErroParcelas(problema); return; }
    setGerandoParcelas(true);
    try {
      const r = await condicaoPagamentoService.previaParcelas(form.condicaoPagamentoId as number, totalNota, form.dataEmissao);
      if (r.data.length === 0) { setErroParcelas('A condição de pagamento não possui parcelas cadastradas.'); return; }
      setParcelas(r.data);
      setAvisoParcelas('');
      setNovoItem(novoItemVazio);
    } catch (e) {
      setErroParcelas(mensagemDeErro(e, 'Não foi possível carregar as parcelas da condição de pagamento.'));
    } finally {
      setGerandoParcelas(false);
    }
  };

  // ------------------------------------------------------------------ salvar / cancelar

  const montarRequisicao = (): NotaSaidaRequest | null => {
    if (!cliente) { mostrarErro('Selecione o cliente.'); return null; }
    if (!chaveValidada) { mostrarErro('Valide a chave da nota (Modelo, Série, Número e Cliente) antes de salvar.'); return null; }
    if (!form.dataEmissao) { mostrarErro('Informe a data de emissão.'); return null; }
    if (erroEmissao) { mostrarErro(erroEmissao); return null; }
    if (erroSaida) { mostrarErro(erroSaida); return null; }
    if (itens.length === 0) { mostrarErro('Adicione ao menos um item.'); return null; }
    if (calculados.some(x => x.c.q <= 0)) { mostrarErro('Todos os itens devem possuir quantidade maior que zero.'); return null; }
    if (calculados.some(x => !Number.isInteger(x.c.q))) { mostrarErro('A quantidade dos itens deve ser inteira.'); return null; }
    if (form.situacaoAlvo === 'CONFERIDA' && form.condicaoPagamentoId === '') {
      mostrarErro(`A ${nomeNota.toLowerCase()} não possui uma condição de pagamento. Selecione a condição para salvar como Conferida.`);
      return null;
    }
    return {
      modelo: chave.modelo.trim(), serie: chave.serie.trim(), numero: chave.numero.trim(), clienteId: cliente.id,
      dataEmissao: form.dataEmissao,
      condicaoPagamentoId: form.condicaoPagamentoId || null,
      observacoes: form.observacoes.trim() || undefined,
      ...(ehSaida ? {
        dataSaida: form.dataSaida || undefined, tipoFrete: form.tipoFrete,
        valorFrete: valorDe(despesas.valorFrete), valorSeguro: valorDe(despesas.valorSeguro), outrasDespesas: valorDe(despesas.outrasDespesas),
        transportadoraId: transportadora?.id ?? null,
      } : {}),
      itens: calculados.map(({ i, c }) => ({
        itemId: i.itemId, quantidade: c.q, valorUnitario: c.vu,
        descontoPercentual: c.descontoPercentual, descontoUnitario: c.descontoUnitario,
      })),
    };
  };

  // Igual à Nota de Entrada: a nota é gravada PENDENTE e, se a situação escolhida for Conferida, é confirmada em seguida
  const salvar = async () => {
    const dto = montarRequisicao();
    if (!dto) return;
    const confirmarDepois = form.situacaoAlvo === 'CONFERIDA';
    const efeito = ehSaida ? 'os produtos saem do estoque e as contas a receber são geradas' : 'as contas a receber são geradas';
    if (confirmarDepois && !confirm(`Salvar a nota como CONFERIDA?\n\nAo salvar, ${efeito}. Depois disso a nota não poderá mais ser editada, só cancelada.`)) return;
    setSalvando(true);
    setErro('');
    const chaveSalva: NotaSaidaChave = { modelo: dto.modelo, serie: dto.serie, numero: dto.numero, clienteId: dto.clienteId };
    try {
      if (chaveEdicao) await api.atualizar(chaveEdicao, dto);
      else await api.criar(dto);
    } catch (e) {
      mostrarErro(mensagemDeErro(e, 'Erro ao salvar a nota.'));
      setSalvando(false);
      return;
    }
    if (confirmarDepois) {
      try {
        await api.confirmar(chaveSalva);
      } catch (e) {
        if (isNovo) navigate(caminhoTelaNotaSaida(tipo, chaveSalva), { replace: true });
        mostrarErro(`A nota foi salva como PENDENTE, mas não foi conferida: ${mensagemDeErro(e, 'erro ao confirmar.')}`);
        setSalvando(false);
        return;
      }
    }
    navigate(lista);
  };

  const cancelarNota = async () => {
    if (!chaveEdicao) return;
    if (!motivoNovo.trim()) { mostrarErro('Informe o motivo do cancelamento.'); return; }
    const efeito = ehSaida ? 'os produtos voltam ao estoque e as contas a receber são canceladas' : 'as contas a receber são canceladas';
    if (!confirm(`Cancelar esta ${nomeNota.toLowerCase()}?\n\nSe ela estiver conferida, ${efeito}.`)) return;
    setSalvando(true);
    try {
      await api.cancelar(chaveEdicao, motivoNovo.trim());
      navigate(lista);
    } catch (e) {
      mostrarErro(mensagemDeErro(e, 'Erro ao cancelar a nota.'));
      setSalvando(false);
    }
  };

  const recarregarContas = async () => {
    if (!chaveEdicao) return;
    try { setContas((await api.buscar(chaveEdicao)).data.contasReceber ?? []); }
    catch (e) { setErro(mensagemDeErro(e, 'Erro ao atualizar as contas a receber.')); }
  };

  // ------------------------------------------------------------------ tela

  if (carregando) return <div style={{ padding: 32 }}>Carregando...</div>;

  const titulo = modoCancelamento && !cancelada ? `Cancelar ${nomeNota}`
    : cancelada ? `${nomeNota} (cancelada)` : situacao === 'CONFERIDA' ? `${nomeNota} (conferida)`
    : isNovo ? `Nova ${nomeNota}` : `Editar ${nomeNota}`;
  const chaveBloqueada = chaveValidada || somenteLeitura;
  const novoCalc = calcular(novoItem);
  const opcaoNova = opcaoDe(novoItem.itemId);
  const totalParcelas = parcelas ? arred(parcelas.reduce((s, p) => s + p.valor, 0)) : 0;

  return (
    <div {...monitorar} ref={topoRef} style={{ padding: 32, width: '100%', maxWidth: '100%', boxSizing: 'border-box' }}>
      <div style={{ marginBottom: 32, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h2 style={pageTitle}>{titulo}</h2>
          <p style={pageSubtitle}>A nota é identificada por Modelo + Série + Número + Cliente</p>
        </div>
        {situacao && (
          <span style={{
            backgroundColor: cancelada ? '#F0E6DC' : situacao === 'CONFERIDA' ? '#D4EDDA' : '#FFF3CD',
            color: cancelada ? '#8B6E63' : situacao === 'CONFERIDA' ? '#2D6A4F' : '#856404',
            padding: '6px 16px', borderRadius: 20, fontSize: 13, fontWeight: 700,
          }}>{situacao}</span>
        )}
      </div>

      <div style={{ ...card, padding: 32 }}>
        {erro && <p style={erroBanner}>{erro}</p>}
        {cancelada && (
          <p style={{ backgroundColor: '#F0E6DC', color: '#8B6E63', padding: '10px 14px', borderRadius: 8, fontSize: 13, marginTop: 0 }}>
            Nota cancelada{ehSaida ? ': os produtos voltaram ao estoque' : ''} e as contas a receber foram canceladas.
            <br /><strong>Motivo:</strong> {motivoCancelamento}
          </p>
        )}
        {modoCancelamento && !cancelada && (
          <div style={{ marginBottom: 8 }}>
            <label style={labelStyle}>Motivo do Cancelamento *</label>
            <textarea style={{ ...inputStyle, minHeight: 70, resize: 'vertical' }} maxLength={300} autoFocus
              placeholder="Por que esta nota está sendo cancelada?" value={motivoNovo}
              onChange={e => { setMotivoNovo(e.target.value); setErro(''); }} />
            <p style={dica}>
              {situacao === 'CONFERIDA'
                ? `${ehSaida ? 'Os produtos voltam ao estoque e as' : 'As'} contas a receber da nota são canceladas (não é possível se alguma já foi recebida).`
                : 'A nota ainda está pendente: ela só é marcada como cancelada.'}
            </p>
          </div>
        )}
        {situacao === 'CONFERIDA' && !modoCancelamento && (
          <p style={{ backgroundColor: '#D4EDDA', color: '#2D6A4F', padding: '10px 14px', borderRadius: 8, fontSize: 13, marginTop: 0 }}>
            Nota conferida: {ehSaida ? 'os produtos já saíram do estoque e ' : ''}as contas a receber foram geradas. Ela não pode mais ser editada, só cancelada (na lista de notas).
          </p>
        )}
        {parcelasGeradas && (
          <p style={{ ...aviso, marginTop: 0 }}>
            🔒 Parcelas geradas: os campos da nota estão bloqueados. Escolha a <strong>Situação</strong> e clique em <strong>Salvar</strong>.
            Para alterar algo, remova um item da lista (🗑️): as parcelas são descartadas e a nota volta a ser editável.
          </p>
        )}
        {avisoParcelas && <p style={{ ...aviso, marginTop: 0 }}>{avisoParcelas}</p>}

        {/* ============================== DADOS DA NOTA ============================== */}
        <SectionHeader label="Dados da Nota" />
        <div style={g12}>
          <div style={{ gridColumn: 'span 1' }}>
            <label style={labelStyle}>Modelo *</label>
            <input inputMode="numeric" maxLength={3} style={inputStyle} placeholder="55" value={chave.modelo} disabled={chaveBloqueada}
              onChange={e => { setChave({ ...chave, modelo: e.target.value.replace(/\D/g, '') }); setErroChave(''); }} />
          </div>
          <div style={{ gridColumn: 'span 1' }}>
            <label style={labelStyle}>Série *</label>
            {/* série da nota fiscal: no máximo 3 dígitos */}
            <input inputMode="numeric" maxLength={3} style={inputStyle} placeholder="1" value={chave.serie} disabled={chaveBloqueada}
              onChange={e => { setChave({ ...chave, serie: e.target.value.replace(/\D/g, '').slice(0, 3) }); setErroChave(''); }} />
          </div>
          <div style={{ gridColumn: 'span 2' }}>
            <label style={labelStyle}>Número *</label>
            <input inputMode="numeric" maxLength={9} style={inputStyle} placeholder="12345" value={chave.numero} disabled={chaveBloqueada}
              onChange={e => { setChave({ ...chave, numero: e.target.value.replace(/\D/g, '') }); setErroChave(''); }} />
          </div>
          <div style={{ gridColumn: 'span 1' }}>
            <label style={labelStyle}>Cód.</label>
            <input style={{ ...somenteExibicao, textAlign: 'right' }} value={cliente?.id ?? ''} disabled />
          </div>
          <div style={{ gridColumn: 'span 4' }}>
            <label style={labelStyle}>Cliente *</label>
            <CampoBusca valor={cliente ? cliente.nome : ''} placeholder="Clique para buscar o cliente"
              disabled={chaveBloqueada} onBuscar={() => setBuscandoCliente(true)} />
          </div>
          <div style={{ gridColumn: 'span 3' }}>
            <label style={labelStyle}>CPF/CNPJ</label>
            <input style={somenteExibicao} value={cliente?.cpfCnpj || (cliente ? '—' : '')} disabled />
          </div>
        </div>
        {erroChave && <p style={erroBanner}>{erroChave}</p>}
        {chaveValidada ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
            <span style={{ color: '#2D6A4F', fontWeight: 600, fontSize: 14 }}>
              ✓ Nota {chave.numero}/{chave.serie} (modelo {chave.modelo}) — Cliente: {cliente?.nome}
            </span>
            {!somenteLeitura && isNovo && itens.length === 0 && (
              <button type="button" onClick={() => { setChaveValidada(false); setErroChave(''); }}
                style={{ ...btnCancel, padding: '6px 14px', fontSize: 12 }}>Trocar chave</button>
            )}
          </div>
        ) : !somenteLeitura && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
            <button type="button" onClick={() => validarChave()} disabled={validando}
              style={{ ...btnPrimary, padding: '8px 20px', opacity: validando ? 0.6 : 1 }}>
              {validando ? 'Validando...' : 'Validar chave'}
            </button>
            <span style={{ color: '#8B6E63', fontSize: 13, fontStyle: 'italic' }}>
              Informe Modelo, Série e Número, escolha o cliente e valide a chave para liberar o restante.
            </span>
          </div>
        )}

        <div style={{ display: 'grid', gap: 16, marginBottom: 8, gridTemplateColumns: 'minmax(160px,220px) minmax(160px,220px)' }}>
          <div>
            <label style={labelStyle}>Emissão *</label>
            <CampoData max={hoje} value={form.dataEmissao} onChange={v => setCampo({ dataEmissao: v })} disabled={!formLiberado} />
            {erroEmissao && <p style={dicaErro}>{erroEmissao}</p>}
          </div>
          {ehSaida && (
            <div>
              <label style={labelStyle}>Data de Saída</label>
              <CampoData min={form.dataEmissao || undefined} max={hoje} value={form.dataSaida}
                onChange={v => setCampo({ dataSaida: v })} disabled={!formLiberado} />
              {erroSaida ? <p style={dicaErro}>{erroSaida}</p> : !somenteLeitura && <p style={dica}>Vazia = data da conferência.</p>}
            </div>
          )}
        </div>

        {/* ================================ ITENS ================================= */}
        <SectionHeader label={ehSaida ? 'Produtos' : 'Serviços'} />
        {!somenteLeitura && (
          <>
            <div style={{ ...g12, alignItems: 'end', marginBottom: 8 }}>
              <div style={{ gridColumn: 'span 4' }}>
                <label style={labelStyle}>{ehSaida ? 'Produto' : 'Serviço'} *</label>
                {ehSaida
                  ? <ConsultaProduto value={novoItem.itemId} disabled={!formLiberado}
                      onChange={(id, p) => escolherDaConsulta(id && p ? { id, nome: p.nome, preco: p.precoVenda ?? 0, estoque: p.quantidade ?? 0 } : null)} />
                  : <ConsultaServico value={novoItem.itemId} disabled={!formLiberado}
                      onChange={(id, s) => escolherDaConsulta(id && s ? { id, nome: s.nome, preco: s.preco } : null)} />}
              </div>
              <div style={{ gridColumn: 'span 1' }}>
                <label style={labelStyle}>Qtd. *</label>
                <input type="number" min={1} step={1} style={inputStyle} value={novoItem.quantidade} disabled={!formLiberado}
                  onChange={e => { setNovoItem({ ...novoItem, quantidade: e.target.value }); setErroItem(''); }} />
              </div>
              <div style={{ gridColumn: 'span 2' }}>
                <label style={labelStyle}>Valor Unit. (R$) *</label>
                <CampoDecimal min={0} step={0.01} style={{ ...inputStyle, textAlign: 'right' }} value={novoItem.valorUnitario} disabled={!formLiberado}
                  onChange={e => { setNovoItem({ ...novoItem, valorUnitario: e.target.value }); setErroItem(''); }} />
              </div>
              <div style={{ gridColumn: 'span 2' }}>
                <label style={labelStyle}>Desconto</label>
                <div style={{ display: 'flex', gap: 4 }}>
                  <select style={{ ...sel, width: 70, padding: '0 6px' }} value={novoItem.descontoModo} disabled={!formLiberado}
                    onChange={e => setNovoItem({ ...novoItem, descontoModo: e.target.value as 'pct' | 'rs' })}>
                    <option value="rs">R$/un</option>
                    <option value="pct">%</option>
                  </select>
                  <CampoDecimal min={0} step={0.01} style={{ ...inputStyle, textAlign: 'right' }} value={novoItem.descontoInput} disabled={!formLiberado}
                    onChange={e => { setNovoItem({ ...novoItem, descontoInput: e.target.value }); setErroItem(''); }} />
                </div>
              </div>
              <div style={{ gridColumn: 'span 1' }}>
                <label style={labelStyle}>Total</label>
                <input style={{ ...somenteExibicao, textAlign: 'right' }} value={fmt(novoCalc.total)} disabled />
              </div>
              <div style={{ gridColumn: 'span 2' }}>
                <button type="button" onClick={adicionarItem} disabled={!formLiberado}
                  style={{ ...btnPrimary, width: '100%', padding: '11px 12px', opacity: formLiberado ? 1 : 0.6 }}>+ Adicionar</button>
              </div>
            </div>
            {erroItem && <p style={{ ...dicaErro, marginBottom: 8 }}>{erroItem}</p>}
            {!erroItem && novoCalc.descontoUnitario > novoCalc.vu && (
              <p style={{ ...dicaErro, marginBottom: 8, fontWeight: 600 }}>O desconto não pode ser maior que o valor unitário.</p>
            )}
            {ehSaida && opcaoNova && novoCalc.q > (opcaoNova.estoque ?? 0) && (
              <p style={{ ...dicaErro, marginBottom: 8 }}>Atenção: estoque disponível {opcaoNova.estoque ?? 0}. A nota não poderá ser conferida sem saldo.</p>
            )}
            <p style={{ ...dica, marginBottom: 12 }}>O desconto sai do valor unitário: em % ou em R$ por unidade. Total = Qtd. x (Vlr. Unit. − Desconto).</p>
          </>
        )}
        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 12 }}>
          <thead>
            <tr style={{ backgroundColor: '#FDF0E8' }}>
              {[ehSaida ? 'Produto' : 'Serviço', 'Qtd.', 'Valor Unit.', 'Desc. %', 'Desc. Unit.', 'Vlr. Unit. c/ Desc.', 'Desc. Total', 'Total', ''].map(h =>
                <th key={h} style={{ ...th, padding: '8px 12px' }}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {calculados.map(({ i, c }) => (
              <tr key={i.key} style={{ borderTop: '1px solid #F0E6DC' }}>
                <td style={{ ...tdP, fontWeight: 600 }}>{i.descricao}</td>
                <td style={tdP}>{c.q}</td>
                <td style={tdP}>{fmt(c.vu)}</td>
                <td style={tdP}>{num2(c.descontoPercentual)}%</td>
                <td style={tdP}>{fmt(c.descontoUnitario)}</td>
                <td style={tdP}>{fmt(c.liquidoUnitario)}</td>
                <td style={tdP}>{fmt(c.descontoTotal)}</td>
                <td style={{ ...tdP, fontWeight: 600, color: '#C97B6B' }}>{fmt(c.total)}</td>
                <td style={tdP}>
                  {(formLiberado || parcelasGeradas) && (
                    <button type="button" title="Remover" onClick={() => removerItem(i.key)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 15 }}>🗑️</button>
                  )}
                </td>
              </tr>
            ))}
            {itens.length === 0 && (
              <tr><td colSpan={9} style={{ ...tdP, textAlign: 'center', color: '#8B6E63', padding: 20 }}>Nenhum {nomeItem} adicionado</td></tr>
            )}
          </tbody>
        </table>
        {itens.length === 0 && formLiberado && <p style={{ ...dica, marginBottom: 12 }}>Adicione ao menos um {nomeItem}: a nota não é salva sem itens.</p>}

        {/* ========================= FRETE E TRANSPORTADORA (só saída) ========================= */}
        {ehSaida && (<>
          <SectionHeader label="Frete e Transportadora" />
          <div style={{ ...g12, marginBottom: 8 }}>
            <div style={{ gridColumn: 'span 2' }}>
              <label style={labelStyle}>Tipo de Frete</label>
              <select style={sel} value={form.tipoFrete} disabled={!formLiberado}
                onChange={e => setCampo({ tipoFrete: e.target.value as TipoFrete })}>
                {TIPOS_FRETE.map(t => <option key={t.valor} value={t.valor}>{t.rotulo}</option>)}
              </select>
            </div>
            <div style={{ gridColumn: 'span 4' }}>
              <label style={labelStyle}>Transportadora</label>
              <CampoBusca valor={transportadora ? `#${transportadora.id} — ${transportadora.nome}` : ''} placeholder="Clique para buscar a transportadora"
                disabled={!formLiberado} onBuscar={() => setBuscandoTransportadora(true)} onLimpar={() => setTransportadora(null)} />
            </div>
            {([['Valor Frete', 'valorFrete'], ['Valor Seguro', 'valorSeguro'], ['Outras Despesas', 'outrasDespesas']] as const).map(([rotulo, campo]) => (
              <div key={campo} style={{ gridColumn: 'span 2' }}>
                <label style={labelStyle}>{rotulo}</label>
                <CampoDecimal min={0} step={0.01} style={{ ...inputStyle, textAlign: 'right' }} placeholder="0,00"
                  value={despesas[campo]} disabled={!formLiberado}
                  onChange={e => { setDespesas(prev => ({ ...prev, [campo]: e.target.value })); setErro(''); }} />
              </div>
            ))}
          </div>
        </>)}

        {/* ================================ FECHAMENTO =============================== */}
        <SectionHeader label="Fechamento" />
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${ehSaida ? 4 : 3}, 1fr)`, gap: 16, marginBottom: 16 }}>
          <div><label style={labelStyle}>Total {ehSaida ? 'Produtos' : 'Serviços'}</label><input style={valorFechamento} value={fmt(totalItens)} disabled /></div>
          <div><label style={labelStyle}>Descontos</label><input style={valorFechamento} value={fmt(totalDesconto)} disabled /></div>
          {ehSaida && <div><label style={labelStyle}>Frete + Seguro + Outras</label><input style={valorFechamento} value={fmt(totalDespesas)} disabled /></div>}
          <div>
            <label style={labelStyle}>Total da Nota</label>
            <input style={{ ...valorFechamento, backgroundColor: '#C97B6B', color: '#FFFFFF', fontWeight: 700 }} value={fmt(totalNota)} disabled />
          </div>
        </div>
        <div style={{ marginBottom: 8 }}>
          <label style={labelStyle}>Observações da Nota</label>
          <textarea style={{ ...inputStyle, minHeight: 70, resize: 'vertical' }} maxLength={500} placeholder="Informações adicionais..."
            value={form.observacoes} onChange={e => setCampo({ observacoes: e.target.value })} disabled={!formLiberado} />
        </div>

        {/* =========================== CONDIÇÃO DE PAGAMENTO ========================= */}
        <SectionHeader label={somenteLeitura ? 'Condição de Pagamento e Contas a Receber' : 'Condição de Pagamento'} />
        <div style={{ ...g12, alignItems: 'end', marginBottom: 8 }}>
          <div style={{ gridColumn: 'span 6' }}>
            <label style={labelStyle}>Condição de Pagamento *</label>
            <CampoCondicaoPagamento value={form.condicaoPagamentoId === '' ? null : form.condicaoPagamentoId}
              disabled={!formLiberado} onChange={v => setCampo({ condicaoPagamentoId: v ?? '' })} />
          </div>
          {!somenteLeitura && (
            <div style={{ gridColumn: 'span 3' }}>
              <button type="button" onClick={gerarParcelas} disabled={!formLiberado || gerandoParcelas || !!pendenciaParaGerar}
                title={pendenciaParaGerar}
                style={{ ...btnPrimary, width: '100%', padding: '11px 20px', opacity: formLiberado && !pendenciaParaGerar ? 1 : 0.6 }}>
                {gerandoParcelas ? 'Gerando...' : parcelasGeradas ? '✓ Parcelas geradas' : 'Gerar Parcelas'}
              </button>
            </div>
          )}
        </div>
        {!somenteLeitura && !parcelasGeradas && pendenciaParaGerar && (
          <p style={{ ...dicaErro, marginBottom: 12 }}>Para liberar "Gerar Parcelas": {pendenciaParaGerar}</p>
        )}
        {erroParcelas && <p style={erroBanner}>{erroParcelas}</p>}
        {parcelas && !somenteLeitura && (
          <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 12 }}>
            <thead>
              <tr style={{ backgroundColor: '#FDF0E8' }}>
                {['Parcela', 'Dias', 'Vencimento', 'Forma de Pagamento', '%', 'Valor'].map(h => <th key={h} style={{ ...th, padding: '8px 12px' }}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {parcelas.map(p => (
                <tr key={p.numero} style={{ borderTop: '1px solid #F0E6DC' }}>
                  <td style={{ ...tdP, fontWeight: 600 }}>{p.numero}/{parcelas.length}</td>
                  <td style={tdP}>{p.diasVencimento}</td>
                  <td style={tdP}>{dataBR(p.dataVencimento)}</td>
                  <td style={tdP}>{p.formaPagamento || '—'}</td>
                  <td style={tdP}>{num2(Number(p.percentual))}%</td>
                  <td style={{ ...tdP, fontWeight: 600, color: '#C97B6B' }}>{fmt(p.valor)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{ borderTop: '2px solid #E8D5CC', backgroundColor: '#FDF0E8' }}>
                <td colSpan={5} style={{ ...tdP, fontWeight: 700 }}>Total</td>
                <td style={{ ...tdP, fontWeight: 700, color: '#C97B6B' }}>{fmt(totalParcelas)}</td>
              </tr>
            </tfoot>
          </table>
        )}
        {somenteLeitura && (contas.length === 0
          ? <p style={dica}>Esta nota não gerou contas a receber.</p>
          : (
            <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 12 }}>
              <thead>
                <tr style={{ backgroundColor: '#FDF0E8' }}>
                  {['Conta', 'Vencimento', 'Forma', 'Valor', 'Situação', 'Recebido em', 'Valor recebido', ''].map(h => <th key={h} style={{ ...th, padding: '8px 12px' }}>{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {contas.map(c => {
                  const cor = c.situacao === 'RECEBIDA' ? ['#D4EDDA', '#2D6A4F'] : c.situacao === 'CANCELADA' ? ['#F0E6DC', '#8B6E63'] : ['#FFF3CD', '#856404'];
                  return (
                    <tr key={c.id} style={{ borderTop: '1px solid #F0E6DC' }}>
                      <td style={tdP}>{c.descricao}</td>
                      <td style={tdP}>{dataBR(c.dataVencimento)}</td>
                      <td style={tdP}>{c.formaPagamento?.formaPagamento ?? '—'}</td>
                      <td style={{ ...tdP, fontWeight: 600, color: '#C97B6B' }}>{fmt(c.valor)}</td>
                      <td style={tdP}><span style={{ backgroundColor: cor[0], color: cor[1], borderRadius: 12, padding: '2px 10px', fontSize: 12, fontWeight: 600 }}>{c.situacao}</span></td>
                      <td style={tdP}>{c.dataRecebimento ? dataBR(c.dataRecebimento) : '—'}</td>
                      <td style={tdP}>{c.valorRecebido != null ? fmt(c.valorRecebido) : '—'}</td>
                      <td style={tdP}>
                        {c.situacao === 'ABERTA' && !modoCancelamento && (
                          <button type="button" onClick={() => setContaEmBaixa(c)}
                            style={{ background: '#D4EDDA', color: '#2D6A4F', border: 'none', borderRadius: 6, padding: '4px 12px', fontSize: 12, cursor: 'pointer' }}>Receber</button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ))}

        {!somenteLeitura && (
          <div style={{ ...g12, marginBottom: 16, marginTop: 8 }}>
            <div style={{ gridColumn: 'span 3' }}>
              <label style={labelStyle}>Situação *</label>
              <select style={sel} value={form.situacaoAlvo} onChange={e => setCampo({ situacaoAlvo: e.target.value as 'PENDENTE' | 'CONFERIDA' })}>
                <option value="CONFERIDA">Conferida</option>
                <option value="PENDENTE">Pendente</option>
              </select>
            </div>
            <div style={{ gridColumn: 'span 9', alignSelf: 'end' }}>
              <p style={{ ...dica, marginBottom: 10 }}>
                {form.situacaoAlvo === 'CONFERIDA'
                  ? `Conferida: ao salvar, ${ehSaida ? 'os produtos saem do estoque e ' : ''}as contas a receber são geradas. Depois a nota só pode ser cancelada.`
                  : `Pendente: a nota fica salva, sem ${ehSaida ? 'mexer no estoque nem ' : ''}gerar contas a receber.`}
              </p>
            </div>
          </div>
        )}
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          {!somenteLeitura && (
            <button onClick={salvar} disabled={salvando} style={{ ...btnPrimary, opacity: salvando ? 0.6 : 1 }}>{salvando ? 'Salvando...' : 'Salvar'}</button>
          )}
          {modoCancelamento && !cancelada && (
            <button onClick={cancelarNota} disabled={salvando} style={{ ...btnPrimary, backgroundColor: '#B23B3B', opacity: salvando ? 0.6 : 1 }}>
              {salvando ? 'Cancelando...' : 'Confirmar Cancelamento'}
            </button>
          )}
          <button onClick={() => sair(() => navigate(lista))} style={btnCancel}>{somenteLeitura ? 'Voltar' : 'Cancelar'}</button>
        </div>
      </div>

      {contaEmBaixa && (
        <BaixaContaModal
          tipo="recebimento"
          descricao={contaEmBaixa.descricao}
          calcular={data => contasReceberService.calcularBaixa(contaEmBaixa.id, data).then(r => r.data)}
          confirmar={data => contasReceberService.receber(contaEmBaixa.id, data)}
          onClose={() => setContaEmBaixa(null)}
          onConcluido={() => { setContaEmBaixa(null); recarregarContas(); }}
        />
      )}
      {buscandoCliente && (
        <BuscarClienteModal onSelecionar={aoSelecionarCliente} onClose={() => setBuscandoCliente(false)}
          onNovo={() => { setBuscandoCliente(false); setCadastrando('cliente'); }} />
      )}
      {cadastrando === 'cliente' && (
        <ModalCadastro aberto onFechar={() => setCadastrando('')}>
          <ClienteForm embutido onCancelar={() => setCadastrando('')}
            onSalvo={c => { setCadastrando(''); aoSelecionarCliente(c); }} />
        </ModalCadastro>
      )}
      {cadastrando === 'transportadora' && (
        <ModalCadastro aberto onFechar={() => setCadastrando('')}>
          <TransportadoraForm embutido onCancelar={() => setCadastrando('')}
            onSalvo={t => { setCadastrando(''); setTransportadora({ id: t.id, nome: t.nome }); setErro(''); }} />
        </ModalCadastro>
      )}
      {buscandoTransportadora && (
        <BuscarTransportadoraModal onClose={() => setBuscandoTransportadora(false)}
          onNovo={() => { setBuscandoTransportadora(false); setCadastrando('transportadora'); }}
          onSelecionar={t => { setTransportadora({ id: t.id, nome: t.nome }); setBuscandoTransportadora(false); setErro(''); }} />
      )}
    </div>
  );
}
