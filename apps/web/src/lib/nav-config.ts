export interface NavItem {
  label: string;
  href: string;
}

export interface NavSection {
  section: string;
  icon: string;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    section: 'Gestão',
    icon: '◫',
    items: [{ label: 'Dashboard', href: '/dashboard' }],
  },
  {
    section: 'Clientes',
    icon: '◎',
    items: [{ label: 'Clientes', href: '/dashboard/clientes' }],
  },
  {
    section: 'Comercial',
    icon: '◈',
    items: [{ label: 'Funil', href: '/dashboard/crm' }],
  },
  {
    section: 'Óptico',
    icon: '◉',
    items: [
      { label: 'Armações', href: '/dashboard/armacoes' },
      { label: 'Lentes', href: '/dashboard/lentes' },
    ],
  },
  {
    section: 'Operação',
    icon: '⚒',
    items: [
      { label: 'Conserto de óculos', href: '/dashboard/os' },
      { label: 'Tarefas', href: '/dashboard/tarefas' },
    ],
  },
  {
    section: 'Estoque',
    icon: '▤',
    items: [
      { label: 'Compras', href: '/dashboard/compras' },
      { label: 'Transferências', href: '/dashboard/transferencias' },
    ],
  },
  {
    section: 'Crescimento',
    icon: '★',
    items: [{ label: 'Marketing', href: '/dashboard/marketing' }],
  },
  {
    section: 'Gestão financeira',
    icon: '◆',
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
    icon: '⚙',
    items: [
      { label: 'Unidades', href: '/dashboard/unidades' },
      { label: 'Plano e assinatura', href: '/dashboard/plano' },
    ],
  },
];
