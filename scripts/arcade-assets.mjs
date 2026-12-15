import fs from 'node:fs';
import vm from 'node:vm';
import sharp from 'sharp';
const read=f=>fs.readFileSync('public/'+f,'utf8'), art=read('arcade/art.js'),css=read('arcade/style.css');
const bot=vm.runInNewContext('('+art.slice(art.indexOf('function arcadeBot'),art.indexOf('function arena'))+')');
const svg=(w,h,content)=>Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${content}</svg>`);
const icon=read('favicon.svg').split('>').slice(1,-2).join('>')+'>';
const icons=[];
for(const n of [16,32,48,180,192,512]){
 const pad=n<100?0:Math.round(n*.13);
 const bg=n<100?'':`<rect width="100%" height="100%" fill="#111f52"/>`;
 const png=await sharp(svg(n,n,bg+`<g transform="translate(${pad} ${pad}) scale(${(n-pad*2)/32})">${icon}</g>`)).png().toBuffer();
 if(n<100)icons.push({n,png});
 fs.writeFileSync('public/'+(n===180?'apple-touch-icon':n<100?'favicon-'+n:'icon-'+n)+'.png',png);
}
let offset=6+16*icons.length;
const header=Buffer.alloc(offset);header[2]=1;header[4]=icons.length;
icons.forEach(({n,png},i)=>{let p=6+16*i;header[p]=header[p+1]=n;header[p+4]=1;header[p+6]=32;header.writeUInt32LE(png.length,p+8);header.writeUInt32LE(offset,p+12);offset+=png.length});
fs.writeFileSync('public/favicon.ico',Buffer.concat([header,...icons.map(i=>i.png)]));
function skyline(w,h){
 let out='',id=0;
 const ctx={createLinearGradient(x,y,u,v){let name='grad'+id++;let stops=[];return {addColorStop(a,c){stops.push(`<stop offset="${a}" stop-color="${c}"/>`)},toString(){out+=`<linearGradient id="${name}" x2="${+!!u}" y2="${+!!v}">${stops.join('')}</linearGradient>`;return 'url(#'+name+')'}}},fillRect(x,y,a,b){const fill=String(this.fillStyle);out+=`<rect x="${x}" y="${y}" width="${a}" height="${b}" fill="${fill}"/>`}};
 vm.runInNewContext(fs.readFileSync('scripts/social-sky.js','utf8'),{document:{querySelector:()=>({clientWidth:w,clientHeight:h,getContext:()=>ctx})}});
 return '<g transform="scale(3)">'+out+'</g>';
}
for(const [w,h,name] of [[1200,630,'og'],[1200,600,'x'],[1080,1080,'square'],[1080,1920,'story']]){
 const scale=Math.min(w/1200,h/630),cy=h/2;
 let content=skyline(w,h)+`<g transform="translate(${w/2} ${cy}) scale(${scale})">`;
 for(const [color,x,y,s,angle] of [['lagoon',-211,-145,4,-11],['berry',211,-145,4,11],['sunny',0,-173,6,0]]){
 const palette=css.split('.'+color+'{')[1].split('}')[0];
 const b=bot(color,color==='berry'?'happy':'').replaceAll('var(--hi)',palette.slice(5,12)).replaceAll('var(--mid)',palette.split('--mid:')[1].slice(0,7)).replaceAll('var(--low)',palette.split('--low:')[1].slice(0,7));
 content+=`<g transform="translate(${h>w?x*1.55:x} ${h>w?y*2:y}) rotate(${angle}) scale(${h>w?s*1.6:s}) translate(-20 -20)">${b.slice(b.indexOf('>')+1,b.indexOf('</svg>'))}</g>`;
 }
 const logo=read('arcade/wordmark.svg').replaceAll('use href','use xlink:href');
 content+='<g transform="translate(-528 -56) scale(2.4)">'+logo.slice(logo.indexOf('>')+1,logo.indexOf('</svg>'))+'</g>';
 content+='<text y="191" stroke="#11183b" stroke-width="6" paint-order="stroke fill" fill="#fff" text-anchor="middle" font-family="DejaVu Sans" font-weight="bold" font-size="38">Write a phrase. Vote for the best one.</text></g>';
 await sharp(svg(w,h,content)).png({palette:true,colours:256}).toFile('public/acrophobia-'+name+'.png');
}
