# OptiCore 360 — produção

## Endereço

`https://opticore.pulsosh.cloud`

## Primeira publicação

1. Criar o volume Docker `opticore-data`.
2. Copiar o banco mockado aprovado para `/app/data/opticore.db` dentro desse volume antes de iniciar a aplicação.
3. Criar o serviço Swarm `sos-opticore` na rede `dokploy-network`, sem publicar portas diretamente.
4. Configurar os rótulos Traefik para `opticore.pulsosh.cloud`, com redirecionamento HTTPS e LetsEncrypt.
5. Confirmar `GET /health`, `GET /api/health` e a interface HTTPS.

## Estado atual

O primeiro deploy usa o serviço Swarm `sos-opticore` e o Traefik instalado pelo Dokploy. O código está no GitHub, mas a conexão do repositório privado ao Dokploy ainda precisa ser autorizada para que commits em `main` publiquem automaticamente.

## Atualizações

```text
alterar localmente
-> npm run build no frontend e backend
-> git commit
-> git push origin main
-> publicar a imagem e atualizar sos-opticore
-> checar https://opticore.pulsosh.cloud/health
```

## Rollback

Publicar a imagem correspondente ao commit anterior e atualizar `sos-opticore`. O volume `opticore-data` não é recriado durante deploys normais; não removê-lo ao fazer rollback.

## Segurança

Esta versão é pública apenas porque usa dados mockados. Antes de inserir dados reais, implementar login, autorização por perfil e uma estratégia de backup antes de manter o domínio aberto.
