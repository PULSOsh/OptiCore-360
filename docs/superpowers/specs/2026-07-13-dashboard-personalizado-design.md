# Dashboard personalizado e navegação por perfil

## Objetivo

Redesenhar o painel principal do OptiCore 360 para uma leitura diária, pessoal e responsiva. O painel deve receber o usuário com uma saudação, priorizar resultados comerciais para vendedores e mostrar a agenda e as tarefas atribuídas. A barra superior deixa de existir e as configurações passam a ser acessadas pelo perfil no fim da navegação lateral.

## Experiência

### Painel principal

- Exibir data e saudação: `Olá, {nome}`. Nesta primeira versão, o usuário ativo é Sofia Consultora.
- Para o perfil `CONSULTANT`, destacar um card de meta mensal com valor vendido, valor alvo e progresso visual.
- Exibir métricas secundárias: vendas do dia, comissão estimada e ticket médio.
- Mostrar a próxima agenda e as tarefas do dia. Tarefas são eventos da agenda com tipo `TASK`.
- Oferecer atalhos contextuais para vendas, agenda e tarefas.
- Para perfis não vendedores nesta versão, preservar a saudação, agenda e tarefas e exibir um estado neutro de rotina; o resumo operacional com métricas específicas fica fora de escopo até que os indicadores por função sejam definidos.

### Navegação

- Remover a barra superior em desktop e mobile, liberando espaço para o conteúdo.
- Remover `Configurações` da navegação principal.
- Tornar o cartão do usuário, no canto inferior esquerdo, clicável.
- O menu de perfil deve conter: Perfil, Meu desempenho e Configurações. `Perfil` será apresentado como item desabilitado com o texto `Em breve`, pois ainda não existe rota; Meu desempenho e Configurações apontam para rotas existentes. `Sair` fica fora desta versão, pois não há autenticação.
- No mobile, o menu lateral abre como gaveta e mantém o cartão de perfil fixo ao final da área visível.

## Dados e regras

- Estender `GET /api/dashboard` para receber `consultantId` e responder dados atribuídos ao usuário ativo, além de manter a visão agregada existente quando não houver filtro.
- Centralizar o usuário ativo temporário em uma constante com `id`, nome e papel (`Sofia Consultora`, `CONSULTANT`), pronta para ser substituída pela autenticação real.
- Usar `listAppointments({ from, to, consultantId })`, com `from` no início do dia e `to` no início do dia seguinte em `America/Fortaleza`. O backend deve respeitar `consultantId`; se esse filtro ainda não estiver disponível, a implementação adiciona-o ao contrato.
- Próxima agenda: primeiro evento do dia com início futuro, que não seja `TASK` e não tenha estado terminal (`COMPLETED`, `CANCELLED`, `NO_SHOW`), em ordem crescente de início. Mostrar um item e um atalho `Ver agenda`.
- Tarefas: eventos `TASK` do dia atribuídos ao usuário, em ordem crescente; ocultar tarefas terminais e exibir no máximo três, com atalho `Ver todas`.
- Valor vendido mensal, vendas do dia, ticket médio e comissão usam apenas pedidos atribuídos ao usuário ativo com status `CONFIRMED`, `IN_PRODUCTION`, `READY` ou `DELIVERED`. Todas as quantias do contrato novo usam centavos; a interface converte para BRL. Ticket médio = vendas elegíveis do mês ÷ número de pedidos elegíveis do mês. Comissão = 6% das vendas elegíveis do mês. Meta zero resulta em progresso de 0%, sem divisão por zero.

## Componentes e responsabilidades

- `Dashboard.tsx`: estado de carregamento, composição do conteúdo e adaptação por perfil.
- Componentes locais pequenos para progresso de meta, lista de agenda e lista de tarefas; recebem dados normalizados e não fazem requisições próprias.
- `Layout.tsx`: navegação sem cabeçalho, abertura/fechamento do menu de perfil e comportamento da gaveta mobile.

## Responsividade e acessibilidade

- Desktop: navegação lateral fixa e painel em grade com a meta como foco visual.
- Mobile: uma coluna, métricas em duas colunas quando houver espaço e ações com área de toque mínima de 44 px.
- O menu de perfil e a gaveta móvel devem usar botões semânticos com `aria-expanded` e `aria-controls`, foco visível, fechamento por clique fora, `Escape` e seleção de rota. Ao abrir, devem receber foco; ao fechar, devem restaurá-lo ao botão de origem e impedir rolagem do conteúdo de fundo enquanto a gaveta estiver aberta.
- Estados de carregamento, vazio e falha permanecem explícitos para não deixar áreas sem contexto.

## Verificação

- Executar lint/build do frontend após a alteração.
- Verificar visualmente em largura mobile e desktop quando o ambiente permitir; se o navegador local não iniciar, validar a estrutura e classes responsivas.
- Confirmar que Configurações sai do menu principal e continua acessível no perfil.
- Confirmar que a visão de vendedor contém metas, vendas, tarefas e agenda.
- Cobrir com testes: adaptação por papel; cálculos de meta, ticket e comissão (incluindo meta zero); seleção/ordenação de agenda e tarefas; carregamento, vazio e erro das duas fontes de dados; acesso a Configurações exclusivamente pelo perfil; e fechamento/navegação por teclado dos menus.
