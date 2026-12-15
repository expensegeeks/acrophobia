import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import * as engine from '../app/api/room/engine.js';

// Run the production handler and SQL with a disposable D1-compatible adapter.
const sql=new DatabaseSync(':memory:');
for(const file of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync('drizzle/'+file,'utf8'));
const DB={async batch(statements){return Promise.all(statements.map(s=>s.all()))},prepare(q){
 const statement=sql.prepare(q);
 return {async run(){return {meta:statement.run()}},async all(){return {results:statement.all()}},bind(...args){return {
  async first(){return statement.get(...args)},
  async all(){return {results:statement.all(...args)}},
  async run(){return {meta:statement.run(...args)}}
 }}};
}};
let now=Date.now(),admin=false;
const clock={now:()=>now};
function load(path,names,bindings){
 const source=readFileSync(path,'utf8').replace(/^import .*$/gm,'').replaceAll('export async function','async function');
 return Function(...Object.keys(bindings),source+'\nreturn {'+names+'}')(...Object.values(bindings));
}
const bindings={...engine,env:{DB},Date:clock,getChatGPTUser:async()=>null,isRoomAdmin:async()=>admin};
const room=load('app/api/room/route.js','GET,POST',bindings);
const owner=load('app/api/admin/rooms/route.js','GET,DELETE',bindings);
const seats=Array.from({length:15},()=>crypto.randomUUID());
const url='https://example.org/api/room';
const get=async(query='')=>(await room.GET(new Request(url+query))).json();
async function send(i,action='wait',extra={},status=200){
 const res=await room.POST(new Request(url,{method:'POST',headers:{'x-room-seat':seats[i]},body:JSON.stringify({action,name:'Guest '+i,...extra})}));
 const data=await res.json();
 assert.equal(res.status,status,JSON.stringify(data));
 return data;
}
function reset(){sql.exec('DELETE FROM rooms');admin=false}
test('eight concurrent players share one table, a ninth cannot join, only nicknames are public',async()=>{
 reset();
 const arrivals=await Promise.all(seats.slice(0,8).map((_,i)=>send(i)));
 const {code}=arrivals[0];
 assert.ok(arrivals.every(a=>a.code===code));
 const directory=await get();
 assert.equal(directory.rooms.length,0);
 assert.deepEqual(directory.waiting.sort(),seats.slice(0,8).map((_,i)=>'Guest '+i));
 assert.deepEqual(await get('?count=1'),{count:8});
 assert.equal((await send(2)).players.length,8);
 assert.match((await send(8,'wait',{},400)).error,/full/);
 const match=await send(6,'start',{code});
 assert.equal(match.phase,'write');assert.equal(match.waiting,false);
 assert.deepEqual((await get()).waiting,[]);
 const next=await send(8);assert.notEqual(next.code,code);
 assert.equal((await send(1,'state',{code})).players.length,8);
});
test('nickname moderation, duplicate sessions, exits, host changes and private rooms',async()=>{
 reset();
 await send(0,'wait',{name:'sh1t'},400);
 const {code}=await send(0);
 await send(1,'wait',{name:'GUEST  0'},400);
 assert.equal((await send(0)).players.length,1);
 await send(0,'start',{code},400);
 await send(1,'join',{code});
 await send(0,'leave',{code});
 assert.equal((await send(1,'state',{code})).host,true);
 const privateRoom=await send(0,'create',{listed:false});
 await send(2,'join',{code:privateRoom.code});
 await send(2,'start',{code:privateRoom.code},400);
 assert.deepEqual((await get()).waiting,['Guest 1']);
 assert.deepEqual((await get()).rooms,[]);
 await send(1,'leave',{code});
 assert.deepEqual((await get()).waiting,[]);
 await send(1,'state',{code},404);
});
test('stale seats expire, refreshed seats survive, expired codes cannot join a replacement',async()=>{
 reset();const {code}=await send(0);await send(1);
 now+=30000;await send(1,'state',{code});
 now+=16000;
 assert.deepEqual((await get()).waiting,['Guest 1']);
 await send(0,'state',{code},410);
 assert.equal((await send(1,'state',{code})).host,true);
 now+=46000;
 assert.deepEqual((await get()).waiting,[]);
 const next=await send(2);assert.notEqual(next.code,code);
 await send(1,'join',{code},404);
});
test('admin deletion isolates waiting room from other public matches',async()=>{
 reset();const {code}=await send(0);const other=await send(1,'create',{listed:true});
 assert.equal((await owner.GET(new Request(url))).status,403);
 admin=true;
 const {rooms}=await (await owner.GET(new Request(url))).json();
 const seat=rooms.find(r=>r.code===code).seat;
 const request=()=>new Request(url,{method:'DELETE',headers:{'content-type':'application/json'},body:JSON.stringify({code,seat})});
 admin=false;assert.equal((await owner.DELETE(request())).status,403);
 admin=true;assert.equal((await owner.DELETE(request())).status,200);
 assert.deepEqual((await get()).waiting,[]);
 assert.equal((await get()).rooms[0].code,other.code);
});
test('browsing a second tab does not double-count a waiting guest',async()=>{
 reset();
 const presence=load('app/api/presence/route.js','POST',bindings);
 const browser=crypto.randomUUID();
 async function heartbeat(playing){
   const result=await presence.POST(new Request(url,{method:'POST',headers:{'x-room-seat':seats[0]},body:JSON.stringify({browser,playing,name:'Guest 0'})}));
   return result.json();
 }
 assert.equal((await heartbeat(false)).lobby,1);
 const {code}=await send(0);
 assert.deepEqual(await heartbeat(true),{lobby:0,playing:0,names:[]});
 assert.deepEqual(await heartbeat(false),{lobby:0,playing:0,names:[]});
 assert.deepEqual((await get()).waiting,['Guest 0']);
 assert.equal((await send(0,'wait',{name:'Guest alternate'})).myName,'Guest 0');
 await send(1);
 await send(1,'start',{code});
 assert.equal((await heartbeat(true)).playing,1);
});

