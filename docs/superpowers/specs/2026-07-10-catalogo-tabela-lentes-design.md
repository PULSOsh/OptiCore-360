# Catálogo e tabela de preços de lentes

## Objetivo

Criar um catálogo comercial de armações, serviços e lentes, com uma grade de preços finais ao cliente baseada nas especificações técnicas da receita. O fluxo de vendas deve sugerir somente lentes compatíveis e inserir o preço escolhido automaticamente.

## Escopo

- Cadastro e busca de armações, serviços e lentes.
- Grade de lentes por fornecedor, produto, índice, design, código e faixas técnicas.
- Uma coluna de preço final por tratamento disponível.
- Consulta de compatibilidade a partir da receita vinculada à venda.
- Inclusão da lente/tratamento escolhido como item comercial normal, preservando desconto e garantia.

## Grade de lentes

Cada linha representa uma combinação técnica comercializável: fornecedor, família, produto, índice, design, código, corredor, altura mínima, limite mínimo/máximo de esférico, cilíndrico e adição, situação ativa e observações.

Cada tratamento é uma opção filha da linha, com nome, código opcional e preço final em centavos. Assim a interface apresenta a tabela no formato do laboratório: especificação fixa à esquerda e tratamentos/preços à direita. A loja define os preços finais; não há cálculo de margem nesta entrega.

## Compatibilidade

A venda exige receita vinculada para consultar lentes. Para cada olho, considera valor absoluto de esférico e cilíndrico e a adição quando houver. Uma linha é compatível quando ambos os olhos estiverem dentro das faixas configuradas; a comparação usa o maior valor absoluto necessário entre OD/OE. Corredor e altura mínima são avisos comerciais, pois a medida pode ainda não estar disponível. O consultor pode pesquisar no catálogo completo, mas uma lente incompatível exibe justificativa e não pode ser adicionada sem uma liberação futura de administrador.

## Experiência

A rota de catálogo oferece abas Armações, Serviços e Tabela de lentes. Armações e serviços reutilizam o padrão de cadastro do estoque. A tabela de lentes possui busca, filtro por fornecedor/índice/design, visão em grade e formulário em página própria para criar ou editar uma linha com os tratamentos. Na etapa Produtos da venda, após a receita, um seletor abre sugestões compatíveis, mostra o tratamento e o preço final e adiciona um item `LENS` já precificado.

## Modelo de dados

`InventoryItem` continua atendendo armações e itens físicos. Criar `ServiceCatalogItem` para serviços com nome, código, prazo, preço final, garantia e ativo. Criar `LensPriceTable` para a especificação e `LensTreatmentPrice` para os tratamentos e preços. Valores novos usam `Int` em centavos. O item da venda mantém descrição e preço como fotografia comercial, sem depender de mudança posterior na tabela.

## API

- CRUD de serviços em `/api/catalog/services`.
- CRUD da tabela e tratamentos em `/api/catalog/lenses`.
- `POST /api/catalog/lenses/match` recebe receita e retorna linhas/tratamentos compatíveis com razões de incompatibilidade.
- O catálogo de vendas existente passa a entregar armações/serviços e a consulta de lentes ocorre pelo endpoint de compatibilidade.

## Regras e aceite

- Preço e intervalos não aceitam negativos; mínimo não pode superar máximo.
- Uma tabela inativa não aparece como sugestão de venda.
- Toda combinação de tratamento deve ter preço final.
- Venda com receita dentro da faixa adiciona lente e tratamento com o preço correto.
- Receita fora da faixa não gera opção selecionável.
- Build frontend e TypeScript backend devem passar.
## Complementos de regra

- A API recebe receita com esférico, cilíndrico e adição numéricos por olho. Faixas são inclusivas e comparadas com valores absolutos, arredondados a 0,25 dioptria.
- A linha declara `requiresAddition`. Quando falso, adição não é considerada; quando verdadeiro, receita sem adição é incompatível e a maior adição entre os olhos deve caber na faixa.
- `LensTreatmentPrice` tem `active`; somente tratamentos e linhas ativos retornam em sugestões. Desativar mantém o histórico das vendas já criadas, mas bloqueia novas seleções.
- A criação ou atualização de item `LENS` pela venda deve receber `lensTableId`, `treatmentId` e receita vinculada; o serviço recalcula a compatibilidade e grava descrição/preço fotografados. Qualquer tentativa incompatível retorna `LENS_NOT_COMPATIBLE`.
- A chave técnica evita duplicidade por fornecedor, produto, índice, design, código e mesmas faixas. CRUD/match retornam `VALIDATION_ERROR`, `NOT_FOUND` ou `CONFLICT`.
