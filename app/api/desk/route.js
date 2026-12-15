import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '../../chatgpt-auth';
import {isRoomAdmin} from '../../../lib/room-admin';
import '../../../lib/match-rules.js';

const day=86400000;
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(v);
const send=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const fail=(error,status=400)=>send({error},status);
const kinds=['bug','contact','category'];
let ready;
async function setup(db){
  ready??=(async()=>{for(const sql of [
    'CREATE TABLE IF NOT EXISTS arcade_matches (id TEXT PRIMARY KEY,started INTEGER,finished INTEGER)',
    'CREATE TABLE IF NOT EXISTS arcade_events (id TEXT PRIMARY KEY,visitor TEXT,session TEXT,event TEXT,device TEXT,mode TEXT,pack TEXT,amount INTEGER,created INTEGER)',
    'CREATE INDEX IF NOT EXISTS event_time ON arcade_events(created)',
    'CREATE INDEX IF NOT EXISTS event_owner ON arcade_events(visitor,created)',
    "CREATE TABLE IF NOT EXISTS arcade_inbox (id TEXT PRIMARY KEY,visitor TEXT,kind TEXT,body TEXT,email TEXT,details TEXT,status TEXT,created INTEGER)",
    'CREATE INDEX IF NOT EXISTS inbox_time ON arcade_inbox(created)',
    'CREATE INDEX IF NOT EXISTS inbox_owner ON arcade_inbox(visitor,created)'
  ])await db.prepare(sql).run()})().catch(e=>{ready=null;throw e});
  await ready;
}
async function digest(id){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('arcade-desk:'+id));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function POST(req){
 try{
  if(!req.headers.get('content-type')?.startsWith('application/json')||req.headers.get('sec-fetch-site')==='cross-site')return fail('Invalid request.',403);
  const raw=await req.text();
  if(raw.length>4096)return fail('Request too large.',413);
  let b;try{b=JSON.parse(raw)}catch{return fail('Invalid request.')}
  if(!b||typeof b.action!=='string')return fail('Invalid request.');
  const admin=['dashboard','update'].includes(b.action);
  if(admin&&!await isRoomAdmin(await getChatGPTUser()))return fail('Owner access required.',403);
  if(!admin&&!uuid(b.visitor))return fail('Invalid browser identifier.');
  const db=env.DB, now=Date.now(),today=Math.floor(now/day)*day;
  const q=(sql,...args)=>db.prepare(sql).bind(...args);
  const all=async(...args)=>(await q(...args).all()).results;
  await setup(db);
  if(admin){
    if(b.action==='update'){
      if(!uuid(b.id)||!['open','resolved','approved','declined'].includes(b.status))return fail('Invalid update.');
      const updated=await q("UPDATE arcade_inbox SET status=? WHERE id=? AND (kind='category' OR ? IN ('open','resolved'))",b.status,b.id,b.status).run();
      if(!updated.meta.changes)return fail('Item unavailable.',404);
    }
    const since=today-([1,7,30].includes(b.days)?b.days-1:6)*day;
    const matches=await q('SELECT count(*) AS starts,count(finished) AS finishes,count(CASE WHEN finished IS NULL AND started<? THEN 1 END) AS unfinished FROM arcade_matches WHERE started>=?',now-7200000,since).first();
    const totals=await all("SELECT event,mode,count(*) AS n,sum(amount) AS amount FROM arcade_events WHERE created>=? GROUP BY event,mode",since);
    const daily=await all(`WITH visits AS (SELECT visitor, MIN(created) first FROM arcade_events WHERE event='visit' GROUP BY visitor)
      SELECT date(e.created/1000,'unixepoch') AS date,count(distinct e.visitor) AS players,
      count(distinct CASE WHEN v.first<e.created-e.created%86400000 THEN e.visitor END) AS returning_count
      FROM arcade_events e JOIN visits v ON e.visitor=v.visitor WHERE e.event='visit' AND e.created>=? GROUP BY date ORDER BY date DESC`,since);
    const devices=await all("SELECT device,count(distinct visitor) AS n FROM arcade_events WHERE event='visit' AND created>=? GROUP BY device ORDER BY n DESC",since);
    const packs=await all("SELECT pack,count(*) AS n FROM arcade_events WHERE event='start' AND created>=? GROUP BY pack ORDER BY n DESC LIMIT 8",since);
    const duration=await q("SELECT avg(seconds) AS seconds FROM (SELECT sum(amount) seconds FROM arcade_events WHERE created>=? AND event='time' GROUP BY visitor,session)",since).first();
    const offset=Number.isInteger(b.offset)&&b.offset>=0&&b.offset<=100000?b.offset:0;
    const filter=kinds.includes(b.filter)?b.filter:'';
    const inbox=await all("SELECT id,kind,body,email,details,status,created FROM arcade_inbox WHERE created>=? AND (?='' OR kind=?) ORDER BY created DESC,id LIMIT 21 OFFSET ?",now-90*day,filter,filter,offset);
    return send({matches,totals,daily,devices,packs,duration,inbox:inbox.slice(0,20),more:inbox.length>20});
  }
  const visitor=await digest(b.visitor);
  if(b.action==='event'){
    if(!uuid(b.session)||!uuid(b.id)||!['visit','time','start','finish','leave','create','wait','disconnect','invite','join'].includes(b.event)
      ||!['mobile','desktop','tablet'].includes(b.device)||!['solo','local','online',''].includes(b.mode)
      ||!Number.isInteger(b.amount)||b.amount<0||b.amount>(b.event==='wait'?86400:120))return fail('Invalid measurement.');
    const pack=AcroMatch.packs.includes(b.pack)||['Mixed','Freestyle'].includes(b.pack)?b.pack:'Mixed';
    const id=await digest(visitor+b.id+b.event);
    await q('INSERT OR IGNORE INTO arcade_events SELECT ?,?,?,?,?,?,?,?,? WHERE (SELECT count(*) FROM arcade_events WHERE visitor=? AND created>?)<90',
      id,visitor,b.session,b.event,b.device,b.mode,pack,b.amount,now,visitor,now-60000).run();
    if(b.event==='visit'){
      await q('DELETE FROM arcade_events WHERE created<?',now-31*day).run();
      await q('DELETE FROM arcade_inbox WHERE created<?',now-90*day).run();
    }
    return send({ok:true});
  }
  if(b.action!=='submit'||!uuid(b.id)||!kinds.includes(b.kind))return fail('Invalid form.');
  const body=typeof b.body==='string'?b.body.trim():'';
  const email=typeof b.email==='string'?b.email.trim():'';
  if(body.length<3||body.length>1200)return fail('Use 3 to 1,200 characters.');
  if(email&&(email.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)||/[\r\n]/.test(email)))return fail('Check your email address.');
  const details=b.kind==='bug'&&typeof b.details==='string'?b.details.slice(0,320):'';
  if(await q('SELECT id FROM arcade_inbox WHERE id=? AND visitor=?',b.id,visitor).first())return send({ok:true});
  const saved=await q(`INSERT OR IGNORE INTO arcade_inbox SELECT ?,?,?,?,?,?,'open',?
    WHERE (SELECT count(*) FROM arcade_inbox WHERE visitor=? AND created>?)<5
    AND NOT EXISTS (SELECT 1 FROM arcade_inbox WHERE visitor=? AND body=? AND created>?)`,b.id,visitor,b.kind,body,email,details,now,visitor,now-600000,visitor,body,now-60000).run();
  if(!saved.meta.changes)return fail('Already sent or too many messages. Please wait a few minutes.',429);
  await q('DELETE FROM arcade_inbox WHERE created<?',now-90*day).run();
  return send({ok:true});
 }catch(e){console.error('Arcade desk unavailable',e.name);return fail('Service unavailable. Try again shortly.',503)}
}
