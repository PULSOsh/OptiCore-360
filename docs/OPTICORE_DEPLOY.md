# OptiCore 360 — produção

## Endereço

`https://opticore.pulsosh.cloud`

## Primeira publicação

1. Criar o volume Docker `opticore-data`.
2. Copiar o banco mockado aprovado para `/app/data/opticore.db` dentro desse volume antes de iniciar a aplicação.
3. Criar a aplicação no projeto `SOS` do Dokploy usando `docker-compose.opticore.yml` e a branch `main`.
4. Configurar o domínio `opticore.pulsosh.cloud` no Dokploy; não publicar portas do serviço diretamente.
5. Confirmar `GET /health`, `GET /api/health` e a interface HTTPS.

## Atualizações

```text
alterar localmente
-> npm run build no frontend e backend
-> git commit
-> git push origin main
-> Dokploy publica
-> checar https://opticore.pulsosh.cloud/health
```

## Rollback

No Dokploy, reimplantar o commit anterior. O volume `opticore-data` não é recriado durante deploys normais; não removê-lo ao fazer rollback.

## Segurança

Esta versão é pública apenas porque usa dados mockados. Antes de inserir dados reais, implementar login, autorização por perfil e uma estratégia de backup antes de manter o domínio aberto.
