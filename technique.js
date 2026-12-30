/* Vérification de la technique à partir d'une vidéo filmée de profil.
   Tout se passe sur l'appareil : la vidéo n'est envoyée nulle part.
   1. MediaPipe repère 33 points du corps sur chaque image.
   2. analyse() en déduit des angles, découpe la série en répétitions et contrôle chacune.
   3. ouvrir() affiche l'écran. */
window.Technique = (() => {
const FPS = 12, MAX = 60;

/* ---------- Exercices : signal suivi, amplitude minimale, contrôles ----------
   sig : angle qui descend puis remonte à chaque répétition (inv : l'inverse).
   retenue : phase à freiner, 'aller' (descente du corps) ou 'retour'.
   m(r) renvoie la mesure d'une répétition, comparée au seuil. trace : point suivi à l'écran, ancre : point fixe pour superposer deux répétitions. */
const deg = v => Math.round(v) + '°', sec = v => v.toFixed(1).replace('.', ',') + ' s';
/* note d'un contrôle : 1 si le seuil est atteint, puis baisse jusqu'à 0 quand l'écart atteint tol */
const C = (nom, m, sens, seuil, but, cue, f = deg, tol = 30) => { const e = v => sens === '<=' ? v - seuil : seuil - v; return { nom, m, ok: v => e(v) <= 0, note: v => Math.min(1, Math.max(0, 1 - e(v) / tol)), but, cue, f } };
const tempo = cue => C('Mouvement contrôlé', r => r.retenue, '>=', .75, 'au moins 0,8 s', cue, sec, .8);
/* seuils : [départ, but] en degrés, pour compter en direct. direct:false = contrôle réservé à la vidéo */
const EXOS = {
  squat: { nom: 'Squat', seuils: [155, 120], trace: 'ha', ancre: 'ch', sig: 'genou', amp: 40, retenue: 'aller', pts: ['ep', 'ha', 'ge', 'ch'], ck: [
    C('Profondeur', r => r.min.genou, '<=', 100, 'genou à 100° ou moins', 'Descends jusqu’à ce que tes cuisses soient presque parallèles au sol.'),
    C('Buste', r => r.max.tronc, '<=', 50, 'penché de 50° au plus', 'Garde la poitrine ouverte et le regard devant toi.'),
    C('Talons au sol', r => r.talon, '<=', 8, 'levés de moins de 8 % du buste', 'Garde le poids au milieu du pied, sans décoller les talons.', v => Math.round(v) + ' %'),
    C('Remontée complète', r => r.fin.genou, '>=', 160, 'genou à 160° ou plus', 'Redresse-toi entièrement avant la répétition suivante.'),
    tempo('Freine la descente, compte jusqu’à deux.')] },
  terre: { nom: 'Soulevé de terre', seuils: [155, 125], trace: 'po', ancre: 'ch', sig: 'hanche', amp: 35, retenue: 'aller', pts: ['ep', 'ha', 'ge', 'ch'], ck: [
    C('Flexion des hanches', r => r.min.hanche, '<=', 115, 'hanche à 115° ou moins', 'Recule davantage les fesses, comme pour fermer une porte derrière toi.'),
    C('Genoux peu pliés', r => r.min.genou, '>=', 95, 'genou à 95° ou plus', 'Plie moins les genoux : le mouvement part des hanches, ce n’est pas un squat.'),
    C('Redressement complet', r => r.fin.hanche, '>=', 160, 'hanche à 160° ou plus', 'Termine debout, fessiers serrés, sans partir en arrière.'),
    tempo('Freine la descente, compte jusqu’à deux.')] },
  fente: { nom: 'Fente arrière', seuils: [150, 120], trace: 'ha', ancre: 'ch', sig: 'genou', amp: 40, retenue: 'aller', cote: 'La jambe avant doit être celle du côté de la caméra.', pts: ['ep', 'ha', 'ge', 'ch'], ck: [
    C('Profondeur', r => r.min.genou, '<=', 105, 'genou avant à 105° ou moins', 'Descends plus bas, le genou arrière vers le sol.'),
    C('Buste droit', r => r.max.tronc, '<=', 30, 'penché de 30° au plus', 'Descends à la verticale, sans plonger vers l’avant.'),
    C('Remontée complète', r => r.fin.genou, '>=', 155, 'genou à 155° ou plus', 'Pousse dans le talon avant jusqu’à tendre la jambe.'),
    tempo('Freine la descente, compte jusqu’à deux.')] },
  tirage: { nom: 'Tirage assis', seuils: [140, 100], trace: 'po', ancre: 'ha', sig: 'coude', amp: 35, retenue: 'retour', pts: ['ep', 'co', 'po', 'ha'], ck: [
    C('Tirage complet', r => r.min.coude, '<=', 90, 'coude à 90° ou moins', 'Tire les coudes plus loin derrière toi et serre les omoplates.'),
    C('Bras tendus au départ', r => r.fin.coude, '>=', 145, 'coude à 145° ou plus', 'Laisse revenir les bras presque tendus entre deux tirages.'),
    C('Buste stable', r => r.amp.tronc, '<=', 15, 'balancement de 15° au plus', 'Ne tire pas avec le dos. Prends un élastique plus léger si besoin.'),
    tempo('Freine le retour, ne laisse pas l’élastique te ramener.')] },
  biceps: { nom: 'Flexion des bras', seuils: [140, 80], trace: 'po', ancre: 'ha', sig: 'coude', amp: 50, retenue: 'retour', pts: ['ep', 'co', 'po', 'ha'], ck: [
    C('Flexion complète', r => r.min.coude, '<=', 65, 'coude à 65° ou moins', 'Monte les mains jusqu’aux épaules.'),
    C('Bras tendus en bas', r => r.fin.coude, '>=', 145, 'coude à 145° ou plus', 'Redescends presque jusqu’à tendre les bras.'),
    C('Coudes fixes', r => r.amp.epaule, '<=', 30, 'bras mobile de 30° au plus', 'Garde les coudes près des côtes, seul l’avant-bras bouge.'),
    C('Buste stable', r => r.amp.tronc, '<=', 12, 'balancement de 12° au plus', 'Ne prends pas d’élan. Prends un élastique plus léger si besoin.'),
    tempo('Freine la descente des mains.')] },
  epaules: { nom: 'Développé épaules', seuils: [100, 145], trace: 'po', ancre: 'ha', sig: 'coude', inv: 1, amp: 40, retenue: 'retour', pts: ['ep', 'co', 'po', 'ha'], ck: [
    C('Bras tendus en haut', r => r.max.coude, '>=', 155, 'coude à 155° ou plus', 'Pousse jusqu’à tendre presque les bras.'),
    C('Retour aux épaules', r => r.bas.coude, '<=', 95, 'coude à 95° ou moins', 'Redescends les mains à hauteur des épaules.'),
    C('Buste droit', r => r.max.tronc, '<=', 15, 'penché de 15° au plus', 'Serre les abdos et les fessiers pour ne pas cambrer.'),
    tempo('Freine la descente des mains.')] },
  pompes: { nom: 'Pompes', sol: 1, seuils: [148, 110], trace: 'ep', ancre: 'po', sig: 'coude', amp: 35, retenue: 'aller', pts: ['ep', 'co', 'po', 'ha', 'ge'], ck: [
    C('Descente', r => r.min.coude, '<=', 100, 'coude à 100° ou moins', 'Descends la poitrine plus près du sol.'),
    C('Corps aligné', r => r.min.hanche, '>=', 150, 'hanche à 150° ou plus', 'Serre les abdos et les fessiers : épaules, bassin et genoux sur une ligne.'),
    C('Bras tendus en haut', r => r.fin.coude, '>=', 150, 'coude à 150° ou plus', 'Repousse le sol jusqu’à tendre presque les bras.'),
    tempo('Freine la descente, compte jusqu’à deux.')] },
  pont: { nom: 'Pont fessier', sol: 1, seuils: [140, 155], trace: 'ha', ancre: 'ch', sig: 'hanche', inv: 1, amp: 18, retenue: 'retour', pts: ['ep', 'ha', 'ge', 'ch'], ck: [
    C('Bassin haut', r => r.max.hanche, '>=', 160, 'hanche à 160° ou plus', 'Monte le bassin jusqu’à aligner épaules, hanches et genoux.'),
    tempo('Redescends le bassin en douceur.')] },
  jack: { nom: 'Jumping jack', face: 1, vif: 1, seuils: [50, 120], trace: 'po', ancre: 'ha', sig: 'epaule', inv: 1, amp: 60, retenue: 'retour', pts: ['ep', 'co', 'po', 'ha', 'ch'], ck: [
    C('Bras au-dessus de la tête', r => r.max.epaule, '>=', 135, 'bras à 135° ou plus', 'Monte les mains au-dessus de la tête.'),
    C('Pieds écartés', r => r.max.ecart, '>=', 70, 'au moins 70 % du buste', 'Écarte davantage les pieds.', v => Math.round(v) + ' %', 40)] },
};
const NOMS = { ep: 11, co: 13, po: 15, ha: 23, ge: 25, ch: 27, ta: 29, or: 31 };

/* ---------- Analyse (fonction pure, testable sans caméra) ----------
   frames : [{t: secondes, p: 33 points [x, y, visibilité] en pixels, ou null}] */
const angle = (a, b, c) => { const r = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(a[1] - b[1], a[0] - b[0]); const d = Math.abs(r * 180 / Math.PI); return d > 180 ? 360 - d : d };
const pct = (l, q) => { const s = [...l].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * s.length))] };
const lisse = l => { const m = l.map((_, i) => { const w = l.slice(Math.max(0, i - 1), i + 2).sort((a, b) => a - b); return w[w.length >> 1] }); return m.map((_, i) => { const w = m.slice(Math.max(0, i - 1), i + 2); return w.reduce((a, b) => a + b, 0) / w.length }) };
/* vitesse moyenne (°/s) au milieu du mouvement, de 20 à 80 % ; les instants sont interpolés entre deux images */
const passage = (x, F, i, j) => { const u = x[i], R = x[j] - u, inst = q => { for (let k = i + 1; k <= j; k++) { const a = (x[k - 1] - u) / R, b = (x[k] - u) / R; if (b >= q && b > a) return F[k - 1].t + (F[k].t - F[k - 1].t) * Math.max(0, (q - a) / (b - a)) } return null }, a = inst(.2), b = inst(.8); return a === null || b === null || b - a < .05 ? null : Math.abs(R) * .6 / (b - a) };
/* mesures d'une image, vues du côté d (0 gauche, 1 droite) */
const MES = {
  genou: g => angle(g('ha'), g('ge'), g('ch')), hanche: g => angle(g('ep'), g('ha'), g('ge')), coude: g => angle(g('ep'), g('co'), g('po')), epaule: g => angle(g('ha'), g('ep'), g('co')),
  tronc: g => { const a = g('ep'), b = g('ha'); return Math.atan2(Math.abs(a[0] - b[0]), b[1] - a[1]) * 180 / Math.PI },
  ecart: (g, p) => Math.abs(p[27][0] - p[28][0]) / Math.max(1, Math.hypot(g('ep')[0] - g('ha')[0], g('ep')[1] - g('ha')[1])) * 100,
};
const vers = (p, d) => k => p[NOMS[k] + d];
function analyse(frames, id) {
  const E = EXOS[id], tous = frames.filter(f => f.p);
  if (tous.length < 8) return { erreur: 'Personne n’est visible dans cette vidéo. Filme ton corps en entier, avec assez de lumière.' };
  // côté le mieux vu par la caméra
  const vis = d => tous.reduce((s, f) => s + E.pts.reduce((x, k) => x + f.p[NOMS[k] + d][2], 0), 0), d = vis(1) > vis(0) ? 1 : 0;
  const F = tous.filter(f => E.pts.every(k => f.p[NOMS[k] + d][2] > .4));
  if (F.length < 8 || F.length < frames.length * .5) return { erreur: 'Ton corps n’est pas assez visible. Recule le téléphone et filme de profil, de la tête aux pieds.' };
  const g = (f, k) => f.p[NOMS[k] + d], S = {};
  const serie = (n, fn) => S[n] = lisse(F.map(fn));
  for (const n in MES) serie(n, f => MES[n](vers(f.p, d), f.p));
  const buste = pct(F.map(f => Math.hypot(g(f, 'ep')[0] - g(f, 'ha')[0], g(f, 'ep')[1] - g(f, 'ha')[1])), .8);
  serie('talon', f => (g(f, 'or')[1] - g(f, 'ta')[1]) / buste * 100);
  const face = pct(F.map(f => Math.abs(f.p[11][0] - f.p[12][0])), .5) / buste;
  const pieds = F.filter(f => ['ta', 'or'].every(k => g(f, k)[2] > .5 && !(g(f, k)[1] > f.h))).length > F.length * .8;
  // découpage : haut -> bas -> haut
  const x = E.inv ? S[E.sig].map(v => 180 - v) : S[E.sig], bas = pct(x, .05), haut = pct(x, .95), R = haut - bas;
  if (R < E.amp) return { erreur: 'Je ne reconnais pas ce mouvement. Vérifie l’exercice choisi et filme de profil.' };
  const H = haut - .2 * R, B = bas + .35 * R, brut = []; let i0 = -1, im = -1;
  x.forEach((v, i) => { if (v >= H) { if (im >= 0) { brut.push([i0, im, i]); im = -1 } i0 = i } else if (v <= B && i0 >= 0 && (im < 0 || v < x[im])) im = i });
  const reps = brut.filter(([a, , c]) => F[c].t - F[a].t > .4).map(([a, m, c], k, L) => {
    const z = k ? L[k - 1][1] : 0, y = k < L.length - 1 ? L[k + 1][1] : x.length - 1, sur = (n, u, v) => S[n].slice(u, v + 1);
    const r = { t: F[m].t, f: F[m], i: [F[a].t, F[m].t, F[c].t], trace: F.slice(a, c + 1).map(f => [...g(f, E.trace), f.t]).filter(q => q[2] > .4), min: {}, max: {}, amp: {}, fin: {}, bas: {} };
    for (const n in S) { const w = sur(n, a, c); r.min[n] = Math.min(...w); r.max[n] = Math.max(...w); r.amp[n] = r.max[n] - r.min[n]; r.fin[n] = Math.max(...sur(n, m, y)); r.bas[n] = Math.min(...sur(n, z, y)) }
    r.talon = pieds ? Math.max(0, r.max.talon - pct(S.talon, .25)) : null; // null : pieds hors de l'image
    r.retenue = E.retenue === 'aller' ? F[m].t - F[a].t : F[c].t - F[m].t;
    r.ck = E.ck.map(c => { const v = c.m(r); return { v, ok: v === null || c.ok(v), note: v === null ? null : c.note(v) } }); r.ok = r.ck.every(c => c.ok);
    const nt = r.ck.filter(q => q.note !== null); r.note = Math.round(nt.reduce((s, q) => s + q.note, 0) / nt.length * 100);
    r.effort = E.retenue === 'aller' ? passage(x, F, m, c) : passage(x, F, a, m); return r;
  });
  if (!reps.length) return { erreur: 'Aucune répétition complète trouvée. Commence et termine la vidéo en position de départ.' };
  // squelette impossible (articulation repliée à l'excès, buste qui change de longueur) ou vue de face : on prévient
  const lg = r => Math.hypot(g(r.f, 'ep')[0] - g(r.f, 'ha')[0], g(r.f, 'ep')[1] - g(r.f, 'ha')[1]) / buste;
  const doute = (!E.face && face > .45) || reps.some(r => (!['coude', 'epaule'].includes(E.sig) && (r.min.genou < 35 || r.min.hanche < 25)) || lg(r) < .55 || lg(r) > 1.5);
  // vitesse de l'effort : dernière répétition comparée à la plus rapide des deux premières
  const e = reps.map(r => r.effort), perte = reps.length > 2 && e.every(Boolean) ? Math.round((1 - e.at(-1) / Math.max(e[0], e[1])) * 100) : null;
  return { reps, doute, d, perte, note: Math.round(reps.reduce((s, r) => s + r.note, 0) / reps.length), courbe: F.map((f, i) => [f.t, S[E.sig][i]]) };
}

