import {readFileSync,writeFileSync,mkdirSync,readdirSync,unlinkSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import {transformSync} from 'esbuild';

const origin='https://acrophobia.smosky.chatgpt.site';
const read=p=>readFileSync(p,'utf8');
const game='public/arcade/';
const js=name=>read(name==='rules'?'lib/match-rules.js':game+name+'.js');
const join=names=>names.map(js).join('\n;\n');
// Render the same default menu as the browser, with no user or room state.
const screen={querySelector:()=>null};
vm.runInNewContext(join(['art','rules','rounds','game']),{
  document:{querySelector:id=>id==='#screen'?screen:id==='#net-name'?null:{},addEventListener(){}},clearInterval(){}
});
const assets=game+'assets/';
mkdirSync(assets,{recursive:true});
function bundle(source,loader){
 const {code}=transformSync(source,{loader,minify:true,target:'es2022',...(loader==='js'?{format:'iife'}:{})});
 const file='play-'+createHash('sha256').update(code).digest('hex').slice(0,12)+'.'+loader;
 writeFileSync(assets+file,code);
 for(const old of readdirSync(assets))if(/^play-[a-f0-9]{12}\.(js|css)$/.test(old)&&old.endsWith('.'+loader)&&old!==file)unlinkSync(assets+old);
 return '/arcade/assets/'+file;
}
const script=bundle(join(['art','night','prompts','rules','rounds','sound','desk','game','online','community']),'js');
const css=bundle(read(game+'style.css'),'css');
const gameURL=origin+'/arcade/',guideURL=origin+'/how-to-play/';
const shareImage=origin+'/acrophobia-og.png?v=2';
const alt='Pixel robots flying over the Acrophobia logo and city skyline.';
function head(url,title,description,schema){
 const socialTitle=url===gameURL?'Play Acrophobia':url===guideURL?'How to Play Acrophobia':'Join the Acrophobia Lobby';
 const meta={'og:type':'website','og:title':socialTitle,'og:url':url,'og:site_name':'Acrophobia','og:description':description,'og:locale':'en_US','twitter:card':'summary_large_image','twitter:title':socialTitle,'twitter:description':description,'twitter:image':shareImage,'twitter:image:alt':alt};
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title><meta name="description" content="${description}">
<link rel="canonical" href="${url}">
<meta name="theme-color" content="#090f28">
<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">
<link rel="icon" type="image/svg+xml" sizes="any" href="/favicon.svg">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<meta name="apple-mobile-web-app-title" content="Acrophobia">
${url!==guideURL?`<link rel="preload" as="image" href="/arcade/wordmark.svg"><link rel="stylesheet" href="${css}"><script defer src="${script}"></script>`:'<link rel="stylesheet" href="/how-to-play/guide.css">'}
${Object.entries(meta).map(([k,v])=>`<meta ${k.startsWith('og:')?'property':'name'}="${k}" content="${v}">`).join('\n')}
<meta property="og:image" content="${shareImage}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${alt}">
<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@graph':schema})}</script></head>`;
}
const desc='Turn random letters into a phrase and vote for the best answer. Play Acrophobia online with 2 to 8 players, pass one phone around, or take on three bots.';
writeFileSync(game+'index.html',head(gameURL,'Acrophobia | Play the Multiplayer Acronym Game Online',desc,[
 {'@type':'VideoGame',name:'Acrophobia',url:gameURL,description:desc,gamePlatform:'Web browser',genre:'Word game',image:shareImage,inLanguage:'en',isAccessibleForFree:true,playMode:['https://schema.org/SinglePlayer','https://schema.org/MultiPlayer']}
])+read('scripts/arcade-body.html').replace('{{menu}}',()=>screen.innerHTML));

// The public lobby shell has no player data. Its roster is fetched after hydration.
const lobbyScreen={querySelector:()=>null};
vm.runInNewContext(join(['art','rules','rounds','game','online']),{
 document:{hidden:true,querySelector:id=>id==='#screen'?lobbyScreen:['#room-list','#net-mode small','#net-name'].includes(id)?null:{},addEventListener(){}},
 location:{href:origin+'/lobby/'},URL,crypto,clearInterval,setInterval(){},
 localStorage:{getItem(){return null},setItem(){}},sessionStorage:{getItem(){return null}}
});
mkdirSync('public/lobby',{recursive:true});
const lobbyBody=read('scripts/arcade-body.html').replace('{{menu}}',()=>lobbyScreen.innerHTML)
 .replace('data-tab="arcade" aria-current="page"', 'data-tab="arcade"')
 .replace('data-tab="lobby"', 'data-tab="lobby" aria-current="page"')
 .replace('GAME LOBBY','ONLINE MULTIPLAYER').replace('id="round"></span>','id="round">2 TO 8 PLAYERS</span>');
const lobbyHead=head(origin+'/lobby/','Multiplayer Lobby | Acrophobia','Join the waiting room, enter a room code or invite friends for a game of Acrophobia.',[])
 .replace('</head>','<meta name="robots" content="noindex, nofollow"></head>');
writeFileSync('public/lobby/index.html',lobbyHead+lobbyBody);

const faq=[
 ['How do I write a phrase?','Use each letter once, in order, to start a word. For CAT in the Fintech category, try “Customers Avoid Tellers.” For a haunted hotel, the same letters might give you “Curtains Attack Tourists.” Match the category and lock in your phrase before time runs out.'],
 ['How do I play with friends?','Open Online multiplayer, enter a nickname and create a room. Turn off “Show in the public lobby” for an unlisted game. Share the six-character code or invite link with friends. The host can start with 2 to 8 players.'],
 ['Can I play without a room code?','Join the public waiting room to see who’s ready. Anyone there can start when at least two players have joined. For a game on one device, choose Pass & play for three or four people. Solo arcade pairs you with three bots.'],
 ['How does voting work?','Vote for the best phrase written by another player. Each vote is worth one point. In a two-player round, you can give your opponent a point or pass. Solo bots favor varied wording and break ties at random.'],
 ['Who wins the face-off?','The two highest scorers write one last phrase. A tie for qualification goes to the higher score in the previous round, then to the earlier seat. Only face-off votes decide the winner. A tie shares the win. If nobody gets a vote, nobody wins.']
];
const schema=[
 {'@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'Acrophobia',item:gameURL},{'@type':'ListItem',position:2,name:'How to play',item:guideURL}]},
 {'@type':'FAQPage',url:guideURL,mainEntity:faq.map(([name,text])=>({'@type':'Question',name,acceptedAnswer:{'@type':'Answer',text}}))}
];
writeFileSync('public/how-to-play/index.html',head(guideURL,'How to Play Acrophobia | Examples, Voting and Scoring','See how to turn letters into a phrase, invite friends, vote on answers and win the final face-off in Acrophobia.',schema)+
 `<body><nav aria-label="Breadcrumb"><a href="/arcade/"><img src="/favicon.svg" alt="" width="34" height="34">Acrophobia</a><span aria-hidden="true">/</span><span aria-current="page">How to play</span></nav>
 <main><h1>How to play Acrophobia</h1><p>Everyone gets the same letters. Write a phrase, read the anonymous answers and vote for the best one.</p>
 ${faq.map(([q,a])=>'<h2>'+q+'</h2><p>'+a.replaceAll('&','&amp;')+'</p>').join('\n')}
 <a class="play" href="/arcade/">Play Acrophobia</a></main></body></html>`);
writeFileSync('public/sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+[gameURL,guideURL].map(url=>'  <url><loc>'+url+'</loc></url>').join('\n')+'\n</urlset>\n');
