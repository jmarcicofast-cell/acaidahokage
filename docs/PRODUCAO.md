# Implantação da operação real — Açaí da Hokage

**Alterações preparadas; não publicar diretamente sem homologar.** O GitHub Pages serve um HTML compilado com mudanças posteriores aos fontes antigos. O HTML desta alteração foi modificado de forma localizada para manter o cardápio, fotos, personalização, CEP, cadastro e painel existentes.

## Fluxo da operação
- Frete fixo de R$ 5,00 por pedido. O endereço completo é obrigatório; proprietário, gerente ou atendimento conferem a viabilidade antes de aceitar.
- **Pix/cartão online:** depois de aceitar o pedido, o cliente abre o Checkout Pro do Mercado Pago a partir de Meus pedidos. O valor é calculado no servidor; não armazenamos número de cartão nem CVV. Não se confia em parâmetros de retorno do navegador.
- O backend usa a Orders API do Checkout Pro, uma chave de idempotência por pedido, consulta autenticada à API e webhook com HMAC. Apenas o estado processado/acreditado, com valor integral, moeda BRL e referência verificada, libera o preparo. Pagamentos por Pix ou cartão são identificados no retorno da API.
- **Dinheiro/cartão na entrega:** o entregador ou a loja deve confirmar recebimento antes de concluir e registrar a venda. A maquininha de cartão na entrega é independente do checkout online.
- Simulações manuais do iFood/agente ficam bloqueadas na produção. A integração oficial do iFood é outro trabalho.
- Os circuitos fictícios são substituídos no painel de produção pela seleção e ordenação manual dos endereços reais, com links que abrem cada endereço no Google Maps. GPS ao vivo já existente permanece. Não há cálculo automático de melhor rota real nesta primeira versão.
- Cancelamentos de cobranças iniciadas: o responsável cancela ou reembolsa no painel Mercado Pago e atualiza o pagamento no pedido; o servidor impede cancelar uma cobrança pendente ou paga sem conciliação. Reembolsos após entrega são sinalizados; precisam de conciliação contábil manual. Limite inicial de 1 parcela; revisar antes de habilitar o parcelamento.

## Pré-requisitos / segredos
1. Conectar o projeto Supabase existente. Comparar o estado implantado das funções `hokage-store` e `hokage-menu` com o código atual, antes de atualizar. Não compartilhar credenciais no repositório nem no chat.
2. Criar ou escolher a aplicação Checkout Pro (Orders API) da loja no Mercado Pago Developers; confirmar Pix, cartão, BRL e conta recebedora. Realizar homologação com credenciais de teste em **ambiente separado**; o código de produção recusa identificadores de order de teste.
3. Configurar no cofre do Supabase: `MP_ACCESS_TOKEN` (Access Token de produção), `MP_WEBHOOK_SECRET` (assinatura secreta das notificações) e `HOKAGE_PRODUCTION_ENABLED` inicialmente `false`.
4. URL do webhook: `https://<projeto>.supabase.co/functions/v1/hokage-store?mp=1`. Na aplicação do Mercado Pago, selecionar notificações de Orders (orders_v2) e configurar a URL de produção; testar assinatura e consulta. Gateway JWT da função `hokage-store`: desativar a validação automática para receber o webhook externo, pois o handler autentica todos os outros requests via Supabase Auth e valida o webhook com HMAC. Não desativar autenticação em outras funções desnecessariamente.

## Corte de produção
1. Manter a entrega desativada no painel. Conferir os estados de estoque, compras e fornecedores com o usuário; fazer backup privado e inspecionar se há registros reais misturados. O script `web/backend/production-cutover.sql` cria snapshot restrito de rollback, remove os pedidos, endereços vinculados aos pedidos, caixa e fechamentos antigos, desfaz a baixa de estoque associada aos pedidos removidos e **mantém** o cardápio e cadastros, equipe, fornecedores, compras e movimentações de estoque não ligadas a pedidos. Não muda autenticações nem reinicia numeração de pedidos. Não executar novamente na produção.
2. Atualizar a função Supabase `hokage-store` com **todos** os arquivos do diretório `web/backend/live/`, mantendo imports relativos. Atualizar também `hokage-menu` (usar `web/backend/hokage-menu.ts` como entrada, com os módulos compatíveis que usa). Conferir RLS, origem e permissões do GPS existentes.
3. Validar o corte em cópia de banco. Só então executar a migração de corte acima na loja real, ainda com entregas fechadas, e publicar o HTML desta alteração no GitHub Pages. Verificar o menu e os perfis autenticados.
4. Após teste ponta a ponta e configuração das credenciais, ativar `HOKAGE_PRODUCTION_ENABLED=true` e habilitar a entrega em Taxas de entrega. Confirmar que o catálogo não exibe **Modo teste** e verificar as três opções de pagamento. Não criar um pagamento real sem autorização específica.

## Validação
- `node --test test/production.test.mjs test/delivery-rates.test.mjs test/pricing-live.test.mjs`
- Testar recusa antes do pagamento, aceitação, tentativas duplicadas, Pix pendente, aprovado, cartão recusado, webhook falso, webhook repetido, pedido de outro cliente, reembolso, dinheiro/cartão na entrega, GPS, baixa e caixa.
- A API externa real e a SQL de corte devem ser homologadas antes de ativar; os testes locais usam dados de exemplo e respostas simuladas.
- O teste antigo `test/order-customizer.test.mjs` verifica igualdade exata com o fonte de um componente já desatualizado antes desta mudança (o README registra a divergência); não reconstruir o site com esses fontes antigos.

Referências oficiais: [Checkout Pro Orders](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-orders/overview), [criar ordem](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-orders/create-order), [status](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-orders/payment-management/status/order-status), [webhooks](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-orders/resources/notifications/webhooks).
