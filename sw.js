// Deja la app disponible sin conexión. AnimeL reemplaza la versión al publicar.
const VERSION='4277710bc446154f',CACHE='pocket-app-'+VERSION,PORTADAS='pocket-portadas';
// Con la huella de cada archivo no se mezclan dos versiones si la web todavía entrega alguno viejo.
const HUELLAS=JSON.parse('{"iconos/adaptable-512.png": "sha256-G2qhspFF+A/OdOtA/lDxIf0/3J+eVeaMRDA6hUVCI8k=", "iconos/apple-180.png": "sha256-dVAjUbzKfvFgvx+ii3qpUv/VrB8Ujw3UMs89yiesJKk=", "iconos/icono-192.png": "sha256-H3VWAsQBCJdf62NaC2+OLk7Lsv6Xgs2T5eL3kIFIR6w=", "iconos/icono-512.png": "sha256-2HBQRm7rFrInXGxFofdDwb/ysA1OqCMxz8b4XKaKi5g=", "iconos/logo.png": "sha256-UVIlrSU/5t4ajcQHHrVd8Xgz2Efjjw6ZV/bU/IZf8Us=", "index.html": "sha256-EbPuqOkGSF9Gx1TY3XspNeVBTQh/owJRuXrQm/tFHEc=", "manifest.webmanifest": "sha256-11z5PZCgsai/vk8V+dNWfPTJZf6bv7DVBoiX2G7toQM=", "nube.js": "sha256-lJxH6I0sKiJ9lhdK+ZOf1HLCLIXGHsV/eyQEdRxXZZo=", "pocket.css": "sha256-QWkUZlKx9WdSKu5g0clXlz/TzlKmApyBoh3sRfwT9/A=", "pocket.js": "sha256-MC9n1eHRp51dYFZAiro96RKitpbDPlLxyN/ezKMAP+Y="}');
const ARCHIVOS=['./','pocket.css','nube.js','pocket.js','manifest.webmanifest','iconos/logo.png','iconos/icono-192.png','iconos/apple-180.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ARCHIVOS.map(a=>new Request(a,{cache:'reload',integrity:HUELLAS[a==='./'?'index.html':a]})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('pocket-app-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url);
 if(e.request.method!=='GET'||url.origin!==location.origin||!url.href.startsWith(self.registration.scope))return;
 if(url.pathname.includes('/portadas/'))e.respondWith(caches.open(PORTADAS).then(c=>c.match(e.request.url)).then(r=>r||new Response(null,{status:404})));
 else if(e.request.mode==='navigate')e.respondWith(caches.open(CACHE).then(c=>c.match('./')).then(r=>r||fetch(e.request)));
 else e.respondWith(caches.open(CACHE).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)));
});
