import {getChatGPTUser} from '../../chatgpt-auth';
import {env} from 'cloudflare:workers';
import {act,leave,advance,check,fresh,view} from './engine.js';
const ttl=90000;
async function trackMatch(db,id,phase,now){
  try{
    await db.prepare('CREATE TABLE IF NOT EXISTS arcade_matches (id TEXT PRIMARY KEY,started INTEGER,finished INTEGER)').run();
    if(phase==='start'){
      await db.prepare('INSERT OR IGNORE INTO arcade_matches VALUES (?,?,NULL)').bind(id,now).run();
      await db.prepare('DELETE FROM arcade_matches WHERE started<?').bind(now-31*86400000).run();
    }else{
      await db.prepare('UPDATE arcade_matches SET finished=? WHERE id=?').bind(now,id).run();
    }
  }catch(error){console.error('Match count unavailable',error.name)}
}
const attempts=new Map();
function allowRequest(key,now){
  const entry=attempts.get(key);
  if(!entry||entry.until<=now){
    if(attempts.size>=5000)attempts.delete(attempts.keys().next().value);
    attempts.set(key,{until:now+60000,count:1});
    return true;
  }
  return ++entry.count<=25;
}
async function publishScores(db,r,code,now){
  await db.prepare('CREATE TABLE IF NOT EXISTS match_scores (id TEXT PRIMARY KEY,player TEXT,name TEXT,category TEXT,score INTEGER,won INTEGER,created INTEGER)').run();
  for(const player of r.players.filter(p=>!p.spectator)){
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('score:'+player.token));
    const key=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
    await db.prepare('INSERT OR IGNORE INTO match_scores VALUES (?,?,?,?,?,?,?)').bind(
      code+'-'+r.game+'-'+player.id,key,player.name,r.options.pack,player.score,Number(r.winners.includes(player.name)),now
    ).run();
  }
}
const themes={
  CLASSS:['Classic','Mixed'],FREEPL:['Freestyle','Freestyle'],NNTYES:['90s Nostalgia','90s Nostalgia'],
  SPORTS:['Sports','Sports'],MOVIES:['Entertainment','Entertainment'],ADULTS:['Adults Only','Worst first date'],FINBNK:['Fintech & Banking','Fintech']
};
function heartbeat(r,token,now){
  for(const player of [...r.players]){
    player.seen??=now;
    if(now-player.seen>=ttl){leave(r,player.token);continue;}
    if(player.token===token&&now-player.seen>=10000)player.seen=now;
    player.away=now-player.seen>25000;
  }
  if(r.players[0]?.away){
    const next=r.players.findIndex(p=>!p.away);
    if(next>0)r.players.unshift(...r.players.splice(next,1));
  }
}
function reply(data,status=200){return Response.json(data,{status,headers:{'Cache-Control':'no-store'}})}
// One shared waiting table. Match rooms keep their own codes after kickoff.
const waitingTTL=45000;
const activeQueue="expires>? AND json_extract(state,'$.waiting')=1";
function findQueue(db,now){
  return db.prepare('SELECT code,state,revision FROM rooms WHERE '+activeQueue+' LIMIT 1').bind(now).first();
}
function present(players,now){
  return players.filter(p=>p.seen>now-waitingTTL);
}
function makeCode(){
  return Array.from(crypto.getRandomValues(new Uint8Array(6)),x=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x%32]).join('');
}
async function openQueue(db,now,token,name){
  const r=fresh({});
  Object.assign(r,{waiting:true,listed:true,title:'Waiting room'});
  act(r,token,{action:'join',name},now);
  r.players[0].seen=now;
  // The conditional insert prevents simultaneous arrivals from opening separate tables.
  const code=makeCode();
  if(Object.hasOwn(themes,code))return;
  const inserted=await db.prepare('INSERT OR IGNORE INTO rooms(code,revision,state,expires) SELECT ?,0,?,? WHERE NOT EXISTS (SELECT 1 FROM rooms WHERE '+activeQueue+')')
    .bind(code,JSON.stringify(r),now+waitingTTL,now).run();
  if(inserted.meta.changes)return reply({code,...view(r,token),serverTime:Date.now()});
}
export async function GET(req){
  const now=Date.now();
  const queue=await findQueue(env.DB,now);
  const waiting=queue?present(JSON.parse(queue.state).players,now).map(p=>AcroMatch.cleanName(p.name)?p.name:'Player'):[];
  if(new URL(req.url).searchParams.has('count'))return reply({count:waiting.length});
  const after=new URL(req.url).searchParams.get('after')||'';
  const query=env.DB.prepare(`SELECT code, json_extract(state,'$.title') AS title,
    json_extract(state,'$.options.pack') AS category, json_extract(state,'$.phase') AS phase,
    (SELECT count(*) FROM json_each(state,'$.players') WHERE json_extract(value,'$.seen')>?) AS seats FROM rooms
    WHERE expires>? AND code>? AND json_extract(state,'$.listed')=1
    AND json_extract(state,'$.waiting') IS NULL AND json_extract(state,'$.phase')!='done' AND seats BETWEEN 1 AND 7 AND json_extract(state,'$.theme') IS NULL
    ORDER BY code LIMIT 25`);
  const {results}=await query.bind(now-ttl,now,after).all();
  const rooms=results.slice(0,24).map(row=>({...row,title:AcroMatch.cleanName(row.title)?row.title:'Game room'}));
  return reply({waiting,rooms,next:results.length>24?rooms[23].code:null});
}
export async function POST(req){
try{
check(Number(req.headers.get('content-length')||0)<4096,'Request too large.');
const body=await req.text();
check(body.length<=4096,'Request too large.');
const b=JSON.parse(body),legacyToken=req.headers.get('x-room-seat');
check(typeof legacyToken==='string'&&/^[a-f0-9-]{36}$/i.test(legacyToken),'Missing player session.');
const user=await getChatGPTUser();
const token=user?'account:'+user.userId:legacyToken;
const db=env.DB,now=Date.now();
if(['join','create','wait'].includes(b.action)&&!allowRequest(req.headers.get('cf-connecting-ip')||token,now))return reply({error:'Too many attempts. Try again in a minute.'},429);
if(b.action==='create'){const r=fresh(b.options);
r.listed=b.listed===true;
check(AcroMatch.cleanName(b.name||''),'Choose a player name without profanity.');
r.title=String(b.title||'').trim().slice(0,36)||String(b.name||'').trim().slice(0,18)+'’s room';
check(AcroMatch.cleanName(r.title),'Choose a room name without profanity.');
act(r,token,{...b,action:'join'},now);
await db.prepare('DELETE FROM rooms WHERE expires < ?').bind(now).run();
for(let i=0;i<5;i++){const code=makeCode();if(Object.hasOwn(themes,code))continue;
const ins=await db.prepare('INSERT OR IGNORE INTO rooms(code,revision,state,expires) VALUES(?,0,?,?)').bind(code,JSON.stringify(r),now+ttl).run();if(ins.meta.changes)return reply({code,...view(r,token),serverTime:Date.now()})}throw new Error('Please try creating the room again.')}
const quick=b.action==='wait';
const requested=String(b.code||'').toUpperCase();
if(!quick)check(/^[A-Z2-9]{6}$/.test(requested),'Enter a six-character room code.');
for(let i=0;i<16;i++){
 const row=quick?await findQueue(db,now):await db.prepare('SELECT state,revision FROM rooms WHERE code=? AND expires>?').bind(requested,now).first();
 if(!row){
   if(!quick && b.action==='join' && Object.hasOwn(themes,requested)){
     check(requested!=='ADULTS'||b.adult===true,'Confirm you are 18 or older.');
     const [title,pack]=themes[requested];
     const initial=Object.assign(fresh({pack}),{title,theme:true,listed:false});
     act(initial,token,b,now);
     await db.prepare('DELETE FROM rooms WHERE code=? AND expires<=?').bind(requested,now).run();
     const created=await db.prepare('INSERT OR IGNORE INTO rooms(code,revision,state,expires) VALUES(?,0,?,?)').bind(requested,JSON.stringify(initial),now+ttl).run();
     if(created.meta.changes)return reply({code:requested,...view(initial,token),serverTime:Date.now()});
     continue;
   }
   if(!quick)return reply({error:'This room has closed or the code is incorrect.'},404);
   await db.prepare('DELETE FROM rooms WHERE expires<=?').bind(now).run();
   const created=await openQueue(db,now,token,b.name);
   if(created)return created;
   continue;
 }
 const code=quick?row.code:requested;
 const r=JSON.parse(row.state);
 const wasFinished=r.phase==="done";
 if(requested==='ADULTS'&&b.action==='join')check(b.adult===true,'Confirm you are 18 or older.');
 if(r.waiting)r.players=present(r.players,now);
 else heartbeat(r,token,now);
if(user&&!r.players.some(p=>p.token===token)){
  const previous=r.players.find(p=>p.token===legacyToken);
  if(previous)previous.token=token;
}
if(!AcroMatch.cleanName(r.title))r.title='Game room';
for(const [i,player] of r.players.entries())if(!AcroMatch.cleanName(player.name)){
  const replacement='Player '+(i+1);
  r.winners=r.winners.map(name=>name===player.name?replacement:name);
  player.name=replacement;
}
if(b.action==='state'&&!r.players.some(p=>p.token===token))return reply({error:'Your seat is no longer in this room.'},410);
if(b.action==='leave'){
  advance(r,now);
  if(!r.players.some(p=>p.token===token))return reply({left:true});
  leave(r,token);
  if(!r.players.length){
    const removed=await db.prepare('DELETE FROM rooms WHERE code=? AND revision=?').bind(code,row.revision).run();
    if(!removed.meta.changes)continue;
    return reply({left:true});
  }
}else{
  advance(r,now);
  act(r,token,quick?{action:'join',name:b.name}:b,now);
  if(r.waiting){
    const seat=r.players.find(p=>p.token===token);
    if(now-(seat.seen||0)>=10000)seat.seen=now;
    if(r.phase!=='lobby'){
      delete r.waiting;
      r.title='Quick match';
      for(const p of r.players)p.seen=now;
    }
  }
}
advance(r,now);
if(b.action==='start')r.matchMetric=crypto.randomUUID();
const state=JSON.stringify(r);
if(state!==row.state){const saved=await db.prepare('UPDATE rooms SET state=?,revision=revision+1,expires=? WHERE code=? AND revision=?').bind(state,now+(r.waiting?waitingTTL:ttl),code,row.revision).run();if(!saved.meta.changes)continue}
if(r.matchMetric&&(b.action==='start'||(!wasFinished&&r.phase==='done'))){
  await trackMatch(db,r.matchMetric,b.action==='start'?'start':'finish',now);
}
if(!wasFinished&&r.phase==='done'&&(r.listed||r.theme)&&code!=='ADULTS'){
  try{await publishScores(db,r,code,now)}catch(error){console.error('Match summary unavailable',error.name)}
}
return reply(b.action==='leave'?{left:true}:{code,...view(r,token),serverTime:Date.now()})}
return reply({error:'Room is busy. Try again.'},409)
}catch(e){return reply({error:e instanceof SyntaxError?'Invalid request.':e instanceof Error&&!/D1|SQL|database/i.test(e.message)?e.message:'Room service unavailable. Try again.'},400)}}
