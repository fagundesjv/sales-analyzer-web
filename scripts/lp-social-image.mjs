// Reproducible social card, composed only from the existing brand and demo assets.
import {readFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {chromium} from "playwright";

const root = new URL("../",import.meta.url);
const data = async (path,type) => "data:" + type + ";base64," + (await readFile(new URL(path,root))).toString("base64");
const font = await data("node_modules/@content-ventures/design-system/src/fonts/inter-medium.woff2","font/woff2");
const mark = await readFile(new URL("public/assets/sales-mark.svg",root),"utf8");
const zoe = await data("public/assets/idle_thumbnail.png","image/png");
const product = await data("public/assets/lp/conversa.jpg","image/jpeg");
const browser = await chromium.launch({channel:"chrome"});
try {
  const page = await browser.newPage({viewport:{width:1200,height:630},deviceScaleFactor:1});
  await page.route(/^https?:/,route => route.abort());
  await page.setContent(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><style>
    @font-face{font-family:Inter;src:url('${font}');font-weight:500}
    *{box-sizing:border-box}body{margin:0;width:1200px;height:630px;overflow:hidden;background:#f6f7f3;color:#12151c;font:500 22px Inter,sans-serif}
    .brand{position:absolute;left:54px;top:44px;display:flex;align-items:center;gap:13px;font-size:26px;letter-spacing:-1px}
    .mark{display:grid;place-items:center;width:44px;height:44px;border-radius:13px;background:#b7e78e}.mark svg{width:30px;height:30px}
    h1{position:absolute;left:54px;top:142px;margin:0;width:565px;font-size:61px;line-height:1.07;letter-spacing:-3px;font-weight:500}
    h1 span{color:#527f2b}p{position:absolute;left:56px;top:371px;width:490px;color:#5b625b;line-height:1.5;letter-spacing:-.4px}
    .foot{position:absolute;left:56px;bottom:48px;color:#527f2b;font-size:20px}
    .scene{position:absolute;left:650px;top:42px;width:660px;height:548px;border-radius:32px;background:#b7e78e;transform:rotate(-4deg)}
    .screen{position:absolute;left:42px;top:94px;width:890px;border-radius:16px;border:5px solid #fff;box-shadow:0 25px 55px #1e380c30}
    .zoe{position:absolute;left:28px;top:-29px;width:145px;filter:drop-shadow(0 10px 12px #1e380c35)}
    .note{position:absolute;left:34px;bottom:24px;font-size:14px;color:#33491f}
  </style><body>
    <div class="brand"><span class="mark">${mark}</span>Sales Analyzer</div>
    <h1>Tem dinheiro parado<br>no <span>WhatsApp</span><br>da sua loja.</h1>
    <p>A Zoe encontra quem ficou sem resposta<br>e deixa a próxima mensagem pronta.</p>
    <div class="foot">Conheça a Zoe · Teste por 7 dias</div>
    <div class="scene"><img class="screen" src="${product}"><img class="zoe" src="${zoe}"><span class="note">Tela do produto com dados de exemplo.</span></div>
  </body></html>`);
  await page.evaluate(async () => {await document.fonts.ready;await Promise.all([...document.images].map(image => image.decode()));});
  const path = fileURLToPath(new URL("public/assets/lp/compartilhamento-v1.png",root));
  await page.screenshot({path});
  console.log(path);
} finally {await browser.close();}
