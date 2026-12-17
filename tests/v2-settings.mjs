// Production Web bundle against two synthetic workspaces. No client data or provider calls.
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
import {chromium} from "playwright";
import {companies,startSettingsReview} from "./fixtures/settings-review/server.mjs";
const bundle=process.argv[2],out=process.env.SA_EVIDENCE_DIR;
assert.ok(bundle,"Informe o pacote de prévia.");
if(out)await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:"chrome"});
async function exercise(role,width,dark){
  const tenants=companies();
  const web=await startSettingsReview(bundle,{role,tenants,reviewHost:"ajustes-teste.localhost"});
  const browserContext=await browser.newContext({viewport:{width,height:width<600?844:900},locale:"pt-BR",serviceWorkers:"block",reducedMotion:"reduce"});
  const page=await browserContext.newPage(),errors=[],usageReads=[];
  page.setDefaultTimeout(9000);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("request",req=>{if(req.url().includes("/budget/usage"))usageReads.push(req.url());});
  if(dark)await page.addInitScript(()=>localStorage.setItem("sales-v2-integrated-theme","dark"));
  const exact=value=>page.getByText(value,{exact:true}).first();
  const btn=name=>page.getByRole("button",{name,exact:true});
  const route=hash=>page.goto(web.origin+"/#"+hash);
  const pick=async(name,option)=>{await page.getByRole("combobox",{name,exact:true}).click();await page.getByRole("option",{name:option,exact:true}).click();
    await page.getByRole("listbox").waitFor({state:"detached"});};
  async function screen(name){
    await page.evaluate(()=>document.fonts.ready);
    assert.doesNotMatch(await page.locator("body").innerText(),/evolution|\bV2\b|\bUTC\b|US\$|provedor/i);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+" ultrapassa "+width);
    // Ajustes keeps one compact header: the icon, the name and what to do, with no subtitle.
    const head=page.locator(".settings-content header").first();
    if(await head.count()){
      const box=await head.boundingBox();
      assert.equal(await head.locator(":scope > p").count(),0,name+" não usa subtítulo");
      assert.equal(await head.locator('span[aria-hidden="true"] > svg').count(),1,name+" usa ícone no título");
      const rhythm=await head.evaluate(el=>Math.round(el.nextElementSibling.getBoundingClientRect().top-el.getBoundingClientRect().bottom));
      assert.equal(rhythm,16,name+" mantém o espaço abaixo do cabeçalho");
      // Only "Produtos e serviços" takes a second line, and only on the narrowest phone.
      const expected=width<600?(width===320 && ["catalogo","importacao"].includes(name) && role==="manager"?69:57):53;
      assert.equal(Math.round(box.height),expected,name+" mantém a altura do cabeçalho");
    }
    const variants=await page.evaluate(()=>{
      const walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),found=new Set();
      while(walk.nextNode()){
        const el=walk.currentNode.parentElement;
        if(walk.currentNode.data.trim() && el.checkVisibility())found.add(getComputedStyle(el).fontFeatureSettings);
      }
      return [...found];
    });
    assert.deepEqual(variants,["normal"],name+" mistura variantes da fonte");
    if(out)await page.screenshot({path:join(out,[name,role,width,dark?"dark":"light"].join("-")+".png"),animations:"disabled"});
  }
  try {
    await route("conexao");await exact(role==="manager"?"Há linhas conectadas":"1 linha conectada").waitFor();
    await page.getByRole("heading",{name:"Em breve",exact:true}).waitFor();
    const plugins=page.getByRole("region",{name:"Diretório de conectores"}).getByRole("article");
    assert.equal(await plugins.count(),7);
    await screen("conectores");
    const find=page.getByLabel("Buscar conectores",{exact:true});
    await find.fill("helena");assert.equal(await plugins.count(),1);await exact("Nowz").waitFor();
    await find.fill("sem correspondência");await exact("Nenhum conector encontrado").waitFor();
    await btn("Limpar busca").last().click();assert.equal(await plugins.count(),7);
    await btn("CRM").click();assert.equal(await plugins.count(),2);await btn("Todos").click();
    await page.getByRole("link",{name:role==="manager"?"Gerenciar WhatsApps":"Ver meus WhatsApps",exact:true}).click();
    await exact(role==="manager"?"Comercial 01":"Comercial 02").waitFor();
    await screen("whatsapps");
    if(role==="manager"){
      const numbers=page.getByRole("table",{name:"Números de WhatsApp"});
      assert.equal(await numbers.getByText("Luísa Santos",{exact:true}).filter({visible:true}).count(),1);
      await btn("Próxima").click();await exact("Comercial 26").waitFor();
      await btn("Ver conexão de Comercial 26").click();await page.getByRole("dialog",{name:"Comercial 26"}).waitFor();
      await page.keyboard.press("Escape");
    } else assert.equal(await exact("Comercial 01").count(),0);
    await route("uso/ajustes");
    if(role==="seller"){await exact("Meus ganhos registrados").waitFor();assert.equal(usageReads.length,0);}
    else {
      await exact("2.950").waitFor();await exact("8.630").waitFor();await exact("420").waitFor();await screen("uso");
      await btn("Mês anterior").click();await exact("Sem uso registrado neste mês").waitFor();
      assert.equal(await page.getByRole("table").count(),0);
      await btn("Ver mês atual").click();await exact("2.950").waitFor();
      const budget="**/api/v2/budget/usage?*";
      await page.route(budget,r=>r.fulfill({status:503,json:{error:{code:"temporarily_unavailable",message:"Leitura indisponível."}}}));
      await page.reload();await btn("Tentar novamente").waitFor();
      await page.unroute(budget);await btn("Tentar novamente").click();await exact("2.950").waitFor();
    }
    const members=page.getByRole("table",{name:"Ganhos registrados e confirmados no mês"});
    if(role==="manager"){
      assert.equal(await members.count(),0);
      await route("performance");await members.waitFor();
      const pager=page.getByRole("navigation",{name:"Paginação de pessoas"}),amounts=[];
      for(;;){
        const rows=await members.locator("tbody tr").allInnerTexts();
        amounts.push(...rows.map(text=>Number(text.match(/R\$ ([\d.]+),(\d\d)/).slice(1).join("").replaceAll(".",""))));
        const next=pager.getByRole("button",{name:"Próxima"});
        if(await next.isDisabled())break;
        await next.click();
      }
      assert.equal(amounts.length,34);
      assert.deepEqual(amounts,[...amounts].sort((a,b)=>b-a),"Ordena pelo valor registrado");
      const total=amounts.reduce((sum,value)=>sum+value,0);
      await page.getByText("R$ "+(total/100).toLocaleString("pt-BR",{minimumFractionDigits:2})+" confirmados",{exact:false}).waitFor();
    }else {
      const own=page.locator("dl").filter({has:exact("Ganhos confirmados")});
      await own.waitFor();assert.deepEqual(await own.locator("dd").allTextContents(),["R$ 1.875,00","3"]);
      assert.equal(await members.count(),0);
      // The list is exactly what the card counts: recorded by this person, confirmed in this month.
      const sales=page.getByRole("table",{name:"Vendas que registrei, confirmadas no mês"}).locator("tbody tr");
      await sales.first().waitFor();
      const amounts=(await sales.allInnerTexts()).map(text=>Number(text.match(/R\$ ([\d.]+),(\d\d)/).slice(1).join("").replaceAll(".","")));
      assert.deepEqual([amounts.length,amounts.reduce((sum,value)=>sum+value,0)],[3,187500]);
      for(const hidden of ["Paulo Siqueira","Helena Prado"])assert.equal(await exact(hidden).count(),0);
      await screen("uso");
      const won="**/api/v2/conversations?outcome=won*";
      // A list that does not match the card, or that cannot be read whole, gives way to Ganhos.
      const extra=page.getByRole("link",{name:"Ver vendas em Ganhos",exact:true});
      await page.route(won,async r=>{const response=await r.fetch(),body=await response.json();body.items.splice(0,1);await r.fulfill({response,json:body});});
      await page.reload();await extra.waitFor();assert.equal(await sales.count(),0);assert.equal(await own.locator("dd").first().innerText(),"R$ 1.875,00");
      await page.unroute(won);
      await page.route(won,r=>r.fulfill({status:503,json:{error:{code:"temporarily_unavailable",message:"Leitura indisponível."}}}));
      await page.reload();await exact("Leitura indisponível.").waitFor();await own.waitFor();
      await page.unroute(won);await btn("Tentar novamente").click();await sales.first().waitFor();
      let pages=0;
      await page.route(won,async r=>{const body=await (await r.fetch()).json();pages++;
        await r.fulfill({json:{items:pages===1?body.items.slice(0,2):body.items,nextCursor:pages===1?body.items[1].id:null}});});
      await page.reload();await sales.first().waitFor();assert.equal(pages,2);assert.equal(await sales.count(),3);
      await page.unroute(won);
      await sales.first().getByRole("link").click();await page.getByRole("article",{name:/^Atendimento de /}).waitFor();
      await route("uso");await own.waitFor();
      await btn("Mês anterior").click();
      await exact("Sem ganhos confirmados neste mês").waitFor();assert.equal(await own.count(),0);
      assert.equal(await page.getByRole("table").count(),0);await screen("uso-vazio");
      await btn("Ver mês atual").click();await own.waitFor();
    }
    await route("empresa");await page.getByRole("heading",{name:"Identificação e contato"}).waitFor();await screen("empresa");
    if(role==="manager"){
      const phone=page.getByLabel("Telefone comercial",{exact:true}),cep=page.getByLabel("CEP",{exact:true}),form=page.getByRole("form",{name:"Perfil da empresa"});
      assert.equal(await btn("Salvar alterações").count(),0);
      // Masks apply while typing and keep only what the field accepts.
      await page.getByLabel("CNPJ",{exact:true}).pressSequentially("11222333000181x9");
      assert.equal(await page.getByLabel("CNPJ",{exact:true}).inputValue(),"11.222.333/0001-81");
      await cep.fill("123");await btn("Salvar alterações").click();
      await exact("O CEP precisa de oito dígitos.").waitFor();
      assert.equal(await cep.evaluate(el=>el===document.activeElement),true);
      await cep.fill("04567890");assert.equal(await cep.inputValue(),"04567-890");
      assert.equal(await exact("O CEP precisa de oito dígitos.").count(),0);
      // A visit to another section keeps what was typed. Discarding returns to the saved profile.
      await route("equipe");await page.getByRole("table",{name:"Equipe comercial"}).waitFor();
      await route("empresa");await btn("Descartar").waitFor();assert.equal(await cep.inputValue(),"04567-890");
      await screen("empresa-rascunho");
      const dock=await btn("Salvar alterações").boundingBox();
      assert.ok(dock.y+dock.height<=(width<600?844:900),"Salvar deve ficar visível");
      await btn("Descartar").click();assert.equal(await cep.inputValue(),"01001-000");assert.equal(await btn("Salvar alterações").count(),0);
      await phone.fill("11912345678");await phone.press("Tab");assert.equal(await phone.inputValue(),"(11) 91234-5678");
      if(width===1440) {
        const version=tenants[0].profile.version;
        tenants[0].profile.version++;
        await btn("Salvar alterações").click();await btn("Carregar versão atual").waitFor();
        assert.equal(await phone.inputValue(),"(11) 91234-5678");
        await btn("Carregar versão atual").click();await page.waitForFunction(()=>document.querySelector('input[type="tel"]').value==="(11) 3000-0000");
        await phone.fill("11912345678");
        const patch="**/api/v2/company/profile";
        const keys=[];
        await page.route(patch,async r=>{
          if(r.request().method()!=="PATCH")return r.continue();
          keys.push(r.request().headers()["idempotency-key"]);
          if(keys.length===1){await r.fetch();return r.abort("failed");}
          return r.continue();
        });
        await btn("Salvar alterações").click();await form.getByRole("alert").waitFor();
        await btn("Salvar alterações").click();await exact("Perfil atualizado.").waitFor();
        await page.unroute(patch);assert.equal(tenants[0].profile.version,version+2);assert.equal(keys.length,2);assert.equal(keys[0],keys[1]);
        // One click saves every changed section, each with its own receipt.
        await page.getByLabel("Instagram",{exact:true}).fill("@aurora.nova");
        await page.getByRole("group",{name:"Domingo",exact:true}).getByRole("switch").click();
        await btn("Salvar alterações").click();await exact("Perfil atualizado.").waitFor();
        assert.equal(tenants[0].profile.version,version+4);
        assert.equal(tenants[0].profile.online.instagram,"@aurora.nova");assert.equal(tenants[0].profile.hours.days.dom.open,true);
      } else {await btn("Salvar alterações").click();await exact("Perfil atualizado.").waitFor();}
      await page.reload();await phone.waitFor();assert.equal(await phone.inputValue(),"(11) 91234-5678");
      await pick("Alternar empresa",tenants[1].profile.contact.name);await exact("Horário ainda não informado.").waitFor();
      assert.equal(await phone.inputValue(),"(11) 3000-0000");
      // Empty sections of a new company show one state, at the same scale and with the same actions.
      tenants[1].catalog.length=0;
      async function emptyScale(title,action){
        await page.getByRole("heading",{name:title}).or(exact(title)).first().waitFor();
        const art=await page.locator("[data-preview]").first().boundingBox();
        assert.ok(Math.abs(art.width-(width<600?Math.min(284,width-80):354))<=24,title+" deve usar a escala padrão ("+art.width+")");
        const box=await btn(action).or(page.getByRole("link",{name:action,exact:true})).first().boundingBox();
        assert.ok(box.height>=(width<700?44:40) && box.height<=46,title+" deve manter o botão padrão ("+box.height+")");
      }
      await route("uso");await emptyScale("Nenhuma análise neste mês","Abrir conversas");
      await page.getByText(/Sua empresa tem 600 análises disponíveis/).waitFor();
      assert.equal(await exact("Análises da empresa").count(),0);await screen("uso-vazio");
      // A failed read of the wins never looks like a month without wins.
      const recorded="**/api/v2/usage/sellers?*",ganhos=page.getByRole("heading",{name:"Ganhos registrados pela equipe"});
      assert.equal(await ganhos.count(),0);
      await page.route(recorded,r=>r.fulfill({status:503,json:{error:{code:"temporarily_unavailable",message:"Leitura indisponível."}}}));
      await route("performance");await ganhos.waitFor();await exact("Leitura indisponível.").waitFor();
      await page.unroute(recorded);await btn("Tentar novamente").last().click();await exact("Leitura indisponível.").waitFor({state:"detached"});
      await route("uso");await exact("Nenhuma análise neste mês").waitFor();
      await route("catalogo");await emptyScale("Seu catálogo começa aqui","Adicionar primeiro item");
      await emptyScale("Seu catálogo começa aqui","Importar itens");
      const tone=name=>btn(name).evaluate(el=>getComputedStyle(el).backgroundColor);
      assert.notEqual(await tone("Importar itens"),await tone("Adicionar primeiro item"),"Só um botão principal no estado vazio");
      if(width===1440){
        const rail=await page.locator('nav[aria-label="Seções de Ajustes"]').first().locator("xpath=..").boundingBox();
        assert.ok(rail.height<560,"A navegação de Ajustes não estica nas telas vazias ("+rail.height+")");
      }assert.equal(await page.getByPlaceholder("Buscar item…").count(),0);
      await screen("catalogo-vazio");
      await btn("Importar itens").click();
      const first=page.getByRole("dialog",{name:"Importar itens"});await first.waitFor();
      // A company of services starts its catalog from a list, with no product in it.
      await first.getByRole("button",{name:"Serviços",exact:true}).click();await btn("Colar lista").click();
      await page.getByLabel("Lista de itens").fill("Consultoria de abertura 350,00");
      await btn("Revisar itens").click();await btn("Aplicar 1 item").click();await exact("1 criado · 0 atualizados").waitFor();
      await btn("Ver catálogo").click();await exact("Consultoria de abertura").waitFor();
      assert.equal(await btn("Serviços").getAttribute("aria-pressed"),"true");assert.equal(tenants[1].catalog[0].kind,"service");
      await route("empresa");await phone.waitFor();
      await btn("Configurar expediente").click();await page.getByRole("group",{name:"Segunda",exact:true}).waitFor();await btn("Descartar").click();
      await exact("Horário ainda não informado.").waitFor();
      await pick("Alternar empresa",tenants[0].profile.contact.name);
      await page.waitForFunction(()=>document.querySelector('input[type="tel"]')?.value==="(11) 91234-5678");
    } else {
      await exact("(11) 3000-0000").waitFor();
      assert.equal(await page.getByRole("textbox",{name:"Telefone comercial"}).count(),0);assert.equal(await btn("Salvar alterações").count(),0);
    }
    await route("catalogo");await exact("Poltrona Sol").waitFor();await screen("catalogo");
    if(width===1440){await btn("Grade").hover();await page.locator('[role="tooltip"]').filter({hasText:"Grade"}).waitFor();await page.mouse.move(5,5);}
    if(role==="manager"){
      await btn("Próxima").click();await exact("Espelho Ágata").waitFor();
      await btn("Serviços").click();await exact("Consultoria de interiores · Essencial").waitFor();
      await btn("Produtos").click();
      await btn("Adicionar produto").click();
      const editor=page.getByRole("dialog",{name:"Adicionar produto"});await editor.waitFor();await page.waitForTimeout(250);
      if(width>=768){
        const box=await editor.boundingBox();
        assert.ok(Math.abs(box.y+box.height/2-450)<3,"Diálogo deve abrir centralizado");
      }
      await page.keyboard.press("Escape");await editor.waitFor({state:"hidden"});
      await btn("Importar itens").click();
      await page.locator("input[type=file]").setInputFiles({name:"foto.png",mimeType:"image/png",buffer:Buffer.from("x")});
      await exact("Escolha um arquivo XLSX ou CSV de até 2 MB.").waitFor();assert.equal(await btn("Revisar itens").isDisabled(),true);
      await btn("Colar lista").click();
      await page.getByLabel("Lista de itens").fill("Nome\tPreço\nCúpula de revisão\t149,90\nCúpula de revisão\t149,90\nSem preço\tinválido");
      await btn("Revisar itens").click();await exact("Linha 4 · Revisar").waitFor();await screen("importacao");
      assert.equal(await btn("Aplicar 1 item").isDisabled(),true);
      await page.getByRole("dialog").getByRole("button",{name:"Voltar",exact:true}).click();await page.getByLabel("Lista de itens").fill("Cúpula de revisão 149,90\nCúpula de revisão 149,90");
      await btn("Revisar itens").click();
      if(width===1440) {
        const confirmation="**/api/v2/catalog/imports/*/confirm",keys=[];
        await page.route(confirmation,async r=>{
          keys.push(r.request().headers()["idempotency-key"]);
          if(keys.length===1){await r.fetch();return r.abort("failed");}
          return r.continue();
        });
        await btn("Aplicar 1 item").click();await page.getByRole("dialog").getByRole("alert").waitFor();
        await btn("Aplicar 1 item").click();await exact("1 criado · 0 atualizados").waitFor();
        await page.unroute(confirmation);
        assert.equal(keys.length,2);assert.equal(keys[0],keys[1]);assert.equal(tenants[0].catalog.filter(x=>x.name==="Cúpula de revisão").length,1);
      } else      await btn("Aplicar 1 item").click();await exact("1 criado · 0 atualizados").waitFor();
      await btn("Ver catálogo").click();await page.getByLabel("Buscar no catálogo").fill("Cúpula de revisão");
      await exact("Cúpula de revisão").waitFor();
      await btn("Importar itens").click();
      await page.locator('input[type=file]').setInputFiles({name:"lista.csv",mimeType:"text/csv",buffer:Buffer.from("Nome;Preço;SKU\nPoltrona Sol;200,00;SA-001\nLuz de revisão;60,00;QA-101")});
      await btn("Revisar itens").click();await exact("Linha 2 · Atualização").waitFor();
      await btn("Aplicar 2 itens").click();await exact("1 criado · 1 atualizado").waitFor();await btn("Ver catálogo").click();
      await page.getByLabel("Buscar no catálogo").fill("Luz de revisão");await exact("Luz de revisão").waitFor();
      if(width===1440) {
        const buffer=execFileSync(process.env.SA_REVIEW_PYTHON || ".artifacts/import-venv/bin/python",["-c",[
          "import sys,openpyxl","w=openpyxl.Workbook()","s=w.active","s.title='Tabela local'",
          "s.append(['Nome','AP','AV','Estoque','SKU'])","s.append(['Luminária de leitura',19.5,0,5,'00072'])","w.save(sys.stdout.buffer)"
        ].join("\n")]);
        await btn("Importar itens").click();
        await page.locator("input[type=file]").setInputFiles({name:"precos.xlsx",mimeType:"application/octet-stream",buffer});
        await btn("Revisar itens").click();await pick("Preço do catálogo","AV");
        await btn("Revisar linhas").click();await page.getByRole("dialog").getByText(/R\$\s*0,00/).waitFor();
        await btn("Aplicar 1 item").click();await exact("1 criado · 0 atualizados").waitFor();await btn("Ver catálogo").click();
        await page.getByLabel("Buscar no catálogo").fill("00072");await exact("Luminária de leitura").waitFor();
      }
      await route("equipe");const team=page.getByRole("table",{name:"Equipe comercial"}).locator("tbody tr");
      await team.first().waitFor();assert.equal(await team.count(),25);await screen("equipe");
      await btn("Próxima").click();await page.getByText("Página 2",{exact:true}).waitFor();
      for(let i=0;i<40 && await team.count()!==10;i++)await page.waitForTimeout(50);
      assert.equal(await team.count(),10);
      await route("plano");await exact("Franquia de análises").waitFor();await screen("plano");
    } else {
      assert.equal(await btn("Importar itens").count(),0);
      const status=await page.evaluate(async ()=>{
        const session=await fetch("/api/v2/session").then(r=>r.json());
        return (await fetch("/api/v2/catalog/imports/preview",{method:"POST",headers:{"Content-Type":"application/json",
          "Idempotency-Key":crypto.randomUUID(),"X-V2-Context":session.user.id+"/"+session.workspace.id},
          body:JSON.stringify({kind:"product",format:"paste",content:"A 1,00"})})).status;
      });
      assert.equal(status,403);
    }
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({role,width,dark,revision:web.revision,passed:true}));
  } finally {await browserContext.close();await web.close();}
}
try {
  for (const width of [320,390,768,1440]) {
    const managerDark=width===320 || width===768;
    await exercise("manager",width,managerDark);
    await exercise("seller",width,!managerDark);
  }
} finally {await browser.close();}
