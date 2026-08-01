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
] as const;

const ATENDIMENTO_PERMISSIONS = ['customer.manage', 'customer.view', 'prescription.manage', 'prescription.view'];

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
    permissions: ['audit.view', ...ATENDIMENTO_PERMISSIONS],
  },
  {
    name: 'Vendedor',
    description: 'Atendimento e vendas',
    isSystem: true,
    permissions: [...ATENDIMENTO_PERMISSIONS],
  },
] as const;
