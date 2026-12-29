// VANTA ZONE service worker: lets the game open offline and faster on a weak connection.
// NETWORK FIRST: when online you always get the newest version; the saved copy is only used when the network fails,
// so an update is never stuck behind an old cache. Everything else (the game in /next/, the first game in /classic/) is saved the first time it is used.
const CACHE='vantazone-v3.0.0';
const FILES=['./','manifest.json','icons/icon-192.png','icons/icon-512.png','front/img/title.webp','front/img/stroke.webp','front/img/dab.webp','front/img/wipe.webp','front/img/paper.webp','next/fonts/display-600.woff2','next/fonts/display-800.woff2','next/fonts/vantic.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
 // the page itself is always re-checked with the server (skips the browser's 10-minute cache), so a new version shows on the next load
 const req=e.request.mode==='navigate'||/index\.html$|\/$/.test(new URL(e.request.url).pathname)?new Request(e.request.url,{cache:'no-cache'}):e.request;
 // (only whole files are kept: a piece of a sound, status 206, can't be stored)
 e.respondWith(fetch(req).then(r=>{if(r.status===200){const c=r.clone();e.waitUntil(caches.open(CACHE).then(x=>x.put(e.request,c)).catch(()=>{}))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});
