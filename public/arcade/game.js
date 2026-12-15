const bank=[
['CAT','Cats Audit Taxes','Cranky Accountants Tango','Clowns Avoid Therapy'],
['BAD','Bananas Are Dangerous','Bears Answer Doors','Babies Audit Dads'],
['DOG','Ducks Own Gold','Dentists Order Glitter','Disco Owls Gossip'],
['MUG','Martians Use Glitter','Mice Understand Geometry','Moms Underestimate Geese'],
['PLOT','Penguins Love Office Trivia','Please Leave Our Toaster','Pandas Lecture On Taxes'],
['SNAP','Snails Need A Passport','Sorry Nobody Ate Pizza','Sharks Never Ask Permission'],
['FROG','Ferrets Run On Gossip','Friends Rent Ornamental Geese','Fancy Rabbits Own Golfclubs'],
['MINT','Monkeys Invent New Taxes','My Iguana Needs Therapy','Moms Investigate Noisy Toasters'],
['BRAT','Bears Reject Avocado Toast','Brenda Races Angry Turtles','Birds Read Ancient Texts'],
['TACO','Turtles Avoid Career Opportunities','Tiny Aliens Collect Onions','Tacos Are Currency Overseas'],
['JAM','Jellyfish Avoid Meetings','Judges Adopt Mosquitoes','Jaguars Audit Museums'],
['WIT','Wizards Invent Trousers','Walruses Inspect Traffic','Waffles Inspire Trust']];
const screen=document.querySelector('#screen'),room=document.querySelector('#room'),round=document.querySelector('#round'),rules=document.querySelector('#rules');
let themed=true, highlights=[], party=false,names=['Player 1','Player 2','Player 3','Player 4'],count=3,players=[],scores=[],last=[],deck=[],n=0,authors=[],entries=[],votes=[],ballot=[],phase='',cursor=0,timer,deadline=0,finalists=[],sound=false,ctx;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const mix=a=>{let b=[...a];for(let i=b.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]]}return b};
const start=(label,act)=>'<button class="start" data-act="'+act+'">'+label+'</button>';
const heading=(title,meta='')=>'<div class="heading"><h2>'+title+'</h2><span class="tiny">'+meta+'</span></div>';
document.querySelector('#help').onclick=()=>rules.showModal();
document.querySelector('#mobile-rules').onclick=()=>rules.showModal();
const menuArrow='<svg class="arrow" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M2 10h15m-6-6 6 6-6 6"/></svg>';
const exitLocal=document.querySelector('#exit-local');
exitLocal.onclick=()=>{
  if(confirm('End this match and return to the arcade? Scores will be lost.')){
    lobby();
    document.querySelector('#net-mode').focus();
  }
};
function lobby(initial=false){
  if(!initial) globalThis.arcDesk?.end("leave");
  exitLocal.hidden=true;
  clearInterval(timer);
  phase='lobby';
  party=false;
  room.textContent='GAME LOBBY';
  round.textContent='';
  if(initial&&screen.querySelector(".menu")&&!savedOptions)return;
  screen.innerHTML=`<div class="menu">
    <a href="/lobby/" id="net-mode" class="online">
      <span class="copy">
        <strong>Online multiplayer</strong>
        <small>Create or join a room for 2 to 8 players</small>
        <span class="enter">Enter lobby ${menuArrow}</span>
      </span>
      ${arena()}
    </a>
    <div class="local">
      <button data-act="solo">
        ${arcadeBot('ice')}
        <span><strong>Solo arcade</strong><small>Play against 3 bots</small></span>
        ${menuArrow}
      </button>
      <button data-act="pass">
        ${arcadeBot('berry','happy')}
        <span><strong>Pass &amp; play</strong><small>3 or 4 on one device</small></span>
        ${menuArrow}
      </button>
    </div>
    ${matchPanel()}
  </div>`;
}
function passSetup(){
  party=true;
  room.textContent='PASS & PLAY';
  screen.innerHTML=heading('Who’s playing?')+
    '<div class="config"><label>Players <select id="count"><option>3</option><option>4</option></select></label><div>'+
    names.slice(0,count).map((v,i)=>'<input class="field" maxlength="18" data-name="'+i+'" aria-label="Player '+(i+1)+' name" value="'+esc(v)+'">').join('')+
    '</div></div>'+matchPanel()+start('Start pass & play','start')+'<button class="minor" data-act="lobby">Back to arcade</button>';
  document.querySelector('#count').value=count;
}
screen.onchange=e=>{if(e.target.id==='count'){count=Number(e.target.value);passSetup();document.querySelector('#count').focus()}};screen.oninput=e=>{if(e.target.dataset.name!==undefined)e.target.setCustomValidity('');if(e.target.dataset.name!==undefined)names[+e.target.dataset.name]=e.target.value};
function begin(){
  const localNames=names.slice(0,count).map((v,i)=>AcroMatch.playerName(v)||'Player '+(i+1));
  if(party){
    const seen=new Set();
    for(const [i,name] of localNames.entries()){
      const key=AcroMatch.nameKey(name);
      const error=!AcroMatch.cleanName(name)?'Choose a player name without profanity.':seen.has(key)?'Choose a different name for each player.':'';
      const input=screen.querySelector('[data-name="'+i+'"]');
      if(error){input.setCustomValidity(error);input.reportValidity();input.focus();return}
      input?.setCustomValidity('');
      seen.add(key);
    }
  }
  globalThis.arcDesk?.start(party?'local':'solo',matchOptions.pack);
  exitLocal.hidden=false;
  players=party?localNames:['You','Pixel Pete','Neon Nell','Byte Bandit'];scores=players.map(()=>0);last=[...scores];highlights=[];deck=makeDeck();n=0;newRound()}
