# Agenda inteligente e fluxo médico

## Objetivo

Transformar a agenda mensal simples em um centro operacional para consultas internas e externas, retornos, entregas, ajustes, tarefas e lembretes, com bloqueio de conflitos apenas quando recursos internos forem utilizados.

## Decisões aprovadas

- Uma agenda unificada com visões de dia, semana e mês.
- Filtros por profissional, origem interna/externa, consultor, tipo e situação.
- Médico interno possui agenda própria e bloqueia sobreposição de horário.
- Médico externo permite vários clientes no mesmo horário.
- Consulta externa será controlada da solicitação até a confirmação, realização, recebimento da receita e conclusão.
- Histórico do agendamento será refletido na linha do tempo do cliente.
- Ações importantes usam avisos flutuantes e funcionam no celular.

## Tipos de compromisso

Consulta interna, consulta externa, exame, retorno, entrega, ajuste, prova de armação, tarefa e lembrete. Cada tipo possui duração sugerida, cor e próximos estados permitidos.

## Fluxos

### Interno

SOLICITADO → CONFIRMADO → REALIZADO → CONCLUIDO.

Também permite FALTOU, CANCELADO e REAGENDADO. Ao criar ou reagendar, o backend verifica interseção de horário do profissional e da sala. Conflitos retornam 409 SCHEDULE_CONFLICT.

### Externo

SOLICITADO → AGUARDANDO_CONFIRMACAO → CONFIRMADO → REALIZADO → RECEITA_PENDENTE → CONCLUIDO.

Não existe bloqueio por quantidade no mesmo horário. O compromisso registra médico, clínica, contato, endereço e observações do resultado.

## Modelo de dados

ScheduleProfessional registra nome, origem INTERNAL ou EXTERNAL, especialidade, registro profissional, telefone, e-mail, clínica e endereço. Profissionais podem ser inativados sem perder histórico.

ScheduleLocation registra sala ou equipamento interno, com nome e estado ativo. Só participa do bloqueio quando vinculado a compromisso interno.

Appointment mantém os campos legados e acrescenta fim, duração, origem, profissional, local, consultor, observações, lembrete, autorização de encaixe, etapas temporais, resultado, receita recebida e metadados de auditoria.

## API

- GET /api/appointments com filtros por intervalo, profissional, origem, tipo e situação.
- POST /api/appointments cria compromisso e valida conflito interno.
- PATCH /api/appointments/:id reagenda e atualiza dados.
- PUT /api/appointments/:id/status aplica transições válidas e registra timeline.
- GET e POST /api/schedule/professionals.
- GET e POST /api/schedule/locations.

## Interface

A central possui navegação temporal, indicadores, alternância dia/semana/mês, filtros, calendário colorido e painel lateral. O formulário possui cinco etapas: cliente e tipo; origem e profissional; data, horário, duração e sala; confirmação, lembrete e observações; revisão.

Ao escolher médico externo, aparecem clínica, endereço e contato, e o sistema informa que múltiplos pacientes são permitidos. No interno, horários ocupados ficam indisponíveis.

## Responsividade

- Em 390 px: visão diária como padrão, formulário em coluna e barra de ação fixa.
- Em tablet: semana com colunas roláveis.
- Em desktop: mês/semana e painel lateral simultâneos.
- Nenhuma ação depende de arrastar.
- Sem rolagem horizontal da página.

## Critérios de aceite

- Criar consulta interna e impedir conflito do mesmo profissional.
- Criar várias consultas externas no mesmo horário.
- Avançar consulta externa até receita recebida e conclusão.
- Reagendar, cancelar, marcar falta e registrar resultado.
- Filtrar por profissional, origem, tipo e situação.
- Exibir estados em português.
- Registrar eventos na timeline do cliente.
- Build frontend e backend sem erros.
- Validar 390 px, 768 px e 1440 px.

## Garantias implementadas

- Campos novos de Appointment possuem valores padrão ou são opcionais; o POST legado continua aceitando customerId, title, date e type.
- REAGENDADO não é uma situação persistente: reagendar preserva a situação operacional e cria um evento de auditoria na timeline.
- Criação e reagendamento internos verificam conflito dentro de uma transação SQLite. A operação de escrita serializa a decisão e retorna 409 SCHEDULE_CONFLICT para profissional ou sala ocupados.
- Consultas externas não passam pela verificação de conflito.
- A matriz de transições bloqueia alterações diretas para situações inválidas ou encerradas.
- Testes cobrem payload legado, profissional obrigatório no novo fluxo interno, conflito interno, sobreposição externa e transições do fluxo externo.
