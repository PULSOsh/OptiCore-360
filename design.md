# DESIGN.MD — ERP 360 PARA ÓTICAS

> Documento mestre de produto, experiência, interface e arquitetura funcional para um sistema de gestão 360° voltado a óticas.

---

## 1. VISÃO DO PRODUTO

### Nome provisório
**OptiCore 360**

### Categoria
ERP SaaS para óticas, redes de óticas, laboratórios parceiros e equipes comerciais.

### Objetivo
Centralizar toda a operação da ótica em um único sistema, conectando:

- CRM e clientes;
- vendas e PDV;
- prescrições e receitas oftalmológicas;
- ordens de serviço;
- laboratório e montagem;
- estoque de armações, lentes e acessórios;
- compras e fornecedores;
- contas a pagar e receber;
- caixa e conciliação;
- agenda e consultas;
- comissões;
- campanhas e relacionamento;
- relatórios e BI;
- múltiplas lojas;
- gestão de usuários e permissões.

### Proposta de valor
> Da primeira conversa com o cliente até a entrega dos óculos e o pós-venda, toda a operação acontece em um só lugar.

---

## 2. PRINCÍPIOS DO PRODUTO

1. **Tudo começa pelo cliente**  
   O histórico completo do cliente deve estar acessível em poucos cliques.

2. **Venda sem fricção**  
   O vendedor precisa concluir uma venda rapidamente, sem navegar por telas desnecessárias.

3. **Operação visual**  
   Ordens de serviço, produção e entregas devem utilizar status, cores e timelines.

4. **Financeiro conectado à venda**  
   Cada recebimento, parcelamento, desconto, entrada e comissão deve nascer automaticamente da venda.

5. **Estoque confiável**  
   Toda entrada, saída, reserva, troca ou ajuste precisa gerar movimentação rastreável.

6. **Gestão por exceção**  
   O dashboard deve destacar o que precisa de atenção, não apenas mostrar números.

7. **Multiunidade desde a base**  
   O sistema deve funcionar para uma loja ou para uma rede completa.

---

## 3. PERFIS DE USUÁRIO

### Administrador
Acesso total ao sistema, configurações, permissões, lojas, integrações e auditoria.

### Gestor
Acompanha vendas, metas, estoque, financeiro, desempenho da equipe e indicadores.

### Vendedor
CRM, atendimento, orçamento, venda, cliente, receita, pedidos e pós-venda.

### Caixa
Abertura e fechamento de caixa, recebimentos, sangrias, suprimentos e conferência.

### Estoquista
Produtos, entradas, transferências, inventários, reservas e ajustes.

### Técnico / Montador
Ordens de serviço, etapas de montagem, ajustes, conferência e liberação.

### Financeiro
Contas a pagar, contas a receber, fluxo de caixa, conciliação e relatórios.

### Recepção
Agenda, cadastro de clientes, confirmação de consultas e atendimento inicial.

### Oftalmologista / Optometrista
Agenda própria e acesso controlado aos dados necessários do paciente, conforme regras de acesso da operação.

---

## 4. ESTRUTURA GLOBAL DE NAVEGAÇÃO

### Sidebar principal

**Visão Geral**
- Dashboard
- Central de alertas

**Relacionamento**
- Clientes
- Leads
- Atendimentos
- Campanhas
- Pós-venda

**Comercial**
- PDV
- Orçamentos
- Vendas
- Pedidos
- Trocas e devoluções
- Convênios

**Óptica**
- Receitas
- Medidas
- Ordens de serviço
- Laboratório
- Garantias
- Entregas

**Estoque**
- Produtos
- Armações
- Lentes
- Acessórios
- Movimentações
- Transferências
- Inventários
- Compras
- Fornecedores

**Financeiro**
- Visão financeira
- Contas a receber
- Contas a pagar
- Caixa
- Conciliação
- Comissões
- DRE gerencial

**Agenda**
- Calendário
- Consultas
- Profissionais
- Salas

**Gestão**
- Metas
- Equipe
- Relatórios
- BI
- Lojas

**Configurações**
- Usuários
- Perfis e permissões
- Formas de pagamento
- Tabelas de preço
- Motivos de desconto
- Status personalizados
- Integrações
- Auditoria

---

## 5. DASHBOARD PRINCIPAL

### Objetivo
Oferecer uma leitura rápida da operação do dia e permitir decisões imediatas.

