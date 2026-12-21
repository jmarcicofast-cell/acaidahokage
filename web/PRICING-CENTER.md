# Precificação por peso

Acesse **Gestão → Precificação** com a conta de proprietário ou gerente. É uma ferramenta interna; o cardápio público não exibe os custos.

## Receber notas

1. Cadastre o insumo no estoque, na unidade correta: g para ingredientes, un para embalagens e acessórios.
2. Abra **Registrar compra** (ou **Dar entrada** na linha do insumo). Selecione o item, fornecedor, data da nota, quantidade total e valor total da linha. Registre as taxas extras rateadas (não duplique o frete de uma nota entre as linhas).
3. Confirme somente compras que ainda não deram entrada no estoque. A tela usa a ação já validada `buy/editItem/new` no GitHub Pages, com chave idempotente e versão do histórico. A prévia antiga do Sites usa `buy/receive`, com a data corrente.
4. O custo médio é recalculado automaticamente a partir de `state.buying.receipts`. Correções de uma reposição alteram a mesma nota, sem duplicar o estoque.

Cotações, encomendas e compras avulsas da área Fornecedores não são entradas físicas precificadas; não são somadas, para evitar contagem dupla. Movimentos de reposição sem valor são sinalizados, não tratados como gratuitos. O histórico existente é reaproveitado; não é necessário resalvar compras já recebidas.

## Como é calculado

- Custo médio histórico de ingredientes = soma do valor total (incluindo extras) das entradas selecionadas em gramas / soma dos gramas efetivamente comprados. Não é o custo contábil do estoque remanescente nem o preço da última compra.
- Por insumo, a mesma regra usa somente as entradas daquele item. Itens em unidades são separados e têm média por unidade, mesmo quando possuem peso de referência.
- Custo estimado por copo = custo médio por grama × peso líquido / (1 − perda percentual) + embalagens e acessórios + despesas por unidade.
- Preço sugerido = custo estimado / (1 − margem desejada − taxas percentuais do canal). Arredondado para cima ao centavo. Percentuais de cada canal e margem devem ser informados pelo operador. Não há valor presumido para iFood ou 99Food.
- A tabela da ficha técnica calcula o consumo configurado por ingrediente e embalagem com os custos individuais; sinaliza fichas e custos faltantes. Não inclui escolhas opcionais ou despesas não cadastradas.

A calculadora é independente do preço publicado: nada é alterado automaticamente no cardápio. Seleções, taxas e pesos do simulador duram enquanto a aba está aberta, e compras ficam persistidas no estoque. A interface ainda não faz OCR/importação de fotos de notas.

## Manutenção e testes

O `index.html` publicado contém uma versão anterior editada diretamente, com funcionalidades que não constam integralmente nos fontes atuais. A integração do painel foi feita de forma cirúrgica no HTML e também nos fontes `app/page.tsx` e `web/main.jsx`, sem substituir o bundle vigente. Não regenere o bundle sem reconciliar as alterações anteriores do checkout.

Execute `node --test test/pricing-center.test.mjs test/pricing-live.test.mjs` com Node 24.
