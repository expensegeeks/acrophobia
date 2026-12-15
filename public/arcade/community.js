const communitySeat=localStorage.getItem('acro-seat');
const nickname=()=>document.querySelector('#net-name')?.value.trim()||localStorage.getItem('acro-name')||'';
async function community(action,values={}){
  const response=await fetch('/api/community',{method:'POST',headers:{'Content-Type':'application/json','x-room-seat':communitySeat},body:JSON.stringify({action,name:nickname(),...values}),signal:AbortSignal.timeout(9000)});
  const result=await response.json();
  if(!response.ok)throw Error(result.error);
  return result;
}
const senderKey=m=>'hide:'+ (m.sender||m.name);
function hiddenSender(m){return localStorage.getItem(senderKey(m))||sessionStorage.getItem(senderKey(m))}
function chatTools(m){
  const select=document.createElement('select');
  select.setAttribute('aria-label','Chat options for '+m.name);
  for(const label of ['Options','Mute','Block','Report'])select.add(new Option(label,label));
  select.onchange=async()=>{
    if(select.value==='Options')return;
    if(select.value==='Report'){
      if(confirm('Send this message and nickname to the moderator?')){
        try{await community('report',{text:(m.name+' · '+m.text).slice(0,280)});select.options[0].text='Reported'}
        catch(error){alert(error.message)}
      }
    }else{
      const storage=select.value==='Mute'?sessionStorage:localStorage;
      storage.setItem(senderKey(m),'1');
      select.closest('.chat-log').querySelectorAll('p').forEach(p=>{if(p.querySelector('strong')?.textContent===m.name)p.remove()});
    }
    select.selectedIndex=0;
  };
  return select;
}
let readingLobby=false;
async function lobbyMessages(text){
  const panel=document.querySelector('#global-chat');
  if(!panel?.open||document.hidden||(!text&&readingLobby))return;
  readingLobby=true;
  const status=panel.querySelector('small');
  try{
    const {messages}=await community(text?'chat':'lobby',{text});
    const log=panel.querySelector('.chat-log');
    if(text)panel.querySelector('input').value='';
    status.textContent=messages.length?'':'Start the conversation.';
    if(log.dataset.last===messages.at(-1)?.id)return;
    log.dataset.last=messages.at(-1)?.id||'';
    log.replaceChildren(...messages.filter(m=>!hiddenSender(m)).map(m=>{
      const p=document.createElement('p'),author=document.createElement('strong');
      author.textContent=m.name;p.append(author,m.text,chatTools(m));return p;
    }));
    log.scrollTop=log.scrollHeight;
  }catch(error){status.textContent=error.message}
  finally{readingLobby=false}
}
document.addEventListener('toggle',event=>{if(event.target.id==='global-chat')lobbyMessages()},true);
document.addEventListener('submit',event=>{
  if(event.target.id==='global-form'){event.preventDefault();lobbyMessages(document.querySelector('#global-text').value.trim())}
});
setInterval(lobbyMessages,4000);
function recordFinish(s){
  const player=s.players.find(p=>p.name===s.myName);
  if(!player||player.spectator)return;
  const stats=JSON.parse(localStorage.getItem('acro-stats')||'[]');
  const id=s.code+'-'+s.game+'-'+s.deadline;
  if(stats.some(row=>row.id===id))return;
  const winner=s.winners.includes(s.myName);
  stats.unshift({id,win:winner,votes:player.score,pack:s.options.pack,phrase:winner?s.entries.find(e=>e.name===s.myName)?.text:''});
  localStorage.setItem('acro-stats',JSON.stringify(stats.slice(0,500)));
}
const daily=document.querySelector('#daily'),dailyBody=document.querySelector('#daily-body'),dailyStatus=document.querySelector('#daily-status');
let period='day',pack='';
async function loadDaily(action='daily',extra={}){
  dailyStatus.textContent='Loading…';
  try{
    const data=await community(action,{period,pack,...extra});
    dailyStatus.textContent='';
    const mine=data.entries.find(e=>e.mine);
    const stats=JSON.parse(localStorage.getItem('acro-stats')||'[]');
    dailyBody.innerHTML='<div class="letters">'+[...data.letters].map(c=>'<b class="tile">'+c+'</b>').join('')+'</div>'+
      (mine?'<p>'+data.streak+' day streak</p><p>'+esc(mine.text)+'</p><button class="utility" id="share-daily">Share answer</button>':'<form id="daily-form"><label>Nickname<input class="field" name="nickname" required maxlength="18" value="'+esc(nickname())+'"></label><label>Your phrase<input class="field" name="phrase" required maxlength="160"></label><button class="start">Submit for today</button></form>')+
      '<h3>'+(data.voted?'Vote recorded':'Vote for the best phrase')+'</h3>'+
      (data.entries.filter(e=>!e.mine).map(e=>'<button class="option" data-ballot="'+esc(e.id)+'" '+(data.voted?'disabled':'')+'>'+esc(e.text)+'</button>').join('')||'<p>Waiting for other answers.</p>')+
      '<h3>Daily Acro leaders</h3><select aria-label="Ranking period" id="period"><option value="day">Today</option><option value="week">Last 7 days</option><option value="all">All time</option></select>'+
      (data.board.map(row=>'<p>'+esc(row.name)+' · '+row.votes+' votes</p>').join('')||'<p>No votes yet.</p>')+
      '<h3>Public match leaders</h3><select id="board-category" aria-label="Ranking category">'+['All categories','Mixed','Freestyle',...AcroMatch.packs].map(label=>'<option>'+esc(label)+'</option>').join('')+'</select>'+
      (data.leaders.map(row=>'<p>'+esc(row.name)+' · '+row.wins+' wins · '+row.points+' points</p>').join('')||'<p>No completed matches in this selection.</p>')+
      '<h3>My online matches on this device</h3><p>'+stats.length+' played · '+stats.filter(row=>row.win).length+' won · '+stats.reduce((sum,row)=>sum+row.votes,0)+' votes</p>'+
      stats.filter(row=>row.phrase).slice(0,5).map(row=>'<p>'+esc(row.pack)+' · '+esc(row.phrase)+'</p>').join('')+
      '<button id="unhide" class="utility">Reset chat blocks and mutes</button>';
    const categories=document.querySelector('#board-category');
    categories.value=pack||'All categories';
    categories.onchange=()=>{pack=categories.selectedIndex?categories.value:'';loadDaily()};
    const selector=document.querySelector('#period');
    selector.value=period;selector.onchange=()=>{period=selector.value;loadDaily()};
    document.querySelector('#unhide').onclick=()=>{for(const storage of [localStorage,sessionStorage])for(const k of Object.keys(storage))if(k.startsWith('hide:'))storage.removeItem(k);dailyStatus.textContent='Chat filters cleared.'};
    dailyBody.querySelectorAll('[data-ballot]').forEach(button=>button.onclick=()=>loadDaily('vote',{id:button.dataset.ballot}));
    if(mine)document.querySelector('#share-daily').onclick=()=>sharePhrase(data.letters,mine.text);
    else document.querySelector('#daily-form').onsubmit=e=>{
      e.preventDefault();const form=new FormData(e.target);
      loadDaily('answer',{name:form.get('nickname'),text:form.get('phrase'),day:data.day});
    };
  }catch(error){dailyStatus.textContent=error.message}
}
document.querySelector('#daily-open').onclick=()=>{daily.showModal();loadDaily()};
async function sharePhrase(letters,text){
  const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=800;
  const c=canvas.getContext('2d');
  c.fillStyle='#090f28';c.fillRect(0,0,1200,800);
  c.drawImage(document.querySelector('#logo'),300,64,600,106);
  c.textAlign='center';c.fillStyle='#ffdc59';c.font='bold 80px monospace';c.fillText(letters,600,292);
  c.font='bold 42px sans-serif';c.fillStyle='white';
  const lines=text.match(/.{1,37}(?:\s|$)|.{1,37}/gu)||[];
  lines.forEach((line,i)=>c.fillText(line,600,380+i*55,1080));
  c.fillStyle='#56f5d2';c.font='30px monospace';c.fillText(location.host,600,750);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve));
  const file=new File([blob],'Acrophobia.png',{type:'image/png'});
  if(navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file]})}catch{}return}
  const link=document.createElement('a');link.download=file.name;link.href=URL.createObjectURL(blob);link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