### Header
- seletor de loja;
- intervalo de datas;
- busca global;
- botão de ações rápidas;
- central de notificações;
- perfil do usuário.

### KPIs principais
1. Faturamento no período;
2. Ticket médio;
3. Vendas realizadas;
4. Margem bruta;
5. Clientes atendidos;
6. Conversão de orçamentos;
7. Contas a receber vencidas;
8. Pedidos atrasados.

### Gráficos
- vendas por dia;
- faturamento por categoria;
- comparativo com período anterior;
- formas de pagamento;
- desempenho por vendedor;
- ranking de produtos;
- funil de vendas;
- origem dos clientes.

### Central de atenção
Cards operacionais:

- pedidos em atraso;
- OS paradas;
- estoque baixo;
- produtos sem giro;
- clientes com entrega hoje;
- clientes com aniversário;
- parcelas vencidas;
- orçamentos próximos do vencimento;
- garantias em andamento.

---

## 6. BUSCA GLOBAL

A busca global deve aceitar:

- nome do cliente;
- CPF;
- telefone;
- número da venda;
- número do orçamento;
- número da OS;
- código de barras;
- SKU;
- referência da armação;
- protocolo;
- fornecedor.

### Comportamento
Ao digitar, exibir resultados agrupados por categoria.

Exemplo:

**Clientes**
Maria Silva — (88) 9 9999-9999

**Vendas**
#VEN-10892 — R$ 1.240,00

**Ordens de Serviço**
#OS-8831 — Em montagem

---

## 7. CRM 360 DO CLIENTE

### Página do cliente

#### Cabeçalho
- nome completo;
- foto opcional;
- telefone;
- WhatsApp;
- CPF;
- data de nascimento;
- última compra;
- valor total comprado;
- status de relacionamento;
- tags.

#### Ações rápidas
- iniciar atendimento;
- criar orçamento;
- realizar venda;
- cadastrar receita;
- agendar consulta;
- enviar mensagem;
- abrir garantia;
- registrar observação.

### Abas

#### Visão geral
Resumo de relacionamento e atividade recente.

#### Compras
Histórico completo de vendas.

#### Receitas
Histórico de prescrições.

#### Óculos
Produtos adquiridos, lentes utilizadas, medidas e data de entrega.

#### Financeiro
Parcelas, pagamentos, pendências e créditos.

#### Atendimentos
Linha do tempo de contatos e interações.

#### Garantias
Histórico de ocorrências e soluções.

#### Documentos
Anexos, receitas digitalizadas e comprovantes.

### Timeline
Exemplo:

- 09/07/2026 — óculos entregue;
- 03/07/2026 — OS enviada ao laboratório;
- 01/07/2026 — venda concluída;
- 30/06/2026 — orçamento enviado;
- 29/06/2026 — atendimento iniciado.

---

## 8. LEADS E FUNIL COMERCIAL

### Etapas padrão
1. Novo lead;
2. Contato iniciado;
3. Atendimento agendado;
4. Em atendimento;
5. Orçamento enviado;
6. Negociação;
7. Venda concluída;
8. Perdido.

### Visualização
- Kanban;
- lista;
- funil analítico.

### Campos
- nome;
- telefone;
- origem;
- campanha;
- interesse;
- responsável;
- temperatura;
- previsão de fechamento;
- próxima ação;
- observações.

### Automação sugerida
- lead sem contato há 24 h;
- orçamento sem retorno;
- retorno pós-consulta;
- lembrete de troca dos óculos;
- aniversário;
- campanha sazonal.

---

## 9. ATENDIMENTO GUIADO

### Fluxo
1. localizar ou cadastrar cliente;
2. identificar necessidade;
3. anexar ou cadastrar receita;
4. selecionar armação;
5. selecionar lente;
6. informar tratamentos;
7. registrar medidas;
8. montar proposta;
9. aplicar desconto conforme permissão;
10. selecionar pagamento;
11. gerar venda e OS.

### Painel lateral persistente
Durante todo o atendimento:

- cliente;
- vendedor;
- itens;
- subtotal;
- desconto;
- total;
- margem estimada.

---

## 10. PDV

### Objetivo
Realizar vendas rápidas de óculos completos, armações, lentes, solares e acessórios.

### Layout
Tela dividida em três áreas:

#### Área 1 — Busca e catálogo
- busca;
- categorias;
- filtros;
- scanner de código de barras.

