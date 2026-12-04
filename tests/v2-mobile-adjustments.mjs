// Compiled product with an isolated, in-memory API. No customer account or external provider.
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startOnboarding} from "./fixtures/onboarding/server.mjs";

const bundle = resolve(process.argv[2]);
const evidence = process.env.SA_EVIDENCE_DIR;
if (evidence) await mkdir(evidence, {recursive:true});
const host = "onboarding-teste.localhost";
const web = await startOnboarding(bundle, {host});
const browser = await chromium.launch({channel:"chrome"});
const routes = ["dashboard", "resultados", "oportunidades", "performance"];
try {
  for (const width of [375, 390, 768, 1440]) for (const theme of ["light", "dark"]) {
    const mobile = width <= 600;
    const ctx = await browser.newContext({viewport:{width, height:900}, reducedMotion:"reduce"});
    await ctx.addInitScript(theme => localStorage.setItem("sales-v2-integrated-theme", theme), theme);
    await ctx.addCookies([{name:"sa2_session", value:web.open("leitura-completa").token,
      domain:host, path:"/api/v2", httpOnly:true, sameSite:"Strict"}]);
    const p = await ctx.newPage(), errors = [];
    p.setDefaultTimeout(12000);
    p.on("pageerror", error => errors.push(error.message));
    await ctx.route(/^https?:/, route => {
      if (new URL(route.request().url()).origin === web.origin) return route.continue();
      errors.push("Unexpected external request");return route.abort();
    });
    try {
      await p.goto(web.origin + "/#performance");
      await p.waitForFunction(theme => document.querySelector('[data-ds-v3]')?.getAttribute("data-color-scheme") === theme, theme);
      const strip = p.locator(".sales-context-nav");
      await strip.getByRole("link", {name:"Performance", exact:true}).waitFor();
      for (const route of routes) {
        await strip.locator(`a[href="#${route}"]`).click();
        await p.waitForFunction(route => document.querySelector('.sales-context-nav a[aria-current]')?.getAttribute("href") === "#" + route, route);
        const active = strip.locator('a[aria-current="page"]');
        const boxes = await strip.getByRole("link").evaluateAll(els => els.map(el => {
          const b = el.getBoundingClientRect();return {left:b.left, right:b.right, top:b.top, height:b.height};
        }));
        for (let i = 1; i < boxes.length; i++) assert.ok(boxes[i].left >= boxes[i-1].right, "Section chips must not overlap");
        const selected = await active.boundingBox(), nav = await strip.boundingBox();
        assert.ok(selected.x >= nav.x - 1 && selected.x + selected.width <= nav.x + nav.width + 1, "Active section stays in sight");
        if (mobile) {
          assert.ok(selected.height >= 44, "Sections have touch targets of at least 44px");
          const head = p.locator('.sales-page header h1').first();
          assert.ok(await head.count(), "The page retains its accessible heading");
          assert.ok((await head.locator("xpath=..").boundingBox()).height <= 1, "The duplicate visual title is hidden");
        }
        assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "No page overflow");
      }
      if (evidence) await p.screenshot({path:resolve(evidence, `sections-${width}-${theme}.png`), fullPage:true});
      await strip.locator('a[href="#oportunidades"]').click();
      const pills = p.getByRole("group", {name:"Situação da negociação"});
      await pills.waitFor();
      if (mobile) {
        const y = await pills.getByRole("button").evaluateAll(els => els.map(el => el.getBoundingClientRect().top));
        assert.ok(y.every(top => Math.abs(top - y[0]) < 1), "Negotiation filters stay on one row");
        const last = pills.getByRole("button").last();await last.click();
        assert.equal(await last.getAttribute("aria-pressed"), "true");
      }
      await p.goto(web.origin + "/#entrada");
      const trigger = p.getByRole("button", {name:/^Filtros/});
      await trigger.click();
      const dialog = p.getByRole("dialog", {name:"Filtros de Conversas", exact:true});
      await dialog.waitFor();
      const bounds = await dialog.boundingBox();
      if (mobile) {
        assert.equal(await dialog.evaluate(el => el.tagName), "DIALOG", "Use the canonical modal sheet");
        assert.ok(Math.abs(bounds.y + bounds.height - 900) <= 1, "Sheet anchors to the viewport bottom");
        assert.ok(Math.abs(bounds.width - width) <= 1, "Sheet spans the viewport");
        assert.ok(await dialog.evaluate(el => el.contains(document.activeElement)), "Focus enters the sheet");
        for (let n = 0; n < 35; n++) {
          await p.keyboard.press("Tab");
          assert.ok(await dialog.evaluate(el => el.contains(document.activeElement)), "Tab stays in the sheet");
        }
      } else assert.ok(bounds.width <= 350, "Desktop retains the anchored popover");
      await p.keyboard.press("Escape");await dialog.waitFor({state:"hidden"});
      assert.ok(await trigger.evaluate(el => el === document.activeElement), "Escape returns focus to Filters");
      await trigger.click();await dialog.waitFor();
      await dialog.getByRole("button", {name:"Quentes", exact:false}).filter({hasText:/^Quentes\d*$/}).click();
      await dialog.waitFor({state:"hidden"});
      await p.getByRole("button", {name:"Tirar o filtro Quentes", exact:true}).waitFor();
      await trigger.click();await dialog.waitFor();
      if (mobile) {
        await p.mouse.click(5, 5);await dialog.waitFor({state:"hidden"});
        assert.ok(p.url().endsWith("#entrada"), "Backdrop closes without activating background navigation");
      } else {await p.keyboard.press("Escape");await dialog.waitFor({state:"hidden"});}
      if (evidence) {await trigger.click();await dialog.waitFor();await p.screenshot({path:resolve(evidence, `filters-${width}-${theme}.png`)});}
      assert.deepEqual(errors, []);
      console.log(`mobile adjustments ${width}px ${theme}: sections, filters, focus, dismissal and overflow OK`);
    } catch (error) {
      if (evidence) await p.screenshot({path:resolve(evidence, `failure-${width}-${theme}.png`), fullPage:true});
      throw error;
    } finally {await ctx.close();}
  }
} finally {await browser.close();await web.close();}
