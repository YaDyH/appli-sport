// Service worker : garde une copie des fichiers pour que l'application s'ouvre sans réseau.
const CACHE = 'sport-7';
const FILES = [
  './',
  'technique.js',
  'manifest.webmanifest',
  'icon-180.png',
  'icon-512.png',
  'demo/corps.bin',
  'demo/demo.js',
  'demo/detail.webp',
  'demo/muscles.png',
  'demo/three.core.min.js',
  'demo/three.module.min.js',
  'fonts/texte-400.woff2',
  'fonts/texte-600.woff2',
  'fonts/titre.woff2',
  'img/arriere-de-la-cuisse.webp',
  'img/bassin.webp',
  'img/bras-et-jambes.webp',
  'img/cage-thoracique.webp',
  'img/carre.webp',
  'img/chaise.webp',
  'img/chat-et-vache.webp',
  'img/course-facile.webp',
  'img/course.webp',
  'img/crawl-rattrape.webp',
  'img/crawl-regulier.webp',
  'img/crawl.webp',
  'img/developpe-debout.webp',
  'img/developpe-epaules.webp',
  'img/dos.webp',
  'img/ecarte-d-elastique.webp',
  'img/elevations-laterales.webp',
  'img/enchainement.webp',
  'img/epaules.webp',
  'img/extension-au-dessus-de-la-tete.webp',
  'img/extension-des-triceps.webp',
  'img/fente-alternee.webp',
  'img/fente-arriere.webp',
  'img/fente-basse.webp',
  'img/fente-laterale.webp',
  'img/fessier-allonge.webp',
  'img/fessier.webp',
  'img/flexion-des-bras.webp',
  'img/flexion-prise-marteau.webp',
  'img/gainage-lateral.webp',
  'img/genoux-a-la-poitrine.webp',
  'img/grande-extension.webp',
  'img/grimpeur.webp',
  'img/haussement-d-epaules.webp',
  'img/improvisation.webp',
  'img/inclinaison-du-buste.webp',
  'img/jambes-avec-planche.webp',
  'img/jumping-jack.webp',
  'img/lentement.webp',
  'img/mambo-avant-et-arriere.webp',
  'img/mambo-de-cote.webp',
  'img/marche-rythmee.webp',
  'img/marche.webp',
  'img/merengue.webp',
  'img/mollet.webp',
  'img/mollets-avec-elastique.webp',
  'img/montee-sur-la-pointe-des-pieds.webp',
  'img/oiseau-et-chien.webp',
  'img/papillon.webp',
  'img/pas-croise.webp',
  'img/pas-lateraux.webp',
  'img/pas-touche.webp',
  'img/planche.webp',
  'img/poitrine.webp',
  'img/pompes-serrees.webp',
  'img/pompes-sur-les-genoux.webp',
  'img/pompes.webp',
  'img/pont-au-sol.webp',
  'img/pont-fessier.webp',
  'img/pont-sur-une-jambe.webp',
  'img/posture-de-l-enfant.webp',
  'img/quadriceps.webp',
  'img/releve-de-buste.webp',
  'img/releve-de-jambes.webp',
  'img/releve-de-pointes.webp',
  'img/rotation-du-dos-au-sol.webp',
  'img/rotation-russe.webp',
  'img/souleve-de-terre.webp',
  'img/squat-sans-elastique.webp',
  'img/squat-sumo.webp',
  'img/squat.webp',
  'img/superman.webp',
  'img/talons-fesses.webp',
  'img/tirage-assis.webp',
  'img/tirage-au-sol.webp',
  'img/tirage-penche.webp',
  'img/trot.webp',
  'img/vite.webp',
];

// À l'installation : télécharger et ranger tous les fichiers.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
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
