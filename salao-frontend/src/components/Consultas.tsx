import { useCallback, useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import CampoConsulta from './CampoConsulta';
import CampoDecimal from './CampoDecimal';
import ModalCadastro from './ModalCadastro';
import { CadastroRapidoModal, NomeRapidoModal } from './CadastrosRapidos';
import ServicoForm from '../pages/servico/ServicoForm';
import { produtoService, type Produto } from '../services/produtoService';
import { servicoService, type Servico } from '../services/servicoService';
import { categoriaService, type Categoria } from '../services/categoriaService';
import { marcaService, type Marca } from '../services/marcaService';
import { unidadeMedidaService, type UnidadeMedida } from '../services/unidadeMedidaService';
import { ncmShService, type NcmSh } from '../services/ncmShService';
import { formaPagamentoService, type FormaPagamento } from '../services/formaPagamentoService';
import { classificacaoContaService, type ClassificacaoConta } from '../services/classificacaoContaService';
import { funcaoService, type Funcao } from '../services/funcaoService';
import { paisService, type Pais } from '../services/paisService';
import { estadoService, type Estado } from '../services/estadoService';
import { cidadeService, type Cidade } from '../services/cidadeService';
import { mensagemDeErro } from '../services/notaEntradaService';
import { useAlteracoesPendentes } from '../utils/alteracoesPendentes';
import { fmt, num2 } from '../utils/itensCompra';
import { inputStyle, labelStyle, erroBanner, btnPrimary, btnCancel } from '../styles/theme';

// Consultas dos cadastros no padrão "Buscar Transportadora": campo + lupa, lista com pesquisa e "+ Novo".
// Todas recebem o id escolhido (value) e devolvem o id e o registro (onChange).

type Id = number | '' | null | undefined;

interface ConsultaProps<T> {
  value: Id;
  onChange: (id: number | null, item?: T) => void;
  disabled?: boolean;
  placeholder?: string;
  semNovo?: boolean;     // esconde o "+ Novo" (só consulta)
  semLimpar?: boolean;   // esconde o ✕
}

const ativos = <T extends { ativo?: boolean }>(lista: T[]) => lista.filter(x => x.ativo !== false);

// Lista completa só para mostrar o nome do registro escolhido (mesmo que hoje esteja inativo);
// a janela de consulta busca de novo, só os ativos
function useRotulos<T extends { id?: number }>(listar: () => Promise<T[]>) {
  const [lista, setLista] = useState<T[]>([]);
  useEffect(() => { listar().then(setLista).catch(() => setLista([])); }, [listar]);
  const incluir = useCallback((t: T) => setLista(prev => (prev.some(x => x.id === t.id) ? prev : [...prev, t])), []);
  return { lista, incluir };
}

const todosProdutos = () => produtoService.listar().then(r => r.data);
const todosServicos = () => servicoService.listar().then(r => r.data);
const todasCategorias = () => categoriaService.listar().then(r => r.data);
const todasMarcas = () => marcaService.listar().then(r => r.data);
const todasUnidades = () => unidadeMedidaService.listar().then(r => r.data);
const todosNcm = () => ncmShService.listar().then(r => r.data);
const todasFormas = () => formaPagamentoService.listar().then(r => r.data);
const todasClassificacoes = () => classificacaoContaService.listar().then(r => r.data);
const todasFuncoes = () => funcaoService.listar().then(r => r.data);
const todosPaises = () => paisService.listar().then(r => r.data);
const todosEstados = () => estadoService.listar().then(r => r.data);
const todasCidades = () => cidadeService.listar().then(r => r.data);

const produtosAtivos = () => todosProdutos().then(ativos);
const servicosAtivos = () => todosServicos().then(ativos);
const categoriasAtivas = () => todasCategorias().then(ativos);
const marcasAtivas = () => todasMarcas().then(ativos);
const unidadesAtivas = () => todasUnidades().then(ativos);
const ncmAtivos = () => todosNcm().then(ativos);
const formasAtivas = () => todasFormas().then(ativos);
const classificacoesAtivas = () => todasClassificacoes().then(ativos);
const funcoesAtivas = () => todasFuncoes().then(ativos);
const paisesAtivos = () => todosPaises().then(ativos);
const estadosAtivos = () => todosEstados().then(ativos);
const cidadesAtivas = () => todasCidades().then(ativos);

const forte = (t: string) => <strong>{t}</strong>;

// ------------------------------------------------------------------ Categoria / Marca / Unidade / NCM

export function ConsultaCategoria({ value, onChange, disabled, placeholder, semNovo, semLimpar }: ConsultaProps<Categoria>) {
  const { lista, incluir } = useRotulos(todasCategorias);
  const escolher = (c: Categoria) => { incluir(c); onChange(c.id!, c); };
  return (
    <CampoConsulta<Categoria>
      titulo="Buscar Categoria" valor={lista.find(c => c.id === value)?.nome ?? ''} disabled={disabled} placeholder={placeholder}
      carregar={categoriasAtivas} chave={c => c.id!} texto={c => `${c.id} ${c.nome}`} vazio="Nenhuma categoria ativa cadastrada."
      colunas={[{ titulo: 'ID', render: c => c.id }, { titulo: 'Categoria', render: c => forte(c.nome) }]}
      onSelecionar={escolher} onLimpar={semLimpar ? undefined : () => onChange(null)}
      rotuloNovo="+ Nova Categoria"
      cadastro={semNovo ? undefined : (criado, fechar) => (
        <NomeRapidoModal<Categoria> titulo="Nova Categoria" rotulo="Categoria" maxLength={60}
          validar={n => (n.length < 3 ? 'Nome da categoria deve ter entre 3 e 60 letras' : '')}
          salvar={n => categoriaService.salvar({ nome: n, ativo: true }).then(r => r.data)}
          onSalvo={criado} onFechar={fechar} />
      )} />
  );
}

export function ConsultaMarca({ value, onChange, disabled, placeholder, semNovo, semLimpar }: ConsultaProps<Marca>) {
  const { lista, incluir } = useRotulos(todasMarcas);
  const escolher = (m: Marca) => { incluir(m); onChange(m.id, m); };
  return (
    <CampoConsulta<Marca>
      titulo="Buscar Marca" valor={lista.find(m => m.id === value)?.marca ?? ''} disabled={disabled} placeholder={placeholder}
      carregar={marcasAtivas} chave={m => m.id} texto={m => `${m.id} ${m.marca}`} vazio="Nenhuma marca ativa cadastrada."
      colunas={[{ titulo: 'ID', render: m => m.id }, { titulo: 'Marca', render: m => forte(m.marca) }]}
      onSelecionar={escolher} onLimpar={semLimpar ? undefined : () => onChange(null)}
      rotuloNovo="+ Nova Marca"
      cadastro={semNovo ? undefined : (criado, fechar) => (
        <NomeRapidoModal<Marca> titulo="Nova Marca" rotulo="Marca" maxLength={60}
          salvar={n => marcaService.criar({ marca: n, ativo: true }).then(r => r.data)}
          onSalvo={criado} onFechar={fechar} />
      )} />
  );
}

const rotuloUnidade = (u?: UnidadeMedida) => (u ? `${u.unidadeMedida} (${u.sigla})` : '');

export function ConsultaUnidade({ value, onChange, disabled, placeholder, semNovo, semLimpar }: ConsultaProps<UnidadeMedida>) {
  const { lista, incluir } = useRotulos(todasUnidades);
  const escolher = (u: UnidadeMedida) => { incluir(u); onChange(u.id, u); };
  return (
    <CampoConsulta<UnidadeMedida>
      titulo="Buscar Unidade de Medida" valor={rotuloUnidade(lista.find(u => u.id === value))} disabled={disabled} placeholder={placeholder}
      carregar={unidadesAtivas} chave={u => u.id} texto={u => `${u.id} ${u.unidadeMedida} ${u.sigla}`} vazio="Nenhuma unidade de medida ativa cadastrada."
      colunas={[{ titulo: 'ID', render: u => u.id }, { titulo: 'Unidade', render: u => forte(u.unidadeMedida) }, { titulo: 'Sigla', render: u => u.sigla }]}
      onSelecionar={escolher} onLimpar={semLimpar ? undefined : () => onChange(null)}
      rotuloNovo="+ Nova Unidade"
      cadastro={semNovo ? undefined : (criado, fechar) => (
        <CadastroRapidoModal<UnidadeMedida> titulo="Nova Unidade de Medida" onSalvo={criado} onFechar={fechar}
          campos={[
            { chave: 'unidadeMedida', rotulo: 'Unidade de Medida', obrigatorio: 'Informe o nome da unidade.', maxLength: 50, colunas: 8, placeholder: 'Ex.: Mililitro' },
            { chave: 'sigla', rotulo: 'Sigla', obrigatorio: 'Informe a sigla.', maxLength: 10, colunas: 4, maiusculo: true, placeholder: 'Ex.: ML' },
          ]}
          salvar={v => unidadeMedidaService.criar({ unidadeMedida: v.unidadeMedida, sigla: v.sigla, ativo: true }).then(r => r.data)} />
      )} />
  );
}

export function ConsultaNcm({ value, onChange, disabled, placeholder, semNovo, semLimpar }: ConsultaProps<NcmSh>) {
  const { lista, incluir } = useRotulos(todosNcm);
  const escolher = (n: NcmSh) => { incluir(n); onChange(n.id, n); };
  const atual = lista.find(n => n.id === value);
  return (
    <CampoConsulta<NcmSh>
      titulo="Buscar NCM / SH" valor={atual ? `${atual.codigo}${atual.descricao ? ` — ${atual.descricao}` : ''}` : ''} disabled={disabled} placeholder={placeholder}
      carregar={ncmAtivos} chave={n => n.id} texto={n => `${n.codigo} ${n.codigo.replace(/\./g, '')} ${n.descricao ?? ''}`} vazio="Nenhum NCM/SH ativo cadastrado."
      colunas={[
        { titulo: 'Código', render: n => forte(n.codigo) }, { titulo: 'Descrição', render: n => n.descricao || '—' },
        { titulo: 'ICMS %', render: n => num2(n.aliquotaIcms ?? 0) }, { titulo: 'IPI %', render: n => num2(n.aliquotaIpi ?? 0) },
      ]}
      onSelecionar={escolher} onLimpar={semLimpar ? undefined : () => onChange(null)}
      rotuloNovo="+ Novo NCM/SH"
      cadastro={semNovo ? undefined : (criado, fechar) => (
        <CadastroRapidoModal<NcmSh> titulo="Novo NCM / SH" onSalvo={criado} onFechar={fechar} largura={620}
          campos={[
            { chave: 'codigo', rotulo: 'Código NCM/SH', obrigatorio: 'Informe o código NCM/SH.', maxLength: 10, colunas: 4, placeholder: '9999.99.99' },
            { chave: 'descricao', rotulo: 'Descrição', maxLength: 255, colunas: 8 },
            { chave: 'aliquotaIcms', rotulo: 'Alíquota ICMS (%)', tipo: 'decimal', colunas: 6 },
            { chave: 'aliquotaIpi', rotulo: 'Alíquota IPI (%)', tipo: 'decimal', colunas: 6 },
          ]}
          validar={v => (/^\d{4}\.?\d{2}\.?\d{2}$/.test(v.codigo) ? '' : 'Código NCM/SH inválido (formato esperado: 9999.99.99)')}
          salvar={v => ncmShService.criar({
            codigo: v.codigo, descricao: v.descricao || undefined, ativo: true,
            aliquotaIcms: v.aliquotaIcms === '' ? 0 : Number(v.aliquotaIcms), aliquotaIpi: v.aliquotaIpi === '' ? 0 : Number(v.aliquotaIpi),
          }).then(r => r.data)} />
      )} />
  );
}

// ------------------------------------------------------------------ Forma de Pagamento / Classificação / Função

export function ConsultaFormaPagamento({ value, onChange, disabled, placeholder, semNovo, semLimpar }: ConsultaProps<FormaPagamento>) {
  const { lista, incluir } = useRotulos(todasFormas);
  const escolher = (f: FormaPagamento) => { incluir(f); onChange(f.id, f); };
  return (
    <CampoConsulta<FormaPagamento>
      titulo="Buscar Forma de Pagamento" valor={lista.find(f => f.id === value)?.formaPagamento ?? ''} disabled={disabled} placeholder={placeholder}
      carregar={formasAtivas} chave={f => f.id} texto={f => `${f.id} ${f.formaPagamento}`} vazio="Nenhuma forma de pagamento ativa cadastrada."
      colunas={[{ titulo: 'ID', render: f => f.id }, { titulo: 'Forma de Pagamento', render: f => forte(f.formaPagamento) }]}
      onSelecionar={escolher} onLimpar={semLimpar ? undefined : () => onChange(null)}
      rotuloNovo="+ Nova Forma"
      cadastro={semNovo ? undefined : (criado, fechar) => (
        <NomeRapidoModal<FormaPagamento> titulo="Nova Forma de Pagamento" rotulo="Forma de Pagamento" maxLength={50}
          salvar={n => formaPagamentoService.criar({ formaPagamento: n, ativo: true }).then(r => r.data)}
          onSalvo={criado} onFechar={fechar} />
      )} />
  );
}

export function ConsultaClassificacao({ value, onChange, disabled, placeholder, semNovo, semLimpar }: ConsultaProps<ClassificacaoConta>) {
  const { lista, incluir } = useRotulos(todasClassificacoes);
  const escolher = (c: ClassificacaoConta) => { incluir(c); onChange(c.id, c); };
  return (
    <CampoConsulta<ClassificacaoConta>
      titulo="Buscar Classificação da Conta" valor={lista.find(c => c.id === value)?.nome ?? ''} disabled={disabled} placeholder={placeholder}
      carregar={classificacoesAtivas} chave={c => c.id} texto={c => `${c.id} ${c.nome}`} vazio="Nenhuma classificação ativa cadastrada."
      colunas={[{ titulo: 'ID', render: c => c.id }, { titulo: 'Classificação', render: c => forte(c.nome) }]}
      onSelecionar={escolher} onLimpar={semLimpar ? undefined : () => onChange(null)}
      rotuloNovo="+ Nova Classificação"
      cadastro={semNovo ? undefined : (criado, fechar) => (
        <NomeRapidoModal<ClassificacaoConta> titulo="Nova Classificação da Conta" rotulo="Classificação" maxLength={60}
          validar={n => (n.length < 3 ? 'Nome da classificação deve ter entre 3 e 60 letras' : '')}
          salvar={n => classificacaoContaService.criar({ nome: n, ativo: true }).then(r => r.data)}
          onSalvo={criado} onFechar={fechar} />
      )} />
  );
}

export function ConsultaFuncao({ value, onChange, disabled, placeholder, semNovo, semLimpar }: ConsultaProps<Funcao>) {
  const { lista, incluir } = useRotulos(todasFuncoes);
  const escolher = (f: Funcao) => { incluir(f); onChange(f.id, f); };
  const atual = lista.find(f => f.id === value);
  return (
    <CampoConsulta<Funcao>
      titulo="Buscar Função" valor={atual ? `${atual.funcao} — salário base ${fmt(atual.salarioBase)}` : ''} disabled={disabled} placeholder={placeholder}
      carregar={funcoesAtivas} chave={f => f.id} texto={f => `${f.id} ${f.funcao}`} vazio="Nenhuma função ativa cadastrada."
      colunas={[{ titulo: 'ID', render: f => f.id }, { titulo: 'Função', render: f => forte(f.funcao) }, { titulo: 'Salário Base', render: f => fmt(f.salarioBase) }]}
      onSelecionar={escolher} onLimpar={semLimpar ? undefined : () => onChange(null)}
      rotuloNovo="+ Nova Função"
      cadastro={semNovo ? undefined : (criado, fechar) => (
        <CadastroRapidoModal<Funcao> titulo="Nova Função" onSalvo={criado} onFechar={fechar}
          campos={[
            { chave: 'funcao', rotulo: 'Função', obrigatorio: 'Informe a função.', maxLength: 60, colunas: 7 },
            { chave: 'salarioBase', rotulo: 'Salário Base (R$)', obrigatorio: 'Informe o salário base.', tipo: 'decimal', colunas: 5 },
          ]}
          validar={v => (v.funcao.length < 2 ? 'Função deve ter entre 2 e 60 caracteres' : '')}
          salvar={v => funcaoService.criar({ funcao: v.funcao, salarioBase: Number(v.salarioBase), ativo: true }).then(r => r.data)} />
      )} />
  );
}

// ------------------------------------------------------------------ País / Estado / Cidade

export function ConsultaPais({ value, onChange, disabled, placeholder, semNovo, semLimpar }: ConsultaProps<Pais>) {
  const { lista, incluir } = useRotulos(todosPaises);
  const escolher = (p: Pais) => { incluir(p); onChange(p.id, p); };
  return (
    <CampoConsulta<Pais>
      titulo="Buscar País" valor={lista.find(p => p.id === value)?.nome ?? ''} disabled={disabled} placeholder={placeholder}
      carregar={paisesAtivos} chave={p => p.id} texto={p => `${p.id} ${p.nome} ${p.sigla} ${p.ddi ?? ''}`} vazio="Nenhum país ativo cadastrado."
      colunas={[{ titulo: 'ID', render: p => p.id }, { titulo: 'País', render: p => forte(p.nome) }, { titulo: 'Sigla', render: p => p.sigla }, { titulo: 'DDI', render: p => p.ddi || '—' }]}
      onSelecionar={escolher} onLimpar={semLimpar ? undefined : () => onChange(null)}
      rotuloNovo="+ Novo País"
      cadastro={semNovo ? undefined : (criado, fechar) => (
        <CadastroRapidoModal<Pais> titulo="Novo País" onSalvo={criado} onFechar={fechar} largura={620}
          campos={[
            { chave: 'nome', rotulo: 'País', obrigatorio: 'Informe o país.', maxLength: 100, colunas: 8 },
            { chave: 'sigla', rotulo: 'Sigla', obrigatorio: 'Informe a sigla.', maxLength: 3, colunas: 4, maiusculo: true, placeholder: 'BR' },
            { chave: 'ddi', rotulo: 'DDI', maxLength: 6, colunas: 4, placeholder: '+55' },
            { chave: 'nacionalidade', rotulo: 'Nacionalidade', maxLength: 100, colunas: 4 },
            { chave: 'moeda', rotulo: 'Moeda', maxLength: 50, colunas: 4, placeholder: 'BRL' },
          ]}
          validar={v => (v.sigla.length < 2 ? 'Sigla deve ter 2 ou 3 letras' : v.ddi && !/^[+]?[0-9]{1,4}$/.test(v.ddi) ? 'DDI inválido (ex.: +55)' : '')}
          salvar={v => paisService.salvar({
            nome: v.nome, sigla: v.sigla, ddi: v.ddi || undefined, nacionalidade: v.nacionalidade || undefined, moeda: v.moeda || undefined, ativo: true,
          }).then(r => r.data)} />
      )} />
  );
}

const rotuloEstado = (e?: Estado) => (e ? `${e.nome} - ${e.uf}` : '');

export function ConsultaEstado({ value, onChange, disabled, placeholder, semNovo, semLimpar }: ConsultaProps<Estado>) {
  const { lista, incluir } = useRotulos(todosEstados);
  const escolher = (e: Estado) => { incluir(e); onChange(e.id, e); };
  return (
    <CampoConsulta<Estado>
      titulo="Buscar Estado" valor={rotuloEstado(lista.find(e => e.id === value))} disabled={disabled} placeholder={placeholder}
      carregar={estadosAtivos} chave={e => e.id} texto={e => `${e.id} ${e.nome} ${e.uf} ${e.paisNome ?? ''}`} vazio="Nenhum estado ativo cadastrado."
      colunas={[{ titulo: 'ID', render: e => e.id }, { titulo: 'Estado', render: e => forte(e.nome) }, { titulo: 'UF', render: e => e.uf }, { titulo: 'País', render: e => e.paisNome || '—' }]}
      onSelecionar={escolher} onLimpar={semLimpar ? undefined : () => onChange(null)}
      rotuloNovo="+ Novo Estado"
      cadastro={semNovo ? undefined : (criado, fechar) => (
        <CadastroRapidoModal<Estado> titulo="Novo Estado" onSalvo={criado} onFechar={fechar}
          campos={[
            { chave: 'nome', rotulo: 'Estado', obrigatorio: 'Informe o estado.', maxLength: 100, colunas: 9 },
            { chave: 'uf', rotulo: 'UF', obrigatorio: 'Informe a UF.', maxLength: 2, colunas: 3, maiusculo: true, placeholder: 'PR' },
          ]}
          extra={(v, mudar) => (
            <div>
              <label style={labelStyle}>País *</label>
              <ConsultaPais value={v.paisId ? Number(v.paisId) : null} onChange={id => mudar({ paisId: id ? String(id) : '' })} />
            </div>
          )}
          validar={v => (v.uf.length !== 2 ? 'UF deve ter exatamente 2 letras' : !v.paisId ? 'Selecione o país.' : '')}
          salvar={v => estadoService.salvar({ nome: v.nome, uf: v.uf, paisId: Number(v.paisId), ativo: true }).then(r => r.data)} />
      )} />
  );
}

const rotuloCidade = (c?: Cidade) => (c ? (c.estadoUf ? `${c.nome} - ${c.estadoUf}` : c.nome) : '');

export function ConsultaCidade({ value, onChange, disabled, placeholder, semNovo, semLimpar }: ConsultaProps<Cidade>) {
  const { lista, incluir } = useRotulos(todasCidades);
  const escolher = (c: Cidade) => { incluir(c); onChange(c.id, c); };
  return (
    <CampoConsulta<Cidade>
      titulo="Buscar Cidade" valor={rotuloCidade(lista.find(c => c.id === value))} disabled={disabled} placeholder={placeholder}
      carregar={cidadesAtivas} chave={c => c.id} texto={c => `${c.id} ${c.nome} ${c.estadoUf ?? ''} ${c.estadoNome ?? ''} ${c.ddd ?? ''}`}
      vazio="Nenhuma cidade ativa cadastrada."
      colunas={[
        { titulo: 'ID', render: c => c.id }, { titulo: 'Cidade', render: c => forte(c.nome) }, { titulo: 'DDD', render: c => c.ddd || '—' },
        { titulo: 'UF', render: c => c.estadoUf || '—' }, { titulo: 'Estado', render: c => c.estadoNome || '—' },
      ]}
      onSelecionar={escolher} onLimpar={semLimpar ? undefined : () => onChange(null)}
      rotuloNovo="+ Nova Cidade"
      cadastro={semNovo ? undefined : (criado, fechar) => (
        <CadastroRapidoModal<Cidade> titulo="Nova Cidade" onSalvo={criado} onFechar={fechar}
          campos={[
            { chave: 'nome', rotulo: 'Cidade', obrigatorio: 'Informe a cidade.', maxLength: 100, colunas: 9 },
            { chave: 'ddd', rotulo: 'DDD', maxLength: 3, colunas: 3, placeholder: '45' },
          ]}
          extra={(v, mudar) => (
            <div>
              <label style={labelStyle}>Estado *</label>
              <ConsultaEstado value={v.estadoId ? Number(v.estadoId) : null} onChange={id => mudar({ estadoId: id ? String(id) : '' })} />
            </div>
          )}
          validar={v => (v.ddd && !/^[0-9]{2,3}$/.test(v.ddd) ? 'DDD inválido (2 ou 3 números, ex.: 45)' : !v.estadoId ? 'Selecione o estado.' : '')}
          salvar={v => cidadeService.salvar({ nome: v.nome, ddd: v.ddd || undefined, estadoId: Number(v.estadoId), ativo: true }).then(r => r.data)} />
      )} />
  );
}

// ------------------------------------------------------------------ Produto / Serviço

interface ConsultaProdutoProps extends ConsultaProps<Produto> {
  mostrarEstoque?: boolean;
}

export function ConsultaProduto({ value, onChange, disabled, placeholder, semNovo, semLimpar, mostrarEstoque = true }: ConsultaProdutoProps) {
  const { lista, incluir } = useRotulos(todosProdutos);
  const escolher = (p: Produto) => { incluir(p); onChange(p.id!, p); };
  return (
    <CampoConsulta<Produto>
      titulo="Buscar Produto" valor={lista.find(p => p.id === value)?.nome ?? ''} disabled={disabled} placeholder={placeholder}
      carregar={produtosAtivos} chave={p => p.id!} vazio="Nenhum produto ativo cadastrado."
      texto={p => `${p.id} ${p.nome} ${p.marca?.marca ?? ''} ${p.categoria?.nome ?? ''} ${p.ncmSh?.codigo ?? ''}`}
      colunas={[
        { titulo: 'ID', render: p => p.id },
        { titulo: 'Produto', render: p => forte(p.nome) },
        { titulo: 'Marca', render: p => p.marca?.marca || '—' },
        { titulo: 'Categoria', render: p => p.categoria?.nome || '—' },
        { titulo: 'UN', render: p => p.unidadeMedida?.sigla || '—' },
        ...(mostrarEstoque ? [{ titulo: 'Estoque', render: (p: Produto) => p.quantidade ?? 0 }] : []),
        { titulo: 'Custo', render: p => fmt(p.precoCusto ?? 0) },
        { titulo: 'Venda', render: p => fmt(p.precoVenda ?? 0) },
      ]}
      onSelecionar={escolher} onLimpar={semLimpar ? undefined : () => onChange(null)}
      rotuloNovo="+ Novo Produto"
      cadastro={semNovo ? undefined : (criado, fechar) => <NovoProdutoModal onSalvo={criado} onFechar={fechar} />} />
  );
}

export function ConsultaServico({ value, onChange, disabled, placeholder, semNovo, semLimpar }: ConsultaProps<Servico>) {
  const { lista, incluir } = useRotulos(todosServicos);
  const escolher = (s: Servico) => { incluir(s); onChange(s.id!, s); };
  return (
    <CampoConsulta<Servico>
      titulo="Buscar Serviço" valor={lista.find(s => s.id === value)?.nome ?? ''} disabled={disabled} placeholder={placeholder}
      carregar={servicosAtivos} chave={s => s.id!} texto={s => `${s.id} ${s.nome} ${s.descricao ?? ''}`} vazio="Nenhum serviço ativo cadastrado."
      colunas={[
        { titulo: 'ID', render: s => s.id }, { titulo: 'Serviço', render: s => forte(s.nome) },
        { titulo: 'Duração', render: s => `${s.duracaoMin} min` }, { titulo: 'Preço', render: s => fmt(s.preco) },
      ]}
      onSelecionar={escolher} onLimpar={semLimpar ? undefined : () => onChange(null)}
      rotuloNovo="+ Novo Serviço"
      cadastro={semNovo ? undefined : (criado, fechar) => (
        <ModalCadastro aberto largura={760} onFechar={fechar}>
          <ServicoForm embutido onCancelar={fechar} onSalvo={criado} />
        </ModalCadastro>
      )} />
  );
}

// ------------------------------------------------------------------ cadastro rápido de Produto (usado na consulta de produto)

const g12: CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 16, marginBottom: 16 };
const tituloModal: CSSProperties = { fontFamily: 'Playfair Display, serif', fontSize: 20, color: '#3D2B1F', margin: '0 0 20px' };

