# Identidade da loja, relatórios e código de barras

## Objetivo

Permitir que o administrador configure a identidade comercial da loja, gerar PDFs de venda e conserto para envio manual pelo usuário e identificar armações com etiqueta/código de barras, inclusive por leitura de câmera no celular durante a venda.

## Identidade da loja

- Criar uma configuração única por loja: nome comercial, logo, endereço, telefone/WhatsApp, e-mail, Instagram e texto de rodapé.
- Apenas Administrador pode editar a identidade; demais usuários podem apenas visualizá-la nos documentos.
- Logo deve aceitar imagem validada por tipo/tamanho, ter fallback com o nome da loja e ser armazenada de forma que o PDF possa incorporá-la.
- A identidade configurada é a fonte única para relatórios e etiquetas; não copiar os dados para cada venda/OS.

## Relatórios

- Venda: PDF com identidade da loja, número/data, cliente, itens, descontos, pagamento, garantia, totais e rodapé.
- Conserto: PDF com identidade, número/data, cliente, peça, condição de entrada, defeito, orçamento, estado e previsão.
- PDF é gerado sob demanda a partir do estado atual da venda/OS; cada geração cria um evento de auditoria com data, usuário e tipo de relatório, sem armazenar dados sensíveis em URL.
- O sistema abre/baixa o PDF. WhatsApp e e-mail são apenas atalhos manuais; nenhum canal envia anexos automaticamente.
- Documentos são acessíveis apenas a quem tem acesso à respectiva venda/OS.

## Armações e código de barras

- Adicionar cadastro de armação ao inventário com SKU único, marca, modelo, cor, preço, estoque e código de barras único.
- O código é gerado no servidor ao criar a armação, é imutável e usa formato Code 128; SKU/código possuem índice único.
- Etiqueta pronta para impressão inclui nome/logo reduzido, marca/modelo, preço, SKU e barras; pode ser aberta em PDF/impressão.
- Na venda, busca de produto suporta consulta manual pelo código e leitura via câmera. A câmera requer permissão explícita, mostra erro claro e mantém entrada manual como alternativa.
- Só inserir item encontrado se estiver ativo e com estoque disponível; a confirmação de venda continua sendo responsável pela baixa de estoque.

## Segurança e testes

- Validar upload, evitar URLs arbitrárias e aplicar controles de tamanho/tipo; uploads e PDFs exigem sessão autorizada.
- Testar autorização administrativa de identidade, conteúdo mínimo de cada relatório, auditoria de geração, unicidade/imutabilidade de código, leitura manual, tratamento de permissão de câmera e venda sem estoque.
- Validar PDFs e etiquetas em impressão/A4 e em 390 px; garantir que a leitura de câmera tenha rótulos, foco e fallback acessível.
