# Git Push Workflow

## Objetivo

Padronizar a entrega dos projetos deste workspace: alterações concluídas devem
ser validadas, versionadas e enviadas para `origin/main`.

## Regra

Ao finalizar uma alteração solicitada pelo usuário:

1. Execute as validações proporcionais à mudança.
2. Revise `git status` e o diff antes do commit.
3. Adicione somente arquivos relacionados à tarefa atual.
4. Nunca versione credenciais, arquivos `.env`, bancos locais, tokens ou
   outros dados sensíveis.
5. Crie um commit claro e envie com `git push origin main`.

## Exceções seguras

Interrompa e informe o usuário antes de enviar quando:

- não houver remoto `origin` ou branch `main`;
- a árvore de trabalho incluir arquivos não relacionados e não for possível
  isolá-los com segurança;
- o push for rejeitado, exigir resolução de conflitos ou sugerir force push;
- a validação essencial falhar.

Não use `git push --force` sem autorização explícita do usuário.
