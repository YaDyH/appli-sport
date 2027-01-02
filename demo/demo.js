/* Démonstrations animées : un personnage 3D, animé par des positions clés.
   Chaque pose donne la position du bassin, du buste, des mains et des pieds (en mètres) ;
   les coudes et les genoux sont calculés (cinématique inverse).
   Repère : x = gauche du personnage, y = haut, z = devant lui. */
import * as T from './three.module.min.js';
const V = (a, b, c) => new T.Vector3(a, b, c), rad = Math.PI / 180;
const CUISSE = .435, TIBIA = .448, BRAS = .258, AVANT = .264, VERT = '#b9f23c';

/* ---------- Poses ---------- */
const DEBOUT = { h: [0, .94, 0], pe: [0, 0, 0], ch: [0, 0, 0], te: [0, 0, 0], ml: [.27, .86, .05], mr: [-.27, .86, .05], pl: [.12, .07, 0], pr: [-.12, .07, 0], al: [0, 12, 0], ar: [0, -12, 0], gl: [.15, 0, 1], gr: [-.15, 0, 1], cl: [.4, -.3, -1], cr: [-.4, -.3, -1], ep: [0] };
const P = (o, b = DEBOUT) => ({ ...b, ...o });
const sym = o => { const r = { ...o }, m = v => [-v[0], ...v.slice(1)], a = v => [v[0], -v[1], -v[2]]; for (const [l, d, f] of [['ml', 'mr', m], ['pl', 'pr', m], ['al', 'ar', a], ['gl', 'gr', m], ['cl', 'cr', m]]) if (o[l]) r[d] = f(o[l]); return r };
const S = (o, b) => P(sym(o), b);
const inv = p => { const m = v => [-v[0], v[1], v[2]], a = v => [v[0], -v[1], -v[2]]; return { h: m(p.h), pe: a(p.pe), ch: a(p.ch), te: a(p.te), ml: m(p.mr), mr: m(p.ml), pl: m(p.pr), pr: m(p.pl), al: a(p.ar), ar: a(p.al), gl: m(p.gr), gr: m(p.gl), cl: m(p.cr), cr: m(p.cl), ep: p.ep } };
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
const QUATRE = S({ h: [0, .52, -.24], pe: [90, 0, 0], ch: [86, 0, 0], te: [-10, 0, 0], ml: [.19, .075, .36], pl: [.1, .07, -.68], al: [80, 0, 0], gl: [0, -1, .2], cl: [.5, 0, -1] });
const DOS = S({ h: [0, .12, 0], pe: [-90, 0, 0], ch: [-90, 0, 0], te: [8, 0, 0], ml: [.38, .05, -.05], pl: [.12, .07, .52], al: [0, 5, 0], gl: [0, 1, .2], cl: [1, .2, 0] });
const ASSIS = S({ h: [0, .13, -.35], pe: [-4, 0, 0], ch: [2, 0, 0], ml: [.2, .5, .1], pl: [.1, .09, .48], al: [-75, 0, 0], gl: [0, 1, .1], cl: [.7, -.4, -.6] });
const LARGE = { pl: [.2, .07, 0], al: [0, 15, 0], gl: [.3, 0, 1] };
const couche = S({ h: [0, 1, 0], pe: [90, 0, 0], ch: [90, 0, 0] });
const POMPE = S({ h: [0, .42, -.1], pe: [70, 0, 0], ch: [70, 0, 0], te: [-14, 0, 0], ml: [.22, .06, .33], pl: [.09, .1, -.93], al: [75, 0, 0], gl: [0, -1, 0], cl: [.5, .2, -1] });
const POMPEG = S({ h: [0, .33, -.1], pe: [56, 0, 0], ch: [56, 0, 0], te: [-10, 0, 0], ml: [.22, .06, .29], pl: [.09, .22, -.86], al: [120, 0, 0], gl: [0, -1, .3], cl: [.5, .2, -1] });
const VENTRE = S({ h: [0, .12, 0], pe: [90, 0, 0], ch: [88, 0, 0], te: [-6, 0, 0], ml: [.2, .1, .94], pl: [.12, .1, -.85], al: [150, 0, 0], gl: [0, -1, 0], cl: [1, .2, 0] });
/* nage : corps à l'horizontale, axe z */
const nage = (dos, ratt, planche) => t => {
  const w = t * 2.6, k = Math.sin(t * 13) * .1, y = 1, sg = dos ? -1 : 1; // sur le dos, la tête va vers -z
  const bras = (a, x) => { a = ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); const c = Math.cos(a), s = Math.sin(a); return dos ? [x * (1 + .3 * Math.abs(s)), y + s * .5, -.5 - c * .5] : [x * (1 + .15 * Math.abs(s)), y + (s > 0 ? s * .34 : s * .5), .5 + c * .52] };
  let ml, mr; if (planche) { ml = [.12, y + .03, 1.0]; mr = [-.12, y + .03, 1.0] } else if (ratt) { const c = (w / (2 * Math.PI)) % 2, u = c % 1 * 2 * Math.PI; ml = c < 1 ? bras(-u, .2) : [.14, y, 1.02]; mr = c >= 1 ? bras(-u, -.2) : [-.14, y, 1.02] } else { const d = -1; ml = bras(d * w, .2); mr = bras(d * w + Math.PI, -.2) }
  const roulis = planche ? 0 : Math.sin(w) * (ratt ? 8 : 20);
  return P({ h: [0, y - .02, 0], pe: [90 * sg, 0, 0, roulis * .4], ch: [(planche ? 80 : 88) * sg, 0, 0, roulis], te: [planche ? -35 : dos ? 5 : -5, -roulis * .8, 0], ml, mr, pl: [.08, y - .02 + k, -.84 * sg], pr: [-.08, y - .02 - k, -.84 * sg], al: [dos ? 25 : 150, 0, 0], ar: [dos ? 25 : 150, 0, 0], gl: [0, -sg, 0], gr: [0, -sg, 0], cl: [1, dos ? -.3 : .8, 0], cr: [-1, dos ? -.3 : .8, 0] });
};

