// A leitura completa nas telas do cliente (`analysis`, contracts/reading-full-v2.md), no pacote compilado, sobre o fixture que segue o contrato (openapi-integrado.json).
// Campo ausente (chave desligada): nada na tela. Nulo (leitura de antes): "Ainda não medida", sem selo e nunca um zero. Presente: o selo de temperatura na lista e no Radar, e o cartão "Análise da Zoe" na conversa.
// A mensagem sugerida é só um rascunho: vai para a caixa de resposta, editável, e só sai depois que a pessoa confirma o atendimento e manda.
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startOnboarding} from "./fixtures/onboarding/server.mjs";
import {watchContract} from "./fixtures/onboarding/contract.mjs";
import {recordApi} from "./fixtures/onboarding/real.mjs";

const bundle = resolve(process.argv[2]), host = "onboarding-teste.localhost", browser = await chromium.launch({channel:"chrome"});
const contract = watchContract(resolve("tests/fixtures/onboarding/openapi-integrado.json"));
recordApi(() => {}, call => contract.look(call));
const web = await startOnboarding(bundle, {host});
async function customer(scenario, width = 1440) {
  const ctx = await browser.newContext({viewport:{width, height:width < 600 ? 844 : 900}, locale:"pt-BR", reducedMotion:"reduce"}), p = await ctx.newPage(), errors = [];
  p.setDefaultTimeout(15000);p.on("pageerror", error => errors.push(error.message));
  await ctx.addCookies([{name:"sa2_session", value:web.open(scenario).token, domain:host, path:"/api/v2", httpOnly:true, sameSite:"Strict"}]);
  return {p, ctx, errors, async close() {assert.deepEqual(errors, []);await ctx.close();}};
}
const settle = async (p, check, what = "a página não chegou lá") => {for (let i = 0; i < 60; i++) {if (await check()) return;await p.waitForTimeout(150);}throw new Error(what);};
const list = p => p.getByRole("region", {name:"Lista de atendimentos"});
const row = (p, name) => list(p).getByRole("link").filter({hasText:name});
// The conversation is the chat with the reading of the Zoe beside it; on a narrow container they are two panes with a switch. The card of the analysis is in the reading.
const showReading = async p => {const pane = p.getByRole("button", {name:"O que fazer", exact:true});if (await pane.isVisible().catch(() => false)) await pane.click();};
const showChat = async p => {const pane = p.getByRole("button", {name:"Conversa", exact:true});if (await pane.isVisible().catch(() => false)) await pane.click();};
const open = async (p, name) => {await row(p, name).click();await p.getByRole("article", {name:new RegExp("Atendimento de " + name)}).waitFor();await showReading(p);};
const card = p => p.getByRole("region", {name:"Análise da Zoe"});
// The details of the analysis are folded under "Ver detalhes da análise": the reading opens them before it reads.
const flat = async locator => {await locator.evaluateAll(els => els.forEach(el => el.querySelectorAll("details").forEach(d => {d.open = true;})));return (await locator.innerText()).replace(/\s+/g, " ");};
const temperatures = ["Quente", "Morno", "Frio"];
try {
  // The key is off: the field is not in the answers, and the page shows nothing of it.
  {const c = await customer("uso-sinal"), {p} = c;await p.goto(web.origin + "/#entrada");await list(p).waitFor();await row(p, "Marina Costa").waitFor();
    for (const word of temperatures) assert.equal(await list(p).getByText(word, {exact:true}).count(), 0, "sem a chave, sem selo " + word);
    await open(p, "Marina Costa");assert.equal(await card(p).count(), 0, "sem a chave, sem o cartão");await c.close();}

  // The reading from before: null is "not measured", never a zero and never a pill.
  {const c = await customer("leitura-anterior"), {p} = c;await p.goto(web.origin + "/#entrada");await row(p, "Marina Costa").waitFor();
    for (const word of temperatures) assert.equal(await list(p).getByText(word, {exact:true}).count(), 0);
    await open(p, "Marina Costa");const text = await flat(card(p));assert.match(text, /A análise completa chega na próxima mensagem/);assert.doesNotMatch(text, /Quente|Morno|Frio|Sem risco|R\$ ?0/);await c.close();}

  // The full reading: the pills of the list, and the card of each conversation by its own state.
  {const c = await customer("leitura-completa"), {p} = c, rounds = {sent:web.control.sent.length, attendance:web.control.attendance.length};
    await p.goto(web.origin + "/#entrada");await row(p, "Marina Costa").waitFor();
    assert.deepEqual(await Promise.all(["Marina Costa", "Rafael Nunes", "Bianca Rocha", "Paulo Siqueira"].map(async name => (await row(p, name).getByText(/^(Quente|Morno|Frio|Inconclusivo|Não se aplica)$/).allInnerTexts()).join())), ["Quente", "Morno", "Frio", ""],
      "a lista leva só quente, morno e frio; o resto se diz no cartão");

    // Hot, with risk, step, quotes and a ready message.
    await open(p, "Marina Costa");const hot = await flat(card(p));
    // The side says what to do now and what the Zoe understood, with the facts in sight (owner, 30/11: nothing folded away).
    for (const piece of ["Quente", "Pediu o orçamento e ficou sem resposta", "Sem resposta", "esperando há 72 h", "Responder sobre as parcelas", "Agora", "Diga em quantas vezes parcela",
      "vcs parcelam em quantas vezes?", "R$ 3.890", "Venda provável"]) assert.ok(hot.includes(piece), piece + " em " + hot);
    assert.doesNotMatch(hot, /Não é venda/, "comercial verdadeiro não vira \"não comercial\"");
    // The statements point at the messages: the link goes to the message and marks it.
    await card(p).getByRole("link", {name:"Ver o trecho citado"}).first().click();await showChat(p);await p.getByRole("group", {name:"Trecho citado pela Zoe"}).waitFor();await showReading(p);assert.match(p.url(), /\/evidencia\/m\d/);
    // The suggested message is a draft: nothing is sent when it is used, the attendance is confirmed first, the text is editable, and it leaves only when the person sends it.
    // The suggestion lives in the conversation, right above the reply.
    await showChat(p);const reply = p.getByRole("region", {name:"Sugestão da Zoe"});assert.match(await flat(reply), /Oi! Parcelamos em até 10x sem juros/);assert.equal(await card(p).getByText(/Parcelamos em até 10x/).count(), 0, "a sugestão não fica na lateral");
    await reply.getByRole("button", {name:"Usar na resposta"}).click();const box = p.getByRole("textbox", {name:"Mensagem de WhatsApp"});await box.waitFor();
    assert.equal(await box.inputValue(), "Oi! Parcelamos em até 10x sem juros. Quer que eu mande a simulação?", "o texto sugerido já abre na caixa");assert.equal(web.control.sent.length, rounds.sent, "usar a mensagem não envia");
    await box.fill("Oi! Parcelamos em até 10x sem juros. Mando a simulação agora?");await p.getByRole("button", {name:"Simular envio"}).click();
    const dialog = p.getByRole("dialog", {name:"Confirmar envio"});await dialog.waitFor();assert.equal(web.control.sent.length, rounds.sent, "nada sai antes de confirmar o destino");
    await dialog.getByRole("button", {name:"Confirmar e enviar"}).click();await settle(p, async () => web.control.sent.length > rounds.sent, "o envio não saiu");
    assert.deepEqual(web.control.sent.slice(rounds.sent).map(x => [x.text, x.ticket]), [["Oi! Parcelamos em até 10x sem juros. Mando a simulação agora?", true]], "sai o texto que a pessoa editou, com a autorização do atendimento");

    // Warm: no risk, a message still being written (a line, no button).
    const dock = async () => {await showChat(p);const text = await flat(p.getByRole("region", {name:"Sugestão da Zoe"}));await showReading(p);return text;};
    await open(p, "Rafael Nunes");const warm = await flat(card(p));assert.match(warm, /Morno/);assert.doesNotMatch(warm, /Risco/, "sem risco, a linha não aparece");assert.match(warm, /Acompanhar a resposta do cliente/);assert.match(await dock(), /A Zoe está escrevendo a sugestão desta conversa. Ela aparece aqui sozinha em instantes./);
    assert.equal(await p.getByRole("button", {name:"Usar na resposta"}).count(), 0);assert.doesNotMatch(warm, /Mensagem sugerida\s+Oi/);
    // Cold: the monthly limit is said, with no button.
    await open(p, "Bianca Rocha");const cold = await flat(card(p));assert.match(cold, /Frio/);assert.match(await dock(), /Limite do mês atingido/);assert.equal(await p.getByRole("button", {name:"Usar na resposta"}).count(), 0);
    // Not commercial: said only because the reading says so; "not applicable" is the temperature; unavailable message is no card.
    await open(p, "Paulo Siqueira");const other = await flat(card(p));assert.match(other, /Não é venda/);assert.doesNotMatch(other, /Não se aplica/, "um sinal só: não é venda");assert.equal(await card(p).getByRole("region", {name:"Mensagem sugerida"}).count(), 0);assert.equal(await card(p).getByText(/Escrevendo|Limite do mês/).count(), 0);
    await c.close();}


  // A phone: the card fits.
  {const c = await customer("leitura-completa", 390), {p} = c;await p.goto(web.origin + "/#entrada");await row(p, "Marina Costa").waitFor();await row(p, "Marina Costa").click();await p.getByRole("article", {name:/Atendimento de Marina Costa/}).waitFor();await showReading(p);await card(p).waitFor();
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "o cartão ultrapassa 390");await c.close();}

  // Only the conversation answers are held to the contract here (the rest of the fixture is not the subject of this suite).
  // One divergence is known and is the package's, not the page's: the written contract (reading-full-v2.md) says the list and the Radar carry `analysis`, and the openapi of the package declares it only in the conversation (`Conversation`),
  // not in the items of the list and of the Radar (`Opportunity`). The page reads what comes; the gap goes back to the backend. Anything else out of the contract fails here.
  const known = /^GET \/v1\/(conversations|radar)\s+resposta 200 \.items\[\]: sobra analysis/, wrong = contract.report().filter(line => /conversations|radar/.test(line));
  assert.deepEqual(wrong.filter(line => !known.test(line)), [], "respostas de conversa fora do contrato:\n" + wrong.join("\n"));console.log("divergência conhecida do pacote: " + wrong.filter(line => known.test(line)).length + " (analysis na lista e no Radar, que o openapi não declara)");
  console.log(contract.seen.size + " respostas conferidas no contrato");
} finally {await browser.close();await web.close();}
console.log("v2-leitura-completa OK");
