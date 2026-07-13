# Mobile, Equipe, Vendas, Agenda e Login

## Objetivo

Elevar a experiência do OptiCore 360 em celulares, renovar a gestão de equipe e acesso, trocar a edição de descontos para percentual, reorganizar a agenda e introduzir autenticação por e-mail e senha com permissões reais no backend.

## Escopo e ordem

O trabalho será entregue em dois blocos integrados:

1. Base de autenticação, perfis e dados necessários para Equipe e Acesso.
2. Interface mobile-first aplicada ao sistema, com foco em Equipe, Vendas e Agenda.

## Autenticação e autorização

- Tela pública de login por e-mail e senha; usuários autenticados acessam o app e usuários anônimos são redirecionados ao login.
- Senhas são armazenadas somente como hash; a senha inicial do administrador é fornecida fora do código, seed e commits.
- Sessão baseada em cookie `httpOnly`, com logout no menu de perfil e expiração configurável.
- Cookies usam `Secure` em produção, `SameSite=Lax`, `Path=/` e domínio restrito à aplicação. Cada mutação protegida exige token CSRF; sessão é rotacionada no login e redefinição de senha, revogável no servidor e invalidada imediatamente quando o membro é desativado.
- Login tem limite por IP/e-mail, bloqueio progressivo e auditoria de login, logout, redefinição e alteração de papel. A resposta nunca informa se o e-mail existe.
- Senha temporária é gerada com fonte criptográfica, expira, obriga troca no primeiro login e nunca aparece em logs, seed, fixture, respostas de erro ou commits. Política: ao menos 12 caracteres, com maiúscula, minúscula, número e símbolo; redefinição é entregue por fluxo externo seguro nesta versão.
- Criar a conta inicial administrativa para o e-mail indicado pelo solicitante, sem registrar a senha em documentação ou repositório.
- O backend protege rotas e verifica papel, não apenas a interface.

### Papéis exibidos

| Código interno | Rótulo visível | Acesso |
| --- | --- | --- |
| `ADMIN` | Administrador | Operação completa, equipe, perfis, metas e configurações. |
| `CONSULTANT` | Vendedor | CRM, vendas, agenda e desempenho próprio. |
| `MARKETING` | Marketing | CRM, agenda e recursos de campanha. |

Os papéis definem o teto de acesso; o perfil de acesso apenas restringe permissões desse teto, nunca acrescenta capacidade. Apenas administradores podem criar ou alterar perfis.

### Matriz de autorização

| Recurso | Administrador | Vendedor | Marketing |
| --- | --- | --- | --- |
| Usuários, perfis e metas | CRUD total | Sem acesso | Sem acesso |
| CRM | CRUD total | CRUD de clientes e próprios atendimentos | CRM e campanhas, sem vendas |
| Vendas | CRUD total | Criar/editar próprias vendas, respeitando limite de desconto | Sem acesso |
| Agenda e tarefas | Todas | Próprias e atribuídas | Todas as de campanha e próprias |
| Campanhas | CRUD total | Leitura | CRUD total |

As consultas e mutações aplicam o escopo no serviço/repositório, além do middleware de rota.

## Equipe e Acesso

- Substituir a página atual compactada por uma lista mobile-first de membros, mostrando nome, papel, estado, comissão e meta.
- Criar e editar usuário em painel/modal com nome, e-mail, papel, comissão, perfil de acesso, limite de desconto, estado e senha temporária. O limite individual usa pontos-base e é opcional.
- Administrador pode desativar/reativar membros e redefinir senha. Não excluir registros com histórico comercial.
- E-mail normalizado é único. Desativado é um estado reversível: impede login, atribuição futura e novas vendas/agendamentos, mas preserva autoria e histórico existentes. Compromissos futuros atribuídos são sinalizados para reatribuição.
- Separar visualmente membros, perfis de acesso e metas; no celular, cada bloco é uma seção expansível, sem tabelas largas.

## Vendas e desconto percentual

- A interface recebe percentual de desconto por item e desconto geral da venda em pontos-base inteiros (por exemplo, `1250` = 12,50%).
- Exibir simultaneamente percentual e valor calculado para transparência.
- O backend calcula e persiste o `discountCents` autoritativo com arredondamento para o centavo mais próximo; o cliente mostra apenas a prévia. Item: percentual sobre `quantidade × preço unitário`; desconto geral: percentual sobre subtotal já descontado dos itens. Recalcular sempre que item, quantidade ou preço mudar.
- Limitar o desconto entre 0% e 100%. As fontes autoritativas são: limite do papel, limite do perfil de acesso e limite individual do usuário, todos em pontos-base. Aplicar o menor limite configurado; fonte ausente significa 100% e um limite `0` bloqueia desconto. O backend busca essas fontes para cada venda, ignora limites enviados pelo cliente e testa conflitos/bypass entre elas.

## Agenda

- No celular, abrir em visão de dia com cartões por horário; semana e mês permanecem disponíveis como alternativas.
- Filtros ficam em painel recolhível e a ação `Novo compromisso` permanece visível e acessível.
- Cartões apresentam horário, cliente, tipo, responsável, estado e ação seguinte; tarefas são visualmente distintas dos compromissos.
- Agenda usa limites de dia em `America/Fortaleza`; visibilidade e edição seguem a matriz de autorização. Ao desativar um responsável, compromissos futuros permanecem visíveis ao administrador e exigem reatribuição antes de edição.
- Manter rotas e filtros existentes, incluindo `/calendar?type=TASK`.

## Mobile transversal

- Todas as páginas usam uma coluna em telas pequenas; grids passam a uma ou duas colunas progressivamente.
- Ações com alvo mínimo de 44 px, campos de formulário confortáveis e texto sem corte horizontal.
- Navegação atual em gaveta continua sendo a entrada principal no celular; páginas não devem duplicar barras de navegação.
- Tabelas administrativas devem virar cartões ou listas de pares rótulo/valor no mobile.

## Dados, erros e testes

- Adicionar tipos explícitos para usuário autenticado, sessão, papéis e permissões; evitar `any`.
- Cada formulário deve apresentar carregamento, sucesso e falha; erros de autenticação não revelam se o e-mail existe.
- Dialogs/gavetas têm foco preso, Escape, retorno de foco, rótulos semânticos, associação entre campo/erro e anúncio de sucesso/erro para leitor de tela; garantir contraste adequado.
- Migração adiciona campos de conta e sessão de forma compatível. O provisionamento do primeiro administrador é idempotente, usa segredo de ambiente e atualiza/cria pelo e-mail normalizado sem expor credenciais.
- Testar autenticação, CSRF, expiração/revogação de sessão, bloqueio de rota, e-mail único, escopo de autorização e desativação no backend; testar login, redirecionamento, descontos em pontos-base (arredondamento e limites), telas mobile críticas, teclado/leitor de tela em 390 px no frontend.
- Validar build e suites completas, além de checagem visual em largura de 390 px e desktop.
