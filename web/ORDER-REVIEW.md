# Análise dos pedidos e notificações transacionais

## Fluxo
- Pedidos recém-recebidos ficam em **Recebidos → Aguardando análise**. A loja abre o pedido para conferir copos, complementos, endereço, forma de pagamento e total.
- Proprietário, gerente e atendimento podem aceitar ou recusar. Aceitar mantém o pedido na fila, com indicação de aguardando preparo; iniciar o preparo é uma ação separada.
- A recusa exige uma justificativa de 1 a 500 caracteres. O pedido vai ao histórico como **Recusado**, sem lançar venda e liberando a reserva de estoque ainda não consumida. A decisão não pode ser alterada ou repetida com outro motivo.
- A decisão e a mensagem são gravadas juntas. O cliente acompanha em **Meus pedidos** e recebe a atualização quando a página está ativa (a consulta existente é de até 10 segundos).
- Os dez perfis de demonstração receberam nomes e endereços genéricos; as coordenadas relativas e taxas fictícias permanecem, e os dados de entrega do perfil autenticado não mudam.
- O caixa continua registrando a venda somente ao concluir a entrega. Pedidos anteriores já em preparo, entrega ou conclusão mantêm o estado; antigos pedidos ainda recebidos precisam de análise.

## Avisos exclusivos no site

Não são enviados avisos de aceite ou recusa por WhatsApp. A mensagem e o motivo são exibidos em Meus pedidos, atualizados enquanto a página está aberta. O telefone cadastrado continua disponível para contato e entrega; campanhas de marketing não são alteradas.

## Publicação e validação

- Atualize primeiro `hokage-store` usando `web/backend/live/` (inclui personalização e os novos avisos); então publique o `index.html` desta alteração. O código base em `web/backend/` também mantém o fluxo. Não recompile o HTML a partir das fontes antigas, pois isso perderia mudanças posteriores de checkout.
- Não requer migração da tabela JSON `hokage_simulation`. A função existente `hokage_profile` precisa estar presente no Supabase. Não altera pagamentos, integração iFood, taxas, estoque ou caixa além das regras de recusa.
- Execute `node --test test/order-review.test.mjs web/backend/concurrency.test.mjs`.
- Em ambiente de teste: crie conta, complete o cadastro, monte um carrinho e confirme; em outra conta de atendimento verifique aceite, recusa com campo obrigatório, motivo no cliente e estoque. Repita com chamadas concorrentes e confirme que não há avisos externos.
- Não utilize pedidos reais para validação.