test('room chat isolates members, concurrent sends and retry duplicates',async()=>{
 reset();
 const {code}=await send(0);
 await send(1);
 const id=crypto.randomUUID();
 const first={code,text:'Hello room',messageId:id};
 await Promise.all([send(0,'chat',first),send(1,'chat',{code,text:'Hi!',messageId:crypto.randomUUID()})]);
 const retry=await send(0,'chat',first);
 assert.equal(retry.chat.length,2);
 assert.equal(retry.chat.find(m=>m.id===id).name,'Guest 0');
 await send(2,'chat',{code,text:'Outside',messageId:crypto.randomUUID()},400);
 await send(0,'chat',{code,text:' ',messageId:crypto.randomUUID()},400);
 await send(0,'chat',{code,text:'Too quick',messageId:crypto.randomUUID()},400);
 assert.equal(JSON.stringify(await get()).includes('Hello room'),false);
 const other=await send(2,'create',{listed:false});
 assert.deepEqual(other.chat,[]);
 await send(0,'start',{code});
 assert.equal((await send(1,'state',{code})).chat.length,2);
});

test('heartbeat transfers host, restores saved drafts and expires stale seats',async()=>{
 reset();
 const {code}=await send(0,'create',{listed:true});
 await send(1,'join',{code});
 now+=26000;
 assert.equal((await send(1,'state',{code})).host,true);
 const game=await send(1,'start',{code});
 const text=Array.from(game.prompt.letters,c=>c+'ake').join(' ');
 const round={code,round:0,game:game.game};
 await send(0,'draft',{...round,text});
 assert.equal((await send(0,'state',{code})).draft,text);
 assert.equal((await send(1,'state',{code})).draft,undefined);
 now+=46000;
 const vote=await send(1,'state',{code});
 assert.equal(vote.entries[0].text,text);
 await send(1,'chat',{code,text:'test',messageId:crypto.randomUUID()},400);
 now+=45000;
 const next=await send(1,'state',{code});
 assert.equal(next.players.length,1);
 await send(0,'state',{code},410);
 now+=91000;
 assert.deepEqual((await get()).rooms,[]);
});
test('themed rooms persist by code, require adult declaration and serialize simultaneous entries',async()=>{
 reset();
 await send(0,'join',{code:'ADULTS'},400);
 const {code}=await send(0,'join',{code:'ADULTS',adult:true});
 await send(1,'join',{code},400);
 await send(1,'join',{code,adult:true});
 const game=await send(0,'start',{code});
 const text=[...game.prompt.letters].map(c=>c+'at').join(' ');
 await Promise.all([0,1].map(i=>send(i,'entry',{game:1,round:0,code,text})));
 const ballot=await send(0,'state',{code});
 assert.equal(ballot.phase,'vote');
 assert.equal(ballot.entries.length,1);
});
test('global chat, shared daily voting, duplicate vote rejection and moderator authorization',async()=>{
 const api=load('app/api/community/route.js','POST',bindings);
 const post=async(i,action,extra={})=>{
   const res=await api.POST(new Request(url,{method:'POST',headers:{'x-room-seat':seats[i]},body:JSON.stringify({action,name:'Guest '+i,...extra})}));
   return {status:res.status,...await res.json()};
 };
 const day=await post(0,'daily');
 const text=[...day.letters].map(c=>c+'at').join(' ');
 const answer=await post(0,'answer',{day:day.day,text});
 const id=answer.entries[0].id;
 assert.equal((await post(0,'vote',{id})).status,400);
 assert.equal((await post(1,'vote',{id})).board[0].votes,1);
 assert.equal((await post(1,'vote',{id})).status,400);
 assert.equal((await post(0,'reports')).status,403);
 assert.equal((await post(1,'chat',{text:'hello'})).messages.length,1);
 assert.equal((await post(1,'chat',{text:'spam'})).status,400);
});

