// Anatomía por piezas para las esculturas de los parques. Medidas de una persona de 1,75 m; e agranda la figura.
import { E, C, V, campo } from '../bolivar/motor.mjs';

export class Figura {
  constructor(e = 1) {
    this.e = e;
    this.marca = 1; // cuánto se marcan los músculos y pliegues
    this.G = [];
  }

  mas(k, ki, ...p) {
    this.G.push({ op: '+', k: k * this.e, ki: ki * this.e, p: p.flat() });
  }

  menos(k, ki, ...p) {
    this.G.push({ op: '-', k: k * this.e, ki: ki * this.e, p: p.flat() });
  }

  // elipsoide y cadena con los radios a escala de la figura
  eli(c, r, eje, lado) {
    return E(c, r.map(v => v * this.e), eje, lado);
  }

  cad(p, o) {
    return C(p.map(([q, r]) => [...q, r * this.e]), o);
  }

  // lleva un punto a la superficie ya modelada
  pega(p) {
    let q = p.slice(0, 3);
    const h = .003 * this.e, f = (x, y, z) => campo(this.G, x, y, z);
    for (let i = 0; i < 8; i++) {
      const d = f(...q);
      if (Math.abs(d) < 3e-4) break;
      const g = V.uni([f(q[0] + h, q[1], q[2]) - f(q[0] - h, q[1], q[2]), f(q[0], q[1] + h, q[2]) - f(q[0], q[1] - h, q[2]), f(q[0], q[1], q[2] + h) - f(q[0], q[1], q[2] - h)]);
      q = V.mas(q, g, -Math.max(-.06, Math.min(.06, d)) * .9);
    }
    return q;
  }

  // surcos (+) o lomos (-) sobre la superficie: líneas de [punto, hondura en milímetros]
  relieve(ancho, signo, lineas) {
    const p = lineas.map(l => {
      const c = C(l.map(([q, h]) => [...this.pega(q), Math.max(0, h) / 1000 * this.e]), { suave: 5 });
      c.b[3] += .02 * this.e;
      return c;
    });
    this.G.push({ op: '~', w: ancho * this.e, k: signo * this.marca, ki: 0, p });
  }

  // punto junto a un hueso: t a lo largo, fr hacia el frente, la hacia el lado
  hueso(A, B, frente) {
    const u = V.uni(V.menos(B, A)), n = V.uni(V.mas(frente, u, -V.punto(frente, u))), l = V.cruz(u, n);
    const f = (t, fr = 0, la = 0) => V.mas(V.mas(V.mez(A, B, t), n, fr * this.e), l, la * this.e);
    return Object.assign(f, { u, n, l });
  }

  // hombro, codo y muñeca; frente: hacia dónde mira el bíceps
  brazo(S, D, W, frente, o = {}) {
    const g = o.grueso || 1, a = this.hueso(S, D, frente), b = this.hueso(D, W, o.palma || frente), r = v => v * g;
    this.mas(.034, .030,
      this.cad([[S, r(.056)], [a(.35), r(.050)], [a(.72), r(.042)], [D, r(.038)]]),
      this.eli(a(.14), [.092, r(.056), r(.060)], a.u, a.l),
      this.eli(a(.52, .021), [.090, r(.033), r(.036)], a.u, a.l),
      this.eli(a(.46, -.024), [.110, r(.033), r(.038)], a.u, a.l),
      this.cad([[D, r(.038)], [b(.22), r(.043)], [b(.60), r(.034)], [W, r(.0255)]], { n: b.n, f: .88 }),
      this.eli(b(.22, .006, .017), [.092, r(.028), r(.026)], b.u, b.l),
      this.eli(b(.26, .004, -.016), [.098, r(.029), r(.025)], b.u, b.l),
      this.eli(a(.98, -.022), [.026, r(.020), r(.022)], a.u, a.l));
    this.relieve(.014, 1, [
      [[a(.30, .01, .05), 0], [a(.48, .0, .05), 4], [a(.80, .0, .045), 3], [a(.95, .01, .04), 0]],
      [[a(.30, .01, -.05), 0], [a(.48, .0, -.05), 4], [a(.80, .0, -.045), 3], [a(.95, .01, -.04), 0]],
      [[a(.16, .05, .01), 0], [a(.28, .05, .0), 4], [a(.36, .045, .0), 0]],
      [[b(.05, .05), 0], [b(.28, .05), 3.4], [b(.62, .04), 2.2], [b(.85, .03), 0]],
      [[b(.10, -.05), 0], [b(.36, -.05), 2.6], [b(.80, -.03), 0]]]);
    return b;
  }

