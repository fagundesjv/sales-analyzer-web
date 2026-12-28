// Run only with a disposable, loopback PostgreSQL cluster owned by this test.
import assert from "node:assert/strict";
import {readFile,readdir,mkdir} from "node:fs/promises";
import {resolve,join} from "node:path";
import {pathToFileURL} from "node:url";
import {randomBytes,randomUUID} from "node:crypto";
import {execFileSync} from "node:child_process";
import {once} from "node:events";
import {createRequire} from "node:module";
import {chromium} from "playwright";
import {startFixtureWeb} from "./fixtures/web-bff.mjs";

const [bundle,backendArg]=process.argv.slice(2);
assert.ok(bundle && backendArg);
const repository=resolve(backendArg),target=new URL(process.env.SA_SETTINGS_TEST_DB);
assert.ok(target.hostname==="127.0.0.1" && target.pathname==="/ajustes_teste" && process.env.SA_SETTINGS_TEST_ISOLATED==="1");
const pg=createRequire(join(repository,"package.json"))("pg");
const admin=new pg.Pool({connectionString:target.href,max:1});
const getModule=name=>import(pathToFileURL(join(repository,"src",name+".mjs")));
const captures=process.env.SA_EVIDENCE_DIR;
if(captures)await mkdir(captures,{recursive:true});
let api,web,browser,db;
const originalFetch=globalThis.fetch;
let withholdReceipt=false;
const receiptKeys=[];
let deadlineMs;
const confirmations=[];
let timeoutKind;
let verifiedBatch;
const failures=[];
try{
  const schema=await admin.query("SELECT to_regclass('public.workspaces') AS exists");
  if(schema.rows[0].exists===null){
    for(const file of (await readdir(join(repository,"migrations"))).filter(x=>x.endsWith(".sql")).sort()){
      await admin.query(await readFile(join(repository,"migrations",file),"utf8"));
    }
  }
  Object.assign(process.env,{APP_ENV:"development",NODE_ENV:"development",ENABLE_LOCAL_AUTH:"1",SA_AUTH_PROVIDER:"fixture",
    DATABASE_URL:target.href,SA_SERVICE_KEY:randomBytes(32).toString("hex")});
  db=await getModule("db");
  db.pool.options.options="-c role=sa_api";
  const group=randomUUID(),other=randomUUID();
  await admin.query("INSERT INTO workspaces(id,name) VALUES($1,'Loja de ensaio'),($2,'Outra loja de ensaio')",[group,other]);
  const accounts={};
  for(const role of ["manager","seller"]){
    const id=randomUUID(),email=role+"-"+id+"@example.test",password=randomBytes(24).toString("hex");
    await admin.query("INSERT INTO users(id,name,email,local_password) VALUES($1,$2,$3,$4)",[id,role,email,await db.hashPassword(password)]);
    await admin.query("INSERT INTO memberships(workspace_id,user_id,role) VALUES($1,$2,$3)",[group,id,role]);
    if(role==="manager")await admin.query("INSERT INTO memberships(workspace_id,user_id,role) VALUES($1,$2,$3)",[other,id,role]);
    accounts[role]={id,email,password};
  }
  await admin.query("INSERT INTO call_budgets(workspace_id,month,reserved,consumed) VALUES($1,date_trunc('month',now() AT TIME ZONE 'UTC')::date,7,42)",[group]);
  const line=randomUUID(),conversation=randomUUID();
  await admin.query("INSERT INTO connections(id,workspace_id,owner_id,name,source) VALUES($1,$2,$3,'Linha de ensaio','synthetic')",[line,group,accounts.seller.id]);
  await admin.query("INSERT INTO conversations(id,workspace_id,connection_id,external_id,title,revision) VALUES($1,$2,$3,'qa','Contato de ensaio','r49')",[conversation,group,line]);
  await admin.query("INSERT INTO readings(workspace_id,conversation_id,revision,evidence,summary,priority) SELECT $1,$2,'r'||n,'[]'::jsonb,'Pedido de orçamento','high' FROM generate_series(1,49) n",[group,conversation]);
  await admin.query("UPDATE conversations SET published_revision=revision WHERE id=$1",[conversation]);
  await admin.query("INSERT INTO call_reservations(workspace_id,conversation_id,revision,month,state) SELECT $1,$2,'r'||n,date_trunc('month',now() AT TIME ZONE 'UTC')::date,CASE WHEN n<=42 THEN 'consumed' ELSE 'reserved' END FROM generate_series(1,49) n",[group,conversation]);
  await admin.query("INSERT INTO outcome_events(workspace_id,conversation_id,status,recorded_by,confirmed_by,confirmed_at,amount_cents) VALUES($1,$2,'won',$3,$4,now(),124735)",[group,conversation,accounts.seller.id,accounts.manager.id]);
  api=(await getModule("api")).apiServer().listen(0,"127.0.0.1");
  await once(api,"listening");
  // Retain the real API receipt until the production BFF's own deadline fires.
  // The write has committed. The next call must recover it with the original key.
  const apiOrigin="http://127.0.0.1:"+api.address().port;
  api.prependListener("request",(req,res)=>{
    if((!withholdReceipt && !receiptKeys.length) || !req.url.endsWith("/confirm"))return;
    const started=performance.now();
    const end=res.end;
    res.end=function(...args){
      confirmations.push({status:this.statusCode,ms:Math.round(performance.now()-started)});
      return end.apply(this,args);
    };
  });
  globalThis.fetch=async(input,init)=>{
    if((!receiptKeys.length && !withholdReceipt) || !String(input).startsWith(apiOrigin+"/v1/catalog/imports/") ||
      !String(input).endsWith("/confirm"))return originalFetch(input,init);
    receiptKeys.push(init.headers["Idempotency-Key"]);
    if(!withholdReceipt)return originalFetch(input,init);
    withholdReceipt=false;
    const started=performance.now();
    timeoutKind="before_api_response";
    init.signal.addEventListener("abort",()=>{deadlineMs=Math.round(performance.now()-started);},{once:true});
    const res=await originalFetch(input,init);
    if(!res.ok)return res;
    await res.arrayBuffer();
    timeoutKind="receipt_withheld_after_commit";
    await new Promise((_,reject)=>{
      if(init.signal.aborted)reject(init.signal.reason);
      else init.signal.addEventListener("abort",()=>reject(init.signal.reason),{once:true});
    });
  };
  web=await startFixtureWeb(bundle,0,null,{upstream:{origin:"http://127.0.0.1:"+api.address().port,serviceKey:process.env.SA_SERVICE_KEY}});
  browser=await chromium.launch({channel:"chrome"});
  const readRow=async name=>(await admin.query("SELECT name,sku,version,price_cents FROM catalog_items WHERE workspace_id=$1 AND name=$2",[group,name])).rows;
  const name="Mesa de teste "+randomUUID().slice(0,6);
  for(const role of ["manager","seller"]){
    const viewport=role==="manager"?{width:1440,height:900}:{width:390,height:844};
    const ctx=await browser.newContext({viewport,locale:"pt-BR"}),page=await ctx.newPage();
    page.setDefaultTimeout(10000);
    const text=t=>page.getByText(t,{exact:true}).first(),button=t=>page.getByRole("button",{name:t,exact:true});
    const pick=async(name,option)=>{await page.getByRole("combobox",{name,exact:true}).click();await page.getByRole("option",{name:option,exact:true}).click();
    await page.getByRole("listbox").waitFor({state:"detached"});};
    await page.goto(web.origin+"/#empresa");
    await page.getByLabel("E-mail",{exact:true}).fill(accounts[role].email);
    await page.getByLabel("Senha",{exact:true}).fill(accounts[role].password);
    await button("Entrar").click();
    await text("Conta e acesso").waitFor();
    if(role==="manager")await pick("Alternar empresa","Loja de ensaio");
    await text("Loja de ensaio").waitFor();
    const session=await page.evaluate(()=>fetch("/api/v2/session").then(r=>r.json()));
    assert.equal(session.workspace.id,group);assert.equal(session.workspace.role,role);
    const caps=session.capabilities?.settings || {};
    assert.equal(caps.companyProfileRead,true);
    assert.equal(caps.sellerUsage,true);
    assert.equal(caps.catalogImport,role==="manager");
    assert.equal(caps.companyProfileWrite,role==="manager");
    if(caps.companyProfileRead){
      await page.getByRole("heading",{name:"Identificação e contato"}).waitFor();
      if(role==="manager"){
        const version=await page.evaluate(async ctx=>(await (await fetch("/api/v2/company/profile",{headers:{"X-V2-Context":ctx}})).json()).version,session.user.id+"/"+group);
        const phone=page.getByLabel("Telefone comercial",{exact:true});
        await text("Horário ainda não informado.").waitFor();
        await phone.fill("11912345678");
        await button("Salvar alterações").click();await text("Perfil atualizado.").waitFor();
        await page.reload();await phone.waitFor();assert.equal(await phone.inputValue(),"(11) 91234-5678");
        const profile=(await admin.query("SELECT version,contact FROM workspace_profiles WHERE workspace_id=$1",[group])).rows[0];
        assert.equal(profile.contact.phone,"(11) 91234-5678");assert.equal(profile.version,version+1);
        await button("Configurar expediente").click();
        await page.getByLabel("Fuso horário",{exact:true}).click();await page.getByRole("option",{name:"Manaus",exact:true}).click();
        const opening=page.getByRole("group",{name:"Segunda",exact:true}).getByLabel("Início do expediente",{exact:true});
        await opening.fill("08:15");await opening.press("Tab");
        // Both sections leave in one click, in two versioned writes.
        await page.getByLabel("Instagram",{exact:true}).fill("@loja.ensaio");
        await button("Salvar alterações").click();await text("Perfil atualizado.").waitFor();
        const saved=(await admin.query("SELECT version,hours,online FROM workspace_profiles WHERE workspace_id=$1",[group])).rows[0];
        assert.equal(saved.hours.days.seg.start,"08:15");assert.equal(saved.hours.timezone,"America/Manaus");
        assert.equal(saved.online.instagram,"@loja.ensaio");assert.equal(saved.version,version+3);
        await page.reload();await phone.waitFor();assert.equal(await opening.inputValue(),"08:15");
      }else{
        await text("(11) 91234-5678").waitFor();await text("@loja.ensaio").waitFor();assert.equal(await button("Salvar alterações").count(),0);
      }
    }
    await page.goto(web.origin+"/#uso");
    if(role==="manager"){
      for(const [label,value] of [["Usadas","42"],["Em análise","7"],["Disponíveis","51"]]){
        const row=page.locator("dt").filter({hasText:label}).first().locator("..").locator("dd");
        await row.waitFor();assert.equal(await row.innerText(),value);
      }
      if(captures)await page.screenshot({path:join(captures,"postgres-uso.png")});
    }else if(!caps.sellerUsage)await text("Uso disponível para gestores").waitFor();
    if(caps.sellerUsage){
      if(role==="manager")await page.goto(web.origin+"/#performance");
      try {
      if(role==="manager"){
        const table=page.getByRole("table",{name:"Ganhos registrados e confirmados no mês"});
        const member=table.locator("tbody tr").filter({hasText:"seller"});
        await member.waitFor();assert.match(await member.innerText(),/1\.247,35/);
        assert.equal((await member.locator('[data-col="wins"]').innerText()).trim(),"1");
        assert.equal(await table.locator("tbody tr").count(),2);
        await page.getByText("R$ 1.247,35 confirmados · 1 ganho",{exact:true}).waitFor();
      }else{
        const own=page.locator('dl[aria-label="Meus resultados no mês"]');
        await own.waitFor();assert.deepEqual(await own.locator("dd").allTextContents(),["R$ 1.247,35","1"]);
        const sale=page.getByRole("table",{name:"Vendas que registrei, confirmadas no mês"}).locator("tbody tr");
        await sale.first().waitFor();assert.equal(await sale.count(),1);
        assert.match(await sale.first().innerText(),/Contato de ensaio[\s\S]*R\$ 1\.247,35/);
        assert.equal(await page.getByRole("table").count(),1);
      }
      } catch (e) {failures.push(role+" · leitura individual · "+e.message.split("\n")[0]);}
    }
    await page.goto(web.origin+"/#conexao");await text("Nowz").waitFor();
    await page.getByRole("link",{name:role==="manager"?"Gerenciar WhatsApps":"Ver meus WhatsApps"}).click();
    await page.getByText(/Linha de ensaio|WhatsApp ainda não configurado|Conecte seu primeiro WhatsApp|Nenhum número atribuído/).first().waitFor();
    await page.goto(web.origin+"/#catalogo");
    if(role==="manager"){
      await button("Adicionar primeiro item").click();const dialog=page.getByRole("dialog");
      await dialog.getByLabel("Nome",{exact:true}).fill(name);
      await dialog.getByLabel("Código (SKU)").fill("QA-001");
      await dialog.getByRole("button",{name:"Adicionar produto",exact:true}).click();
      await text(name).waitFor();await page.reload();await text(name).waitFor();
      assert.equal((await readRow(name))[0].sku,"QA-001");
      await page.getByRole("button",{name,exact:true}).click();
      await dialog.getByLabel("Código (SKU)").fill("QA-002");
      await dialog.getByRole("button",{name:"Salvar alterações"}).click();
      await page.getByText(/QA-002/).first().waitFor();
      const [row]=await readRow(name);assert.equal(row.sku,"QA-002");assert.equal(Number(row.version),2);
      if(caps.catalogImport){
        const file=execFileSync(process.env.SA_REVIEW_PYTHON || ".artifacts/import-venv/bin/python",["-c",[
          "import sys,openpyxl","w=openpyxl.Workbook()","s=w.active","s.title='Produtos'",
          "s.append(['Nome','AP','AV','Estoque','SKU'])","s.append(['Luminária QA',222.20,149.90,5,'00072'])","w.save(sys.stdout.buffer)"
        ].join("\n")]);
        await button("Importar itens").click();
        await page.locator("input[type=file]").setInputFiles({name:"catalogo.xlsx",mimeType:"application/octet-stream",buffer:file});
        await button("Revisar itens").click();
        await pick("Nome do item","Nome");await pick("Preço do catálogo","AV");await pick("Código (SKU)","SKU");
        await button("Revisar linhas").click();await dialog.getByText(/149,90/).waitFor();
        const url="**/api/v2/catalog/imports/*/confirm",keys=[];
        await page.route(url,async r=>{
          keys.push(r.request().headers()["idempotency-key"]);
          if(keys.length===1){const committed=await r.fetch();assert.equal(committed.status(),200);return r.abort("failed");}
          await r.continue();
        });
        await button("Aplicar 1 item").click();await dialog.getByRole("alert").waitFor();await button("Aplicar 1 item").click();
        await text("1 criado · 0 atualizados").waitFor();await button("Ver catálogo").click();await page.unroute(url);
        assert.equal(keys.length,2);assert.equal(keys[0],keys[1]);
        const imported=await readRow("Luminária QA");assert.equal(imported.length,1);assert.equal(imported[0].sku,"00072");
        assert.equal(Number(imported[0].price_cents),14990);
        await button("Importar itens").click();
        await page.locator("input[type=file]").setInputFiles({name:"catalogo.csv",mimeType:"text/csv",
          buffer:Buffer.from("Nome;Preço;SKU\nCúpula de ensaio;149,90;00093")});
        await button("Revisar itens").click();await dialog.getByText(/149,90/).waitFor();
        await dialog.getByText("00093",{exact:true}).waitFor();await button("Aplicar 1 item").click();
        await text("1 criado · 0 atualizados").waitFor();await button("Ver catálogo").click();
        const [csv]=await readRow("Cúpula de ensaio");assert.equal(csv.sku,"00093");assert.equal(Number(csv.price_cents),14990);
        await button("Importar itens").click();
        await page.locator("input[type=file]").setInputFiles({name:"duas-condicoes.csv",mimeType:"text/csv",
          buffer:Buffer.from("Nome;Preço;SKU\nVaso Terracota;R$ 150,00 AP / R$ 100,00 AV;00085")});
        await button("Revisar itens").click();await button("Ajustar colunas").click();
        await pick("Valores na mesma célula","Usar preço à vista (AV)");
        await button("Revisar linhas").click();await dialog.getByText(/100,00/).waitFor();await button("Aplicar 1 item").click();
        await text("1 criado · 0 atualizados").waitFor();await button("Ver catálogo").click();
        const [cash]=await readRow("Vaso Terracota");assert.equal(cash.sku,"00085");assert.equal(Number(cash.price_cents),10000);
        await button("Importar itens").click();await button("Colar lista").click();
        await page.getByLabel("Lista de itens").fill("Colagem de ensaio 18,75");
        await button("Revisar itens").click();await dialog.getByText(/18,75/).waitFor();await button("Aplicar 1 item").click();
        await text("1 criado · 0 atualizados").waitFor();await button("Ver catálogo").click();
        const [paste]=await readRow("Colagem de ensaio");assert.equal(Number(paste.price_cents),1875);
        // A concurrent catalog change invalidates the entire preview, including unrelated new rows.
        await button("Importar itens").click();await button("Colar lista").click();
        await page.getByLabel("Lista de itens").fill("Nome\tPreço\tSKU\nCúpula de ensaio\tR$ 135,00 AP / R$ 115,00 AV\t00093\nMesa do lote misto\t10,00\tMIX-1");
        await button("Revisar itens").click();await button("Ajustar colunas").click();
        await pick("Valores na mesma célula","Usar preço à vista (AV)");
        await button("Revisar linhas").click();await button("Aplicar 2 itens").waitFor();
        await admin.query("UPDATE catalog_items SET version=version+1 WHERE workspace_id=$1 AND sku='00093'",[group]);
        await button("Aplicar 2 itens").click();await dialog.getByText(/Um item do catálogo mudou depois da revisão/).waitFor();
        assert.equal(await button("Aplicar 2 itens").count(),0);
        assert.equal((await readRow("Mesa do lote misto")).length,0);
        await button("Atualizar prévia").click();
        await button("Aplicar 2 itens").waitFor();
        await admin.query("UPDATE catalog_imports SET expires_at=now()-interval '1 minute' WHERE workspace_id=$1 AND result IS NULL",[group]);
        await button("Aplicar 2 itens").click();await dialog.getByText(/A prévia expirou/).waitFor();
        assert.equal((await readRow("Mesa do lote misto")).length,0);
        await button("Atualizar prévia").click();
        const [mixedReceipt]=await Promise.all([
          page.waitForResponse(response=>response.url().endsWith("/confirm"),{timeout:55000}),
          button("Aplicar 2 itens").click(),
        ]);
        assert.equal(mixedReceipt.status(),200,"Recibo do lote misto: "+mixedReceipt.status());
        await text("1 criado · 1 atualizado").waitFor();await button("Ver catálogo").click();
        assert.equal(Number((await readRow("Cúpula de ensaio"))[0].price_cents),11500);
        const csvRows=Array.from({length:1000},(_,i)=>["Peça de escala "+i,"8,75","ENS-"+i].join(";"));
        await button("Importar itens").click();
        await page.locator("input[type=file]").setInputFiles({name:"mil-itens.csv",mimeType:"text/csv",buffer:Buffer.from(["Nome;Preço;SKU",...csvRows].join("\n"))});
        await button("Revisar itens").click();await button("Aplicar 1000 itens").waitFor();
        withholdReceipt=true;
        await button("Aplicar 1000 itens").click();
        await dialog.getByText("Aguardando confirmação do catálogo…").waitFor();
        await dialog.getByText(/O recibo ainda não chegou/).waitFor({timeout:60000});
        assert.ok(deadlineMs>38000 && deadlineMs<55000,"Conferir deadline de importação: "+deadlineMs);
        const [receipt]=await Promise.all([
          page.waitForResponse(response=>response.url().endsWith("/confirm") && response.request().method()==="POST",{timeout:55000}),
          button("Aplicar 1000 itens").click(),
        ]);
        const receiptBody=await receipt.json();
        assert.equal(receipt.status(),200,"Recibo do lote: "+JSON.stringify({status:receipt.status(),error:receiptBody.error?.code,deadlineMs,timeoutKind,confirmations}));
        await text("1000 criados · 0 atualizados").waitFor();await button("Ver catálogo").click();
        assert.equal(receiptKeys.length,2);assert.equal(receiptKeys[0],receiptKeys[1]);
        const totals=(await admin.query("SELECT count(*)::int AS count,sum(price_cents)::text AS cents FROM catalog_items WHERE workspace_id=$1 AND sku LIKE 'ENS-%'",[group])).rows[0];
        assert.equal(totals.count,1000);assert.equal(totals.cents,"875000");
        assert.deepEqual(confirmations.map(request=>request.status),[200,200]);
        verifiedBatch={items:totals.count,totalCents:totals.cents,reconciled:true,receiptShown:true,sameKey:true,deadlineMs,timeoutKind,confirmations};
      }
      await page.goto(web.origin+"/#empresa");await pick("Alternar empresa","Outra loja de ensaio");
      await text("Outra loja de ensaio").waitFor();await page.goto(web.origin+"/#catalogo");await button("Adicionar primeiro item").waitFor();
    }else{
      await page.getByLabel("Buscar no catálogo").fill(name);
      await text(name).waitFor();assert.equal(await button("Adicionar produto").count(),0);
      const code=await page.evaluate(async ctx=>(await fetch("/api/v2/catalog/items",{method:"POST",headers:{"Content-Type":"application/json",
        "X-V2-Context":ctx,"Idempotency-Key":crypto.randomUUID()},body:JSON.stringify({kind:"product",name:"Tentativa",availability:"available"})})).status,session.user.id+"/"+group);
      assert.equal(code,403);
    }
    console.log(JSON.stringify({role,failures:failures.filter(f=>f.startsWith(role)),revision:web.revision,postgres:true,login:true,profile:caps.companyProfileRead?(role==="manager"?"contact_and_hours_persisted":"read_only"):null,catalog:role==="manager"?"create_read_update_and_isolation":"read_and_write_denied",imports:role==="manager" && caps.catalogImport?"xlsx_csv_paste_dual_price_and_idempotent_retry":null,largeBatch:role==="manager"?verifiedBatch:null,capabilities:session.capabilities?.settings ?? null}));
    await ctx.close();
  }
  assert.deepEqual(failures,[]);
}finally{
  globalThis.fetch=originalFetch;
  await browser?.close();await web?.close();
  if(api){api.closeAllConnections();await new Promise(resolve=>api.close(resolve));}
  await db?.pool.end();await admin.end();
}
