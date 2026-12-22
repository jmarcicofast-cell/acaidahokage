# Análise dos pedidos e notificações transacionais

## Fluxo
- Pedidos recém-recebidos ficam em **Recebidos → Aguardando análise**. A loja abre o pedido para conferir copos, complementos, endereço, forma de pagamento e total.
- Proprietário, gerente e atendimento podem aceitar ou recusar. Aceitar mantém o pedido na fila, com indicação de aguardando preparo; iniciar o preparo é uma ação separada.
- A recusa exige uma justificativa de 1 a 500 caracteres. O pedido vai ao histórico como **Recusado**, sem lançar venda e liberando a reserva de estoque ainda não consumida. A decisão não pode ser alterada ou repetida com outro motivo.
- A decisão e a mensagem são gravadas juntas. O cliente acompanha em **Meus pedidos** e recebe a atualização quando a página está ativa (a consulta existente é de até 10 segundos).
- Os dez perfis de demonstração receberam nomes e endereços genéricos; as coordenadas relativas e taxas fictícias permanecem, e os dados de entrega do perfil autenticado não mudam.
- O caixa continua registrando a venda somente ao concluir a entrega. Pedidos anteriores já em preparo, entrega ou conclusão mantêm o estado; antigos pedidos ainda recebidos precisam de análise.

## WhatsApp Business Platform (Cloud API)

No checkout autenticado, o cliente pode autorizar avisos transacionais do pedido por WhatsApp. Isso é independente das campanhas de marketing. O servidor valida o número contra o perfil autenticado e a autorização é vinculada ao pedido quando ele é criado. Pedidos antigos sem consentimento, perfis fictícios e simulações manuais de iFood ou agente não geram WhatsApp.

Crie e obtenha aprovação para dois modelos **Utility**, idioma **Português (Brasil) (pt_BR)**, com parâmetros posicionais:

- `hokage_pedido_aceito`: “Olá! Seu pedido #{{1}} foi aceito pelo Açaí da Hokage. Em breve iniciaremos o preparo. Acompanhe no site.”
- `hokage_pedido_recusado`: “Olá! Não foi possível aceitar seu pedido #{{1}} do Açaí da Hokage. Motivo: {{2}}. Agradecemos a compreensão.”

Configure **somente nos secrets da Edge Function** (não exponha token no HTML ou repositório):

| Secret | Valor |
| --- | --- |
| HOKAGE_WHATSAPP_ENABLED | false até a validação; true somente em ambiente autorizado |
| WHATSAPP_GRAPH_VERSION | versão da Graph API habilitada na conta, incluindo o v |
| WHATSAPP_PHONE_NUMBER_ID | ID numérico do número do WhatsApp Business |
| WHATSAPP_ACCESS_TOKEN | token de acesso da Meta com permissão de envio |
| WHATSAPP_ACCEPT_TEMPLATE | nome do modelo de aceite aprovado |
| WHATSAPP_REJECT_TEMPLATE | nome do modelo de recusa aprovado |

A API é chamada somente após o commit atômico da decisão e da reserva do envio. O painel mostra sem autorização, ainda não configurado, envio não aceito, envio não confirmado ou enviado à API. Uma resposta bem-sucedida da API não significa que a mensagem já chegou ao aparelho; confirmação de entrega/leitura exigiria webhook. A recusa ou o aceite permanece salvo mesmo com falha de rede. Reenvio manual só é permitido para falha explícita ou integração não configurada. Timeout, resposta ambígua ou envio interrompido ficam para conferência manual, evitando duplicidade; não reenviar cegamente.

Documentação oficial: https://developers.facebook.com/documentation/business-messaging/whatsapp/overview

## Publicação e validação

- Atualize primeiro `hokage-store` usando `web/backend/live/` (inclui personalização e os novos avisos); então publique o `index.html` desta alteração. O código base em `web/backend/` também mantém o fluxo. Não recompile o HTML a partir das fontes antigas, pois isso perderia mudanças posteriores de checkout.
- Não requer migração da tabela JSON `hokage_simulation`. A função existente `hokage_profile` precisa estar presente no Supabase. Não altera pagamentos, integração iFood, taxas, estoque ou caixa além das regras de recusa.
- Execute `node --test test/order-review.test.mjs test/order-whatsapp.test.mjs web/backend/concurrency.test.mjs`.
- Em ambiente de teste: crie conta, cadastre número autorizado, monte um carrinho e confirme com opt-in; em outra conta de atendimento verifique aceite, recusa com campo obrigatório, motivo no cliente e estoque. Repita com opt-in desativado, chamadas concorrentes, integração desativada e erro da API. Só depois habilite o envio com um número de teste permitido pela Meta e confirme recebimento.
- Nenhum pedido real, mensagem real ou deploy foi habilitado por esta alteração.
