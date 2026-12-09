// VANTA ZONE service worker: lets the game load offline and faster on a weak connection.
// NETWORK FIRST: when online you always get the newest version; the saved copy is only used when the network fails,
// so an update is never stuck behind an old cache.
const CACHE='vantazone-v1.8.0b';
const FILES=['./','index.html','vendor/three.min.js','manifest.json','icons/icon-192.png','icons/icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
 // the page itself is always re-checked with the server (skips the browser's 10-minute cache), so a new version shows on the next load
 const req=e.request.mode==='navigate'||/index\.html$|\/$/.test(new URL(e.request.url).pathname)?new Request(e.request.url,{cache:'no-cache'}):e.request;
 e.respondWith(fetch(req).then(r=>{if(r.ok){const c=r.clone();caches.open(CACHE).then(x=>x.put(e.request,c))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});
