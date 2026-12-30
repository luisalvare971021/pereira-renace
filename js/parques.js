// Parque El Lago Uribe Uribe y monumentos menores: formas tomadas de fotos de referencia y medidas publicadas.
// Lo que no se conoce (jardines, faroles, bancas, medidas exactas de las piezas) es aproximado y así lo dice cada ficha.
'use strict';
{
  const GR = Math.PI / 180;

  // Acabado 30 de hitos.js: la semilla escoge la superficie
  const PIEDRA = 30, AGUA = 31, BRONCE = 29;
  const S = { cincel: 0, paseo: 1, pasarela: 2, muro: 3, seto: 4, prado: 5, laja: 6, roseta: 7, tierra: 8, ladrillo: 9, madera: 10, tallado: 11 };
  const piedra = (o, color, cual, rug = .85, luz = 0) => o.pintar(color, PIEDRA, rug, 0, luz, cual / 255);

  // ---------------------------------------------------------------- Parque El Lago
  // Marco local: x hacia el oriente (calle 24) por el eje de la pasarela; z hacia el sur (carrera 8). Metros desde el centro del estanque.
  const LAGO = {
    C: [1236, 23], RUMBO: 96,
    R: 23,          // orilla del agua
    PISO: .28,      // paseo sobre el relieve; la gente que conversa allí usa esa misma altura (personas.js)
    AGUA: .05,
    PASEO: 33.2,    // hasta aquí llega el paseo plano
    PLAYA: 38,      // medio ángulo de las playas de chorros, al norte y al sur
    ISLA: 5.9,
    // borde interior de los andenes de la manzana, en coordenadas del mundo
    MANZANA: [[1203, -21.8], [1229, -18.6], [1250, -13.8], [1276, -12.8], [1281, -8], [1274.6, 63], [1269, 67.6], [1241, 65.6], [1221, 63.6], [1195, 59.8], [1191, 55], [1198, -17]]
  };
  const giroLago = (LAGO.RUMBO - 90) * GR, cosL = Math.cos(giroLago), senL = Math.sin(giroLago);
  LAGO.mundo = (x, z) => [LAGO.C[0] + x * cosL - z * senL, LAGO.C[1] + x * senL + z * cosL];
  LAGO.local = (x, z) => {
    const dx = x - LAGO.C[0], dz = z - LAGO.C[1];
    return [dx * cosL + dz * senL, -dx * senL + dz * cosL];
  };
  const manzana = LAGO.MANZANA.map(p => LAGO.local(...p));
  // metros del centro al borde de la manzana en la dirección a (radianes)
  LAGO.borde = a => {
    const c = Math.cos(a), s = Math.sin(a);
    let r = 80;
    manzana.forEach((p, i) => {
      const q = manzana[(i + 1) % manzana.length], ex = q[0] - p[0], ez = q[1] - p[1], det = c * ez - s * ex;
      if (Math.abs(det) < 1e-6) return;
      const t = (p[0] * ez - p[1] * ex) / det, k = (p[0] * s - p[1] * c) / det;
      if (t > 0 && k >= -1e-6 && k <= 1 + 1e-6) r = Math.min(r, t);
    });
    return r;
  };
  // qué hay en la franja exterior según el rumbo: plazoletas en el eje, caminos hacia las esquinas y prados en lo demás
  const CAMINOS = [[0, 14, 'ladrillo'], [0, 31, 'plazoleta'], [180, 34, 'plazoleta'], [57, 4.2, 'plazoleta'], [123, 4.2, 'plazoleta'], [237, 4.2, 'plazoleta'], [303, 4.2, 'plazoleta']];
  const separa = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);
  LAGO.zona = grados => CAMINOS.find(c => separa(grados, c[0]) < c[1])?.[2] || 'prado';
  // altura sobre el relieve de la franja exterior; los prados se abomban un poco
  LAGO.alto = (r, a, suelo, y0) => {
    const fin = LAGO.borde(a), t = clamp((r - LAGO.PASEO) / (fin - LAGO.PASEO), 0, 1), [x, z] = LAGO.mundo(Math.cos(a) * fin, Math.sin(a) * fin);
    return LAGO.PISO + (suelo(x, z) + .37 - y0 - LAGO.PISO) * t * t * (3 - 2 * t);
  };
  LAGO.comba = (r, a) => {
    const t = clamp((r - LAGO.PASEO) / (LAGO.borde(a) - LAGO.PASEO), 0, 1);
    return .07 + .30 * Math.pow(Math.sin(Math.PI * t), 1.4);
  };

  const P = (r, a, y) => [Math.cos(a) * r, y, Math.sin(a) * r];

  // malla sobre coordenadas polares: as ángulos (radianes), rs(a) radios de adentro hacia afuera, alto(r, a)
  function malla(o, as, rs, alto) {
    let antes = null;
    for (const a of as) {
      const fila = rs(a).map(r => {
        const e = .15, q = Math.max(r, .6), y = alto(r, a), dr = (alto(r + e, a) - alto(Math.max(0, r - e), a)) / (r < e ? r + e : 2 * e), da = (alto(r, a + e / q) - alto(r, a - e / q)) / (2 * e);
        const c = Math.cos(a), s = Math.sin(a), nx = -dr * c + da * s, nz = -dr * s - da * c, l = Math.hypot(nx, 1, nz);
        return o.vert([c * r, y, s * r], [nx / l, 1 / l, nz / l], c * r, s * r);
      });
      if (antes) for (let i = 1; i < fila.length; i++) {
        o.tri(antes[i - 1], antes[i], fila[i]);
        o.tri(antes[i - 1], fila[i], fila[i - 1]);
      }
      antes = fila;
    }
  }
  const pasos = (a0, a1, grados) => {
    const n = Math.max(1, Math.ceil((a1 - a0) / grados));
    return Array.from({ length: n + 1 }, (_, i) => (a0 + (a1 - a0) * i / n) * GR);
  };
  // perfil [[radio, altura], ...] que gira entre dos ángulos en grados
  function arco(o, perfil, a0, a1, grados = 3, tapas = false) {
    const as = pasos(a0, a1, grados);
    o.torno(0, 0, 0, perfil, as.length - 1, true, a0, a1 - a0);
    if (tapas) for (const [a, s] of [[as[0], -1], [as[as.length - 1], 1]]) {
      const n = [-Math.sin(a) * s, 0, Math.cos(a) * s], k = perfil.map(p => o.vert(P(p[0], a, p[1]), n, p[0], p[1]));
      const T = THREE.ShapeUtils.triangulateShape(perfil.map(p => new THREE.Vector2(p[0], p[1])), []);
      for (const t of T) o.tri(k[t[0]], k[t[1]], k[t[2]]);
    }
    return o;
  }

  // palmas y matas en maceta de concreto
  function maceta(o, x, y, z, r, h) {
    piedra(o, 0xb7b1a4, S.muro, .88).torno(x, y, z, [[r * .78, 0], [r, h * .82], [r * 1.08, h * .84], [r * 1.08, h], [r * .88, h], [r * .86, h - .12]], 18);
    piedra(o, 0x4a3a2a, S.tierra).torno(x, y + h - .12, z, [[r * .87, 0], [0, .05]], 14);
  }

  // luminaria de parque: poste oscuro, brazo curvo y plato
  function farolParque(o, x, y, z, hacia, alto = 6.2) {
    const c = Math.cos(hacia), s = Math.sin(hacia), q = (d, h) => [x + c * d, y + h, z + s * d];
    o.pintar(0x23262a, 0, .45, .55).torno(x, y, z, [[.17, 0], [.17, .04], [.10, .10], [.085, .9], [.06, 1.0]], 10);
    o.tubo(q(0, .95), q(0, alto), .058, .042, 8);
    const brazo = [[0, alto], [.10, alto + .32], [.38, alto + .52], [.78, alto + .50]];
    for (let i = 1; i < brazo.length; i++) o.tubo(q(...brazo[i - 1]), q(...brazo[i]), .038, .034, 6);
    const L = q(.86, alto + .36);
    o.torno(L[0], L[1], L[2], [[.31, 0], [.33, .03], [.20, .12], [.05, .17], [0, .17]], 16);
    o.pintar(0xffe2b8, 9, .4, 0, .75).torno(L[0], L[1] - .012, L[2], [[0, 0], [.27, .004]], 14);
  }

  function banca(o, x, y, z, giro, largo = 2) {
    o.con(x, y, z, giro, () => {
      piedra(o, 0xa9a498, S.muro, .88);
      for (const s of [-1, 1]) o.caja(s * (largo / 2 - .22), 0, 0, .14, .40, .42);
      piedra(o, 0x7a4f33, S.madera, .7);
      for (let i = 0; i < 4; i++) o.caja(0, .40, -.18 + i * .12, largo, .045, .10, false);
    });
  }

  function baranda(o, puntos, alto = 1) {
    o.pintar(0x8d9294, 0, .35, .8);
    for (let i = 1; i < puntos.length; i++) {
      const a = puntos[i - 1], b = puntos[i], L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(L / 1.5));
      for (const h of [.35, .65, alto]) o.tubo([a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], h === alto ? .028 : .016, undefined, 6);
      for (let k = i > 1 ? 1 : 0; k <= n; k++) {
        const t = k / n, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
        o.tubo(p, [p[0], p[1] + alto, p[2]], .024, undefined, 6);
      }
    }
  }

  function sombrilla(o, x, y, z, giro) {
    o.con(x, y, z, giro, () => {
      o.pintar(0x8d9294, 0, .4, .7).tubo([0, 0, 0], [0, 2.5, 0], .025, undefined, 6).torno(0, 0, 0, [[.28, 0], [.28, .05], [.05, .09]], 12);
      o.pintar(0xa52a21, 0, .8).torno(0, 2.05, 0, [[1.35, -.16], [1.36, 0], [.7, .32], [0, .52]], 8, false, 22.5);
      o.torno(0, 2.03, 0, [[0, .50], [.7, .30], [1.34, -.01]], 8, false, 22.5);
      o.pintar(0xd8d4c8, 0, .5).torno(0, .70, 0, [[.42, 0], [.42, .03], [0, .03]], 14);
      for (let i = 0; i < 3; i++) o.con(0, 0, 0, i * 120 + 30, () => o.pintar(0xa5342a, 0, .6).caja(.82, .42, 0, .40, .035, .40, false).caja(1.01, .45, 0, .03, .38, .40, false).pintar(0x5a5d5f, 0, .4, .7).tubo([.66, 0, .15], [.66, .42, .15], .012).tubo([.66, 0, -.15], [.66, .42, -.15], .012).tubo([.98, 0, .15], [.98, .42, .15], .012).tubo([.98, 0, -.15], [.98, .42, -.15], .012));
    });
  }

  // Pabellón de un piso junto a la calle 25: cubierta plana, franja de vidrio y persianas de madera (sin marcas)
  function pabellon(o, y) {
    const Q = [[1206.4, 27], [1197.8, 26], [1199.6, 11.4], [1208, 12.4]].map(p => LAGO.local(...p));
    const cx = Q.reduce((s, p) => s + p[0], 0) / 4, cz = Q.reduce((s, p) => s + p[1], 0) / 4;
    o.con(cx, y, cz, 0, () => {
      const a = 8.6, f = 14.7, h = 4.15, x1 = a / 2, z1 = f / 2;
      piedra(o, 0xa7a297, S.muro, .88).caja(0, -.6, 0, a + .8, .72, f + .8);
      const p0 = .12;
      o.pintar(0xc9c6bc, 0, .85, 0, .12).caja(0, p0, 0, a - .3, h - p0, f - .3);
      // frente al estanque (x+): vidrio arriba, madera a los lados, puerta al centro
      o.pintar(0xaebcc0, 4, .12, .3, .75, .9).cara([[x1, 2.05, -z1 + 2.6], [x1, 2.05, z1], [x1, h - .1, z1], [x1, h - .1, -z1 + 2.6]], [[0, 2.1], [12, 2.1], [12, 4.1], [0, 4.1]], [1, 0, 0]);
      o.pintar(0x2c3438, 4, .12, .4, .8, .1).cara([[x1 + .01, p0, -1.9], [x1 + .01, p0, 2.6], [x1 + .01, 2.05, 2.6], [x1 + .01, 2.05, -1.9]], [[0, 0], [4.5, 0], [4.5, 2], [0, 2]], [1, 0, 0]);
      piedra(o, 0x6e4630, S.madera, .75);
      const tablas = (z0, za, y0, ya) => { for (let yy = y0; yy < ya - .08; yy += .17) o.caja(x1 + .07, yy, (z0 + za) / 2, .05, .115, za - z0, false); };
      tablas(-z1, -z1 + 2.6, p0 + .05, h - .15);
      tablas(-z1 + 2.6, -1.95, p0 + .05, 2.05);
      tablas(2.65, z1, p0 + .05, 2.05);
      for (const s of [-1, 1]) for (let yy = p0 + .05; yy < h - .2; yy += .17) o.caja(1.2, yy, s * (z1 + .02), a - 2.4, .115, .05, false); // costados
      o.pintar(0x3a3e40, 0, .5, .6);
      for (const z of [-z1, -z1 + 2.6, -1.95, 2.65, z1]) o.caja(x1 + .03, p0, z, .09, h - p0, .09);
      o.pintar(0x54585a, 0, .4, .6).caja(-x1 + .1, p0, 0, .08, 2.3, 1.3);
      // cubierta volada
      o.pintar(0xe9e8e3, 0, .7, 0, .16).caja(.35, h, 0, a + 1.7, .24, f + 1.2, false);
      piedra(o, 0xb9b6ad, S.cincel).caja(.35, h + .24, 0, a + 1.3, .02, f + .8);
      o.pintar(0xd4d6d4, 2, .5, .4).caja(-1.5, h + .26, -3.2, 1.6, .7, 1.1).caja(-1.4, h + .26, 2.4, 1.2, .6, .9);
      o.pintar(0xffe6c0, 9, .4, 0, .35).caja(x1 + .55, h - .03, 0, .12, .03, f - 1, false);
    });
  }

  function lago(o, suelo) {
    const { C, R, PISO: T, PASEO, PLAYA, ISLA } = LAGO;
    const Y = LAGO.base(suelo);
    o.lugar(C[0], Y, C[1], LAGO.RUMBO);
    const cada = 2.5;

    // ---- agua: el sombreador pinta el fondo de colores, la profundidad y las ondas
    o.pintar(0x5e7466, AGUA, .06);
    malla(o, pasos(0, 360, 5), () => [ISLA - .4, 12, 18, R + .1], () => LAGO.AGUA);

    // ---- paseo y plazoletas
    piedra(o, 0xbab3a4, S.paseo);
    malla(o, pasos(0, 360, cada), () => [24, PASEO], () => T);
    const tramos = [];
    for (let g = 0; g < 360; g += cada) {
      const z = LAGO.zona(g + cada / 2), u = tramos[tramos.length - 1];
      if (u && u[2] === z) u[1] = g + cada;
      else tramos.push([g, g + cada, z]);
    }
    const lejos = (r, a) => LAGO.alto(r, a, suelo, Y);
    for (const [a0, a1, z] of tramos) {
      const as = pasos(a0, a1, cada), radios = a => { const b = LAGO.borde(a); return [0, .12, .28, .5, .72, 1].map(t => PASEO + (b - PASEO) * t); };
      if (z === 'prado') {
        piedra(o, 0x4a522c, S.prado, .99);
        malla(o, as, radios, (r, a) => lejos(r, a) + LAGO.comba(r, a));
        // sardinel del prado: por el paseo y por los costados
        piedra(o, 0xb0ab9f, S.muro, .88);
        arco(o, [[PASEO - .02, T - .05], [PASEO - .02, T + .13], [PASEO + .14, T + .13], [PASEO + .14, T + .02]], a0, a1, cada);
        for (const a of [as[0], as[as.length - 1]]) {
          const b = LAGO.borde(a) + .6;
          let p = null;
          for (let i = 0; i <= 5; i++) {
            const r = PASEO + (b - PASEO) * i / 5, q = P(r, a, lejos(r, a) + .05);
            if (p) o.viga(p, q, .15, .17);
            p = q;
          }
        }
      } else {
        piedra(o, z === 'ladrillo' ? 0x9d6250 : 0xc3b89c, z === 'ladrillo' ? S.ladrillo : S.paseo);
        malla(o, as, a => [PASEO, (PASEO + LAGO.borde(a)) / 2, LAGO.borde(a) + .5], lejos);
      }
    }

    // ---- orilla: muro bajo, seto podado y bancas de piedra frente a las playas
    const setos = [[6, 90 - PLAYA], [90 + PLAYA, 174], [186, 270 - PLAYA], [270 + PLAYA, 354]];
    for (const [a0, a1] of setos) {
      piedra(o, 0xb5afa2, S.muro, .88);
      arco(o, [[R, 0], [R, T + .15], [R + .24, T + .15], [R + .24, T]], a0 - .7, a1 + .7, 2.5, true);
      arco(o, [[R + .92, T], [R + .92, T + .13], [R + 1.08, T + .13], [R + 1.08, T - .05]], a0 - .7, a1 + .7, 2.5, true);
      piedra(o, 0x8f9a2c, S.seto, .95);
      arco(o, [[R + .20, T], [R + .18, T + .42], [R + .25, T + .56], [R + .44, T + .62], [R + .74, T + .62], [R + .92, T + .55], [R + .97, T + .40], [R + .95, T]], a0, a1, 2.5, true);
    }
    const playas = [90, 270], dentro = f => R - .15 - 4.3 * Math.pow(Math.max(0, Math.cos(f / PLAYA * Math.PI / 2)), .85);
    for (const c of playas) {
      const f0 = c - PLAYA, f1 = c + PLAYA, as = pasos(f0, f1, 2.5), y = T - .11;
      piedra(o, 0xc6b893, S.paseo);
      malla(o, as, a => { const r = dentro(a / GR - c); return [r, (r + R) / 2, R + .1]; }, () => y);
      piedra(o, 0xc9bf9f, S.muro, .85);
      for (let i = 1; i < as.length; i++) {
        const a = as[i - 1], b = as[i], ra = dentro(a / GR - c), rb = dentro(b / GR - c);
        o.cara([P(ra, a, 0), P(rb, b, 0), P(rb, b, y + .04), P(ra, a, y + .04)], [[a * 20, 0], [b * 20, 0], [b * 20, .2], [a * 20, .2]], [-Math.cos(a), 0, -Math.sin(a)]);
        o.cara([P(ra, a, y + .04), P(rb, b, y + .04), P(rb + .22, b, y + .04), P(ra + .22, a, y + .04)], 0, [0, 1, 0]);
      }
      for (let i = 0; i < 6; i++) { // discos blancos de los chorros
        const a = (c - 23 + i * 9.2) * GR, r = dentro(a / GR - c) + (R - dentro(a / GR - c)) * (i % 2 ? .62 : .42);
        o.pintar(0xdedbd0, 0, .7).torno(...P(r, a, y), [[.46, 0], [.45, .025], [.12, .035]], 20);
        o.pintar(0x4d5152, 0, .4, .7).torno(...P(r, a, y + .03), [[.12, 0], [.12, .012], [0, .012]], 10);
      }
      piedra(o, 0xaaa498, S.muro, .86);
      arco(o, [[R + .05, 0], [R + .05, T + .43], [R + .12, T + .47], [R + .62, T + .47], [R + .68, T + .43], [R + .68, T - .05]], f0 + .7, f1 - .7, 2.5, true);
      piedra(o, 0xb0a999, S.paseo);
      malla(o, as, () => [R + .6, 24.05], () => T);
      for (const f of [f0, f1]) baranda(o, [P(R + .9, f * GR, T), P(R + .35, (f + (f === f0 ? 2 : -2)) * GR, T)]);
    }

    // ---- surtidores apagados y tubería a ras de agua
    const oct = r => Array.from({ length: 8 }, (_, i) => [Math.cos((22.5 + i * 45) * GR) * r, Math.sin((22.5 + i * 45) * GR) * r]);
    const libre = (x, z) => Math.abs(z) > 3 && Math.hypot(x, z) < dentro(Math.max(-PLAYA, Math.min(PLAYA, (Math.atan2(Math.abs(z), x) / GR) - 90))) - .6;
    const surtidor = (x, z) => {
      if (!libre(x, z)) return;
      piedra(o, 0x6f6c62, S.cincel, .5).torno(x, 0, z, [[.255, 0], [.255, .15]], 14);
      piedra(o, 0xaaa594, S.cincel, .9).torno(x, .15, z, [[.255, 0], [.255, .16], [.21, .17], [.215, .19], [.235, .20], [.235, .27], [.225, .285], [.07, .285]], 14);
      o.pintar(0x3f4344, 0, .4, .7).torno(x, .425, z, [[.07, 0], [.05, .05], [0, .05]], 8);
    };
    const tubo = (a, b) => {
      piedra(o, 0xd6d5cc, S.muro, .55); // de noche recibe la luz de los faroles, como el fondo
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / 2);
      let u = null;
      for (let i = 0; i <= n; i++) { // se interrumpe donde hay playa, isla o pasarela
        const t = i / n, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], ok = libre(...p) && Math.hypot(...p) > ISLA + .5;
        if (ok && !u) u = p;
        if (u && (!ok || i === n)) {
          const f = ok ? p : [a[0] + (b[0] - a[0]) * (i - 1) / n, a[1] + (b[1] - a[1]) * (i - 1) / n];
          if (Math.hypot(f[0] - u[0], f[1] - u[1]) > .5) o.tubo([u[0], .045, u[1]], [f[0], .045, f[1]], .042, undefined, 5);
          u = null;
        }
      }
    };
    const M = oct(R * .68), G = oct(R * .93);
    M.forEach((p, i) => {
      const q = M[(i + 1) % 8], g = G[i], h = G[(i + 1) % 8];
      for (let k = 0; k < 4; k++) surtidor(p[0] + (q[0] - p[0]) * k / 4, p[1] + (q[1] - p[1]) * k / 4);
      for (let k = 0; k < 3; k++) surtidor(g[0] * .97 + (h[0] - g[0]) * (k + .5) / 3, g[1] * .97 + (h[1] - g[1]) * (k + .5) / 3);
      const e = (x, k) => [x[0] * k, x[1] * k];
      tubo(e(p, 1.06), e(q, 1.06));
      if (i % 2) tubo(e(p, 1.06), e(g, .98));
      tubo(e(p, .62), e(q, .62));
      if (!(i % 2)) tubo(e(p, .62), e(p, 1.06));
    });
    for (const s of [-1, 1]) for (const t of [-1, 1]) tubo([s * 7, t * 3.25], [s * (R - .4), t * 3.55]);

    // ---- pasarelas de losa entre muros que crecen hacia la isla
    const X0 = ISLA - .1, X1 = 24.3, medio = x => 1.0 + .62 * (x - X0) / (X1 - X0), altoMuro = x => .30 + .62 * Math.pow(1 - (x - X0) / (X1 - X0), 1.15);
    for (const s of [-1, 1]) {
      const xs = Array.from({ length: 13 }, (_, i) => X0 + (X1 - X0) * i / 12);
      piedra(o, 0xb7b0a2, S.pasarela);
      for (let i = 1; i < xs.length; i++) {
        const a = xs[i - 1], b = xs[i];
        o.cara([[s * a, T, -medio(a)], [s * b, T, -medio(b)], [s * b, T, medio(b)], [s * a, T, medio(a)]], 0, [0, 1, 0]);
      }
      piedra(o, 0xaca698, S.muro, .86);
      for (const t of [-1, 1]) {
        o.trama(xs.map(x => {
          const m = medio(x), h = T + altoMuro(x);
          return [[s * x, -.02, t * m], [s * x, h - .05, t * m], [s * x, h, t * (m + .05)], [s * x, h, t * (m + .52)], [s * x, h - .05, t * (m + .57)], [s * x, -.02, t * (m + .57)]];
        }), true);
      }
    }

    // ---- isla: anillo de muro con dos pasos y plataforma central
    const paso = 12.4;
    piedra(o, 0xb7b0a2, S.roseta);
    malla(o, pasos(0, 360, 7.5), () => [0, 3.55, ISLA], () => T);
    for (const c of [90, 270]) {
      piedra(o, 0xbfb8a6, S.muro, .86);
      arco(o, [[5.38, T - .02], [5.38, T + .80], [5.43, T + .85], [ISLA - .05, T + .85], [ISLA, T + .80], [ISLA, -.02]], c - 90 + paso, c + 90 - paso, 5, true);
    }
    piedra(o, 0xc2bba9, S.muro, .84).torno(0, 0, 0, [[3.6, T], [3.6, T + .40]], 48);
    piedra(o, 0xc2bba9, S.roseta).torno(0, 0, 0, [[3.6, T + .40], [3.55, T + .43]], 48);
    malla(o, pasos(0, 360, 7.5), () => [0, 3.55], () => T + .43);
    for (const s of [-1, 1]) placa(o, s * 3.62, T + .10, 0, s > 0 ? 0 : 180, .42, .24);

    // ---- pérgolas en arco, al norte y al sur
    const r0 = 29.5, r1 = 32.5, media = 56;
    for (const c of playas) {
      const nPares = 14, da = media * 2 / nPares;
      piedra(o, 0xc4c0b4, S.muro, .88);
      for (let i = 0; i <= nPares; i++) for (const r of [r0, r1]) {
        const a = c - media + i * da;
        o.con(...P(r, a * GR, T), a, () => {
          o.caja(0, 0, 0, .42, .10, .42).caja(0, .10, 0, .26, 2.52, .26);
        });
      }
      o.pintar(0xd9d6cb, 0, .82, 0, .04);
      const vigas = pasos(c - media - 1.4, c + media + 1.4, da / 2);
      for (let i = 1; i < vigas.length; i++) for (const r of [r0, r1]) o.viga(P(r, vigas[i - 1], T + 2.76), P(r, vigas[i], T + 2.76), .15, .28);
      const n = 62;
      for (let i = 0; i <= n; i++) {
        const a = (c - media - 1 + (media * 2 + 2) * i / n) * GR;
        o.viga(P(r0 - .65, a, T + 2.98), P(r1 + .65, a, T + 2.98), .075, .16);
      }
      for (let i = 1; i < nPares; i += 2) {
        const a = c - media + (i + .5) * da;
        banca(o, ...P(r1 - .55, a * GR, T), a + 90, 2.1);
      }
    }

    // ---- faroles, macetas, plazoleta del busto y pabellón
    for (const l of LAGO.faroles) farolParque(o, l[0], T, l[1], Math.atan2(-l[1], -l[0]));
    for (const [x, z] of LAGO.macetas) maceta(o, x, T, z, .78, .74);
    for (const s of [-1, 1]) {
      const r = 36.4, a = s * 19 * GR, y = lejos(r, a);
      piedra(o, 0xb5afa2, S.muro, .88).torno(...P(r, a, y - .1), [[1.75, 0], [1.75, .52], [1.70, .56], [1.42, .56], [1.42, .42]], 28);
      piedra(o, 0x4a3a2a, S.tierra).torno(...P(r, a, y + .32), [[1.44, 0], [0, .16]], 20);
    }
    const yb = lejos(35.4, 0);
    piedra(o, 0xb9b3a6, S.cincel, .85, .12);
    o.torno(35.4, yb - .1, 0, [[1.22, 0], [1.22, .26], [.86, .27], [.86, .42]], 4, false, 45);
    o.torno(35.4, yb + .32, 0, [[.62, 0], [.47, 1.72], [.56, 1.76], [.60, 1.90], [.60, 1.98], [0, 1.98]], 4, false, 45);
    placa(o, 35.4 - .40, yb + 1.05, 0, 180, .46, .34);
    escultura(o, 'uribe', 35.4, yb + 2.33, 0, 180, { color: 0x2a2825, rug: .34, metal: .45, luz: .16 });
    for (const [a, r] of [[-26, 35.5], [26, 35.5], [153, 35], [207, 35]]) banca(o, ...P(r, a * GR, lejos(r, a * GR)), a + 90, 2.2);
    pabellon(o, lejos(33.2, Math.PI));
    for (const [x, z, g] of [[-30.4, -13.6, 10], [-33.6, -14.6, 60], [-31.8, -17.6, 35]]) sombrilla(o, x, lejos(Math.hypot(x, z), Math.atan2(z, x)), z, g);

    // ---- cierre invisible del agua: se camina por las pasarelas, la isla y las playas, no por el estanque
    const F = [], cierra = pts => { for (let i = 1; i < pts.length; i++) F.push([pts[i - 1], pts[i]]); };
    const curva = (a0, a1, r) => pasos(a0, a1, 5).map(a => { const q = typeof r === 'number' ? r : r(a / GR); return [Math.cos(a) * q, Math.sin(a) * q]; });
    for (const s of [-1, 1]) for (const t of [-1, 1]) cierra([[s * 24.1, t * 2.4], [s * 24.1, t * medio(24.1)], [s * X0, t * medio(X0)]]);
    for (const [a0, a1] of setos) cierra(curva(a0 - .3, a1, 24.02));
    for (const c of playas) {
      const q = curva(c - PLAYA, c + PLAYA, a => dentro(a - c) + .12);
      cierra([curva(c - PLAYA, c - PLAYA, 24.02)[0], ...q, curva(c + PLAYA, c + PLAYA, 24.02)[0]]);
      cierra(curva(c - 90 + paso - 2, c + 90 - paso + 2, 5.36));
    }
    const V = [], I = [];
    for (const [a, b] of F) {
      const k = V.length / 3, A = o.mundo(...a), B2 = o.mundo(...b);
      V.push(A[0], Y + T, A[1], B2[0], Y + T, B2[1], B2[0], Y + T + 1, B2[1], A[0], Y + T + 1, A[1]);
      I.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(V), 3));
    g.setIndex(new THREE.BufferAttribute(Uint16Array.from(I), 1));
    ciudad.capas.vias.push(new THREE.Mesh(g)); // no se dibuja: solo la consulta quien camina (andar.js)
  }
  // luminarias del paseo y macetas con palma, en el marco local
  LAGO.faroles = [17, 47, 77, 103, 133, 163, 197, 227, 257, 283, 313, 343].map(g => [Math.cos(g * GR) * 26.4, Math.sin(g * GR) * 26.4]);
  LAGO.macetas = [[25.7, 3.35], [25.7, -3.35], [-25.7, 3.35], [-25.7, -3.35]];

  // placa de bronce sin texto legible: renglones apenas insinuados. mira: grados de x hacia z
  function placa(o, x, y, z, mira, w, h) {
    o.con(x, y, z, mira - 90, () => {
      o.pintar(0x4a3f30, BRONCE, .42, .6, .2).caja(0, 0, 0, w, h, .03);
      o.pintar(0x7d6a48, BRONCE, .35, .6, .2);
      for (let i = 0; i < 4; i++) o.caja(0, h * (.78 - i * .19), .017, w * (i % 2 ? .62 : .78), h * .055, .006);
    });
  }

  // ---------------------------------------------------------------- jardines y esculturas
  // Sitios con pasto o flores de verdad cerca de la cámara (pasto.js): centro, radio, si un punto está dentro y su altura
  const PRADOS = [];

  // altura del relieve en el marco del lugar
  const relieveDe = (o, suelo) => {
    const y0 = o.marco.y;
    return (x, z) => suelo(...o.mundo(x, z)) - y0;
  };
  // disco o anillo que sigue el relieve; sube(r) le da la comba
  function rueda(o, alto, r0, r1, sube, n = 40, m = 4) {
    const rs = Array.from({ length: m + 1 }, (_, i) => r0 + (r1 - r0) * i / m);
    malla(o, pasos(0, 360, 360 / n), () => rs, (r, a) => alto(Math.cos(a) * r, Math.sin(a) * r) + sube(r));
  }
  // borde por una línea de puntos [x, z] del marco local, a «sobre» metros del relieve
  function sardinel(o, alto, puntos, ancho = .15, sobre = .16, cierra = true) {
    const n = puntos.length, secs = [];
    let area = 0;
    puntos.forEach((p, i) => { const q = puntos[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; });
    for (let i = 0; i < (cierra ? n + 1 : n); i++) {
      const p = puntos[i % n], a = puntos[cierra ? (i - 1 + n) % n : Math.max(0, i - 1)], b = puntos[cierra ? (i + 1) % n : Math.min(n - 1, i + 1)];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l * Math.sign(area), nz = -(b[0] - a[0]) / l * Math.sign(area), y = alto(...p);
      secs.push([[p[0], y - .4, p[1]], [p[0], y + sobre, p[1]], [p[0] + nx * ancho, y + sobre, p[1] + nz * ancho], [p[0] + nx * ancho, y - .4, p[1] + nz * ancho]]);
    }
    piedra(o, 0xb3aea2, S.muro, .88);
    o.trama(secs, !cierra);
  }
  const aro = (r, n = 40, cx = 0, cz = 0) => Array.from({ length: n }, (_, i) => [cx + Math.cos(i / n * 2 * Math.PI) * r, cz + Math.sin(i / n * 2 * Math.PI) * r]);
  // superficie de cuatro esquinas que sigue el relieve
  function pano(o, alto, Q, nu, nv, sube) {
    const p = (u, v) => { const x = (Q[0][0] * (1 - u) + Q[1][0] * u) * (1 - v) + (Q[3][0] * (1 - u) + Q[2][0] * u) * v, z = (Q[0][1] * (1 - u) + Q[1][1] * u) * (1 - v) + (Q[3][1] * (1 - u) + Q[2][1] * u) * v; return [x, alto(x, z) + sube, z]; };
    const base = o.n;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const c = p(i / nu, j / nv), h = .4, nx = -(alto(c[0] + h, c[2]) - alto(c[0] - h, c[2])) / (2 * h), nz = -(alto(c[0], c[2] + h) - alto(c[0], c[2] - h)) / (2 * h), l = Math.hypot(nx, 1, nz);
      o.vert(c, [nx / l, 1 / l, nz / l], c[0], c[2]);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const k = base + j * (nu + 1) + i;
      o.tri(k, k + 1, k + nu + 2);
      o.tri(k, k + nu + 2, k + nu + 1);
    }
  }
  // sitio con matas o flores de cerca: tipo 'prado' o 'flores'; sube(r) es la altura sobre el relieve
  function siembraPrado(o, suelo, cx, cz, r0, r1, sube, tipo = 'prado', fuera = () => false) {
    const [x, z] = o.mundo(cx, cz), m = { ...o.marco };
    PRADOS.push({
      x, z, r: r1, tipo,
      alto: (a, b) => {
        const d = Math.hypot(a - x, b - z);
        if (d < r0 || d > r1) return null;
        const p = a - m.x, q = b - m.z;
        return fuera(p * m.c + q * m.s, -p * m.s + q * m.c) ? null : suelo(a, b) + sube(d);
      }
    });
  }

  // escultura horneada: bronce, o cemento con «cemento»; e: escala
  function escultura(o, nombre, x, y, z, giro, { e = 1, color = 0x4a4238, rug = .40, metal = .72, luz = .22, cemento = false } = {}) {
    const m = Esculturas.malla(nombre);
    if (cemento) piedra(o, color, S.tallado, rug, luz);
    else o.pintar(color, BRONCE, rug, metal, luz);
    o.con(x, y, z, giro, () => {
      const k = o.n;
      for (let i = 0; i < m.O.length; i++) {
        const j = i * 3;
        o.vert([m.P[j] * e, m.P[j + 1] * e, m.P[j + 2] * e], [m.N[j], m.N[j + 1], m.N[j + 2]], m.P[j + 1] * e, m.O[i]);
      }
      for (let i = 0; i < m.I.length; i += 3) o.tri(k + m.I[i], k + m.I[i + 1], k + m.I[i + 2]);
    });
  }

  // ruido suave para los relieves a cincel
  const azarP = (i, j) => rnd(i * 12.9898 + j * 78.233 + 3.1);
  const ruido = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    return (azarP(i, j) * (1 - a) + azarP(i + 1, j) * a) * (1 - b) + (azarP(i, j + 1) * (1 - a) + azarP(i + 1, j + 1) * a) * b;
  };
  // relieve modernista: pliegues curvos que suben, cortados por golpes de cincel
  const tallado = (u, v, s) => {
    const w = ruido(u * 2.1 + s, v * 2.6) * 2.4, pliegue = Math.abs(Math.sin((u * 1.4 + Math.sin(v * 2.1 + s) * .55 + w * .28) * 4.2)), corte = Math.abs(Math.sin((v * 1.7 - u * .8 + w * .3) * 3.6 + s));
    return .095 * Math.pow(pliegue, .6) + .040 * Math.pow(corte, 1.6) + .035 * ruido(u * 9 + s, v * 9);
  };

  // reflector de piso que alumbra hacia arriba
  function reflector(o, x, y, z, hacia) {
    o.con(x, y, z, hacia, () => {
      o.pintar(0x2b2e31, 0, .5, .5).caja(0, 0, 0, .10, .10, .10).trama([[[-.10, .08, -.15], [-.10, .08, .15], [-.16, .24, .15], [-.16, .24, -.15]], [[.06, .12, -.15], [.06, .12, .15], [.00, .30, .15], [.00, .30, -.15]]], true);
      o.pintar(0xfff0d0, 9, .4, 0, .55).cara([[.066, .13, -.13], [.066, .13, .13], [.010, .29, .13], [.010, .29, -.13]], 0, [1, .4, 0]);
    });
  }
  // faroles de los jardines pequeños: además del poste, dejan su luz en el piso (vias.js)
  const LUCES = [[2249.4, 730, 17], [2431.2, 2197.8, 15], [-2746, 200.5, 20], [3222.2, 766.6, 15], [2220.9, 2854.4, 13], [-4713.8, 963.3, 24]];

  // jardineras de la explanada de los Fundadores: centro en el mundo y radio
  const JARDINERAS = [[2246.6, 736, 1.15], [2254, 727.3, 1.25], [2264, 731.5, 1.7]];
  const altoJardinera = ([x, z, r], suelo) => Math.max(...aro(r, 8, x, z).map(p => suelo(...p))) - .02; // la tapa queda a nivel aunque el piso se incline

  // ---------------------------------------------------------------- Monumento a los Fundadores
  function fundadores(o, suelo) {
    const [X, Z] = [2249.4, 732];
    let y0 = -1e9;
    for (let i = 0; i < 9; i++) y0 = Math.max(y0, suelo(X + (i % 3 - 1) * .9, Z + (Math.floor(i / 3) - 1) * .9));
    o.lugar(X, y0 + .06, Z, 276); // se lee desde la avenida: la mano extendida apunta al occidente
    const alto = relieveDe(o, suelo), L = p => { const m = o.marco, a = p[0] - m.x, b = p[1] - m.z; return [a * m.c + b * m.s, -a * m.s + b * m.c]; };
    // explanada de laja irregular con sardinel
    const Q = [[2247.4, 721.6], [2273.4, 728.4], [2272.2, 744.4], [2243.6, 743.2]].map(L);
    piedra(o, 0x77736a, S.laja, .92);
    pano(o, alto, Q, 18, 14, .07);
    const borde = [];
    Q.forEach((p, i) => { const q = Q[(i + 1) % 4]; for (let k = 0; k < 10; k++) borde.push([p[0] + (q[0] - p[0]) * k / 10, p[1] + (q[1] - p[1]) * k / 10]); });
    sardinel(o, alto, borde, .16, .13);
    // pedestal
    const gris = [0x9c9789, S.cincel, .92, .20];
    piedra(o, ...gris).trama([[-.7, .66], [1.24, .61]].map(([y, a]) => [[-a, y, -a * .92], [a, y, -a * .92], [a, y, a * .92], [-a, y, a * .92]]), true);
    // bloque y alas: caras de adelante y de atrás lisas; los costados llevan el relieve
    const w = [.62, .56, .42], perfil = [ // mitad derecha: [x, y, medio fondo]
      [[0, 1.22], [1.46, 1.22], [1.93, 2.55], [1.80, 3.86], [1.66, 3.92], [1.04, 2.05], [0, 2.05]]];
    const fondo = y => y < 2.05 ? w[0] : w[0] + (w[2] - w[0]) * (y - 2.05) / 1.87;
    for (const s of [-1, 1]) {
      piedra(o, ...gris);
      for (const f of [-1, 1]) for (const k of [[0, 1, 5, 6], [1, 2, 5], [2, 3, 5], [3, 4, 5]]) o.cara(k.map(i => { const [x, y] = perfil[0][i]; return [x * s, y, fondo(y) * f]; }), 0, [0, 0, f]);
      const lados = [[0, 1], [3, 4], [4, 5], [5, 6]];
      for (const [a, b] of lados) {
        const p = perfil[0][a], q = perfil[0][b], n = [(q[1] - p[1]) * s, -(q[0] - p[0]), 0];
        o.cara([[p[0] * s, p[1], -fondo(p[1])], [q[0] * s, q[1], -fondo(q[1])], [q[0] * s, q[1], fondo(q[1])], [p[0] * s, p[1], fondo(p[1])]], 0, n);
      }
      // costado tallado: dos tramos que se quiebran a media altura
      const curva = v => { const y = 1.22 + v * 2.64; return y < 2.55 ? [1.46 + (y - 1.22) / 1.33 * .47, y] : [1.93 - (y - 2.55) / 1.31 * .13, y]; };
      o.manto((u, v) => {
        const [x, y] = curva(v), d = fondo(y), k = Math.min(1, Math.min(u, 1 - u) * 9) * Math.min(1, Math.min(v, 1 - v) * 14);
        return [(x + tallado(u * 1.2, v * 2.6, s * 2.3 + 5) * k) * s, y, (u * 2 - 1) * d];
      }, 22, 44, 1.2, 2.6);
    }
    placa(o, 0, 1.33, .635, 90, .44, .60);
    // columna facetada que se afina
    const col = [[2.0, .27], [4.92, .195]].map(([y, r]) => Array.from({ length: 10 }, (_, i) => { const a = (i + .5) / 10 * 2 * Math.PI; return [Math.cos(a) * r, y, Math.sin(a) * r * .86]; }));
    piedra(o, 0xa39e92, S.cincel, .88, .22).trama(col, true);
    escultura(o, 'fundadores', .06, 4.80, -.06, 0, { color: 0x5a4d3c, rug: .40, metal: .62, luz: .26 });
    // jardineras a los lados, bancas y reflectores
    for (const c of JARDINERAS) {
      const [x, z] = L(c), r = c[2], y = altoJardinera(c, suelo) - y0 - .06;
      piedra(o, 0xb3aea2, S.muro, .88).torno(x, y, z, [[r, .30], [r, .42], [r + .17, .42], [r + .17, -1.2]], 26);
      piedra(o, 0x4a3a2a, S.tierra).torno(x, y + .24, z, [[r + .02, 0], [0, .10]], 24);
      PRADOS.push({ x: c[0], z: c[1], r: r - .1, tipo: 'flores', alto: (a, b) => { const d = Math.hypot(a - c[0], b - c[1]); return d < r - .1 ? y0 + .06 + y + .25 + .1 * (1 - d / r) : null; } });
    }
    for (const [x, z, g] of [[-7.8, 2.6, 96], [-7.8, 7.4, 96], [-17.6, 6.5, 90]]) banca(o, x, alto(x, z) + .07, z, g, 2.1);
    for (const [x, z, g] of [[1.9, 2.5, -120], [-1.9, 2.5, -60], [0, -2.4, 90]]) reflector(o, x, alto(x, z) + .08, z, g);
  }

  // ---------------------------------------------------------------- Prometeo de la UTP
  function prometeo(o, suelo) {
    const [X, Z] = [2431.2, 2197.8], y0 = suelo(X, Z);
    o.lugar(X, y0, Z, 60);
    const alto = relieveDe(o, suelo), R = 2.15, comba = r => .20 + .10 * (1 - r / R);
    piedra(o, 0x4a522c, S.prado, .99);
    rueda(o, alto, .02, R, comba, 32, 4);
    sardinel(o, alto, aro(R - .04, 32), .16, .26);
    siembraPrado(o, suelo, 0, 0, .95, R - .08, comba, 'flores');
    // columna de cemento tallada por sus cuatro caras
    piedra(o, 0xa09b8f, S.cincel, .93, .22);
    for (let c = 0; c < 4; c++) o.con(0, 0, 0, c * 90, () => o.manto((u, v) => {
      const k = Math.min(1, Math.min(u, 1 - u) * 8) * Math.min(1, Math.min(v, 1 - v) * 16), a = .38 - .03 * v;
      return [a + tallado(u * .8 + c * 2, v * 3.2, c * 1.7) * .62 * k, v * 3.36 - .1, (u * 2 - 1) * a];
    }, 12, 44, .8, 3.3));
    piedra(o, 0xa09b8f, S.cincel, .93, .22).caja(0, -.5, 0, 1.08, .92, 1.08).trama([[3.24, .35], [3.40, .24]].map(([y, a]) => [[-a, y, -a], [a, y, -a], [a, y, a], [-a, y, a]]), true);
    escultura(o, 'prometeo', 0, 3.32, 0, 0, { color: 0x5e4f3b, rug: .42, metal: .62, luz: .26 });
    placa(o, .55, .06, 0, 0, .46, .30);
    for (const g of [35, 155, 275]) reflector(o, Math.cos(g * GR) * 1.75, alto(Math.cos(g * GR) * 1.75, Math.sin(g * GR) * 1.75) + .20, Math.sin(g * GR) * 1.75, g + 180);
  }

  // ---------------------------------------------------------------- El Viajero: silueta de lámina, 12 m de alto y 10 m de ancho
  function viajero(o, suelo) {
    const [X, Z] = [-2746, 200.5], y0 = suelo(X, Z);
    o.lugar(X, y0, Z, 72);
    const alto = relieveDe(o, suelo), R = 7.6, comba = r => .10 + .34 * Math.pow(Math.cos(Math.min(1, r / R) * Math.PI / 2), .8);
    piedra(o, 0x4a522c, S.prado, .99);
    rueda(o, alto, .02, R, comba, 48, 6);
    sardinel(o, alto, aro(R, 48), .17, .17);
    siembraPrado(o, suelo, 0, 0, 0, R - .1, comba, 'prado', (x, z) => Math.abs(z) < 1.9 && Math.abs(x) < 6);
    for (const z of [-1.55, 1.55]) siembraPrado(o, suelo, 0, 0, 0, 5.4, comba, 'flores', (x, y) => Math.abs(y - z) > .36 || Math.abs(x) > 4.9);
    piedra(o, 0x4a3a2a, S.tierra);
    pano(o, (x, z) => alto(x, z) + comba(Math.hypot(x, z)), [[-5, -2], [5, -2], [5, 2], [-5, 2]], 10, 5, .025);
    const H = .55;
    piedra(o, 0xa7a297, S.muro, .9, .10).trama([[-.8, 4.75, 1.05], [H - .1, 4.60, .95], [H, 4.52, .88]].map(([y, a, b]) => [[-a, y, -b], [a, y, -b], [a, y, b], [-a, y, b]]), true);
    // contorno suave por puntos; g: medio espesor, z: hacia dónde se corre la lámina
    const suave = (q, n = 5) => q.flatMap((b, i) => {
      if (b[2]) return [[b[0], b[1]]]; // esquina viva
      const N = q.length, a = q[(i - 1 + N) % N], c = q[(i + 1) % N], d = q[(i + 2) % N];
      return Array.from({ length: c[2] ? n - 1 : n }, (_, k) => { const t = k / n, t2 = t * t, t3 = t2 * t; return [0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)); });
    });
    const lamina = (color, q, g = .4, { rug = .42, metal = .25, z = 0, n = 5, luz = .36 } = {}) => {
      q = suave(q, n);
      let s = 0;
      q.forEach((a, i) => { const b = q[(i + 1) % q.length]; s += a[0] * b[1] - b[0] * a[1]; });
      s = Math.sign(s);
      const V = q.map(p => new THREE.Vector2(...p)), T = THREE.ShapeUtils.triangulateShape(V, []);
      o.pintar(color, 0, rug, metal, luz);
      for (const f of [-1, 1]) {
        const k = q.map(p => o.vert([p[0], p[1] + H, z + g * f], [0, 0, f], p[0], p[1]));
        for (const t of T) o.tri(k[t[0]], k[t[1]], k[t[2]]);
      }
      q.forEach((a, i) => { const b = q[(i + 1) % q.length]; o.cara([[a[0], a[1] + H, z - g], [b[0], b[1] + H, z - g], [b[0], b[1] + H, z + g], [a[0], a[1] + H, z + g]], 0, [(b[1] - a[1]) * s, -(b[0] - a[0]) * s, 0]); });
    };
    const N = 0x1c1d1f, G = 0x2b2d31, B = 0xe9e8e3, PIEL = 0xc99b78;
    // de atrás hacia adelante
    lamina(G, [[-.9, 5.6], [-.3, 5.1], [-1.0, 3.9], [-2.2, 2.75], [-3.35, 1.72, 1], [-3.95, 2.42, 1], [-2.95, 3.35], [-2.05, 4.55], [-1.75, 5.5]], .30);                 // pierna de atrás
    lamina(B, [[-3.30, 1.78, 1], [-3.95, 2.52, 1], [-4.70, 2.05], [-5.05, 1.25], [-4.85, .85], [-4.45, 1.05], [-4.05, 1.55]], .34);                                           // zapato de atrás
    lamina(G, [[-1.15, 9.0], [-1.0, 8.2], [-2.0, 7.25], [-2.85, 6.55], [-3.05, 5.75, 1], [-3.70, 5.75, 1], [-3.62, 6.75], [-2.75, 7.95], [-1.85, 8.95]], .30);              // brazo de atrás
    lamina(PIEL, [[-3.05, 5.80, 1], [-3.70, 5.80, 1], [-3.74, 5.45], [-3.55, 5.20], [-3.18, 5.22], [-3.02, 5.48]], .26);
    lamina(0x6b4632, [[-4.85, 5.10], [-2.45, 5.22], [-2.30, 5.05], [-2.40, 3.55], [-2.58, 3.40], [-4.80, 3.28], [-4.98, 3.46], [-5.0, 4.95]], .46, { rug: .5, metal: .1, n: 3 }); // maletín
    lamina(0x4c2f20, [[-4.98, 4.42, 1], [-2.35, 4.52, 1], [-2.36, 4.36, 1], [-4.98, 4.26, 1]], .48, { n: 1 });
    lamina(0xb79a4a, [[-3.86, 4.62, 1], [-3.50, 4.64, 1], [-3.50, 4.16, 1], [-3.86, 4.14, 1]], .50, { rug: .35, metal: .8, n: 1 });
    lamina(0x3a2519, [[-3.98, 5.12, 1], [-3.84, 5.13, 1], [-3.80, 5.38], [-3.40, 5.42], [-3.30, 5.16, 1], [-3.16, 5.17, 1], [-3.24, 5.52], [-3.60, 5.62], [-3.92, 5.46]], .16, { n: 3 });
    lamina(N, [[-.35, 5.7], [.4, 5.2], [1.35, 5.6], [2.25, 4.4], [2.85, 3.0], [3.02, 1.0, 1], [2.18, .92, 1], [1.95, 2.45], [1.15, 3.7], [.1, 4.7]], .42);                 // pierna de adelante
    lamina(B, [[2.12, .98, 1], [3.06, 1.05, 1], [3.55, .72], [4.25, .50], [4.42, .22], [4.30, 0, 1], [2.10, 0, 1]], .46);
    lamina(0x2a2523, [[2.08, .10, 1], [4.42, .10, 1], [4.40, 0, 1], [2.08, 0, 1]], .48, { n: 1 });
    // saco con el faldón al viento
    lamina(N, [[-1.35, 9.0], [-.45, 9.42], [.75, 9.42], [1.55, 9.02], [1.85, 8.1], [1.72, 6.9], [1.95, 5.55], [1.55, 5.05], [.55, 5.0], [-.35, 4.75], [-1.45, 4.35], [-2.55, 4.72], [-1.85, 5.5], [-1.45, 6.5], [-1.60, 7.8]], .40);
    lamina(B, [[-.28, 9.46, 1], [.98, 9.46, 1], [.86, 8.6], [.56, 7.15, 1], [.18, 8.3]], .43);                                                                               // camisa
    lamina(0x34363b, [[-.62, 9.36, 1], [-.22, 9.50, 1], [.22, 8.2], [.55, 6.95, 1], [.05, 7.75, 1], [-.28, 8.0, 1], [-.12, 8.35, 1], [-.52, 8.62]], .45);                    // solapas
    lamina(0x34363b, [[1.28, 9.30, 1], [.94, 9.50, 1], [.84, 8.3], [.58, 6.95, 1], [1.05, 7.8, 1], [1.30, 8.05, 1], [1.12, 8.4, 1], [1.42, 8.66]], .45);
    for (const y of [6.55, 5.95]) o.pintar(0x0f0f10, 0, .3, .4).con(.62, y + H, 0, 0, () => { for (const f of [-1, 1]) o.tubo([0, 0, .39 * f], [0, 0, .44 * f], .075, undefined, 12, true); });
    lamina(0x2e8b57, [[.24, 9.30, 1], [.66, 9.30, 1], [.60, 8.95], [.98, 8.45], [1.75, 8.05], [2.75, 8.15], [3.35, 7.80, 1], [3.10, 7.42, 1], [2.35, 7.45], [1.45, 7.30], [.72, 7.75], [.36, 8.92]], .49); // corbata que vuela
    lamina(0x23703f, [[.24, 9.34, 1], [.66, 9.34, 1], [.60, 8.98, 1], [.32, 8.98, 1]], .51, { n: 1 });
    // brazo de adelante, doblado
    lamina(N, [[1.05, 9.15], [1.75, 8.85], [2.35, 7.95], [3.15, 7.45], [4.10, 7.95, 1], [4.42, 7.38, 1], [3.35, 6.55], [2.35, 6.75], [1.35, 7.95]], .52);
    lamina(B, [[4.02, 7.98, 1], [4.38, 7.32, 1], [4.62, 7.45, 1], [4.26, 8.12, 1]], .49, { n: 1 });
    lamina(PIEL, [[4.24, 8.08, 1], [4.56, 7.46, 1], [4.95, 7.62], [5.12, 7.95], [4.98, 8.30], [4.62, 8.40]], .42);
    // cabeza de perfil
    lamina(PIEL, [[-.20, 9.44, 1], [.62, 9.44, 1], [.68, 9.70], [1.10, 9.68], [1.28, 9.86], [1.20, 10.04], [1.30, 10.14], [1.22, 10.28], [1.52, 10.40], [1.28, 10.72], [1.22, 11.10, 1], [-.42, 10.98, 1], [-.52, 10.3], [-.28, 9.8]], .36, { rug: .55, metal: .05, n: 4 });
    lamina(0x2a201a, [[-.44, 11.0, 1], [.20, 11.04, 1], [.16, 10.45], [-.02, 10.20, 1], [-.16, 9.82, 1], [-.40, 9.95], [-.58, 10.4]], .39, { n: 3 });
    lamina(PIEL, [[.10, 10.52], [.26, 10.46], [.28, 10.18], [.12, 10.10], [.0, 10.28]], .41, { n: 4 });
    lamina(0x1b1512, [[.86, 10.62, 1], [1.16, 10.66, 1], [1.14, 10.56, 1], [.88, 10.52, 1]], .39, { n: 1 });
    // sombrero
    lamina(0xe0772a, [[-1.35, 10.78], [-.6, 10.88], [1.2, 11.02], [2.15, 10.92], [2.20, 11.06], [1.25, 11.28], [-.55, 11.18], [-1.42, 10.95]], .56);
    lamina(B, [[-.52, 11.14, 1], [1.24, 11.26, 1], [1.14, 11.95], [.72, 12.05], [.36, 11.88], [-.08, 11.98], [-.42, 11.82]], .46);
    lamina(0xe0772a, [[-.54, 11.14, 1], [1.26, 11.26, 1], [1.22, 11.48, 1], [-.52, 11.36, 1]], .48, { n: 1 });
    // atiesadores de la base
    o.pintar(0x55595c, 0, .45, .6);
    for (const x of [-4.55, 2.6, 3.9]) for (const f of [-1, 1]) o.trama([[[x - .04, H, .42 * f], [x - .04, H, .80 * f], [x - .04, H + .75, .42 * f]], [[x + .04, H, .42 * f], [x + .04, H, .80 * f], [x + .04, H + .75, .42 * f]]], true);
    o.caja(-4.55, H, 0, .10, 1.15, .5);
    placa(o, 0, .06, 1.03, 90, .62, .36);
    for (const [x, z, g] of [[3.4, 3.4, -100], [-3.4, 3.4, -80], [3.4, -3.4, 100], [-3.4, -3.4, 80]]) reflector(o, x, alto(x, z) + comba(Math.hypot(x, z)), z, g);
  }

  // ---------------------------------------------------------------- La Rebeca
  function rebeca(o, suelo) {
    const [X, Z] = [3222.2, 766.6], y0 = suelo(X, Z);
    o.lugar(X, y0, Z, 0);
    const alto = relieveDe(o, suelo), R = 3.1, comba = r => .12 + .16 * (1 - r / R);
    piedra(o, 0x4a522c, S.prado, .99);
    rueda(o, alto, .02, R, comba, 36, 4);
    sardinel(o, alto, aro(R - .03, 36), .16, .19);
    siembraPrado(o, suelo, 0, 0, 1.75, R - .08, comba);
    // arriate de flores alrededor del pedestal
    sardinel(o, (x, z) => alto(x, z) + comba(1.7), aro(1.68, 26), .11, .10);
    piedra(o, 0x4a3a2a, S.tierra);
    rueda(o, alto, .3, 1.7, () => comba(1.2) + .03, 26, 1);
    siembraPrado(o, suelo, 0, 0, .62, 1.62, () => comba(1.2) + .03, 'flores');
    piedra(o, 0xa9a498, S.cincel, .9, .18).trama([[-.3, .60, .54], [.30, .60, .54], [.34, .52, .46], [.86, .50, .44], [.90, .56, .50], [.98, .56, .50]].map(([y, a, b]) => [[-a, y, -b], [a, y, -b], [a, y, b], [-a, y, b]]), true);
    escultura(o, 'rebeca', -.07, 1.00, 0, 0, { e: 1.10, color: 0xcbc5b6, rug: .86, luz: .24, cemento: true });
    placa(o, .525, .48, 0, 0, .42, .24);
    for (const g of [40, 160, 280]) reflector(o, Math.cos(g * GR) * 2.2, alto(Math.cos(g * GR) * 2.2, Math.sin(g * GR) * 2.2) + comba(2.2), Math.sin(g * GR) * 2.2, g + 180);
  }

  // ---------------------------------------------------------------- Palíndromo: tres planos de lámina con franjas que se cruzan
  function palindromo(o, suelo) {
    const [X, Z] = [2220.9, 2854.4], y0 = suelo(X, Z);
    o.lugar(X, y0, Z, 30);
    const alto = relieveDe(o, suelo), R = 3.3, comba = r => .10 + .12 * (1 - r / R);
    piedra(o, 0x4a522c, S.prado, .99);
    rueda(o, alto, .02, R, comba, 36, 4);
    sardinel(o, alto, aro(R - .03, 36), .16, .18);
    siembraPrado(o, suelo, 0, 0, 0, R - .08, comba, 'prado', (x, z) => Math.abs(x) < 2.05 && Math.abs(z) < 1.05);
    piedra(o, 0xa7a297, S.muro, .9, .1).trama([[-.5, 1.98, .96], [.30, 1.98, .96], [.34, 1.93, .91]].map(([y, a, b]) => [[-a, y, -b], [a, y, -b], [a, y, b], [-a, y, b]]), true);
    // recorta la franja diagonal contra el rectángulo de la lámina
    const recorta = (q, W, H) => {
      for (const [e, s, lim] of [[0, 1, -W], [0, -1, -W], [1, 1, 0], [1, -1, -H]]) {
        const r = [];
        q.forEach((a, i) => {
          const b = q[(i + 1) % q.length], da = a[e] * s - lim, db = b[e] * s - lim;
          if (da >= 0) r.push(a);
          if (da >= 0 !== db >= 0) { const t = da / (da - db); r.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
        });
        q = r;
      }
      return q;
    };
    const W = .635, H = 3.66;
    [[-1.08, 28, 1], [0, 0, -1], [1.08, -28, 1]].forEach(([x, giro, sentido], k) => o.con(x, .34, k === 1 ? .22 : -.12, giro, () => {
      o.pintar(0xe8e7e2, 0, .38, .25, .20).caja(0, 0, 0, W * 2, H, .05, false);
      o.pintar(0x191a1c, 0, .36, .25, .10);
      for (let i = -4; i < 14; i++) { // franjas a 45 grados; en el plano del medio suben al revés y todas se encuentran en el borde
        const y = i * .635, b = .3175, q = recorta([[-W - .1, y - .1 * sentido - W * sentido], [W + .1, y + .1 * sentido + W * sentido], [W + .1, y + .1 * sentido + W * sentido + b], [-W - .1, y - .1 * sentido - W * sentido + b]], W, H);
        if (q.length < 3) continue;
        for (const f of [-1, 1]) {
          const v = q.map(p => o.vert([p[0], p[1], .0275 * f], [0, 0, f], p[0], p[1]));
          for (let j = 1; j < v.length - 1; j++) o.tri(v[0], v[j], v[j + 1]);
        }
      }
      o.pintar(0x63676a, 0, .45, .6).caja(0, 0, 0, W * 2 + .06, .05, .30);
      for (const s of [-1, 1]) for (const f of [-1, 1]) o.tubo([s * .5, .04, .11 * f], [s * .5, .10, .11 * f], .022, undefined, 6, true);
    }));
    placa(o, 0, .06, .975, 90, .40, .22);
    for (const [x, z, g] of [[1.6, 2.2, -120], [-1.6, 2.2, -60]]) reflector(o, x, alto(x, z) + comba(2.7), z, g);
  }

  // ---------------------------------------------------------------- Obelisco de la Villa Olímpica y su glorieta
  const GLORIETA = { C: [-4713.8, 963.3], R: 28.9, TIERRA: 9.2, faroles: [25, 97, 169, 241, 313].map(g => [Math.cos(g * GR) * 23.5, Math.sin(g * GR) * 23.5]) };
  GLORIETA.comba = r => .12 + .85 * Math.pow(Math.cos(Math.min(1, r / GLORIETA.R) * Math.PI / 2), 1.2);
  function obelisco(o, suelo) {
    const [X, Z] = GLORIETA.C, R = GLORIETA.R, T = GLORIETA.TIERRA;
    let y0 = 0;
    for (let i = 0; i < 12; i++) y0 += suelo(X + Math.cos(i * .5236) * 5, Z + Math.sin(i * .5236) * 5) / 12;
    o.lugar(X, y0, Z, 90);
    const alto = relieveDe(o, suelo), comba = GLORIETA.comba, y1 = alto(0, 0) + comba(0);
    piedra(o, 0x49512b, S.prado, .99);
    rueda(o, alto, T, R, comba, 84, 9);
    piedra(o, 0x7d5a3c, S.tierra, .97);
    rueda(o, alto, .5, T + .06, r => comba(r) + .01, 48, 5);
    sardinel(o, alto, aro(R - .02, 96), .18, .20);
    siembraPrado(o, suelo, 0, 0, T + .2, R - .15, comba);
    siembraPrado(o, suelo, 0, 0, 3.4, T - .4, comba, 'flores', (x, z) => ruido(x * .45 + 7, z * .45) < .56);
    // base de gradas
    piedra(o, 0xb9b6ad, S.muro, .88, .10).torno(0, y1 - .9, 0, [[3.3, 0], [3.3, 1.12], [2.85, 1.14], [2.85, 1.46], [2.45, 1.48], [2.45, 1.86], [0, 1.88]], 8, false, 22.5);
    // fuste acanalado: ocho aletas que se adelgazan hacia arriba
    const n = 48, seccion = (y, r, k) => Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI, c = Math.pow(Math.abs(Math.cos(a * 4)), .55), s = r * (k + (1 - k) * c); return [Math.cos(a) * s, y, Math.sin(a) * s]; });
    const y2 = y1 + .95, A = [[0, 2.02, .74], [.7, 1.86, .72], [2.4, 1.72, .70], [8, 1.50, .70], [15, 1.24, .72], [21.5, 1.02, .76]];
    o.pintar(0xd6dde2, 0, .55, 0, .34);
    o.trama(A.map(([h, r, k]) => seccion(y2 + h, r, k)));
    // collar dorado
    o.pintar(0xc9a24e, 0, .38, .55, .30).torno(0, y2 + 21.4, 0, [[1.04, 0], [1.22, .14], [1.22, .42], [1.02, .52], [.96, 1.5], [1.16, 1.66], [1.16, 1.96], [.98, 2.08], [.90, 3.0], [1.06, 3.16], [1.06, 3.40], [.88, 3.5]], 24);
    // aguja roja de cuatro hojas y remate fino
    const hoja = (y, r) => Array.from({ length: 16 }, (_, i) => { const a = i / 16 * 2 * Math.PI, s = r * (i % 4 ? i % 2 ? .52 : .46 : 1); return [Math.cos(a) * s, y, Math.sin(a) * s]; });
    o.pintar(0x742c20, 0, .45, .25, .24).trama([hoja(y2 + 24.8, .98), hoja(y2 + 27.2, .62), hoja(y2 + 29.6, .27), hoja(y2 + 31.2, .10)], true);
    o.pintar(0x9a9fa3, 0, .3, .8, .1).tubo([0, y2 + 31, 0], [0, y2 + 34.1, 0], .06, .015, 8);
    o.pintar(0xc22a1f, 9, .4, 0, .5).torno(0, y2 + 31.6, 0, [[0, 0], [.13, .08], [.13, .2], [0, .28]], 10); // baliza
    for (let i = 0; i < 4; i++) { const a = i * 90 * GR; placa(o, Math.cos(a) * 2.66, y1 + .27, Math.sin(a) * 2.66, i * 90, .6, .2); }
    for (const p of GLORIETA.faroles) farolParque(o, p[0], alto(...p) + comba(Math.hypot(...p)), p[1], Math.atan2(p[1], p[0]), 7.6);
    for (const g of [20, 110, 200, 290]) { const x = Math.cos(g * GR) * 7.4, z = Math.sin(g * GR) * 7.4; reflector(o, x, alto(x, z) + comba(7.4), z, g + 180); }
  }

  // ---------------------------------------------------------------- árboles, luces y prados de estos lugares
  const ROSADO = [[1.02, .40, .74], [.98, .46, .80], [1.06, .44, .70]], AMARILLO = [1.20, .74, .05], BLANCO = [.95, .97, .90];
  // [ángulo, radio, especie, tamaño, color] alrededor del estanque. Los sitios salen de OpenStreetMap; las especies, de las fotos o supuestas
  const ARBOLEDA = [
    [139, 35.8, 'saman', .92], [141, 46.2, 'redondo', 1.2], [221, 37, 'guayacan', 1.22, ROSADO[0]], [219, 45, 'alto', 1.08], [230, 46, 'redondo', 1.18],
    [252, 39.4, 'real', 1.0], [268, 36.2, 'redondo', 1.0], [283, 36.4, 'guayacan', 1.02, AMARILLO], [312, 36.4, 'saman', .88], [312, 45.4, 'redondo', 1.25],
    [322, 43.6, 'alto', 1.05], [-19, 36.4, 'redondo', .92], [19, 36.4, 'guayacan', 1.0, ROSADO[1]], [38, 37.4, 'saman', .95], [38, 46.6, 'alto', 1.12],
    [49, 36.8, 'redondo', 1.08], [47, 47, 'tulipan', 1.1], [66, 43.2, 'redondo', 1.02], [79, 35.6, 'ornamental', 1.35], [97, 36, 'real', .96],
    [113, 41.4, 'saman', .86], [105, 36.4, 'guayacan', .95, ROSADO[2]], [292, 38.4, 'real', 1.04], [228, 37.6, 'real', .9], [133, 42, 'palma', 1.05], [317, 40, 'palma', 1.0]
  ];

  LAGO.base = suelo => {
    if (LAGO.Y === undefined) {
      LAGO.Y = -1e9;
      for (let i = 0; i < 24; i++) for (const r of [8, 18, 29]) LAGO.Y = Math.max(LAGO.Y, suelo(LAGO.C[0] + Math.cos(i * .2618) * r, LAGO.C[1] + Math.sin(i * .2618) * r));
    }
    return LAGO.Y;
  };
  // altura del prado del parque en un punto del mundo, o null si ahí hay piso, agua o andén
  LAGO.prado = (x, z, suelo) => {
    const [a, b] = LAGO.local(x, z), r = Math.hypot(a, b), g = Math.atan2(b, a), grados = (g / GR + 360) % 360;
    if (r < LAGO.PASEO + .2 || r > LAGO.borde(g) - .05) return null;
    const lado = 9 / r; // el sardinel de cada camino
    if (LAGO.zona(grados) !== 'prado' || LAGO.zona(grados + lado) !== 'prado' || LAGO.zona(grados - lado) !== 'prado') return null;
    return LAGO.base(suelo) + LAGO.alto(r, g, suelo, LAGO.base(suelo)) + LAGO.comba(r, g);
  };

  // ---------------------------------------------------------------- Parque Olaya Herrera
  // Prado podado entre la estación, la Gobernación y el Megacable. El contorno y los senderos son de OpenStreetMap;
  // las fotos muestran árboles grandes y palmas reales, pero el sitio y la especie de cada uno son supuestos.
  // relieve.js pinta el mismo contorno: ejes girados 6,3° alrededor de C, con [centro, medio] del prado y de la explanada.
  const OLAYA = { C: [1588, 645], c: Math.cos(6.3 * GR), s: Math.sin(6.3 * GR), PRADO: [-.5, 2.25, 91.5, 47.75], EXPLANADA: [49.7, 43, 36, 13.5] };
  const ARBOLES_OLAYA = [
    [1659.5, 631.8, 'saman', 1.09], [1569, 685.3, 'saman', 1.09], [1592.5, 611.3, 'saman', 1.01], [1618.7, 642.3, 'saman', 1.06], [1556.2, 657.6, 'saman', 1.18],
    [1589.7, 670.8, 'saman', 1.03], [1590.5, 655.8, 'saman', 1.08], [1670.5, 663.4, 'redondo', 1.29], [1561.4, 642.3, 'redondo', 1.18], [1671.8, 625.5, 'redondo', 1.22],
    [1660.8, 678.8, 'redondo', 1.29], [1586.5, 640.7, 'redondo', 1.36], [1575.4, 638.6, 'redondo', 1.33], [1548.2, 633.1, 'redondo', 1.32], [1573.3, 616.1, 'redondo', 1.39],
    [1504.9, 636.7, 'redondo', 1.38], [1619.9, 625.8, 'redondo', 1.27], [1557.4, 603.1, 'redondo', 1.24], [1585.8, 686.7, 'redondo', 1.24], [1639.5, 662.6, 'redondo', 1.24],
    [1549.6, 620.2, 'alto', 1.2], [1673.8, 652.4, 'alto', 1.35], [1608.2, 624.2, 'alto', 1.18], [1652.3, 610.3, 'alto', 1.3], [1512, 605.9, 'alto', 1.42],
    [1631.3, 610.7, 'alto', 1.25], [1530.4, 636, 'alto', 1.37], [1530, 609.8, 'alto', 1.14], [1587.8, 625.8, 'alto', 1.2], [1646.9, 655.2, 'alto', 1.21],
    [1624.7, 656.5, 'tulipan', 1.17], [1665.7, 648.2, 'tulipan', 1.1], [1535.5, 601.3, 'tulipan', 1.08], [1571.6, 650.5, 'tulipan', 1.14], [1576.9, 673.1, 'real', 1.23],
    [1657.6, 618, 'real', 1.38], [1643.6, 612.6, 'real', 1.4], [1652.9, 642.5, 'real', 1.25], [1657.6, 666.6, 'real', 1.32], [1521.3, 597.7, 'real', 1.14],
    [1648, 677, 'real', 1.32], [1611.2, 670.9, 'real', 1.16], [1603.1, 651.2, 'real', 1.38], [1507.4, 613.2, 'real', 1.26], [1570.7, 668.2, 'real', 1.24],
    [1542.3, 643, 'real', 1.24], [1557.7, 623.4, 'real', 1.24], [1546.2, 608.2, 'real', 1.19], [1578.1, 624.9, 'guayacan', 1.16], [1608.6, 613.6, 'guayacan', 1.12],
    [1537, 629.7, 'guayacan', 1.21], [1678.6, 617.3, 'guayacan', 1.08], [1673.3, 636.8, 'guayacan', 1.2], [1566, 623.9, 'guayacan', 1.2], [1662, 657.2, 'ornamental', 1.5],
    [1663.4, 613.9, 'ornamental', 1.5], [1602.9, 671.7, 'ornamental', 1.38], [1566.4, 634, 'ornamental', 1.34], [1578.6, 607.9, 'ornamental', 1.45],
    [1657.1, 649.6, 'ornamental', 1.48], [1557, 615.9, 'palma', 1.13], [1649.4, 621.1, 'palma', 1.16], [1556.1, 671.5, 'palma', 1.09], [1556.9, 682.9, 'palma', 1.14],
    [1548, 601.6, 'palma', 1.13]
  ];
  // [x, z] de cada farol y [x, z, giro] de cada banca, junto a los senderos
  const FAROLES_OLAYA = [[1648.7, 634.2], [1640.5, 648.5], [1625.2, 640.1], [1641.4, 624.4], [1601.4, 616.2], [1599.2, 646], [1579.9, 629], [1577.6, 652], [1562.6, 631], [1544.4, 620.5], [1618.5, 668.2], [1650.5, 672.6], [1666, 617.2], [1613.5, 609.4]];
  const BANCAS_OLAYA = [[1643.2, 625.2, 30], [1647.8, 643.2, -62], [1630.6, 647.9, 30], [1625.8, 631.4, -62], [1602.6, 610.5, 96], [1599.8, 638.4, 96], [1597.6, 656, 96], [1583.2, 636, 96], [1610, 667, 7], [1642, 671, 7], [1663.6, 641.6, 7]];
  OLAYA.local = (x, z) => { const a = x - OLAYA.C[0], b = z - OLAYA.C[1]; return [a * OLAYA.c + b * OLAYA.s, -a * OLAYA.s + b * OLAYA.c]; };
  OLAYA.hayPrado = (x, z) => {
    const [a, b] = OLAYA.local(x, z), P = OLAYA.PRADO, E = OLAYA.EXPLANADA;
    return Math.abs(a - P[0]) < P[2] && Math.abs(b - P[1]) < P[3] && !(Math.abs(a - E[0]) < E[2] && Math.abs(b - E[1]) < E[3]);
  };
  function olaya(o, suelo) {
    o.lugar(0, 0, 0, 90);
    FAROLES_OLAYA.forEach(([x, z], i) => farolParque(o, x, suelo(x, z), z, i * 1.9, 5.6));
    for (const [x, z, g] of BANCAS_OLAYA) banca(o, x, Math.max(suelo(x - .7, z), suelo(x + .7, z)) + .02, z, g, 1.9);
  }
  // matas de cerca (pasto.js): ni sobre los senderos, ni dentro de los edificios
  PRADOS.push({
    x: OLAYA.C[0], z: OLAYA.C[1], r: 100, tipo: 'prado',
    alto: (x, z) => {
      if (!OLAYA.hayPrado(x, z) || ciudad.edificioEn(x, z) >= 0) return null;
      const y = ciudad.suelo(x, z);
      return Marcha.entorno.piso(x, z, y, 1.4) > y + .004 ? null : y;
    }
  });

  // [x, y, z, especie, tamaño, color]
  function siembra(suelo) {
    const l = [], Y = LAGO.base(suelo);
    ARBOLES_OLAYA.forEach(([x, z, especie, s], i) => {
      const v = .80 + rnd(i + .3) * .30, color = especie === 'guayacan' ? [ROSADO[0], AMARILLO, ROSADO[2]][i % 3] : [v * (.92 + rnd(i + .6) * .14), v, v * .86];
      l.push([x, suelo(x, z) - .08, z, especie, s, color]);
    });
    for (const [g, r, especie, s, color] of ARBOLEDA) {
      const a = g * GR, [x, z] = LAGO.mundo(Math.cos(a) * r, Math.sin(a) * r), y = LAGO.prado(x, z, suelo) ?? Y + LAGO.alto(r, a, suelo, Y) + .42;
      l.push([x, y - .05, z, especie, s, color]);
    }
    for (const p of LAGO.macetas) { const [x, z] = LAGO.mundo(...p); l.push([x, Y + LAGO.PISO + .62, z, 'palma', .40]); }
    // matas bajas en las esquinas de los prados
    for (const g of [130, 148, 222, 235, 310, 326, 38, 52, 70, 108, 256, 290]) {
      const a = g * GR, r = LAGO.borde(a) - 1.5, [x, z] = LAGO.mundo(Math.cos(a) * r, Math.sin(a) * r), y = LAGO.prado(x, z, suelo);
      if (y !== null) l.push([x, y - .08, z, 'arbusto', .72 + rnd(g) * .3]);
    }
    // Obelisco: matas de flor blanca al pie, arbustos sueltos en el prado y palmas por fuera de la glorieta
    const [X, Z] = GLORIETA.C, en = (r, g) => [X + Math.cos(g * GR) * r, Z + Math.sin(g * GR) * r];
    for (let i = 0; i < 9; i++) { const [x, z] = en(4.1 + (i % 2) * .5, i * 40 + 10); l.push([x, suelo(x, z) + GLORIETA.comba(4.3) - .1, z, 'florido', .85 + rnd(i) * .3, BLANCO]); }
    for (let i = 0; i < 26; i++) { const r = 11.5 + rnd(i + .2) * 15.5, [x, z] = en(r, i * 13.85 + rnd(i) * 9); l.push([x, suelo(x, z) + GLORIETA.comba(r) - .08, z, 'arbusto', .42 + rnd(i + .6) * .30]); }
    // Fundadores, Rebeca y Prometeo: matas en flor
    const TONOS = [ROSADO[0], [.95, .22, .16], [1.05, .72, .16], BLANCO];
    JARDINERAS.forEach((c, j) => { for (let i = 0; i < 5; i++) { const a = i * 1.257 + j, r = i ? c[2] * .56 : 0; l.push([c[0] + Math.cos(a) * r, altoJardinera(c, suelo) + .20, c[1] + Math.sin(a) * r, 'florido', c[2] * (.24 + rnd(i + j * 3.1) * .08), TONOS[(j + (i > 2)) % 4]]); } });
    for (let i = 0; i < 7; i++) { const a = i * .898 + .2, x = 3222.2 + Math.cos(a) * 1.2, z = 766.6 + Math.sin(a) * 1.2; l.push([x, suelo(x, z) + .16, z, 'florido', .19 + rnd(i + .4) * .07, TONOS[(i + 1) % 4]]); }
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + .3, x = 2431.2 + Math.cos(a) * 1.52, z = 2197.8 + Math.sin(a) * 1.52; l.push([x, suelo(x, z) + .17, z, 'florido', .22 + rnd(i + .9) * .08, TONOS[i % 4]]); }
    for (const [x, z, s] of [[3220.6, 764.2, .42], [3224.4, 768.6, .40]]) l.push([x, suelo(x, z) + .1, z, 'florido', s, ROSADO[0]]);
    return l;
  }

  // [x, z, radio] de cada luz que cae al piso
  const luces = () => [...LAGO.faroles.map(p => [...LAGO.mundo(...p), 24]), ...GLORIETA.faroles.map(p => [GLORIETA.C[0] + p[0], GLORIETA.C[1] + p[1], 27]), ...FAROLES_OLAYA.map(p => [...p, 22]), ...LUCES];

  // El arbolado automático no entra donde estos lugares tienen el suyo
  DESPEJE_HITOS.push([1236, 23, 46], ...[[1204, 48], [1207, -8], [1264, 52], [1266, -4]].map(p => [...p, 12]), [-4713.8, 963.3, 28.5], [-2746, 200.5, 9.5], [2258, 734, 11], [2267, 737, 9]);

  Ciudad.parques = {
    lago, LAGO, S, PIEDRA, AGUA, BRONCE,
    // huellas automáticas que caen sobre un lugar abierto: las fotos y OpenStreetMap muestran que ahí no hay edificio
    inexistentes: [[1727, 78.5], [1235, 20], [1255, -9], [1608, 692]],
    alturas: [[1203, 19, 4.9]], // edificios que aquí se modelan con otra altura
    fundadores, prometeo, viajero, rebeca, palindromo, obelisco, olaya, OLAYA, siembra, luces, PRADOS
  };

  mezcla(class {
    // Retira las huellas que no existen: ni chocan, ni salen en el mapa, ni cuentan como edificio.
    quitaInexistentes() {
      for (const [x, z] of Ciudad.parques.inexistentes) {
        const b = this.edificioEn(x, z);
        if (b < 0 || !this.propios.has(b)) continue;
        this.sinAtrio.add(b);
        for (const l of this.cel.values()) {
          const i = l.indexOf(b);
          if (i >= 0) l.splice(i, 1);
        }
        this.nv[b] = 0;
      }
      for (const [x, z, alto] of Ciudad.parques.alturas) {
        const b = this.edificioEn(x, z);
        if (b >= 0) this.alt[b] = this.suelo(x, z) + alto;
      }
    }

    // La manzana del Parque El Lago es casi plana en las fotos; el modelo de elevación la deja ladeada más de un metro.
    allanaParques() {
      const [x, z] = LAGO.C, H = this.H;
      let suma = 0, n = 0;
      this.cercaDe(x, z, 45, k => { suma += H[k]; n++; });
      const y = suma / n;
      this.cercaDe(x, z, 88, (k, d) => {
        const t = clamp((88 - d) / 30, 0, 1);
        H[k] += (y - H[k]) * t * t * (3 - 2 * t);
      });
    }
  });
}
