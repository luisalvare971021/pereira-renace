// Las cuatro esculturas de los parques. Ejes de cada una: y arriba; medidas en metros a tamaño real.
// Fundadores está leída en una foto; Prometeo (UTP), La Rebeca y el busto se aproximan por su descripción en el inventario.
import { E, C, K, V } from '../bolivar/motor.mjs';
import { Figura } from './cuerpo.mjs';

const azar = s => () => { s = s * 16807 % 2147483647; return s / 2147483647; };

// Jirones de bronce que se enroscan en el borde de una cavidad: centro, ejes a (largo), b (ancho) y hacia afuera v.
// Cada jirón son tres hebras que nacen juntas dentro de la cavidad, saltan el borde y se cierran en voluta
function jirones(F, c, a, b, v, ra, rb, n, alto, r) {
  const e = F.e, l = [];
  for (let i = 0; i < n; i++) {
    const t = (i + (r() - .5) * .8) / n * 6.2832, ca = Math.cos(t), sb = Math.sin(t), h = alto(t) * (.55 + r() * .85), lado = r() < .5 ? -1 : 1, tuerce = .25 + r() * .85, riza = .7 + r() * .8;
    const o = V.uni(V.mas(a.map(x => x * ca / ra), b, sb / rb)), w = V.cruz(v, o).map(x => x * lado), p0 = V.mas(V.mas(c, a, ca * ra * e), b, sb * rb * e), g = .0085 + h * .085 + r() * .003;
    for (let k = -1; k < 2; k++) {
      const q = (f, u, s) => V.mas(V.mas(V.mas(p0, o, f * h * e), v, u * h * e), w, (s * tuerce * h + k * g * (1.45 - .5 * Math.min(1, Math.abs(s)))) * e), m = 1 - Math.abs(k) * .18, d = k * .05;
      l.push(C([[...q(-.55, -.75, 0), g * .7 * e], [...q(-.30, .05, .0), g * m * e], [...q(.10, .46 + d, .15), g * 1.08 * m * e], [...q(.58, .58 + d, .45), g * m * e], [...q(.98, .34, .85), g * .82 * m * e], [...q(1.02, .02, 1.15 * riza), g * .60 * m * e], [...q(.80, -.08, 1.25 * riza), g * .36 * e], [...q(.70, .10, 1.1 * riza), g * .16 * e]], { suave: 5 }));
    }
  }
  F.mas(.010, .0015, l);
}

