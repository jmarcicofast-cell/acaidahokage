# Homologação de pedidos reais — Açaí da Hokage

## Resultado da auditoria (18/12/2026)

- O GitHub Pages é acessível publicamente e oferece login, cadastro e recuperação de senha. O formulário visível ainda é rotulado como ambiente de teste.
- O Site ChatGPT é uma prévia independente exclusivamente privada, não o canal comercial.
- O Supabase está ativo; as tabelas consultadas têm RLS, mas o registro compartilhado não tinha proprietário vinculado. Confirmar o vínculo com a conta da proprietária antes de abrir.
- A Edge Function ativa está na versão 16 e contém módulos de tamanhos e compras ausentes no snapshot dos arquivos retornado pelo GitHub. **Não substituir a Edge Function ativa por esta revisão sem reconciliar as duas fontes e repetir os testes.**
- O advisor aponta proteção contra senhas vazadas desativada. Rever proteção de senha, CAPTCHA/limites, SMTP próprio, confirmação e recuperação com endereços externos.
- O estado único existente usa revisão otimista. Esta revisão reutiliza a baixa, o despacho, o caixa e a autorização por perfil. Para escala, separar tabelas de pedidos, itens, clientes, movimentos de estoque e pagamentos, com trilha de auditoria, backups e monitoramento.

## Revisão proposta — não publicar ainda

- Checkout com endereço, telefone e CEP; preço e taxa calculados no servidor, conferência contra valor esperado e estoque reservado na aceitação.
- Configuração de entrega somente no servidor via segredo HOKAGE_REAL_DELIVERY. Ausente ou inválida mantém pedidos reais bloqueados. Exemplo **fictício**, não usar em produção:

```json
{"enabled":false,"shopAddress":"Endereço da loja a confirmar","zones":[{"name":"Região de homologação","cepPrefixes":["12345"],"fee":700}],"methods":[0,1,2]}
```

Os índices de pagamento são 0 Pix, 1 cartão e 2 dinheiro, todos na entrega. Os preços são centavos. CEP precisa ser validado contra serviço de endereço/cobertura antes de liberar. Não há pagamento online nem confirmação bancária automática.
- Não habilitar com dados fictícios; reconciliar estoque, catálogo, movimentos, caixa, usuários, entregadores e histórico; tirar backup e conferir o saldo físico. O código bloqueia a configuração se ainda houver pedidos de simulação ou se não houver dono vinculado. Não apaga dados.
- A interface proposta suporta produtos de preço fixo na versão fonte consultada. A personalização por copo/tamanho/ingrediente e preço a partir de zero existente na versão ativa deve ser reconciliada e homologada junto ao checkout real. Não publicar este build antes disso.
- Entregadores recebem link para abrir o endereço real em mapas e despacho individual; roteirização automática em lote depende da origem da loja e geocodificação/serviço de rota real. Não usar as coordenadas fictícias para clientes reais.
- O painel atualiza periodicamente e sinaliza novos pedidos visualmente; alerta sonoro e notificações em segundo plano exigem validação em navegador.
- Conclusão de entrega real exige confirmação explícita de recebimento do pagamento. Cancelamento antes de começar preparo estorna a reserva; depois do preparo mantém consumo.

## Testes

```sh
node --test web/backend/realDelivery.test.mjs web/backend/concurrency.test.mjs
node --test test/*.mjs web/backend/*.test.mjs
```

Testes novos de checkout e concorrência com banco simulado: aprovados. O build web foi executado com configuração fictícia somente para verificar compilação; o artefato gerado não deve ser enviado ao GitHub Pages. A suíte pré-existente tem quatro falhas de fixtures/regras de baixa e campanhas que precisam ser investigadas antes da publicação.
 
## Checklist antes de ativar

1. Obter endereço da loja, CEPs atendidos, taxas, horário, contato, métodos de pagamento e confirmação do catálogo/estoque.
2. Resolver divergência de código entre GitHub e Supabase, preservando personalizações, fotos, estoque, compras e campanhas; gerar build com chave publicável verificada.
3. Homologar em ambiente isolado, com duas contas externas e dois dispositivos de operação; confirmar e-mail e recuperação via SMTP real.
4. Verificar carrinho, opções, preço mínimo válido, validação no servidor, CEP fora da cobertura, tentativa de manipulação e duplo clique/reenvio.
5. Pedido deve aparecer na gestão, chegar ao preparo, sair para entregador correto, atualizar cliente, confirmar recebimento e lançar uma única venda. Testar cancelamentos e troca de entregador.
6. Validar segurança/privacidade, retenção, logs, backup/recuperação, capacidade, alertas sonoros, endereços e rotas reais.
7. Publicar somente quando todos os testes passarem. Habilitar HOKAGE_REAL_DELIVERY apenas depois de confirmar a prontidão operacional, com possibilidade de desabilitar imediatamente sem perder histórico.
