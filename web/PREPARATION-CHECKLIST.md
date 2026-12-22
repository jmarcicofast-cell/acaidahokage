# Checklist de preparo por pedido e gestão da equipe

## Preparação
- Em Pedidos, analise e aceite. Ao iniciar o preparo, abre o checklist individualizado de cada copo: sabor, tamanho, nome, todas as escolhas de cremes e complementos e receita obrigatória quando disponível.
- Confira embalagem de papel, colher e guardanapo (uma unidade por copo), Fini (uma unidade por pedido como cortesia inicial) e sacolinha. Confira o endereço registrado, cliente, contato e pagamento.
- Marcações persistem no pedido e só se marca pronto quando 100% conferido. Pedidos antigos usam os dados realmente gravados.

## Usuários
- Na aba Usuários, a proprietária visualiza e busca os membros da equipe, adiciona acesso, edita funções e remove o acesso administrativo com confirmação. A aba Clientes permanece independente.
- A pessoa precisa de uma conta existente com e-mail confirmado; o código fica em Minha conta. O painel não cria senha, não envia convite e não acessa credenciais.
- Funções existentes: administrador, atendimento/preparo, caixa, estoque e entregador. A proprietária mantém acesso total e não pode ser removida pelo painel. Só ela pode administrar a equipe.
- A autorização continua validada na Edge Function. Remover acesso retorna a conta ao perfil cliente sem apagar cadastro. Para alterar o acesso de um entregador em rota, transfira suas entregas antes.
- A nova aba está na versão HTML efetivamente publicada e na fonte mantida. O HTML inclui também a aba Taxas de entrega, que não existia como aba na fonte antiga.

## Validação e publicação
- Reconciliado com a main que desabilitou WhatsApp transacional: aceite/recusa avisam somente no próprio site. Mantém a taxa fixa de R$ 5, login, cadastro, endereço, identidade do catálogo, sacola, estoque e caixa.
- Não reconstrua o HTML a partir do fonte antigo. Atualize primeiro a função hokage-store a partir de web/backend/live/ e publique o HTML do mesmo commit. Sem migração.
- Teste: node --test test/team-panel.test.mjs test/preparation.test.mjs test/order-review.test.mjs test/entregas.test.mjs test/pricing-live.test.mjs web/backend/concurrency.test.mjs test/delivery-rates.test.mjs (34 aprovados); sintaxe dos scripts verificada.
- Três asserções antigas de estoque em test/fluxos.test.mjs e web/backend/access.test.mjs já falhavam na base original e não foram alteradas para esconder falhas. Validação visual autenticada e publicação ainda pendentes.
