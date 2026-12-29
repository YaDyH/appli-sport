// Service worker : garde une copie des fichiers pour que l'application s'ouvre sans réseau.
const CACHE = 'sport-2';
const FILES = ['./', 'technique.js', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];

// À l'installation : télécharger et ranger tous les fichiers.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

// À l'activation : supprimer les anciennes copies de cette application.
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('sport-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// L'outil d'analyse vidéo (mediapipe/, 15 Mo) n'est pas téléchargé à l'installation :
// il est gardé dès sa première utilisation, puis relu sans réseau.
// À chaque demande : répondre avec la copie, et la rafraîchir en arrière-plan.
// Une mise à jour publiée apparaît donc à l'ouverture suivante.
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  const key = r.mode === 'navigate' ? './' : r;
  if (r.url.includes('/mediapipe/')) {
    e.respondWith(caches.open('mediapipe-0.10.21').then(async c => {
      const hit = await c.match(r); if (hit) return hit;
      const res = await fetch(r); if (res.ok) e.waitUntil(c.put(r, res.clone()).catch(() => {}));
      return res;
    }));
    return;
  }
  const net = fetch(r.url, { cache: 'no-cache' }).then(async res => {
    if (res.ok) await (await caches.open(CACHE)).put(key, res.clone());
    return res;
  });
  e.waitUntil(net.catch(() => {}));
  e.respondWith(caches.open(CACHE).then(c => c.match(key)).then(hit => hit || net));
});
