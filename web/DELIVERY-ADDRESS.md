# Endereço do checkout publicado

O `index.html` do GitHub Pages contém a versão efetivamente utilizada pelo cliente (incluindo cadastro via RPC `hokage_profile`), que diverge do fonte `app/shared.tsx`. Para preservar as funcionalidades publicadas, importe o módulo `web/delivery-address.js` e mantenha a integração `AddressFields` ao reconciliar ou reconstruir o bundle. Não sobrescreva o bundle publicado com `web/build.mjs` sem reconciliar o cadastro e as demais alterações.

- CEP: consulta ViaCEP com 8 dígitos, formatação, erro de CEP inexistente e edição manual em caso de indisponibilidade. O CEP e endereço confirmados continuam sendo persistidos pelo RPC existente, vinculados à conta.
- GPS: somente por clique e permissão; envia coordenadas arredondadas para BigDataCloud (API cliente), sugere município, UF e CEP quando houver; ViaCEP complementa a rua e o bairro. Não usa geolocalização por IP; não guarda coordenadas. Número e dados faltantes são confirmados pelo cliente.
- Cobertura e frete: não há regras de cobertura real configuradas na versão de simulação; não use esse frete fictício como autorização de entrega real. Definir área/taxas e validar no servidor antes de produção.
- Testes: `node --test test/delivery-address.test.mjs`.
