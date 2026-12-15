import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '../../chatgpt-auth';
import {isRoomAdmin} from '../../../lib/room-admin';
import '../../../lib/match-rules.js';

const dayMs=86400000;
let initialized;
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const fail=message=>reply({error:message},400);
const challenges=['CAT','SODA','BEAM','MINT','HATS','DOG','RIDE','PLAY','NOTE','TAPE','STAR','SOCK','FLY','DISK','RUSH','WAVE','LAMP','HOME','FUN','CASH','JAZZ','MOON','SPIN','WINK','TACO','JAM','FISH','LOUD','SHIP','TUNE','RAIN'];
export async function POST(req){
 try{
  const token=req.headers.get('x-room-seat');
  if(!/^[a-f0-9-]{36}$/i.test(token||''))return fail('Refresh your session.');
  const raw=await req.text();
  if(raw.length>2048)return fail('Request too large.');
  const b=JSON.parse(raw);
  const now=Date.now(),day=Math.floor(now/dayMs),letters=challenges[day%challenges.length];
  const db=env.DB;
  const query=(sql,...values)=>db.prepare(sql).bind(...values);
  initialized??=db.prepare("CREATE TABLE IF NOT EXISTS community (id TEXT PRIMARY KEY,kind TEXT,owner TEXT,name TEXT,body TEXT,created INTEGER)").run().catch(e=>{initialized=null;throw e});
  await initialized;
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('community:'+token));
  const owner=Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
  if(b.action==='moderate'||b.action==='reports'){
    if(!await isRoomAdmin(await getChatGPTUser()))return reply({error:'Owner access required'},403);
    if(b.action==='moderate'){
      await query("DELETE FROM community WHERE id=? AND kind IN ('chat','report','answer')",b.id).run();
    }
    return reply({reports:(await query("SELECT id,name,body,kind FROM community WHERE kind IN ('report','chat','answer') ORDER BY created DESC LIMIT ?",80).all()).results});
  }
  const name=AcroMatch.playerName(b.name||'');
  const body=typeof b.text==='string'?b.text.trim():'';
  if(b.action==='chat'||b.action==='answer'||b.action==='report'){
    if(!name||!AcroMatch.cleanName(name))return fail('Enter a clean nickname first.');
    if(!body||body.length>280)return fail('Write up to 280 characters.');
    if(b.action==='answer'&&(b.day!==day||body.split(/\s+/).map(w=>w[0]).join('').toUpperCase()!==letters))return fail('Check today’s letters and use one word per letter.');
    const id=b.action==='answer'?day+'-'+owner.slice(0,24):crypto.randomUUID();
    const saved=await query('INSERT OR IGNORE INTO community SELECT ?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM community WHERE owner=? AND kind=? AND created>?)',id,b.action,owner,name,body,now,owner,b.action,now-2500).run();
    if(!saved.meta.changes)return fail('Already sent. Try again later.');
    await query("DELETE FROM community WHERE (kind='chat' AND created<?) OR (kind='report' AND created<?)",now-dayMs,now-30*dayMs).run();
  }else if(b.action==='vote'){
    const vote=await query("INSERT OR IGNORE INTO community SELECT ?,'vote',?,'',id,? FROM community WHERE kind='answer' AND id=? AND owner<>? AND created>=?",'vote-'+day+'-'+owner,owner,now,b.id,owner,day*dayMs).run();
    if(!vote.meta.changes)return fail('Choose another player’s answer once per day.');
  }else if(!['daily','lobby'].includes(b.action))return fail('Unknown request.');
  if(['chat','lobby','report'].includes(b.action)){
    const rows=await query("SELECT id,name,body AS text,substr(owner,1,16) AS sender FROM community WHERE kind='chat' AND created>? ORDER BY created DESC LIMIT 40",now-dayMs).all();
    return reply({messages:rows.results.reverse()});
  }
  const start=b.period==='all'?0:b.period==='week'?(day-6)*dayMs:day*dayMs;
  const entries=await query("SELECT a.id,a.body AS text,a.owner=? AS mine,count(v.id) AS votes FROM community a LEFT JOIN community v ON v.kind='vote' AND v.body=a.id WHERE a.kind='answer' AND a.created>=? GROUP BY a.id ORDER BY a.created DESC LIMIT 100",owner,day*dayMs).all();
  const board=await query("SELECT a.name,count(*) AS votes FROM community a JOIN community v ON v.body=a.id AND v.kind='vote' WHERE a.kind='answer' AND a.created>=? GROUP BY a.owner,a.name ORDER BY votes DESC,a.name LIMIT 10",start).all();
  const voted=await query("SELECT 1 AS voted FROM community WHERE id=?",'vote-'+day+'-'+owner).first();
  const participation=await query("SELECT created FROM community WHERE owner=? AND kind='answer' ORDER BY created DESC LIMIT 366",owner).all();
  let streak=0;
  for(const row of participation.results){
    if(Math.floor(row.created/dayMs)!==day-streak)break;
    streak++;
  }
  let leaders=[];
  if(await query("SELECT name FROM sqlite_master WHERE type='table' AND name=?",'match_scores').first()){
    const pack=String(b.pack||'');
    leaders=(await query("SELECT name,sum(score) AS points,sum(won) AS wins FROM match_scores WHERE created>=? AND (?='' OR category=?) GROUP BY player,name ORDER BY wins DESC,points DESC LIMIT 10",start,pack,pack).all()).results;
  }
  return reply({day,letters,streak,leaders,entries:entries.results,board:board.results,voted:!!voted});
 }catch(error){
   console.error('Community request failed',error.name);
   return reply({error:'Community unavailable. Try again.'},503);
 }
}