/* ---------- Catalogue : a = animation, cam = [angle, hauteur] (la distance est calculée), e = élastique ---------- */
const COTE = [58, 12], SOL = [68, 20], FACE = [22, 10], EAU = [62, 20];
const D = {
  'Squat': { a: aller(S({ ...LARGE, ml: [.2, 1.44, .12], cl: [.3, -1, .3] }), S({ ...LARGE, h: [0, .5, -.24], pe: [32, 0, 0], ch: [30, 0, 0], te: [-22, 0, 0], ml: [.2, .93, .16], gl: [.45, .1, 1], cl: [.3, -1, .4] }), 1.8, 1.2), cam: COTE, e: [['ml', 'pl'], ['mr', 'pr']] },
  'Tirage assis': { a: aller(S({ ml: [.1, .42, .3], ch: [10, 0, 0], cl: [.6, -.6, -.3] }, ASSIS), S({ ml: [.2, .4, -.18], ch: [-5, 0, 0], cl: [.3, .1, -1] }, ASSIS), 1, 1.6, .5), cam: [128, 18], e: [['ml', 'pl', 'pr', 'mr']] },
  'Développé debout': { a: aller(S({ ml: [.24, 1.3, .2], cl: [1, -.3, -.5] }), S({ ml: [.13, 1.36, .58], cl: [1, -.5, 0] }), 1, 1.6), cam: [34, 8], e: [['ml', 'dl', 'dr', 'mr']] },
  'Pont fessier': { a: aller(P({}, DOS), S({ h: [0, .36, .03], pe: [-118, 0, 0], ch: [-112, 0, 0], te: [25, 0, 0] }, DOS), 1, 1.5, .9), cam: SOL, e: [['tl', 'tr', 'boucle']] },
  'Écarté d’élastique': { a: aller(S({ ml: [.14, 1.4, .54], cl: [1, -.6, 0] }), S({ ml: [.68, 1.38, .16], cl: [.3, -.5, -1] }), 1.1, 1.6, .5), cam: [156, 12], e: [['ml', 'mr']] },
  'Soulevé de terre': { a: aller(S({ ml: [.2, .82, .1] }), S({ h: [0, .82, -.26], pe: [62, 0, 0], ch: [66, 0, 0], te: [-30, 0, 0], ml: [.17, .42, .13], gl: [.1, 0, 1] }), 1.8, 1.2), cam: [122, 12], e: [['ml', 'pl'], ['mr', 'pr']] },
  'Planche': { a: tenir(S({ h: [0, .3, -.05], pe: [82, 0, 0], ch: [80, 0, 0], te: [-15, 0, 0], ml: [.14, .05, .7], pl: [.09, .1, -.935], al: [85, 0, 0], gl: [0, -1, 0], cl: [.1, -1, -.2] })), cam: [74, 14] },
  'Développé épaules': { a: aller(S({ ...LARGE, ml: [.27, 1.46, .1], cl: [.4, -1, .1] }), S({ ...LARGE, ml: [.18, 1.96, .02], cl: [1, -.2, .2] }), 1.1, 1.7), cam: [36, 6], e: [['ml', 'pl'], ['mr', 'pr']] },
  'Flexion des bras': { a: aller(S({ ml: [.24, .87, .12], cl: [.2, -.4, -1] }), S({ ml: [.22, 1.33, .24], cl: [.15, -1, -.3] }), 1, 1.8), cam: [52, 10], e: [['ml', 'pl'], ['mr', 'pr']] },
  'Extension des triceps': { a: aller(P({ ml: [.03, 1.33, .15], cl: [1, -.4, .1], mr: [-.2, 1.1, .26], cr: [-.4, -.4, -1] }), P({ ml: [.03, 1.33, .15], cl: [1, -.4, .1], mr: [-.27, .86, .06], cr: [-.4, -.4, -1] }), 1, 1.6), cam: [-30, 10], e: [['ml', 'mr']] },
  'Pas latéraux': { a: (() => { const b = { h: [0, .76, -.12], pe: [24, 0, 0], ch: [24, 0, 0], te: [-18, 0, 0], ml: [.1, 1.12, .3], mr: [-.1, 1.12, .3], cl: [1, -.6, 0], cr: [-1, -.6, 0], gl: [.4, 0, 1], gr: [-.4, 0, 1] }; const q = (l, r, up) => P({ ...b, h: [(l + r) / 2, .76, -.12], ml: [(l + r) / 2 + .06, 1.12, .3], mr: [(l + r) / 2 - .06, 1.12, .3], pl: [l, .07 + (up === 1 ? .06 : 0), 0], pr: [r, .07 + (up === 2 ? .06 : 0), 0] }); return cles([[q(-.02, -.28), .2, .35], [q(.14, -.28, 1), 0, .35], [q(.3, -.28), .25, .35], [q(.3, -.12, 2), 0, .35], [q(.3, .04), .2, .35], [q(.3, -.12, 2), 0, .35], [q(.3, -.28), .25, .35], [q(.14, -.28, 1), 0, .35]]) })(), cam: [148, 12], e: [['tl', 'tr', 'boucle']] },
  'Fente arrière': { a: aller(P({ ml: [.2, 1.43, .22], mr: [-.2, 1.43, .22], cl: [.3, -1, .3], cr: [-.3, -1, .3], h: [0, .93, .08], pl: [.1, .07, .1], pr: [-.1, .07, .02] }), P({ ml: [.2, 1.02, .02], mr: [-.2, 1.02, .02], cl: [.3, -1, .3], cr: [-.3, -1, .3], h: [0, .52, -.1], pe: [6, 0, 0], ch: [8, 0, 0], pl: [.1, .07, .32], pr: [-.1, .13, -.58], ar: [55, 0, 0], gr: [0, -.6, 1] }), 1.5, 1.2), cam: [70, 10], e: [['ml', 'pl', 'mr']] },

  'Squat sans élastique': { a: aller(S({ ...LARGE, ml: [.2, 1.3, .42], cl: [.5, -1, 0] }), S({ ...LARGE, h: [0, .5, -.24], pe: [32, 0, 0], ch: [30, 0, 0], te: [-22, 0, 0], ml: [.18, .92, .5], gl: [.45, .1, 1], cl: [.5, -1, 0] }), 1.8, 1.2), cam: COTE },
  'Fente alternée': { a: (() => { const d = S({ h: [0, .93, 0], ml: [.2, .96, .06], cl: [1, 0, -.7] }), b = P({ h: [0, .52, -.12], pe: [6, 0, 0], ch: [8, 0, 0], ml: [.2, .55, .0], mr: [-.2, .55, .0], cl: [1, 0, -.7], cr: [-1, 0, -.7], pl: [.1, .07, .3], pr: [-.1, .13, -.6], ar: [55, 0, 0], gr: [0, -.6, 1] }); return cles([[d, .2, 1.2], [b, .2, 1], [d, .2, 1.2], [inv(b), .2, 1]]) })(), cam: [58, 10] },
  'Pont au sol': { a: aller(P({}, DOS), S({ h: [0, .36, .03], pe: [-118, 0, 0], ch: [-112, 0, 0], te: [25, 0, 0] }, DOS), 1, 1.5, .9), cam: SOL },
  'Pompes': { a: aller(POMPE, S({ h: [0, .19, -.06], pe: [84, 0, 0], ch: [84, 0, 0], te: [-18, 0, 0], ml: [.27, .06, .3], cl: [.8, .5, -1] }, POMPE), 1.6, 1.1), cam: [66, 16] },
  'Pompes sur les genoux': { a: aller(POMPEG, S({ h: [0, .16, -.05], pe: [80, 0, 0], ch: [80, 0, 0], te: [-18, 0, 0], ml: [.27, .06, .28], cl: [.8, .5, -1] }, POMPEG), 1.6, 1.1), cam: [66, 16] },
  'Grimpeur': { a: (() => { const g = P({ pl: [.09, .3, .02], al: [60, 0, 0], h: [0, .46, -.1] }, POMPE); return cles([[g, .08, .4], [inv(g), .08, .4]]) })(), cam: [64, 14] },
  'Jumping jack': { a: cles([[S({ h: [0, .92, 0], ml: [.3, .9, .02] }), .04, .36], [S({ h: [0, .86, 0], pl: [.4, .07, 0], al: [0, 20, 0], gl: [.4, 0, 1], ml: [.2, 1.93, .02], cl: [1, 0, -.1] }), .06, .4]]), cam: [16, 8] },
  'Relevé de buste': { a: aller(S({ ml: [.16, .32, .12], cl: [1, .2, -.2] }, DOS), S({ h: [0, .13, 0], pe: [-84, 0, 0], ch: [-58, 0, 0], te: [18, 0, 0], ml: [.15, .46, .22], cl: [1, .2, -.2] }, DOS), 1.1, 1.5, .5), cam: [66, 14] },
  'Superman': { a: aller(VENTRE, S({ h: [0, .13, 0], pe: [86, 0, 0], ch: [68, 0, 0], te: [-14, 0, 0], ml: [.2, .5, .86], pl: [.13, .34, -.82], cl: [1, .1, 0] }, VENTRE), 1.2, 1.5, .8), cam: [66, 16] },
  'Oiseau et chien': { a: (() => { const b = P({ ml: [.16, .62, .78], cl: [1, -.3, 0], pr: [-.1, .56, -1.08], ar: [80, 0, 0], gr: [0, -1, 0], te: [-14, 0, 0] }, QUATRE); return cles([[QUATRE, .2, 1], [b, .8, 1], [QUATRE, .2, 1], [inv(b), .8, 1]]) })(), cam: SOL },

  'Tirage penché': { a: aller(S({ h: [0, .84, -.24], pe: [55, 0, 0], ch: [58, 0, 0], te: [-26, 0, 0], ml: [.2, .6, .16], gl: [.1, 0, 1], cl: [.3, .5, -1] }), S({ h: [0, .84, -.24], pe: [55, 0, 0], ch: [56, 0, 0], te: [-26, 0, 0], ml: [.24, .9, -.04], gl: [.1, 0, 1], cl: [.3, .6, -1] }), 1, 1.6, .5), cam: [118, 14], e: [['ml', 'pl'], ['mr', 'pr']] },
  'Élévations latérales': { a: aller(S({ ...LARGE, ml: [.27, .88, .07] }), S({ ...LARGE, ml: [.7, 1.36, .12], cl: [.2, -.4, -1] }), 1.1, 1.7), cam: [24, 8], e: [['ml', 'pl'], ['mr', 'pr']] },
  'Haussement d’épaules': { a: aller(S({ ml: [.27, .87, .03] }), S({ ep: [24], ml: [.27, .93, .03] }), .8, 1.3, .5), cam: [158, 10], e: [['ml', 'pl'], ['mr', 'pr']] },
  'Extension au-dessus de la tête': { a: (() => { const o = { pl: [.1, .07, .16], pr: [-.1, .1, -.3], ar: [25, 0, 0], h: [0, .91, -.05], cl: [.25, 1, .35], cr: [-.25, 1, .35] }; return aller(P({ ...o, ml: [.07, 1.52, -.2], mr: [-.07, 1.52, -.2] }), P({ ...o, ml: [.09, 1.9, -.03], mr: [-.09, 1.9, -.03] }), 1, 1.7) })(), cam: [126, 8], e: [['ml', 'pr'], ['mr', 'pr']] },
  'Flexion prise marteau': { a: aller(S({ ml: [.25, .87, .1], cl: [.2, -.4, -1] }), S({ ml: [.25, 1.31, .25], cl: [.15, -1, -.3] }), 1, 1.8), cam: [64, 8], e: [['ml', 'pl'], ['mr', 'pr']] },
  'Mollets avec élastique': { a: aller(S({ ml: [.2, 1.43, .12], cl: [.3, -1, .3] }), S({ h: [0, 1, .03], ml: [.2, 1.49, .15], cl: [.3, -1, .3], pl: [.12, .13, .03], al: [30, 12, 0] }), .9, 1.5, .6), cam: [122, 8], e: [['ml', 'pl'], ['mr', 'pr']] },
  'Squat sumo': { a: aller(S({ h: [0, .86, 0], pl: [.38, .07, 0], al: [0, 38, 0], gl: [.8, 0, .8], ml: [.05, 1.15, .32], cl: [1, -.6, 0] }), S({ h: [0, .52, -.1], pe: [16, 0, 0], ch: [14, 0, 0], te: [-10, 0, 0], pl: [.38, .07, 0], al: [0, 38, 0], gl: [.8, 0, .8], ml: [.05, .88, .3], cl: [1, -.6, 0] }), 1.8, 1.2), cam: [14, 8] },
  'Fente latérale': { a: (() => { const o = { pl: [.5, .07, 0], pr: [-.5, .07, 0], ml: [.05, 1.14, .3], mr: [-.05, 1.14, .3], cl: [1, -.6, 0], cr: [-1, -.6, 0], al: [0, 14, 0], ar: [0, -14, 0], gl: [.3, 0, 1], gr: [-.3, 0, 1] }, m = P({ ...o, h: [0, .84, 0] }), b = P({ ...o, h: [.3, .54, -.2], pe: [30, 0, 0], ch: [30, 0, 0], te: [-20, 0, 0], ml: [.35, .92, .28], mr: [.25, .92, .28] }); return cles([[m, .15, 1.3], [b, .25, 1.1], [m, .15, 1.3], [inv(b), .25, 1.1]]) })(), cam: [16, 8] },
  'Montée sur la pointe des pieds': { a: aller(S({ ml: [.21, .96, .02], cl: [1, 0, -.7] }), S({ h: [0, 1, .03], ml: [.21, 1.02, .05], cl: [1, 0, -.7], pl: [.12, .13, .03], al: [30, 12, 0] }), .9, 1.5, .6), cam: [136, 8] },
  'Relevé de pointes': { a: aller(S({ h: [0, .93, -.08], pe: [-4, 0, 0], ch: [-2, 0, 0], pl: [.11, .07, .16], ml: [.26, .88, -.06] }), S({ h: [0, .93, -.08], pe: [-4, 0, 0], ch: [-2, 0, 0], pl: [.11, .075, .16], al: [-30, 8, 0], ml: [.26, .88, -.06] }), .8, 1.2, .5), cam: [40, 8], mur: -.34 },
  'Chaise': { a: tenir(S({ h: [0, .51, -.13], pe: [-2, 0, 0], pl: [.13, .07, .31], ml: [.24, .6, .1], cl: [.6, 0, -1] })), cam: [54, 10], mur: -.38 },
  'Pont sur une jambe': { a: aller(P({ pl: [.1, .5, .74], al: [-60, 0, 0] }, DOS), P({ h: [0, .35, .03], pe: [-116, 0, 0], ch: [-112, 0, 0], te: [25, 0, 0], pl: [.1, .74, .8], al: [-60, 0, 0] }, DOS), 1, 1.5, .8), cam: [66, 14] },
  'Pompes serrées': { a: aller(S({ ml: [.08, .06, .33], cl: [.4, .2, -1] }, POMPE), S({ h: [0, .2, -.06], pe: [83, 0, 0], ch: [83, 0, 0], te: [-18, 0, 0], ml: [.09, .06, .3], cl: [.35, .6, -1] }, POMPE), 1.6, 1.1), cam: [58, 20] },
  'Tirage au sol': { a: aller(S({ ch: [78, 0, 0], ml: [.2, .24, .92] }, VENTRE), S({ ch: [72, 0, 0], te: [-10, 0, 0], ml: [.36, .24, .46], cl: [.7, .2, -1] }, VENTRE), 1.1, 1.5, .5), cam: [100, 34] },
  'Rotation russe': { a: (() => { const b = P({ h: [0, .13, -.15], pe: [-26, 8, 0], ch: [-20, 42, 0], te: [10, -16, 0], ml: [.38, .34, .08], mr: [.3, .36, .14], cl: [.6, .2, -1], cr: [-.6, -.4, .2], pl: [.1, .07, .44], pr: [-.1, .07, .44], al: [0, 0, 0], ar: [0, 0, 0], gl: [0, 1, .2], gr: [0, 1, .2] }); return cles([[b, .25, .9], [inv(b), .25, .9]]) })(), cam: [34, 14] },
  'Gainage latéral': { a: tenir(P({ h: [0, .34, -.05], pe: [76, 0, 0, -90], ch: [76, 0, 0, -90], ml: [-.25, .05, .38], cl: [0, -1, 0], mr: [-.03, .5, .05], cr: [.3, 1, 0], pl: [0, .07, -.88], pr: [-.03, .17, -.88], al: [0, -90, -90], ar: [0, -90, -90], gl: [-1, 0, 0], gr: [-1, 0, 0] })), cam: [-62, 14] },
  'Relevé de jambes': { a: aller(S({ pl: [.08, .14, .87], al: [-60, 0, 0], ml: [.27, .05, .0] }, DOS), S({ pl: [.08, .9, .26], al: [-135, 0, 0], ml: [.27, .05, .0], gl: [0, .3, -1] }, DOS), 1.3, 1.9, .3), cam: [66, 14] },
  /* corps immobile, pour choisir un muscle */
  'Corps': { a: (p => () => p)(S({ ml: [.42, .9, .06], pl: [.15, .07, 0], al: [0, 14, 0] })), cam: [0, 4] },

  'Chat et vache': { a: cles([[S({ ch: [116, 0, 0], pe: [62, 0, 0], h: [0, .54, -.2], te: [40, 0, 0], cl: [.3, 0, -1] }, QUATRE), .7, 1.6], [S({ ch: [66, 0, 0], pe: [112, 0, 0], h: [0, .48, -.22], te: [-35, 0, 0] }, QUATRE), .7, 1.6]]), cam: [80, 26] },
  'Posture de l’enfant': { a: tenir(S({ h: [0, .27, -.42], pe: [102, 0, 0], ch: [106, 0, 0], te: [10, 0, 0], ml: [.16, .05, .55], pl: [.1, .06, -.52], al: [88, 0, 0], gl: [.15, -.2, 1], cl: [1, .3, 0] })), cam: [66, 20] },
  'Inclinaison du buste': { a: aller(P({ mr: [-.24, 1.98, 0], cr: [-1, 0, 0], ml: [.21, .95, .02], cl: [1, 0, -.4] }), P({ h: [-.05, .93, 0], pe: [0, 0, 6], ch: [0, 0, -30], te: [0, 0, -10], mr: [.32, 1.88, .02], cr: [-.6, 1, 0], ml: [.27, .8, .04], cl: [1, .1, -.3] }), 1.6, 1.6, 2), cam: [10, 6] },
  'Rotation du dos au sol': { a: aller(S({ ml: [.68, .06, -.42], pl: [.1, .1, .42] }, DOS), P({ ml: [.68, .06, -.42], mr: [-.68, .06, -.42], h: [0, .14, 0], pe: [-90, 0, 0, 66], pl: [.42, .08, .32], pr: [.4, .24, .36], gl: [1, .1, -.3], gr: [1, .5, -.3], te: [5, -35, 0] }, DOS), 1.8, 1.8, 2), cam: [-14, 48] },
  'Grande extension': { a: aller(S({ ml: [.24, 1.6, .12], cl: [1, -.2, 0] }), S({ ml: [.1, 2.03, -.02], ch: [-4, 0, 0], te: [-14, 0, 0], h: [0, .97, 0], pl: [.12, .11, 0], al: [22, 8, 0], cl: [1, 0, .2] }), 1.8, 1.8, 1.8), cam: [34, 6] },
  'Mollet': { a: aller(P({ h: [0, .88, -.08], pe: [8, 0, 0], ch: [8, 0, 0], ml: [.17, 1.36, .5], mr: [-.17, 1.36, .5], cl: [.4, -1, 0], cr: [-.4, -1, 0], pl: [.1, .07, -.48], pr: [-.1, .07, .12], al: [0, 0, 0] }), P({ h: [0, .84, .02], pe: [16, 0, 0], ch: [16, 0, 0], ml: [.17, 1.36, .5], mr: [-.17, 1.36, .5], cl: [.4, -1, 0], cr: [-.4, -1, 0], pl: [.1, .07, -.48], pr: [-.1, .07, .16], al: [0, 0, 0] }), 1.4, 1.4, 2.5), cam: [118, 10], mur: .56 },
  'Quadriceps': { a: aller(P({ pl: [.1, .3, -.38], al: [95, 0, 0], ml: [.2, .72, -.2], mr: [-.55, 1.15, .15], cr: [-.3, -1, 0], h: [-.03, .94, 0] }), P({ pl: [.11, .56, -.3], al: [150, 0, 0], gl: [.05, -1, .15], ml: [.17, .66, -.3], cl: [.5, .2, -1], mr: [-.6, 1.25, .12], cr: [-.3, -1, 0], h: [-.03, .94, .02], pe: [-4, 0, 0] }), 1.4, 1.4, 2.5), cam: [64, 8] },
  'Arrière de la cuisse': { a: aller(P({ h: [0, .92, -.1], pl: [.1, .09, .42], al: [-28, 0, 0], pr: [-.1, .07, -.12], ml: [.19, .96, .08], mr: [-.19, .96, .08], cl: [1, 0, -.6], cr: [-1, 0, -.6] }), P({ h: [0, .84, -.26], pe: [42, 0, 0], ch: [46, 0, 0], te: [-14, 0, 0], pl: [.1, .09, .42], al: [-30, 0, 0], pr: [-.1, .07, -.12], ml: [.14, .7, .18], mr: [-.18, .72, .02], cl: [1, .2, -.6], cr: [-1, .2, -.6] }), 1.6, 1.4, 2.4), cam: [118, 12] },
  'Fessier': { a: aller(P({ pr: [-.1, .07, .42], pl: [-.12, .42, .25], gl: [1, .35, .3], al: [0, 60, 0] }, DOS), P({ h: [0, .13, 0], pe: [-98, 0, 0], pr: [-.12, .62, .22], ar: [-20, 0, 0], pl: [-.14, .56, .0], gl: [1, .3, -.1], al: [0, 60, 0], ml: [.02, .52, .02], mr: [-.24, .5, .04], cl: [1, .2, 0], cr: [-1, .2, 0], gr: [0, .4, -1] }, DOS), 1.5, 1.5, 2.5), cam: [52, 14] },
  'Poitrine': { a: aller(S({ ml: [.06, .86, -.2], cl: [1, 0, -.8] }), S({ ml: [.05, 1.0, -.36], ch: [-9, 0, 0], te: [-8, 0, 0], cl: [1, .1, -.6] }), 1.4, 1.4, 2), cam: [112, 10] },
  'Fente basse': { a: aller(P({ h: [0, .58, -.05], pl: [.1, .07, .36], pr: [-.1, .07, -.5], ar: [88, 0, 0], gr: [0, -1, .25], ml: [.15, .56, .3], mr: [-.05, .58, .28], cl: [1, .2, -.4], cr: [-1, .2, -.4] }), P({ h: [0, .44, .1], pe: [-6, 0, 0], ch: [-4, 0, 0], pl: [.1, .07, .4], pr: [-.1, .07, -.62], ar: [88, 0, 0], gr: [0, -1, .1], ml: [.15, .54, .38], mr: [-.05, .56, .36], cl: [1, .2, -.4], cr: [-1, .2, -.4] }), 1.6, 1.6, 2.4), cam: [72, 12] },
  'Papillon': { a: aller(S({ h: [0, .12, -.15], pl: [.05, .07, .22], al: [0, 80, 0], gl: [1, .55, .3], ml: [.07, .14, .26], cl: [1, .4, -.3] }, ASSIS), S({ h: [0, .12, -.15], pe: [8, 0, 0], ch: [16, 0, 0], pl: [.05, .07, .22], al: [0, 80, 0], gl: [1, .12, .3], ml: [.07, .14, .26], cl: [1, .4, -.3] }, ASSIS), 1.6, 1.6, 2), cam: [30, 18] },
  'Genoux à la poitrine': { a: aller(S({ pl: [.1, .42, .36], al: [10, 0, 0], ml: [.2, .5, .06] }, DOS), S({ h: [0, .14, 0], pe: [-108, 0, 0], ch: [-88, 0, 0], te: [18, 0, 0], pl: [.09, .42, .14], al: [10, 0, 0], gl: [.1, .5, -1], ml: [.12, .5, .0], cl: [1, .3, 0] }, DOS), 1.5, 1.5, 2.4), cam: [62, 18] },

  'Marche': { a: cycle(.95, .27, .07, 3, .02, 0), cam: COTE, sol: 1.05 }, 'Course': { a: cycle(1.35, .34, .3, 9, .05, 1), cam: COTE, sol: 2.4 }, 'Vite': { a: cycle(1.65, .42, .42, 13, .07, 1), cam: COTE, sol: 3.8 }, 'Trot': { a: cycle(1.25, .22, .16, 6, .03, 1), cam: COTE, sol: 1.5 },
  'Crawl': { a: nage(), cam: [96, 30], eau: 1.02 }, 'Dos': { a: nage(1), cam: [118, 20], eau: 1.0 }, 'Crawl rattrapé': { a: nage(0, 1), cam: [96, 30], eau: 1.02 }, 'Jambes avec planche': { a: nage(0, 0, 1), cam: [112, 26], eau: 1.0, planche: 1 },

  'Marche rythmée': { a: danse(place, 120), cam: FACE }, 'Merengue': { a: danse(mereng, 112), cam: FACE },
  'Pas touché': { a: danse([F([.32, 0], [-.11, 0], .8), F([.32, 0], [.14, 0], .9), F([.11, 0], [-.32, 0], -.8), F([-.14, 0], [-.32, 0], -.9)], 110, { bras: (b, w) => ({ l: [.3 + .12 * Math.abs(w), 1.2, .25], r: [-.3 - .12 * Math.abs(w), 1.2, .25] }) }), cam: FACE },
  'Pas croisé': { a: danse([F([.45, 0], [-.11, 0], .8), F([.45, 0], [.2, -.2], -.7), F([.66, 0], [.2, 0], .8), F([.66, 0], [.48, 0], .6), F([.5, 0], [.1, 0], -.8), F([.0, -.2], [.1, 0], .7), F([0, 0], [-.3, 0], -.8), F([-.12, 0], [-.3, 0], -.6)], 104), cam: [15, 10] },
  'Talons-fesses': { a: danse([F([.2, 0], [-.16, -.36, .42], .9), F([.16, -.36, .42], [-.2, 0], -.9)], 104, { bras: (b, w) => ({ l: [.22, 1.12, .34 - .18 * Math.abs(w)], r: [-.22, 1.12, .34 - .18 * Math.abs(w)] }) }), cam: [48, 10] },
  'Mambo avant et arrière': { a: danse(mamboAv, 96), cam: [42, 14] }, 'Mambo de côté': { a: danse(mamboCo, 96), cam: [14, 12] },
  'Enchaînement': { a: danse([...mamboAv, ...mamboCo, ...mereng, ...mereng, ...mereng, ...mereng], 96), cam: [26, 12] },
  'Improvisation': { a: danse([F([.32, 0], [-.11, 0], .8), F([.32, 0], [.14, 0], .9), F([.11, 0], [-.32, 0], -.8), F([-.14, 0], [-.32, 0], -.9), ...mamboAv.slice(0, 4), ...place, ...place], 112, { bras: (b, w) => ({ l: [.36, 1.5 + .28 * w, .15], r: [-.36, 1.5 - .28 * w, .15] }) }), cam: FACE },
  'Épaules': { a: tranquille(w => { const s = Math.sin(w); return { ch: [0, s * 14, s * 5], ml: [.27, .88 + .05 * s, .05 - .05 * s], mr: [-.27, .88 - .05 * s, .05 + .05 * s], te: [0, -s * 14, -s * 5], pl: [.17, .07, 0], pr: [-.17, .07, 0], h: [0, .92, 0] } }, 84), cam: [14, 6] },
  'Cage thoracique': { a: tranquille(w => { const s = Math.sin(w / 2); return { ch: [0, 0, -s * 13], pe: [0, 0, s * 8], te: [0, 0, s * 13], ml: [.2 + s * .08, .97, .06], mr: [-.2 + s * .08, .97, .06], cl: [1, 0, -.5], cr: [-1, 0, -.5], pl: [.17, .07, 0], pr: [-.17, .07, 0], h: [0, .92, 0] } }, 84), cam: [8, 6] },
  'Bassin': { a: tranquille(w => { const s = Math.sin(w / 2), c = Math.cos(w / 2), x = s * .08, z = c * .07; return { h: [x, .9, z], pe: [-c * 12, 0, s * 9], ch: [c * 5, 0, -s * 5], ml: [x + .2, .96, z + .04], mr: [x - .2, .96, z + .04], cl: [1, 0, -.5], cr: [-1, 0, -.5], pl: [.19, .07, 0], pr: [-.19, .07, 0] } }, 84), cam: [28, 8] },
  'Carré': { a: danse(carre, 84), cam: [30, 16] },
  'Bras et jambes': { a: danse(carre, 84, { bras: b => { const u = Math.floor(b) % 4, h = v => 1.05 + .85 * v, e = Math.sin(Math.PI * (b % 1)); return { l: [.26, h(u === 0 ? e : 0), .12], r: [-.26, h(u === 2 ? e : 0), .12] } } }), cam: [30, 12] },
};
for (const [a, b] of Object.entries({ 'Fessier allongé': 'Fessier', 'Course facile': 'Trot', 'Lentement': 'Trot', 'Crawl régulier': 'Crawl' })) D[a] = D[b];
/* les noms génériques dépendent de l'activité */
const GEN = { course: { 'Échauffement': 'Trot', 'Retour au calme': 'Marche' }, natation: { 'Échauffement': 'Crawl', 'Retour au calme': 'Dos' } };
export const cle = (nom, act) => { const n = nom.replace(/, à (gauche|droite)$/, ''); return GEN[act]?.[n] || (D[n] ? n : null) };
export const noms = () => Object.keys(D);

