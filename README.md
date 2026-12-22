# Açaí da Hokage

**[Abrir a loja de teste](https://jmarcicofast-cell.github.io/acaidahokage/)**

No primeiro acesso, escolha **Criar conta**, confirme o e-mail e entre com a senha criada na loja. Cada pessoa usa uma conta própria. O proprietário acessa **Minha conta → Equipe** para atribuir funções usando o e-mail e o código da conta de cada funcionário. Clientes acompanham os próprios pedidos e entregadores veem as entregas atribuídas a eles.

A loja do GitHub Pages usa o Supabase para autenticação e para os dados compartilhados da simulação. O código da interface fica em `web/main.jsx` e o da função `hokage-store` em `web/backend`. A versão privada do ChatGPT Sites descrita abaixo tem dados independentes.

## GPS no painel da loja

Na versão do GitHub Pages, o proprietário vincula a conta em **Minha conta → Gerenciar equipe → Entregador**. Ao despachar um pedido da loja, o card sinaliza a espera pela retirada. A entrega pelo iFood segue separada.

Em **Minhas entregas**, o entregador toca em **Confirmar retirada e iniciar GPS** para cada pedido retirado e permite a localização. Mesmo na simulação, essa posição é real. Mantenha a aba visível e o celular desbloqueado. Navegar em outro app ou bloquear a tela pode suspender o envio. É possível pausar e retomar o GPS. Outra aba ou outro aparelho só inicia o envio mediante ativação.

O proprietário, o gerente e o atendimento acompanham no quadro, nos detalhes e na aba Entregas. O GPS é independente dos endereços simulados do circuito. O mapa usa o Leaflet e as imagens do OpenStreetMap. O link para o Google Maps envia a posição ao abrir. Após 30 segundos sem nova medição, o card indica a última posição conhecida.

Para uma instalação nova, aplique `web/backend/tracking.sql` depois de `web/backend/schema.sql`. A tabela de rastreio recebe apenas a última leitura de cada entrega ativa. O gatilho da loja encerra o acesso e remove essa posição ao concluir, cancelar ou trocar o entregador. A transferência exige nova retirada. O PostgreSQL valida os acessos e o Supabase Realtime envia as mudanças ao painel. Se a conexão em tempo real falhar, a tela consulta o banco periodicamente.

Execute `web/backend/tracking.test.sql` apenas em um banco de teste, com rollback. Em dois navegadores, confira o card antes da retirada, permissão negada, deslocamento, perda de sinal, retomada, transferência e encerramento. Ao testar vários pedidos na mesma rota, concluir um deve manter o GPS dos demais que já foram retirados.

## Prévia privada do ChatGPT Sites

Prévia privada de uma operação exclusivamente por delivery. Apenas simulação. O projeto anterior continua independente. Não há importação, integração com iFood, cobrança, despacho real ou comunicação externa com clientes.

## Teste guiado

1. Abra o painel em `/` com a conta proprietária do Site. Use **Abrir cardápio** ou o atalho **Cardápio** no celular para acessar `/pedir` em outra aba.
2. Adicione um açaí, escolha um perfil fictício e simule o pedido. Volte a **Pedidos**. A atualização ocorre ao ganhar foco, ao usar o botão de atualizar ou em até 14 segundos com a aba visível.
3. Compare com **Simular pedido** nos canais iFood e Agente IA. Veja os detalhes pelo número do pedido. Verifique os insumos em **Estoque** depois de iniciar o preparo.
4. Marque como pronto e abra **Entregas**. Selecione até oito pedidos e um entregador. O circuito sai da loja, compara tempos por sentido na matriz viária do OSRM e retorna à loja. São pontos fictícios e estimativas de carro sem trânsito. Sem matriz, a tela indica a aproximação em linha reta.
5. Conclua uma entrega e confira o histórico e o caixa. O valor inclui o frete. Experimente uma retirada, feche o caixa e reabra para continuar lançando.

Cada conta autenticada no Site tem sua própria simulação no D1. O armazenamento local de desenvolvimento é independente e usa uma identidade fictícia compilada apenas em desenvolvimento. A migração está em `drizzle/0000_delivery.sql`. As alterações são gravadas com verificação atômica de revisão. Cada pedido é identificado pela combinação de loja de teste, canal e referência. A receita é descontada ao iniciar o preparo. Cancelamentos após essa etapa mantêm o consumo. Apenas entregas concluídas registram venda. Caixa e datas usam horário de Brasília.

## Agente e API

O endpoint MCP privado `/mcp` declara as ferramentas `cardapio_teste` e `simular_pedido`. A segunda aceita somente índices de produtos, perfil e meio de pagamento fictícios, além de uma referência opaca que o agente deve reaproveitar nas retentativas. A simulação manual no painel não exige um agente conectado. O pedido pelo link só retorna recibo com número e sinal de reenvio.

## Validação para desenvolvimento

Use Node 24 e o fluxo Vinext do Sites. Com as dependências instaladas, rode `node --test test/canais.test.mjs test/fluxos.test.mjs test/entregas.test.mjs` e `node node_modules/typescript/bin/tsc --noEmit --incremental false`. O teste de canais usa SQLite em memória e identidades fictícias. O build é `npm run build`. Em uma instalação local nova, depois do build, aplique a migração com `node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_delivery.sql`.

## Antes de operar

Mantenha a audiência privada. Não basta abrir o acesso ao Site. A versão pública precisa de entrada vinculada à loja, controle de acesso por função no painel, separação dos dados de produção e de teste, validação de endereços, cobertura, privacidade, prevenção de abuso, conciliação, tratamento de cancelamentos e validação com a equipe. Substitua a linha única de estado por tabelas com índices, trilha de auditoria e recuperação antes de ganhar escala. A prévia limita o estado a um milhão de caracteres. Revise cardápio, fichas técnicas, preços, fretes, pagamentos e responsáveis. Homologue o aplicativo e obtenha autorização e credenciais oficiais antes de conectar o iFood. Use o cofre de segredos da hospedagem. Não inclua credenciais em código ou arquivo de configuração.

Documentação oficial do [iFood](https://developer.ifood.com.br/pt-BR), [homologação](https://developer.ifood.com.br/en-US/docs/food/guides/modules/order/homologation) e [autorização da loja](https://developer.ifood.com.br/en-US/docs/getting-started/first-steps/request-access).
## Casos de aceitação do iFood

Em **Simular pedido**, selecione **iFood** e crie duas simulações diferentes. Escolha **Entrega pela loja** na primeira e **Entrega pelo iFood** na segunda. Inicie o preparo de ambas e marque como prontas. As duas aparecem em Pedidos. Só a primeira fica elegível em Entregas, inclusive no servidor. A segunda avança no quadro ao simular coleta e entrega, sem atribuir um entregador próprio.

Abra os detalhes de um pedido novo do iFood e use **Reenviar evento do iFood**. Repita após iniciar o preparo e no histórico após a entrega. O número deve continuar o mesmo, com uma única baixa e uma única venda ao final. A aplicação reaproveita a referência do pedido e o identificador do evento original. As ações de coleta e conclusão simulam apenas alterações locais de estado. Para pedidos de teste antigos, anteriores à inclusão do identificador de evento, faça uma nova simulação.

## Conexão do Supabase

As variáveis de servidor SUPABASE_URL e SUPABASE_PUBLISHABLE_KEY ficam na hospedagem. O teste autenticado em /api/supabase lê apenas as configurações públicas do projeto e retorna o estado da conexão. Nenhum dado de pedido é enviado. Os registros da prévia continuam no D1.


## Gestão do cardápio (loja GitHub Pages)

No painel de proprietário ou gerente, abra **Cardápio**. Use **Categorias** para cadastrar grupos, **Complementos** para cadastrar opções reutilizáveis e **Produtos** para cadastrar ou editar a ficha de cada produto. Categoria, peso total em gramas, número de pessoas, preço e embalagem do estoque são obrigatórios. Informe a gramagem da polpa (zero se não usar) e de cada complemento. A soma não pode superar o peso total. Um produto pode ter até 30 complementos diferentes.

Os produtos anteriores ficam na categoria inicial Açaís; os pesos iniciais são calculados pela receita antiga e o número de pessoas começa em 1 (revise esses valores). A opção de embalagem vem dos itens em unidades do estoque existente; atualmente há uma embalagem genérica. Complementos vinculados a insumos em gramas têm baixa automática ao iniciar o preparo; os complementos novos sem vínculo não alteram o saldo de estoque. O pedido guarda uma cópia da receita e do preço para não mudar quando o cardápio for editado.

**Publicação:** atualize a função Supabase `hokage-store` com os arquivos de `web/backend` e `lib` desta alteração antes de publicar o novo `index.html` no GitHub Pages. O estado JSON existente é compatível, sem migração SQL. Teste com uma conta de gerente/cliente antes de autorizar o uso. A prévia privada do ChatGPT Sites permanece independente.


## Fornecedores

No painel, abra **Fornecedores** (proprietário e gerente na versão GitHub Pages).
Cadastre nome, endereço e telefone brasileiro com DDD. O botão WhatsApp abre
a conversa em outra aba, sem enviar mensagens automaticamente.

- As reposições de estoque com fornecedor cadastrado aparecem no histórico, com
  a quantidade de embalagens, tamanho, preço por embalagem, extras, total e data.
  Cadastre fornecedores encontrados em reposições anteriores para vincular o histórico.
- Para compras fora do fluxo de estoque, use **Registrar compra**. Informe item,
  unidade, quantidade, valor unitário, data e valor já pago; o total é calculado
  no servidor. Não registre novamente uma reposição já recebida pelo estoque.
- Na confirmação de reposição, o campo Valor pago em branco significa quitação.
  Informe zero ou um valor parcial para registrar uma dívida.
- O saldo é dívida (positivo) ou crédito a favor (negativo). **Lançar saldo**
  registra pagamentos, adiantamentos, créditos, dívida inicial e ajustes com data
  e descrição. Reposições antigas sem informação de pagamento não alteram o saldo.
- A conta corrente de cada fornecedor é independente do caixa. Compras manuais
  não alteram estoque; o recebimento em Estoque continua atualizando as quantidades.

Os novos dados ficam no estado sincronizado já existente; não há migração SQL.
A versão GitHub Pages precisa da função Supabase `hokage-store` atualizada
com o código de `web/backend/index.ts`, `web/backend/access.ts` e `lib/`
antes de publicar o `index.html` compilado. A versão privada usa o mesmo
modelo de estado e o endpoint já existente. Nenhum dado real foi criado.

Teste local: `node --test test/suppliers.test.mjs test/purchases.mjs web/backend/access.test.mjs`.
## Segurança das rotas

Somente pedidos prontos, de entrega própria e sem vínculo podem ser despachados. Ao confirmar o despacho, o pedido desaparece da lista e do mapa de montagem de rotas e passa para **Em entrega**. Um entregador não recebe uma nova rota enquanto tiver pedidos ativos. Em **Entregas → Em entrega**, use **Transferir entrega**, selecione outro entregador livre e confirme. O pedido sai da rota anterior e inicia uma nova rota de uma parada; os demais pedidos ficam onde estavam. A transferência não movimenta estoque nem lança venda. Dados antigos com entregador e sem número de rota continuam transferíveis.

O servidor revalida as atribuições depois de cada conflito de revisão: se dois operadores disputarem o mesmo pedido ou entregador, só uma operação é confirmada. O entregador anterior perde autorização para concluir o pedido transferido; a conclusão continua gerando apenas uma venda.

Execute `node --test test/*.mjs web/backend/*.test.mjs` com Node 24. Para a loja pública, é necessário atualizar a Edge Function `hokage-store` com os arquivos atuais de `web/backend` e `lib` juntamente com o GitHub Pages; não há migração SQL. A prévia privada deve ser publicada separadamente.

## Preços e personalização (GitHub Pages)

Em Cardápio → Editar produto → Venda, escolha **Preço fixo** (preço maior que zero)
ou **A partir de** (preço base pode ser zero). Os adicionais selecionados são
somados ao preço base. O valor anunciado no modo variável é o menor preço
positivo que permite as escolhas obrigatórias, usando opções ativas e
configuradas. Sem combinação válida, o produto fica indisponível até a configuração.

O cardápio e a simulação de venda apresentam **um card por produto**, mesmo
quando possui vários tamanhos. Abra Escolher opções, selecione o tamanho e os
grupos, confira o total daquela unidade e adicione ao pedido. Cada unidade pode
ter personalizações diferentes e ser editada ou removida antes do envio.
O servidor recalcula todas as escolhas, rejeita unidades de preço zero (mesmo
com entrega ou outros itens pagos) e mantém os preços históricos de pedidos.

A versão pública atual possui alterações posteriores à árvore original de
fontes em `web/main.jsx`. Para não perder essas funcionalidades, esta alteração
mantém o `index.html` publicado e a função Supabase atualizada em
`web/backend/live/` (entrada `index.ts`); o componente de personalização
mantido separadamente é `web/orderCustomizer.js`, com CSS correspondente.
Não recompile a partir das fontes antigas antes de sincronizá-las com a
versão pública. A prévia Sites continua independente.

Testes: `node --test test/pricing-live.test.mjs test/order-customizer.test.mjs`.


## Precificação por peso

Consulte **Gestão → Precificação** para lançar compras no estoque, calcular o custo médio ponderado por grama/quilo, simular copos e estimar preços por canal. Consulte [o guia de precificação](web/PRICING-CENTER.md) para os cálculos e limitações.

## Recebimento e análise de pedidos
O painel exige aceite ou recusa com motivo antes do preparo. A decisão aparece em Meus pedidos com aviso exclusivo no site. Consulte [Análise de pedidos e avisos no site](web/ORDER-REVIEW.md) para configuração, testes e publicação.

## Vitrine do topo (editável)

No painel, a aba **Vitrine** (visível para proprietário/gerente) permite editar o título grande, a frase, o balão de fala (título e texto) e a foto do topo do cardápio. As alterações são salvas em `public/ninja/hero.json` via API do GitHub (o proprietário informa uma vez um token com escopo `repo`, guardado só no navegador dele). A leitura pública é feita por `web/ninja.js`; campos vazios usam o padrão.
