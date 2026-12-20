(function swRuntime(){
  'use strict';
  const scope=self.registration.scope,prefix='atlant:'+APP+':'+scope+':',cacheName=prefix+VERSION;
  const url=path=>new URL(path,scope).href;
  const assets=FILES.map(url),allowed=new Set(assets);
  self.addEventListener('install',event=>event.waitUntil((async()=>{
    const cache=await caches.open(cacheName);
    await cache.addAll(assets.map(href=>new Request(href,{cache:'reload',credentials:'omit'})));
  })()));
  self.addEventListener('activate',event=>event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(k=>k!==cacheName&&(k.startsWith(prefix)||APP==='Finance'&&k==='atlant-finance-v9-'+scope)).map(k=>caches.delete(k)));
    await self.clients.claim();
  })()));
  self.addEventListener('fetch',event=>{
    const req=event.request;
    if(req.method!=='GET'||req.headers.has('authorization'))return;
    const target=new URL(req.url);
    if(target.origin!==self.location.origin)return;
    const index=url('index.html');
    let key=target.href;
    if(req.mode==='navigate'&&[scope,index].includes(target.origin+target.pathname))key=index;
    if(!allowed.has(key))return;
    event.respondWith((async()=>{
      const cache=await caches.open(cacheName);
      const response=await cache.match(key);
      if(response)return response;
      return fetch(req);
    })());
  });
})();
