# Portal do cliente

- Link do cliente: https://jmarcicofast-cell.github.io/acaidahokage/?cardapio
- Acesso administrativo: raiz do GitHub Pages, com papéis verificados no servidor.
- Antes da publicação, em Supabase Auth → URL Configuration, configure Site URL e Redirect URLs para o GitHub Pages acima. Não use o ChatGPT Sites privado como redirecionamento.
- No painel, abra Pedidos online e configuração. Cadastre WhatsApp, formas de pagamento e instruções Pix (manual, sem captura automática). Confirme o GPS enquanto estiver no endereço da loja. O cálculo é um raio de 5 km, não distância pelas ruas. O cliente confirma a localização no destino, que a loja precisa conferir.
- Frete R$ 5,00; 45 minutos até 1,5 km, 60 até 3,5 km, 80 até 4 km, 90 até 5 km. Sem configuração válida, os pedidos reais permanecem fechados.
- Histórico, chat por pedido, e GPS do entregador com consulta periódica a cada 10 segundos. O GPS depende do celular do entregador conectado; o mapa externo abre na última posição recebida. Despachar pedidos reais individualmente no painel, sem usar o simulador de rotas.
- Testes locais: node --test test/customer-portal.test.mjs test/pricing-live.test.mjs test/order-customizer.test.mjs test/entregas.test.mjs test/sales.test.mjs web/backend/concurrency.test.mjs
- A versão privada do ChatGPT Sites continua independente. A função em web/backend/live deve ser atualizada antes de publicar a interface.