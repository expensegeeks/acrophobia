const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{
 const chrome=(await import('@sparticuz/chromium')).default;
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||await chrome.executablePath(),args:chrome.args.filter(a=>a!=='--single-process')});
 try{
  const p=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true});
  p.setDefaultTimeout(5500);
  const errors=[],metrics=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('response',r=>{if(r.url().endsWith('/api/desk'))metrics.push(r.status())});
  const origin='http://127.0.0.1:8787';
  await p.goto(origin+'/arcade/');
  await p.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
  for(const kind of ['bug','category','contact']){
   await p.click('#feedback-open');
   await p.selectOption('#desk select',kind);
   if(kind==='bug'){
    await p.check('#desk-attach input');
    const issues=await p.evaluate(async()=>(await axe.run()).violations.map(x=>x.id));
    console.log('axe',issues);
    assert.deepEqual(issues,[]);
   }
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await p.fill('#desk textarea',kind+' '+Date.now());
   await p.click('#desk .start');
   await p.getByText(/owner’s inbox/).waitFor();
   await p.click('#desk-close');
   console.log(kind,'saved');
  }
  await p.click('#feedback-open');
  await p.uncheck('#desk-private');
  await p.keyboard.press('Escape');
  await p.goto(origin+'/lobby/');
  await p.click('#feedback-open');
  assert(!await p.isChecked('#desk-private'));
  assert.deepEqual(metrics,[200,200,200,200]);
  const res=await p.request.post(origin+'/api/desk',{data:{action:'dashboard'}});
  assert.equal(res.status(),403);
  assert.deepEqual(errors,[]);
  console.log('Opt out, private admin and navigation passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
