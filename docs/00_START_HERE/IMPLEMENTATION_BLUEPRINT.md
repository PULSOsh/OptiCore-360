# Blueprint de implementação

## Primeiro corte vertical
Login → tenant/unidade → Dashboard → Cliente 360 → Receita → Medidas → Venda consultiva → OS.

Esse corte deve usar persistência real, RBAC, auditoria, dados seed e testes E2E. Ele valida produto, design, domínio óptico e arquitetura antes de expandir para todos os módulos.

## Estratégia de componentes
Crie primitives (Button, Input, Card, Sheet, Modal, Table), padrões (PageHeader, FilterBar, DetailPanel, Stepper) e componentes do domínio (PrescriptionGrid, EyeComparison, MeasurementFrame, LensCompatibility, ServiceOrderTimeline).

## Contratos
DTOs e tipos ficam em pacote compartilhado. Snapshots de receita, medidas e produtos são salvos na OS para preservar o histórico.
