// The doors of the preview's script: /abrir/adm (owner), /abrir/adm/gerente and /abrir/adm/leitura open the Central already in, with no e-mail, password or code.
// They live only in the preview's script. The product's server has no such door, and the BFF of the team has no word about them.
import assert from "node:assert/strict";
import {readFile, readdir, stat} from "node:fs/promises";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {startOnboarding, startPreview} from "./fixtures/onboarding/server.mjs";
import {staffLogins} from "./fixtures/onboarding/admin.mjs";
import {previewLogin} from "./fixtures/onboarding/preview-login.mjs";

const bundle = resolve(process.argv[2]), host = "onboarding-teste.localhost", browser = await chromium.launch({channel:"chrome"});
const web = await startOnboarding(bundle, {host, admin:true}), preview = await startPreview(web, {port:0, quiet:true});
try {
  for (const [path, who, role] of [["/abrir/adm", "owner", "Dono"], ["/abrir/adm/dono", "owner", "Dono"], ["/abrir/adm/gerente", "manager", "Gerente de contas"], ["/abrir/adm/leitura", "viewer", "Só ver"]]) {
    const ctx = await browser.newContext({viewport:{width:1440, height:900}, locale:"pt-BR", reducedMotion:"reduce"}), p = await ctx.newPage();p.setDefaultTimeout(15000);
    await p.goto(preview.origin + path);
    await p.getByRole("button", {name:"Conta de " + staffLogins[who].name}).waitFor();
    assert.equal(new URL(p.url()).origin + new URL(p.url()).pathname, web.origin + "/dashboard", path + " termina na Central");
    assert.equal(await p.locator("#staff-email").count(), 0, path + " não pede e-mail");
    // The cookie of the team is the same the door of the Central gives: out of the reach of the page.
    assert.equal(await p.evaluate(() => document.cookie.includes("sa2_staff")), false, "o cookie da equipe não é lido pela página");
    const cookie = (await ctx.cookies()).find(x => x.name === "sa2_staff");assert.ok(cookie && cookie.httpOnly && cookie.path === "/api/admin" && cookie.sameSite === "Strict", "mesmo cookie da entrada de verdade");
    const session = await p.evaluate(async () => (await fetch("/api/admin/session")).json());assert.equal(session.staff.role, {Dono:"owner", "Gerente de contas":"account_manager", "Só ver":"viewer"}[role], role);
    await ctx.close();
  }
  // The script lists them, and a role that does not exist is not opened.
  const page = await (await fetch(preview.origin + "/")).text();for (const path of ["/abrir/adm\"", "/abrir/adm/gerente", "/abrir/adm/leitura"]) assert.ok(page.includes(path), "o roteiro lista " + path);
  assert.equal((await fetch(preview.origin + "/abrir/adm/outro", {redirect:"manual"})).status === 302, false, "papel que não existe não abre");
  // Outside the preview there is nothing: the product's server and the BFF of the team do not know the door.
  assert.equal((await fetch(web.origin + "/abrir/adm", {redirect:"manual"})).status === 302, false, "o servidor do produto não abre a Central");
  for (const file of ["server/admin-bff.mjs", "server/v2-bff.mjs", "server/private-web.mjs", "scripts/package-private.mjs"]) assert.equal(/abrir\/adm|enter\(/.test(await readFile(resolve(file), "utf8")), false, file + " não tem a porta da prévia");
  // The test login of the preview: e-mail and a short password, no code, owner; and nothing of it anywhere that goes to the backend or the server.
  {const ctx = await browser.newContext({viewport:{width:1440, height:900}, locale:"pt-BR", reducedMotion:"reduce"}), p = await ctx.newPage();p.setDefaultTimeout(15000);
    await p.goto(web.origin + "/dashboard");await p.locator("#staff-email").fill(previewLogin.email);await p.locator("#staff-password").fill(previewLogin.password);
    assert.ok(previewLogin.password.length < 12, "a senha de teste é curta de propósito: a entrada não recusa por tamanho");
    await p.getByRole("button", {name:"Entrar"}).click();await p.getByRole("button", {name:"Conta de " + previewLogin.name}).waitFor();
    assert.equal(await p.locator("#factor-code").count(), 0, "na fixture da prévia esse usuário entra sem o código");
    const session = await p.evaluate(async () => (await fetch("/api/admin/session")).json());assert.deepEqual([session.staff.role, session.secondFactor.state], ["owner", "verified"]);
    assert.equal(await p.evaluate(async () => (await fetch("/api/admin/companies")).status), 200, "dono: a Central abre");await ctx.close();}
  // The others of the team still give the code: the second factor of the product stays required.
  {const ctx = await browser.newContext({viewport:{width:1440, height:900}, locale:"pt-BR", reducedMotion:"reduce"}), p = await ctx.newPage();p.setDefaultTimeout(15000);
    await p.goto(web.origin + "/dashboard");await p.locator("#staff-email").fill(staffLogins.owner.email);await p.locator("#staff-password").fill(staffLogins.owner.password);await p.getByRole("button", {name:"Entrar"}).click();
    await p.locator("#factor-code").waitFor();assert.equal(await p.getByRole("button", {name:/^Conta de/}).count(), 0, "só com a senha a Central não abre");
    assert.equal(await p.evaluate(async () => {const r = await fetch("/api/admin/companies");return r.status + " " + (await r.json()).error.code;}), "403 second_factor_required");await ctx.close();}
  // The creation rule stays: a short password does not activate an access.
  {const ctx = await browser.newContext(), nina = web.adm.staff.find(x => x.email === "nina@equipe.test");
    const answer = await ctx.request.post(web.origin + "/api/admin/auth/activation", {data:{email:nina.email, code:nina.code, password:previewLogin.password}, headers:{Origin:web.origin}});
    assert.equal(answer.status(), 400, "na criação, a regra de 12 caracteres continua");await ctx.close();}
  // Without the script of the preview the login does not exist: a fixture of any other test knows no such person.
  {const other = await startOnboarding(bundle, {host:"onboarding-sem-roteiro.localhost", admin:true});
    try {
      const ctx = await browser.newContext(), answer = await ctx.request.post(other.origin + "/api/admin/auth/session", {data:previewLogin, headers:{Origin:other.origin}});
      assert.equal(answer.status(), 401, "fora do roteiro da prévia, ninguém entra com ele");await ctx.close();
    } finally {await other.close();}}
  // Neither the e-mail nor the password are in the product: its sources, its package, the BFF, a seed or an example of configuration.
  const walk = async (path, found = []) => {
    const info = await stat(path).catch(() => null);if (!info) return found;
    if (info.isFile()) {if (info.size < 8e6 && !/\.(?:png|jpe?g|webp|gif|ico|woff2?|ttf|otf|mp3|mp4|pdf|gz|zip)$/i.test(path)) found.push(path);return found;}
    for (const name of await readdir(path)) {if (name === "node_modules" || name === ".git" || name === ".next") continue;await walk(resolve(path, name), found);}
    return found;
  };
  const product = [...await Promise.all(["app", "lib", "server", "src", "scripts", "deploy", "public", "docs", "package.json", "next.config.mjs", "pnpm-lock.yaml", ".env", ".env.example", ".env.local", ".env.production", bundle].map(path => walk(resolve(path))))].flat();
  assert.ok(product.length > 200, "o que se varre é o produto inteiro: " + product.length + " arquivos");
  const hits = [];for (const file of product) {const text = await readFile(file, "utf8").catch(() => "");if (text.toLowerCase().includes(previewLogin.email) || text.includes(previewLogin.password)) hits.push(file.replace(resolve(".") + "/", ""));}
  assert.deepEqual(hits, [], "o usuário de teste só existe na fixture da prévia");
  assert.equal(/fixtures/.test(await readFile(resolve("scripts/package-private.mjs"), "utf8")), false, "o pacote do produto não leva a fixture");
  console.log("v2-staff-preview OK");
} catch (error) {
  console.error(error);process.exitCode = 1;
} finally {
  await Promise.race([browser.close().catch(() => {}), new Promise(done => setTimeout(done, 8000))]);await new Promise(done => preview.close(done));await web.close().catch(() => {});process.exit();
}
