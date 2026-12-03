import type { OptiCoreIconName } from './brand/icon-names';

export interface NavItem {
  label: string;
  href: string;
  /** Código de permissão exigido para ver este item. Sem permissão = item escondido do menu. */
  permission?: string;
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
    items: [{ label: 'Clientes', href: '/dashboard/clientes', permission: 'customer.view' }],
  },
  {
    section: 'Comercial',
    icon: 'crm',
    items: [{ label: 'Funil', href: '/dashboard/crm', permission: 'lead.view' }],
  },
  {
    section: 'Óptico',
    icon: 'frames-optical',
    items: [
      { label: 'Armações', href: '/dashboard/armacoes', permission: 'frame.view' },
      { label: 'Lentes', href: '/dashboard/lentes', permission: 'lens.view' },
    ],
  },
  {
    section: 'Operação',
    icon: 'repair',
    items: [
      { label: 'Montagem', href: '/dashboard/os', permission: 'serviceorder.view' },
      { label: 'Conserto', href: '/dashboard/conserto', permission: 'serviceorder.view' },
      { label: 'Tarefas', href: '/dashboard/tarefas', permission: 'task.view' },
    ],
  },
  {
    section: 'Estoque',
    icon: 'inventory',
    items: [
      { label: 'Compras', href: '/dashboard/compras', permission: 'purchase.view' },
      { label: 'Transferências', href: '/dashboard/transferencias', permission: 'frame.view' },
      { label: 'Inventário', href: '/dashboard/inventario', permission: 'inventory.manage' },
      { label: 'Etiquetas', href: '/dashboard/etiquetas', permission: 'frame.view' },
    ],
  },
  {
    section: 'Crescimento',
    icon: 'marketing',
    items: [{ label: 'Marketing', href: '/dashboard/marketing', permission: 'marketing.view' }],
  },
  {
    section: 'Gestão financeira',
    icon: 'finance',
    items: [
      { label: 'Financeiro', href: '/dashboard/financeiro', permission: 'financial.view' },
      { label: 'Caixa', href: '/dashboard/caixa', permission: 'cash.view' },
      { label: 'Crediário', href: '/dashboard/crediario', permission: 'financial.view' },
      { label: 'Metas', href: '/dashboard/metas', permission: 'goal.view' },
      { label: 'Comissões', href: '/dashboard/comissoes', permission: 'commission.view' },
    ],
  },
  {
    section: 'Business Intelligence',
    icon: 'chart',
    items: [{ label: 'BI da empresa', href: '/dashboard/bi', permission: 'bi.view' }],
  },
  {
    section: 'Configurações',
    icon: 'settings',
    items: [
      { label: 'Equipe', href: '/dashboard/equipe', permission: 'user.manage' },
      { label: 'Unidades', href: '/dashboard/unidades', permission: 'unit.manage' },
      { label: 'PDV externo (dispositivos)', href: '/dashboard/dispositivos', permission: 'device.manage' },
      { label: 'Plano e assinatura', href: '/dashboard/plano', permission: 'tenant.manage' },
    ],
  },
];
