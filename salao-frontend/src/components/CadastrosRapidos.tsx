import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import ModalCadastro from './ModalCadastro';
import CampoDecimal from './CampoDecimal';
import { mensagemDeErro } from '../services/notaEntradaService';
import { useAlteracoesPendentes } from '../utils/alteracoesPendentes';
import { inputStyle, labelStyle, erroBanner, btnPrimary, btnCancel } from '../styles/theme';

// Cadastros rápidos (como no projeto de referência): cadastra sem sair da tela em que se está e já seleciona

const titulo: CSSProperties = { fontFamily: 'Playfair Display, serif', fontSize: 20, color: '#3D2B1F', margin: '0 0 20px' };

// Botão "+ Novo" ao lado de um campo
export function BotaoNovo({ rotulo = '+ Novo', title, onClick }: { rotulo?: string; title: string; onClick: () => void }) {
  return (
    <button type="button" title={title} onClick={onClick}
      style={{ backgroundColor: '#C97B6B', color: 'white', border: 'none', borderRadius: 8, padding: '0 12px', cursor: 'pointer', fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap' }}>
      {rotulo}
    </button>
  );
}

export interface CampoRapido {
  chave: string;
  rotulo: string;
  obrigatorio?: string;     // mensagem quando vazio ("Informe a marca."); sem ela o campo é opcional
  maxLength?: number;
  tipo?: 'texto' | 'decimal';
  maiusculo?: boolean;      // UF, sigla
  colunas?: number;         // largura no grid de 12 colunas (padrão 12)
  placeholder?: string;
}

export type Valores = Record<string, string>;

interface CadastroRapidoProps<T> {
  titulo: string;
  campos: CampoRapido[];
  largura?: number;
  // campos que não são texto (ex.: o país do estado, escolhido por consulta)
  extra?: (valores: Valores, mudar: (m: Valores) => void) => ReactNode;
  validar?: (valores: Valores) => string;
  salvar: (valores: Valores) => Promise<T>;
  onSalvo: (criado: T) => void;
  onFechar: () => void;
}

export function CadastroRapidoModal<T>({ titulo: t, campos, largura = 560, extra, validar, salvar, onSalvo, onFechar }: CadastroRapidoProps<T>) {
  const { sair, monitorar } = useAlteracoesPendentes(); // "Descartar alterações?" ao sair com algo alterado
  const [valores, setValores] = useState<Valores>(() => Object.fromEntries(campos.map(c => [c.chave, ''])));
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  const mudar = (m: Valores) => { setValores(prev => ({ ...prev, ...m })); setErro(''); };

  const confirmar = async () => {
    const limpos = Object.fromEntries(Object.entries(valores).map(([k, v]) => [k, (v ?? '').trim()]));
    const vazio = campos.find(c => c.obrigatorio && !limpos[c.chave]);
    const problema = vazio ? vazio.obrigatorio! : validar?.(limpos) ?? '';
    if (problema) { setErro(problema); return; }
    setSalvando(true);
    try {
      onSalvo(await salvar(limpos));
    } catch (e) {
      setErro(mensagemDeErro(e, 'Erro ao salvar.'));
      setSalvando(false);
    }
  };

  return (
    <ModalCadastro aberto largura={largura} onFechar={onFechar}>
      <div {...monitorar} style={{ padding: 28 }}>
        <h3 style={titulo}>{t}</h3>
        {erro && <p style={erroBanner}>{erro}</p>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 16 }}>
          {campos.map((c, i) => (
            <div key={c.chave} style={{ gridColumn: `span ${c.colunas ?? 12}` }}>
              <label style={labelStyle}>{c.rotulo}{c.obrigatorio ? ' *' : ''}</label>
              {c.tipo === 'decimal'
                ? <CampoDecimal style={inputStyle} value={valores[c.chave]} placeholder={c.placeholder}
                    onChange={e => mudar({ [c.chave]: e.target.value })} />
                : <input style={inputStyle} maxLength={c.maxLength} placeholder={c.placeholder} autoFocus={i === 0}
                    value={valores[c.chave]}
                    onChange={e => mudar({ [c.chave]: c.maiusculo ? e.target.value.toUpperCase() : e.target.value })}
                    onKeyDown={e => { if (e.key === 'Enter') confirmar(); }} />}
            </div>
          ))}
        </div>
        {extra && <div style={{ marginTop: 16 }}>{extra(valores, mudar)}</div>}
        <div style={{ display: 'flex', gap: 12, marginTop: 20 }}>
          <button type="button" onClick={confirmar} disabled={salvando} style={{ ...btnPrimary, opacity: salvando ? 0.6 : 1 }}>
            {salvando ? 'Salvando...' : 'Salvar'}
          </button>
          <button type="button" onClick={() => sair(onFechar)} style={btnCancel}>Cancelar</button>
        </div>
      </div>
    </ModalCadastro>
  );
}

// Cadastro de um campo só (Marca, Categoria, Forma de Pagamento...)
export function NomeRapidoModal<T>({ titulo: t, rotulo, maxLength = 60, validar, salvar, onSalvo, onFechar }: {
  titulo: string; rotulo: string; maxLength?: number;
  validar?: (nome: string) => string;
  salvar: (nome: string) => Promise<T>;
  onSalvo: (criado: T) => void;
  onFechar: () => void;
}) {
  return (
    <CadastroRapidoModal<T> titulo={t} largura={480} onFechar={onFechar} onSalvo={onSalvo}
      // marca, categoria, forma de pagamento, classificação: todas no feminino ("Informe a marca.")
      campos={[{ chave: 'nome', rotulo, maxLength, obrigatorio: `Informe a ${rotulo.toLowerCase()}.` }]}
      validar={v => validar?.(v.nome) ?? ''}
      salvar={v => salvar(v.nome)} />
  );
}
