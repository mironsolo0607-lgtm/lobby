// Лобби-сервер для «Стального рубежа». Без зависимостей: node lobby.js  (порт: PORT или 3000)
const http=require('http');const crypto=require('crypto');
const rooms=new Map();const boxes=new Map();const waiters=new Map();
const now=()=>Date.now();
function sweep(){for(const [id,r] of rooms)if(now()-r.last>20000)rooms.delete(id);for(const [k,b] of boxes)if(now()-b.t>120000&&!waiters.has(k))boxes.delete(k);}
setInterval(sweep,5000);
function push(to,msg){let b=boxes.get(to);if(!b){b={q:[],t:now()};boxes.set(to,b);}b.q.push(msg);b.t=now();const w=waiters.get(to);if(w){waiters.delete(to);w(b.q.splice(0));}}
function body(req){return new Promise(r=>{let s='';req.on('data',d=>{s+=d;if(s.length>200000)req.destroy();});req.on('end',()=>{try{r(JSON.parse(s||'{}'));}catch(e){r({});}});});}
http.createServer(async(req,res)=>{
res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Access-Control-Allow-Headers','Content-Type');res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS');
if(req.method==='OPTIONS'){res.writeHead(204);return res.end();}
const u=new URL(req.url,'http://x');const J=(o,c=200)=>{res.writeHead(c,{'Content-Type':'application/json'});res.end(JSON.stringify(o));};
try{
if(u.pathname==='/'){res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8'});return res.end('Лобби Стального рубежа работает. Комнат: '+rooms.size);}
if(u.pathname==='/rooms')return J({rooms:[...rooms.values()].map(r=>({id:r.id,name:r.name,locked:!!r.pass,state:r.state,veh:r.veh||''}))});
if(u.pathname==='/poll'){const me=u.searchParams.get('me')||'';let b=boxes.get(me);if(b&&b.q.length)return J({msgs:b.q.splice(0)});
const old=waiters.get(me);if(old)old([]);let done=false;const fin=m=>{if(done)return;done=true;clearTimeout(t);J({msgs:m});};waiters.set(me,fin);const t=setTimeout(()=>{if(waiters.get(me)===fin)waiters.delete(me);fin([]);},20000);req.on('close',()=>{if(waiters.get(me)===fin)waiters.delete(me);done=true;clearTimeout(t);});return;}
const d=await body(req);
if(u.pathname==='/create'){const name=String(d.name||'').trim().slice(0,32)||'Комната';const id=crypto.randomBytes(4).toString('hex');const token=crypto.randomBytes(8).toString('hex');
rooms.set(id,{id,name,pass:String(d.pass||'').slice(0,32),token,state:'open',veh:String(d.veh||'').slice(0,40),last:now()});return J({id,token});}
if(u.pathname==='/hb'){const r=rooms.get(d.id);if(!r||r.token!==d.token)return J({ok:false});r.last=now();if(d.state)r.state=d.state==='playing'?'playing':'open';return J({ok:true});}
if(u.pathname==='/close'){const r=rooms.get(d.id);if(r&&r.token===d.token)rooms.delete(d.id);return J({ok:true});}
if(u.pathname==='/join'){const r=rooms.get(d.id);if(!r)return J({ok:false,err:'Комната закрыта'});if(r.state!=='open')return J({ok:false,err:'Бой уже идёт'});if(r.pass&&r.pass!==String(d.pass||''))return J({ok:false,err:'Неверный пароль'});
const cid='c'+crypto.randomBytes(5).toString('hex');push('host:'+r.id,{type:'join',cid});return J({ok:true,cid});}
if(u.pathname==='/send'){push(String(d.to||''),d.msg);return J({ok:true});}
J({ok:false},404);}catch(e){J({ok:false,err:String(e.message)},500);}
}).listen(process.env.PORT||3000,()=>console.log('Лобби запущено на порту '+(process.env.PORT||3000)));
