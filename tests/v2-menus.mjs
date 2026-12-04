// Menus of the Central (and of the portal's shell, which share the same menu): opened with the click or the keyboard, the focus is inside;
// Escape closes it and gives the focus back to the button. With "reduce motion" on and off, because the design system's own focus failed with it on.
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startOnboarding, startPreview} from "./fixtures/onboarding/server.mjs";
import {staffLogins} from "./fixtures/onboarding/admin.mjs";

const bundle = resolve(process.argv[2]), host = "onboarding-teste.localhost", browser = await chromium.launch({channel:"chrome"});
const web = await startOnboarding(bundle, {host, admin:true}), preview = await startPreview(web, {port:0, quiet:true});
const company = name => [...web.adm.companies.values()].find(x => x.name === name);
const focused = p => p.evaluate(() => {const a = document.activeElement;return {role:a?.getAttribute("role") ?? "", label:a?.getAttribute("aria-label") ?? a?.textContent?.trim().slice(0, 40) ?? "", inMenu:!!a?.closest?.('[role="menu"]')};});
const menus = p => p.getByRole("menu").count();
async function check(p, button, what) {
  // The click: the focus goes to the menu, no item marked; Escape closes and the button gets the focus back.
  await button.click();await p.getByRole("menu").waitFor();await p.waitForFunction(() => document.activeElement?.getAttribute("role") === "menu", null, {timeout:3000});
  assert.equal((await focused(p)).role, "menu", what + ": o clique leva o foco para o menu");
  await p.keyboard.press("ArrowDown");assert.equal((await focused(p)).role, "menuitem", what + ": a seta desce para o primeiro item");
  await p.keyboard.press("Escape");await p.getByRole("menu").waitFor({state:"detached"});
  await p.waitForFunction(el => document.activeElement === el, await button.elementHandle());
  // The keyboard: Enter opens with the first item in focus; the arrow up from the button, the last.
  await button.focus();await p.keyboard.press("Enter");await p.getByRole("menu").waitFor();await p.waitForFunction(() => document.activeElement?.getAttribute("role") === "menuitem", null, {timeout:3000});
  const first = (await focused(p)).label;await p.keyboard.press("Escape");await p.getByRole("menu").waitFor({state:"detached"});await p.waitForFunction(el => document.activeElement === el, await button.elementHandle());
  await button.focus();await p.keyboard.press("ArrowUp");await p.getByRole("menu").waitFor();await p.waitForFunction(() => document.activeElement?.getAttribute("role") === "menuitem", null, {timeout:3000});
  const last = (await focused(p)).label;assert.notEqual(last, first, what + ": a seta para cima abre no último item");
  await p.keyboard.press("Escape");await p.getByRole("menu").waitFor({state:"detached"});
  // Outside click closes it too.
  await button.click();await p.getByRole("menu").waitFor();await p.mouse.click(720, 4);await p.getByRole("menu").waitFor({state:"detached"});assert.equal(await menus(p), 0);
}
try {
  for (const reducedMotion of ["reduce", "no-preference"]) {
    const ctx = await browser.newContext({viewport:{width:1440, height:900}, locale:"pt-BR", reducedMotion}), p = await ctx.newPage();p.setDefaultTimeout(15000);
    // SA_CPU=4 makes the browser four times slower: a frame gets long, as on a loaded machine. That is where the arrow pressed too soon was lost with "reduce motion" on.
    if (Number(process.env.SA_CPU) > 1) await (await ctx.newCDPSession(p)).send("Emulation.setCPUThrottlingRate", {rate:Number(process.env.SA_CPU)});
    await p.goto(preview.origin + "/abrir/adm");await p.getByRole("button", {name:"Conta de " + staffLogins.owner.name}).waitFor();
    await check(p, p.getByRole("button", {name:"Conta de " + staffLogins.owner.name}), "conta (" + reducedMotion + ")");
    await p.goto(web.origin + "/dashboard#contas/" + company("Brisa Decor").id + "/resumo");await p.getByRole("heading", {name:"Brisa Decor", level:1}).waitFor();
    await check(p, p.getByRole("button", {name:"Mais ações", exact:true}), "ações da empresa (" + reducedMotion + ")");
    await ctx.close();
  }
  console.log("v2-menus OK");
} catch (error) {
  console.error(error);process.exitCode = 1;
  for (const ctx of browser.contexts()) for (const p of ctx.pages()) console.error("--- " + p.url() + "\n" + (await p.locator("body").innerText().catch(() => "")).slice(0, 600));
} finally {
  await Promise.race([browser.close().catch(() => {}), new Promise(done => setTimeout(done, 8000))]);await new Promise(done => preview.close(done));await web.close().catch(() => {});process.exit();
}