#### Área 2 — Carrinho
- produtos;
- quantidade;
- preço;
- desconto;
- vendedor;
- comissão;
- observação.

#### Área 3 — Resumo
- subtotal;
- desconto;
- acréscimo;
- crédito do cliente;
- total;
- entrada;
- saldo;
- forma de pagamento.

### Regras
- exigir cliente para venda de óculos de grau;
- permitir venda rápida sem cadastro para acessórios, conforme configuração;
- desconto acima do limite exige autorização;
- produto pode ser reservado durante orçamento;
- venda de óculos pode gerar OS automaticamente.

---

## 11. ORÇAMENTOS

### Status
- rascunho;
- enviado;
- visualizado;
- em negociação;
- aprovado;
- convertido;
- recusado;
- expirado.

### Funcionalidades
- criar múltiplas opções;
- comparar lentes;
- salvar combinações;
- enviar por WhatsApp;
- imprimir;
- gerar PDF;
- copiar orçamento;
- converter em venda;
- registrar motivo de perda.

### Exemplo de comparação
**Opção Essencial**
Lente padrão + antirreflexo básico.

**Opção Conforto**
Lente superior + antirreflexo premium.

**Opção Premium**
Lente premium + proteção avançada + garantia ampliada.

---

## 12. RECEITAS OFTALMOLÓGICAS

### Campos principais

#### Olho Direito — OD
- Esférico;
- Cilíndrico;
- Eixo;
- Adição;
- Prisma;
- Base.

#### Olho Esquerdo — OE
- Esférico;
- Cilíndrico;
- Eixo;
- Adição;
- Prisma;
- Base.

#### Complementares
- DNP OD;
- DNP OE;
- DP;
- altura;
- distância de trabalho;
- profissional prescritor;
- CRM;
- data da receita;
- validade;
- observações;
- anexo da receita.

### Validação visual
Campos devem usar validações e máscaras próprias para medidas ópticas.

---

## 13. MEDIDAS

### Registro por pedido
- DNP monocular;
- DP binocular;
- altura pupilar;
- distância vértice;
- ângulo pantoscópico;
- curvatura da armação;
- medidas da armação;
- observações de montagem.

### Histórico
Manter medidas anteriores, mas não preencher automaticamente sem confirmação.

---

## 14. ORDEM DE SERVIÇO

### Identificação
- código da OS;
- cliente;
- venda vinculada;
- vendedor;
- loja;
- laboratório;
- prazo prometido;
- responsável.

### Timeline visual
1. Aguardando aprovação;
2. Aguardando lente;
3. Enviado ao laboratório;
4. Em surfaçagem;
5. Em tratamento;
6. Em montagem;
7. Conferência;
8. Pronto para entrega;
9. Entregue.

### Recursos
- SLA por etapa;
- alerta de atraso;
- foto da armação;
- anexos;
- checklist técnico;
- registro de retrabalho;
- custo de laboratório;
- código de rastreio;
- histórico de alterações.

---

## 15. KANBAN DO LABORATÓRIO

Colunas configuráveis:

- Entrada;
- Separação;
- Corte;
- Montagem;
- Ajuste;
- Conferência;
- Finalizado.

Cada card deve exibir:

- número da OS;
- cliente;
- tipo de lente;
- armação;
- prazo;
- prioridade;
- responsável;
- alerta de SLA.

### Ações
- arrastar entre etapas;
- bloquear etapa;
- registrar problema;
- solicitar reposição;
- marcar retrabalho;
- anexar foto;
- finalizar.

---

## 16. ESTOQUE

### Tipos de item
- armação de grau;
- óculos solar;
- lentes;
- lentes de contato;
- acessórios;
- peças e insumos;
- serviços.

### Cadastro de armação
- SKU;
- código de barras;
- referência;
- marca;
- coleção;
- modelo;
- cor;
- tamanho;
- gênero;
- público;
- material;
- custo;
- preço;
- fornecedor;
- localização física;
- estoque atual;
- estoque mínimo;
- fotos.

### Grade
Permitir variações por:

- cor;
- tamanho;
- modelo;
- referência.

### Situações de estoque
- disponível;
- reservado;
- em demonstração;
- em manutenção;
- avariado;
- transferindo;
- vendido.

---

## 17. MOVIMENTAÇÃO DE ESTOQUE

Toda movimentação deve registrar:

