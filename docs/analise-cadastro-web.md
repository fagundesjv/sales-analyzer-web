# Passo "Análise" do cadastro (frequência e período) — NÃO PRONTO: só contra a API de teste do contrato

Contrato: `contracts/reading-settings-v2.md` e `fatia2-frequencia.patch` (sha 2ab630617e8d…), `GET` e `PUT /v1/reading-settings`, o passo `analysis` do setup e `capabilities.readingSettings`. Desenho do modelo padrão: telas 13 e 14 de `onboarding-modelos/telas`. O fixture e o teste usam `tests/fixtures/onboarding/openapi-analise.json` (o contrato do corte mais o do patch).

## O que há
- **Passo no setup** (modelo padrão): depois de Horário e antes de WhatsApp, só quando a sessão traz `capabilities.readingSettings` e o setup traz o passo. "Quanto do histórico" (7 dias, 15, 30, 60, 90), "De quanto em quanto tempo" (5, 10, 15, 30 min; 1, 2, 6, 12 h; 1 vez por dia, que abre o horário, padrão 08:00), o desenho ao lado (os dias lidos e as 24 horas, com a loja aberta atrás) e, no celular, só as horas do dia. **Continuar** grava com a `version` lida (`PUT`); **Pular** (`PATCH /v1/onboarding {skip:"analysis"}`) vale o padrão e a tela diz: "Se pular, a Zoe lê 7 dias e volta de hora em hora." Quem clica em Editar volta ao passo.
- **A escolha não some.** O que o servidor aperta (porte, teste, fora do horário, capacidade) aparece em palavras ("Lendo a cada 2 horas: o teste cabe no limite de leitura.") e a escolha fica marcada; a frequência que não cabe fica na tela, desligada, com o motivo (quando a API não diz qual, "O tamanho da conta ou o teste pedem um intervalo maior."). Conflito (`409 reading_settings_conflict`): a tela lê a escolha de agora e avisa.
- **Mesma escolha em Ajustes › Empresa › "Análise da Zoe"** (`analysis-settings.jsx`): gestor salva, vendedor só lê; mostra "120 de 300 conversas lidas" e desde quando cada linha tem mensagens.
- **Os outros dois modelos** (Conversa e Frase) continuam congelados: não desenham o passo, e a web manda pular uma vez (padrão) para o setup seguir.
- Sem a chave (`capabilities.readingSettings` ausente): nenhum passo, nenhuma rota, nenhuma seção.
- Regras sem tela: `lib/reading-settings.mjs`; estado e gravação: `lib/reading-settings.js`; telas: `app/v2/reading-settings.jsx`, `app/v2/analysis-settings.jsx`; setup: `padrao/setup.jsx` (AnalysisStep) e `lib/onboarding-flow.js`. O BFF ganhou `GET` e `PUT reading-settings`.

## O que a tela não faz (de propósito)
- Não mostra custo: a estimativa (`estimate`, nunca medida) não aparece em dólar nem em real.
- Não diz "a leitura espera a conversa acalmar": o silêncio de 10 e 30 minutos é do operador, por empresa, desligado por padrão.
- Não promete histórico completo: `historyRequest` é `not_wired` até haver prova com celular; a tela só diz o que o WhatsApp entregar.
- Não cita o fornecedor do WhatsApp.

## Provas
`v2-analysis` (regras sem tela, o passo com escolhas, o desenho, pular, o piso, o teste que aperta, o conflito, os outros modelos, sem a chave, Ajustes de gestor e de vendedor, celular e escuro, legibilidade, contrato). Capturas: `node capturas/analise.mjs PASTA [dark]` (1440 e 390).

## Falta
Ligar na API real (a chave `SA_READING_SETTINGS_ENABLED` do backend) e provar com celular; o efeito de mudar o horário só no próximo ciclo (hoje só o texto do contrato).
