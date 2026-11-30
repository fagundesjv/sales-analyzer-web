# Contratos de Ajustes para integração com a V2

A worktree do backend codex/v2-settings implementa o perfil e o expediente no formato abaixo. A revisão do contrato e o teste com a API e o banco V2 antecedem a habilitação de cada capacidade por empresa. O BFF mantém cookie de sessão e injeta a identidade esperada em `X-V2-Context`. Cada operação deve revalidar identidade, empresa e papel no servidor.

## Descoberta e compatibilidade

A extensão opcional em `GET /v1/session` é `capabilities.settings`. As chaves booleanas iniciais são `companyProfileRead`, `companyProfileWrite`, `catalogImport` e `sellerUsage`. Omitir a chave equivale a desabilitar aquela capacidade. O escopo deve ser recalculado também na resposta de troca de empresa. Um vendedor pode consultar o perfil se a empresa permitir. Editar perfil e importar catálogo são operações de gestor. Convites e troca de empresa continuam na mesma tela.

## Empresa

`GET /v1/company/profile` retorna `{workspaceId,version,contact,online,address,hours,about}`. `version` é um inteiro não negativo. A API devolve o formato integral, inclusive no primeiro acesso. Campos opcionais ausentes podem ser representados por texto vazio ou null. O nome inicial vem da empresa na sessão. O e-mail comercial pertence ao perfil.

| Seção | Propriedades |
| --- | --- |
| contact | name, cnpj, phone, email |
| online | website, instagram, facebook, linkedin |
| address | cep, street, number, extra, district, city, uf |
| hours | Sem configuração a API retorna hours null e hoursConfigured false. O formulário sugere horários somente na edição. Ao salvar, envia timezone IANA e objeto days com seg, ter, qua, qui, sex, sab e dom. Cada dia contém open, start, end, pause, pauseStart, pauseEnd. Horas locais no formato HH:mm. Dia fechado admite horas ausentes. |
| about | about, até 800 caracteres |

`PATCH /v1/company/profile` recebe `{version,section,data}`, onde data contém os campos da seção escolhida. Quando o gestor altera várias seções, a Web envia uma escrita por seção, em sequência, usando a versão devolvida pela anterior e uma Idempotency-Key própria. Devolve o perfil completo depois da transação. Usa Idempotency-Key, valida CNPJ inclusive alfanumérico, telefone com DDD, UF, CEP e intervalo dentro do expediente. Conflito de versão devolve 409 e `company_profile_conflict`. A alteração do nome deve aparecer na próxima leitura da sessão. Dados fiscais e de contato exigem a mesma autorização de leitura da tela.

## Catálogo em lote

A API decide deduplicação, versão e mutações. A proposta transporta o CSV ou Excel original para identificar corretamente a primeira aba, valores de células e SKUs textuais. A colagem usa o mesmo caminho de revisão. Limites iniciais de 2 MiB de arquivo e 1.000 itens. Na leitura do Excel, limitar também linhas, colunas, memória e expansão do arquivo. A extensão opcional catalogImportFormats lista csv, xlsx e paste validados pelo backend. Com catalogImport ativo e a extensão ausente, o contrato da candidata declara CSV, XLSX e colagem. Uma lista vazia desativa a ação. XLS aguarda homologação própria.

1. `POST /v1/catalog/imports/preview` recebe JSON com `kind` (product ou service), `format` (csv, xlsx ou paste), `content` (base64 para arquivo, texto para paste) e `mapping?` (índices de coluna name, amount e sku, com -1 para omitir SKU e priceOption opcional AV ou AP para preços na mesma célula). Usar Idempotency-Key. Quando exigir mapeamento, retornar `{workspaceId,needsMapping:true,sheet,mapping:{columns,chosen,ignored}}`. Oferta AP/AV ou estoque exige escolha explícita do preço e exibição das colunas ignoradas.
2. A prévia válida retorna `{workspaceId,id,sheet,mapping?,items}` com UUID do lote e até mil itens `{line,name,sku,priceCents,status,issue?}`. Estados new, update, duplicate e invalid. Valor zero é distinto de preço ausente. Guardar as versões lidas, usuário e empresa. A confirmação nunca aceita as linhas de volta do navegador.
3. `POST /v1/catalog/imports/{id}/confirm` recebe `{}` e uma Idempotency-Key estável para o lote. Retorna `{workspaceId,importId,created,updated,skipped}`. Se o recibo se perder, repetir a confirmação deve retornar o resultado original, inclusive em outro processo. Em conflito com alteração posterior ao preview, responder 409 `catalog_import_conflict` sem aplicar parte do lote. Expiração pode responder 410 `catalog_import_expired`. Nos dois casos, a Web informa o motivo e permite atualizar a prévia mantendo o arquivo ou texto e a escolha AP/AV, com uma nova chave de revisão. Gestor confirma apenas um lote do próprio escopo. O BFF aguarda 45 segundos tanto na prévia quanto na confirmação. Se o prazo expirar, a Web mantém o lote e repete com a mesma chave para recuperar o recibo.