- item;
- quantidade;
- loja de origem;
- loja de destino;
- usuário;
- data e hora;
- motivo;
- documento relacionado;
- saldo anterior;
- saldo posterior.

### Tipos
- entrada de compra;
- venda;
- cancelamento;
- devolução;
- troca;
- transferência;
- reserva;
- liberação de reserva;
- ajuste;
- perda;
- avaria;
- inventário.

---

## 18. COMPRAS E FORNECEDORES

### Fluxo
1. sugestão de compra;
2. cotação;
3. pedido de compra;
4. aprovação;
5. recebimento;
6. conferência;
7. entrada no estoque;
8. contas a pagar.

### Fornecedor
- dados cadastrais;
- contatos;
- marcas fornecidas;
- prazo médio;
- condições de pagamento;
- histórico de compras;
- atrasos;
- devoluções.

---

## 19. FINANCEIRO

### Visão financeira
Cards:

- saldo previsto;
- saldo realizado;
- receitas do mês;
- despesas do mês;
- contas vencidas;
- contas a vencer;
- inadimplência;
- margem.

### Contas a receber
- origem;
- cliente;
- venda;
- parcela;
- vencimento;
- valor;
- valor recebido;
- juros;
- multa;
- status;
- meio de pagamento.

### Contas a pagar
- fornecedor;
- categoria;
- centro de custo;
- vencimento;
- competência;
- valor;
- recorrência;
- anexo;
- status.

### Fluxo de caixa
- diário;
- semanal;
- mensal;
- realizado;
- projetado.

---

## 20. CAIXA

### Operações
- abertura;
- suprimento;
- sangria;
- recebimento;
- estorno;
- fechamento.

### Fechamento
Comparar:

- sistema;
- valor informado;
- diferença.

Separar por:

- dinheiro;
- PIX;
- débito;
- crédito;
- crediário;
- convênio;
- voucher.

---

## 21. COMISSÕES

### Configurações
Comissão por:

- venda;
- categoria;
- produto;
- marca;
- margem;
- meta;
- campanha;
- recebimento.

### Tela do vendedor
- comissão prevista;
- comissão liberada;
- comissão paga;
- vendas elegíveis;
- estornos;
- período.

---

## 22. AGENDA E CONSULTAS

### Visualizações
- dia;
- semana;
- mês;
- profissional;
- sala.

### Status
- agendada;
- confirmada;
- aguardando;
- em atendimento;
- concluída;
- faltou;
- cancelada.

### Recursos
- bloqueios;
- encaixe;
- recorrência;
- confirmação por WhatsApp;
- lista de espera;
- observações internas;
- origem do agendamento.

---

## 23. PÓS-VENDA

### Jornadas automáticas sugeridas
- confirmação de entrega;
- pesquisa de satisfação;
- retorno de adaptação;
- lembrete de manutenção;
- aniversário;
- recompra;
- troca periódica;
- reativação de cliente inativo.

### Score de relacionamento
Pontuação baseada em:

- recência;
- frequência;
- valor;
- indicação;
- resposta às campanhas.

---

## 24. GARANTIAS E ASSISTÊNCIA

### Abertura
- cliente;
- venda;
- produto;
- motivo;
- descrição;
- fotos;
- data;
- atendente.

### Status
- aberta;
- em análise;
- aprovada;
- recusada;
- aguardando fornecedor;
- em reparo;
- disponível;
- concluída.

### Histórico
Todas as decisões e movimentações devem ser registradas.

---

## 25. TROCAS E DEVOLUÇÕES

### Fluxo
1. localizar venda;
2. selecionar item;
3. informar motivo;
4. definir condição do item;
5. calcular crédito ou diferença;
6. aprovar;
7. atualizar estoque;
8. atualizar financeiro;
9. registrar auditoria.

---

## 26. MULTILOJA

### Recursos
- visão consolidada;
- filtro por loja;
- estoque por unidade;
- transferência entre lojas;
- metas por unidade;
- comissão por unidade;
- caixa independente;
- tabelas de preço;
- ranking de lojas.

### Regra
O usuário só deve visualizar lojas autorizadas em seu perfil.

---

## 27. BI E RELATÓRIOS

### Comercial
- vendas por período;
- vendas por vendedor;
- ticket médio;
- conversão;
- descontos;
- cancelamentos;
- vendas por categoria;
- vendas por marca.

