/* Démonstrations animées : un personnage 3D, animé par des positions clés.
   Chaque pose donne la position du bassin, du buste, des mains et des pieds (en mètres) ;
   les coudes et les genoux sont calculés (cinématique inverse).
   Repère : x = gauche du personnage, y = haut, z = devant lui. */
import * as T from './three.module.min.js';
const V = (a, b, c) => new T.Vector3(a, b, c), rad = Math.PI / 180;
const CUISSE = .44, TIBIA = .43, BRAS = .29, AVANT = .265;

/* ---------- Poses ---------- */
const DEBOUT = { h: [0, .94, 0], pe: [0, 0, 0], ch: [0, 0, 0], te: [0, 0, 0], ml: [.27, .86, .05], mr: [-.27, .86, .05], pl: [.12, .07, 0], pr: [-.12, .07, 0], al: [0, 12, 0], ar: [0, -12, 0], gl: [.15, 0, 1], gr: [-.15, 0, 1], cl: [.4, -.3, -1], cr: [-.4, -.3, -1] };
const P = (o, b = DEBOUT) => ({ ...b, ...o });
const sym = o => { const r = { ...o }, m = v => [-v[0], ...v.slice(1)], a = v => [v[0], -v[1], -v[2]]; for (const [l, d, f] of [['ml', 'mr', m], ['pl', 'pr', m], ['al', 'ar', a], ['gl', 'gr', m], ['cl', 'cr', m]]) if (o[l]) r[d] = f(o[l]); return r };
const S = (o, b) => P(sym(o), b);
const inv = p => { const m = v => [-v[0], v[1], v[2]], a = v => [v[0], -v[1], -v[2]]; return { h: m(p.h), pe: a(p.pe), ch: a(p.ch), te: a(p.te), ml: m(p.mr), mr: m(p.ml), pl: m(p.pr), pr: m(p.pl), al: a(p.ar), ar: a(p.al), gl: m(p.gr), gr: m(p.gl), cl: m(p.cr), cr: m(p.cl) } };
const lisse = t => t * t * (3 - 2 * t);
const mix = (a, b, t) => { const r = {}; for (const k in a) r[k] = Array.from({ length: Math.max(a[k].length, b[k].length) }, (_, i) => (a[k][i] || 0) + ((b[k][i] || 0) - (a[k][i] || 0)) * t); return r };
/* suite de positions clés : [[pose, durée de maintien, durée vers la suivante], ...] */
const cles = l => { const tot = l.reduce((s, x) => s + x[1] + x[2], 0); return t => { t %= tot; for (let i = 0; ; i++) { const [p, m, d] = l[i]; if (t < m) return p; t -= m; if (t < d) return mix(p, l[(i + 1) % l.length][0], lisse(t / d)); t -= d } } };
const aller = (a, b, d = 1.3, r = 1.6, m = .35) => cles([[a, .3, d], [b, m, r]]);
const tenir = (p, dx = .012) => t => { const s = Math.sin(t * 1.6) * dx, q = { ...p, h: [p.h[0], p.h[1], p.h[2]] }; q.ch = [p.ch[0] + s * 90, p.ch[1], p.ch[2]]; return q };

/* marche et course : cycle de jambes */
const cycle = (f, pas, leve, buste, rebond, bras) => t => {
  const w = t * f * 2 * Math.PI, jambe = a => { const s = Math.sin(a), c = Math.cos(a), up = Math.max(0, c); return { p: [0, .08 + leve * up * (s < 0 ? 1 : .55) + (s < -.6 ? .05 : 0), s * pas - .02 * buste / 10], a: [s < 0 ? -s * 45 + up * 25 : -s * 14, 0, 0] } };
  const l = jambe(w), r = jambe(w + Math.PI), y = .93 - pas * .13 + rebond * Math.abs(Math.sin(w)), sw = Math.sin(w), hz = buste / 100;
  const main = s => bras ? [.2, 1.13 + .14 * s, .16 + .26 * s] : [.26, .9 + .03 * Math.abs(s), .04 + .24 * s];
  const a = main(-sw), b = main(sw);
  return P({ h: [0, y, hz], pe: [buste * .5, -sw * 6, 0], ch: [buste, sw * 9, 0], te: [-buste * .7, -sw * 6, 0], ml: [a[0], a[1], a[2] + hz], mr: [-b[0], b[1], b[2] + hz], pl: [.09, ...l.p.slice(1)], pr: [-.09, ...r.p.slice(1)], al: l.a, ar: r.a });
};
/* danse : une position des pieds par temps, le bassin suit l'appui */
const danse = (temps, bpm, o = {}) => t => {
  const b = t * bpm / 60, n = temps.length, i = Math.floor(b) % n, u = Math.min(1, (b % 1) / .55), A = temps[i], B = temps[(i + 1) % n], e = lisse(u);
  const pied = k => { const a = A[k], c = B[k], bouge = Math.hypot(a[0] - c[0], a[1] - c[1]) + Math.abs((a[2] || 0) - (c[2] || 0)) > .01; const y = (a[2] || 0) + ((c[2] || 0) - (a[2] || 0)) * e; return [a[0] + (c[0] - a[0]) * e, .07 + y + (bouge ? Math.sin(u * Math.PI) * .05 : 0), a[1] + (c[1] - a[1]) * e] };
  const pl = pied('l'), pr = pied('r'), ap = (A.a ?? 0) + ((B.a ?? 0) - (A.a ?? 0)) * e, cx = (pl[0] + pr[0]) / 2, cz = (pl[2] + pr[2]) / 2, k = .5 + ap * .32;
  const x = cx * (1 - Math.abs(ap) * .6) + (ap > 0 ? pl[0] : pr[0]) * Math.abs(ap) * .6, y = .895 + Math.sin(b * 2 * Math.PI) * .012, bw = Math.sin(b * Math.PI);
  const m = o.bras ? o.bras(b, bw) : { l: [.24, 1.12 + bw * .06, .22 + bw * .12], r: [-.24, 1.12 - bw * .06, .22 - bw * .12] };
  return P({ h: [x, y, cz], pe: [4, bw * 8, ap * 9], ch: [3, -bw * 8, -ap * 5], te: [0, 0, ap * 3], pl, pr, al: [pl[1] > .1 ? 25 : 0, 10, 0], ar: [pr[1] > .1 ? 25 : 0, -10, 0], ml: [x + m.l[0], m.l[1], cz + m.l[2]], mr: [x + m.r[0], m.r[1], cz + m.r[2]] });
};
const F = (l, r, a) => ({ l, r, a }), G = [.11, 0], Dr = [-.11, 0];
const mamboAv = [F(G, Dr, 0), F([.11, .3], Dr, .8), F([.11, .3], Dr, -.8), F(G, Dr, .5), F(G, Dr, 0), F(G, [-.11, -.3], -.8), F(G, [-.11, -.3], .8), F(G, Dr, -.5)];
const mamboCo = [F(G, Dr, 0), F([.42, 0], Dr, .8), F([.42, 0], Dr, -.8), F(G, Dr, .5), F(G, Dr, 0), F(G, [-.42, 0], -.8), F(G, [-.42, 0], .8), F(G, Dr, -.5)];
const place = [F([.11, 0, .12], Dr, -.9), F(G, [-.11, 0, .12], .9)];
const mereng = [F([.11, 0, .05], Dr, -1), F(G, [-.11, 0, .05], 1)];
const carre = [F([.02, .28], Dr, .8), F([.02, .28], [-.2, -.1], -.8), F([.24, -.1], [-.2, -.1], .8), F([.24, -.1], [-.11, .1], -.6)];
const tranquille = (f, bpm) => t => P(f(t * bpm / 60 * Math.PI));

