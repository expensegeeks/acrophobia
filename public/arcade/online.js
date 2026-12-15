(() => {
  const box=document.querySelector('#screen');
  const url=new URL(location.href);
  const inviteCode=(url.searchParams.get('room')||'').trim().toUpperCase();
  let code=/^[A-Z2-9]{6}$/.test(inviteCode)?inviteCode:'';
  const token=localStorage.getItem('acro-seat')||sessionStorage.getItem('acro-seat')||crypto.randomUUID();
  localStorage.setItem('acro-seat',token);
  let serverOffset=0,offline=false;
  let active=false,busy=false,state=null,last='',poll,clock,epoch=0;
  const safe=esc;
  const shareIcon='M12 15V3m-5 5 5-5 5 5M4 12v9h16v-9';
  const symbols={
    'invite-lobby':shareIcon,copy:shareIcon,
    create:'M12 4v16M4 12h16',start:'M6 4v16l13-8z',
    leave:'M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5',
    exit:'M20 12H4m7-7-7 7 7 7'
  };
  function btn(label,action,cls='start'){
    const icon=symbols[action]?'<svg class="action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+symbols[action]+'"/></svg>':'';
    return '<button class="'+cls+'" data-net="'+action+'">'+icon+label+'</button>'
  }
  function message(text,alert=true){
    const el=document.querySelector('#net-msg');
    if(el){el.toggleAttribute('data-alert',alert);el.textContent=text}
  }
  let directoryTimer,pageStart='',nextPage=null,listVersion=0,listing=null;
  const browser=localStorage.getItem('acro-browser')||crypto.randomUUID();
  localStorage.setItem('acro-browser',browser);
  async function updatePresence(){
    if(!active||document.hidden)return;
    const target=document.querySelector('#online-presence');
    try{
      const response=await fetch('/api/presence',{signal:AbortSignal.timeout(12000),method:'POST',headers:{'Content-Type':'application/json','x-room-seat':token},body:JSON.stringify({browser,playing:!!state,name:localStorage.getItem('acro-name')||''})});
      if(!response.ok)throw Error();
      const data=await response.json();
      if(target?.isConnected)target.removeAttribute('data-unavailable');
      if(target?.isConnected)target.textContent=data.lobby+' in lobby · '+data.playing+' in rooms'+(data.names.length?' · '+data.names.join(', '):'');
    }catch{if(target?.isConnected){target.setAttribute('data-unavailable','');target.textContent='Online count unavailable'}}
  }
  setInterval(updatePresence,15000);
  document.addEventListener('visibilitychange',updatePresence);
  async function menuCount(){
    const label=document.querySelector('#net-mode small');
    if(!label||document.hidden||label.dataset.loading)return;
    label.dataset.loading='1';
    try{
      const response=await fetch('/api/room?count=1',{cache:'no-store',signal:AbortSignal.timeout(9000)});
      if(!response.ok)throw Error();
      const {count}=await response.json();
      label.textContent=count?count+' waiting to play · 2 to 8 players':'Create or join a room for 2 to 8 players';
    }catch{label.textContent='Create or join a room for 2 to 8 players'}
    finally{delete label.dataset.loading}
  }
  setInterval(menuCount,10000);
  menuCount();
  function showWaiting(names){
    const el=document.querySelector('#waiting-names');
    if(!el)return;
    const key=JSON.stringify(names);
    if(el.dataset.key===key)return;
    if(el.dataset.key!==undefined)updatePresence();
    el.dataset.key=key;
    document.querySelector('#waiting-number').textContent=names.length+' / 8';
    el.innerHTML=names.length?names.map((n,i)=>'<span>'+arcadeBot(['sunny','ice','berry','lagoon'][i%4])+safe(n)+'</span>').join(''):'Be the first to join. Your nickname will appear here.';
    const button=document.querySelector('[data-net="wait"]');
    button.disabled=names.length===8;
    button.textContent=button.disabled?'Waiting room full':'Join waiting room';
  }
  async function refreshRooms(){
    const target=document.querySelector('#room-list');
    if(!target||listing?.target===target&&listing.page===pageStart)return;
    const version=++listVersion;
    listing={target,page:pageStart};
    try{
      const response=await fetch('/api/room?after='+encodeURIComponent(pageStart),{cache:'no-store',signal:AbortSignal.timeout(12000)});
      if(!response.ok)throw Error();
      const data=await response.json();
      if(!target.isConnected||version!==listVersion)return;
      showWaiting(data.waiting||[]);
      nextPage=data.next;
      const rows=data.rooms.map(r=>'<div class="public-room"><div><strong>'+safe(r.title)+'</strong><small>'+safe(r.category||'Mixed')+' · '+(r.phase==='lobby'?'Waiting':'Playing')+' · '+r.seats+'/8 players</small></div><button class="utility" data-net="join" data-room="'+safe(r.code)+'" aria-label="Join '+safe(r.title)+'">Join</button></div>').join('');
      const markup=(rows||'<p class="muted">No other rooms open. Create one below.</p>')+(pageStart?btn('First page','first','minor'):'')+(nextPage?btn('More rooms','more','minor'):'');
      if(target.dataset.content!==markup){target.innerHTML=markup;target.dataset.content=markup}
    }catch{
      if(target.isConnected&&version===listVersion){
        const list=document.querySelector('#waiting-names');
        if(list){
          delete list.dataset.key;
          list.textContent='Checking who’s waiting…';
          document.querySelector('#waiting-number').textContent='';
          document.querySelector('[data-net="wait"]').disabled=true;
        }
        target.textContent='Could not load rooms. Retrying…';
        delete target.dataset.content;
      }
    }finally{if(version===listVersion)listing=null}
  }
  let chatPanel;
  const themes={CLASSS:'Classic',FREEPL:'Freestyle',NNTYES:'90s Nostalgia',SPORTS:'Sports',MOVIES:'Entertainment',ADULTS:'Adults Only',FINBNK:'Fintech & Banking'};
  const permanent='<details class="match-settings"><summary>Themed rooms</summary>'+Object.entries(themes).map(([id,name])=>'<div class="public-room">'+name+'<button class="utility" data-net="join" data-room="'+id+'" aria-label="Join '+name+'">Join</button></div>').join('')+'</details>';
  const globalChat='<details id="global-chat" class="room-chat"><summary>Lobby chat</summary><div class="chat-log" role="log" aria-label="Lobby messages"></div><form id="global-form"><label for="global-text">Message everyone in the lobby</label><div class="chat-compose"><input class="field" id="global-text" maxlength="280" required><button class="utility">Send</button></div><small role="status"></small></form></details>';
  let draftTimer,lastPoll=0;
  document.addEventListener('input',event=>{
    if(event.target.id!=='net-text'||!state)return;
    clearTimeout(draftTimer);
    const field=event.target;
    const {round,game}=state;
    draftTimer=setTimeout(()=>{
      if(field.isConnected && state?.phase==='write')request('draft',{round,game,text:field.value});
    },300);
  });
  document.addEventListener('visibilitychange',()=>{
    if(state&&!document.hidden)request('state');
  });
  function syncChat(messages){
    if(!chatPanel){
      chatPanel=document.createElement('details');
      chatPanel.className='room-chat';
      chatPanel.innerHTML='<summary>Room chat <span class="chat-count"></span></summary><div class="chat-log" role="log" aria-label="Room messages"></div><form><label for="chat-text">Message your room</label><div class="chat-compose"><input class="field" id="chat-text" maxlength="280" required autocomplete="off" enterkeyhint="send"><button class="utility">Send</button></div><small role="status"></small></form>';
      box.after(chatPanel);
      chatPanel.querySelector('form').addEventListener('submit',sendChat);
    }
    const log=chatPanel.querySelector('.chat-log');
    const version=JSON.stringify(messages);
    if(!chatPanel.dataset.bound){
      chatPanel.dataset.bound='1';
      chatPanel.addEventListener('toggle',()=>{if(chatPanel.open){chatPanel.querySelector('.chat-count').textContent='';log.scrollTop=log.scrollHeight}});
    }
    if(log.dataset.version===version)return;
    const follow=log.scrollHeight-log.clientHeight-log.scrollTop<8;
    log.dataset.version=version;
    log.replaceChildren(...messages.filter(m=>!hiddenSender(m)).map(message=>{
      const line=document.createElement('p');
      const name=document.createElement('strong');
      name.textContent=message.name;
      line.append(name,document.createTextNode(message.text),chatTools(message));
      return line;
    }));
    chatPanel.querySelector('.chat-count').textContent=!chatPanel.open&&messages.length?'New':'';
    if(follow)log.scrollTop=log.scrollHeight;
  }
  async function sendChat(event){
    event.preventDefault();
    const form=event.currentTarget,input=form.querySelector('input'),button=form.querySelector('button'),status=form.querySelector('small');
    const text=input.value.trim();
    if(!text||button.disabled||!state)return;
    const id=form.dataset.draft===text?form.dataset.messageId:crypto.randomUUID();
    form.dataset.draft=text;
    form.dataset.messageId=id;
    button.disabled=true;
    status.textContent='Sending…';
    try{
      const response=await fetch('/api/room',{method:'POST',headers:{'Content-Type':'application/json','x-room-seat':token},body:JSON.stringify({action:'chat',code,text,messageId:id}),signal:AbortSignal.timeout(12000)});
      const result=await response.json();
      if(!response.ok)throw Error(result.error||'Please try again.');
      if(input.value.trim()===text)input.value='';
      delete form.dataset.draft;
      status.textContent='Sent';
    }catch(error){
      status.textContent=error.message||'Could not send. Try again.';
    }finally{button.disabled=false}
  }
  function renderSetup(){
    if(chatPanel){chatPanel.remove();chatPanel=null}
    globalThis.arcDesk?.reset();
    ++epoch;offline=false;clearInterval(poll);clearInterval(clock);clearInterval(directoryTimer);active=true;state=null;last='';pageStart='';nextPage=null;room.textContent='ONLINE MULTIPLAYER';round.textContent='2 TO 8 PLAYERS';
    const joinCode='<div class="join-row"><label for="net-code">Room code<input autocomplete="off" maxlength="6" id="net-code" class="field" value="'+safe(code)+'"></label>'+btn('Join by code','join','join-button')+'</div>';
    const waiting='<section class="waiting-card"><div><h3>Waiting room</h3><strong id="waiting-number"></strong></div><div id="waiting-names" aria-live="polite">Checking who’s waiting…</div><p>Public · Mixed categories · Start with 2 to 8 players</p><button class="start" data-net="wait" disabled>Join waiting room</button></section>';
    box.innerHTML=heading(code?'Join room '+safe(code):'Multiplayer lobby')+'<div class="presence"><p id="online-presence">Checking who’s online…</p>'+btn('Invite to lobby','invite-lobby','utility')+'</div><label for="net-name">Your player name</label><input id="net-name" class="field" autocomplete="nickname" maxlength="18" value="'+safe(localStorage.getItem('acro-name')||'')+'"><p id="net-msg" role="status">Pick a nickname to play. This browser remembers your seat.</p>'+(code?joinCode:'')+waiting+globalChat+permanent+'<h3>Open rooms</h3><div id="room-list">Loading rooms…</div><details class="match-settings"><summary>Create a room</summary><label class="room-title">Room name<input id="room-title" class="field" maxlength="36" placeholder="Friday night arcade"></label><label><input type="checkbox" id="room-listed" checked> Show in the public lobby</label>'+matchPanel()+btn('Create room','create')+'</details>'+(!code?joinCode:'')+btn('Back to arcade','exit','minor');
    updatePresence();refreshRooms();directoryTimer=setInterval(()=>document.hidden&&typeof window!=='undefined'?null:refreshRooms(),3500);
  }
  function enter(s){
    if(!state||s.phase!==state.phase||s.round!==state.round||s.game!==state.game){
      if((s.phase==='reveal'&&s.entries.some(e=>e.votes))||(s.phase==='done'&&s.winners.length))nightCity.celebrate(s.phase==='done');
      const cue={write:'write',vote:'vote',reveal:'reveal',done:s.winners.length?'win':'reveal'}[s.phase];if(cue)arcadeSound.play(cue);
    }else if((s.submitted&&!state.submitted)||(s.voted&&!state.voted))arcadeSound.play('lock');
    const phaseChanged=state?.phase!==s.phase||state?.round!==s.round;
    const sameRound=state?.round===s.round&&state?.game===s.game;clearInterval(directoryTimer);state=s;code=s.code;if(sessionStorage.getItem('acro-room')!==code||url.searchParams.get('room')!==code){
      url.search='?room='+code;
      history.replaceState({},'',url);
      sessionStorage.setItem('acro-room',code);
    }
    const {progress,chat=[],notice,draft:storedDraft,...screenState}=s;
    syncChat(chat);
    chatPanel.hidden=['write','vote'].includes(s.phase);
    if(chatPanel.hidden)chatPanel.open=false;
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
    const roster=s.players.map((p,i)=>'<div class="standing"><strong>'+safe(p.name)+'</strong><span class="score">'+(p.away?'Reconnecting':i===0?'Host':'Ready')+'</span></div>').join('');
    let html='';
    if(s.waiting){
      html=heading('Waiting room',s.players.length+' / 8')+
        '<p class="muted">Public · '+safe(optionsText(s.options))+'</p>'+
        '<div class="waiting-players">'+s.players.map((p,i)=>'<div>'+arcadeBot(['sunny','ice','berry','lagoon'][i%4])+'<strong>'+safe(p.name)+'</strong><span>Ready</span></div>').join('')+'</div>'+
        (s.players.length>1?btn('Start match','start'):'<p>Waiting for one more player. Anyone here can start the match.</p>')+
        (s.players.length<8?'<div class="invite"><b>'+code+'</b>'+btn(navigator.share?'Invite friends':'Copy invite link','copy','utility')+'</div>':'');
    }else if(s.phase==='lobby')html=heading(safe(s.title),s.players.length+' / 8')+'<div class="invite"><b>'+code+'</b>'+(s.players.length<8?btn(navigator.share?'Invite friends':'Copy invite link','copy','utility'):'<span>Room full</span>')+'</div><p class="muted">'+safe(optionsText(s.options))+'</p>'+roster+(s.host?(s.players.length>=2?btn('Start match','start'):'<p class="muted">Invite one friend to start. Others can join as you play.</p>'):'<p class="muted">Waiting for the host to start.</p>');
    if(s.phase==='write')html=heading(s.canWrite?'Write your phrase':'Watch the face-off',timer)+topic+(s.submitted?'<p>Phrase locked in. Waiting for the other writers.</p>':s.canWrite?'<form id="net-form"><label for="net-text">Start one word with each letter.</label><input id="net-text" class="field" maxlength="160" autocomplete="off" required><button class="start">Lock in phrase</button></form>':'<p>You’ll vote when the finalists finish writing.</p>');
    if(s.phase==='vote')html=heading(s.voted?'Vote recorded':s.duelBallot?'Does it earn a point?':'Vote for the best phrase',timer)+topic+(s.voted?'<p>Results appear when voting closes.</p>':s.entries.length?s.entries.map(e=>'<button class="option" data-choice="'+safe(e.id)+'">'+safe(e.text)+'</button>').join('')+(s.duelBallot?'<button class="minor" data-choice="pass">Pass without awarding a point</button>':''):'<p>Waiting for the other votes.</p>');
    if(s.spectator&&['write','vote'].includes(s.phase))html=heading('Spectating',timer)+topic+'<p>You’ll join the next eligible round.</p>';
    if(s.phase==='reveal'||s.phase==='done'){
      const final=s.phase==='done';
      html=heading(final?finalTitle(s.winners):'Round results',final?'':timer)+
        resultRows(s.entries)+scoreTable(s.players,final);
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
    if(nextEditor&&!editor&&storedDraft)nextEditor.value=storedDraft;
    if(s.phase==='done'&&s.winners.includes(s.myName)){
      const phrase=s.entries.find(e=>e.name===s.myName);
      if(phrase){
        const share=document.createElement('button');
        share.className='utility';share.textContent='Share winning phrase';
        share.onclick=()=>sharePhrase(s.prompt.letters,phrase.text);
        box.append(share);
      }
    }
    if(sameRound&&editor&&nextEditor){
      nextEditor.value=draft;
      if(draft)nextEditor.dispatchEvent(new Event('input',{bubbles:true}));
      if(caret){nextEditor.focus({preventScroll:true});nextEditor.setSelectionRange(...caret)}
    }
    if(phaseChanged&&box.getBoundingClientRect().top<0)room.closest(".cab").scrollIntoView();
    tick();
  }
  function tick(){const el=document.querySelector('#net-clock');if(el&&state){const left=Math.max(0,Math.ceil((state.deadline-(Date.now()+serverOffset))/1000));showTime(el,left);if((state.phase==='write'&&state.canWrite&&!state.submitted)||(state.phase==='vote'&&!state.voted))arcadeSound.countdown(state.deadline,left)}}
  async function request(action,extra={}){
    const requestedEpoch=epoch;
    if(busy){if(action!=='state')setTimeout(()=>{if(active&&epoch===requestedEpoch&&state?.round===extra.round&&state?.game===extra.game)request(action,extra)},120);return}
    if(action==='state'&&state&&document.hidden&&Date.now()-lastPoll<12000)return;
    lastPoll=Date.now();
    const generation=epoch,started=Date.now();busy=true;
    const pending=['create','join','wait'].includes(action);
    const controls=pending?[...box.querySelectorAll('button[data-net="wait"]:not(:disabled),button[data-net="create"],button[data-net="join"],button[data-net="exit"]')]:[];
    if(pending){
      clearInterval(directoryTimer);++listVersion;listing=null;
      controls.forEach(el=>el.disabled=true);
      message(action==='create'?'Creating room…':'Joining room…',false);
    }
    try{
      const r=await fetch('/api/room',{signal:AbortSignal.timeout(12000),method:'POST',headers:{'Content-Type':'application/json','x-room-seat':token},body:JSON.stringify({action,code,...extra})});
      const data=await r.json();if(!active||generation!==epoch)return;
      if(!r.ok){
        if(action==='draft'){if(r.status>=500)message('Draft save interrupted. Keep this window open.');return;}
        if(action==='state'&&r.status>=500)throw Error();
        offline=false;if((r.status===404||r.status===410)&&(state||action==='state')){code='';sessionStorage.removeItem('acro-room');history.replaceState({},'',location.pathname);renderSetup()}message(data.error||'Try again.');return}
      if(offline){message('Connected',false);offline=false}
      const {serverTime,...roomState}=data;
      globalThis.arcDesk?.online(roomState,action,inviteCode);
      if(state&&roomState.phase==='done'&&state.phase!=='done')recordFinish(roomState);
      if(state&&state.code===roomState.code){
        const before=state.players.map(p=>p.name),after=roomState.players.map(p=>p.name);
        const notices=[...after.filter(n=>!before.includes(n)).map(n=>n+' joined'),...before.filter(n=>!after.includes(n)).map(n=>n+' left')];
        if(notices.length)roomState.notice=notices.join(' · ');
      }
      if(pending)localStorage.setItem('acro-name',roomState.myName||extra.name);
      if(Number.isFinite(serverTime))serverOffset=serverTime-(started+Date.now())/2;
      const first=!state,changed=state?.waiting!==roomState.waiting;enter(roomState);if(roomState.notice)message(roomState.notice,false);if(first||changed)updatePresence();if(first){poll=setInterval(()=>request('state'),1250);clock=setInterval(tick,250)}
    }catch{
      if(active&&generation===epoch){
        if(!offline&&action==='state')globalThis.arcDesk?.lost();
        offline=action==='state';
        message(offline?'Reconnecting to room…':'Connection interrupted. Check your connection and try again.');
        if(offline&&!state&&code)setTimeout(()=>{if(active&&generation===epoch&&!state&&offline)request('state')},2500);
      }
    }finally{
      busy=false;controls.forEach(el=>el.disabled=false);
      if(pending&&active&&!state&&generation===epoch){
        refreshRooms();directoryTimer=setInterval(()=>document.hidden&&typeof window!=='undefined'?null:refreshRooms(),3500);
      }
    }
  }
  document.addEventListener('click',async e=>{
    if(!active)return;const b=e.target.closest('button');if(!b)return;
    const a=b.dataset.net;
    if(a==='invite-lobby'){
      const link=new URL('/lobby/',location.href);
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
        const response=await fetch('/api/room',{signal:AbortSignal.timeout(12000),method:'POST',headers:{'Content-Type':'application/json','x-room-seat':token},body:JSON.stringify({action:'leave',code})});
        if(response.status!==404&&!(response.ok&&(await response.json()).left))throw Error();
      }catch{
        b.disabled=false;message('Could not leave the room. Try again.');poll=setInterval(()=>request('state'),1250);return;
      }
      code='';sessionStorage.removeItem('acro-room');history.replaceState({},'',location.pathname);renderSetup();return}
    if(a==='exit'){clearInterval(directoryTimer);active=false;++epoch;clearInterval(clock);clearInterval(poll);state=null;code='';sessionStorage.removeItem('acro-room');location.replace('/arcade/');return}
    if(a==='copy'){
      const invite=new URL(location.href);
      invite.search='?room='+code;
      try{
        if(navigator.share)await navigator.share({title:'Acrophobia',text:'Join my room and vote for the best phrase.',url:invite.href});
        else{await navigator.clipboard.writeText(invite.href);message('Invite link copied.',false)}
      }catch(error){if(error.name!=='AbortError')message(invite.href,false)}
      return;
    }
    if(a==='join'||a==='create'||a==='wait'){if(busy)return;const name=document.querySelector('#net-name').value.trim();if(!name){message('Enter your player name to continue.');document.querySelector('#net-name').focus();return}code=b.dataset.room||document.querySelector('#net-code').value.trim().toUpperCase();const adult=code==='ADULTS'&&a==='join';
    if(adult&&!confirm('Adults Only. Confirm that you are at least 18 years old to enter.'))return;
    request(a,{adult,name,options:matchOptions,title:document.querySelector('#room-title').value,listed:document.querySelector('#room-listed').checked});return}
    if(state&&(a==='start'||b.dataset.choice))request(a==='start'?'start':'vote',{round:state.round,game:state.game,choice:b.dataset.choice});
  });
  document.addEventListener('submit',e=>{if(e.target.id==='net-form'){e.preventDefault();request('entry',{round:state.round,game:state.game,text:document.querySelector('#net-text').value})}});
  const savedRoom=url.pathname==='/arcade/'&&!url.search?null:sessionStorage.getItem('acro-room');
  if(url.pathname==='/lobby/'||url.searchParams.has('multiplayer')||url.searchParams.has('room')||savedRoom){
    if(!url.searchParams.has('room'))code=savedRoom||'';
    renderSetup();
    if(code&&savedRoom===code)request('state');
    if(url.searchParams.has('room')&&!code)message('Invalid invite. Enter a six-character room code or choose an open room.');
  }
})();
