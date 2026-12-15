import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
const host='https://acrophobia.smosky.chatgpt.site';
const file=p=>readFileSync('public/'+p,'utf8');
const pages=['/arcade/','/how-to-play/'];
test('only canonical public pages appear in sitemap and each links back to the other',()=>{
  const sitemap=file('sitemap.xml'),robots=file('robots.txt');
  assert.deepEqual([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]),pages.map(path=>host+path));
  assert.ok(robots.includes('Sitemap: '+host+'/sitemap.xml'));
  for(const path of ['/admin','/api/','/signin-with-chatgpt','/callback','/*?*room='])assert.ok(robots.includes('Disallow: '+path));
  const titles=new Set(),descriptions=new Set();
  for(const path of pages){
    const html=file(path+'index.html');
    assert.equal((html.match(/<h1[ >]/g)||[]).length,1);
    assert.doesNotMatch(html,/noindex/i);
    assert.ok(html.includes('rel="canonical" href="'+host+path+'"'));
    titles.add(html.match(/<title>([^<]+)</)[1]);
    descriptions.add(html.match(/name="description" content="([^"]+)"/)[1]);
    assert.ok(html.includes('href="'+pages.find(p=>p!==path)+'"'));
    for(const [,link] of html.matchAll(/(?:href|src)="([^"]+)"/g)){
      const target=new URL(link,host+path);
      assert.equal(target.origin,host);
      if(target.pathname==='/admin')continue;
      assert.ok(existsSync(resolve('public','.'+target.pathname)),target.href);
    }
    for(const img of html.matchAll(/<img [^>]*>/g))assert.match(img[0],/alt="/);
  }
  assert.equal(titles.size,2);assert.equal(descriptions.size,2);
});
test('structured data matches visible questions, answers and navigation',()=>{
  const graph=path=>JSON.parse(file(path+'index.html').match(/application\/ld\+json">(.+?)<\/script>/)[1])['@graph'];
  const [game]=graph(pages[0]);
  assert.equal(game['@type'],'VideoGame');assert.equal(game.url,host+pages[0]);
  const [crumbs,faq]=graph(pages[1]);
  assert.equal(crumbs['@type'],'BreadcrumbList');
  assert.deepEqual(crumbs.itemListElement.map(e=>[e.position,e.item]),pages.map((p,i)=>[i+1,host+p]));
  assert.equal(faq['@type'],'FAQPage');assert.equal(faq.mainEntity.length,5);
  const visible=file(pages[1]+'index.html').split('<main>')[1].replaceAll('&amp;','&');
  for(const q of faq.mainEntity){
    assert.equal(q['@type'],'Question');assert.equal(q.acceptedAnswer['@type'],'Answer');
    assert.ok(visible.includes('<h2>'+q.name+'</h2><p>'+q.acceptedAnswer.text+'</p>'));
  }
});
test('lobby is pre-rendered without nicknames and excluded from indexing',()=>{
 const html=file('lobby/index.html');
 assert.match(html,/name="robots" content="noindex, nofollow"/);
 assert.match(html,/Join waiting room/);
 assert.match(html,/id="net-name"[^>]+value=""/);
 assert.ok(!file('sitemap.xml').includes('/lobby/'));
 assert.match(file('arcade/index.html'),/href="\/lobby\/"/);
 assert.match(html,/id="waiting-names" aria-live="polite">Checking/);
});
