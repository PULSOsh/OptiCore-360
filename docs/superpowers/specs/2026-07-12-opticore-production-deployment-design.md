# OptiCore 360 — Deploy de produção

## Objetivo

Publicar a versão demonstrativa do OptiCore 360 em `https://opticore.pulsosh.cloud`, com frontend e API no mesmo domínio e sem portas de aplicação expostas diretamente na VPS.

## Escopo aprovado

- Dados mockados podem ser públicos nesta primeira versão.
- O banco SQLite atual será copiado para um volume persistente na VPS.
- O frontend React/Vite e a API Express serão distribuídos no mesmo contêiner de produção.
- A API ficará disponível apenas pelo caminho `/api` do domínio principal.
- O health check ficará em `/health`.
- O Dokploy fará o roteamento HTTPS por Traefik.
- Evoluções devem seguir `repositório Git -> GitHub -> main -> Dokploy`, nunca edição manual dentro da VPS.

## Arquitetura

```text
Internet
  -> Cloudflare/DNS
  -> Traefik (Dokploy)
  -> opticore.pulsosh.cloud
  -> Contêiner OptiCore
       - Express API em /api
       - arquivos estáticos do React
       - SQLite em /app/data/opticore.db
```

O banco não terá porta publicada e o contêiner não terá portas expostas diretamente no host. Somente o Traefik receberá tráfego HTTP e HTTPS.

## Alterações necessárias no código

1. Centralizar a origem da API do frontend para que, em produção, use a mesma origem do navegador.
2. Fazer o Express servir o build do frontend e preservar as rotas `/api` e `/health`.
3. Adicionar scripts consistentes de build e execução ao backend.
4. Criar Dockerfile multi-stage e `.dockerignore` na raiz.
5. Criar uma configuração de deploy do Dokploy com volume persistente para o SQLite.

## Segurança e operação

- Nesta versão pública, não haverá autenticação porque os dados são mockados por decisão do proprietário.
- Quando dados reais forem usados, a publicação pública deve ser substituída por autenticação, perfis e autorização antes de qualquer migração.
- Variáveis de produção ficam no Dokploy; não entram no Git.
- Builds serão limitados a uma execução por vez, compatível com a VPS KVM2.

## Validação

- Build do frontend e backend conclui sem erros.
- `GET /health` retorna 200.
- Interface abre por HTTPS em `opticore.pulsosh.cloud`.
- Chamadas do frontend para `/api` funcionam sem `localhost`.
- Reinício do contêiner não apaga o banco SQLite persistente.
- Nenhuma porta adicional além de 80/443 é publicada pela aplicação.

## Fora do escopo

- Migração para Supabase/PostgreSQL.
- Login, perfis e permissões.
- Dados reais da Ótica SOS.
- Backup externo.
- Automação n8n, IA e integrações externas.
