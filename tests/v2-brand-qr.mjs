// The pairing code with the brand's colour and mark, and still scanned. Three things:
//  1. the module (lib/brand-qr.js) over codes of every error-correction level, shown plain, small (216 px), blurred, dark and tilted, and read back by an independent reader (the Vision framework of macOS,
//     tests/fixtures/brand-qr-ler.swift) to the very text that was in the code; what is not a code comes back as it came;
//  2. the page with the lines of a company: the first code waits with the loading indicator and shows the redrawn one (the blue never comes first), the renewal keeps the previous code until the new one is ready,
//     a drawing that takes more than a second lets the picture that arrived in (and it stays), and when the drawing cannot be done the picture that arrived comes in at once; every one of them reads the same text.
// Without `swiftc` (another system) the reading back is said not to have run; the rest runs.
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {execFileSync} from "node:child_process";
import {mkdirSync, mkdtempSync, readFileSync, writeFileSync} from "node:fs";
import {createRequire} from "node:module";
import {tmpdir} from "node:os";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {qrPng, startOnboarding} from "./fixtures/onboarding/server.mjs";

const bundle = resolve(process.argv[2]), host = "onboarding-teste.localhost", work = mkdtempSync(resolve(tmpdir(), "brand-qr-"));
const factory = (m => m.default ?? m)(createRequire(import.meta.url)("qrcode-generator"));
const source = readFileSync(resolve("lib/brand-qr.js"), "utf8");
// The independent reader: built once, run over every picture of the case.
let reader = null;
try {execFileSync("swiftc", ["-O", resolve("tests/fixtures/brand-qr-ler.swift"), "-o", work + "/ler"], {stdio: "ignore", timeout: 240000});reader = work + "/ler";} catch {reader = null;}
const readBack = files => {
  if (!reader) return null;
  const out = {};
  for (const line of execFileSync(reader, files, {encoding: "utf8", maxBuffer: 1 << 26}).split("\n").filter(Boolean)) {const [path, text] = line.split("\t");out[path.split("/").pop()] = text;}
  return out;
};
const browser = await chromium.launch({channel: "chrome"});
try {
  // ---- 1. The module.
  const page = await browser.newPage({deviceScaleFactor: 2});
  const load = async () => {await page.setContent("<body></body>");await page.addScriptTag({type: "module", content: source + "\nwindow.q={readModules,brandSvg,brandQr,levelOf};"});await page.waitForFunction(() => window.q);};
  await load();
  const expected = {}, decoded = {}, cases = {novo: [364, ""], novo216: [216, ""], novoBorrado: [364, "filter:blur(1px)"], novoEscuro: [364, "filter:brightness(.45) contrast(.7)"], novoTorto: [364, "transform:perspective(700px) rotateY(20deg) rotateX(10deg) rotate(6deg)"], antigo: [364, ""]};
  for (const level of ["L", "M", "Q", "H"]) for (let i = 0; i < 2; i++) {
    const b64 = n => crypto.randomBytes(n).toString("base64"), text = `2@${b64(90)},${b64(32)},${b64(32)},${b64(32)},1`, qr = factory(0, level);qr.addData(text);qr.make();
    const n = qr.getModuleCount(), grid = Array.from({length: n}, (_, r) => Array.from({length: n}, (_, c) => qr.isDark(r, c)));
    // The picture as the API sends it: blue modules on white, four pixels a module, a quiet zone around.
    const png = await page.evaluate(({grid}) => {const n = grid.length, k = 4, m = 12, c = document.createElement("canvas");c.width = c.height = n * k + 2 * m;const x = c.getContext("2d");x.fillStyle = "#fff";x.fillRect(0, 0, c.width, c.height);x.fillStyle = "#175197";grid.forEach((row, r) => row.forEach((on, q) => on && x.fillRect(m + q * k, m + r * k, k, k)));return c.toDataURL();}, {grid});
    const branded = await page.evaluate(async u => {const r = await window.q.brandQr(u);const i = new Image();i.src = u;await i.decode();const c = document.createElement("canvas");c.width = i.width;c.height = i.height;const x = c.getContext("2d");x.drawImage(i, 0, 0);return {r, level: window.q.levelOf(window.q.readModules(x.getImageData(0, 0, c.width, c.height)))};}, png);
    assert.equal(branded.level, level, "o nível " + level + " é lido do próprio código");assert.ok(branded.r.startsWith("data:image/svg+xml"), "o código nível " + level + " é redesenhado");
    for (const [name, [px, css]] of Object.entries(cases)) {
      await page.setContent(`<body style="margin:0;background:#f0efea"><div style="padding:70px;width:max-content"><img src="${name === "antigo" ? png : branded.r}" width=${px} height=${px} style="display:block;${css}"></div></body>`);
      await page.evaluate(() => document.images[0].decode());
      const file = `${level}${i}-${name}.png`;await page.screenshot({path: work + "/" + file, clip: {x: 0, y: 0, width: px + 140, height: px + 140}});expected[file] = text;
    }
    await load();
  }
  for (const bad of ["data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aK0sAAAAASUVORK5CYII=", "data:image/png;base64,iVBORw0KGgoAAAA", "not an image"])
    assert.equal(await page.evaluate(u => window.q.brandQr(u), bad), bad, "o que não é código volta como veio");
  const read = readBack(Object.keys(expected).map(f => work + "/" + f));
  if (read) {
    const rate = name => Object.entries(expected).filter(([f]) => f.endsWith("-" + name + ".png")).map(([f, text]) => read[f] === text);
    for (const name of ["antigo", "novo", "novo216", "novoBorrado", "novoEscuro"]) assert.ok(rate(name).every(Boolean), name + ": todas as imagens são lidas, com o texto do código (" + rate(name).join() + ")");
    const tilted = rate("novoTorto");assert.ok(tilted.filter(Boolean).length >= Math.ceil(tilted.length * .75), "torta: ao menos três de quatro são lidas (" + tilted.join() + ")");
  }
  console.log("módulo: " + Object.keys(expected).length + " imagens, " + (read ? "lidas de volta pelo leitor independente" : "leitura de volta NÃO rodou (sem swiftc)") + "; o que não é código volta como veio");
  await page.close();

  // ---- 2. The page of the lines of a company, with the fixture that follows the contract.
  const web = await startOnboarding(bundle, {host});
  const watch = "window.__qr=[];new MutationObserver(() => {const i=document.querySelector('img[alt=\"QR Code para conectar o WhatsApp\"]'),w=document.querySelector('span[class*=\"brand-qr-image-module\"][class*=\"wait\"]');window.__qr.push(i ? i.getAttribute('src').slice(0,24) : w ? 'carregando' : '(sem imagem)');}).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['src']});";
  const open = async (init, {clock = false} = {}) => {
    const ctx = await browser.newContext({viewport: {width: 1440, height: 900}, locale: "pt-BR", reducedMotion: "reduce"}), p = await ctx.newPage(), errors = [];
    p.setDefaultTimeout(15000);p.on("pageerror", error => errors.push(error.message));await p.addInitScript(watch + (init ?? ""));if (clock) await p.clock.install();
    await ctx.addCookies([{name: "sa2_session", value: web.open("lin-caiu").token, domain: host, path: "/api/v2", httpOnly: true, sameSite: "Strict"}]);
    return {p, ctx, errors};
  };
  const showCode = async p => {
    await p.goto(web.origin + "/#whatsapps");await p.getByRole("table", {name: "Números de WhatsApp"}).waitFor();
    await p.getByRole("row", {name: /Comercial/}).getByRole("button").first().click();
    const ask = p.getByRole("button", {name: /Gerar (outro código|QR Code)/}).first();await ask.waitFor();await ask.click();
    return p.getByAltText("QR Code para conectar o WhatsApp");
  };
  const sequence = async p => {const all = await p.evaluate(() => window.__qr), first = all.findIndex(x => x !== "(sem imagem)");return all.slice(first).filter((x, k, list) => k === 0 || x !== list[k - 1]);};
  const text = /^https:\/\/example\.test\/(demonstracao\/[0-9a-f]{8}\/\d+|renovado\/\d+)$/;
  const svg = "data:image/svg+xml;chars", png = "data:image/png;base64,iV";
  // The first code: the loading indicator first, then the redrawn one; the picture that arrived is never shown, and the image is never absent after it came. The redrawn one reads the same text.
  {
    const t = await open(), qr = await showCode(t.p);await qr.waitFor();
    await t.p.waitForFunction(() => document.querySelector('img[alt="QR Code para conectar o WhatsApp"]')?.getAttribute("src").startsWith("data:image/svg+xml"), null, {timeout: 8000});
    const seen = await sequence(t.p);
    assert.deepEqual(seen, ["carregando", svg], "primeiro o indicador de carregando, depois o código redesenhado; o azul nunca aparece e a imagem não some depois de vir (" + seen.join(" | ") + ")");
    assert.equal(await qr.evaluate(i => i.naturalWidth > 0 && i.complete), true);await qr.screenshot({path: work + "/pagina-nova.png"});
    const shown = readBack([work + "/pagina-nova.png"]);if (shown) assert.match(shown["pagina-nova.png"], text, "a imagem redesenhada lê o texto do código");
    assert.deepEqual(t.errors, []);await t.ctx.close();
  }
  // The renewal: the previous code stays until the new one is ready; no loading indicator, no blank and no blue in between, and the new code is the one that reads.
  {
    const t = await open("", {clock: true}), qr = await showCode(t.p);await qr.waitFor();
    await t.p.waitForFunction(() => document.querySelector('img[alt="QR Code para conectar o WhatsApp"]')?.getAttribute("src").startsWith("data:image/svg+xml"), null, {timeout: 8000});
    const first = await qr.getAttribute("src");let asked = 0;
    await t.p.route("**/api/v2/lines/*/code", async route => {asked++;const answer = await route.fetch(), body = await answer.json();body.codeDataUrl = qrPng("https://example.test/renovado/" + asked);await route.fulfill({response: answer, json: body});});
    await t.p.evaluate(() => {window.__qr = [];});
    // The page asks for the code again when the time the API gave (20 s) runs out: the clock of the page is moved past it.
    await t.p.clock.fastForward(21000);
    await t.p.waitForFunction(old => document.querySelector('img[alt="QR Code para conectar o WhatsApp"]')?.getAttribute("src") !== old, first, {timeout: 15000});
    await t.p.waitForTimeout(300);const seen = await sequence(t.p);
    assert.ok(!seen.includes("carregando") && !seen.includes("(sem imagem)") && !seen.some(x => x === png), "na renovação o anterior fica até o novo estar pronto, sem carregando, sem branco e sem o azul (" + seen.join(" | ") + ")");
    await (await t.p.getByAltText("QR Code para conectar o WhatsApp")).screenshot({path: work + "/pagina-renovada.png"});const shown = readBack([work + "/pagina-renovada.png"]);
    if (shown) assert.match(shown["pagina-renovada.png"], /renovado\/\d+$/, "o código novo é o que está na tela e lê");
    assert.deepEqual(t.errors, []);await t.ctx.close();
  }
  // The drawing takes more than a second: the picture that arrived comes in after that second, stays, and reads; the late drawing does not swap it.
  {
    const slow = "const decode=HTMLImageElement.prototype.decode;HTMLImageElement.prototype.decode=function(){return this.src.startsWith('data:image/png') ? new Promise(done => setTimeout(() => decode.call(this).then(done), 1800)) : decode.call(this);};";
    const t = await open(slow), qr = await showCode(t.p);const began = Date.now();await qr.waitFor();const waited = Date.now() - began;await t.p.waitForTimeout(2500);
    const seen = await sequence(t.p);assert.deepEqual(seen, ["carregando", png], "passou de um segundo: entra a imagem que chegou e fica, sem troca tardia (" + seen.join(" | ") + ")");
    assert.ok(waited >= 600, "a imagem que chegou esperou o desenho por perto de um segundo (" + waited + " ms)");
    await qr.screenshot({path: work + "/pagina-lenta.png"});const shown = readBack([work + "/pagina-lenta.png"]);if (shown) assert.match(shown["pagina-lenta.png"], text, "a imagem que chegou segue lendo");
    assert.deepEqual(t.errors, []);await t.ctx.close();
  }
  // The drawing cannot be done (no canvas): the picture that arrived comes in at once, after the indicator, stays, and reads.
  {
    const t = await open("HTMLCanvasElement.prototype.getContext = () => null;"), qr = await showCode(t.p);await qr.waitFor();await t.p.waitForTimeout(1500);
    const seen = await sequence(t.p);assert.deepEqual(seen, ["carregando", png], "sem o redesenho entra a imagem que chegou (" + seen.join(" | ") + ")");assert.equal(await qr.evaluate(i => i.naturalWidth > 0 && i.complete), true);
    await qr.screenshot({path: work + "/pagina-original.png"});const shown = readBack([work + "/pagina-original.png"]);if (shown) assert.match(shown["pagina-original.png"], text, "a imagem original segue lendo");
    assert.deepEqual(t.errors, []);await t.ctx.close();
  }
  await web.close();
} finally {await browser.close();}
console.log("v2-brand-qr OK");
