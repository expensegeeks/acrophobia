// Low-resolution layers keep the skyline crisp and the frame cost bounded.
const nightCity=(()=>{
 const canvas=document.querySelector('#scene'),ctx=canvas.getContext('2d');
 const still=document.createElement('canvas'),pen=still.getContext('2d');
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 canvas.insertAdjacentHTML('afterend',arcadeBot('ice'));
 const {round:r,floor:f,sin,cos,PI}=Math;
 let lastWidth,lastHeight,w,h,shore,seed,timer,started=-Infinity,final=false;
 const lights=[],stars=[],water=[],clouds=[];
 const rand=()=> (seed=seed*16807%2147483647)/2147483647;
 const pick=a=>a[f(rand()*a.length)];
 function box(c,x,y,a,b,col){
   c.fillStyle=col;c.fillRect(r(x),r(y),r(a),r(b));
 }
 const dot=(...args)=>box(pen,...args);
 function disk(x,y,radius,color){
   for(let i=-radius;i<=radius;i++){
     const dx=r(Math.sqrt(radius*radius-i*i));
     dot(x-dx,y+i,dx*2+1,1,color);
   }
 }
 function glow(x,y,size,color){
   const g=pen.createRadialGradient(x,y,0,x,y,size);
   g.addColorStop(0,color);g.addColorStop(1,'transparent');
   dot(x-size,y-size,size*2,size*2,g);
 }
 function palm(x,base,size,sign){
   const col='#060b28',top=base-size,crown=x+sign*size*.18;
   for(let i=0;i<size;i++){
     const left=x+sign*size*.18*(i/size)**2;
     dot(left,base-i,Math.max(2,(size-i)*.04+1),2,col);
     if(i%4===0)dot(left,base-i,1,1,'#362662');
   }
   for(let k=0;k<10;k++){
     const dir=k%2?-1:1,reach=[.22,.4,.53,.46,.27][f(k/2)]*size;
     const dy=(f(k/2)-2)*size*.14+rand()*3;
     for(let j=0;j<=reach;j++){
       const t=j/reach,a=crown+j*dir,b=top+dy*t-size*.13*sin(t*PI);
       dot(a,b,2,2,col);
       const length=(.04+.1*rand())*size*sin(PI*t);
       for(let z=1;z<length;z++)dot(a+dir*z*.52,b+z,1,1,col);
     }
   }
 }
 function paint(){
   lastWidth=canvas.clientWidth;lastHeight=canvas.clientHeight;
   seed=352;lights.length=stars.length=water.length=clouds.length=0;
   const small=canvas.clientWidth<800,scale=small?2:Math.max(2.5,canvas.clientWidth/690);
   w=canvas.width=still.width=Math.ceil(canvas.clientWidth/scale);
   h=canvas.height=still.height=Math.ceil(canvas.clientHeight/scale);
   if(!w||!h)return;
   shore=r(h*.82);
   const sky=pen.createLinearGradient(0,0,0,shore);
   ['#060c2c','#121c55','#24378b','#5e46bc','#d35caa'].forEach((color,i)=>sky.addColorStop([0,.3,.61,.85,1][i],color));
   dot(0,0,w,h,sky);
   for(let i=0;i<w*h/240;i++){
     const x=f(rand()*w),y=f(rand()*shore*.9);
     dot(x,y,1,1,pick(['#5069bd','#4553a2','#90baff','#ffe8cc']));
     if(i%9===0)stars.push([x,y,rand()*7]);
   }
   const mx=r(w*(small ? .59 : .86)),my=r(small ? 17 : h*.21);
   const radius=small?Math.min(10,r(w*.052)):Math.min(26,r(h*.073));
   glow(mx,my,radius*3.7,'#6283ffbf');glow(mx,my,radius*1.7,'#b6eaffaa');
   disk(mx,my,radius,'#adcdfb');disk(mx-1,my-1,radius-1,'#fff9ce');
   for(const [a,b,d] of [[-.52,-.18,.2],[-.24,-.43,.1],[.32,.44,.18],[.54,.16,.1],[-.27,.56,.09]]){
     disk(mx+a*radius,my+b*radius,r(d*radius),'#f5dfb0');
   }
   for(let i=0;i<8;i++){
     const y=r(shore*(.28+rand()*.51)),x=rand()*w;
     for(let j=0;j<6;j++)clouds.push([x+j*8,y-f(rand()*5),9+rand()*24,1+f(rand()*3),i%2]);
   }
   const neon=['#63fbf0','#ff74bf','#92aeff','#ffcb81'];
   for(let layer=0;layer<3;layer++){
     for(let x=-4;x<w;){
       const width=f(6+rand()*8+layer*5),edge=Math.abs(x/w-.5)*2;
       const height=f(shore*(.07+rand()*.24+edge*.14)*(layer===1?1.32:layer===2?.69:1));
       const y=shore-height,tone=pick(neon),wall=['#493582','#191c56','#090e32'][layer],shade=['#342969','#101441','#070a25'][layer];
       dot(x,y,width,height,wall);dot(x,y,width*.28,height,shade);
       if(rand()<.52){
         dot(x+2,y-3,width-4,3,wall);dot(x+4,y-5,width-8,2,shade);
         if(layer&&rand()<.65){
           dot(x+5,y-12,1,9,shade);dot(x+5,y-12,1,1,'#ff829c');
           lights.push([x+5,y-12,'#ff8395']);
         }
       }
       if(layer){
         dot(x,y,width,1,tone);glow(x+width/2,y,width*.7,tone+'33');
         if(rand()<.5)dot(x+width-2,y,1,height*.51,tone);
       }
       const bands=rand()<.29;
       for(let j=y+4;j<shore-2;j+=4){
         if(bands&&layer&&j<y+14){dot(x+2,j,width-5,1,tone);continue}
         for(let k=x+2;k<x+width-3;k+=4){
           const color=rand()<.7?tone:pick(neon);
           if(rand()<.44)dot(k,j,2,1,layer?color+'aa':'#9485cf');
           else if(layer&&rand()<.23)lights.push([k,j,color]);
         }
       }
       x+=width+f(rand()*4);
     }
   }
   const sea=pen.createLinearGradient(0,shore,0,h);
   sea.addColorStop(0,'#282465');sea.addColorStop(1,'#070b27');
   dot(0,shore,w,h-shore,sea);
   for(let x=0;x<w;x+=9){
     const hue=pick(neon);dot(x,shore,6,1,hue);
     for(let j=1;j<h-shore;j+=1+f(rand()*3)){
       const a=x+rand()*j*.26-j*.13,b=shore+j,len=1+rand()*6;
       pen.globalAlpha=.65*(1-j/(h-shore))*rand();
       dot(a,b,len,1,hue);pen.globalAlpha=1;
       if(rand()<.1)water.push([a,b,len,hue]);
     }
   }
   for(const sign of [1,-1]){
     const x=sign===1?0:w;
     palm(x+sign*w*.018,h,r(h*(sign===1?.45:.38)),sign);
     palm(x+sign*w*.096,h,r(h*.21),sign);
   }
   draw();
 }
 function fireworks(ms){
   const compact=canvas.clientWidth<900;
   for(let i=0;i<6;i++){
     const t=(ms-i*460)/1350;if(t<0||t>1)continue;
     const x=w*[.115,.87,.18,.94,.075,.81][i],y=compact ? 34+i%3*4 : h*[.33,.26,.18,.42,.23,.14][i];
     ctx.globalAlpha=1-t*t;
     for(let j=0;j<26;j++){
       const a=j*2*PI/26,dist=Math.min(w,h,compact?180:Infinity)*(.06+.06*(j%2))*Math.sqrt(t);
       box(ctx,x+cos(a)*dist,y+sin(a)*dist+t*t*(compact?7:23),2,2,j%4?'#fff5bc':['#61ffe9','#ff7ecf','#ffc750'][i%3]);
     }
   }
   ctx.globalAlpha=1;
 }
 function draw(){
   clearTimeout(timer);
   if(document.hidden||!w||!h)return;
   const now=performance.now(),ms=now-started,t=motion.matches?0:now/1000;
   ctx.drawImage(still,0,0);
   for(const [x,y,a,b,s] of clouds)box(ctx,(x+t*(s+1))%(w+100)-50,y,a,b,'#ab98ff29');
   for(const [x,y,p] of stars){
     const v=sin(t*1.5+p);if(v>.58)box(ctx,x,y,1,1,'#ffffff');
     if(v>.97&&p>4){box(ctx,x-1,y,3,1,'#d6ecff');box(ctx,x,y-1,1,3,'#d6ecff')}
   }
   const streak=(t%17)-5;
   if(streak>=0&&streak<1.1)for(let j=0;j<13;j++){
     ctx.globalAlpha=(1-j/13)*sin(PI*streak/1.1);
     box(ctx,w*(.34-streak*.25)+j,h*(.05+streak*.21)-j*.45,1,1,'#d6ffff');
   }
   for(const [x,y,len,color] of water){
     ctx.globalAlpha=.19+.18*sin(t*2+x+y);box(ctx,x+sin(t+y)*2,y,len,1,color);
   }
   ctx.globalAlpha=1;
   for(const [x,y,color] of lights){
     const wave=ms-x/w*1150;
     if(wave>0&&wave<900&&!motion.matches)box(ctx,x,y,2,2,wave<260?'#fffcca':color);
     else if(sin(x*9+y+t*.62)>.91)box(ctx,x,y,1,1,color);
   }
   if(motion.matches)return;
   if(final&&ms<3800)fireworks(ms);
   timer=setTimeout(draw,ms<3800?42:130);
 }
 new ResizeObserver(()=>{if(canvas.clientWidth!==lastWidth||canvas.clientHeight!==lastHeight)paint()}).observe(canvas);
 // Leave the compositor free to paint the next panel and keyboard.
 function pauseBackdrop(){
   if(motion.matches||performance.now()-started<3800)return;
   clearTimeout(timer);
   timer=setTimeout(draw,650);
 }
 document.addEventListener('pointerdown',pauseBackdrop,{passive:true,capture:true});
 document.addEventListener('keydown',pauseBackdrop,true);
 motion.addEventListener('change',draw);
 document.addEventListener('visibilitychange',draw);
 paint();
 return {celebrate(isFinal){final=isFinal;started=performance.now();draw()}};
})();
