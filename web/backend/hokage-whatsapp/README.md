# Atendimento pelo WhatsApp

A função hokage-whatsapp recebe webhooks assinados da Meta e atende o painel com sessão Supabase confirmada de proprietário ou gerente. Aplique profiles.sql depois da criação de hokage_profiles e hokage_wa. Publique index.ts e menu.ts juntos, mantendo a autenticação dentro da função. Execute node --test test.mjs com Node 24.

## Ativação

Mantenha WA_ACTIVE=false durante o cadastro do canal. Se a loja usa o aplicativo no celular, confirme a elegibilidade para coexistência e o suporte a webhook e envio pela Cloud API antes de conectar o número. Evite excluir ou migrar a conta do celular. Configure no cofre de segredos das Edge Functions WA_PHONE_ID, WA_TOKEN, WA_APP_SECRET, WA_VERIFY_TOKEN, WA_GRAPH_VERSION (versão suportada da Graph API) e WA_MENU_URL (URL HTTPS do cardápio com ?cardapio). Cadastre o endpoint /functions/v1/hokage-whatsapp no projeto Supabase como callback para messages. Para triagem opcional, configure OPENAI_API_KEY, WA_USE_AI=true e opcionalmente WA_MODEL. Nunca cole segredos em commits. Valide primeiro com um número de teste isolado e WA_ACTIVE=true. Em falhas de envio, confira as conversas pendentes antes de retomar.

## Operação

MENU → número de produto com preço → FINALIZAR → Pix, Cartão ou Dinheiro → CONFIRMAR. Como alternativa, CONFIRMAR CADASTRO seguido do CEP permite consultar o endereço na revisão por até 24 horas. Apenas o número brasileiro exato com DDI 55, perfil único e CEP correspondente permitem a consulta. CADASTRO abre o caminho para o cadastro no site. A simulação do painel não consulta dados reais.

O endereço aparece somente no resumo da revisão para a gerência. Confirme com o cliente antes de usar. O telefone do perfil é autodeclarado. Não use a correspondência como prova de identidade, para liberar histórico ou para alterar contas. Confira tamanho, adicionais, disponibilidade, endereço, frete e total com o cliente antes de lançar a venda. A função não lança vendas, movimenta caixa ou reserva estoque. Mídias seguem para atendimento humano.
