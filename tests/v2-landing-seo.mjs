// Exercise the compiled production runtime, anonymously, without an API or external provider.
import assert from "node:assert/strict";
import {execFileSync,spawn} from "node:child_process";
import {once} from "node:events";
import {mkdir,readFile} from "node:fs/promises";
import {request} from "node:http";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {landingDescription,landingImage,landingTitle,landingUrl,publicSite} from "../lib/landing-seo.mjs";
import {landingQuestions,planFeatures,productDefinition,productSummary} from "../lib/landing-content.mjs";

const bundle = resolve(process.argv[2]);
const origin = "http://127.0.0.1:4319";
const evidence = process.env.SA_EVIDENCE_DIR;
if (evidence) await mkdir(evidence,{recursive:true});
const child = spawn(process.execPath,[resolve(bundle,"server/private-web.mjs")],{
  env:{...process.env,SA_WEB_ORIGIN:"",SALES_WEB_PUBLIC_PORT:"4319",SA_API_URL:"http://api:4331",
    SA_SERVICE_KEY:"s".repeat(32),SA_ADMIN_KEY:""},stdio:["ignore","pipe","pipe"],
});
let logs = "";
child.stdout.on("data",data => {logs += data;});
child.stderr.on("data",data => {logs += data;});
let browser;
try {
  await new Promise((ok,fail) => {
    const timer = setTimeout(() => fail(new Error("Runtime did not start: " + logs)),20000);
    child.stdout.on("data",data => {if (data.toString().includes("Web V2 privado pronto")) {clearTimeout(timer);ok();}});
    child.once("error",error => {clearTimeout(timer);fail(error);});
    child.once("exit",code => {clearTimeout(timer);fail(new Error("Runtime exited " + code + ": " + logs));});
  });
  for (const agent of ["Googlebot","facebookexternalhit/1.1","Twitterbot/1.0","OAI-SearchBot/1.4","Claude-SearchBot","PerplexityBot/1.0"]) {
    const response = await fetch(origin + "/lp/",{headers:{"User-Agent":agent}});
    assert.equal(response.status,200);
    assert.equal(response.headers.get("x-robots-tag"),null);
    const html = await response.text();
    assert.ok(html.includes('<meta property="og:image" content="' + landingImage.url + '"'),agent + " receives image metadata without JS");
    assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image"'));
    assert.ok(html.includes(productSummary),agent + " receives product identity without JS");
  }
  const guide = await fetch(origin + "/llms.txt");
  assert.equal(guide.status,200);assert.match(guide.headers.get("content-type"),/^text\/plain; charset=utf-8/);
  assert.equal(guide.headers.get("set-cookie"),null);
  const guideText = await guide.text();
  assert.ok(guideText.startsWith("# Zoe — Sales Analyzer\n"));
  assert.ok(guideText.includes(productDefinition));assert.ok(guideText.includes(landingUrl));
  for (const [question,answer] of landingQuestions) {
    assert.ok(guideText.includes(question));assert.ok(guideText.includes(answer));
  }
  assert.doesNotMatch(guideText,/\/api\/|\/dashboard|\/equipe|aggregateRating|fixture-token/);
  const guideHead = await fetch(origin + "/llms.txt",{method:"HEAD"});
  assert.equal(guideHead.status,200);assert.equal((await guideHead.arrayBuffer()).byteLength,0);
  const imagePath = new URL(landingImage.url).pathname;
  const image = await fetch(origin + imagePath);
  assert.equal(image.status,200);assert.equal(image.headers.get("content-type"),"image/png");
  const bytes = Buffer.from(await image.arrayBuffer());
  assert.equal(bytes.subarray(0,8).toString("hex"),"89504e470d0a1a0a");
  assert.equal(bytes.readUInt32BE(16),1200);assert.equal(bytes.readUInt32BE(20),630);
  assert.deepEqual(bytes,await readFile(resolve(bundle,"site" + imagePath)));
  const head = await fetch(origin + imagePath,{method:"HEAD"});
  assert.equal(head.status,200);assert.equal((await head.arrayBuffer()).byteLength,0);
  const robots = await fetch(origin + "/robots.txt");
  assert.equal(robots.status,200);assert.match(robots.headers.get("content-type"),/^text\/plain/);
  const rules = await robots.text();
  assert.match(rules,/User-Agent: \*/);
  for (const path of ["/api/","/dashboard","/equipe","/criar-conta","/portal/"]) assert.ok(rules.includes("Disallow: " + path));
  assert.ok(rules.includes("Sitemap: " + publicSite + "/sitemap.xml"));
  const access = JSON.parse(execFileSync("python3",["-c",`
import json, sys, urllib.robotparser
parser = urllib.robotparser.RobotFileParser()
parser.parse(sys.stdin.read().splitlines())
agents = ["Googlebot", "OAI-SearchBot", "Claude-SearchBot", "PerplexityBot"]
public = ["/lp/", "/llms.txt", "/assets/lp/compartilhamento-v1.png"]
private = ["/api/v2/session", "/dashboard", "/equipe", "/criar-conta", "/portal/"]
print(json.dumps([{ "agent": agent, "public": [parser.can_fetch(agent, path) for path in public],
                   "private": [parser.can_fetch(agent, path) for path in private]} for agent in agents]))
`],{input:rules,encoding:"utf8"}));
  for (const result of access) {
    assert.ok(result.public.every(Boolean),result.agent + " can crawl the public product information");
    assert.ok(result.private.every(value => !value),result.agent + " retains private path exclusions");
  }
  const sitemap = await fetch(origin + "/sitemap.xml");
  assert.equal(sitemap.status,200);assert.match(sitemap.headers.get("content-type"),/^application\/xml/);
  assert.deepEqual([...((await sitemap.text()).matchAll(/<loc>(.*?)<\/loc>/g))].map(match => match[1]),[landingUrl]);
  const app = await fetch(origin + "/");
  assert.match(await app.text(),/<meta name="robots" content="noindex, nofollow"/);
  const signup = await fetch(origin + "/criar-conta");
  assert.equal(signup.headers.get("x-robots-tag"),"noindex");
  assert.equal((await fetch(origin + "/landing/")).status,404);
  const invalidHost = await new Promise((ok,fail) => {
    const req = request(origin + "/robots.txt",{headers:{Host:"other.example.test"}},res => {
      res.resume();res.once("end",() => ok(res.statusCode));
    });
    req.once("error",fail);req.end();
  });
  assert.equal(invalidHost,403);

  browser = await chromium.launch({channel:"chrome"});
  const crawler = await browser.newContext({javaScriptEnabled:false});
  const page = await crawler.newPage();
  await page.goto(origin + "/lp/");
  assert.equal(await page.title(),landingTitle);
  for (const [selector,value] of [
    ['meta[name="description"]',landingDescription],['meta[name="robots"]',"index, follow"],
    ['meta[property="og:url"]',landingUrl],['meta[property="og:image:width"]',"1200"],
    ['meta[property="og:image:height"]',"630"],['meta[property="og:image:type"]',"image/png"],
    ['meta[property="og:image:alt"]',landingImage.alt],['meta[name="twitter:image"]',landingImage.url],
    ['meta[name="twitter:image:alt"]',landingImage.alt],
  ]) assert.equal(await page.locator(selector).getAttribute("content"),value,selector);
  assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"),landingUrl);
  const graph = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
  assert.deepEqual(graph["@graph"].map(item => item["@type"]),["Organization","WebSite","WebPage","SoftwareApplication","FAQPage"]);
  assert.equal(graph["@graph"][2].url,landingUrl);
  const product = graph["@graph"][3], faq = graph["@graph"][4];
  assert.equal(product.name,"Zoe");assert.equal(product.applicationSuite,"Sales Analyzer");
  assert.equal(product.description,productDefinition);assert.deepEqual(product.featureList,planFeatures);
  assert.equal(product.provider["@id"],graph["@graph"][0]["@id"]);
  assert.equal(faq.about["@id"],product["@id"]);
  const normalize = text => text.replace(/\s+/g," ").trim();
  const publicText = normalize(await page.locator("main").textContent());
  assert.ok(publicText.includes(productSummary));
  assert.equal(faq.mainEntity.length,landingQuestions.length);
  for (const item of faq.mainEntity) {
    assert.ok(publicText.includes(normalize(item.name)),"Structured question exists in the initial HTML");
    assert.ok(publicText.includes(normalize(item.acceptedAnswer.text)),"Structured answer exists in the initial HTML");
  }
  assert.ok(publicText.includes("R$ " + Number(product.offers.price).toLocaleString("pt-BR")),"Structured price matches the public plan");
  assert.equal(product.offers.priceCurrency,"BRL");assert.doesNotMatch(JSON.stringify(product),/aggregateRating|reviewCount/);
  await crawler.close();
  for (const width of [390,1440]) {
    const context = await browser.newContext({viewport:{width,height:900},reducedMotion:"reduce"});
    const screen = await context.newPage(), errors = [];
    screen.on("pageerror",error => errors.push(error.message));
    await screen.route(/^https?:/,route => {
      assert.equal(new URL(route.request().url()).origin,origin,"Landing only requests its own assets");
      return route.continue();
    });
    await screen.goto(origin + "/lp/");
    await screen.getByRole("heading",{level:1,name:"Tem dinheiro parado no WhatsApp da sua loja."}).waitFor();
    assert.ok(await screen.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    const signupLink = screen.getByRole("link",{name:"Testar por 7 dias"}).first();
    assert.equal(await signupLink.getAttribute("href"),"/criar-conta");
    for (const [question,answer] of landingQuestions) {
      const trigger = screen.getByRole("button",{name:question,exact:true});
      await trigger.click();
      await screen.getByText(answer,{exact:true}).waitFor({state:"visible"});
      assert.equal(await trigger.getAttribute("aria-expanded"),"true");
      assert.ok(await screen.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await trigger.click();
    }
    assert.deepEqual(errors,[]);
    if (evidence) await screen.screenshot({path:resolve(evidence,"lp-" + width + ".png"),fullPage:true});
    await context.close();
  }
  console.log("Landing SEO/GEO: search crawlers without JS, social image, metadata, product/FAQ parity, llms.txt, sitemap, robots, private noindex and desktop/mobile FAQ OK");
} finally {
  await browser?.close();
  if (child.exitCode === null) {const stopped = once(child,"exit");child.kill("SIGTERM");await stopped;}
}