### Clientes
- novos clientes;
- recorrência;
- clientes inativos;
- LTV;
- frequência;
- origem;
- aniversário.

### Estoque
- giro;
- cobertura;
- ruptura;
- produtos parados;
- margem por produto;
- curva ABC.

### Financeiro
- DRE;
- fluxo de caixa;
- inadimplência;
- recebimentos;
- despesas por categoria;
- resultado por loja.

### Operação
- tempo médio da OS;
- atrasos;
- retrabalhos;
- laboratório;
- prazo real x prometido.

---

## 28. CENTRAL DE ALERTAS

### Prioridades
**Crítico**
- conta vencida;
- OS atrasada;
- estoque negativo;
- caixa com divergência.

**Atenção**
- estoque baixo;
- orçamento sem retorno;
- pedido próximo do prazo;
- cliente aguardando contato.

**Informativo**
- meta atingida;
- aniversário de cliente;
- transferência recebida.

---

## 29. DESIGN SYSTEM

### Direção visual
Interface sofisticada, limpa, confiável e contemporânea.

O sistema deve transmitir:

- precisão;
- tecnologia;
- segurança;
- organização;
- cuidado com o cliente.

### Paleta principal

```css
:root {
  --brand-primary: #003B3B;
  --brand-primary-hover: #004F4F;
  --brand-primary-soft: #E7F0EF;

  --brand-secondary: #E1D0B4;
  --brand-secondary-soft: #F7F1E8;

  --background: #F6F7F7;
  --surface: #FFFFFF;
  --surface-alt: #F0F3F2;

  --text-primary: #182321;
  --text-secondary: #5F6B68;
  --text-muted: #87918E;

  --border: #DDE4E2;
  --border-strong: #C6D0CD;

  --success: #248A5B;
  --warning: #C88924;
  --danger: #C84B4B;
  --info: #3677B8;
}
```

### Dark mode

```css
[data-theme="dark"] {
  --background: #101715;
  --surface: #18211F;
  --surface-alt: #202B28;

  --text-primary: #F5F7F6;
  --text-secondary: #B9C4C1;
  --text-muted: #87938F;

  --border: #2D3A36;
}
```

---

## 30. TIPOGRAFIA

### Família recomendada
**Inter**, **Manrope** ou **Plus Jakarta Sans**.

### Escala

- Display: 32px / 40px / 700
- H1: 28px / 36px / 700
- H2: 22px / 30px / 650
- H3: 18px / 26px / 600
- Body: 14px / 22px / 400
- Small: 12px / 18px / 400
- Label: 12px / 16px / 600

---

## 31. GRID E ESPAÇAMENTO

### Unidade base
4px.

### Escala
- 4px;
- 8px;
- 12px;
- 16px;
- 20px;
- 24px;
- 32px;
- 40px;
- 48px;
- 64px.

### Border radius
- small: 6px;
- default: 10px;
- card: 14px;
- modal: 18px;
- pill: 999px.

---

## 32. COMPONENTES

### Buttons
Variantes:

- Primary;
- Secondary;
- Outline;
- Ghost;
- Danger;
- Icon-only.

Tamanhos:

- Small: 32px;
- Medium: 40px;
- Large: 48px.

### Inputs
- label sempre visível;
- placeholder apenas como exemplo;
- feedback de erro abaixo do campo;
- prefixos e sufixos;
- máscaras;
- suporte a leitura por scanner.

### Cards
Tipos:

- KPI;
- ação rápida;
- alerta;
- cliente;
- venda;
- OS;
- produto.

### Tables
Recursos:

- ordenação;
- filtro;
- seleção em lote;
- coluna configurável;
- paginação;
- densidade;
- exportação.

### Status chips
Exemplos:

- Concluído;
- Pendente;
- Atrasado;
- Em análise;
- Cancelado.

Nunca depender apenas de cor. Utilizar texto e ícone.

---

## 33. PADRÃO DAS TELAS

### Cabeçalho da página
1. breadcrumb;
2. título;
3. descrição curta;
4. ações principais.

### Barra de filtros
- pesquisa;
- status;
- período;
- loja;
- responsável;
- filtros avançados.

### Conteúdo
Pode alternar entre:

- tabela;
- cards;
- kanban;
- calendário;
- dashboard.

---

## 34. RESPONSIVIDADE

### Desktop
Foco principal da operação.

