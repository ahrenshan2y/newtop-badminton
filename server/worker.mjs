import {initialState,validateImport} from '../web/engine.mjs';
const MAX_BYTES=1500000;
const encoder=new TextEncoder();
function reply(data,status=200,extra={}){return new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...extra}});}
function cors(req,env){const origin=req.headers.get('Origin');const allowed=(env.ALLOWED_ORIGINS||'').split(',').map(x=>x.trim());if(origin&&(allowed.includes(origin)||origin===new URL(req.url).origin))return {'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET,PUT,POST,OPTIONS','Access-Control-Allow-Headers':'Content-Type,Authorization,If-None-Match','Access-Control-Expose-Headers':'ETag','Vary':'Origin'};return {};}
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
async function signingKey(secret){return crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);}
async function signSession(name,secret){const payload=b64(encoder.encode(JSON.stringify({name,exp:Date.now()+8*60*60*1000})));const signature=b64(await crypto.subtle.sign('HMAC',await signingKey(secret),encoder.encode(payload)));return payload+'.'+signature;}
async function session(req,env){try{const token=(req.headers.get('Authorization')||'').replace(/^Bearer /,'');const [p,s,...rest]=token.split('.');if(rest.length||!p||!s||!env.SESSION_SECRET)return null;const verified=await crypto.subtle.verify('HMAC',await signingKey(env.SESSION_SECRET),unb64(s),encoder.encode(p));if(!verified)return null;const data=JSON.parse(new TextDecoder().decode(unb64(p)));return data.exp>Date.now()&&typeof data.name==='string'?data:null;}catch{return null;}}
async function sameSecret(a,b){const x=new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(a))),y=new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(b)));let diff=0;for(let i=0;i<x.length;i++)diff|=x[i]^y[i];return diff===0;}
async function loadState(env){let row=await env.DB.prepare('SELECT revision, data, updated_at, changed_by FROM tournament_state WHERE id = ?').bind('main').first();if(!row){await env.DB.prepare('INSERT OR IGNORE INTO tournament_state (id, revision, data, updated_at, changed_by) VALUES (?, ?, ?, ?, ?)').bind('main',0,JSON.stringify(initialState()),new Date().toISOString(),'赛事初始化').run();row=await env.DB.prepare('SELECT revision, data, updated_at, changed_by FROM tournament_state WHERE id = ?').bind('main').first();}return row;}
async function api(req,env){const path=new URL(req.url).pathname;if(!env.DB)return reply({error:'共享数据库尚未连接，请联系赛事管理员。'},503);
 if(path==='/api/health')return reply({ok:true,service:'NEWTOP',storage:'D1'});
 if(path==='/api/login'&&req.method==='POST'){
  if(!env.EDIT_PASSWORD||!env.SESSION_SECRET)return reply({error:'编辑口令尚未配置。'},503);
  if(Number(req.headers.get('Content-Length')||0)>4096)return reply({error:'请求过大。'},413);
  const raw=await req.text();if(raw.length>4096)return reply({error:'请求过大。'},413);let data;try{data=JSON.parse(raw);}catch{return reply({error:'登录格式无效。'},400);}
  const name=typeof data.name==='string'?data.name.trim().slice(0,40):'';if(!name)return reply({error:'请填写编辑者姓名。'},400);
  const ip=req.headers.get('CF-Connecting-IP')||'unknown';const bucket=Math.floor(Date.now()/900000),id=b64(await crypto.subtle.digest('SHA-256',encoder.encode(ip+':'+bucket)));
  const attempt=await env.DB.prepare('INSERT INTO login_attempts (id, attempts, expires_at) VALUES (?, 1, ?) ON CONFLICT(id) DO UPDATE SET attempts = attempts + 1 RETURNING attempts').bind(id,Date.now()+900000).first();
  if(attempt.attempts>20)return reply({error:'尝试次数过多，请 15 分钟后重试。'},429);
  if(typeof data.password!=='string'||!await sameSecret(data.password,env.EDIT_PASSWORD))return reply({error:'编辑口令不正确。'},401);
  await env.DB.prepare('DELETE FROM login_attempts WHERE expires_at < ?').bind(Date.now()).run();
  return reply({token:await signSession(name,env.SESSION_SECRET),name,expiresIn:28800});
 }
 if(path==='/api/state'&&req.method==='GET'){
  const row=await loadState(env),etag='"'+row.revision+'"';if(req.headers.get('If-None-Match')===etag)return new Response(null,{status:304,headers:{ETag:etag,'Cache-Control':'no-store'}});
  return reply({revision:row.revision,state:validateImport(JSON.parse(row.data)),updatedAt:row.updated_at,updatedBy:row.changed_by},200,{ETag:etag});
 }
 if(path==='/api/state'&&req.method==='PUT'){
  const editor=await session(req,env);if(!editor)return reply({error:'请先输入编辑口令，开启协作编辑。'},401);
  if(Number(req.headers.get('Content-Length')||0)>MAX_BYTES)return reply({error:'赛事数据过大，请压缩头像或导出备份。'},413);
  const raw=await req.text();if(encoder.encode(raw).length>MAX_BYTES)return reply({error:'赛事数据超过 1.5 MB，请减少头像大小。'},413);let payload;
  let clientSchema;try{payload=JSON.parse(raw);clientSchema=payload.state?.schemaVersion||1;if(!Number.isSafeInteger(payload.revision)||payload.revision<0)throw Error('数据版本无效。');validateImport(payload.state);}catch(e){return reply({error:e.message||'赛事数据无效。'},400);}
  const old=await loadState(env);if(old.revision!==payload.revision)return reply({error:'另一位编辑已更新赛事，请加载最新数据后重试。',revision:old.revision,state:JSON.parse(old.data),updatedBy:old.changed_by},409);
  if(clientSchema<4&&JSON.parse(old.data).challenges?.length)return reply({error:'网站已加入个人挑战赛，请刷新页面后再编辑，避免覆盖新的挑战赛记录。',revision:old.revision,state:validateImport(JSON.parse(old.data)),updatedBy:old.changed_by},409);
  const now=new Date().toISOString();const next=await env.DB.prepare('UPDATE tournament_state SET revision = revision + 1, data = ?, updated_at = ?, changed_by = ? WHERE id = ? AND revision = ? RETURNING revision').bind(JSON.stringify(payload.state),now,editor.name,'main',payload.revision).first();
  if(!next){const latest=await loadState(env);return reply({error:'检测到同时编辑，请加载最新数据后重试。',revision:latest.revision,state:JSON.parse(latest.data),updatedBy:latest.changed_by},409);}
  await env.DB.prepare('INSERT OR IGNORE INTO tournament_history (revision, data, created_at, changed_by) VALUES (?, ?, ?, ?)').bind(old.revision,old.data,old.updated_at,old.changed_by).run();
  await env.DB.prepare('DELETE FROM tournament_history WHERE revision < ?').bind(next.revision-30).run();
  return reply({revision:next.revision,updatedAt:now,updatedBy:editor.name});
 }
 return reply({error:'接口不存在。'},404);
}
export default {async fetch(req,env){const url=new URL(req.url);if(url.pathname.startsWith('/api/')){const headers=cors(req,env);if(req.method==='OPTIONS')return new Response(null,{status:204,headers});try{const res=await api(req,env);for(const [k,v]of Object.entries(headers))res.headers.set(k,v);return res;}catch(e){console.error('NEWTOP API failure',e.message);return reply({error:'服务暂时不可用，请稍后重试；未成功的修改可导出恢复。'},500,headers);}}
 const path=url.pathname==='/'?'/index.html':url.pathname;const asset=EMBEDDED_ASSETS[path];if(!asset)return new Response('Not found',{status:404});return new Response(asset.base64?Uint8Array.from(atob(asset.body),c=>c.charCodeAt(0)):asset.body,{headers:{'Content-Type':asset.type,'Cache-Control':path==='/index.html'||path.endsWith('.mjs')?'no-cache':'public, max-age=300','X-Content-Type-Options':'nosniff'}});
}};