  // muñeca, dirección de los dedos y de la palma; lado: 1 o -1 dice hacia dónde queda el pulgar
  mano(W, dir, palma, lado, o = {}) {
    const antes = this.e, e = this.e = antes * (o.talla || 1);
    const d = V.uni(dir), p = V.uni(V.mas(palma, d, -V.punto(palma, d))), t = V.cruz(d, p).map(v => v * lado);
    const q = (a, b = 0, c = 0) => V.mas(V.mas(V.mas(W, d, a * e), t, b * e), p, c * e), cierra = o.cierra ?? .16, abre = o.abre ?? 1;
    this.mas(.016, .012,
      this.cad([[q(-.012), .0255], [q(.030), .036], [q(.070), .041], [q(.092), .039]], { n: p, f: .40 }),
      this.eli(q(.040, .024, .010), [.036, .015, .017], V.mas(d, t, .45), t),
      this.eli(q(.046, -.026, .008), [.036, .013, .014], d, t));
    const largo = [.074, .083, .077, .060], dedos = [];
    for (let k = 0; k < 4; k++) {
      const v = V.uni(V.mas(d, t, (.15 - .10 * k) * abre)), l = largo[k];
      let x = q(.088 - (k === 3 ? .008 : 0) - (k === 0 ? .003 : 0), .0305 - .0205 * k), a = cierra * .4;
      const c = [[x, .0100]];
      for (const [f, r] of [[.42, .0096], [.32, .0088], [.26, .0072]]) {
        a += cierra * (1 + k * .12);
        x = V.mas(V.mas(x, v, Math.cos(a) * l * f * e), p, Math.sin(a) * l * f * e);
        c.push([x, r]);
      }
      dedos.push(this.cad(c, { suave: 4 }));
    }
    const u = V.uni(V.mas(V.mas(d, t, .85 * (o.pulgar ?? 1)), p, .25 + cierra * .5));
    dedos.push(this.cad([[q(.030, .028, .004), .0145], [V.mas(q(.030, .030, .004), u, .036 * e), .0118], [V.mas(V.mas(q(.030, .030, .004), u, .064 * e), d, .006 * e), .0088]], { suave: 4 }));
    this.mas(.007, .0015, dedos);
    this.relieve(.006, 1, [[[q(.030, .010, .03), 0], [q(.050, .016, .03), 2], [q(.078, .036, .03), 0]], [[q(.070, -.03, .03), 0], [q(.076, .0, .03), 1.8], [q(.082, .026, .03), 0]]]);
    this.e = antes;
  }

