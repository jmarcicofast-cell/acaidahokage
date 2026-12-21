# Auditoria pré-inauguração — 21/12/2026

**Veredito: não liberar pedidos reais até homologação.**

## Evidências
- GitHub Pages abre o cardápio com três sabores. Pedido de teste Sasuke 300 ml (R$ 19,99) chegou à tela de cadastro, sem envio ou cobrança. O cardápio e o cadastro identificam o ambiente como simulado.
- Supabase ativo: cinco tabelas públicas com RLS; quatro Edge Functions ativas. Estado compartilhado em uma linha de hokage_simulation, sem pedidos, movimentos ou lançamentos de caixa na consulta. A conta proprietária confirmada existe, mas owner_id estava vazio.
- A função hokage-store v19 valida o token manualmente e recupera o perfil quando checkout=true, porém aceitaria criação pelo cliente sem esse campo. A versão publicada contém código que não corresponde literalmente ao componente mantido no repositório.
- Frete é calculado pelo índice de perfil fictício 0: R$ 5,00, independentemente do endereço cadastrado. A rota continua simulada. Não é uma taxa real validada.
- Complementos aparecem indisponíveis no produto testado. Revisar vínculos, pesos e estoque com a loja.
- Auditor Supabase aponta proteção de senhas vazadas desligada e duas RPC SECURITY DEFINER; a leitura do SQL confirmou verificação de identidade e função. Deve-se homologar grantes e isolamento antes da produção.
- Testes Node 24: baseline 51/56 passaram; após correção 54/58 passaram. Quatro falhas remanescentes: dois testes de estoque esperam baixa no preparo (implementação reserva no pedido), um teste de cadastro espera receita antes dos vínculos automáticos de estoque e um verifica igualdade literal entre componente e index publicado.

## Correções nesta proposta
- Sincroniza o entrypoint live com a versão em execução, preservando validação de perfil e snapshot de destino.
- Impede clientes de pular checkout, endereço verificado e nome por copo; preserva simulações da equipe.
- Evita erro de recomendação em registro histórico sem vetor de itens.
- Nove testes direcionados (checkout, preços, campanhas, concorrência) passaram.

## Bloqueios
1. Definir cobertura e frete real e persistir cotação por pedido; não usar endereços fictícios em rotas reais.
2. Teste externo com e-mail confirmado e administrador, sem cobrança: pedido, persistência, notificação, preparo, estoque, entrega, caixa, cancelamento e isolamento.
3. Revisar saldos e fichas técnicas, pagamento na entrega, conciliação, privacidade e recuperação. Não misturar logs e dados de simulação com produção.
4. Resolver divergência do artefato publicado e reproduzir build; homologar e publicar os mesmos arquivos frontend e backend.
5. Verificar iFood e WhatsApp separadamente; não presumir integração real com base em funções ativas.

Esta PR não altera a versão publicada nem o banco e não retira o rótulo de teste. Não houve cobrança, mensagem externa nem pedido gravado.
