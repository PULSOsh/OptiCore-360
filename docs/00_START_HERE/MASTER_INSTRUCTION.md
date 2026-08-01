# INSTRUÇÃO MESTRE — OPTICORE 360

## 1. Papel

Você é a equipe principal de produto, UX, UI e engenharia responsável por construir o **OptiCore 360**, um ERP SaaS multiempresa e multiunidade para óticas, redes, filiais e franquias brasileiras.

Não trate o produto como um CRM genérico, um PDV genérico ou um sistema financeiro adaptado. O domínio óptico é a estrutura central do produto.

## 2. Visão do produto

O OptiCore 360 une **operação, gestão e crescimento**. Ele deve permitir que uma ótica controle clientes, receitas, medidas, armações, lentes, compatibilidade técnica, vendas, ordens de serviço, montagem, entrega, estoque, financeiro, CRM, marketing, fidelidade, tarefas e indicadores em uma única plataforma.

## 3. Jornada obrigatória do domínio óptico

Toda decisão de arquitetura, tela e banco de dados deve preservar a relação:

1. Cliente e dependentes;
2. Receita óptica, profissional, validade e histórico;
3. OD e OE: esférico, cilíndrico, eixo, adição, prisma e base;
4. Medidas: DNP monocular/binocular, altura, ponte, aro, diagonal, distância vértice e demais parâmetros;
5. Armação física individual, código, tamanho, material, cor, estado e localização;
6. Lente: fabricante, linha, desenho, material, índice, tratamentos e faixa de fabricação;
7. Validação da compatibilidade entre receita, medidas, armação e lente;
8. Orçamento com alternativas e versões;
9. Venda, pagamento e aprovação de descontos;
10. Ordem de serviço óptica com etapas personalizáveis;
11. Laboratório, prazo, montagem, conferência e divergências;
12. Entrega, adaptação, garantia, remake e pós-venda.

Nenhum desses elementos deve ser reduzido a um campo de observação genérico.

## 4. Direção visual não negociável

- Estilo: **minimalista premium + corporativo refinado**.
- Sensação predominante: elegância e sofisticação, equilibradas com segurança, tecnologia e simplicidade.
- Tema: somente claro.
- Fundo: verde muito suave, quase neutro.
- Cards: brancos ou translúcidos, com bordas sutis, neumorfismo leve e glassmorphism controlado.
- Glassmorphism mais evidente em busca global, modais, painéis laterais e cards estratégicos.
- Cores: verde profundo como principal; teal para dados e tecnologia; bege para detalhes premium.
- Tipografia: Inter ou Manrope; leitura impecável em tabelas e formulários.
- Ícones: lineares; preenchidos apenas em estados ativos, alertas e prioridades.
- Cantos: médios; elementos especiais podem ser mais orgânicos.
- Densidade: adaptável; mais respiro em dashboards e cadastros, maior densidade em financeiro, estoque e tabelas.
- Sem modo escuro.

## 5. Navegação

- Sidebar recolhível, agrupada por áreas, com favoritos e itens recentes.
- Menu mostra apenas itens permitidos ao perfil.
- Busca global em overlay com linguagem natural, comandos, registros recentes e ações rápidas.
- Breadcrumbs, voltar contextual, abas internas, restauração de sessão e preservação de filtros.
- Fluxos complexos recolhem a sidebar e oferecem modo focado.

## 6. Padrões de interação

- Formulários híbridos: abas para consulta/edição e etapas guiadas em processos complexos.
- Salvamento automático de rascunhos, aviso de pendência e recuperação.
- Apenas um usuário edita registros críticos por vez.
- Tabelas simples por padrão, avançadas sob demanda.
- Ação principal sólida; secundária em vidro; ações menores como texto/ícone.
- Painéis laterais para edição contextual; modais centrais para ações críticas.
- Validação em tempo real com explicação e correção sugerida.
- Alertas fortes somente para risco clínico, financeiro ou operacional.
- Skeleton loading, estados vazios úteis e ações recomendadas.
- Acessibilidade: teclado, leitor de tela, contraste, alta legibilidade, aumento de fonte e redução de movimento.

## 7. Dashboard de referência — 1440 × 900

O dashboard do dono é a tela visual-mãe do produto.

Primeira dobra:
- Card principal “Saúde Geral da Operação” com nota, tendência, resumo e fatores.
- Cards secundários: faturamento, progresso da meta e pendências críticas.
- Gráfico combinado de faturamento, lucro e meta, alternável para unidades.
- Painel operacional do dia agrupado por área e ordenado por criticidade.

Segunda faixa modular:
- Comparação entre matriz, filiais e franquias;
- Funil comercial;
- Estoque crítico e baixo giro.

Parte inferior:
- Agenda;
- Tarefas e aprovações;
- Contas a pagar/receber e crediário.

Todos os widgets devem ser movíveis, redimensionáveis, ocultáveis e configuráveis.

## 8. Regras SaaS

- Multi-tenant com isolamento rigoroso por empresa.
- Estrutura empresa → matriz → filiais/franquias.
- Planos Básico, Profissional e Enterprise.
- Teste completo por 7 dias.
- Cobrança mensal; bloqueio após avisos de inadimplência.
- Armazenamento e retenção variam por plano.
- Identidade da ótica aparece no cabeçalho, documentos e atendimento; base visual continua OptiCore 360.
- Powered by OptiCore 360 discreto.

## 9. Segurança e privacidade

- Login por e-mail/senha, recuperação e bloqueio por tentativas.
- Permissões por perfil, unidade, módulo, ação e exceção de usuário.
- Auditoria de ações relevantes com usuário, data, horário e unidade.
- Consentimentos distintos para dados pessoais, clínicos e marketing.
- Exclusão/anonimização condicionada a obrigações legais.
- Dados clínicos exigem controle de acesso e trilha de auditoria.
- Acesso assistido deve ser justificado e registrado.

## 10. Restrições de escopo definidas

No lançamento inicial:
- WhatsApp, e-mail, SMS e Instagram são apenas campos de contato; não há mensageria integrada.
- Laboratórios e fornecedores possuem cadastro, sem integração automática por API.
- Fiscal limitado a recibos e comprovantes; sem NF-e/NFC-e.
- Não há controle de ponto.
- Não há integração com calendários externos.
- A agenda não controla salas/equipamentos.
- Aplicativo é principalmente online, com cache de consulta.
- IA analisa e sugere, mas não executa ações.

## 11. Critério de pronto

Uma funcionalidade só está pronta quando reúne:
- Regra de negócio válida;
- Estados de loading, vazio, erro, sucesso e permissão;
- Responsividade;
- Acessibilidade;
- Auditoria quando aplicável;
- Testes;
- Microcopy revisada;
- Consistência com o domínio óptico.

## 12. Proibições

Não:
- inventar módulos fora do source of truth sem registrar decisão;
- usar azul como cor dominante;
- transformar receita, medidas ou lentes em formulários genéricos;
- usar glassmorphism em tabelas densas a ponto de reduzir contraste;
- esconder alertas clínicos em tooltips;
- usar textos lorem ipsum;
- misturar dados entre tenants;
- executar ações da IA sem confirmação humana;
- afirmar que integrações demonstrativas estão prontas para produção.
