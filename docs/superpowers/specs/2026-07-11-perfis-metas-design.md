# Perfis, permissões, comissões e metas

## Objetivo

Criar administração de equipe com perfis base/personalizados, permissões por módulo, usuários ativos, comissão configurável e metas mensais individuais.

## Perfis e permissões

Perfis base: Administrador (acesso total), Vendedor (operação comercial e próprio desempenho) e Marketing (CRM/campanhas sem financeiro). O administrador pode criar, duplicar e editar perfis; cada perfil guarda permissões `view`, `create`, `edit`, `delete` e `approve` por módulo. Administrador não pode perder a própria administração e o último administrador ativo não pode ser desativado.

## Usuários

`SystemUser` passa a usar perfil por ID, comissão percentual em pontos-base e ativo. Venda passa a referenciar `sellerId`, preservando `sellerName` legado. Criação/edição de usuário e perfil exige permissão administrativa.

## Metas e comissão

`SalesGoal` registra vendedor, mês de referência, valor-meta e data. Uma meta geral mensal pode coexistir com metas individuais. Progresso soma apenas vendas `CONFIRMED`, `IN_PRODUCTION`, `READY` e `DELIVERED`, excluindo canceladas/perdidas. Comissão estimada é vendas elegíveis vezes o percentual fotografado da venda; mudança posterior de comissão não altera vendas anteriores.

## Experiência

Configurações recebe `Equipe e acesso`, com abas Usuários, Perfis e Metas. O painel do vendedor mostra meta, progresso, faltante, vendas e comissão estimada; não mostra números de outros vendedores. O administrador vê ranking e pode editar metas.

## API e aceite

CRUD de usuários/perfis/metas e endpoints de desempenho próprio/equipe. Todas as mutações validam a permissão do usuário autenticado quando a autenticação for conectada; nesta entrega o middleware recebe usuário de desenvolvimento configurável. Build frontend/backend passa; meta/comissão respeitam histórico e vendedor não edita dados restritos.
## Regras completas

Módulos protegidos: `DASHBOARD`, `CRM`, `SALES`, `OS`, `CATALOG`, `INVENTORY`, `CALENDAR`, `TEAM`, `GOALS`. As permissões de rota/API seguem `view` para leitura, `create/edit/delete` para mutações e `approve` para cancelamentos, aprovações de OS e ações comerciais sensíveis. Administrador tem todas; Vendedor tem CRM/SALES/OS/CALENDAR operacionais e `GOALS.view` próprio; Marketing tem CRM/CALENDAR/DASHBOARD e não tem SALES, INVENTORY, TEAM ou GOALS.

`Order` recebe `sellerId` e `commissionRateBasisPoints`. Ao criar/confirmar venda, o serviço resolve vendedor ativo e grava a taxa vigente (por exemplo, 600 = 6%); vendas legadas continuam em leitura com `sellerName`, taxa zero e não entram no cálculo individual até associação manual.

`SalesGoal` usa `sellerId` nulo para meta geral e preenchido para individual, com unicidade `(referenceMonth, sellerId)`. O painel individual exibe a meta própria quando existir; caso contrário mostra a meta geral como referência. Ambas permanecem visíveis ao admin. O período padrão é mês corrente, com navegação mensal.

O middleware de desenvolvimento lê `x-dev-user-id`; sem cabeçalho usa o primeiro administrador ativo. Ele carrega usuário/perfil/permissões e responde `401` se inexistente/inativo ou `403` se não possuir a ação. O frontend de desenvolvimento usa essa seleção apenas até existir autenticação real.

### Matriz de perfis

- **Administrador:** todas as ações em todos os módulos.
- **Vendedor:** `view/create/edit` em CRM, SALES, OS e CALENDAR; `view` em DASHBOARD e GOALS (somente dados próprios); sem `delete` e sem acesso a TEAM, CATALOG ou INVENTORY.
- **Marketing:** `view` em CRM, CALENDAR e DASHBOARD; `create/edit` em CRM e CALENDAR; sem qualquer ação em SALES, OS, INVENTORY, CATALOG, TEAM ou GOALS.

Ações que exigem `approve`: confirmar venda com saldo pendente/crediário, conceder desconto acima do limite de perfil, cancelar venda confirmada, mudar OS de reparo para execução sem orçamento dispensado e excluir registros comerciais. Vendedor pode criar orçamento e venda quitada, mas não essas ações.

### Regras de segurança fechadas

`AccessProfile` possui `discountLimitBasisPoints` (padrão zero); desconto acima dele exige simultaneamente `edit` em SALES e `approve` em SALES. Comissão é fotografada somente na confirmação da venda, sobre `totalCents` após descontos; vendas legadas têm taxa zero até associação manual. `referenceMonth` é sempre o primeiro dia do mês em UTC; meta geral usa `scope: COMPANY`, individual usa `scope: USER`, e a unicidade é `(referenceMonth, scope, sellerId)`.

Administrador é um usuário com `isSystemAdmin`; há ao menos um ativo e essa flag não pode ser removida/desativada do último. Vendedor pode criar/editar somente CRM, vendas, OS e agenda atribuídos a si; pode consultar clientes necessários às próprias vendas. Marketing não acessa valores. Cancelar ou excluir venda exige `delete` e `approve`; confirmar venda a prazo exige `create` e `approve`. Perfis-base não são editáveis, apenas duplicáveis.
