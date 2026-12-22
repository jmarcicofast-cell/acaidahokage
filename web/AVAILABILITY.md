# Disponibilidade do cardápio

No painel de proprietário/gerente, abra Cardápio → Disponibilidade. Também há um botão Pausar/Reativar nos cards dos produtos.

- Pause produtos, categorias, tamanhos e opções em cada grupo sem apagar a ficha.
- Em Complementos em todo o cardápio, pause por nome normalizado em todas as personalizações de ingredientes e nas receitas fixas vinculadas ao cadastro de complementos. Uma pausa global não apaga pausas individuais.
- Fechar a loja impede novos pedidos em todos os canais. Pedidos existentes continuam disponíveis para atendimento.
- Se faltar uma opção obrigatória, o produto fica indisponível. A versão do cardápio muda a cada alteração; o servidor valida a escolha novamente no pedido. O cardápio público consulta as alterações a cada dez segundos e ao retornar à janela.

## Publicação coordenada
1. Atualize a função Supabase hokage-store com a árvore web/backend/live (index.ts, access.ts, delivery.ts, checkout-guard.ts e demais arquivos, incluindo lib/availability.ts).
2. Atualize hokage-menu com web/backend/hokage-menu.ts como index.ts, usando a mesma pasta lib atualizada de web/backend/live. Não há migração SQL; os novos campos são opcionais no JSON existente.
3. Só então publique o index.html desta alteração na branch do GitHub Pages. Não reconstrua a versão pública com web/build.mjs, pois a árvore original não contém as últimas personalizações do index.html.
4. Valide com uma conta de gerente e outra cliente (incluindo visitante sem login): pause e reative um item, uma categoria, um tamanho, um complemento e a loja; tente confirmar um carrinho anterior à pausa. Confira que pedidos existentes são preservados.

Testes locais: node --test test/availability.test.mjs test/pricing-live.test.mjs.
O teste antigo de igualdade exata entre web/orderCustomizer.js e o index.html já falhava na versão anterior (o index.html tem funcionalidades posteriores). Esta alteração não muda o modo de pagamento, nem apaga registros de teste.
