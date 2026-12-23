# Retirada na loja

No checkout público, o cliente escolhe delivery (taxa fixa vigente de R$ 5,00) ou retirada gratuita na Rua Jabaíra, 342, casa A, Oswaldo Cruz, Rio de Janeiro. O servidor calcula o frete e valida a modalidade da cotação. A conta e o cadastro continuam obrigatórios; não há novo campo obrigatório de endereço no checkout de retirada.

Pedidos de retirada permanecem no fluxo de análise (aceitar ou recusar), preparo e checklist. Ao ficar pronto, o cliente vê **Pronto para retirada**, sem rastreio de entregador. A loja confirma a retirada apenas após entregar ao cliente, confirma o recebimento quando aplicável e o valor entra uma vez no caixa. Pedidos de retirada nunca entram nas rotas.

## Validação

`node --test test/pickup.test.mjs` com Node 24. Não cria pedidos reais. O recurso não altera a configuração de produção nem habilita pagamentos.
