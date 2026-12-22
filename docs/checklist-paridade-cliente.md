# Checklist: área da empresa da V1 na V2, com a nova pegada (30/11/2026)

Pedido do dono: "faça um checklist e me avise quando tudo estiver na V2, porém com a nossa nova pegada".
Nova pegada: Conversas é o produto e a entrada; o resto é auxiliar; o empresário entende sozinho, sem consultoria;
um botão principal por tela, verde da marca; mesma complexidade da V1, mais fácil de entender.

Status de cada item: `[ ]` falta, `[~]` construído na prévia local (não pronto), `[x]` pronto (testado de verdade, na conta real).
Ramos: web `claude/conversas-onda1` (~/v2-unificacao/onda1-web), backend `claude/conversas-filtros` (~/v2-unificacao/onda1-backend).

## Fora da lista (decisão do dono)
- Relatório diário: não vamos mais ter.
- Chat da Zoe: sem energia agora (código existe atrás de `zoeChat`).

## Para confirmar com o dono
- Relatórios 12h/18h da V1 (na V1 ficam na Central ADM).
- Quais chaves estão ligadas em produção (`prod.env` é privado; não consegui ler).

## 1. Conversas (o coração)
- [~] Entra direto em Conversas, primeira conversa aberta, menu Visão geral · Conversas · Resultados.
- [~] Lateral na ordem da ação (o que fazer agora, resposta sugerida, o que a Zoe entendeu, detalhes).
- [~] Registrar venda, Começar e Usar na resposta como botões verdes.
- [~] Datas por dia, telefone no lugar de "Contato sem nome", envio indisponível com instrução.
- [~] Backend: 22 filtros da V1 com contagem e período 24h/48h/7d/30d (regras testadas).
- [~] Painel de filtros em grupos (Atenção, Atividade e vendas, Temperatura, Resultados, Arquivos do cliente), com contagem, período, WhatsApp, vendedor e ordem.
- [~] Busca e filtros sem aperto no celular e no computador.

## 2. Resultados › Visão geral (dashboards bonitos da V1)
- [~] Cartões com tendência (conversas, com interesse, vendas, 1ª resposta).
- [~] "Para agir agora" (sem retomada, sinais de risco) levando ao filtro de Conversas.
- [~] Funil "Do interesse à venda".
- [~] Ritmo por dia (conversas, resposta, vendas).
- [~] Por WhatsApp e responsável (conversas, em risco, vendas). Por vendedor individual depende da Equipe (item 5).
- [~] Produtos (conversas e vendas por produto).
- [~] Trabalho da equipe (conversas tratadas).
- [~] Painel da Zoe: valor em risco, 1ª resposta média, esperando resposta, quentes esperando, favoritos, temperaturas, fila com régua de espera.
- [~] Período e WhatsApp no topo.

## 3. Performance (o Uso da V1)
- [~] Tempo de uso da plataforma × tempo no Foco da Zoe, atendimentos, ganhos.
- [~] Por pessoa, dia a dia, períodos 7/15/30/60/90.
- [~] O vendedor vê o próprio.

## 4. Alertas
- [~] Regras com limites próprios (valor em risco a partir de R$, sem resposta há X min, só quentes, por WhatsApp).
- [~] Lista de alertas com não vistos.

## 5. Equipe
- [~] Ficha do vendedor ao clicar (dados, WhatsApps, uso, resultados).
- [~] Editar nome e telefone, pausar e reativar acesso, enviar recuperação de senha (ficha), reenviar convite (lista). Migração 101. E-mail de acesso muda pelo suporte. WhatsApps e remoção já existem com a chave `teamAccess`.

## 6. WhatsApps e leituras
- [~] Detalhe do WhatsApp: conversas da linha, quantas já analisadas, histórico de leituras, situação.
- [~] Leituras por WhatsApp na ficha da linha (lista completa de diagnósticos ainda sem rota própria).

## 7. Ajustes da Zoe
- [~] Números internos fora do cadastro (Configuração da Zoe).
- [~] Frases de venda e de perda (entram no contexto da leitura, como na V1) e mensagens padrão (em Conversas). Migração 100.
- [~] Pausar e retomar a Zoe em Configuração da Zoe (a pausa já era respeitada em toda a leitura; agora vale sem a chave do chat).

## 8. Foco
- [~] Fila do Foco (a lista vira "Precisam de você" ao começar) e lembrete de hora em hora no minuto escolhido (migração 102). "Propostas" na V1 era só prévia de design, não função.

## 9. Produtos e serviços
- [~] Procura nas conversas (90 dias): produtos citados, conversas, vendas, fora do catálogo com atalho para cadastrar. Cotações e risco por produto ainda não.

## 10. Portal do vendedor
- [~] O vendedor vê Resultados e Performance só dos próprios WhatsApps e de si mesmo (escopo do backend). Falta conferir na conta real de vendedor.

## 11. Sua empresa
- [~] CNPJ, site e Instagram já existem em Ajustes › Empresa (conferido no código).

## 12. Conectores
- [~] Nowz: conexão real já existe na V2 (chave `SA_MEMORY_ENABLED` + conta Nowz).
- [ ] DataCrazy: projeto de integração à parte (portar o cliente da V1 e a importação; precisa de conta DataCrazy de teste para provar).