/* positions au sol */
const QUATRE = S({ h: [0, .5, -.24], pe: [90, 0, 0], ch: [90, 0, 0], te: [-10, 0, 0], ml: [.17, .06, .3], pl: [.1, .07, -.68], al: [80, 0, 0], gl: [0, -1, .2], cl: [.5, 0, -1] });
const DOS = S({ h: [0, .12, 0], pe: [-90, 0, 0], ch: [-90, 0, 0], te: [8, 0, 0], ml: [.38, .05, -.05], pl: [.12, .07, .52], al: [0, 5, 0], gl: [0, 1, .2], cl: [1, .2, 0] });
const ASSIS = S({ h: [0, .13, -.35], pe: [-4, 0, 0], ch: [2, 0, 0], ml: [.2, .5, .1], pl: [.1, .09, .48], al: [-75, 0, 0], gl: [0, 1, .1], cl: [.7, -.4, -.6] });
const LARGE = { pl: [.2, .07, 0], al: [0, 15, 0], gl: [.3, 0, 1] };
const couche = S({ h: [0, 1, 0], pe: [90, 0, 0], ch: [90, 0, 0] });
/* nage : corps à l'horizontale, axe z */
const nage = (dos, ratt, planche) => t => {
  const w = t * 2.6, k = Math.sin(t * 13) * .1, y = 1, sg = dos ? -1 : 1; // sur le dos, la tête va vers -z
  const bras = (a, x) => { a = ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); const c = Math.cos(a), s = Math.sin(a); return dos ? [x * (1 + .3 * Math.abs(s)), y + s * .5, -.5 - c * .5] : [x * (1 + .15 * Math.abs(s)), y + (s > 0 ? s * .34 : s * .5), .5 + c * .52] };
  let ml, mr; if (planche) { ml = [.12, y + .03, 1.0]; mr = [-.12, y + .03, 1.0] } else if (ratt) { const c = (w / (2 * Math.PI)) % 2, u = c % 1 * 2 * Math.PI; ml = c < 1 ? bras(-u, .2) : [.14, y, 1.02]; mr = c >= 1 ? bras(-u, -.2) : [-.14, y, 1.02] } else { const d = -1; ml = bras(d * w, .2); mr = bras(d * w + Math.PI, -.2) }
  const roulis = planche ? 0 : Math.sin(w) * (ratt ? 8 : 20);
  return P({ h: [0, y - .02, 0], pe: [90 * sg, 0, 0, roulis * .4], ch: [(planche ? 80 : 88) * sg, 0, 0, roulis], te: [planche ? -35 : dos ? 5 : -5, -roulis * .8, 0], ml, mr, pl: [.08, y - .02 + k, -.84 * sg], pr: [-.08, y - .02 - k, -.84 * sg], al: [dos ? 25 : 150, 0, 0], ar: [dos ? 25 : 150, 0, 0], gl: [0, -sg, 0], gr: [0, -sg, 0], cl: [1, dos ? -.3 : .8, 0], cr: [-1, dos ? -.3 : .8, 0] });
};

