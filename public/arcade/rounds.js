let savedOptions;
try {savedOptions=JSON.parse(localStorage.getItem('acro-options')||'null')||undefined}catch{}
let matchOptions=AcroMatch.settings(savedOptions);
function optionsText(o){return [o.level,o.pack==='Mixed'?'Mixed categories':o.pack,o.rounds+' rounds + face-off',o.seconds+'s'].join(' · ')}
function matchPanel(){
  const fields=[
    ['level','Difficulty',Object.keys(AcroMatch.levels),v=>v+' · '+Math.min(...AcroMatch.levels[v])+' to '+Math.max(...AcroMatch.levels[v])+' letters'],
    ['pack','Category',['Mixed','Freestyle',...AcroMatch.packs],v=>v==='Mixed'?'Mixed categories':v],
    ['rounds','Match length',AcroMatch.rounds,v=>v+' rounds + face-off'],
    ['seconds','Writing timer',AcroMatch.seconds,v=>v+' seconds']
  ];
  return '<details class="match-settings"><summary><span>Match settings</span><small id="match-summary">'+optionsText(matchOptions)+'</small></summary><div class="setting-grid">'+fields.map(([key,label,values,format])=>'<label>'+label+'<select data-setting="'+key+'">'+values.map(v=>'<option value="'+v+'" '+(v===matchOptions[key]?'selected':'')+'>'+format(v)+'</option>').join('')+'</select></label>').join('')+'</div></details>';
}
document.addEventListener('change',e=>{
  const key=e.target.dataset.setting;if(!key)return;
  matchOptions=AcroMatch.settings({...matchOptions,[key]:e.target.value});
  document.querySelector('#match-summary').textContent=optionsText(matchOptions);
  try{localStorage.setItem('acro-options',JSON.stringify(matchOptions))}catch{}
});
function makeDeck(){return AcroMatch.deck(matchOptions,[...themedRounds,...(matchOptions.pack==='Freestyle'?bank.map(([l,...a])=>[l,'',...a]):[])])}

function resultRows(phrases) {
  if (!phrases.length) return '<p class="muted">Time ran out before anyone submitted a phrase.</p>';
  const sorted = [...phrases].sort((a,b) => b.votes - a.votes);
  return sorted.map(entry => {
    const top = entry.votes > 0 && entry.votes === sorted[0].votes;
    const count = entry.votes === 1 ? '1 vote' : entry.votes + ' votes';
    return '<div class="row phrase-result' + (top ? ' top-phrase' : '') + '">' +
      '<div><strong>' + esc(entry.text) + '</strong><small>' + esc(entry.name) + '</small></div>' +
      '<span class="score">' + count + '</span></div>';
  }).join('');
}

function scoreTable(roster,final=false) {
  const ranked = [...roster].sort((a,b) => b.score - a.score);
  return (final?'<h3>Points across all rounds</h3><p class="muted">Only the face-off vote decides the winner.</p>':'<h3>Standings</h3>') + ranked.map(player =>
    '<div class="standing"><span>' + esc(player.name) + '</span><strong>' +
    player.score + (player.score === 1 ? ' point' : ' points') + '</strong></div>'
  ).join('');
}

function finalTitle(winners) {
  if (!winners.length) return 'No winner this time';
  return winners.map(esc).join(' &amp; ') + (winners.length > 1 ? ' share the win!' : ' won!');
}

function showTime(element, seconds) {
  element.textContent = seconds + 's';
  element.classList.toggle('urgent', seconds <= 5);
}