Sidebar expandida: 256px.

### Tablet
Sidebar recolhida e componentes adaptados.

### Mobile
Priorizar:

- consulta rápida;
- CRM;
- agenda;
- alertas;
- aprovação de desconto;
- catálogo;
- acompanhamento de metas.

O PDV completo pode manter preferência por desktop e tablet.

---

## 35. ACESSIBILIDADE

- contraste mínimo adequado;
- navegação por teclado;
- foco visível;
- labels descritivas;
- feedback não dependente apenas de cor;
- ícones com texto de apoio;
- tamanho mínimo de toque de 44px em mobile;
- mensagens de erro objetivas.

---

## 36. PERMISSÕES

O RBAC deve permitir configuração granular.

### Exemplos
- visualizar custo;
- visualizar margem;
- aplicar desconto;
- cancelar venda;
- estornar recebimento;
- editar estoque;
- aprovar compra;
- acessar BI;
- visualizar todas as lojas;
- exportar dados;
- editar comissão.

### Aprovação
Ações críticas podem exigir:

- senha do gestor;
- PIN;
- autenticação adicional;
- workflow de aprovação.

---

## 37. AUDITORIA

Registrar:

- usuário;
- ação;
- data;
- hora;
- IP, quando aplicável;
- valor anterior;
- valor novo;
- entidade;
- motivo.

### Eventos auditáveis
- desconto;
- cancelamento;
- estoque;
- receita;
- financeiro;
- permissões;
- preços;
- comissões.

---

## 38. NOTIFICAÇÕES

### Canais
- sistema;
- e-mail;
- WhatsApp;
- push.

### Eventos
- consulta próxima;
- OS atrasada;
- OS pronta;
- conta vencida;
- meta alcançada;
- estoque baixo;
- aprovação pendente;
- orçamento sem retorno.

---

## 39. AÇÕES RÁPIDAS

Botão global **+ Novo**:

- cliente;
- atendimento;
- orçamento;
- venda;
- receita;
- OS;
- agendamento;
- conta a pagar;
- conta a receber;
- produto;
- compra.

Atalho de teclado sugerido:

`Ctrl/Cmd + K` — busca global e comandos.

---

## 40. ONBOARDING

### Primeiro acesso
1. criar empresa;
2. criar loja;
3. definir dados fiscais;
4. cadastrar usuários;
5. configurar pagamentos;
6. importar clientes;
7. importar estoque;
8. configurar tabelas;
9. definir metas;
10. ativar integrações.

### Checklist visual
Mostrar progresso de ativação da conta.

---

## 41. EMPTY STATES

Nunca exibir tela vazia sem orientação.

Exemplo:

**Nenhuma venda encontrada**
Comece uma nova venda ou ajuste os filtros aplicados.

[ Nova venda ] [ Limpar filtros ]

---

## 42. MICROCOPY

### Botões
Usar verbos claros:

- Salvar orçamento;
- Finalizar venda;
- Enviar para laboratório;
- Marcar como entregue;
- Confirmar pagamento.

Evitar:

- OK;
- Processar;
- Executar;
- Confirmar sem contexto.

### Erros
Ruim:
> Erro 504.

Melhor:
> Não conseguimos concluir essa ação. Tente novamente ou salve como rascunho.

---

## 43. FLUXO PRINCIPAL — VENDA COMPLETA

```text
Cliente
  ↓
Atendimento
  ↓
Receita
  ↓
Armação
  ↓
Lente
  ↓
Tratamentos
  ↓
Medidas
  ↓
Orçamento
  ↓
Negociação
  ↓
Venda
  ↓
Pagamento
  ↓
Ordem de Serviço
  ↓
Laboratório
  ↓
Conferência
  ↓
Entrega
  ↓
Pós-venda
```

---

## 44. FLUXO PRINCIPAL — COMPRA E ESTOQUE

```text
Estoque baixo
  ↓
Sugestão de compra
  ↓
Cotação
  ↓
Pedido de compra
  ↓
Aprovação
  ↓
Recebimento
  ↓
Conferência
  ↓
Entrada no estoque
  ↓
Contas a pagar
```

---

## 45. FLUXO PRINCIPAL — GARANTIA

```text
Cliente
  ↓
Venda original
  ↓
Abertura da ocorrência
  ↓
Análise
  ↓
Aprovação ou recusa
  ↓
Fornecedor / laboratório / ajuste interno
  ↓
Solução
  ↓
Entrega
  ↓
Pesquisa de satisfação
```

