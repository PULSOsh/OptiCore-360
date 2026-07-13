# Central de OS e Consertos

## Objetivo

Substituir o atual simulador isolado por uma central operacional de Ordens de Servico (OS), capaz de cadastrar, acompanhar e finalizar consertos de otica. A central tambem devera acomodar, em leitura, as OS originadas da confirmacao de vendas sem misturar os dados de reparo com os comerciais.

## Escopo desta entrega

- Central de OS com busca, filtros, indicadores e visoes de lista e quadro.
- Cadastro e edicao de OS de conserto vinculada a um cliente.
- Fluxo de status: `RECEIVED`, `ANALYSIS`, `AWAITING_APPROVAL`, `IN_PROGRESS`, `READY_FOR_PICKUP`, `DELIVERED` e `CANCELLED`.
- Registro de peca recebida, defeito, estado de entrada, responsavel, prazo, orcamento, aprovacao e observacoes.
- Historico auditavel de criacao e de mudancas de status, tambem exibido na timeline do cliente.
- Consulta das OS opticas ja geradas pela confirmacao de vendas, identificadas como origem `SALE`.
- Preservacao da simulacao de lentes como utilitario tecnico acessivel a partir da ficha da OS, sem ocupar a rota principal.

## Fora de escopo

- Catalogo de servicos, armacoes e lentes e tabela por grau: proxima entrega.
- Login, perfis, permissoes, comissoes e metas: terceira entrega.
- Estoque, crediario e impressao de comprovante.
- Upload de fotos da peca; o modelo sera preparado para futura inclusao de anexos, mas esta entrega registra o estado de entrada por texto.

## Experiencia

### Central `/os`

A pagina abre como uma fila operacional. O cabecalho apresenta os contadores de OS abertas, aguardando aprovacao, atrasadas e prontas para retirada. Logo abaixo, uma busca por numero da OS ou cliente e filtros por status, origem, responsavel e periodo reduzem a lista.

O usuario alterna entre:

- **Lista**, com numero, cliente, tipo/origem, descricao curta, status, responsavel, prazo e valor aprovado;
- **Quadro**, com colunas correspondentes aos status ativos para acompanhamento diario. A mudanca de etapa usa menu de acao, portanto nao depende de arrastar e soltar e permanece utilizavel no celular.

`Nova OS de conserto` abre a ficha de criacao. Uma OS originada da venda aparece na mesma central, mas oferece somente as acoes permitidas por seu fluxo comercial; os campos de reparo nao sao inventados nem obrigatorios para ela.

### Ficha de conserto

A ficha e organizada em quatro blocos claros:

1. **Recebimento**: cliente existente, tipo de item (`FRAME`, `LENS`, `COMPLETE_GLASSES`, `OTHER`), descricao/identificacao da peca, defeito relatado e estado de entrada.
2. **Execucao**: diagnostico, responsavel, prazo previsto e observacoes internas.
3. **Orcamento**: valor estimado, valor aprovado, data/hora e observacao da aprovacao. Nao se inicia a execucao sem aprovacao registrada, exceto se o usuario informar que o conserto nao exige orcamento.
4. **Historico**: eventos de criacao, alteracoes de status, aprovacao, cancelamento e entrega. O simulador de lentes aparece como ferramenta expansivel neste contexto.

O rodape mantem as acoes relevantes ao estado atual. Cancelar exige motivo; entregar confirma a data e quem fez a entrega. A ficha informa claramente quando uma transicao nao e permitida.

## Regras de negocio

