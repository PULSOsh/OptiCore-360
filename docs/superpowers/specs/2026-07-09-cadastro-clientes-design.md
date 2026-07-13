# Cadastro de clientes e dossiê óptico

## Objetivo

Transformar o cadastro simples do CRM em um fluxo guiado, responsivo e seguro para uma ótica. O usuário deve cadastrar rapidamente os dados essenciais, enriquecer o perfil óptico quando houver informação e consultar todo o relacionamento do cliente em um dossiê cronológico.

## Decisões aprovadas

- Página dedicada em quatro etapas, com progresso sempre visível.
- Nome, WhatsApp, CEP e número do endereço obrigatórios.
- CPF opcional e validado somente quando preenchido.
- CEP automático, com todos os campos editáveis e preenchimento manual sempre disponível.
- Perfil óptico opcional no cadastro inicial.
- Abertura automática do dossiê após concluir.
- Linha do tempo com receitas, medições, compras, OS, adaptações, ocorrências, agendamentos e retornos.

## Fluxo de cadastro

### 1. Dados pessoais

Obrigatórios: nome completo e WhatsApp. Opcionais: CPF, e-mail, data de nascimento, gênero, tags, observações e preferências.

O WhatsApp será normalizado. A consulta de disponibilidade antecipará o aviso, mas a garantia final será feita por uma reserva única no banco. Violações retornarão `409` com o cliente canônico existente.

### 2. Endereço

- CEP obrigatório.
- Número obrigatório, aceitando valores como `s/n`.
- Logradouro, complemento, bairro, cidade e estado opcionais e editáveis.

Ao completar um CEP válido, o frontend consultará o backend, que atuará como proxy de um provedor substituível. Sucesso preencherá os campos disponíveis. CEP não encontrado, timeout ou indisponibilidade não bloquearão o cadastro e liberarão o preenchimento manual.

### 3. Perfil óptico

Etapa opcional para registrar:

- Receita completa de OD e OE.
- Médico ou optometrista, data e validade.
- DNP/DP, alturas, ponte e distância vértice em milímetros.
- Lente atual, lente preferida, uso principal, sensibilidade, adaptação e observações.

Receitas incompletas não serão convertidas silenciosamente para zero. O usuário poderá selecionar “Preencher depois”.

### 4. Revisão

Cartões separados resumirão dados pessoais, endereço e perfil óptico, com ação de edição para cada etapa. O botão final criará dados pessoais, endereço e reserva de telefone em uma transação. Em seguida, o lote óptico opcional será salvo em outra transação idempotente.

Se o lote óptico falhar, o cliente continuará criado. Nenhum item óptico parcial será persistido e a interface oferecerá retentativa segura sem duplicar registros.

## Experiência e responsividade

- Desktop: conteúdo central, stepper horizontal e resumo lateral.
- Mobile: stepper compacto, coluna única e ações fixas respeitando a área segura.
- O rascunho não armazenará CPF, dados ópticos ou observações clínicas.
- Os demais campos serão mantidos em `sessionStorage`, com versão e validade de 30 minutos.
- O rascunho será removido ao concluir, cancelar ou encerrar a sessão.
- Saída com alterações não salvas pedirá confirmação.
- Botões terão carregamento e proteção contra envio duplicado.
- Erros aparecerão junto ao campo e em resumo acessível no topo.

## Dossiê do cliente

### Cabeçalho e indicadores

- Nome, idade quando disponível, tags e endereço resumido.
- WhatsApp, e-mail e ações rápidas.
- Última compra, última receita, grau atual e próximo retorno.
- Ações: editar, WhatsApp, nova receita, nova medição, novo retorno, nova ocorrência e nova venda.

### Navegação

- Visão geral.
- Perfil óptico.
- Receitas.
- Compras e ordens de serviço.
- Ocorrências e retornos.

### Linha do tempo

