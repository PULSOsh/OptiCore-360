# Identidade da loja, relatórios e código de barras

## Objetivo

Permitir que o administrador configure a identidade comercial da loja, gerar PDFs de venda e conserto para envio manual pelo usuário e identificar armações com etiqueta/código de barras, inclusive por leitura de câmera no celular durante a venda.

## Identidade da loja

- Criar uma configuração versionada por loja/empresa: nome comercial, logo, endereço, telefone/WhatsApp, e-mail, Instagram e texto de rodapé.
- Apenas Administrador pode editar a identidade; demais usuários podem apenas visualizá-la nos documentos.
- Logo aceita apenas bytes de imagem validados/reencodados, com limite de dimensão/pixels/tamanho; fica em armazenamento privado e é servido apenas após autorização. Não aceitar URL remota, HTML ou SVG não sanitizado.
- A identidade atual é a fonte para novas etiquetas. Ao concluir venda/OS, o documento guarda snapshot imutável de identidade e dados comerciais com versão/hash; reemissões mostram versão/data e nunca sobrescrevem o original.

## Relatórios

- Venda: PDF com identidade da loja, número/data, cliente, itens, descontos, pagamento, garantia, totais e rodapé.
- Conserto: PDF com identidade, número/data, cliente, peça, condição de entrada, defeito, orçamento, estado e previsão.
- PDF é gerado do snapshot imutável; múltiplos pagamentos, parcelas, descontos por item/pedido, arredondamento em centavos, garantia, data em `America/Fortaleza` e estado de cancelamento/estorno são explícitos. Um documento cancelado é marcado como cancelado, não como comprovante ativo.
- Todo texto dinâmico (cliente, defeito, observações, rodapé e endereço) é escapado/sanitizado como texto simples no gerador; nunca tratar dados como HTML, markup ou URL.
- Cada geração cria auditoria com objeto, versão/hash, resultado e ator, sem dados pessoais em URL/log. PDF com PII usa `Cache-Control: no-store` e limite de geração.
- O sistema abre/baixa o PDF. WhatsApp e e-mail são apenas atalhos manuais; nenhum canal envia anexos automaticamente.
- Documentos são acessíveis apenas a quem tem acesso à respectiva venda/OS.

## Armações e código de barras

- Modelar armação como produto/variante e saldo por loja. SKU é único por loja; barcode possui valor aleatório não enumerável, simbologia Code 128, vínculo com variante, estado e constraint única global, com retry de colisão no servidor. Valor e vínculo são imutáveis após emissão; substituição cria novo código, desativa o anterior e audita a troca.
- Confirmar venda reserva/baixa o saldo em transação condicional, grava `StockMovement` append-only e cria movimento compensatório em cancelamento/estorno; escanear é apenas prévia, nunca garantia de saldo.
- Etiqueta inclui nome/logo reduzido, marca/modelo, preço, SKU e barras, com dimensão física, DPI e zona de silêncio definidos para a etiqueta-alvo; validar leitura após impressão/factory fixture.
- Na venda, busca suporta consulta manual e leitura por câmera. Usar `BarcodeDetector` onde houver suporte e fallback compatível; câmera exige HTTPS/permissão explícita, tem erro claro e entrada manual acessível.

## Segurança e testes

- Todo recurso possui `storeId`; identidade, produtos/variantes/saldos, vendas, OS, documentos, movimentos e auditoria são autorizados por tenant + loja + recurso, impedindo IDOR. Administrador significa administrador da mesma loja/empresa.
- Testar isolamento entre lojas/IDOR, upload malicioso/oversized, geração sem permissão, auditoria de geração com sucesso/falha, snapshot após alterar identidade ou dados comerciais, reemissão que preserva hash/original, PDF por extração de texto/metadata e injeção de HTML/link, barcode inválido/duplicado/inativo/imutável e retry de colisão, corrida no último item e movimento compensatório.
- Validar PDFs em A4 e etiquetas na dimensão física/DPI alvo; testar scanner com fixture/dispositivo compatível, mais permissões/fallback acessível em 390 px.
