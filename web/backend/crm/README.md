# Clientes, rastreio e Clube Hokage

Nova função Edge independente `hokage-crm`, sem alterações de esquema ou de políticas RLS. As informações do CRM ficam no objeto privado `data.crm` da linha existente de `hokage_simulation` (não em `data.state`, que é apresentado ao cliente). As mutações usam a mesma comparação de revisão já utilizada pela loja. O servidor realiza a validação de preços e estoque com a lógica da versão 29 de `hokage-store` (snapshot dos módulos em runtime/); sincronize a cópia com futuras alterações no motor.

## Permissões e privacidade

- Proprietário e gerente: cadastro, pedidos manuais, vinculação, regras e compartilhamento de clube.
- Atendimento: emissão/revogação de rastreio de pedidos. Outros perfis não administram o CRM.
- Clientes confirmados: apenas as próprias conquistas. Cadastro manual não cria usuário de autenticação e não vincula automaticamente a uma conta.
- Links de rastreio: exclusivos para uma ordem cadastrada, 48 h, regeneração/revogação invalida o antigo. Links do clube: exclusivos para um cliente, 7 dias. Os 256 bits aleatórios são enviados no fragmento da URL; somente SHA-256 e data de expiração são persistidos. Nenhum endereço, telefone ou nome é incluído nas respostas públicas. GPS só é retornado durante entrega própria com localização recente (até 2 min).
- JWT checado na própria função via `auth.getUser`, seguindo a prática de `hokage-store`. Somente as rotas de leitura `track` e `clubPublic` aceitam uma credencial de capacidade em vez de JWT. Token elevado do Supabase nunca é enviado ao cliente.
- O cadastro de contas confirmadas continua na seção Campanhas e contas. O cliente manual recebe seu próprio link do clube; duplicatas não são concatenadas por telefone não verificado.
- WhatsApp abre uma conversa preenchida; o atendente confirma o envio. Nenhuma mensagem automática, desconto automático ou cobrança é criada por esta funcionalidade.
- Emblemas iniciais: 1, 3, 5, 10, 20 pedidos concluídos. O administrador pode editá-los ou desativá-los. O progresso é calculado a partir dos pedidos vinculados e das regras atuais; o total de produtos considera as vendas com taxa de entrega registrada. Registros cancelados, recusados, reembolsados, seed-demo e duplicados não contam. Benefícios são informativos, sem cupom/resgate financeiro automático.
- O pedido manual reutiliza o motor de pedidos, estoque, aceite e entrega atual. Em operação real habilitada, apenas cartão ou dinheiro na entrega; pagamento online segue o fluxo público existente.

## Testes
`node --test test/customer-club.test.mjs test/customer-club-api.test.mjs` (Node 24). O teste de API usa um banco em memória com a mesma interface de operações, não lê nem cria pedidos reais. A UI compilada em index.html e o módulo web/customer-club.js foram verificados sintaticamente. A homologação disponível não contém o esquema da loja, portanto precisa ser preparada ou a publicação autorizada e validada sem gravar pedidos fictícios na produção.

## Publicação
1. Revisar e autorizar a nova função (autenticação própria no corpo, incluindo links privados públicos). Aplicar o bundle `index.ts`, `model.mjs` e todo `runtime/` no projeto correto.
2. Confirmar que a função está ACTIVE e que requisições sem sessão ou token apropriado são rejeitadas; confirmar a integração com o painel usando uma conta de teste autorizada.
3. Somente então mesclar o frontend à main e verificar a publicação do GitHub Pages.
Não mesclar o frontend se a função não estiver disponível.
