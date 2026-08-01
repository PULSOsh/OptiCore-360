# OptiCore 360 — Design Master Package v4

Este pacote é a fonte de verdade para iniciar o desenvolvimento do **OptiCore 360**, um ERP SaaS especializado no mercado óptico. Ele reúne produto, UX/UI, protótipo navegável, especificações técnicas, starter code, roadmap, critérios de aceite, identidade e instruções para agentes de IA.

## Comece por aqui

1. Leia `00_START_HERE/MASTER_INSTRUCTION.md`.
2. Abra `03_PROTOTYPE/index.html` ou execute `INICIAR_PREVIEW_WINDOWS.bat`.
3. Consulte `02_UX_UI/DESIGN_BRIEF.md` antes de alterar qualquer tela.
4. Use `01_PRODUCT/SOURCE_OF_TRUTH.md` para decisões de produto.
5. Use `04_TECHNICAL/ARCHITECTURE.md` e `04_TECHNICAL/database/schema.sql` como base de engenharia.
6. O código em `05_STARTER_CODE` é um scaffold de produção; o preview em `03_PROTOTYPE` funciona sem instalar dependências.

## Regra central

O OptiCore 360 **não pode parecer um ERP genérico**. Toda a experiência deve evidenciar o fluxo óptico:

**Cliente → Receita → Medidas → Armação → Lentes → Compatibilidade → Orçamento → Venda → Ordem de Serviço → Laboratório → Montagem → Conferência → Entrega → Adaptação → Pós-venda.**

## Execução do preview

- Windows: execute `INICIAR_PREVIEW_WINDOWS.bat`.
- Linux/macOS: execute `./iniciar-preview.sh`.
- Alternativa: abra `03_PROTOTYPE/index.html` diretamente.

O preview é demonstrativo, com dados fictícios. Não possui autenticação, persistência, cobrança ou emissão fiscal real.
