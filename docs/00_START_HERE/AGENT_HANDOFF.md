# Handoff para agentes e desenvolvedores

Antes de codificar:
1. Leia `MASTER_INSTRUCTION.md`.
2. Leia `01_PRODUCT/SOURCE_OF_TRUTH.md`.
3. Consulte `02_UX_UI/SCREEN_CATALOG.md` e o protótipo.
4. Não altere regra do domínio óptico sem registrar ADR.
5. Crie componentes no pacote UI antes de duplicar estilos.
6. Toda query deve receber `tenant_id`; a unidade deve ser validada pela permissão do usuário.
7. Toda mutação crítica deve gerar auditoria.
8. Use dados fictícios nos ambientes de demonstração.

## Entrega mínima de uma história

- Código tipado;
- Migração de banco;
- API documentada;
- testes unitários e integração;
- estados de interface;
- responsividade e acessibilidade;
- regra de permissão;
- evento de auditoria;
- documentação atualizada.
