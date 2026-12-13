import {getChatGPTUser} from '../../chatgpt-auth';
import {env} from 'cloudflare:workers';
import {act,leave,advance,check,fresh,view} from './engine.js';
const ttl=6*60*60*1000;
function reply(data,status=200){return Response.json(data,{status,headers:{'Cache-Control':'no-store'}})}
export async function GET(req){
  const after=new URL(req.url).searchParams.get('after')||'';
  const query=env.DB.prepare(`SELECT code, json_extract(state,'$.title') AS title,
    json_extract(state,'$.options.pack') AS category, json_extract(state,'$.phase') AS phase,
    json_array_length(state,'$.players') AS seats FROM rooms
    WHERE expires>? AND code>? AND json_extract(state,'$.listed')=1
    AND json_extract(state,'$.phase')!='done' AND json_array_length(state,'$.players')<8
    ORDER BY code LIMIT 25`);
  const {results}=await query.bind(Date.now(),after).all();
  const rooms=results.slice(0,24).map(row=>({...row,title:AcroMatch.cleanName(row.title)?row.title:'Game room'}));
  return reply({rooms,next:results.length>24?rooms[23].code:null});
}
export async function POST(req){
try{
const b=await req.json(),legacyToken=req.headers.get('x-room-seat');
check(typeof legacyToken==='string'&&/^[a-f0-9-]{36}$/i.test(legacyToken),'Missing player session.');
const user=await getChatGPTUser();
const token=user?'account:'+user.userId:legacyToken;
const db=env.DB,now=Date.now();
if(b.action==='create'){const r=fresh(b.options);
r.listed=b.listed===true;
check(AcroMatch.cleanName(b.name||''),'Choose a player name without profanity.');
r.title=String(b.title||'').trim().slice(0,36)||String(b.name||'').trim().slice(0,18)+'’s room';
check(AcroMatch.cleanName(r.title),'Choose a room name without profanity.');
act(r,token,{...b,action:'join'},now);
await db.prepare('DELETE FROM rooms WHERE expires < ?').bind(now).run();
for(let i=0;i<5;i++){const code=Array.from(crypto.getRandomValues(new Uint8Array(6)),x=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x%32]).join('');
const ins=await db.prepare('INSERT OR IGNORE INTO rooms(code,revision,state,expires) VALUES(?,0,?,?)').bind(code,JSON.stringify(r),now+ttl).run();if(ins.meta.changes)return reply({code,...view(r,token)})}throw new Error('Please try creating the room again.')}
const code=String(b.code||'').toUpperCase();check(/^[A-Z2-9]{6}$/.test(code),'Enter a six-character room code.');
for(let i=0;i<12;i++){const row=await db.prepare('SELECT state,revision FROM rooms WHERE code=? AND expires>?').bind(code,now).first();if(!row)return reply({error:'This room has closed or the code is incorrect.'},404);const r=JSON.parse(row.state);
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
  if(!r.players.some(p=>p.token===token))return reply({left:true});
  leave(r,token);
  if(!r.players.length){
    const removed=await db.prepare('DELETE FROM rooms WHERE code=? AND revision=?').bind(code,row.revision).run();
    if(!removed.meta.changes)continue;
    return reply({left:true});
  }
}else{advance(r,now);act(r,token,b,now)}
advance(r,now);const state=JSON.stringify(r);
if(state!==row.state){const saved=await db.prepare('UPDATE rooms SET state=?,revision=revision+1,expires=? WHERE code=? AND revision=?').bind(state,now+ttl,code,row.revision).run();if(!saved.meta.changes)continue}
return reply(b.action==='leave'?{left:true}:{code,...view(r,token)})}
return reply({error:'Room is busy. Try again.'},409)
}catch(e){return reply({error:e instanceof Error&&!/D1|SQL|database/i.test(e.message)?e.message:'Room service unavailable. Try again.'},400)}}