- Toda OS de conserto pertence a um cliente existente e recebe numero sequencial legivel no formato `OS-YYYY-####`.
- Uma OS nova nasce em `RECEIVED`. As transicoes normais sao estritamente adjacentes: `RECEIVED -> ANALYSIS -> AWAITING_APPROVAL -> IN_PROGRESS -> READY_FOR_PICKUP -> DELIVERED`. A interface nao oferece salto de etapa. `CANCELLED` pode ser aplicado de qualquer estado anterior a `DELIVERED`, sempre com motivo, e e terminal.
- `IN_PROGRESS` exige que exista aprovacao registrada ou a flag de dispensa de orcamento.
- `DELIVERED` exige que a OS esteja em `READY_FOR_PICKUP`.
- Atraso e um estado derivado: OS nao entregues cujo prazo previsto ja passou. O status nao e alterado automaticamente.
- OS de venda ja existentes continuam no agregado `Order` e sao apresentadas como origem `SALE`. Consertos usam entidade propria para nao sobrecarregar regras comerciais e financeiras de venda.
- Na leitura unificada, um `Order` so aparece quando possui `osNumber`. Ele e normalizado com `origin: SALE`, `number: osNumber`, cliente, descricao derivada de `product`, responsavel de `sellerName`, prazo de `expectedDelivery`, valor de `totalCents` (ou `value` legado convertido) e status comercial normalizado somente para leitura. Itens exclusivos de reparo ficam ausentes. O usuario pode abrir a venda, mas a central nao oferece transicao de reparo nem altera dados de `Order`.
- Para a leitura unificada, os status comerciais sao mapeados assim: `DRAFT` e `QUOTE` para `ORCAMENTO`; `AWAITING_PAYMENT` para `AGUARDANDO_PAGAMENTO`; `CONFIRMED` e `IN_PRODUCTION` para `EM_PRODUCAO`; `READY` para `PRONTO`; `DELIVERED` para `ENTREGUE`; `CANCELLED` para `CANCELADO`; `LOST` para `PERDIDO`. Status legados sao normalizados pelos mesmos equivalentes antes desse mapa. Esses valores sao apenas informativos e nao aparecem no quadro de reparos.
- Os filtros de status sao separados por origem: ao selecionar origem `REPAIR`, exibem estados de reparo; ao selecionar `SALE`, exibem os valores comerciais normalizados. Sem filtro de origem, a busca e o periodo abrangem ambos, mas o quadro e os contadores operacionais consideram somente REPAIR.
- Os contadores usam somente consertos nao cancelados: **abertas** sao todos os estados anteriores a DELIVERED; **aguardando aprovacao** sao AWAITING_APPROVAL; **prontas para retirada** sao READY_FOR_PICKUP; **atrasadas** sao OS abertas com expectedReadyAt anterior ao inicio do dia local. O filtro de periodo usa createdAt para consertos e date para vendas.
- Cada criacao e cada transicao gera evento transacional na timeline do cliente. Falhas nao podem deixar a OS alterada sem o evento correspondente.

## Modelo de dados

Criar `RepairOrder` como agregado de reparo, com `id`, `number`, `customerId`, `status`, `itemType`, `itemDescription`, `reportedIssue`, `intakeCondition`, `diagnosis`, `assignedTo`, `expectedReadyAt`, `estimateCents`, `approvedCents`, `approvalAt`, `approvalNotes`, `quoteWaived`, `deliveredAt`, `deliveredBy`, `cancelReason`, `notes`, `createdAt` e `updatedAt`.

Criar `RepairOrderEvent` com `repairOrderId`, `type`, `fromStatus`, `toStatus`, `description`, `actorName` e `occurredAt`. A relacao com `Customer` permitira listar os consertos na ficha do cliente. Valores monetarios novos usam centavos inteiros.

## API

- `GET /api/repair-orders`: lista consertos paginados com filtros e dados resumidos do cliente.
- `GET /api/repair-orders/:id`: retorna ficha completa e eventos.
- `POST /api/repair-orders`: cria OS e evento de recebimento.
- `PATCH /api/repair-orders/:id`: atualiza os dados editaveis da ficha.
- `POST /api/repair-orders/:id/transition`: valida e aplica uma mudanca de status, gravando evento e timeline em transacao.
- `POST /api/repair-orders/:id/approve`: registra aprovacao ou dispensa de orcamento.
- `GET /api/os`: endpoint de leitura unificada que combina `RepairOrder` e `Order` de origem de venda para a central; a escrita de consertos nunca utiliza os endpoints comerciais de `Order`.

As respostas retornam codigos previsiveis: `VALIDATION_ERROR`, `INVALID_TRANSITION`, `NOT_FOUND` e `CONFLICT`. A interface mostra mensagens proximas da acao e conserva os campos quando a gravacao falhar.

## Componentes de frontend

- `OSPage`: central, filtros, metricas e alternancia de visualizacao.
- `RepairOrderBoard` e `RepairOrderList`: apresentacao responsiva das OS.
- `RepairOrderForm`: ficha reutilizavel para criar e editar consertos.
- `RepairOrderTimeline`: historico da OS.
- `LensSimulator`: extracao do atual componente de simulacao para reuso dentro da ficha.
- `repairOrderApi`: cliente tipado dos endpoints de reparo e leitura unificada.

## Responsividade e acessibilidade

- Desktop: filtros em linha, lista completa e quadro com rolagem horizontal interna quando necessario.
- Mobile: filtros em painel, cartoes de OS e acoes de status por menu; nenhuma interacao depende de hover ou arrastar.
- Todo campo tera rotulo visivel e mensagens de validacao proximas. Status usam texto, alem de cor.
- Os fluxos devem ser utilizaveis em 390 px, 768 px e 1440 px sem rolagem horizontal da pagina.

## Testes e criterios de aceite

- Criar OS de conserto para cliente existente e visualiza-la na lista e no quadro.
- Bloquear criacao sem cliente, defeito ou item recebido.
- Impedir inicio de execucao sem aprovacao ou dispensa explicita do orcamento.
- Impedir entrega fora de `READY_FOR_PICKUP` e exigir motivo de cancelamento.
- Registrar evento e timeline para criacao, aprovacao, mudanca de status, cancelamento e entrega.
- Manter OS de venda visivel na central sem permitir alteracao pelos endpoints de reparo.
- Executar build do frontend e verificacao TypeScript/testes do backend sem erros.
