# Checklist de montagem

A aba Montagem lista pedidos em preparação. Cada unidade tem sua própria ficha com as escolhas registradas no pedido, incluindo tamanho, ingredientes, quantidades disponíveis, cremes, complementos, embalagem e observações. A conferência de expedição inclui sacola, colher, guardanapo, embalagem de papel, Fini (conforme indicado), destinatário, endereço e pagamento. Pedidos antigos exibem apenas as informações registradas; não se inventa a receita nem o brinde.

O pedido precisa ser aceito antes de iniciar a montagem. É possível salvar o progresso e retomá-lo. A conferência completa é exigida no servidor antes de mover o pedido para Pronto, sem contornar regras de aceite, pagamento ou estoque. A ficha não é exposta ao cliente ou ao entregador.

Arquivos: assembly-panel.js (interface), backend/live/lib/assembly-plan.mjs (gerador/validação), backend/live/access.ts e lib/logic.ts (persistência e bloqueios), assembly-integration.mjs (integração no bundle publicado). Testes: node --test test/assembly.test.mjs. A integração atua no bundle versionado index.html; mantenha os pontos de integração ao recompilar a aplicação.
