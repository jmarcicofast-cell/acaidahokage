# Cupons de desconto — Hokage

Menu **Cupons** do painel: proprietário e gerente podem cadastrar, editar, ativar ou desativar códigos. Configure percentual (1–99%) ou valor fixo, subtotal mínimo, datas de início/fim (incluindo o último dia, horário de Brasília), limite total e por conta. O código fica fixo após o cadastro. Zero ou vazio nos limites significa ilimitado; o padrão do formulário é um uso por cliente. Nenhum código é criado automaticamente.

No link próprio, o cliente entra na conta, monta a sacola, escolhe entrega/retirada, digita o código e clica Aplicar. O servidor recalcula o subtotal de produtos + extras, valida o cupom e retorna o desconto; frete não é descontado. Um cupom por pedido; desconto deve deixar pelo menos um centavo no subtotal dos produtos. Alteração na sacola/recebimento exige reaplicar. O cliente compartilha apenas o código, nunca as regras de administração.

O livro de cupons fica dentro do documento privado da loja, fora do estado enviado aos clientes. O pedido registra o código, valor original, desconto e total líquido; o caixa e a integração de pagamento usam o total líquido. Pedidos pendentes reservam utilizações, recusas/cancelamentos liberam, e pedidos concluídos mantêm a utilização. A confirmação recalcula e valida a cotação; o controle de revisão da loja previne o resgate concorrente do último cupom. Não se aplicam cupons de outros canais nem descontos retroativos.

A atualização não altera configuração de produção ou pagamento. Não requer migração do banco.

Testes: `node --test --experimental-strip-types test/coupons.test.mjs test/coupons-api.test.mjs test/live-pickup-api.test.mjs`.
