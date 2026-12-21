# Checkout: cupons e Mercado Pago

**Status: ramo de validação, não produção.** O GitHub Pages e a Edge Function de produção não foram modificados. Este ramo inclui a correção anterior do carrinho. Não recompile o HTML a partir das fontes antigas.

## Cupons
Administração → **Cupons** (somente proprietário/gerente). Crie o código, desconto em reais, percentual inteiro ou frete grátis, mínimo de compra, validade e limite de usos opcionais. Desative códigos a qualquer momento. A validade termina às 23h59 no horário de Brasília; códigos não diferenciam maiúsculas/minúsculas. O checkout aceita um cupom por pedido, desconto de produto nunca excede o subtotal, frete grátis desconta somente a entrega, e o limite de usos conta pedidos registrados (inclusive cancelados). Clientes não recebem a lista de códigos. O caixa registra o total líquido ao concluir o pedido de simulação. O mínimo considera o subtotal dos produtos. Valores monetários são inteiros em centavos; o percentual é arredondado para baixo. A cotação não altera estoque ou cupons; a criação usa a revisão atômica do estado e o código é consumido uma única vez.

## Mercado Pago — ambiente restrito de teste
A opção **Testar pagamento online** abre Checkout Bricks dentro da revisão. O SDK oficial fornece os campos de cartão e o backend recebe somente o token e os campos necessários; não armazena número, CVV, documento ou token. Pix pode retornar QR Code e código copia e cola. O backend recalcula o total, valida a identidade e usa uma chave estável de idempotência por tentativa. O status é obtido pela API e não a partir do navegador.

**Não use credenciais de produção.** A API não tem um host separado para teste. Verifique o seletor **Teste** na aplicação Checkout Transparente/Checkout Bricks em sua conta Mercado Pago — não deduza o ambiente pelo prefixo da chave. Crie um usuário de teste dedicado do app e use os dados de cartão de teste da documentação. O endpoint atual somente permite a conta cujo UUID esteja explicitamente configurado. No projeto **de homologação isolado** configure as variáveis pelos segredos da Edge Function:
- `HOKAGE_MP_SANDBOX=enabled`
- `HOKAGE_MP_TESTER_UID`: UUID da conta de cliente de teste
- `MP_TEST_PUBLIC_KEY`: chave pública de teste
- `MP_TEST_ACCESS_TOKEN`: chave privada de teste (nunca publique no GitHub ou HTML)

Sem todas as configurações nenhum pedido de pagamento é enviado. A configuração não é efetuada por este ramo. O resultado de pagamento de teste não altera pedidos, caixa, inventário nem volume de uso de cupons. Não use dados pessoais/cartões reais. Nenhuma chamada de pagamento real foi efetuada pelos testes. Repita o cenário de teste com Pix pendente/aprovado, cartão aprovado, recusado e erro de rede, verificando o valor descontado e que não houve cobrança real.

## Bloqueios para produção
- Definir frete real a partir do endereço/cobertura e substituir a taxa de simulação de R$ 5,00; definir regras para pedido mínimo e reembolso.
- Implementar intenções de pagamento persistentes, idempotência durável entre reinícios e tentativas, reservas/expiração de estoque e cupom e verificação de montante/moeda/conta na aprovação.
- Implementar webhook autenticado do Mercado Pago, conciliação de pagamentos, devoluções, estornos e cancelamentos; impedir preparo/entrega sem pagamento confirmado para Pix/cartão online.
- Homologar no ambiente de teste e aprovar a ativação de produção separadamente. O código desta etapa não permite registrar uma venda de produção a partir do resultado de pagamento de teste.
- Integrar relatórios de recebíveis e taxas do adquirente (valor bruto/líquido, tarifa e repasse), sem confundir os lançamentos na conclusão da entrega.

## Validação
```sh
node --test test/checkout-payments.test.mjs test/cart-persistence.test.mjs
```
Os testes usam as regras de estoque, pedido e caixa do backend e respostas falsas do Mercado Pago. Não use credenciais reais no Node. A publicação requer sincronizar a função `hokage-store` (pasta `web/backend/live`, incluindo a versão já implantada do cadastro de entrega) e o HTML/módulos em ambiente de teste; não há migração nesta etapa.

Referências oficiais:
- https://www.mercadopago.com.br/developers/pt/docs/checkout-bricks/integration-test/test-payment-flow
- https://www.mercadopago.com.br/developers/pt/docs/checkout-bricks/payment-brick/default-rendering
- https://www.mercadopago.com.br/developers/pt/docs/checkout-bricks/payment-brick/payment-submission/pix
- https://www.mercadopago.com.br/developers/pt/docs/checkout-bricks/card-payment-brick/payment-submission
- https://supabase.com/docs/guides/functions/secrets
