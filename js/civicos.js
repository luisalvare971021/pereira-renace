// Edificios públicos, iglesias y estaciones: modelos que hitos.js coloca con los demás lugares emblemáticos.
// Proporciones y materiales tomados de fotos de Wikimedia Commons y de prensa; huellas de OpenStreetMap. Lo aproximado se dice en cada ficha.
'use strict';

{
  const { Obra, TIPO, GRADO, estilo, crecer, rect, octo, octogono, anillo, signo, aLocal, bloque, equipos, zocalo, domoNervado, cap, eli, esculpir, ponerEscultura } = Ciudad.kitHitos;
  const PISO = .35; // altura de los pisos sobre el terreno, apenas por debajo del andén (vias.js), que los tapa donde se juntan
  const CONC = 0x99958c, CONC_CLARO = 0xa8a49a, VIDRIO_OSC = 0x2a2f32;

  // ---------------------------------------------------------------- ayudas
  const suave = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  // Recorre los cuatro costados de un rectángulo [x0, x1, z0, z1]: en cada uno, x va de 0 al largo y z apunta hacia afuera
  function costados(o, [x0, x1, z0, z1], fn) {
    o.con(x0, 0, z1, 0, () => fn(x1 - x0, 'sur'));
    o.con(x1, 0, z1, -90, () => fn(z1 - z0, 'oriente'));
    o.con(x1, 0, z0, 180, () => fn(x1 - x0, 'norte'));
    o.con(x0, 0, z0, 90, () => fn(z1 - z0, 'occidente'));
  }
  const menos = ([x0, x1, z0, z1], d) => [x0 + d, x1 - d, z0 + d, z1 - d];
  const R4 = r => rect(...r);
  // cara convexa de cualquier número de puntos
  function poligono(o, ps, n) {
    const h = Math.hypot(n[0], n[2]) || 1;
    const k = ps.map(p => o.vert(p, n, Math.abs(n[1]) > .7 ? p[0] : (p[0] * -n[2] + p[2] * n[0]) / h, Math.abs(n[1]) > .7 ? p[2] : p[1]));
    for (let i = 1; i < k.length - 1; i++) o.tri(k[0], k[i], k[i + 1]);
  }
  // placa vertical de grosor «g» en x, con perfil [[z, y], ...] convexo
  function placa(o, x, perfil, g) {
    for (const s of [-1, 1]) poligono(o, perfil.map(p => [x + s * g / 2, p[1], p[0]]), [s, 0, 0]);
    const m = perfil.reduce((q, p) => [q[0] + p[0] / perfil.length, q[1] + p[1] / perfil.length], [0, 0]);
    perfil.forEach((a, i) => {
      const b = perfil[(i + 1) % perfil.length];
      o.cara([[x - g / 2, a[1], a[0]], [x + g / 2, a[1], a[0]], [x + g / 2, b[1], b[0]], [x - g / 2, b[1], b[0]]], 0, [0, (a[1] + b[1]) / 2 - m[1], (a[0] + b[0]) / 2 - m[0]]);
    });
  }
  // Escalinata: plataformas que crecen hacia los costados pedidos. r: descanso de arriba [x0, x1, z0, z1]
  function escalinata(o, [x0, x1, z0, z1], arriba, abajo, lados, huella = .34, alza = .165) {
    const n = Math.max(1, Math.round((arriba - abajo) / alza)), h = (arriba - abajo) / n, base = o.t;
    const tono = (t, k) => ({ c: [...t.c.slice(0, 3).map(v => Math.min(255, Math.round(v * k))), t.c[3]], k: t.k }), frente = tono(base, .74), filo = tono(base, 1.08);
    for (let i = 0; i < n; i++) {
      const d = i * huella, y = arriba - i * h, piso = abajo - .5;
      const a = x0 - (lados.o ? d : 0), b = x1 + (lados.e ? d : 0), c = z0 - (lados.n ? d : 0), e = z1 + (lados.s ? d : 0);
      o.t = frente;
      o.muros(rect(a, b, c, e), piso, y);
      o.t = filo;
      o.tapa(rect(a, b, c, e), y);
    }
    o.t = base;
    return n * huella;
  }
  // Baranda de tubo entre dos puntos: pasamanos, travesaños y parales
  function baranda(o, a, b, alto = 1, travesanos = 2, paso = 1.6, r = .028) {
    const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(L / paso)), en = (t, y) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + y, a[2] + (b[2] - a[2]) * t];
    o.tubo(en(0, alto), en(1, alto), r * 1.3, r * 1.3, 6);
    for (let i = 1; i <= travesanos; i++) o.tubo(en(0, alto * i / (travesanos + 1)), en(1, alto * i / (travesanos + 1)), r * .7, r * .7, 4);
    for (let i = 0; i <= n; i++) o.tubo(en(i / n, 0), en(i / n, alto), r, r, 5);
  }
  // Piso que sigue el terreno, en coordenadas locales
  function pisoSuelto(o, suelo, [x0, x1, z0, z1], alza, paso = 4, minimo = () => -1e9) {
    const nx = Math.max(1, Math.round((x1 - x0) / paso)), nz = Math.max(1, Math.round((z1 - z0) / paso)), k = [], base = o.marco.y;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = x0 + (x1 - x0) * i / nx, z = z0 + (z1 - z0) * j / nz;
      k.push(o.vert([x, Math.max(minimo(x, z), suelo(...o.mundo(x, z)) - base + alza), z], [0, 1, 0], x, z));
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const q = j * (nx + 1) + i;
      o.tri(k[q], k[q + 1], k[q + nx + 2]);
      o.tri(k[q], k[q + nx + 2], k[q + nx + 1]);
    }
  }
  // Asta con bandera que cuelga recogida: el paño cae en pliegues. franjas: [[color, fracción del alto], ...]
  function asta(o, x, y, z, alto, franjas, giro = 0, color = 0x1d1f21) {
    o.pintar(color, 0, .45, .4).tubo([x, y, z], [x, y + alto, z], .1, .065, 8);
    o.torno(x, y + alto, z, [[0, 0], [.1, .05], [.12, .13], [.08, .22], [0, .26]], 8);
    if (!franjas) return;
    const largo = Math.min(4.2, alto * .4);
    o.con(x, y + alto - .35, z, giro, () => {
      let v0 = 0;
      for (const [c, parte] of franjas) { // de la vaina al vuelo, cada franja ocupa un gajo de los pliegues
        const v1 = v0 + parte;
        o.pintar(c, 0, .82, 0, 0, .2).manto((u, v) => {
          const t = v0 + (v1 - v0) * v, cae = Math.min(1, t * 1.6 + u * .25);
          const ancho = .06 + .34 * Math.sin(Math.min(1, u * 1.25) * Math.PI * .62) * (.55 + .45 * t);
          const onda = Math.sin(t * 15 + u * 2.2) * .085 * (.4 + u);
          return [.08 + ancho * (.35 + .65 * t), -u * largo * (.72 + .28 * t) - cae * .5 * u, onda];
        }, 10, 6);
        v0 = v1;
      }
    });
  }
  const PEREIRA = [[0xb3202a, .5], [0xe2b32c, .5]], COLOMBIA = [[0xe2b32c, .5], [0x1f3f86, .25], [0xb3202a, .25]], RISARALDA = [[0x1c6b43, 1]];

  // ---------------------------------------------------------------- Gobernación de Risaralda
  // Piso alto de concreto: pretil estriado, aletas verticales entre aberturas profundas y antepecho inclinado.
  // r: borde exterior; y0: punta de las aletas; y1: remate
  function pisoAletas(o, r, y0, y1, paso = 1.5) {
    const yp = y0 + (y1 - y0) * .62, dentro = 1.45, alf = y0 + .92;
    o.pintar(0x23282b, TIPO.ventana, .16, .4, .3, .2).muros(R4(menos(r, dentro)), alf, yp, 3 / (yp - alf));
    costados(o, r, L => {
      const n = Math.max(2, Math.round(L / paso));
      // pretil: la textura se mide desde el remate para que las manchas bajen de él
      o.pintar(CONC, TIPO.estriado, .93, 0, 0, .3).cara([[0, yp, 0], [L, yp, 0], [L, y1, 0], [0, y1, 0]], [[0, yp - y1], [L, yp - y1], [L, 0], [0, 0]], [0, 0, 1]);
      o.pintar(CONC, TIPO.concreto, .93, 0, 0, .3);
      o.cara([[0, yp, 0], [L, yp, 0], [L - dentro, yp, -dentro], [dentro, yp, -dentro]], 0, [0, -1, 0]);
      o.cara([[.5, alf, -.5], [L - .5, alf, -.5], [L - .95, y0 + .32, -.95], [.95, y0 + .32, -.95]], 0, [0, -.3, 1]);
      o.cara([[.5, alf, -.5], [L - .5, alf, -.5], [L - dentro, alf, -dentro], [dentro, alf, -dentro]], 0, [0, 1, 0]);
      o.pintar(CONC_CLARO, TIPO.concreto, .92, 0, 0, .7);
      const perfil = [[-.04, yp], [-.04, y0 + 1], [-.62, y0], [-.95, y0], [-dentro, y0 + .5], [-dentro, yp]];
      for (let i = 0; i < n; i++) placa(o, (i + .5) * L / n, perfil, .24);
    });
    // esquinas macizas, remate metálico, cubierta y cielo raso
    o.pintar(CONC, TIPO.concreto, .93, 0, 0, .3);
    for (const x of [r[0], r[1]]) for (const z of [r[2], r[3]]) o.caja(x + (x === r[0] ? .5 : -.5), y0 + .32, z + (z === r[2] ? .5 : -.5), .98, yp - y0 - .3, .98, false);
    o.tapa(R4(menos(r, .95)), y0 + .32, false);
    o.pintar(0x4c4b48, 0, .7, .2).losa(R4(menos(r, .3)), y1 - .02, y1 + .1, .36);
    o.pintar(0x84817a, TIPO.concreto, .95).muros(R4(menos(r, .3)), y1 - .9, y1).tapa(R4(menos(r, .3)), y1 - .85);
  }
  function gobernacion(o, suelo) {
    const cx = 1728.2, cz = 679, y0 = suelo(cx, cz);
    o.lugar(cx, y0, cz, 95.7);
    const terreno = (x, z) => suelo(...o.mundo(x, z)) - y0;
    const conc = (s = .5, luz = 0) => o.pintar(CONC, TIPO.concreto, .92, 0, luz, s);
    const vidrio = (s = .3, luz = .34) => o.pintar(VIDRIO_OSC, TIPO.ventana, .12, .45, luz, s);
    const PL = .5, FL = 1.1; // plazoleta y piso del bloque alto

    // --- bloque alto: tres pisos retirados bajo un cuarto piso volado de aletas
    const A = [-36, 36, -12.3, 12.3];
    pisoAletas(o, A, 11.9, 17.3);
    // piso 3
    vidrio(.3).muros(R4(menos(A, 3.2)), 9.2, 12.25, 3 / 3.05);
    conc(.4).losa(R4(menos(A, 3.2)), 8.15, 9.35, 1.7).tapa(R4(menos(A, 3.2)), 8.15, false);
    // piso 2
    vidrio(.6).muros(R4([-31, 31, -8, 8]), 5.6, 8.2, 3 / 2.6);
    conc(.7).losa(R4([-31, 31, -8, 8]), 4.45, 5.7, 1.3).tapa(R4([-31, 31, -8, 8]), 4.45, false);
    // piso 1: vestíbulo acristalado; el extremo occidental queda libre
    const V = [-20.5, 30.6, -7.4, 7.4];
    o.pintar(VIDRIO_OSC, TIPO.cortina, .1, .45, .6, .1).muros(R4(V), FL, 4.5, 3 / 3.55);
    conc(.2).caja(-21, FL, 0, 1.1, 3.55, 9).caja(8, FL, 7.45, 9, 3.55, .5);
    for (const x of [-9, 14]) puertas(o, x, FL, -7.45, 3.6, 2.5, 180);
    // columnas cuadradas hasta el cielo raso del piso volado
    for (const x of [-31.6, -19, -6.4, 6.4, 19, 31.6]) for (const z of [-1, 1]) {
      const base = Math.min(terreno(x, z * 8.7), FL) - 1;
      const gr = Math.abs(x) > 30 ? 2.4 : 1.7;
      conc((x * .013 + .5) % 1).caja(x, base, z * 8.8, gr, 12.25 - base, gr);
    }
    // balcón saliente con matas sobre la plazoleta
    conc(.35).losa(R4([-26.2, -14.8, -14.6, -8]), 6.5, 8.3, .35).tapa(R4([-26.2, -14.8, -14.6, -8]), 6.5, false).tapa(R4([-26.2, -14.8, -14.6, -8]), 7.8);
    for (const x of [-25.4, -15.6]) o.caja(x, FL - 1, -13.6, 1.25, 6.55 - FL, 1.25);
    // casa de máquinas
    conc(.8).muros(R4([2, 13.5, -4, 4.4]), 16.4, 20.6).tapa(R4([2, 13.5, -4, 4.4]), 20.2).losa(R4([2, 13.5, -4, 4.4]), 19.6, 20.9, .3);
    o.pintar(0x1c1f20, 0, .8).caja(7.6, 17.5, -4.05, 8.6, 1.7, .2);
    equipos(o, -14, 2, 16.5, [[0, 0, 4, 1.4, 3], [-9, -2, 3, 1.1, 2.4], [38, 1, 5, 1.5, 3]]);
    // basamento y gradas hacia la plazoleta
    const falda = Math.min(terreno(36, 12), terreno(36, -12), terreno(-36, 12)) - 1.2;
    conc(.5).muros(R4([-37, 34.6, -11, 11.6]), falda, FL);
    o.pintar(0xa39c90, TIPO.placa, .88, 0, .04).tapa(R4([-37, 34.6, -11, 11.6]), FL);
    o.pintar(0x968f84, TIPO.concreto, .94, 0, 0, .2);
    escalinata(o, [-24.5, 5.5, -11.2, -10], FL, PL, { n: 1 });
    escalinata(o, [-37, -24.5, -11.2, -10], FL, terreno(-32, -14) + PISO, { n: 1 });

    // --- plazoleta de adoquín rosado, con gradas al parque
    const oeste = -23.5, bajo = terreno(-27, -26) + PISO;
    escalinata(o, [oeste, oeste + 1.2, -33.6, -11.4], PL, bajo, { o: 1 });
    o.pintar(0x7d675f, TIPO.adoquin, .88, 0, .05).tapa(rect(oeste + .4, 24, -39.4, -11), PL + .012);
    conc(.3).muros(rect(oeste, 6.2, -39.4, -11), bajo - 1, PL).caja(-8, PL, -26.4, 6.5, .45, 1.1).caja(2.2, PL, -22, 1.1, .45, 7);
    // muro de las astas, con la rampa detrás
    conc(.6);
    placaMuro(o, [[-31, terreno(-31, -34.6) - .5], [oeste + 3.4, terreno(-20, -34.6) - .5], [oeste + 3.4, PL + 1.05], [-30.6, PL + 1.05 - .5]], -34.7, .5);
    const rampa = [-35.5, oeste, -38, -35.4], yr = terreno(-35.5, -36.7) + PISO;
    o.pintar(0x8d877c, TIPO.concreto, .95, 0, 0, .9).cara([[rampa[0], yr + .06, rampa[2]], [rampa[1], PL, rampa[2]], [rampa[1], PL, rampa[3]], [rampa[0], yr + .06, rampa[3]]], 0, [0, 1, 0]);
    conc(.6).cara([[rampa[0], yr - 1, rampa[2]], [rampa[1], yr - 1, rampa[2]], [rampa[1], PL, rampa[2]], [rampa[0], yr + .06, rampa[2]]], 0, [0, 0, -1]);
    asta(o, -28.2, PL, -34.1, 10, PEREIRA, 20);
    asta(o, -26.6, PL, -34.1, 10.3, COLOMBIA, 20);
    asta(o, -25, PL, -34.1, 10.6, RISARALDA, 20);

    // --- auditorio: muros ciegos con la esquina redondeada y torrecilla
    const cur = (x, z, r, a0, a1, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const g = (a0 + (a1 - a0) * i / n) * GRADO; return [x + Math.cos(g) * r, z + Math.sin(g) * r]; });
    const alto = [[1, -61], [1, -39.2], ...cur(-15, -41, 1.8, 90, 180), [-16.8, -61]];
    conc(.15).prisma(alto, -2.4, 11.6);
    o.pintar(0x55534f, 0, .8).losa(crecer(alto, -.25), 11.55, 11.72, .32);
    const delante = [[-16.6, -61], [-16.6, -46], ...cur(-17.4, -46.4, 2.4, 60, 180), [-19.8, -61]];
    // el pretil del cuerpo delantero baja en curva hacia la plazoleta
    const alturas = z => 9.9 - 2.1 * suave(-52.5, -47.5, z);
    murosCurvos(o, delante, -2.4, alturas);
    conc(.45).torno(-14.2, 11.4, -56.8, [[1.9, 0], [1.9, 3]], 20);
    o.pintar(0x55534f, 0, .8).torno(-14.2, 14.4, -56.8, [[1.98, 0], [1.98, .14], [0, .16]], 20);
    // paso acristalado entre el auditorio y el ala baja
    vidrio(.2, .5).muros(R4([.8, 6.4, -53.4, -43]), PL, 4.4);
    conc(.75).muros(R4([.8, 6.6, -54.1, -42.5]), 3.9, 5.6).tapa(R4([.8, 6.6, -54.1, -42.5]), 5.2).tapa(R4([.8, 6.6, -54.1, -42.5]), 3.9, false).muros(R4([.8, 6.4, -53.4, -43]), -2, PL);

    // --- ala baja: el mismo piso de aletas sobre un nivel en sombra
    const B = [6.2, 24.8, -62, -12.2];
    pisoAletas(o, B, 3.95, 8.95);
    conc(.55).tapa(R4(menos(B, 1.2)), 4.26, false);
    vidrio(.75, .5).muros(rect(9.2, 21.6, -59.4, -38.5), PL, 4.3, 3 / 3.8);
    o.pintar(VIDRIO_OSC, TIPO.cortina, .1, .45, .7, .1).muros(rect(9.2, 18.4, -38.6, -12.4), PL, 4.3, 3 / 3.8);
    puertas(o, 18.45, PL, -25.5, 5.4, 2.6, -90);
    conc(.62).losa(rect(9.2, 21.6, -59.4, -48), -.15, 1.15, 2.4).muros(rect(9.4, 21.2, -59, -48), -3.4, -.1);
    conc(.62).caja(16, -2.6, -60.7, 16.4, 6.9, .7).caja(23.4, -3.4, -60, 1.4, 7.6, 2.2);
    for (let z = -53; z < -13; z += 7.6) for (const x of [7.6, 23.2]) o.caja(x, -2.6, z, .95, 6.9, .95);
    conc(.62).muros(rect(6.4, 24.4, -48.2, -12.4), -3, PL);
    o.pintar(0x9b948a, TIPO.placa, .88, 0, .06).tapa(rect(6.2, 24.6, -48, -12), PL + .015);

    // --- acceso por la calle 18: terraza, escalinata ancha, rampa y caja saliente
    const pie = terreno(40, -26) + PISO, T = [24, 33.4, -36.6, -13.4];
    conc(.4).muros(R4(T), pie - 1, PL - .01);
    o.pintar(0x9b948a, TIPO.placa, .88, 0, .06).tapa(R4(T), PL);
    o.pintar(0x968f84, TIPO.concreto, .94, 0, 0, .6);
    escalinata(o, [32.6, 33.6, -33.6, -17.4], PL, pie, { e: 1 }, .32);
    const fin = 33.6 + Math.round((PL - pie) / .165) * .32;
    conc(.3).caja((33.4 + fin) / 2, pie - .8, -17, fin - 33.2, PL - pie + 1.35, .5);
    jardinera(o, [27, 33.4, -17, -13.6], PL, 1.2);
    // rampa pegada a la caja, con baranda
    const rx = 44.5, ryb = terreno(rx, -35.4) + PISO;
    o.pintar(0x8d877c, TIPO.concreto, .95, 0, 0, .9).cara([[33, PL, -36.6], [rx, ryb + .03, -36.6], [rx, ryb + .03, -34.2], [33, PL, -34.2]], 0, [0, 1, 0]);
    conc(.5);
    for (const z of [-36.75, -34.05]) {
      o.cara([[33, pie - 1.4, z], [rx, pie - 1.4, z], [rx, ryb + .45, z], [33, PL + .4, z]], 0, [0, 0, -1]);
      o.viga([33, PL + .3, z], [rx, ryb + .36, z], .3, .25);
    }
    // caja: franja de ventanas arriba, antepecho y vano del garaje
    const C = [22, 28.9, -47.8, -37.4], suC = Math.min(terreno(29, -47), terreno(29, -38)) - .8;
    conc(.25).caja(25.4, suC, C[2] + .8, 6.9, 5.7 - suC, 1.6).caja(25.4, suC, C[3] - .35, 6.9, 5.7 - suC, .7);
    o.caja(28.4, 4.95, -42.4, 1, .75, 9.2, false).caja(28.35, 1.5, -42.4, 1.1, 1.75, 9.2, false).caja(25, 1.3, -42.4, 6, .3, 9.2, false);
    conc(.35).caja(28.92, 1.85, -42.4, .12, 1.05, 7.6, false);
    vidrio(.9, .4).cara([[28.05, 3.2, -46.4], [28.05, 3.2, -38], [28.05, 5, -38], [28.05, 5, -46.4]], [[0, .4], [8.4, .4], [8.4, 2.6], [0, 2.6]], [1, 0, 0]);
    o.pintar(0x17191a, 0, .95).cara([[23.2, suC, -46.4], [23.2, suC, -38], [23.2, 1.5, -38], [23.2, 1.5, -46.4]], 0, [1, 0, 0]);
    conc(.7).tapa(R4(C), 5.35).losa(R4(menos(C, .2)), 5.3, 5.85, .22);
    for (const [x, z] of [[27.8, -40], [27.8, -42.2], [27.8, -44.6]]) maceta(o, x, 5.4, z, .34, .5);
    // muretes de la entrada del garaje y explanada de adoquín rosado
    for (const z of [-47.4, -37.7]) for (let x = 29; x < 43; x += 3.5) conc(.5).caja(x + 1.75, terreno(x + 1.75, z) - .3, z, 3.52, 1.55, .35);
    o.pintar(0x786058, TIPO.adoquin, .88, 0, .04);
    pisoSuelto(o, suelo, [22, 42.6, -62, -47.6], PISO);
    pisoSuelto(o, suelo, [33.8, 43, -33.8, -13], PISO);
    pisoSuelto(o, suelo, [-39.2, oeste, -62, -11.2], PISO, 3);
    o.pintar(0x6f6c67, TIPO.concreto, .95, 0, .04);
    pisoSuelto(o, suelo, [28.9, 43, -47.6, -37.6], PISO);
    // andenes de concreto alrededor de los bloques
    o.pintar(0x8b867c, TIPO.placa, .9, 0, .04);
    pisoSuelto(o, suelo, [-19.8, 42.6, -65, -62], PISO);
    pisoSuelto(o, suelo, [33.8, 43.4, -13, 26], PISO);
    pisoSuelto(o, suelo, [-39.2, 33.8, 11, 20], PISO);
    pisoSuelto(o, suelo, [-39.2, -36.8, -11.2, 11], PISO);
    o.pintar(0x3a4524, TIPO.cesped, .97);
    pisoSuelto(o, suelo, [-43.6, -39.4, -62, 30], PISO + .05, 3);
    conc(.8);
    for (let z = -62; z < 30; z += 4) o.viga([-39.3, terreno(-39.3, z) + .2, z], [-39.3, terreno(-39.3, z + 4) + .2, z + 4], .18, .3);
    // los arbustos de esta franja los siembra vegetacion.js (SIEMBRA_HITOS)

    mujerRisaraldense(o, 37.8, terreno(37.8, -53.5) + PISO, -53.5);
  }
  // muro recto de perfil libre: puntos [x, y] a la profundidad z, con grosor
  function placaMuro(o, ps, z, g) {
    for (const s of [-1, 1]) poligono(o, ps.map(p => [p[0], p[1], z + s * g / 2]), [0, 0, s]);
    const m = ps.reduce((q, p) => [q[0] + p[0] / ps.length, q[1] + p[1] / ps.length], [0, 0]);
    ps.forEach((a, i) => {
      const b = ps[(i + 1) % ps.length];
      o.cara([[a[0], a[1], z - g / 2], [b[0], b[1], z - g / 2], [b[0], b[1], z + g / 2], [a[0], a[1], z + g / 2]], 0, [(a[0] + b[0]) / 2 - m[0], (a[1] + b[1]) / 2 - m[1], 0]);
    });
  }
  // prisma cuyo pretil cambia de altura según z
  function murosCurvos(o, poli, y0, alto) {
    const s = signo(poli), q = [];
    poli.forEach((a, i) => { // parte los tramos largos para que el remate siga la curva
      const b = poli[(i + 1) % poli.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.2));
      for (let j = 0; j < n; j++) q.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]);
    });
    let u = 0;
    o.pintar(CONC, TIPO.concreto, .92, 0, 0, .15);
    q.forEach((a, i) => {
      const b = q[(i + 1) % q.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / l * s, 0, -(b[0] - a[0]) / l * s], ha = alto(a[1]), hb = alto(b[1]);
      o.cara([[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], hb, b[1]], [a[0], ha, a[1]]], [[u, y0], [u + l, y0], [u + l, hb], [u, ha]], n);
      u += l;
    });
    o.pintar(0x55534f, 0, .8);
    q.forEach((a, i) => { const b = q[(i + 1) % q.length]; o.viga([a[0], alto(a[1]) + .05, a[1]], [b[0], alto(b[1]) + .05, b[1]], .34, .14); });
    o.pintar(CONC, TIPO.concreto, .95);
    const m = poli.reduce((t, p) => [Math.min(t[0], p[0]), Math.max(t[1], p[0])], [1e9, -1e9]), zs = [...new Set(q.map(p => p[1]))].sort((a, b) => a - b);
    for (let i = 1; i < zs.length; i++) if (zs[i] - zs[i - 1] > .3 && zs[i] < -45.9) o.cara([[m[0] + .1, alto(zs[i - 1]) - .3, zs[i - 1]], [m[1], alto(zs[i - 1]) - .3, zs[i - 1]], [m[1], alto(zs[i]) - .3, zs[i]], [m[0] + .1, alto(zs[i]) - .3, zs[i]]], 0, [0, 1, 0]);
  }
  // puertas de vidrio con marco metálico; giro: hacia dónde miran (0 = sur)
  function puertas(o, x, y, z, ancho, alto, giro) {
    o.con(x, y, z, giro, () => {
      const n = Math.max(2, Math.round(ancho / 1.1)), w = ancho / n;
      o.pintar(0x3c4a50, 0, .08, .5, .5).cara([[-ancho / 2, 0, .05], [ancho / 2, 0, .05], [ancho / 2, alto, .05], [-ancho / 2, alto, .05]], 0, [0, 0, 1]);
      o.pintar(0x83888a, 0, .4, .6);
      for (let i = 0; i <= n; i++) o.caja(-ancho / 2 + i * w, 0, .08, .07, alto, .08);
      o.caja(0, alto - .03, .08, ancho + .1, .1, .1, false).caja(0, .02, .08, ancho, .12, .07);
      for (let i = 0; i < n; i++) o.caja(-ancho / 2 + (i + (i % 2 ? .14 : .86)) * w, .85, .14, .03, .5, .03, false);
    });
  }
  // jardinera de concreto con matas; r = [x0, x1, z0, z1]
  function jardinera(o, r, y0, y1, verde) {
    o.pintar(CONC, TIPO.concreto, .93, 0, 0, .4).muros(R4(r), y0 - 1.2, y1).losa(R4(menos(r, .16)), y1 - .1, y1, .16);
    o.pintar(0x4a3a2a, 0, .98).tapa(R4(menos(r, .16)), y1 - .08);
    const [x0, x1, z0, z1] = menos(r, .3), n = Math.round((x1 - x0) * (z1 - z0) * .9);
    for (let i = 0; i < n; i++) mata(o, x0 + (x1 - x0) * rnd(i * 1.7 + x0), y1 - .1, z0 + (z1 - z0) * rnd(i * 2.3 + z0), .32 + .3 * rnd(i * 3.1), i + (verde ? 40 : 0));
  }
  // mata baja: hojas angostas en roseta
  function mata(o, x, y, z, r, k) {
    const tonos = [0x3f5a26, 0x4d6b2a, 0x5f7430, 0x35502a];
    o.pintar(tonos[Math.floor(rnd(k * 1.3) * 4)], 0, .9, 0, 0, rnd(k));
    for (let i = 0; i < 18; i++) {
      const g = i * 2.4 + rnd(k + i) * .8, c = Math.cos(g), s = Math.sin(g), l = r * (.7 + .6 * rnd(k * 2 + i)), e = .45 + .9 * rnd(k * 3 + i), w = r * .1;
      const b = [x + c * l * .5, y + l * e, z + s * l * .5], d = [x + c * l * 1.1, y + l * e * .8, z + s * l * 1.1];
      const p = [b[0] - s * w, b[1], b[2] + c * w], q = [b[0] + s * w, b[1], b[2] - c * w];
      o.cara([[x, y, z], p, q], 0, [c * .3, 1, s * .3]).cara([p, d, q], 0, [c * .3, 1, s * .3]);
    }
  }
  function maceta(o, x, y, z, r, h, color = 0x9c5a3e) {
    o.pintar(color, 0, .85).torno(x, y, z, [[r * .62, 0], [r * .95, h * .55], [r, h * .85], [r * .86, h], [r * .7, h * .92]], 12);
    for (let i = 0; i < 3; i++) mata(o, x + (i - 1) * r * .3, y + h * .85, z, r * 1.5, x * 3 + i);
  }
  // Monumento «Mujer Risaraldense»: marco amarillo inclinado, plinto blanco con relieves y figura con antorcha
  let figura = null;
  function mujerRisaraldense(o, x, y, z) {
    o.con(x, y, z, 218, () => {
      const am = () => o.pintar(0xc98d22, 0, .6, 0, .05), bl = () => o.pintar(0xd9d6cb, 0, .75, 0, .05);
      o.pintar(CONC, TIPO.concreto, .92).caja(0, -.8, 0, 6.6, .95, 3.4);
      am().viga([-2.5, .38, 0], [1.7, .38, 0], .5, .46).viga([-2.4, .3, 0], [-1.05, 3.0, 0], .5, .44).viga([-1.2, 2.95, 0], [2.3, 2.95, 0], .5, .42).viga([1.55, .3, 0], [2.2, 3.05, 0], .5, .42);
      am().caja(.35, 2.9, 0, .5, 2.75, .5);
      bl().trama([[[-.12, .15, .28], [.82, .15, .28], [.82, .15, .84], [-.12, .15, .84]], [[-.08, 3.7, .22], [.72, 3.7, .22], [.72, 3.7, .7], [-.08, 3.7, .7]]], true);
      bl().caja(1.5, .1, .35, .5, 3.1, .5);
      o.pintar(0x6e4a3c, 0, .8).torno(.34, .9, .72, [[0, 0], [.22, .12], [.24, 2.1], [0, 2.3]], 12);
      for (let i = 0; i < 4; i++) o.torno(.34, .98 + i * .52, .86, [[0, 0], [.13, .06], [.16, .2], [.1, .36], [0, .42]], 8);
      if (!figura) {
        const m = [
          { k: .09, p: [cap([0, .15, 0], [0, .5, 0], .27, .22), cap([0, .5, 0], [.02, .82, .02], .2, .17), eli([0, 1.16, .02], [.115, .145, .125]), cap([0, .85, .01], [0, 1.02, .01], .06), eli([-.02, 1.2, -.07], [.13, .13, .13])] },
          { k: .07, p: [cap([.17, .8, 0], [.34, 1.2, .02], .065, .05), cap([.34, 1.2, .02], [.3, 1.62, .04], .05, .035), cap([-.17, .8, 0], [-.36, .52, .1], .065, .05), cap([-.36, .52, .1], [-.2, .28, .3], .05, .035)] },
          { k: .1, p: [cap([.1, .15, .05], [.18, .2, .55], .15, .1), cap([.18, .2, .55], [.2, -.3, .62], .095, .06), cap([-.1, .15, .05], [-.12, .16, .55], .15, .1), cap([-.12, .16, .55], [-.16, -.3, .5], .095, .06), eli([0, .05, .1], [.36, .16, .34])] },
          { k: .03, p: [cap([.3, 1.55, .04], [.32, 1.95, .05], .03, .055), eli([.33, 2.08, .05], [.075, .14, .075])] }];
        figura = esculpir(m, .048, [-.6, -.5, -.5], [.6, 2.3, .9]);
      }
      o.pintar(0x6b625a, 0, .72, .1).con(.35, 5.9, 0, 0, () => ponerEscultura(o, figura));
      o.pintar(0x5e564e, 0, .8).caja(.35, 5.62, .08, 1, .2, .95, false);
    });
  }

  // ---------------------------------------------------------------- Centro Cultural Lucy Tejada
  // Volumen beige con dos frentes de marco profundo. Al norte, el museo bajo con terraza y escalera; al sur, la carrera 10.
  // La diferencia de nivel entre las dos calles la salva la escalera del gran vacío occidental.
  function lucyTejada(o, suelo) {
    const cx = 1962.6, cz = 307.5, y0 = suelo(cx, cz);
    o.lugar(cx, y0, cz, 97.8);
    const terreno = (x, z) => suelo(...o.mundo(x, z)) - y0;
    const X0 = -33.5, X1 = 33.8, N = -23, S = 22.8, T = 21, V0 = -28.5, V1 = -17;
    const P = terreno(0, -38) + PISO, B = terreno(0, 27) + PISO, hondo = -5; // plazoleta del museo y andén de la carrera 10
    const crema = (k = .4) => o.pintar(0xcfc0a8, TIPO.panel, .78, 0, .06, k), sombra = () => o.pintar(0xb3a48d, TIPO.liso, .85, 0, .05);
    const vidrio = (luz = .5, k = .3) => o.pintar(0x2b353b, TIPO.malla, .07, .5, luz, k);
    const plano = (x0, x1, y0, z0, y1, z1, n) => { // rectángulo inclinado, con la textura medida sobre su plano
      const L = Math.hypot(y1 - y0, z1 - z0);
      o.cara([[x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1]], [[x0, 0], [x1, 0], [x1, L], [x0, L]], n);
    };

    // --- núcleo cerrado, machón occidental y cubiertas
    crema(.2).muros(rect(V1, X1 - .2, N + 4.4, S - 4.4), hondo, T - 1).muros(rect(X0, V0, N, S), hondo, T).tapa(rect(X0, V0, N, S), T);
    o.pintar(0x73392f, TIPO.corrugado, .75, .1).cara([[V1, T - .75, N + 1], [X1 - .5, T - .75, N + 1], [X1 - .5, T - .15, 0], [V1, T - .15, 0]], 0, [0, 1, 0]);
    o.cara([[V1, T - .15, 0], [X1 - .5, T - .15, 0], [X1 - .5, T - .75, S - 2.8], [V1, T - .75, S - 2.8]], 0, [0, 1, 0]);
    crema(.6).caja((V1 + X1) / 2, T - 1, N + .3, X1 - V1, 1, .5).caja(X1 - .25, T - 1.4, 0, .5, 1.4, S - N);
    equipos(o, 2, -4, T - .3, [[-8, 0, 5, 1.8, 3.4], [8, 3, 3, 1.3, 2.4], [18, -2, 3.4, 1.5, 2.6]]);

    // --- frente sur (carrera 10): franja alta, techo rojo, marco con vidrio inclinado, banda oscura y basamento
    crema(.35).caja((V0 + X1) / 2, T - 1.5, S - 2.6, X1 - V0, 1.5, .8, false);
    vidrio(.35, .7);
    plano(V1, X1 - .4, 17.6, S - 3.4, T - 1.4, S - 3.4, [0, 0, 1]);
    o.pintar(0x3a4348, 0, .1, .5, .2);
    for (let x = V1 + 3; x < X1 - 3; x += 4.1) o.cara([[x, 18.7, S - 3.38], [x + 1.5, 18.7, S - 3.38], [x + 1.5, 18.1, S - 2.9], [x, 18.1, S - 2.9]], 0, [0, .5, 1]);
    o.pintar(0x73392f, TIPO.corrugado, .75, .1);
    plano(V1, X1 - .4, 17.35, S - .7, 17.9, S - 3.4, [0, 1, 0]);
    crema(.45).caja((V1 + X1) / 2, 15.6, S - .45, X1 - V1, 1.9, .9, false).caja(X1 - .8, 6.2, S - 1.7, 1.6, 11.3, 3.4, false).caja(V1 + .8, 6.2, S - 1.7, 1.6, 11.3, 3.4, false);
    crema(.7).caja((V1 + X1) / 2, 6.2, S - .9, X1 - V1, 1.3, 1.8, false);
    sombra();
    plano(V1 + 1.6, X1 - 1.6, 15.62, S - .9, 15.9, S - 3.5, [0, -1, 0]);
    o.cara([[V1 + 1.6, 7.5, S - .9], [X1 - 1.6, 7.5, S - .9], [X1 - 1.6, 7.5, S - 3], [V1 + 1.6, 7.5, S - 3]], 0, [0, 1, 0]);
    vidrio(.55, .2);
    plano(V1 + 1.6, X1 - 1.6, 7.5, S - 1.3, 15.8, S - 3.3, [0, .3, 1]);
    sombra().cara([[V1, 6.2, S - .9], [X1, 6.2, S - .9], [X1, 6.2, S - 4.4], [V1, 6.2, S - 4.4]], 0, [0, -1, 0]);
    vidrio(.6, .5);
    plano(V1, X1 - .8, 2.6, S - 2.7, 6.2, S - 2.7, [0, 0, 1]);
    const reja = estilo(0x2c3134, TIPO.malla, .1, .4, .55, .4), bahias = [];
    for (let i = 0; i < 5; i++) bahias.push({ x: 13 + i * 6.6, y: 1.2, w: 4.6, h: 3.1, d: .5, fondo: reja });
    crema(.25).con(V1, B - 1.2, S - 1.4, 0, () => o.muro(X1 - V1 - .6, 3.8 - B, [{ x: 4.5, y: 2.3, w: 5, h: .5, d: .3, fondo: reja }, ...bahias]));
    crema(.25).tapa(rect(V1, X1 - .6, S - 4.4, S - 1.4), 2.6).muros(rect(V1, X1 - .6, N + 5, S - 1.42), hondo, B - 1.1);
    // gradas largas del andén
    o.pintar(0x8b867c, TIPO.placa, .9, 0, .04);
    pisoSuelto(o, suelo, [X0 - 4.5, X1 + 1.5, S - 1.5, S + 4.4], PISO, 5);
    pisoSuelto(o, suelo, [X0 - 4.5, X0 + .2, -51.5, S - 1.5], PISO, 5);
    pisoSuelto(o, suelo, [X1 - .2, X1 + 2, -40, S - 1.5], PISO, 5);

    // --- gran vacío: escalera de la carrera 10 a la plazoleta, puente alto y viga de remate
    o.pintar(0x8a7a68, TIPO.placa, .88, 0, .08);
    const alto = P - B, tramo = 13.5, n = Math.round(alto / .165), h = alto / n;
    for (let i = 0; i < n; i++) { // un descanso a media altura
      const z = S - .6 - i * tramo / n - (i >= n / 2 ? 1.8 : 0), y = B + (i + 1) * h;
      o.cara([[V0, y - h, z], [V1, y - h, z], [V1, y, z], [V0, y, z]], 0, [0, 0, 1]);
      const fondo = i === n - 1 ? 1 : i + 1 >= n / 2 && i < n / 2 ? tramo / n + 1.8 : tramo / n;
      o.cara([[V0, y, z], [V1, y, z], [V1, y, z - fondo], [V0, y, z - fondo]], 0, [0, 1, 0]);
    }
    const arriba = S - .6 - tramo - 1.8;
    o.tapa(rect(V0, V1, N - .4, arriba), P);
    crema(.5).cara([[V1 + .02, hondo, S - 1.4], [V1 + .02, hondo, N], [V1 + .02, 10.7, N + 2], [V1 + .02, 10.7, S - 1.4]], 0, [-1, 0, 0]);
    crema(.6).caja((V0 + V1) / 2, 10.7, 0, V1 - V0, 1.3, S - N - 6, false);
    vidrio(.6, .6);
    plano(V0, V1, 12, 9, T - 1.6, 9, [0, 0, 1]);
    plano(V0, V1, 12, -9, T - 1.6, -9, [0, 0, -1]);
    plano(V0, V1, P, -3, 10.7, -3, [0, 0, -1]);
    puertas(o, (V0 + V1) / 2 + 2, P, -3.1, 4.4, 2.6, 180);
    crema(.5).caja((V0 + V1) / 2, T - 1.2, 0, V1 - V0, .9, 19, false);
    o.pintar(0xa9adae, 0, .35, .7);
    for (const x of [V0 + .5, (V0 + V1) / 2, V1 - .5]) {
      const z0 = S - .8, zm = z0 - tramo / 2;
      baranda(o, [x, B + .1, z0], [x, B + alto / 2, zm], .95, 1);
      baranda(o, [x, B + alto / 2, zm], [x, B + alto / 2, zm - 1.8], .95, 1);
      baranda(o, [x, B + alto / 2 + .1, zm - 1.8], [x, P, arriba], .95, 1);
    }
    baranda(o, [V0, 12, S - 3.2], [V1, 12, S - 3.2], 1);

    // --- frente norte (museo): visera inclinada, pierna del marco, vidrio reclinado
    const f0 = N - 1.9, f1 = N - .3, YS = 17.2;
    crema(.3);
    plano(X0, X1, YS, f1, T + .1, f0, [0, -.3, -1]);
    o.cara([[X0, T + .1, f0], [X1, T + .1, f0], [X1, T + .1, N + .6], [X0, T + .1, N + .6]], 0, [0, 1, 0]);
    for (const [x, s] of [[X0, -1], [X1, 1]]) o.cara([[x, YS, f1], [x, T + .1, f0], [x, T + .1, N + 1], [x, YS, N + 1]], 0, [s, 0, 0]);
    sombra();
    plano(X0, X1, YS, f1, YS + .5, N + 4.5, [0, -1, 0]);
    o.pintar(0x24272a, 0, .5); // luminarias embutidas en el cielo raso
    for (let i = 0; i < 9; i++) o.caja(-12 + i * 5.2, YS - .02, N + 1.6, .36, .1, .36, false);
    const pie = P - 1.2, zp = f1 + (f1 - f0) * (YS - pie) / (T - YS) * .32;
    crema(.55).trama([[[30.8, pie, zp], [X1, pie, zp], [X1, pie, N + 5], [30.8, pie, N + 5]], [[30.8, YS, f1], [X1, YS, f1], [X1, YS, N + 5], [30.8, YS, N + 5]]]);
    o.pintar(0x8fa0a8, TIPO.malla, .06, .5, .5, .9);
    plano(V1 + 1.6, 30.8, YS - 1.3, N + 3.6, YS + .4, N + 3.6, [0, 0, -1]);
    const terraza = P + 4.7;
    vidrio(.55, .25);
    plano(V1 + 1.6, 30.8, terraza + .9, N + 1, YS - 1.3, N + 3.6, [0, .3, -1]);
    crema(.4).caja(V1 + .8, terraza - .7, N + 2.2, 1.6, YS - terraza - .3, 4.6, false);
    crema(.65).caja((V1 + 30.8) / 2, terraza - .6, N + .9, 30.8 - V1, 1.5, 1.7, false);
    vidrio(.65, .8);
    plano(V1, 1, P, N + 2.4, terraza - .6, N + 2.4, [0, 0, -1]);

    // --- museo bajo con terraza transitable
    const M = N - 5.6, xm = -1, xe = 31.4;
    const cristal = estilo(0x46545a, TIPO.malla, .08, .4, .8, .5), marco = estilo(0xa9b0b2, 0, .4, .6);
    const van = (x, w, y = .25, hh = 3.3) => ({ x: xe - x, y: y + 1.2, w, h: hh, d: .45, marco, fondo: cristal });
    crema(.45).con(xe, P - 1.2, M, 180, () => o.muro(xe - xm, terraza - P + 1.2, [van(2.2, 2.6, .05, 2.9), van(10.4, 5), van(16.4, 5), van(22.4, 5), van(28, 4.2)]));
    puertas(o, 2.2, P + .05, M + .35, 2.5, 2.8, 180);
    crema(.3).cara([[xe, P - 4, M], [xe, P - 4, N + 2], [xe, terraza, N + 2], [xe, terraza, M]], 0, [1, 0, 0]).muros(rect(xm + .1, xe - .1, M + .05, N + 1), P - 4, P - 1.1);
    o.pintar(0x9d988c, TIPO.placa, .9, 0, .04).tapa(rect(xm, xe, M + .15, N + 2), terraza);
    crema(.5).caja((xm + xe) / 2, terraza - .1, M + .12, xe - xm, .35, .3);
    // marquesina metálica con nervios
    o.pintar(0x8d9294, 0, .45, .55).caja(17, P + 3.75, M - 1.35, 27, .1, 2.7, false);
    for (let x = 4; x < 31; x += 1.5) o.caja(x, P + 3.62, M - 1.35, .06, .14, 2.6, false);
    o.caja(17, P + 3.6, M - 2.68, 27, .18, .08, false);
    // escalera lateral de peldaños cafés, con su muro triangular
    const pasos = 27, largo = 9, hp = (terraza - P) / pasos;
    for (let i = 0; i < pasos; i++) {
      const x = xm - i * largo / pasos, y = terraza - i * hp;
      o.pintar(0x5f4334, TIPO.placa, .88).cara([[x, y, M + .3], [x, y, N - 1.6], [x - largo / pasos, y, N - 1.6], [x - largo / pasos, y, M + .3]], 0, [0, 1, 0]);
      o.pintar(0x4a3328, 0, .9).cara([[x, y, M + .3], [x, y, N - 1.6], [x, y - hp, N - 1.6], [x, y - hp, M + .3]], 0, [-1, 0, 0]);
    }
    crema(.35);
    for (const z of [M + .15, N - 1.5]) placaMuro(o, [[xm, P - 1], [xm - largo - .3, P - 1], [xm - largo - .3, P + .45], [xm, terraza + .3]], z, .3);
    o.pintar(0x20272b, 0, .1, .5, .2).cara([[xm - .8, P + .7, M - .02], [xm - 4.6, P + .7, M - .02], [xm - .8, P + 2.9, M - .02]], 0, [0, 0, -1]);
    o.pintar(0xb4b8b9, 0, .32, .75);
    for (const z of [M + .15, (M + N) / 2 - .6, N - 1.5]) baranda(o, [xm, terraza + (z === (M + N) / 2 - .6 ? 0 : .3), z], [xm - largo, P + (z === (M + N) / 2 - .6 ? 0 : .3), z], .85, 1, 1.5);
    baranda(o, [xm, terraza + .22, M + .12], [xe, terraza + .22, M + .12], .85, 2, 1.9);

    // --- culatas: caja saliente y rendijas al occidente, paneles ciegos al oriente
    const osc = estilo(0x2b353b, TIPO.malla, .1, .5, .35, .3);
    crema(.4).con(X0 - .02, hondo, N, 90, () => o.muro(S - N, T - hondo, [
      { x: 33, y: 7.4, w: 9, h: 1.3, d: .35, fondo: osc }, { x: 30, y: 11, w: 12, h: .5, d: .35, fondo: osc }, { x: 33, y: 13.6, w: 11, h: .5, d: .35, fondo: osc },
      { x: 12, y: 13.4, w: .5, h: .5, d: .3, fondo: osc }, { x: 12, y: 17.2, w: .5, h: .5, d: .3, fondo: osc }, { x: 16, y: 20.6, w: .5, h: .5, d: .3, fondo: osc }]));
    crema(.6).caja(X0 - .9, 9.4, 13.4, 1.8, 11, 7.6, false);
    vidrio(.3, .4);
    plano(X0 - 1.6, X0, 10, 17.24, 20, 17.24, [0, 0, 1]);
    crema(.35).con(X1, hondo, S, -90, () => o.muro(S - N, T - hondo, [{ x: 8, y: 9.3, w: 9, h: .5, d: .3, fondo: osc }, { x: 30, y: 9.3, w: 10, h: .5, d: .3, fondo: osc }]));

    // --- plazoleta de piedra gris con materas de barro, jardineras y baranda al borde
    o.pintar(0x5d6163, TIPO.placa, .82, 0, .06);
    // llana junto al edificio; hacia la calle baja hasta encontrar el andén
    const nivel = (x, z) => P - .005 - (P - terreno(x, z) - PISO) * (1 - suave(-47, -35, z));
    pisoSuelto(o, suelo, [X0 + 1, 33.2, -51.5, N + 1], PISO, 3, nivel);
    const bajoO = terreno(-36, -34) + PISO;
    for (let z = N; z > -47; z -= 3) crema(.2).cara([[X0 + 1, bajoO - 2, z], [X0 + 1, bajoO - 2, z - 3], [X0 + 1, nivel(X0 + 1, z - 3), z - 3], [X0 + 1, nivel(X0 + 1, z), z]], 0, [-1, 0, 0]);
    o.pintar(0x8b867c, TIPO.concreto, .93);
    escalinata(o, [X0 + 1, X0 + 2, -38, -32], P, Math.min(bajoO, P - .3), { o: 1 });
    o.pintar(0xb4b8b9, 0, .32, .75);
    baranda(o, [X0 + 1.1, P, -31.8], [X0 + 1.1, P, N], 1);
    for (const x of [4.6, 13.4, 19.4, 25.2]) maceta(o, x, Math.max(P, terreno(x, M - 3.4) + PISO), M - 3.4, .5, .85);
    for (const x of [-24, -8, 8]) jardinera(o, [x - 3, x + 3, -43.6, -42], terreno(x, -42.8), Math.max(terreno(x - 3, -42.8), terreno(x + 3, -42.8), terreno(x + 3, -43.6)) + PISO + .42);
  }

  // ---------------------------------------------------------------- antigua Estación del Ferrocarril
  function reloj(o, r, lados = 28) { // carátula en el plano z = 0 del marco actual, mirando a +z
    o.pintar(0xe9e4d2, 0, .55, 0, .8).tubo([0, 0, 0], [0, 0, .06], r, r, lados, true);
    o.pintar(0x2a2b2c, 0, .6);
    const A = anillo(0, 0, r, lados), C = anillo(0, 0, r * 1.14, lados), D = anillo(0, 0, r * .66, lados), E = anillo(0, 0, r * .62, lados);
    const aro = (a, b, z) => a.forEach((p, i) => { const q = (i + 1) % lados; o.cara([[p[0], p[1], z], [a[q][0], a[q][1], z], [b[q][0], b[q][1], z], [b[i][0], b[i][1], z]], 0, [0, 0, 1]); });
    aro(A, C, .1);
    aro(E, D, .075);
    for (let i = 0; i < 12; i++) {
      const g = i * 30 * GRADO, c = Math.sin(g), s = Math.cos(g), w = r * (i % 3 ? .045 : .075);
      o.cara([[c * r * .7 - s * w, s * r * .7 + c * w, .075], [c * r * .7 + s * w, s * r * .7 - c * w, .075], [c * r * .94 + s * w, s * r * .94 - c * w, .075], [c * r * .94 - s * w, s * r * .94 + c * w, .075]], 0, [0, 0, 1]);
    }
    o.viga([0, 0, .1], [r * .38, r * .28, .1], r * .06, r * .08).viga([0, 0, .11], [-r * .2, r * .78, .11], r * .05, r * .06);
  }
  function estacionTren(o, suelo) {
    const cx = 1631, cz = 695, y0 = suelo(cx, cz);
    o.lugar(cx, y0, cz, 96.6);
    const terreno = (x, z) => suelo(...o.mundo(x, z)) - y0;
    const F = Math.max(terreno(-14, -7), terreno(14, -7), terreno(0, -9)) + PISO + .16; // andén de la estación
    const crema = (k = .4) => o.pintar(0xdcb878, 0, .86, 0, .1, k), azul = () => o.pintar(0x4d6470, 0, .82, 0, .05);
    const cr = estilo(0xdcb878, 0, .86, 0, .1, .4), az = estilo(0x4d6470, 0, .82, 0, .05), mad = estilo(0x5a3826, TIPO.puerta, .68), cie = estilo(0xd2ad6e, 0, .88, 0, .08, .7);
    const G = [-17.3, 17.3, -4.7, 4.7], U = [-14, 14, -4.5, 4.5], Y = 4.3, W = 9.2;
    const hondo = Math.min(terreno(-20, 6), terreno(20, 6), terreno(-20, -6)) - 1.2 - F;

    o.con(0, F, 0, 0, () => {
      // andén de piedra con borde claro
      o.pintar(0x8d877b, TIPO.placa, .9, 0, .05).tapa(rect(-20.6, 20.6, -7.6, 7.4), -.02);
      o.pintar(0x827c71, TIPO.concreto, .93, 0, .03).muros(rect(-20.6, 20.6, -7.6, 7.4), hondo, -.02);
      escalinata(o, [-20.6, -19.6, -3, 3], -.02, terreno(-23, 0) + PISO - F, { o: 1 });
      escalinata(o, [-3, 3, 6.4, 7.4], -.02, terreno(0, 9.5) + PISO - F, { s: 1 });

      // planta baja: zócalo azul, pilastras, puertas y ventanas alternas
      const v = (x, arco, w = .95, y = 1.15, h = 1.85, fondo = mad) => ({ x, y, w, h, arco, d: .42, fondo, marco: cr });
      const L = G[1] * 2, m = L / 2;
      const largo = [v(m, 0, 1.45, .02, 3.3), v(m - 3.1, 0), v(m + 3.1, 0), v(m - 5.6, 1), v(m + 5.6, 1), v(m - 7.9, 1, 1.05, .02, 2.9), v(m + 7.9, 1, 1.05, .02, 2.9), v(m - 10.4, 1), v(m + 10.4, 1), v(m - 13.2, 0), v(m + 13.2, 0), v(m - 15.7, 1), v(m + 15.7, 1)];
      const corto = a => [v(a * .24, 1, 1.25, .02, 2.9), v(a * .76, 1, 1.25, .02, 2.9)];
      costados(o, G, (l, lado) => {
        const vanos = lado === 'sur' || lado === 'norte' ? largo : corto(l);
        crema().muro(l, Y, vanos);
        marcos(vanos, .13, .06);
        azul();
        let x0 = 0; // zócalo corrido, cortado en las puertas
        for (const p of [...vanos.filter(q => q.y < .1).sort((a, b) => a.x - b.x), { x: l + .7, w: 1.4 }]) {
          const x1 = Math.min(l, p.x - p.w / 2 - .1);
          if (x1 > x0) o.caja((x0 + x1) / 2, 0, .04, x1 - x0, 1, .14);
          x0 = p.x + p.w / 2 + .1;
        }
        if (l > 12) for (const x of [m - 11.8, m - 6.8, m - 1.7, m + 1.7, m + 6.8, m + 11.8]) for (const e of [-.09, .09]) o.caja(x + e * 1.6, 1, .04, .14, Y - 1, .1);
      });
      function marcos(vanos, e, s) { // recuadro azul de cada vano
        azul();
        for (const q of vanos) {
          const x0 = q.x - q.w / 2, x1 = q.x + q.w / 2, y1 = q.y + q.h;
          if (!q.arco) {
            o.caja(q.x, y1, s, q.w + e * 4, e * 1.2, .16, false);
            for (const x of [x0 - e / 2, x1 + e / 2]) o.caja(x, q.y, s, e, q.h, .14);
            continue;
          }
          const r = q.w / 2, yc = y1 - r;
          for (const x of [x0 - e / 2, x1 + e / 2]) o.caja(x, q.y, s, e, yc - q.y, .14);
          for (let i = 0; i < 10; i++) {
            const a = Math.PI * i / 10, b = Math.PI * (i + 1) / 10, p = (g, d, z) => [q.x + Math.cos(g) * d, yc + Math.sin(g) * d, z];
            o.cara([p(a, r, .13), p(b, r, .13), p(b, r + e, .13), p(a, r + e, .13)], 0, [0, 0, 1]);
            o.cara([p(a, r + e, 0), p(b, r + e, 0), p(b, r + e, .13), p(a, r + e, .13)], 0, [Math.cos(a), Math.sin(a), 0]);
          }
        }
      }

      // losa del balcón corrido, con luminarias debajo y baranda metálica
      const D = [-19.6, 19.6, -6.7, 6.7];
      crema(.6).muros(R4(D), Y, Y + .42);
      o.pintar(0xb9b2a0, 0, .9).tapa(R4(D), Y, false);
      o.pintar(0x9b8f7a, TIPO.placa, .9).tapa(R4(D), Y + .42);
      azul().losa(R4(menos(D, .06)), Y + .34, Y + .46, .1);
      o.pintar(0x2b2d2e, 0, .6);
      for (const s of [-1, 1]) for (let i = 0; i < 8; i++) o.tubo([-15.4 + i * 4.4, Y - .16, s * 6], [-15.4 + i * 4.4, Y, s * 6], .09, .09, 8, true);
      crema(.3);
      for (const x of [-11.6, 11.6]) for (const s of [-1, 1]) o.caja(x, 3.25, s * 5.5, 2.4, 1.05, 1.7, false);

      // planta alta con remate escalonado
      const ventana = (x, w = .85, h = 1.95) => ({ x, y: .75, w, h, arco: 1, d: .4, fondo: mad, marco: cr });
      const ml = U[1], alta = [ventana(ml, 1.5, 2.45), ventana(ml - 3.3), ventana(ml + 3.3), ventana(ml - 6.9), ventana(ml + 6.9), { x: ml - 11, y: .1, w: 1.7, h: 2.6, d: .5, fondo: estilo(0x4b4a46, 0, .9), marco: cr }, { x: ml + 11, y: .1, w: 1.7, h: 2.6, d: .5, fondo: estilo(0x4b4a46, 0, .9), marco: cr }];
      const cor = l => [{ x: l * .27, y: .75, w: 1.6, h: 2.3, arco: 1, d: .12, fondo: cie, marco: az }, { x: l * .73, y: .75, w: 1.6, h: 2.3, arco: 1, d: .12, fondo: cie, marco: az }];
      o.con(0, Y + .42, 0, 0, () => costados(o, U, (l, lado) => {
        const frente = lado === 'sur' || lado === 'norte', vanos = frente ? alta : cor(l), H = W - Y - .42;
        const c = l / 2, pretil = frente ? [[0, 0], [l, 0], [l, H], [l - 2, H], [l - 2, H - .25], [c + 5.6, H - .25], [c + 5.6, H + .1], [c + 3.6, H + .1], [c + 3.6, H + .7], [c + 2.5, H + .7], [c + 2.5, H + 1.15], [c - 2.5, H + 1.15], [c - 2.5, H + .7], [c - 3.6, H + .7], [c - 3.6, H + .1], [c - 5.6, H + .1], [c - 5.6, H - .25], [2, H - .25], [2, H], [0, H]] : [[0, 0], [l, 0], [l, H], [0, H]];
        crema(.5).muro(l, H, vanos, { contorno: pretil });
        marcos(vanos.filter(q => q.w < 1.65 || !frente), .13, .05);
        azul();
        for (let i = 2; i < pretil.length - 1; i++) { // filo del pretil
          const a = pretil[i], b = pretil[i + 1];
          if (Math.abs(a[1] - b[1]) < .01) o.caja((a[0] + b[0]) / 2, a[1] - .02, -.14, Math.abs(a[0] - b[0]) + .1, .14, .5, false);
        }
        if (frente) {
          for (const s of [-1, 1]) {
            for (const e of [0, .3]) o.caja(c + s * (1.5 + e), .3, .06, .16, 2.95, .14);
            o.caja(c + s * 2.7, 3.55, .16, 3.5, .14, .36, false); // cornisa con dentículos a cada lado de la puerta
            for (let i = 0; i < 11; i++) o.caja(c + s * (1.15 + i * .31), 3.38, .1, .14, .18, .2, false);
            for (let i = 0; i < 4; i++) o.caja(c + s * (2.3 + i * .32), 3.85, .06, .11, .75, .1);
            o.caja(c + s * 6.9, 3.5, .07, 1.5, .12, .16, false).caja(c + s * 11, 3.35, .07, 2.4, .12, .16, false);
            for (const e of [-.14, .14]) o.caja(c + s * 13.2 + e, 0, .04, .12, 3.6, .1);
          }
          for (let i = 0; i < 6; i++) o.caja(c - 1.5 + i * .6, H + .15, .05, .2, .85, .12);
          for (let i = 0; i < 3; i++) o.caja(c, 3.3 + i * .32, .12, .3 + (i === 1 ? .7 : 0), .22, .2, false);
        } else o.caja(c, H - .75, .07, l, .16, .16, false);
      }));
      o.pintar(0x7d7468, TIPO.concreto, .94).tapa(R4(menos(U, .2)), W - .55);
      o.pintar(0x9aa0a3, 0, .35, .7);
      costados(o, [D[0] + .12, D[1] - .12, D[2] + .12, D[3] - .12], l => baranda(o, [0, Y + .42, 0], [l, Y + .42, 0], 1.02, 4, 2.2, .026));

      // torre octogonal con relojes y persianas alternas
      const ap = 1.95, yt = W - .6, ht = 5.1;
      crema(.3).muros(rect(-2.6, 2.6, -2.6, 2.6), yt, yt + 1.1).tapa(rect(-2.6, 2.6, -2.6, 2.6), yt + 1.1);
      azul().losa(rect(-2.6, 2.6, -2.6, 2.6), yt + 1.02, yt + 1.2, .08);
      octogono((o.t = cr, o), 0, yt + 1, 0, ap, ht, () => []);
      const w = 2 * ap * Math.tan(Math.PI / 8);
      for (let i = 0; i < 8; i++) {
        const g = i * 45, a = g * GRADO;
        o.con(Math.cos(a) * ap, yt + 1, Math.sin(a) * ap, g - 90, () => {
          if (i % 2) {
            azul().caja(0, .9, .02, w * .52, 3.2, .06);
            o.pintar(0x384a54, 0, .85);
            for (let k = 0; k < 15; k++) o.cara([[-w * .23, 1 + k * .2, .1], [w * .23, 1 + k * .2, .1], [w * .23, 1.17 + k * .2, .05], [-w * .23, 1.17 + k * .2, .05]], 0, [0, -.4, 1]);
          } else o.con(0, 3.35, .01, 0, () => reloj(o, .74));
        });
      }
      azul().losa(octo(0, 0, ap), yt + ht + .75, yt + ht + 1, .28).torno(0, yt + ht + 1, 0, [[2.55, 0], [2.5, .12], [1.35, .82], [1.3, .95], [.5, 1.35], [.45, 1.55], [.2, 1.72], [.16, 1.95], [0, 2]], 8, false, 22.5);
      o.pintar(0xb9bdbf, 0, .4, .6).tubo([0, yt + ht + 2.9, 0], [0, yt + ht + 5.8, 0], .035, .02, 6);
    });

    // --- jardineras de ladrillo y autoferro antiguo sobre un tramo de rieles
    for (const [x, z] of [[23.4, -6.4], [23.4, 1.4]]) {
      const b = terreno(x, z) + PISO;
      o.pintar(0x6e3a30, TIPO.ladrillo, .9).muros(rect(x - 1.5, x + 1.5, z - 1.1, z + 1.1), b - 1, b + .75).losa(rect(x - 1.3, x + 1.3, z - .9, z + .9), b + .65, b + .78, .22);
      o.pintar(0x4a3a2a, 0, .98).tapa(rect(x - 1.3, x + 1.3, z - .9, z + .9), b + .68);
      for (let i = 0; i < 6; i++) mata(o, x - .9 + 1.8 * rnd(i + x), b + .66, z - .6 + 1.2 * rnd(i * 2.1), .55, i + x);
    }
    autoferro(o, 27, terreno(27, 9.4), 9.4);
  }
  function autoferro(o, x, y, z) { // coche de pasajeros rojo y negro expuesto junto a la estación
    o.con(x, y + PISO, z, 0, () => {
      o.pintar(0x6b6860, 0, .97).tapa(rect(-8.5, 8.5, -1.5, 1.5), .03);
      o.pintar(0x3b2b20, 0, .95);
      for (let i = 0; i < 24; i++) o.caja(-8 + i * .7, 0, 0, .22, .14, 2.3);
      o.pintar(0x6b5548, 0, .6, .5);
      for (const s of [-.5, .5]) o.caja(0, .14, s, 17, .13, .07);
      o.pintar(0x1c1c1d, 0, .7, .3).caja(0, .62, 0, 13, .42, 2.1, false);
      for (const t of [-4.2, 4.2]) for (const s of [-.62, .62]) for (const e of [-.85, .85]) o.tubo([t + e, .68, s - .05], [t + e, .68, s + .05], .42, .42, 14, true);
      o.pintar(0x8c2620, 0, .6, 0, .04).caja(0, 1.02, 0, 13, 1.05, 2.5, false);
      const ven = [];
      for (let i = 0; i < 9; i++) ven.push({ x: 1.1 + i * 1.35, y: .08, w: .95, h: .8, d: .12, fondo: estilo(0x2b3338, 0, .12, .4, .3) });
      for (const s of [0, 180]) o.pintar(0x8c2620, 0, .6, 0, .04).con(s ? 6.5 : -6.5, 2.07, s ? -1.25 : 1.25, s, () => o.muro(13, 1, ven));
      for (const s of [-1, 1]) o.con(s * 6.5, 1.02, s * 1.25, s * -90, () => o.pintar(0x8c2620, 0, .6).muro(2.5, 2.05, [{ x: .65, y: 1.1, w: .7, h: .75, d: .1, fondo: estilo(0x2b3338, 0, .12, .4, .3) }, { x: 1.85, y: 1.1, w: .7, h: .75, d: .1, fondo: estilo(0x2b3338, 0, .12, .4, .3) }]));
      o.pintar(0xd9c9a0, 0, .7).caja(0, 1.98, 1.27, 13, .06, .03, false).caja(0, 1.98, -1.27, 13, .06, .03, false);
      o.pintar(0x232425, 0, .7, .2).con(-6.8, 3.05, 0, 0, () => o.manto((u, v) => [u * 13.6, Math.sin(v * Math.PI) * .55, Math.cos(v * Math.PI) * 1.38], 2, 10));
    });
  }

  // ---------------------------------------------------------------- obelisco del Parque Olaya Herrera
  function obeliscoOlaya(o, suelo) {
    const cx = 1636.8, cz = 637;
    let Y = -1e9;
    for (let i = 0; i < 12; i++) Y = Math.max(Y, suelo(cx + Math.cos(i * .5236) * 6.4, cz + Math.sin(i * .5236) * 6.4));
    o.lugar(cx, Y + .3, cz, 96);
    // plataforma redonda de losetas claras con franjas, y dos anillos de gradas
    for (const [r, y, c] of [[7.2, -.32, 0x8f8a80], [6.7, -.16, 0x98938a], [6.2, 0, 0xa8a399]]) o.pintar(c, TIPO.placa, .88, 0, .06).torno(0, y - 1.4, 0, [[r, 0], [r, 1.4]], 40, true).tapa(anillo(0, 0, r, 40), y);
    o.pintar(0x6e6a64, TIPO.placa, .88, 0, .05);
    for (let i = 0; i < 8; i++) { const g = i * 45 * GRADO, c = Math.cos(g), s = Math.sin(g), w = .22; o.cara([[c * 1.4 - s * w, .012, s * 1.4 + c * w], [c * 1.4 + s * w, .012, s * 1.4 - c * w], [c * 6.1 + s * w, .012, s * 6.1 - c * w], [c * 6.1 - s * w, .012, s * 6.1 + c * w]], 0, [0, 1, 0]); }
    const negro = k => o.pintar(0x232324, TIPO.liso, .16, .12, .06, k), q = (a, y) => [[-a, y, -a], [a, y, -a], [a, y, a], [-a, y, a]];
    o.pintar(0x5a5856, TIPO.placa, .7, 0, .05).caja(0, 0, 0, 2.1, .16, 2.1).caja(0, .16, 0, 1.4, .18, 1.4);
    negro(.4).trama([q(.38, .34), q(.27, 4.3)]);
    negro(.4).trama([q(.27, 4.3), q(.004, 4.91)]);
    o.pintar(0x9a8a5c, 0, .4, .6).caja(0, 1.35, .372, .42, .56, .03, false); // placa
  }

  // ---------------------------------------------------------------- Iglesia de Nuestra Señora de la Valvanera
  function valvanera(o, suelo) {
    const cx = 2227, cz = 84, y0 = suelo(2236, 86);
    o.lugar(cx, y0, cz, 96);
    const terreno = (x, z) => suelo(...o.mundo(x, z)) - y0;
    const F = .3, hondo = Math.min(terreno(6, -52), terreno(1, -20), terreno(26, 0)) - 1.5;
    const cal = (k = .3) => o.pintar(0xd9d7cf, 0, .85, 0, .12, k), ocre = (k = .5) => o.pintar(0xbf9a62, 0, .82, 0, .1, k), gris = () => o.pintar(0x74746f, 0, .85, 0, .04);
    const bl = estilo(0xd9d7cf, 0, .85, 0, .12, .3), osc = estilo(0x1b1f22, 0, .5, .1, .06), vit = estilo(0x2e3a40, TIPO.vitral, .18, .35, .3), oc = estilo(0xbf9a62, 0, .82, 0, .1, .5);

    // --- frente: machones escalonados de cara ocre, centro acanalado y cuatro puertas de hierro
    const M = [[7.1, 19.6], [10.3, 19], [13.8, 18.1], [16.9, 16.6], [19.6, 13.4]]; // eje y altura de cada machón
    const panos = [[5.6, 6.7, 18.4], [7.5, 9.9, 18], [10.7, 13.4, 17.6], [14.2, 16.5, 16], [17.3, 19.2, 14.2]];
    for (const [a, b, h] of panos) {
      const w = b - a, puerta = w > 1.5, wp = Math.min(2.3, w - .1);
      cal(.35).con(a, 0, -1.1, 0, () => o.muro(w, h, puerta ? [{ x: w / 2, y: F, w: wp - .02, h: 4.2, d: .7, fondo: osc, marco: bl }] : []));
      o.cara([[a, h, -1.1], [b, h, -1.1], [b, h, -3], [a, h, -3]], 0, [0, 1, 0]);
      if (!puerta) continue;
      o.pintar(0x8f8a7e, TIPO.concreto, .9).caja((a + b) / 2, F + 4.32, -.45, w - .1, .22, 1.3, false);
      rejaPuerta(o, (a + b) / 2, F, -1.45, wp - .02, 4.15);
      cal(.6).caja((a + b) / 2, h - 1.3, -.95, w, .25, .3, false).caja((a + b) / 2, h - .3, -.95, w, .3, .4, false);
    }
    for (const [x, h] of M) {
      cal(.45).caja(x, 0, -.55, .8, h, 1.3).caja(x, h, -.75, 1, .28, 1.3, false).caja(x, h + .28, -.9, .7, .22, .9, false);
      ocre(.5).caja(x, 2.8, .12, .56, h - 2.75, .06);
      gris().caja(x, hondo, -.54, .86, 2.8 - hondo, 1.36);
    }
    for (let i = 0; i < 4; i++) cal(.55).caja(11.05 + i * .67, 5, -.8, .4, 13.3 + (i === 1 || i === 2 ? .5 : 0), .9).caja(11.05 + i * .67, 5, -.32, .16, 13, .2); // estrías centrales
    cal(.4).caja(17.8, 8.6, -.95, 1, .22, .5, false).caja(18.2, 7.4, -.95, 1.8, .22, .5, false);

    // --- torre de la esquina: base ochavada, fuste octogonal con relojes, balcones y campanario
    const tx = 2.7, tz = -3.7, base = octo(tx, tz, 3.35);
    cal(.2).prisma(base, 0, 19.2);
    gris().muros(crecer(base, .06), hondo, 2.8).losa(base, 2.7, 2.82, .06);
    cal(.3).losa(base, 19, 19.4, .16);
    for (const [r, y] of [[3.05, 19.4], [2.85, 20.3]]) o.prisma(octo(tx, tz, r), y, y + .9);
    const ap = 2.62, y1 = 21.2, y2 = 32.2;
    cal(.25).muros(octo(tx, tz, ap), y1 - .1, y2);
    const lado = 2 * ap * Math.tan(Math.PI / 8), cara = (i, d, fn) => { const g = i * 45, a = g * GRADO; o.con(tx + Math.cos(a) * d, 0, tz + Math.sin(a) * d, g - 90, fn); };
    for (let i = 0; i < 8; i++) cara(i, ap, () => {
      if (i % 2) { // rendijas en los ochaves
        o.pintar(0x23282b, 0, .8);
        for (const y of [22.6, 26.4, 30.2]) o.caja(0, y, .01, .28, 1, .05);
      } else {
        o.pintar(0x5a4632, 0, .7).caja(0, 26.6, .02, 1.72, 1.72, .08);
        o.pintar(0xe6e2d6, 0, .55, 0, .85).caja(0, 26.7, .05, 1.52, 1.52, .08);
        o.pintar(0x232425, 0, .6);
        for (let k = 0; k < 12; k++) { const g = k * 30 * GRADO, m = .64 / Math.max(Math.abs(Math.sin(g)), Math.abs(Math.cos(g))); o.caja(Math.sin(g) * m, 27.46 + Math.cos(g) * m - .07, .1, .07, .14, .03, false); }
        o.viga([0, 27.46, .11], [.3, 27.62, .11], .06, .06).viga([0, 27.46, .12], [-.12, 28.02, .12], .05, .05);
        o.pintar(0x23282b, 0, .8).caja(0, 23, .01, .28, 1, .05).caja(0, 30.6, .01, .28, .9, .05);
      }
    });
    // campanario ocre con persianas
    ocre(.4).losa(octo(tx, tz, ap), y2 - .1, y2 + .25, .14);
    o.pintar(0x2b2d2c, 0, .9).muros(octo(tx, tz, ap - .5), y2 + .2, y2 + 2.1);
    for (let i = 0; i < 8; i++) {
      const g = (22.5 + i * 45) * GRADO, r = ap / Math.cos(22.5 * GRADO) - .1;
      ocre(.5).torno(tx + Math.cos(g) * r, y2 + .2, tz + Math.sin(g) * r, [[.34, 0], [.34, 2]], 8);
      cara(i, ap - .2, () => { cal(.5); for (let k = 0; k < 6; k++) o.cara([[-lado * .42, y2 + .4 + k * .28, .1], [lado * .42, y2 + .4 + k * .28, .1], [lado * .42, y2 + .64 + k * .28, -.08], [-lado * .42, y2 + .64 + k * .28, -.08]], 0, [0, -.5, 1]); });
    }
    ocre(.6).losa(octo(tx, tz, ap), y2 + 2.1, y2 + 2.75, .3);
    cal(.6).tapa(octo(tx, tz, ap + .3), y2 + 2.75).torno(tx, y2 + 2.75, tz, [[1.7, 0], [1.5, .5], [.5, .8]], 8, false, 22.5);
    o.pintar(0x8a877f, 0, .88).cruz(tx, y2 + 3.4, tz, 2.4, 45);
    // balconcitos ochavados con baranda
    for (const [i, y] of [[2, 21], [3, 19.3], [4, 19.6]]) cara(i, 2.9, () => {
      ocre(.4).trama([[[-1.2, y, -.2], [1.2, y, -.2], [1, y, .9], [-1, y, .9]], [[-.7, y - .75, -.2], [.7, y - .75, -.2], [.6, y - .75, .15], [-.6, y - .75, .15]]], true);
      o.pintar(0x3c3f40, 0, .5, .5);
      const p = [[-1.2, -.1], [-1, .85], [1, .85], [1.2, -.1]];
      for (let k = 0; k < 3; k++) baranda(o, [p[k][0], y, p[k][1]], [p[k + 1][0], y, p[k + 1][1]], .95, 1, .3, .014);
      o.pintar(0x23282b, 0, .8).caja(0, y + .05, -.25, .8, 1.9, .1);
    });
    // cuerpo escalonado entre la torre y el frente, y el gran mirador ocre
    cal(.4);
    for (const [x, h] of [[5.3, 18.9], [6.1, 18.2], [6.8, 17.4]]) o.caja(x, 0, -1.6, 1, h, 2.6);
    mirador(o, 4.7, 7.2, .1, 10.4, 1.35, .75, 25);
    // rendijas del costado de la calle 14
    o.con(tx - 3.36, 0, tz, 90, () => { o.pintar(0x23282b, 0, .85); for (const [x, y] of [[-.9, 10.2], [-.3, 10.7], [.3, 11.2]]) o.caja(x, y, .01, .17, 4.2, .05); });

    // --- nave: muros, claristorio con vitrales y techo a dos aguas
    const nx0 = 5.6, nx1 = 15.8, nz0 = -51.5, nz1 = -2.8, nh = 16.6;
    const nave = l => Array.from({ length: 9 }, (_, i) => ({ x: l / 9 * (i + .5), y: 11.4, w: 1.2, h: 3.4, d: .3, fondo: vit }));
    cal(.3).con(nx0, 0, nz0, 90, () => o.muro(nz1 - nz0, nh, nave(nz1 - nz0)));
    o.con(nx1, 0, nz1, -90, () => o.muro(nz1 - nz0, nh, nave(nz1 - nz0)));
    o.prisma([[nx0, nz0], [nx0 + .5, nz0 - 2.2], [nx0 + 2.6, nz0 - 3.6], [nx1 - 2.6, nz0 - 3.6], [nx1 - .5, nz0 - 2.2], [nx1, nz0]], 0, nh - 2);
    o.muros(rect(nx0 + .05, nx1 - .05, nz0 - 3, nz1), hondo, .1);
    ocre(.4).caja(nx0 - .1, nh - .5, (nz0 + nz1) / 2, .3, .4, nz1 - nz0, false).caja(nx1 + .1, nh - .5, (nz0 + nz1) / 2, .3, .4, nz1 - nz0, false);
    o.pintar(0x8b8a84, TIPO.corrugado, .8, .1).con((nx0 + nx1) / 2, 0, 0, 90, () => o.dosAguas(nz0 - .3, nz1 + .3, -(nx1 - nx0) / 2, (nx1 - nx0) / 2, nh, 3, .45, .2));
    cal(.3);
    for (const z of [nz0, nz1]) o.cara([[nx0, nh, z], [nx1, nh, z], [(nx0 + nx1) / 2, nh + 2.95, z]], 0, [0, 0, z === nz0 ? -1 : 1]);
    // crucero al occidente: frontón con óculo ochavado
    const ta = -36, tb = -27.5, xt = 1.1;
    o.con(xt, 0, ta, 90, () => {
      const l = tb - ta;
      cal(.45).muro(l, 14.6, [{ x: l / 2, y: 10.4, w: 2.7, oculo: 1, d: .4, fondo: vit, aro: oc, anchoAro: .3 }], { contorno: [[0, 0], [l, 0], [l, 14.6], [l - .9, 14.6], [l / 2, 18.4], [.9, 14.6], [0, 14.6]] });
      ocre(.5).viga([.6, 14.7, .1], [l / 2, 18.6, .1], .3, .35).viga([l - .6, 14.7, .1], [l / 2, 18.6, .1], .3, .35).caja(l / 2, 9.2, .1, .16, 2.8, .1);
      o.caja(l / 2, 10.33, .1, 2.6, .14, .1, false);
      cal(.6).caja(l / 2, 18.4, -.1, .5, .9, .5);
      o.pintar(0x8a877f, 0, .88).cruz(l / 2, 19.3, -.1, 1.5);
    });
    cal(.4).cara([[xt, 0, ta], [nx0, 0, ta], [nx0, 14.6, ta], [xt, 14.6, ta]], 0, [0, 0, -1]).cara([[xt, 0, tb], [nx0, 0, tb], [nx0, 14.6, tb], [xt, 14.6, tb]], 0, [0, 0, 1]).muros(rect(xt + .05, nx0 + 1, ta + .05, tb - .05), hondo, .1);
    o.pintar(0x8b8a84, TIPO.corrugado, .8, .1).dosAguas(xt + .2, (nx0 + nx1) / 2, ta, tb, 14.6, 3.7, .3, .2);
    // capillas de la calle 14 con tres miradores ocres
    const c0 = -27.5, c1 = -7;
    cal(.35).con(xt, 0, c0, 90, () => o.muro(c1 - c0, 11.4, []));
    o.pintar(0x8f8a80, TIPO.concreto, .93).tapa(rect(xt, nx0, c0, c1), 11.2);
    cal(.5).losa(rect(xt + .2, nx0, c0, c1), 11.2, 11.7, .25);
    o.muros(rect(xt + .04, nx0, c0, c1), hondo, .1);
    for (const z of [-11.4, -17, -22.6]) o.con(xt, 0, z, 90, () => mirador(o, 0, 3.6, 0, 7, 1.3, .7, 0));
    cal(.55).con(xt, 0, ta - 12, 90, () => o.muro(12, 8.4, [{ x: 3, y: 4, w: .9, h: 2.4, arco: 1, d: .3, fondo: vit, aro: oc, anchoAro: .16 }, { x: 6, y: 4, w: .9, h: 2.4, arco: 1, d: .3, fondo: vit, aro: oc, anchoAro: .16 }, { x: 9, y: 4, w: .9, h: 2.4, arco: 1, d: .3, fondo: vit, aro: oc, anchoAro: .16 }]));
    o.cara([[xt, 0, ta - 12], [nx0, 0, ta - 12], [nx0, 8.4, ta - 12], [xt, 8.4, ta - 12]], 0, [0, 0, -1]).muros(rect(xt + .04, nx0 + 1, ta - 11.96, ta), hondo, .1);
    o.pintar(0x8b8a84, TIPO.corrugado, .8, .1).cara([[xt - .3, 8.3, ta - 12.3], [xt - .3, 8.3, ta], [nx0, 10.4, ta], [nx0, 10.4, ta - 12.3]], 0, [0, 1, 0]);
    gris();
    for (const [z0, z1] of [[ta - 12, c1]]) o.con(xt - .06, hondo, z0, 90, () => o.muro(z1 - z0, 2.8 - hondo, []));
    // cuerpo que respalda el extremo oriental del frente
    cal(.3).prisma(rect(nx1, 19.9, -6, -1.2), 0, 11.2).muros(rect(nx1, 19.8, -5.9, -1.3), hondo, .1);
    // atrio
    o.pintar(0x9b968b, TIPO.placa, .88, 0, .06).caja(13, hondo, .75, 13.6, F - .02 - hondo, 3.8).caja(13, hondo, 2.9, 13.6, F - .16 - hondo, .7);
  }
  // Mirador vertical ocre con vidrio oscuro, colgado del muro (z = 0 del marco); giro para los que miran al ochave
  function mirador(o, x, y, z, alto, ancho, saca, giro) {
    o.con(x, y, z, giro, () => {
      const a = ancho / 2, oc = (k = .5) => o.pintar(0xbf9a62, 0, .82, 0, .08, k);
      oc(.4);
      for (const s of [-1, 1]) o.caja(s * (a - .12), .7, saca / 2 - .1, .24, alto - 1.3, saca + .2, false);
      o.caja(0, .5, saca / 2 - .1, ancho, .45, saca + .2, false).caja(0, alto - .85, saca / 2 - .1, ancho, .5, saca + .2, false).caja(0, alto - .35, saca / 2 - .15, ancho * .74, .3, saca, false).caja(0, .15, saca / 2 - .18, ancho * .7, .36, saca * .8, false).caja(0, alto * .52, saca - .02, ancho, .2, .14, false);
      o.pintar(0x263035, TIPO.vitral, .15, .4, .3, .4).caja(0, .9, saca / 2 - .1, ancho - .3, alto - 1.7, saca, false);
      oc(.6).caja(0, .9, saca - .08, .09, alto - 1.7, .1, false);
    });
  }
  // Puerta de reja ornamentada: bastidor, barrotes y aros
  function rejaPuerta(o, x, y, z, w, h) {
    o.con(x, y, z, 0, () => {
      o.pintar(0x5f5a4c, 0, .5, .55);
      for (const e of [-w / 2 + .05, 0, w / 2 - .05]) o.caja(e, 0, .06, .09, h, .07);
      for (const k of [.04, h * .32, h * .74, h - .08]) o.caja(0, k, .06, w, .08, .07, false);
      o.pintar(0x3a3a37, 0, .5, .5);
      for (let i = 1; i < 12; i++) if (i !== 6) o.caja(-w / 2 + w * i / 12, 0, .05, .025, h, .025);
      for (const s of [-1, 1]) for (const [k, r] of [[h * .16, .3], [h * .53, .42], [h * .87, .24]]) {
        const p = anillo(s * w / 4, k, r, 14);
        p.forEach((a, i) => { const b = p[(i + 1) % 14]; o.viga([a[0], a[1], .07], [b[0], b[1], .07], .03, .035); });
      }
    });
  }

  // ---------------------------------------------------------------- Alcaldía
  // Bloque de piedra crema: seis pisos de balcones hacia la plaza y, retirado detrás, un cuerpo más alto con remate escalonado.
  function alcaldia(o, suelo) {
    const cx = 1785.6, cz = 56.8, y0 = suelo(cx, cz);
    o.lugar(cx, y0, cz, 96.1);
    const terreno = (x, z) => suelo(...o.mundo(x, z)) - y0;
    const X0 = -29.1, X1 = 29.1, Z = 7.7, F = terreno(X0 - 1, Z) + PISO, hondo = terreno(X0, -Z) - 1.5 - F;
    const PB = 5.4, h = 3.2, H1 = PB + 6 * h, H2 = H1 + 8.4, XA = X0 + 5;
    const piedra = (k = .4) => o.pintar(0xbaad9a, TIPO.liso, .88, 0, .07, k), sombra = () => o.pintar(0x8a8070, 0, .9), blanco = () => o.pintar(0xd4d2c8, 0, .5, .2);
    const vid = estilo(0x49524f, TIPO.ventana, .14, .4, .36, .3), ciego = estilo(0xa69a86, TIPO.liso, .9, 0, .06, .8);
    // barandal blanco entre dos puntos de una fachada
    const barandal = (a, b, n) => {
      blanco();
      for (const e of [.42, .74, 1.06]) o.viga([a[0], a[1] + e, a[2]], [b[0], b[1] + e, b[2]], .05, .05);
      for (let k = 0; k <= n; k++) o.caja(a[0] + (b[0] - a[0]) * k / n, a[1], a[2] + (b[2] - a[2]) * k / n, .05, 1.08, .05);
    };
    // piso del pórtico: sigue el andén inclinado
    o.pintar(0x8b857a, TIPO.placa, .88, 0, .06);
    pisoSuelto(o, suelo, [X0 - 1.2, X0 + 3.2, -Z, Z], PISO, 3);

    o.con(0, F, 0, 0, () => {
      // --- balcones de la plaza, encajados entre dos muros laterales; el primero es más angosto y va retirado
      for (let i = 0; i < 6; i++) {
        const y = PB + i * h, xf = i ? X0 : X0 + 1, m = i ? .5 : 1.7, zb = Z - m;
        o.t = vid;
        o.cara([[X0 + 2.4, y + .1, -Z + .4], [X0 + 2.4, y + .1, Z - .4], [X0 + 2.4, y + h - .3, Z - .4], [X0 + 2.4, y + h - .3, -Z + .4]], [[0, i * 3 + .1], [14.4, i * 3 + .1], [14.4, i * 3 + 2.7], [0, i * 3 + 2.7]], [-1, 0, 0]);
        piedra(.5).caja((xf + X0 + 2.4) / 2, y - .4, 0, X0 + 2.4 - xf, .52, zb * 2, false);
        o.caja(X0 + 2.3, y + .12, 0, .3, .72, Z * 2 - .8);
        barandal([xf + .12, y + .1, -zb + .06], [xf + .12, y + .1, zb - .06], 14);
      }
      for (const s of [-1, 1]) piedra(.45).caja(X0 + 1.2, PB + h - .4, s * (Z - .25), 2.4, H1 - PB - h + 1.1, .5, false);
      piedra(.7).caja(X0 + 1.2, H1 - .3, 0, 2.4, 1, Z * 2 - 1, false);
      // planta libre: columnas, entrepiso y vidrieras al fondo
      for (let k = 0; k < 5; k++) piedra(.3).caja(X0 + .6, hondo, -Z + .6 + k * (Z * 2 - 1.2) / 4, .75, PB - .38 - hondo, .75);
      o.pintar(0xa39a85, 0, .9).tapa(rect(X0, X0 + 3.2, -Z, Z), PB - .38, false);
      o.pintar(0x3a4448, TIPO.malla, .08, .4, .6, .4).cara([[X0 + 3.2, hondo, -Z], [X0 + 3.2, hondo, Z], [X0 + 3.2, PB - .38, Z], [X0 + 3.2, PB - .38, -Z]], 0, [-1, 0, 0]);
      piedra(.6).caja(X0 + 2.9, 2.95, 0, .8, .4, Z * 2, false);
      puertas(o, X0 + 3.15, terreno(X0 + 3, 0) + PISO - F, 0, 4.4, 2.6, 90);

      // --- costados: muro lateral con ranuras, machón y dos columnas de ventanas
      for (const s of [1, -1]) o.con(s > 0 ? X0 : X1, 0, s * Z, s > 0 ? 0 : 180, () => {
        const L = X1 - X0, X = (a, b = a) => s > 0 ? [a, b] : [L - b, L - a]; // tramo medido desde la plaza
        const muroA = (a, b, y0, y1, k) => { const [p, q] = X(a, b); piedra(k).cara([[p, y0, 0], [q, y0, 0], [q, y1, 0], [p, y1, 0]], 0, [0, 0, 1]); };
        muroA(3.2, 6.2, hondo, H1 + .7, .45);
        muroA(2.4, 3.2, PB - .38, H1 + .7, .45);
        muroA(0, L, hondo, .3, .45);
        sombra();
        for (let i = 1; i < 6; i++) for (const e of [.75, 1.45]) { const [p, q] = X(2.6, 6); o.caja((p + q) / 2, PB + i * h + e, 0, q - p, .07, .05, false); }
        for (let i = 1; i < 6; i++) { const [p] = X(6); o.caja(p, PB + i * h + .75, 0, .07, .77, .05, false); }
        const [mp, mq] = X(6.2, 7.1);
        piedra(.55).caja((mp + mq) / 2, hondo, 0, .9, H1 + .8 - hondo, .9);
        // ventanas: dos columnas anchas y luego una retícula más sencilla
        const [vp, vq] = X(7.1, 17), vanos = [], ancho = vq - vp;
        for (let i = 0; i < 6; i++) for (const c of [.26, .74]) vanos.push({ x: ancho * c, y: PB + i * h + .95, w: 4.1, h: 1.95, d: .38, fondo: vid });
        for (const c of [.26, .74]) vanos.push({ x: ancho * c, y: 1.3, w: 4.1, h: 3, d: .38, fondo: vid });
        o.con(vp, 0, .28, 0, () => {
          piedra(.35).muro(ancho, H1 + .7, vanos);
          o.caja(ancho / 2, hondo, -.14, ancho, -hondo, .28).caja(ancho / 2, H1 + .55, -.1, ancho + .1, .2, .5, false);
          for (let i = 0; i < 6; i++) piedra(.75).caja(ancho / 2, PB + i * h + .62, .12, ancho - .2, .2, .5, false);
        });
        const [rp, rq] = X(17, L), resto = [], R = rq - rp, n = 8;
        for (let i = 1; i < 6; i++) for (let k = 0; k < n; k++) resto.push({ x: R / n * (k + .5), y: PB + i * h + .95, w: 3.9, h: 1.85, d: .3, fondo: vid });
        o.con(rp, 0, 0, 0, () => {
          piedra(.4).muro(R, H1 + .02, s > 0 ? resto : resto.slice(-n));
          for (let i = 1; i < 6; i++) if (s > 0 || i === 5) piedra(.7).caja(R / 2, PB + i * h + .66, .12, R, .18, .3, false);
        });
        // cuerpo alto: tres recuadros ciegos sobre ventanas, torre saliente y dos pisos corridos
        o.con(0, H1, 0, 0, () => {
          const [ap, aq] = X(5, 19), A = aq - ap, H = H2 - H1, rec = [];
          for (let k = 0; k < 3; k++) rec.push({ x: A * (k + .5) / 3, y: 3.5, w: 3.9, h: 3.7, d: .3, fondo: ciego }, { x: A * (k + .5) / 3, y: 1, w: 3.9, h: 1.95, d: .36, fondo: vid });
          o.con(ap, 0, 0, 0, () => piedra(.3).muro(A, H, rec));
          const [bp, bq] = X(19, 27.6), B = bq - bp, y0 = -2 * h - 1, tor = [];
          for (const c of [.28, .72]) tor.push({ x: B * c, y: H - y0 - .9, w: 2.7, h: .8, d: .3, fondo: vid }, { x: B * c, y: H - y0 - 5.1, w: 2.7, h: 3.7, d: .36, fondo: vid }, { x: B * c, y: H - y0 - 9.4, w: 2.7, h: 3.7, d: .22, fondo: ciego }, { x: B * c, y: H - y0 - 12.6, w: 2.7, h: 2.2, d: .34, fondo: vid });
          o.con(bp, y0, 1.1, 0, () => piedra(.5).muro(B, H + .7 - y0, tor));
          for (const x of [bp, bq]) piedra(.5).cara([[x, y0, 1.1], [x, y0, 0], [x, H + .7, 0], [x, H + .7, 1.1]], 0, [x === bp ? -1 : 1, 0, 0]);
          o.cara([[bp, H + .7, 1.1], [bq, H + .7, 1.1], [bq, H + .7, -1], [bp, H + .7, -1]], 0, [0, 1, 0]).cara([[bp, y0, 1.1], [bq, y0, 1.1], [bq, y0, 0], [bp, y0, 0]], 0, [0, -1, 0]);
          const [cp, cq] = X(27.6, L), C = cq - cp, alt = [];
          for (let i = 0; i < 2; i++) for (let k = 0; k < 6; k++) alt.push({ x: C / 6 * (k + .5), y: 1.1 + i * 3.5, w: 3.9, h: 2, d: .3, fondo: vid });
          o.con(cp, 0, 0, 0, () => { piedra(.4).muro(C, H, alt); for (let i = 0; i < 2; i++) piedra(.7).caja(C / 2, .8 + i * 3.5, .12, C, .18, .3, false); });
        });
        // baranda de la terraza
        const [tp, tq] = X(.2, 17);
        barandal([tp, H1 + .7, -.2], [tq, H1 + .7, -.2], 12);
      });
      barandal([X0 + .2, H1 + .7, -Z + .2], [X0 + .2, H1 + .7, Z - .2], 12);
      o.pintar(0x8d877a, TIPO.concreto, .94).tapa(rect(X0 + .1, XA + .1, -Z + .1, Z - .1), H1 + .5);

      // --- frente del cuerpo alto: tres recuadros ciegos y remate en gradas
      const g = [[0, 0], [2.6, .9], [4.9, 1.8], [10.6, .9], [13.2, 0], [15.4, 0]], H = H2 - H1, marcoAlto = [];
      const borde = [[0, 0], [15.4, 0], [15.4, H]];
      for (let i = g.length - 2; i > 0; i--) borde.push([g[i][0], H + (g[i][1])], [g[i][0], H + g[i - 1][1]]);
      const limpio = borde.filter((p, i) => !i || Math.hypot(p[0] - borde[i - 1][0], p[1] - borde[i - 1][1]) > .01);
      limpio.push([0, H]);
      for (let k = 0; k < 3; k++) marcoAlto.push({ x: 2.9 + k * 4.8, y: 2.5, w: 4.2, h: 3.4, d: .3, fondo: ciego });
      const contorno = limpio.filter((p, i) => !i || Math.hypot(p[0] - limpio[i - 1][0], p[1] - limpio[i - 1][1]) > .01);
      o.con(XA, H1, -Z, 90, () => piedra(.35).muro(15.4, H, marcoAlto, { contorno }));
      for (let i = 0; i < g.length - 1; i++) piedra(.35).caja(XA + .3, H2 - .3, -Z + (g[i][0] + g[i + 1][0]) / 2, .58, .3 + g[i][1] + .02, g[i + 1][0] - g[i][0]);
      for (let i = 0; i < g.length - 1; i++) o.pintar(0x6f6650, 0, .85).caja(XA + .3, H2 + g[i][1], -Z + (g[i][0] + g[i + 1][0]) / 2, .74, .1, g[i + 1][0] - g[i][0] + .1, false);
      piedra(.4).cara([[X1, hondo, -Z], [X1, hondo, Z], [X1, H2, Z], [X1, H2, -Z]], 0, [1, 0, 0]);
      piedra(.5).losa(rect(XA + .3, X1 - .3, -Z + .3, Z - .3), H2 - .2, H2 + .55, .3);
      o.pintar(0x8d877a, TIPO.concreto, .94).tapa(rect(XA + .3, X1, -Z, Z), H2 - .1);
      equipos(o, 14, 0, H2 - .1, [[0, 0, 5, 2.2, 4], [-9, 1, 2.6, 1.2, 2], [8, -2, 2, 1.4, 2]]);
      asta(o, XA - .5, H1 + .5, Z - .9, 9, null, 0, 0xcfcfca);

      // --- cuerpos vecinos de la misma sede: franja norte y bloque bajo del costado sur
      const Nv = rect(-26.9, 27.6, -14.4, -Z - .02);
      bloque(o, Nv, 0, 6 * h + PB - .6, 7, { vidrio: 0x49524f, banda: 0xb9ae96, vuelo: .1, ante: .45, luz: .25 });
      piedra(.4).muros(crecer(Nv, .1), hondo, .2);
    });
    const S = aLocal(o, [[1794, 78.6], [1793.6, 81.8], [1782.4, 80.6], [1782.8, 75.8], [1777.2, 75.2], [1778, 68.4], [1804, 71], [1803.2, 79.6]]);
    const ys = Math.max(...S.map(p => terreno(...p))), yb = Math.min(...S.map(p => terreno(...p)));
    bloque(o, S, yb + .4, ys + 9.6, 4, { vidrio: 0x24292b, banda: 0xb3aa95, vuelo: .1, ante: .5, luz: .25 });
    piedra(.4).muros(crecer(S, .1), yb - 1.4, yb + .6);
  }

  // ---------------------------------------------------------------- Palacio de Justicia
  // Machones de ladrillo rojo, bandas anchas de concreto estriado y un gran vacío de entrada bajo una losa de casetones.
  // La portada va sobre la calle 41 (dirección oficial y sombras de la foto). parches: enchape caído, solo después del sismo.
  function palacioJusticia(o, suelo, parches) {
    const lad = (k = .3) => o.pintar(0x91543f, TIPO.ladrillo, .9, 0, .05, k), conc = () => o.pintar(0x979488, TIPO.concreto, .93, 0, .03);
    const osc = estilo(0x2a3237, TIPO.ventana, .13, .45, .3, .5), h = 4;
    // banda de concreto: la textura se mide desde el remate
    const banda = (x0, x1, y0, y1, z0, z1) => {
      o.pintar(0xa19e92, TIPO.estriado, .94, 0, .03, .4);
      const v = [[0, y0 - y1], [1, y0 - y1], [1, 0], [0, 0]], uv = (a, b) => v.map(p => [p[0] ? b : a, p[1]]);
      o.cara([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], uv(x0, x1), [0, 0, 1]);
      for (const x of [x0, x1]) o.cara([[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], uv(z0, z1), [x === x0 ? -1 : 1, 0, 0]);
      conc().cara([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], 0, [0, 1, 0]).cara([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], 0, [0, -1, 0]);
    };
    const bandaPoli = (P, y0, y1, vuelo) => { const q = crecer(P, vuelo); o.pintar(0xa19e92, TIPO.estriado, .94, 0, .03, .4).muros(q, y0, y1, 1, y0 - y1); conc().tapa(q, y0, false).tapa(q, y1); };

    const cx = -315, cz = -162, y0 = suelo(cx, cz);
    o.lugar(cx, y0, cz, 5.3); // x hacia el norte, z hacia la calle 41
    const terreno = (x, z) => suelo(...o.mundo(x, z)) - y0;
    const F = Math.max(terreno(-12, 13), terreno(-4, 13), terreno(4, 13)) + 2.5, S = -25, L = 50.6, D = -15.7;
    const hondo = Math.min(terreno(S, 7), terreno(S, -9), terreno(25, 8), terreno(25, -9)) - 1.5 - F;
    // marco de la portada: x desde el extremo sur, z = 0 en el paño del muro ciego
    o.con(S, F, 7, 0, () => {
      if (parches) { // en las fotos: columna y viga a la vista a media altura del muro sur, y filo roto del machón de la entrada
        const trozo = (ps, z, tinta) => { tinta(); poligono(o, ps.map(p => [p[0], p[1], z]), [0, 0, 1]); };
        const bloqueT = () => o.pintar(0xa3603f, TIPO.ladrillo, .95, 0, 0, .7);
        trozo([[.5, 7.2], [1.1, 7.6], [1.9, 9.4], [4.6, 9.7], [5.6, 10.6], [5.9, 12.2], [4.4, 12.6], [.6, 12.8], [.3, 10]], .05, bloqueT);
        trozo([[.5, 6.6], [1.05, 7], [1.15, 12.7], [.45, 13.1]], .09, conc);
        trozo([[.45, 10.5], [5.6, 10.6], [5.9, 11.1], [5.5, 11.35], [.45, 11.3]], .1, conc);
        trozo([[4.7, 10.2], [5.5, 10.1], [5.7, 12.4], [4.9, 12.5]], .11, conc);
        o.con(12.5, 0, 1.77, 0, () => { trozo([[1.05, 4], [1.6, 4], [1.6, 12.4], [1.3, 12.2], [1.12, 10], [1.3, 8], [1, 6]], .05, conc); trozo([[.9, 17.8], [1.6, 17.8], [1.6, 14.9], [1.25, 15.2]], .05, conc); });
        // escombro de ladrillo barrido contra el muro
        for (let i = 0; i < 26; i++) o.pintar([0x9a4a34, 0xa85d44, 0x8f8b80][i % 3], 0, .95).con(.6 + 6 * rnd(i * 1.9), terreno(S + 1 + 6 * rnd(i * 1.9), 7.6 + rnd(i) * 1.2) + PISO - F, .5 + rnd(i) * 1.2, rnd(i * 5) * 180, () => o.caja(0, 0, 0, .12 + .3 * rnd(i * 3), .08 + .16 * rnd(i * 7), .1 + .2 * rnd(i * 4)));
        return;
      }
      const w = (x, y, a = 1.5, b = 1.4) => ({ x, y, w: a, h: b, d: .35, fondo: osc });
      // --- muro sur, casi ciego
      lad().muro(11.8, 16.1, [w(1.9, 12.9), w(8.2, 13.4, 1.3, .9), w(7.9, 8.8), w(8, 4.6)]);
      o.cara([[0, hondo, 0], [11.8, hondo, 0], [11.8, 0, 0], [0, 0, 0]], 0, [0, 0, 1]);
      for (const [a, b] of [[0, 1.5], [8.6, 11.8]]) lad().caja((a + b) / 2, 16.1, -.8, b - a, 4, 1.6);
      o.t = osc;
      o.cara([[1.5, 16.2, -1.6], [8.6, 16.2, -1.6], [8.6, 20, -1.6], [1.5, 20, -1.6]], 0, [0, 0, 1]);
      conc().cara([[1.5, 16.15, -1.6], [8.6, 16.15, -1.6], [8.6, 16.15, .1], [1.5, 16.15, .1]], 0, [0, 1, 0]);
      o.caja(5, 16.1, .02, 7.2, .16, .3, false);
      banda(2, 4.4, 16.9, 18.9, -1.5, .35);
      banda(7, 12.3, 11, 13.2, -.2, 1.9);
      // ranura de vidrio y machón junto al vacío
      o.t = osc;
      o.cara([[11.8, hondo, -.9], [12.5, hondo, -.9], [12.5, 20, -.9], [11.8, 20, -.9]], 0, [0, 0, 1]);
      conc();
      for (const y of [2.6, 6.8, 9.2]) o.caja(12.15, y, -.8, .7, 1.7, .2);
      lad().caja(13.3, hondo, .1, 1.6, 20 - hondo, 3.3).cara([[11.8, hondo, 0], [11.8, hondo, -.9], [11.8, 20, -.9], [11.8, 20, 0]], 0, [1, 0, 0]);

      // --- gran vacío: piso, puertas, balcones interiores y losa de casetones
      const V0 = 14.1, V1 = 29, zi = -10.5;
      o.pintar(0x8f7f6d, TIPO.placa, .85, 0, .1).cara([[V0, 0, zi], [V1, 0, zi], [V1, 0, 1.75], [V0, 0, 1.75]], 0, [0, 1, 0]);
      lad().cara([[V0, 0, zi], [V0, 0, 1.75], [V0, 15.4, 1.75], [V0, 15.4, zi]], 0, [1, 0, 0]).cara([[V1, 0, zi], [V1, 0, 1.75], [V1, 15.4, 1.75], [V1, 15.4, zi]], 0, [-1, 0, 0]);
      o.pintar(0x20272b, TIPO.malla, .1, .4, .45, .5).cara([[V0, 0, zi], [V1, 0, zi], [V1, 15.4, zi], [V0, 15.4, zi]], 0, [0, 0, 1]);
      o.pintar(0x39444a, TIPO.malla, .08, .4, .7, .2).cara([[V0, 0, -4.5], [V1, 0, -4.5], [V1, 3.2, -4.5], [V0, 3.2, -4.5]], 0, [0, 0, 1]);
      puertas(o, 21.5, 0, -4.4, 5.4, 2.7, 0);
      banda(V0, V1, 3.2, 4.6, -7, -3.9);
      banda(V0, V1, 7.6, 8.9, zi, -7.4);
      banda(V0, V1, 11.6, 12.9, zi, -7.4);
      o.pintar(0x5f5d55, TIPO.concreto, .95).cara([[V0, 15.9, zi], [V1, 15.9, zi], [V1, 15.9, 1.6], [V0, 15.9, 1.6]], 0, [0, -1, 0]);
      conc();
      for (let i = 1; i < 9; i++) o.caja(V0 + (V1 - V0) * i / 9, 15.25, (zi + 1.6) / 2, .26, .66, 1.6 - zi, false);
      for (let i = 1; i < 8; i++) o.caja((V0 + V1) / 2, 15.27, zi + (1.6 - zi) * i / 8, V1 - V0, .64, .26, false);
      banda(V0 - .1, V1 + .2, 15.3, 17.6, .2, 2.15);
      o.t = osc;
      o.cara([[V0, 17.6, .3], [V1, 17.6, .3], [V1, 20, .3], [V0, 20, .3]], 0, [0, 0, 1]);
      lad().caja(16, 17.6, .5, .9, 2.4, .9).caja(25.6, 17.6, .5, .9, 2.4, .9);

      // --- cuerpo norte: machones, vidriera curva, balcones de concreto y ventanas pequeñas
      for (const [a, b] of [[V1, 30.9], [35.7, 37.4], [43, 44.6], [49.2, L]]) lad().caja((a + b) / 2, hondo, .85, b - a, 20 - hondo, 2.4);
      lad(.35).cara([[30.9, hondo, .3], [35.7, hondo, .3], [35.7, 20, .3], [30.9, 20, .3]], 0, [0, 0, 1]);
      o.pintar(0x232b30, TIPO.malla, .08, .5, .4, .7).torno(33.3, 3.8, .3, [[2.2, 0], [2.2, 16.2]], 14, true, 0, 180);
      o.pintar(0x6d6f6c, 0, .55, .4);
      for (let i = 1; i <= 5; i++) o.torno(33.3, i * h - .3, .3, [[2.28, 0], [2.28, .42]], 14, true, 0, 180);
      conc().torno(33.3, 3.3, .3, [[0, 0], [2.3, .02], [2.3, .5]], 14, true, 0, 180);
      o.t = osc;
      o.cara([[37.4, .4, .2], [43, .4, .2], [43, 20, .2], [37.4, 20, .2]], 0, [0, 0, 1]);
      lad().cara([[37.4, hondo, .3], [43, hondo, .3], [43, .4, .3], [37.4, .4, .3]], 0, [0, 0, 1]);
      for (let i = 1; i < 5; i++) banda(37.4, 43, i * h - .35, i * h + 1.05, .2, 2.5);
      const cuadros = [];
      for (let i = 0; i < 5; i++) for (const x of [1.3, 3.3]) cuadros.push(w(x, i * h + 1.3, 1.2, 1.3));
      o.con(44.6, 0, 1.2, 0, () => lad().muro(4.6, 20, cuadros).cara([[0, hondo, 0], [4.6, hondo, 0], [4.6, 0, 0], [0, 0, 0]], 0, [0, 0, 1]));

      // --- costados y espalda: ladrillo con hileras de ventanas y una banda de concreto por piso de por medio
      const liso = l => {
        const n = Math.max(1, Math.round(l / 3.6)), q = [];
        for (let i = 0; i < 5; i++) for (let k = 0; k < n; k++) if (rnd(i * 5 + k * 3 + l) > .18) q.push(w(l / n * (k + .5), i * h + 1.2, 1.7, 1.5));
        lad(.4).muro(l, 20, q).cara([[0, hondo, 0], [l, hondo, 0], [l, 0, 0], [0, 0, 0]], 0, [0, 0, 1]);
        for (const y of [7.4, 15.4]) banda(.6, l - .6, y, y + 1.1, -.1, .5);
      };
      o.con(L, 0, 1.75, -90, () => liso(1.75 - D));
      o.con(L, 0, D, 180, () => liso(L));
      o.con(0, 0, D, 90, () => liso(-D));

      // --- corona de dos bandas y cubierta
      const C = rect(-.1, L + .1, D - .1, 1.9), cor = rect(.5, L - .5, D + .5, 1.2);
      bandaPoli(C, 20, 22.1, .55);
      bandaPoli(cor, 22.1, 23.5, 0);
      conc();
      for (let i = 0; i < 9; i++) o.caja(1.9 + i * .8, 19.6, -.7, .22, .42, 1.7, false);
      for (let i = 0; i < 10; i++) o.caja(V0 + .8 + i * 1.5, 19.65, 1.1, .22, .38, 1.5, false);
      equipos(o, 20, -8, 23.5, [[0, 0, 5, 2, 4], [12, 1, 3, 1.4, 3], [-10, 2, 2.4, 1.2, 2]]);

      // --- gradería de ladrillo hasta el andén, materas con pinos y bandera
      o.pintar(0xa08f7c, TIPO.placa, .88, 0, .05);
      const baja = Math.min(terreno(-14, 13), terreno(4, 13), terreno(-20, 13)) + PISO - F;
      escalinata(o, [9.4, 29.6, -.5, 2.4], -.01, baja, { s: 1, o: 1 }, .33);
      for (const [x, i] of [[11, 2], [15.4, 1], [18, 1], [25.6, 1], [28.8, 2]]) pino(o, x, -.01 - i * .33, 2 + i * .66, i);
      for (const x of [6.2, 1.6]) pino(o, x, terreno(S + x, 8.6) + PISO - F, 1.6, x);
      asta(o, 9.9, -.7, 1.4, 8.4, COLOMBIA, 20, 0x3b3d3e);
      o.pintar(0xb4b8b9, 0, .32, .75);
      for (const x of [14.4, 21.5]) baranda(o, [x, -.05, 2.6], [x, baja + .3, 2.6 + (-baja - .3) / .165 * .33], .9, 1, 1.6);
    });

    // --- bloque occidental, al interior de la manzana
    const W = [
      [[[-335.4, -164.2], [-336.6, -156.4], [-339.2, -156.6], [-341, -147.6], [-369.8, -155.6], [-371, -152.4], [-379.6, -153.8], [-377.4, -164], [-380.4, -165.2], [-379.6, -172], [-383.6, -172.4], [-382.2, -184.4], [-338.8, -176.6], [-340, -164.6]], 5],
      [[[-347.8, -194.6], [-350, -179.6], [-375.6, -183.2], [-371.8, -198]], 2]
    ];
    const yo = suelo(-355, -185);
    o.lugar(-360, yo, -166, 99.2);
    for (const [p, n] of W) {
      const P = aLocal(o, p), min = Math.min(...p.map(q => suelo(...q))) - yo - 1.5, k = 3.8, H = n * k, s = signo(P);
      if (!parches) {
        lad(.45).muros(P, min, .4);
        o.t = osc;
        o.muros(crecer(P, -1.1), .4, H, 3 / k);
      }
      P.forEach((a, i) => {
        const b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < 1.5) return;
        const [u, v] = s > 0 ? [b, a] : [a, b], m = Math.max(1, Math.round(l / 9)), paso = l / m; // recorrido con el exterior al frente
        for (let j = 0; j < m; j++) {
          const f = t => [u[0] + (v[0] - u[0]) * t / l, u[1] + (v[1] - u[1]) * t / l], A = f(j * paso), B = f(j * paso + paso * .46);
          if (!parches) {
            const vent = [];
            for (let q = 0; q < n; q++) vent.push({ x: paso * .23, y: q * k + 1.3, w: Math.min(1.5, paso * .24), h: 1.3, d: .3, fondo: osc });
            lad(.3).muroEntre(A, B, .3, H - .3, () => vent);
          } else if ((i + j) % 2 === 0) for (let q = 1; q < n; q++) { // enchape caído: marco de concreto y bloque a la vista
            const y = q * k + .2, g = Math.atan2(B[1] - A[1], B[0] - A[0]) / GRADO, w = Math.hypot(B[0] - A[0], B[1] - A[1]);
            if (rnd(i * 7 + j * 3 + q) < .35) continue;
            o.con(A[0], y, A[1], g, () => {
              const x1 = w * (.05 + rnd(q + i) * .1), x2 = w * .3, q1 = [[x1, 0], [x2, .3], [x2 * .93, 1.4], [x2 * 1.02, 2.5], [x2 * .8, 3.3], [x1 * 1.6, 3.1], [x1 * 1.1, 1.8]];
              o.pintar(0xa3603f, TIPO.ladrillo, .95, 0, 0, .7);
              const z = q1.map(t => o.vert([t[0], t[1], .07], [0, 0, 1], t[0], t[1]));
              for (const t of THREE.ShapeUtils.triangulateShape(q1.map(e => new THREE.Vector2(...e)), [])) o.tri(z[t[0]], z[t[1]], z[t[2]]);
              conc().cara([[x1 * 1.05, 2.45, .1], [x2 * .97, 2.45, .1], [x2 * .9, 2.95, .1], [x1 * 1.4, 2.95, .1]], 0, [0, 0, 1]);
            });
          }
        }
      });
      if (parches) continue;
      for (let q = 2; q < n; q += 2) bandaPoli(P, q * k - .7, q * k + .6, .05);
      bandaPoli(P, H - .8, H + 1.6, .3);
      conc();
      if (n > 2) o.caja(3, H + 1.6, 0, 9, 1.6, 7).caja(-10, H + 1.6, 1, 5, 1.2, 5);
    }
  }
  function pino(o, x, y, z, k) { // pino de matera
    o.pintar(0x96502f, 0, .85).torno(x, y, z, [[.2, 0], [.3, .42], [.26, .44]], 10);
    o.pintar(0x2c4522, 0, .95, 0, 0, rnd(k)).torno(x, y + .4, z, [[.08, 0], [.4, .2], [.33, .75], [.17, 1.3], [0, 1.8 + .3 * rnd(k * 3)]], 9, false);
  }

  // ---------------------------------------------------------------- iglesias
  // Costado de una nave: muro con ventanas, contrafuertes escalonados, zócalo y cornisa. Marco: x a lo largo, z hacia afuera
  function costadoNave(o, L, h, hondo, n, muro, trazo, ven, contra = 1) {
    o.t = muro;
    o.muro(L, h, Array.from({ length: n }, (_, i) => ({ ...ven, x: L / n * (i + .5) })));
    o.t = trazo;
    o.caja(L / 2, hondo, .04, L, .8 - hondo, .24).caja(L / 2, h - .42, .1, L, .42, .5, false).caja(L / 2, h - .8, .02, L, .16, .2, false);
    if (contra) for (let i = 0; i <= n; i++) {
      placa(o, L * i / n, [[0, hondo], [contra, hondo], [contra, h * .46], [0, h * .62]], .66);
      placa(o, L * i / n, [[0, h * .4], [contra * .52, h * .4], [contra * .52, h * .8], [0, h * .93]], .56);
    }
  }
  // Pináculo: fuste cuadrado y remate piramidal
  function pinaculo(o, x, y, z, a, h) {
    o.caja(x, y, z, a, h * .42, a).caja(x, y + h * .4, z, a * 1.3, h * .06, a * 1.3, false).torno(x, y + h * .46, z, [[a * .62, 0], [0, h * .54]], 4, false, 45);
  }
  function escalonesIglesia(o, x0, x1, z, F, terreno) { // gradas frente a la portada, medidas hasta el andén
    const baja = Math.min(terreno(x0), terreno(x1)) - F;
    if (baja < -.05) escalinata(o, [x0, x1, z - 1.6, z + .9], -.02, baja, { s: 1, o: 1, e: 1 }, .34, .16);
  }

  // ---------------------------------------------------------------- Iglesia del Claret: neogótica, con torre al occidente
  function claret(o, suelo) {
    const y0 = suelo(1227.2, -32.5);
    o.lugar(1227.2, y0, -32.5, 185.7); // x hacia el parque, z hacia el occidente
    const terreno = (x, z) => suelo(...o.mundo(x, z)) - y0;
    const W = 20.8, L = 52.4, F = Math.max(terreno(1, -9), terreno(1, 0), terreno(1, 9)) + PISO + .5;
    const hondo = Math.min(terreno(1, 10), terreno(1, -10), terreno(-L, 10), terreno(-L, -10)) - 1.5 - F;
    const muro = estilo(0xd2c08c, 0, .87, 0, .16, .35), piedra = estilo(0x9b9581, 0, .88, 0, .08, .6), vit = estilo(0x2c3a42, TIPO.vitral, .18, .35, .4), hueco = estilo(0x1b1d1e, 0, .9), puerta = estilo(0x4a2f1f, TIPO.puerta, .68);
    const h = 11.4, cumbre = 7.2, za = -W / 2, zb = za + 13.9, zm = (za + zb) / 2; // la nave ocupa el costado oriental de la huella
    const ven = { y: 2.6, w: 1.35, h: 6.6, arco: 2, d: .4, fondo: vit, aro: piedra, anchoAro: .2 };
    o.con(0, F, 0, 0, () => {
      o.con(0, 0, za, 180, () => costadoNave(o, L, h, hondo, 9, muro, piedra, ven, 1.05));
      // nave lateral de occidente, más baja
      o.con(-L, 0, W / 2, 0, () => costadoNave(o, L - 6.6, 7.2, hondo, 8, muro, piedra, { ...ven, y: 1.8, h: 4 }, .8));
      o.t = muro;
      o.cara([[-L, h - 5, zb], [0, h - 5, zb], [0, h, zb], [-L, h, zb]], 0, [0, 0, 1]);
      o.con(-L, 0, za, 90, () => { o.t = muro; o.muro(13.9, h, [], { contorno: [[0, hondo], [13.9, hondo], [13.9, h], [6.95, h + cumbre], [0, h]] }).cara([[13.9, hondo, 0], [W, hondo, 0], [W, 7.2, 0], [13.9, 7.2, 0]], 0, [0, 0, 1]); });
      o.pintar(0x7d4c3a, TIPO.teja, .9).dosAguas(-L, -.5, za, zb, h, cumbre, .55);
      o.cara([[-L - .2, 7, W / 2 + .4], [-6.4, 7, W / 2 + .4], [-6.4, 9.6, zb], [-L - .2, 9.6, zb]], 0, [0, 1, 0]);

      // --- fachada, vista desde el parque: x de occidente a oriente
      o.con(0, 0, W / 2, -90, () => {
        const x0 = 6.9, N = 13.9, m = x0 + N / 2;
        o.con(x0, 0, 0, 0, () => {
          o.t = muro;
          o.muro(N, h, [
            { x: N / 2, y: 0, w: 3.3, h: 6.4, arco: 2, d: 1.1, fondo: puerta, marco: piedra, aro: piedra, anchoAro: .55 },
            { x: N / 2, y: 10.7, w: 3.1, oculo: 1, d: .45, fondo: vit, aro: piedra, anchoAro: .4 },
            { x: 2.5, y: 2.2, w: 1.25, h: 5.6, arco: 2, d: .42, fondo: vit, aro: piedra, anchoAro: .24 }, { x: N - 2.5, y: 2.2, w: 1.25, h: 5.6, arco: 2, d: .42, fondo: vit, aro: piedra, anchoAro: .24 },
            { x: N / 2, y: 14, w: .75, h: 2, arco: 2, d: .35, fondo: hueco, aro: piedra, anchoAro: .16 }
          ], { contorno: [[0, 0], [N, 0], [N, h], [N / 2, h + cumbre], [0, h]] });
          o.t = piedra;
          o.caja(N / 2, hondo, .02, N, -hondo, .3);
          for (const x of [N / 2 - 1.9, N / 2 - 1.55, N / 2 + 1.55, N / 2 + 1.9]) o.tubo([x, 0, .16], [x, 3.6, .16], .11, .11, 8).caja(x, 3.5, .16, .3, .22, .3, false).caja(x, 0, .16, .32, .3, .32);
          // gablete de la portada y calados del rosetón
          o.viga([N / 2 - 2.6, 5.2, .22], [N / 2, 8.5, .22], .34, .34).viga([N / 2 + 2.6, 5.2, .22], [N / 2, 8.5, .22], .34, .34).cruz(N / 2, 8.5, .22, 1.1);
          for (let i = 0; i < 8; i++) { const g = i * 45 * GRADO; o.viga([N / 2 + Math.cos(g) * .5, 10.7 + Math.sin(g) * .5, -.3], [N / 2 + Math.cos(g) * 1.52, 10.7 + Math.sin(g) * 1.52, -.3], .12, .1); }
          const r = anillo(N / 2, 10.7, .5, 12);
          r.forEach((p, i) => { const q = r[(i + 1) % 12]; o.viga([p[0], p[1], -.3], [q[0], q[1], -.3], .1, .12); });
          // machones con pináculo, cornisas y piñón con frondas
          for (const x of [.35, 4.55, N - 4.55, N - .35]) {
            placa(o, x, [[0, hondo], [.95, hondo], [.95, 5.4], [0, 7]], .72);
            placa(o, x, [[0, 5], [.5, 5], [.5, h - 1.6], [0, h - .4]], .6);
          }
          for (const x of [.35, N - .35]) pinaculo(o, x, h - .2, .1, .7, 3.4);
          for (const s of [-1, 1]) {
            o.viga([N / 2 + s * (N / 2 + .25), h - .25, .05], [N / 2, h + cumbre + .15, .05], .7, .45);
            for (let i = 1; i < 9; i++) { const t = i / 9; o.con(N / 2 + s * N / 2 * (1 - t), h + cumbre * t + .25, .1, 0, () => o.torno(0, 0, 0, [[.05, 0], [.2, .22], [0, .46]], 5, false)); }
          }
          o.caja(N / 2, h + cumbre, .05, .8, .7, .8, false).cruz(N / 2, h + cumbre + .6, .05, 2.5);
          o.t = muro;
          o.cara([[0, h - 1, -.7], [N, h - 1, -.7], [N / 2, h + cumbre, -.7]], 0, [0, 0, -1]);
        });
        o.pintar(0x8b867a, TIPO.placa, .9, 0, .05);
        escalonesIglesia(o, m - 4.2, m + 4.2, .3, F, x => terreno(4.5, W / 2 - x) + PISO);

        // --- torre: portillo, lancetas pareadas, cuerpo octogonal con relojes y aguja con frondas
        const tx = 3.35, a = 3.1, cz = -a + .55, R = rect(tx - a, tx + a, cz - a, cz + a);
        const cuerpo = (y0, y1, vanos) => { for (let k = 0; k < 4; k++) o.con(tx, y0, cz, k * 90, () => o.con(-a, 0, a, 0, () => { o.t = muro; o.muro(a * 2, y1 - y0, vanos(k)); })); };
        cuerpo(0, 8.4, k => k ? [{ x: a, y: 3, w: 1.1, h: 3.6, arco: 2, d: .4, fondo: vit, aro: piedra, anchoAro: .2 }] : [{ x: a, y: 0, w: 1.5, h: 3.4, arco: 2, d: .6, fondo: puerta, aro: piedra, anchoAro: .3 }, { x: a, y: 5, w: .9, h: 2.2, arco: 2, d: .4, fondo: vit, aro: piedra, anchoAro: .18 }]);
        cuerpo(8.4, 16.2, () => [-1, 1].map(e => ({ x: a + e * .98, y: 1.3, w: 1.15, h: 5.2, arco: 2, d: .5, fondo: hueco, aro: piedra, anchoAro: .2 })));
        o.pintar(0x6d675a, 0, .9);
        for (let k = 0; k < 4; k++) o.con(tx, 8.4, cz, k * 90, () => { for (const e of [-.98, .98]) for (let i = 0; i < 9; i++) o.cara([[e - .55, 1.4 + i * .42, a - .1], [e + .55, 1.4 + i * .42, a - .1], [e + .55, 1.68 + i * .42, a - .38], [e - .55, 1.68 + i * .42, a - .38]], 0, [0, .5, 1]); });
        o.t = piedra;
        o.muros(crecer(R, .16), hondo, .9);
        for (const y of [8.1, 15.9]) o.losa(R, y, y + .5, .3);
        o.losa(R, 16.4, 16.9, .55).tapa(crecer(R, .5), 16.9);
        for (let k = 0; k < 4; k++) o.con(tx, 0, cz, k * 90, () => { for (let i = 0; i < 9; i++) o.caja(-a + .35 + i * (2 * a - .7) / 8, 15.55, a + .12, .2, .36, .28, false); });
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) { o.caja(tx + sx * a, hondo, cz + sz * a, 1, 7.6 - hondo, 1).caja(tx + sx * a, 7.6, cz + sz * a, .8, 8.1, .8); pinaculo(o, tx + sx * (a - .1), 16.9, cz + sz * (a - .1), .62, 3); }
        const ap = 2.55, y1 = 16.9, y2 = 24.4;
        o.t = muro;
        octogono(o, tx, y1, cz, ap, y2 - y1, i => i % 2 ? [] : [{ x: ap * .414, y: 1.5, w: .85, h: 4.6, arco: 2, d: .4, fondo: hueco, aro: piedra, anchoAro: .14 }]);
        for (let i = 1; i < 8; i += 2) { const g = i * 45, q = g * GRADO; o.con(tx + Math.cos(q) * ap, y1 + 3.7, cz + Math.sin(q) * ap, g - 90, () => reloj(o, .82, 24)); }
        o.t = piedra;
        o.losa(octo(tx, cz, ap), y1 + 1, y1 + 1.25, .12).losa(octo(tx, cz, ap), y2 - .5, y2 + .1, .4).tapa(octo(tx, cz, ap + .4), y2 + .1);
        for (let i = 0; i < 8; i++) {
          const g = (22.5 + i * 45) * GRADO, f = i * 45 * GRADO;
          pinaculo(o, tx + Math.cos(g) * 2.75, y2 + .1, cz + Math.sin(g) * 2.75, .3, 2.3);
          o.con(tx + Math.cos(f) * 2.3, y2 + .1, cz + Math.sin(f) * 2.3, i * 45 - 90, () => poligono(o, [[-.75, 0, 0], [.75, 0, 0], [0, 1.9, -.25]], [0, .2, 1]));
        }
        o.pintar(0x8b8571, TIPO.placa, .85, 0, 0, .5).torno(tx, y2 + .1, cz, [[2.3, 0], [1.35, 4.4], [.28, 11.4]], 8, false, 22.5);
        o.t = piedra;
        for (let i = 0; i < 8; i++) { const g = (22.5 + i * 45) * GRADO, c = Math.cos(g), s = Math.sin(g); for (let j = 1; j < 14; j++) { const y = j * .8, r = y < 4.4 ? 2.3 - .95 * y / 4.4 : 1.35 - 1.07 * (y - 4.4) / 7; o.torno(tx + c * (r + .06), y2 + .1 + y, cz + s * (r + .06), [[.03, 0], [.13, .13], [0, .3]], 4, false); } }
        o.torno(tx, y2 + 11.4, cz, [[.5, 0], [.55, .2], [.3, .45], [.24, 1], [.34, 1.3], [.2, 1.8], [.17, 2.05], [0, 2.3]], 8);
      });

      // --- cúpula gris del crucero
      const dx = -45, dz = 3.1;
      o.t = muro;
      o.muros(octo(dx, dz, 4.7), 4, 9.45);
      octogono(o, dx, 9.4, dz, 4.7, 5.8, (i, w) => [{ x: w / 2, y: 2, w: 1.3, h: 2.9, arco: 2, d: .3, fondo: vit, aro: piedra, anchoAro: .16 }]);
      o.t = piedra;
      o.losa(octo(dx, dz, 4.7), 15, 15.5, .35);
      domoNervado(o, dx, 15.5, dz, 4.9, 4.1, 8, 0x7f8687, (r, y) => o.pintar(0x7f8687, 0, .6, .3).torno(dx, y - .2, dz, [[.75, 0], [.75, 1.5], [.95, 1.6], [.1, 2.6]], 8).cruz(dx, y + 2.3, dz, 1.4, 90));
    });
  }

  // ---------------------------------------------------------------- Iglesia San José
  // Se conocen la huella, el ábside occidental y que la aguja central cayó con el sismo. La forma de la fachada es una aproximación.
  function sanJose(o, suelo, conAguja) {
    const y0 = suelo(2004.6, 609.6);
    o.lugar(2004.6, y0, 609.6, 106.3); // x hacia la calle 15
    const terreno = (x, z) => suelo(...o.mundo(x, z)) - y0;
    const X0 = 2.7, X1 = 50.2, ZA = -12.4, ZB = 11.4, zm = -.5, F = Math.max(terreno(X1 + 1, ZA), terreno(X1 + 1, zm), terreno(X1 + 1, ZB)) + PISO + .45;
    const hondo = Math.min(terreno(X0, ZA), terreno(X0, ZB), terreno(-2, 0)) - 1.5 - F;
    const muro = estilo(0xcdc3ae, 0, .87, 0, .1, .35), piedra = estilo(0xa39b8a, 0, .88, 0, .06, .6), vit = estilo(0x33424a, TIPO.vitral, .2, .35, .3), hueco = estilo(0x1d1f20, 0, .9), puerta = estilo(0x4a3022, TIPO.puerta, .7);
    const ha = 7.4, hn = 12.6, cumbre = 3.8, zc = 6.3, L = X1 - X0;
    o.con(0, F, 0, 0, () => {
      // naves laterales con contrafuertes, y nave central con ventanas altas
      const ven = { y: 2.2, w: 1.4, h: 3.8, arco: 1, d: .38, fondo: vit, aro: piedra, anchoAro: .2 };
      o.con(X1, 0, ZA, 180, () => costadoNave(o, L, ha, hondo, 8, muro, piedra, ven, .85));
      o.con(X0, 0, ZB, 0, () => costadoNave(o, L, ha, hondo, 8, muro, piedra, ven, .85));
      for (const s of [-1, 1]) {
        const z = zm + s * zc, e = s < 0 ? ZA - .45 : ZB + .45;
        o.pintar(0x7f4d3a, TIPO.teja, .9).cara([[X0 - .3, ha - .15, e], [X1 - .4, ha - .15, e], [X1 - .4, ha + 2, z], [X0 - .3, ha + 2, z]], 0, [0, 1, 0]);
        o.t = muro;
        o.con(s < 0 ? X1 : X0, ha + 1.6, z, s < 0 ? 180 : 0, () => o.muro(L, hn - ha - 1.6, Array.from({ length: 8 }, (_, i) => ({ x: L / 8 * (i + .5), y: .9, w: 1.3, h: 2, arco: 1, d: .3, fondo: vit }))));
        o.t = piedra;
        o.caja((X0 + X1) / 2, hn - .4, z, L, .4, .5, false);
      }
      o.pintar(0x7f4d3a, TIPO.teja, .9).dosAguas(X0, X1 - .4, zm - zc, zm + zc, hn, cumbre, .5);
      // muro posterior: una ventana en cada nave lateral, óculo y pilastras
      o.con(X0, 0, ZA, 90, () => {
        const a = zm - zc - ZA, b = a + zc * 2, w = ZB - ZA, c = (a + b) / 2;
        o.t = muro;
        o.muro(w, hn, [{ ...ven, x: a / 2 }, { ...ven, x: (b + w) / 2 }, { x: c, y: 12.6, w: 1.7, oculo: 1, d: .4, fondo: vit, aro: piedra, anchoAro: .3 }], { contorno: [[0, hondo], [w, hondo], [w, ha], [b, ha + 2], [b, hn], [c, hn + cumbre], [a, hn], [a, ha + 2], [0, ha]] });
        o.t = piedra;
        o.caja(w / 2, hondo, .04, w, .8 - hondo, .24);
        for (const [x, y] of [[.35, ha], [a, hn], [b, hn], [w - .35, ha]]) o.caja(x, hondo, .1, .7, y - hondo - .3, .5).caja(x, y - .5, .12, .95, .4, .62, false);
        for (const [p, q] of [[[a, hn], [c, hn + cumbre]], [[b, hn], [c, hn + cumbre]], [[0, ha], [a, ha + 2]], [[w, ha], [b, ha + 2]]]) o.viga([p[0], p[1] - .1, .1], [q[0], q[1] - .1, .1], .4, .3);
      });
      // ábside semicircular
      o.t = muro;
      o.torno(X0, hondo, 1.2, [[5.2, 0], [5.2, 9 - hondo]], 18, true, 90, 180);
      o.t = piedra;
      o.torno(X0, 8.6, 1.2, [[5.2, 0], [5.55, .1], [5.55, .45], [5.2, .5]], 18, true, 90, 180);
      o.pintar(0x7f4d3a, TIPO.teja, .9).torno(X0, 9, 1.2, [[5.6, 0], [0, 2.6]], 18, true, 90, 180);
      for (const g of [40, 90, 140]) o.con(X0, hondo, 1.2, g, () => { // ventanales del ábside entre contrafuertes
        o.t = muro;
        o.con(-1, 0, 5.62, 0, () => o.muro(2, 7.6 - hondo, [{ x: 1, y: 2.4 - hondo, w: 1.2, h: 3.9, arco: 1, d: .3, fondo: vit, aro: piedra, anchoAro: .2 }]));
        o.t = piedra;
        for (const e of [-1.1, 1.1]) o.caja(e, 0, 5.4, .36, 7.4 - hondo, 1.1);
        o.caja(0, 7.4 - hondo, 5.35, 2.7, .3, 1.1, false);
      });

      // --- fachada hacia la calle 15: x de sur a norte
      o.con(X1, 0, ZB, -90, () => {
        const w = ZB - ZA, c = ZB - zm, a = c - zc - .3, b = c + zc + .3;
        o.t = muro;
        o.muro(w, 14.4, [
          { x: c, y: 0, w: 3.2, h: 6, arco: 1, d: 1, fondo: puerta, marco: piedra, aro: piedra, anchoAro: .5 },
          { x: 2.9, y: 0, w: 2, h: 4.2, arco: 1, d: .7, fondo: puerta, marco: piedra, aro: piedra, anchoAro: .34 }, { x: w - 2.9, y: 0, w: 2, h: 4.2, arco: 1, d: .7, fondo: puerta, marco: piedra, aro: piedra, anchoAro: .34 },
          { x: c, y: 9.9, w: 2.9, oculo: 1, d: .45, fondo: vit, aro: piedra, anchoAro: .36 },
          { x: c - 4.3, y: 7.6, w: 1.1, h: 3.4, arco: 1, d: .4, fondo: vit, aro: piedra, anchoAro: .2 }, { x: c + 4.3, y: 7.6, w: 1.1, h: 3.4, arco: 1, d: .4, fondo: vit, aro: piedra, anchoAro: .2 }
        ], { contorno: [[0, 0], [w, 0], [w, 8.4], [b, 10.8], [b, 14.4], [a, 14.4], [a, 10.8], [0, 8.4]] });
        o.t = piedra;
        o.caja(w / 2, hondo, .02, w, -hondo, .3);
        // el zócalo se corta en las tres puertas: si pasa de largo queda un muro de 70 cm atravesado en la entrada
        for (const [p, q] of [[0, 1.5], [4.3, c - 2.15], [c + 2.15, w - 4.3], [w - 1.5, w]]) o.caja((p + q) / 2, 0, .02, q - p, .7, .3);
        for (const [x, y] of [[.4, 8], [a + .4, 14], [c - 2.6, 14], [c + 2.6, 14], [b - .4, 14], [w - .4, 8]]) o.caja(x, .7, .14, .75, y - .7, .42).caja(x, y - .5, .16, 1, .5, .6, false).caja(x, .7, .16, .95, .5, .56);
        o.caja(w / 2, 6.6, .12, w, .34, .5, false).caja(c, 14.1, .1, b - a + .5, .5, .9, false);
        for (const [p, q] of [[[-.2, 8.5], [a, 10.9]], [[w + .2, 8.5], [b, 10.9]]]) o.viga([p[0], p[1], 0], [q[0], q[1], 0], .7, .34);
        for (let i = 0; i < 8; i++) { const g = i * 45 * GRADO; o.viga([c + Math.cos(g) * .4, 9.9 + Math.sin(g) * .4, -.3], [c + Math.cos(g) * 1.45, 9.9 + Math.sin(g) * 1.45, -.3], .1, .1); }
        o.t = muro;
        for (const [p, q] of [[a, 1], [b, -1]]) o.cara([[p, 10, 0], [p, 10, -4], [p, 14.4, -4], [p, 14.4, 0]], 0, [-q, 0, 0]);
        o.cara([[a, 10, -.8], [b, 10, -.8], [b, 14.4, -.8], [a, 14.4, -.8]], 0, [0, 0, -1]);
        o.pintar(0x8b867a, TIPO.placa, .9, 0, .05);
        escalonesIglesia(o, 1.4, w - 1.4, .3, F, x => terreno(X1 + 3.4, ZB - x) + PISO);
        // torre central: base, campanario y aguja
        const r = 2.9, cz = -r + .5, R = rect(c - r, c + r, cz - r, cz + r);
        for (let k = 0; k < 4; k++) o.con(c, 13, cz, k * 90, () => o.con(-r, 0, r, 0, () => { o.t = muro; o.muro(r * 2, 7.4, [-1, 1].map(e => ({ x: r + e * 1.05, y: 2.3, w: 1.2, h: 3.7, arco: 1, d: .5, fondo: hueco, aro: piedra, anchoAro: .2 }))); }));
        o.t = piedra;
        o.losa(R, 14.4, 14.9, .25).losa(R, 19.9, 20.5, .45).tapa(crecer(R, .4), 20.45);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) { o.caja(c + sx * r, 13.4, cz + sz * r, .7, 6.5, .7); if (conAguja || sx + sz !== 0) pinaculo(o, c + sx * (r - .1), 20.5, cz + sz * (r - .1), .55, 2.4); }
        if (conAguja) {
          o.pintar(0x6f7678, TIPO.lamina, .7, .15).torno(c, 20.45, cz, [[2.75, 0], [1.7, 4.2], [.14, 13]], 8, false, 22.5);
          o.t = piedra;
          o.torno(c, 33.3, cz, [[.12, 0], [.3, .2], [.12, .5]], 8).cruz(c, 33.8, cz, 2);
        } else { // la aguja se partió: queda el arranque roto con su armazón
          const s = y => octo(c, cz, 2.7 - y * .2).map((p, i) => [p[0], 20.45 + y * (.35 + rnd(i * 3.7) * 1.1), p[1]]);
          o.pintar(0x6f7678, TIPO.lamina, .78, .1).trama([octo(c, cz, 2.6).map(p => [p[0], 20.45, p[1]]), s(1.9)]);
          o.pintar(0x4d3c2e, 0, .95);
          for (let i = 0; i < 11; i++) { const g = i * 33 * GRADO, q = 1.1 + rnd(i) * 1.2; o.viga([c + Math.cos(g) * q, 20.5, cz + Math.sin(g) * q], [c + Math.cos(g + 1) * q * .7, 21.2 + rnd(i * 2) * 1.9, cz + Math.sin(g + 1) * q * .7], .15, .15); }
          o.pintar(0x837c6d, 0, .95);
          for (let i = 0; i < 22; i++) o.con(c - 2 + 4 * rnd(i * 1.3), 20.45, cz - 2 + 4 * rnd(i * 2.9), rnd(i) * 180, () => o.caja(0, 0, 0, .2 + .4 * rnd(i * 5), .12 + .2 * rnd(i * 7), .2 + .3 * rnd(i * 3)));
        }
      });
    });
  }

  // ---------------------------------------------------------------- Teatro Santiago Londoño y bloque del Fiducentro
  // No se encontraron fotos de la fachada: el volumen curvo sale de la huella anterior al sismo y el tratamiento es una aproximación.
  function teatro(o, suelo) {
    const p = [[1697.8, 596.2], [1707, 517.2], [1721.8, 518.8], [1733.4, 524.4], [1757.6, 527.4], [1762.2, 523.6], [1778.2, 525.4], [1784.4, 533.6], [1782.8, 549.6], [1778.6, 552.8], [1775.8, 578.6], [1778.8, 582.4], [1776.2, 604.6]];
    const y0 = suelo(1745, 522);
    o.lugar(1752, y0, 555, 96.6);
    const P = aLocal(o, p), base = Math.min(...p.map(q => suelo(...q))) - y0 - 1.5;
    zocalo(o, P, base, .1);
    bloque(o, P, 0, 10.4, 3, { banda: 0xb9b3a4, tipoBanda: TIPO.panel, vuelo: .15, ante: .52, luz: .2, cubierta: 0x8e8c86 });
    equipos(o, -20, 14, 10.6, [[0, 0, 5, 2, 4], [9, 8, 3, 1.4, 3], [-9, -12, 6, 1.8, 3]]);

    // --- sala: tambor curvo con aletas verticales sobre un vestíbulo de vidrio
    const T = [[1743.5, 539.4], [1763.7, 564.3], [1778.6, 552.9], [1781.9, 550.4], [1784.1, 541.4], [1783.8, 532], [1778.1, 525.9], [1770.7, 523.9], [1762, 524.5]];
    const Q = aLocal(o, T), F = Math.min(...[[1783, 534], [1777, 526], [1768, 524.5]].map(q => suelo(...q))) - y0 + PISO + .5, s = signo(Q), A = crecer(Q, .5);
    const crema = (k = .4) => o.pintar(0xbdb19a, TIPO.liso, .88, 0, .06, k), claro = () => o.pintar(0xcbc1ac, TIPO.liso, .86, 0, .07);
    const y1 = F + 4.4, y2 = F + 13.2;
    o.pintar(0x7f7a70, TIPO.placa, .9, 0, .05).muros(A, base, F).tapa(crecer(Q, 2.2), F).muros(crecer(Q, 2.2), base, F);
    o.pintar(0x39444a, TIPO.malla, .08, .4, .35, .5).muros(crecer(Q, -.6), F, y1);
    crema(.4).muros(A, y1, y2);
    o.pintar(0x9a917d, TIPO.concreto, .92).tapa(A, y1, false).tapa(A, y2 - .5);
    claro().losa(A, y2 - .9, y2 + .3, .3).losa(A, y1 - .1, y1 + .5, .18);
    A.forEach((a, i) => { // aletas y columnas a lo largo del borde
      const b = A[(i + 1) % A.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 1.25)), g = Math.atan2(b[1] - a[1], b[0] - a[0]) / GRADO;
      const calle = i >= 2; // solo el frente curvo da a la calle
      if (!calle) return;
      o.con(a[0], 0, a[1], s > 0 ? g + 180 : g, () => {
        const d = s > 0 ? -1 : 1;
        claro();
        for (let k = 0; k < n; k++) o.caja(d * (k + .5) * l / n, y1 + .5, .26, .2, y2 - y1 - 1.4, .55, false);
        o.pintar(0x8f8877, TIPO.concreto, .9);
        for (let k = 0; k < Math.max(1, Math.round(l / 4)); k++) o.tubo([d * (k + .5) * l / Math.max(1, Math.round(l / 4)), F, -.35], [d * (k + .5) * l / Math.max(1, Math.round(l / 4)), y1, -.35], .24, .24, 12);
      });
    });
    // marquesina curva sobre la entrada
    const M = crecer(Q, 2.5), I = A;
    for (let i = 4; i < 8; i++) {
      const a = I[i], b = I[i + 1], c = M[i + 1], d = M[i];
      claro().trama([[[a[0], y1 - .75, a[1]], [b[0], y1 - .75, b[1]], [c[0], y1 - .75, c[1]], [d[0], y1 - .75, d[1]]], [[a[0], y1 - .35, a[1]], [b[0], y1 - .35, b[1]], [c[0], y1 - .35, c[1]], [d[0], y1 - .35, d[1]]]], true);
    }
    // caja escénica ciega
    const c = Q.reduce((q, r) => [q[0] + r[0] / Q.length, q[1] + r[1] / Q.length], [0, 0]), u = [Q[1][0] - Q[0][0], Q[1][1] - Q[0][1]], lu = Math.hypot(...u), e = [u[0] / lu, u[1] / lu], n = [-e[1], e[0]];
    const lado = Math.sign((c[0] - Q[0][0]) * n[0] + (c[1] - Q[0][1]) * n[1]), pt = (a, b) => [Q[0][0] + e[0] * a + n[0] * b * lado, Q[0][1] + e[1] * a + n[1] * b * lado];
    const E = [pt(5, 1), pt(lu - 5, 1), pt(lu - 5, 12), pt(5, 12)];
    crema(.7).muros(E, y2 - 1, F + 19.5).tapa(E, F + 19.3);
    claro().losa(E, F + 18.7, F + 19.8, .22);
    o.pintar(0x8f8877, 0, .9);
    for (const y of [15.6, 17.2]) o.losa(E, F + y, F + y + .1, .05);
  }

  // ---------------------------------------------------------------- estaciones del Megabús
  // Sitio, rumbo, largo y ancho de cada una en OpenStreetMap. El modelo es el mismo para todas; el último valor es un punto de la huella genérica que reemplaza.
  const PARADAS = [
    ['El Lago', 1231.1, 65.4, 95.8, 20.6, 4.8, [1231.1, 65.4]], ['Claret', 1238.9, -15.7, 104.1, 22, 5.6], ['Condina', 1578.1, 698.9, 96.2, 24.3, 5.5, [1578.1, 698.9]], ['Parque Olaya', 1589.9, 597.7, 96.1, 24.1, 5.1, [1589.9, 597.7]],
    ['Victoria', 1965.4, 339.5, 97.7, 24.2, 4.6, [1962.9, 336.1]], ['Banderas', 125.4, -143.5, 96.1, 24.9, 6], ['Coliseo', 115.2, -64.1, 96.3, 24.4, 5.6, [111.6, -65.3]], ['Egoyá', -270.8, -114.8, 109.4, 23.6, 5.4],
    ['Consota', -21.8, 239.8, 105.1, 28.9, 6.6], ['Aeropuerto', -1851.1, -59.6, 82.8, 29.2, 6.8, [-1846.7, -61.1]], ['Batallón', -1595, -83.1, 86.1, 29.2, 6.8, [-1591.4, -84.6]], ['Maraya', -1194.5, -105.1, 87, 29.5, 6.6],
    ['El Jardín', -630.9, 26.5, 94.2, 28.9, 6.6], ['Ucumarí', -407.9, 130.8, 121.3, 28.2, 6.6], ['San Fernando', -2847.9, 698.2, 34.4, 31.2, 6.6], ['El Cafetero', 252.4, 313.3, 104.7, 29.2, 6.6],
    ['Centenario', 903.5, 492.2, 98.9, 30.3, 6.5], ['Francisco Pereira', 643.1, 396.4, 121.9, 29.3, 6.6], ['Palacio de Justicia', -330.7, -195.8, 97, 24.6, 5.8], ['Turín', -623.5, -159, 91.9, 24.1, 6.2, [-627.2, -161.9]],
    ['La Ruana', -651.5, -162.7, 85.4, 24.4, 6.1], ['Villavicencio', 2483.7, 241.1, 5.4, 28.8, 6.6], ['Fundadores', 3683.9, -1785.9, 62.6, 29.2, 6.6], ['Milán', 3378.5, -1576.1, 50.5, 29.4, 6.6],
    ['Santa Mónica', 3140.8, -1270.1, 31.7, 29, 6.6], ['La Popa', 2925.3, -885.2, 21.5, 29.4, 6.6], ['Mercados', 841.7, 18.9, 96.2, 24.8, 5.1, [841.7, 18.9]], ['Cañarte', 855.1, -62.2, 96.4, 24.2, 4.9, [855.1, -62.2]],
    ['Las Flores', 485, -104, 96.2, 24.1, 5.4], ['Ormaza', 395.3, -30.8, 96.5, 24.2, 4.6, [395.3, -30.8]], ['Otún', 1600.8, 293.5, 96.3, 24.1, 4.9, [1600.8, 293.5]], ['Del Café', 2241, 368.6, 94.1, 23.6, 4.6, [2238.1, 366.5]],
    ['Libertad', 2299.1, 152.1, 6.7, 25.8, 5.7, [2296.8, 150.4]], ['Viaducto', 2257, 1.2, 97.1, 24.8, 6, [2254.2, 1.1]], ['Central', 1698.9, -64, 96.5, 24.8, 5.3], ['CAM', 4116.7, -2033.9, 61.1, 29.9, 6.6], ['Ferrocarril', 2360.9, 468.5, 35.7, 28.7, 5, [2360.9, 468.5]]
  ];
  const PL = 24, PW = 5.4, ALZA = .92, RX = -6.2; // medidas del modelo: largo, ancho, alto de la plataforma y fin de la rampa
  function paradaBus(o) { // x a lo largo, con la rampa en -x; y = 0 es la calzada al pie de la rampa
    const x0 = -PL / 2, x1 = PL / 2, z = PW / 2, zp = z - .45;
    const gris = () => o.pintar(0x868b8d, 0, .42, .65, .34), oscuro = () => o.pintar(0x3f4447, 0, .5, .5, .3), conc = (k = .4) => o.pintar(0x8f8c83, TIPO.concreto, .92, 0, .05, k);
    // plataforma, rampa y sardinel amarillo y negro
    conc().muros(rect(RX, x1, -z + .25, z - .25), -3, ALZA);
    o.pintar(0x77756e, TIPO.placa, .85, 0, 1).tapa(rect(RX, x1, -z + .25, z - .25), ALZA);
    o.pintar(0xc49a1c, 0, .75, 0, .1);
    for (const s of [-1, 1]) o.caja((RX + x1) / 2, ALZA - .01, s * (z - .6), x1 - RX, .022, .32);
    conc(.7).cara([[x0, .03, -1.15], [RX, ALZA, -1.15], [RX, ALZA, 1.15], [x0, .03, 1.15]], 0, [0, 1, 0]);
    for (const s of [-1, 1]) {
      conc(.6).cara([[x0, -2.5, s * 1.15], [RX, -2.5, s * 1.15], [RX, ALZA, s * 1.15], [x0, .03, s * 1.15]], 0, [0, 0, s]);
      gris();
      baranda(o, [x0 + .1, .03, s * 1.1], [RX, ALZA, s * 1.1], .98, 3, 1.35, .03);
      for (let i = 0; i < 17; i++) o.pintar(i % 2 ? 0x1f1f1e : 0xb98f17, 0, .85).caja(RX + (i + .5) * (x1 - RX) / 17, ALZA - .36, s * (z - .21), (x1 - RX) / 17, .3, .08, false);
    }
    // descanso y grada al pie de la rampa: el andén y el terreno no siempre quedan a la misma altura
    conc(.6).cara([[x0, -2.5, -1.15], [x0, -2.5, 1.15], [x0, .03, 1.15], [x0, .03, -1.15]], 0, [-1, 0, 0]);
    o.caja(x0 - .7, -2, 0, 1.4, 2.03, 2.9).caja(x0 - .9, -2, 0, 1.8, 1.86, 3.5);
    // columnas inclinadas con brazos, vigas y cubierta liviana apenas curva
    const xs = [RX + .5, -1.4, 3.1, 7.6, x1 - .5];
    gris();
    for (const x of xs) {
      for (const s of [-1, 1]) o.tubo([x, ALZA, s * zp], [x, 3.75, s * (zp + .12)], .085, .075, 10).caja(x, ALZA, s * zp, .26, .04, .26).viga([x, 3.05, s * (zp + .1)], [x, 3.8, s * (zp - .9)], .07, .09);
      o.viga([x, 3.84, -z - .2], [x, 3.84, z + .2], .09, .2);
    }
    for (const s of [-1, 1]) o.caja((RX + x1) / 2, 3.78, s * (zp + .1), x1 - RX, .16, .1, false);
    const T0 = RX - 1.6, T1 = x1 + .5, ZT = z + .55, arco = v => 4.02 + .34 * (1 - (v * 2 - 1) ** 2);
    o.pintar(0xa3a8a9, TIPO.corrugado, .5, .45, 0, .3);
    for (let j = 0; j < 6; j++) { const a = j / 6, b = (j + 1) / 6, za = (a * 2 - 1) * ZT, zb = (b * 2 - 1) * ZT; o.cara([[T0, arco(a), za], [T1, arco(a), za], [T1, arco(b), zb], [T0, arco(b), zb]], 0, [0, 1, 0]); }
    o.pintar(0x4b5053, TIPO.lamina, .7, .2, 1).cara([[T0, 3.95, -ZT], [T1, 3.95, -ZT], [T1, 3.95, ZT], [T0, 3.95, ZT]], 0, [0, -1, 0]);
    gris();
    for (const s of [-1, 1]) o.caja((T0 + T1) / 2, 3.9, s * ZT, T1 - T0, .2, .07, false);
    for (const x of [T0, T1]) for (let j = 0; j < 6; j++) { const a = j / 6, b = (j + 1) / 6, za = (a * 2 - 1) * ZT, zb = (b * 2 - 1) * ZT; o.cara([[x, 3.9, za], [x, 3.9, zb], [x, arco(b) + .03, zb], [x, arco(a) + .03, za]], 0, [x < 0 ? -1 : 1, 0, 0]); }
    o.pintar(0xf4efe0, TIPO.luz, .5, 0, 1);
    for (const s of [-.8, .8]) for (let i = 0; i < 4; i++) o.caja(-3.4 + i * 4.4, 3.88, s, 2.6, .06, .14, false);
    // costados: persiana metálica baja, marco del vidrio y puertas a la altura del bus
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const a = xs[i] + .1, b = xs[i + 1] - .1, m = (a + b) / 2, w = 1.15;
      for (const [p, q] of [[a, m - w], [m + w, b]]) {
        gris();
        for (let k = 0; k < 7; k++) o.cara([[p, ALZA + .14 + k * .13, s * zp], [q, ALZA + .14 + k * .13, s * zp], [q, ALZA + .24 + k * .13, s * (zp - .07)], [p, ALZA + .24 + k * .13, s * (zp - .07)]], 0, [0, .3, s]);
        oscuro();
        o.caja((p + q) / 2, ALZA + 1.06, s * zp, q - p, .06, .08, false).caja((p + q) / 2, 3.05, s * zp, q - p, .07, .08, false).caja(q === b ? p : q, ALZA, s * zp, .08, 2.2, .1);
      }
      oscuro().caja(m, 3.05, s * (zp - .06), w * 2 + .1, .2, .16, false);
      for (const e of [-1, 1]) { // hojas corridas a los lados de la puerta
        const c = m + e * (w - .28);
        for (const x of [c - .26, c + .26]) o.caja(x, ALZA + .03, s * (zp - .1), .045, 2.08, .045);
        o.caja(c, ALZA + .03, s * (zp - .1), .52, .07, .045).caja(c, 3.02, s * (zp - .1), .52, .05, .045, false);
      }
    }
    // testero cerrado con reja
    gris().caja(x1 - .32, ALZA, 0, .06, 1.05, zp * 2);
    oscuro();
    for (let i = 0; i <= 12; i++) o.caja(x1 - .32, ALZA + 1.05, -zp + i * zp / 6, .035, 1.7, .035);
    o.caja(x1 - .32, 3.6, 0, .07, .12, zp * 2, false);
    // taquilla, torniquetes, bancas y caneca
    o.pintar(0x9b9f9f, TIPO.lamina, .55, .3, .9).caja(RX + 1.25, ALZA, -zp + .62, 1.7, 2.45, 1.1);
    o.pintar(0x222a2e, 0, .1, .5, .55).caja(RX + .39, ALZA + 1.05, -zp + .62, .03, .85, .8, false).caja(RX + 1.25, ALZA + 1.05, -zp + 1.18, 1.2, .85, .03, false);
    for (let i = 0; i < 3; i++) {
      const zt = -.55 + i * .85;
      gris().caja(RX + 1.6, ALZA, zt, 1.15, .98, .2);
      oscuro().caja(RX + 1.6, ALZA + .98, zt, 1.2, .05, .24);
      if (i < 2) for (let k = 0; k < 3; k++) { const g = k * 120 * GRADO + .5; o.tubo([RX + 1.6, ALZA + .82, zt + .1], [RX + 1.6 + Math.cos(g) * .12, ALZA + .82 + Math.sin(g) * .2, zt + .52], .018, .018, 5); }
    }
    for (const x of [2.2, 8.2]) { gris().caja(x, ALZA + .42, 0, 1.9, .05, .42, false).caja(x, ALZA + .5, .24, 1.9, .34, .04, false); for (const e of [-.75, .75]) o.caja(x + e, ALZA, 0, .06, .44, .36); }
    oscuro().torno(5.2, ALZA, 0, [[.2, 0], [.22, .8], [.16, .86]], 10);
    // tablero de información y tótem de acero al pie de la rampa, sin letreros
    oscuro().caja(-.4, 3.25, 0, .1, .42, 1.6, false);
    gris().caja(x0 + .35, -1.5, 1.65, .62, 5, .16);
    o.pintar(0x1f6b41, 0, .5, .1).caja(x0 + .35, 2.75, 1.65, .66, .5, .2, false);
    oscuro().caja(x0 + .35, -1.5, 1.65, .7, 1.6, .24);
    return o;
  }
  function vidrioParada(o) { // solo los paños de vidrio: van en una malla aparte, transparente
    const zp = PW / 2 - .45, xs = [RX + .5, -1.4, 3.1, 7.6, PL / 2 - .5];
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const a = xs[i] + .1, b = xs[i + 1] - .1, m = (a + b) / 2, w = 1.15, pano = (p, q, y0, y1, z) => o.cara([[p, y0, z], [q, y0, z], [q, y1, z], [p, y1, z]], 0, [0, 0, s]);
      pano(a, m - w, ALZA + 1.12, 3.05, s * zp);
      pano(m + w, b, ALZA + 1.12, 3.05, s * zp);
      for (const e of [-1, 1]) pano(m + e * (w - .28) - .24, m + e * (w - .28) + .24, ALZA + .1, 3.02, s * (zp - .1));
    }
    return o;
  }
  // Las dibuja en una sola llamada, más otra con el vidrio de las cercanas. Devuelve la geometría con que se choca a pie
  function paradasBus(ciudad, material, raiz) {
    const lista = [], choque = new Obra();
    for (const [nombre, x, z, rumbo, L, W] of PARADAS) {
      const a = (rumbo - 90) * GRADO, c = Math.cos(a), s = Math.sin(a), en = (l, d) => [x + c * l - s * d, z + s * l + c * d];
      // si el ancho dibujado de la calzada alcanza la estación, se corre de lado lo mínimo para dejarla libre
      let mejor = 1e9, corre = 0;
      for (let k = 0; k <= 16 && mejor > k * .4; k++) for (const d of k ? [k * .4, -k * .4] : [0]) {
        let v = Math.abs(d);
        for (let i = -3; i <= 3; i++) for (const e of [-.5, 0, .5]) {
          const q = en(i * L / 6.4, d + e * W);
          if (ciudad.enCalzada(q[0], q[1], null, false, .1)) v += 3;
          else if (ciudad.edificioEn(q[0], q[1]) >= 0 && !ciudad.propios.has(ciudad.edificioEn(q[0], q[1]))) v += 3;
        }
        if (v < mejor - .01) { mejor = v; corre = d; }
      }
      const p = en(0, corre), pa = en(-L / 2, corre), pb = en(L / 2, corre), sube = ciudad.suelo(...pb) > ciudad.suelo(...pa), y = Math.max(ciudad.suelo(...pa), ciudad.suelo(...pb)) + .33, giro = sube ? 180 : 0;
      lista.push([p[0], y, p[1], -a - giro * GRADO, L / PL, 1, W / PW]);
      choque.lugar(p[0], y, p[1], rumbo + giro);
      const ex = L / PL, ez = W / PW, zp = (PW / 2 - .45) * ez, xs = [RX + .5, -1.4, 3.1, 7.6, PL / 2 - .5];
      choque.caja((RX + PL / 2) / 2 * ex, -3, 0, (PL / 2 - RX) * ex, 3 + ALZA, (PW - .5) * ez);
      choque.cara([[-L / 2, .03, -1.15 * ez], [RX * ex, ALZA, -1.15 * ez], [RX * ex, ALZA, 1.15 * ez], [-L / 2, .03, 1.15 * ez]], 0, [0, 1, 0]);
      choque.caja((-PL / 2 - .7) * ex, -2, 0, 1.4 * ex, 2.03, 2.9 * ez).caja((-PL / 2 - .9) * ex, -2, 0, 1.8 * ex, 1.86, 3.5 * ez);
      for (const q of [-1, 1]) {
        choque.cara([[-L / 2, -1, q * 1.12 * ez], [RX * ex, 0, q * 1.12 * ez], [RX * ex, ALZA + 1, q * 1.12 * ez], [-L / 2, 1, q * 1.12 * ez]], 0, [0, 0, q]);
        for (let i = 0; i < 4; i++) { const m = (xs[i] + xs[i + 1]) / 2; for (const [u, v] of [[xs[i], m - 1.15], [m + 1.15, xs[i + 1]]]) choque.cara([[u * ex, ALZA, q * zp], [v * ex, ALZA, q * zp], [v * ex, 3, q * zp], [u * ex, 3, q * zp]], 0, [0, 0, q]); }
      }
      choque.cara([[(PL / 2 - .32) * ex, ALZA, -zp], [(PL / 2 - .32) * ex, ALZA, zp], [(PL / 2 - .32) * ex, 3, zp], [(PL / 2 - .32) * ex, 3, -zp]], 0, [1, 0, 0]);
      choque.caja((RX + 1.25) * ex, ALZA, (-PW / 2 + 1.07) * ez, 1.7 * ex, 2.4, 1.1 * ez);
    }
    ciudad.paradasBus = lista;
    const malla = new Ciudad.Cercanos(paradaBus(new Obra().lugar(0, 0, 0)).geometria(), material, lista, 900, 24);
    malla.castShadow = malla.receiveShadow = true;
    const g = vidrioParada(new Obra().lugar(0, 0, 0)).geometria(), v = new THREE.BufferGeometry();
    for (const n of ['position', 'normal']) v.setAttribute(n, g.attributes[n]);
    v.setIndex(g.index);
    const vidrio = new Ciudad.Cercanos(v, new THREE.MeshStandardMaterial({ color: 0xa9bcc0, roughness: .08, metalness: .1, transparent: true, opacity: .26, depthWrite: false, side: THREE.DoubleSide }), lista, 130, 6);
    ciudad.capa('hitos', malla, raiz);
    ciudad.capa('hitos', vidrio, raiz);
    // malla sencilla que nunca se dibuja (capa 31): da piso y paredes a quien entra a pie
    const invisible = new THREE.Mesh(choque.geometria(), material);
    invisible.layers.set(31);
    ciudad.capa('hitos', invisible, raiz);
  }
  for (const [, x, z, , , , generico] of PARADAS) {
    DESPEJE_HITOS.push([x, z, 13]);
    if (generico) HUELLAS_HITOS.push([...generico, 0]);
  }

  // Lugares con pórticos, gradas o plazoletas dentro de su huella: a pie se choca con la malla y no con el contorno (andar.js)
  Ciudad.abiertosHitos = [
    [1728, 679], [1724, 628], [1748, 640], [1765.6, 630.4], // Gobernación
    [1963, 307], [1960, 272], [1786, 57], // Lucy Tejada y Alcaldía
    [-325, -147], [-321.5, -156], [-310, -173], [-310.6, -143], [-318, -144], [-306, -172], [-309, -154], [-316, -155], [-317, -187], [-319, -175], [-322.5, -145], // Palacio de Justicia
    [1631, 695], [1636.8, 637], // estación y obelisco del Parque Olaya Herrera
    ...PARADAS.filter(p => p[6]).map(p => p[6])
  ];
  Ciudad.civicos = { gobernacion, lucyTejada, alcaldia, palacioJusticia, claret, sanJose, teatro, estacionTren, obeliscoOlaya, valvanera, paradasBus };
}
