const http=require("http"),fs=require("fs"),path=require("path"),crypto=require("crypto");
const PORT=process.env.PORT||3000,ROOT=path.join(__dirname,"public");
const PASSWORD=process.env.RADIM_PORTAL_PASSWORD||"",SECRET=process.env.RADIM_SESSION_SECRET||"";
const DISCORD_ID=process.env.DISCORD_CLIENT_ID||"",DISCORD_SECRET=process.env.DISCORD_CLIENT_SECRET||"",DISCORD_REDIRECT=process.env.DISCORD_REDIRECT_URI||"";
const TTL=8*60*60,attempts=new Map();
const sign=s=>crypto.createHmac("sha256",SECRET).update(s).digest("base64url");
function makeSession(user={provider:"password"}){const p=Buffer.from(JSON.stringify({exp:Math.floor(Date.now()/1000)+TTL,user})).toString("base64url");return p+"."+sign(p)}
function readSession(req){if(!SECRET)return null;const c=Object.fromEntries((req.headers.cookie||"").split(";").map(x=>x.trim().split("=")).filter(x=>x.length===2)),p=(c.radim_session||"").split(".");if(p.length!==2)return null;const a=Buffer.from(p[1]),b=Buffer.from(sign(p[0]));if(a.length!==b.length||!crypto.timingSafeEqual(a,b))return null;try{const d=JSON.parse(Buffer.from(p[0],"base64url").toString());return d.exp>Date.now()/1000?d:null}catch{return null}}
const auth=req=>!!readSession(req);
function json(res,status,data,headers={}){res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store",...headers});res.end(JSON.stringify(data))}
function body(req){return new Promise((ok,no)=>{let s="";req.on("data",c=>{s+=c;if(s.length>4096)no(Error("Požadavek je příliš velký."))});req.on("end",()=>{try{ok(JSON.parse(s||"{}"))}catch{no(Error("Neplatný JSON."))}});req.on("error",no)})}
function cookie(req,name){const c=Object.fromEntries((req.headers.cookie||"").split(";").map(x=>x.trim().split("=")).filter(x=>x.length===2));return c[name]||""}
const server=http.createServer(async(req,res)=>{
 const u=new URL(req.url,"http://"+(req.headers.host||"localhost"));
 if(req.method==="GET"&&u.pathname==="/auth/discord"){
  if(!DISCORD_ID||!DISCORD_SECRET||!DISCORD_REDIRECT||!SECRET){res.writeHead(503,{"Content-Type":"text/plain; charset=utf-8"});return res.end("Discord OAuth není nakonfigurován v Renderu.")}
  const state=crypto.randomBytes(24).toString("hex"),authorize=new URL("https://discord.com/oauth2/authorize");
  authorize.searchParams.set("client_id",DISCORD_ID);authorize.searchParams.set("response_type","code");authorize.searchParams.set("redirect_uri",DISCORD_REDIRECT);authorize.searchParams.set("scope","identify");authorize.searchParams.set("state",state);
  res.writeHead(302,{Location:authorize.toString(),"Set-Cookie":`radim_oauth_state=${state}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=600`});return res.end();
 }
 if(req.method==="GET"&&u.pathname==="/auth/discord/callback"){
  const state=u.searchParams.get("state")||"",saved=cookie(req,"radim_oauth_state"),code=u.searchParams.get("code");
  const clear="radim_oauth_state=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0";
  if(!state||!saved||state!==saved||!code){res.writeHead(302,{Location:"/portal.html?discord=state_error","Set-Cookie":clear});return res.end()}
  try{
   const form=new URLSearchParams({client_id:DISCORD_ID,client_secret:DISCORD_SECRET,grant_type:"authorization_code",code,redirect_uri:DISCORD_REDIRECT});
   const tr=await fetch("https://discord.com/api/oauth2/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:form});
   const td=await tr.json();if(!tr.ok||!td.access_token)throw Error("Discord token exchange failed");
   const ur=await fetch("https://discord.com/api/users/@me",{headers:{Authorization:"Bearer "+td.access_token}});
   const user=await ur.json();if(!ur.ok||!user.id)throw Error("Discord user lookup failed");
   const safeUser={provider:"discord",id:user.id,username:user.username,global_name:user.global_name||user.username,avatar:user.avatar||null};
   res.writeHead(302,{Location:"/portal.html?login=discord","Set-Cookie":[`radim_session=${makeSession(safeUser)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${TTL}`,clear]});return res.end();
  }catch(e){res.writeHead(302,{Location:"/portal.html?discord=failed","Set-Cookie":clear});return res.end()}
 }
 if(req.method==="POST"&&u.pathname==="/api/login"){
  if(!PASSWORD||!SECRET)return json(res,503,{error:"Správce musí v Renderu nastavit RADIM_PORTAL_PASSWORD a RADIM_SESSION_SECRET."});
  const ip=req.socket.remoteAddress||"?",now=Date.now(),v=attempts.get(ip)||{n:0,until:now+600000};if(now>v.until){v.n=0;v.until=now+600000}if(v.n>=10)return json(res,429,{error:"Příliš mnoho pokusů. Zkus to za 10 minut."});
  try{const x=await body(req),a=Buffer.from(String(x.password||"")),b=Buffer.from(PASSWORD);if(a.length!==b.length||!crypto.timingSafeEqual(a,b)){v.n++;attempts.set(ip,v);return json(res,401,{error:"Nesprávné heslo."})}attempts.delete(ip);return json(res,200,{ok:true},{ "Set-Cookie":`radim_session=${makeSession()}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${TTL}`})}catch(e){return json(res,400,{error:e.message})}
 }
 if(req.method==="POST"&&u.pathname==="/api/logout")return json(res,200,{ok:true},{"Set-Cookie":"radim_session=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0"});
 if(req.method==="GET"&&u.pathname==="/api/me"){const s=readSession(req);return json(res,s?200:401,{authenticated:!!s,user:s?.user||null})}
 if(req.method==="GET"&&u.pathname.startsWith("/api/ares/")){
  if(!auth(req))return json(res,401,{error:"Nejsi přihlášen."});const ico=u.pathname.split("/").pop();if(!/^\d{8}$/.test(ico))return json(res,400,{error:"Zadej osmimístné IČO."});
  try{const r=await fetch("https://ares.gov.cz/ekonomicke-subjekty-v-be/rest/ekonomicke-subjekty/"+ico,{headers:{Accept:"application/json","User-Agent":"RADIM-Portal/1.0"},signal:AbortSignal.timeout(10000)});if(r.status===404)return json(res,404,{error:"Subjekt nebyl v ARES nalezen."});if(!r.ok)return json(res,502,{error:"ARES vrátil chybu HTTP "+r.status+"."});const d=await r.json();return json(res,200,{source:"ARES – Ministerstvo financí ČR",retrievedAt:new Date().toISOString(),ico:d.ico||ico,name:d.obchodniJmeno||"Neuvedeno",dic:d.dic||null,legalForm:d.pravniForma||null,established:d.datumVzniku||null,terminated:d.datumZaniku||null,address:d.sidlo?.textovaAdresa||null})}catch{return json(res,502,{error:"Spojení s ARES se nezdařilo. Zkus to později."})}
 }
 const pathname=u.pathname==="/"?"/index.html":decodeURIComponent(u.pathname),file=path.resolve(ROOT,"."+pathname);if(!file.startsWith(ROOT+path.sep)){res.writeHead(403);return res.end("Forbidden")}
 fs.readFile(file,(e,data)=>{if(e){res.writeHead(404,{"Content-Type":"text/plain; charset=utf-8"});return res.end("404 — Stránka nenalezena")}const ext=path.extname(file),types={".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"application/javascript; charset=utf-8",".svg":"image/svg+xml"};res.writeHead(200,{"Content-Type":types[ext]||"application/octet-stream","Cache-Control":"no-store"});res.end(data)});
});
server.listen(PORT,"0.0.0.0",()=>console.log("RADIM web běží na portu "+PORT));