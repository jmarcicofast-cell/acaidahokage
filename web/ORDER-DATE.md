# Correção de data e horário dos pedidos

Em Pedidos → detalhes, proprietário e gerente podem corrigir a data de registro e o horário de Brasília, com motivo obrigatório. O registro original e todas as correções (autor, horário, antes/depois e motivo) são mantidos no pedido. O histórico é administrativo. O quadro, contagem de pedidos e histórico usam a data corrigida; o horário real da aceitação, preparo, entrega/retirada, pagamento, vendas pelo caixa e estoque permanecem intactos. O horário de conclusão/cancelamento é apresentado separadamente, sem edição. Não se aceitam datas futuras, datas inexistentes nem alterações concorrentes. Pedidos já concluídos ou cancelados também podem ter a data de registro corrigida.

A ação orderDate usa a mesma gravação por revisão da loja existente, sem migração do banco. Teste: node --test test/order-date.test.mjs. A interface web/order-date-panel.js é importada pelo bundle publicado e pela origem app/page.tsx.
