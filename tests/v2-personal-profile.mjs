import {chromium} from "playwright";
import {randomUUID} from "node:crypto";
import assert from "node:assert/strict";
import {startFixtureWeb,json} from "./fixtures/web-bff.mjs";

const browser=await chromium.launch({channel:"chrome"});
async function check(width,role){
  const user={id:randomUUID(),name:"Perfil de teste",email:"perfil@example.test"};
  const workspace={id:randomUUID(),name:"Empresa simulada",role};
  const profile={name:user.name,email:user.email,photo:null,phone:null,canChangeEmail:true};
  const staffRequest=role==="manager";
  if(staffRequest)profile.pendingEmail="novoperfil@example.test";
  const changes=[],errors=[];
  const web=await startFixtureWeb(process.argv[2],0,async(req,res,path)=>{
    if(path==="session")return json(res,200,{user,workspace,workspaces:[workspace],capabilities:{personalProfile:true}});
    if(path==="performance")return json(res,200,{people:[],since:null});
    if(path==="profile"&&req.method==="GET")return json(res,200,profile);
    if(req.method==="GET")return json(res,404,{});
    changes.push(path);
    if(path==="auth/session"&&req.method==="DELETE")return res.writeHead(204).end();
    if(req.headers["x-v2-context"]!==user.id+"/"+workspace.id)return json(res,409,{});
    let text="";
    for await(const chunk of req)text+=chunk;
    const body=JSON.parse(text);
    if(path==="profile"&&req.method==="PATCH"){
      if(Object.keys(body).sort().join(",")!=="name,phone,photo")return json(res,400,{});
      Object.assign(profile,body);user.name=body.name;return json(res,200,profile);
    }
    if(path==="profile/email"&&body.password)return json(res,202,{status:"accepted"});
    if(path==="profile/email/confirm"&&body.code==="345678"){
      delete profile.pendingEmail;
      user.email=profile.email=body.email;return json(res,200,profile);
    }
    return json(res,400,{error:{code:"invalid_confirmation",message:"Confira o código."}});
  },{reviewHost:"perfil.localhost"});
  const page=await browser.newPage({viewport:{width,height:900}});
  page.setDefaultTimeout(6500);
  page.on("pageerror",e=>errors.push(e.message));
  const btn=name=>page.getByRole("button",{name,exact:true});
  const label=name=>page.getByLabel(name,{exact:true});
  const visible=async text=>page.getByText(text,{exact:true}).filter({visible:true}).first().waitFor();
  await page.route(/^https?:/,r=>new URL(r.request().url()).origin===web.origin?r.continue():r.abort());
  try{
    await page.goto(web.origin+"/#performance");
    if(width>600)await page.getByRole("button",{name:/^Conta de /}).filter({visible:true}).first().click();
    else await btn("Mais").click();
    await page.getByText("Meu perfil",{exact:true}).filter({visible:true}).first().click();
    await label("Nome pessoal").fill("Pessoa atualizada");
    await label("Telefone pessoal").fill("11912345678");
    const png=await page.evaluate(()=>{const canvas=document.createElement("canvas");canvas.width=140;canvas.height=120;
      canvas.getContext("2d").fillRect(0,0,90,80);return canvas.toDataURL().split(",")[1];});
    await page.locator('input[type="file"]').setInputFiles({name:"amostra.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")});
    await btn("Remover foto").waitFor();
    await btn("Salvar perfil").click();await visible("Perfil salvo.");
    assert.equal(profile.name,"Pessoa atualizada");assert.equal(profile.phone,"11912345678");
    const image=Buffer.from(profile.photo.split(",")[1],"base64");
    assert.equal(image.toString("ascii",8,16),"WEBPVP8 ");
    assert.equal(image.readUInt16LE(26),96);assert.equal(image.readUInt16LE(28),96);
    await page.reload();await btn("Remover foto").click();await btn("Salvar perfil").click();await visible("Perfil salvo.");
    assert.equal(profile.photo,null);
    if(staffRequest){
      await page.getByText(/A equipe da Sales Analyzer solicitou esta troca/).waitFor();
      assert.equal(await page.locator("#me-pass").count(),0);
    }else{
      await btn("Trocar e-mail").click();await label("Novo e-mail").fill("novoperfil@example.test");
      await page.locator("#me-pass").fill(randomUUID());await btn("Enviar código").click();
    }
    await btn("Confirmar novo e-mail").waitFor();assert.equal(profile.email,"perfil@example.test");
    await page.locator('input[autocomplete="one-time-code"],input[inputmode="numeric"]').first().focus();
    await page.keyboard.type("345678");await btn("Confirmar novo e-mail").click();await visible("novoperfil@example.test");
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
    await btn("Sair e recuperar senha").click();await page.getByRole("heading",{name:"Recuperar senha"}).waitFor();
    assert.deepEqual(changes,["profile","profile",...(staffRequest?[]:["profile/email"]),"profile/email/confirm","auth/session"]);
    assert.deepEqual(errors,[]);console.log({role,width,photo:true,email:true,recovery:true});
  }catch(e){console.error(errors,changes,(await page.locator("body").innerText()).slice(0,550));throw e;}
  finally{await page.close();await web.close();}
}
try{for(const width of [1440,390])for(const role of ["seller","manager"])await check(width,role);}finally{await browser.close();}