// Monumento a los Fundadores: x hacia la mano extendida, z hacia quien mira; el origen es el remate de la columna
export function fundadores() {
  const F = new Figura(1.62);
  F.marca = 1.7;
  const Pv = [-.46, .27, .02], Ch = [.40, .46, .0];
  const { s, v, l, at } = F.torso(Pv, Ch, [-.05, .30, 1], { grueso: 1.24 }); // l: costado izquierdo, hacia abajo
  // brazo derecho arriba, izquierdo al frente
  const hd = at(Ch, .125, 0, -.170), hi = at(Ch, .150, .010, .130), cod = [.52, 1.30, .05], mun = [.485, 1.73, .10], coi = [1.23, .50, .06], mui = [1.66, .57, .10];
  F.brazo(hd, cod, mun, [.1, 0, 1], { grueso: 1.34 });
  F.mano(mun, [-.05, 1, .04], [.05, -.02, 1], 1, { cierra: .10, abre: 1.1, talla: 1.22 });
  F.brazo(hi, coi, mui, [0, .35, 1], { grueso: 1.34 });
  F.mano(mui, [1, .10, .10], [-.1, .30, 1], -1, { cierra: .13, abre: 1.0, talla: 1.22 });
  F.mas(.06, .05, F.cad([[at(Ch, .06, -.02, -.10), .072], [at(Ch, .13, -.01, -.165), .062]]), F.cad([[at(Ch, .06, -.02, .08), .078], [at(Ch, .16, -.0, .125), .062]]));
  // piernas dobladas, los pies recogidos hacia atrás
  const cd = V.mas(V.mas(Pv, l, -.150), v, .02), ci = V.mas(V.mas(Pv, l, .125), v, .02), rd = [-1.72, .33, .32], ri = [-1.62, -.10, .30], td = [-.96, -.22, .10], ti = [-.86, -.42, .16];
  F.pierna(cd, rd, td, [-.35, .55, .8], { espinilla: [-.6, -.8, .4], grueso: 1.54 });
  F.pierna(ci, ri, ti, [-.35, -.1, 1], { espinilla: [-.45, -.9, .4], grueso: 1.54 });
  F.pie(td, [.42, -.88, .10], [.55, .30, .75], 1);
  F.pie(ti, [.40, -.90, .06], [.55, .30, .75], 1);
  // el pecho es un cuenco abierto que se lleva también el cuello y la cabeza
  const cen = V.mas(V.mas(Ch, s, .115 * 1.62), l, -.012 * 1.62);
  F.mas(.05, .02, F.eli(V.mas(cen, v, -.005), [.225, .128, .190], s, l));
  F.menos(.018, .01, F.eli(V.mas(cen, v, .075 * 1.62), [.186, .132, .146], s, l));
  const r = azar(77);
  jirones(F, V.mas(cen, v, .070 * 1.62), s, l, v, .186, .146, 27, t => .098 + .045 * Math.max(0, Math.cos(t + .7)), r);
  jirones(F, V.mas(cen, v, .052 * 1.62), s, l, v, .204, .168, 21, t => .082 + .030 * Math.max(0, Math.cos(t + .7)), r);
  return F.G;
}

// Prometeo de la UTP: figura tendida, el vientre abierto, sin rostro y con una estrella en cada mano
export function prometeo() {
  const F = new Figura(1.46);
  F.marca = 1.6;
  const Pv = [-.36, .30, 0], Ch = [.30, .50, .02];
  const { s, v, l, at } = F.torso(Pv, Ch, [-.20, .62, .78], { grueso: 1.12 });
  const mano = (S, D, W, fr, dir, palma, lado) => {
    F.brazo(S, D, W, fr, { palma, grueso: 1.18 });
    F.mano(W, dir, palma, lado, { cierra: .62, abre: .5, pulgar: .6, talla: 1.15 });
    // estrella de cinco puntas sostenida por la palma
    const d = V.uni(dir), p = V.uni(V.mas(palma, d, -V.punto(palma, d))), t = V.cruz(d, p), c = V.mas(V.mas(W, d, .105 * F.e), p, .070 * F.e), pun = [];
    for (let k = 0; k < 5; k++) {
      const g = k * 1.25664 + .3, w = V.mas(d.map(x => x * Math.cos(g)), t, Math.sin(g));
      pun.push(C([[...c, .062 * F.e], [...V.mas(c, w, .070 * F.e), .038 * F.e], [...V.mas(c, w, .165 * F.e), .006 * F.e]], { n: p, f: .55, suave: 0 }));
    }
    F.mas(.004, .008, pun);
  };
  mano(at(Ch, .135, 0, .165), [.86, .22, .46], [1.26, .34, .62], [.2, .9, .3], [1, .35, .25], [-.3, .92, .1], -1);
  mano(at(Ch, .135, 0, -.165), [.84, .92, -.12], [1.22, 1.10, -.02], [-.3, .5, .8], [1, .45, .15], [-.35, .9, .3], 1);
  // cabeza echada hacia atrás, sin facciones
  const ca = at(Ch, .345, -.045), cuello = at(Ch, .12, -.02);
  F.mas(.03, .02, F.cad([[cuello, .066], [V.mez(cuello, ca, .55), .056], [ca, .058]]));
  F.cabeza(ca, V.mas(s, v, -.35), v, { lisa: 1 });
  // piernas estiradas, una más recogida
  const k1 = [-1.02, .22, .30], k2 = [-.98, .50, -.10], t1 = [-1.62, .16, .16], t2 = [-1.50, .16, -.22];
  F.pierna(V.mas(V.mas(Pv, l, .085 * F.e), s, -.03), k1, t1, [-.1, .75, .65], { grueso: 1.22 });
  F.pierna(V.mas(V.mas(Pv, l, -.085 * F.e), s, -.03), k2, t2, [-.2, .9, .4], { espinilla: [-.55, .75, .35], grueso: 1.22 });
  F.pie(t1, [-.95, .05, .10], [-.1, .8, .6], 1);
  F.pie(t2, [-.90, -.30, .05], [-.3, .85, .4], -1);
  F.mas(.05, .02, F.cad([[V.mas(Pv, v, .085 * F.e), .060], [V.mas(V.mas(Pv, v, .07 * F.e), s, -.10 * F.e), .040]]));
  // vientre abierto
  const cen = V.mez(Pv, Ch, .56);
  F.mas(.05, .02, F.eli(cen, [.165, .092, .138], s, l));
  F.menos(.016, .01, F.eli(V.mas(cen, v, .062 * F.e), [.130, .092, .094], s, l));
  jirones(F, V.mas(cen, v, .058 * F.e), s, l, v, .134, .100, 21, () => .066, azar(31));
  // tetón que lo une a la columna
  F.mas(.05, .02, K([0, .30, -.03], [0, -.02, 0], .15, .20, .02));
  return F.G;
}