/* ---------- Comptage en direct (pur aussi) ----------
   pousser(points, t) reçoit une image et renvoie { etat, rep }. Une répétition compte quand l'angle
   passe de la position de départ au but, puis revient au départ. */
const compteur = id => {
  const E = EXOS[id], sens = v => E.inv ? 180 - v : v, haut = sens(E.seuils[0]), but = sens(E.seuils[1]), mini = haut - .4 * (haut - but);
  const vis = [0, 0]; let d = null, L = [], phase = 'attente', vu = -1, stable = 0, creux = 999, dernierHaut = 0, brut = [];
  const mesurer = (a, b, m) => {
    const w = L.filter(x => x.t >= a && x.t <= b), r = { min: {}, max: {}, amp: {}, retenue: E.retenue === 'aller' ? m - a : b - m };
    for (const n in MES) { const l = lisse(w.map(x => x.v[n])); r.min[n] = Math.min(...l); r.max[n] = Math.max(...l); r.amp[n] = r.max[n] - r.min[n] }
    // les contrôles qui ont besoin de la suite du mouvement ou d'un repère au sol sont laissés à la vidéo
    const ck = E.ck.filter(c => !/r\.(fin|bas|talon)/.test(c.m)).map(c => ({ c, v: c.m(r) })), faux = ck.filter(x => !x.c.ok(x.v)).sort((x, y) => x.c.note(x.v) - y.c.note(y.v));
    return { ok: !faux.length, cue: faux[0]?.c.cue, note: Math.round(ck.reduce((q, x) => q + x.c.note(x.v), 0) / ck.length * 100) };
  };
  return { E, pousser(p, t) {
    const absent = () => { if (t - vu > 1.2) { phase = 'attente'; L = []; brut = []; stable = 0 } return { etat: phase === 'attente' ? 'absent' : phase } };
    if (!p) return absent();
    for (const k of [0, 1]) vis[k] = vis[k] * .8 + .2 * Math.min(...E.pts.map(q => p[NOMS[q] + k][2]));
    if (d === null || (phase !== 'bas' && vis[1 - d] > vis[d] + .15)) { d = vis[1] > vis[0] ? 1 : 0; brut = [] }
    if (E.pts.some(q => p[NOMS[q] + d][2] < .5)) return absent();
    vu = t; const g = vers(p, d), v = {}; for (const n in MES) v[n] = MES[n](g, p);
    if (E.sol && v.tronc < 45) { phase = 'attente'; L = []; brut = []; stable = 0; return { etat: phase } } // encore debout
    brut.push(sens(v[E.sig])); if (brut.length > 3) brut.shift(); const x = [...brut].sort((a, b) => a - b)[brut.length >> 1];
    L.push({ t, x, v }); while (L.length && t - L[0].t > 15) L.shift();
    const profil = E.face || Math.abs(p[11][0] - p[12][0]) < .5 * Math.hypot(g('ep')[0] - g('ha')[0], g('ep')[1] - g('ha')[1]);
    let rep = null, court = false;
    if (phase === 'attente') { if (x >= haut) { stable ||= t; if (t - stable > .7) phase = 'haut', dernierHaut = t, creux = x } else stable = 0 }
    else if (phase === 'haut') {
      if (x <= but) phase = 'bas'; else if (x >= haut) { court = creux <= mini && t - dernierHaut > .5; creux = x; dernierHaut = t } creux = Math.min(creux, x)
    } else if (x >= haut) {
      if (t - dernierHaut > (E.vif ? .35 : .7)) { const w = L.filter(q => q.t >= dernierHaut), m = w.reduce((a, b) => b.x < a.x ? b : a); rep = mesurer(dernierHaut, t, m.t) }
      phase = 'haut'; creux = x; dernierHaut = t;
    }
    return { etat: phase, rep, court, profil, avance: Math.min(1, Math.max(0, (haut - x) / (haut - but))) };
  } };
};