/* ---------- Catalogue : a = animation, cam = [angle, hauteur, distance, visée y, visée z], e = élastique ---------- */
const COTE = [58, 12, 3.5, .88, 0], SOL = [68, 20, 2.9, .3, 0], FACE = [22, 10, 3.6, .9, 0], EAU = [62, 20, 3.4, .95, .15];
const D = {
  'Squat': { a: aller(S({ ...LARGE, ml: [.2, 1.44, .12], cl: [.3, -1, .3] }), S({ ...LARGE, h: [0, .5, -.24], pe: [32, 0, 0], ch: [30, 0, 0], te: [-22, 0, 0], ml: [.2, .93, .16], gl: [.45, .1, 1], cl: [.3, -1, .4] }), 1.8, 1.2), cam: COTE, e: [['ml', 'pl'], ['mr', 'pr']] },
  'Tirage assis': { a: aller(S({ ml: [.1, .42, .3], ch: [10, 0, 0], cl: [.6, -.6, -.3] }, ASSIS), S({ ml: [.2, .4, -.18], ch: [-5, 0, 0], cl: [.3, .1, -1] }, ASSIS), 1, 1.6, .5), cam: [66, 16, 2.7, .4, 0], e: [['ml', 'pl', 'pr', 'mr']] },
  'Développé debout': { a: aller(S({ ml: [.24, 1.3, .2], cl: [1, -.3, -.5] }), S({ ml: [.13, 1.36, .58], cl: [1, -.5, 0] }), 1, 1.6), cam: [48, 10, 3.2, 1, 0], e: [['ml', 'dl', 'dr', 'mr']] },
  'Pont fessier': { a: aller(P({}, DOS), S({ h: [0, .36, .03], pe: [-118, 0, 0], ch: [-112, 0, 0], te: [25, 0, 0] }, DOS), 1, 1.5, .9), cam: SOL, e: [['tl', 'tr', 'boucle']] },
  'Écarté d’élastique': { a: aller(S({ ml: [.14, 1.4, .54], cl: [1, -.6, 0] }), S({ ml: [.68, 1.38, .16], cl: [.3, -.5, -1] }), 1.1, 1.6, .5), cam: [28, 10, 3.1, 1.05, 0], e: [['ml', 'mr']] },
  'Soulevé de terre': { a: aller(S({ ml: [.2, .82, .1] }), S({ h: [0, .82, -.26], pe: [62, 0, 0], ch: [66, 0, 0], te: [-30, 0, 0], ml: [.17, .42, .13], gl: [.1, 0, 1] }), 1.8, 1.2), cam: [72, 10, 3.4, .8, 0], e: [['ml', 'pl'], ['mr', 'pr']] },
  'Planche': { a: tenir(S({ h: [0, .3, -.05], pe: [82, 0, 0], ch: [80, 0, 0], te: [-15, 0, 0], ml: [.14, .05, .7], pl: [.09, .1, -.9], al: [85, 0, 0], gl: [0, -1, 0], cl: [.1, -1, -.2] })), cam: [74, 14, 3, .25, 0] },
  'Développé épaules': { a: aller(S({ ...LARGE, ml: [.27, 1.46, .1], cl: [.4, -1, .1] }), S({ ...LARGE, ml: [.18, 1.96, .02], cl: [1, -.2, .2] }), 1.1, 1.7), cam: [36, 6, 4, 1.05, 0], e: [['ml', 'pl'], ['mr', 'pr']] },
  'Flexion des bras': { a: aller(S({ ml: [.24, .87, .12], cl: [.2, -.4, -1] }), S({ ml: [.22, 1.33, .24], cl: [.15, -1, -.3] }), 1, 1.8), cam: [52, 10, 3.3, .95, 0], e: [['ml', 'pl'], ['mr', 'pr']] },
  'Extension des triceps': { a: aller(P({ ml: [.03, 1.33, .15], cl: [1, -.4, .1], mr: [-.2, 1.1, .26], cr: [-.4, -.4, -1] }), P({ ml: [.03, 1.33, .15], cl: [1, -.4, .1], mr: [-.27, .86, .06], cr: [-.4, -.4, -1] }), 1, 1.6), cam: [-30, 10, 3.1, 1.02, 0], e: [['ml', 'mr']] },
  'Pas latéraux': { a: (() => { const b = { h: [0, .76, -.12], pe: [24, 0, 0], ch: [24, 0, 0], te: [-18, 0, 0], ml: [.1, 1.12, .3], mr: [-.1, 1.12, .3], cl: [1, -.6, 0], cr: [-1, -.6, 0], gl: [.4, 0, 1], gr: [-.4, 0, 1] }; const q = (l, r, up) => P({ ...b, h: [(l + r) / 2, .76, -.12], ml: [(l + r) / 2 + .06, 1.12, .3], mr: [(l + r) / 2 - .06, 1.12, .3], pl: [l, .07 + (up === 1 ? .06 : 0), 0], pr: [r, .07 + (up === 2 ? .06 : 0), 0] }); return cles([[q(-.02, -.28), .2, .35], [q(.14, -.28, 1), 0, .35], [q(.3, -.28), .25, .35], [q(.3, -.12, 2), 0, .35], [q(.3, .04), .2, .35], [q(.3, -.12, 2), 0, .35], [q(.3, -.28), .25, .35], [q(.14, -.28, 1), 0, .35]]) })(), cam: [18, 10, 3.3, .75, 0], e: [['tl', 'tr', 'boucle']] },
  'Fente arrière': { a: aller(P({ ml: [.2, 1.43, .22], mr: [-.2, 1.43, .22], cl: [.3, -1, .3], cr: [-.3, -1, .3], h: [0, .93, .08], pl: [.1, .07, .1], pr: [-.1, .07, .02] }), P({ ml: [.2, 1.02, .02], mr: [-.2, 1.02, .02], cl: [.3, -1, .3], cr: [-.3, -1, .3], h: [0, .52, -.1], pe: [6, 0, 0], ch: [8, 0, 0], pl: [.1, .07, .32], pr: [-.1, .13, -.58], ar: [55, 0, 0], gr: [0, -.6, 1] }), 1.5, 1.2), cam: [70, 10, 3.5, .8, -.05], e: [['ml', 'pl', 'mr']] },

  'Chat et vache': { a: cles([[S({ ch: [116, 0, 0], pe: [62, 0, 0], h: [0, .53, -.22], te: [40, 0, 0], cl: [.3, 0, -1] }, QUATRE), .7, 1.6], [S({ ch: [66, 0, 0], pe: [112, 0, 0], h: [0, .48, -.22], te: [-35, 0, 0] }, QUATRE), .7, 1.6]]), cam: SOL },
  'Posture de l’enfant': { a: tenir(S({ h: [0, .27, -.42], pe: [102, 0, 0], ch: [106, 0, 0], te: [10, 0, 0], ml: [.16, .05, .55], pl: [.1, .06, -.52], al: [88, 0, 0], gl: [.15, -.2, 1], cl: [1, .3, 0] })), cam: [66, 20, 2.6, .15, 0] },
  'Inclinaison du buste': { a: aller(P({ mr: [-.24, 1.98, 0], cr: [-1, 0, 0], ml: [.21, .95, .02], cl: [1, 0, -.4] }), P({ h: [-.05, .93, 0], pe: [0, 0, 6], ch: [0, 0, -30], te: [0, 0, -10], mr: [.32, 1.88, .02], cr: [-.6, 1, 0], ml: [.27, .8, .04], cl: [1, .1, -.3] }), 1.6, 1.6, 2), cam: [10, 6, 3.9, 1.05, 0] },
  'Rotation du dos au sol': { a: aller(S({ ml: [.68, .06, -.42], pl: [.1, .1, .42] }, DOS), S({ ml: [.68, .06, -.42], pe: [-90, 0, 0, 62], pl: [.36, .08, .36], pr: [.3, .2, .4], gl: [1, .1, -.3], gr: [1, .5, -.3], te: [5, -35, 0] }, DOS), 1.8, 1.8, 2), cam: [35, 38, 2.9, .15, -.1] },
  'Grande extension': { a: aller(S({ ml: [.24, 1.6, .12], cl: [1, -.2, 0] }), S({ ml: [.1, 2.03, -.02], ch: [-4, 0, 0], te: [-14, 0, 0], h: [0, .97, 0], pl: [.12, .11, 0], al: [22, 8, 0], cl: [1, 0, .2] }), 1.8, 1.8, 1.8), cam: [34, 6, 4, 1.08, 0] },
  'Mollet': { a: aller(P({ h: [0, .88, -.08], pe: [8, 0, 0], ch: [8, 0, 0], ml: [.17, 1.36, .5], mr: [-.17, 1.36, .5], cl: [.4, -1, 0], cr: [-.4, -1, 0], pl: [.1, .07, -.48], pr: [-.1, .07, .12], al: [0, 0, 0] }), P({ h: [0, .84, .02], pe: [16, 0, 0], ch: [16, 0, 0], ml: [.17, 1.36, .5], mr: [-.17, 1.36, .5], cl: [.4, -1, 0], cr: [-.4, -1, 0], pl: [.1, .07, -.48], pr: [-.1, .07, .16], al: [0, 0, 0] }), 1.4, 1.4, 2.5), cam: [76, 10, 3.5, .88, 0], mur: .56 },
  'Quadriceps': { a: aller(P({ pl: [.1, .3, -.38], al: [95, 0, 0], ml: [.2, .72, -.2], mr: [-.55, 1.15, .15], cr: [-.3, -1, 0], h: [-.03, .94, 0] }), P({ pl: [.11, .56, -.3], al: [150, 0, 0], gl: [.05, -1, .15], ml: [.17, .66, -.3], cl: [.5, .2, -1], mr: [-.6, 1.25, .12], cr: [-.3, -1, 0], h: [-.03, .94, .02], pe: [-4, 0, 0] }), 1.4, 1.4, 2.5), cam: [64, 8, 3.5, .9, 0] },
  'Arrière de la cuisse': { a: aller(P({ h: [0, .92, -.1], pl: [.1, .09, .42], al: [-28, 0, 0], pr: [-.1, .07, -.12], ml: [.19, .96, .08], mr: [-.19, .96, .08], cl: [1, 0, -.6], cr: [-1, 0, -.6] }), P({ h: [0, .84, -.26], pe: [42, 0, 0], ch: [46, 0, 0], te: [-14, 0, 0], pl: [.1, .09, .42], al: [-30, 0, 0], pr: [-.1, .07, -.12], ml: [.14, .7, .18], mr: [-.18, .72, .02], cl: [1, .2, -.6], cr: [-1, .2, -.6] }), 1.6, 1.4, 2.4), cam: [72, 10, 3.4, .8, 0] },
  'Fessier': { a: aller(P({ pr: [-.1, .07, .42], pl: [-.12, .42, .25], gl: [1, .35, .3], al: [0, 60, 0] }, DOS), P({ h: [0, .13, 0], pe: [-98, 0, 0], pr: [-.12, .62, .22], ar: [-20, 0, 0], pl: [-.14, .56, .0], gl: [1, .3, -.1], al: [0, 60, 0], ml: [.02, .52, .02], mr: [-.24, .5, .04], cl: [1, .2, 0], cr: [-1, .2, 0], gr: [0, .4, -1] }, DOS), 1.5, 1.5, 2.5), cam: [48, 24, 2.8, .25, -.1] },
  'Poitrine': { a: aller(S({ ml: [.06, .86, -.2], cl: [1, 0, -.8] }), S({ ml: [.05, 1.0, -.36], ch: [-9, 0, 0], te: [-8, 0, 0], cl: [1, .1, -.6] }), 1.4, 1.4, 2), cam: [112, 10, 3.2, 1.02, 0] },
  'Fente basse': { a: aller(P({ h: [0, .58, -.05], pl: [.1, .07, .36], pr: [-.1, .07, -.5], ar: [88, 0, 0], gr: [0, -1, .25], ml: [.15, .56, .3], mr: [-.05, .58, .28], cl: [1, .2, -.4], cr: [-1, .2, -.4] }), P({ h: [0, .44, .1], pe: [-6, 0, 0], ch: [-4, 0, 0], pl: [.1, .07, .4], pr: [-.1, .07, -.62], ar: [88, 0, 0], gr: [0, -1, .1], ml: [.15, .54, .38], mr: [-.05, .56, .36], cl: [1, .2, -.4], cr: [-1, .2, -.4] }), 1.6, 1.6, 2.4), cam: [72, 12, 3.2, .6, -.05] },
  'Papillon': { a: aller(S({ h: [0, .12, -.15], pl: [.05, .07, .22], al: [0, 80, 0], gl: [1, .55, .3], ml: [.07, .14, .26], cl: [1, .4, -.3] }, ASSIS), S({ h: [0, .12, -.15], pe: [8, 0, 0], ch: [16, 0, 0], pl: [.05, .07, .22], al: [0, 80, 0], gl: [1, .12, .3], ml: [.07, .14, .26], cl: [1, .4, -.3] }, ASSIS), 1.6, 1.6, 2), cam: [30, 18, 2.5, .38, 0] },
  'Genoux à la poitrine': { a: aller(S({ pl: [.1, .42, .36], al: [10, 0, 0], ml: [.2, .5, .06] }, DOS), S({ h: [0, .14, 0], pe: [-108, 0, 0], ch: [-88, 0, 0], te: [18, 0, 0], pl: [.09, .42, .14], al: [10, 0, 0], gl: [.1, .5, -1], ml: [.12, .5, .0], cl: [1, .3, 0] }, DOS), 1.5, 1.5, 2.4), cam: [62, 18, 2.7, .25, -.1] },

  'Marche': { a: cycle(.95, .27, .07, 3, .02, 0), cam: COTE, sol: 1.05 }, 'Course': { a: cycle(1.35, .34, .3, 9, .05, 1), cam: COTE, sol: 2.4 }, 'Vite': { a: cycle(1.65, .42, .42, 13, .07, 1), cam: COTE, sol: 3.8 }, 'Trot': { a: cycle(1.25, .22, .16, 6, .03, 1), cam: COTE, sol: 1.5 },
  'Crawl': { a: nage(), cam: EAU, eau: 1.02 }, 'Dos': { a: nage(1), cam: [118, 20, 3.4, .95, -.15], eau: 1.0 }, 'Crawl rattrapé': { a: nage(0, 1), cam: EAU, eau: 1.02 }, 'Jambes avec planche': { a: nage(0, 0, 1), cam: EAU, eau: 1.0, planche: 1 },

  'Marche rythmée': { a: danse(place, 120), cam: FACE }, 'Merengue': { a: danse(mereng, 112), cam: FACE },
  'Pas touché': { a: danse([F([.32, 0], [-.11, 0], .8), F([.32, 0], [.14, 0], .9), F([.11, 0], [-.32, 0], -.8), F([-.14, 0], [-.32, 0], -.9)], 110, { bras: (b, w) => ({ l: [.3 + .12 * Math.abs(w), 1.2, .25], r: [-.3 - .12 * Math.abs(w), 1.2, .25] }) }), cam: FACE },
  'Pas croisé': { a: danse([F([.45, 0], [-.11, 0], .8), F([.45, 0], [.2, -.2], -.7), F([.66, 0], [.2, 0], .8), F([.66, 0], [.48, 0], .6), F([.5, 0], [.1, 0], -.8), F([.0, -.2], [.1, 0], .7), F([0, 0], [-.3, 0], -.8), F([-.12, 0], [-.3, 0], -.6)], 104), cam: [15, 10, 4, .9, 0], cx: .15 },
  'Talons-fesses': { a: danse([F([.2, 0], [-.16, -.36, .42], .9), F([.16, -.36, .42], [-.2, 0], -.9)], 104, { bras: (b, w) => ({ l: [.22, 1.12, .34 - .18 * Math.abs(w)], r: [-.22, 1.12, .34 - .18 * Math.abs(w)] }) }), cam: [48, 10, 3.6, .9, 0] },
  'Mambo avant et arrière': { a: danse(mamboAv, 96), cam: [42, 14, 3.6, .88, 0] }, 'Mambo de côté': { a: danse(mamboCo, 96), cam: [14, 12, 3.7, .88, 0] },
  'Enchaînement': { a: danse([...mamboAv, ...mamboCo, ...mereng, ...mereng, ...mereng, ...mereng], 96), cam: [26, 12, 3.7, .88, 0] },
  'Improvisation': { a: danse([F([.32, 0], [-.11, 0], .8), F([.32, 0], [.14, 0], .9), F([.11, 0], [-.32, 0], -.8), F([-.14, 0], [-.32, 0], -.9), ...mamboAv.slice(0, 4), ...place, ...place], 112, { bras: (b, w) => ({ l: [.36, 1.5 + .28 * w, .15], r: [-.36, 1.5 - .28 * w, .15] }) }), cam: FACE },
  'Épaules': { a: tranquille(w => { const s = Math.sin(w); return { ch: [0, s * 14, s * 5], ml: [.27, .88 + .05 * s, .05 - .05 * s], mr: [-.27, .88 - .05 * s, .05 + .05 * s], te: [0, -s * 14, -s * 5], pl: [.17, .07, 0], pr: [-.17, .07, 0], h: [0, .92, 0] } }, 84), cam: [14, 6, 3.4, .98, 0] },
  'Cage thoracique': { a: tranquille(w => { const s = Math.sin(w / 2); return { ch: [0, 0, -s * 13], pe: [0, 0, s * 8], te: [0, 0, s * 13], ml: [.2 + s * .08, .97, .06], mr: [-.2 + s * .08, .97, .06], cl: [1, 0, -.5], cr: [-1, 0, -.5], pl: [.17, .07, 0], pr: [-.17, .07, 0], h: [0, .92, 0] } }, 84), cam: [8, 6, 3.4, .95, 0] },
  'Bassin': { a: tranquille(w => { const s = Math.sin(w / 2), c = Math.cos(w / 2), x = s * .08, z = c * .07; return { h: [x, .9, z], pe: [-c * 12, 0, s * 9], ch: [c * 5, 0, -s * 5], ml: [x + .2, .96, z + .04], mr: [x - .2, .96, z + .04], cl: [1, 0, -.5], cr: [-1, 0, -.5], pl: [.19, .07, 0], pr: [-.19, .07, 0] } }, 84), cam: [28, 8, 3.2, .92, 0] },
  'Carré': { a: danse(carre, 84), cam: [30, 16, 3.6, .86, 0] },
  'Bras et jambes': { a: danse(carre, 84, { bras: b => { const u = Math.floor(b) % 4, h = v => 1.05 + .85 * v, e = Math.sin(Math.PI * (b % 1)); return { l: [.26, h(u === 0 ? e : 0), .12], r: [-.26, h(u === 2 ? e : 0), .12] } } }), cam: [30, 12, 3.9, .98, 0] },
};
for (const [a, b] of Object.entries({ 'Fessier allongé': 'Fessier', 'Course facile': 'Trot', 'Lentement': 'Trot', 'Crawl régulier': 'Crawl' })) D[a] = D[b];
/* les noms génériques dépendent de l'activité */
const GEN = { course: { 'Échauffement': 'Trot', 'Retour au calme': 'Marche' }, natation: { 'Échauffement': 'Crawl', 'Retour au calme': 'Dos' } };
export const cle = (nom, act) => { const n = nom.replace(/, à (gauche|droite)$/, ''); return GEN[act]?.[n] || (D[n] ? n : null) };
export const noms = () => Object.keys(D);