  // cadera, rodilla y tobillo; frente: hacia dónde mira la rodilla
  pierna(H, K, A, frente, o = {}) {
    const g = o.grueso || 1, a = this.hueso(H, K, frente), b = this.hueso(K, A, o.espinilla || frente), r = v => v * g;
    this.mas(.045, .040,
      this.cad([[H, r(.086)], [a(.30), r(.080)], [a(.70), r(.062)], [K, r(.052)]]),
      this.eli(a(.44, .026, .012), [.165, r(.048), r(.052)], a.u, a.l),
      this.eli(a(.76, .020, .026), [.062, r(.028), r(.026)], a.u, a.l),
      this.eli(a(.80, .020, -.027), [.055, r(.028), r(.026)], a.u, a.l),
      this.eli(a(.46, -.030), [.160, r(.044), r(.050)], a.u, a.l),
      this.eli(V.mas(K, V.uni(V.menos(a.n, b.u)), .036 * this.e), [.034, .024, .030], b.u, b.l),
      this.eli(a(.955, .012, .034), [.034, .030, .020], a.u, a.l),
      this.eli(a(.955, .012, -.034), [.034, .030, .020], a.u, a.l),
      this.cad([[a(1, .052), .020], [b(.12, .046), .016]]),
      this.cad([[K, r(.050)], [b(.25), r(.050)], [b(.60), r(.037)], [A, r(.029)]]),
      this.eli(b(.27, -.030, .017), [.092, r(.030), r(.028)], b.u, b.l),
      this.eli(b(.30, -.028, -.017), [.100, r(.029), r(.027)], b.u, b.l),
      this.cad([[b(.10, .028), .018], [b(.45, .026), .015], [b(.92, .012), .014]]),
      this.cad([[b(.55, -.030), .016], [b(.95, -.030), .011]]));
    this.relieve(.018, 1, [
      [[a(.25, .06, .05), 0], [a(.52, .03, .065), 5], [a(.80, .02, .055), 4], [a(.95, .02, .05), 0]],
      [[a(.25, .06, -.05), 0], [a(.52, .03, -.065), 5], [a(.80, .02, -.055), 4], [a(.95, .02, -.05), 0]],
      [[a(.45, .08, 0), 0], [a(.68, .07, 0), 4], [a(.86, .06, 0), 3], [a(.93, .06, 0), 0]],
      [[b(.12, .0, .05), 0], [b(.35, -.005, .05), 4], [b(.65, -.008, .04), 3], [b(.85, .0, .03), 0]],
      [[b(.12, .0, -.05), 0], [b(.35, -.005, -.05), 4], [b(.65, -.008, -.04), 3], [b(.85, .0, -.03), 0]],
      [[b(.15, -.07, 0), 0], [b(.35, -.06, 0), 4], [b(.52, -.05, 0), 0]]]);
    return b;
  }

  // tobillo, dirección de los dedos y del empeine
  pie(A, dir, empeine, lado) {
    const e = this.e, d = V.uni(dir), n = V.uni(V.mas(empeine, d, -V.punto(empeine, d))), t = V.cruz(d, n).map(v => v * lado);
    const q = (a, b = 0, c = 0) => V.mas(V.mas(V.mas(A, d, a * e), t, b * e), n, c * e);
    this.mas(.026, .022,
      this.eli(q(-.034, 0, -.042), [.036, .032, .029], d, t),
      this.cad([[q(0), .031], [q(.045, .002, -.022), .033], [q(.100, .004, -.044), .032], [q(.140, .004, -.054), .030]], { n, f: .84 }),
      this.eli(q(.136, .004, -.058), [.036, .017, .044], d, t),
      this.eli(q(.0, .030, .0), [.015, .015, .010], d, t),
      this.eli(q(-.004, -.030, -.005), [.015, .015, .010], d, t));
    const dedos = [];
    for (let k = 0; k < 5; k++) {
      const l = [.050, .044, .040, .034, .028][k], r = k ? .0095 : .0135, x = q(.158 - k * k * .0035, .032 - k * .0165, -.060);
      dedos.push(this.cad([[x, r], [V.mas(V.mas(x, d, l * .55 * e), n, .004 * e), r], [V.mas(V.mas(x, d, l * e), n, -.004 * e), r * .86]], { suave: 3 }));
    }
    this.mas(.010, .002, dedos);
  }