/* ---------- Détection : lecture de la vidéo image par image ---------- */
let modele, dernier = 0;
const lire = async (u, maj) => { const r = await fetch(u); if (!r.ok) throw Error(u + ' ' + r.status); const rd = r.body.getReader(), l = []; for (;;) { const { done, value } = await rd.read(); if (done) break; l.push(value); maj(value.length) } return new Uint8Array(await new Blob(l).arrayBuffer()) };
const charger = maj => modele ||= (async () => {
  let n = 0; const m = v => { n += v; maj(n / 1048576) }, base = new URL('mediapipe/', document.baseURI).href;
  const [tache] = await Promise.all([lire(base + 'pose_landmarker_lite.task', m), lire(base + 'vision_wasm_internal.wasm', m)]);
  const { PoseLandmarker } = await import(base + 'vision_bundle.mjs');
  return PoseLandmarker.createFromOptions({ wasmLoaderPath: base + 'vision_wasm_internal.js', wasmBinaryPath: base + 'vision_wasm_internal.wasm' }, { baseOptions: { modelAssetBuffer: tache, delegate: 'CPU' }, runningMode: 'VIDEO', numPoses: 1 });
})().catch(e => { modele = null; throw e });
const attend = (o, ev, ms = 8000) => new Promise((ok, non) => { const t = setTimeout(() => fin(non, Error('délai')), ms), a = () => fin(ok), b = () => fin(non, Error('lecture')); const fin = (f, x) => { clearTimeout(t); o.removeEventListener(ev, a); o.removeEventListener('error', b); f(x) }; o.addEventListener(ev, a); o.addEventListener('error', b) });
const aller = (v, t) => { const p = attend(v, 'seeked'); v.currentTime = t; return p };