/* ---------- Corps ---------- */
const profil = (pts, n = 22) => { const c = new T.CatmullRomCurve3(pts.map(([y, r]) => V(r, y, 0))); return new T.LatheGeometry(c.getPoints(28).map(p => new T.Vector2(Math.max(.0005, p.x), p.y)), n) };
const teinte = (g, f) => { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) f(p.getY(i), p.getX(i), p.getZ(i)).toArray(c, i * 3); g.setAttribute('color', new T.BufferAttribute(c, 3)); return g };
/* coupes du tronc : [avancement bassin->cou, demi-largeur, demi-épaisseur, décalage z] */
const COUPES = [[-.16, .02, .02, 0], [-.14, .1, .085, -.005], [-.08, .155, .115, -.012], [0, .168, .122, -.014], [.1, .152, .108, -.004], [.24, .13, .095, .004], [.36, .128, .094, .006], [.5, .146, .105, .008], [.66, .166, .118, .012], [.8, .176, .115, .006], [.9, .168, .098, -.002], [.97, .125, .08, -.008], [1.03, .07, .062, -.008], [1.1, .052, .054, 0], [1.2, .05, .052, .012]];
let ctx;
function scene() {
  if (ctx) return ctx;
  const r = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
  const s = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .1, 30), g = new T.Group(); s.add(g);
  s.add(new T.HemisphereLight('#ffffff', '#3a3436', 1.1)); const key = new T.DirectionalLight('#fff4ea', 2.6); key.position.set(2.2, 4, 3); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -1.8, right: 1.8, top: 2.4, bottom: -1.6 }); key.shadow.bias = -.0006; key.shadow.normalBias = .02; key.shadow.radius = 5; s.add(key);
  const rim = new T.DirectionalLight('#ff5a2a', 5), rim2 = new T.DirectionalLight('#ff5a2a', 2.2); rim.position.set(-3, 2.2, -3); rim2.position.set(3, 1.5, -3); s.add(rim, rim2);
  const sol = new T.Mesh(new T.CircleGeometry(3, 48), new T.ShadowMaterial({ opacity: .5 })); sol.rotation.x = -Math.PI / 2; sol.receiveShadow = true; s.add(sol);
  const peau = new T.Color('#c9bdb6'), noir = new T.Color('#26222a'), tenue = new T.Color('#ff4b1f');
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .58, metalness: .02 }), M = (geo, f, m = mat) => { const x = new T.Mesh(f ? teinte(geo, f) : geo, m); x.castShadow = x.receiveShadow = true; g.add(x); return x };
  const cP = () => peau, cN = () => noir, B = {};
  for (const k of 'lr') {
    B['cu' + k] = M(profil([[-.05, .02], [-.035, .066], [.03, .086], [.12, .087], [.25, .073], [.37, .056], [.44, .052], [.475, .036], [.49, .003]]), y => y < .23 ? noir : peau);
    B['ti' + k] = M(profil([[-.05, .003], [-.035, .036], [0, .052], [.07, .054], [.14, .057], [.24, .045], [.35, .033], [.42, .034], [.455, .025], [.47, .003]]), y => y > .36 ? noir : peau);
    B['br' + k] = M(profil([[-.055, .003], [-.04, .04], [0, .058], [.06, .053], [.15, .044], [.24, .036], [.29, .035], [.32, .022], [.33, .003]]), y => y < .04 ? tenue : peau);
    B['av' + k] = M(profil([[-.035, .003], [-.02, .026], [.02, .037], [.07, .04], [.16, .031], [.25, .023], [.27, .021], [.285, .003]]), cP);
    const m = new T.SphereGeometry(1, 18, 14); m.scale(.032, .058, .045); m.translate(0, .045, 0); B['ma' + k] = M(m, cP);
    const p = new T.SphereGeometry(1, 22, 16), q = p.attributes.position; for (let i = 0; i < q.count; i++) { let x = q.getX(i), y = q.getY(i), z = q.getZ(i); y = Math.max(y, -.62); q.setXYZ(i, x * (.043 + .008 * z), y * (.052 - .014 * z) - .024, z * .135 + .055) } p.computeVertexNormals(); B['pi' + k] = M(p, y => y < -.045 ? new T.Color('#efe9e4') : tenue);
  }
  const t = new T.SphereGeometry(1, 28, 22), tp = t.attributes.position; for (let i = 0; i < tp.count; i++) { const x = tp.getX(i), y = tp.getY(i), z = tp.getZ(i), bas = y < 0 ? 1 + y * .28 : 1; tp.setXYZ(i, x * .08 * bas, y * .118, z * .098 * (y < 0 ? 1 + y * .1 : 1) + (y < -.2 ? .012 : 0)) } t.computeVertexNormals(); B.tete = M(t, (y, x, z) => y > .035 + z * .45 || (z < -.03 && y > -.03) ? noir : peau);
  const N = 28, R = COUPES.length * 3, geo = new T.BufferGeometry(), idx = []; for (let i = 0; i < R - 1; i++) for (let j = 0; j < N; j++) { const a = i * N + j, b = i * N + (j + 1) % N; idx.push(a, b, a + N, b, b + N, a + N) } geo.setIndex(idx); geo.setAttribute('position', new T.BufferAttribute(new Float32Array(R * N * 3), 3)); const col = new Float32Array(R * N * 3);
  const crb = new T.CatmullRomCurve3(COUPES.map(c => V(c[1], c[2], c[3]))), crs = new T.CatmullRomCurve3(COUPES.map(c => V(c[0], 0, 0))), RG = Array.from({ length: R }, (_, i) => { const u = i / (R - 1), a = crb.getPoint(u), b = crs.getPoint(u); return [b.x, a.x, a.y, a.z] });
  RG.forEach(([s], i) => { for (let j = 0; j < N; j++) (s < .13 ? noir : s < 1.0 ? tenue : peau).toArray(col, (i * N + j) * 3) }); geo.setAttribute('color', new T.BufferAttribute(col, 3)); B.tronc = M(geo); B.tronc.frustumCulled = false;
  const elas = new T.MeshStandardMaterial({ color: '#ffd23f', roughness: .4, emissive: '#6b4a00', emissiveIntensity: .5 }), seg = Array.from({ length: 8 }, () => { const m = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 12), elas); m.castShadow = true; g.add(m); return m });
  const eau = new T.Mesh(new T.PlaneGeometry(9, 9, 60, 60), new T.MeshStandardMaterial({ color: '#0f8ea6', transparent: true, opacity: .42, roughness: .7, metalness: .1, side: T.DoubleSide, depthWrite: false })); eau.rotation.x = -Math.PI / 2; s.add(eau); s.fog = new T.Fog('#0d0b0c', 4.2, 6.6);
  const mur = new T.Mesh(new T.BoxGeometry(1.3, 2.1, .06), new T.MeshStandardMaterial({ color: '#4a434d', roughness: .9 })); mur.receiveShadow = true; g.add(mur);
  const pl = new T.Mesh(new T.BoxGeometry(.32, .04, .42), new T.MeshStandardMaterial({ color: '#ffd23f', roughness: .6 })); g.add(pl);
  const traits = Array.from({ length: 7 }, () => { const m = new T.Mesh(new T.PlaneGeometry(.5, .025), new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .14 })); m.rotation.x = -Math.PI / 2; m.rotation.z = Math.PI / 2; s.add(m); return m });
  return ctx = { r, s, cam, g, sol, rim, rim2, B, geo, RG, N, seg, eau, mur, pl, traits, tenue, noir, peau };
}
const HAUT = V(0, 1, 0), qe = a => new T.Quaternion().setFromEuler(new T.Euler(a[0] * rad, a[1] * rad, a[2] * rad, 'YXZ')).multiply(new T.Quaternion().setFromAxisAngle(HAUT, (a[3] || 0) * rad)); // 4e valeur : torsion autour de la colonne
const os = (m, a, b, l) => { const d = b.clone().sub(a), n = d.length(); m.position.copy(a); m.quaternion.setFromUnitVectors(HAUT, d.divideScalar(n || 1)); m.scale.set(1, n / l, 1) };
/* articulation à deux segments : renvoie le milieu (genou, coude) et l'extrémité atteinte */
const ik = (a, but, l1, l2, pole) => { const d = but.clone().sub(a); let n = d.length(); const max = (l1 + l2) * .998; d.normalize(); n = Math.min(max, Math.max(Math.abs(l1 - l2) + .02, n)); const x = (l1 * l1 - l2 * l2 + n * n) / (2 * n), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), p = pole.clone().addScaledVector(d, -pole.dot(d)); if (p.lengthSq() < 1e-6) p.set(0, 0, 1); p.normalize(); return [a.clone().addScaledVector(d, x).addScaledVector(p, h), a.clone().addScaledVector(d, n)] };
function poser(c, p, dm) {
  const { B } = c, h = V(...p.h), qp = qe(p.pe), qc = qe(p.ch), A = {};
  const taille = h.clone().add(V(0, .19, 0).applyQuaternion(qp)), cou = taille.clone().add(V(0, .32, 0).applyQuaternion(qc)), haut = V(0, .52 * .35, 0);
  // tronc : courbe de Bézier du bassin au cou, orientation interpolée
  const p1 = h.clone().add(haut.clone().applyQuaternion(qp)), p2 = cou.clone().sub(haut.clone().applyQuaternion(qc)), pos = c.geo.attributes.position, q = new T.Quaternion(), w = V(0, 0, 0);
  c.RG.forEach(([s, rx, rz, dz], i) => { const u = Math.min(1, Math.max(0, s)), v = 1 - u, o = h.clone().multiplyScalar(v ** 3).addScaledVector(p1, 3 * v * v * u).addScaledVector(p2, 3 * v * u * u).addScaledVector(cou, u ** 3); q.slerpQuaternions(qp, qc, lisse(u)); if (s < 0 || s > 1) o.add(w.set(0, (s < 0 ? s : s - 1) * .52, 0).applyQuaternion(q)); for (let j = 0; j < c.N; j++) { const a = j / c.N * 2 * Math.PI, ca = Math.cos(a), sa = Math.sin(a), e = .84, x = Math.sign(ca) * Math.abs(ca) ** e * rx, z = Math.sign(sa) * Math.abs(sa) ** e * rz + dz; w.set(-x, 0, z).applyQuaternion(q).add(o); pos.setXYZ(i * c.N + j, w.x, w.y, w.z) } }); pos.needsUpdate = true; c.geo.computeVertexNormals();
  const qt = qc.clone().multiply(qe(p.te)); B.tete.quaternion.copy(qt); B.tete.position.copy(cou).add(V(0, .05, .0).applyQuaternion(qc)).add(V(0, .118, .022).applyQuaternion(qt));
  for (const [k, s] of [['l', 1], ['r', -1]]) {
    const ep = cou.clone().add(V(s * .185, -.055, -.005).applyQuaternion(qc)), but = V(...p['m' + k]), [co, po] = ik(ep, but, BRAS, AVANT, V(...p['c' + k]).applyQuaternion(qe([0, p.ch[1], 0])));
    os(B['br' + k], ep, co, .29); os(B['av' + k], co, po, .265); B['ma' + k].position.copy(po); B['ma' + k].quaternion.setFromUnitVectors(HAUT, po.clone().sub(co).normalize());
    const ha = h.clone().add(V(s * .092, -.035, 0).applyQuaternion(qp)), [ge, ch] = ik(ha, V(...p['p' + k]), CUISSE, TIBIA, V(...p['g' + k]).applyQuaternion(qe([0, p.pe[1], 0])));
    os(B['cu' + k], ha, ge, .44); os(B['ti' + k], ge, ch, .43); B['pi' + k].position.copy(ch); B['pi' + k].quaternion.copy(qe(p['a' + k]));
    A['m' + k] = po.clone().add(po.clone().sub(co).normalize().multiplyScalar(.045)); A['p' + k] = ch.clone().add(V(0, -.05, .05).applyQuaternion(qe(p['a' + k]))); A['t' + k] = ha.clone().lerp(ge, .8); A['d' + k] = cou.clone().add(V(s * .17, -.14, -.135).applyQuaternion(qc));
  }
  let i = 0; const trait = (a, b, r) => { const m = c.seg[i++]; if (!m) return; m.visible = true; const d = b.clone().sub(a), n = d.length(); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(HAUT, d.normalize()); m.scale.set(r, n, r) };
  for (const l of dm.e || []) if (l[2] === 'boucle') { const a = A[l[0]], b = A[l[1]], u = V(0, 0, 1), o = b.clone().sub(a).normalize(), ax = V(...p.h).sub(a).normalize(); u.crossVectors(o, ax).normalize(); const e = o.multiplyScalar(-.07); for (const z of [.068, -.068]) trait(a.clone().addScaledVector(u, z).add(e), b.clone().addScaledVector(u, z).sub(e), .012); trait(a.clone().addScaledVector(u, .068).add(e), a.clone().addScaledVector(u, -.068).add(e), .012); trait(b.clone().addScaledVector(u, .068).sub(e), b.clone().addScaledVector(u, -.068).sub(e), .012) } else for (let j = 0; j < l.length - 1; j++) trait(A[l[j]], A[l[j + 1]], .009);
  while (i < c.seg.length) c.seg[i++].visible = false;
  if (dm.planche) c.pl.position.set(0, dm.eau + .01, 1.03);
}
let boucle = 0, actuel, memo = {};
/* image à l'instant t, avec un angle de caméra supplémentaire (doigt) */
function dessiner(c, dm, t, tour = 0) {
  poser(c, dm.a(t), dm); const [az, el, d, y, z] = dm.cam, a = (az + tour) * rad, e = el * rad, k = c.cam.aspect < 1 ? 1 / Math.max(.6, c.cam.aspect) : 1; c.cam.position.set((dm.cx || 0) + Math.sin(a) * Math.cos(e) * d * k, y + Math.sin(e) * d * k, z + Math.cos(a) * Math.cos(e) * d * k); c.cam.lookAt(dm.cx || 0, y, z);
  if (dm.eau) { const p = c.eau.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 5 + t * 2) * .012 + Math.sin(p.getY(i) * 7 - t * 3) * .012); p.needsUpdate = true; c.eau.geometry.computeVertexNormals(); c.eau.position.y = dm.eau }
  c.traits.forEach((m, i) => { m.visible = !!dm.sol; if (dm.sol) m.position.set((i % 2 ? .55 : -.55), .002, 2.4 - ((t * dm.sol + i * .7) % 4.9)) }); c.r.render(c.s, c.cam);
}
function preparer(c, dm, couleur, miroir) {
  c.g.scale.x = miroir ? -1 : 1; c.eau.visible = !!dm.eau; c.sol.visible = !dm.eau; c.mur.visible = !!dm.mur; if (dm.mur) c.mur.position.set(0, 1.05, dm.mur + .06); c.pl.visible = !!dm.planche;
  const n = new T.Color(couleur); if (!n.equals(c.tenue)) { for (const m of Object.values(c.B)) { const a = m.geometry.attributes.color; for (let i = 0; i < a.count; i++) if (Math.abs(a.getX(i) - c.tenue.r) + Math.abs(a.getY(i) - c.tenue.g) + Math.abs(a.getZ(i) - c.tenue.b) < .002) a.setXYZ(i, n.r, n.g, n.b); a.needsUpdate = true } c.tenue.copy(n) } c.rim.color.copy(n); c.rim2.color.copy(n);
}
export function arreter() { cancelAnimationFrame(boucle); actuel = null; ctx?.r.domElement.remove() }
/* place l'animation dans un élément ; glisser le doigt fait tourner la vue */
export function monter(el, nom, { couleur = '#ff4b1f', miroir = false, enPause = () => false } = {}) {
  arreter(); const dm = D[nom]; if (!dm) return false; const c = scene(), v = c.r.domElement; v.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:pan-y;cursor:grab'; v.setAttribute('role', 'img'); v.setAttribute('aria-label', 'Démonstration animée : ' + nom); el.append(v); preparer(c, dm, couleur, miroir);
  const moi = actuel = {}, id = nom + miroir; let t = memo.id === id ? memo.t : 0, av = 0, tour = 0, x0 = null, l = 0, h = 0; const calme = matchMedia('(prefers-reduced-motion:reduce)').matches;
  v.onpointerdown = e => { x0 = e.clientX; try { v.setPointerCapture(e.pointerId) } catch {} }; v.onpointermove = e => { if (x0 !== null) { tour -= (e.clientX - x0) * .6; x0 = e.clientX } }; v.onpointerup = v.onpointercancel = () => x0 = null;
  const pas = n => { if (moi !== actuel) return; if (!el.isConnected) return arreter(); boucle = requestAnimationFrame(pas); const dt = Math.min(.05, (n - av) / 1000 || 0); av = n; if (!enPause()) t += dt * (calme ? .4 : 1); memo = { id, t }; const w = el.clientWidth, z = el.clientHeight; if (!w || !z) return; if (w !== l || z !== h) { l = w; h = z; c.r.setSize(w, z, false); c.cam.aspect = w / z; c.cam.updateProjectionMatrix() } dessiner(c, dm, t, tour) }; boucle = requestAnimationFrame(pas); return true;
}
/* image fixe, pour fabriquer les vignettes */
export function photo(nom, t, w, h, couleur, o = {}) { const c = scene(), dm = { ...D[nom], ...o }; preparer(c, dm, couleur, o.miroir); c.r.setPixelRatio(1); c.r.setSize(w, h, false); c.cam.aspect = w / h; c.cam.updateProjectionMatrix(); dessiner(c, dm, t, o.tour || 0); return c.r.domElement.toDataURL('image/webp', .86) }
