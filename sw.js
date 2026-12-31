// The map lives on the device: every file opens from the saved copy and nothing is re-downloaded.
// To publish a change, raise the number in V. Devices then save the new version in the background and keep the old one until it is complete.
const V='wb3d-1',FILES=['./','index.html','style.css','app.js','offline.js','lib/three.min.js','lib/OrbitControls.js','fonts/overpass-latin.woff2','map/heights.js','map/runs.js','map/bike.js','map/topo.js','manifest.webmanifest','icon.svg','icon-180.png','icon-512.png'];
const KNOWN=new Set(FILES.map(f=>new URL(f,self.registration.scope).href));
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'no-cache'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('wb3d-')&&n!==V).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);u.search=u.hash='';if(e.request.method!=='GET'||!KNOWN.has(u.href))return;
 e.respondWith(caches.match(u.href).then(r=>r||fetch(u.href)))});
