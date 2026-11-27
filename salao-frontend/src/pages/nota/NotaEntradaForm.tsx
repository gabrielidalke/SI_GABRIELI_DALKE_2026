import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  notaEntradaService, mensagemDeErro, caminhoTelaNota,
  type NotaEntradaChave, type NotaEntradaRequest, type PedidoRef, type SituacaoNota, type TipoFrete,
} from '../../services/notaEntradaService';
import { pedidoCompraService, type PedidoCompra } from '../../services/pedidoCompraService';
import { condicaoPagamentoService, type CondicaoPagamento, type ParcelaPrevia } from '../../services/condicaoPagamentoService';
import { classificacaoContaService, type ClassificacaoConta } from '../../services/classificacaoContaService';
import { formaPagamentoService, type FormaPagamento } from '../../services/formaPagamentoService';
import { produtoService, type Produto } from '../../services/produtoService';
import { fornecedorService, type Fornecedor } from '../../services/fornecedorService';
import BuscarPedidoModal from '../../components/BuscarPedidoModal';
import BaixaContaModal from '../../components/BaixaContaModal';
import { contasPagarService, type ContaPagar } from '../../services/contasPagarService';
import CampoBusca from '../../components/CampoBusca';
import CampoData from '../../components/CampoData';
import CampoCondicaoPagamento from '../../components/CampoCondicaoPagamento';
import ModalCadastro from '../../components/ModalCadastro';
import FornecedorForm from '../fornecedor/FornecedorForm';
import { ConsultaFormaPagamento } from '../../components/Consultas';
import TransportadoraForm from '../transportadora/TransportadoraForm';
import { BuscarFornecedorModal, BuscarTransportadoraModal } from '../../components/BuscaCadastros';
import { PainelProduto, TabelaItens } from '../../components/ItensCompra';
import { useItensCompra } from '../../utils/useItensCompra';
import {
  calcularItem, dataBR, descontoSalvo, despesasVazias, fmt, hojeISO, inteiroPositivo, somar, totalGeral, valorDe,
  type Despesas, type ItemCalculado,
} from '../../utils/itensCompra';
import { inputStyle, labelStyle, card, pageTitle, pageSubtitle, th, erroBanner, btnPrimary, btnCancel } from '../../styles/theme';
import { useAlteracoesPendentes } from '../../utils/alteracoesPendentes';
import CampoDecimal from '../../components/CampoDecimal';
import { num2 } from '../../utils/itensCompra';

const sel: CSSProperties = { ...inputStyle, cursor: 'pointer' };
const g12: CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 16, marginBottom: 24 };
// Modelo | Série | Nº da NF | Cód. | Fornecedor | CPF/CNPJ
const linhaChave: CSSProperties = {
  display: 'grid', gap: 16, marginBottom: 16,
  gridTemplateColumns: 'minmax(70px,0.8fr) minmax(70px,0.8fr) minmax(100px,1.2fr) minmax(60px,0.6fr) minmax(220px,3.4fr) minmax(170px,1.7fr)',
};
// Emissão | Entrada
const linhaDatas: CSSProperties = { display: 'grid', gap: 16, marginBottom: 8, gridTemplateColumns: 'minmax(160px,220px) minmax(160px,220px)' };
const somenteExibicao: CSSProperties = { ...inputStyle, backgroundColor: '#F5F0ED', color: '#8B6E63' };
const valorFechamento: CSSProperties = { ...somenteExibicao, textAlign: 'right', fontWeight: 600, color: '#3D2B1F' };
const dicaErro: CSSProperties = { fontSize: 11, color: '#721C24', marginTop: 4, marginBottom: 0 };
const dica: CSSProperties = { fontSize: 11, color: '#8B6E63', marginTop: 4, marginBottom: 0 };
const aviso: CSSProperties = { backgroundColor: '#FFF3CD', color: '#856404', padding: '10px 14px', borderRadius: 8, fontSize: 13 };
// Num salão a compra vem direto pela Nota de Entrada: a busca de Pedido de Compra fica escondida (a tela continua
// existindo; troque para true para voltar a oferecer o vínculo em notas novas)
const OFERECER_PEDIDO_COMPRA = false;

const SectionHeader = ({ label }: { label: string }) => (
  <div style={{ borderBottom: '1px solid #E8D5CC', paddingBottom: 8, marginBottom: 20, marginTop: 28 }}>
    <h3 style={{ fontFamily: 'Playfair Display, serif', fontSize: 16, color: '#3D2B1F', margin: 0, fontWeight: 600 }}>
      {label}
    </h3>
  </div>
);

const textoValor = (v?: number | null) => (v ? String(v) : '');

const TIPOS_FRETE: { valor: TipoFrete; rotulo: string }[] = [
  { valor: 'CIF', rotulo: 'CIF' },
  { valor: 'FOB', rotulo: 'FOB' },
  { valor: 'OUT', rotulo: 'Outros' },
];

interface Parcelas {
  linhas: ParcelaPrevia[];
  assinatura: string; // condição|total|emissão usados no cálculo: se mudar, a prévia ficou velha
}