/* ---------- Corps : maillage MakeHuman (CC0), voir README ----------
   corps.bin : sommets, normales, poids de 20 os. detail.webp : R relief, G fibres, B sillons. muscles.png : numéro du muscle. */
const HAUT = V(0, 1, 0), qe = a => new T.Quaternion().setFromEuler(new T.Euler(a[0] * rad, a[1] * rad, a[2] * rad, 'YXZ')).multiply(new T.Quaternion().setFromAxisAngle(HAUT, (a[3] || 0) * rad)); // 4e valeur : torsion autour de la colonne
const ici = f => new URL(f, import.meta.url).href, texture = async (f, net) => { const t = await new T.TextureLoader().loadAsync(ici(f)); t.flipY = true; t.generateMipmaps = !net; t.minFilter = net ? T.NearestFilter : T.LinearMipmapLinearFilter; t.magFilter = net ? T.NearestFilter : T.LinearFilter; t.anisotropy = net ? 1 : 4; return t };
let ctx, attente;
export const charger = () => attente ||= Promise.all([fetch(ici('corps.bin')).then(r => { if (!r.ok) throw Error('corps.bin'); return r.arrayBuffer() }), texture('detail.webp'), texture('muscles.png', 1)]).then(x => ctx = scene(...x)).catch(e => { attente = null; throw e });
/* repère d'un membre : origine a, axe y vers b, axe z vers le côté où l'articulation plie */
const repere = (a, b, pole) => { const y = b.clone().sub(a).normalize(), z = pole.clone().addScaledVector(y, -pole.dot(y)); if (z.lengthSq() < 1e-8) z.set(0, 0, 1).addScaledVector(y, -y.z); z.normalize(); return new T.Matrix4().makeBasis(y.clone().cross(z), y, z).setPosition(a) };
const chaussure = () => {
  /* coupes du talon à la pointe : [z, demi-largeur, dessus, relevé de la semelle] */
  const C = [[-.075, .012, -.01, .014], [-.068, .028, .03, .006], [-.045, .039, .052, 0], [-.01, .042, .056, 0], [.03, .043, .034, 0], [.07, .046, .008, 0], [.11, .05, -.012, 0], [.145, .049, -.024, .001], [.175, .04, -.033, .005], [.195, .024, -.042, .011], [.203, .006, -.05, .017]], N = 26, pos = [], idx = [], col = [], sem = new T.Color('#6d7573'), cuir = new T.Color('#0b0c0c'), fil = new T.Color('#1d2020');
  const cz = new T.CatmullRomCurve3(C.map(c => V(c[1], c[2], c[0]))), ct = new T.CatmullRomCurve3(C.map(c => V(c[3], 0, 0))), R = 34;
  for (let i = 0; i <= R; i++) { const q = cz.getPoint(i / R), sol = -.073 + ct.getPoint(i / R).x, hm = (q.y - sol) / 2, ym = sol + hm; for (let j = 0; j < N; j++) { const a = j / N * 2 * Math.PI, ca = Math.cos(a), sa = Math.sin(a), e = sa < 0 ? .45 : .8, yy = ym + Math.sign(sa) * Math.abs(sa) ** e * hm, k = yy > -.045 ? 1 - .42 * Math.max(0, (yy + .045) / .1) : 1.03; pos.push(Math.sign(ca) * Math.abs(ca) ** .75 * q.x * k + (q.z > .05 ? .006 : 0), yy, q.z); (yy < -.047 ? sem : Math.abs(ca) < .42 && q.z > .03 && q.z < .12 && i % 3 === 0 ? fil : cuir).toArray(col, col.length) } }
  for (let i = 0; i < R; i++) for (let j = 0; j < N; j++) { const a = i * N + j, b = i * N + (j + 1) % N; idx.push(a, b, a + N, b, b + N, a + N) }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
};
function scene(bin, detail, ids) {
  const r = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
  const s = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .1, 30), g = new T.Group(); s.add(g);
  s.add(new T.HemisphereLight('#f2f7f4', '#26292a', 1.5)); const key = new T.DirectionalLight('#ffffff', 3.4); key.position.set(1.6, 4.2, 2.6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -1.8, right: 1.8, top: 2.4, bottom: -1.6 }); key.shadow.bias = -.0006; key.shadow.normalBias = .02; key.shadow.radius = 5; s.add(key);
  for (const [x, y, z, k] of [[-3, 2.6, -2.6, 6], [3, 2, -3, 5], [-3, 1, 1.5, 1.2]]) { const l = new T.DirectionalLight('#dfe9e6', k); l.position.set(x, y, z); s.add(l) }
  const sol = new T.Mesh(new T.CircleGeometry(3, 48), new T.ShadowMaterial({ opacity: .55, fog: false })); sol.rotation.x = -Math.PI / 2; sol.position.y = .001; sol.receiveShadow = true; s.add(sol);
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x2 = cv.getContext('2d'), dg = x2.createRadialGradient(64, 64, 0, 64, 64, 64); [[0, .3], [.45, .17], [.8, .05], [1, 0]].forEach(([a, b]) => dg.addColorStop(a, `rgba(225,235,230,${b})`)); x2.fillStyle = dg; x2.fillRect(0, 0, 128, 128);
  const rond = new T.Mesh(new T.CircleGeometry(1.25, 48), new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), transparent: true, depthWrite: false, fog: false })); rond.rotation.x = -Math.PI / 2; rond.renderOrder = -1; s.add(rond);
  /* maillage */
  const lg = new DataView(bin).getUint32(0, true), E = JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 4, lg))), geo = new T.BufferGeometry(); let o = 4 + lg;
  const lire = (C, k, n, type, norm) => { const a = new T.BufferAttribute(new C(bin, o, n * k), k, norm); o += n * k * C.BYTES_PER_ELEMENT; return a };
  const q = lire(Int16Array, 4, E.n), pos = new Float32Array(E.n * 3); for (let i = 0; i < E.n; i++) for (let j = 0; j < 3; j++) pos[i * 3 + j] = q.array[i * 4 + j] / 16000; geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.setAttribute('uv', lire(Uint16Array, 2, E.n, 0, true)); geo.setAttribute('normal', lire(Int8Array, 4, E.n, 0, true)); geo.setAttribute('skinIndex', lire(Uint8Array, 4, E.n)); geo.setAttribute('skinWeight', lire(Uint8Array, 4, E.n, 0, true)); geo.setIndex(lire(Uint16Array, 1, E.t));
  const force = { value: new Float32Array(E.groupes.length) }, mat = new T.MeshStandardMaterial({ color: '#ffffff', roughness: .5, metalness: .12, bumpMap: detail, bumpScale: 5, fog: false });
  mat.onBeforeCompile = sh => { Object.assign(sh.uniforms, { uDet: { value: detail }, uIds: { value: ids }, uForce: force, uVert: { value: new T.Color(VERT) } });
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D uDet, uIds; uniform float uForce[${E.groupes.length}]; uniform vec3 uVert; vec3 uGlow;
float actif(vec2 u){ return uForce[int(texture2D(uIds,u).r*255.+.5)]; }`).replace('#include <color_fragment>', `uGlow=pow(uVert,vec3(1.35)); vec3 dt=texture2D(uDet,vBumpMapUv).rgb; vec2 px=vec2(.6/1024.); float f=(actif(vBumpMapUv+px)+actif(vBumpMapUv-px)+actif(vBumpMapUv+px*vec2(1.,-1.))+actif(vBumpMapUv+px*vec2(-1.,1.)))*.25;
f*=1.-smoothstep(.15,.8,dt.b); vec3 corps=mix(vec3(.013,.0145,.0145),vec3(.004),smoothstep(.1,.9,dt.b))+vec3(.040,.050,.044)*dt.g*dt.g; float hb=smoothstep(.3,.75,dt.r); diffuseColor.rgb=mix(corps,uGlow*(.05+.34*hb*hb+.45*dt.g),min(1.,f*1.15));`).replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=uGlow*f*f*(.05+.8*dt.g+.22*hb*hb);`).replace('#include <roughnessmap_fragment>', `float roughnessFactor=mix(.52,.42,f)+.25*dt.b;`) };
  const os = E.os.map(() => { const b = new T.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b }), corps = new T.SkinnedMesh(geo, mat); corps.bindMode = T.DetachedBindMode; corps.bind(new T.Skeleton(os, os.map(() => new T.Matrix4())), new T.Matrix4()); corps.frustumCulled = false; corps.castShadow = corps.receiveShadow = true; g.add(corps);
  const noir = new T.MeshStandardMaterial({ vertexColors: true, roughness: .55, fog: false }), gs = chaussure(), bas = new T.MeshStandardMaterial({ color: '#1d2021', roughness: .9, fog: false }), gb = new T.CylinderGeometry(.043, .04, .12, 20, 1, true), B = {};
  for (const k of 'lr') { const m = B['pi' + k] = new T.Mesh(gs, noir), c = B['bas' + k] = new T.Mesh(gb, bas); if (k === 'r') m.scale.x = -1; m.castShadow = m.receiveShadow = c.castShadow = true; g.add(m, c) }
  /* repères de repos, déjà inversés */
  const R = {}, j = (n, s) => V(E.repos[n][0] * s, E.repos[n][1], E.repos[n][2]); for (const [k, s] of [['l', 1], ['r', -1]]) { const ep = j('ep', s), co = j('co', s), po = j('po', s), ha = j('ha', s), ge = j('ge', s), ch = j('ch', s), pl = co.clone().sub(ep).sub(po.clone().sub(ep).normalize().multiplyScalar(co.clone().sub(ep).dot(po.clone().sub(ep).normalize()))), av = V(.12 * s, 0, 1); R[k] = { ep, sc: j('sc', s), po, ch, bra: repere(ep, co, pl).invert(), ava: repere(co, po, pl).invert(), mai: repere(po, po.clone().add(po.clone().sub(co)), pl).invert(), cui: repere(ha, ge, av).invert(), tib: repere(ge, ch, av).invert() } } R.cou = V(...E.repos.cou); R.tete = V(...E.repos.tete); R.bassin = V(0, 1.466 - TRONC, 0);
  const iO = Object.fromEntries(E.os.map((n, i) => [n, os[i]]));
  const elas = new T.MeshStandardMaterial({ color: '#e4ebe7', roughness: .45, fog: false }), seg = Array.from({ length: 8 }, () => { const m = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 12), elas); m.castShadow = true; g.add(m); return m });
  const eau = new T.Mesh(new T.PlaneGeometry(9, 9, 60, 60), new T.MeshStandardMaterial({ color: '#0a2226', transparent: true, opacity: .55, roughness: 1, metalness: 0, side: T.DoubleSide, depthWrite: false })); eau.rotation.x = -Math.PI / 2; s.add(eau); s.fog = new T.Fog('#1c1e1d', 4.2, 6.6);
  const mur = new T.Mesh(new T.BoxGeometry(1.3, 2.1, .06), new T.MeshStandardMaterial({ color: '#3a3e3e', roughness: .9, fog: false })); mur.receiveShadow = true; g.add(mur);
  const pl = new T.Mesh(new T.BoxGeometry(.32, .04, .42), new T.MeshStandardMaterial({ color: '#8d9693', roughness: .6, fog: false })); g.add(pl);
  const traits = Array.from({ length: 7 }, () => { const m = new T.Mesh(new T.PlaneGeometry(.5, .025), new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .14, fog: false })); m.rotation.x = -Math.PI / 2; m.rotation.z = Math.PI / 2; s.add(m); return m });
  corps.boundingSphere = new T.Sphere(V(0, 1, 0), 9); const plan = document.createElement('canvas'); plan.width = ids.image.width; plan.height = ids.image.height; const px = plan.getContext('2d', { willReadFrequently: true }); px.drawImage(ids.image, 0, 0);
  return { corps, px, r, s, cam, g, sol, rond, B, R, iO, E, force, seg, eau, mur, pl, traits };
}
/* articulation à deux segments : renvoie le milieu (genou, coude), l'extrémité atteinte et le côté du pli */
const ik = (a, but, l1, l2, pole) => { const d = but.clone().sub(a); let n = d.length(); const max = (l1 + l2) * .998; d.normalize(); n = Math.min(max, Math.max(Math.abs(l1 - l2) + .02, n)); const x = (l1 * l1 - l2 * l2 + n * n) / (2 * n), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), p = pole.clone().addScaledVector(d, -pole.dot(d)); if (p.lengthSq() < 1e-6) p.set(0, 0, 1); p.normalize(); return [a.clone().addScaledVector(d, x).addScaledVector(p, h), a.clone().addScaledVector(d, n), p] };
const TRONC = .485, borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), un = V(1, 1, 1);
function poser(c, p, dm) {
  const { B, R, iO } = c, h = V(...p.h), qp = qe(p.pe), qc = qe(p.ch), A = {}, M = (n, o, q, rep) => { const m = iO[n].matrixWorld; m.compose(o, q, un).multiply(new T.Matrix4().makeTranslation(-rep.x, -rep.y, -rep.z)); return m };
  const taille = h.clone().add(V(0, .18, 0).applyQuaternion(qp)), cou = taille.clone().add(V(0, TRONC - .18, 0).applyQuaternion(qc)), haut = V(0, TRONC * .35, 0);
  // tronc : courbe de Bézier du bassin au cou, orientation interpolée
  const p1 = h.clone().add(haut.clone().applyQuaternion(qp)), p2 = cou.clone().sub(haut.clone().applyQuaternion(qc)), q = new T.Quaternion();
  M('bassin', h, qp, R.bassin); M('buste', cou, qc, R.cou);
  for (const [n, u] of [['sp1', .24], ['sp2', .48]]) { const v = 1 - u, y = TRONC * (3 * v * v * u * .35 + 3 * v * u * u * .65 + u ** 3); M(n, h.clone().multiplyScalar(v ** 3).addScaledVector(p1, 3 * v * v * u).addScaledVector(p2, 3 * v * u * u).addScaledVector(cou, u ** 3), q.slerpQuaternions(qp, qc, lisse(u)), V(0, R.bassin.y + y, 0)) }
  const qt = qc.clone().multiply(qe(p.te)); M('tete', R.tete.clone().applyMatrix4(M('cou', cou, q.slerpQuaternions(qc, qt, .5), R.cou)), qt, R.tete);
  for (const [k, s] of [['l', 1], ['r', -1]]) {
    const L = k.toUpperCase(), r = R[k], but = V(...p['m' + k]), dans = v => v.clone().sub(R.cou).applyQuaternion(qc).add(cou);
    // l'omoplate accompagne le bras
    const d = but.clone().sub(dans(r.ep)), loin = borne(d.length() / .5); d.normalize().applyQuaternion(qc.clone().invert()); const qk = qc.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(0, -s * 14 * d.z * loin * rad, s * (borne((d.y + .35) / 1.35) * 32 * loin - 4 + p.ep[0]) * rad))), sc = dans(r.sc); M('cla' + L, sc, qk, r.sc);
    const ep = r.ep.clone().sub(r.sc).applyQuaternion(qk).add(sc), [co, po, pb] = ik(ep, but, BRAS, AVANT, V(...p['c' + k]).applyQuaternion(qe([0, p.ch[1], 0])));
    iO['bra' + L].matrixWorld.multiplyMatrices(repere(ep, co, pb), r.bra); iO['ava' + L].matrixWorld.multiplyMatrices(repere(co, po, pb), r.ava);
    // la main ne traverse pas le sol
    const dm_ = po.clone().sub(co).normalize(); if (!dm.eau && po.y + dm_.y * .12 < .045) { const av = V(0, 0, 1).applyQuaternion(qe([0, p.ch[1], 0])), y = borne((.045 - po.y) / .12, -1, .3); dm_.y = 0; if (dm_.length() < .5) dm_.addScaledVector(av, .8); dm_.normalize().multiplyScalar(Math.sqrt(1 - y * y)).y = y } iO['mai' + L].matrixWorld.multiplyMatrices(repere(po, po.clone().add(dm_), pb), r.mai);
    const ha = h.clone().add(V(s * .1105, -.032, -.004).applyQuaternion(qp)), [ge, ch, pg] = ik(ha, V(...p['p' + k]), CUISSE, TIBIA, V(...p['g' + k]).applyQuaternion(qe([0, p.pe[1], 0]))), qa = qe(p['a' + k]);
    iO['cui' + L].matrixWorld.multiplyMatrices(repere(ha, ge, pg), r.cui); iO['tib' + L].matrixWorld.multiplyMatrices(repere(ge, ch, pg), r.tib); M('pie' + L, ch, qa, r.ch); B['pi' + k].position.copy(ch); B['pi' + k].quaternion.copy(qa);
    const jb = ge.clone().sub(ch).normalize(); B['bas' + k].position.copy(ch).addScaledVector(jb, .045); B['bas' + k].quaternion.setFromUnitVectors(HAUT, jb);
    A['m' + k] = po.clone().addScaledVector(dm_, .085); A['p' + k] = ch.clone().add(V(0, -.062, .06).applyQuaternion(qa)); A['t' + k] = ha.clone().lerp(ge, .8); A['d' + k] = cou.clone().add(V(s * .19, -.14, -.13).applyQuaternion(qc));
  }
  let i = 0; const trait = (a, b, r) => { const m = c.seg[i++]; if (!m) return; m.visible = true; const d = b.clone().sub(a), n = d.length(); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(HAUT, d.normalize()); m.scale.set(r, n, r) };
  for (const l of dm.e || []) if (l[2] === 'boucle') { const a = A[l[0]], b = A[l[1]], u = V(0, 0, 1), o = b.clone().sub(a).normalize(), ax = V(...p.h).sub(a).normalize(); u.crossVectors(o, ax).normalize(); const e = o.multiplyScalar(-.088); for (const z of [.085, -.085]) trait(a.clone().addScaledVector(u, z).add(e), b.clone().addScaledVector(u, z).sub(e), .012); trait(a.clone().addScaledVector(u, .085).add(e), a.clone().addScaledVector(u, -.085).add(e), .012); trait(b.clone().addScaledVector(u, .085).sub(e), b.clone().addScaledVector(u, -.085).sub(e), .012) } else for (let j = 0; j < l.length - 1; j++) trait(A[l[j]], A[l[j + 1]], .009);
  while (i < c.seg.length) c.seg[i++].visible = false;
  if (dm.planche) c.pl.position.set(0, dm.eau + .01, 1.03);
}
let boucle = 0, actuel, memo = {};
/* cadrage : la caméra recule juste assez pour contenir tout le mouvement */
function cadrer(c, dm) {
  const k = dm.a, q = c.cam.aspect; if (c.vue?.k === k && c.vue.q === q) return c.vue; const [az, el] = dm.cam.map(x => x * rad), P = [], o = V(0, 0, 0);
  for (let i = 0; i < 24; i++) { poser(c, dm.a(i * .31), dm); for (const m of ['tete', 'maiL', 'maiR', 'pieL', 'pieR', 'avaL', 'avaR', 'tibL', 'tibR', 'bassin']) { const n = { tete: [0, 1.78, .03], mai: [.57, 1.02, .31], pie: [.19, 0, .16], ava: [.4, 1.2, 0], tib: [.15, .52, .05], bassin: [0, .92, -.12] }[m.replace(/[LR]$/, '')]; P.push(V(m.endsWith('R') ? -n[0] : n[0], n[1], n[2]).applyMatrix4(c.iO[m].matrixWorld)) } }
  const f = V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), d = V(Math.cos(az), 0, -Math.sin(az)), h = f.clone().cross(d), ty = Math.tan(c.cam.fov / 2 * rad) * .88, tx = ty * q; let D = 3;
  for (let n = 0; n < 12; n++) { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of P) { const u = p.clone().sub(o), z = D - u.dot(f), x = u.dot(d) / z, y = u.dot(h) / z; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) } o.addScaledVector(d, (x0 + x1) / 2 * D).addScaledVector(h, (y0 + y1) / 2 * D); D *= .4 + .6 * Math.max((x1 - x0) / 2 / tx, (y1 - y0) / 2 / ty) }
  return c.vue = { k, q, x: o.x, y: o.y, z: o.z, d: D };
}
/* image à l'instant t, avec un angle de caméra supplémentaire (doigt) */
function dessiner(c, dm, t, tour = 0) {
  const v = cadrer(c, dm), a = (dm.cam[0] + tour) * rad, e = dm.cam[1] * rad; c.cam.position.set(v.x + Math.sin(a) * Math.cos(e) * v.d, v.y + Math.sin(e) * v.d, v.z + Math.cos(a) * Math.cos(e) * v.d); c.cam.lookAt(v.x, v.y, v.z); poser(c, dm.a(t), dm);
  if (dm.eau) { const p = c.eau.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 5 + t * 2) * .012 + Math.sin(p.getY(i) * 7 - t * 3) * .012); p.needsUpdate = true; c.eau.geometry.computeVertexNormals(); c.eau.position.y = dm.eau }
  c.traits.forEach((m, i) => { m.visible = !!dm.sol; if (dm.sol) m.position.set((i % 2 ? .55 : -.55), .002, 2.4 - ((t * dm.sol + i * .7) % 4.9)) }); c.r.render(c.s, c.cam);
}
function preparer(c, dm, miroir, muscles = []) {
  c.g.scale.x = miroir ? -1 : 1; c.eau.visible = !!dm.eau; c.sol.visible = c.rond.visible = !dm.eau; c.mur.visible = !!dm.mur; if (dm.mur) c.mur.position.set(0, 1.05, dm.mur + .06); c.pl.visible = !!dm.planche;
  c.force.value.fill(0); muscles.forEach((l, i) => l.forEach(m => { const k = c.E.groupes.indexOf(m); if (k > 0) c.force.value[k] = i ? .38 : 1 }));
}
/* muscle sous le point (x, y) de l'écran : on lance un rayon, puis on lit son numéro dans muscles.png */
function muscleA(c, v, x, y) {
  const b = v.getBoundingClientRect(), ry = new T.Raycaster(); ry.setFromCamera(new T.Vector2((x - b.left) / b.width * 2 - 1, 1 - (y - b.top) / b.height * 2), c.cam); const t = ry.intersectObject(c.corps)[0]; if (!t) return null;
  const W = c.px.canvas.width, H = c.px.canvas.height, u = t.uv.x * W, w = (1 - t.uv.y) * H; // entre deux muscles, on prend le plus proche
  for (let d = 0; d <= 26; d += 2) for (let a = 0; a < 8; a++) { const k = c.px.getImageData(Math.round(u + d * Math.cos(a * Math.PI / 4)), Math.round(w + d * Math.sin(a * Math.PI / 4)), 1, 1).data[0]; if (k && c.E.groupes[k]) return c.E.groupes[k] } return null;
}
let vise = null;
export const colorer = muscles => { if (ctx) { ctx.force.value.fill(0); muscles.forEach((l, i) => l.forEach(m => { const k = ctx.E.groupes.indexOf(m); if (k > 0) ctx.force.value[k] = i ? .38 : 1 })) } };
/* fait pivoter la vue jusqu'à cet angle : 0 de face, 180 de dos */
export const tourner = a => vise = a;
export function arreter() { cancelAnimationFrame(boucle); actuel = null;  ctx?.r.domElement.remove() }
/* place l'animation dans un élément ; glisser le doigt fait tourner la vue */
/* muscles : [travaillés en priorité, travaillés aussi] */
export async function monter(el, nom, { muscles, miroir = false, enPause = () => false, toucher } = {}) {
  arreter(); vise = null; const dm = D[nom], moi = actuel = {}; if (!dm) return false; const c = await charger(); if (moi !== actuel || !el.isConnected) return true; const v = c.r.domElement; v.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:pan-y;cursor:grab'; v.setAttribute('role', 'img'); v.setAttribute('aria-label', 'Démonstration animée : ' + nom); el.append(v); preparer(c, dm, miroir, muscles); c.r.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  const id = nom + miroir; let t = memo.id === id ? memo.t : 0, av = 0, tour = 0, x0 = null, l = 0, h = 0; const calme = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let dep = null; v.onpointerdown = e => { x0 = e.clientX; dep = [e.clientX, e.clientY]; vise = null; try { v.setPointerCapture(e.pointerId) } catch {} }; v.onpointermove = e => { if (x0 !== null) { tour -= (e.clientX - x0) * .6; x0 = e.clientX } }; v.onpointercancel = () => x0 = dep = null; v.onpointerup = e => { x0 = null; if (toucher && dep && Math.hypot(e.clientX - dep[0], e.clientY - dep[1]) < 9) { const m = muscleA(c, v, e.clientX, e.clientY); if (m) toucher(m) } dep = null };
  const pas = n => { if (moi !== actuel) return; if (!el.isConnected) return arreter(); boucle = requestAnimationFrame(pas); const dt = Math.min(.05, (n - av) / 1000 || 0); av = n; if (!enPause()) t += dt * (calme ? .4 : 1); memo = { id, t }; if (vise !== null) { const d = ((vise - tour) % 360 + 540) % 360 - 180; tour += calme ? d : d * Math.min(1, dt * 7); if (Math.abs(d) < .3) vise = null } const w = el.clientWidth, z = el.clientHeight; if (!w || !z) return; if (w !== l || z !== h) { l = w; h = z; c.r.setSize(w, z, false); c.cam.aspect = w / z; c.cam.updateProjectionMatrix() } dessiner(c, dm, t, tour) }; boucle = requestAnimationFrame(pas); return true;
}
/* image fixe, pour fabriquer les vignettes */
export async function photo(nom, t, w, h, muscles, o = {}) { const c = await charger(), p = D[nom].a(t), dm = { ...D[nom], a: () => p, ...o }; preparer(c, dm, o.miroir, muscles); c.r.setPixelRatio(1); c.r.setSize(w, h, false); c.cam.aspect = w / h; c.cam.updateProjectionMatrix(); dessiner(c, dm, t, o.tour || 0); return c.r.domElement.toDataURL('image/webp', .86) }
