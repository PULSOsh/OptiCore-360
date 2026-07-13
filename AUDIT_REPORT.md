# Relatório de auditoria — VPS Pulso

Data da coleta: 12 de julho de 2026 (UTC)  
Escopo: fase 1, somente leitura. Nenhuma configuração, serviço, pacote, regra de firewall ou arquivo do servidor foi alterado.

## Resumo executivo

A VPS está limpa e tem capacidade adequada para a etapa inicial: Ubuntu 24.04.4 LTS, 2 vCPU, 8 GB de RAM e cerca de 95 GB livres no disco principal. Não há Docker, Dokploy, proxy web, containers ou aplicações instalados. As portas de HTTP/HTTPS/Dokploy estão livres.

O risco prioritário é de exposição: o firewall UFW está inativo e o SSH permite login de `root` com senha. Há somente a porta 22 aberta, mas ela está desprotegida contra tentativas repetidas de autenticação. Ainda não há uma chave SSH autorizada nem usuário administrativo separado.

## Inventário coletado

| Área | Estado |
| --- | --- |
| Hostname | `srv1822248` |
| Sistema | Ubuntu Server 24.04.4 LTS (Noble), kernel `6.8.0-134-generic` |
| Virtualização | KVM |
| CPU | 2 vCPU — AMD EPYC 9354P |
| Memória | 7,8 GiB total; aproximadamente 7,3 GiB disponíveis |
| Swap | Ausente |
| Armazenamento | disco de 100 GB; `/` em ext4 com 96 GB, 1,1 GB usados e 95 GB livres |
| Timezone | `Etc/UTC`; relógio sincronizado; NTP ativo |
| Usuários administrativos | Apenas `root`; grupo `sudo` sem membros |
| Chaves autorizadas | `/root/.ssh/authorized_keys` existe, mas está vazio |
| SSH | Porta 22; `PermitRootLogin yes`; `PasswordAuthentication yes`; chaves públicas habilitadas; `MaxAuthTries 6`; X11 forwarding habilitado |
| Portas públicas | Somente SSH TCP/22 (IPv4 e IPv6) |
| Portas 80, 443, 3000 | Livres |
| Firewall | UFW instalado, mas inativo; políticas padrão do iptables em ACCEPT; sem regras nftables |
| Atualizações pendentes | 3 atualizações do Plymouth, sem correções de segurança identificadas na simulação |
| Docker / Compose | Não instalados |
| Nginx / Apache / Traefik / Dokploy | Não instalados |
| Containers / imagens / volumes / redes | Inexistentes — Docker não está instalado |
| Serviços adicionais | `monarx-agent` em execução (fornecedor); `unattended-upgrades`, `cron`, `rsyslog`, `systemd-timesyncd` e `logrotate` habilitados |
| Dados a preservar | Nenhum dado de aplicação identificado; `/etc` ocupa 5,5 MB, `/var` 361 MB e `/usr` 749 MB |

## Riscos encontrados

1. **Crítico — SSH exposto com root e senha.** Qualquer ataque de força bruta pode tentar diretamente uma conta privilegiada. A migração precisa ser em duas sessões: criar `pulso`, instalar a chave e validar um novo login antes de restringir root/senha.
2. **Alto — firewall inativo.** Hoje há somente SSH escutando, mas novos serviços publicados por Docker podem ficar acessíveis se não forem desenhados e filtrados corretamente.
3. **Médio — sem swap.** Para builds e aplicações Node em 2 vCPU, um swapfile de 2 GB reduz o risco de encerramentos por falta de memória. Não substitui limites de memória nos containers.
4. **Baixo — hostname e timezone genéricos.** Afetam organização e logs, mas não a disponibilidade.
5. **Baixo — atualizações pendentes.** São três atualizações de Plymouth; podem ser aplicadas na etapa de manutenção sem reinicialização planejada. Uma eventual atualização futura de kernel exigirá confirmação antes de reiniciar.

## Mudanças recomendadas — próxima etapa proposta

1. Criar o repositório `pulso-infra` com scripts idempotentes, documentação e arquivos de exemplo, sem segredos.
2. Aplicar manutenção básica: atualizar índices/pacotes, instalar utilitários essenciais, configurar hostname/timezone e confirmar NTP.
3. Criar swapfile de 2 GB caso continue ausente; configurar rotação e limites de logs do Docker.
4. Criar o usuário administrativo `pulso`, adicionar a chave pública que você fornecer e abrir uma segunda sessão SSH de teste. **Root e senha permanecem ativos nesta etapa.**
5. Configurar UFW para SSH, 80, 443 e 3000 temporariamente, com limite de SSH; definir as proteções de `DOCKER-USER` antes de publicar aplicações.
6. Somente após sua confirmação de que a sessão de `pulso` por chave funciona: desativar login root, senha SSH e X11 forwarding; considerar Fail2ban.
7. Depois, e apenas com nova aprovação, instalar Docker e Dokploy pela documentação oficial estável, validar Swarm/Traefik e preparar o domínio.

## Comandos planejados e impacto

| Etapa | Exemplos de comandos | Impacto e risco | Rollback |
| --- | --- | --- | --- |
| Pacotes | `apt-get update`, `apt-get upgrade`, `apt-get install ...` | Altera pacotes; uma atualização futura pode demandar reboot, que não será feito sem aprovação | versões anteriores via cache/apt quando disponíveis; snapshots do provedor são recomendados antes de manutenção ampla |
| Identidade/tempo | `hostnamectl set-hostname`, `timedatectl set-timezone America/Fortaleza` | Altera identificação e timestamps locais | restaurar hostname e `Etc/UTC` |
| Usuário/chave | `adduser pulso`, `usermod -aG sudo pulso`, instalação de `authorized_keys` | Cria uma conta privilegiada; não remove o acesso atual | `deluser --remove-home pulso` somente se não houver dados; remover chave criada |
| Swap | `fallocate`, `mkswap`, `swapon`, entrada em `/etc/fstab` | Reserva 2 GB do disco e ativa memória virtual | `swapoff`, remover entrada e arquivo após confirmar que não está em uso |
| Firewall | `ufw default deny incoming`, regras para 22/80/443/3000 | Uma regra errada pode bloquear SSH; será aplicado com sessão root de recuperação aberta e validação imediata | `ufw disable` ou restaurar regras salvas |
| SSH endurecido | `sshd -t`, arquivo em `sshd_config.d`, `systemctl reload ssh` | Pode bloquear novos logins se feito antes do teste | manter sessão root aberta, restaurar backup do arquivo e recarregar SSH |
| Docker/Dokploy | instalação oficial estável, validações de portas e Swarm | Cria serviços, redes e regras de firewall; será feita somente em fase posterior aprovada | desinstalação e remoção somente após listar recursos e receber autorização explícita |

## Condições antes de qualquer endurecimento de SSH

- Você deve fornecer a **chave pública** para o usuário `pulso` (por exemplo, o conteúdo de um arquivo `.pub`).
- Uma segunda sessão deve autenticar como `pulso` usando essa chave e executar `sudo -v` com sucesso.
- A sessão root atual deve permanecer aberta até a confirmação do teste.
- Nenhum login root, senha ou configuração de recuperação será removido antes dessa confirmação.

## Situação final da fase 1

A auditoria está concluída. O servidor não recebeu alterações. A recomendação é aprovar a preparação do repositório e a configuração básica, deixando as mudanças que restringem SSH condicionadas ao teste de chave e mantendo a instalação do Dokploy para uma aprovação posterior, como solicitado.
