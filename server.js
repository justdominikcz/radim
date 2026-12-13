const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const PORT = process.env.PORT || 3000, ROOT = path.join(__dirname, "public");
const PASSWORD = process.env.RADIM_PORTAL_PASSWORD || "", SECRET = process.env.RADIM_SESSION_SECRET || "";
const TTL = 8 * 60 * 60, attempts = new Map();
const sign = s => crypto.createHmac("sha256", SECRET).update(s).digest("base64url");
function token() { const p=Buffer.from(JSON.stringify({exp:Math.floor(Date.now()/1000)+TTL})).toString("base64url"); return p+"."+sign(p); }
function auth(req) {
  if(!SECRET)return false;
  const c=Object.fromEntries((req.headers.cookie||"").split(";").map(x=>x.trim().split("=")).filter(x=>x.length===2));
  const p=(c.radim_session||"").split("."); if(p.length!==2)return false;
  const a=Buffer.from(p[1]),b=Buffer.from(sign(p[0])); if(a.length!==b.length||!crypto.timingSafeEqual(a,b))return false;
  try{return JSON.parse(Buffer.from(p[0],"base64url").toString()).exp>Date.now()/1000}catch{return false}
}
function json(res,status,data,headers={}){res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store",...headers});res.end(JSON.stringify(data))}
function body(req){return new Promise((ok,no)=>{let s="";req.on("data",c=>{s+=c;if(s.length>4096)no(Error("Požadavek je příliš velký."))});req.on("end",()=>{try{ok(JSON.parse(s||"{}"))}catch{no(Error("Neplatný JSON."))}});req.on("error",no)})}
const server=http.createServer(async(req,res)=>{
 const u=new URL(req.url,"http://"+(req.headers.host||"localhost"));
 if(req.method==="POST"&&u.pathname==="/api/login"){
  if(!PASSWORD||!SECRET)return json(res,503,{error:"Správce musí v Renderu nastavit RADIM_PORTAL_PASSWORD a RADIM_SESSION_SECRET."});
  const ip=req.socket.remoteAddress||"?",now=Date.now(),v=attempts.get(ip)||{n:0,until:now+600000};
  if(now>v.until){v.n=0;v.until=now+600000} if(v.n>=10)return json(res,429,{error:"Příliš mnoho pokusů. Zkus to za 10 minut."});
  try{const x=await body(req),a=Buffer.from(String(x.password||"")),b=Buffer.from(PASSWORD);
   if(a.length!==b.length||!crypto.timingSafeEqual(a,b)){v.n++;attempts.set(ip,v);return json(res,401,{error:"Nesprávné heslo."})}
   attempts.delete(ip);return json(res,200,{ok:true},{"Set-Cookie":`radim_session=${token()}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${TTL}`});
  }catch(e){return json(res,400,{error:e.message})}
 }
 if(req.method==="POST"&&u.pathname==="/api/logout")return json(res,200,{ok:true},{"Set-Cookie":"radim_session=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0"});
 if(req.method==="GET"&&u.pathname==="/api/me")return json(res,auth(req)?200:401,{authenticated:auth(req)});
 if(req.method==="GET"&&u.pathname.startsWith("/api/ares/")){
  if(!auth(req))return json(res,401,{error:"Nejsi přihlášen."});
  const ico=u.pathname.split("/").pop();if(!/^\\d{8}$/.test(ico))return json(res,400,{error:"Zadej osmimístné IČO."});
  try{const r=await fetch("https://ares.gov.cz/ekonomicke-subjekty-v-be/rest/ekonomicke-subjekty/"+ico,{headers:{Accept:"application/json","User-Agent":"RADIM-Portal/1.0"},signal:AbortSignal.timeout(10000)});
   if(r.status===404)return json(res,404,{error:"Subjekt nebyl v ARES nalezen."});
   if(!r.ok)return json(res,502,{error:"ARES vrátil chybu HTTP "+r.status+"."});
   const d=await r.json();return json(res,200,{source:"ARES – Ministerstvo financí ČR",retrievedAt:new Date().toISOString(),ico:d.ico||ico,name:d.obchodniJmeno||"Neuvedeno",dic:d.dic||null,legalForm:d.pravniForma||null,established:d.datumVzniku||null,terminated:d.datumZaniku||null,address:d.sidlo?.textovaAdresa||null});
  }catch{return json(res,502,{error:"Spojení s ARES se nezdařilo. Zkus to později."})}
 }
 const pathname=u.pathname==="/"?"/index.html":decodeURIComponent(u.pathname),file=path.resolve(ROOT,"."+pathname);
 if(!file.startsWith(ROOT+path.sep)){res.writeHead(403);return res.end("Forbidden")}
 fs.readFile(file,(e,data)=>{if(e){res.writeHead(404,{"Content-Type":"text/plain; charset=utf-8"});return res.end("404 — Stránka nenalezena")}
 const ext=path.extname(file),types={".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"application/javascript; charset=utf-8",".svg":"image/svg+xml"};
 res.writeHead(200,{"Content-Type":types[ext]||"application/octet-stream","Cache-Control":"no-store"});res.end(data)});
});
server.listen(PORT,"0.0.0.0",()=>console.log("RADIM web běží na portu "+PORT));