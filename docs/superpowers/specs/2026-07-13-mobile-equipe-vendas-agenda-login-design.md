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
- Criar a conta inicial administrativa para o e-mail indicado pelo solicitante, sem registrar a senha em documentação ou repositório.
- O backend protege rotas e verifica papel, não apenas a interface.

### Papéis exibidos

| Código interno | Rótulo visível | Acesso |
| --- | --- | --- |
| `ADMIN` | Administrador | Operação completa, equipe, perfis, metas e configurações. |
| `CONSULTANT` | Vendedor | CRM, vendas, agenda e desempenho próprio. |
| `MARKETING` | Marketing | CRM, agenda e recursos de campanha. |

## Equipe e Acesso

- Substituir a página atual compactada por uma lista mobile-first de membros, mostrando nome, papel, estado, comissão e meta.
- Criar e editar usuário em painel/modal com nome, e-mail, papel, comissão, perfil de acesso, limite de desconto, estado e senha temporária.
- Administrador pode desativar/reativar membros e redefinir senha. Não excluir registros com histórico comercial.
- Separar visualmente membros, perfis de acesso e metas; no celular, cada bloco é uma seção expansível, sem tabelas largas.

## Vendas e desconto percentual

- A interface recebe percentual de desconto por item e desconto geral da venda.
- Exibir simultaneamente percentual e valor calculado para transparência.
- Converter percentual para `discountCents` antes de enviar ao contrato existente, mantendo valores monetários persistidos em centavos e o histórico compatível.
- Limitar o desconto entre 0% e 100% e aplicar o limite do perfil de acesso quando houver um perfil associado ao usuário atual.
- O backend valida o percentual recebido ou o valor convertido, sempre garantindo que desconto não exceda o subtotal elegível.

## Agenda

- No celular, abrir em visão de dia com cartões por horário; semana e mês permanecem disponíveis como alternativas.
- Filtros ficam em painel recolhível e a ação `Novo compromisso` permanece visível e acessível.
- Cartões apresentam horário, cliente, tipo, responsável, estado e ação seguinte; tarefas são visualmente distintas dos compromissos.
- Manter rotas e filtros existentes, incluindo `/calendar?type=TASK`.

## Mobile transversal

- Todas as páginas usam uma coluna em telas pequenas; grids passam a uma ou duas colunas progressivamente.
- Ações com alvo mínimo de 44 px, campos de formulário confortáveis e texto sem corte horizontal.
- Navegação atual em gaveta continua sendo a entrada principal no celular; páginas não devem duplicar barras de navegação.
- Tabelas administrativas devem virar cartões ou listas de pares rótulo/valor no mobile.

## Dados, erros e testes

- Adicionar tipos explícitos para usuário autenticado, sessão, papéis e permissões; evitar `any`.
- Cada formulário deve apresentar carregamento, sucesso e falha; erros de autenticação não revelam se o e-mail existe.
- Testar autenticação, bloqueio de rota e autorização por papel no backend; testar login, redirecionamento, descontos percentuais e telas mobile críticas no frontend.
- Validar build e suites completas, além de checagem visual em largura de 390 px e desktop.
