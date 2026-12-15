import {test} from 'node:test';
import assert from 'node:assert/strict';
import {act,leave,advance,fresh,view} from '../app/api/room/engine.js';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const join=(r,i,name='Player '+i)=>act(r,'token'+i,{action:'join',name},10);
const send=(r,i,action,data={})=>act(r,'token'+i,{round:r.round,game:r.game,action,...data},20);
function room(n){
 const r=fresh({rounds:2,seconds:20});
 for(let i=0;i<n;i++)join(r,i);
 return r;
}
function write(r){
 const text=[...r.deck[r.round].letters].map(c=>c+'at').join(' ');
 for(const player of r.players.filter(p=>r.authors.includes(p.id))){
   const data={action:'entry',text,round:r.round,game:r.game};
   act(r,player.token,data,30);act(r,player.token,data,30);
 }
 assert.equal(r.entries.length,r.authors.length);
 advance(r,40);assert.equal(r.phase,'vote');
}
test('seat limits, duplicate sessions, names, host transfer',()=>{
 const r=room(1);
 assert.throws(()=>send(r,0,'start'));
 join(r,0);assert.equal(r.players.length,1);
 for(const name of ['PLAYER  0','Ｐlayer 0','Player\u200b 0','sh1t','\u200b'])assert.throws(()=>join(r,1,name));
 for(let i=1;i<8;i++)join(r,i);
 assert.throws(()=>join(r,8));assert.throws(()=>send(r,2,'start'));
 leave(r,'token0');assert.ok(view(r,'token1').host);
 join(r,8);assert.equal(r.players.length,8);
});
for(let n=2;n<=8;n++)test(n+' players through rematch',()=>{
 const r=room(n);send(r,0,'start');
 for(let round=0;round<=2;round++){
   assert.equal(r.authors.length,round===2?2:n);
   assert.throws(()=>send(r,0,'entry',{text:'invalid'}));
   write(r);
   assert.throws(()=>send(r,0,'vote',{choice:r.entries.find(e=>e.author===r.players[0].id).id}));
   for(let i=0;i<n;i++){
    const ballot=view(r,'token'+i);
    // Crypto prompts legitimately contain the word token. Check keys and actual seat values.
    const serialized=JSON.stringify(ballot);
    assert.doesNotMatch(serialized,/"token":/);
    for(const player of r.players)assert.ok(!serialized.includes(player.token));
    assert.ok(ballot.entries.every(e=>!e.author&&!e.name));
    const choice=ballot.entries[0].id;
    send(r,i,'vote',{choice});send(r,i,'vote',{choice});
   }
   advance(r,50);
   assert.equal(r.players.reduce((t,p)=>t+p.score,0),(round+1)*n);
   if(round<2)advance(r,r.deadline);
 }
 assert.equal(r.phase,'done');assert.ok(r.winners.length);
 assert.equal(r.history.length,3);send(r,0,'start');
 assert.ok(r.players.every(p=>p.score===0));assert.equal(r.game,2);
 assert.throws(()=>send(r,0,'entry',{game:1}));
});
test('no votes gives no winner, including passes',()=>{
 const r=room(2);send(r,0,'start');
 for(let i=0;i<2;i++){advance(r,r.deadline);assert.equal(r.phase,'reveal');advance(r,r.deadline)}
 write(r);for(let i=0;i<2;i++)send(r,i,'vote',{choice:'pass'});
 advance(r,100);assert.deepEqual(r.winners,[]);assert.equal(r.phase,'done');
});
test('shared win survives the other player leaving',()=>{
 const r=room(2);send(r,0,'start');
 for(let i=0;i<2;i++){advance(r,r.deadline);advance(r,r.deadline)}
 write(r);for(let i=0;i<2;i++)send(r,i,'vote',{choice:view(r,'token'+i).entries[0].id});
 advance(r,60);assert.equal(r.winners.length,2);
 const before=view(r,'token1');leave(r,'token0');
 assert.deepEqual(view(r,'token1').entries,before.entries);assert.ok(view(r,'token1').host);
});
test('join during vote, host leaves after reveal, dropout to lobby',()=>{
 const r=room(2);send(r,0,'start');write(r);join(r,2);
 assert.equal(view(r,'token2').duelBallot,true);
 assert.throws(()=>send(r,2,'vote',{choice:r.entries[0].id}));
 for(let i=0;i<2;i++)send(r,i,'vote',{choice:view(r,'token'+i).entries[0].id});
 advance(r,60);const before=view(r,'token1');leave(r,'token0');
 assert.deepEqual(view(r,'token1').entries,before.entries);
 advance(r,r.deadline);leave(r,'token1');assert.equal(r.phase,'lobby');
});
test('every pack, level, duration, round count and bot answer',()=>{
 const pool=vm.runInNewContext(readFileSync(new URL('../public/arcade/prompts.js',import.meta.url),'utf8')+';themedRounds');
 for(const pack of ['Mixed','Freestyle',...AcroMatch.packs])for(const level in AcroMatch.levels)
 for(const rounds of AcroMatch.rounds)for(const seconds of AcroMatch.seconds){
   const deck=AcroMatch.deck({pack,level,rounds,seconds},pool);
   assert.equal(new Set(deck.map(p=>p.letters)).size,rounds+1);
   for(const p of deck){
    assert.equal(p.answers.length,3);
    for(const a of p.answers)assert.equal(a.split(/\s+/).map(w=>w[0]).join('').toUpperCase(),p.letters);
   }
 }
});
test('partial submission, abstention, timeout, and guest reconnection',()=>{
 const r=room(2);send(r,0,'start');
 const text=[...r.deck[0].letters].map(c=>c+'at').join(' ');
 send(r,0,'entry',{text});join(r,0);
 assert.equal(view(r,'token0').submitted,true);
 assert.equal(view(r,'token1').entries.length,0);
 advance(r,r.deadline);assert.equal(r.phase,'vote');
 assert.deepEqual(view(r,'token1').progress,{completed:0,total:1});
 assert.throws(()=>send(r,0,'vote',{choice:'pass'}));
 send(r,1,'vote',{choice:'pass'});advance(r,r.deadline);
 assert.equal(r.resultRows[0].votes,0);
});
test('departing candidate releases affected ballots',()=>{
 const r=room(4);send(r,0,'start');write(r);
 send(r,0,'vote',{choice:r.entries.find(e=>e.author===r.players[1].id).id});
 leave(r,'token1');assert.equal(view(r,'token0').voted,false);
 assert.equal(view(r,'token0').entries.length,2);
});
test('late arrivals spectate until the next round',()=>{
 const r=room(2);send(r,0,'start');join(r,2);
 assert.equal(view(r,'token2').canWrite,false);
 for(let i=0;i<2;i++){advance(r,r.deadline);advance(r,r.deadline)}
 join(r,3);assert.equal(view(r,'token3').canWrite,false);
 write(r);assert.equal(view(r,'token3').entries.length,0);
});

