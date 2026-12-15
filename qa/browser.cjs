const assert = require('node:assert/strict');
const {chromium} = require('playwright-core');
const url = 'http://127.0.0.1:8787/lobby/';
async function run(){
  const chrome = (await import('@sparticuz/chromium')).default;
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || await chrome.executablePath(),
    args: chrome.args.filter(arg=>arg!=='--single-process')
  });
  const errors=[];
  const pages=[];
  async function seat(i, invite){
    const [width,height]=[[390,844],[1280,800],[768,1024],[844,390]][i%4];
    const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});
    const p=await context.newPage();
    pages[i]=p;
    p.setDefaultTimeout(16000);
    p.on('pageerror',e=>errors.push(e.message));
    await p.addInitScript(()=>{
      window.metrics={cls:0};
      new PerformanceObserver(list=>{
        for(const e of list.getEntries())if(!e.hadRecentInput)window.metrics.cls+=e.value;
      }).observe({type:'layout-shift',buffered:true});
      new PerformanceObserver(list=>{
        window.metrics.lcp=list.getEntries().at(-1).startTime;
      }).observe({type:'largest-contentful-paint',buffered:true});
    });
    await p.goto(invite||url);
    await p.fill('#net-name','Player'+String.fromCharCode(65+i));
    if(invite)await p.click('#net-code + button, .join-row [data-net="join"]');
    else{
      if(!await p.isVisible('#room-listed'))await p.locator('details:has(#room-listed) > summary').press('Enter');
      await p.uncheck('#room-listed');
      await p.click('[data-net="create"]');
    }
    await p.waitForSelector('.standing');
    return p;
  }
  async function audit(p){
    await p.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
    const report=await p.evaluate(async()=>({
      ...window.metrics,width:innerWidth,load:performance.getEntriesByType('navigation')[0].loadEventEnd,
      overflow:document.documentElement.scrollWidth>innerWidth,
      issues:(await axe.run()).violations.map(v=>v.id)
    }));
    console.log(report);
    assert.equal(report.overflow,false);
    assert.deepEqual(report.issues,[]);
  }
  try{
    const host=await seat(0);
    const code=await host.innerText('.invite b');
    const invite=url+'?room='+code;
    await Promise.all([1,2,3,4,5,6,7].map(i=>seat(i,invite)));
    await host.waitForFunction(()=>document.querySelectorAll('.standing').length===8);
    console.log('Eight seats occupied');
    await host.click('[data-net="start"]');
    await Promise.all(pages.map(p=>p.waitForSelector('#net-text')));
    for(const p of pages.slice(0,4))await audit(p);
    const letters=await host.locator('.letters b').allTextContents();
    const answers=pages.map((_,i)=>letters.map(l=>l+'ake'+String.fromCharCode(97+i)).join(' '));
    await Promise.all(pages.map(async(p,i)=>{
      await p.fill('#net-text',answers[i]);
      await p.click('#net-form button');
    }));
    await Promise.all(pages.map(async(p,i)=>{
      await p.waitForSelector('[data-choice]');
      const choices=await p.locator('[data-choice]').allTextContents();
      assert.equal(choices.length,7);
      assert(!choices.includes(answers[i]));
      await p.locator('[data-choice]').first().click();
    }));
    await host.waitForSelector('[data-choice]',{state:'detached'});
    await host.waitForFunction(()=>document.querySelectorAll('.standing').length>0);
    assert.deepEqual(errors,[]);
    console.log('Private invite, eight concurrent entries, anonymous voting and results passed');
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
