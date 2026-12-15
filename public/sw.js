const cacheName='acro-static-1';
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET'||url.origin!==self.location.origin||!/^\/arcade\/assets\/play-[a-f0-9]+\.(css|js)$/.test(url.pathname))return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    const hit=await cache.match(event.request);
    if(hit)return hit;
    const response=await fetch(event.request);
    if(response.ok){
      await cache.put(event.request,response.clone());
      const keys=await cache.keys();
      for(const key of keys.slice(0,-6))await cache.delete(key);
    }
    return response;
  })());
});
