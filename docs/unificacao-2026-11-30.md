# Unificação da web V2 (30/11/2026)

Até aqui existiam duas webs V2 que não se conheciam:

- **A do ar** (`sales-analyzer-web:v2-20261125-57787802`), feita nas sessões do Claude entre 23 e 25/11. Só existia como pacote no Mac (`fontes-90cf46eb` + diff `57787802`). Tinha cadastro, os três onboardings, QR com a marca, Configuração da Zoe, paywall, Central ADM portada da V1 e a conversa com a leitura ao lado.
- **A do Codex** (`codex/zoe-v2-integration-20261126`), feita em 26/11 a partir da base de 23/11. Tinha a interface do motor novo: sugestão com fontes, pedidos e ganhos por compra, memória e fontes de conhecimento, visões comerciais (22 recortes, Raio-X, TV, PDF), chat com fontes e Central de IA. Não tinha o cadastro, os onboardings nem a Central ADM.

Este ramo junta as duas sem perder commits:

1. `e2575dd` (último commit da web no GitHub antes da publicação);
2. commit com a web do ar, exatamente o pacote publicado;
3. commit com o trabalho da sessão web que não chegou a subir (QR sem piscar, cadastro sem código, suítes adaptadas);
4. merge do ramo do Codex, com todos os commits dele no histórico.

## Decisões nos conflitos

| Arquivo | Decisão |
| --- | --- |
| `server/v2-bff.mjs` | Rotas e parâmetros dos dois lados. A regra de `order` do ar (`result`) vale fora das visões comerciais; a do Codex (`recentes`, `urgencia`…) vale só em `commercial/*`. |
| `app/v2/integrated-sales.jsx` | Cadastro, conta, suporte, termos e acessos do ar. Do Codex: Central de IA (`#central-ia`), visões comerciais quando `commercialViews`, `CommercialSettings` e `MemoryContext` na página Empresa, títulos de Raio-X e TV, rota sem `?`. |
| `app/v2/inbox.jsx` | Conversa do ar (mídia, avatar, número anterior, leitura ao lado, sugestão no composer). Do Codex: voltar para a visão comercial, rótulo Nowz, pedidos por compra quando `opportunities`, filtros comerciais quando `commercialViews`. A sugestão do Codex foi levada para dentro do cartão do ar (veja abaixo). Sem essas capacidades o comportamento é o do ar. |
| `app/v2/channels.jsx` | Tela de WhatsApps do ar. Do Codex: política de automação por número quando `commercialEngine`. |
| `app/v2/connectors.jsx` | Página de conectores do ar com o catálogo de fontes de conhecimento do Codex quando `memory`. |
| `app/v2/reading-settings.jsx` | Os dois lados criaram arquivos com o mesmo nome. O do ar (escolha de histórico e frequência usada na Configuração da Zoe e no onboarding) fica com o nome; o do Codex foi guardado em `reading-settings-panel.jsx`. Ele não é exibido, porque a Configuração da Zoe aprovada já edita o mesmo recurso. |
| `app/v2/radar-empty.jsx`, `tests/v2-empty-states.mjs` | Versão do ar, que já é a evolução do mesmo trabalho do Codex adaptada à retirada de Diagnósticos. |
| `app/v2/attendance.jsx`, `lib/v2-client.js` | Os dois lados: sugestão no composer + rótulo do canal; aviso de conta parada + mensagem de erro da Central de IA. |
| `scripts/package-private.mjs` | O pacote leva as duas portas da equipe: `admin-bff.mjs` (Central ADM em `/api/admin` e `/equipe`) e `staff-bff.mjs` (Central de IA em `/api/v2/staff`). Usam a mesma `SA_ADMIN_KEY`. |

## Ajustes depois do merge (achados pela regressão)

- **Cartão de análise sem risco.** Os dados do motor do Codex podem vir sem o campo `risk`; o cartão do ar quebrava a página inteira. Agora, sem o campo, ele não fala de risco (nunca diz "sem risco").
- **Uma sugestão só.** O bloco "Mensagem sugerida" do ar ficou com o comportamento da sugestão do Codex: links "Ver fonte", aviso de sugestão desatualizada sem mostrar o texto velho, estados "preparando" e "aguardando limite" e o botão "Atualizar sugestão". Com `opportunities` o título é "Sugestão da conversa"; com `commercialEngine` a sugestão geral some e fica a de cada pedido. `reply-suggestion.jsx` continua no repositório, sem uso, como referência.
- **Periodicidade de 1 a 90 dias.** O painel do Codex (`reading-settings-panel.jsx`) aparece na página Empresa só quando `commercialEngine` e `readingSettings` estão ligados. Sem o motor novo, a Configuração da Zoe do ar (7, 15, 30, 60 ou 90 dias) é a única tela.
- **Celular: abrir uma fonte mostra a mensagem.** Tocar em "Ver fonte" na aba "Leitura da Zoe" agora troca para a aba da conversa, onde a mensagem citada está.
- **Testes.** As suítes do Codex abrem a aba "Leitura da Zoe" no celular, como as do ar. O teste de memória responde à lista de conexões que a página de conectores do ar lê. Duas falhas que já existiam na web do ar foram corrigidas no teste: `leitura-completa` abria a leitura antes de a conversa carregar, e `users` clicava na primeira pessoa da lista, que com o passar dos dias passou a ser alguém sem empresa.

## Para publicar

O pacote de produção sai com `./build.sh`, que liga `NEXT_PUBLIC_SALES_ACCESS_MODE=public` e `NEXT_PUBLIC_SALES_WHATSAPP_SELF_SERVE=enabled`. Sem essas variáveis o cadastro público e o QR pelo próprio gestor ficam desligados.

## Onde está o resto do trabalho do Codex

- Backend: ramo padrão `codex/zoe-v2-foundation-20261126` de `sales-analyzer-backend` (PRs 1 a 12, migrações 067 a 097). Ele parte do commit publicado `720acde`.
- Ramos que só existiam no Mac, já equivalentes ao que foi integrado: `arquivo/codex-zoe-v2-opportunities-20261126` (backend) e `arquivo/codex-zoe-v2-opportunity-ui-20261126` (web).
- Plano em PDF do Codex e cópias completas dos dois repositórios (`git bundle`) em `~/v2-unificacao/`.
