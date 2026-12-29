// Emboladores de la Plaza de Bolívar: cinco puestos en el borde norte, con su gente trabajando.
// Que trabajan en la plaza está documentado (DATOS.md). El lugar exacto, la cantidad, las personas y sus gestos son simulados.
// Los puestos son una sola malla y lo que se mueve con las manos, otra, las dos con el mismo material. Las personas son las de personas.js.
'use strict';
ciudad.emboladores = (() => {
  // ================================================================ dónde
  // Borde norte de la plaza (las mismas esquinas de hitos.js). a: metros desde la esquina nororiental; d: metros hacia adentro.
  // Quedan entre las bancas (cada 8,8 m, a 4,2 m del borde), libres de árboles y faroles, y a más de un metro de por donde pasan los peatones.
  const PLAZA = [[1746.4, 41.4], [1667.6, 32.3], [1662.6, 108.7], [1737, 118.4]], LARGO = Math.hypot(PLAZA[1][0] - PLAZA[0][0], PLAZA[1][1] - PLAZA[0][1]);
  const U = [(PLAZA[1][0] - PLAZA[0][0]) / LARGO, (PLAZA[1][1] - PLAZA[0][1]) / LARGO], ADENTRO = [U[1], -U[0]];
  // El piso visible de la plaza: la misma rejilla de 34 x 34 con la que hitos.js la tiende sobre el terreno
  function pisoPlaza(x, z) {
    const [A, B, C, D] = PLAZA, n = 34, p = (u, v) => [0, 1].map(k => (A[k] * (1 - u) + B[k] * u) * (1 - v) + (D[k] * (1 - u) + C[k] * u) * v);
    let u = .5, v = .1;
    for (let i = 0; i < 8; i++) { // inversa de la forma bilineal
      const q = p(u, v), h = 1e-3, a = p(u + h, v), b = p(u, v + h), ax = (a[0] - q[0]) / h, az = (a[1] - q[1]) / h, bx = (b[0] - q[0]) / h, bz = (b[1] - q[1]) / h, d = ax * bz - bx * az, ex = x - q[0], ez = z - q[1];
      u += (ex * bz - bx * ez) / d;
      v += (ax * ez - ex * az) / d;
    }
    const i = clamp(Math.floor(u * n), 0, n - 1), j = clamp(Math.floor(v * n), 0, n - 1), s = u * n - i, t = v * n - j, h = (a, b) => ciudad.suelo(...p((i + a) / n, (j + b) / n)) + .44;
    return s > t ? h(0, 0) * (1 - s) + h(1, 0) * (s - t) + h(1, 1) * t : h(0, 0) * (1 - t) + h(1, 1) * s + h(0, 1) * (t - s);
  }

  // ================================================================ moldes
  // Cada vértice lleva: color y material (aC), lugar dentro de su pieza y cercanía a un canto (aL), y con qué se mueve (aM; 0, nada)
  const MAT = { metal: 0, vinilo: 1, pintada: 2, madera: 3, caucho: 4, tela: 5, cerda: 6, lata: 7, frasco: 8, papel: 9, betun: 10, etiqueta: 11 };
  const lineal = h => [h >> 16 & 255, h >> 8 & 255, h & 255].map(v => ((v / 255 + .055) / 1.055) ** 2.4);
  class Molde {
    constructor() {
      Object.assign(this, { P: [], N: [], C: [], L: [], K: [], I: [], c: [1, 1, 1, 0], k: 0, semilla: 0 });
      this.en();
    }
    // Marco de la pieza: lugar, giro alrededor de y, cabeceo (x) y ladeo (z)
    en(x = 0, y = 0, z = 0, g = 0, cab = 0, lad = 0) {
      this.R = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(cab, g, lad, 'YXZ')).setPosition(x, y, z).elements;
      this.semilla += 1.37;
      return this;
    }
    tinta(hex, mat, k = 1) { this.c = [...lineal(hex).map(v => v * k), mat]; return this; }
    v(x, y, z, nx, ny, nz, canto = 0, l = [x, y, z]) {
      const R = this.R, s = this.semilla;
      this.P.push(R[0] * x + R[4] * y + R[8] * z + R[12], R[1] * x + R[5] * y + R[9] * z + R[13], R[2] * x + R[6] * y + R[10] * z + R[14]);
      const a = R[0] * nx + R[4] * ny + R[8] * nz, b = R[1] * nx + R[5] * ny + R[9] * nz, c = R[2] * nx + R[6] * ny + R[10] * nz, m = Math.hypot(a, b, c) || 1;
      this.N.push(a / m, b / m, c / m);
      this.C.push(...this.c);
      this.L.push(l[0] + s, l[1] + s * .7, l[2] + s * 1.3, canto);
      this.K.push(this.k);
      return this.K.length - 1;
    }
    t(...l) { this.I.push(...l); }
    // Caja de cantos redondeados. b: chaflán. La veta corre por el lado más largo. Cada cara lleva un marco de 2 cm donde se nota el desgaste
    caja(cx, cy, cz, sx, sy, sz, b = .004) {
      const S = [sx / 2, sy / 2, sz / 2], C = [cx, cy, cz], veta = S.indexOf(Math.max(...S)), orden = [veta, (veta + 1) % 3, (veta + 2) % 3], B = Math.min(b, ...S.map(v => v * .8)), esq = {};
      for (let e = 0; e < 3; e++) for (const l of [1, -1]) {
        const u = (e + 1) % 3, w = (e + 2) % 3, pon = (a, c, m, canto) => {
          const q = [0, 0, 0], n = [0, 0, 0];
          q[e] = S[e] * l;
          q[u] = a * Math.max(0, S[u] - m);
          q[w] = c * Math.max(0, S[w] - m);
          n[e] = l;
          return this.v(q[0] + cx, q[1] + cy, q[2] + cz, ...n, canto, orden.map(k => q[k] + C[k]));
        }, E = [[-1, -1], [1, -1], [1, 1], [-1, 1]], f = E.map(([a, c]) => pon(a, c, B, 1)), M = B + Math.min(.02, S[u] * .5, S[w] * .5), d = E.map(([a, c]) => pon(a, c, M, 0)), quad = (p, q, r, s) => l > 0 ? this.t(p, q, r, p, r, s) : this.t(p, r, q, p, s, r);
        quad(...d);
        for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(f[i], f[j], d[j], d[i]); }
        E.forEach(([a, c], i) => { const s = [0, 0, 0]; s[e] = l; s[u] = a; s[w] = c; esq[s.join() + e] = f[i]; });
      }
      // aristas y esquinas del chaflán
      for (let e = 0; e < 3; e++) for (const a of [1, -1]) for (const c of [1, -1]) {
        const u = (e + 1) % 3, w = (e + 2) % 3, k = (m, cara) => { const s = [0, 0, 0]; s[e] = m; s[u] = a; s[w] = c; return esq[s.join() + cara]; }, q = [k(-1, u), k(1, u), k(1, w), k(-1, w)];
        a * c < 0 ? this.t(q[0], q[1], q[2], q[0], q[2], q[3]) : this.t(q[0], q[2], q[1], q[0], q[3], q[2]);
      }
      for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) { const q = [0, 1, 2].map(e => esq[[x, y, z].join() + e]); x * y * z > 0 ? this.t(...q) : this.t(q[0], q[2], q[1]); }
      return this;
    }
    // Contorno en planta que sube por un perfil. borde: [[x, z]...] en sentido antihorario visto desde arriba; perfil: [[cuánto crece, y, canto?, filo?]...]
    torno(borde, perfil, { tapa = 1, fondo = 0, hunde = 0 } = {}) {
      const n = borde.length, no = borde.map((p, i) => { const a = borde[(i + n - 1) % n], b = borde[(i + 1) % n], x = b[1] - a[1], z = a[0] - b[0], l = Math.hypot(x, z) || 1; return [-x / l, -z / l]; });
      const tramo = perfil.slice(1).map((q, i) => { const a = q[0] - perfil[i][0], b = q[1] - perfil[i][1], l = Math.hypot(a, b) || 1; return [b / l, -a / l]; }), anillos = [];
      perfil.forEach(([o, y, canto = 0, filo], i) => {
        const a = tramo[i - 1], b = tramo[i], l = a && b ? filo ? [a, b] : [[a[0] + b[0], a[1] + b[1]]] : [a || b];
        for (const [f, u] of l) anillos.push(borde.map(([x, z], j) => this.v(x + no[j][0] * o, y, z + no[j][1] * o, no[j][0] * f, u, no[j][1] * f, canto)));
        if (l.length > 1) anillos[anillos.length - 1].corta = true;
      });
      for (let i = 1; i < anillos.length; i++) if (!anillos[i].corta) for (let j = 0; j < n; j++) { const k = (j + 1) % n, a = anillos[i - 1], b = anillos[i]; this.t(a[j], b[k], b[j], a[j], a[k], b[k]); }
      const m = borde.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n], [0, 0]), cierra = (q, l) => {
        const c = this.v(m[0], q[1] - hunde * l, m[1], 0, l, 0), r = borde.map(([x, z], j) => this.v(x + no[j][0] * q[0], q[1], z + no[j][1] * q[0], 0, l, 0));
        for (let j = 0; j < n; j++) { const k = (j + 1) % n; l > 0 ? this.t(c, r[j], r[k]) : this.t(c, r[k], r[j]); }
      };
      if (tapa) cierra(perfil[perfil.length - 1], 1);
      if (fondo) cierra(perfil[0], -1);
      return this;
    }
    // Tubo a lo largo de una línea de puntos, suavizada
    tubo(puntos, r, lados = 9, pasos = 5) {
      const curva = new THREE.CatmullRomCurve3(puntos.map(p => new THREE.Vector3(...p)), false, 'centripetal'), N = (puntos.length - 1) * pasos, F = curva.computeFrenetFrames(N, false);
      let l = 0;
      const an = [];
      for (let i = 0; i <= N; i++) {
        const c = curva.getPoint(i / N), a = [];
        if (i) l += c.distanceTo(curva.getPoint((i - 1) / N));
        for (let j = 0; j < lados; j++) { const g = j / lados * 6.28319, q = F.normals[i].clone().multiplyScalar(Math.cos(g)).addScaledVector(F.binormals[i], Math.sin(g)); a.push(this.v(c.x + q.x * r, c.y + q.y * r, c.z + q.z * r, q.x, q.y, q.z, 0, [l, Math.cos(g) * r, Math.sin(g) * r])); }
        an.push(a);
      }
      for (let i = 1; i <= N; i++) for (let j = 0; j < lados; j++) { const k = (j + 1) % lados; this.t(an[i - 1][j], an[i - 1][k], an[i][k], an[i - 1][j], an[i][k], an[i][j]); }
      for (const [i, s] of [[0, -1], [N, 1]]) { const c = curva.getPoint(i / N), t = F.tangents[i], o = this.v(c.x, c.y, c.z, t.x * s, t.y * s, t.z * s), b = an[i].map(q => { const p = q * 3; this.P.push(this.P[p], this.P[p + 1], this.P[p + 2]); const m = o * 3; this.N.push(this.N[m], this.N[m + 1], this.N[m + 2]); this.C.push(...this.c); this.L.push(...this.L.slice(q * 4, q * 4 + 4)); this.K.push(this.k); return this.K.length - 1; }); for (let j = 0; j < lados; j++) { const k = (j + 1) % lados; s > 0 ? this.t(o, b[j], b[k]) : this.t(o, b[k], b[j]); } }
      return this;
    }
    // Paño o papel: rejilla de w x h puntos; f(u, v) da el lugar
    manto(f, w, h, canto = 1, hoja = 0) {
      const e = 1e-3, b = this.K.length;
      for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) {
        const u = i / w, v = j / h, p = f(u, v), a = f(u + e, v), c = f(u, v + e), x = [a[0] - p[0], a[1] - p[1], a[2] - p[2]], y = [c[0] - p[0], c[1] - p[1], c[2] - p[2]];
        this.v(...p, x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0], canto && (i === 0 || i === w || j === 0 || j === h) ? 1 : 0, [u, v, hoja]);
      }
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = b + j * (w + 1) + i; this.t(k, k + 1, k + w + 2, k, k + w + 2, k + w + 1); }
      return this;
    }
    // Cada pieza tendida se acomoda a la pendiente del piso desde el vértice de
    tiende(de, px, pz) { for (let i = de * 3; i < this.P.length; i += 3) this.P[i + 1] += this.P[i] * px + this.P[i + 2] * pz; }
    // Lleva todo lo tendido desde el vértice de a su lugar en la plaza
    lleva(de, x, y, z, g) {
      const s = Math.sin(g), c = Math.cos(g);
      for (let i = de * 3; i < this.P.length; i += 3) {
        const [px, py, pz] = this.P.slice(i, i + 3), [nx, , nz] = this.N.slice(i, i + 3);
        this.P[i] = x + px * c + pz * s; this.P[i + 1] = y + py; this.P[i + 2] = z - px * s + pz * c;
        this.N[i] = nx * c + nz * s; this.N[i + 2] = -nx * s + nz * c;
      }
    }
    geometria() {
      const g = new THREE.BufferGeometry(), n = this.K.length;
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
      g.setAttribute('aC', new THREE.Float32BufferAttribute(this.C, 4));
      g.setAttribute('aL', new THREE.Float32BufferAttribute(this.L, 4));
      g.setAttribute('aM', new THREE.Float32BufferAttribute(this.K, 1));
      g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.I) : new Uint16Array(this.I), 1));
      return g;
    }
  }
  const redondo = (r, n = 20, k = 1) => Array.from({ length: n }, (_, i) => { const a = -i / n * 6.28319; return [Math.cos(a) * r, Math.sin(a) * r * k]; });
  const cuadro = (w, d, r, n = 5) => [[1, -1, 0], [-1, -1, 1], [-1, 1, 2], [1, 1, 3]].flatMap(([a, b, q]) => Array.from({ length: n + 1 }, (_, i) => { const g = -(q + i / n) * 1.5708; return [a * (w / 2 - r) + Math.cos(g) * r, b * (d / 2 - r) + Math.sin(g) * r]; }));
  // Planta de zapato: punta hacia +z
  const planta = (l, w) => Array.from({ length: 26 }, (_, i) => { const a = -i / 26 * 6.28319, s = Math.sin(a), c = Math.cos(a), z = s * l / 2; return [c * w / 2 * (.80 + .20 * Math.sin((z / l + .28) * 3.6)) * (Math.abs(s) > .93 ? 1 : 1), z]; });

  // ================================================================ las piezas de un puesto
  // Marco del puesto: el cliente se sienta en el origen y mira hacia +z; su izquierda es +x. Quien embola queda al frente, mirándolo
  const ALTO = { cojin: .487, apoya: .358, banco: .258, cajon: .186 }, CAJA_Z = .70, BANCO_Z = 1.33;
  const PLATA = 0xb8babc, NEGRO = 0x3a3a3c, VINO = 0x4a1a1e, CLARA = 0xa67d52, MIEL = 0x86613f, CAUCHO = 0x2a2224, PETROLEO = 0x1e4a52;
  function silla(M, x, y, z, g, r) {
    M.en(x, y, z, g).tinta(PLATA, MAT.metal, .92 + r * .08);
    const w = .52, d = .46;
    for (const a of [1, -1]) for (const c of [1, -1]) M.caja(a * (w / 2 - .016), .175, c * (d / 2 - .016), .032, .47, .032, .004); // patas: bajan un poco más que el piso
    M.caja(0, .235, d / 2 - .020, w - .064, .31, .012, .002).caja(0, .235, -d / 2 + .020, w - .064, .31, .012, .002);
    for (const a of [1, -1]) M.caja(a * (w / 2 - .020), .235, 0, .012, .31, d - .064, .002);
    M.caja(0, .400, 0, w + .008, .022, d + .008, .004); // bandeja del asiento
    M.caja(0, .235, d / 2 - .010, .34, .235, .010, .003); // puerta del cajón
    M.tinta(0x6d7074, MAT.lata).caja(.13, .27, d / 2 + .004, .012, .050, .016, .003).caja(-.165, .31, d / 2 - .005, .014, .034, .012, .003).caja(-.165, .16, d / 2 - .005, .014, .034, .012, .003);
    // respaldo y brazos de tubo
    M.tinta(PLATA, MAT.metal, .98);
    M.tubo([[-.235, .30, -.236], [-.235, .52, -.240], [-.232, .74, -.262], [-.222, .925, -.292], [-.165, .985, -.303], [0, .990, -.304], [.165, .985, -.303], [.222, .925, -.292], [.232, .74, -.262], [.235, .52, -.240], [.235, .30, -.236]], .0145);
    for (const a of [1, -1]) M.tubo([[a * .262, .34, .205], [a * .268, .52, .212], [a * .272, .640, .196], [a * .272, .686, .135], [a * .271, .694, .02], [a * .262, .692, -.13], [a * .240, .688, -.250]], .0145);
    M.tinta(NEGRO, MAT.vinilo);
    for (const a of [1, -1]) M.en(x, y, z, g).torno(cuadro(.046, .25, .022, 4).map(([u, v]) => [u + a * .271, v + .005]), [[-.004, .700, 0], [0, .705, 1], [0, .716, 1], [-.007, .724, 0]]);
    M.en(x, y, z, g).torno(cuadro(.485, .445, .045).map(([u, v]) => [u, v + .004]), [[-.012, .410], [0, .424, .5], [.004, .446, 1], [-.002, .470, 1], [-.016, .484, .4], [-.05, .4905], [-.10, .489]], { hunde: .010 });
    // espaldar acolchado, de pie contra los tubos
    M.en(x - Math.sin(g) * .262, y + .795, z - Math.cos(g) * .262, g, Math.PI / 2 - .155).torno(cuadro(.405, .27, .045), [[-.010, -.020], [0, -.012, .6], [.002, .004, 1], [-.008, .018, .7], [-.035, .024], [-.09, .022]], { fondo: 1, hunde: .006 });
  }
  function cajaEmbolar(M, x, y, z, g, r, color = VINO, abierta = 1) {
    const w = .235, d = .355, e = .013;
    M.en(x, y, z, g);
    for (const a of [1, -1]) for (const [y0, y1] of [[.018, .118], [.120, .226]]) M.tinta(color, MAT.pintada, .9 + .2 * r).caja(a * (w / 2 - e / 2), (y0 + y1) / 2, 0, e, y1 - y0, d - .004, .0025);
    for (const c of [1, -1]) for (const [y0, y1] of [[.018, .118], [.120, .226]]) M.caja(0, (y0 + y1) / 2, c * (d / 2 - e / 2), w - e * 2 - .001, y1 - y0, e, .0025);
    M.tinta(color, MAT.pintada, .35).caja(0, .040, 0, w - e * 2, .010, d - e * 2, .001); // fondo, a la sombra
    for (const c of [1, -1]) M.tinta(0x5b3a22, MAT.madera).caja(0, .009, c * .13, w - .01, .020, .03, .003); // tacos
    M.tinta(CLARA, MAT.madera); // canto superior de madera clara
    for (const a of [1, -1]) M.caja(a * (w / 2 - .005), .234, 0, .026, .016, d + .012, .004);
    for (const c of [1, -1]) M.caja(0, .234, c * (d / 2 - .005), w - .036, .016, .026, .004);
    M.tinta(0x8d8f90, MAT.lata); // esquineros y broche
    for (const a of [1, -1]) for (const c of [1, -1]) M.caja(a * (w / 2 - .008), .055, c * (d / 2 - .008), .020, .05, .020, .002);
    M.caja(w / 2 + .001, .200, .03, .004, .036, .026, .001).caja(-w / 2 - .001, .200, -.03, .004, .036, .026, .001);
    // puente y apoyapié en forma de zapato
    M.tinta(CLARA, MAT.madera, .8).caja(0, .222, 0, w - e * 2, .016, .085, .003).tinta(color, MAT.pintada).caja(0, .284, -.005, .052, .108, .125, .005);
    M.tinta(0x7f8183, MAT.lata).torno(planta(.262, .100), [[-.004, .334], [0, .336, 0, 1], [0, .341, 0, 1], [-.005, .342]], { fondo: 1 });
    M.tinta(CAUCHO, MAT.caucho).torno(planta(.250, .092), [[0, .341], [0, .352, 1], [-.004, ALTO.apoya, 1]]);
    // adentro, un par de latas y un trapo
    if (!abierta) return;
    lata(M, x, y, z, g, -.062, .045, .115, 1, 0x231f20);
    lata(M, x, y, z, g, -.052, .045, -.125, 1, 0x5a2d16);
    M.en(x, y, z, g).tinta(0x8f8a7c, MAT.tela, .7).manto((u, v) => [.02 + u * .075, .062 + .045 * Math.sin(u * 5 + 1) * Math.sin(v * 4 + .4) + .03 * v, -.155 + v * .06], 6, 5);
  }
  function lata(M, x, y, z, g, lx, ly, lz, tapada, hex, k = 1) {
    const s = Math.sin(g), c = Math.cos(g), r = .0425 * k, h = .028 * k;
    M.en(x + lx * c + lz * s, y + ly, z - lx * s + lz * c, g + lx * 9);
    M.tinta(tapada ? hex : 0xa9abac, MAT.lata).torno(redondo(r), [[-.002, 0], [0, .0015, 1], [0, h * .52, 0, 1], [.0014, h * .54, 1, 1], ...(tapada ? [[.0014, h * .94, 1], [-.0018, h, 1], [-.007, h, 0, 1], [-.0085, h - .0012, 0]] : [[.0002, h * .62, 1], [-.0016, h * .62, 1, 1], [-.0018, h * .46, 0]])], { tapa: tapada, fondo: 0 });
    if (!tapada) M.tinta(hex, MAT.betun).torno(redondo(r - .0018), [[-.0001, h * .40], [-.004, h * .47], [-.016, h * .44]], { hunde: .003 });
  }
  function banquito(M, x, y, z, g, r) {
    M.en(x, y, z, g).tinta(r > .5 ? 0x7c5230 : 0x6a4a34, MAT.madera).caja(0, .247, 0, .325, .022, .205, .005);
    for (const a of [1, -1]) M.en(x, y, z, g).en(x + a * .118 * Math.cos(g), y, z - a * .118 * Math.sin(g), g, 0, a * .10).caja(0, .095, 0, .020, .29, .165, .003);
    M.en(x, y, z, g).caja(0, .105, 0, .235, .034, .016, .003);
  }
  // Cajón de madera color miel para los útiles; la tapa queda a ALTO.cajon
  function cajon(M, x, y, z, g, r, w = .33, d = .23) {
    const h = ALTO.cajon;
    M.en(x, y, z, g);
    for (const a of [1, -1]) for (const c of [1, -1]) M.tinta(MIEL, MAT.madera, .6).caja(a * (w / 2 - .022), h / 2, c * (d / 2 - .022), .022, h - .02, .022, .002);
    for (const [y0, y1, k] of [[.004, .076, 1], [.088, .160, .92]]) {
      for (const c of [1, -1]) M.tinta(MIEL, MAT.madera, k * (.9 + r * .2)).caja(0, (y0 + y1) / 2, c * (d / 2 - .005), w, y1 - y0, .010, .002);
      for (const a of [1, -1]) M.caja(a * (w / 2 - .005), (y0 + y1) / 2, 0, .010, y1 - y0, d - .021, .002);
    }
    for (let i = 0; i < 3; i++) M.tinta(MIEL, MAT.madera, [1, .86, 1.08][i]).caja(0, h - .007, (i - 1) * (d / 3), w + .008, .014, d / 3 - .003, .003);
  }
  // Cepillo ovalado: lomo de madera arriba, cerda hacia abajo; el origen queda en el centro de la punta de la cerda
  const CERDA = .028, LOMO = .023;
  function cepillo(M, hexLomo, hexCerda) {
    const o = Array.from({ length: 24 }, (_, i) => { const a = -i / 24 * 6.28319, c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** .82 * .103, Math.sign(s) * Math.abs(s) ** .75 * .031]; });
    M.tinta(hexCerda, MAT.cerda).torno(o.map(([x, z]) => [x * .965, z * .92]), [[.0045, 0], [.003, .008], [0, .018], [-.001, CERDA]], { tapa: 0, fondo: 1 });
    M.tinta(hexLomo, MAT.madera).torno(o, [[-.002, CERDA - .001, 0], [.0005, CERDA + .003, 1], [.0012, CERDA + .009, .6], [-.001, CERDA + .015, .8], [-.006, CERDA + .020, .5], [-.013, CERDA + LOMO]], { fondo: 1 });
  }
  function frasco(M, x, y, z, hex) {
    M.en(x, y, z).tinta(hex, MAT.frasco).torno(redondo(.026, 16), [[-.003, 0], [0, .003], [0, .078], [-.004, .088], [-.014, .096], [-.015, .108]]);
    M.tinta(0xcfc7b2, MAT.etiqueta).torno(redondo(.0264, 16), [[0, .022], [0, .062]], { tapa: 0 });
    M.tinta(0x1c1c1e, MAT.caucho).torno(redondo(.0135, 12), [[0, .100, 1], [0, .121, 1], [-.003, .124]]);
  }

  // ================================================================ cuerpos
  // Todo se piensa en el marco del puesto, en metros, y se lleva al de cada persona (ella mira hacia +z, su izquierda es +x)
  const X = [1, 0, 0], Y = [0, 1, 0], suma = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], resta = (a, b) => suma(a, b, -1), punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unidad = a => { const l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], entre = (a, b, k) => suma(a, resta(b, a), k);
  const TUBO = { f: [.084, .0325, .7], m: [.082, .0365, .7] };                  // dentro de la mano cerrada (personas.js, TUBO)
  const suave = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  let O = null;                                        // herramientas de personas.js (esqueleto y cinemática inversa)
  const TOBILLO = {}, DEDOS = {};
  const tobillo = e => TOBILLO[e] ||= (() => { const I = PERSONAS.esq[e].inv, o = 18 * 12; return -(I[o + 1] * I[o + 3] + I[o + 5] * I[o + 7] + I[o + 9] * I[o + 11]); })();
  // Ejes de los dedos en el marco de la mano, en reposo
  const ejesDedos = (e, b) => DEDOS[e + b] ||= (() => { const I = PERSONAS.esq[e].inv; return [0, 1].map(k => [0, 1, 2].map(i => [0, 1, 2].reduce((v, j) => v + I[b * 12 + i * 4 + j] * I[b * 12 + 12 + k * 4 + j], 0))); })();
  // Una mano puesta en su sitio. l: 1 izquierda, -1 derecha. m: { p: centro de la palma, x: hacia los dedos, y: hacia dónde mira la palma, dedos: cuánto se cierran }
  function mano(G, l, e, m, polo) {
    const b = l > 0 ? 7 : 12, x = unidad(m.x), y = unidad(suma(m.y, x, -punto(m.x, m.y) / Math.hypot(...m.x))), z = cruz(x, y), T = suma(suma(m.p, x, -.076), y, -.021);
    const A = O.lugar(G, b), K = O.lugar(G, b + 1), alcanza = .965 * (Math.hypot(...resta(K, A)) + Math.hypot(...resta(O.lugar(G, b + 2), K))), falta = Math.hypot(...resta(T, A)) - alcanza;
    if (falta > 0) { // se adelanta el hombro
      const C = O.lugar(G, b - 1), r = resta(A, C), n = unidad(suma(unidad(r), unidad(resta(T, A)), Math.min(.7, falta / Math.hypot(...r) * 1.2)));
      O.gira(G, O.RAMA[b - 1], O.lleva(r, n), C);
    }
    O.dobla(G, b, b + 1, b + 2, T, polo);
    O.orienta(G, b + 2, x, y);
    const c = Math.cos(m.dedos), s = Math.sin(m.dedos), [dx, dy] = ejesDedos(e, b + 2).map(([u, v, w]) => { const p = u * c - v * s, q = u * s + v * c; return suma(suma(suma([0, 0, 0], x, p), y, q), z, w); });
    O.orienta(G, b + 3, dx, dy);
  }
  // Cuerpo sentado. o: { cadera, tronco, curva, ladea, giro, pies: [izq, der] {p, sale, sube}, abre: [izq, der], manos: [izq, der], codo, mira: [giro, caída] }
  // La base es la animación de estar quieto: la respiración y los pequeños acomodos no se pierden
  const _P = {}, _Q = {}, Z = [0, 0, 1], por = (A, B) => [0, 3, 6].flatMap(i => [0, 1, 2].map(j => A[i] * B[j] + A[i + 1] * B[j + 3] + A[i + 2] * B[j + 6]));
  function posa(e, o, G) {
    const s = PERSONAS.esq[e].clips, P = _P[s] ||= O.pose(), clip = o.clip || 'quieto', T = O.TRONCO;
    O.muestra(P, s, clip, o.t / O.dura(e, clip));
    if (o.k > .01) O.junta(P, O.muestra(_Q[s] ||= O.pose(), s, o.otro, o.t / O.dura(e, o.otro)), o.k);
    PERSONAS.globales(P.q, 0, P.t, 0, e, G);
    const en = (ramas, u, a, b) => { if (a) O.gira(G, ramas, O.eje(u, a), O.lugar(G, b)); }, espalda = (o.tronco * .40 + (o.curva || 0)) / 3;
    en(O.RAMA[0], X, o.tronco * .60, 0);
    const vertebra = por(O.eje(Z, (o.ladea || 0) / 3), por(O.eje(Y, (o.giro || 0) / 3), O.eje(X, espalda)));
    for (const b of [1, 2, 3]) O.gira(G, T[b], vertebra, O.lugar(G, b));
    O.mueve(G, O.RAMA[0], ...resta(o.cadera, O.lugar(G, 0)));
    // la cabeza se endereza y después mira
    const c = O.ejesDe(G, 5)[0], cae = Math.atan2(-c[2], c[1]) + .18, [gi, ca] = o.mira || [0, 0];
    en([4, 5], X, cae * .45, 4);
    en([5], X, cae * .55, 5);
    if (o.giro) en([4, 5], Y, -o.giro * .8, 4);
    O.mira(G, gi, ca);
    [1, -1].forEach((l, i) => {
      const f = o.pies[i], a = i ? 20 : 16, [px, py, pz] = f.p, w = f.sale ?? .16, u = f.sube || 0, cu = Math.cos(u), su = Math.sin(u);
      O.dobla(G, a, a + 1, a + 2, [px, py + tobillo(e), pz], [l * (o.abre?.[i] ?? .1), .6, 1]);
      O.orienta(G, a + 2, [0, -cu, su], [l * w, su, cu]);
    });
    [1, -1].forEach((l, i) => {
      let m = o.manos?.[i];
      if (typeof m === 'function') m = m(G, l);
      if (m) mano(G, l, e, m, m.polo || [l * (o.codo ?? .75), -.6, -.6]);
    });
    return G;
  }
  // La mano descansa sobre su propia rodilla o más atrás, en el muslo (k: 0 rodilla, 1 cadera)
  const enMuslo = (k, dx = 0, cierre = .35) => (G, l) => { const a = l > 0 ? 16 : 20, R = O.lugar(G, a + 1), C = O.lugar(G, a), u = unidad(resta(R, C)), n = unidad(suma(Y, u, -u[1])); return { p: suma(suma(entre(R, C, k), n, .078), X, dx * l), x: suma(u, X, -.35 * l), y: [-n[0], -n[1], -n[2]], dedos: cierre }; };

  // Sentado muy bajo la rodilla queda alta: la mano cae por encima, con los dedos hacia adelante y hacia abajo
  const enRodilla = (G, l) => { const R = O.lugar(G, l > 0 ? 17 : 21); return { p: suma(R, [-.012 * l, .044, .038]), x: [-.22 * l, -.62, .76], y: [0, -.76, -.62], dedos: .42 }; };

  // ---- hormas: la altura de cada zapato que se embola, para que la cerda, el paño y los dedos lo toquen de verdad
  // Rejilla en planta alrededor del apoyapié: 5 mm a lo ancho y 1 cm a lo largo
  const HX = 33, HZ = 36, CX = .005, CZ = .01;
  function horma(malla, G, e, pie, aPuesto) {
    const h = new Float32Array(HX * HZ).fill(-1), E = PERSONAS.esq[e], S = new Float32Array(24), q = new Map(), I = malla.indice[0], x0 = -(HX - 1) / 2 * CX, z0 = CAJA_Z - (HZ - 1) / 2 * CZ;
    for (const k of [0, 1]) PERSONAS._x(G, (pie + k) * 12, E.inv, (pie + k) * 12, S, k * 12);
    const en = i => {
      if (q.has(i)) return q.get(i);
      let w = 0, p = [0, 0, 0];
      for (let j = 0; j < 4; j++) { const k = malla.hueso[i * 4 + j] - pie, a = malla.peso[i * 4 + j] / 255; if (k !== 0 && k !== 1 || !a) continue; w += a; for (let c = 0; c < 3; c++) p[c] += a * (S[k * 12 + c * 4] * malla.pos[i * 4] + S[k * 12 + c * 4 + 1] * malla.pos[i * 4 + 1] + S[k * 12 + c * 4 + 2] * malla.pos[i * 4 + 2]) / 16384 + a * S[k * 12 + c * 4 + 3]; }
      p = w > .6 ? aPuesto(p.map(v => v / w)) : null;
      q.set(i, p);
      return p;
    };
    for (let t = 0; t < I.length; t += 3) {
      const a = en(I[t]), b = en(I[t + 1]), c = en(I[t + 2]);
      if (!a || !b || !c) continue;
      const d = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]);
      if (Math.abs(d) < 1e-9) continue;
      const lim = (v, m, k, n) => clamp(Math.round((v - m) / k), 0, n - 1);
      for (let i = lim(Math.min(a[0], b[0], c[0]) - CX, x0, CX, HX); i <= lim(Math.max(a[0], b[0], c[0]) + CX, x0, CX, HX); i++) for (let j = lim(Math.min(a[2], b[2], c[2]) - CZ, z0, CZ, HZ); j <= lim(Math.max(a[2], b[2], c[2]) + CZ, z0, CZ, HZ); j++) {
        const x = x0 + i * CX - a[0], z = z0 + j * CZ - a[2], u = (x * (c[2] - a[2]) - (c[0] - a[0]) * z) / d, v = ((b[0] - a[0]) * z - x * (b[2] - a[2])) / d;
        if (u > -.02 && v > -.02 && u + v < 1.02) h[j * HX + i] = Math.max(h[j * HX + i], a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]));
      }
    }
    let punta = 0;
    for (let j = 0; j < HZ; j++) if (h[j * HX + (HX - 1) / 2] > 0) punta = z0 + j * CZ;
    const alto = (x, z) => { const i = clamp((x - x0) / CX, 0, HX - 1.001), j = clamp((z - z0) / CZ, 0, HZ - 1.001), a = i | 0, b = j | 0, u = i - a, v = j - b, y = (m, n) => h[(b + n) * HX + a + m]; return Math.max((y(0, 0) * (1 - u) + y(1, 0) * u) * (1 - v) + (y(0, 1) * (1 - u) + y(1, 1) * u) * v, 0); };
    // ancho y alto del empeine en una sección a lo largo del zapato: [centro x, medio ancho, altura]
    const corte = z => { let a = null, b = null, y = 0; for (let i = 0; i < HX; i++) { const v = alto(x0 + i * CX, z); if (v > .3) { a ??= x0 + i * CX; b = x0 + i * CX; y = Math.max(y, v); } } return a === null ? null : [(a + b) / 2, (b - a) / 2, y]; };
    // hasta dónde llega el cuero: donde empieza la bota del pantalón la altura da un salto
    const eje = (corte(punta - .07) || [0])[0];
    let bota = punta - .05;
    while (bota > punta - .15 && alto(eje, bota - .01) - alto(eje, bota) < .011) bota -= .01;
    return { alto, corte, punta, bota, corte0: eje };
  }

  // ================================================================ el oficio, paso a paso
  // Marco de una herramienta o de una mano: p, x, y. Entre dos marcos se va por un arco corto, sin atravesar nada
  const mezcla = (a, b, k, alza = 0) => k <= 0 ? a : k >= 1 ? b : { p: suma(entre(a.p, b.p, k), Y, alza * Math.sin(k * Math.PI)), x: entre(a.x, b.x, k), y: entre(a.y, b.y, k), dedos: a.dedos + ((b.dedos ?? a.dedos) - a.dedos) * k };
  // Del cajón al zapato la pierna estorba: la mano sube y pasa por encima de la rodilla
  const PASO = [.30, .60, .93];
  const porEncima = (a, b, k) => k <= 0 ? a : k >= 1 ? b : { ...mezcla(a, b, k), p: PASO.map((v, i) => a.p[i] * (1 - k) ** 2 + (4 * v - a.p[i] - b.p[i]) * k * (1 - k) + b.p[i] * k * k) };
  const recto = m => { const y = unidad(m.y), x = unidad(suma(m.x, y, -punto(m.x, y))); return { ...m, x, y }; };
  // Marco del puesto <-> marco de la persona A, que está en (lx, lz), girada lg, con el piso a ly
  function haciaPersona(A, m) {
    const s = Math.sin(A.lg), c = Math.cos(A.lg), gira = v => [v[0] * c - v[2] * s, v[1], v[0] * s + v[2] * c], p = gira([m.p[0] - A.lx, m.p[1] - A.ly, m.p[2] - A.lz]).map(v => v / A.esc);
    return { p, x: gira(m.x), y: gira(m.y), dedos: m.dedos, polo: m.polo };
  }
  const haciaPuesto = (A, p) => { const s = Math.sin(A.lg), c = Math.cos(A.lg), e = A.esc; return [A.lx + (p[0] * c + p[2] * s) * e, A.ly + p[1] * e, A.lz + (-p[0] * s + p[2] * c) * e]; };
  const lugarEn = (A, p) => haciaPersona(A, { p, x: X, y: Y, dedos: 0 }).p;
  // Giro y caída de la cabeza para mirar un punto del puesto; se acerca poco a poco
  function voltea(A, G, meta, dt, k = 5, alza = -.45) {
    const o = O.ojos(G, A.t.e), v = resta(lugarEn(A, meta), o), gi = clamp(Math.atan2(v[0], v[2]), -1.15, 1.15), ca = clamp(Math.atan2(-v[1], Math.hypot(v[0], v[2])), alza, .95), q = A.mira ||= [gi, ca], f = 1 - Math.exp(-dt * k);
    q[0] += (gi - q[0]) * f;
    q[1] += (ca - q[1]) * f;
  }
  const FAENAS = ['cepilla', 'pano', 'mira', 'unta'], DURA = { cepilla: 10.5, pano: 10, mira: 4.2, unta: 11 }, HERTZ = { cepilla: 2.9, pano: 2.55, unta: 1.45 };
  const ENTRA = 1.45, SALE = 1.3;
  function pasa(Q, dt) {
    const F = Q.fase;
    F.t += dt;
    if (F.t < F.T) return;
    F.t -= F.T;
    F.n = F.sigue || FAENAS[(FAENAS.indexOf(F.n) + 1) % 4];
    F.sigue = null;
    F.T = DURA[F.n] * (.9 + .25 * Math.random());
  }
  // Dónde descansa cada cosa: el cepillo y el trapo, sobre el cajón; el paño, atravesado en el borde de la caja
  const CASA = { cepillo: [.435, 1.055, .5], trapo: [.595, 1.085, -.3], lata: [.525, 1.175] };
  function casa(Q, [x, z, g]) { return { p: [x, ALTO.cajon + Q.sube(x, z), z], x: [Math.cos(g), 0, -Math.sin(g)], y: Y }; }
  // Cómo se toma cada herramienta. El cepillo, por encima, con los dedos cerrados sobre el costado; el trapo, bajo las yemas
  const agarre = {
    cepillo: h => { const z = cruz(h.x, h.y); return { p: suma(suma(h.p, h.y, CERDA + LOMO), z, .010), x: suma([0, 0, 0], z, -1), y: suma([0, 0, 0], h.y, -1), dedos: 1.02 }; },
    trapo: h => { const z = cruz(h.x, h.y), x = unidad(suma(suma([0, 0, 0], z, -1), h.y, -.34)), y = unidad(suma(suma([0, 0, 0], h.y, -1), z, .34)); return { p: suma(suma(h.p, x, -.074), y, -.016), x, y, dedos: .10 }; },
  };
  // Lo que hace en este instante quien embola. Escribe en Q.h la pose de cada herramienta y devuelve la del cuerpo
  const LLANA = { alto: () => ALTO.apoya + .08, corte: () => [0, .045, ALTO.apoya + .08], punta: CAJA_Z + .12, bota: CAJA_Z - .02, corte0: 0 };
  function trabaja(Q, A) {
    const F = Q.fase, { t, T, n } = F, H = Q.horma || LLANA, f = HERTZ[n] || 1, w = t * f * 6.28319, va = suave(0, .62, t) * (1 - suave(T - .55, T, t)), alza = suave(.62, ENTRA, t) * (1 - suave(T - SALE, T - .55, t)), brio = suave(ENTRA - .15, ENTRA + .5, t) * (1 - suave(T - SALE - .5, T - SALE + .1, t));
    const o = { tronco: .42, curva: .34, ladea: 0, giro: 0, foco: null }, codo = n === 'pano' ? .42 : .75, z0 = H.punta - .046, z = z0 + Math.min(0, Math.max(H.bota + .036, H.punta - .105) - z0) * (.5 - .5 * Math.cos(t * .62)), [cx, medio, cima] = H.corte(z) || [0, .04, .44], rodilla = enRodilla, h = Q.h, en = (quieto, m, k) => (G, l) => k <= 0 ? quieto(G, l) : { ...mezcla(quieto(G, l), haciaPersona(A, m), k, .02), polo: entre([l * .75, -.6, -.6], [l * codo * (m.abre || 1), -.55, -.35], k) };
    // la izquierda afirma el zapato por el costado del empeine
    const afirma = { p: [cx - medio - .008, cima - .034, H.punta - .172], x: [.62, -.22, -1], y: [1, -.25, .50], dedos: .5, abre: 1.7 };
    h.cepillo = Q.casa.cepillo;
    h.trapo = Q.casa.trapo;
    h.pano = 0;
    o.foco = [cx, cima, z];
    if (n === 'cepilla') {
      const s = Math.sin(w) * (.86 + .14 * Math.sin(t * 1.7)) * brio, x = cx + .034 + medio * .52 * s, xc = clamp(x, cx - medio * .7, cx + medio * .7), d = (H.alto(xc + .012, z) - H.alto(xc - .012, z)) / .024, e = (H.alto(cx, z + .02) - H.alto(cx, z - .02)) / .04, y = unidad([-clamp(d, -.9, .9) * .75, 1, -clamp(e, -.8, .8) * .6]), u = unidad(suma(X, y, -y[0]));
      const obra = { p: suma(suma([xc, Math.max(H.alto(xc, z), cima - .05), z], u, s * .060 + x - xc), y, -.004), x: u, y }; // siempre apoyado en el cuero, aunque la punta salga
      h.cepillo = recto(porEncima(Q.casa.cepillo, obra, alza));
      o.manos = [en(rodilla, afirma, va), en(rodilla, agarre.cepillo(h.cepillo), va)];
      Object.assign(o, { ladea: .030 * Math.sin(w - .5) * brio, giro: -.055 * Math.sin(w - .35) * brio, tronco: .43 + .012 * Math.cos(w * 2) * brio });
    } else if (n === 'pano') {
      const s = Math.sin(w) * (.88 + .12 * Math.sin(t * 1.3)) * brio * .062, mk = l => ({ p: [cx + l * .205 + s, cima - .045 - l * s * .28, z + .035], x: [l * -.18, -.42, -1], y: [0, -1, .42], dedos: TUBO.m[2] }), quieta = l => ({ p: [l * .150, Q.sube(0, CAJA_Z) + .128, CAJA_Z + .182], x: [l * -.05, -.75, -.7], y: [l * -.25, -.7, .72], dedos: TUBO.m[2] });
      // la derecha de quien embola queda hacia +x en el marco del puesto
      const der = mezcla(quieta(1), mk(1), alza, .05), izq = mezcla(quieta(-1), mk(-1), alza, .05), punos = va > .55;
      h.pano = alza;
      h.panoZ = z;
      const eje = m => { const T = TUBO[A.t.s], q = recto(m); return suma(suma(m.p, q.x, (T[0] - .076) * A.esc), q.y, (T[1] - .021) * A.esc); };
      h.der = eje(der);
      h.izq = eje(izq);
      o.punos = punos;
      o.manos = [en(rodilla, izq, va), en(rodilla, der, va)];
      Object.assign(o, { ladea: -.022 * Math.sin(w - .4) * brio, giro: .070 * Math.sin(w - .3) * brio, tronco: .43 + .010 * Math.cos(w * 2) * brio });
    } else if (n === 'unta') {
      // círculos cortos sobre el cuero; cada tanto vuelve a la lata por más betún
      const c = (t - ENTRA) % 5.2, d0 = t - c + 5.1, moja = t > ENTRA && d0 < T - SALE ? suave(2.9, 3.75, c) * (1 - suave(4.2, 5.05, c)) : 0, x = cx + Math.cos(w) * medio * .55 * brio, zz = z + Math.sin(w) * .028 * brio, d = (H.alto(x + .012, zz) - H.alto(x - .012, zz)) / .024;
      const y = unidad([-clamp(d, -.7, .7) * .6, 1, .18]), obra = { p: [x, Math.max(H.alto(x, zz), cima - .05) + .004, zz], x: unidad(suma(X, y, -y[0])), y }, l = CASA.lata, r = Math.sin(t * 9) * .010 * moja, pote = { p: [l[0] + r, ALTO.cajon + .022 + Q.sube(...l), l[1] + r], x: [.94, 0, -.34], y: Y };
      h.trapo = recto(porEncima(Q.casa.trapo, porEncima(obra, pote, moja), alza));
      o.manos = [en(rodilla, afirma, va), en(rodilla, agarre.trapo(h.trapo), va)];
      if (moja > .3) o.foco = pote.p;
      Object.assign(o, { ladea: .018 * Math.sin(w - .4) * brio - .05 * moja, giro: -.04 * Math.sin(w - .3) * brio - .10 * moja, tronco: .43 + .012 * Math.cos(w - .4) * brio });
    } else {
      // descansa un momento y le habla al cliente
      const k = suave(0, .9, t) * (1 - suave(T - .9, T, t));
      o.manos = [rodilla, rodilla];
      o.tronco = .42 - .17 * k;
      o.curva = .34 - .10 * k;
      if (k > .25) o.foco = Q.cara;
    }
    // y a ratos, sin dejar de trabajar, levanta la vista
    const b = Math.floor((Q.reloj + Q.i * 3.1) / 5.6), r = (Q.reloj + Q.i * 3.1) / 5.6 - b;
    if (n !== 'mira' && rnd(b * 1.7 + Q.i) < .55 && r > .35 && r < .62) o.foco = Q.cara;
    return o;
  }
  // Cuerpo de quien embola, sentado en el banco bajo
  function posaOficio(Q, A, dt, G) {
    const o = trabaja(Q, A), pie = l => lugarEn(A, [l * .280, Q.sube(l * .280, .930), .930]);
    o.t = A.reloj;
    o.cadera = lugarEn(A, [0, Q.banco + ALTO.banco + .078, BANCO_Z - .035]);
    o.pies = [{ p: pie(-1), sale: .36 }, { p: pie(1), sale: .36 }];
    o.abre = [.95, .95];
    o.mira = A.mira || [0, .7];
    posa(A.t.e, o, G);
    voltea(A, G, o.foco, dt, o.foco === Q.cara ? 4.5 : 6, Q.fase.n === 'mira' ? -.36 : -.20); // agachado, mira por encima de las cejas
    A.punos = o.punos;
    return G;
  }
  // ---- quien se hace embolar. Un pie en el apoyapié y el otro en el piso
  const CODO = l => [l * .30, -.55, -.85];             // codo cerca del cuerpo, hacia atrás
  const HORIZONTE = [[-7, 1.3, 13], [6, 1.1, 19], [2, 2.6, 32], [-13, 1.5, 7], [10, 1.2, 9]];
  function posaCliente(Q, A, dt, G) {
    const h = Q.silla, l = Q.pie, r = A.reloj, sobre = lugarEn(A, [l * .012, ALTO.apoya + Q.sube(0, CAJA_Z), CAJA_Z - .066]), piso = lugarEn(A, [-l * .130, Q.sube(-l * .130, .43), .43]), alto = { p: sobre, sale: .04 }, bajo = { p: piso, sale: .20 };
    const o = { t: r, cadera: lugarEn(A, [0, h + ALTO.cojin + .062, -.050]), tronco: -.13, curva: .05, pies: l ? l > 0 ? [alto, bajo] : [bajo, alto] : [1, -1].map(i => ({ p: lugarEn(A, [i * .175, Q.sube(i * .175, .40), .40]), sale: .24 })), abre: l > 0 ? [.06, .24] : l ? [.24, .06] : [.34, .34], mira: A.mira || [0, .1], ladea: .010 * Math.sin(r * .43), giro: 0 };
    let foco = [0, .45, .8];
    const brazo = i => ({ p: [i * .268, h + .738, .118 + .008 * Math.sin(r * .3 + i)], x: [i * -.06, -.16, 1], y: [i * -.12, -1, -.14], dedos: .50 }), enBrazo = i => (G, l) => ({ ...haciaPersona(A, brazo(i)), polo: CODO(l) });
    if (A.hace === 'lee') {
      const u = r * .5, baja = suave(.90, .93, u / 9 - Math.floor(u / 9)) * (1 - suave(.97, 1, u / 9 - Math.floor(u / 9))), c = -.40 - .25 * baja, y = [0, Math.cos(c), -Math.sin(c)], g = .05 * Math.sin(r * .37), x = [Math.cos(g), 0, -Math.sin(g)], P = Q.h.periodico = recto({ p: [.012 * Math.sin(r * .5), h + .955 - .07 * baja + .006 * Math.sin(r * .9), .345], x, y }), n = cruz(P.x, P.y);
      // cada mano pellizca el borde: los dedos por fuera de la hoja y el pulgar por dentro
      const lado = i => (G, l) => {
        const u = .5 + i * .43, v = .70, sobre = suma(suma(suma(P.p, P.x, (u - .5) * .544), P.y, (.5 - v) * .375), n, alabeo(u, v)), x = unidad(suma(suma([0, 0, 0], P.x, -i * .80), P.y, .60)), palma = suma([0, 0, 0], n, -1), y = unidad(suma(palma, cruz(x, palma), i * .30)), z = cruz(x, y);
        return { ...haciaPersona(A, { p: suma(suma(suma(sobre, x, -.042), y, -.013), z, i * .029), x, y, dedos: -.34 }), polo: [l * .55, -.85, -.35] };
      };
      o.manos = [lado(1), lado(-1)];
      o.tronco = -.10;
      o.curva = .12;
      foco = baja > .5 ? Q.cabeza : suma(suma(P.p, P.x, .13 * Math.sin(r * .9)), P.y, .10 - .16 * ((r * .11) % 1)); // renglón por renglón
      if (baja > .5 && rnd(Math.floor(u / 9)) > .5) foco = HORIZONTE[1];
    } else if (A.hace === 'conversa' || A.hace === 'descansa') {
      // habla por ratos, con las manos; el resto del tiempo escucha
      const c = r / 6.5 + Q.i, b = Math.floor(c), habla = rnd(b * 2.3 + 7) < .62 ? 1 : 0;
      A.habla = (A.habla || 0) + (habla - (A.habla || 0)) * (1 - Math.exp(-dt * 2.2));
      Object.assign(o, { clip: 'escucha', otro: 'habla', k: A.habla, tronco: -.06 + .05 * A.habla });
      const suelta = (quieta, m) => (G, l) => { const a = l > 0 ? 9 : 14, [x, y] = O.ejesDe(G, a), q = { p: suma(suma(O.lugar(G, a), x, .076), y, .021), x, y, dedos: .30 }; q.p = [l * Math.max(.05, Math.min(.30, q.p[0] * l)), Math.max(q.p[1], .80), Math.max(q.p[2], .17)]; return { ...mezcla(quieta(G, l), q, m), polo: entre(CODO(l), [l * .55, -.75, -.45], m) }; };
      o.manos = [suelta(enMuslo(.38), A.habla), suelta(l ? enBrazo(-1) : enMuslo(.30), A.habla * .85)];
      foco = rnd(b * 5.1) < .2 ? HORIZONTE[b % 5] : Q.cabeza;
    } else {
      const b = Math.floor(r / 4.7 + Q.i), k = rnd(b * 3.7 + Q.i);
      foco = k < .22 ? Q.cabeza : k < .36 ? [0, .5, .8] : HORIZONTE[b % 5];
      o.manos = [enBrazo(1), enMuslo(.30)];
    }
    posa(A.t.e, o, G);
    voltea(A, G, foco, dt, 3.6);
    Q.cara = haciaPuesto(A, O.ojos(G, A.t.e));
    return G;
  }

  // ================================================================ el paño
  // Una cinta de 9 cm de ancho: cola, mano, tramo tenso sobre el zapato, mano, cola. Cada hebra se tiende como un hilo sobre la horma
  const PN = 35, PH = 7, COLA = 4, ANCHO_PANO = .088, LARGO_PANO = .66;
  const _hilo = [];
  function tiendePano(Q, P, o) {
    const h = Q.h, k = h.pano, H = Q.horma, zb = CAJA_Z + .178;
    for (let j = 0; j < PH; j++) {
      const v = j / (PH - 1) - .5, q = Math.abs(v) * 2, fila = i => (o + j * PN + i) * 3;
      // en reposo: atravesado sobre el canto de la caja, con las puntas colgando a los lados
      if (k < 1 || !H) for (let i = 0; i < PN; i++) {
        const u = (i / (PN - 1) - .5) * LARGO_PANO, a = Math.abs(u), l = Math.sign(u), cae = Math.max(0, a - .118), dobla = suave(.108, .136, a);
        const x = l * (Math.min(a, .118) + .020 * dobla + .010 * suave(0, .16, cae)), y = Q.sube(x, zb) + .2455 + .0015 * (1 - q) - q * q * .022 * (1 - dobla) - cae, z = zb + v * (.034 + .050 * suave(0, .14, cae)) + .006 * Math.sin(i * 1.1 + j * .8) * dobla + .004 * dobla;
        P[fila(i)] = x; P[fila(i) + 1] = Math.max(y, .012 + Q.sube(x, z)); P[fila(i) + 2] = z;
      }
      if (k <= 0 || !H) continue;
      const D = h.der, I = h.izq, z = h.panoZ + v * ANCHO_PANO, pto = _hilo;
      pto.length = 0;
      const junto = (m, l) => [m[0], m[1] + v * .010, m[2] + v * .022];
      const a = junto(I, -1), b = junto(D, 1);
      pto.push([a[0], a[1]]);
      if (H) for (let i = -7; i <= 7; i++) { const c = H.corte0 + i * .0085, y = H.alto(c, z) + .0035; if (y < .3 || c < a[0] + .01 || c > b[0] - .01) continue; while (pto.length > 1) { const m = pto[pto.length - 1], n = pto[pto.length - 2]; if ((m[0] - n[0]) * (y - n[1]) - (m[1] - n[1]) * (c - n[0]) >= 0) pto.pop(); else break; } pto.push([c, y]); }
      while (pto.length > 1) { const m = pto[pto.length - 1], n = pto[pto.length - 2]; if ((m[0] - n[0]) * (b[1] - n[1]) - (m[1] - n[1]) * (b[0] - n[0]) >= 0) pto.pop(); else break; }
      pto.push([b[0], b[1]]);
      let L = 0;
      for (let i = 1; i < pto.length; i++) L += pto[i][2] = Math.hypot(pto[i][0] - pto[i - 1][0], pto[i][1] - pto[i - 1][1]);
      let e = 1, va = 0;
      const M = PN - 1 - COLA * 2;
      for (let i = 0; i < PN; i++) {
        let x, y, zz;
        const c = i < COLA ? (COLA - i) / COLA : i > PN - 1 - COLA ? (i - PN + 1 + COLA) / COLA : 0;
        if (c) { // lo que sobra cuelga del puño
          const l = i < COLA ? -1 : 1, m = l < 0 ? a : b;
          const q = Math.max(0, c - .25) / .75;
          x = m[0] + l * (.044 * Math.min(1, c * 4) + .020 * Math.sin(q * 1.5)); y = m[1] - .075 * q * q - .012 * q; zz = m[2] + v * (.020 + .042 * q) + .008 * q;
        } else {
          const s = (i - COLA) / M * L;
          while (e < pto.length - 1 && va + pto[e][2] < s) va += pto[e++][2];
          const f = clamp((s - va) / (pto[e][2] || 1), 0, 1), n = pto[e - 1], m = pto[e];
          x = n[0] + (m[0] - n[0]) * f; y = n[1] + (m[1] - n[1]) * f;
          const g = suave(.050, .135, Math.min(x - a[0], b[0] - x)); // se abre al acercarse al zapato
          zz = (x < H.corte0 ? a[2] : b[2]) * (1 - g) + z * g;
          y -= (1 - g) * g * q * .012;
        }
        const p = fila(i), w = suave(0, 1, k), sale = Math.sin(k * Math.PI) * .055 * (1 - Math.abs(i / (PN - 1) * 2 - 1));
        if (k < 1) { P[p] += (x - P[p]) * w; P[p + 1] += (y - P[p + 1]) * w; P[p + 2] += (zz - P[p + 2]) * w + sale; } else { P[p] = x; P[p + 1] = y; P[p + 2] = zz; }
        if (k < 1 && !c) { const a = H.alto(P[p], P[p + 2]) + .004; if (P[p + 1] < a && P[p + 1] > a - .11) P[p + 1] = a; } // al llevarlo y traerlo pasa por encima del zapato
      }
    }
  }
  // Normales de la cinta, a partir de sus vecinos
  function peinaPano(P, N, o) {
    for (let j = 0; j < PH; j++) for (let i = 0; i < PN; i++) {
      const q = (a, b) => (o + clamp(b, 0, PH - 1) * PN + clamp(a, 0, PN - 1)) * 3, a = q(i - 1, j), b = q(i + 1, j), c = q(i, j - 1), d = q(i, j + 1), k = q(i, j);
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[c], vy = P[d + 1] - P[c + 1], vz = P[d + 2] - P[c + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.sqrt(x * x + y * y + z * z) || 1;
      N[k] = x / l; N[k + 1] = y / l; N[k + 2] = z / l;
    }
  }
  // ---- lo que va en las manos, cada cosa en su propio marco
  function trapo(M, hex) {
    M.tinta(hex, MAT.tela).manto((u, v) => { const a = u * 2 - 1, b = v * 2 - 1, r = Math.min(1, Math.hypot(a, b)); return [a * .044 + .006 * Math.sin(v * 7), .012 - .010 * r * r + .005 * Math.sin(u * 9 + v * 4) * r, b * .036 + .012 * Math.max(0, b) * Math.sin(u * 6)]; }, 9, 8);
    M.manto((u, v) => { const a = u * 2 - 1, b = v * 2 - 1; return [a * .040, .001 + .003 * Math.hypot(a, b) ** 2, b * .032]; }, 6, 6);
  }
  // Periódico abierto: dos hojas con el doblez al centro y las puntas algo vencidas. alabeo: cuánto se separa la hoja del plano
  const alabeo = (u, v) => { const b = Math.abs(u - .5) * 2; return -.030 * b ** .6 + .016 * b * b + .010 * Math.sin(v * 3 + u * 4) * b; };
  function periodico(M) {
    M.semilla = 0;
    for (const f of [0, 1]) M.tinta(0xd8d3c4, MAT.papel).manto((u, v) => { const a = (u - .5) * 2, b = Math.abs(a); return [a * .272, (.5 - v) * .375 - .010 * b * b * (1 - v), alabeo(u, v) - f * (.0015 + .006 * b * (1 - v))]; }, 16, 8, 1, f);
  }

  // ================================================================ material
  // Uno solo para todo. Lo que hace creíble cada cosa (veta, pintura saltada en los cantos, betún, trama) se calcula del lugar dentro de la pieza
  const uM = { value: new Float32Array(4 * 3 * 10) }, VAN = new Float32Array(4 * 3 * 10); // dónde están los útiles y hacia dónde van
  function creaMaterial() {
    const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, side: THREE.DoubleSide }), U = ciudad.U;
    m.onBeforeCompile = s => {
      for (const k of ['uNoche', 'uMojado', 'uMapa', 'uCaja']) s.uniforms[k] = U[k];
      s.uniforms.uM = uM;
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
          attribute vec4 aC, aL; attribute float aM; varying vec4 vC, vL; varying vec3 vMu, vNm; uniform vec4 uM[30];`)
        .replace('#include <beginnormal_vertex>', `vec3 objectNormal=normal, pq=position; vC=aC; vL=aL; int k=int(aM+.5)*3;
          if(k>0){ vec4 a=uM[k], b=uM[k+1], c=uM[k+2], q=vec4(pq,1.); pq=vec3(dot(a,q),dot(b,q),dot(c,q)); objectNormal=vec3(dot(a.xyz,objectNormal),dot(b.xyz,objectNormal),dot(c.xyz,objectNormal)); }`)
        .replace('#include <begin_vertex>', 'vec3 transformed=pq;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvMu=(modelMatrix*vec4(transformed,1.)).xyz; vNm=mat3(modelMatrix)*objectNormal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          varying vec4 vC, vL; varying vec3 vMu, vNm; uniform float uNoche, uMojado; uniform sampler2D uMapa; uniform vec2 uCaja;
          float az(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
          float ru(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); vec2 o=vec2(0.,1.);
            return mix(mix(mix(az(i),az(i+o.yxx),f.x),mix(az(i+o.xyx),az(i+o.yyx),f.x),f.y),mix(mix(az(i+o.xxy),az(i+o.yxy),f.x),mix(az(i+o.xyy),az(i+o.yyy),f.x),f.y),f.z); }
          // letras de imprenta que no dicen nada: trazos en una rejilla de 3 x 5. q: columna y renglón
          float letra(vec2 q, float h, float paso){
            vec2 c=floor(q), f=(fract(q)-vec2(.10,.14))/vec2(.80,.74); if(az(vec3(c,h))<.15||c.y<0.||f.x<0.||f.y<0.||f.x>1.||f.y>1.) return 0.;
            vec2 g=floor(f*vec2(3.,5.)); float k=az(vec3(c.x*3.+g.x,c.y*5.+g.y,h+.5)), t=g.x<.5?step(.14,k):g.x>1.5?step(.46,k):mod(g.y,2.)<.5?step(.30,k):0.;
            return mix(t,.6,smoothstep(.004,.012,paso)); }
          // renglones de un periódico que no se alcanza a leer: título, foto y columnas
          float diario(vec2 q, float hoja, float paso){
            float lado=step(.5,q.x), x=fract(q.x*2.), y=q.y, col=floor(x*3.), xc=fract(x*3.), tinta=0., fino=1.-smoothstep(.0022,.0075,paso);
            if(x<.05||x>.95||y<.035||y>.965) return 0.;
            float h=hoja*7.+lado*3., xm=(x-.05)/.9;
            if(h<1.||abs(h-21.)<.5){ if(y<.120) return letra(vec2(xm*11.,(y-.045)/.070),h,paso)*.80; }
            else if(y<.120) return letra(vec2(xm*52.,(y-.060)/.018),h,paso*3.)*.6*step(xm,.45);
            if(y<.232) return letra(vec2(xm*21.,(y-.128)/.052),h+4.,paso)*.74*step(xm,y>.180?.62+.3*az(vec3(h)):1.);
            if(col>=1.&&col+lado<2.5&&y>.25&&y<.52){ // una foto de calle, sin nada reconocible: cielo, edificios y piso
              float e=floor(q.x*34.), alto=.34+.10*az(vec3(e,h,5.)), v=y<alto?.16+.25*(y-.25):.50+.24*az(vec3(e,h,8.))+.10*step(.5,fract(y*46.))*step(.4,fract(q.x*102.))*fino;
              return mix(v,.36,smoothstep(.465,.475,y))+.14*(ru(vec3(q*vec2(60.,42.),h))-.5); }
            float r=y*62., l=step(.42,fract(r))*step(.09,xc)*step(xc,.93-.35*step(.86,az(vec3(floor(r),col,h))));
            tinta=l*step(.16,az(vec3(floor(xc*24.),floor(r),col+h)));
            return mix(.30*step(.09,xc)*step(xc,.93),tinta*.66,fino); }`)
        .replace('#include <map_fragment>', `float cod=vC.a, rug=.6, met=0.; vec3 p=vL.xyz, b=vC.rgb; float paso=length(fwidth(p)), fino=1.-smoothstep(.002,.010,paso), canto=smoothstep(.25,1.,vL.w), filo=(1.-vL.w)*20.; // filo: milímetros hasta el canto
          float n1=ru(p*11.), n2=mix(.5,ru(p*47.+7.),fino), n3=mix(.5,ru(p*170.),1.-smoothstep(.0008,.004,paso)), mugre=ru(p*4.3+3.);
          float f1=cod<2.5&&(cod<.5||cod>1.5)?mix(.5,ru(p*90.+3.),fino):.5, salto=filo-2.*f1-1.5*n3+3.1, pica=smoothstep(.79,.83,n2*.45+f1*.35+n3*.2)*fino;
          if(cod<.5){ // lámina pintada: saltada en los cantos, con óxido debajo
            float q=salto-4.6*n1*n1, s=max(1.-smoothstep(-.4,.4,q),pica); b*=.90+.16*n1; b*=mix(vec3(1.),vec3(.86,.68,.54),smoothstep(2.2,0.,q)*mugre); b=mix(b,mix(vec3(.20,.19,.18),vec3(.105,.050,.028),smoothstep(.40,.60,n1*.5+f1*.5)),s); b*=1.-.22*smoothstep(.45,.9,mugre);
            rug=mix(.36+.20*n1,.72,s); met=mix(.42,.25,s); }
          else if(cod<1.5){ float g=smoothstep(.55,.95,canto*.62+n2*.42); b=mix(b*(.80+.4*n1),vec3(.17,.165,.16),g*.42); float w=ru(vec3(p.x*13.,p.y*70.,p.z*34.)+n1*2.); b*=(.93+.14*n3)*(1.-.20*smoothstep(.60,.84,w)*fino); rug=.40+.14*n1+.12*w-.08*g; } // vinilo: grano fino y arrugas suaves
          else if(cod<2.5){ // madera pintada: el uso descubre la veta
            float v=ru(vec3(p.x*7.,p.y*95.,p.z*95.)), q=salto-6.5*n1*n1-1.5*mix(.5,ru(vec3(p.x*30.,p.yz*160.)),fino)+.5, s=max(1.-smoothstep(-.4,.4,q),pica); vec3 m=vec3(.27,.150,.070)*(.55+.6*v)*(.6+.6*n2);
            b=mix(b*(.82+.36*n1)*(.86+.28*v)*(1.-.25*smoothstep(1.2,.2,q)),m,s); b*=1.-.30*smoothstep(.5,.95,mugre); rug=mix(.40+.15*n1,.70,s); }
          else if(cod<3.5){ float v=mix(.5,ru(vec3(p.x*6.,p.y*110.,p.z*110.)),fino), w=ru(vec3(p.x*2.2,p.y*26.,p.z*26.));
            b*=.62+.42*v+.34*w; b=mix(b,b*vec3(1.22,1.16,1.05)+.012,canto*.55*n2); b*=1.-.55*smoothstep(.62,.80,n1*.62+n2*.38); rug=.62+.18*v-.14*canto; }
          else if(cod<4.5){ b*=.72+.55*n2; b*=mix(1.,.62+.38*smoothstep(.18,.34,abs(fract(p.z*62.)-.5)),fino); rug=.82; }
          else if(cod<5.5){ // trama y manchas de betún
            float t=mix(.75,.55+.45*(.5+.5*sin(p.x*2300.))*(.5+.5*sin(p.y*2300.)),1.-smoothstep(.0003,.0010,paso)); b*=t*1.25*(.80+.4*n1); b*=1.-.72*smoothstep(.54,.80,ru(p*vec3(9.,5.,9.)+2.)); rug=.92; }
          else if(cod<6.5){ float c=mix(.5,ru(vec3(p.x*620.,p.y*14.,p.z*620.)),1.-smoothstep(.0006,.003,paso)); b*=.45+1.1*c; b=mix(b,b*.4,.5*n1); rug=.86; }
          else if(cod<7.5){ float s=smoothstep(.60,.72,n2*.55+canto*.40+n3*.10); b=mix(b*(.8+.35*n1),vec3(.42,.42,.41),s*.75); met=mix(.55,.85,s); rug=.30+.25*n2; }
          else if(cod<8.5){ b*=.7+.5*n1; rug=.20+.12*n2; }
          else if(cod<9.5){ float k=diario(gl_FrontFacing?p.xy:vec2(1.-p.x,p.y),floor(p.z+.5)+(gl_FrontFacing?0.:2.),paso); b*=.90+.14*ru(vec3(p.xy*9.,p.z)); b=mix(b,vec3(.035,.036,.040),k); b*=1.-.10*(1.-smoothstep(.0,.03,abs(p.x-.5))); rug=.88; }
          else if(cod<10.5){ b*=.75+.7*ru(vec3(p.x*70.,p.y*20.,p.z*150.)); rug=.24; }
          else { b*=.82+.22*n2; b=mix(b,vec3(.09,.05,.03),.75*smoothstep(.62,.74,n1)); b=mix(b,b*.35,step(.5,fract(p.y*90.))*step(.3,az(vec3(floor(p.x*160.),floor(p.y*90.),floor(p.z*160.))))*fino); rug=.8; }
          diffuseColor.rgb=b*(1.-uMojado*.28*step(cod,8.5));`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(mix(rug,rug*.5,uMojado*step(cod,4.5)*step(.2,normalize(vNm).y+.6)),.08,1.);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=met;')
        .replace('#include <emissivemap_fragment>', `float lz=max(texture2D(uMapa,vMu.xz/uCaja*.5+.5).r,.06)*(.5+.5*normalize(vNm).y);
          totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.55)*lz*uNoche*2.6;`);
    };
    m.customProgramCacheKey = () => 'embolador';
    return m;
  }

  // ================================================================ los puestos
  // En parejas, a la sombra: uno a cada lado de un mango. a y d, en metros desde la esquina; g, cuánto se voltea; hace, lo que hace el cliente;
  // pie, cuál pone (1 izquierdo, -1 derecho); luz, de qué lado queda despejado para mirarlos
  const AZUL = 0x22405e, VERDE = 0x21463a;
  const SITIOS = [
    { a: 38.15, d: 2.10, g: .20, hace: 'lee', pie: -1, luz: 1, caja: VINO, pano: PETROLEO, lomo: 0x8a5a34, cerda: 0x1b1715, fase: ['cepilla', 2.2] },
    { a: 41.20, d: 1.92, g: -.16, hace: 'conversa', pie: 1, luz: -1, caja: AZUL, pano: 0x7a2e28, lomo: 0x5d3a22, cerda: 0x55452f, fase: ['pano', 3.1] },
    { a: 32.35, d: 2.02, g: -.10, hace: 'mira', pie: -1, luz: -1, caja: VERDE, pano: 0x6e5a34, lomo: 0x6b4428, cerda: 0x1b1715, fase: ['unta', 2.4] },
    { a: 46.90, d: 2.05, g: .30, pie: 0, luz: 1, caja: VERDE, pano: 0x3c3a44, lomo: 0x8a5a34, cerda: 0x1b1715 },
    { a: 50.05, d: 1.95, g: -.22, pie: -1, luz: -1, caja: VINO, pano: 0x7a2e28, lomo: 0x7a4c2c, cerda: 0x2a211a, libre: true },
  ];
  const ACTIVOS = [0, 1, 2, 4], G0 = Math.atan2(ADENTRO[0], ADENTRO[1]);
  const enPlaza = (a, d) => [PLAZA[0][0] + U[0] * a + ADENTRO[0] * d, PLAZA[0][1] + U[1] * a + ADENTRO[1] * d];
  const puestos = SITIOS.map((S, i) => {
    const [x, z] = enPlaza(S.a, S.d);
    return { i, S, x, z, y: 0, g: G0 + S.g, lado: S.luz, pie: S.pie, estado: 'recogido', h: {}, reloj: i * 7.3, cara: [0, 1.25, .1], cabeza: [0, 1.0, 1.0], fase: null, horma: null, dt: 0, turno: 0, L: null, C: null, sube: () => 0 };
  });
  const enMundo = (Q, x, y, z) => { const s = Math.sin(Q.g), c = Math.cos(Q.g); return [Q.x + x * c + z * s, Q.y + y, Q.z - x * s + z * c]; };
  const alPuesto = (Q, X, Z) => { const s = Math.sin(Q.g), c = Math.cos(Q.g), x = X - Q.x, z = Z - Q.z; return [x * c - z * s, x * s + z * c]; };
  const CENTRO = enPlaza(41.5, 2.6), solidos = [], solidosNoche = [];
  for (const Q of puestos) for (const [x, z, r, noche] of [[0, -.02, .36, 1], [0, .42, .22], [0, .72, .24, 0], [0, 1.34, .34], [.51, 1.13, .24], [.50, .02, .20, 2]]) {
    const [X, , Z] = enMundo(Q, x, 0, z), o = { x: X, z: Z, r };
    if (noche !== 2) solidos.push(o);
    if (noche) solidosNoche.push(o);
  }
  const parado = { x: 1e6, z: 1e6, r: .26 };         // quien conversa de pie
  solidos.push(parado);
  // Pendiente del piso bajo cada puesto, y a qué altura quedan parejos la silla y el banco
  function asienta(Q) {
    const f = (x, z) => { const [X, , Z] = enMundo(Q, x, 0, z); return pisoPlaza(X, Z); };
    Q.y = 0;
    const px = (f(.45, .5) - f(-.45, .5)) / .9, pz = (f(0, 1.35) - f(0, -.25)) / 1.6, y = f(0, .5) - pz * .5, tope = l => Math.max(...l.map(([x, z]) => x * px + z * pz));
    Object.assign(Q, { px, pz, sube: (x, z) => x * px + z * pz, silla: tope([[-.26, -.23], [.26, -.23], [.26, .23], [-.26, .23]]), banco: tope([[-.15, BANCO_Z - .08], [.15, BANCO_Z - .08], [.15, BANCO_Z + .08], [-.15, BANCO_Z + .08]]) });
    Q.casa = { cepillo: casa(Q, CASA.cepillo), trapo: casa(Q, CASA.trapo) };
    Q.y = y;
  }
  // ---- la malla quieta. Orden: útiles pequeños, puesto armado, sillas (que se quedan de noche) y puesto recogido
  const tramo = [0, 0, 0, 0];
  async function armaQuieta(respira) {
    const M = new Molde(), pon = async f => {
      for (const Q of puestos) {
        const de = M.K.length;
        f(Q, rnd(Q.i * 3.1 + .7), Q.S);
        M.lleva(de, ...enMundo(Q, 0, 0, 0).map((v, k) => v - [CENTRO[0], O0, CENTRO[1]][k]), Q.g);
        await respira();
      }
    }, O0 = puestos[0].y;
    await pon((Q, r, S) => {
      const de = M.K.length, g = .25, X0 = .51, Z0 = 1.13;
      lata(M, X0, ALTO.cajon, Z0, g, .015, 0, .045, 0, 0x15110f);
      lata(M, X0, ALTO.cajon, Z0, g, -.125, 0, .078, 1, [0x5a2d16, 0x231f20, 0x6d1a18][Q.i % 3]);
      if (Q.i !== 1) lata(M, X0, ALTO.cajon + .0285, Z0, g, -.119, 0, .074, 1, 0x231f20);
      { const [x, z] = [X0 + .118, Z0 - .085]; frasco(M, x, ALTO.cajon, z, Q.i % 2 ? 0x2a1408 : 0x141416); }
      if (!ACTIVOS.includes(Q.i)) { // aquí nadie trabaja: el cepillo, el trapo y el paño son parte del puesto
        const c = CASA.cepillo;
        M.en(c[0], ALTO.cajon, c[1], c[2]);
        cepillo(M, S.lomo, S.cerda);
        M.en(CASA.trapo[0], ALTO.cajon, CASA.trapo[1], CASA.trapo[2]);
        trapo(M, 0x6b4632);
        M.en(0, .2465, CAJA_Z + .178).tinta(S.pano, MAT.tela).manto((u, v) => { const a = (u - .5) * .60, b = Math.abs(a), q = suave(.108, .136, b), cae = Math.max(0, b - .118); return [Math.sign(a) * (Math.min(b, .118) + .022 * q), -cae - (v - .5) ** 2 * .05, (v - .5) * (.034 + .05 * suave(0, .14, cae)) + .004 * q]; }, 24, 5);
      } else { M.en(X0 + .20, .018, Z0 + .17, 1.1 + r); cepillo(M, 0x4a3020, 0x5f523c); } // otro cepillo, en el piso
      M.tiende(de, Q.px, Q.pz);
    });
    tramo[1] = M.I.length;
    await pon((Q, r, S) => {
      const de = M.K.length;
      cajaEmbolar(M, 0, 0, CAJA_Z, 0, r, S.caja);
      cajon(M, .51, 0, 1.13, .25, r);
      M.tiende(de, Q.px, Q.pz);
      banquito(M, 0, Q.banco, BANCO_Z + .02, (r - .5) * .16, r);
    });
    tramo[2] = M.I.length;
    await pon((Q, r) => silla(M, 0, Q.silla, 0, 0, r));
    tramo[3] = M.I.length;
    await pon((Q, r, S) => { // de noche: el banco y la caja sobre la silla, y el cajón contra un costado
      cajaEmbolar(M, .02, Q.silla + ALTO.cojin, .02, 1.5708 + (r - .5) * .2, r, S.caja, 0);
      const de = M.K.length;
      cajon(M, .47, 0, .02, 1.45, r);
      M.tiende(de, Q.px, Q.pz);
      banquito(M, .47, Q.sube(.47, 0) + ALTO.cajon - .045, .02, 1.45, r);
    });
    const g = M.geometria();
    g.computeBoundingSphere();
    return g;
  }
  // ---- la malla que se mueve: cepillo, trapo y paño de cuatro puestos, y el periódico
  const NP = PN * PH;
  function armaMovil() {
    const M = new Molde();
    ACTIVOS.forEach((i, j) => {
      M.k = 0;
      M.en().tinta(puestos[i].S.pano, MAT.tela).manto((u, v) => [u * LARGO_PANO, 0, v * ANCHO_PANO], PN - 1, PH - 1);
      for (let q = M.L.length - NP * 4; q < M.L.length; q += 4) { M.L[q] = (M.L[q] - M.semilla) * LARGO_PANO + M.semilla; M.L[q + 1] = (M.L[q + 1] - M.semilla * .7) * ANCHO_PANO + M.semilla * .7; }
    });
    ACTIVOS.forEach((i, j) => {
      const S = puestos[i].S;
      M.k = 1 + j * 2;
      M.en();
      cepillo(M, S.lomo, S.cerda);
      M.k = 2 + j * 2;
      M.en();
      trapo(M, [0x6b4632, 0x8a8272, 0x57504a, 0x7a5a3a][j]);
    });
    M.k = 9;
    M.en();
    periodico(M);
    const g = M.geometria();
    for (const k of ['position', 'normal']) { g.attributes[k].setUsage(THREE.DynamicDrawUsage); g.attributes[k].updateRange.count = NP * 3 * ACTIVOS.length; }
    return g;
  }
  // Lo que va en la mano, del marco del puesto al de la malla
  function ponMano(k, Q, m, centro) {
    const V = VAN, o = k * 12;
    if (!m) { V.fill(0, o, o + 12); return; }
    const s = Math.sin(Q.g), c = Math.cos(Q.g), z = cruz(m.x, m.y), P = enMundo(Q, ...m.p);
    [m.x, m.y, z].forEach((v, i) => { V[o + i] = v[0] * c + v[2] * s; V[o + 4 + i] = v[1]; V[o + 8 + i] = -v[0] * s + v[2] * c; });
    for (let i = 0; i < 3; i++) V[o + i * 4 + 3] = P[i] - centro[i];
  }

  // ================================================================ la gente
  // Quién puede hacer cada cosa, en orden de preferencia. Si alguien no ha llegado, es quien juega o tiene una misión cerca, sigue el próximo
  const OFICIO = [['ruben', 'andres', 'mateo', 'elias'], ['ofelia', 'sara', 'mateo', 'elias'], ['mensajero', 'andres', 'wilson', 'elias'], ['andres', 'wilson', 'mateo', 'sara', 'elias']]; // el cuarto es quien espera; elias, de overol, solo si falta alguien
  const CLIENTES = [['gilberto', 'mateo', 'carolina', 'laura', 'sara'], ['mateo', 'laura', 'carolina', 'gilberto', 'sara'], ['laura', 'carolina', 'sara', 'mateo', 'gilberto'], ['wilson', 'sara', 'carolina', 'andres', 'elias']]; // el cuarto descansa y conversa
  const TINTE = { elias: [.62, .54, .51], ruben: [.92, .94, 1], andres: [.80, .82, .88], ofelia: [.90, .88, .86], wilson: [.78, .74, .70] }; // ropa de trabajo, más curtida
  const gente = [];
  let elenco = null, listo = false, quieto = false, avance = 0, malla = null, movil = null, centro = [0, 0, 0], sentado = null, toma = null, cuadros = 0;
  const nuevoActor = (k, lx, ly, lz, lg, hace, Q) => {
    const t = ciudad.gentio.tipos[k], esc = t.s === 'f' ? .945 : .955, [x, y, z] = enMundo(Q, lx, ly, lz), g = Q.g + lg;
    return { k, t, puno: null, esc, tinte: TINTE[k] || [1, 1, 1], lx, ly, lz, lg, x, y, z, s: Math.sin(g), c: Math.cos(g), g, hace, reloj: Q.i * 11.7 + lz * 5, G: new Float32Array(288), va: new Float32Array(288), falta: 0, pasa: 0, nueva: true, mira: null, vela: 1, dt: 1, Q };
  };
  const enBanco = (Q, k) => nuevoActor(k, 0, Q.sube(0, BANCO_Z), BANCO_Z, Math.PI, 'embola', Q), enSilla = (Q, k, hace) => nuevoActor(k, 0, 0, 0, 0, hace, Q);
  function reparte() {
    const usa = new Set(), elige = l => { const k = l.find(k => O.sirve(k) && !usa.has(k)); if (k) usa.add(k); return k; };
    gente.length = 0;
    elenco = usa;
    const van = OFICIO.map(elige), vienen = CLIENTES.map((l, i) => van[i] && elige(l));
    for (const Q of puestos) Object.assign(Q, { L: null, C: null, P: null, fase: null, puesto: false, enCasa: false });
    for (let i = 0; i < 3; i++) {
      const Q = puestos[i], a = van[i], b = vienen[i];
      if (!a) continue;
      Q.L = enBanco(Q, a);
      if (b) Q.C = enSilla(Q, b, Q.S.hace);
      const [n, t] = Q.S.fase;
      Q.fase = { n: b ? n : 'mira', t, T: DURA[n] };
      gente.push(Q.L);
      if (b) gente.push(Q.C);
    }
    const E = puestos[3], F = puestos[4];
    if (vienen[3]) { E.C = enSilla(E, vienen[3], 'descansa'); gente.push(E.C); }
    if (van[3]) { F.P = van[3]; paraDePie(F); }
    for (const q of gente) if (q.hace === 'embola') quierePuno(q);
    horma0();
  }
  // El dueño del puesto libre conversa de pie con su colega hasta que alguien se siente
  function paraDePie(F) {
    const E = puestos[3], k = F.P, i = gente.indexOf(F.L);
    if (i >= 0) gente.splice(i, 1);
    const [X, Y, Z] = enMundo(E, -.68, 0, 1.24), [lx, lz] = alPuesto(F, X, Z);
    F.L = nuevoActor(k, lx, 0, lz, 0, 'depie', F);
    F.L.y = pisoPlaza(X, Z);
    F.L.g = E.C ? Math.atan2(E.x - X, E.z - Z) + .12 : E.g + .55; // si está solo, mira pasar la gente
    F.L.s = Math.sin(F.L.g);
    F.L.c = Math.cos(F.L.g);
    F.fase = null;
    E.cabeza = [-.64, 1.55, 1.18];
    parado.x = X;
    parado.z = Z;
    gente.push(F.L);
  }
  // Las manos cerradas de quien usa el paño llegan aparte, como otro traje de la misma persona
  async function quierePuno(q) { try { q.puno = await O.pide(q.k + '+puno') || null; } catch { q.puno = null; } }
  // El zapato de cada cliente, una vez por persona y puesto
  function horma0() {
    for (const Q of puestos) {
      Q.horma = null;
      if (Q.C && Q.pie) Q.horma = mideHorma(Q, Q.C);
    }
  }
  function mideHorma(Q, A) {
    const G = posaCliente(Q, A, 0, new Float32Array(288));
    return horma(A.t.malla[0], G, A.t.e, Q.pie > 0 ? 18 : 22, p => haciaPuesto(A, p));
  }
  const sinNadie = () => esNoche() || !ciudad.gentio.listo || est.peatones === false || ciudad.capas.peatones?.[0]?.visible === false;

  // ================================================================ preparación, sin detener la imagen
  const pausa = ms => new Promise(r => setTimeout(r, ms));
  async function prepara() {
    const P = ciudad.gentio;
    O = P.oficio;
    puestos.forEach(asienta);
    centro = [CENTRO[0], puestos[0].y, CENTRO[1]];
    const material = creaMaterial(), g = await armaQuieta(O.respira);
    malla = new THREE.Mesh(g, material);
    movil = new THREE.Mesh(armaMovil(), material);
    for (const m of [malla, movil]) {
      m.position.set(...centro);
      m.updateMatrixWorld();
      m.matrixAutoUpdate = false;
      m.receiveShadow = true;
      m.visible = false;
      esc3.add(m);
    }
    malla.castShadow = true;
    movil.frustumCulled = false;
    // el sombreador se compila en paralelo, sin que nadie lo espere
    const gl = ren.getContext(), ext = gl.getExtension('KHR_parallel_shader_compile');
    esc3.traverse = f => f(malla);
    try { ren.compile(esc3, cam); } finally { delete esc3.traverse; }
    const suyos = [...(ren.properties.get(material).programs?.values() || [])];
    for (let i = 0; i < 1500 && !(ext && suyos.every(p => gl.getProgramParameter(p.program, ext.COMPLETION_STATUS_KHR))); i++) { await pausa(ext ? 40 : 300); if (!ext) break; }
    malla.visible = true;
    listo = true;
    if (O.pocas) { while (!P.calleLista) await pausa(400); for (const k of ['ofelia', 'ruben']) await O.pide(k); } // en el teléfono llegan menos personas: estas dos vienen por el oficio
    yo.calleLista = true;
  }
  let pedido = false;
  function arranca() {
    if (pedido || !ciudad.gentio?.listo) return;
    pedido = true;
    prepara().catch(e => { listo = false; if (malla) malla.visible = movil.visible = false; console.warn('Los puestos de embolar no se pudieron armar:', e.message); });
  }

  // ================================================================ cuadro a cuadro
  const _d = { x: 0, y: 0, z: 0, s: 0, c: 1, pz: 0, px: 0, esc: 1, piso: 0, vela: 0 };
  const duenos = [];                                 // de quién es la pose que hay en cada fila viva
  function dibuja(A, G, d) {
    const fila = O.fila();
    if (fila < 0) return;
    const t = A.punos && A.puno || A.t, l = Math.cos(A.lg); // sentados miran hacia un lado o hacia el otro del puesto
    if (A.nueva || duenos[fila] !== A) O.guardaViva(fila, G, t.e); // si no se movió, la fila todavía sirve
    duenos[fila] = A;
    A.nueva = false;
    Object.assign(_d, { x: A.x, y: A.y, z: A.z, s: A.s, c: A.c, pz: A.Q.pz * l, px: A.Q.px * l, esc: A.esc, piso: A.y + .015, vela: A.vela });
    O.dibuja(t, d, _d, [O.VIVA + fila, O.VIVA + fila, 0], A.tinte, 4);
  }
  function conversaDePie(A, d) {
    const E = puestos[3], habla = !E.C || E.C.habla > .5 ? 0 : 1;
    A.m = clamp((A.m || 0) + (habla ? A.dt : -A.dt) * 1.4, 0, 1);
    const a = O.cuadro(A.t.e, 'escucha', A.reloj / O.dura(A.t.e, 'escucha'));
    let f = a;
    if (A.m > .02) {
      const q = A.m < .98 ? a[2] > .5 ? a[1] : a[0] : 0;
      f = O.cuadro(A.t.e, 'habla', A.reloj / O.dura(A.t.e, 'habla'));
      if (A.m < .98) { f[1] = f[2] > .5 ? f[1] : f[0]; f[0] = q; f[2] = A.m; }
    }
    Object.assign(_d, { x: A.x, y: A.y, z: A.z, s: A.s, c: A.c, pz: 0, px: 0, esc: A.esc, piso: A.y + .015, vela: A.vela });
    O.dibuja(A.t, d, _d, f, A.tinte);
  }
  let noche0 = null, cerca0 = null, distancia = 1e9;
  const esNoche = () => est.hora >= 1200 || est.hora < 360;
  function mueve(dt) {
    if (!listo) return arranca();
    cuadros++;
    const c = cam.position, baja = est.cal === 'baja', lejos = baja ? 130 : 330, solos = sinNadie(), noche = esNoche() && gente.every(A => A.vela >= 1);
    const forzado = quieto && avance > 0;
    if (quieto) { dt = avance; avance = 0; }
    if (sentado) mueveSentado(dt);
    if (toma) ponToma();
    if (sentado || toma) O.reabre();                  // la cámara acaba de cambiar de sitio
    const dC = distancia = Math.hypot(c.x - centro[0], c.y - centro[1], c.z - centro[2]);
    malla.visible = dC < lejos;
    movil.visible = false;
    // armados de día y recogidos de noche; los útiles pequeños, solo cerca
    const cerca = dC < (baja ? 16 : 55);
    if (noche !== noche0 || cerca !== cerca0) {
      malla.geometry.setDrawRange(noche ? tramo[2] : cerca ? 0 : tramo[1], noche ? 1e9 : tramo[3] - (cerca ? 0 : tramo[1]));
      noche0 = noche;
      cerca0 = cerca;
    }
    if (est.juego && est.andar) controlJuego.solidos.push(...yo.solidos); // misiones.js rehace esa lista en cada cuadro; por fuera del juego lo hace personas.js
    if (!malla.visible || dC > (baja ? 95 : 170)) { if (sentado) suelta(); return; }
    O.abre();
    if (ciudad.manchas && dC < 80) for (const Q of puestos) contacto(Q, noche);
    // quién está: se decide cuando llegó la gente y se cambia sin que se note
    if (cuadros % 15 === 0 && !sentado && (ciudad.gentio.calleLista || ciudad.gentio.enCalle >= 14)) {
      const falta = !elenco || !elenco.size, sobra = elenco && [...elenco].some(k => !O.sirve(k)), escondido = O.tapado() || dC > 60 || puestos.every(Q => O.seVe(Q.x, Q.y, Q.z) < 0);
      if ((falta || sobra && escondido || !yo.completo && yo.calleLista && escondido)) {
        reparte();
        yo.completo = yo.calleLista;
        if (escondido) for (const A of gente) A.vela = 0;
      }
    }
    let hay = false;
    for (const Q of puestos) {
      const d = Math.hypot(Q.x - c.x, Q.y - c.y, Q.z - c.z), v = O.seVe(Q.x, Q.y, Q.z) >= 0, L = Q.L, C = Q.C;
      Q.estado = noche ? 'recogido' : solos || !L && !C ? 'solo' : sentado?.Q === Q ? 'atendiendo' : Q.fase && C ? 'trabajando' : 'espera';
      Q.dt += dt;
      for (const A of [L, C]) if (A) { A.vela = clamp(A.vela + (solos ? dt : -dt) * 1.4, 0, 1); A.dt += dt; A.reloj += dt; }
      if (!L && !C || L && L.vela >= 1 || C && C.vela >= 1) { if (ponUtiles(Q, false)) acerca(Q, 1, 1); hay ||= cerca; continue; }
      if (!v) { Q.puesto = false; continue; }
      // Cada pose se calcula entre 30 y 6 veces por segundo, según la distancia, y de una a otra se va en línea recta
      const salta = forzado || !Q.puesto, paso = (d < 6 ? .030 : d < 14 ? .046 : d < 28 ? .075 : d < 60 ? .12 : .20) * (baja ? 1.5 : 1), alterna = d > 6 && !salta, oficio = L && L.hace === 'embola';
      Q.puesto = true;
      if (C && (salta || C.falta <= .002)) { // el cliente se mueve despacio
        posaCliente(Q, C, Math.min(C.dt, .3), C.va);
        C.dt = 0;
        C.falta = Math.max(.115, paso);
        if (cerca && C.hace === 'lee') ponMano(9, Q, Q.h.periodico, centro);
      }
      if (oficio && (salta || L.falta <= .002)) {
        Q.reloj += Q.dt;
        if (C) pasa(Q, Math.min(Q.dt, .5)); else Q.fase.t = 1.6;
        posaOficio(Q, L, Math.min(L.dt, .3), L.va);
        Q.cabeza = haciaPuesto(L, O.ojos(L.va, L.t.e));
        L.dt = Q.dt = 0;
        L.falta = C ? paso : 1;
        if (cerca) ponUtiles(Q, true);
      }
      const kC = C ? avanzaPose(C, dt, salta, alterna || !salta, 1) : 1, kL = oficio ? avanzaPose(L, dt, salta, alterna, 0) : 1;
      if (cerca && (kL || kC)) acerca(Q, kL, kC);
      hay ||= cerca;
      if (C) dibuja(C, C.G, d);
      if (oficio) dibuja(L, L.G, d); else if (L) { const e = O.seVe(L.x, L.y, L.z); L.dt = dt; if (e >= 0) conversaDePie(L, e); }
    }
    movil.visible = hay && !noche;
  }
  const tiende = (a, b, k, i, n) => { if (k >= 1) for (; i < n; i++) a[i] = b[i]; else for (; i < n; i++) a[i] += (b[i] - a[i]) * k; };
  // Devuelve cuánto avanzó. Quien está lejos o se mueve despacio avanza un cuadro sí y otro no
  function avanzaPose(A, dt, salta, alterna, turno) {
    A.pasa += dt;
    if (alterna && (cuadros + A.Q.i + turno) % 2) return 0;
    const k = salta || A.pasa >= A.falta ? 1 : A.pasa / A.falta;
    A.falta -= A.pasa;
    A.pasa = 0;
    tiende(A.G, A.va, k, 0, 288);
    A.nueva = true;
    return k;
  }
  // Adónde van las herramientas y el paño de un puesto. Devuelve si algo cambió
  const PANO = { P: new Float32Array(NP * 3 * ACTIVOS.length), N: new Float32Array(NP * 3 * ACTIVOS.length) };
  function ponUtiles(Q, activo) {
    const j = ACTIVOS.indexOf(Q.i), trabaja = activo && !!Q.fase && !!Q.C;
    if (j < 0 || !trabaja && Q.enCasa) return false; // cada cosa en su sitio: no hay nada que mover
    Q.enCasa = !trabaja;
    if (!trabaja) Object.assign(Q.h, { cepillo: Q.casa.cepillo, trapo: Q.casa.trapo, pano: 0 });
    ponMano(1 + j * 2, Q, recto(Q.h.cepillo), centro);
    ponMano(2 + j * 2, Q, recto(Q.h.trapo), centro);
    if (Q.S.hace === 'lee' && !(trabaja && Q.C.hace === 'lee')) ponMano(9, Q, null);
    if (Q.h.pano <= 0 && Q.tendido) return true;
    Q.tendido = Q.h.pano <= 0;
    Q.tela = true;
    const { P, N } = PANO, o = j * NP, s = Math.sin(Q.g), c = Math.cos(Q.g), tx = Q.x - centro[0], ty = Q.y - centro[1], tz = Q.z - centro[2];
    tiendePano(Q, P, o);
    peinaPano(P, N, o);
    for (let i = o * 3; i < (o + NP) * 3; i += 3) {
      const x = P[i], z = P[i + 2], nx = N[i], nz = N[i + 2];
      P[i] = tx + x * c + z * s; P[i + 1] += ty; P[i + 2] = tz - x * s + z * c;
      N[i] = nx * c + nz * s; N[i + 2] = -nx * s + nz * c;
    }
    return true;
  }
  // Acerca lo que se ve a donde va: kL, al ritmo de quien embola; kC, al del cliente
  function acerca(Q, kL, kC) {
    const j = ACTIVOS.indexOf(Q.i), V = uM.value;
    if (j < 0) return;
    tiende(V, VAN, kL, (1 + j * 2) * 12, (3 + j * 2) * 12);
    if (Q.S.hace === 'lee') tiende(V, VAN, kC, 108, 120);
    if (!Q.tela) return;
    if (kL >= 1 && Q.tendido) Q.tela = false;        // ya quedó sobre la caja
    const A = movil.geometry.attributes, a = j * NP * 3, b = a + NP * 3;
    tiende(A.position.array, PANO.P, kL, a, b);
    tiende(A.normal.array, PANO.N, kL, a, b);
    A.position.needsUpdate = A.normal.needsUpdate = true;
  }
  // Sombra de contacto de los muebles, que el mapa de sombras no alcanza a dar
  const TRONCOS = { 0: LARGO / 2, 2: LARGO * 3.5 / 9, 3: LARGO * 5.5 / 9 }; // los tres mangos vecinos (vegetacion.js): metros desde la esquina
  function contacto(Q, noche) {
    const l = Q.contactos ||= [false, true].map(n => {
      const l = [], pon = (x, z, w, h, alto, g = 0) => { const a = Q.g + g; l.push([...enMundo(Q, x, Q.sube(x, z) + .012, z), Math.sin(a), Math.cos(a), Q.pz * Math.cos(g) + Q.px * Math.sin(g), 1, 1, 1, w, h, alto, 0, 0, 0, 0]); };
      pon(0, 0, .25, .22, .1);
      if (TRONCOS[Q.i]) { const [X, Z] = enPlaza(TRONCOS[Q.i], 3.1), a = Q.g + Math.atan2(Q.px, Q.pz); l.push([X, pisoPlaza(X, Z) + .001, Z, Math.sin(a), Math.cos(a), Math.hypot(Q.px, Q.pz), 1, 1, 1, .40, .40, .1, 0, 0, 0, 0]); } // el mango de al lado, que si no parece flotar; girada hacia la cuesta para quedar a ras
      if (n) { pon(.47, .02, .15, .19, .1); return l; }
      pon(0, CAJA_Z, .10, .16, .05);
      pon(0, BANCO_Z + .02, .15, .09, .05);
      pon(.51, 1.13, .15, .10, .05, .25);
      return l;
    });
    for (const m of l[+noche]) ciudad.manchas.pon(...m);
  }

  // ================================================================ sentarse
  // Nada personal ni inventado: lo que cualquiera diría al terminar
  const FRASES = ['«Listo. Quedaron como nuevos.»', '«Ahora sí, a caminar por la plaza.»', '«Con buen betún el cuero aguanta más.»', '«Servido. Que tenga buen día.»', '«Si vuelve a llover, venga y los revisamos.»'];
  let frase = Math.floor(Math.random() * 5), cambiando = false;
  const velo = document.getElementById('velo');
  function puedeSentarse() {
    const Q = puestos[4], [x, , z] = enMundo(Q, 0, 0, .35);
    return listo && !sentado && !cambiando && est.andar === 'pie' && !sinNadie() && !!Q.P && Q.L?.vela <= 0 && Math.hypot(x - B.x, z - B.z) < 2.4 && Math.abs(B.y - Q.y) < 2;
  }
  // Lo que se ofrece ahora, con la tecla E adelante, o nada
  function aviso() { return sentado ? sentado.t > .3 ? 'ELevantarse' : '' : puedeSentarse() ? 'ESentarse a embolar' : ''; }
  function accion() {
    if (sentado) { levanta(); return true; }
    if (!puedeSentarse()) return false;
    sienta();
    return true;
  }
  async function trasVelo(f) {
    cambiando = true;
    velo?.classList.add('on');
    await pausa(280);
    try { f(); } finally { await pausa(120); velo?.classList.remove('on'); cambiando = false; }
  }
  function sienta() {
    const t = ciudad.gentio.J.tipo, Q = puestos[4];
    if (!t || !Q.P) return;
    controlJuego.quieto = true;
    trasVelo(() => {
      if (est.andar !== 'pie' || !Q.P) { controlJuego.quieto = false; return; }
      const i = gente.indexOf(Q.L);
      if (i >= 0) gente.splice(i, 1);
      Q.L = enBanco(Q, Q.P);
      Q.L.vela = 0;
      parado.x = 1e6;
      gente.push(Q.L);
      quierePuno(Q.L);
      const C = Object.assign(enSilla(Q, ciudad.gentio.elegida, 'mira'), { t, esc: O.talla(t), tinte: [1, 1, 1], vela: 0, propio: true });
      Q.C = C;
      Q.horma = mideHorma(Q, C);
      Q.fase = { n: 'cepilla', t: ENTRA + .3, T: 6.1, sigue: 'pano' };
      Q.puesto = false;
      sentado = { Q, t: 0, dice: false, fov: cam.fov };
    });
  }
  function levanta() {
    if (!sentado || cambiando) return;
    trasVelo(suelta);
  }
  function suelta() {
    if (!sentado) return;
    const Q = sentado.Q;
    cam.fov = sentado.fov;
    sentado = null;
    controlJuego.quieto = false;
    Q.C = null;
    Q.horma = null;
    Q.enCasa = false;
    if (Q.P) { paraDePie(Q); Q.L.vela = 0; }
  }
  const DURACION = 12.2;
  function mueveSentado(dt) {
    const S = sentado, Q = S.Q, F = Q.fase;
    S.t += dt;
    if (est.andar !== 'pie' || !est.bici || juego.actual) return suelta(); // cambió de modo o empezó una misión
    if (F.n === 'pano' && F.sigue !== 'mira') { F.T = 6.4; F.sigue = 'mira'; }
    if (F.n === 'mira') F.T = 99;
    if (!S.dice && S.t > 10.6) { S.dice = true; avisa(FRASES[frase++ % FRASES.length], 4200); }
    const mueve = tec.has('w') || tec.has('s') || tec.has('a') || tec.has('d') || tec.has('arrowup') || tec.has('arrowdown') || Math.hypot(Marcha.tactil?.x || 0, Marcha.tactil?.y || 0) > .5;
    if (S.t > DURACION + 1.6 || S.t > .8 && mueve || sinNadie()) levanta();
    // la cámara rodea despacio el puesto por el lado despejado
    const k = suave(0, DURACION, S.t), l = Q.lado, alta = innerWidth < innerHeight, a = alta ? .84 - .20 * k : 1.16 - .30 * k, d = alta ? 3.35 - .45 * k : 2.62 - .42 * k;
    miraDesde(Q, [l * Math.sin(a) * d, 1.36 - .22 * k, .62 + Math.cos(a) * d * .82], [0, .76 - .04 * k, .56 + .06 * k], alta ? 54 : 43);
  }
  function miraDesde(Q, ojo, mira, fov) {
    cam.position.set(...enMundo(Q, ...ojo));
    cam.lookAt(...enMundo(Q, ...mira));
    cam.fov = fov;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }

  // ================================================================ para dirigirlos desde un guion
  const TOMAS = {
    manos: [[.88, .80, 1.02], [.0, .42, .80], 36], oficio: [[1.55, .95, .20], [0, .62, 1.02], 36], cliente: [[1.25, 1.22, 1.75], [0, .92, .12], 36],
    conjunto: [[2.75, 1.25, 1.75], [0, .62, .62], 38], bajo: [[1.05, .30, 1.55], [0, .52, .62], 46], detras: [[.95, 1.35, 2.75], [0, .62, .55], 40],
  };
  function ponToma() { miraDesde(toma.Q, toma.ojo, toma.mira, toma.fov); }
  const yo = {
    puestos, gente,
    get listo() { return listo && !!elenco?.size; },
    get solidos() { return !listo || distancia > 170 ? [] : esNoche() ? solidosNoche : solidos; },
    mueve: (dt, T) => { try { mueve(dt, T); } catch (e) { listo = false; suelta(); if (malla) malla.visible = movil.visible = false; console.warn('Los puestos de embolar se detuvieron:', e.message, e.stack); } },
    aviso, accion, sienta: () => puedeSentarse() && sienta(), levanta,
    // quien juega está sentado, o hay una toma en curso: personas.js no lo dibuja de pie
    get ocupado() { return !!sentado || !!toma; },
    congela(si = true) { quieto = !!si; },
    avanza(s) { quieto = true; avance = s; },         // cuadro a cuadro, para grabar: congela y corre estos segundos
    // pon(0, 'cepilla' | 'pano' | 'unta' | 'mira', segundo): qué hace un puesto con cliente desde ahora
    pon(i, faena, t = ENTRA, dura = DURA[faena]) { const Q = puestos[i]; if (Q?.fase && DURA[faena]) { Object.assign(Q.fase, { n: faena, t, T: dura, sigue: null }); Q.puesto = false; } return Q?.fase; },
    // camara(0, 'manos' | 'oficio' | 'cliente' | 'conjunto' | 'bajo' | 'detras') y se queda ahí aunque la persona camine; camara() la devuelve. También { ojo, mira, fov } en el marco del puesto
    camara(i, cual = 'conjunto') {
      if (i === undefined || i === null) { if (toma) cam.fov = toma.antes; toma = null; return null; }
      const Q = puestos[i], q = typeof cual === 'string' ? TOMAS[cual] : [cual.ojo, cual.mira, cual.fov || 38], l = typeof cual === 'string' ? Q.lado : 1;
      toma = { Q, antes: toma ? toma.antes : cam.fov, ojo: [q[0][0] * l, q[0][1], q[0][2]], mira: q[1], fov: q[2] };
      return { ojo: enMundo(Q, ...toma.ojo), mira: enMundo(Q, ...toma.mira), fov: toma.fov };
    },
    enMundo: (i, x, y, z) => enMundo(puestos[i], x, y, z),
  };
  yo.depura = {
    silla, cajaEmbolar, cajon, banquito, cepillo, trapo, periodico, lata, frasco, casa, CASA, ALTO, CAJA_Z, BANCO_Z, PN, PH, tiendePano, peinaPano, posaCliente, posaOficio, pasa, horma, haciaPuesto, ponO: q => O = q, Molde,
    mallas: () => [malla, movil], reparte, tramo, enPlaza, pisoPlaza, quita() { listo = false; suelta(); esc3.remove(malla, movil); },
  };
  return yo;
})();