  // pelvis, pecho, hacia dónde mira el vientre y el costado izquierdo del cuerpo
  torso(Pv, Ch, vientre, o = {}) {
    const e = this.e, s = V.uni(V.menos(Ch, Pv)), v = V.uni(V.mas(vientre, s, -V.punto(vientre, s))), l = V.cruz(s, v), g = o.grueso || 1;
    const at = (c, a = 0, b = 0, d = 0) => V.mas(V.mas(V.mas(c, s, a * e), v, b * e), l, d * e), ambos = f => [...f(-1), ...f(1)];
    this.mas(.060, .055,
      this.eli(Pv, [.105, .090 * g, .148 * g], s, l),
      this.cad([[at(Pv, .02), .138 * g], [V.mez(Pv, Ch, .45), .128 * g], [at(Ch, -.02), .150 * g]], { n: v, f: .70 }),
      this.eli(Ch, [.175, .112 * g, .152 * g], s, l),
      ambos(k => [
        this.eli(at(Ch, .115, -.005, .128 * k), [.055, .058, .062], s, l),
        this.eli(at(Ch, -.02, -.030, .118 * k), [.130, .052, .042], s, l),
        this.eli(at(Ch, .06, -.075, .070 * k), [.085, .034, .052], s, l),
        this.eli(at(Pv, -.045, -.062, .062 * k), [.088, .064, .066], s, l)]));
    if (!o.mujer) {
      this.mas(.030, .012, ambos(k => [this.eli(at(Ch, .045, .080, .068 * k), [.060, .034, .076], s, l)]));
      this.relieve(.020, 1, [
        [[at(Ch, .10, .15, 0), 0], [at(Ch, .04, .16, 0), 7], [at(Ch, -.04, .15, 0), 5], [V.mas(V.mez(Pv, Ch, .5), v, .15 * e), 6], [at(Pv, .10, .15, 0), 3], [at(Pv, .06, .15, 0), 0]],
        ...ambos(k => [
          [[at(Ch, -.025, .15, .01 * k), 0], [at(Ch, -.026, .14, .07 * k), 6], [at(Ch, -.002, .11, .125 * k), 5], [at(Ch, .04, .06, .15 * k), 0]],
          [[at(Ch, -.05, .15, .02 * k), 0], [at(Ch, -.10, .13, .072 * k), 6], [at(Ch, -.16, .11, .108 * k), 5], [at(Ch, -.20, .07, .13 * k), 0]],
          [[at(Ch, -.115, .15, .01 * k), 0], [at(Ch, -.118, .14, .05 * k), 4.6], [at(Ch, -.115, .13, .07 * k), 0]],
          [[at(Ch, -.185, .15, .01 * k), 0], [at(Ch, -.188, .14, .05 * k), 4.2], [at(Ch, -.185, .13, .068 * k), 0]],
          [[at(Pv, .10, .06, .15 * k), 0], [at(Pv, .02, .10, .10 * k), 8], [at(Pv, -.06, .10, .045 * k), 7], [at(Pv, -.09, .10, .02 * k), 0]],
          [[at(Ch, -.13, .12, .078 * k), 0], [at(Pv, .15, .12, .078 * k), 4.6], [at(Pv, .06, .10, .075 * k), 0]]])]);
      this.relieve(.009, 1, [[[at(Pv, .135, .14, -.003), 7], [at(Pv, .128, .14, .003), 7]]]);
      this.relieve(.013, -1, ambos(k => [0, 1, 2, 3].map(i => [[at(Ch, -.01 - i * .036, .06, .15 * k), 0], [at(Ch, -.035 - i * .038, .09, .13 * k), 3.4], [at(Ch, -.05 - i * .038, .11, .10 * k), 0]])));
    }
    this.relieve(.022, 1, [
      [[at(Ch, .16, -.12), 0], [at(Ch, .02, -.14), 8], [V.mas(V.mez(Pv, Ch, .4), v, -.14 * e), 9], [at(Pv, .04, -.14), 5], [at(Pv, -.02, -.14), 9], [at(Pv, -.12, -.10), 10]],
      ...ambos(k => [[[at(Ch, .12, -.12, .03 * k), 0], [at(Ch, .04, -.13, .052 * k), 6], [at(Ch, -.05, -.12, .085 * k), 6], [at(Ch, -.08, -.10, .12 * k), 0]]])]);
    return { s, v, l, at };
  }

