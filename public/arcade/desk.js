(()=>{
 const el=id=>document.getElementById(id), dialog=el('desk'), form=el('desk-form'), f=form.elements;
 const uuid=()=>crypto.randomUUID();
 const visitor=localStorage.getItem('desk-id')||uuid();
 localStorage.setItem('desk-id',visitor);
 const privacy=el('desk-private');
 privacy.checked=localStorage.getItem('desk-opt')!=='off'&&!navigator.globalPrivacyControl;
 const device=matchMedia('(pointer:coarse)').matches||innerWidth<760?(Math.min(innerWidth,innerHeight)<600?'mobile':'tablet'):'desktop';
 const invite=/^[A-Z2-9]{6}$/.test(new URL(location.href).searchParams.get('room')||'');
 const session=sessionStorage.getItem('desk-session')||uuid();
 sessionStorage.setItem('desk-session',session);
 const post=body=>fetch('/api/desk',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,visitor}),keepalive:true,signal:AbortSignal.timeout(12000)});
 let current=null,waiting=0,network=null,entered=false,started=document.hidden?0:Date.now();
 const errors=[];
 function note(message){errors.push(message);if(errors.length>3)errors.shift()}
 addEventListener('error',e=>note('Script error at line '+(e.lineno||0)));
 addEventListener('unhandledrejection',()=>note('Unhandled promise rejection'));
 function event(event,amount=0,mode='',pack='',id=uuid()){
   if(privacy.checked)post({action:'event',event,id,session,device,mode,pack,amount}).catch(()=>{});
 }
 function visit(){
   event('visit');
   if(invite)event('invite',0,'online');
 }
 visit();
 function flush(){
   const now=Date.now();
   if(started&&now-started>=1000)event('time',Math.min(120,Math.floor((now-started)/1000)));
   started=document.hidden?0:now;
 }
 setInterval(flush,60000);
 document.addEventListener('visibilitychange',flush);
 addEventListener('pagehide',()=>{flush();started=0});
 addEventListener('pageshow',()=>{started=document.hidden?0:Date.now()});
 privacy.onchange=()=>{
   localStorage.setItem('desk-opt',privacy.checked?'on':'off');
   started=Date.now();
   if(privacy.checked)visit();
 };
 function start(mode,pack){
   current={mode,pack,id:uuid()};
   event('start',0,mode,pack,current.id);
 }
 function end(reason){
   if(current)event(reason,0,current.mode,current.pack,current.id);
   current=null;
 }
 globalThis.arcDesk={start,end,
   reset(){end('leave');network=null;waiting=0},
   lost(){note('Room connection lost');event('disconnect',0,'online')},
   online(s,action,inviteCode){
     if(action==='create')event('create',0,'online');
     if(!entered&&action==='join'&&invite&&s.code===inviteCode){event('join',0,'online');entered=true}
     if(s.phase==='lobby'){
       if(!waiting)waiting=Date.now();
       end('leave');
     }else if(s.phase==='done')end('finish');
     else if(!s.spectator&&(!current||network?.game!==s.game)){
       if(waiting)event('wait',Math.min(86400,Math.round((Date.now()-waiting)/1000)),'online');
       waiting=0;
       start('online',s.options.pack);
     }
     network=s;
   }};
 const browser=/Edg/.test(navigator.userAgent)?'Edge':/Firefox|FxiOS/.test(navigator.userAgent)?'Firefox':/Chrome|CriOS/.test(navigator.userAgent)?'Chrome':/Safari/.test(navigator.userAgent)?'Safari':'Other';
 const status=el('desk-status'),button=form.querySelector('[type=submit]');
 let id=uuid(),sending=false;
 function update(){
   const kind=f.kind.value;
   el('desk-question').textContent={bug:'What went wrong? What did you expect?',contact:'What would you like to tell us?',category:'What’s your category? Include an example prompt.'}[kind];
   el('desk-attach').hidden=kind!=='bug';
   el('desk-details').hidden=kind!=='bug';
   button.textContent={bug:'Send bug report',category:'Send suggestion',contact:'Send message'}[kind];
 }
 f.kind.onchange=update;
 form.oninput=()=>{id=uuid();status.textContent=''};
 el('feedback-open').onclick=()=>{
   if(form.hidden){form.hidden=false;status.textContent=''}
   if(!sending)el('desk-details').textContent=[browser,device,innerWidth+'×'+innerHeight,network?.phase||phase||'menu',network?.code?'Room '+network.code:'',...errors].filter(Boolean).join(' · ');
   update();dialog.showModal();
 };
 el('desk-close').onclick=()=>dialog.close();
 form.onsubmit=async e=>{
   e.preventDefault();
   if(sending)return;
   sending=true;
   const data={action:'submit',id,kind:f.kind.value,body:f.body.value,email:f.email.value,details:f.kind.value==='bug'&&f.attach.checked?el('desk-details').textContent:''};
   for(const field of f)field.disabled=true;
   status.textContent='Sending…';
   try{
     const r=await post(data),json=await r.json();
     if(!r.ok||!json.ok){status.textContent=json.error||'Please try again.';return}
     form.reset();form.hidden=true;id=uuid();
     status.textContent='Thanks! Your message is in the owner’s inbox.';
   }catch{status.textContent='Could not confirm delivery. Your draft is here. Try again.'}
   finally{sending=false;for(const field of f)field.disabled=false}
 };
})();
