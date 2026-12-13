import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '../../chatgpt-auth';
import '../../../lib/match-rules.js';

export async function POST(req) {
  const body=await req.json();
  if(!/^[a-f0-9-]{36}$/i.test(body.browser||''))return new Response(null,{status:400});
  const account=await getChatGPTUser();
  const visitor=account?'user:'+account.userId:'browser:'+body.browser;
  const location=body.playing?'room':'lobby';
  const name=typeof body.name==='string'?body.name.trim().slice(0,18):'';
  const nickname=AcroMatch.cleanName(name)?name:'';
  const since=Date.now()-45000;
  const db=env.DB;
  const day=Math.floor(Date.now()/86400000);
  const results=await db.batch([
    db.prepare('DELETE FROM presence WHERE seen < ?').bind(since),
    db.prepare('INSERT OR REPLACE INTO presence(visitor,nickname,location,seen) VALUES(?,?,?,?)').bind(visitor,nickname,location,Date.now()),
    db.prepare('SELECT location,count(*) AS total FROM presence GROUP BY location'),
    db.prepare("SELECT nickname FROM presence WHERE location='lobby' AND nickname!='' ORDER BY nickname LIMIT 24"),
    db.prepare('INSERT INTO arcade_visitors(visitor,first_day,last_day) VALUES(?,?,?) ON CONFLICT(visitor) DO UPDATE SET last_day=excluded.last_day WHERE last_day<excluded.last_day').bind(visitor,day,day)
  ]);
  const counts=Object.fromEntries(results[2].results.map(row=>[row.location,row.total]));
  return Response.json({lobby:counts.lobby||0,playing:counts.room||0,names:results[3].results.map(row=>row.nickname)},{headers:{'Cache-Control':'no-store'}});
}
