// Palomas de la Plaza de Bolívar. El lugar, la estatua y los árboles son los del mapa; cuántas hay, dónde se paran y qué hacen es simulado.
//
// Todas salen de una sola malla instanciada que la tarjeta gráfica articula: alas (plegadas, a medias y abiertas), cuello, cabeza, cola y patas.
// Aquí se decide qué hace cada una y se escriben 24 números por ave en cada cuadro. Los granos de maíz viajan en la misma malla.
// Se arma después de la portada, por partes, y no frena la carga.
'use strict';
ciudad.palomas = (() => {
  const PLAZA = PlazaBolivar.ESQUINAS, ESTATUA = PlazaBolivar.ESTATUA, CENTRO = [1703.4, 75.2];
  const pocas = tacto.deMano;                         // teléfono o tableta
  const CUANTAS = { alta: 84, media: 84, baja: pocas ? 30 : 40 }, TOPE = 84, GRANO = 9;
  const azar = (a = 0, b = 1) => a + Math.random() * (b - a), uno = l => l[Math.random() * l.length | 0];
  const suave = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const vira = a => { a = (a + Math.PI) % 6.2831853; return (a < 0 ? a + 6.2831853 : a) - Math.PI; }; // entre -π y π
  const lerp = (a, b, k) => a + (b - a) * k, norma = (a, b, c = 0) => Math.sqrt(a * a + b * b + c * c); // Math.hypot es varias veces más lento
  // ritmo: 1 normal, .3 cámara lenta, 0 quietas (para grabar video)
  const yo = { listo: false, falla: null, ritmo: 1, tiempos: {} };

  // ================================================================ la paloma, en centímetros: mira hacia +z, pisa en y = 0
  // Lomo a pico: z, y, inclinación (grados), medio ancho, alto hacia el lomo, alto hacia el vientre
  const CUERPO = [
    [-10.2, 8.7, 20, 1.5, .8, .9], [-8.6, 9.2, 20, 2.6, 1.5, 1.9], [-6.3, 9.8, 18, 3.7, 2.4, 3.1], [-3.5, 10.4, 16, 4.6, 3.2, 4.1], [-.5, 11, 18, 5.1, 3.7, 4.7],
    [2.3, 11.9, 28, 5.0, 3.7, 4.7], [4.3, 13.1, 45, 4.35, 3.3, 3.9], [5.4, 14.6, 62, 3.4, 2.7, 2.8], [6, 16.1, 73, 2.6, 2.2, 2.15], [6.4, 17.5, 74, 2.1, 1.85, 1.8],
    [6.9, 18.7, 60, 1.82, 1.75, 1.6], [7.7, 19.7, 32, 1.76, 1.66, 1.6], [8.8, 20, 6, 1.56, 1.42, 1.42], [9.75, 19.8, -10, 1.12, 1.05, 1.02], [10.5, 19.58, -12, .66, .62, .58]];
  const PICO = [[10.1, 19.66, -10, .66, .66, .52], [10.75, 19.52, -14, .5, .50, .40], [11.5, 19.3, -20, .33, .29, .25], [12.1, 18.98, -34, .10, .10, .09]];
  function curva(T, s) { // punto suave entre estaciones
    const i = clamp(Math.floor(s), 0, T.length - 2), t = s - i, f = k => T[clamp(k, 0, T.length - 1)];
    return T[i].map((b, c) => { const a = f(i - 1)[c], d = f(i + 1)[c], e = f(i + 2)[c]; return b + .5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a))); });
  }
  function anillo(T, s, a) {
    const [z, y, g, w, u, d] = curva(T, s), q = g * rad, h = Math.sin(a) * (Math.sin(a) > 0 ? u : d);
    return [w * Math.cos(a), y + h * Math.cos(q), z - h * Math.sin(q)];
  }
  const resta3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cruz3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unidad3 = a => { const l = norma(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  class Malla {
    constructor() { this.P = []; this.M = []; this.O = []; this.N = []; this.R = []; this.D = []; this.E = []; this.I = []; this.n = 0; }
    // p, m, o: posición con el ala plegada, a medias y abierta; n, r: normal plegada y abierta; d: parte y coordenadas de la pluma; e: pesos
    v(p, n, d, e, m = p, o = p, r = n) {
      for (const [l, q] of [[this.P, p], [this.M, m], [this.O, o]]) l.push(q[0] * .01, q[1] * .01, q[2] * .01);
      this.N.push(...unidad3(n));
      this.R.push(...unidad3(r));
      this.D.push(d[0], d[1], d[2], d[3] || 0);
      this.E.push(e[0], e[1] || 0);
      return this.n++;
    }
    t(a, b, c) { // la cara mira hacia donde apuntan sus normales
      const O = this.O, R = this.R, q = i => O.slice(i * 3, i * 3 + 3), f = cruz3(resta3(q(b), q(a)), resta3(q(c), q(a)));
      let s = 0;
      for (const i of [a, b, c]) for (let k = 0; k < 3; k++) s += f[k] * R[i * 3 + k];
      this.I.push(a, ...(s >= 0 ? [b, c] : [c, b]));
    }
    red(ini, filas, cols) { for (let i = 1; i < filas; i++) for (let j = 1; j < cols; j++) { const k = ini + i * cols + j; this.t(k, k - 1, k - cols); this.t(k - 1, k - cols - 1, k - cols); } }
    geometria() {
      const g = new THREE.InstancedBufferGeometry(), pon = (n, l, k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(l), k));
      pon('position', this.P, 3); pon('normal', this.N, 3); pon('aM', this.M, 3); pon('aO', this.O, 3); pon('aN', this.R, 3); pon('aD', this.D, 4); pon('aE', this.E, 2);
      g.setIndex(this.I);
      return g;
    }
  }

  // ---- brazo y plumas de vuelo, articulados de verdad en el plano del ala: p hacia la punta (plegada, hacia abajo del costado), q hacia adelante
  function brazo(w) {
    const h = lerp(-92, -25, w) * rad, u = lerp(49.6, 28, w) * rad, m = lerp(-94, -6, w) * rad, S = [lerp(1.6, 0, w), lerp(3.4, 2.6, w)];
    const E = [S[0] + 5.4 * Math.cos(h), S[1] + 5.4 * Math.sin(h)], W = [E[0] + 7.1 * Math.cos(u), E[1] + 7.1 * Math.sin(u)];
    return { S, E, W, H: [W[0] + 5.8 * Math.cos(m), W[1] + 5.8 * Math.sin(m)] };
  }
  const LARGO = [9.6, 9.5, 9.3, 9.1, 9, 9.1, 9.1, 9.2, 9.2, 9.2, 9.3, 9.6, 10, 10.5, 11.2, 12, 12.7, 13.1, 13.1, 12.5];
  function pluma(k, w) { // 0 a 9: secundarias, del codo a la muñeca; 10 a 19: primarias
    const B = brazo(w), s = k < 10, f = s ? -.22 + 1.18 * k / 9 : (k - 10) / 9, a = s ? B.E : B.W, b = s ? B.W : B.H;
    const g = s ? lerp(lerp(-94, -107, f), lerp(-97, -80, f), w) : lerp(lerp(-105, -111, f), lerp(-78, -11, f ** 1.12), w);
    return { r: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], g: g * rad, l: LARGO[k], b: s ? 1.25 : 1.02 - .22 * f, h: lerp(.26 - k * .033, .1 - k * .016, w) };
  }
  // El ala plegada se acuesta sobre el costado y, atrás, sobre la cola: z, medio ancho, alto del lomo, medio alto
  const COSTADO = [[-17, 1.5, 7.6, 1], [-14, 2, 8.7, 1.3], [-11, 2.7, 10, 1.9], [-8, 3.7, 11.6, 2.7], [-5, 4.85, 13.2, 3.6], [-2, 5.5, 14.7, 4.1], [1, 5.6, 15.4, 4.3], [4, 5.1, 15.6, 4.3], [7, 4.1, 15.3, 4.1]];
  function sobre(p, q, h) {
    let i = 0;
    while (i < COSTADO.length - 2 && q > COSTADO[i + 1][0]) i++;
    const A = COSTADO[i], B = COSTADO[i + 1], k = clamp((q - A[0]) / (B[0] - A[0]), -.3, 1.2), [, x, y, r] = A.map((a, c) => a + (B[c] - a) * k), a = .30 + p / ((x + r) / 2), n = unidad3([Math.sin(a) / x, Math.cos(a) / r, 0]);
    return { p: [x * Math.sin(a) + n[0] * h, y - r + r * Math.cos(a) + n[1] * h, q], n: unidad3([n[0], n[1], -.12]) };
  }
  const extendida = (p, q, h) => ({ p: [3.4 + p, 14 + h - .008 * Math.max(0, 2.6 - q) ** 2, q], n: unidad3([0, 1, -.09]) });
  // Un vértice del ala: donde(w) da su sitio en el plano; de ahí salen las tres posturas
  function verticeAla(a, lado, donde, inclina, d, e) {
    const [f, m, o] = [0, .5, 1].map(donde), F = sobre(...f), O = extendida(...o), M1 = sobre(...m), M2 = extendida(...m);
    const refleja = v => [v[0] * lado, v[1], v[2]], M = [0, 1, 2].map(c => (M1.p[c] + M2.p[c]) / 2);
    const normal = (b, fn, [p, q, h]) => { // inclinada hacia adelante (adelanta) o hacia el lado (ladea)
      const { adelanta: k = 0, ladea: l = 0, invierte } = inclina, u = unidad3(resta3(fn(p, q + .2, h).p, b.p)), t = unidad3(resta3(fn(p + .2, q, h).p, b.p)), s = invierte ? -1 : 1;
      return [0, 1, 2].map(c => b.n[c] * s * Math.cos(k) + u[c] * Math.sin(k) + t[c] * l);
    };
    return a.v(refleja(F.p), refleja(normal(F, sobre, f)), d, [clamp((O.p[0] - 3.4) / 29, 0, 1), e || 0], refleja(M), refleja(O.p), refleja(normal(O, extendida, o)));
  }
  // Estaciones de las coberteras: pluma que les toca, corrimiento del borde de ataque y hasta qué parte de la pluma llegan
  const COBERTERA = [[0, -1.3, .3, .64], [3, 0, .55, .62], [6, 0, .6, .6], [9, .1, .55, .56], [13, .2, .45, .46], [17, .2, .32, .34], [19.4, 1.3, .1, .22]];
  function borde(j, w) { // borde de ataque y borde trasero de las coberteras en la estación j
    const [k, dp, dq, f] = COBERTERA[j], B = brazo(w), t = Math.min(1, j / 3), z = j > 3 ? [B.W, B.H, Math.min(1, (j - 3) / 2)] : [B.S, B.W, t], P = pluma(Math.min(19, k), w);
    const a = [z[0][0] + (z[1][0] - z[0][0]) * z[2] + dp, z[0][1] + (z[1][1] - z[0][1]) * z[2] + dq];
    return [a, [P.r[0] + Math.cos(P.g) * P.l * f, P.r[1] + Math.sin(P.g) * P.l * f], j > 3 ? lerp(-.12, 0, w) : 0];
  }
  function ala(a, lado, cerca) {
    // coberteras: cara de abajo, borde de ataque y tres filas arriba
    const J = cerca ? [0, 1, 2, 3, 4, 5, 6] : [0, 3, 6], F = cerca ? [[.5, -.5, { invierte: true }], [0, 0, { adelanta: 1.35 }], [.2, .6, { adelanta: .4 }], [.6, .5, {}], [1, .2, { adelanta: -.1 }]] : [[0, 0, { adelanta: .8 }], [1, .2, {}]];
    const ini = a.n;
    for (const j of J) for (const [c, h, inclina] of F) {
      verticeAla(a, lado, w => { const [p, q, hz] = borde(j, w), g = 1 - .6 * j / 6; return [p[0] + (q[0] - p[0]) * c, p[1] + (q[1] - p[1]) * c, h * g + hz]; }, inclina, [3, c, COBERTERA[j][0], -1]);
    }
    a.red(ini, J.length, F.length);
    // plumas de vuelo, una por una; de lejos, tres paños
    if (!cerca) {
      const b = a.n;
      for (const k of [0, 9, 14, 19]) for (const l of [.3, 1]) verticeAla(a, lado, w => { const P = pluma(k, w); return [P.r[0] + Math.cos(P.g) * P.l * l, P.r[1] + Math.sin(P.g) * P.l * l, P.h]; }, {}, [3, l, 0, k], l * l);
      a.red(b, 4, 2);
      return;
    }
    for (let k = 0; k < 20; k++) {
      const filas = k < 10 ? [[.3, .9], [.62, 1], [.93, .8]] : [[.22, .8], [.62, 1], [.91, .72]], b = a.n, fuera = k < 10 ? .9 : .72; // la barba que queda a la vista es la angosta
      const pon = (l, s, ancho) => verticeAla(a, lado, w => { const P = pluma(k, w), x = s * ancho * P.b * (s > 0 ? fuera : 1.08), c = Math.cos(P.g), n = Math.sin(P.g); return [P.r[0] + c * P.l * l - n * x, P.r[1] + n * P.l * l + c * x, P.h + (s ? 0 : .04)]; }, { ladea: s * .3 }, [3, l, s, k], l * l);
      for (const [l, an] of filas) { pon(l, -1, an); pon(l, 1, an); }
      a.red(b, 3, 2);
      const u = pon(1, .12, .5);
      a.t(b + 4, b + 5, u);
    }
  }

  // Tubo por una lista de puntos [x, y, z, radio]
  function tubo(a, pts, lados, d, e, aplasta = 1) {
    const ini = a.n;
    pts.forEach((p, i) => {
      const f = unidad3(resta3(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)])), x = unidad3(cruz3(Math.abs(f[1]) > .7 ? [0, 0, 1] : [0, 1, 0], f)), y = cruz3(f, x);
      for (let k = 0; k <= lados; k++) {
        const g = k / lados * 6.28319, c = Math.cos(g), s = Math.sin(g) * aplasta, n = [0, 1, 2].map(q => x[q] * c + y[q] * s);
        a.v([0, 1, 2].map(q => p[q] + n[q] * p[3]), n, d(i, k / lados), e(i));
      }
    });
    a.red(ini, pts.length, lados + 1);
  }
  function pata(a, l, cerca) {
    const T = [2 * l, .52, .15];
    if (!cerca) return tubo(a, [[2.2 * l, 7.4, -.6, .8], [2.1 * l, 4.6, -1.2, .3], [2 * l, .2, .4, .3]], 3, (i, v) => [5, i ? 1 : 0, v], i => [[0, .42, 1][i], 0]);
    tubo(a, [[1.7 * l, 9.5, 0, 2.05], [2.05 * l, 7.8, -.4, 1.86], [2.2 * l, 6.5, -.8, 1.36], [2.15 * l, 5.3, -1.1, .74], [2.1 * l, 4.35, -1.22, .3]], 8, (i, v) => [5, 0, v, i * .5], i => [[0, .06, .18, .34, .45][i], 0]);
    tubo(a, [[2.1 * l, 4.75, -1.25, .30], [2.03 * l, 2.4, -.5, .235], [T[0], T[1], T[2], .27]], 5, (i, v) => [5, 1 + i * .3, v], i => [[.42, .72, 1][i], 0]);
    for (const [g, largo] of [[-34, 2.3], [3, 2.9], [38, 2.5], [184, 1.25]]) { // tres dedos adelante y uno atrás
      const x = Math.sin(g * rad) * l, z = Math.cos(g * rad), en = (k, y, r) => [T[0] + x * largo * k, y, T[2] + z * largo * k, r];
      tubo(a, [en(0, .46, .22), en(.62, .30, .19), en(1.04, .1, .03)], 4, (i, v) => [5, 2 + [0, .6, 1][i] * .99, v], () => [1, 1], .85);
    }
  }
  function armaAve(cerca) {
    const a = new Malla();
    // cuerpo, cuello y cabeza de una sola pieza
    const filas = cerca ? [0, .8, 1.8, 2.8, 3.7, 4.4, 5, 5.5, 6, 6.6, 7.4, 8.3, 9.2, 10, 10.6, 11.2, 11.8, 12.4, 13.1, 14] : [0, 2, 4.2, 6, 7.6, 9.5, 11.2, 12.8, 14], lados = cerca ? 16 : 6;
    const loft = (T, S, L, parte, pesos) => {
      const ini = a.n;
      for (const s of S) for (let k = 0; k <= L; k++) {
        const g = (k / L - .25) * 6.28319, e = .02, p = anillo(T, s, g), n = cruz3(resta3(anillo(T, s, g + e), anillo(T, s, g - e)), resta3(anillo(T, Math.min(T.length - 1, s + e), g), anillo(T, Math.max(0, s - e), g)));
        const f = n[0] * Math.cos(g) + (n[1] * Math.cos(curva(T, s)[2] * rad) - n[2] * Math.sin(curva(T, s)[2] * rad)) * Math.sin(g) < 0 ? -1 : 1;
        a.v(p, n.map(v => v * f), [parte, s, k / L], pesos(s));
      }
      a.red(ini, S.length, L + 1);
    };
    loft(CUERPO, filas, lados, 0, s => [suave(5.2, 9.9, s), suave(9.4, 10.9, s)]);
    loft(PICO, cerca ? [0, .6, 1.3, 2, 2.6, 3] : [0, 3], cerca ? 8 : 4, 1, () => [1, 1]);
    // cola: doce plumas en abanico, guardadas rectas; el sombreador las abre
    const T = cerca ? 12 : 3;
    for (let i = 0; i < T; i++) {
      const k = i / (T - 1) * 2 - 1, b = a.n, an = cerca ? 1.12 : 1.5, h = .5 * (1 - Math.abs(k)), L = 10 - .5 * k * k;
      for (const [l, w] of cerca ? [[0, .62], [.62, .95], [.95, .92], [1, .55]] : [[0, .6], [1, 1]]) for (const s of [-1, 1]) a.v([k * .75 + s * an * w, h, -l * L], [s * .22, 1, 0], [4, l, s, k], [k, 0]);
      a.red(b, cerca ? 4 : 2, 2);
    }
    for (const l of [1, -1]) { ala(a, l, cerca); pata(a, l, cerca); }
    if (!cerca) return a;
    // ojos
    for (const l of [1, -1]) {
      const c = [1.5 * l, 20.08, 8.72], n = unidad3([l, .13, .24]), x = unidad3(cruz3([0, 1, 0], n)), y = cruz3(n, x), b = a.n;
      for (const [r, h] of [[.47, 0], [.33, .12]]) for (let k = 0; k <= 10; k++) {
        const g = k / 10 * 6.28319, q = [0, 1, 2].map(i => x[i] * Math.cos(g) + y[i] * Math.sin(g));
        a.v([0, 1, 2].map(i => c[i] + q[i] * r + n[i] * h), [0, 1, 2].map(i => n[i] + q[i] * r * 1.1), [2, r / .47, g / 6.28319], [1, 1]);
      }
      a.red(b, 2, 11);
      const m = a.v([0, 1, 2].map(i => c[i] + n[i] * .17), n, [2, 0, 0], [1, 1]);
      for (let k = 0; k < 10; k++) a.t(b + 11 + k, b + 12 + k, m);
    }
    // granos de maíz: van en su propia instancia; en las palomas quedan recogidos en un punto
    for (let i = 0; i < 46; i++) {
      const r = 34 * Math.sqrt(rnd(i + .2)) * (.35 + .65 * rnd(i + .4)), g = i * 2.39996, x = Math.sin(g) * r, z = Math.cos(g) * r, q = rnd(i + .6) * 6.28, u = .44 + .14 * rnd(i + .8), b = a.n;
      for (let k = 0; k < 5; k++) { const c = q + k * 1.2566, R = u * (k ? 1 : 1.35), n = [Math.cos(c), .5, Math.sin(c)]; a.v([x + n[0] * R, .05, z + n[2] * R], n, [6, rnd(i + .1), i / 46], [0, 0]); }
      const m = a.v([x, .46, z], [0, 1, 0], [6, rnd(i + .1), i / 46], [0, 0]);
      for (let k = 0; k < 5; k++) a.t(b + k, b + (k + 1) % 5, m);
    }
    return a;
  }

  // ================================================================ sombreadores
  const v3 = (x, y, z) => `vec3(${(x * .01).toFixed(5)},${(y * .01).toFixed(5)},${(z * .01).toFixed(5)})`;
  const muneca = (() => { // dónde queda la muñeca en las tres posturas
    const en = w => { const { W } = brazo(w); return w === 0 ? sobre(...W, 0).p : w === 1 ? extendida(...W, 0).p : sobre(...W, 0).p.map((v, c) => (v + extendida(...W, 0).p[c]) / 2); };
    return [0, .5, 1].map(w => v3(...en(w)));
  })();
  const GLSL_AVE = `
    // iP: sitio y tamaño. iR: rumbo, cabeceo, ladeo, cuánto abre el ala. iW: golpe del ala, golpe de la mano, torsión, abanico de la cola.
    // iH: cuello abajo, cabeza adelante (m), giro de la cabeza, cabeza abajo. iL: paso, zancada (m), patas recogidas, cola arriba. iC: plumaje y semilla, pecho inflado, agachada (m), se desvanece
    attribute vec4 iP, iR, iW, iH, iL, iC, aD; attribute vec3 aM, aO, aN; attribute vec2 aE;
    varying vec4 vPu; varying vec3 vRe, vMu, vNm; flat varying vec4 vTi; varying float vAl;
    void gYZ(inout vec3 p,inout vec3 n,vec3 c,float a){ float s=sin(a),k=cos(a); vec2 q=p.yz-c.yz; p.yz=c.yz+vec2(q.x*k-q.y*s,q.x*s+q.y*k); n.yz=vec2(n.y*k-n.z*s,n.y*s+n.z*k); }
    void gXY(inout vec3 p,inout vec3 n,vec3 c,float a){ float s=sin(a),k=cos(a); vec2 q=p.xy-c.xy; p.xy=c.xy+vec2(q.x*k-q.y*s,q.x*s+q.y*k); n.xy=vec2(n.x*k-n.y*s,n.x*s+n.y*k); }
    void gXZ(inout vec3 p,inout vec3 n,vec3 c,float a){ float s=sin(a),k=cos(a); vec2 q=p.xz-c.xz; p.xz=c.xz+vec2(q.x*k+q.y*s,q.y*k-q.x*s); n.xz=vec2(n.x*k+n.z*s,n.z*k-n.x*s); }
    void paloma(out vec3 P,out vec3 N){
      float t=aD.x, lado=aO.x<0.?-1.:1.; P=position; N=normal; vPu=aD; vRe=position*100.;
      #ifdef SOMBRA
        float tipo=0., pecho=0., baja=0.; vTi=vec4(0.);
      #else
        float tipo=floor(iC.x+.001), pecho=fract(iC.y), baja=iC.z; vTi=vec4(tipo,fract(iC.x)*1.1,floor(iC.y),iC.w);
      #endif
      if((tipo>8.5)!=(t>5.5)){ P=iP.xyz; N=vec3(0.,1.,0.); return; }
      if(t>5.5){ float k=step(aD.z,iL.x); P=iP.xyz+vec3(P.x,P.y+P.x*iL.y+P.z*iL.z,P.z)*k; vAl=1.; return; }
      float aire=clamp(abs(iL.z)*4.,0.,1.), rigido=1.;
      if(t<2.5){ // cuello: se dobla a lo largo; la cabeza, sobre su articulación
        float n=aE.x, h=aE.y;
        gYZ(P,N,${v3(0, 18.5, 7)},iH.w*h); gXZ(P,N,${v3(0, 18.5, 6.6)},iH.z*.42*h);
        gXZ(P,N,${v3(0, 14, 4.6)},iH.z*.58*n); gYZ(P,N,${v3(0, 13.2, 4)},iH.x*n);
        P.z+=iH.y*smoothstep(0.,1.,n);
        if(t<.5) P+=N*pecho*(.013*smoothstep(4.2,6.6,aD.y)*(1.-smoothstep(8.6,10.2,aD.y))+.004*(1.-smoothstep(5.,7.,aD.y)));
      } else if(t<3.5){ // ala
        float w=iR.w, e=aE.x, a=(1.-w)*(1.-2.*w), b=4.*w*(1.-w), c=w*(2.*w-1.);
        P=position*a+aM*b+aO*c; N=normalize(mix(normal,aN,smoothstep(0.,1.,w)));
        vec3 m=${muneca[0]}*a+${muneca[1]}*b+${muneca[2]}*c; m.x*=lado;
        gXY(P,N,m,lado*iW.y*w*(smoothstep(.30,.56,e)+.35*aE.y*smoothstep(.4,.9,e))); // la mano y la punta de las plumas ceden
        gYZ(P,N,${v3(0, 14, 2.6)},iW.z*e*w);
        gXY(P,N,vec3(lado*.034,.14,0.),lado*iW.x*w);
        P.xy+=N.xy*pecho*.004*(1.-w); vTi.z=w;
      } else if(t<4.5){ // cola
        gXZ(P,N,vec3(0.),-aE.x*(.035+iW.w*1.02)); P.y-=.012*aE.x*aE.x*iW.w; vTi.z=iW.w;
        gYZ(P,N,vec3(0.),iL.w-.30); P+=${v3(0, 9.15, -7.6)};
      } else { // patas: apoyo con el pie quieto y vuelo del pie
        float k=aE.x, f=fract(iL.x+(lado>0.?0.:.5)), z, y=0.;
        if(f<.62) z=.5-f/.62; else { float u=(f-.62)/.38; z=-.5+u*u*(3.-2.*u); y=sin(3.14159*u); }
        gYZ(P,N,vec3(0.,.0052,.0015),aE.y*(y*min(iL.y*14.,1.)*.95+max(iL.z,0.)*1.5));
        P.z+=z*iL.y*k; P.y+=y*k*min(iL.y*.34,.024)-baja*(1.-k);
        gYZ(P,N,${v3(0, 8, -.4)},iL.z*1.42); P.y+=.012*max(iL.z,0.);
        rigido=max(aire,1.-k);
      }
      if(t<4.5) P.y-=baja;
      vec3 cad=vec3(0.,.086-baja,-.004);
      gYZ(P,N,cad,iR.y*rigido); gXY(P,N,cad,iR.z*rigido);
      vAl=P.y;
      gXZ(P,N,vec3(0.),iR.x);
      P=iP.xyz+P*iP.w; N=normalize(N);
    }`;
  const GLSL_PLUMAS = `
    varying vec4 vPu; varying vec3 vRe, vMu, vNm; flat varying vec4 vTi; varying float vAl; uniform sampler2D uMapa; uniform vec2 uCaja; uniform float uNoche, uMojado;
    float gSol=1., gMet=0., gRug=.8, gAlto=0., gFina=0.;
    float az(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float rui(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(az(i),az(i+vec2(1.,0.)),f.x),mix(az(i+vec2(0.,1.)),az(i+1.),f.x),f.y); }
    // Plumas cortas en tejas. p.x crece hacia la punta. Devuelve: azar de la pluma, sombra que le echa la de encima, avance hacia su punta, lejanía del eje
    vec4 tejas(vec2 p){
      float f=floor(p.x), l=p.x-f, o=mod(f,2.)*.5, c=fract(p.y+o)-.5, b=.60+.40*sqrt(max(0.,1.-4.*c*c)), s=0.;
      if(l>b){ f+=1.; l-=1.; o=mod(f,2.)*.5; c=fract(p.y+o)-.5; s=1.-smoothstep(0.,.30,l+1.-b); }
      return vec4(az(vec2(f,floor(p.y+o))),s,(l+.4)/1.4,c);
    }
    float fino(vec2 p){ vec2 f=fwidth(p); return 1.-smoothstep(.22,.62,max(f.x,f.y)); }`;
  const GLSL_COLOR = `
    if(vTi.w>.01&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<vTi.w) discard;
    { float t=floor(vPu.x+.5), tipo=vTi.x, sem=vTi.y, tono=.86+.26*sem, plu=0.;
      vec3 claro=vec3(.190,.213,.252)*tono, osc=vec3(.046,.056,.078), barra=vec3(.011,.012,.015), c;
      if(tipo>1.5&&tipo<2.5){ claro=vec3(.046,.052,.066)*tono; osc=vec3(.026,.030,.040); barra=vec3(.010); }
      if(tipo>2.5&&tipo<3.5){ claro=vec3(.27,.205,.172)*tono; osc=vec3(.115,.056,.041); barra=vec3(.115,.046,.031); }
      bool azul=tipo<1.5||tipo>3.5;
      if(t<.5){ // cuerpo: s de la cola a la frente, v alrededor
        float s=vPu.y, lomo=1.-abs(vPu.z*2.-1.), det=fino(vec2(s*2.,vPu.z*16.)); vec4 e=s<10.4?tejas(vec2(-s*2.1,vPu.z*16.)):vec4(.5,0.,.5,0.);
        c=claro*mix(.84,1.,lomo); c=mix(c,osc,smoothstep(4.7,6.7,s+(.5-lomo)*.9));
        if(azul) c=mix(c,vec3(.44,.455,.47),.85*smoothstep(1.,1.6,s)*(1.-smoothstep(2.3,2.9,s+(e.x-.5)*.5))*smoothstep(.56,.72,lomo));
        c=mix(c,osc*1.35,smoothstep(10.,11.2,s));
        c*=mix(1.,(.94+.12*e.x)*(1.-.18*e.y)*(.95+.10*e.z),det); plu=(e.x-.5)*det;
        float iri=smoothstep(5.9,7.1,s)*(1.-smoothstep(8.9,10.1,s))*(tipo>2.5&&tipo<3.5?.45:1.);
        float nv=abs(dot(normalize(vNormal),normalize(vViewPosition))), f=nv*1.05+(s-8.)*.16+(e.x-.5)*.30*det+(lomo-.5)*.35;
        vec3 br=mix(vec3(.150,.052,.138),vec3(.024,.118,.078),smoothstep(.42,.72,f)); br=mix(br,vec3(.105,.058,.125),smoothstep(1.0,1.3,f));
        c=mix(c,br,iri*.78); gMet=iri*.42; gRug=mix(.82,.46,iri);
      } else if(t<1.5){ float cera=(1.-smoothstep(.85,1.25,vPu.y))*smoothstep(.55,.72,1.-abs(vPu.z*2.-1.)); // pico y cera blanca sobre la nariz
        c=mix(vec3(.050,.046,.050),vec3(.42,.40,.38),cera); gRug=mix(.42,.7,cera);
      } else if(t<2.5){ float r=vPu.y; // ojo
        c=mix(vec3(.46,.075,.012),vec3(.62,.17,.03),smoothstep(.45,.70,r)); c=mix(vec3(.006),c,smoothstep(.40,.46,r)); c=mix(c,vec3(.24,.18,.165),smoothstep(.74,.80,r)); gRug=r<.76?.07:.7;
        if(vTi.z>.5){ c=vec3(.21,.165,.155); gRug=.75; }
      } else if(t<3.5){
        bool abajo=!gl_FrontFacing; gFina=1.;
        if(vPu.w<-.5){ // coberteras
          float u=vPu.y, k=vPu.z, det=fino(vec2(u*5.6,k*.95)), dentro=1.-smoothstep(7.4,9.3,k); vec4 e=tejas(vec2(u*5.6+.35,k*.95));
          if(u>.9+.10*sqrt(max(0.,1.-4.*e.w*e.w))) discard;
          c=claro*mix(1.,.46,smoothstep(9.5,12.5,k)); gFina=.25;
          if(tipo>.5&&tipo<1.5){ float m=smoothstep(.0,.16,abs(e.w)*1.7-(1.-e.z)*.9+.12)*smoothstep(.03,.16,u); c=mix(osc*1.05,c,mix(.45,m,det)); } // pinta en tablero
          else c=mix(c,barra,smoothstep(.77,.83,u+(e.x-.5)*.03)*dentro*(tipo>1.5&&tipo<2.5?.6:1.));
          c*=mix(1.,(.87+.26*e.x)*(1.-.40*e.y)*(.90+.18*e.z),det); plu=(e.x-.5)*det;
          c=mix(mix(claro*.84,osc,.4),c,smoothstep(0.,.16,u+(e.x-.5)*.10)); // el borde de adelante se pierde entre las plumas del pecho
          if(abajo) c=mix(c,vec3(.33,.345,.36),.8*smoothstep(.12,.5,vTi.z));
        } else { // plumas de vuelo
          float l=vPu.y, s=vPu.z, id=vPu.w, prim=smoothstep(9.2,9.8,id), az1=az(vec2(floor(id+.5),3.)), barb=l*46.+abs(s)*7., db=1.-smoothstep(.2,.6,fwidth(barb)), fs=fwidth(s);
          vec3 sec=mix(claro*.95,barra,smoothstep(.60,.66,l)*(1.-smoothstep(.86,.92,l)*step(id,3.5))*(1.-.75*smoothstep(-.5,0.,1.-id))); if(tipo>1.5&&tipo<2.5) sec=claro*.8;
          vec3 pri=mix(claro*.62,vec3(.030,.032,.038),smoothstep(.10,.80,l+.35*s)); if(tipo>2.5&&tipo<3.5) pri=mix(claro*.8,osc*.75,smoothstep(.2,.9,l));
          c=mix(sec,pri,prim); c*=.92+.16*az1; c*=1.+.09*sin(barb*6.28)*db;
          c*=1.-.45*(1.-smoothstep(.02,.05+fs,abs(s-.1)))*(1.-smoothstep(.1,.5,fs));   // raquis
          c*=1.-.34*smoothstep(.55,1.,-s)*(1.-smoothstep(.3,.9,fs)); c*=1.+.22*smoothstep(.86,.98,s)*(1.-smoothstep(.2,.6,fs));
          gAlto=-abs(s-.1)*.0009*(1.-smoothstep(.3,.9,fs)); gRug=.66;
          if(abajo) c=mix(c,mix(vec3(.30,.315,.33),vec3(.12,.127,.14),smoothstep(.55,.95,l)),.72*smoothstep(.12,.5,vTi.z));
        }
        gFina*=smoothstep(.12,.5,vTi.z);
      } else if(t<4.5){ // cola: banda oscura cerca de la punta
        float l=vPu.y, s=vPu.z, fs=fwidth(s), barb=l*44.+abs(s)*7., db=1.-smoothstep(.2,.6,fwidth(barb)); gFina=1.; gRug=.72;
        c=mix(claro*.90,barra*1.4,smoothstep(.66,.72,l)*(1.-.55*smoothstep(.93,.97,l))); c=mix(c,vec3(.38,.395,.41),step(.93,abs(vPu.w))*smoothstep(.2,.6,s*sign(-vPu.w))*(1.-smoothstep(.62,.72,l))*.8);
        c*=(1.+.08*sin(barb*6.28)*db)*(1.-.4*(1.-smoothstep(.02,.05+fs,abs(s)))*(1.-smoothstep(.1,.5,fs)))*(1.-.30*smoothstep(.6,1.,abs(s))*(1.-smoothstep(.3,.9,fs))); gAlto=-abs(s)*.0010*(1.-smoothstep(.3,.9,fs));
        if(!gl_FrontFacing) c=mix(c,mix(vec3(.19,.20,.215),vec3(.07,.075,.085),smoothstep(.64,.74,l)),.62);
        gFina=smoothstep(.12,.45,vTi.z); // cerrada, las plumas van una sobre otra y no pasa luz
      } else if(t<5.5){ float u=vPu.y; // patas
        if(u<.5){ vec4 e=tejas(vec2(vPu.w*4.2,vPu.z*8.)); c=mix(claro*.84,osc*1.5,.25)*mix(.62,1.,smoothstep(.35,1.05,vPu.w))*(.9+.2*e.x)*(1.-.28*e.y); c=mix(c,vec3(.24,.055,.05),smoothstep(1.72,1.8,vPu.w+(rui(vec2(vPu.z*22.,sem*9.))-.5)*.5)); }
        else { float q=u<1.9?(u-1.)*40.:(u-2.)*17., esc=smoothstep(.0,.25,abs(fract(q)-.5)), fq=1.-smoothstep(.25,.7,fwidth(q));
          c=vec3(.30,.056,.050)*(.80+.40*sem)*mix(1.,.74+.30*esc,fq); gRug=.58; gAlto=esc*.00018*fq; c=mix(c,vec3(.045,.038,.036),smoothstep(2.80,2.86,u)); }
      } else { c=mix(vec3(.50,.27,.035),vec3(.58,.40,.12),vPu.y); gRug=.42; }
      if(tipo>3.5&&t<4.5&&(t<.5||t>2.5)){ // manchada: parches blancos, distintos en cada una
        vec2 q=vec2(vRe.z*.93-vRe.y*.37+vRe.x*.45,vRe.z*.37+vRe.y*.93-vRe.x*.30); float m=rui(q*.17+sem*61.)*.62+rui(q*.41+sem*23.)*.38+plu*.17;
        m=t>2.5&&t<3.5&&vPu.w>-.5?step(19.4-9.*fract(sem*7.3),vPu.w)*step(.35,fract(sem*3.7)):smoothstep(.53,.57,m); // las primarias blancas van completas, de la punta hacia adentro
        c=mix(c,vec3(.45,.455,.45)*(.84+.4*dot(c,vec3(1.)))*mix(1.,.82+.5*fract(plu*9.+.5),step(t,3.5)*.35),m); gMet*=1.-m; gRug=mix(gRug,.8,m); }
      if(t<5.5){ c*=.95+.10*rui(vRe.xz*.9+vRe.y*.7+sem*9.); float moja=uMojado*step(t,4.5)*step(.5,abs(t-2.)); c*=1.-.32*moja; gRug=mix(gRug,.45,moja*.6); }
      diffuseColor.rgb=c; }`;
  const CON_SOL = () => THREE.ShaderChunk.lights_fragment_begin.replace('directLight.color *= sh;', 'directLight.color *= sh; gSol = sh;');
  let unif = null;
  const uniformes = () => unif || (unif = { uNoche: ciudad.U.uNoche, uMojado: ciudad.U.uMojado, uMapa: ciudad.U.uMapa || { value: null }, uCaja: ciudad.U.uCaja || { value: new THREE.Vector2(1, 1) }, uSol: ciudad.U.uSol, uPant: { value: new THREE.Vector2(1, 1) } });
  function creaMaterial() {
    const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, side: THREE.DoubleSide });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, uniformes());
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + GLSL_AVE)
        .replace('#include <beginnormal_vertex>', 'vec3 pPos, objectNormal; paloma(pPos,objectNormal); vMu=pPos; vNm=objectNormal;')
        .replace('#include <begin_vertex>', 'vec3 transformed=pPos;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL_PLUMAS)
        .replace('#include <map_fragment>', GLSL_COLOR)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRug;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gMet;')
        .replace('#include <normal_fragment_maps>', `{ // relieve de las plumas. El ala plegada vista por dentro se alumbra como por fuera
          if(faceDirection<0.&&vPu.x>2.5&&vPu.x<3.5&&vTi.z<.3) normal=-normal;
          vec3 px=dFdx(-vViewPosition), py=dFdy(-vViewPosition), r1=cross(py,normal), r2=cross(normal,px); float de=dot(px,r1);
          vec3 g=sign(de)*(clamp(dFdx(gAlto),-.0006,.0006)*r1+clamp(dFdy(gAlto),-.0006,.0006)*r2); vec3 nn=abs(de)*normal-g*faceDirection; if(dot(nn,nn)>0.) normal=normalize(nn); }`)
        .replace('#include <lights_fragment_begin>', CON_SOL())
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          #if NUM_DIR_LIGHTS > 0
            reflectedLight.directDiffuse+=gFina*gSol*clamp(-dot(geometry.normal,directionalLights[0].direction),0.,1.)*directionalLights[0].color*diffuseColor.rgb*vec3(.26,.235,.20); // a contraluz, alas y cola dejan pasar luz
          #endif
          { float ao=mix(.42,1.,smoothstep(-.005,.13,vAl))*mix(.66,1.,smoothstep(-.9,.4,vNm.y)); reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=ao*(gMet>.01?1.:.6); }`)
        .replace('#include <emissivemap_fragment>', `
          float lz=max(texture2D(uMapa,vMu.xz/uCaja*.5+.5).r,.07)*(.46+.54*normalize(vNm).y);
          totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.55)*max(lz,.03)*uNoche*2.6;`)
        .replace('#include <output_fragment>', 'gl_FragColor=vec4(outgoingLight,1.);');
    };
    m.customProgramCacheKey = () => 'paloma';
    return m;
  }
  // Silueta sobre el piso en la dirección del sol, como la de las personas. iC: altura y pendiente del piso, fuerza
  function creaMaterialSombra() {
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthFunc: THREE.LessDepth });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, uniformes());
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n#define SOMBRA\nuniform vec3 uSol; flat varying vec4 vPlano; flat varying float vF;\n' + GLSL_AVE)
        .replace('#include <beginnormal_vertex>', `vec3 pPos, objectNormal; paloma(pPos,objectNormal);
          vec3 o=vec3(iP.x,iC.x+.003,iP.z), nP=normalize(vec3(-iC.y,1.,-iC.z)), sl=normalize(vec3(uSol.x,max(uSol.y,.24),uSol.z));
          float al=dot(nP,pPos-o); pPos-=al>0.?sl*al/dot(nP,sl):nP*al; objectNormal=nP; vMu=pPos; vNm=nP; vF=iC.w;
          vec3 nV=mat3(viewMatrix)*nP; vPlano=vec4(nV,dot(nV,(viewMatrix*vec4(o,1.)).xyz));`)
        .replace('#include <begin_vertex>', 'vec3 transformed=pPos;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform mat4 projectionMatrix; uniform vec2 uPant; flat varying vec4 vPlano; flat varying float vF; float gSol=1.;')
        .replace('#include <lights_fragment_begin>', CON_SOL())
        .replace('#include <output_fragment>', `
          vec3 r=vec3((gl_FragCoord.xy/uPant*2.-1.)/vec2(projectionMatrix[0][0],projectionMatrix[1][1]),-1.); float t=vPlano.w/dot(vPlano.xyz,r);
          t-=min(max(abs(dFdx(t)),abs(dFdy(t)))*3.2,t*.03)+.002; // por encima del piso, que también se adelanta
          gl_FragDepth=clamp((projectionMatrix[3][2]-projectionMatrix[2][2]*t)/t*.5+.5,0.,1.);
          gl_FragColor=vec4(0.,0.,0.,vF*gSol);`);
    };
    m.customProgramCacheKey = () => 'palomaSombra';
    return m;
  }

  // ---- lotes: cerca, lejos y sombra. Nunca se dibujan más de dos a la vez
  const NUM = 24;
  class Lote {
    constructor(geo, material, tope) {
      const g = new THREE.InstancedBufferGeometry();
      g.index = geo.index;
      for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
      this.b = new THREE.InstancedInterleavedBuffer(new Float32Array(tope * NUM), NUM, 1);
      this.b.setUsage(THREE.DynamicDrawUsage);
      ['iP', 'iR', 'iW', 'iH', 'iL', 'iC'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(this.b, 4, i * 4)));
      g.instanceCount = 0;
      this.m = new THREE.Mesh(g, material);
      Object.assign(this.m, { frustumCulled: false, receiveShadow: true, castShadow: false, visible: false, matrixAutoUpdate: false });
      this.g = g;
      this.tope = tope;
      this.n = 0;
      esc3.add(this.m);
    }
    pon(a, y) { // devuelve dónde quedó, para completar lo propio de cada lote
      if (this.n >= this.tope) return -1;
      const A = this.b.array, o = this.n++ * NUM;
      A[o] = a.x; A[o + 1] = y; A[o + 2] = a.z; A[o + 3] = a.talla;
      A[o + 4] = a.g; A[o + 5] = a.cab; A[o + 6] = a.lad; A[o + 7] = a.ab;
      A[o + 8] = a.golpe; A[o + 9] = a.mano; A[o + 10] = a.tuerce; A[o + 11] = a.abanico;
      A[o + 12] = a.cue; A[o + 13] = a.ade; A[o + 14] = a.gc; A[o + 15] = a.ch;
      A[o + 16] = a.paso; A[o + 17] = a.zan; A[o + 18] = a.rec; A[o + 19] = a.cola;
      return o + 20;
    }
    cierra(ve = true) {
      const n = ve ? this.n : 0;
      this.m.visible = n > 0;
      this.g.instanceCount = n;
      if (n) { this.b.updateRange.count = n * NUM; this.b.needsUpdate = true; }
      this.n = 0;
    }
  }
  let cerca = null, lejos = null, sombra = null;

  // ================================================================ la plaza: altura visible del piso, obstáculos y dónde posarse
  const PASO = .25, X0 = 1658, Z0 = 28, NX = 372, NZ = 380;
  let ALTO = null, TAPA = null;                       // altura del piso y de lo que estorba, en una rejilla de 25 cm
  const sitios = [], postes = [];                     // sitios: { x, y, z, g, clase, ave }
  function piso(x, z) {
    const u = clamp((x - X0) / PASO, 0, NX - 1.001), v = clamp((z - Z0) / PASO, 0, NZ - 1.001), i = u | 0, j = v | 0, k = j * NX + i, a = u - i, b = v - j;
    return (ALTO[k] * (1 - a) + ALTO[k + 1] * a) * (1 - b) + (ALTO[k + NX] * (1 - a) + ALTO[k + NX + 1] * a) * b;
  }
  const BORDE = PLAZA.map((a, i) => { const b = PLAZA[(i + 1) % 4], l = norma(b[0] - a[0], b[1] - a[1]), u = (b[1] - a[1]) / l, v = (a[0] - b[0]) / l; return [u, v, -a[0] * u - a[1] * v]; });
  const margen = (x, z) => { let m = 1e9; for (const b of BORDE) m = Math.min(m, x * b[0] + z * b[1] + b[2]); return m; }; // metros hasta el borde, hacia adentro
  const tapado = (x, z) => { const i = (x - X0) / PASO | 0, j = (z - Z0) / PASO | 0; return i < 0 || j < 0 || i >= NX || j >= NZ || TAPA[j * NX + i] > 0; };
  function tapa(x, z, r, alto = 9) {
    for (let j = Math.floor((z - r - Z0) / PASO); j <= (z + r - Z0) / PASO; j++) for (let i = Math.floor((x - r - X0) / PASO); i <= (x + r - X0) / PASO; i++) {
      if (i >= 0 && j >= 0 && i < NX && j < NZ && norma(X0 + (i + .5) * PASO - x, Z0 + (j + .5) * PASO - z) < r + .1) TAPA[j * NX + i] = Math.max(TAPA[j * NX + i], alto);
    }
  }
  // Trabaja en tajadas de 5 a 9 ms y le devuelve el turno a la página. Si ya hay alguien en la calle, las más largas: que no las espere
  let tajada = 0, cupo = 5;
  const cansa = () => performance.now() - tajada > cupo;
  const respira = () => new Promise(r => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 30 }) : setTimeout(r, 12))).then(d => { tajada = performance.now(); cupo = est.bici ? 9 : clamp(d?.timeRemaining?.() || 0, 5, 9); });
  // Recorre una vez los triángulos de la malla de la plaza: con el piso llena ALTO, con bancas y base TAPA, y con la estatua un mapa de alturas de 4 cm
  async function leePlaza() {
    const S = ciudad.suelo.bind(ciudad), L = 6.8, CE = .04, NE = Math.round(2 * L / CE), cima = new Float32Array(NE * NE).fill(-1e9);
    ALTO = new Float32Array(NX * NZ);
    TAPA = new Float32Array(NX * NZ);
    // el piso visible va 44 cm sobre el relieve: una muestra por metro, y encima los triángulos de la malla
    for (let j = 0; j < NZ; j += 4) {
      if (cansa()) await respira();
      const f = j * NX, u = Math.min(4, NZ - 1 - j);
      for (let i = 0; i < NX; i += 4) ALTO[f + i] = ciudad.pisoPlaza(X0 + i * PASO, Z0 + j * PASO);
      for (let i = 0; i < NX; i++) if (i % 4) { const a = i & ~3, b = Math.min(a + 4, NX - 4); ALTO[f + i] = lerp(ALTO[f + a], ALTO[f + b], Math.min(1, (i - a) / 4)); }
      if (j) for (let q = 1; q < 4; q++) for (let i = 0; i < NX; i++) ALTO[f - (4 - q) * NX + i] = lerp(ALTO[f - 4 * NX + i], ALTO[f + i], q / 4);
      if (j + 4 >= NZ) for (let q = 1; q <= u; q++) ALTO.copyWithin(f + q * NX, f, f + NX);
    }
    const malla = ciudad.capas.hitos.find(m => { const g = m.isMesh && m.geometry; if (!g) return false; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox; return b.min.x > 1640 && b.max.x < 1770 && b.min.z > 10 && b.max.z < 140 && b.min.x < ESTATUA[0] && b.max.x > ESTATUA[0]; });
    if (malla) {
      const P = malla.geometry.attributes.position.array, I = malla.geometry.index.array;
      // baricéntricas sobre una rejilla: f(índice, altura)
      const pinta = (a, b, c, x0, z0, paso, n, m, f) => {
        const ax = P[a], az = P[a + 2], bx = P[b] - ax, bz = P[b + 2] - az, cx = P[c] - ax, cz = P[c + 2] - az, det = bx * cz - cx * bz;
        if (Math.abs(det) < 1e-9) return;
        const i0 = Math.max(0, Math.ceil((Math.min(ax, P[b], P[c]) - x0) / paso)), i1 = Math.min(n - 1, Math.floor((Math.max(ax, P[b], P[c]) - x0) / paso)), j0 = Math.max(0, Math.ceil((Math.min(az, P[b + 2], P[c + 2]) - z0) / paso)), j1 = Math.min(m - 1, Math.floor((Math.max(az, P[b + 2], P[c + 2]) - z0) / paso));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const px = x0 + i * paso - ax, pz = z0 + j * paso - az, u = (px * cz - cx * pz) / det, v = (bx * pz - px * bz) / det;
          if (u > -1e-4 && v > -1e-4 && u + v < 1.0001) f(j * n + i, P[a + 1] + u * (P[b + 1] - P[a + 1]) + v * (P[c + 1] - P[a + 1]));
        }
      };
      for (let t = 0; t < I.length; t += 3) {
        if (t % 150 === 0 && cansa()) await respira();
        const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, x = (P[a] + P[b] + P[c]) / 3, z = (P[a + 2] + P[b + 2] + P[c + 2]) / 3, f = piso(x, z), y0 = Math.min(P[a + 1], P[b + 1], P[c + 1]) - f, y1 = Math.max(P[a + 1], P[b + 1], P[c + 1]) - f;
        if (y1 < .12 && y0 > -.15) { pinta(a, b, c, X0, Z0, PASO, NX, NZ, (k, y) => { ALTO[k] = y; }); continue; }
        const dx = x - ESTATUA[0], dz = z - ESTATUA[1];
        if (dx * dx + dz * dz < 44 && y1 > .6) pinta(a, b, c, ESTATUA[0] - L, ESTATUA[1] - L, CE, NE, NE, (k, y) => { if (y > cima[k]) cima[k] = y; });
        if (y0 > 1.1 || y1 < .1) continue;
        const i1 = (Math.max(P[a], P[b], P[c]) - X0) / PASO, j1 = (Math.max(P[a + 2], P[b + 2], P[c + 2]) - Z0) / PASO;
        for (let j = Math.floor((Math.min(P[a + 2], P[b + 2], P[c + 2]) - Z0) / PASO); j <= j1; j++) for (let i = Math.floor((Math.min(P[a], P[b], P[c]) - X0) / PASO); i <= i1; i++) if (i >= 0 && j >= 0 && i < NX && j < NZ) TAPA[j * NX + i] = Math.max(TAPA[j * NX + i], y1 + f);
      }
      await respira();
      await enEstatua(cima, NE, CE, L);
      enBancas();
    }
    await respira();
    await enArboles();
    // astas detrás de la estatua (hitos.js) y luminarias: quien vuela las rodea
    const g = (276 - 90) * rad, y0 = ciudad.pisoPlaza(...ESTATUA) - .44;
    for (let i = 0; i < 9; i++) { const a = (128 + i * 13) * rad, x = Math.cos(a) * 12.4, z = Math.sin(a) * 12.4; postes.push([ESTATUA[0] + x * Math.cos(g) - z * Math.sin(g), ESTATUA[1] + x * Math.sin(g) + z * Math.cos(g), y0 + 12]); }
    for (const f of ciudad.faroles || []) if (margen(f[0], f[2]) > 1) {
      postes.push([f[0], f[2], f[1] + 8.4 * f[4]]);
      tapa(f[0], f[2], .35);
      const l = 1.95 * f[4]; // sobre la caja de la luminaria
      sitios.push({ x: f[0] + Math.cos(f[3]) * l, y: f[1] + 8.21 * f[4], z: f[2] - Math.sin(f[3]) * l, g: f[3] + (Math.random() < .5 ? 0 : Math.PI), clase: 'farol' });
    }
  }
  // Puntos de la escultura donde cabe una paloma: parche casi plano, con sitio para el pecho y la cola
  async function enEstatua(H, n, ce, L) {
    const lista = [], y0 = ciudad.pisoPlaza(...ESTATUA) + PlazaBolivar.BASE, en = (i, j) => (i < 0 || j < 0 || i >= n || j >= n ? -1e9 : H[j * n + i]), libreEn = (i, j, d, g) => en(Math.round(i + Math.sin(g) * d / ce), Math.round(j + Math.cos(g) * d / ce));
    for (let j = 4; j < n - 4; j += 2) for (let i = 4; i < n - 4; i += 2) {
      if (i === 4 && cansa()) await respira();
      const y = H[j * n + i];
      if (y < y0 - .1) continue;
      let a = 1e9, b = -1e9;
      for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const h = en(i + p, j + q); a = Math.min(a, h); b = Math.max(b, h); }
      if (b - a > .05) continue;
      const x = ESTATUA[0] - L + i * ce, z = ESTATUA[1] - L + j * ce, base = y < y0 + .25, fuera = Math.atan2(x - ESTATUA[0], z - ESTATUA[1]);
      if (base && norma(x - ESTATUA[0], z - ESTATUA[1]) < 1.6) continue;
      // rumbo: prueba 12 y se queda con el más despejado y que mire hacia afuera
      let g = null, mejor = -1e9;
      for (let k = 0; k < 12; k++) {
        const r = k * .5236 + lista.length % 5 * .1;
        if (libreEn(i, j, -.08, r) > y + .035 || libreEn(i, j, -.15, r) > y + .02 || libreEn(i, j, .08, r) > y + .06 || libreEn(i, j, .12, r) > y + .10 || libreEn(i, j, .05, r + 1.571) > y + .05 || libreEn(i, j, .05, r - 1.571) > y + .05) continue;
        const v = Math.cos(r - fuera) + Math.random() * .9;
        if (v > mejor) { mejor = v; g = r; }
      }
      if (g !== null) lista.push({ x, y: (a + b) / 2, z, g, clase: 'estatua', base, vale: (y - y0 + 1.8) * .22 + Math.random() * 1.3 - (b - a) * 12 - (base ? .6 : 0) });
    }
    // primero lo más alto (cabeza, brazo, antorcha); separadas entre sí
    const alto = [...lista].filter(q => !q.base).sort((a, b) => b.y - a.y), usa = [], cabe = q => usa.every(o => norma(o.x - q.x, (o.y - q.y) * .7, o.z - q.z) > .34);
    const cabeza = alto.filter(q => { const c = Math.cos(186 * rad), s = Math.sin(186 * rad), dx = q.x - ESTATUA[0], dz = q.z - ESTATUA[1], u = dx * c + dz * s, v = -dx * s + dz * c; return u > 2.85 && u < 3.4 && Math.abs(v) < .25 && q.y > y0 + 7.25; });
    if (cabeza[0]) usa.push(cabeza[0]);
    let deBase = 0;
    for (const q of lista.sort((a, b) => b.vale - a.vale)) { if (usa.length >= 40) break; if (cabe(q) && !(q.base && ++deBase > 9)) usa.push(q); }
    sitios.push(...usa);
  }
  function enBancas() { // las de concreto de los costados norte y sur (hitos.js); el asiento se lee de la malla
    const [A, B, C, D] = PLAZA;
    for (const [a, b] of [[A, B], [D, C]]) for (let i = 1; i < 9; i += 1) {
      const t = i / 9 + azar(-.012, .012), x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t + (a === A ? 4.2 : -4.2), y = TAPA[((z - Z0) / PASO | 0) * NX + ((x - X0) / PASO | 0)];
      if (y > piso(x, z) + .3 && y < piso(x, z) + .8) sitios.push({ x, y, z, g: (a === A ? 0 : Math.PI) + azar(-.7, .7), clase: 'banca' });
    }
  }
  // Ramas de verdad: vértices de madera que miran hacia arriba en la malla cercana de cada especie
  async function enArboles() {
    const A = ciudad.arbol, ramas = {};
    if (!A || !ciudad.mallasArbol) return;
    for (let k = 0; k < A.n; k++) {
      if (k % 500 === 0 && cansa()) await respira();
      if (A.e[k] > 3 || margen(A.x[k], A.z[k]) < 1) continue;
      tapa(A.x[k], A.z[k], .5 * A.s[k]);
      const e = A.e[k], R = ramas[e] || (ramas[e] = (() => {
        const g = ciudad.mallasArbol[0][e].geometry, P = g.attributes.position.array, N = g.attributes.normal.array, H = g.attributes.aHoja.array, l = [];
        for (let i = 0; i < P.length / 3; i++) if (H[i * 2] < .5 && N[i * 3 + 1] > .64 && P[i * 3 + 1] > 2.2 && norma(P[i * 3], P[i * 3 + 2]) > .5) l.push([P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 2]]);
        return l.sort((a, b) => a[1] - b[1]); // de abajo hacia arriba: las ramas bajas se ven desde la plaza
      })());
      const puestos = [], c = Math.cos(A.g[k]) * A.s[k], s = Math.sin(A.g[k]) * A.s[k];
      for (let q = 0; q < 26 && puestos.length < 4 && R.length; q++) {
        const [px, py, pz, nx, nz] = R[Math.random() ** 2.2 * R.length | 0], p = { x: A.x[k] + px * c + pz * s, y: A.y[k] + py * A.s[k] - .004, z: A.z[k] - px * s + pz * c, clase: 'arbol' };
        if (puestos.some(o => norma(o.x - p.x, o.y - p.y, o.z - p.z) < .5)) continue;
        // de través sobre la rama
        const u = nx * c + nz * s, v = -nx * s + nz * c;
        p.g = Math.atan2(u, v) + Math.PI / 2 * (Math.random() < .5 ? 1 : -1) + azar(-.5, .5);
        puestos.push(p);
      }
      sitios.push(...puestos);
    }
  }

  // ================================================================ estado de cada paloma
  const PISO = 0, PERCHA = 1, VUELO = 2;
  const PICA = 0, ANDA = 1, MIRA = 2, ACICALA = 3, ECHADA = 4, ARRULLA = 5, HUYE = 6;
  const aves = [], grupos = [], gente = [], evita = [];
  const maiz = { x: 0, z: 0, queda: 0, vuelve: 0, puntos: [], en: null, fijo: 0 };
  let activas = 0, reloj = 0, vuelta = false, bandada = null, proximo = 4, revisa = 0, jugador = null, arrullo = 6;
  const SITIOS_GRUPO = [[1706.6, 84.6, 1.9], [1700.5, 70.5, 2.8], [1712.5, 97.5, 2.5], [1690, 60.5, 2.8]], CUPO = [16, 13, 12, 9];
  function nueva(i) {
    const p = Math.random(), tipo = p < .56 ? 0 : p < .76 ? 1 : p < .86 ? 2 : p < .91 ? 3 : 4;
    return {
      i, x: 0, y: 0, z: 0, talla: azar(.94, 1.06), g: azar(-3.1, 3.1), cab: 0, lad: 0, ab: 0, golpe: 0, mano: 0, tuerce: 0, abanico: 0, cue: 0, ade: 0, gc: 0, ch: 0, paso: Math.random(), zan: 0, rec: 0, cola: 0,
      tipo, pinta: tipo + Math.random() * .9, pecho: 0, baja: 0, ojo: 0, parpado: azar(1, 6),
      estado: PISO, acto: MIRA, t: azar(0, 2), v: 0, vel: .3, tx: 0, tz: 0, grupo: null, sitio: null, mg: 0, tg: 0, pt: 0, pd: .5, picos: 0, pk: 0, anda: 0, rumbo: 0, azar: Math.random(),
      aparta: azar(1.5, 2.5), miedo: azar(.75, 1.1), alza: -1, vx: 0, vy: 0, vz: 0, fase: azar(0, 6), bate: 0, tv: 0, plan: null, vuelve: 0, planea: 0, dPhi: 0, dR: 0, dY: 0, posa: null, lx: 0, lz: 0, fx: 0, fz: 0, ex: .1, ey: .1, ez: .1, d: .1, pico: .1, gira: 1, avanza: false, dura: .1, dir: .1, susto: null, destino: null, // todas las propiedades desde el comienzo: así el navegador las lee rápido
    };
  }

  // ---- por dónde se puede andar
  function conGente(x, z, r) { for (const q of gente) if ((q.x - x) ** 2 + (q.z - z) ** 2 < (q.r + r) ** 2) return true; for (const q of evita) if ((q.x - x) ** 2 + (q.z - z) ** 2 < (q.r + r) ** 2) return true; return false; }
  const libre = (x, z, r = .3) => !tapado(x, z) && margen(x, z) > 1.6 && !conGente(x, z, r);
  const ocupado = (x, z, yoMisma, r = .3) => { for (let i = 0; i < activas; i++) { const a = aves[i]; if (a === yoMisma) continue; const q = a.estado === PISO ? a : a.sitio && a.sitio.clase === 'piso' ? a.sitio : null; if (q && (q.x - x) ** 2 + (q.z - z) ** 2 < r * r) return true; } return false; };
  function puesto(a, G = a.grupo, abre = 1, holgura = 3) { // un lugar libre en el piso, dentro de su grupo
    for (let k = 0; k < 14; k++) {
      const u = azar(0, 6.283), r = G.r * abre * Math.sqrt(Math.random()) * (1 + k * .06), x = G.x + Math.sin(u) * r, z = G.z + Math.cos(u) * r;
      if (libre(x, z) && !ocupado(x, z, a) && !(jugador && norma(x - jugador.x, z - jugador.z) < holgura)) return { x, z, y: piso(x, z), g: null, clase: 'piso', grupo: G };
    }
    return null;
  }
  const suelta = a => { if (a.sitio) a.sitio.ave = null; a.sitio = null; };
  function percha(clase, cercaDe) { // un sitio alto sin dueña
    const l = sitios.filter(s => !s.ave && s.clase === clase);
    if (!l.length) return null;
    if (cercaDe) { const d = s => norma(s.x - cercaDe.x, s.z - cercaDe.z); return [uno(l), uno(l), uno(l)].sort((p, q) => d(p) - d(q))[0]; }
    return clase === 'estatua' && Math.random() < .7 ? l[Math.floor(Math.random() ** 1.7 * l.length)] : uno(l); // los primeros son los mejores
  }
  // Reparto que corresponde a la hora y al clima
  function cuotas() {
    const n = activas, noche = ciudad.U.uNoche.value, moja = ciudad.U.uMojado.value, s = lerp(lerp(.61, .22, moja), .05, suave(.35, .8, noche)), cuantos = c => sitios.reduce((k, q) => k + (q.clase === c), 0);
    const estatua = Math.min(cuantos('estatua'), Math.round(n * lerp(moja ? .13 : .16, .36, noche))), banca = Math.min(cuantos('banca'), Math.round(n * .04 * (1 - noche) * (1 - moja))), farol = Math.min(cuantos('farol'), Math.round(n * .025)), enSuelo = Math.round(n * s);
    return { piso: enSuelo, estatua, banca, farol, arbol: Math.min(cuantos('arbol'), n - enSuelo - estatua - banca - farol) };
  }
  const claseDe = a => (a.estado === PISO ? 'piso' : a.sitio ? a.sitio.clase : 'piso');
  function cuenta() { const c = { piso: 0, estatua: 0, banca: 0, farol: 0, arbol: 0 }; for (let i = 0; i < activas; i++) c[claseDe(aves[i])]++; return c; }
  const faltante = () => { const q = cuotas(), c = cuenta(); let m = null, v = 0; for (const k in q) { const d = q[k] - c[k]; if (d > v) { v = d; m = k; } } return m; };
  function buscaSitio(a, clase) {
    for (const c of [clase, 'arbol', 'estatua', 'piso']) {
      if (!c) continue;
      if (c === 'piso') { const G = a.grupo && Math.random() < .8 ? a.grupo : uno(grupos), s = puesto(a, G, 1.15); if (s) return s; } else { const s = percha(c, c === 'arbol' ? a : null); if (s) return s; }
    }
    return null;
  }
  function asienta(a, s) { // en su sitio, ya mismo
    suelta(a);
    a.x = s.x; a.y = s.y; a.z = s.z;
    if (s.g !== null) a.g = s.g;
    if (s.clase === 'piso') { a.grupo = s.grupo; a.estado = PISO; } else { a.sitio = s; s.ave = a; a.estado = PERCHA; }
    Object.assign(a, { cab: 0, lad: 0, ab: 0, golpe: 0, mano: 0, tuerce: 0, abanico: 0, rec: 0, cola: 0, zan: 0, v: 0, anda: 0, ade: 0, alza: -1, plan: null, posa: null, acto: MIRA, t: azar(0, 3), mg: 0, rumbo: a.g });
  }
  function reparte() {
    activas = Math.min(TOPE, CUANTAS[est.cal] || 84);
    while (aves.length < activas) aves.push(nueva(aves.length));
    for (const a of aves) suelta(a);
    for (const a of aves) a.estado = PERCHA; // nadie ocupa el piso todavía
    const q = cuotas(), total = CUPO.reduce((s, v) => s + v, 0);
    let i = 0, enSuelo = 0;
    for (const c of ['estatua', 'arbol', 'banca', 'farol']) for (let k = 0; k < q[c] && i < activas; k++) { const s = percha(c); if (s) asienta(aves[i++], s); }
    for (; i < activas; i++, enSuelo++) {
      let k = enSuelo / Math.max(1, activas - i + enSuelo) * total, g = 0;
      while (g < 3 && k >= CUPO[g]) k -= CUPO[g++];
      const a = aves[i], s = puesto(a, a.grupo = grupos[g], 1) || puesto(a, uno(grupos), 1.8);
      asienta(a, s || { x: a.grupo.x, z: a.grupo.z, y: piso(a.grupo.x, a.grupo.z), g: null, clase: 'piso', grupo: a.grupo });
    }
    bandada = null;
  }

  // ================================================================ en el piso
  const v0 = a => .16 + a.azar * .2;
  function camina(a, x, z, acto = ANDA, vel = azar(.18, .42)) { a.acto = acto; a.tx = x; a.tz = z; a.vel = vel; a.t = acto === HUYE ? 2.2 : 7; }
  function pasea(a) { // cerca, más o menos hacia donde ya mira, dentro del grupo
    const G = a.grupo, come = G.come && maiz.queda > .04, lejosDe = norma(G.x - a.x, G.z - a.z);
    let mejor = 1e9, bx = 0, bz = 0;
    for (let k = 0; k < 6; k++) {
      const u = lejosDe > G.r * 1.25 ? Math.atan2(G.x - a.x, G.z - a.z) + azar(-.6, .6) : a.g + azar(-1, 1) * (.5 + k * .45), r = lejosDe > G.r * 1.25 ? Math.min(lejosDe, azar(.8, 2.4)) : come ? azar(.08, .4) : azar(.25, 1.5), x = a.x + Math.sin(u) * r, z = a.z + Math.cos(u) * r;
      if (!libre(x, z) || ocupado(x, z, a, .26)) continue;
      const v = norma(x - G.x, z - G.z) / G.r + Math.abs(vira(u - a.g)) * .35 + Math.random() * .5;
      if (v < mejor) { mejor = v; bx = x; bz = z; }
    }
    if (mejor > 1e8) { a.acto = MIRA; a.t = azar(.4, 1.2); return; }
    camina(a, bx, bz, ANDA, lejosDe > G.r * 2 ? azar(.45, .75) : azar(.16, .42));
  }
  function decide(a) {
    const r = Math.random(), come = a.grupo.come && maiz.queda > .04, de = a.acto;
    if (de === PICA || de === MIRA) {
      if (r < (come ? .55 : .64)) return pasea(a);
      if (come && r < .85) { a.acto = PICA; a.picos = 2 + Math.random() * 5 | 0; a.pt = 0; return; }
    } else if (r < (come ? .85 : .60)) { a.acto = PICA; a.picos = 1 + Math.random() * (come ? 7 : 5) | 0; a.pt = 0; a.pd = azar(.42, .62); return; }
    const s = Math.random();
    a.t = azar(.7, 2.6);
    a.acto = s < .62 ? MIRA : s < .78 ? ACICALA : s < .85 ? ECHADA : s < .93 && !ciudad.U.uMojado.value ? ARRULLA : MIRA;
    if (a.acto === ACICALA) { a.t = azar(2, 5); a.mg = ladoAseo(); }
    if (a.acto === ECHADA) a.t = azar(6, 16);
    if (a.acto === ARRULLA) { a.t = azar(3.5, 7); a.gira = Math.random() < .5 ? 1 : -1; }
  }
  // Cuello, cabeza y postura que piden los actos. k: qué tan rápido llega
  function postura(a, dt, cab, cue, gc, ch, baja, pecho, cola, abanico, r = 11) {
    const k = 1 - Math.exp(-dt * r), l = 1 - Math.exp(-dt * 5);
    a.cab += (cab - a.cab) * k; a.cue += (cue - a.cue) * k; a.ch += (ch - a.ch) * k; a.gc += (gc - a.gc) * (1 - Math.exp(-dt * (Math.max(Math.abs(gc), Math.abs(a.gc)) > 1.3 ? 7 : 20))); a.baja += (baja - a.baja) * k;
    a.pecho += (pecho - a.pecho) * l; a.cola += (cola - a.cola) * l; a.abanico += (abanico - a.abanico) * l;
  }
  function otea(a, dt, amplio = 1) { // la cabeza gira a saltos y se queda quieta entre uno y otro
    if ((a.tg -= dt) < 0) { a.tg = azar(.22, 1.3); a.mg = azar(-1.15, 1.15) * amplio * (Math.random() < .3 ? .2 : 1); a.pico = azar(-.12, .16); }
  }
  // Marcha: un cabeceo por paso. La cabeza se adelanta de golpe y luego queda quieta en el aire mientras el cuerpo la alcanza
  function marcha(a, dt, v) {
    const activo = v > .035 ? 1 : 0;
    a.anda += (activo - a.anda) * (1 - Math.exp(-dt * (activo ? 14 : 9)));
    if (a.anda < .01) { a.ade *= Math.exp(-dt * 10); a.zan = 0; return; }
    const f = Math.min(7, 1.82 + 4.6 * v);
    a.paso = (a.paso + f * dt * .5) % 1;
    const k = Math.min(.62, .13 * f), u = (a.paso * 2 + .1) % 1, A = v * (1 - k) / f, x = u < 1 - k ? .5 - u / (1 - k) : -.5 + suave(1 - k, 1, u);
    a.ade = A * x * a.anda;
    a.zan = v * 1.24 / f * a.anda;
  }
  function enPiso(a, dt) {
    const J = jugador;
    if (a.alza >= 0 && (a.alza -= dt) < 0) return despega(a);
    if (J) {
      const dx = a.x - J.x, dz = a.z - J.z, d = norma(dx, dz) - J.r;
      if (d < 9) {
        const viene = (dx * J.vx + dz * J.vz) / (d + J.r + .01); // qué tan de frente viene
        if (J.pie ? (J.v > 2.6 && (viene > 1 ? d < 3.6 : d < 1.4)) || d < a.miedo * .6 : J.v > 1.4 && d < 2 + J.v * .75 && (viene > 0 || d < 2)) { asustaDesde(a, J.x, J.z, J.pie && J.v < 2.6 ? 1 : 7.5); return; }
        if ((d < a.aparta + J.v * .5 && J.v > .15 || d < 1.05) && a.acto !== HUYE || a.acto === HUYE && a.t < 1.7 && d < a.aparta) { // se aparta caminando
          // si viene de frente, hacia el lado por el que menos se le atraviesa
          let u = Math.atan2(dx, dz);
          const lado = J.vz * dx - J.vx * dz > 0 ? 1 : -1, l = J.v > .4 ? lado : Math.sign(vira(a.g - u)) || 1;
          if (J.v > .4 && viene > 0) u = Math.atan2(J.vx, J.vz) + lado * 1.25;
          for (const o of [.25 * l, 0, .7 * l, -.5 * l, 1.3 * l, -1.3 * l]) { const r = azar(1.1, 1.9), x = a.x + Math.sin(u + o) * r, z = a.z + Math.cos(u + o) * r; if (libre(x, z)) { camina(a, x, z, HUYE, clamp(1.7 - d * .4, .6, 1.4)); break; } }
        }
      }
    }
    a.t -= dt;
    let v = 0, meta = a.rumbo, gira = 4.5;
    const w = a.acto;
    if (w === ANDA || w === HUYE) {
      const dx = a.tx - a.x, dz = a.tz - a.z, d = norma(dx, dz);
      if (d < .05 || a.t < 0) decide(a);
      else { meta = a.rumbo = Math.atan2(dx, dz); const e = Math.abs(vira(meta - a.g)); gira = w === HUYE ? 9 : 5; v = a.vel * clamp(1.3 - e, 0, 1) * clamp(d / .1, .4, 1); }
    }
    // giro del cuerpo, con pasos cortos en el sitio
    const e = vira(meta - a.g), paso = clamp(e * 7, -gira, gira) * dt;
    a.g = vira(a.g + (Math.abs(paso) > Math.abs(e) ? e : paso));
    if (w === ARRULLA) { a.g = vira(a.g + a.gira * 1.5 * dt); a.rumbo = a.g; v = .07; }
    a.v += (v - a.v) * (1 - Math.exp(-dt * (w === HUYE ? 14 : 8)));
    if (a.v > .01) {
      const x = a.x + Math.sin(a.g) * a.v * dt, z = a.z + Math.cos(a.g) * a.v * dt;
      if (libre(x, z, .16) || !libre(a.x, a.z, .16)) { a.x = x; a.z = z; } else { a.v = 0; if (w !== HUYE) pasea(a); else a.t = 0; }
    }
    a.y = piso(a.x, a.z);
    marcha(a, dt, Math.max(a.v, Math.min(.12, Math.abs(paso) / dt * .032)));
    // postura
    const pk = a.azar < .45 ? .22 : .04;
    if (w === PICA) {
      a.pt += dt;
      const q = a.pt / a.pd, p = q < .26 ? .42 + .58 * suave(0, .26, q) : q < .42 ? 1 : 1 - .58 * suave(.42, .72, q);
      if (q >= 1) {
        a.pt = 0; a.pd = azar(.36, .66);
        if (a.grupo.come && norma(a.x - maiz.x, a.z - maiz.z) < 1.4) maiz.queda = Math.max(0, maiz.queda - .0035);
        if (--a.picos <= 0) { decide(a); } else { a.rumbo = vira(a.g + azar(-.45, .45)); a.avanza = Math.random() < .6; }
      }
      if (a.avanza && q > .6) { const x = a.x + Math.sin(a.g) * .10 * dt, z = a.z + Math.cos(a.g) * .10 * dt; if (libre(x, z, .16)) { a.x = x; a.z = z; a.v = .10; } }
      postura(a, dt, .62 * p, 1.13 * p, 0, .04 * p, .004 * p, 0, .10 * p, 0, 34);
      return;
    }
    if (w === ANDA) { otea(a, dt, .35); postura(a, dt, pk * .5, pk * .8 - .02, a.mg, -pk * .7, 0, 0, 0, 0); return; }
    if (w === HUYE) { postura(a, dt, -.04, -.10, 0, .10, 0, 0, 0, 0, 14); return; }
    if (w === ACICALA) acicala(a, dt);
    else if (w === ECHADA) { otea(a, dt, .7); postura(a, dt, -.09, .12, a.mg, -.03, .059, .7, 0, 0, 5); }
    else if (w === ARRULLA) { const s = Math.sin(reloj * 5.6 + a.i); postura(a, dt, .10 + .10 * s, .42 + .34 * s, 0, .10, .004, .95, -.16, .42, 16); }
    else { otea(a, dt); postura(a, dt, -.07, -.13, a.mg, .16 + (a.pico || 0), -.005, 0, 0, 0, 12); }
    if (a.t < 0) decide(a);
  }
  const ladoAseo = () => (Math.random() < .5 ? 1 : -1) * (Math.random() < .35 ? azar(.35, .8) : azar(2.15, 2.45));
  // Se arregla las plumas: voltea el cuello sobre el ala o el pecho y mordisquea
  function acicala(a, dt) {
    const s = Math.sin(reloj * 31 + a.i) * .07 * (Math.sin(reloj * 3.1 + a.i * 2) > -.3 ? 1 : 0);
    const pecho = Math.abs(a.mg) < 1.5;
    postura(a, dt, 0, (pecho ? .46 : -.85) + s * .5, a.mg, (pecho ? 1.6 : 1.08) + s, 0, .4, 0, .05, 7);
  }
  function enPercha(a, dt) {
    if (a.alza >= 0 && (a.alza -= dt) < 0) return despega(a);
    const S = a.sitio, noche = ciudad.U.uNoche.value > .55, moja = ciudad.U.uMojado.value > .5, J = jugador;
    if (S.clase === 'banca' && J && norma(a.x - J.x, a.z - J.z) < (J.v > 2.6 || !J.pie ? 3.4 : 1.5)) { asustaDesde(a, J.x, J.z); return; }
    a.t -= dt;
    a.ade *= Math.exp(-dt * 8);
    a.zan *= Math.exp(-dt * 12);
    a.v = 0;
    if (a.t < 0) {
      const r = Math.random();
      a.t = azar(2, 7);
      a.acto = noche ? (r < .93 ? ECHADA : MIRA) : r < .50 ? MIRA : r < .80 || moja ? ECHADA : ACICALA;
      if (a.acto === ACICALA) a.mg = ladoAseo();
      if (noche && a.acto === ECHADA) a.mg = a.azar < .5 ? 2.55 : azar(-.4, .4); // la mitad esconde el pico en la espalda
      if (!noche && r > .86) a.rumbo = S.g + azar(-.35, .35);
    }
    const e = vira(a.rumbo - a.g);
    a.g = vira(a.g + clamp(e * 4, -2, 2) * dt);
    if (Math.abs(e) > .05) marcha(a, dt, .05); else a.anda = 0;
    if (a.acto === ACICALA) acicala(a, dt);
    else if (a.acto === ECHADA) { if (!noche) otea(a, dt, .6); const oculta = noche && a.mg > 2; postura(a, dt, -.07, oculta ? -.85 : .16, a.mg, oculta ? .95 : -.06, .053, noche || moja ? .8 : .6, 0, 0, 4); }
    else { otea(a, dt); postura(a, dt, -.05, -.10, a.mg, .12 + (a.pico || 0), 0, moja ? .4 : .05, 0, 0, 10); }
  }

  // ================================================================ en el aire
  function despega(a, plan = 'ronda', sitio = null) {
    const J = a.susto || jugador, lejosDe = J ? Math.atan2(a.x - J.x, a.z - J.z) : a.g, sale = plan === 'ronda' ? lejosDe + azar(-.7, .7) : Math.atan2(sitio.x - a.x, sitio.z - a.z);
    // nadie arranca contra la estatua
    const u = Math.atan2(a.x - ESTATUA[0], a.z - ESTATUA[1]), pega = norma(a.x - ESTATUA[0], a.z - ESTATUA[1]) < 11 && Math.cos(sale - u) < -.2, d = a.estado === PERCHA && a.sitio?.clase !== 'banca' && plan === 'ronda' ? u + azar(-.8, .8) : pega ? u + azar(.9, 1.4) * (vira(sale - u) > 0 ? 1 : -1) : sale;
    suelta(a);
    a.estado = VUELO;
    a.plan = plan;
    a.tv = 0;
    a.alza = -1;
    a.susto = null;
    a.dir = d;
    a.vx = Math.sin(d) * 1.2; a.vz = Math.cos(d) * 1.2; a.vy = 1.4;
    a.g = vira(a.g + clamp(vira(d - a.g), -.8, .8));
    a.fase = azar(1.2, 2.2);                          // empieza bajando el ala
    a.bate = 1;
    a.planea = -azar(1.6, 3.5);
    a.anda = a.zan = 0;
    a.posa = null;
    if (plan === 'sitio') { a.destino = sitio; if (sitio.clase !== 'piso') { a.sitio = sitio; sitio.ave = a; } else a.sitio = sitio; }
    else {
      bandada = bandada || nuevaBandada(a);
      a.vuelve = azar(13, 27);
      a.dPhi = (a.i % 3 ? 0 : -.95) + azar(-.42, .42);
      a.dR = azar(-2.4, 2.4);
      a.dY = azar(-1.1, 1.9);
    }
  }
  const nuevaBandada = a => ({ th: Math.atan2(a.x - 1713, a.z - 78.5), s: Math.random() < .5 ? 1 : -1, t: 0, y: piso(1713, 78.5) + azar(12.4, 13.4), f: azar(0, 6) });
  // El susto se contagia: cada una que alza vuelo avisa a las que tiene cerca
  function asustaDesde(a, x, z, alcance = 7.5) {
    a.susto = { x, z };
    const cuantas = contagia(a, x, z, alcance);
    despega(a);
    suena(clamp(.25 + cuantas / 26, .25, 1), a);
  }
  function contagia(o, x, z, r) {
    let n = 0;
    for (let i = 0; i < activas; i++) {
      const b = aves[i];
      if (b === o || b.estado === VUELO || b.alza >= 0) continue;
      const d = norma(b.x - o.x, b.z - o.z), bajo = b.estado === PISO || b.sitio?.clase === 'banca';
      if (bajo ? d > r + (r > 3 ? 6 * b.azar : 0) : r < 3 || Math.random() > .12 || d > 22) continue;
      b.alza = (bajo ? .10 : .5) + d * .045 + Math.random() * .34;
      b.susto = { x, z };
      n++;
    }
    return n;
  }
  const _q = [0, 0, 0];
  function vuela(a, dt) {
    a.tv += dt;
    if (a.posa) return posandose(a, dt);
    let dx, dy, dz, rapido = 9.5;
    if (a.tv < .85) { dx = Math.sin(a.dir) * 4.3; dz = Math.cos(a.dir) * 4.3; dy = 2.9; } // sale empinada
    else if (a.plan === 'ronda' && bandada) {
      const B0 = bandada, th = B0.th + a.dPhi * B0.s + .16 * Math.sin(reloj * .7 + a.i), r = 15 + a.dR + 1.8 * Math.sin(reloj * .33 + B0.f), x = 1713 + Math.sin(th) * r, z = 78.5 + Math.cos(th) * r, y = B0.y + a.dY + .9 * Math.sin(reloj * .55 + a.dPhi * 2 + B0.f), w = B0.w * B0.s;
      dx = Math.cos(th) * w * r + (x - a.x) * .75; dz = -Math.sin(th) * w * r + (z - a.z) * .75; dy = clamp((y - a.y) * .8, -1.6, 2.7);
      if (a.tv > a.vuelve) { const s = buscaSitio(a, faltante() || 'piso'); a.plan = 'sitio'; a.tv = 1; if (s) { a.destino = s; a.sitio = s; if (s.clase !== 'piso') s.ave = a; } else a.vuelve = a.tv + 4; }
    } else {
      if (!a.destino) { a.plan = 'ronda'; a.vuelve = a.tv; bandada = bandada || nuevaBandada(a); return; }
      const [px, py, pz] = puerta(a), ex = px - a.x, ey = py - a.y, ez = pz - a.z, l = norma(ex, ez), v = clamp(l * .9, 4.2, 7.6);
      if (l < 3.2 && Math.abs(ey) < 2.6 || a.tv > 11) return empiezaPosada(a);
      dx = ex / (l || 1) * v; dz = ez / (l || 1) * v; dy = clamp(ey * 1.1, -2.4, 2.6);
      rapido = 8;
    }
    // rodea la estatua y las astas
    let sx = a.x - ESTATUA[0], sz = a.z - ESTATUA[1], sd = norma(sx, sz);
    if (sd < 7.4 && a.y < piso(ESTATUA[0] - 6, ESTATUA[1]) + 11.4) { const k = (7.4 - sd) * 2.6, vuelta = (a.vx * sz - a.vz * sx) > 0 ? 1 : -1; dx += (sx * k + sz * vuelta * 3) / (sd || 1); dz += (sz * k - sx * vuelta * 3) / (sd || 1); }
    for (const p of postes) if (a.y < p[2]) { const ex = a.x - p[0], ez = a.z - p[1], l = norma(ex, ez); if (l < 1.5) { dx += ex / (l || 1) * (1.5 - l) * 9; dz += ez / (l || 1) * (1.5 - l) * 9; } }
    dx += a.ex || 0; dy += a.ey || 0; dz += a.ez || 0;
    const h = norma(dx, dz);
    if (h > rapido) { dx *= rapido / h; dz *= rapido / h; }
    const ax = dx - a.vx, ay = dy - a.vy, az = dz - a.vz, l = norma(ax, ay, az), k = Math.min(1, (a.tv < .85 ? 8.5 : 10) * dt / (l || 1));
    a.vx += ax * k; a.vy += ay * k; a.vz += az * k;
    a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt;
    a.y = Math.max(a.y, piso(a.x, a.z) + .02);
    orienta(a, dt, a.vx, a.vy, a.vz);
    // aletea; de a ratos planea con las alas en V
    a.planea += dt;
    if (a.planea > 0 && (a.planea > a.dura || a.vy > .8)) { a.planea = -azar(1.2, 4); a.dura = azar(.5, 1.5); }
    const sube = clamp(a.vy / 2.6, 0, 1), arranca = 1 - suave(.3, 1.2, a.tv);
    aletea(a, dt, a.planea > 0 ? 0 : 1, lerp(lerp(6.3, 7.4, sube), 8.9, arranca), lerp(lerp(.66, .92, sube), 1.16, arranca), .12);
    const kk = 1 - Math.exp(-dt * 7);
    a.rec += (1 - a.rec) * kk; a.baja += (0 - a.baja) * kk; a.pecho *= 1 - kk; a.cola += (.02 - a.cola) * kk; a.abanico += ((.10 + .5 * arranca + Math.min(.3, Math.abs(a.lad) * .3)) - a.abanico) * kk;
  }
  // Rumbo, ladeo y cabeceo que pide la trayectoria. La cabeza se mantiene a nivel
  function orienta(a, dt, vx, vy, vz, alza = 0) {
    const h = norma(vx, vz), k = 1 - Math.exp(-dt * 9);
    let w = 0;
    if (h > .5) { const e = vira(Math.atan2(vx, vz) - a.g); w = clamp(e * 9, -5.5, 5.5); a.g = vira(a.g + w * dt); }
    const arranca = a.posa ? 0 : 1 - suave(.35, 1.3, a.tv), meta = -Math.atan2(vy, Math.max(h, 2.2)) * .62 - .50 * arranca - alza + .20; // en reposo el cuerpo ya va inclinado: .20 lo acuesta
    a.lad += (clamp(-Math.atan(h * w / 9.8) * .95, -.95, .95) - a.lad) * (1 - Math.exp(-dt * 7));
    a.cab += (meta - a.cab) * k;
    const c = lerp(.86, .34, clamp(alza, 0, 1)); // cuello estirado hacia adelante
    a.cue += (c - a.cue) * k;
    a.ch += (clamp(-a.cab - a.cue + .12, -1.3, .6) - a.ch) * k;
    a.gc += (clamp(w * .12, -.3, .3) - a.gc) * k;
    a.ade *= 1 - k;
    a.zan = 0;
  }
  // bate: 1 aletea, 0 planea. El golpe hacia abajo va con el ala extendida; al subir, la muñeca la recoge un poco
  function aletea(a, dt, bate, f, amplio, diedro) {
    a.bate += (bate - a.bate) * (1 - Math.exp(-dt * 8));
    a.fase = (a.fase + 6.2832 * f * dt * (.25 + .75 * a.bate)) % 6.2832;
    const b = a.bate, s = Math.sin(a.fase), c = Math.cos(a.fase), k = 1 - Math.exp(-dt * 22), ab = lerp(.93, 1 - .34 * Math.max(0, c) * Math.min(1, amplio), b);
    a.ab += (ab - a.ab) * k;
    a.golpe = lerp(.30, diedro + amplio * s, b);
    a.mano = lerp(.06, .62 * amplio * Math.sin(a.fase - 1.05), b);
    a.tuerce = lerp(.02, -.42 * amplio * c, b);
  }
  // Puerta de entrada: el punto desde donde empieza a posarse, del lado despejado
  function puerta(a) {
    const s = a.destino, alto = s.clase !== 'piso' && s.clase !== 'banca';
    let ux = a.x - s.x, uz = a.z - s.z, l = norma(ux, uz);
    const ox = s.x - ESTATUA[0], oz = s.z - ESTATUA[1], ol = norma(ox, oz) || 1;
    if (s.clase === 'estatua') { if (ol > .9) { ux = ox; uz = oz; l = ol; } } else if (ol < 22 && (ux * ox + uz * oz) / (l * ol || 1) < .1) { ux = ox; uz = oz; l = ol; } // no entra atravesando la estatua
    const D = alto ? 7.5 : 10.5;
    _q[0] = s.x + ux / (l || 1) * D; _q[1] = s.y + (alto ? .7 : 3.9); _q[2] = s.z + uz / (l || 1) * D;
    return _q;
  }
  function empiezaPosada(a) {
    const s = a.destino, h = norma(a.vx, a.vz) || 1, L = norma(s.x - a.x, s.y - a.y, s.z - a.z), v = clamp(norma(a.vx, a.vy, a.vz), 2.5, 7), T = clamp(2.15 * L / (v + .9), .9, 5), dx = s.x - a.x, dz = s.z - a.z, l = norma(dx, dz) || 1, sube = s.clase === 'piso' ? -.35 : .55;
    a.posa = { t: 0, T, p: [a.x, a.y, a.z], u: [a.vx / h * Math.min(h, 7), clamp(a.vy, -2, 2), a.vz / h * Math.min(h, 7)], w: [dx / l * .9, sube, dz / l * .9] };
  }
  function posandose(a, dt) {
    const Q = a.posa, s = a.destino, x0 = a.x, y0 = a.y, z0 = a.z;
    Q.t += dt;
    const u = Math.min(1, Q.t / Q.T), u2 = u * u, u3 = u2 * u, h0 = 2 * u3 - 3 * u2 + 1, h1 = u3 - 2 * u2 + u, h2 = 3 * u2 - 2 * u3, h3 = u3 - u2;
    const en = (i, b) => h0 * Q.p[i] + h1 * Q.T * Q.u[i] + h2 * b + h3 * Q.T * Q.w[i];
    a.x = en(0, s.x); a.y = en(1, s.y); a.z = en(2, s.z);
    if (u < .97) a.y = Math.max(a.y, piso(a.x, a.z) + .04 * (1 - u));
    const i = 1 / Math.max(dt, .004), falta = Q.T - Q.t, frena = suave(1.15, .35, falta);
    orienta(a, dt, (a.x - x0) * i, (a.y - y0) * i, (a.z - z0) * i, frena * .95);
    aletea(a, dt, falta > 1.25 ? 0 : 1, 7.4, .92, .32); // planea en V y al final frena aleteando
    const k = 1 - Math.exp(-dt * 9);
    a.abanico += (frena - a.abanico) * k; a.cola += (-.30 * frena - a.cola) * k; a.rec += ((falta > .75 ? 1 : -.34) - a.rec) * k; a.baja *= 1 - k;
    if (u < 1) return;
    a.posa = null;
    a.plan = null;
    a.x = s.x; a.y = s.y; a.z = s.z;
    if (s.clase === 'piso') { a.sitio = null; a.grupo = s.grupo; a.estado = PISO; a.rumbo = a.g; camina(a, a.x + Math.sin(a.g) * .25, a.z + Math.cos(a.g) * .25, ANDA, .5); } else { a.sitio = s; s.ave = a; a.estado = PERCHA; a.rumbo = Math.abs(vira(s.g - a.g)) < 1.3 ? s.g : a.g; a.acto = MIRA; a.t = azar(1, 3); }
    a.v = 0;
    a.destino = null;
  }
  const pliega = (a, dt) => { // ya posada: guarda las alas y recoge el abanico
    if (a.ab > .002 || a.rec) { const k = 1 - Math.exp(-dt * 11); a.ab = a.ab < .01 ? 0 : a.ab * (1 - k); a.golpe *= 1 - k * .6; a.mano *= 1 - k; a.tuerce *= 1 - k; a.rec = Math.abs(a.rec) < .01 ? 0 : a.rec * (1 - 1.6 * k); }
    a.lad *= Math.exp(-dt * 10);
  };

  // ================================================================ el conjunto
  function separa(dt) { // en el piso no se montan una encima de otra; en el aire guardan cerca de un metro
    const k = Math.min(1, dt * 7);
    for (let i = 0; i < activas; i++) {
      const a = aves[i];
      if (a.estado === VUELO) a.ex = a.ey = a.ez = 0;
    }
    for (let i = 0; i < activas; i++) {
      const a = aves[i], aire = a.estado === VUELO;
      if (a.estado === PERCHA) continue;
      for (let j = i + 1; j < activas; j++) {
        const b = aves[j];
        if (b.estado !== a.estado) continue;
        const dx = a.x - b.x, dz = a.z - b.z, R = aire ? 1.15 : .25;
        if (dx > R || dx < -R || dz > R || dz < -R) continue;
        const dy = aire ? a.y - b.y : 0, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || .01;
        if (d >= R) continue;
        const f = (R - d) / d;
        if (aire) { a.ex += dx * f * 4; a.ey += dy * f * 3; a.ez += dz * f * 4; b.ex -= dx * f * 4; b.ey -= dy * f * 3; b.ez -= dz * f * 4; continue; }
        const q = f * .5 * k;
        if (!tapado(a.x + dx * q, a.z + dz * q)) { a.x += dx * q; a.z += dz * q; }
        if (!tapado(b.x - dx * q, b.z - dz * q)) { b.x -= dx * q; b.z -= dz * q; }
      }
    }
  }
  // Quiénes están de pie en la plaza, para no caminarles por encima
  function miraGente() {
    gente.length = 0;
    const ve = est.peatones !== false && ciudad.gentio?.listo && ciudad.gentio.depura?.quietos();
    for (const q of ve || []) if (q.k && !q.fuera && margen(q.x, q.z) > 0) gente.push({ x: q.x, z: q.z, r: .34, h: q.h, sola: !q.par });
    if (est.juego && typeof MISIONES !== 'undefined') for (const m of MISIONES) if (margen(m.en[0], m.en[1]) > 0) gente.push({ x: m.en[0], z: m.en[1], r: .9 });
    for (const q of [...controlJuego.solidos, ...(ciudad.emboladores?.solidos || [])]) if (margen(q.x, q.z) > 0 && !gente.some(o => norma(o.x - q.x, o.z - q.z) < .3)) gente.push({ x: q.x, z: q.z, r: q.r + .1 });
    // el maíz queda frente a una de las personas; si no han llegado, frente a la estatua
    if (maiz.fijo > reloj) return;
    const lejos = (x, z) => !jugador || norma(x - jugador.x, z - jugador.z) > 12;
    if (maiz.en && gente.some(q => norma(q.x - maiz.en.x, q.z - maiz.en.z) < .2)) return;
    const l = gente.filter(q => q.h !== undefined && norma(q.x - 1697, q.z - 92) > 5).sort((p, q) => q.sola - p.sola || norma(p.x - 1706, p.z - 84) - norma(q.x - 1706, q.z - 84));
    for (const q of l.slice(0, 5)) {
      const d = q.sola ? 1.7 : 2.1, u = q.h + (q.sola ? 0 : 1.57), x = q.x + Math.sin(u) * d, z = q.z + Math.cos(u) * d;
      if (tapado(x, z) || margen(x, z) < 3 || !lejos(x, z) && maiz.puntos.length || conGente(x, z, .4)) continue;
      maiz.en = q;
      riega(x, z);
      return;
    }
  }
  function riega(x, z) { // unos puñados de maíz en el piso, y el primer grupo alrededor
    maiz.x = x; maiz.z = z; maiz.queda = 1;
    maiz.puntos = [0, 1, 2, 3].map(k => { const u = k * 2.1 + azar(0, 1), r = k ? azar(.35, .62) : 0, a = x + Math.sin(u) * r, b = z + Math.cos(u) * r, h = .3; return { x: a, z: b, y: piso(a, b), g: 0, pen: [(piso(a + h, b) - piso(a - h, b)) / (2 * h), (piso(a, b + h) - piso(a, b - h)) / (2 * h)] }; });
    for (const G of grupos) G.come = false;
    Object.assign(grupos[0], { x, z, r: 1.25, come: true });
  }
  function dirige(dt) {
    if (bandada) { // la bandada avanza sola; se acaba cuando ya no queda nadie en ronda
      bandada.t += dt;
      bandada.w = .50 + .04 * Math.sin(reloj * .4);
      bandada.th = vira(bandada.th + bandada.w * bandada.s * dt);
      let n = 0;
      for (let i = 0; i < activas; i++) if (aves[i].estado === VUELO && aves[i].plan === 'ronda' || aves[i].alza >= 0) n++;
      if (!n) bandada = null;
    }
    if ((revisa -= dt) < 0) {
      revisa = .5;
      miraGente();
      for (const G of grupos) if (!G.come && (G.t -= .5) < 0) { // cada grupo se va corriendo de a poco
        G.t = azar(16, 40);
        for (let k = 0; k < 8; k++) { const u = azar(0, 6.28), r = azar(1.5, 5), x = clamp(G.x + Math.sin(u) * r, G.x0 - 8, G.x0 + 8), z = clamp(G.z + Math.cos(u) * r, G.z0 - 8, G.z0 + 8); if (libre(x, z, 1.4) && margen(x, z) > 7 && norma(x - 1697, z - 92) > 5) { G.x = x; G.z = z; break; } }
      }
      if (maiz.queda < .06 && maiz.puntos.length && !(jugador && norma(jugador.x - maiz.x, jugador.z - maiz.z) < 9)) maiz.queda = 1;
    }
    if (!bandada && (proximo -= dt) < 0) { // de vez en cuando una se cambia de sitio
      const q = cuotas(), c = cuenta();
      let sobra = null, m = 2;
      for (const k in q) if (c[k] - q[k] > m) { m = c[k] - q[k]; sobra = k; }
      proximo = sobra ? azar(.25, 1.1) : azar(7, 17);
      const l = [];
      for (let i = 0; i < activas; i++) if (aves[i].estado !== VUELO && aves[i].alza < 0 && (!sobra || claseDe(aves[i]) === sobra)) l.push(aves[i]);
      if (l.length) { const a = uno(l), s = buscaSitio(a, sobra ? faltante() : ciudad.U.uNoche.value > .5 ? null : claseDe(a) === 'piso' ? uno(['estatua', 'arbol', 'piso']) : 'piso'); if (s) despega(a, 'sitio', s); }
    }
    if ((arrullo -= dt) < 0) {
      arrullo = azar(3, 9);
      let d = 1e9;
      for (let i = 0; i < activas; i++) { const a = aves[i]; if (a.estado !== VUELO) d = Math.min(d, norma(a.x - cam.position.x, a.y - cam.position.y, a.z - cam.position.z) * (a.acto === ARRULLA ? .6 : 1)); }
      if (d < 11 && est.bici && ciudad.U.uNoche.value < .6) sonido.arrullo?.(d);
    }
  }
  const suena = (fuerza, a) => sonido.aleteo?.(fuerza, norma(a.x - cam.position.x, a.z - cam.position.z));

  // ---- un paso de la simulación
  function vive(dt) {
    reloj += dt;
    dirige(dt);
    if (vuelta = !vuelta) separa(dt * 2);
    for (let i = 0; i < activas; i++) {
      const a = aves[i];
      if (a.estado === VUELO) vuela(a, dt);
      else {
        if (a.estado === PISO) enPiso(a, dt); else enPercha(a, dt);
        if (a.estado !== VUELO) pliega(a, dt);
      }
      if ((a.parpado -= dt) < 0) { a.ojo = a.ojo ? 0 : 1; a.parpado = a.ojo ? (ciudad.U.uNoche.value > .55 && a.acto === ECHADA ? azar(4, 12) : .11) : azar(1.5, 6); }
    }
  }

  // ---- se escriben las que se alcanzan a ver
  const V0 = { x: 0, y: 0, z: 0 };
  let cierre = 0, aparece = 0;                        // aparece: de 0 a 1 cuando ya están listas, para que no salgan de golpe
  function dibuja() {
    cam.updateMatrixWorld();
    const c = cam.position, m = cam.matrixWorld.elements, zoom = Math.tan(cam.fov * Math.PI / 360) / .577, baja = est.cal === 'baja', noche = ciudad.U.uNoche.value;
    const abre = Math.cos(Math.min(1.5, Math.atan(Math.tan(cam.fov * Math.PI / 360) * norma(1, innerWidth / innerHeight)) + .06)), alcance = baja ? 75 : 125, conSombra = !baja && noche < .6 && sol.intensity > .5 && sombra?.lista;
    const fuerza = .60 * clamp(sol.intensity / 2.6, 0, 1) * (1 - noche);
    let minimo = 1e9;
    for (let i = 0; i < activas; i++) {
      const a = aves[i], x = a.x - c.x, y = a.y + .1 - c.y, z = a.z - c.z, d = Math.sqrt(x * x + y * y + z * z);
      a.d = d * zoom > alcance || (d > 2.2 && x * -m[8] + y * -m[9] + z * -m[10] < d * abre) ? -1 : d * zoom;
      if (a.d >= 0 && a.d < minimo) minimo = a.d;
    }
    const L = !baja && minimo < 46 ? cerca : null; // o todas con la malla cercana o todas con la lejana: así son dos llamadas de dibujo como mucho
    for (let i = 0; i < activas; i++) {
      const a = aves[i];
      if (a.d < 0) continue;
      const lote = L || (a.d < 6 ? cerca : lejos), o = lote.pon(a, a.y), A = lote.b.array;
      if (o < 0) continue;
      A[o] = a.pinta; A[o + 1] = Math.min(.99, a.pecho) + a.ojo; A[o + 2] = a.baja; A[o + 3] = Math.max(suave(alcance - 16, alcance, a.d), 1 - aparece);
      if (a.d > 48) continue;
      const enAlto = a.estado === PERCHA && a.sitio.clase !== 'banca' && !a.sitio.base, py = a.estado === PERCHA ? a.y : piso(a.x, a.z), h = a.y - py;
      // contacto con el piso; de noche se alarga en sentido contrario a las luminarias
      if (a.d < (baja ? 12 : 34) && !enAlto && h < .3) {
        if (noche > .05 && norma(a.x - a.lx, a.z - a.lz) > .8) luzCerca(a);
        const echada = clamp(a.baja / .055, 0, 1);
        ciudad.manchas?.pon(a.x - Math.sin(a.g) * .012, py + .006, a.z - Math.cos(a.g) * .012, Math.sin(a.g), Math.cos(a.g), 0, 1, 1, 1, .036, .078, 0, (.40 + .30 * echada + .12 * noche) * (1 - h / .3) * (1 - suave(24, 34, a.d)) * aparece, a.fx || 0, a.fz || 0, 0);
      }
      if (conSombra && a.d < 30 && !enAlto) {
        const s = sombra.pon(a, a.y - a.baja), S = sombra.b.array;
        if (s < 0) continue;
        const q = .4, px = a.estado === PERCHA ? 0 : (piso(a.x + q, a.z) - piso(a.x - q, a.z)) / (2 * q), pz = a.estado === PERCHA ? 0 : (piso(a.x, a.z + q) - piso(a.x, a.z - q)) / (2 * q);
        S[s] = py; S[s + 1] = px; S[s + 2] = pz; S[s + 3] = fuerza * lerp(1, .38, suave(1, 11, h)) * (1 - suave(22, 30, a.d)) * aparece;
      }
    }
    if (maiz.queda > .02) for (const p of maiz.puntos) { // granos
      const d = norma(p.x - c.x, p.y - c.y, p.z - c.z) * zoom;
      if (d > 15 || !(L || d < 6)) continue;
      const o = cerca.pon(QUIETA, 0), A = cerca.b.array;
      if (o < 0) break;
      A[o - 20] = p.x; A[o - 19] = p.y; A[o - 18] = p.z; A[o - 4] = maiz.queda; A[o - 3] = p.pen[0]; A[o - 2] = p.pen[1]; A[o] = GRANO; A[o + 1] = A[o + 2] = A[o + 3] = 0;
    }
    uniformes().uPant.value.set(post.w, post.h);
    cerca.cierra();
    lejos.cierra();
    sombra?.cierra();
  }
  const QUIETA = nueva(-1);
  function luzCerca(a) {
    let sx = 0, sz = 0, w = .004;
    for (const p of postes) { const dx = a.x - p[0], dz = a.z - p[1], d = norma(dx, dz), u = 1 / (1 + (d * d / 40) ** 2); sx += dx / Math.max(d, 4) * u; sz += dz / Math.max(d, 4) * u; w += u; }
    a.fx = sx / w * .10; a.fz = sz / w * .10; a.lx = a.x; a.lz = a.z;
  }

  // ================================================================ lo que usan app.js y el guion del video
  function mueve(dt) {
    const c = cam.position, d = norma(c.x - CENTRO[0], c.y - ALTO[(NZ >> 1) * NX + (NX >> 1)], c.z - CENTRO[1]);
    if (d > 175 || est.palomas === false) { // nadie mira: ni se simulan ni se dibujan
      if (cierre < 2) { cierre++; for (const l of [cerca, lejos, sombra]) l?.cierra(false); }
      return;
    }
    if (activas !== Math.min(TOPE, CUANTAS[est.cal] || 84) || cierre > 1) reparte();
    cierre = 0;
    aparece = Math.min(1, aparece + dt / 1.2);
    const v = Math.abs(B.v || 0), g = B.g * rad;
    jugador = est.andar ? Object.assign(jugador || {}, { x: B.x, z: B.z, v, vx: Math.sin(g) * B.v, vz: Math.cos(g) * B.v, pie: est.andar === 'pie', r: est.andar === 'pie' ? 0 : B.medio?.[1] || .8 }) : null;
    if (yo.ritmo > 0) vive(Math.min(dt, .05) * yo.ritmo);
    dibuja();
  }
  yo.mueve = dt => {
    if (!yo.listo) return;
    try { mueve(dt); } catch (e) { // un error aquí no puede detener la imagen
      yo.listo = false;
      yo.falla = e;
      for (const l of [cerca, lejos, sombra]) l?.cierra(false);
      console.warn('Sin palomas:', e.message, e.stack);
    }
  };
  // Toda la plaza alza vuelo desde ese punto; la ola tarda según la distancia
  yo.asusta = (x = CENTRO[0], z = CENTRO[1], radio = 45) => {
    if (!yo.listo) return 0;
    let n = 0, dmin = 1e9, cual = null;
    for (let i = 0; i < activas; i++) {
      const a = aves[i], d = norma(a.x - x, a.z - z), bajo = a.estado === PISO || a.sitio?.clase === 'banca';
      if (a.estado === VUELO || d > radio || !bajo && Math.random() > .4) continue;
      a.susto = { x, z };
      a.alza = (bajo ? .02 : .5) + d * .05 + Math.random() * .3;
      n++;
      if (d < dmin) { dmin = d; cual = a; }
    }
    if (cual) suena(clamp(n / 30, .3, 1), cual);
    return n;
  };
  // Todas en su sitio, sin vuelos pendientes
  yo.posa = () => { if (yo.listo) { reparte(); for (let k = 0; k < 40; k++) vive(.05); } };
  // n palomas alrededor de un punto con maíz: las cercanas llegan caminando y las demás, volando. ya: aparecen puestas
  yo.reune = (x, z, n = 18, ya = false) => {
    if (!yo.listo) return 0;
    maiz.fijo = reloj + 240;
    maiz.en = null;
    riega(x, z);
    const G = grupos[0], l = aves.slice(0, activas).filter(a => a.estado !== VUELO).sort((a, b) => (a.estado - b.estado) * 40 + norma(a.x - x, a.z - z) - norma(b.x - x, b.z - z)).slice(0, n);
    G.r = Math.max(.9, Math.sqrt(n) * .27);
    for (const a of l) {
      const s = puesto(a, G, 1, 1.3);
      if (!s) continue;
      if (ya) { asienta(a, s); a.g = a.rumbo = Math.atan2(x - a.x, z - a.z) + azar(-1.2, 1.2); if (Math.random() < .7) { a.acto = PICA; a.picos = 2 + Math.random() * 5 | 0; } } else if (a.estado === PISO && norma(a.x - x, a.z - z) < 9) { a.grupo = G; camina(a, s.x, s.z, ANDA, azar(.5, .8)); a.t = 16; } else despega(a, 'sitio', s);
    }
    return l.length;
  };
  yo.congela = (si = true) => { yo.ritmo = si ? 0 : 1; };
  // Avanza la simulación a mano (segundos), en pasos de 1/60: para tomas cuadro a cuadro con ritmo = 0
  yo.avanza = s => { for (let q = s; q > 1e-4; q -= 1 / 60) vive(Math.min(q, 1 / 60)); };
  // Dónde está cada una, para apuntar la cámara: [{ i, x, y, z, g, clase, volando, acto }]
  yo.lista = () => aves.slice(0, activas).map(a => ({ i: a.i, x: a.x, y: a.y, z: a.z, g: a.g, clase: claseDe(a), volando: a.estado === VUELO, acto: a.acto, tipo: a.tipo }));
  // Lugares que otro módulo quiere sin palomas: [{ x, z, r }]
  yo.evita = l => { evita.length = 0; evita.push(...l); };
  Object.assign(yo, { depura: { aves, sitios, grupos, maiz, gente, piso, tapado, armaAve, creaMaterial, Lote, dibuja, vive, PLAZA, lotes: () => [cerca, lejos, sombra], cuotas, cuenta } });

  // ================================================================ arranque: después de la portada y en ratos libres
  async function arranca() {
    const t0 = tajada = performance.now(), marca = k => { yo.tiempos[k] = Math.round(performance.now() - t0); };
    const gC = armaAve(true).geometria();
    await respira();
    const gL = armaAve(false).geometria(), mat = creaMaterial();
    cerca = new Lote(gC, mat, TOPE + 6);
    lejos = new Lote(gL, mat, TOPE);
    if (!pocas) { sombra = new Lote(gC, creaMaterialSombra(), TOPE); sombra.m.renderOrder = 1; }
    marca('geometria');
    // los sombreadores se compilan en paralelo, sin detener la imagen
    const gl = ren.getContext(), ext = gl.getExtension('KHR_parallel_shader_compile'), programas = [cerca, sombra].map(async l => {
      if (!l) return;
      const q = l.m;
      await respira();
      esc3.traverse = f => f(q);                      // solo lo nuestro: el resto de la ciudad ya está compilado
      try { ren.compile(esc3, cam); } finally { delete esc3.traverse; }
      const suyos = [...(ren.properties.get(q.material).programs?.values() || [])];
      for (let i = 0; i < 1500 && ext && !suyos.every(p => gl.getProgramParameter(p.program, ext.COMPLETION_STATUS_KHR)); i++) await new Promise(r => setTimeout(r, 40));
      l.lista = true;
      marca(l === cerca ? 'sombreador' : 'sombra');
    });
    await leePlaza();
    marca('plaza');
    for (const [x, z, r] of SITIOS_GRUPO) grupos.push({ x, z, r, x0: x, z0: z, t: azar(8, 30), come: false });
    riega(grupos[0].x, grupos[0].z);
    reparte();
    for (let k = 0; k < 60; k++) { vive(.05); if (cansa()) await respira(); } // que no arranquen todas en la misma pose
    await programas[0];
    yo.listo = true;
    marca('listo');
  }
  const espera = () => {
    if (!window.pereira?.listo) return setTimeout(espera, 250);
    setTimeout(() => { yo.promesa = arranca().catch(e => { yo.falla = e; console.warn('Sin palomas:', e.message, e.stack); }); }, 200);
  };
  setTimeout(espera, 400);
  return yo;
})();
