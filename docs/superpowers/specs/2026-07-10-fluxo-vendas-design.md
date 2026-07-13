# Fluxo completo de vendas

## Objetivo

Transformar a tela atual de ordens em uma central comercial responsiva que suporte venda rápida, orçamento retomável, venda óptica detalhada, entrada, crediário e geração de OS sem redigitação.

## Decisões aprovadas

- Um único fluxo guiado atende venda rápida e orçamento.
- Orçamentos podem ser salvos e retomados antes da conversão.
- A venda pode ser paga à vista, com entrada, com múltiplas formas ou totalmente a prazo.
- Parcelas próprias da loja serão registradas para uma futura aba de Crediário/Recebimentos.
- Armação, lentes, tratamentos, acessórios e serviços serão itens separados, com preço, desconto e garantia.
- Receita e medidas existentes do cliente poderão ser vinculadas à venda.
- A OS será criada na confirmação da venda, inclusive quando houver saldo pendente autorizado.

## Arquitetura da experiência

### Central comercial

A rota `/sales` deixa de ser apenas um Kanban. Ela passa a oferecer:

- indicadores de orçamentos abertos, vendas do período, ticket médio e valores a receber;
- busca por cliente, número, produto ou OS;
- filtros por visão, status e período;
- alternância entre visão em pipeline e lista;
- ações separadas para `Nova venda` e `Novo orçamento`;
- cartões com cliente, composição resumida, valor, pagamento, vendedor, previsão e próxima ação.

O pipeline comercial usa os estados `DRAFT`, `QUOTE`, `AWAITING_PAYMENT`, `CONFIRMED`, `IN_PRODUCTION`, `READY`, `DELIVERED`, `CANCELLED` e `LOST`. A interface traduz esses estados para PT-BR.

### Fluxo guiado

A rota `/sales/new` abre o compositor em seis etapas:

1. **Cliente:** buscar cliente existente, exibir WhatsApp e resumo óptico e permitir seguir para o cadastro completo.
2. **Produtos:** adicionar itens por categoria, usar o catálogo do estoque quando aplicável e permitir item manual.
3. **Dados ópticos:** vincular receita e medidas existentes; a etapa é opcional para vendas não ópticas.
4. **Condições:** desconto por item ou venda, vendedor, previsão, observações e garantias.
5. **Pagamento:** PIX, dinheiro, débito, crédito ou crediário; múltiplas formas; entrada e parcelas.
6. **Revisão:** apresentar totais, pendências e ações para salvar orçamento ou confirmar venda.

O modo venda rápida usa o mesmo compositor, mas permite pular dados ópticos e condições opcionais. Assim não há dois códigos ou formulários divergentes.

## Regras comerciais

- Todo item possui descrição, categoria, quantidade, preço unitário, desconto e garantia em meses.
- O subtotal do item é `quantidade * preço unitário - desconto`.
- O total da venda é a soma dos itens menos o desconto geral.
- Descontos não podem tornar item ou total negativos.
- A soma das formas de pagamento não pode superar o total.
- Saldo restante é permitido somente quando houver crediário ou parcelas futuras.
- Parcelas têm número, valor, vencimento e estado `PENDING`, `PAID`, `OVERDUE` ou `CANCELLED`.
- Orçamento não movimenta estoque nem gera OS.
- Confirmação da venda gera OS, registra evento na timeline do cliente e reserva/baixa itens vinculados ao estoque.
- Cancelamento exige motivo; perda de orçamento registra motivo de perda.
- Alterações de status continuam disponíveis por toque no mobile e por arrastar no desktop.

## Modelo de dados

`Order` permanece como agregado comercial para preservar compatibilidade, mas recebe campos para tipo, status, subtotal, descontos, total, saldo, vendedor, previsão, observações, validade e dados de cancelamento/perda.

Novas entidades:

- `OrderItem`: categoria, descrição, quantidade, preço, desconto, garantia e vínculo opcional com estoque.
- `OrderPayment`: método, valor, data e observação.
- `OrderInstallment`: número, valor, vencimento, pagamento e estado.
- `OrderOpticalLink`: vínculos opcionais com receita e medição utilizadas na venda.

Os campos legados `product` e `value` permanecem sincronizados durante a transição para não quebrar Dashboard, dossiê e registros existentes.

## API

- `GET /api/orders`: filtros opcionais por tipo, status e busca; inclui cliente, itens, pagamentos e parcelas.
- `GET /api/orders/:id`: retorna a venda completa.
- `POST /api/orders`: cria orçamento ou venda confirmada com itens e condições financeiras em transação.
- `PUT /api/orders/:id/status`: mantém compatibilidade e aplica transições de pipeline.
- `POST /api/orders/:id/confirm`: converte orçamento em venda e gera OS.
- `POST /api/orders/:id/cancel`: cancela ou marca venda perdida com motivo.
- `GET /api/sales/catalog`: retorna itens do estoque disponíveis para o compositor.

## Responsividade e acessibilidade

- Desktop: stepper horizontal, formulário principal e resumo financeiro lateral fixo dentro da área rolável.
- Tablet: duas colunas apenas quando houver espaço; pipeline com rolagem horizontal controlada.
- Mobile: coluna única, stepper compacto, resumo recolhível e barra de ações fixa respeitando safe area.
- Nenhuma etapa depende de drag and drop.
- Campos possuem rótulo visível, foco perceptível, erros próximos e áreas de toque mínimas.
- O conteúdo deve funcionar em 390 px, 768 px e 1440 px sem rolagem horizontal da página.

## Entrega inicial

Esta entrega implementa a central comercial, o fluxo guiado, persistência de itens/pagamentos/parcelas e conversão em OS. A tela dedicada de Crediário será feita como módulo subsequente, consumindo as parcelas já persistidas.

## Critérios de aceite

- Criar e retomar orçamento sem gerar OS.
- Converter orçamento em venda sem redigitar itens.
- Criar venda rápida com item manual e pagamento à vista.
- Criar venda óptica com cliente, receita, medidas, entrada e parcelas.
- Exibir saldo e condição financeira na central comercial.
- Gerar timeline do cliente ao criar orçamento, confirmar venda e mudar status.
- Preservar leitura de pedidos legados.
- Build frontend e validação TypeScript backend sem erros.
- Fluxo utilizável por teclado e em viewport mobile.

## Adendo após revisão técnica

- saleNumber identifica orçamento e venda; osNumber é opcional e só nasce na confirmação.
- Valores novos usam centavos inteiros; o Float legado fica apenas para compatibilidade.
- PUT /api/orders/:id retoma e atualiza orçamento; POST /api/orders/:id/confirm converte sem redigitação.
- As rotas antigas de pedidos foram substituídas pelo router comercial compatível.
- Receita e medição são validadas contra o cliente dentro da transação.
- A confirmação baixa estoque de forma condicional e falha integralmente se faltar saldo.
- O cancelamento devolve apenas quantidades efetivamente baixadas.
- Status legados são normalizados na leitura; transições novas são controladas.