function newRound(){authors=n===deck.length-1?finalists:players.map((_,i)=>i);entries=[];votes=players.map(()=>0);cursor=0;round.textContent=n===deck.length-1?'FACE-OFF':'ROUND '+(n+1)+' / '+(deck.length-1);if(!party){let responses=mix(deck[n].answers);authors.filter(i=>i!==0).forEach((id,i)=>entries.push({id,text:responses[i]}));if(!authors.includes(0)){prepareVotes();return}}turn('write')}
function turn(kind){phase='handoff';room.textContent=kind==='write'?'COMPOSITION':'VOTING';if(!party){kind==='write'?write():vote();return}let id=kind==='write'?authors[cursor]:cursor;screen.innerHTML=heading('Pass to '+esc(players[id]))+'<p class="muted">Your turn to '+(kind==='write'?'write a phrase.':'cast a private vote.')+'</p>'+start('I’m ready',kind)}
function topic(){return deck[n].theme?'<div class="topic"><span>Category</span> '+esc(deck[n].theme)+'</div>':''}
function tiles(){return '<div class="letters">'+[...deck[n].letters].map(c=>'<span class="tile">'+c+'</span>').join('')+'</div>'}
function write(){arcadeSound.play('write');phase='write';room.textContent='WRITING';screen.innerHTML=heading('Write your phrase','<span id="clock">'+matchOptions.seconds+'s</span>')+topic()+tiles()+'<label for="phrase">Start each word with the matching letter.</label><form id="entry"><input class="field" autocomplete="off" maxlength="160" id="phrase" placeholder="Your phrase…" autofocus><div class="note" role="status" id="hint"></div><button class="start">Lock in phrase</button></form>';deadline=Date.now()+matchOptions.seconds*1000;clearInterval(timer);timer=setInterval(()=>{let left=Math.ceil((deadline-Date.now())/1000);arcadeSound.countdown(deadline,left);if(left<=0)submit(true);else showTime(document.querySelector('#clock'),left)},200);document.querySelector('#entry').onsubmit=e=>{e.preventDefault();submit(false)}}
function submit(timeout){if(phase!=='write')return;let value=document.querySelector('#phrase').value.trim(),words=value.split(/\s+/),ok=words.map(w=>w.match(/[a-z]/i)?.[0]?.toUpperCase()||'').join('')===deck[n].letters&&words.length===deck[n].letters.length;if(!ok&&!timeout){document.querySelector('#hint').textContent='Use '+deck[n].letters.length+' words, starting with '+[...deck[n].letters].join(', ')+'.';return}clearInterval(timer);if(ok)entries.push({id:party?authors[cursor]:0,text:value});cursor++;if(party&&cursor<authors.length)turn('write');else prepareVotes()}
function prepareVotes(){ballot=mix(entries);cursor=0;if(!entries.length){results();return}turn('vote')}
function vote(){arcadeSound.play('vote');phase='vote';room.textContent='ANONYMOUS BALLOT';let choices=ballot.filter(e=>e.id!==cursor);screen.innerHTML=heading(choices.length?'Vote for the best phrase':'No other entries')+topic()+tiles()+choices.map(e=>'<button class="option" data-vote="'+e.id+'">'+esc(e.text)+'</button>').join('')+(choices.length?'':start('Continue','abstain'))}
function cast(id){if(id!==null)votes[id]++;if(party&&++cursor<players.length){turn('vote');return}if(!party){for(let i=1;i<players.length;i++){const candidates=mix(entries.filter(e=>e.id!==i));
const uniqueWords=e=>new Set(e.text.toLowerCase().split(/\s+/)).size;
const choice=candidates.sort((a,b)=>uniqueWords(b)-uniqueWords(a))[0];if(choice)votes[choice.id]++}}results()}
function recap(){
  return '<details class="recap"><summary>Match highlights</summary>'+highlights.map((h,index)=>'<section><span class="tiny">'+(index===deck.length-1?'FACE-OFF':'ROUND '+(index+1))+' · '+h.prompt.letters+'</span><h3>'+esc(h.prompt.theme||'Freestyle')+'</h3>'+ (h.winners.length?h.winners.map(e=>'<p>“'+esc(e.text)+'” <small>'+esc(players[e.id])+' · '+h.best+' vote'+(h.best===1?'':'s')+'</small></p>').join(''):'<p>No winning phrase this round.</p>')+'</section>').join('')+'</details>'
}
function results(){
  const final=n===deck.length-1;
  if(final) globalThis.arcDesk?.end('finish');
  phase='results';
  exitLocal.hidden=final;
  const best=Math.max(0,...votes);
  const leaders=entries.filter(e=>best>0&&votes[e.id]===best);
  const winners=leaders.map(entry=>players[entry.id]);
  arcadeSound.play(final&&winners.length?'win':'reveal');
  if(winners.length)nightCity.celebrate(final);
  highlights.push({prompt:deck[n],best,winners:best?leaders:[]});
  scores=scores.map((value,i)=>value+votes[i]);
  const qualifying=n===deck.length-2;
  if(qualifying){
    finalists=players.map((_,i)=>i).sort((a,b)=>scores[b]-scores[a]||votes[b]-votes[a]||a-b).slice(0,2);
  }
  room.textContent=final?'GAME OVER':'RESULTS';
  const phrases=entries.map(e=>({text:e.text,name:players[e.id],votes:votes[e.id]}));
  const roster=players.map((name,i)=>({name,score:scores[i]}));
  const next=qualifying?'<p class="muted">Up next in the face-off <b>'+finalists.map(i=>esc(players[i])).join(' &amp; ')+'</b></p>':'';
  screen.innerHTML=heading(final?finalTitle(winners):'Round results')+
    resultRows(phrases)+next+scoreTable(roster,final)+(final?recap():'')+
    start(final?'Rematch':qualifying?'Start face-off':'Next round',final?'start':'next')+
    (final?'<button class="minor" data-act="lobby">Back to arcade</button>':'');
}
screen.onclick=e=>{let b=e.target.closest('button');if(!b)return;if(phase==='vote'&&b.dataset.vote!==undefined){cast(+b.dataset.vote);return}switch(b.dataset.act){case'solo':party=false;begin();break;case'pass':passSetup();break;case'start':begin();break;case'write':write();break;case'vote':vote();break;case'abstain':cast(null);break;case'next':n++;newRound();break;case'lobby':lobby();break}};if(!document.querySelector('#net-name'))lobby(true);
