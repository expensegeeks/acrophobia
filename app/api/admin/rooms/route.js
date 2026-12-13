import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '../../../chatgpt-auth';
import {isRoomAdmin} from '../../../../lib/room-admin';
import '../../../../lib/match-rules.js';
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(req){
  if(!await isRoomAdmin(await getChatGPTUser()))return reply({error:'Owner access required'},403);
  const params=new URL(req.url).searchParams;
  const search=(params.get('q')||'').trim().slice(0,80);
  const visibility=params.get('visibility');
  const listed=visibility==='public'?1:visibility==='unlisted'?0:-1;
  const {results}=await env.DB.prepare(`SELECT code,json_extract(state,'$.title') AS title,
    json_extract(state,'$.players[0].id') AS seat,json_extract(state,'$.listed') AS listed,
    json_array_length(state,'$.players') AS players,json_extract(state,'$.phase') AS phase, json_extract(state,'$.round') AS round, json_extract(state,'$.options.rounds') AS rounds
    FROM rooms WHERE code>? AND expires>? AND (?=-1 OR coalesce(json_extract(state,'$.listed'),0)=?)
    AND (instr(lower(code),lower(?))>0 OR instr(lower(coalesce(json_extract(state,'$.title'),'Game room')),lower(?))>0)
    ORDER BY code LIMIT 51`).bind(params.get('after')||'',Date.now(),listed,listed,search,search).all();
  const rooms=results.slice(0,50).map(r=>({...r,title:r.title&&AcroMatch.cleanName(r.title)?r.title:'Game room'}));
  return reply({rooms,next:results.length>50?rooms[49].code:null});
}
export async function DELETE(req){
  if(!await isRoomAdmin(await getChatGPTUser()))return reply({error:'Owner access required'},403);
  if(!req.headers.get('content-type')?.startsWith('application/json'))return reply({error:'JSON required'},415);
  const body=await req.json().catch(()=>null);
  if(!/^[A-Z2-9]{6}$/.test(body?.code)||typeof body?.seat!=='string')return reply({error:'Invalid room'},400);
  const result=await env.DB.prepare("DELETE FROM rooms WHERE code=? AND json_extract(state,'$.players[0].id')=?").bind(body.code,body.seat).run();
  return result.meta.changes?reply({deleted:true}):reply({error:'Room already closed'},404);
}
