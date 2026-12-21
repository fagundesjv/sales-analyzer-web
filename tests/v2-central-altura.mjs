// No screen of the Central ever shrinks: with a lot of data, with little and with none, the groups take the whole width and go down to the foot of the window.
// And nothing slides sideways inside a screen, with long names and with the scrollbar taking its room, as on a computer with a mouse: only the funnel of the CRM does, by the owner's choice.
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startOnboarding, startPreview} from "./fixtures/onboarding/server.mjs";

const bundle = resolve(process.argv[2]), browser = await chromium.launch({channel:"chrome", ignoreDefaultArgs:["--hide-scrollbars"]});
const web = await startOnboarding(bundle, {host:"onboarding-teste.localhost", admin:true}), preview = await startPreview(web, {port:0, quiet:true});
const sizes = [[1829, 1185], [1440, 900], [1280, 800], [1024, 768], [820, 1180], [390, 844]];
const screens = [["Hoje", "geral"], ["Clientes", "contas"], ["Pessoas", "contas/pessoas"], ["Carteiras", "contas/carteiras"], ["Resultados", "resultados"], ["Uso", "usuarios"], ["Quem usa", "usuarios/uso"], ["Online", "usuarios/acessos"],
  ["CRM", "crm"], ["CRM: lista", "crm", "Lista"], ["CRM: agenda", "crm", "Agenda"], ["CRM: resultados", "crm", "Resultados"], ["CRM: metas", "crm", "Metas"], ["CRM: demonstrações", "crm", "Demonstrações"],
  ["Cobranças", "faturas"], ["Cobranças: meta", "faturas?ver=meta"], ["Cobranças: mês", "faturas?ver=mes"], ["Custos", "financeiro"], ["Custos: serviços", "financeiro", "Serviços"], ["Custos: lançamentos", "financeiro", "Lançamentos"], ["Custos: importar", "financeiro", "Importar e exportar"],
  ["Motor", "zoe/motor"], ["Motor: clientes", "zoe"], ["Motor: volume", "zoe/motor/volume"], ["Logs", "zoe/motor/logs"], ["Ajustes: equipe", "ajustes"], ["Ajustes: segurança", "ajustes/seguranca"], ["Ajustes: auditoria", "ajustes/auditoria"], ["Ajustes: testes", "ajustes/testes"]];