---

## 46. ENTIDADES PRINCIPAIS DE DADOS

### Core
- Company
- Store
- User
- Role
- Permission

### CRM
- Customer
- Lead
- Interaction
- Tag
- Campaign

### Comercial
- Quote
- QuoteItem
- Sale
- SaleItem
- Payment
- Return

### Óptica
- Prescription
- PrescriptionEye
- OpticalMeasurement
- WorkOrder
- WorkOrderStage
- Warranty

### Estoque
- Product
- ProductVariant
- StockBalance
- StockMovement
- Transfer
- InventoryCount

### Compras
- Supplier
- PurchaseOrder
- PurchaseOrderItem
- GoodsReceipt

### Financeiro
- AccountReceivable
- AccountPayable
- CashRegister
- CashMovement
- Commission

### Agenda
- Appointment
- Professional
- Room
- Availability

---

## 47. REGRAS DE NEGÓCIO IMPORTANTES

1. Uma venda cancelada deve reverter estoque e lançamentos financeiros vinculados.
2. Uma OS não pode ser marcada como entregue antes da conferência, salvo permissão especial.
3. Desconto acima do limite do usuário exige aprovação.
4. Produto reservado não deve ser vendido por outro atendimento sem liberação.
5. Toda alteração de receita deve manter histórico.
6. Transferências devem gerar saída na origem e entrada pendente no destino.
7. Divergência de caixa deve exigir justificativa.
8. Comissão deve considerar cancelamentos e estornos.
9. Movimentação de estoque nunca deve ser apagada, apenas compensada.
10. Exclusões sensíveis devem ser lógicas e auditáveis.

---

## 48. INTEGRAÇÕES PREVISTAS

- WhatsApp;
- gateway de pagamento;
- PIX;
- emissão fiscal;
- e-commerce;
- marketplaces;
- laboratórios ópticos;
- contabilidade;
- bancos;
- assinatura eletrônica;
- CRM de marketing;
- webhooks;
- API pública.

---

## 49. MVP RECOMENDADO

### Fase 1 — Operação essencial
- autenticação;
- lojas;
- usuários e permissões;
- clientes;
- produtos;
- estoque;
- atendimento;
- receitas;
- orçamento;
- PDV;
- vendas;
- pagamentos;
- OS;
- caixa;
- dashboard básico.

### Fase 2 — Gestão
- financeiro completo;
- compras;
- fornecedores;
- comissões;
- transferências;
- inventários;
- agenda;
- garantias;
- relatórios.

### Fase 3 — Crescimento
- CRM avançado;
- automações;
- campanhas;
- WhatsApp;
- BI avançado;
- multiunidade avançada;
- integrações laboratoriais;
- portal do cliente;
- app gerencial.

---

## 50. PÁGINAS INICIAIS A PROTOTIPAR

Prioridade para Figma e desenvolvimento:

1. Login;
2. Dashboard;
3. Lista de clientes;
4. Perfil 360 do cliente;
5. Novo atendimento;
6. PDV;
7. Orçamento;
8. Cadastro de receita;
9. Lista de OS;
10. Kanban do laboratório;
11. Produtos e estoque;
12. Financeiro;
13. Agenda;
14. Relatórios;
15. Configurações.

---

## 51. REFERÊNCIA DE EXPERIÊNCIA

A experiência ideal deve combinar:

- velocidade de PDV;
- profundidade de ERP;
- visão de CRM;
- operação visual em Kanban;
- indicadores claros de BI;
- interface leve de SaaS moderno.

O sistema não deve parecer um software contábil antigo.  
A interface deve ser simples para o vendedor e profunda para o gestor.

---

## 52. FRASE NORTEADORA DO PRODUTO

> **Uma ótica inteira, conectada em um só sistema.**

---

## 53. CRITÉRIO DE SUCESSO

O ERP estará cumprindo sua função quando:

- o vendedor atender melhor e vender mais rápido;
- o gestor souber o que está acontecendo sem depender de planilhas;
- o estoque estiver rastreável;
- os pedidos atrasados forem visíveis antes de virarem problema;
- o financeiro estiver conectado às vendas;
- o cliente tiver histórico completo;
- a operação funcionar de forma consistente em uma ou várias lojas.

---

**Fim do DESIGN.MD**