// La Rebeca: aguadora de cemento, de rodillas, sentada sobre los talones. x al frente
export function rebeca() {
  const F = new Figura(1.04);
  F.marca = 1.25;
  const e = F.e, Pv = [-.10, .30, 0], Ch = [.02, .62, 0];
  const { s, v, l, at } = F.torso(Pv, Ch, [1, -.25, 0], { mujer: 1, grueso: .86 });
  F.mas(.030, .012, [-1, 1].map(k => F.eli(at(Ch, .012, .078, .058 * k), [.050, .046, .050], s, l)));
  const H = k => V.mas(V.mas(Pv, l, .072 * k * e), v, .01), R = k => [.40, .098, -.120 * k], T = k => [-.13, .062, -.105 * k];
  for (const k of [-1, 1]) {
    F.pierna(H(k), R(k), T(k), [.35, 1, 0], { espinilla: [0, -1, 0], grueso: 1.02 });
    F.pie(T(k), [-1, -.12, 0], [0, -1, 0], k);
  }
  // cántaro sobre el muslo derecho, sostenido con las dos manos e inclinado
  const o = [.385, .290, .045], ej = V.uni([.62, .78, .10]), w = (a, r) => [...V.mas(o, ej, a), r];
  F.mas(.006, .02, C([w(-.13, .045), w(-.08, .095), w(.0, .118), w(.075, .092), w(.115, .050), w(.150, .042), w(.180, .058)], { suave: 6 }), C([w(.183, .061), w(.190, .061)], { suave: 0 }));
  F.menos(.006, .01, C([w(.10, .034), w(.16, .034), w(.21, .048)], { suave: 4 }));
  const hD = at(Ch, .108, -.005, -.128), hI = at(Ch, .108, -.005, .128); // l apunta a su izquierda
  const cD = [.10, .50, l[2] < 0 ? .275 : -.275], cI = [.12, .47, -cD[2]], sg = Math.sign(cD[2]);
  F.brazo(hD, cD, [.345, .435, sg * .165], [1, .2, 0], { grueso: .80, palma: [.2, 0, -sg] });
  F.mano([.345, .435, sg * .165], [.72, .10, -sg * .36], [.1, -.2, -sg], sg > 0 ? -1 : 1, { cierra: .30 });
  F.brazo(hI, cI, [.335, .335, -sg * .085], [1, .2, 0], { grueso: .80, palma: [.2, 0, sg] });
  F.mano([.335, .335, -sg * .085], [.80, -.18, sg * .22], [.1, .2, sg], sg > 0 ? 1 : -1, { cierra: .30 });
  // túnica: ceñida al torso y recogida sobre los muslos
  const falda = [];
  for (const k of [-1, 1]) falda.push(F.cad([[H(k), .108], [V.mez(H(k), R(k), .5), .098], [V.mez(H(k), R(k), .88), .080]]));
  falda.push(F.cad([[V.mas(Pv, v, .05), .118], [[.18, .165, 0], .110], [[.33, .110, 0], .085]]), F.eli([-.08, .15, 0], [.22, .15, .200], [1, 0, 0]), F.eli([.10, .06, 0], [.34, .055, .190], [1, 0, 0]));
  F.mas(.030, .040, falda);
  const pl = [];
  for (let i = -5; i <= 5; i++) pl.push([[[-.06 + Math.abs(i) * .004, .42, i * .032], 0], [[.10, .36, i * .036], 7], [[.26, .30, i * .032], 9], [[.36, .22, i * .028], 5], [[.42, .12, i * .026], 0]]);
  for (const k of [-1, 1]) for (let i = 0; i < 5; i++) pl.push([[[-.12 - i * .02, .40 - i * .01, .15 * k], 0], [[-.05 + i * .05, .28 - i * .02, .21 * k], 8], [[.10 + i * .06, .17 - i * .015, .20 * k], 7], [[.24 + i * .05, .10, .17 * k], 0]]);
  F.relieve(.013, 1, pl);
  F.relieve(.014, -1, [[[[-.02, .44, -.16], 6], [[.08, .43, -.06], 8], [[.08, .43, .06], 8], [[-.02, .44, .16], 6]], [[at(Ch, .13, .02, -.12), 0], [at(Ch, .06, .10, -.05), 5], [at(Ch, .045, .12, .02), 5], [at(Ch, .02, .10, .10), 0]]]);
  const br = [];
  for (let i = -3; i <= 3; i++) br.push([[at(Ch, .04, .13, .022 * i), 0], [at(Ch, -.08, .12, .026 * i), 4.5], [at(Ch, -.20, .11, .022 * i), 0]]);
  F.relieve(.011, 1, br);
  // cabeza inclinada hacia el agua, pelo recogido
  const ca = [.115, .966, .0], cu = at(Ch, .13, -.02);
  F.mas(.028, .02, F.cad([[cu, .056], [V.mez(cu, ca, .5), .046], [V.mas(ca, [0, -1, 0], .05), .048]]));
  const c = F.cabeza(ca, [.30, 1, 0], [1, -.42, .06], { e: 1.0, dama: 1 });
  const pelo = [];
  for (let i = 0; i < 15; i++) {
    const t = (i / 14 - .5) * 2.6, z = Math.sin(t) * .078, y = Math.cos(t) * .098;
    pelo.push(c.cad([[c.q(.070 - Math.abs(z) * .52, .046 + y * .36, z * .90), .0080], [c.q(.046 - Math.abs(z) * .42, .040 + y * .66, z * 1.0), .0125], [c.q(.004 - Math.abs(z) * .30, .036 + y * .88, z * 1.04), .0145], [c.q(-.056, .028 + y * .68, z * 1.0), .0140], [c.q(-.100, .010 + y * .15, z * .40), .010]], { suave: 5, es: [4, .0016, i] }));
  }
  F.mas(.006, .007, c.eli(c.q(-.028, .037), [.092, .085, .081], c.f, c.s), pelo);
  F.mas(.010, .006, c.eli(c.q(-.118, .008), [.040, .038, .042], c.f, c.s));
  F.relieve(.006, 1, [0, 1, 2, 3].map(i => [[c.q(-.12, .045, -.03 + i * .02), 0], [c.q(-.165, .010, -.024 + i * .016), 4], [c.q(-.12, -.035, -.02 + i * .013), 0]]));
  // piedra donde se arrodilla
  F.mas(.015, .02, K([.10, -.03, 0], [.10, .012, 0], .46, .44, .012));
  return F.G;
}

