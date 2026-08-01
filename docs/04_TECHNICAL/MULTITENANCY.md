# Estratégia multi-tenant

Entidades raiz: Tenant, Company e Unit. Usuários pertencem ao tenant e recebem vínculos/escopos por unidade.

Toda consulta de negócio deve conter tenant, e toda ação em unidade deve validar o vínculo do usuário. Nunca aceitar `tenant_id` do cliente sem derivá-lo da sessão.

Relatórios consolidados agregam apenas unidades autorizadas. Cache, arquivos, filas e chaves de idempotência também devem ser namespaced pelo tenant.
