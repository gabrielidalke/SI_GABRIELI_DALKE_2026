import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { podeSairDaTela } from '../utils/alteracoesPendentes';
import {
  Calendar, Users, UserCheck, Briefcase, Scissors, Package, Tag, Truck, Ruler, Boxes,
  CreditCard, MapPin, ChevronDown, ChevronUp,
  ArrowDownCircle, ArrowUpCircle, FileText, History,
} from 'lucide-react';

const financeiroRotas = ['/formas-pagamento', '/condicoes-pagamento', '/contas-pagar', '/contas-pagar-avulsa', '/contas-receber'];
const localizacaoRotas = ['/paises', '/estados', '/cidades'];
const fiscalRotas = ['/pedidos-compra', '/notas-entrada', '/notas-saida', '/notas-servico', '/ncm-sh', '/classificacoes-conta'];

export default function Sidebar() {
  const navegar = useNavigate();
  const navigate = (path: string) => { if (podeSairDaTela()) navegar(path); };
  const location = useLocation();

  const [financeiroAberto, setFinanceiroAberto] = useState(() =>
    financeiroRotas.some(p => location.pathname.startsWith(p))
  );
  const [localizacaoAberto, setLocalizacaoAberto] = useState(() =>
    localizacaoRotas.some(p => location.pathname.startsWith(p))
  );
  const [fiscalAberto, setFiscalAberto] = useState(() =>
    fiscalRotas.some(p => location.pathname.startsWith(p))
  );

  // /contas-pagar não pode ficar marcado em /contas-pagar-avulsa
  const ativo = (path: string) => location.pathname === path || location.pathname.startsWith(path + '/');

  const mainItems = [
    { label: 'Agendamentos', path: '/agendamentos', icon: <Calendar size={16} /> },
    { label: 'Clientes',     path: '/clientes',     icon: <Users size={16} /> },
    { label: 'Funcionários', path: '/funcionarios', icon: <UserCheck size={16} /> },
    { label: 'Funções',      path: '/funcoes',      icon: <Briefcase size={16} /> },
    { label: 'Serviços',     path: '/servicos',     icon: <Scissors size={16} /> },
    { label: 'Produtos',          path: '/produtos',         icon: <Package size={16} /> },
    { label: 'Estoque',           path: '/estoque',          icon: <Boxes size={16} /> },
    { label: 'Categorias',        path: '/categorias',       icon: <Tag size={16} /> },
    { label: 'Marcas',            path: '/marcas',           icon: <Tag size={16} /> },
    { label: 'Unidades de Medida', path: '/unidades-medida', icon: <Ruler size={16} /> },
    { label: 'Fornecedores',      path: '/fornecedores',     icon: <Truck size={16} /> },
    { label: 'Transportadoras',   path: '/transportadoras',  icon: <Truck size={16} /> },
  ];

  return (
    <aside style={{
      position: 'fixed',
      left: 0,
      top: 0,
      height: '100vh',
      width: 220,
      backgroundColor: '#FFFFFF',
      borderRight: '1px solid #F0E6DC',
      display: 'flex',
      flexDirection: 'column',
      zIndex: 100,
      overflowY: 'auto',
    }}>
      {/* Logo */}
      <div style={{ padding: '24px 20px 18px', borderBottom: '1px solid #F0E6DC' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 5 }}>
          <span style={{ fontFamily: 'Playfair Display, serif', fontSize: 20, color: '#C97B6B', fontStyle: 'italic' }}>✦ Salão</span>
          <span style={{ fontFamily: 'Playfair Display, serif', fontSize: 20, color: '#3D2B1F' }}>Bella</span>
        </div>
        <p style={{ fontSize: 11, color: '#8B6E63', marginTop: 3, letterSpacing: 0.5 }}>Sistema de Gestão</p>
      </div>

      {/* Nav */}
      <nav style={{ padding: '12px 8px', flex: 1 }}>
        {mainItems.map(item => (
          <button
            key={item.path}
            onClick={() => navigate(item.path)}
            className={`sidebar-item${ativo(item.path) ? ' active' : ''}`}
          >
            <span className="item-icon">{item.icon}</span>
            {item.label}
          </button>
        ))}

        <div style={{ height: 1, backgroundColor: '#F0E6DC', margin: '10px 8px' }} />

        {/* Financeiro */}
        <button
          onClick={() => setFinanceiroAberto(v => !v)}
          className="sidebar-group"
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="item-icon"><CreditCard size={16} /></span>
            Financeiro
          </div>
          <span className="item-icon">
            {financeiroAberto ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </span>
        </button>
        {financeiroAberto && (
          <div>
            {[
              { label: 'Formas de Pgto',    path: '/formas-pagamento',    icon: null },
              { label: 'Condições de Pgto', path: '/condicoes-pagamento', icon: null },
              { label: 'Contas a Pagar',    path: '/contas-pagar',        icon: <ArrowDownCircle size={13} /> },
              { label: 'Contas a Pagar Avulsa', path: '/contas-pagar-avulsa', icon: <ArrowDownCircle size={13} /> },
              { label: 'Contas a Receber',  path: '/contas-receber',      icon: <ArrowUpCircle size={13} /> },
            ].map(item => (
              <button
                key={item.path}
                onClick={() => navigate(item.path)}
                className={`sidebar-sub${ativo(item.path) ? ' active' : ''}`}
              >
                {item.icon && <span style={{ display: 'inline-flex', alignItems: 'center', marginRight: 5 }}>{item.icon}</span>}
                {item.label}
              </button>
            ))}
          </div>
        )}

        <div style={{ height: 1, backgroundColor: '#F0E6DC', margin: '10px 8px' }} />

        {/* Localização */}
        <button
          onClick={() => setLocalizacaoAberto(v => !v)}
          className="sidebar-group"
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="item-icon"><MapPin size={16} /></span>
            Localização
          </div>
          <span className="item-icon">
            {localizacaoAberto ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </span>
        </button>
        {localizacaoAberto && (
          <div>
            {[
              { label: 'Países',  path: '/paises' },
              { label: 'Estados', path: '/estados' },
              { label: 'Cidades', path: '/cidades' },
            ].map(item => (
              <button
                key={item.path}
                onClick={() => navigate(item.path)}
                className={`sidebar-sub${ativo(item.path) ? ' active' : ''}`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}

        <div style={{ height: 1, backgroundColor: '#F0E6DC', margin: '10px 8px' }} />

        {/* Fiscal */}
        <button
          onClick={() => setFiscalAberto(v => !v)}
          className="sidebar-group"
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="item-icon"><FileText size={16} /></span>
            Fiscal
          </div>
          <span className="item-icon">
            {fiscalAberto ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </span>
        </button>
        {fiscalAberto && (
          <div>
            {[
              { label: 'Notas de Entrada',         path: '/notas-entrada' },
              { label: 'Notas de Saída',           path: '/notas-saida' },
              { label: 'Notas de Serviço',         path: '/notas-servico' },
              { label: 'NCM / SH',                 path: '/ncm-sh' },
              { label: 'Classificações de Conta',  path: '/classificacoes-conta' },
            ].map(item => (
              <button
                key={item.path}
                onClick={() => navigate(item.path)}
                className={`sidebar-sub${ativo(item.path) ? ' active' : ''}`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}

        <div style={{ height: 1, backgroundColor: '#F0E6DC', margin: '10px 8px' }} />
        <button
          onClick={() => navigate('/registros')}
          className={`sidebar-item${ativo('/registros') ? ' active' : ''}`}
        >
          <span className="item-icon"><History size={16} /></span>
          Registros
        </button>
      </nav>
    </aside>
  );
}
