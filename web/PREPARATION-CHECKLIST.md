# Checklist de preparo por pedido

- Em Pedidos, analise e aceite. Ao iniciar o preparo, abre o checklist de cada copo com sabor, tamanho, nome, todas as escolhas registradas e receita obrigatória quando disponível.
- A embalagem exige uma embalagem de papel, uma colher e um guardanapo por copo; Fini (uma unidade por pedido como cortesia inicial) e sacolinha. Ajustar as quantidades operacionais conforme necessidade.
- Confira a identificação para entrega e o endereço cadastrado (rua, número, complemento, bairro e CEP quando disponíveis), cliente, contato e pagamento.
- A marcação é persistida no pedido, com acesso restrito à equipe autorizada. O servidor impede marcar pronto enquanto houver pendências. Pedidos antigos usam dados efetivamente registrados, sem inventar opções ausentes.
- Preserva a taxa de entrega fixa de R$ 5 e a proteção de checkout. Não movimenta estoque ou caixa adicionalmente ao marcar itens.
- Publicação: atualizar primeiro a função hokage-store com web/backend/live/ e depois publicar o index.html do mesmo commit. Não reconstruir a partir de fontes antigas; manter checkout, Google, cadastro, endereço, sacola e WhatsApp. Não requer migração.
- Testes executados: node --test test/preparation.test.mjs test/order-review.test.mjs test/order-whatsapp.test.mjs test/entregas.test.mjs test/pricing-live.test.mjs web/backend/concurrency.test.mjs test/delivery-rates.test.mjs (32 aprovados). Também foi verificada a sintaxe JS publicada. Três asserções antigas de estoque em test/fluxos.test.mjs e web/backend/access.test.mjs falham igualmente na base anterior; não foram modificadas para ocultar falhas.
- Ainda é preciso aprovar e testar a interface em ambiente autenticado antes de publicar/aceitar pedidos reais.