const tabs = ["", "pessoas", "whatsapps", "plano", "uso", "ritmo", "historico"];
const few = {cheio:null, poucos:2, vazio:0}, lists = /^(items|accounts|deals|people|entries|targets|tasks|waiting|runs|calls|events|rows|companies)$/;
const cut = (value, n, depth = 0) => {
  if (!value || typeof value !== "object" || depth > 3) return value;
  for (const key of Object.keys(value)) if (Array.isArray(value[key]) && lists.test(key)) value[key] = value[key].slice(0, n);else cut(value[key], n, depth + 1);
  return value;
};
/** Names as long as the real ones. */
const longer = text => text.replaceAll('"Casa Verde Móveis"', '"Casa Verde Móveis Planejados e Decoração"').replaceAll('"Decor Sul"', '"Cortinas & Persianas"').replaceAll('"Mobília Norte"', '"Mobília Norte Engenharia"').replaceAll(".test\"", ".empresa.test\"");
/** What is painted as a group (a border, a shadow or its own paper), and how far it goes. */
const measure = () => {
  const main = document.querySelector('[data-part="main"]') ?? document.querySelector("main"), area = main.getBoundingClientRect(), paper = getComputedStyle(main).backgroundColor, boxes = [];
  for (const el of main.querySelectorAll("*")) {
    const s = getComputedStyle(el), r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 24 || s.visibility === "hidden" || +s.opacity < .01 || s.position === "fixed" || s.clipPath !== "none") continue;
    if ((s.borderTopWidth !== "0px" && s.borderTopStyle !== "none") || s.boxShadow !== "none" || (s.backgroundColor !== "rgba(0, 0, 0, 0)" && s.backgroundColor !== paper)) boxes.push(r);
  }
  const dock = [...document.querySelectorAll("nav")].map(n => n.getBoundingClientRect()).find(r => r.width > innerWidth * .9 && r.bottom > innerHeight - 4 && r.top > innerHeight * .7);
  const wide = boxes.filter(r => r.width > area.width * .25), floor = dock ? dock.top : Math.min(innerHeight, area.bottom);
  // On a phone or an upright tablet a row of tabs, of filters or of numbers slides under the finger; a table or a page never does.
  const slides = [...document.querySelectorAll("body *")].filter(el => /auto|scroll/.test(getComputedStyle(el).overflowX) && el.clientWidth > 20 && el.scrollWidth > el.clientWidth + 1 && el.getAttribute("aria-label") !== "Funil" && !(innerWidth < 1000 && el.clientHeight < 100))
    .map(el => (el.getAttribute("aria-label") ?? String(el.className).split(" ")[0]) + " " + el.clientWidth + "<" + el.scrollWidth);
  // A group in columns never leaves an empty place at the end of its last row. Names that wrap like words, as who is online, are not one.
  const holes = [...main.querySelectorAll("*")].filter(el => getComputedStyle(el).display.includes("grid") && el.children.length > 2 && el.getBoundingClientRect().width > 200).flatMap(el => {
    const name = el.getAttribute("aria-label") ?? el.parentElement.getAttribute("aria-label") ?? String(el.className).split(" ")[0], rows = [];
    for (const r of [...el.children].map(x => x.getBoundingClientRect()).filter(r => r.width > 2 && r.height > 24)) {
      const row = rows.find(x => r.top < x.bottom - 4 && r.bottom > x.top + 4);if (row) {row.right = Math.max(row.right, r.right);row.n++;} else rows.push({top:r.top, bottom:r.bottom, right:r.right, n:1});
    }
    if (rows.length < 2 || rows[0].n < 2 || rows[0].right < el.getBoundingClientRect().right - 40) return [];
    const empty = Math.round(rows[0].right - rows.at(-1).right);return empty > 60 ? [name + " (" + rows.map(x => x.n).join("+") + ", " + empty + "px)"] : [];
  });
  return {slides, holes, below:Math.round(floor - Math.max(...boxes.map(r => r.bottom))), beside:Math.round(area.right - Math.max(...wide.map(r => r.right))), over:document.documentElement.scrollWidth - innerWidth};
};
const wrong = [];
try {
  for (const [mode, n] of Object.entries(few)) {
    const ctx = await browser.newContext({locale:"pt-BR", reducedMotion:"reduce"}), first = await ctx.newPage();
    await first.goto(preview.origin + "/abrir/adm/dono");await first.getByRole("list", {name:"Fila"}).getByRole("button").first().waitFor();
    // The summary of every client too: each asks for a different number of things, and three or five must still fill their card.
    const [id, ...others] = await first.evaluate(async () => {const d = await (await fetch("/api/admin/desk")).json(), main = (d.items.find(x => x.account.numbers) ?? d.items[0]).account.id;return [main, ...d.items.map(x => x.account.id).filter(x => x !== main)];});await first.close();
    await ctx.route("**/api/admin/**", async route => {
      const url = route.request().url();if (route.request().method() !== "GET" || /admin\/(session|preview)/.test(url)) return route.continue();
      const answer = await route.fetch({maxRetries:3});let body;try {body = JSON.parse(longer(await answer.text()));} catch {return route.fulfill({response:answer});}
      await route.fulfill({response:answer, json:n === null ? body : cut(body, n)});
    });
    const queue = sizes.flatMap(size => [...screens, ...(n === 0 ? [] : [...tabs.map(t => ["Ficha: " + (t || "resumo"), "contas/" + id + (t ? "/" + t : "")]), ...others.map((x, i) => ["Resumo do cliente " + (i + 2), "contas/" + x])])].map(screen => [size, ...screen]));
    await Promise.all(Array.from({length:4}, async () => {
      const p = await ctx.newPage();p.setDefaultTimeout(15000);const errors = [];p.on("pageerror", e => errors.push(e.message));
      for (let next; (next = queue.shift());) {
        const [[width, height], name, hash, tab] = next;
        await p.setViewportSize({width, height});await p.goto(web.origin + "/dashboard?t=" + queue.length + "#" + hash);await p.locator('[data-part="main"] h1, main h1').first().waitFor({state:"attached"});
        if (tab) await p.getByRole("tab", {name:tab}).click();
        // Settled: nothing loading and the same measure twice.
        await p.waitForFunction(() => !document.querySelector('main p[data-center][role="status"], main table[aria-busy="true"]'));
        let now = await p.evaluate(measure);for (let i = 0; i < 20; i++) {await p.waitForTimeout(120);const then = now;now = await p.evaluate(measure);if (then.below === now.below && then.beside === now.beside) break;}
        const where = [mode, width + "x" + height, name].join(" · ");
        if (now.below > 40) wrong.push(where + ": " + now.below + "px vazios embaixo");
        if (now.beside > Math.max(60, width * .04)) wrong.push(where + ": " + now.beside + "px vazios do lado");
        if (now.over > 0) wrong.push(where + ": a página passa " + now.over + "px da tela");
        for (const slide of now.slides) wrong.push(where + ": rola para o lado em " + slide);
        for (const hole of now.holes) wrong.push(where + ": buraco em " + hole);
        for (const error of errors.splice(0)) wrong.push(where + ": " + error);
      }
      await p.close();
    }));
    await ctx.close();
  }
  assert.deepEqual(wrong, []);
  console.log("ok: todas as telas da Central ocupam a largura e vão até o pé da janela");
} finally {await browser.close();await preview.close?.();await web.close();}
