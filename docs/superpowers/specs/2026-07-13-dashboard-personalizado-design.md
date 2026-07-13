# Dashboard personalizado e navegação por perfil

## Objetivo

Redesenhar o painel principal do OptiCore 360 para uma leitura diária, pessoal e responsiva. O painel deve receber o usuário com uma saudação, priorizar resultados comerciais para vendedores e mostrar a agenda e as tarefas atribuídas. A barra superior deixa de existir e as configurações passam a ser acessadas pelo perfil no fim da navegação lateral.

## Experiência

### Painel principal

- Exibir data e saudação: `Olá, {nome}`. Nesta primeira versão, o usuário ativo é Sofia Consultora.
- Para o perfil `CONSULTANT`, destacar um card de meta mensal com valor vendido, valor alvo e progresso visual.
- Exibir métricas secundárias: vendas do dia, comissão estimada e ticket médio.
- Mostrar a próxima agenda e as tarefas do dia. Tarefas são eventos da agenda com tipo `TASK`; ambos usam os dados de agendamentos existentes.
- Oferecer atalhos contextuais para vendas, agenda e tarefas.
- Para perfis não vendedores, substituir o destaque comercial por um resumo operacional, preservando agenda e tarefas.

### Navegação

- Remover a barra superior em desktop e mobile, liberando espaço para o conteúdo.
- Remover `Configurações` da navegação principal.
- Tornar o cartão do usuário, no canto inferior esquerdo, clicável.
- O menu de perfil deve conter: Perfil, Meu desempenho, Configurações e Sair. Perfil pode ser apresentado como indisponível nesta etapa se não houver rota própria; Meu desempenho e Configurações apontam para rotas existentes.
- No mobile, o menu lateral abre como gaveta e mantém o cartão de perfil fixo ao final da área visível.

## Dados e regras

- Manter `GET /api/dashboard` para metas e vendas agregadas.
- Carregar agendamentos por meio de `listAppointments`, filtrando o dia atual no cliente; usar eventos futuros do dia para a próxima agenda e `TASK` para a lista de tarefas.
- Centralizar o usuário ativo em uma constante temporária (`Sofia Consultora`, papel `CONSULTANT`) para substituir depois por autenticação real, sem espalhar valores fixos pela interface.
- A comissão estimada respeita a regra já usada no painel: percentual de 6% sobre vendas atribuídas ao usuário até uma fonte de comissão por usuário estar disponível no endpoint do dashboard.

## Componentes e responsabilidades

- `Dashboard.tsx`: estado de carregamento, composição do conteúdo e adaptação por perfil.
- Componentes locais pequenos para progresso de meta, lista de agenda e lista de tarefas; recebem dados normalizados e não fazem requisições próprias.
- `Layout.tsx`: navegação sem cabeçalho, abertura/fechamento do menu de perfil e comportamento da gaveta mobile.

## Responsividade e acessibilidade

- Desktop: navegação lateral fixa e painel em grade com a meta como foco visual.
- Mobile: uma coluna, métricas em duas colunas quando houver espaço e ações com área de toque mínima de 44 px.
- O menu de perfil e o menu móvel devem ter rótulos acessíveis e fechar por clique fora/seleção de rota.
- Estados de carregamento, vazio e falha permanecem explícitos para não deixar áreas sem contexto.

## Verificação

- Executar lint/build do frontend após a alteração.
- Verificar visualmente em largura mobile e desktop quando o ambiente permitir; se o navegador local não iniciar, validar a estrutura e classes responsivas.
- Confirmar que Configurações sai do menu principal e continua acessível no perfil.
- Confirmar que a visão de vendedor contém metas, vendas, tarefas e agenda.