export function NovoProdutoModal({ onSalvo, onFechar }: { onSalvo: (p: Produto) => void; onFechar: () => void }) {
  const { sair, monitorar } = useAlteracoesPendentes(); // "Descartar alterações?" ao sair com algo alterado
  const [form, setForm] = useState({
    nome: '', categoriaId: null as number | null, marcaId: null as number | null, unidadeMedidaId: null as number | null,
    ncmShId: null as number | null, precoVenda: '', precoCusto: '',
  });
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  const set = (mudanca: Partial<typeof form>) => { setForm(prev => ({ ...prev, ...mudanca })); setErro(''); };

  const salvar = async () => {
    if (!form.nome.trim()) { setErro('Nome do produto é obrigatório.'); return; }
    if (!form.categoriaId) { setErro('Categoria é obrigatória.'); return; }
    if (!form.marcaId) { setErro('Marca é obrigatória.'); return; }
    if (form.precoVenda === '' || !(Number(form.precoVenda) > 0)) { setErro('Valor de venda é obrigatório.'); return; }
    setSalvando(true);
    try {
      const r = await produtoService.salvar({
        nome: form.nome.trim(), precoVenda: Number(form.precoVenda), quantidade: 0, ativo: true,
        categoriaId: form.categoriaId, marcaId: form.marcaId, unidadeMedidaId: form.unidadeMedidaId, ncmShId: form.ncmShId,
        precoCusto: form.precoCusto === '' ? undefined : Number(form.precoCusto),
        desconto: 0, pesoBruto: 0, pesoLiquido: 0, quantidadeMinima: 0,
      });
      onSalvo(r.data);
    } catch (e) {
      setErro(mensagemDeErro(e, 'Erro ao salvar produto.'));
      setSalvando(false);
    }
  };

  return (
    <ModalCadastro aberto largura={820} onFechar={onFechar}>
      <div {...monitorar} style={{ padding: 28 }}>
        <h3 style={tituloModal}>Novo Produto</h3>
        {erro && <p style={erroBanner}>{erro}</p>}
        <div style={g12}>
          <div style={{ gridColumn: 'span 12' }}>
            <label style={labelStyle}>Produto *</label>
            <input style={inputStyle} maxLength={100} autoFocus placeholder="Nome do produto..." value={form.nome} onChange={e => set({ nome: e.target.value })} />
          </div>
        </div>
        <div style={g12}>
          <div style={{ gridColumn: 'span 6' }}>
            <label style={labelStyle}>Categoria *</label>
            <ConsultaCategoria value={form.categoriaId} onChange={id => set({ categoriaId: id })} />
          </div>
          <div style={{ gridColumn: 'span 6' }}>
            <label style={labelStyle}>Marca *</label>
            <ConsultaMarca value={form.marcaId} onChange={id => set({ marcaId: id })} />
          </div>
        </div>
        <div style={g12}>
          <div style={{ gridColumn: 'span 6' }}>
            <label style={labelStyle}>Unidade de Medida</label>
            <ConsultaUnidade value={form.unidadeMedidaId} onChange={id => set({ unidadeMedidaId: id })} />
          </div>
          <div style={{ gridColumn: 'span 6' }}>
            <label style={labelStyle}>NCM / SH</label>
            <ConsultaNcm value={form.ncmShId} onChange={id => set({ ncmShId: id })} />
          </div>
        </div>
        <div style={g12}>
          <div style={{ gridColumn: 'span 6' }}>
            <label style={labelStyle}>Valor de Venda (R$) *</label>
            <CampoDecimal style={{ ...inputStyle, textAlign: 'right' }} value={form.precoVenda} onChange={e => set({ precoVenda: e.target.value })} />
          </div>
          <div style={{ gridColumn: 'span 6' }}>
            <label style={labelStyle}>Preço de Custo (R$)</label>
            <CampoDecimal style={{ ...inputStyle, textAlign: 'right' }} value={form.precoCusto} onChange={e => set({ precoCusto: e.target.value })} />
          </div>
        </div>
        <p style={{ fontSize: 11, color: '#8B6E63', margin: '0 0 16px' }}>O produto nasce ativo e com estoque zero; pesos e estoque mínimo podem ser completados depois em Produtos.</p>
        <div style={{ display: 'flex', gap: 12 }}>
          <button type="button" onClick={salvar} disabled={salvando} style={{ ...btnPrimary, opacity: salvando ? 0.6 : 1 }}>
            {salvando ? 'Salvando...' : 'Salvar Produto'}
          </button>
          <button type="button" onClick={() => sair(onFechar)} style={btnCancel}>Cancelar</button>
        </div>
      </div>
    </ModalCadastro>
  );
}
