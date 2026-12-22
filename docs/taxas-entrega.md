# Frete fixo — Açaí da Hokage

- R$ 5,00 (500 centavos) por pedido no cardápio próprio, independentemente do número de copos ou da distância.
- A sacola apresenta a taxa e o total; o checkout confirma a disponibilidade com o servidor, que recalcula a taxa antes de inserir o pedido.
- O valor do frete é salvo no próprio pedido para preservar o histórico. O valor enviado pelo navegador não é aceito se divergir do servidor.
- O endereço completo continua obrigatório. Não há geocodificação, serviço de mapas ou chave de API para o frete. A loja deve analisar o endereço e a viabilidade antes de aceitar a entrega; o bloqueio automático por raio não faz mais parte desta modalidade.
- A operação interna simulada e os pedidos externos do iFood conservam seu fluxo. O frete fixo aplica-se ao checkout do cardápio próprio.
- Em **Taxas de entrega**, proprietário/gerente pode habilitar ou desabilitar as entregas. A configuração inicial permanece desativada até homologação e autorização de publicação.

## Validação antes de publicar
Executar `node --test test/delivery-rates.test.mjs`, conferir o valor na sacola e na revisão, testar um pedido fictício com vários copos, endereço alterado ou incompleto, confirmação repetida e histórico. Não usar pagamentos, endereços de clientes reais ou pedidos reais durante a homologação.
Publicar Edge Function e HTML de forma coordenada somente após aprovação.