## Uso por vendedor

`GET /v1/budget/usage?period=AAAA-MM` continua sendo a fonte do consumo comercial agregado e do custo do provedor. A Web usa `commercial` e `cost.blockedReason`. Custo, tarifa e tokens pertencem à plataforma e ficam fora da tela da empresa. Saldo e ganhos têm unidades distintas.

A candidata implementa `GET /v1/usage/sellers?period=AAAA-MM&limit=25&cursor=UUID`. A Web pede `limit=100`. A tela diz **Registrado por**, porque é o que a API comprova. Com a equipe inteira em uma página, ordena pelo valor registrado e soma o total do mês. Acima disso, mantém a ordem e a paginação da API, sem barras nem total. Em um mês sem análises, a lista só some depois de uma leitura confirmada da equipe inteira sem ganhos. Falha de leitura aparece com a opção de tentar novamente. Em **Meu uso**, a lista de vendas vem de `GET /v1/conversations?outcome=won`, lida por inteiro (até 500 conversas) porque a rota não filtra por mês nem por autor. A Web mantém as vendas com recordedBy da própria pessoa e confirmedAt no mês (UTC, como a API) e só mostra a lista quando a quantidade e a soma em centavos são iguais às do cartão. Em qualquer diferença, por exemplo uma linha que trocou de responsável, fica o cartão com o caminho para Ganhos. Um filtro por mês e autor na API dispensa a leitura completa. Linha compartilhada não vira desempenho individual. Retorna workspaceId, period, items, nextCursor e attribution. A Web exige wins igual a recorded_by. Usa recordedWins e recordedAmountCents, em centavos, para as vendas que a pessoa registrou e que foram confirmadas no período. Calls igual a unavailable significa que consumo, saldo e limite individuais seguem sem atribuição comprovada. A tela mantém a medição de IA da empresa e respeita o escopo do vendedor.

## Capacidades por fonte

`GET /v1/connections` mantém `capabilities.whatsappSelfServe` e pode acrescentar `capabilities.sources` com chaves nowz e datacrazy. Para cada fonte, a proposta usa `{state}` com unavailable, available, connected ou attention. Estado é por empresa e papel e só pode ser publicado pelo adaptador autorizado. A Web aguarda também as operações de gestão antes de oferecer cadastro de chaves ou envio de mensagens.

| Fonte | Escopo do adaptador |
| --- | --- |
| WhatsApp | Provedor dedicado V2. Estado das linhas, pareamento QR e gestão conforme capacidade e papel. |
| Nowz / Helena | Descoberta de canais, importação, diagnóstico, Radar e atendimento com escopo por empresa e controle de reenvio. Na navegação V2, resultados e consultas comerciais são acessados pela Zoe. |
| DataCrazy | Autenticação e seleção de instâncias, conversas, mensagens e envio confirmado após ativar atendimento. Direção e autoria ainda dependem de validação para alimentar diagnóstico ou Radar. |

HubSpot, Pipedrive, Meta Ads e Webhooks estavam planejados na V1. O módulo incorporado Orderme é uma distribuição para parceiros. [Inventário da V1](https://github.com/fagundesjv/sales-analyzer/blob/6a52bcdb725dca34f399c52ba5c1f3f8aace3028/lib/integrations/plugin-catalog.ts)

### Integração local em 23/11

O front segue o contrato da candidata do backend (`contracts/settings-v2.md` na branch codex/v2-settings). Telefone e expediente voltam do PostgreSQL após salvar e recarregar. A leitura de texto do SheetJS preserva preços com vírgula e zeros à esquerda do SKU. O ensaio cobre CSV UTF-8, XLSX com preço AP/AV e colagem. Cada caso confere o valor final em centavos no banco. A Web bloqueia confirmação de lotes com linhas inválidas.

A consulta de ganhos por pessoa utiliza o autor do registro e o mês de confirmação. O gestor vê os registros da equipe em tabela paginada. O vendedor vê o valor e a quantidade dos ganhos que registrou e foram confirmados no mês, com a lista dessas vendas. Plano e recarga seguem no front. A integração de Nowz/Helena e DataCrazy fica reservada para uma branch própria (codex/v2-conectores) após Ajustes. Os cartões aguardam os adaptadores, a interface de conexão e credenciais próprias da V2. Incluir DataCrazy nas análises depende de validar direção e autoria das mensagens.
