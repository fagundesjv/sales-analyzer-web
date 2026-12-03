// Local static Web + compiled BFF with an authenticated, in-memory upstream.
import {createServer} from "node:http";
import {randomUUID} from "node:crypto";
import {readFile} from "node:fs/promises";
import {resolve, extname, sep} from "node:path";
import {pathToFileURL} from "node:url";

const listen=(server,port) => new Promise((ok,fail) => {
  server.once("error",fail);
  server.listen(port,"127.0.0.1",() => ok("http://127.0.0.1:"+server.address().port));
});
export function json(res,status,data) {
  res.writeHead(status,{"Content-Type":"application/json","Cache-Control":"no-store"});
  res.end(JSON.stringify(data));
}
export async function startFixtureWeb(bundle,port,handle,{localhostAlias=false,reviewHost,upstream,examples=null}={}) {
  if (reviewHost && !/^[a-z0-9-]+\.localhost$/.test(reviewHost)) throw Error("Host local inválido.");
  const root=resolve(bundle);
  const site=resolve(root,"site");
  const revision=(await readFile(resolve(root,"REVISION"),"utf8")).trim();
  const {createV2Bff}=await import(pathToFileURL(resolve(root,"server/v2-bff.mjs")));
  // Bundles from before the team's door do not have it.
  const {createAdminBff,staffPage}=await import(pathToFileURL(resolve(root,"server/admin-bff.mjs"))).catch(() => ({}));
  const serviceKey=upstream?.serviceKey || randomUUID(), token=upstream ? null : randomUUID();
  const api=upstream ? null : createServer(async (req,res) => {
    if (req.headers["x-service-key"]!==serviceKey || req.headers.authorization!=="Bearer "+token) return json(res,401,{});
    const path=new URL(req.url,"http://localhost").pathname.slice("/v1/".length);
    await handle(req,res,path);
  });
  const apiOrigin=upstream?.origin ?? await listen(api,0);
  let bff,admin=null;
  const mime={".js":"text/javascript",".mjs":"text/javascript",".wasm":"application/wasm",".bcmap":"application/octet-stream",".pfb":"application/octet-stream",".otf":"font/otf",".css":"text/css",".html":"text/html",".svg":"image/svg+xml",
    ".png":"image/png",".jpg":"image/jpeg",".webp":"image/webp",".ttf":"font/ttf",".woff2":"font/woff2",".json":"application/json",".icc":"application/octet-stream"};
  const web=createServer(async(req,res) => {
    if (req.url.startsWith("/api/v2/")) return bff(req,res);
    // What the V1 shows and the V2 does not record: only this preview answers it, always as an example. The product's BFF has no such route (404).
    if (examples && req.method==="GET" && req.url==="/api/admin/preview/desk") return json(res,200,examples());
    if (req.url.startsWith("/api/admin/")) return admin ? admin(req,res) : res.writeHead(404).end();
    if (req.url==="/healthz") return json(res,200,{fixture:true,revision});
    const pathname=new URL(req.url,"http://localhost").pathname;
    const page=pathname==="/" || /^\/criar-conta(?:\/[^/]{0,40})?\/?$/.test(pathname) || !!(admin && staffPage.test(pathname));
    const file=resolve(site,"."+ (page ? "/index.html" : pathname));
    if (!file.startsWith(site+sep) || !mime[extname(file)]) return res.writeHead(404).end();
    try {
      const bytes=await readFile(file);
      if (pathname==="/" && token) res.setHeader("Set-Cookie","sa2_session="+token+"; HttpOnly; SameSite=Strict; Path=/api/v2");
      res.writeHead(200,{"Content-Type":mime[extname(file)]});res.end(bytes);
    } catch {res.writeHead(404).end();}
  });
  const address=await listen(web,port);
  // Cookies are scoped to the hostname, independently of the preview port.
  const origin=reviewHost ? "http://"+reviewHost+":"+web.address().port : localhostAlias ? "http://localhost:"+web.address().port : address;
  bff=createV2Bff({apiOrigin,webOrigin:origin,serviceKey});
  if (upstream?.adminKey && createAdminBff) admin=createAdminBff({apiOrigin,webOrigin:origin,serviceKey,adminKey:upstream.adminKey});
  // At teardown Chromium can still hold a preconnected or polling socket.
  function close() {
    return Promise.all([web,api].filter(Boolean).map(server=>new Promise(resolve=>{
      server.close(resolve);
      server.closeAllConnections();
    })));
  }
  return {origin,revision,close};
}
