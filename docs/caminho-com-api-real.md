# Caminho inteiro com a API real, nesta máquina

`tests/v2-real.mjs` percorre o caminho de uma empresa nova no pacote compilado. Sem variáveis, usa a API de teste deste repositório. Com as variáveis abaixo, o BFF aponta para uma API real local. O código de produção não muda e não conhece nenhuma dessas variáveis.

| Variável | Para quê | Obrigatória |
| --- | --- | --- |
| `SA_API_URL`, `SA_SERVICE_KEY` | as do BFF, por `node --env-file=ARQUIVO`; endereço só `http://127.0.0.1:PORTA`; a chave nunca é impressa nem copiada | sim |
| `SA_E2E_MAIL` | caixa de e-mail local com a API do Mailpit (`/api/v1/search`, `/api/v1/message/ID`), só `http://127.0.0.1:PORTA` | sim |
| `SA_E2E_SCAN` | comando que faz o dublê do celular ler o código; recebe `E2E_LINE` e `E2E_EMAIL` | para conectar o WhatsApp |
| `SA_E2E_END_TRIAL` | comando que encerra o teste da empresa; recebe `E2E_WORKSPACE` e `E2E_EMAIL` | para o fim do teste |
| `SA_E2E_READING_SECONDS` | quanto esperar a primeira leitura; 180 se não vier | não |
| `LOOKS`, `WIDTHS` | recorte; sem elas, três modelos em 1440 e 390 | não |

Sem `SA_E2E_SCAN`, param como "não rodou" conectar, ler e ver o resultado. Sem `SA_E2E_END_TRIAL`, o fim do teste. "Não rodou" nunca conta como passou.

```bash
node --env-file=ARQUIVO tests/v2-real.mjs .artifacts/previa
```

Passos: criar conta, código da caixa de e-mail local, empresa e senha, perfil, horário, código do WhatsApp, continuar em outro aparelho, WhatsApp conectado, primeira leitura, resultado, fim do teste e recuperar senha.

A suíte falha também com recusa da API que não faz parte do caminho e com erro de página, mesmo que a tela tenha seguido em frente.

## Comparação com a API de teste

Cada rodada grava em `logs/real` a forma do pedido e da resposta de cada rota, só com nome e tipo dos campos (`formas-api.json`, `formas-fixture.json`), e as recusas com método, rota, status e código (`recusas-*.json`). Nenhum valor é guardado: nem e-mail, nem código, nem senha, nem identificador.

```bash
node tests/v2-real.mjs --compare logs/real/formas-api.json logs/real/formas-fixture.json
```

Lista vazia e campo nulo não provam nada e ficam fora da comparação. Toda diferença é defeito de um dos lados.

## O passo Análise e o contrato na rodada de 24/11 (ambiente integrado adm a adm7)
- `real.sh` agora confere contra `tests/fixtures/onboarding/openapi-integrado.json`: os instantâneos do corte, da análise e do adm7 juntos (o `semana` que ele usava era velho e dava 17 divergências que eram só campos novos). Na rodada: 72 passos OK, 28 respostas, 0 divergências.
- O passo Análise (`analysis`) só aparece no modelo padrão e só onde a API liga a leitura configurável (`capabilities.readingSettings`). `v2-real` aceita as duas situações: se o passo aparece, confere o que a API traz, responde com os padrões e confere que o passo ficou `done`; se não, o caminho segue (a web pula o passo). Na rodada ele apareceu em 1440 e 390.

## A Central ADM e o passo Análise com valores próprios, na API real (25/11)
- **Central ADM** (`tests/v2-real-adm.mjs`, `./real.sh tests/v2-real-adm.mjs BUNDLE`): entra com o dono FICTÍCIO do ambiente integrado (e-mail e senha lidos pelo node de `central-adm-dono.json`, a chave da ADM de `admin.env`, ambos 0600 fora do repositório e nunca impressos), cadastra o segundo fator na primeira vez (segredo e reservas ficam em `central-adm-fator.json`, 0600, na mesma pasta) e nas outras entra com um código novo. Percorre as catorze telas construídas (visão geral, mesa, resultados, carteiras, cadastro, usuários nas três abas, Zoe, processamentos, erros e alertas, propostas, playbook, auditoria), lê empresas, pessoas, execuções e Zoe, abre uma conversa por dentro (com o registro de quem viu), liga e desliga a estrela e guarda e desfaz os valores da proposta (409 na versão velha; a auditoria diz a versão e nunca os valores). Resultado: 22 OK, 0 falhas, 26 respostas, 0 divergências no contrato.
- **O que a API real exigiu e a de teste não** (corrigido na porta da equipe e no fixture): `POST`/`PUT` das rotas sem corpo no contrato (`factor/secret`, `team/{id}/code`, `people/{id}/access`, reenvio de convite, entrar numa linha, estrela) respondem 400 sem corpo e só aceitam `{}`: a porta manda um objeto vazio. `desk` aceita no máximo 100 por página (a mesa carregava 200: agora lê de cem em cem e junta) e `desk/conversations` no máximo 50. O fixture passou a recusar o mesmo.
- **Passo Análise com valores próprios** (`v2-real`, modelo padrão): escolhe 30 dias e a primeira cadência que a API permite além da marcada, confere que a API guardou (versão nova, histórico e cadência), que o resumo diz "30 dias, a cada …" (em 1440) e, na tela da própria empresa, que a escolha aparece, que a leitura em vigor e a cobertura estão nas palavras que a API manda e que uma mudança feita ali (15 dias e outra cadência) fica na API. Passou em 1440 e em 390, com 29 respostas e 0 divergências.
