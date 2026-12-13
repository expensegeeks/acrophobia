(() => {
  const box=document.querySelector('#screen');
  const url=new URL(location.href);
  let code=(url.searchParams.get('room')||'').toUpperCase();
  const token=localStorage.getItem('acro-seat')||sessionStorage.getItem('acro-seat')||crypto.randomUUID();
  localStorage.setItem('acro-seat',token);
  let active=false,busy=false,state=null,last='',poll,clock,epoch=0;
  const safe=esc;
  function btn(label,action,cls='start'){return '<button class="'+cls+'" data-net="'+action+'">'+label+'</button>'}
  function message(text,alert=true){
    const el=document.querySelector('#net-msg');
    if(el){el.toggleAttribute('data-alert',alert);el.textContent=text}
  }
  let directoryTimer,pageStart='',nextPage=null,listVersion=0;
  const browser=localStorage.getItem('acro-browser')||crypto.randomUUID();
  localStorage.setItem('acro-browser',browser);
  async function updatePresence(){
    if(!active||document.hidden)return;
    const target=document.querySelector('#online-presence');
    try{
      const response=await fetch('/api/presence',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({browser,playing:!!state,name:localStorage.getItem('acro-name')||''})});
      if(!response.ok)throw Error();
      const data=await response.json();
      if(target?.isConnected)target.removeAttribute('data-unavailable');
      if(target?.isConnected)target.textContent=data.lobby+' in lobby · '+data.playing+' in rooms'+(data.names.length?' · '+data.names.join(', '):'');
    }catch{if(target?.isConnected){target.setAttribute('data-unavailable','');target.textContent='Online count unavailable'}}
  }
  setInterval(updatePresence,15000);
  document.addEventListener('visibilitychange',updatePresence);
  async function refreshRooms(){
    const target=document.querySelector('#room-list');
    if(!target)return;
    const version=++listVersion;
    try{
      const response=await fetch('/api/room?after='+encodeURIComponent(pageStart),{cache:'no-store'});
      if(!response.ok)throw Error();
      const data=await response.json();
      if(!target.isConnected||version!==listVersion)return;
      nextPage=data.next;
      const rows=data.rooms.map(r=>'<div class="public-room"><div><strong>'+safe(r.title)+'</strong><small>'+safe(r.category||'Mixed')+' · '+(r.phase==='lobby'?'Waiting':'Playing')+' · '+r.seats+'/8 players</small></div><button class="utility" data-net="join" data-room="'+safe(r.code)+'" aria-label="Join '+safe(r.title)+'">Join</button></div>').join('');
      const markup=(rows||'<p class="muted">No open rooms here yet. Start one and invite a friend.</p>')+(pageStart?btn('First page','first','minor'):'')+(nextPage?btn('More rooms','more','minor'):'');
      if(target.dataset.content!==markup){target.innerHTML=markup;target.dataset.content=markup}
    }catch{if(target.isConnected&&version===listVersion)target.textContent='Could not load rooms. Retrying…';delete target.dataset.content}
  }
  function renderSetup(){
    ++epoch;clearInterval(poll);clearInterval(clock);clearInterval(directoryTimer);active=true;state=null;last='';pageStart='';nextPage=null;room.textContent='ONLINE MULTIPLAYER';round.textContent='2 TO 8 PLAYERS';
    const joinCode='<div class="join-row"><label for="net-code">Room code<input autocomplete="off" maxlength="6" id="net-code" class="field" value="'+safe(code)+'"></label>'+btn('Join by code','join','join-button')+'</div>';
    box.innerHTML=heading(code?'Join room '+safe(code):'Multiplayer lobby')+'<div class="presence"><p id="online-presence">Checking who’s online…</p>'+btn('Invite to lobby','invite-lobby','utility')+'</div><label for="net-name">Your player name</label><input id="net-name" class="field" autocomplete="nickname" maxlength="18" value="'+safe(localStorage.getItem('acro-name')||'')+'"><p id="net-msg" role="status">Pick a nickname to play. This browser remembers your seat.</p>'+(code?joinCode:'')+'<h3>Open rooms</h3><div id="room-list">Loading rooms…</div><details class="match-settings"><summary>Create a room</summary><label class="room-title">Room name<input id="room-title" class="field" maxlength="36" placeholder="Friday night arcade"></label><label><input type="checkbox" id="room-listed" checked> Show in the public lobby</label>'+matchPanel()+btn('Create room','create')+'</details>'+(!code?joinCode:'')+btn('Back to arcade','exit','minor');
    updatePresence();refreshRooms();directoryTimer=setInterval(refreshRooms,3500);
  }
  function enter(s){
    if(!state||s.phase!==state.phase||s.round!==state.round||s.game!==state.game){
      const cue={write:'write',vote:'vote',reveal:'reveal',done:'win'}[s.phase];if(cue)arcadeSound.play(cue);
    }else if((s.submitted&&!state.submitted)||(s.voted&&!state.voted))arcadeSound.play('lock');
    const sameRound=state?.round===s.round&&state?.game===s.game;clearInterval(directoryTimer);state=s;code=s.code;if(sessionStorage.getItem('acro-room')!==code||url.searchParams.get('room')!==code){
      url.search='?room='+code;
      history.replaceState({},'',url);
      sessionStorage.setItem('acro-room',code);
    }
    const {progress,...screenState}=s;
    const stamp=JSON.stringify(screenState);
    const progressLabel=progress?(s.phase==='write'?'Phrases':'Ballots')+' received · '+progress.completed+' of '+progress.total:'';
    if(stamp===last){
      const counter=document.querySelector('#round-progress');
      if(counter&&counter.textContent!==progressLabel)counter.textContent=progressLabel;
      return;
    }
    last=stamp;room.textContent='ROOM '+code;
    round.textContent=s.phase==='lobby'?'ONLINE':s.round===s.options.rounds?'FACE-OFF':'ROUND '+(s.round+1)+' / '+s.options.rounds;
    const timer='<span id="net-clock"></span>',topic=s.prompt?'<div class="topic"><span>Category</span>'+safe(s.prompt.theme||'Freestyle')+'</div><div class="letters">'+[...s.prompt.letters].map(l=>'<b class="tile">'+l+'</b>').join('')+'</div>':'';
    const roster=s.players.map((p,i)=>'<div class="standing"><strong>'+safe(p.name)+'</strong><span class="score">'+(i===0?'Host':'')+'</span></div>').join('');
    let html='';
    if(s.phase==='lobby')html=heading(safe(s.title),s.players.length+' / 8')+'<div class="invite"><b>'+code+'</b>'+btn(navigator.share?'Invite friends':'Copy invite link','copy','utility')+'</div><p class="muted">'+safe(optionsText(s.options))+'</p>'+roster+(s.host?(s.players.length>=2?btn('Start match','start'):'<p class="muted">Invite one friend to start. Others can join as you play.</p>'):'<p class="muted">Waiting for the host to start.</p>');
    if(s.phase==='write')html=heading(s.canWrite?'Write your phrase':'Watch the face-off',timer)+topic+(s.submitted?'<p>Phrase locked in. Waiting for the other writers.</p>':s.canWrite?'<form id="net-form"><label for="net-text">Start one word with each letter.</label><input id="net-text" class="field" maxlength="160" autocomplete="off" required><button class="start">Lock in phrase</button></form>':'<p>You’ll vote when the finalists finish writing.</p>');
    if(s.phase==='vote')html=heading(s.voted?'Vote recorded':s.duelBallot?'Does it earn a point?':'Vote for the best phrase',timer)+topic+(s.voted?'<p>Results appear when voting closes.</p>':s.entries.length?s.entries.map(e=>'<button class="option" data-choice="'+safe(e.id)+'">'+safe(e.text)+'</button>').join('')+(s.duelBallot?'<button class="minor" data-choice="pass">Pass without awarding a point</button>':''):'<p>Waiting for the other votes.</p>');
    if(s.phase==='reveal'||s.phase==='done'){
      const final=s.phase==='done';
      html=heading(final?finalTitle(s.winners):'Round results',final?'':timer)+
        resultRows(s.entries)+scoreTable(s.players);
      if(final){
        html+='<details class="recap"><summary>Match highlights</summary>'+s.history.map(h=>
          '<p><b>'+safe(h.prompt.letters)+'</b> · '+(h.phrases.map(safe).join(' / ')||'No votes this round')+'</p>'
        ).join('')+'</details>';
        html+=s.host?btn('Rematch','start'):'<p>Waiting for the host to start a rematch.</p>';
      }else{
        html+='<p class="muted">'+(s.round===s.options.rounds-1?'The face-off':'The next round')+' starts automatically.</p>';
      }
    }
    if(progress)html+='<div id="round-progress" role="status">'+progressLabel+'</div>';
    const editor=document.querySelector('#net-text');
    const draft=editor?.value;
    const caret=editor&&editor===document.activeElement?[editor.selectionStart,editor.selectionEnd]:null;
    box.innerHTML=html+(s.phase!=='lobby'&&s.players.length<8?btn(navigator.share?'Invite friends':'Copy invite link','copy','utility'):'')+'<div id="net-msg" class="note" role="status"></div>'+btn('Leave room','leave','utility');
    const nextEditor=document.querySelector('#net-text');
    if(sameRound&&editor&&nextEditor){
      nextEditor.value=draft;
      if(draft)nextEditor.dispatchEvent(new Event('input',{bubbles:true}));
      if(caret){nextEditor.focus({preventScroll:true});nextEditor.setSelectionRange(...caret)}
    }
    tick();
  }
  function tick(){const el=document.querySelector('#net-clock');if(el&&state){const left=Math.max(0,Math.ceil((state.deadline-Date.now())/1000));showTime(el,left);if((state.phase==='write'&&state.canWrite&&!state.submitted)||(state.phase==='vote'&&!state.voted))arcadeSound.countdown(state.deadline,left)}}
  async function request(action,extra={}){
    const requestedEpoch=epoch;
    if(busy){if(action!=='state')setTimeout(()=>{if(active&&epoch===requestedEpoch&&state?.round===extra.round&&state?.game===extra.game)request(action,extra)},120);return}
    const generation=epoch;busy=true;
    try{
      const r=await fetch('/api/room',{method:'POST',headers:{'Content-Type':'application/json','x-room-seat':token},body:JSON.stringify({action,code,...extra})});
      const data=await r.json();if(!active||generation!==epoch)return;
      if(!r.ok){if((r.status===404||r.status===410)&&(state||action==='state')){code='';sessionStorage.removeItem('acro-room');history.replaceState({},'',location.pathname);renderSetup()}message(data.error||'Try again.');return}
      const first=!state;enter(data);if(first){updatePresence();poll=setInterval(()=>request('state'),1250);clock=setInterval(tick,250)}
    }catch{if(active)message('Connection interrupted. Check your connection and try again.')}finally{busy=false}
  }
  document.addEventListener('click',async e=>{
    if(e.target.closest('#net-mode')){renderSetup();return}
    if(!active)return;const b=e.target.closest('button');if(!b)return;
    const a=b.dataset.net;
    if(a==='invite-lobby'){
      const link=new URL(location.href);link.search='?multiplayer=1';
      try{
        if(navigator.share)await navigator.share({title:'Acrophobia',text:'Join my game. Write a phrase and vote for the best one.',url:link.href});
        else{await navigator.clipboard.writeText(link.href);message('Lobby invite copied.',false)}
      }catch(error){if(error.name!=='AbortError')message(link.href,false)}
      return;
    }
    if(a==='first'||a==='more'){pageStart=a==='first'?'':nextPage||'';refreshRooms();return}
    if(a==='leave'){
      if(b.disabled)return;
      b.disabled=true;++epoch;clearInterval(poll);
      try{
        const response=await fetch('/api/room',{method:'POST',headers:{'Content-Type':'application/json','x-room-seat':token},body:JSON.stringify({action:'leave',code})});
        if(response.status!==404&&!(response.ok&&(await response.json()).left))throw Error();
      }catch{
        b.disabled=false;message('Could not leave the room. Try again.');poll=setInterval(()=>request('state'),1250);return;
      }
      code='';sessionStorage.removeItem('acro-room');history.replaceState({},'',location.pathname);renderSetup();return}
    if(a==='exit'){clearInterval(directoryTimer);active=false;++epoch;clearInterval(clock);clearInterval(poll);state=null;code='';sessionStorage.removeItem('acro-room');history.replaceState({},'',location.pathname);lobby();return}
    if(a==='copy'){
      const invite=new URL(location.href);
      invite.search='?room='+code;
      try{
        if(navigator.share)await navigator.share({title:'Acrophobia',text:'Join my room and vote for the best phrase.',url:invite.href});
        else{await navigator.clipboard.writeText(invite.href);message('Invite link copied.',false)}
      }catch(error){if(error.name!=='AbortError')message(invite.href,false)}
      return;
    }
    if(a==='join'||a==='create'){if(busy)return;const name=document.querySelector('#net-name').value.trim();if(!name){message('Enter your player name to continue.');document.querySelector('#net-name').focus();return}localStorage.setItem('acro-name',name);code=b.dataset.room||document.querySelector('#net-code').value.trim().toUpperCase();request(a,{name,options:matchOptions,title:document.querySelector('#room-title').value,listed:document.querySelector('#room-listed').checked});return}
    if(state&&(a==='start'||b.dataset.choice))request(a==='start'?'start':'vote',{round:state.round,game:state.game,choice:b.dataset.choice});
  });
  document.addEventListener('submit',e=>{if(e.target.id==='net-form'){e.preventDefault();request('entry',{round:state.round,game:state.game,text:document.querySelector('#net-text').value})}});
  if(url.searchParams.has('multiplayer')||code||sessionStorage.getItem('acro-room')){code=code||sessionStorage.getItem('acro-room')||'';renderSetup();if(sessionStorage.getItem('acro-room')===code)request('state')}
})();
