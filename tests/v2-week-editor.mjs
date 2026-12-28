// Exercise the daily editor on the compiled app and a local, synthetic account.
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startOnboarding} from "./fixtures/onboarding/server.mjs";

const host = "horarios-teste.localhost";
const browser = await chromium.launch({channel:"chrome"});
const web = await startOnboarding(resolve(process.argv[2]),{host});
async function exercise(width) {
  const account = web.open("hor-conta");
  const ctx = await browser.newContext({viewport:{width,height:900},locale:"pt-BR",reducedMotion:"reduce",
    hasTouch:width<600,isMobile:width<600});
  await ctx.addCookies([{name:"sa2_session",value:account.token,domain:host,path:"/api/v2",httpOnly:true,sameSite:"Strict"}]);
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  if (width!==320) await page.addInitScript(()=>localStorage.setItem("sales-v2-integrated-theme","dark"));
  const monday = page.getByRole("group",{name:"Segunda",exact:true});
  const button = name => page.getByRole("button",{name,exact:true});
  const input = name => monday.getByRole("combobox",{name,exact:true});
  const setTime = async (name,time) => {
    await monday.getByText(name,{exact:true}).waitFor();
    await input(name).fill(time);
    await input(name).press("Tab");
  };
  try {
    await page.goto(web.origin+"/#configurar/horario");
    await page.getByRole("button",{name:/^Horários diferentes/}).click();
    await button("Editar Segunda").click();
    assert.equal(await monday.getByRole("combobox").count(),2);
    await setTime("Início do expediente","09:00");
    await setTime("Fim do expediente","12:00");
    await monday.getByText("Incluir intervalo").click();
    await setTime("Início do intervalo","14:00");
    await setTime("Fim do intervalo","18:00");
    await button("Pronto").click();
    await button("Confirmar horário").click();
    const notice = page.getByText(/O intervalo de segunda deve ficar dentro do expediente/);
    await notice.waitFor();
    assert.equal(account.profile.hoursConfigured,false);
    assert.equal(await monday.locator('input[aria-invalid="true"]').count(),2);
    assert.equal(await input("Início do intervalo").getAttribute("aria-invalid"),"true");
    await setTime("Fim do expediente","18:00");
    await notice.waitFor({state:"detached"});
    await setTime("Início do intervalo","12:00");
    await setTime("Fim do intervalo","14:00");
    await page.evaluate(()=>document.fonts.ready);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if (process.env.SA_EVIDENCE_DIR) await monday.screenshot({path:resolve(process.env.SA_EVIDENCE_DIR,`horario-${width}.png`)});
    await button("Pronto").click();
    await monday.getByText("9h às 18h, intervalo 12h às 14h").waitFor();
    await button("Confirmar horário").click();
    await page.waitForURL(/#configurar\/whatsapp$/);
    assert.deepEqual(account.profile.hours.days.seg,{open:true,start:"09:00",end:"18:00",pause:true,pauseStart:"12:00",pauseEnd:"14:00"});
    assert.equal(account.profile.hours.days.ter.pause,false);
    console.log("Expediente e intervalo OK",width);
  } finally {await ctx.close();}
}
try {
  for (const width of [1440,390,320]) await exercise(width);
} finally {await web.close();await browser.close();}