A visão geral será alimentada por `CustomerTimelineEvent`, registro append-only criado nas mesmas transações que alteram o domínio. Cada evento terá `{ type, eventId, occurredAt, title, summary, status?, responsibleName?, sourceType, sourceId }`. Os tipos serão `prescription`, `measurement`, `order`, `order_status`, `appointment`, `appointment_status` e `occurrence`.

A ordenação será por `occurredAt` decrescente e, em empate, por `type` e `eventId`. O cursor codificará esses valores para paginação determinística. Registros legados receberão um evento inicial com o estado atual; mudanças futuras criarão eventos novos sem reescrever o passado.

Retorno agendado será sempre `Appointment`; o resultado do retorno realizado será uma `CustomerOccurrence` vinculada ao agendamento. Adaptações históricas serão ocorrências; `OpticalProfile` manterá apenas o resumo atual da adaptação.

## Modelo de dados

### Customer

Adicionar campos opcionais `cpf`, `birthDate`, `gender` e `phoneNormalized`. `birthDate` será uma data civil no formato `YYYY-MM-DD`. A API serializará a idade calculada de `birthDate`, usando o valor legado de `age` somente quando a data estiver ausente.

A garantia de unicidade ficará em `CustomerPhone`. Cada telefone normalizado terá uma única reserva ligada ao cliente canônico. Novos cadastros criarão cliente, endereço e reserva na mesma transação.

### Novas entidades

- `CustomerPhone`: `phoneNormalized` único, `customerId` canônico e metadados de auditoria.
- `CustomerAddress`: relação opcional um-para-um, com `customerId` único e exclusão em cascata; CEP e número exigidos para cadastros novos, demais campos opcionais.
- `OpticalProfile`: relação um-para-um; lente atual, lente preferida, uso principal, sensibilidade, adaptação atual e observações opcionais.
- `OpticalMeasurement`: data, referência `FAR` ou `NEAR`, observações e medidas opcionais em milímetros (`dnpOd`, `dnpOe`, `dp`, `heightOd`, `heightOe`, `bridge`, `vertexDistance`).
- `CustomerOccurrence`: tipo controlado, título, descrição, data, `appointmentId` opcional e `responsibleName` opcional.
- `CustomerTimelineEvent`: evento append-only com origem, data e resumo.
- `OpticalProfileRequest`: chave idempotente única, hash do payload, estado (`PROCESSING`, `SUCCEEDED`, `FAILED`) e IDs do resultado.

### Entidades existentes

`Prescription`, `Order` e `Appointment` continuarão vinculadas ao cliente. `Prescription.expired` será preservado e ganhará `validUntil` opcional. Uma receita só será criada quando os valores atualmente obrigatórios estiverem completos, numéricos e válidos.

## Migração e segurança do SQLite

1. Criar backup consistente e validar restauração antes da mudança.
2. Criar baseline e executar a migração sobre uma cópia do banco.
3. Normalizar os WhatsApps existentes.
4. Para cada número, criar uma reserva `CustomerPhone` ligada ao cliente mais antigo; duplicados permanecem consultáveis, são marcados para revisão e não permitem novo cadastro do mesmo número.
5. Criar campos e relações sem remover ou renomear campos atuais.
6. Criar eventos iniciais da timeline para registros legados.
7. Manter endereço opcional para clientes legados.
8. Executar `PRAGMA integrity_check`, `PRAGMA foreign_key_check` e comparar contagens antes/depois.
9. Manter backup e procedimento de rollback até a validação funcional.

## API