function openLobby(query){
 const jobs=[],requests=[],list={isConnected:true,dataset:{}},message={toggleAttribute(){}};
 const screen={},elements={'#screen':screen,'#room-list':list,'#net-msg':message};
 const storage={getItem:()=>null,setItem(){}};
 vm.runInNewContext(readFileSync(new URL('../public/arcade/online.js',import.meta.url),'utf8'),{
   URL,location:{href:'https://example.org/arcade/'+query},localStorage:storage,sessionStorage:storage,
   crypto,AbortSignal,document:{hidden:true,querySelector:key=>elements[key],addEventListener(){}},
   room:{},round:{},esc:String,heading:String,matchPanel:()=>'',
   setInterval(fn,delay){if(delay===3500)jobs.push(fn)},clearInterval(){},
   fetch(url,options){return new Promise((resolve,reject)=>requests.push({url,options,resolve,reject}))}
 });
 return {list,message,screen,requests,refresh:jobs[0]};
}

test('slow lobby refresh retains the original response and retries after a timeout',async()=>{
 const {requests,refresh,list}=openLobby('?multiplayer=1');
 await refresh();
 assert.equal(requests.length,1);
 assert.ok(requests[0].options.signal);
 requests[0].resolve({ok:true,json:async()=>({rooms:[{title:'Late room',code:'ABCDEF',seats:1,phase:'lobby'}]})});
 await new Promise(resolve=>setImmediate(resolve));
 assert.match(list.innerHTML,/Late room/);
 const retry=refresh();
 requests[1].reject(new Error('timeout'));
 await retry;
 assert.match(list.textContent,/Retrying/);
 const next=refresh();
 requests[2].resolve({ok:true,json:async()=>({rooms:[]})});
 await next;
 assert.match(list.innerHTML,/No other rooms open/);
});
test('invites normalize a valid code and flag malformed links',()=>{
 const valid=openLobby('?room=abc234');
 assert.match(valid.screen.innerHTML,/Join room ABC234/);
 assert.match(valid.screen.innerHTML,/value="ABC234"/);
 const invalid=openLobby('?room=broken-link');
 assert.match(invalid.message.textContent,/Invalid invite/);
 assert.ok(!invalid.screen.innerHTML.includes('broken-link'));
});
test('social and home screen artwork matches its published sizes',()=>{
 const asset=path=>readFileSync(new URL('../public/'+path,import.meta.url));

 const sizes={'acrophobia-og.png':[1200,630],'acrophobia-x.png':[1200,600],
 'acrophobia-square.png':[1080,1080],'acrophobia-story.png':[1080,1920],
 'apple-touch-icon.png':[180,180],'favicon-32.png':[32,32]};
 for(const icon of JSON.parse(asset('site.webmanifest')).icons)sizes[icon.src.slice(1)]=icon.sizes.split('x').map(Number);
 for(const [file,size] of Object.entries(sizes)){
   const data=asset(file);
   assert.deepEqual([data.readUInt32BE(16),data.readUInt32BE(20)],size,file);
 }
 for(const page of ['arcade','lobby','how-to-play']){
   const html=asset(page+'/index.html').toString();
   const images=[...html.matchAll(/(?:property="og:image"|name="twitter:image") content="([^"]+)"/g)];
   const url='https://acrophobia.smosky.chatgpt.site/acrophobia-og.png?v=2';
   assert.deepEqual(images.map(m=>m[1]),[url,url]);
   for(const tag of ['og:image','twitter:image'])assert.equal(html.split('"'+tag+'"').length,2);
   assert.match(html,/og:image:width" content="1200"/);
   assert.match(html,/og:image:height" content="630"/);
   assert.match(html,/twitter:card" content="summary_large_image/);
 }
 assert.equal(asset('favicon.ico').readUInt16LE(4),3);
});

test('night skyline renders at both sizes, celebrates wins and pauses for reduced motion',()=>{
 for(const [clientWidth,clientHeight] of [[390,844],[1365,936]]){
   let clock=0,frame,particles=0;
   const motion={matches:false,addEventListener(_,fn){this.change=fn}};
   const gradient=()=>({addColorStop(){}});
   const context={createLinearGradient:gradient,createRadialGradient:gradient,drawImage(){},
     fillRect(x,y,w,h){if(this.fillStyle==='#fff5bc')particles++}};
   const canvas={clientWidth,clientHeight,getContext:()=>context,insertAdjacentHTML(){}};
   const city=vm.runInNewContext(readFileSync(new URL('../public/arcade/night.js',import.meta.url),'utf8')+'\nnightCity',{
     document:{querySelector:()=>canvas,createElement:()=>({getContext:()=>context}),addEventListener(){}},
     performance:{now:()=>clock},matchMedia:()=>motion,arcadeBot:()=>'',ResizeObserver:class{observe(){}},
     setTimeout(fn){frame=fn},clearTimeout(){frame=null}
   });
   city.celebrate(false);clock=500;frame();assert.equal(particles,0);
   city.celebrate(true);clock=1000;frame();assert.ok(particles>0);
   motion.matches=true;motion.change();assert.equal(frame,null);
 }
});
