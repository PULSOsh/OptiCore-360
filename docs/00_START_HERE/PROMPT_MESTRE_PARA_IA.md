# Prompt mestre para iniciar a construção

Construa o OptiCore 360 seguindo integralmente a `MASTER_INSTRUCTION.md`. Antes de implementar, leia a fonte de verdade, o design brief, o catálogo de telas, a arquitetura e o protótipo.

Comece pela fundação multi-tenant e pelo design system. Em seguida implemente, nesta ordem:

1. Autenticação, empresa, unidades, perfis, permissões e auditoria;
2. Dashboard do proprietário em 1440 × 900;
3. Clientes e Cliente 360;
4. Receita óptica e comparação OD/OE;
5. Medidas e centragem;
6. Catálogo de armações e lentes;
7. Compatibilidade entre receita, armação, medidas e lentes;
8. Venda consultiva e orçamento;
9. Estoque e ordens de serviço;
10. Financeiro, CRM e demais módulos.

Regras obrigatórias:
- nunca criar um ERP genérico;
- nunca misturar dados entre tenants;
- manter o tema claro, verde/teal/bege e o visual premium definido;
- usar componentes reutilizáveis e tokens;
- gerar estados de loading, vazio, erro, sucesso e permissão;
- validar acessibilidade e responsividade;
- manter a IA apenas como recomendação;
- não afirmar que dados demonstrativos ou integrações simuladas são de produção.

Para cada etapa, entregue: plano, arquivos alterados, migração, testes, critérios de aceite e riscos. Não avance quando houver erro de domínio óptico ou isolamento multi-tenant.