- `GET /api/customers`: preserva o shape atual e acrescenta campos.
- `GET /api/customers/phone-availability?phone=...`: registrado antes da rota dinâmica.
- `GET /api/customers/:id?timelineCursor=...&timelineLimit=20`: retorna dossiê; limite máximo de 50 eventos.
- `POST /api/customers`: aceita temporariamente o payload plano atual sem endereço para compatibilidade; o novo `{ personal, address }` exige CEP e número e cria cliente, endereço e reserva em transação.
- `PATCH /api/customers/:id`: atualiza somente campos enviados.
- `PUT /api/customers/:id`: alias temporário que aceita o payload plano atual e preserva campos omitidos.
- `POST /api/customers/:id/optical-profile`: recebe `{ idempotencyKey, profile, prescription?, measurement? }` e salva o lote em transação.
- `POST /api/customers/:id/prescriptions`: adiciona receita sem sobrescrever histórico.
- `POST /api/customers/:id/measurements`: adiciona medição.
- `POST /api/customers/:id/occurrences`: adiciona ocorrência, adaptação ou resultado de retorno.
- `GET /api/address/cep/:cep`: proxy para consulta de CEP.

As rotas atuais de `/api/prescriptions` continuarão disponíveis durante a transição.

### Respostas e erros

- Criação: `201`.
- Consulta e atualização: `200`.
- Validação: `400`.
- Duplicidade: `409`.
- Ausente: `404`.
- Interno: `500`, sem detalhes técnicos.

Envelope: `{ code, message, fieldErrors?: Record<string, string>, existingCustomer?: { id, name } }`. Campo omitido significa “não alterar” em atualizações; `null` remove apenas campos anuláveis.

A API validará tipos, limites e nulabilidade antes das transações. O `409` também será gerado a partir da reserva única de telefone.

### DTOs de sucesso

- Disponibilidade: `{ available: boolean, existingCustomer?: { id, name } }`.
- CEP: `{ found: boolean, address?: { street?, neighborhood?, city?, state? }, manualAllowed: true }`.
- Cliente criado: `{ customer: CustomerDto, dossierUrl: string }`.
- Dossiê: `{ customer: CustomerDto, address?, indicators, opticalProfile?, prescriptions, measurements, orders, appointments, occurrences, timeline: { items: TimelineEventDto[], nextCursor: string | null } }`; coleções acima de 50 itens terão paginação própria.
- Lote óptico: `{ requestId, replayed: boolean, profileId?, prescriptionId?, measurementId? }`.

`CustomerDto` terá `id`, `name`, `phone`, `email?`, `cpf?`, `birthDate?`, `age?`, `gender?`, `tags`, `preferences?`, `address?`, `createdAt` e `updatedAt`. `address` terá `cep`, `number`, `street?`, `complement?`, `neighborhood?`, `city?` e `state?`.

`TimelineEventDto` terá `type`, `eventId`, `occurredAt`, `title`, `summary`, `status?`, `responsibleName?`, `sourceType` e `sourceId`. Campos opcionais ausentes serão omitidos; não serão enviados como strings vazias.

Indicadores serão determinísticos:

- `lastPurchase`: pedido com maior `date`, desempate por `id`; nulo quando não houver pedido.
- `lastPrescription`: receita com maior `date`, desempate por `id`; nulo quando não houver receita.
- `currentGrade`: receita mais recente não expirada e com `validUntil` ausente ou futura; na ausência, nulo.
- `nextReturn`: agendamento futuro de tipo retorno e status não cancelado com menor `date`, desempate por `id`; nulo quando não houver.

Na primeira chave idempotente, o backend persistirá o hash do payload. A mesma chave e o mesmo hash retornarão o resultado original com `replayed: true`, inclusive após perda da resposta. A mesma chave com payload diferente retornará `409 IDEMPOTENCY_KEY_REUSED`.

Ao alterar o WhatsApp, a API reservará o novo número antes de liberar o antigo, tudo na mesma transação. Conflito cancelará a atualização inteira. A reserva anterior será removida somente após a nova estar garantida, e a timeline registrará a alteração sem expor o número completo.

