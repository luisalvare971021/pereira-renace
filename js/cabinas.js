// Interior de los vehículos: asientos, tablero, timón y forro de la cabina, para verlos a través del vidrio.
// Aquí están las formas y el orden en que se pintan; personas.js las dibuja en el mismo lote de quien va tras el vidrio.
//
// Tras el vidrio no hay prueba de profundidad: gana lo primero que se pinta. Por eso cada interior es un árbol de cortes
// (planos que separan unas piezas de otras): recorrerlo desde el ojo da el orden exacto de adelante hacia atrás, con la gente en su sitio.
'use strict';
const cabinas = (() => {
  // materiales, en el cuarto dato de cada vértice (los de 0 a 9 son de las personas)
  const TELA = 10, PLASTICO = 11, FORRO = 12, CALLE = 13, LUZ = 14, BARRA = 15;
  const COMPACTO = 0, SEDAN = 1, CAMIONETA = 2, PLATON = 3, FURGON = 4, BUS = 5, ARTICULADO = 6, TAXI = 8, REMOLQUE = 9, VOLQUETA = 11;
  const carrocerias = {}, tipos = {};

  // ---- piezas: { m, P: puntos, N: normales, U: dibujo, I: triángulos }, todas convexas y con las caras hacia afuera
  const resta = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unidad = v => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  function pieza(m, P, U, I, suaves = true) {
    let volumen = 0;
    for (let i = 0; i < I.length; i += 3) volumen += punto(P[I[i]], cruz(P[I[i + 1]], P[I[i + 2]]));
    if (volumen < 0) for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]];
    if (!suaves) { const p = [], u = [], l = []; I.forEach((q, i) => { p.push(P[q]); u.push(U[q]); l.push(i); }); P = p; U = u; I = l; }
    const N = P.map(() => [0, 0, 0]);
    for (let i = 0; i < I.length; i += 3) {
      const n = cruz(resta(P[I[i + 1]], P[I[i]]), resta(P[I[i + 2]], P[I[i]]));
      for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) N[I[i + k]][c] += n[c];
    }
    return { m, P, N: N.map(unidad), U, I };
  }
  // hacia atrás: la parte de arriba se recuesta hacia -z
  const inclina = (p, [x, y, z], a) => { const c = Math.cos(a), s = Math.sin(a); return [x + p[0], y + p[1] * c + p[2] * s, z - p[1] * s + p[2] * c]; };
  // Bulto de esquinas redondeadas. medios: medio ancho, alto y fondo; e: 0 es una caja y 1, un huevo
  function bulto(m, centro, medios, { e = .34, gajos = 10, anillos = 5, atras = 0, forma } = {}) {
    const P = [], U = [], I = [], pot = v => Math.sign(v) * Math.abs(v) ** e;
    const pon = q => { const p = [q[0] * medios[0], q[1] * medios[1], q[2] * medios[2]]; forma?.(p, q); P.push(inclina(p, centro, atras)); U.push([(q[0] + 1) / 2, (q[1] + 1) / 2]); };
    pon([0, -1, 0]);
    for (let i = 1; i < anillos; i++) for (let j = 0; j < gajos; j++) {
      const t = (i / anillos - .5) * Math.PI, g = j / gajos * 2 * Math.PI, r = pot(Math.cos(t));
      pon([r * pot(Math.cos(g)), pot(Math.sin(t)), r * pot(Math.sin(g))]);
    }
    pon([0, 1, 0]);
    const n = P.length - 1, en = (i, j) => 1 + (i - 1) * gajos + j % gajos;
    for (let j = 0; j < gajos; j++) {
      I.push(0, en(1, j), en(1, j + 1), n, en(anillos - 1, j + 1), en(anillos - 1, j));
      for (let i = 1; i < anillos - 1; i++) I.push(en(i, j), en(i + 1, j), en(i + 1, j + 1), en(i, j), en(i + 1, j + 1), en(i, j + 1));
    }
    return pieza(m, P, U, I);
  }
  // Lámina gruesa de esquinas ochavadas: las sillas de bus
  function tabla(m, centro, [a, b, c], { r = .06, atras = 0 } = {}) {
    const borde = [[-a, -b], [a, -b], [a, b - r], [a - r * .3, b - r * .3], [a - r, b], [-a + r, b], [-a + r * .3, b - r * .3], [-a, b - r]], n = borde.length, P = [], U = [], I = [];
    const pon = (p, z) => { P.push(inclina([p[0], p[1], z], centro, atras)); U.push([(p[0] / a + 1) / 2, (p[1] / b + 1) / 2]); };
    for (const z of [c, -c, c, -c]) for (const p of borde) pon(p, z);
    for (let i = 1; i < n - 1; i++) I.push(0, i, i + 1, n, n + i + 1, n + i);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; I.push(2 * n + i, 3 * n + i, 3 * n + j, 2 * n + i, 3 * n + j, 2 * n + j); }
    return pieza(m, P, U, I);
  }
  function caja(m, centro, [a, b, c], atras = 0) {
    const P = [], U = [], I = [];
    for (const [x, y, z] of [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]) { P.push(inclina([x * a, y * b, z * c], centro, atras)); U.push([(x + 1) / 2, (y + 1) / 2]); }
    for (const [i, j, k, l] of [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 4, 7, 3]]) I.push(i, j, k, i, k, l);
    return pieza(m, P, U, I, false);
  }
  // barra recta entre dos puntos
  function barra(m, A, B, r, lados = 5) {
    const d = unidad(resta(B, A)), u = unidad(cruz(d, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), v = cruz(d, u), P = [], U = [], I = [];
    for (const E of [A, B]) for (let k = 0; k < lados; k++) { const a = k / lados * 6.28319, x = Math.cos(a) * r, y = Math.sin(a) * r; P.push([0, 1, 2].map(c => E[c] + u[c] * x + v[c] * y)); U.push([.5, .5]); }
    for (let k = 0; k < lados; k++) { const q = (k + 1) % lados; I.push(k, q, lados + q, k, lados + q, lados + k); }
    return pieza(m, P, U, I);
  }
  const junta = l => { // varias en una sola, si no se tapan entre sí o son del mismo color
    const q = { m: l[0].m, P: [], N: [], U: [], I: [] };
    for (const p of l) { const o = q.P.length; q.P.push(...p.P); q.N.push(...p.N); q.U.push(...p.U); for (const i of p.I) q.I.push(i + o); }
    return q;
  };
  function timon([x, y, z], r = .175, atras = .42) {
    const P = [], U = [], I = [], L = 18, K = 5;
    for (let i = 0; i < L; i++) for (let j = 0; j < K; j++) { const a = i / L * 6.28319, b = j / K * 6.28319, d = r + .015 * Math.cos(b); P.push(inclina([Math.cos(a) * d, Math.sin(a) * d, .015 * Math.sin(b)], [x, y, z], -atras)); U.push([.5, .5]); }
    for (let i = 0; i < L; i++) for (let j = 0; j < K; j++) { const w = (i + 1) % L * K, q = i * K, e = (j + 1) % K; I.push(q + j, w + j, w + e, q + j, w + e, q + e); }
    return junta([caja(PLASTICO, [x, y, z], [.055, .042, .02], -atras), caja(PLASTICO, [x, y, z], [r, .016, .008], -atras), pieza(PLASTICO, P, U, I)]);
  }

  // ---- árbol: corte(plano, delante, detrás) | [en este orden siempre] | pieza | sitio(quién, pieza que va si no hay nadie)
  // plano: [nx, ny, nz, d]; «delante» es el lado hacia el que apunta
  const corte = (plano, mas, menos) => ({ plano, mas, menos });
  const sitio = (i, si) => ({ sitio: i, si });
  const enX = x => [1, 0, 0, x], enY = y => [0, 1, 0, y], enZ = z => [0, 0, 1, z];
  const cara = (centro, atras, c) => { const n = [0, Math.sin(atras), Math.cos(atras)]; return [...n, punto(n, centro) + c]; };

  // Silla delantera para alguien con los ojos en E. La espalda de quien va sentado queda a 20 cm de sus ojos (poseSentada, en personas.js)
  const RECUESTA = .085;
  function butaca([x, y, z], a = .25, fino = 1) {            // fino: 2 para verla desde adentro, a medio metro
    const c = [x, y - .49, z - .236];
    const espaldar = bulto(TELA, c, [a, .37, .062], { atras: RECUESTA, gajos: 12 * fino, anillos: 7 * fino, forma(p, q) {
      p[0] *= 1 - .20 * Math.max(0, q[1]) ** 2;                       // hombros más angostos
      p[2] += q[2] > 0 ? .030 * Math.abs(q[0]) ** 3 - .012 : 0;       // orejas a los lados
    } });
    return {
      espaldar, frente: cara(c, RECUESTA, .055), revés: cara(c, RECUESTA, -.055), tapa: y - .125,
      cojin: bulto(TELA, [x, y - .905, z + .10], [a, .085, .28], { atras: -.10, gajos: 8 * fino, anillos: 4 * fino }),
      cabecera: [bulto(TELA, [x, y - .010, z - .236], [.125, .083, .046], { e: .48, gajos: 12 * fino, anillos: 5 * fino, atras: .05 }), junta([-.05, .05].map(d => barra(BARRA, [x + d, y - .13, z - .262], [x + d, y - .07, z - .246], .007, 4)))],
    };
  }
  // Fila de atrás: cojín corrido, espaldar y cabeceras. tapa: alto del espaldar
  function banca(z, y, a, tapa, cabeceras, recuesta = .20, fino = 1) {
    const bajo = y - .86, b = (tapa - bajo) / 2, c = [0, bajo + b, z - .27 - Math.sin(recuesta) * b * .5];
    return {
      frente: cara(c, recuesta, .055), revés: cara(c, recuesta, -.07), tapa: tapa - .012,
      espaldar: bulto(TELA, c, [a, b, .065], { atras: recuesta, e: .26, gajos: 12 * fino, anillos: 5 * fino }),
      cojin: bulto(TELA, [0, y - .895, z + .08], [a, .085, .29], { atras: -.08, e: .26, gajos: 8 * fino, anillos: 4 * fino }),
      cabeceras: cabeceras.map(x => bulto(TELA, [x, tapa + .060, c[2] - Math.sin(recuesta) * b - .012], [.115, .066, .042], { e: .5, gajos: 10 * fino, anillos: 5 * fino, atras: recuesta * .6 })),
    };
  }
  // reparte de izquierda a derecha lo que está a lo ancho: l = [[x, nodo], ...] de mayor a menor x
  const alAncho = l => l.length < 2 ? l[0][1] : corte(enX((l[0][0] + l[1][0]) / 2), l[0][1], alAncho(l.slice(1)));

  // ---- forro: lo que se ve al fondo. Es la carrocería por dentro, así que siempre va de último
  function forro(est, piso, { puertas = [], puntas } = {}) {
    const alto = est.map(q => q[4] - q[3] > .18), i0 = Math.max(0, alto.indexOf(true) - 1), i1 = Math.min(est.length - 1, alto.lastIndexOf(true) + 1), F = est.slice(i0, i1 + 1), G = .03;
    const perfil = ([z, w, , ys, yr, wr]) => { const t = Math.max(yr, ys + .03); return [[w * .93 - G, piso, z], [w * .93 - G, ys, z], [wr - G, Math.max(ys, t - .07 - G * .5), z], [wr * .75, t - G, z], [0, t - G * .6, z]]; };
    const R = F.map(perfil), medio = [0, (F[0][3] + piso) / 2 + .1, (F[0][0] + F[F.length - 1][0]) / 2], l = {}, esp = p => [-p[0], p[1], p[2]];
    // cada cara mira hacia el centro de la cabina
    const pon = (m, q, u) => {
      const g = l[m] || (l[m] = { m, P: [], N: [], U: [], I: [] });
      let n = cruz(resta(q[1], q[0]), resta(q[2], q[0]));
      if (Math.hypot(...n) < 1e-7) n = cruz(resta(q[2], q[0]), resta(q[3], q[0]));
      if (Math.hypot(...n) < 1e-7) return;
      if (punto(n, resta(medio, q[0])) < 0) { q = [...q].reverse(); u = [...u].reverse(); n = n.map(v => -v); }
      const o = g.P.length;
      for (let k = 0; k < 4; k++) { g.P.push(q[k]); g.N.push(unidad(n)); g.U.push(u[k]); }
      g.I.push(o, o + 1, o + 2, o, o + 2, o + 3);
    };
    const dos = (m, q, u) => { pon(m, q, u); pon(m, q.map(esp), u); };
    for (let i = 1; i < F.length; i++) {
      const A = R[i - 1], B = R[i], lat = F[i - 1][6], tec = F[i - 1][7], M = tec === 1 ? CALLE : tec === 2 ? PLASTICO : FORRO;
      dos(PLASTICO, [A[0], B[0], B[1], A[1]], [[.5, 0], [.5, 0], [.5, 1], [.5, 1]]);
      dos(lat === 1 ? CALLE : PLASTICO, [A[1], B[1], B[2], A[2]], [[.5, 0], [.5, 0], [.5, 1], [.5, 1]]);
      dos(M, [A[2], B[2], B[3], A[3]], [[.5, 0], [.5, 0], [.5, .2], [.5, .2]]);
      dos(M, [A[3], B[3], B[4], A[4]], [[.5, .2], [.5, .2], [.5, .5], [.5, .5]]);
      dos(PLASTICO, [A[0], B[0], [0, piso, B[0][2]], [0, piso, A[0][2]]], [[.5, 0], [.5, 0], [.5, 0], [.5, 0]]);
    }
    for (const q of [R[0], R[R.length - 1]]) {
      dos(PLASTICO, [q[0], q[1], [0, q[1][1], q[1][2]], [0, piso, q[0][2]]], [[.5, 0], [.5, 1], [.5, 1], [.5, 0]]);
      dos(puntas ? CALLE : PLASTICO, [[0, q[1][1], q[1][2]], q[1], q[2], [0, q[4][1], q[4][2]]], [[.5, 0], [.5, 0], [.5, 1], [.5, 1]]);
    }
    const w = R[0][0][0] - .02, paredes = Object.values(l);
    delete l[CALLE];
    for (const [z, a, y0, y1] of puertas) pon(CALLE, [[-w, y0, z - a], [-w, y0, z + a], [-w, y1, z + a], [-w, y1, z - a]], [[.5, .02], [.5, .02], [.5, .98], [.5, .98]]);
    // techo y vanos para saber hasta dónde entra el sol: [medio ancho, atrás, adelante, alto] del techo y [medio ancho, atrás, adelante, borde] de las ventanas
    const T = F.filter((q, i) => i < F.length - 1 && q[7] !== 1 && q[4] - q[3] > .18), Z = T.map(q => q[0]), k = F.indexOf(T[T.length - 1]);
    return { piezas: [...l[CALLE] ? [l[CALLE]] : [], ...paredes], sol: [T[0][5], Z[0], F[k + 1] && F[k][7] !== 1 ? F[k + 1][0] : Z[Z.length - 1], T[0][4], F[1][1] * .95, F[0][0], F[F.length - 1][0], F[1][3]] };
  }

  // ---- automóviles. E: ojos de quien maneja; filas: ojos de cada fila de atrás [z, alto del espaldar sobre la cintura, cabeceras]
  function automovil(est, E, piso, filas, a = .25) {
    const f = forro(est, piso), base = est.filter(q => q[7] === 1).pop(), k = est.indexOf(base), P = est[k + 1], cintura = est[k - 1][3], wd = P[1] * .93 - .07, y = P[3] + .02, zd = P[0] - .30; // P: donde nace el panorámico
    const I = butaca(E, a), D = butaca([-E[0], E[1], E[2]], a), gente = [{ x: E[0], y: E[1], z: E[2] }, { x: -E[0], y: E[1] - .765, z: E[2] - .075, cadera: 1 }];
    const tablero = [bulto(PLASTICO, [E[0], y + .010, zd - .02], [.18, .045, .13], { e: .5, gajos: 10, anillos: 5 }), bulto(PLASTICO, [0, y - .20, zd + .12], [wd, .20, .19], { e: .22, gajos: 12, anillos: 5 })];
    const espejo = caja(PLASTICO, [0, base[4] - .13, base[0] + .02], [.115, .032, .012], -.12);
    // de atrás hacia adelante: cada fila queda por detrás del espaldar de la que sigue
    let resto = [];
    for (const [z, sobre, cab] of [...filas].reverse()) {
      const B = banca(z, E[1] + .015, wd - .02, cintura + sobre, cab), n = gente.length, x = Math.min(.40, wd - .28);
      gente.push(...[x, -x].map(x => ({ x, y: E[1] - .755, z: z - .06, cadera: 1 })));
      resto = corte(B.frente, [corte(enX(0), sitio(n), sitio(n + 1)), B.cojin], corte(B.revés, corte(enY(B.tapa), alAncho(cab.map((x, i) => [x, B.cabeceras[i]])), B.espaldar), resto));
    }
    const espaldares = corte(enX(0), ...[I, D].map(q => corte(enY(q.tapa), q.cabecera, q.espaldar)));
    const consola = bulto(PLASTICO, [0, E[1] - .84, E[2] + .10], [E[0] - a - .015, .10, .34], { e: .3, gajos: 8, anillos: 4 });
    const adelante = [corte(enX(0), [sitio(0, timon([E[0], E[1] - .27, E[2] + .50])), I.cojin], [sitio(1), D.cojin]), consola];
    return { gente, sol: f.sol, arbol: [corte(enZ(Math.min(zd - .16, E[2] + .56)), corte(enY(y + .06), espejo, tablero), corte(I.frente, adelante, corte(I.revés, espaldares, resto))), f.piezas] };
  }

  // ---- buses. medio: medio largo; ojo de quien maneja (o nada, en el remolque)
  function autobus(est, medio, alto, E, puertas) {
    const piso = .94, w = est[1][1] * .93 - .05, y = piso + .44, a = .195, gente = [], cortes = [];
    const f = forro(est, piso, { puntas: true, puertas: puertas.map(z => [z, .44, piso + .06, 2.33]) });
    if (E) gente.push({ x: E[0], y: E[1], z: E[2] });
    const z0 = E ? E[2] - 1.55 : medio - .75, n = Math.floor((z0 + medio - .55) / .80) + 1;
    for (let i = 0; i < n; i++) {
      const z = z0 - i * .80, lados = [];                             // z: cadera de esta fila
      for (const s of [1, -1]) {
        if (s < 0 && puertas.some(p => Math.abs(p - z) < .62)) { lados.push([]); continue; }
        const x = [w - a - .01, w - a * 3 - .03], k = gente.length, c = [0, y + .27, z - .185];
        // una persona por pareja de sillas: junto a la ventana o al pasillo
        gente.push({ x: s * x[(i * 7 + (s > 0 ? 1 : 4)) % 5 > 2 ? 1 : 0], y: y + .075, z, cadera: 1 });
        lados.push({ s, k, cojin: caja(TELA, [s * (w - a * 2 - .02), y - .035, z + .06], [a * 2, .045, .22], -.06), espaldares: x.map(x => tabla(TELA, [s * x, c[1], c[2]], [a, .33, .028], { atras: .14, r: .07 })), c });
      }
      const c = [0, y + .27, z - .185], tubo = i % 2 ? null : [1, -1].map(s => lados[s > 0 ? 0 : 1].espaldares && barra(BARRA, [s * (w - a * 4 - .07), piso, z - .20], [s * (w - a * 4 - .07), 2.60, z - .20], .017)).map(q => q || []);
      cortes.push({
        frente: cara(c, .14, .026), revés: cara(c, .14, -.05),
        sentados: corte(enX(0), ...lados.map(l => l.cojin ? [sitio(l.k), l.cojin] : [])),
        espaldares: corte(enX(0), ...lados.map((l, j) => l.espaldares ? corte(enX(l.s * (w - a * 2 - .02)), ...(l.s > 0 ? [l.espaldares[0], [tubo ? corte(enX(w - a * 4 - .045), l.espaldares[1], tubo[j]) : l.espaldares[1]]] : [[tubo ? corte(enX(-(w - a * 4 - .045)), tubo[j], l.espaldares[1]) : l.espaldares[1]], l.espaldares[0]])) : [])),
      });
    }
    let arbol = [];
    for (const q of cortes.reverse()) arbol = corte(q.frente, q.sentados, corte(q.revés, q.espaldares, arbol));
    if (E) {
      const I = butaca(E, .24), tablero = bulto(PLASTICO, [0, 1.12, medio - .28], [w - .05, .20, .20], { e: .22, gajos: 12, anillos: 5 }), mampara = caja(PLASTICO, [E[0] + .02, 1.45, E[2] - .62], [.46, .50, .015]);
      arbol = corte(enZ(E[2] - .60), corte(enZ(medio - .50), tablero, corte(I.frente, [sitio(0, timon([E[0], E[1] - .27, E[2] + .50], .21)), I.cojin], corte(enY(I.tapa), I.cabecera, I.espaldar))), corte(enZ(E[2] - .64), mampara, arbol));
    }
    // pasamanos del techo y lámparas: siempre por encima de las cabezas
    const largo = [-medio + .5, medio - (E ? 1.5 : .3)], arriba = [corte(enX(0), ...[1, -1].map(s => barra(BARRA, [s * .36, 2.66, largo[0]], [s * .36, 2.66, largo[1]], .016))), junta([1, -1].map(s => caja(LUZ, [s * .52, alto - .14, (largo[0] + largo[1]) / 2], [.075, .012, (largo[1] - largo[0]) / 2])))];
    return { gente, bus: true, sol: f.sol, arbol: [corte(enY(2.62), arriba, arbol), f.piezas] };
  }

  // Ojos de quien maneja, en el marco de cada vehículo (en el articulado, el de su módulo de adelante)
  const OJO = { [COMPACTO]: [.34, 1.19, .02], [SEDAN]: [.36, 1.17, -.10], [CAMIONETA]: [.37, 1.36, .10], [PLATON]: [.38, 1.37, .42], [FURGON]: [.42, 1.50, .92], [BUS]: [.62, 1.98, 3.62], [ARTICULADO]: [.62, 1.98, 3.75], [TAXI]: [.34, 1.19, .02], [VOLQUETA]: [.52, 2.16, 2.02] };
  const RECETAS = {
    [COMPACTO]: e => automovil(e, OJO[COMPACTO], .26, [[-.80, .05, [.33, -.33]]], .235),
    [SEDAN]: e => automovil(e, OJO[SEDAN], .25, [[-.82, .035, [.37, 0, -.37]]]),
    [CAMIONETA]: e => automovil(e, OJO[CAMIONETA], .36, [[-.76, .10, [.40, 0, -.40]]]),
    [PLATON]: e => automovil(e, OJO[PLATON], .42, [[-.36, .09, [.40, -.40]]]),
    [FURGON]: e => automovil(e, OJO[FURGON], .42, [[.05, .12, [.42, 0, -.42]], [-.80, .12, [.42, 0, -.42]], [-1.62, .12, [.42, 0, -.42]]]),
    [BUS]: e => autobus(e, 4.7, 3, OJO[BUS], [3.65, -.705]),
    [ARTICULADO]: e => autobus(e, 4.9, 3.2, OJO[ARTICULADO], [3.85, -.735]),
    [REMOLQUE]: e => autobus(e, 3.7, 3.2, null, [2.65, -.555]),
    [VOLQUETA]: e => automovil(e, OJO[VOLQUETA], 1.14, []),
  };

  // La forma de cada carrocería se anota sola cuando se arma (Pieza, en movimiento.js): el forro sale de las mismas medidas
  {
    const arma = Pieza.prototype.carroceria, cierra = Pieza.prototype.geometria;
    Pieza.prototype.carroceria = function (est, ...o) { this.est = est; return arma.call(this, est, ...o); };
    Pieza.prototype.geometria = function (...o) { const g = cierra.apply(this, o); if (this.est) g.userData.est = this.est; return g; };
  }
  const estaciones = tipo => carrocerias[tipo] || ciudad.flotaCerca?.[tipo]?.im.geometry.userData.est;

  // Interior de un tipo: { gente, sol, arbol, piezas } con las piezas numeradas en una sola lista de vértices
  function tipo(k) {
    if (k === TAXI) k = COMPACTO;
    if (tipos[k] !== undefined) return tipos[k];
    const e = RECETAS[k] && estaciones(k);
    if (!e) return tipos[k] = null;
    const t = RECETAS[k](e), l = [], planos = new Map();             // muchos cortes comparten plano: cada uno se evalúa una vez
    (function busca(n) {
      if (Array.isArray(n)) return n.forEach(busca);
      if (n.plano) { planos.set(n.plano.join(), n.plano); busca(n.mas); busca(n.menos); } else if (n.sitio !== undefined) { if (n.si) busca(n.si); } else l.push(n);
    })(t.arbol);
    let n = 0;
    for (const p of l) { p.base = n; n += p.P.length; }
    const mayor = Math.max(...l.map(p => Math.max(...p.P.map(q => Math.max(Math.abs(q[0]), Math.abs(q[1]), Math.abs(q[2]))))));
    return tipos[k] = Object.assign(t, { k, planos: [...planos.values()], piezas: l, n, esc: Math.max(1, mayor / 1.99), triangulos: l.reduce((s, p) => s + p.I.length / 3, 0) });
  }
  // De qué lado de cada plano está el ojo (en el marco del vehículo): con la misma clave, el mismo orden. Son menos de 48 planos por tipo y el número es exacto
  function clave(t, x, y, z) {
    let c = t.k + 1;
    for (const p of t.planos) c = c * 2 + (p[0] * x + p[1] * y + p[2] * z >= p[3] ? 1 : 0);
    return c;
  }
  // Orden desde el ojo: deja en pasos las piezas y los sitios
  const pasos = [];
  function recorre(t, x, y, z) {
    pasos.length = 0;
    const va = n => {
      if (Array.isArray(n)) { for (const q of n) va(q); return; }
      const p = n.plano;
      if (!p) { pasos.push(n); return; }
      const mas = p[0] * x + p[1] * y + p[2] * z >= p[3];
      va(mas ? n.mas : n.menos);
      va(mas ? n.menos : n.mas);
    };
    va(t.arbol);
    return pasos;
  }

  // Los mismos asientos, como piezas de movimiento.js, para la cabina de primera persona (bici.js)
  function viste(p, tapiz, E, a = .25) {
    const Q = [-1, 1].map(s => butaca([E[0] * s, E[1], E[2]], a, 2)), pon = q => { for (let i = 0; i < q.I.length; i += 3) p.tri(q.P[q.I[i]], q.P[q.I[i + 1]], q.P[q.I[i + 2]], tapiz); };
    for (const q of [Q[0].cojin, Q[0].espaldar, ...Q[0].cabecera, Q[1].cojin, Q[1].espaldar]) pon(q); // la cabecera propia queda pegada a la nuca: no se ve y estorbaría a la cámara
  }
  const visteBanca = (p, tapiz, z, y, a, tapa, cabeceras) => { const B = banca(z, y, a, tapa, cabeceras, undefined, 2); for (const q of [B.cojin, B.espaldar, ...B.cabeceras]) for (let i = 0; i < q.I.length; i += 3) p.tri(q.P[q.I[i]], q.P[q.I[i + 1]], q.P[q.I[i + 2]], tapiz); };

  return { OJO, tipo, clave, recorre, olvida: k => tipos[k] = null, viste, visteBanca, anota: (k, est) => { carrocerias[k] = est; }, TIPOS: [COMPACTO, SEDAN, CAMIONETA, PLATON, FURGON, BUS, ARTICULADO, REMOLQUE, VOLQUETA], VOLQUETA, SEDAN, REMOLQUE, ARTICULADO, BUS, FILAS_V: 48, FILAS_I: 512 };
})();