const desk=load('app/api/desk/route.js','POST',bindings);
const visitor=crypto.randomUUID();
const sendDesk=async b=>desk.POST(new Request('https://test/api/desk',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({visitor,...b})}));
test('private inbox, browser retries, approval and input limits',async()=>{
 admin=false;
 assert.equal((await sendDesk({action:'dashboard'})).status,403);
 const item={action:'submit',id:crypto.randomUUID(),kind:'category',body:'Ice cream flavors'};
 assert.equal((await sendDesk({...item,email:'invalid'})).status,400);
 assert.equal((await sendDesk(item)).status,200);
 assert.equal((await sendDesk(item)).status,200);
 assert.equal((await sendDesk({...item,id:crypto.randomUUID()})).status,429);
 const change={id:item.id,action:'update',status:'approved'};
 assert.equal((await sendDesk(change)).status,403);
 admin=true;
 const res=await (await sendDesk(change)).json();
 assert.equal(res.inbox.length,1);
 assert.equal(res.inbox[0].status,'approved');
 assert.equal(res.inbox[0].visitor,undefined);
 admin=false;
});
test('activity is deduplicated and returning counts use distinct days',async()=>{
 const base={action:'event',session:crypto.randomUUID(),device:'mobile',amount:0,mode:'solo',pack:'Fintech'};
 const visit={...base,id:crypto.randomUUID(),event:'visit'};
 assert.equal((await sendDesk(visit)).status,200);
 await sendDesk(visit);
 await sendDesk({...base,event:'start',id:crypto.randomUUID()});
 await sendDesk({...base,event:'time',amount:29,id:crypto.randomUUID()});
 assert.equal((await sendDesk({...visit,event:'unknown'})).status,400);
 now+=86400000;
 await sendDesk({...visit,id:crypto.randomUUID()});
 admin=true;
 const res=await (await sendDesk({action:'dashboard'})).json();
 assert.equal(res.daily.length,2);
 assert.equal(res.daily[0].returning_count,1);
 assert.equal(res.devices[0].n,1);
 assert.equal(res.packs[0].pack,'Fintech');
 assert.equal(res.duration.seconds,29);
 assert.equal(res.totals.find(x=>x.event==='visit').n,2);
 admin=false;
});
