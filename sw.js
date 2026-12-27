const prefix='workout-2:'+self.registration.scope+':',version=prefix+'1.0.1-2'
const paths=['./','index.html','atlas.webp','manifest.webmanifest','atlant-streak.js','assets/veil.svg',
 ...['tokens','app','glass','workout','editor'].map(x=>'styles/'+x+'.css'),
 ...['app','cloud','forms','glass','model','store','views'].map(x=>'src/'+x+'.js')]
const urls=paths.map(path=>new URL(path,self.registration.scope).href)
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(cache=>cache.addAll(urls.map(url=>new Request(url,{cache:'reload'}))))))
self.addEventListener('message',e=>{if(e.data==='activate')e.waitUntil(self.skipWaiting())})
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==version)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!urls.includes(e.request.url))return
 e.respondWith(caches.open(version).then(async cache=>(await cache.match(e.request))||fetch(e.request)))
})
