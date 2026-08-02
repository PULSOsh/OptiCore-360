export const SYSTEM_PERMISSIONS = [
  { code: 'tenant.manage', description: 'Gerenciar dados da empresa e assinatura' },
  { code: 'unit.manage', description: 'Criar e editar unidades (matriz, filiais, franquias)' },
  { code: 'user.manage', description: 'Convidar, editar e desativar usuários' },
  { code: 'role.manage', description: 'Gerenciar papéis e permissões' },
  { code: 'audit.view', description: 'Consultar trilha de auditoria' },
  { code: 'customer.manage', description: 'Cadastrar e editar clientes e dependentes' },
  { code: 'customer.view', description: 'Consultar clientes e dependentes' },
  { code: 'prescription.manage', description: 'Cadastrar e editar receitas ópticas' },
  { code: 'prescription.view', description: 'Consultar receitas ópticas' },
  { code: 'measurement.manage', description: 'Cadastrar e editar medidas de centragem' },
  { code: 'measurement.view', description: 'Consultar medidas de centragem' },
  { code: 'frame.manage', description: 'Cadastrar e editar armações do catálogo' },
  { code: 'frame.view', description: 'Consultar armações do catálogo' },
  { code: 'lens.manage', description: 'Cadastrar e editar lentes do catálogo' },
  { code: 'lens.view', description: 'Consultar lentes do catálogo' },
  { code: 'budget.manage', description: 'Criar e editar orçamentos' },
  { code: 'budget.view', description: 'Consultar orçamentos' },
  { code: 'budget.approve', description: 'Aprovar ou recusar orçamentos' },
  { code: 'sale.manage', description: 'Registrar vendas e pagamentos' },
  { code: 'sale.view', description: 'Consultar vendas' },
  { code: 'sale.cancel', description: 'Cancelar vendas' },
  { code: 'lead.manage', description: 'Cadastrar e mover leads no funil comercial' },
  { code: 'lead.view', description: 'Consultar leads do funil comercial' },
  { code: 'stock.manage', description: 'Registrar entradas, saídas e ajustes de estoque' },
  { code: 'stock.view', description: 'Consultar estoque de lentes' },
] as const;

const ATENDIMENTO_PERMISSIONS = [
  'customer.manage',
  'customer.view',
  'prescription.manage',
  'prescription.view',
  'measurement.manage',
  'measurement.view',
  'frame.view',
  'lens.view',
  'budget.manage',
  'budget.view',
  'sale.manage',
  'sale.view',
  'lead.manage',
  'lead.view',
  'stock.view',
];

const CATALOGO_PERMISSIONS = ['frame.manage', 'lens.manage', 'stock.manage'];

export const SYSTEM_ROLES = [
  {
    name: 'Proprietário',
    description: 'Acesso total à empresa e todas as unidades',
    isSystem: true,
    permissions: SYSTEM_PERMISSIONS.map((p) => p.code),
  },
  {
    name: 'Gerente',
    description: 'Gestão operacional da unidade',
    isSystem: true,
    permissions: [
      'audit.view',
      'budget.approve',
      'sale.cancel',
      ...ATENDIMENTO_PERMISSIONS,
      ...CATALOGO_PERMISSIONS,
    ],
  },
  {
    name: 'Vendedor',
    description: 'Atendimento e vendas',
    isSystem: true,
    permissions: [...ATENDIMENTO_PERMISSIONS],
  },
] as const;