export default function NotaEntradaForm() {
  const params = useParams();
  const navigate = useNavigate();
  const { sair, monitorar } = useAlteracoesPendentes(); // "Descartar alterações?" ao sair com algo alterado
  // a lista de notas só tem "Cancelar": ele abre a nota só para leitura, pedindo o motivo
  const [busca] = useSearchParams();
  const modoCancelamento = !!params.modelo && busca.get('cancelar') === '1';
  const topoRef = useRef<HTMLDivElement>(null);

  const isNovo = !params.modelo;
  const chaveEdicao: NotaEntradaChave | null = isNovo ? null : {
    modelo: Number(params.modelo), serie: Number(params.serie),
    numero: Number(params.numero), fornecedorId: Number(params.fornecedorId),
  };

  // chave da nota
  const [chave, setChave] = useState({ modelo: '', serie: '', numero: '' });
  const [fornecedor, setFornecedor] = useState<{ id: number; nome: string; cpfCnpj?: string } | null>(null);
  const [chaveValidada, setChaveValidada] = useState(false);
  const [erroChave, setErroChave] = useState('');
  const [validando, setValidando] = useState(false);

  // popups
  const [buscandoPedido, setBuscandoPedido] = useState(false);
  const [buscandoFornecedor, setBuscandoFornecedor] = useState(false);
  const [cadastrandoFornecedor, setCadastrandoFornecedor] = useState(false);
  const [cadastrandoTransportadora, setCadastrandoTransportadora] = useState(false);
  const [buscandoTransportadora, setBuscandoTransportadora] = useState(false);

  // pedido de compra (opcional)
  const [pedido, setPedido] = useState<PedidoRef | null>(null);
  const [dataPedido, setDataPedido] = useState(''); // a emissão da nota não pode ser anterior a ela
  const [avisoPedido, setAvisoPedido] = useState('');

  const [form, setForm] = useState({
    dataEmissao: '', dataChegada: '',
    condicaoPagamentoId: '' as number | '', formaPagamentoId: '' as number | '', observacoes: '',
    tipoFrete: 'CIF' as TipoFrete,
    // situação com que a nota é salva: Conferida = salva e confirma (estoque + contas a pagar)
    situacaoAlvo: 'CONFERIDA' as 'PENDENTE' | 'CONFERIDA',
  });
  const [transportadora, setTransportadora] = useState<{ id: number; nome: string } | null>(null);
  const [despesas, setDespesas] = useState<Despesas>(despesasVazias);
  const [origemCondicao, setOrigemCondicao] = useState<{ id: number; de: 'fornecedor' | 'pedido' } | null>(null);
  const [classificacoesOriginais, setClassificacoesOriginais] = useState<Record<number, number>>({});

  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [classificacoes, setClassificacoes] = useState<ClassificacaoConta[]>([]);
  const [condicoes, setCondicoes] = useState<CondicaoPagamento[]>([]);
  const [formas, setFormas] = useState<FormaPagamento[]>([]);
  const lista = useItensCompra(produtos);
  // regra da nota: depois que ela tem produtos, a chave não pode mais ser trocada
  const podeTrocarChave = isNovo && chaveValidada && lista.itens.length === 0;

  const [parcelas, setParcelas] = useState<Parcelas | null>(null);
  const [gerandoParcelas, setGerandoParcelas] = useState(false);
  const [erroParcelas, setErroParcelas] = useState('');
  const [avisoParcelas, setAvisoParcelas] = useState('');

  const [situacao, setSituacao] = useState<SituacaoNota | null>(null);
  const [motivoCancelamento, setMotivoCancelamento] = useState('');
  const [motivoNovo, setMotivoNovo] = useState('');
  // contas a pagar geradas pela confirmação (a nota conferida mostra e permite pagar)
  const [contasNota, setContasNota] = useState<ContaPagar[]>([]);
  const [contaEmBaixa, setContaEmBaixa] = useState<ContaPagar | null>(null);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(!isNovo);
  const [salvando, setSalvando] = useState(false);

  const cancelada = situacao === 'CANCELADA';
  const somenteLeitura = situacao === 'CONFERIDA' || cancelada || modoCancelamento;
  // depois de gerar as parcelas a nota fica travada; só remover um produto destrava (e descarta as parcelas)
  const parcelasGeradas = parcelas != null && !somenteLeitura;
  const formLiberado = chaveValidada && !somenteLeitura && !parcelasGeradas;
  const hoje = hojeISO();

  const mostrarErro = (msg: string) => {
    setErro(msg);
    topoRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // limpa o erro ao editar, para uma mensagem antiga não ficar na tela
  const setCampo = (changes: Partial<typeof form>) => {
    setForm(prev => ({ ...prev, ...changes }));
    setErro('');
  };

  useEffect(() => {
    Promise.all([
      produtoService.listar(),
      classificacaoContaService.listar(),
      condicaoPagamentoService.listar(),
      formaPagamentoService.listar(),
    ]).then(([p, c, cp, fp]) => {
      setProdutos(p.data);
      setClassificacoes(c.data);
      setCondicoes(cp.data);
      setFormas(fp.data);
    }).catch(e => setErro(mensagemDeErro(e, 'Erro ao carregar os cadastros de apoio.')));
  }, []);

  useEffect(() => {
    if (!fornecedor || fornecedor.cpfCnpj !== undefined) return;
    fornecedorService.buscar(fornecedor.id)
      .then(r => setFornecedor(prev => (prev && prev.id === r.data.id ? { ...prev, cpfCnpj: r.data.cpfCnpj ?? '' } : prev)))
      .catch(() => { /* sem o documento a nota continua funcionando */ });
  }, [fornecedor]);

  useEffect(() => {
    if (!chaveEdicao) return;
    notaEntradaService.buscar(chaveEdicao).then(r => {
      const n = r.data;
      setSituacao(n.situacao);
      setMotivoCancelamento(n.motivoCancelamento ?? '');
      setChave({ modelo: String(n.modelo), serie: String(n.serie), numero: String(n.numero) });
      setFornecedor({ id: n.fornecedor.id, nome: n.fornecedor.nome ?? '' });
      setChaveValidada(true);
      setPedido(n.pedido ?? null);
      if (n.pedido) {
        pedidoCompraService.buscar({ ...n.pedido, fornecedorId: n.fornecedor.id })
          .then(p => setDataPedido(p.data.dataPedido))
          .catch(() => { /* sem a data, o servidor ainda valida ao salvar */ });
      }
      setForm({
        dataEmissao: n.dataEmissao, dataChegada: n.dataChegada ?? '',
        condicaoPagamentoId: n.condicaoPagamento?.id ?? '',
        formaPagamentoId: n.formaPagamento?.id ?? '',
        observacoes: n.observacoes ?? '',
        tipoFrete: n.tipoFrete ?? 'CIF',
        situacaoAlvo: n.situacao === 'PENDENTE' ? 'PENDENTE' : 'CONFERIDA',
      });
      setTransportadora(n.transportadora ? { id: n.transportadora.id, nome: n.transportadora.nome } : null);
      setDespesas({ valorFrete: textoValor(n.valorFrete), valorSeguro: textoValor(n.valorSeguro), outrasDespesas: textoValor(n.outrasDespesas) });
      const originais: Record<number, number> = {};
      n.itens.forEach(i => { originais[i.produtoId] = i.classificacaoContaId; });
      setClassificacoesOriginais(originais);
      lista.carregar(n.itens.map(i => ({
        produtoId: i.produtoId, classificacaoContaId: i.classificacaoContaId,
        quantidade: String(i.quantidade), valorUnitario: String(i.valorUnitario),
        ...descontoSalvo(i.descontoUnitario, i.descontoPercentual), persistido: true,
      })));
      setContasNota(n.contasPagar ?? []);
      setCarregando(false);
    }).catch(e => { setErro(mensagemDeErro(e, 'Erro ao carregar a nota de entrada.')); setCarregando(false); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.modelo, params.serie, params.numero, params.fornecedorId]);

  // Depois de pagar ou cancelar uma conta: busca a nota de novo para atualizar a lista
  const recarregarContas = async () => {
    if (!chaveEdicao) return;
    try { setContasNota((await notaEntradaService.buscar(chaveEdicao)).data.contasPagar ?? []); }
    catch (e) { setErro(mensagemDeErro(e, 'Erro ao atualizar as contas a pagar.')); }
  };

  const cancelarConta = async (c: ContaPagar) => {
    if (!confirm(`Cancelar a conta "${c.descricao}"?`)) return;
    try { await contasPagarService.cancelar(c.id); await recarregarContas(); }
    catch (e) { setErro(mensagemDeErro(e, 'Erro ao cancelar a conta.')); }
  };

  // ------------------------------------------------------------------ chave

  const validarChave = async (forn = fornecedor) => {
    setErroChave('');
    if (!inteiroPositivo(chave.modelo)) { setErroChave('Informe o Modelo (número inteiro maior que zero).'); return; }
    if (!inteiroPositivo(chave.serie)) { setErroChave('Informe a Série (número inteiro maior que zero).'); return; }
    if (chave.serie.trim().length > 3) { setErroChave('A Série da nota fiscal tem no máximo 3 dígitos.'); return; }
    if (!inteiroPositivo(chave.numero)) { setErroChave('Informe o Número da nota (número inteiro maior que zero).'); return; }
    if (!forn) { setErroChave('Selecione o fornecedor.'); return; }

    setValidando(true);
    try {
      const existe = await notaEntradaService.existe({
        modelo: Number(chave.modelo), serie: Number(chave.serie), numero: Number(chave.numero), fornecedorId: forn.id,
      });
      if (existe.data.existe) {
        setErroChave('Já existe uma nota de entrada com este Modelo / Série / Número para este fornecedor. Abra-a na lista para consultar ou editar.');
        return;
      }
      setChaveValidada(true);
    } catch (e) {
      setErroChave(mensagemDeErro(e, 'Não foi possível validar a chave.'));
    } finally {
      setValidando(false);
    }
  };

  const chavePreenchida = () => inteiroPositivo(chave.modelo) && inteiroPositivo(chave.serie) && inteiroPositivo(chave.numero);

  // Forma de pagamento cadastrada na condição (a da 1ª parcela); a pessoa pode trocar depois
  const formaDaCondicao = (id: number | '', lista: CondicaoPagamento[] = condicoes): number | '' => {
    const parcelas = lista.find(c => c.id === id)?.parcelas ?? [];
    const primeira = [...parcelas].sort((a, b) => a.numeroParcela - b.numeroParcela)[0];
    return primeira?.formaPagamento?.id ?? '';
  };

  // condição recém-cadastrada no "+ Nova" entra na lista da nota antes de sugerir a forma de pagamento
  const escolherCondicao = (id: number | '', criada?: CondicaoPagamento) => {
    const lista = criada ? [...condicoes, criada] : condicoes;
    if (criada) setCondicoes(lista);
    setCampo({ condicaoPagamentoId: id, formaPagamentoId: formaDaCondicao(id, lista) });
  };

  // A condição de pagamento é sugerida (pelo fornecedor ou pelo pedido) só se a pessoa não escolheu outra
  const sugerirCondicao = (id: number | undefined, de: 'fornecedor' | 'pedido') => {
    if (id == null) return;
    if (form.condicaoPagamentoId === '' || form.condicaoPagamentoId === origemCondicao?.id) {
      setForm(prev => ({ ...prev, condicaoPagamentoId: id, formaPagamentoId: formaDaCondicao(id) }));
      setOrigemCondicao({ id, de });
    }
  };

  const aoSelecionarFornecedor = (f: Fornecedor) => {
    setBuscandoFornecedor(false);
    const escolhido = { id: f.id, nome: f.fornecedor };
    setFornecedor(escolhido);
    setErroChave('');
    sugerirCondicao(f.condicaoPagamento?.id, 'fornecedor');
    if (chavePreenchida()) validarChave(escolhido);
  };

  const trocarChave = () => { setChaveValidada(false); setErroChave(''); };

  // produto escolhido na consulta (ou cadastrado pelo "+ Novo Produto" dela): o que ainda não está na lista
  // da nota entra nela, com o preço de custo sugerido
  const escolherProduto = (id: number | '', p?: Produto) => {
    lista.selecionarProduto(id, id !== '' ? classificacoesOriginais[id] : undefined);
    if (p && !produtos.some(x => x.id === p.id)) {
      setProdutos(prev => [...prev, p]);
      lista.mudarNovoItem({ valorUnitario: String(p.precoCusto ?? 0) });
    }
  };

  // ------------------------------------------------------------------ pedido de compra

  const aoSelecionarPedido = (p: PedidoCompra) => {
    setBuscandoPedido(false);
    const pendentes = p.itens.filter(i => i.quantidadeRecebida < i.quantidade);
    if (lista.itens.length > 0 && !confirm('Substituir os produtos atuais pelos produtos ainda não recebidos do pedido?')) return;
    if (p.fornecedor.ativo === false) { setErroChave('O fornecedor deste pedido está inativo.'); return; }

    setPedido({ modelo: p.modelo, serie: p.serie, numero: p.numero });
    setDataPedido(p.dataPedido);
    const doPedido = { id: p.fornecedor.id, nome: p.fornecedor.nome ?? '' };
    setFornecedor(doPedido);
    sugerirCondicao(p.condicaoPagamento?.id, 'pedido');
    // frete/seguro/outras do pedido só valem para a primeira entrega
    if (p.situacao === 'ABERTA') {
      setDespesas({ valorFrete: textoValor(p.valorFrete), valorSeguro: textoValor(p.valorSeguro), outrasDespesas: textoValor(p.outrasDespesas) });
    }
    // os produtos vêm prontos: só o que ainda falta receber, com o preço, desconto e classificação do pedido
    lista.carregar(pendentes.map(i => ({
      produtoId: i.produtoId,
      classificacaoContaId: classificacoesOriginais[i.produtoId] ?? i.classificacaoContaId ?? '',
      quantidade: String(Number((i.quantidade - i.quantidadeRecebida).toFixed(3))),
      valorUnitario: String(i.valorUnitario),
      ...descontoSalvo(i.descontoUnitario, i.descontoPercentual), persistido: false,
    })));
    const semClassificacao = pendentes.filter(i => !i.classificacaoContaId && classificacoesOriginais[i.produtoId] == null).length;
    setAvisoPedido(
      `${pendentes.length} produto(s) carregado(s) do pedido ${p.modelo}/${p.serie}/${p.numero}. Confira as quantidades da nota.`
      + (semClassificacao ? ` ${semClassificacao} item(ns) sem classificação da conta: escolha na lista abaixo.` : ''),
    );
    setErro('');
    setParcelas(null);
    if (!chaveValidada && chavePreenchida()) validarChave(doPedido);
  };

  const removerVinculoPedido = () => { setPedido(null); setDataPedido(''); setAvisoPedido(''); };

  // ------------------------------------------------------------------ totais (prévia; o servidor recalcula ao salvar)

  const custoAdicional = valorDe(despesas.valorFrete) + valorDe(despesas.valorSeguro) + valorDe(despesas.outrasDespesas);
  const totalLiquido = somar(lista.itens.map(calcularItem)).liquido;
  const totalNota = totalGeral(lista.itens, despesas);
  const totalProdutos = somar(lista.itens.map(calcularItem)).liquido;
  const rateioDoItem = (liquido: number) =>
    totalLiquido > 0 ? custoAdicional * (liquido / totalLiquido) : (lista.itens.length > 0 ? custoAdicional / lista.itens.length : 0);
  const custoFinalDoItem = (c: ItemCalculado) => {
    const q = Number(c.item.quantidade) || 0;
    return q > 0 ? (c.liquido + rateioDoItem(c.liquido)) / q : 0;
  };

  // ------------------------------------------------------------------ parcelas

  const assinaturaAtual = `${form.condicaoPagamentoId || 'avista'}|${totalNota}|${form.dataEmissao}`;
  const parcelasDesatualizadas = parcelas != null && !somenteLeitura && parcelas.assinatura !== assinaturaAtual;

  // Como a nota trava depois de gerar, tudo o que impediria salvar é conferido antes
  const problemaAntesDeGerar = (): string => {
    if (!chaveValidada) return 'Informe Modelo, Série, Nº da NF e Fornecedor e valide a chave.';
    if (!form.dataEmissao) return 'Informe a data de emissão.';
    if (erroEmissao || erroChegada) return erroEmissao || erroChegada;
    if (lista.itens.length === 0) return 'Adicione ao menos um produto antes de gerar parcelas.';
    if (totalNota <= 0) return 'O valor total da nota precisa ser maior que zero.';
    if (lista.editingKey != null) return 'Termine a edição do produto (Atualizar Produto ou Cancelar) antes de gerar as parcelas.';
    const semClassificacao = lista.itens.findIndex(i => !i.classificacaoContaId);
    if (semClassificacao >= 0) return `Selecione a classificação da conta do item ${semClassificacao + 1} antes de gerar as parcelas.`;
    if (form.condicaoPagamentoId === '') return 'Selecione uma Condição de Pagamento antes.';
    return '';
  };

  const travarComParcelas = (linhas: ParcelaPrevia[]) => {
    setParcelas({ linhas, assinatura: assinaturaAtual });
    setAvisoParcelas('');
    lista.cancelarEdicao();
  };

  const gerarParcelas = async () => {
    setErroParcelas('');
    const problema = problemaAntesDeGerar();
    if (problema) { setErroParcelas(problema); return; }
    if (form.condicaoPagamentoId === '') return;
    setGerandoParcelas(true);
    try {
      const r = await condicaoPagamentoService.previaParcelas(form.condicaoPagamentoId, totalNota, form.dataEmissao);
      travarComParcelas(r.data);
    } catch (e) {
      setErroParcelas(mensagemDeErro(e, 'Erro ao gerar as parcelas.'));
    } finally {
      setGerandoParcelas(false);
    }
  };

  // Remover um produto é a única ação liberada com as parcelas geradas: descarta as parcelas e destrava a nota
  const removerProduto = (key: number) => {
    lista.remover(key);
    if (parcelasGeradas) {
      setParcelas(null);
      setAvisoParcelas('Um produto foi removido: as parcelas foram descartadas e a nota voltou a ser editável. Gere as parcelas de novo depois de ajustar.');
    }
  };

  // ------------------------------------------------------------------ validações de data (ao vivo)

  const erroEmissao = !form.dataEmissao ? ''
    : form.dataEmissao > hoje ? 'Data de emissão não pode ser posterior à data atual.'
    : pedido && dataPedido && form.dataEmissao < dataPedido
      ? `Data de emissão não pode ser anterior à data do Pedido de Compra (${dataBR(dataPedido)}).` : '';
  const erroChegada = form.dataChegada
    ? (form.dataEmissao && form.dataChegada < form.dataEmissao ? 'Data de chegada não pode ser anterior à data de emissão.'
      : form.dataChegada > hoje ? 'Data de chegada não pode ser posterior à data atual.' : '')
    : '';

  // ------------------------------------------------------------------ salvar

  const montarRequisicao = (): NotaEntradaRequest | null => {
    if (!chaveValidada || !fornecedor) { mostrarErro('Valide a chave da nota (Modelo, Série, Número e Fornecedor) antes de salvar.'); return null; }
    if (!form.dataEmissao) { mostrarErro('Data de emissão é obrigatória.'); return null; }
    if (erroEmissao) { mostrarErro(erroEmissao); return null; }
    if (erroChegada) { mostrarErro(erroChegada); return null; }
    if (lista.itens.length === 0) { mostrarErro('Adicione ao menos um item.'); return null; }
    if (lista.editingKey != null) { mostrarErro('Termine a edição do produto (Atualizar Produto ou Cancelar) antes de salvar.'); return null; }
    if (form.situacaoAlvo === 'CONFERIDA' && form.condicaoPagamentoId === '') {
      mostrarErro('A nota de entrada não possui uma condição de pagamento. Selecione a condição para salvar como Conferida.');
      return null;
    }
    for (const [idx, i] of lista.itens.entries()) {
      if (!i.classificacaoContaId) {
        mostrarErro(`Selecione a classificação da conta do item ${idx + 1} (${lista.produtoDe(i.produtoId)?.nome ?? 'produto'}).`);
        return null;
      }
    }
    return {
      modelo: Number(chave.modelo), serie: Number(chave.serie), numero: Number(chave.numero),
      fornecedorId: fornecedor.id,
      dataEmissao: form.dataEmissao,
      dataChegada: form.dataChegada || undefined,
      tipoFrete: form.tipoFrete,
      valorFrete: valorDe(despesas.valorFrete), valorSeguro: valorDe(despesas.valorSeguro), outrasDespesas: valorDe(despesas.outrasDespesas),
      condicaoPagamentoId: form.condicaoPagamentoId || null,
      formaPagamentoId: form.formaPagamentoId || null,
      transportadoraId: transportadora?.id ?? null,
      observacoes: form.observacoes.trim() || undefined,
      pedidoNumero: pedido?.numero ?? null, pedidoSerie: pedido?.serie ?? null, pedidoModelo: pedido?.modelo ?? null,
      itens: lista.itens.map(i => ({
        produtoId: Number(i.produtoId),
        classificacaoContaId: Number(i.classificacaoContaId),
        quantidade: Number(i.quantidade),
        valorUnitario: Number(i.valorUnitario),
        descontoPercentual: calcularItem(i).descontoPercentual,
        descontoUnitario: calcularItem(i).descontoUnitario, // é o que vale no servidor: o desconto sai do valor unitário
      })),
    };
  };

  // Igual ao projeto de referência: a nota é gravada PENDENTE e, se a situação escolhida for Conferida, é confirmada em seguida
  const salvar = async () => {
    const dto = montarRequisicao();
    if (!dto) return;
    const confirmarDepois = form.situacaoAlvo === 'CONFERIDA';
    if (confirmarDepois && !confirm('Salvar a nota como CONFERIDA?\n\nIsso dá entrada no estoque e gera as contas a pagar. Depois disso a nota não poderá mais ser editada, só cancelada.')) return;

    setSalvando(true);
    setErro('');
    const chaveSalva: NotaEntradaChave = { modelo: dto.modelo, serie: dto.serie, numero: dto.numero, fornecedorId: dto.fornecedorId };
    try {
      if (chaveEdicao) await notaEntradaService.atualizar(chaveEdicao, dto);
      else await notaEntradaService.criar(dto);
    } catch (e) {
      mostrarErro(mensagemDeErro(e, 'Erro ao salvar a nota.'));
      setSalvando(false);
      return;
    }

    if (confirmarDepois) {
      try {
        await notaEntradaService.confirmar(chaveSalva);
      } catch (e) {
        // a nota foi salva (PENDENTE); leva para a edição dela para a pessoa corrigir e tentar de novo
        if (isNovo) navigate(caminhoTelaNota(chaveSalva), { replace: true });
        mostrarErro(`A nota foi salva como PENDENTE, mas não foi confirmada: ${mensagemDeErro(e, 'erro ao confirmar.')}`);
        setSalvando(false);
        return;
      }
    }
    navigate('/notas-entrada');
  };

  const cancelarNota = async () => {
    if (!chaveEdicao) return;
    if (!motivoNovo.trim()) { mostrarErro('Informe o motivo do cancelamento.'); return; }
    if (!confirm('Cancelar esta nota de entrada?\n\nSe ela estiver conferida, a entrada é estornada do estoque e as contas a pagar são canceladas.')) return;
    setSalvando(true);
    try {
      await notaEntradaService.cancelar(chaveEdicao, motivoNovo.trim());
      navigate('/notas-entrada');
    } catch (e) {
      mostrarErro(mensagemDeErro(e, 'Erro ao cancelar a nota.'));
      setSalvando(false);
    }
  };

  // ------------------------------------------------------------------ tela

  // "Gerar parcelas" só fica liberado com todo o obrigatório da nota preenchido
  const pendenciaParaGerar = somenteLeitura || parcelasGeradas ? '' : problemaAntesDeGerar();
  const podeGerarParcelas = formLiberado && !gerandoParcelas && !pendenciaParaGerar;

  if (carregando) return <div style={{ padding: 32 }}>Carregando...</div>;

  const titulo = modoCancelamento && !cancelada ? 'Cancelar Nota de Entrada' : cancelada ? 'Nota de Entrada (cancelada)' : somenteLeitura ? 'Nota de Entrada (conferida)' : (isNovo ? 'Nova Nota de Entrada' : 'Editar Nota de Entrada');
  const classifTravadaNoPainel = lista.novoItem.produtoId !== '' && (
    classificacoesOriginais[lista.novoItem.produtoId] !== undefined
    || (lista.editingKey != null && lista.itens.find(i => i._key === lista.editingKey)?.persistido === true));
  const chaveBloqueada = chaveValidada || somenteLeitura;
  const totalParcelas = parcelas ? parcelas.linhas.reduce((s, p) => s + p.valor, 0) : 0;

  return (
    <div {...monitorar} ref={topoRef} style={{ padding: 32, width: '100%', maxWidth: '100%', boxSizing: 'border-box' }}>
      <div style={{ marginBottom: 32, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h2 style={pageTitle}>{titulo}</h2>
          <p style={pageSubtitle}>A nota é identificada por Modelo + Série + Número + Fornecedor</p>
        </div>
        {situacao && (
          <span style={{
            backgroundColor: cancelada ? '#F0E6DC' : somenteLeitura ? '#D4EDDA' : '#FFF3CD',
            color: cancelada ? '#8B6E63' : somenteLeitura ? '#2D6A4F' : '#856404',
            padding: '6px 16px', borderRadius: 20, fontSize: 13, fontWeight: 700,
          }}>{situacao}</span>
        )}
      </div>

      <div style={{ ...card, padding: 32 }}>
        {erro && <p style={erroBanner}>{erro}</p>}
        {cancelada && (
          <p style={{ backgroundColor: '#F0E6DC', color: '#8B6E63', padding: '10px 14px', borderRadius: 8, fontSize: 13, marginTop: 0 }}>
            Nota cancelada: a entrada foi estornada do estoque e as contas a pagar foram canceladas.
            <br /><strong>Motivo:</strong> {motivoCancelamento}
          </p>
        )}
        {modoCancelamento && !cancelada && (
          <div style={{ marginBottom: 8 }}>
            <label style={labelStyle}>Motivo do Cancelamento *</label>
            <textarea style={{ ...inputStyle, minHeight: 70, resize: 'vertical' }} maxLength={500} autoFocus
              placeholder="Por que esta nota está sendo cancelada?" value={motivoNovo}
              onChange={e => { setMotivoNovo(e.target.value); setErro(''); }} />
            <p style={dica}>
              {situacao === 'CONFERIDA'
                ? 'A entrada será estornada do estoque e as contas a pagar da nota serão canceladas (não é possível se alguma conta já foi paga ou se parte do estoque já foi usada).'
                : 'A nota ainda está pendente: ela só é marcada como cancelada.'}
            </p>
          </div>
        )}
        {situacao === 'CONFERIDA' && !modoCancelamento && (
          <p style={{ backgroundColor: '#D4EDDA', color: '#2D6A4F', padding: '10px 14px', borderRadius: 8, fontSize: 13, marginTop: 0 }}>
            Nota conferida: a entrada já foi efetivada no estoque e as contas a pagar foram geradas. Ela não pode mais ser editada nem excluída, só cancelada (na lista de notas).
          </p>
        )}
        {parcelasGeradas && (
          <p style={{ ...aviso, marginTop: 0 }}>
            🔒 Parcelas geradas: os campos da nota estão bloqueados. Escolha a <strong>Situação</strong> e clique em <strong>Salvar</strong>.
            Para alterar algo, remova um produto da lista (🗑️): as parcelas são descartadas e a nota volta a ser editável.
          </p>
        )}
        {avisoParcelas && <p style={{ ...aviso, marginTop: 0 }}>{avisoParcelas}</p>}

        {/* ============================== DADOS DA NOTA ============================== */}
        <SectionHeader label="Dados da Nota" />
        <div style={linhaChave}>
          <div>
            <label style={labelStyle}>Modelo *</label>
            <input type="number" min={1} step={1} style={inputStyle} placeholder="55" value={chave.modelo}
              onChange={e => { setChave({ ...chave, modelo: e.target.value }); setErroChave(''); }} disabled={chaveBloqueada} />
          </div>
          <div>
            <label style={labelStyle}>Série *</label>
            {/* série da nota fiscal: no máximo 3 dígitos (1 a 999) */}
            <input inputMode="numeric" maxLength={3} style={inputStyle} placeholder="1" value={chave.serie}
              onChange={e => { setChave({ ...chave, serie: e.target.value.replace(/\D/g, '').slice(0, 3) }); setErroChave(''); }} disabled={chaveBloqueada} />
          </div>
          <div>
            <label style={labelStyle}>Nº da NF *</label>
            <input type="number" min={1} step={1} style={inputStyle} placeholder="12345" value={chave.numero}
              onChange={e => { setChave({ ...chave, numero: e.target.value }); setErroChave(''); }} disabled={chaveBloqueada} />
          </div>
          <div>
            <label style={labelStyle}>Cód.</label>
            <input style={{ ...somenteExibicao, textAlign: 'right' }} value={fornecedor?.id ?? ''} disabled />
          </div>
          <div>
            <label style={labelStyle}>Fornecedor *</label>
            <CampoBusca valor={fornecedor ? fornecedor.nome : ''} placeholder="Clique para buscar o fornecedor"
              disabled={chaveBloqueada || pedido != null} onBuscar={() => setBuscandoFornecedor(true)} />
            {pedido != null && !chaveBloqueada && <p style={dica}>Vem do pedido de compra vinculado.</p>}
          </div>
          <div>
            <label style={labelStyle}>CPF/CNPJ</label>
            <input style={somenteExibicao} value={fornecedor?.cpfCnpj || (fornecedor ? '—' : '')} disabled />
          </div>
        </div>
        {erroChave && <p style={erroBanner}>{erroChave}</p>}

        {chaveValidada ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
            <span style={{ color: '#2D6A4F', fontWeight: 600, fontSize: 14 }}>
              ✓ Nota {chave.numero}/{chave.serie} (modelo {chave.modelo}) — Fornecedor: {fornecedor?.nome}
            </span>
            {!somenteLeitura && isNovo && (
              <button type="button" onClick={trocarChave} disabled={!podeTrocarChave}
                title={podeTrocarChave ? '' : 'Remova os produtos da nota para poder trocar a chave'}
                style={{ ...btnCancel, padding: '6px 14px', fontSize: 12, opacity: podeTrocarChave ? 1 : 0.5, cursor: podeTrocarChave ? 'pointer' : 'not-allowed' }}>
                Trocar chave
              </button>
            )}
          </div>
        ) : !somenteLeitura && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
            <button type="button" onClick={() => validarChave()} disabled={validando}
              style={{ ...btnPrimary, padding: '8px 20px', opacity: validando ? 0.6 : 1 }}>
              {validando ? 'Validando...' : 'Validar chave'}
            </button>
            <span style={{ color: '#8B6E63', fontSize: 13, fontStyle: 'italic' }}>
              Informe Modelo, Série e Número, escolha o fornecedor (ou um pedido de compra) e valide a chave para liberar o restante.
              Depois que a nota tiver produtos, a chave não pode mais ser trocada.
            </span>
          </div>
        )}

        <div style={linhaDatas}>
          <div>
            <label style={labelStyle}>Emissão *</label>
            <CampoData min={(pedido && dataPedido) || undefined} max={hoje} value={form.dataEmissao}
              onChange={v => setCampo({ dataEmissao: v })} disabled={somenteLeitura || parcelasGeradas} />
            {erroEmissao
              ? <p style={dicaErro}>{erroEmissao}</p>
              : pedido && dataPedido && !somenteLeitura && <p style={dica}>A partir de {dataBR(dataPedido)} (data do pedido).</p>}
          </div>
          <div>
            <label style={labelStyle}>Entrada</label>
            <CampoData min={form.dataEmissao || undefined} max={hoje} value={form.dataChegada}
              onChange={v => setCampo({ dataChegada: v })} disabled={somenteLeitura || parcelasGeradas} />
            {erroChegada
              ? <p style={dicaErro}>{erroChegada}</p>
              : !somenteLeitura && <p style={dica}>Vazia = data da confirmação.</p>}
          </div>
        </div>

        {/* Pedido de compra */}
        {(pedido != null || OFERECER_PEDIDO_COMPRA) && <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          {!somenteLeitura && !parcelasGeradas && (
            <button type="button" onClick={() => setBuscandoPedido(true)} style={{ ...btnCancel, padding: '8px 18px' }}>
              🔍 Buscar Pedido de Compra
            </button>
          )}
          {pedido ? (
            <>
              <span style={{ fontSize: 13, color: '#3D2B1F' }}>
                Vinculada ao Pedido de Compra <strong>{pedido.modelo}/{pedido.serie}/{pedido.numero}</strong>
              </span>
              {!somenteLeitura && !parcelasGeradas && (
                <button type="button" onClick={removerVinculoPedido} style={{ background: 'none', border: 'none', color: '#C97B6B', cursor: 'pointer', fontSize: 12, textDecoration: 'underline' }}>
                  remover vínculo
                </button>
              )}
            </>
          ) : !somenteLeitura && !parcelasGeradas && (
            <span style={{ fontSize: 12, color: '#8B6E63' }}>Opcional: ao escolher um pedido, o fornecedor e os produtos são preenchidos automaticamente.</span>
          )}
        </div>}
        {avisoPedido && <p style={{ ...aviso, marginBottom: 0 }}>{avisoPedido}</p>}

        {/* ================================ PRODUTOS ================================= */}
        <SectionHeader label="Produtos" />
        {!somenteLeitura && (<>
          <PainelProduto
            item={lista.novoItem} produtos={produtos} classificacoes={classificacoes}
            classificacaoTravada={classifTravadaNoPainel} desabilitado={!formLiberado}
            editando={lista.editingKey != null} erro={lista.erroItem}
            onProduto={escolherProduto}
            onClassificacao={c => { if (c) setClassificacoes(prev => (prev.some(x => x.id === c.id) ? prev : [...prev, c])); }}
            onMudar={lista.mudarNovoItem} onAdicionar={lista.adicionarOuAtualizar} onCancelarEdicao={lista.cancelarEdicao}
          />
        </>)}

        <TabelaItens
          itens={lista.itens} produtos={produtos} classificacoes={classificacoes}
          editavel={formLiberado} removivel={formLiberado || parcelasGeradas}
          vazio="Nenhum produto adicionado"
          extras={[
            { titulo: 'Rateio (R$)', render: c => fmt(rateioDoItem(c.liquido)), total: fmt(custoAdicional) },
            { titulo: 'Custo Final (unit.)', render: c => fmt(custoFinalDoItem(c)) },
          ]}
          onEditar={lista.editar} onRemover={removerProduto} onTrocarClassificacao={lista.trocarClassificacao}
        />
        {lista.itens.length === 0 && formLiberado && (
          <p style={{ ...dica, marginBottom: 12 }}>Adicione ao menos um produto: a nota não é salva sem produtos.</p>
        )}
        {formLiberado && lista.itens.length > 0 && (
          <p style={{ ...dica, marginBottom: 12 }}>Rateio = frete + seguro + outras despesas divididos pelo valor de cada item. É uma prévia; ao salvar, o sistema recalcula tudo.</p>
        )}

        {/* ========================= FRETE E TRANSPORTADORA ========================= */}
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
              disabled={!formLiberado} onBuscar={() => setBuscandoTransportadora(true)}
              onLimpar={() => { setTransportadora(null); setErro(''); }} />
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
        <p style={{ ...dica, marginBottom: 8 }}>Frete, seguro e outras despesas são rateados entre os produtos, proporcionalmente ao valor de cada um, e entram no custo unitário.</p>

        {/* ================================ FECHAMENTO =============================== */}
        <SectionHeader label="Fechamento" />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 16, marginBottom: 16 }}>
          {([
            ['Total Produtos', totalProdutos],
            ['Frete', valorDe(despesas.valorFrete)],
            ['Seguro', valorDe(despesas.valorSeguro)],
            ['Outras Despesas', valorDe(despesas.outrasDespesas)],
          ] as const).map(([rotulo, valor]) => (
            <div key={rotulo}>
              <label style={labelStyle}>{rotulo}</label>
              <input style={valorFechamento} value={fmt(valor)} disabled />
            </div>
          ))}
          <div>
            <label style={labelStyle}>Total da Nota</label>
            <input style={{ ...valorFechamento, backgroundColor: '#C97B6B', color: '#FFFFFF', fontWeight: 700 }} value={fmt(totalNota)} disabled />
          </div>
        </div>
        <div style={{ marginBottom: 8 }}>
          <label style={labelStyle}>Observações da Nota</label>
          <textarea style={{ ...inputStyle, minHeight: 70, resize: 'vertical' }} maxLength={500}
            placeholder="Informações adicionais..." value={form.observacoes}
            onChange={e => setCampo({ observacoes: e.target.value })} disabled={!formLiberado} />
        </div>

        {/* =========================== CONDIÇÃO DE PAGAMENTO ========================= */}
        <SectionHeader label={somenteLeitura ? 'Condição de Pagamento e Contas a Pagar' : 'Condição de Pagamento'} />
        <div style={{ ...g12, alignItems: 'end', marginBottom: 8 }}>
          <div style={{ gridColumn: 'span 5' }}>
            <label style={labelStyle}>Condição de Pagamento *</label>
            <CampoCondicaoPagamento value={form.condicaoPagamentoId === '' ? null : form.condicaoPagamentoId}
              placeholder="Selecione" disabled={!formLiberado}
              onChange={(v, criada) => escolherCondicao(v ?? '', criada)} />
          </div>
          <div style={{ gridColumn: 'span 4' }}>
            <label style={labelStyle}>Forma de Pagamento</label>
            <ConsultaFormaPagamento value={form.formaPagamentoId} disabled={!formLiberado}
              onChange={(id, f) => {
                if (f) setFormas(prev => (prev.some(x => x.id === f.id) ? prev : [...prev, f]));
                setCampo({ formaPagamentoId: id ?? '' });
              }} />
          </div>
          {!somenteLeitura && (
            <div style={{ gridColumn: 'span 3' }}>
              <button type="button" onClick={gerarParcelas} disabled={!podeGerarParcelas}
                title={pendenciaParaGerar}
                style={{ ...btnPrimary, width: '100%', padding: '11px 20px', opacity: podeGerarParcelas ? 1 : 0.6, cursor: podeGerarParcelas ? 'pointer' : 'not-allowed' }}>
                {gerandoParcelas ? 'Gerando...' : parcelasGeradas ? '✓ Parcelas geradas' : 'Gerar parcelas'}
              </button>
            </div>
          )}
        </div>
        {!somenteLeitura && !parcelasGeradas && pendenciaParaGerar && (
          <p style={{ ...dicaErro, marginBottom: 12 }}>Para liberar "Gerar parcelas": {pendenciaParaGerar}</p>
        )}
        {!somenteLeitura && !pendenciaParaGerar && (
          <p style={{ ...dica, marginBottom: 12 }}>
            {[
              origemCondicao != null && form.condicaoPagamentoId === origemCondicao.id ? `Condição preenchida a partir do ${origemCondicao.de}.` : '',
              form.condicaoPagamentoId !== '' && form.formaPagamentoId !== '' && form.formaPagamentoId === formaDaCondicao(form.condicaoPagamentoId)
                ? 'Forma de pagamento trazida da condição (pode ser alterada).' : '',
              parcelasGeradas
                ? 'A nota está bloqueada com estas parcelas. Para alterar, remova um produto da lista.'
                : `Condição com ${condicoes.find(c => c.id === form.condicaoPagamentoId)?.parcelas?.length ?? 1} parcela(s). Confira o total da nota e clique em "Gerar parcelas".`,
            ].filter(Boolean).join(' ')}
          </p>
        )}
        {erroParcelas && <p style={erroBanner}>{erroParcelas}</p>}
        {parcelasDesatualizadas && (
          <p style={{ ...aviso, marginTop: 0 }}>Os valores da nota mudaram depois que as parcelas foram geradas. Clique em Gerar Parcelas de novo.</p>
        )}
        {parcelas && !somenteLeitura && (
          <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 12, opacity: parcelasDesatualizadas ? 0.5 : 1 }}>
            <thead>
              <tr style={{ backgroundColor: '#FDF0E8' }}>
                {['Parcela', 'Dias', 'Vencimento', 'Forma de Pagamento', '%', 'Valor'].map(h => <th key={h} style={{ ...th, padding: '8px 12px' }}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {parcelas.linhas.map(p => (
                <tr key={p.numero} style={{ borderTop: '1px solid #F0E6DC' }}>
                  <td style={{ padding: '8px 12px', fontSize: 13, fontWeight: 600 }}>{p.numero}/{parcelas.linhas.length}</td>
                  <td style={{ padding: '8px 12px', fontSize: 13 }}>{p.diasVencimento}</td>
                  <td style={{ padding: '8px 12px', fontSize: 13 }}>{dataBR(p.dataVencimento)}</td>
                  <td style={{ padding: '8px 12px', fontSize: 13 }}>{formas.find(f => f.id === form.formaPagamentoId)?.formaPagamento || p.formaPagamento || 'À vista'}</td>
                  <td style={{ padding: '8px 12px', fontSize: 13 }}>{num2(Number(p.percentual))}%</td>
                  <td style={{ padding: '8px 12px', fontSize: 14, fontWeight: 600, color: '#C97B6B' }}>{fmt(p.valor)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{ borderTop: '2px solid #E8D5CC', backgroundColor: '#FDF0E8' }}>
                <td colSpan={5} style={{ padding: '8px 12px', fontWeight: 700, fontSize: 13 }}>Total</td>
                <td style={{ padding: '8px 12px', fontWeight: 700, fontSize: 14, color: '#C97B6B' }}>{fmt(totalParcelas)}</td>
              </tr>
            </tfoot>
          </table>
        )}
        {somenteLeitura && (contasNota.length === 0
          ? <p style={dica}>Esta nota não gerou contas a pagar.</p>
          : (
            <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 12 }}>
              <thead>
                <tr style={{ backgroundColor: '#FDF0E8' }}>
                  {['Conta', 'Vencimento', 'Forma', 'Valor', 'Situação', 'Pago em', 'Valor pago', ''].map(h => <th key={h} style={{ ...th, padding: '8px 12px' }}>{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {contasNota.map(c => {
                  const cor = c.situacao === 'PAGA' ? ['#D4EDDA', '#2D6A4F'] : c.situacao === 'CANCELADA' ? ['#F0E6DC', '#8B6E63'] : ['#FFF3CD', '#856404'];
                  return (
                    <tr key={c.id} style={{ borderTop: '1px solid #F0E6DC' }}>
                      <td style={{ padding: '8px 12px', fontSize: 13 }}>{c.descricao}</td>
                      <td style={{ padding: '8px 12px', fontSize: 13 }}>{dataBR(c.dataVencimento)}</td>
                      <td style={{ padding: '8px 12px', fontSize: 13 }}>{c.formaPagamento?.formaPagamento ?? '—'}</td>
                      <td style={{ padding: '8px 12px', fontSize: 14, fontWeight: 600, color: '#C97B6B' }}>{fmt(c.valor)}</td>
                      <td style={{ padding: '8px 12px' }}>
                        <span style={{ backgroundColor: cor[0], color: cor[1], borderRadius: 12, padding: '2px 10px', fontSize: 12, fontWeight: 600 }}>{c.situacao}</span>
                      </td>
                      <td style={{ padding: '8px 12px', fontSize: 13 }}>{c.dataPagamento ? dataBR(c.dataPagamento) : '—'}</td>
                      <td style={{ padding: '8px 12px', fontSize: 13 }}>{c.valorPago != null ? fmt(c.valorPago) : '—'}</td>
                      <td style={{ padding: '8px 12px', whiteSpace: 'nowrap' }}>
                        {c.situacao === 'ABERTA' && !modoCancelamento && (<>
                          <button type="button" onClick={() => setContaEmBaixa(c)}
                            style={{ background: '#D4EDDA', color: '#2D6A4F', border: 'none', borderRadius: 6, padding: '4px 12px', fontSize: 12, cursor: 'pointer', marginRight: 6 }}>Pagar</button>
                          <button type="button" onClick={() => cancelarConta(c)}
                            style={{ background: '#F8D7DA', color: '#721C24', border: 'none', borderRadius: 6, padding: '4px 12px', fontSize: 12, cursor: 'pointer' }}>Cancelar</button>
                        </>)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr style={{ borderTop: '2px solid #E8D5CC', backgroundColor: '#FDF0E8' }}>
                  <td colSpan={2} style={{ padding: '8px 12px', fontWeight: 700, fontSize: 13 }}>Total</td>
                  <td colSpan={5} style={{ padding: '8px 12px', fontWeight: 700, fontSize: 14, color: '#C97B6B' }}>
                    {fmt(contasNota.filter(c => c.situacao !== 'CANCELADA').reduce((s, c) => s + c.valor, 0))}
                  </td>
                </tr>
              </tfoot>
            </table>
          ))}

        {!somenteLeitura && (
          <div style={{ ...g12, marginBottom: 16, marginTop: 8 }}>
            <div style={{ gridColumn: 'span 3' }}>
              <label style={labelStyle}>Situação *</label>
              <select style={sel} value={form.situacaoAlvo}
                onChange={e => setCampo({ situacaoAlvo: e.target.value as 'PENDENTE' | 'CONFERIDA' })}>
                <option value="CONFERIDA">Conferida</option>
                <option value="PENDENTE">Pendente</option>
              </select>
            </div>
            <div style={{ gridColumn: 'span 9', alignSelf: 'end' }}>
              <p style={{ ...dica, marginBottom: 10 }}>
                {form.situacaoAlvo === 'CONFERIDA'
                  ? 'Conferida: ao salvar, os produtos entram no estoque e as contas a pagar são geradas. Depois a nota só pode ser cancelada.'
                  : 'Pendente: a nota fica salva, sem mexer no estoque nem gerar contas a pagar.'}
              </p>
            </div>
          </div>
        )}
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          {!somenteLeitura && (
            <button onClick={salvar} disabled={salvando} style={{ ...btnPrimary, opacity: salvando ? 0.6 : 1 }}>
              {salvando ? 'Salvando...' : 'Salvar'}
            </button>
          )}
          {modoCancelamento && !cancelada && (
            <button onClick={cancelarNota} disabled={salvando}
              style={{ ...btnPrimary, backgroundColor: '#B23B3B', opacity: salvando ? 0.6 : 1 }}>
              {salvando ? 'Cancelando...' : 'Confirmar Cancelamento'}
            </button>
          )}
          <button onClick={() => sair(() => navigate('/notas-entrada'))} style={btnCancel}>{somenteLeitura ? 'Voltar' : 'Cancelar'}</button>
        </div>
      </div>

      {contaEmBaixa && (
        <BaixaContaModal
          tipo="pagamento"
          descricao={contaEmBaixa.descricao}
          calcular={data => contasPagarService.calcularBaixa(contaEmBaixa.id, data).then(r => r.data)}
          confirmar={data => contasPagarService.pagar(contaEmBaixa.id, data)}
          onClose={() => setContaEmBaixa(null)}
          onConcluido={() => { setContaEmBaixa(null); recarregarContas(); }}
        />
      )}
      {buscandoPedido && (
        <BuscarPedidoModal
          fornecedorId={fornecedor?.id ?? null}
          onSelecionar={aoSelecionarPedido}
          onClose={() => setBuscandoPedido(false)}
        />
      )}
      {buscandoFornecedor && (
        <BuscarFornecedorModal onSelecionar={aoSelecionarFornecedor} onClose={() => setBuscandoFornecedor(false)}
          onNovo={() => { setBuscandoFornecedor(false); setCadastrandoFornecedor(true); }} />
      )}
      {cadastrandoFornecedor && (
        <ModalCadastro aberto onFechar={() => setCadastrandoFornecedor(false)}>
          <FornecedorForm embutido onCancelar={() => setCadastrandoFornecedor(false)}
            onSalvo={f => { setCadastrandoFornecedor(false); aoSelecionarFornecedor(f); }} />
        </ModalCadastro>
      )}
      {buscandoTransportadora && (
        <BuscarTransportadoraModal
          onSelecionar={t => { setTransportadora({ id: t.id, nome: t.nome }); setBuscandoTransportadora(false); setErro(''); }}
          onClose={() => setBuscandoTransportadora(false)}
          onNovo={() => { setBuscandoTransportadora(false); setCadastrandoTransportadora(true); }}
        />
      )}
      {cadastrandoTransportadora && (
        <ModalCadastro aberto onFechar={() => setCadastrandoTransportadora(false)}>
          <TransportadoraForm embutido onCancelar={() => setCadastrandoTransportadora(false)}
            onSalvo={t => { setCadastrandoTransportadora(false); setTransportadora({ id: t.id, nome: t.nome }); setErro(''); }} />
        </ModalCadastro>
      )}
    </div>
  );
}