// Busto de Rafael Uribe Uribe: x al frente. 0,75 m de alto; el origen es el asiento sobre el pedestal
export function uribe() {
  const F = new Figura(1.34);
  F.marca = 1.5;
  const e = F.e, q = (x, y, z) => [x * e, y * e, z * e], ambos = f => [...f(-1), ...f(1)];
  // pecho cortado con casaca abotonada
  F.mas(.045, .045,
    F.eli(q(-.010, .115, 0), [.115, .165, .185], [1, 0, 0]),
    ambos(k => [F.eli(q(-.015, .165, .150 * k), [.078, .060, .075], [1, 0, 0]), F.eli(q(.050, .105, .078 * k), [.060, .085, .085], [1, 0, 0])]),
    F.cad([[q(-.030, .235, 0), .085], [q(-.012, .300, 0), .064]]));
  F.menos(.012, .004, E(q(0, -.17, 0), [.40, .19, .60]));
  for (const k of [-1, 1]) F.menos(.02, .004, E(q(-.02, .02, .335 * k), [.40, .30, .115].map(v => v * e), [1, 0, 0]));
  F.mas(.014, .012, K(q(0, -.02, 0), q(0, .045, 0), .085 * e, .066 * e, .008), K(q(0, -.028, 0), q(0, -.004, 0), .105 * e, .105 * e, .006));
  // cuello alto, solapas, botones y charreteras
  F.mas(.007, .006, ambos(k => [F.cad([[q(-.098, .288, 0), .017], [q(-.070, .286, .058 * k), .017], [q(-.012, .270, .080 * k), .017], [q(.044, .246, .052 * k), .016], [q(.070, .230, .014 * k), .012]], { n: [.25, 1, 0], f: 1.9 })]));
  F.relieve(.010, -1, ambos(k => [
    [[q(.07, .235, .03 * k), 3], [q(.12, .19, .075 * k), 8], [q(.14, .13, .085 * k), 8], [q(.15, .06, .045 * k), 5], [q(.15, .02, .02 * k), 0]],
    [[q(.0, .235, .11 * k), 0], [q(.0, .225, .16 * k), 7], [q(-.01, .195, .205 * k), 8]]]));
  F.relieve(.007, 1, [[[q(.12, .23, .004), 0], [q(.15, .15, .006), 5], [q(.15, .05, .006), 5], [q(.12, .0, .006), 0]], ...ambos(k => [[[q(.08, .225, .05 * k), 0], [q(.12, .17, .098 * k), 5], [q(.14, .10, .098 * k), 5], [q(.14, .03, .05 * k), 0]], [[q(.03, .20, .13 * k), 0], [q(.06, .13, .16 * k), 6], [q(.06, .06, .16 * k), 4], [q(.05, .0, .13 * k), 0]]])]);
  F.mas(.002, .001, [0, 1, 2, 3].map(i => F.eli(F.pega(q(.16, .180 - i * .042, .0)), [.0085, .0085, .0085])));
  // cabeza
  const c = F.cabeza(q(.012, .418, 0), [-.04, 1, 0], [1, .02, 0]);
  F.mas(.020, .012, F.cad([[q(-.022, .27, 0), .060], [q(-.012, .33, 0), .060]]));
  // bigote ancho de puntas largas
  F.mas(.004, .003, ambos(k => [0, 1, 2, 3, 4].map(i => c.cad([[c.q(.1005 - i * .001, -.036 - i * .0022, .002 * k), .0045], [c.q(.0995, -.0415 - i * .0024, .020 * k), .0062], [c.q(.084, -.0465 - i * .0014, .041 * k), .0052], [c.q(.066, -.0445 + i * .001, .060 * k), .0022]], { suave: 5, es: [3, .0008, i] }))));
  // pelo corto, frente amplia y entradas
  const pelo = [], r = azar(12);
  const p = (a, t, sube = 0) => { const h = Math.sqrt(Math.max(.02, 1 - ((a + .014) / .102) ** 2)); return c.q(a, .036 + Math.cos(t) * (.080 + sube) * h, Math.sin(t) * (.076 + sube) * h); };
  for (let i = 0; i < 31; i++) for (let j = 0; j < 4; j++) { // peinado hacia atrás, en hiladas que se montan
    const t = (i / 30 - .5) * 3.05 + (r() - .5) * .05, en = Math.abs(t), entra = Math.exp(-(((en - .62) / .24) ** 2)) * .026, a0 = .056 - en * .010 - entra - j * .036 + (r() - .5) * .012, w = (r() - .5) * .10, s = .001 + r() * .003;
    pelo.push(c.cad([[p(a0, t, -.004), .0030], [p(a0 - .016, t + w * .2, s), .0066], [p(a0 - .040, t + w * .6, s + .001), .0072], [p(Math.max(-.110, a0 - .062), t + w, s - .001), .0046], [p(Math.max(-.114, a0 - .080), t + w * 1.3, -.004), .0022]], { suave: 4 }));
  }
  for (let i = 0; i < 15; i++) for (let j = 0; j < 2; j++) { // nuca
    const t = (i / 14 - .5) * 2.7, z = Math.sin(t), f = -Math.cos(t), y0 = .046 - j * .042, w = (r() - .5) * .008, m = (y, s) => { const h = Math.sqrt(Math.max(.1, 1 - ((y - .030) / .098) ** 2)); return c.q(-.014 + f * (.098 + s) * h, y, z * (.074 + s) * h + w * (y0 - y) * 20); };
    pelo.push(c.cad([[m(y0, -.002), .0040], [m(y0 - .020, .002), .0070], [m(y0 - .044, .001), .0062], [m(y0 - .060, -.004), .0025]], { suave: 4 }));
  }
  F.mas(.004, .003, pelo);
  F.mas(.006, .004, ambos(k => [0, 1, 2].map(i => c.cad([[c.q(.024 - i * .012, .018, .076 * k), .0055], [c.q(.020 - i * .010, -.004, .076 * k), .0060], [c.q(.020 - i * .010, -.026, .071 * k), .0030]], { suave: 4 }))));
  F.relieve(.0055, 1, [[[c.q(.09, .062, -.030), 0], [c.q(.10, .065, 0), 1.8], [c.q(.09, .062, .030), 0]], [[c.q(.09, .048, -.034), 0], [c.q(.10, .050, 0), 1.6], [c.q(.09, .048, .034), 0]], [[c.q(.10, .030, -.006), 0], [c.q(.10, .018, -.006), 1.6], [c.q(.10, .010, -.005), 0]]]);
  return F.G;
}

// caja de cada pieza, paso de la malla fina, triángulos finales y zonas que piden más detalle
export const PIEZAS = {
  fundadores: { min: [-2.1, -.9, -.55], max: [2.2, 2.2, .85], paso: .0095, meta: 11000, peso: (x, y, z) => x > .3 && x < 1.05 && z > .1 && y < 1 ? 1.4 : x > 1.62 || y > 1.7 || x > -1.0 && x < -.5 && y < -.45 ? 3 : 1 },
  prometeo: { min: [-2.1, -.3, -.75], max: [1.9, 1.75, 1.05], paso: .0095, meta: 7500, peso: (x, y) => x > 1.2 || x < -1.6 ? 2.5 : 1 },
  rebeca: { min: [-.6, -.1, -.6], max: [.75, 1.25, .6], paso: .0045, meta: 9000, peso: (x, y) => y > .84 ? 6 : 1 },
  uribe: { min: [-.3, -.1, -.45], max: [.35, .8, .45], paso: .0030, meta: 9000, peso: (x, y) => y > .42 ? x > 0 ? 7 : 3 : 1 }
};
