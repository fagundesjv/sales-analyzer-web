// Graphical ADM overview on isolated synthetic services. Every chart uses the API's measured data.
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startOnboarding} from "./fixtures/onboarding/server.mjs";
import {staffLogins} from "./fixtures/onboarding/admin.mjs";
import {watchContract} from "./fixtures/onboarding/contract.mjs";
import {recordApi} from "./fixtures/onboarding/real.mjs";
import {durationText, eventLines, perDay} from "../lib/panels-rules.mjs";

const bundle=resolve(process.argv[2]), browser=await chromium.launch({channel:"chrome"}), evidence=process.env.SA_EVIDENCE_DIR;
const contract=watchContract(resolve("tests/fixtures/onboarding/openapi-adm7.json"));recordApi(()=>{},call=>contract.look(call));
if(evidence) await mkdir(evidence,{recursive:true});
const api=(p,path)=>p.evaluate(async path=>(await fetch("/api/admin/"+path)).json(),path);
const pick=async(p,name,option)=>{await p.getByRole("combobox",{name,exact:true}).click();await p.getByRole("option",{name:option,exact:true}).first().click();};
const n=value=>value.toLocaleString("pt-BR");
const figure=async(region,label)=>region.locator("dl > div").filter({has:region.page().getByText(label,{exact:true})}).innerText();
const web=await startOnboarding(bundle,{host:"adm-graficos.localhost",admin:true});
try {
  for(const width of [1440,390,768]) {
    const ctx=await browser.newContext({viewport:{width,height:1000},locale:"pt-BR",reducedMotion:"reduce"}),p=await ctx.newPage(),errors=[],seen=[];
    if(process.env.SA_TEST_DARK==="1") await ctx.addInitScript(()=>localStorage.setItem("sales-v2-integrated-theme","dark"));
    p.setDefaultTimeout(12000);p.on("pageerror",error=>errors.push(error.message));p.on("request",request=>seen.push(request.url()));
    try {
      const who="owner";
      await p.goto(web.origin+"/dashboard");await p.locator("#staff-email").fill(staffLogins[who].email);await p.locator("#staff-password").fill(staffLogins[who].password);await p.getByRole("button",{name:"Entrar",exact:true}).click();
      await p.locator("#factor-code").fill(web.adm.codeFor(staffLogins[who].email));await p.getByRole("button",{name:"Entrar",exact:true}).click();
      const volume=p.getByRole("region",{name:"Volume processado",exact:true}), health=p.getByRole("region",{name:"Conexão das empresas"}), runs=p.getByRole("region",{name:"Análises concluídas",exact:true}), ongoing=p.getByRole("region",{name:"Em andamento agora"});
      await volume.getByRole("img").waitFor();const data=await api(p,"overview?days=30"),an=data.analytics,ov=data.overview;
      assert.match(await figure(volume,"Mensagens processadas"),new RegExp(n(an.messagesAnalyzed)));
      assert.match(await figure(volume,"Conversas analisadas"),new RegExp(n(an.conversationsAnalyzed)));
      assert.match(await figure(volume,"Média de mensagens / dia"),new RegExp(n(perDay(an.messagesAnalyzed,data.period.days))));
      assert.match(await figure(runs,"Análises no período"),new RegExp(n(an.completedRuns)));
      assert.ok((await figure(runs,"Tempo médio de análise")).includes(durationText(an.averageProcessingSeconds)));
      assert.match(await figure(ongoing,"Precisam de atenção"),new RegExp(n(ov.attentionRuns)));
      assert.match(await figure(health,"Empresas"),new RegExp(n(ov.totalCompanies)));
      assert.match(await figure(health,"Usuários dos clientes"),new RegExp(n(ov.totalUsers)));
      await health.getByRole("img").waitFor();await runs.getByRole("img").waitFor();
      const chart=volume.getByRole("group",{name:/^Mensagens processadas no período/});
      await p.mouse.move(0,0);await chart.focus();await chart.press("Home");
      // Wait for the first keyboard selection to commit before advancing to the second point.
      await p.waitForFunction(day => document.querySelector('[aria-label^="Mensagens processadas no período."] [aria-live="polite"]')?.textContent.includes(day), an.daily[0].day);
      await chart.press("ArrowRight");
      await p.waitForFunction(day => document.querySelector('[aria-label^="Mensagens processadas no período."] [aria-live="polite"]')?.textContent.includes(day), an.daily[1].day);
      await chart.press("Escape");
      // The canonical charts expose their measured points in accessible tables as well as graphics.
      const table=volume.getByRole("table");assert.equal(await table.locator("tbody tr").count(),an.daily.length);
      const cells=await table.locator("tbody tr td:last-child").allTextContents();assert.equal(cells.reduce((sum,text)=>sum+Number(text.replaceAll(".","")),0),an.messagesAnalyzed);
      await volume.getByRole("group",{name:"Métrica do volume"}).getByRole("button",{name:"Conversas",exact:true}).click();
      assert.match(await volume.getByRole("img").getAttribute("aria-label"),/Conversas analisadas/);
      const timeline=p.getByRole("list",{name:"Eventos recentes"});assert.equal(await timeline.getByRole("listitem").count(),Math.min(5,data.events.length));
      assert.ok((await timeline.getByRole("listitem").first().innerText()).includes(eventLines(data.events[0]).title));
      assert.equal(await p.getByRole("region",{name:"Atividade recente"}).getByRole("table").count(),0,"recent activity is a timeline");
      await p.getByRole("region",{name:"Situação das contas"}).getByRole("img").waitFor();
      await p.getByRole("region",{name:"Precisam de você"}).waitFor();
      if(evidence) await p.screenshot({path:resolve(evidence,"dashboard-adm-"+width+".png"),fullPage:true});
      await pick(p,"Período","Últimos 7 dias");await p.waitForURL(/periodo=7/);await volume.getByText("Últimos 7 dias",{exact:true}).waitFor();
      const week=await api(p,"overview?days=7");assert.ok((await figure(volume,"Conversas analisadas")).includes(n(week.analytics.conversationsAnalyzed)));
      await p.reload();await volume.getByRole("img").waitFor();assert.equal((await p.getByRole("combobox",{name:"Período",exact:true}).innerText()).trim(),"Últimos 7 dias");
      await pick(p,"Período","Personalizado");await p.getByText("Escolha o primeiro e o último dia do período.").waitFor();const before=seen.length;
      await p.getByLabel("De",{exact:true}).fill("2020-01-01");await p.waitForTimeout(350);assert.equal(seen.slice(before).some(url=>/overview.*from=/.test(url)),false);
      await p.getByLabel("Até",{exact:true}).fill("2020-01-02");await volume.getByText("Nenhuma análise concluída neste período").waitFor();
      assert.ok((await figure(volume,"Mensagens processadas")).includes("0"));assert.ok((await figure(runs,"Tempo médio de análise")).includes("—"));
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"responsive at "+width);
      assert.deepEqual(errors,[]);console.log("ADM gráficos "+width+"px: dados, períodos, estados vazios, acesso de leitura e layout conferidos.");
    } catch(error) {console.error("Runtime errors:",errors);if(evidence) await p.screenshot({path:resolve(evidence,"falha-graficos-"+width+".png"),fullPage:true});throw error;}
    finally {await ctx.close();}
  }
  assert.deepEqual(contract.report(),[]);console.log(contract.seen.size+" respostas no contrato; v2-overview OK");
} finally {await browser.close();await web.close();}