/* ---------- Écran ---------- */
let jeton = 0, url;
let couper = null;
const fermer = () => { couper?.(); jeton++; if (url) URL.revokeObjectURL(url); url = null };
function ouvrir(el, { exo, ancien, couleur, change, fini }) {
  fermer(); const E = EXOS[exo], $ = s => el.querySelector(s);
  el.innerHTML = `<label for="tx">Exercice</label><select id="tx">${Object.entries(EXOS).map(([k, x]) => `<option value="${k}" ${k === exo ? 'selected' : ''}>${x.nom}</option>`).join('')}</select>
  <div id="tz"><h2>Bien filmer</h2><ol><li>Pose le téléphone à hauteur de hanche, à 2 ou 3 mètres, sans bouger.</li><li>${E.face ? 'Mets-toi face à la caméra' : 'Mets-toi de profil'}, le corps entier dans l’image. ${E.cote || ''}</li><li>Fais 3 à 10 répétitions, en commençant et en finissant en position de départ. ${MAX} secondes au plus.</li></ol>
  <p style="margin-top:18px"><label class="btn main wide" for="tv" style="display:grid;place-items:center;margin:0;cursor:pointer">Filmer ou choisir une vidéo</label><input id="tv" type="file" accept="video/*" style="position:absolute;opacity:0;width:1px;height:1px;min-height:0;padding:0;border:0"></p>
  <p id="te" role="alert" style="color:var(--err);font-weight:600"></p><p class="soft small">La vidéo reste sur ton appareil : l’analyse s’y fait et rien n’est envoyé.</p>
  ${ancien.length ? `<h2>Derniers contrôles</h2><ol>${ancien.map(a => `<li class="row" style="justify-content:space-between"><span>${a.quand}</span><b>${a.ok} sur ${a.reps}${a.note == null ? '' : ', note ' + a.note}</b></li>`).join('')}</ol>` : ''}</div>`;
  $('#tx').onchange = e => change(e.target.value);
  $('#tv').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) lancer(f) };
  const erreur = t => { ouvrir(el, { exo, ancien, couleur, change, fini }); $('#te').textContent = t };
  async function lancer(fichier) {
    const moi = ++jeton, actif = () => moi === jeton && el.isConnected, avant = $('#tz').innerHTML; let verrou;
    $('#tx').disabled = true;
    $('#tz').innerHTML = `<h2 id="ts" role="status">Préparation</h2><div class="bar"><i id="tb" style="width:0"></i></div><canvas id="tc" style="width:100%;border-radius:18px;margin-top:16px;display:block"></canvas><p style="text-align:center"><button class="link" id="ta">Annuler</button></p>`;
    $('#ta').onclick = () => { fermer(); ouvrir(el, { exo, ancien, couleur, change, fini }) };
    try { verrou = await navigator.wakeLock?.request('screen') } catch {}
    const v = document.createElement('video');
    try {
      let pose; try { pose = await charger(mo => { if (actif() && $('#ts')) { $('#ts').textContent = `Chargement de l’outil : ${mo.toFixed(0)} Mo sur 15`; $('#tb').style.width = Math.min(100, mo / 14.7 * 100) + '%' } }) }
      catch (e) { console.error(e); if (actif()) erreur('L’outil d’analyse n’a pas pu se charger. Il faut du réseau la première fois. Réessaie.'); return }
      if (!actif()) return;
      Object.assign(v, { muted: true, playsInline: true, preload: 'auto', src: url = URL.createObjectURL(fichier) });
      try { if (v.readyState < 1) await attend(v, 'loadedmetadata', 20000); await v.play().then(() => v.pause()).catch(() => {}); if (v.readyState < 2) await attend(v, 'loadeddata') } catch { if (actif()) erreur('Cette vidéo ne peut pas être lue ici. Essaie avec une autre.'); return }
      if (!(v.duration > 1)) return erreur('Cette vidéo est trop courte.');
      if (v.duration > MAX + 1) return erreur(`Cette vidéo dure ${Math.round(v.duration)} secondes. Raccourcis-la à ${MAX} secondes dans Photos.`);
      const c = $('#tc'), k = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight)), W = c.width = Math.round(v.videoWidth * k), Ht = c.height = Math.round(v.videoHeight * k), x = c.getContext('2d', { willReadFrequently: true });
      c.style.maxHeight = '55vh'; c.style.objectFit = 'contain';
      const N = Math.floor((v.duration - .05) * FPS), frames = []; dernier += 1000; const t0 = dernier;
      for (let i = 0; i < N; i++) {
        const t = i / FPS; try { await aller(v, t) } catch { if (!actif()) return; continue } if (!actif()) return;
        x.drawImage(v, 0, 0, W, Ht); const r = pose.detectForVideo(c, dernier = t0 + t * 1000), l = r.landmarks[0];
        const p = l ? l.map(q => [q.x * W, q.y * Ht, q.visibility ?? 1]) : null; frames.push({ t, p, h: Ht });
        if (p) corps(x, p, W, couleur);
        if (i % 3 === 0) { $('#ts').textContent = `Analyse : ${Math.round(i / N * 100)} %`; $('#tb').style.width = i / N * 100 + '%'; await new Promise(r => setTimeout(r)) }
      }
      const R = analyse(frames, exo); if (R.erreur) return erreur(R.erreur);
      const bon = R.reps.filter(r => r.ok).length; if (!R.doute) fini({ exo, reps: R.reps.length, ok: bon, note: R.note }); resultat(R, bon, v, x, W, Ht, actif);
    } finally { verrou?.release?.() }
  }
  function resultat(R, bon, v, x, W, H, actif) {
    const n = R.reps.length, c = x.canvas, bilan = E.ck.map((k, j) => ({ k, vs: R.reps.map(r => r.ck[j].v), ok: R.reps.filter(r => r.ck[j].ok).length })).sort((a, b) => a.ok - b.ok), pire = bilan[0];
    $('#tx').disabled = false;
    $('#tz').innerHTML = `<h2 style="font-size:28px">${n} répétition${n > 1 ? 's' : ''}, ${bon} réussie${bon > 1 ? 's' : ''}</h2>${R.doute ? '' : `<div class="figs"><span><b>${R.note}</b>note sur 100</span><span><b>${bon}/${n}</b>réussies</span><span><b>${R.perte === null ? '–' : R.perte >= 20 ? '−' + R.perte + ' %' : 'stable'}</b>vitesse à la fin</span></div>`}${R.doute ? '<div class="notice"><b>Résultat peu fiable, non enregistré.</b> Le squelette dessiné ne suit pas bien ton corps. Refais la vidéo bien de profil, sans rien devant toi et avec assez de lumière.</div>' : pire.ok < n ? `<p><b>À corriger en premier :</b> ${pire.k.cue}</p>` : '<p>Tous les contrôles sont bons sur toute la série.</p>'}${!R.doute && R.perte >= 20 ? `<p><b>Tu ralentis :</b> ta dernière répétition est ${R.perte} % plus lente que les premières. C’est un signe de fatigue. Si ta technique se dégrade aussi, arrête la série un peu plus tôt.</p>` : ''}
    <div id="th"></div><div class="seg" role="group" aria-label="Répétitions" style="flex-wrap:wrap;margin-top:12px">${R.reps.map((r, i) => `<button data-r="${i}" style="flex:1 0 56px">${i + 1}${r.ok ? '' : ' !'}</button>`).join('')}</div><p class="soft small" style="margin-top:8px">Le point d’exclamation signale une répétition à corriger.</p><p class="soft small" id="tg"></p><div id="tr"></div>
    <h2>Le film de la série</h2><p class="soft small">Angle ${{ genou: 'du genou', hanche: 'de la hanche', coude: 'du coude', epaule: 'de l’épaule' }[E.sig]} au fil du temps. Des courbes régulières montrent une série régulière.</p><div id="tk"></div>
    <h2>Sur toute la série</h2>${bilan.map(b => `<div class="act"><b>${b.k.nom}</b><span>${b.vs[0] === null ? 'non mesuré' : b.ok + ' sur ' + n}</span><div class="t"><i style="width:${b.vs[0] === null ? 0 : b.ok / n * 100}%;background:${couleur}"></i></div><span class="soft small" style="grid-column:1/-1">${b.vs[0] === null ? 'Tes pieds sortent de l’image.' : `Mesuré : ${plage(b.vs, b.k.f)}. Visé : ${b.k.but}.`}</span></div>`).join('')}
    <p class="soft small">Ce sont des estimations faites avec une seule caméra. Elles ne voient ni un dos arrondi, ni une torsion, ni un genou qui rentre. La vitesse est calculée à ${FPS} images par seconde : un écart de moins de 20 % ne veut rien dire. Les seuils sont des repères généraux, pas un avis médical.</p><button class="btn main wide" id="tn">Analyser une autre vidéo</button>`;
    c.style.marginTop = 0; $('#th').append(c); $('#tn').onclick = () => change(exo);
    const mieux = R.reps.reduce((a, r, i) => r.note > R.reps[a].note ? i : a, 0); let vue = 0; const voir = async i => {
      const r = R.reps[i], q = ++vue; $('#tz').querySelectorAll('[data-r]').forEach((b, j) => b.setAttribute('aria-pressed', j === i));
      $('#tk').innerHTML = courbe(R, i);
      const fant = i !== mieux && !R.doute; $('#tg').innerHTML = `Points orange : trajet ${{ ha: 'de la hanche', po: 'de la main', ep: 'de l’épaule' }[E.trace]}.${fant ? ` Silhouette blanche : ta meilleure répétition, la ${mieux + 1}.` : ''}`;
      $('#tr').innerHTML = `<h2>Répétition ${i + 1}${R.doute ? '' : `, note ${r.note}`}</h2><ol>${E.ck.map((k, j) => `<li><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><b>${k.nom}</b><span style="white-space:nowrap">${r.ck[j].v === null ? 'non mesuré' : k.f(r.ck[j].v) + ', ' + (r.ck[j].ok ? 'bon' : '<b>à corriger</b>')}</span></div>${r.ck[j].ok ? '' : `<span class="soft">${k.cue}</span>`}</li>`).join('')}</ol>`;
      try { await aller(v, r.t) } catch {} if (q === vue && actif()) { x.drawImage(v, 0, 0, W, H);
        if (fant) { const a = r.f.p[NOMS[E.ancre] + R.d], b = R.reps[mieux].f.p, o = b[NOMS[E.ancre] + R.d]; x.globalAlpha = .6; corps(x, b.map(q => [q[0] + a[0] - o[0], q[1] + a[1] - o[1], q[2]]), W, '#ffffff'); x.globalAlpha = 1 }
        corps(x, r.f.p, W, couleur); for (const q of r.trace) { x.beginPath(); x.arc(q[0], q[1], Math.max(2, W / 170), 0, 7); x.fillStyle = '#ff9d2e'; x.fill(); x.lineWidth = 1.5; x.strokeStyle = '#121413'; x.stroke() } }
    };
    $('#tz').querySelectorAll('[data-r]').forEach((b, i) => b.onclick = () => voir(i));
    voir(Math.max(0, R.reps.findIndex(r => !r.ok))); scrollTo(0, 0);
  }
}
/* courbe de l'angle, une bande par répétition */
const courbe = (R, i) => { const L = R.courbe, W = 340, H = 130, t0 = L[0][0], T = L.at(-1)[0] - t0 || 1, ys = L.map(p => p[1]), b = Math.floor(Math.min(...ys) / 10) * 10, h = Math.ceil(Math.max(...ys) / 10) * 10, X = t => 34 + (t - t0) / T * (W - 40), Y = v => 10 + (h - v) / (h - b) * (H - 34);
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;display:block" role="img" aria-label="Angle de ${b} à ${h} degrés sur ${R.reps.length} répétitions">${R.reps.map((r, k) => { const u = X(r.i[0]), v = X(r.i[2]); return `<rect x="${u + 1}" y="6" width="${Math.max(2, v - u - 2)}" height="${H - 26}" rx="6" fill="${k === i ? '#414644' : '#272a29'}"/><text x="${(u + v) / 2}" y="${H - 5}" text-anchor="middle" font-size="12" font-weight="600" fill="${k === i ? '#f4f6f5' : '#a6adaa'}">${k + 1}</text>` }).join('')}${[h, b].map(v => `<text x="28" y="${Y(v) + 4}" text-anchor="end" font-size="12" fill="#a6adaa">${v}°</text>`).join('')}<path d="${L.map((p, k) => (k ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('')}" fill="none" stroke="#b9f23c" stroke-width="2" stroke-linejoin="round"/></svg>` };
/* ---------- Écran du comptage en direct ----------
   o : { exo, nom, but, dire(texte), bip(ok), fini({reps, ok, note}), quitter() }. L'image reste dans la mémoire du téléphone, rien n'est enregistré. */
function direct(o) {
  fermer(); const moi = ++jeton, actif = () => moi === jeton, E = EXOS[o.exo], el = document.createElement('section'), $ = s => el.querySelector(s); el.className = 'direct'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Comptage en direct');
  el.innerHTML = `<canvas id="dc"></canvas><div class="dh"><button class="rond" id="dq" aria-label="Fermer"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><b>${o.nom}</b><button class="rond" id="dv" aria-label="Changer de caméra"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11a8 8 0 0114-4l2 2M20 4v5h-5M20 13a8 8 0 01-14 4l-2-2M4 20v-5h5"/></svg></button></div>
  <div class="db"><div class="dn"><span id="dr">0</span>${o.but ? `<small>sur ${o.but}</small>` : ''}</div><div class="bar"><i id="dp" style="width:0"></i></div><p id="ds" role="status">Préparation</p><button class="btn main wide" id="df">Terminer la série</button></div>`;
  document.body.append(el);
  const cv = $('#dc'), x = cv.getContext('2d', { willReadFrequently: true }), v = Object.assign(document.createElement('video'), { muted: true, playsInline: true, autoplay: true }); v.setAttribute('playsinline', '');
  let flux, verrou, cote = 'user', reps = [], tour, n = 0, dernierMot = '', motA = -99, corrige = -9, K = compteur(o.exo), debut = 0, t0 = 0, images = 0, lent = false;
  const statut = t => { if ($('#ds').textContent !== t) $('#ds').textContent = t };
  const parler = (t, pause = 6) => { const a = performance.now() / 1000; if (t === dernierMot && a - motA < pause) return; dernierMot = t; motA = a; o.dire(t) };
  const stop = () => { flux?.getTracks().forEach(q => q.stop()); flux = null; v.srcObject = null };
  const camera = async () => {
    stop(); statut('Ouverture de la caméra');
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(Error(), { name: 'Absent' });
      const f = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: cote, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } }); if (!actif() || document.hidden) { f.getTracks().forEach(q => q.stop()); return false }
      flux = f; v.srcObject = f; await v.play().catch(() => {}); return true;
    } catch (e) { if (actif()) statut(e.name === 'NotAllowedError' ? 'Caméra refusée. Ferme cet écran, relance le comptage et choisis Autoriser. Si rien ne s’affiche, regarde dans Réglages de l’iPhone, rubrique Safari, puis Appareil photo.' : e.name === 'Absent' ? 'Cet appareil ne donne pas accès à la caméra ici.' : 'La caméra ne s’ouvre pas. Ferme les autres applications qui l’utilisent, puis réessaie.'); return false }
  };
  const visible = () => { if (document.hidden) stop(); else if (!flux && debut) camera(); if (!document.hidden) garder() };
  const garder = async () => { try { const w = await navigator.wakeLock?.request('screen'); if (!actif()) return w?.release(); verrou = w } catch {} };
  couper = () => { couper = null; jeton++; clearTimeout(tour); stop(); verrou?.release?.(); document.removeEventListener('visibilitychange', visible); el.remove() };
  document.addEventListener('visibilitychange', visible);
  const bilan = () => { const l = reps.length, r = { exo: o.exo, reps: l, ok: reps.filter(q => q.ok).length, note: l ? Math.round(reps.reduce((a, q) => a + q.note, 0) / l) : null }; fermer(); o.fini(r) };
  $('#dq').onclick = () => { fermer(); o.quitter?.() }; $('#df').onclick = () => reps.length ? bilan() : (fermer(), o.quitter?.());
  $('#dv').onclick = () => { cote = cote === 'user' ? 'environment' : 'user'; K = compteur(o.exo); camera() };
  garder();
  (async () => {
    const vue = camera(); let pose;
    try { pose = await charger(mo => { if (actif() && flux) statut(`Chargement de l’outil : ${mo.toFixed(0)} Mo sur 15`) }) } catch (e) { console.error(e); if (actif()) statut('L’outil de détection n’a pas pu se charger. Il faut du réseau la première fois.'); return }
    if (!await vue || !actif()) return; debut = performance.now() / 1000; t0 = debut; dernier += 1000; const base = dernier - performance.now();
    const pas = () => {
      if (!actif()) return; tour = setTimeout(pas, 15); if (!flux || v.readyState < 2 || !v.videoWidth) return;
      const k = Math.min(1, 480 / Math.max(v.videoWidth, v.videoHeight)), W = Math.round(v.videoWidth * k), H = Math.round(v.videoHeight * k); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H }
      cv.style.transform = cote === 'user' ? 'scaleX(-1)' : ''; x.drawImage(v, 0, 0, W, H);
      const t = performance.now() / 1000, l = pose.detectForVideo(cv, dernier = Math.max(dernier + 1, base + performance.now())).landmarks[0], p = l?.map(q => [q.x * W, q.y * H, q.visibility ?? 1]), R = K.pousser(p, t);
      if (p) corps(x, p, W, R.etat === 'absent' ? '#a6adaa' : '#b9f23c');
      if (++images === 40) lent = images / (t - t0) < 5;
      $('#dp').style.width = (R.avance || 0) * 100 + '%';
      if (R.rep) {
        reps.push(R.rep); n = reps.length; $('#dr').textContent = n; o.bip(R.rep.ok); const fin = o.but && n >= o.but, dit = R.rep.cue && n - corrige >= 3; if (dit) corrige = n;
        parler(fin ? n + '. Série terminée' : dit ? n + '. ' + R.rep.cue : String(n), 0); statut(R.rep.ok ? 'Bonne répétition' : R.rep.cue); if (fin) { tour && clearTimeout(tour); tour = setTimeout(bilan, 900) } return;
      }
      if (R.court) { statut('Pas comptée : va plus loin dans le mouvement.'); parler('Plus loin', 4) }
      else if (R.etat === 'absent') { statut(`Je ne te vois pas assez. Recule, ${E.face ? 'face à' : 'de profil par rapport à'} la caméra.`); if (t - debut > 6) parler('Je ne te vois pas assez', 15) }
      else if (R.etat === 'attente') statut(E.sol ? 'Mets-toi en position au sol.' : 'Mets-toi en position de départ.');
      else if (!R.profil) statut('Tourne-toi de profil.');
      else if (!n) { statut(lent ? 'C’est parti. Va lentement : ce téléphone analyse peu d’images par seconde.' : 'C’est parti'); parler('C’est parti', 1e9) }
    };
    pas();
  })();
}
const plage = (l, f) => { const a = f(Math.min(...l)), b = f(Math.max(...l)); return a === b ? a : 'de ' + a + ' à ' + b };
const OS = [[11, 13], [13, 15], [12, 14], [14, 16], [11, 12], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32]];
const corps = (x, p, W, col) => { x.lineCap = 'round'; for (const [c, l] of [['#1d1424', W / 70], [col, W / 130]]) { x.strokeStyle = c; x.lineWidth = Math.max(2, l); x.beginPath(); for (const [a, b] of OS) if (p[a][2] > .4 && p[b][2] > .4) { x.moveTo(p[a][0], p[a][1]); x.lineTo(p[b][0], p[b][1]) } x.stroke() } };
return { EXOS, analyse, compteur, ouvrir, direct, fermer };
})();