O hash idempotente será calculado sobre o DTO normalizado e serializado de forma canônica. `PROCESSING` terá lease de 30 segundos e responderá `202` com `Retry-After`; lease expirado poderá ser retomado. `FAILED` poderá ser reprocessado com a mesma chave e payload. `SUCCEEDED` sempre devolverá o resultado persistido.

### CEP

O backend usará um adaptador de provedor substituível, timeout de quatro segundos e nenhum endereço em logs. O frontend cancelará a consulta anterior quando o CEP mudar e descartará respostas referentes a um valor antigo.

## Componentes frontend

- `CustomerRegistrationPage`: etapas, rascunho, validação e envio.
- `RegistrationStepper`: progresso e retorno a etapas válidas.
- `PersonalDataStep`: dados pessoais e disponibilidade do WhatsApp.
- `AddressStep`: CEP automático e fallback manual.
- `OpticalProfileStep`: perfil, receita e medidas.
- `RegistrationReviewStep`: revisão e confirmação.
- `CustomerDossier`: cabeçalho, indicadores, abas e ações.
- `CustomerTimeline`: paginação e histórico unificado.

O formulário usará interfaces TypeScript planas por bloco. O CRM continuará responsável pela lista e busca; cadastro e dossiê terão rotas próprias.

## Validação

- Nome: mínimo de dois caracteres.
- WhatsApp: quantidade válida de dígitos após normalização.
- CPF: opcional, com máscara e dígitos verificadores quando preenchido.
- CEP: oito dígitos.
- Número: obrigatório e textual.
- Data de nascimento: não pode estar no futuro.
- E-mail: validado somente quando preenchido.
- Eixos: inteiros de 0 a 180.
- Esférico: -30,00 a +30,00 D, precisão de 0,25 D.
- Cilíndrico: -10,00 a +10,00 D, precisão de 0,25 D.
- Adição: 0,00 a +4,00 D, precisão de 0,25 D.
- DP: 40 a 80 mm; DNP por olho: 20 a 45 mm.
- Altura: 5 a 50 mm; ponte: 5 a 40 mm; distância vértice: 5 a 30 mm.
- Medidas de DP/DNP exigem referência `FAR` ou `NEAR`.
- Quando DP e ambas as DNP forem informadas, a diferença entre DP e a soma das DNP não poderá exceder 2 mm.

## Testes e aceite

Será adicionada infraestrutura mínima de testes:

- Unitários para normalização, CPF, telefone, CEP e receita.
- Integração Express/Prisma com SQLite temporário descartado por execução.
- Componentes com provedor de CEP falso.
- E2E para cadastro, duplicidade, falha e retentativa óptica, rascunho e linha do tempo.

Cenários obrigatórios:

- Cadastro somente com nome, WhatsApp, CEP e número.
- Cadastro completo com CPF e perfil óptico.
- CEP automático e preenchimento manual após falha.
- Concorrência e duplicidade de WhatsApp retornando `409`.
- Recuperação e expiração do rascunho sem dados sensíveis.
- Cliente criado e lote óptico falhando sem persistência parcial.
- Replay com mesma chave e payload retornando o resultado anterior.
- Mesma chave com payload diferente retornando conflito.
- Atualização sem perda do histórico.
- Linha do tempo paginada, ordenada e com mudanças de status.
- Teclado, foco visível e erros associados aos campos.
- Layout em 390 px, 768 px e 1440 px sem rolagem horizontal.

## Sequência de entrega

1. Backup, baseline, auditoria e migração Prisma.
2. Validadores, normalização e contratos DTO.
3. API de cliente, endereço, CEP e reserva de telefone.
4. API óptica idempotente e timeline append-only.
5. Cadastro guiado e rascunho seguro.
6. Dossiê e linha do tempo.
7. Integração com a lista atual do CRM.
8. Testes, build e validação responsiva.

## Fora do escopo inicial

- Upload de documentos e fotos de receita.
- Assinatura digital.
- Serviços pagos de enriquecimento cadastral.
- Sincronização externa de prontuários.