  // centro de la cabeza, coronilla y cara
  cabeza(c, arriba, cara, o = {}) {
    const e = this.e * (o.e || 1), u = V.uni(arriba), f = V.uni(V.mas(cara, u, -V.punto(cara, u))), s = V.cruz(u, f), m = v => v * (o.e || 1);
    const q = (a, b, d = 0) => V.mas(V.mas(V.mas(c, f, a * e), u, b * e), s, d * e), ambos = g => [...g(-1), ...g(1)];
    const eli = (p, r, eje, lado) => this.eli(p, r.map(m), eje, lado), cad = (p, w) => this.cad(p.map(([x, r]) => [x, m(r)]), w);
    this.mas(m(.030), m(.026),
      eli(q(-.014, .036), [.098, .080, .076], f, s),
      eli(q(.026, -.022), [.058, .084, .060], f, s),
      eli(q(.034, -.074), [.050, .032, .046], f, s),
      ambos(k => [eli(q(.002, -.058, .046 * k), [.034, .036, .014], f, s)]));
    if (o.lisa) return { q, u, f, s, ambos, eli, cad };
    const dama = o.dama ? 1 : 0;
    this.mas(m(.024), m(.012), ambos(k => [eli(q(.050, -.034, .034 * k), [.030, .036, .026], f, s)]));
    this.menos(m(.016), m(.004), ambos(k => [eli(q(.098, .006, .031 * k), [.021, .0125, .020], f, s)]));
    this.mas(m(.010), m(.008),
      cad([[q(.078, .024), .0085], [q(.095 - dama * .003, .002), .0092 - dama * .001], [q(.107 - dama * .006, -.020), .0122 - dama * .0024]]),
      eli(q(.050, -.010, .044), [.026, .012, .016], f, s), eli(q(.050, -.010, -.044), [.026, .012, .016], f, s),
      eli(q(.070, -.098), [.019, .017, .022], f, s),
      cad([[q(.056, .024, -.052), .008], [q(.080, .027, -.030), .0095], [q(.084, .021, -.010), .008]]),
      cad([[q(.056, .024, .052), .008], [q(.080, .027, .030), .0095], [q(.084, .021, .010), .008]]));
    this.mas(m(.004), m(.003),
      ambos(k => [eli(q(.095, -.025, .0125 * k), [.0115, .0085, .0080], f, s), eli(q(.0705, .005, .031 * k), [.0125, .0100, .0140], f, s),
        cad([[q(.074, .005, .0155 * k), .0026], [q(.0835, .0125, .025 * k), .0036], [q(.081, .0125, .036 * k), .0038], [q(.070, .004, .0475 * k), .0028]], { suave: 4 }),
        cad([[q(.074, .004, .0165 * k), .0022], [q(.0815, -.0035, .028 * k), .0030], [q(.077, -.003, .038 * k), .0028], [q(.069, .003, .047 * k), .0022]], { suave: 4 })]),
      cad([[q(.074, -.052, -.024), .0035], [q(.089, -.049, -.008), .0062], [q(.090, -.050, 0), .0055], [q(.089, -.049, .008), .0062], [q(.074, -.052, .024), .0035]]),
      cad([[q(.074, -.055, -.020), .0035], [q(.086, -.061, 0), .0078], [q(.074, -.055, .020), .0035]]));
    this.relieve(m(.0042), 1, ambos(k => [
      [[q(.09, .010, .017 * k), .5], [q(.10, .017, .030 * k), 2.6], [q(.08, .011, .046 * k), .5]],
      [[q(.09, .006, .018 * k), .5], [q(.10, -.004, .031 * k), 2.2], [q(.08, .004, .045 * k), .5]],
      [[q(.10, -.026, .017 * k), 0], [q(.09, -.040, .026 * k), 2.2], [q(.08, -.054, .034 * k), 0]]]));
    // orejas
    this.mas(m(.006), m(.004), ambos(k => [
      cad([[q(.000, .018, .073 * k), .006], [q(-.018, .026, .083 * k), .006], [q(-.026, .010, .084 * k), .006], [q(-.018, -.012, .079 * k), .006], [q(-.006, -.026, .072 * k), .007]], { suave: 4 }),
      eli(q(-.010, .0, .072 * k), [.014, .024, .006], f, s)]));
    return { q, u, f, s, ambos, eli, cad };
  }
}
