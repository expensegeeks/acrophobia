const arcadeSound=(()=>{
  const player=new Audio(),button=document.querySelector('#sound');
  let enabled=true,activated=false,lastTick='',revision=0;
  try{enabled=localStorage.getItem('acro-sound')!=='off'}catch{}
  function label(retry=false){
    const active=enabled&&activated;
    const text=retry?'Retry sound':enabled?(active?'Sound on':'Enable sound'):'Sound off';
    button.querySelector('span').textContent=text;
    button.setAttribute('aria-label',text);
    button.setAttribute('aria-pressed',String(active));
  }
  function play(name){
    if(!activated||!enabled||document.hidden)return;
    const ticket=++revision;
    player.src='/arcade/sounds/'+name+'.wav';player.volume=.72;
    player.play().catch(error=>{
      if(ticket!==revision||error.name==='AbortError')return;
      activated=false;label(true);
    });
  }
  document.addEventListener('click',event=>{
    if(!activated&&enabled&&!event.target.closest('a')&&!button.contains(event.target)){activated=true;label();play('ready')}
  },true);
  button.onclick=()=>{
    enabled=!activated||!enabled;activated=enabled;
    try{localStorage.setItem('acro-sound',enabled?'on':'off')}catch{}
    label();if(enabled)play('ready');else{revision++;player.pause()}
  };
  function countdown(deadline,left){
    if(left<1||left>3)return;
    const key=deadline+'-'+left;if(key===lastTick)return;lastTick=key;play('tick');
  }
  label();return {play,countdown};
})();
document.addEventListener('input',event=>{
  if(!['phrase','net-text'].includes(event.target.id))return;
  const words=event.target.value.trim().split(/\s+/);
  const tiles=[...document.querySelectorAll('.tile')];
  tiles.forEach((tile,i)=>{
    const initial=words[i]?.match(/[a-z]/i)?.[0]?.toUpperCase();
    tile.dataset.match=!initial?'':initial===tile.textContent?'yes':'no';
  });
  let status=document.querySelector('#word-check');
  if(!status){status=document.createElement('small');status.id='word-check';status.setAttribute('role','status');event.target.after(status)}
  const correct=tiles.filter(tile=>tile.dataset.match==='yes').length;
  status.textContent=words.length>tiles.length?'Use exactly '+tiles.length+' words.':correct+' of '+tiles.length+' initials match';
});
