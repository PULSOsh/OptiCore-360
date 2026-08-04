import type { OptiCoreIconName } from './brand/icon-names';

export interface NavItem {
  label: string;
  href: string;
}

export interface NavSection {
  section: string;
  icon: OptiCoreIconName;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    section: 'Gestão',
    icon: 'dashboard',
    items: [{ label: 'Dashboard', href: '/dashboard' }],
  },
  {
    section: 'Clientes',
    icon: 'customers',
    items: [{ label: 'Clientes', href: '/dashboard/clientes' }],
  },
  {
    section: 'Comercial',
    icon: 'crm',
    items: [{ label: 'Funil', href: '/dashboard/crm' }],
  },
  {
    section: 'Óptico',
    icon: 'frames-optical',
    items: [
      { label: 'Armações', href: '/dashboard/armacoes' },
      { label: 'Lentes', href: '/dashboard/lentes' },
    ],
  },
  {
    section: 'Operação',
    icon: 'repair',
    items: [
      { label: 'Montagem', href: '/dashboard/os' },
      { label: 'Conserto', href: '/dashboard/conserto' },
      { label: 'Tarefas', href: '/dashboard/tarefas' },
    ],
  },
  {
    section: 'Estoque',
    icon: 'inventory',
    items: [
      { label: 'Compras', href: '/dashboard/compras' },
      { label: 'Transferências', href: '/dashboard/transferencias' },
      { label: 'Inventário', href: '/dashboard/inventario' },
      { label: 'Etiquetas', href: '/dashboard/etiquetas' },
    ],
  },
  {
    section: 'Crescimento',
    icon: 'marketing',
    items: [{ label: 'Marketing', href: '/dashboard/marketing' }],
  },
  {
    section: 'Gestão financeira',
    icon: 'finance',
    items: [
      { label: 'Financeiro', href: '/dashboard/financeiro' },
      { label: 'Caixa', href: '/dashboard/caixa' },
      { label: 'Crediário', href: '/dashboard/crediario' },
      { label: 'Metas', href: '/dashboard/metas' },
      { label: 'Comissões', href: '/dashboard/comissoes' },
    ],
  },
  {
    section: 'Configurações',
    icon: 'settings',
    items: [
      { label: 'Unidades', href: '/dashboard/unidades' },
      { label: 'PDV externo (dispositivos)', href: '/dashboard/dispositivos' },
      { label: 'Plano e assinatura', href: '/dashboard/plano' },
    ],
  },
];
