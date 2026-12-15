import '../../../lib/match-rules.js';
import pool from './prompts.json' with { type: 'json' };
const shuffle=list=>{const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
export function check(ok,message){if(!ok)throw new Error(message)}
export function fresh(options){return {options:AcroMatch.settings(options),players:[],phase:'lobby',round:-1,deadline:0,entries:[],votes:{},winners:[],history:[],game:0}}
function beginRound(r,now){
  for(const player of r.players){
    delete player.spectator;
    delete player.draft;
  }
  delete r.resultRows;r.duelBallot=false;r.round++;r.phase='write';r.deadline=now+(r.options?.seconds||45)*1000;r.entries=[];r.votes={};r.authors=r.round===r.deck.length-1?[...r.players].sort((a,b)=>b.score-a.score||b.last-a.last).slice(0,2).map(p=>p.id):r.players.map(p=>p.id)}
function tally(r){
  return r.entries.map(e=>({text:e.text,name:r.players.find(p=>p.id===e.author).name,votes:Object.values(r.votes).filter(x=>x===e.id).length})).sort((a,b)=>b.votes-a.votes);
}
function reveal(r,now){
r.resultRows=tally(r);
for(const p of r.players){p.last=r.entries.filter(e=>e.author===p.id).reduce((sum,e)=>sum+Object.values(r.votes).filter(v=>v===e.id).length,0);p.score+=p.last}
const top=Math.max(0,...r.players.map(p=>p.last));r.history.push({prompt:r.deck[r.round],phrases:r.entries.filter(e=>top&&r.players.find(p=>p.id===e.author).last===top).map(e=>e.text)});
r.phase=r.round===r.deck.length-1?'done':'reveal';r.deadline=r.phase==='done'?0:now+12000;
if(r.phase==='done'){const finalists=r.players.filter(p=>r.entries.some(e=>e.author===p.id));r.winners=finalists.filter(p=>top>0&&p.last===top).map(p=>p.name)}}
function valid(text,letters){
  return typeof text==='string' && text.length<=160 && text.trim().split(/\s+/).length===letters.length &&
    text.trim().split(/\s+/).every((word,i)=>word.match(/[a-z]/i)?.[0].toUpperCase()===letters[i]);
}
function voters(r){
  return r.players.filter(p=>!p.spectator && r.entries.some(e=>e.author!==p.id));
}
export function advance(r,now){
  if(r.phase==='write'&&now>=r.deadline){
    for(const p of r.players){
      if(p.draft && r.authors.includes(p.id) && !r.entries.some(e=>e.author===p.id)){
        r.entries.push({id:crypto.randomUUID(),author:p.id,text:p.draft});
      }
    }
  }
  if(r.phase==='write'&&(r.entries.length===r.authors.length||now>=r.deadline)){r.entries=shuffle(r.entries);r.phase='vote';r.duelBallot=r.players.filter(p=>!p.spectator).length===2;r.deadline=now+30000}
if(r.phase==='vote'&&(now>=r.deadline||voters(r).every(p=>r.votes[p.id])))reveal(r,now);
if(r.phase==='reveal'&&now>=r.deadline)beginRound(r,now)}
export function leave(r,token){
  const player=r.players.find(p=>p.token===token);
  if(!player)return;
  // Preserve completed ballots even when a voter or author leaves between rounds.
  if(r.phase==='reveal'||r.phase==='done')r.resultRows??=tally(r);
  r.players=r.players.filter(p=>p!==player);
  r.authors=(r.authors||[]).filter(id=>id!==player.id);
  r.entries=r.entries.filter(e=>e.author!==player.id);
  delete r.votes[player.id];
  for(const [voter,choice] of Object.entries(r.votes)){
    if(choice!=='pass'&&!r.entries.some(e=>e.id===choice))delete r.votes[voter];
  }
  if(r.phase==='vote'&&r.players.filter(x=>!x.spectator).length===2)r.duelBallot=true;
  if(!['lobby','done'].includes(r.phase)&&(r.players.length<2||(!r.authors.length&&r.phase!=='reveal'))){
    delete r.resultRows;
    Object.assign(r,fresh(r.options),{players:r.players,game:r.game,deck:[],authors:[]});
    for(const p of r.players){p.score=p.last=0;delete p.spectator;}
  }
}
export function act(r,token,b,now){let p=r.players.find(p=>p.token===token);
if(b.action==='join'){if(p)return;check(r.players.length<8,'This room is full.');const name=AcroMatch.playerName(b.name);check(name,'Enter your player name.');check(AcroMatch.cleanName(name),'Choose a player name without profanity.');check(!r.players.some(p=>AcroMatch.nameKey(p.name)===AcroMatch.nameKey(name)),'That name is taken in this room.');const newcomer={id:crypto.randomUUID(),token,name,score:0,last:0};
newcomer.seen=now;
newcomer.spectator=['write','vote','reveal'].includes(r.phase);
r.players.push(newcomer);


return}
check(p,'Join the room first.');if(b.action==='state')return;
if(b.action==='chat'){
  check(!['write','vote'].includes(r.phase),'Chat opens after voting.');
  const text=typeof b.text==='string'?b.text.trim():'';
  check(text.length>0&&text.length<=280,'Use 1 to 280 characters.');
  check(typeof b.messageId==='string'&&/^[0-9a-f-]{36}$/i.test(b.messageId),'Invalid message ID.');
  const messages=r.chat??=[];
  if(messages.some(m=>m.author===p.id&&m.id===b.messageId))return;
  check(!p.lastChatAt||now-p.lastChatAt>=1000,'Wait a second before sending again.');
  p.lastChatAt=now;
  messages.push({id:b.messageId,author:p.id,name:p.name,text});
  if(messages.length>50)messages.shift();
  return;
}
if(b.action==='start'){check(r.waiting||p===r.players[0],'Only the host can start.');check(r.phase==='lobby'||r.phase==='done','Match already started.');check(r.players.length>=2,'Invite one friend to start.');r.game++;r.deck=AcroMatch.deck(r.options,pool).map(({letters,theme})=>({letters,theme}));r.round=-1;r.history=[];r.winners=[];for(const p of r.players){p.score=p.last=0;delete p.spectator;}beginRound(r,now);return}
check(b.round===r.round&&b.game===r.game,'This round is over.');
check(!p.spectator,'Watch until the next round.');
if(b.action==='draft'){
  check(r.phase==='write'&&r.authors.includes(p.id),'Writing has closed.');
  p.draft=valid(b.text,r.deck[r.round].letters)?b.text.trim():'';
  return;
}
if(b.action==='entry'){check(r.phase==='write'&&r.authors.includes(p.id),'Writing has closed.');if(r.entries.some(e=>e.author===p.id))return;const text=String(b.text||'').trim();check(text.length>0&&text.length<=160&&text.split(/\s+/).length===r.deck[r.round].letters.length&&text.split(/\s+/).map(w=>w.match(/[a-z]/i)?.[0]?.toUpperCase()).join('')===r.deck[r.round].letters,'Use one word per letter, in order.');r.entries.push({id:crypto.randomUUID(),author:p.id,text});return}
check(b.action==='vote'&&r.phase==='vote','Voting has closed.');check((r.duelBallot&&b.choice==='pass'&&r.entries.some(e=>e.author!==p.id))||r.entries.some(e=>e.id===b.choice&&e.author!==p.id),'Choose another player’s phrase.');r.votes[p.id]??=b.choice}
function progress(r){
  if(r.phase==='write')return {completed:r.entries.length,total:r.authors.length};
  if(r.phase==='vote'){
    const eligible=voters(r);
    return {completed:eligible.filter(p=>r.votes[p.id]).length,total:eligible.length};
  }
  return null;
}
export function view(r,token){const p=r.players.find(x=>x.token===token);check(p,'Join the room first.');const reveal=['reveal','done'].includes(r.phase);return {spectator:!!p.spectator,draft:r.phase==='write'?p.draft:undefined,chat:(r.chat||[]).map(({id,name,text})=>({id,name,text})),myName:p.name,waiting:!!r.waiting,progress:progress(r),title:r.title||'Game room',listed:r.listed===true,duelBallot:!!r.duelBallot,options:r.options||AcroMatch.settings(),host:p===r.players[0],phase:r.phase,game:r.game,round:r.round,deadline:r.deadline,prompt:r.deck?.[r.round],players:r.players.map(x=>({name:x.name,score:x.score,away:!!x.away,spectator:!!x.spectator})),canWrite:r.authors?.includes(p.id),submitted:r.entries.some(e=>e.author===p.id),voted:!!r.votes[p.id],entries:r.phase==='vote'&&!p.spectator?r.entries.filter(e=>e.author!==p.id).map(({id,text})=>({id,text})):reveal?(r.resultRows??tally(r)):[],winners:r.winners,history:r.phase==='done'?r.history:[]}}
