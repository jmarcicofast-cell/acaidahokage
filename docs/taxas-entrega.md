# Taxas de entrega — Açaí da Hokage

Menu administrativo **Taxas de entrega**, exclusivo de proprietário e gerente.
Por padrão: raio de 4 km em linha reta, quatro campos em branco, área desativada.
Selecione de 1 a 4 km e configure cada faixa até o limite escolhido. R$ 0,00 significa frete gratuito. Campos em branco nunca são confundidos com frete grátis. Ative somente quando os valores estiverem completos.

O checkout usa o endereço do perfil confirmado, não coordenadas fornecidas pelo navegador. O servidor calcula a distância geodésica de ida em metros, seleciona a faixa, bloqueia endereços fora do raio e recalcula a cotação antes de inserir o pedido. A taxa fica registrada junto com o pedido para não alterar pedidos anteriores. O valor do frete no detalhe do pedido usa o snapshot. A operação interna simulada continua disponível.

## Antes da publicação
- Confirmar endereço-base informado pela loja: Rua Jabaira, 342, Oswaldo Cruz, Rio de Janeiro/RJ, CEP 21340-400.
- Configurar no Supabase a chave de servidor HOKAGE_GEOCODING_API_KEY para a Google Geocoding API; limitar a chave à API, definir orçamento e limites de uso. Não publicar a chave no GitHub nem no HTML. Revisar privacidade e condições do provedor, pois a consulta usa rua, número, bairro, cidade e CEP, sem nome ou WhatsApp.
- Validar resultados com endereços reais dentro e fora de 4 km. A geocodificação é aproximada e não valida a existência do endereço por si só. Consultas rejeitam correspondência parcial, CEP/número/UF divergentes e pontos aproximados.
- Publicar a Edge Function hokage-store e o index.html de forma coordenada, em ambiente de homologação antes da produção. Não ativar frete sem taxas nem remover sinalização de simulação.
- O cálculo de frete é independente das rotas de motoboy simuladas; essas ainda precisam de homologação para produção.
- Teste: node --test test/delivery-rates.test.mjs. Seis casos passando com provedor simulado. Não foram feitas chamadas externas ao Google, cobrança nem alteração de banco.
