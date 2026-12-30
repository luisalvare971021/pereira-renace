// Lugares emblemáticos: modelos a partir de huellas de OpenStreetMap, medidas publicadas y fotos de referencia.
// Cada ficha indica qué parte del modelo es aproximada.
'use strict';

// Puntos dentro de los edificios que este módulo reemplaza (edificios.js no los genera). Con un 0 de tercero, tampoco les hace explanada.
const HUELLAS_HITOS = [
  [1608, 34],     // Catedral
  [1727, 78.5],   // huella automática sin fuente en plena Plaza de Bolívar
  [2181, 726],    // Edificio Invico
  [1786, 57], [1787, 46], [1789, 73],   // Alcaldía
  [1728, 679, 0], [1724, 628, 0], [1748, 640, 0], [1765.6, 630.4, 0], // Gobernación y la explanada del monumento
  [-360, -166], [-366, -188],           // Palacio de Justicia: bloque de atrás
  [-325, -147, 0], [-321.5, -156, 0], [-310, -173, 0], [-310.6, -143, 0], [-318, -144, 0], [-306, -172, 0], [-309, -154, 0], [-316, -155, 0], [-317, -187, 0], [-319, -175, 0], [-322.5, -145, 0], // y su costado sobre la calle 41
  [1963, 307, 0], [1960, 272, 0],       // Centro Cultural Lucy Tejada y el cuerpo bajo del museo
  [1752, 550],    // Teatro Santiago Londoño y Fiducentro
  [1692, 286],    // Edificio Diario del Otún
  [1631, 695, 0], [1608, 692, 0], [1636.8, 637, 0], // antigua Estación del Ferrocarril (con una huella automática repetida) y obelisco del Parque Olaya Herrera
  [2240, 60, 0], [2229.5, 80, 0], [2230, 73, 0], [2231.5, 69, 0], [2232.5, 63, 0], [2233.5, 45, 0], [2231.5, 38, 0], [2236, 32, 0], // Nuestra Señora de la Valvanera
  [2708, 1117],   // OKO Tower
  [1779, 160],    // torre de 20 pisos junto a la plaza
  [1765, 83], [1764, 93], [1766, 111],  // tres edificios de la calle 19 frente a la plaza
  [1711, 9], [1733, 10],                // torre de vidrio y hotel de la carrera 7 frente a la plaza
  [2855, 1468],   // Mónaco
  [1867, 1470],   // Terminal de Transportes
  [2028, 616],    // Iglesia San José
  [1234, -58],    // Iglesia del Claret
  [1235, 20, 0], [1255, -9, 0], [1203, 19, 0], // Parque El Lago: dos huellas automáticas donde no hay edificio (js/parques.js) y el pabellón
  [2914, 850],    // Parque Arboleda
  [-3496, 665],   // Unicentro
  [2042, 333], [2045, 312],             // Ciudad Victoria
  [1525, 668], [1922, 1332], [2629, 1667], [4277, 2460], // estaciones del Megacable
  [-4714, 963.3]  // Obelisco de la Villa Olímpica
];

// Zonas que conviene dejar libres de árboles simulados: [x, z, radio].
const DESPEJE_HITOS = [
  [1719.6, 81, 13], [1703, 76, 26], [1688, 72, 20],
  [1236, 23, 33], [2181, 730, 24], [2249.4, 732, 12],
  [-4675, 1143.5, 104], [-4713.8, 963.3, 12], [-2746, 200.5, 9],
  [2431.2, 2197.8, 11], [3222.2, 766.6, 9], [2220.9, 2854.4, 5],
  [1720.8, 652.1, 17], [1703.3, 646.4, 13], [1770.9, 634.0, 11], [1767.8, 654.8, 12], [1690.8, 635.1, 7], [1688.8, 655.0, 8], [1686.8, 674.9, 8], [1685.0, 692.8, 8], [1703.5, 624.3, 12], // plazoleta, gradas y explanada de la Gobernación
  [1968, 262, 17], [1945, 262, 12], [1631, 695, 22], [1636.8, 637, 9], [2226, 62, 6], [-302, -165, 13]
];

// Árboles vistos en las fotos de cada lugar: [x, z, especie, escala]. Especies de vegetacion.js: 0 redondo, 4 palma real, 5 palma baja, 7 ornamental, 8 arbusto.
const SIEMBRA_HITOS = [
  [1693.0, 613.2, 4, 1.29], [1692.2, 621.1, 4, 1.36], [1691.4, 629.1, 4, 1.25], [1690.6, 637.1, 4, 1.32], [1689.8, 645.0, 4, 1.22], [1689.0, 653.0, 4, 1.29], [1688.2, 660.9, 4, 1.36], [1687.4, 668.9, 4, 1.25], [1686.6, 676.9, 4, 1.32], [1685.8, 684.8, 4, 1.22], [1685.0, 692.8, 4, 1.29], [1684.2, 700.7, 4, 1.36], [1771.6, 673.3, 0, 0.95], [1770.6, 681.2, 0, 0.95], // Gobernación: hilera de palmas reales
  [1692.2, 614.9, 8, 0.70], [1690.9, 619.3, 8, 0.61], [1690.5, 623.2, 8, 0.51], [1691.4, 626.8, 8, 0.53], [1690.9, 631.5, 8, 0.54], [1689.9, 635.3, 8, 0.78], [1690.7, 639.1, 8, 0.79], [1688.5, 643.6, 8, 0.59], [1688.4, 646.8, 8, 0.59], [1690.3, 650.9, 8, 0.67], [1689.3, 655.1, 8, 0.66], [1686.9, 658.8, 8, 0.56], [1688.6, 663.1, 8, 0.59], [1687.9, 667.2, 8, 0.59], [1688.2, 671.4, 8, 0.57], [1687.1, 675.2, 8, 0.76], [1687.2, 679.0, 8, 0.79], [1684.7, 683.1, 8, 0.73], [1684.4, 687.2, 8, 0.51], [1685.8, 691.5, 8, 0.67] // arbustos entre las palmas de la Gobernación
];

// Terreno que en las fotos es llano y la malla de elevación deja inclinado: [x0, x1, z0, z1, altura] de los nodos que se nivelan.
const LLANOS_HITOS = [
  [1595, 1645, 685, 695, 1.05], [1655, 1665, 685, 695, 1.7] // antigua Estación del Ferrocarril
];

{
  const GRADO = Math.PI / 180;
  const TIPO = {
    liso: 0, ladrillo: 1, lamina: 2, teja: 3, cortina: 4, ventana: 5, concreto: 6, adoquin: 7,
    cesped: 8, luz: 9, asientos: 10, panel: 11, placa: 12, plaza: 13, pista: 14, estanque: 15, corrugado: 16, puerta: 17, vitral: 18, vivienda: 19,
    bronce: 20, ladrilloFino: 21, laminaFina: 22, estriado: 23, malla: 24, bronceParque: 29, piedraParque: 30, aguaLago: 31
  };

  // ---------------------------------------------------------------- constructor de mallas
  // Acumula geometría con un marco local: x hacia el rumbo dado, y arriba, z a la derecha del rumbo.
  class Obra {
    constructor() {
      this.P = []; this.N = []; this.C = []; this.U = []; this.K = []; this.I = [];
      this.n = 0;
      this.marco = { x: 0, y: 0, z: 0, c: 1, s: 0 };
      this.pintar(0xffffff);
    }

    // color en hexadecimal sRGB; brillo: proporción de ventanas encendidas o fuerza de la luz nocturna
    pintar(color, tipo = TIPO.liso, rugosidad = .85, metal = 0, brillo = 0, semilla = .5) {
      this.t = {
        c: [color >> 16 & 255, color >> 8 & 255, color & 255, Math.round(semilla * 255)],
        k: [tipo, Math.round(rugosidad * 255), Math.round(metal * 255), Math.round(clamp(brillo, 0, 1) * 255)]
      };
      return this;
    }

    // fija el origen del lugar y el rumbo (grados desde el norte, sentido horario) del eje x local
    lugar(x, y, z, rumbo = 90) {
      const a = (rumbo - 90) * GRADO;
      this.marco = { x, y, z, c: Math.cos(a), s: Math.sin(a) };
      return this;
    }

    // ejecuta fn en un marco hijo, girado «giro» grados del eje x hacia el eje z
    con(x, y, z, giro, fn) {
      const m = this.marco, g = giro * GRADO, c = Math.cos(g), s = Math.sin(g);
      this.marco = {
        x: m.x + x * m.c - z * m.s,
        y: m.y + y,
        z: m.z + x * m.s + z * m.c,
        c: m.c * c - m.s * s,
        s: m.s * c + m.c * s
      };
      fn(this);
      this.marco = m;
      return this;
    }

    mundo(x, z) {
      const m = this.marco;
      return [m.x + x * m.c - z * m.s, m.z + x * m.s + z * m.c];
    }

    vert(p, n, u, v) { return this.punto(p[0], p[1], p[2], n[0], n[1], n[2], u, v); }

    // lo mismo, con números sueltos: es lo que más se llama y así no crea objetos
    punto(x, y, z, nx, ny, nz, u, v) {
      const m = this.marco, c = this.t.c, k = this.t.k;
      this.P.push(m.x + x * m.c - z * m.s, m.y + y, m.z + x * m.s + z * m.c);
      this.N.push(nx * m.c - nz * m.s, ny, nx * m.s + nz * m.c);
      this.C.push(c[0], c[1], c[2], c[3]);
      this.K.push(k[0], k[1], k[2], k[3]);
      this.U.push(u, v);
      return this.n++;
    }

    // triángulo cuyo giro coincide con la normal de sus vértices
    tri(a, b, c) {
      const P = this.P, N = this.N, i = a * 3, j = b * 3, k = c * 3;
      const ux = P[j] - P[i], uy = P[j + 1] - P[i + 1], uz = P[j + 2] - P[i + 2];
      const vx = P[k] - P[i], vy = P[k + 1] - P[i + 1], vz = P[k + 2] - P[i + 2];
      const d = (uy * vz - uz * vy) * N[i] + (uz * vx - ux * vz) * N[i + 1] + (ux * vy - uy * vx) * N[i + 2];
      if (d >= 0) this.I.push(a, b, c); else this.I.push(a, c, b);
    }

    // cara plana de tres o cuatro puntos; la textura se mide en metros sobre la cara
    cara(ps, uv, afuera) {
      const a = ps[0], b = ps[1], c = ps[2], m = ps.length > 3 ? 4 : 3, f = m > 3 ? ps[3] : c;
      const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], fx = f[0] - a[0], fy = f[1] - a[1], fz = f[2] - a[2];
      let nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx;
      let l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      if (afuera && nx * afuera[0] + ny * afuera[1] + nz * afuera[2] < 0) l = -l;
      nx /= l; ny /= l; nz /= l;
      const h = Math.sqrt(nx * nx + nz * nz), hv = Math.abs(ny) > .2 ? h : 1, k = this.n;
      for (let i = 0; i < m; i++) {
        const p = ps[i];
        if (uv) this.punto(p[0], p[1], p[2], nx, ny, nz, uv[i][0], uv[i][1]);
        else if (h < .35) this.punto(p[0], p[1], p[2], nx, ny, nz, p[0], p[2]);
        else this.punto(p[0], p[1], p[2], nx, ny, nz, (p[0] * -nz + p[2] * nx) / h, p[1] / hv);
      }
      this.tri(k, k + 1, k + 2);
      if (m > 3) this.tri(k, k + 2, k + 3);
      return this;
    }

    // caja apoyada en y, centrada en x, z
    caja(x, y, z, a, h, f, sinBase = true) {
      const x0 = x - a / 2, x1 = x + a / 2, z0 = z - f / 2, z1 = z + f / 2, y1 = y + h;
      this.cara([[x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1]], 0, [0, 0, 1]);
      this.cara([[x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0]], 0, [0, 0, -1]);
      this.cara([[x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1]], 0, [1, 0, 0]);
      this.cara([[x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0]], 0, [-1, 0, 0]);
      this.cara([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], 0, [0, 1, 0]);
      if (!sinBase) this.cara([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], 0, [0, -1, 0]);
      return this;
    }

    // tapa horizontal de un polígono [[x, z], ...]
    tapa(poli, y, arriba = true) {
      const n = [0, arriba ? 1 : -1, 0];
      const k = poli.map(p => this.vert([p[0], y, p[1]], n, p[0], p[1]));
      const T = THREE.ShapeUtils.triangulateShape(poli.map(p => new THREE.Vector2(p[0], p[1])), []);
      for (const t of T) this.tri(k[t[0]], k[t[1]], k[t[2]]);
      return this;
    }

    // cara vertical de un polígono [[x, y], ...] que mira hacia +z
    tapaVertical(poli, z) {
      const k = poli.map(p => this.vert([p[0], p[1], z], [0, 0, 1], p[0], p[1]));
      const T = THREE.ShapeUtils.triangulateShape(poli.map(p => new THREE.Vector2(p[0], p[1])), []);
      for (const t of T) this.tri(k[t[0]], k[t[1]], k[t[2]]);
      return this;
    }

    // muros de un polígono; escV ajusta la altura de piso de las texturas de ventanas (3 m)
    muros(poli, y0, y1, escV = 1, v0 = 0) {
      let u = 0;
      const area = signo(poli);
      poli.forEach((a, i) => {
        const b = poli[(i + 1) % poli.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < .01) return;
        const n = [(b[1] - a[1]) / l * area, 0, -(b[0] - a[0]) / l * area];
        const h = (y1 - y0) * escV;
        this.cara([[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], [[u, v0], [u + l, v0], [u + l, v0 + h], [u, v0 + h]], n);
        u += l;
      });
      return this;
    }

    prisma(poli, y0, y1, escV = 1, v0 = 0) {
      return this.muros(poli, y0, y1, escV, v0).tapa(poli, y1);
    }

    // banda que sobresale «vuelo» metros del contorno, con sus tapas
    losa(poli, y0, y1, vuelo) {
      const q = crecer(poli, vuelo);
      this.muros(q, y0, y1);
      for (let i = 0; i < q.length; i++) {
        const j = (i + 1) % q.length;
        const a = poli[i], b = poli[j], c = q[j], d = q[i];
        this.cara([[d[0], y1, d[1]], [c[0], y1, c[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], 0, [0, 1, 0]);
        this.cara([[a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y0, c[1]], [d[0], y0, d[1]]], 0, [0, -1, 0]);
      }
      return this;
    }

    // sólido de revolución con perfil [[radio, altura], ...]; con pocas caras y suave=false queda facetado
    torno(x, y, z, perfil, lados = 16, suave = true, fase = 0, arco = 360) {
      const paso = arco * GRADO / lados, f0 = fase * GRADO;
      const dir = i => [Math.cos(f0 + paso * i), Math.sin(f0 + paso * i)];
      let v = 0;
      for (let j = 1; j < perfil.length; j++) {
        const [r0, h0] = perfil[j - 1], [r1, h1] = perfil[j], l = Math.hypot(r1 - r0, h1 - h0);
        if (l < 1e-6) continue;
        const nr = (h1 - h0) / l, ny = (r0 - r1) / l;
        for (let i = 0; i < lados; i++) {
          const a = dir(i), b = dir(i + 1), m = dir(i + .5), rm = Math.max(r0, r1) * paso;
          const na = suave ? a : m, nb = suave ? b : m;
          const p = (d, r, h, n, u, w) => this.vert([x + d[0] * r, y + h, z + d[1] * r], [n[0] * nr, ny, n[1] * nr], u, w);
          const u0 = i * rm, u1 = u0 + rm;
          const k = [p(a, r0, h0, na, u0, v), p(b, r0, h0, nb, u1, v), p(b, r1, h1, nb, u1, v + l), p(a, r1, h1, na, u0, v + l)];
          if (r0 > 1e-4) this.tri(k[0], k[1], k[2]);
          if (r1 > 1e-4) this.tri(k[0], k[2], k[3]);
        }
        v += l;
      }
      return this;
    }

    // tubo cónico entre dos puntos locales
    tubo(a, b, r0, r1 = r0, lados = 8, tapas = false) {
      const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length() || 1;
      d.divideScalar(l);
      const e = Math.abs(d.y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
      const s = new THREE.Vector3().crossVectors(d, e).normalize(), t = new THREE.Vector3().crossVectors(d, s);
      const aro = (p, r) => {
        const k = [];
        for (let i = 0; i <= lados; i++) {
          const g = i / lados * Math.PI * 2, c = Math.cos(g), q = Math.sin(g);
          const n = [s.x * c + t.x * q, s.y * c + t.y * q, s.z * c + t.z * q];
          k.push(this.vert([p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r], n, g * r, p === a ? 0 : l));
        }
        return k;
      };
      const A = aro(a, r0), B = aro(b, r1);
      for (let i = 0; i < lados; i++) {
        this.tri(A[i], A[i + 1], B[i + 1]);
        this.tri(A[i], B[i + 1], B[i]);
      }
      if (tapas) {
        for (const [p, r, sg] of [[a, r0, -1], [b, r1, 1]]) {
          const n = [d.x * sg, d.y * sg, d.z * sg], c = this.vert(p, n, 0, 0), k = [];
          for (let i = 0; i <= lados; i++) {
            const g = i / lados * Math.PI * 2, co = Math.cos(g) * r, si = Math.sin(g) * r;
            k.push(this.vert([p[0] + s.x * co + t.x * si, p[1] + s.y * co + t.y * si, p[2] + s.z * co + t.z * si], n, co, si));
          }
          for (let i = 0; i < lados; i++) this.tri(c, k[i], k[i + 1]);
        }
      }
      return this;
    }

    // viga rectangular entre dos puntos: ancho horizontal w, canto h
    viga(a, b, w, h) {
      const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      const s = Math.abs(d.y) > .999 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(-d.z, 0, d.x).normalize();
      const t = new THREE.Vector3().crossVectors(s, d);
      if (t.y < 0) t.negate();
      const sec = p => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [p[0] + s.x * i * w / 2 + t.x * j * h / 2, p[1] + s.y * i * w / 2 + t.y * j * h / 2, p[2] + s.z * i * w / 2 + t.z * j * h / 2]);
      return this.trama([sec(a), sec(b)], true);
    }

    // une secciones de igual número de puntos con caras planas
    trama(secs, tapas = false) {
      const m = secs[0].length;
      const centro = s => s.reduce((q, p) => [q[0] + p[0] / m, q[1] + p[1] / m, q[2] + p[2] / m], [0, 0, 0]);
      for (let j = 1; j < secs.length; j++) {
        const A = secs[j - 1], B = secs[j], ca = centro(A), cb = centro(B);
        for (let i = 0; i < m; i++) {
          const k = (i + 1) % m;
          const o = [0, 1, 2].map(q => (A[i][q] + A[k][q] + B[i][q] + B[k][q]) / 4 - (ca[q] + cb[q]) / 2);
          this.cara([A[i], A[k], B[k], B[i]], 0, o);
        }
      }
      if (tapas) {
        for (const [s, o] of [[secs[0], secs[1]], [secs[secs.length - 1], secs[secs.length - 2]]]) {
          const c = centro(s), e = centro(o), n = [c[0] - e[0], c[1] - e[1], c[2] - e[2]];
          for (let i = 1; i < m - 1; i++) this.cara([s[0], s[i], s[i + 1]], 0, n);
        }
      }
      return this;
    }

    // superficie paramétrica suave f(u, v) -> [x, y, z]
    manto(f, nu, nv, cu = 1, cv = 1) {
      const Q = [], e = 1e-3, base = this.n;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const u = i / nu, v = j / nv, p = f(u, v);
        const a = f(Math.min(1, u + e), v), b = f(Math.max(0, u - e), v), c = f(u, Math.min(1, v + e)), d = f(u, Math.max(0, v - e));
        const x = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], y = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
        const n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(...n) || 1;
        this.vert(p, [n[0] / l, n[1] / l, n[2] / l], u * cu, v * cv);
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const k = base + j * (nu + 1) + i;
        this.tri(k, k + 1, k + nu + 2);
        this.tri(k, k + nu + 2, k + nu + 1);
      }
      return this;
    }

    // Muro plano en x: 0..w, y: 0..h, mirando hacia +z, con vanos reales.
    // vano: {x: centro, y: base, w, h, arco, fondo, d: profundidad, marco}
    muro(w, h, vanos, o = {}) {
      const contorno = o.contorno || [[0, 0], [w, 0], [w, h], [0, h]];
      const bordes = vanos.map(v => {
        const r = v.w / 2, x0 = v.x - r, x1 = v.x + r;
        if (v.oculo) return anillo(v.x, v.y, r, 20);
        if (!v.arco) return [[x0, v.y], [x1, v.y], [x1, v.y + v.h], [x0, v.y + v.h]];
        if (v.arco === 2) { // ojival: dos arcos con centro en el arranque opuesto
          const q = [[x0, v.y], [x1, v.y]], y = v.y + v.h - v.w * .866;
          for (let i = 0; i <= 5; i++) q.push([x0 + v.w * Math.cos(Math.PI * i / 15), y + v.w * Math.sin(Math.PI * i / 15)]);
          for (let i = 4; i >= 0; i--) q.push([x1 - v.w * Math.cos(Math.PI * i / 15), y + v.w * Math.sin(Math.PI * i / 15)]);
          return q;
        }
        const q = [[x0, v.y], [x1, v.y]], y = v.y + v.h - r;
        for (let i = 0; i <= 10; i++) q.push([v.x + Math.cos(Math.PI * i / 10) * r, y + Math.sin(Math.PI * i / 10) * r]);
        return q;
      });
      const V = q => q.map(p => new THREE.Vector2(p[0], p[1]));
      const todos = [contorno, ...bordes].flat();
      const k = todos.map(p => this.vert([p[0], p[1], 0], [0, 0, 1], p[0], p[1]));
      for (const t of THREE.ShapeUtils.triangulateShape(V(contorno), bordes.map(V))) this.tri(k[t[0]], k[t[1]], k[t[2]]);
      const estilo = this.t;
      vanos.forEach((v, i) => {
        const q = bordes[i], d = v.d ?? .35;
        this.t = v.marco || estilo;
        for (let a = 0; a < q.length; a++) {
          const b = (a + 1) % q.length;
          this.cara([[q[a][0], q[a][1], 0], [q[b][0], q[b][1], 0], [q[b][0], q[b][1], -d], [q[a][0], q[a][1], -d]], 0, [v.x - (q[a][0] + q[b][0]) / 2, v.y + (v.oculo ? 0 : v.h / 2) - (q[a][1] + q[b][1]) / 2, 0]);
        }
        if (v.fondo) {
          this.t = v.fondo;
          const z = q.map(p => this.vert([p[0], p[1], -d], [0, 0, 1], p[0], p[1]));
          for (const t of THREE.ShapeUtils.triangulateShape(V(q), [])) this.tri(z[t[0]], z[t[1]], z[t[2]]);
        }
        if (v.aro) { // moldura alrededor del arco u óculo
          this.t = v.aro;
          const e = v.anchoAro || .3, s = .12, ini = v.oculo || !v.arco ? 0 : 1, m = v.oculo ? q.length : q.length - 1;
          for (let a = ini; a < m; a++) {
            const b = (a + 1) % q.length, cy = v.oculo ? v.y : v.y + v.h - v.w * (v.arco === 2 ? .866 : .5);
            const fuera = p => {
              const dy = Math.max(0, p[1] - cy), dx = p[0] - v.x, l = v.oculo ? Math.hypot(dx, p[1] - cy) : Math.hypot(dx, dy) || 1;
              return [p[0] + dx / l * e, p[1] + (v.oculo ? p[1] - cy : dy) / l * e];
            };
            const A = q[a], B = q[b], Ao = fuera(A), Bo = fuera(B);
            const la = a * 1.0472 * (v.w / 2 + e / 2) * .3, lb = la + Math.hypot((B[0] + Bo[0] - A[0] - Ao[0]) / 2, (B[1] + Bo[1] - A[1] - Ao[1]) / 2); // dovelas: u sigue el arco
            this.cara([[A[0], A[1], s], [B[0], B[1], s], [Bo[0], Bo[1], s], [Ao[0], Ao[1], s]], v.dovelas && [[la, 0], [lb, 0], [lb, e], [la, e]], [0, 0, 1]);
            this.cara([[Ao[0], Ao[1], 0], [Bo[0], Bo[1], 0], [Bo[0], Bo[1], s], [Ao[0], Ao[1], s]], 0, [Ao[0] - A[0], Ao[1] - A[1], 0]);
          }
        }
        this.t = estilo;
      });
      return this;
    }

    // muro entre dos puntos del plano local, mirando a la derecha del recorrido a -> b
    muroEntre(a, b, y, h, vanos, o) {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return this.con(a[0], y, a[1], Math.atan2(b[1] - a[1], b[0] - a[0]) / GRADO, q => q.muro(l, h, vanos(l), o));
    }

    // techo a dos aguas sobre un rectángulo: cumbrera paralela a x
    dosAguas(x0, x1, z0, z1, y, alto, alero = .5, grosor = .25) {
      const zm = (z0 + z1) / 2, p = alto / ((z1 - z0) / 2), e = alero, y0 = y - p * e;
      const xa = x0 - e * .5, xb = x1 + e * .5;
      for (const s of [-1, 1]) {
        const zb = s < 0 ? z0 - e : z1 + e, L = Math.hypot(zb - zm, alto + p * e);
        this.cara([[xa, y0, zb], [xb, y0, zb], [xb, y + alto, zm], [xa, y + alto, zm]], [[xa, 0], [xb, 0], [xb, L], [xa, L]], [0, 1, s * .4]);
        this.cara([[xa, y0 - grosor, zb], [xb, y0 - grosor, zb], [xb, y0, zb], [xa, y0, zb]], [[0, 0], [0, 0], [0, 0], [0, 0]], [0, 0, s]);
        for (const x of [xa, xb]) this.cara([[x, y0 - grosor, zb], [x, y0, zb], [x, y + alto, zm], [x, y + alto - grosor, zm]], [[0, 0], [0, 0], [0, 0], [0, 0]], [x === xa ? -1 : 1, 0, 0]);
      }
      return this;
    }

    cruz(x, y, z, h, giro = 0) {
      return this.con(x, y, z, giro, o => o.caja(0, 0, 0, h * .08, h, h * .08).caja(0, h * .6, 0, h * .08, h * .09, h * .55, false));
    }

    geometria() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
      const N = this.N, normal = new Int8Array(N.length);
      for (let i = 0; i < N.length; i++) normal[i] = Math.round(clamp(N[i], -1, 1) * 127);
      g.setAttribute('normal', new THREE.BufferAttribute(normal, 3, true));
      g.setAttribute('hc', new THREE.BufferAttribute(new Uint8Array(this.C), 4, true));
      g.setAttribute('hk', new THREE.BufferAttribute(new Uint8Array(this.K), 4, false));
      g.setAttribute('hu', new THREE.Float32BufferAttribute(this.U, 2));
      g.setIndex(this.n > 65535 ? new THREE.Uint32BufferAttribute(this.I, 1) : new THREE.Uint16BufferAttribute(this.I, 1));
      g.computeBoundingSphere();
      return g;
    }
  }

  const signo = q => {
    let a = 0;
    q.forEach((p, i) => { const r = q[(i + 1) % q.length]; a += p[0] * r[1] - r[0] * p[1]; });
    return a > 0 ? 1 : -1;
  };
  const crecer = (q, d) => {
    const s = signo(q), n = q.length;
    return q.map((p, i) => {
      const a = q[(i + n - 1) % n], b = q[(i + 1) % n];
      const l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, l2 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
      const n1 = [(p[1] - a[1]) / l1 * s, -(p[0] - a[0]) / l1 * s], n2 = [(b[1] - p[1]) / l2 * s, -(b[0] - p[0]) / l2 * s];
      const k = Math.max(.45, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
      return [p[0] + (n1[0] + n2[0]) / k * d, p[1] + (n1[1] + n2[1]) / k * d];
    });
  };
  const anillo = (x, y, r, n) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * Math.PI * 2) * r, y + Math.sin(i / n * Math.PI * 2) * r]);
  const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const estilo = (...a) => new Obra().pintar(...a).t;

  // ---------------------------------------------------------------- escultura: campo de distancias a malla suave
  const cap = (a, b, ra, rb = ra) => ({ a, b, ra, rb, e: [b[0] - a[0], b[1] - a[1], b[2] - a[2]] });
  const eli = (c, r) => ({ c, r });
  function distancia(p, x, y, z) {
    if (p.r) {
      const dx = x - p.c[0], dy = y - p.c[1], dz = z - p.c[2], [a, b, c] = p.r;
      const k0 = Math.sqrt(dx * dx / (a * a) + dy * dy / (b * b) + dz * dz / (c * c));
      if (k0 < 1e-3) return -Math.min(a, b, c);
      const k1 = Math.sqrt(dx * dx / (a * a * a * a) + dy * dy / (b * b * b * b) + dz * dz / (c * c * c * c));
      return k0 * (k0 - 1) / k1;
    }
    const e = p.e, ax = x - p.a[0], ay = y - p.a[1], az = z - p.a[2];
    const q = e[0] * e[0] + e[1] * e[1] + e[2] * e[2] || 1;
    const t = Math.min(1, Math.max(0, (ax * e[0] + ay * e[1] + az * e[2]) / q));
    const ux = ax - e[0] * t, uy = ay - e[1] * t, uz = az - e[2] * t;
    return Math.sqrt(ux * ux + uy * uy + uz * uz) - p.ra - (p.rb - p.ra) * t;
  }
  // grupos: [{k: suavidad de la unión, p: [primitivas]}]
  function esculpir(grupos, h, min, max) {
    const f = (G, x, y, z) => {
      let D = 1e9;
      for (let i = 0; i < G.length; i++) {
        const g = G[i], ps = g.p, k = g.k;
        let d = 1e9;
        for (let j = 0; j < ps.length; j++) {
          const e = distancia(ps[j], x, y, z), q = Math.max(0, k - Math.abs(d - e)) / k;
          d = Math.min(d, e) - q * q * k * .25;
        }
        const u = .06, q = Math.max(0, u - Math.abs(D - d)) / u;
        D = Math.min(D, d) - q * q * u * .25;
      }
      return D;
    };
    // por bloque solo se evalúan las primitivas que pueden tocarlo
    const B = 6, n = [0, 1, 2].map(i => Math.ceil((max[i] - min[i]) / h / B) * B + 1);
    const F = new Float32Array(n[0] * n[1] * n[2]).fill(1), id = (i, j, k) => (k * n[1] + j) * n[0] + i;
    const visto = new Uint8Array(F.length), radio = B * h * .87 * 1.35;
    const bloques = [];
    for (let k = 0; k < n[2] - 1; k += B) for (let j = 0; j < n[1] - 1; j += B) for (let i = 0; i < n[0] - 1; i += B) {
      const cx = min[0] + (i + B / 2) * h, cy = min[1] + (j + B / 2) * h, cz = min[2] + (k + B / 2) * h, G = [];
      for (const g of grupos) {
        const p = g.p.filter(q => distancia(q, cx, cy, cz) < radio * 1.5 + g.k);
        if (p.length) G.push({ k: g.k, p });
      }
      if (!G.length || Math.abs(f(G, cx, cy, cz)) > radio * 1.2) continue;
      bloques.push([i, j, k, G]);
      for (let c1 = k; c1 <= k + B; c1++) for (let b1 = j; b1 <= j + B; b1++) for (let a1 = i; a1 <= i + B; a1++) {
        const q = id(a1, b1, c1);
        if (visto[q]) continue;
        visto[q] = 1;
        F[q] = f(G, min[0] + a1 * h, min[1] + b1 * h, min[2] + c1 * h);
      }
    }
    const vert = new Int32Array(F.length).fill(-1), P = [], caras = [], grupo = [];
    const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (const [i0, j0, k0, G] of bloques) for (let k = k0; k < k0 + B; k++) for (let j = j0; j < j0 + B; j++) for (let i = i0; i < i0 + B; i++) {
      const v = [];
      for (let q = 0; q < 8; q++) v.push(F[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]);
      let m = 0, x = 0, y = 0, z = 0;
      for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) {
        const t = v[a] / (v[a] - v[b]);
        x += (a & 1) + ((b & 1) - (a & 1)) * t;
        y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t;
        z += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
        m++;
      }
      if (!m) continue;
      vert[id(i, j, k)] = P.length;
      P.push([min[0] + (i + x / m) * h, min[1] + (j + y / m) * h, min[2] + (k + z / m) * h]);
      caras.push([i, j, k]);
      grupo.push(G);
    }
    const I = [], une = (a, b, c, d) => { if (a >= 0 && b >= 0 && c >= 0 && d >= 0) I.push([a, b, c], [a, c, d]); };
    for (const [i, j, k] of caras) {
      const s = F[id(i, j, k)] < 0;
      if (j && k && s !== F[id(i + 1, j, k)] < 0) une(vert[id(i, j, k)], vert[id(i, j - 1, k)], vert[id(i, j - 1, k - 1)], vert[id(i, j, k - 1)]);
      if (i && k && s !== F[id(i, j + 1, k)] < 0) une(vert[id(i, j, k)], vert[id(i - 1, j, k)], vert[id(i - 1, j, k - 1)], vert[id(i, j, k - 1)]);
      if (i && j && s !== F[id(i, j, k + 1)] < 0) une(vert[id(i, j, k)], vert[id(i - 1, j, k)], vert[id(i - 1, j - 1, k)], vert[id(i, j - 1, k)]);
    }
    const e = h * .5, N = P.map(([x, y, z], i) => {
      const G = grupo[i], g = [f(G, x + e, y, z) - f(G, x - e, y, z), f(G, x, y + e, z) - f(G, x, y - e, z), f(G, x, y, z + e) - f(G, x, y, z - e)], l = Math.hypot(...g) || 1;
      return g.map(t => t / l);
    });
    return { P, N, I };
  }
  function ponerEscultura(o, m) {
    const k = m.P.map((p, i) => o.vert(p, m.N[i], p[0], p[1]));
    for (const [a, b, c] of m.I) o.tri(k[a], k[b], k[c]);
  }

  // ---------------------------------------------------------------- material único con acabados por tipo
  const GLSL_COMUN = `
    varying vec4 vHC; varying vec4 vHK; varying vec2 vHU; varying vec3 vHN; varying float vHD;
    uniform float uNoche, uMojado, uTinteH; uniform sampler2D uRuido, uMapa; uniform vec2 uCaja; varying vec2 vHP; varying float vHY;
    vec3 hEmi; float hRug, hMet, hAlt, hViejo, hVid; vec3 hGiro;
    uniform float uTh; float hLago=0.;
    #ifdef OBRA
      uniform vec4 uObraH; uniform float uDesde; varying float vYo; // uObraH = (base, alto, avance, 1 si se levanta de nuevo)
      float trh(float a, float b){ return clamp((uObraH.z-a)/(b-a),0.,1.); }
    #endif
    float h1(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
    float hn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y); }
    // línea periódica con cobertura por píxel; de lejos queda en su promedio
    float raya(float x, float p, float w, float f){
      float d=abs(fract(x/p-.5)-.5)*p;
      return mix(clamp((w*.5-d)/max(f,1e-4)+.5,0.,1.), w/p, smoothstep(.3,.8,f/p));
    }
    float tapa1(float d, float f){ return clamp(d/max(f,1e-4)+.5,0.,1.); }
    #ifdef SALAS
    // Lo que se ve de noche detrás de un vidrio encendido: una caja con paralaje, su luminaria, muebles y caída de luz.
    // q: punto en el vano (m); d: avance lateral por metro de fondo; e: ancho y alto; z: azar del cuarto; f: ancho del píxel
    vec3 cuartoNoche(vec2 q, vec2 d, vec2 e, vec3 z, bool ofi, float f){
      vec2 h=step(0.,d), tt=(h*e-q)/(d+(h*2.-1.)*1e-4);
      float prof=ofi?4.6+2.6*z.y:3.+1.6*z.y, th=clamp(min(tt.x,tt.y),0.,prof), b=f*1.6+.006, zm=.9+.9*z.z;
      bool fondo=th>prof-.001, plano=!fondo&&tt.y<tt.x;
      vec3 p=vec3(q+d*th,th), k=max(min(p,vec3(e,prof)-p),0.), l=vec3(e.x*.5,e.y-.45,prof*.45)-p;
      vec3 c=ofi?vec3(.58,.59,.56):mix(vec3(.62,.54,.40),vec3(.50,.54,.48),step(.5,z.z));
      float luz=(ofi?.66+.34*p.y/e.y:2.2/(1.+.60*dot(l,l)))*(1.-.36*clamp(exp(-4.*k.x)+exp(-4.*k.y)+exp(-4.*k.z)-1.,0.,1.));
      if(fondo){ // puerta, y tablero o cuadro
        c=mix(c,vec3(.17,.115,.075),tapa1(.45-abs(p.x-e.x*(.22+.56*z.x)),b)*tapa1(2.05-p.y,b));
        c=mix(c,ofi?vec3(.78):vec3(.20,.19,.14),tapa1((ofi?.70:.34)-abs(p.x-e.x*(.80-.56*z.x)),b)*tapa1((ofi?.40:.27)-abs(p.y-1.62),b));
      } else if(plano&&d.y>0.){ // cielo raso: tubos en la oficina, plafón en la vivienda
        vec2 g=ofi?abs(fract(p.xz/vec2(1.5,2.1))-.5)*vec2(1.5,2.1)-vec2(.15,.60):vec2(length(p.xz-vec2(e.x*.5,prof*.45))-.20);
        c=vec3(.72,.71,.68)+(ofi?3.8:3.6)*tapa1(-g.x,b)*tapa1(-g.y,b)+.30*exp(-5.*max(max(g.x,g.y),0.));
      } else if(plano) c=ofi?vec3(.24,.24,.23):vec3(.30,.20,.12);
      vec2 m=q+d*zm;
      if(zm<th&&m.y<1.3){ // muebles a contraluz: escritorio con pantalla y silla, o sofá
        float x=mod(m.x+z.x*3.,ofi?1.8:2.6)-(ofi?.9:1.3), a=abs(x), s;
        if(ofi) s=max(max(tapa1(.75-a,b)*tapa1(.025-abs(m.y-.73),b),tapa1(.02-abs(a-.72),b)*tapa1(.73-m.y,b)),max(tapa1(.27-abs(x-.22),b)*tapa1(.16-abs(m.y-1.0),b),tapa1(.22-abs(x+.38),b)*tapa1(.30-abs(m.y-.70),b)));
        else s=max(tapa1(1.-a,b)*tapa1(.50-m.y,b),tapa1(.88-a,b)*tapa1(.82-m.y,b));
        c=mix(c,vec3(.075,.07,.065),s);
      }
      return c*luz*(1.-.22*th/prof);
    }
    #endif
    #if PARTE==3
    // Lo que ve el agua del estanque por encima de la orilla: copas de los árboles y, entre ellas, fachadas claras
    vec3 orillaLago(vec3 R, vec3 cielo, vec3 luz){
      float az=atan(R.z,R.x)/6.28318, k=az*46., fa=texture2D(uRuido,vec2(az*3.,.31)).r, fb2=texture2D(uRuido,vec2(az*11.,.72)).r;
      float copa=.05+.50*smoothstep(.34,.72,fa)*(.72+.5*fb2), casa=.07+.17*h1(vec2(floor(k),4.)), torre=.95*tapa1(.016-abs(abs(az)-.5+.004),.002);
      float w=fwidth(R.y)+.012; vec3 muro=mix(vec3(.34,.29,.24),vec3(.50,.47,.42),h1(vec2(floor(k),9.)))*(1.-.5*step(abs(fract(k*5.)-.5),.25)*step(abs(fract(R.y*21.)-.5),.25));
      vec3 c=mix(cielo,muro*luz*.32,1.-smoothstep(casa-w,casa+w,R.y)); c=mix(c,vec3(.10,.115,.13)*luz*.30,1.-smoothstep(torre-w,torre+w,R.y));
      return mix(c,vec3(.050,.085,.022)*(.5+fb2)*luz*.42,1.-smoothstep(copa-w*2.,copa+w*2.,R.y));
    }
    #endif
    vec3 acabado(vec3 n){
      int t=int(vHK.x+.5); vec2 u=vHU, w=fwidth(u); float f=max(w.x,w.y), s=floor(vHC.a*255.+.5)/255., br=vHK.w/255.; // sin redondear, el azar de cada cuarto cambia de un píxel a otro
      #ifdef SALAS
      // hacia dónde avanza la mirada sobre la textura por cada metro que entra en la fachada
      vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition), nv=cross(dx,dy), r1=cross(dy,nv), r2=cross(nv,dx);
      vec2 rayo=-(dFdx(u)*dot(vViewPosition,r1)+dFdy(u)*dot(vViewPosition,r2))/max(length(nv)*abs(dot(vViewPosition,nv)),1e-20);
      #endif
      vec3 c=pow(vHC.rgb,vec3(2.2));
      hRug=vHK.y/255.; hMet=vHK.z/255.; hAlt=0.; hVid=0.; hEmi=vec3(0.); hGiro=vec3(0.);
      bool vitral=t==18, vivienda=t==19; if(vitral||vivienda) t=5;
      vec4 g1=texture2D(uRuido,u*.097+s*3.1), g2=texture2D(uRuido,u.yx*.61);
      float cerca=1.-smoothstep(.02,.12,f), fino=1.-smoothstep(.006,.03,f), man=g1.r*.62+g2.r*.38;
      float pared=t<3||t==6||t==11||t==12?1.-smoothstep(.28,.46,abs(n.y)):0.; // gradual: en una escultura, un corte seco deja una costura de puntos claros
      if(pared>0.){ // polvo, escurrimientos y grano del revoque o de la piedra
        float ch=texture2D(uRuido,vec2(u.x*.31+s,u.y*.017+s*.7)).r*.6+texture2D(uRuido,vec2(u.x*.9,u.y*.05)).a*.4;
        c*=mix(1.,(1.-.30*smoothstep(.46,.74,ch))*(.93+.14*mix(.5,g2.g,fino)),pared); hAlt+=(g2.r*.0035+g2.g*.0010)*fino*pared;
      }
      if(t==0){ c*=.93+.14*man; }
      #if PARTE==0
      else if(t==1){ // ladrillo a la vista; con semilla alta lleva mechinales
        float fila=floor(u.y/.078), col=floor(u.x/.26+.5*mod(fila,2.)), z=h1(vec2(col,fila));
        float junta=max(raya(u.y,.078,.012,w.y),raya(u.x+.13*mod(fila,2.),.26,.012,w.x));
        c*=mix(1.,.76+.44*z,cerca)*(.84+.30*man); c=mix(c,c*vec3(.62,.55,.56),step(.93,z)*cerca*.7);
        c=mix(c,vec3(.36,.32,.265),junta*.50);
        c*=.93+.1*raya(u.y+.3,.99,.4,w.y);
        if(s>.6){ vec2 q=u/vec2(1.35,.99), g=(fract(q)-.5)*vec2(1.35,.99); float k=step(.45,h1(floor(q)+7.));
          c*=1.-.8*k*tapa1(.075-max(abs(g.x),abs(g.y)),f)*(1.-smoothstep(.1,.35,f)); }
        hAlt+=-junta*.007*fino; hRug=.92;
      }
      else if(t==2){ // lámina con juntas
        float j=max(raya(u.x,.92,.02,w.x),raya(u.y,2.4,.025,w.y)*.8);
        c*=(1.-.22*j)*(.93+.14*man)*(.98+.04*h1(floor(u/vec2(.92,2.4))));
        c*=1.-.10*smoothstep(.55,.95,hn(vec2(u.x*1.1,u.y*.12)));
        hAlt+=-j*.012*cerca;
      }
      else if(t==3){ // teja de barro
        float cerc=1.-smoothstep(.05,.2,f);
        float on=sin(u.x/.23*6.2832)*.5+.5, fila=floor(u.y/.36);
        c*=.72+.42*h1(vec2(floor(u.x/.23+.25),fila))*mix(.4,1.,cerc)+.2*man;
        c*=mix(1.,.62+.5*on,cerc)*(1.-.3*raya(u.y,.36,.05,w.y));
        hAlt=on*.05*cerc;
      }
      else if(t==4||t==5){ // vidrio: 4 muro cortina, 5 ventana corrida
        vec2 p=t==4?vec2(1.5,3.):vec2(1.2,3.);
        vec2 q=u/p; vec2 id=floor(q); vec2 cuarto=floor(u/vec2(t==4?4.5:3.6,3.)); float r=h1(cuarto+s*91.);
        float m=max(raya(u.x,p.x,.07,w.x), raya(u.y,p.y,t==4?.12:.06,w.y)); if(t==4) m=max(m,raya(u.y-.9,3.,.06,w.y));
        float jx=h1(id+3.)-.5, jy=h1(id+11.)-.5; hGiro=vec3(jx,jy,jx*jy)*.022*(1.-smoothstep(.3,1.2,f));
        c*=.8+.4*h1(id+s*17.);
        float cort=step(.62,h1(id+29.))*step(fract(q.y),.35+.6*h1(id+31.)); if(t==5) c=mix(c,vec3(.30,.28,.25),cort*.55*(1.-smoothstep(.3,1.,f)));
        vec3 mc=t==4?mix(vec3(.02),vec3(.62),s):vec3(.35);
        c=mix(c,mc,m); hMet=mix(hMet,.15,m); hRug=mix(hRug,.5,m);
        hAlt=m*.02*cerca; hMet*=.45; hRug=mix(.07,.45,m); hVid=(1.-m)*(1.-smoothstep(.12,.5,f));
        { // de cerca: marco, cortinas con pliegues y penumbra del cuarto
          vec2 k=fract(q); float vano=1.-m; vec3 fondoC=c*(.35+.5*k.y)+vec3(.012);
          float corre=step(.45,h1(id+41.)), ab=.18+.30*h1(id+43.), lado=corre*max(step(k.x,ab),step(1.-ab,k.x)), pl=.80+.20*sin(u.x*52.+sin(u.x*11.)*2.);
          vec3 tela=mix(vec3(.36,.34,.29),vec3(.25,.27,.28),step(.6,h1(id+47.)))*pl;
          c=mix(c,mix(fondoC,tela*.45,lado*(t==5?.9:.35)),vano*cerca);
        }
        float z1=h1(cuarto+5.), on=step(1.-br,r), dl=.55+.45*z1; vec3 cl=mix(vec3(1.,.62,.30),vec3(.86,.93,1.),step(.6,h1(cuarto+9.)));
        vec3 sala=vec3(1.);
        #ifdef SALAS
        float detalle=(1.-smoothstep(.05,.34,f))*step(abs(n.y),.35)*uNoche;
        if(vitral){ // la nave alumbra parejo todos sus vitrales, partidos en piezas de tono desigual
          float pieza=h1(floor(u/vec2(.19,.27))+s*7.), plomo=max(raya(u.x,.19,.014,w.x),raya(u.y,.27,.014,w.y));
          on=mix(on,br*.72,detalle); dl=mix(dl,1.,detalle); sala=mix(sala,mix(vec3(1.05,.86,.62),vec3(.80,.92,1.05),pieza)*(.62+.72*pieza)*(1.-.8*plomo),detalle);
        } else if(detalle>.01&&br>0.){
          bool ofi=!vivienda; vec3 z=vec3(z1,h1(cuarto+19.),h1(cuarto+23.)); vec2 e=vec2(t==4?4.5:3.6,3.), adentro=u-cuarto*e;
          vec2 pc=u+rayo*.10; float yc=pc.y-id.y*3., baja=step(.62,h1(id+s*17.+61.))*tapa1(yc-3.+(.5+2.1*h1(id+67.)),f), abre=ofi?0.:step(.45,h1(id+71.))*step(fract(pc.x/p.x),.22+.3*h1(id+73.)); // persiana a medio bajar o cortina recogida
          float tela=max(baja,abre)*.94, pl=mix(.86,baja>.5?.80+.20*sin(pc.y*118.):.80+.20*sin(pc.x*46.+sin(pc.x*9.)*2.),1.-smoothstep(.006,.03,f));
          float tenue=on+(1.-on)*.07*step(r,.14); // a unas pocas salas apagadas les llega la luz del pasillo
          if(tenue>0.) sala=mix(cuartoNoche(adentro,rayo,e,z,ofi,f)*1.7,vec3(.50,.46,.39)*pl*(.75+.65*exp(-1.4*(yc-2.1)*(yc-2.1))),tela)*(1.+.40*smoothstep(.02,.15,f)); // de lejos recupera la luz media
          cl=mix(cl,ofi?mix(vec3(1.,.84,.62)*.90,vec3(.86,.93,1.),step(.6,h1(cuarto+9.))):cl,detalle);
          on=mix(on,tenue,detalle); dl=mix(dl,.32+.91*z1,detalle); sala=mix(vec3(1.),sala,detalle);
        }
        #else
        sala*=mix(1.,1.30-.75*length(fract(u/vec2(t==4?4.5:3.6,3.))-vec2(.5,.8)),1.-smoothstep(.02,.10,f)); // sin cuartos, al menos la luz cae hacia los bordes
        #endif
        hEmi=cl*mix(on*dl,br*.72,smoothstep(1.2,4.,f))*sala*(1.-m*.85)*uNoche*.62;
        #ifdef SALAS
        hEmi+=vec3(1.,.76,.54)*detalle*(1.-m)*.0045*(.5+g1.r)*(1.6-fract(q.y))*(.6+.8*h1(id+81.)); // la calle se adivina en el vidrio
        #endif
      }
      else if(t==6){ // concreto encofrado con escurrimientos
        float j=max(raya(u.x,2.4,.03,w.x),raya(u.y,1.5,.03,w.y));
        float tab=h1(vec2(floor(u.x/.16),floor(u.y/1.5)));
        c*=mix(1.,.93+.14*tab,cerca)*(.84+.3*man)*(1.-.22*j);
        c*=1.-.34*smoothstep(.45,.9,hn(vec2(u.x*.9,u.y*.07+3.)));
        hAlt+=-j*.01*cerca;
      }
      else if(t==7){ // adoquín
        float fila=floor(u.y/.11), a=h1(vec2(floor(u.x/.22+.5*mod(fila,2.)),fila));
        float junta=max(raya(u.y,.11,.012,w.y),raya(u.x+.11*mod(fila,2.),.22,.012,w.x));
        c*=mix(1.,.78+.44*a,cerca)*(.86+.28*man);
        c*=1.-.42*junta; hAlt=(-junta*.007+a*.0025+g2.r*.002)*cerca; hRug=mix(mix(.90,.72,g1.r),.36,uMojado); c*=1.-.34*uMojado;
      }
      #endif
      #if PARTE==1
      else if(t==13){ // Plaza de Bolívar: ladrillo gastado, bandas grises en V que apuntan a la estatua, arco y losetas del oriente. u: metros desde la estatua, x al occidente
        float R=length(u), lad=abs(u.y), da=(u.x-lad)*.7071, db=(u.x+lad)*.7071; vec2 q=u; float gris=step(.5,s);
        float banda=raya(da,9.,.92,f)*tapa1(R-15.4,f)*tapa1(u.x+7.,f)*(1.-gris), arco=tapa1(.46-abs(R-15.),f)*(1.-gris), tejido=max(banda,arco), orla=max(gris,tapa1(R-15.46,f)*tapa1(-4.-u.x,f)); // las bandas y el arco van en cestería de a dos; orla: losetas grises entre el arco y las gradas
        float fila=floor(u.y/.105), corre=.5*mod(fila,2.), a=h1(vec2(floor(u.x/.21+corre),fila));
        float junta=max(raya(u.y,.105,.012,w.y),raya(u.x+.105*mod(fila,2.),.21,.012,w.x));
        vec2 qb=arco>.5?vec2(R,atan(u.y,u.x)*15.):vec2(da,db), cel=floor(qb/.21), k=fract(qb/.21); float gira=mod(cel.x+cel.y,2.), m=gira>.5?k.x:k.y;
        float jb=max(max(raya(qb.x,.21,.013,f),raya(qb.y,.21,.013,f)),raya(m*.21,.105,.012,f)), ab=h1(cel*2.+floor(m*2.)*vec2(gira,1.-gira)+17.);
        vec4 g3=texture2D(uRuido,u*.0137+.31), g4=texture2D(uRuido,u*.041), g5=texture2D(uRuido,u*.23+.4);
        // barro cocido de varias hornadas: unos ladrillos rosados, otros tostados y unos pocos casi negros
        vec3 lad3=c*mix(vec3(1.),mix(vec3(.80,.74,.74),vec3(1.22,1.16,1.08),a),cerca);
        lad3=mix(lad3,c*vec3(.50,.50,.54),step(.92,a)*cerca*.75); lad3=mix(lad3,c*vec3(1.32,1.05,.82),step(a,.06)*cerca*.7);
        vec3 gr=vec3(.086,.084,.068)*mix(1.,.76+.48*ab,cerca), lo=mix(vec3(.105,.099,.089),c,gris)*(.88+.22*h1(floor(u/vec2(.42,.42)))*cerca);
        float jl=max(raya(u.x,.42,.014,w.x),raya(u.y,.42,.014,w.y));
        c=mix(mix(lad3,gr,tejido),lo,orla); junta=mix(mix(junta,jb,tejido),jl,orla);
        // uso: polvo claro en lo más pisado, mugre en las juntas y al pie de las bandas, chicles y remiendos
        c*=.90+.20*g3.r*.6+.12*g4.a; c=mix(c,vec3(.165,.142,.122),smoothstep(.55,.85,g4.r*.6+g1.a*.4)*.24); c*=1.-.24*smoothstep(.60,.82,g3.a*.6+g5.r*.4);
        c*=mix(1.,.82+.36*g2.r,fino);
        vec2 ch=floor(u/.55), pt=(fract(u/.55)-.5)*.55-(vec2(h1(ch+5.),h1(ch+9.))-.5)*.4; float pinta=step(.78,h1(ch))*tapa1(.014+.016*h1(ch+2.)-length(pt),f)*(1.-smoothstep(.01,.03,f));
        c=mix(c,step(.93,h1(ch+4.))>.5?vec3(.42,.41,.37):c*.45,pinta);
        float charco=uMojado*smoothstep(.62,.74,g4.r*.6+g3.a*.4)*(1.-.5*gris);
        c*=1.-.50*junta; hAlt=(-junta*.006+a*.0022*(1.-gris)+g2.r*.0016)*mix(cerca,fino,uMojado)*(1.-charco); hRug=mix(mix(.92,.78,g1.r),.52,uMojado); hRug=mix(hRug,.06,charco); c*=mix(vec3(1.),vec3(.76,.60,.55),uMojado); // mojado, el barro se oscurece y se pone más rojo
      }
      #endif
      #if PARTE==0
      else if(t==8){ // césped de la cancha, con franjas de corte
        float fr=step(.5,fract(u.x/11.)); c*=.9+.16*fr+.12*(man-.5); c*=.92+.16*h1(floor(u*9.))*cerca; hRug=.99;
      }
      #ifndef DANADO
      else if(t==26){ // concreto liso: en muros, tongadas y pasadores del encofrado; en pisos, placas de 5 m (o de 1,5 m con semilla alta), parches y huellas
        if(n.y>.6){
          float L=s>.5?1.5:5., e=s>.5?.018:.05, j=max(raya(u.x,L,e,w.x),raya(u.y,L,e,w.y)), a=h1(floor(u/L)+3.);
          vec4 g3=texture2D(uRuido,u*.0131+.3), g4=texture2D(uRuido,u*.047+.6);
          c*=(.88+.20*a)*(.80+.40*(g3.r*.6+man*.4))*mix(1.,.90+.20*g2.g,fino);
          c*=1.-.34*smoothstep(.60,.80,g4.r*.62+g3.a*.38); c=mix(c,vec3(.50,.49,.46)*(.8+.4*man),step(.955,a)*.35);
          c*=1.-.45*j; hAlt=(-j*.006+g2.r*.0012)*cerca; hRug=mix(.92,.34,uMojado); c*=1.-.30*uMojado;
        } else {
          float j=raya(u.y,3.6,.03,w.y); vec2 q=abs(fract(u/vec2(1.2,1.8))-.5)*vec2(1.2,1.8); float ps=tapa1(.022-length(q),f)*(1.-smoothstep(.008,.03,f));
          float ch=texture2D(uRuido,vec2(u.x*.27+s,u.y*.013+.2)).r*.65+texture2D(uRuido,vec2(u.x*1.1,u.y*.04)).a*.35;
          c*=(.90+.18*man)*(1.-.20*j)*(1.-.22*smoothstep(.48,.76,ch))*(1.-.5*ps)*(.97+.06*h1(vec2(floor(u.y/3.6),4.))); hAlt=(-j*.006-ps*.01+g2.g*.0012)*cerca;
        }
      }
      else if(t==27){ // silletería plástica: un asiento cada 50 cm, unos más quemados por el sol que otros
        float a=h1(vec2(floor(u.x/.5),floor(s*255.+.5))), j=raya(u.x,.5,.05,w.x); c=mix(c,vec3(dot(c,vec3(.3,.6,.1)))*1.15,.10+.22*a)*(.86+.24*a)*(1.-.72*j); hAlt=-j*.02*cerca; hRug=.55;
      }
      else if(t==28){ // verde: grama en lo plano (semilla baja) y follaje de seto en lo demás
        vec4 g3=texture2D(uRuido,u*.037+s), g4=texture2D(uRuido,u*1.7+.4), g5=texture2D(uRuido,u*5.3+.1);
        if(n.y>.8&&s<.5){
          c=mix(c,vec3(.150,.128,.058),.6*smoothstep(.42,.72,g3.r*.65+g2.r*.35)); c*=(.72+.42*g1.r)*mix(1.,.80+.36*g4.g,cerca)*mix(1.,.66+.68*g5.g,fino); hAlt=g4.g*.012*cerca;
        } else {
          float h=g4.r*.62+g5.r*.38; c*=mix(.72,.22+1.35*smoothstep(.28,.78,h),cerca)*(.70+.55*g2.r); c=mix(c,c*vec3(1.45,1.15,.62),smoothstep(.55,.75,g2.a)*.6); hAlt=h*.045*cerca;
        }
        hRug=.97;
      }
      #endif
      else if(t==9){ hEmi=c*br*4.*uNoche; }
      else if(t==10){ // graderías: filas con silletería
        float fila=floor(u.y/.8); float j=raya(u.y,.8,.22,w.y), k=raya(u.x,8.,1.1,w.x);
        c=mix(c,vec3(.36,.35,.33),max(j*.75,k)); c*=.86+.26*h1(vec2(floor(u.x/.5),fila))*cerca+.1*man;
      }
      else if(t==11){ // paneles grandes
        float j=max(raya(u.x,2.4,.035,w.x),raya(u.y,1.2,.035,w.y));
        c*=(1.-.3*j)*(.92+.14*h1(floor(u/vec2(2.4,1.2))))*(.92+.16*man); hAlt+=-j*.01*cerca;
      }
      else if(t==12){ // placa de piedra
        float j=max(raya(u.x,1.2,.018,w.x),raya(u.y,.6,.018,w.y));
        c*=(1.-.35*j)*(.82+.22*h1(floor(u/vec2(1.2,.6)))*cerca+.20*man); hAlt+=-j*.008*cerca;
        if(n.y>.5){ hRug=mix(hRug,.35,uMojado); c*=1.-.3*uMojado; }
      }
      else if(t==14){ // pista: u a lo ancho, v a lo largo; la semilla guarda si es cabecera
        float a=abs(u.x), eje=tapa1(.45-a,w.x)*step(fract(u.y/50.),.6), bor=tapa1(.5-abs(a-21.),w.x);
        float L=${'2027.9'}, e=min(u.y,L-u.y), um=tapa1(e-8.,f)*tapa1(38.-e,f)*step(.5,fract((a+.9)/3.6))*tapa1(a-1.8,f)*tapa1(20.-a,f);
        float mir=tapa1(e-300.,f)*tapa1(345.-e,f)*tapa1(2.5-abs(a-9.),f);
        c*=.86+.28*hn(u*vec2(.5,.02))-.18*exp(-pow((a-4.)/3.,2.))*smoothstep(150.,400.,e)*(1.-smoothstep(500.,900.,e));
        c=mix(c,vec3(.62),clamp(max(max(eje*step(60.,e),bor),max(um,mir)),0.,1.)*.85);
      }
      else if(t==15){ // lámina de agua sobre piso de color
        float o=hn(u*2.+uNoche)*.5+hn(u*5.)*.5; c*=.7+.2*man; hAlt=o*.01*cerca; 
      }
      else if(t==16){ // lámina corrugada
        float k=1.-smoothstep(.05,.18,f), on=sin(u.x/.2*6.2832)*.5+.5; c*=mix(1.,.72+.4*on,k)*(.88+.22*man)*(1.-.12*raya(u.y,3.,.05,w.y)); hAlt=on*.03*k;
      }
      else if(t==17){ // portón de madera con tableros y herrajes
        vec2 e=vec2(.62,.95), k=fract(u/e), wk=w/e; float bor=max(raya(u.x,e.x,.13,w.x),raya(u.y,e.y,.15,w.y)), veta=texture2D(uRuido,vec2(u.x*2.3,u.y*.11)).r;
        float tab=tapa1(.5-max(abs(k.x-.5),abs(k.y-.5))-.17,max(wk.x,wk.y));
        c*=(.62+.62*veta)*mix(.62,1.,bor)*(1.+.18*tab*cerca); hAlt=(bor*.018+tab*.012)*cerca;
        float cl=tapa1(.018-length(vec2(abs(fract(u.x/e.x+.5)-.5)*e.x,abs(fract(u.y/e.y+.5)-.5)*e.y)),f)*cerca; c=mix(c,vec3(.10,.095,.09),cl); hAlt+=cl*.02;
        c*=1.-.45*raya(u.x,e.x*3.,.02,w.x); hRug=.62;
      }
      else if(t==23){ // concreto estriado; v se mide desde el remate, de donde bajan el moho y los escurrimientos
        float k=1.-smoothstep(.03,.09,w.x), on=sin(u.x/.115*6.2832)*.5+.5, baja=max(-u.y,0.);
        float mancha=texture2D(uRuido,vec2(u.x*.021+s,.37)).r*.55+texture2D(uRuido,vec2(u.x*.19+s,u.y*.02)).r*.45, moho=smoothstep(.36,.62,mancha)*(1.-smoothstep(.1,1.9,baja*(.55+mancha)));
        c*=(.86+.26*man)*mix(.90,.66+.48*on,k)*(1.-.24*raya(u.x,2.4,.04,w.x)); c=mix(c,c*vec3(.30,.29,.27),moho*.78);
        hAlt=on*.022*k; hRug=.95;
      }
      else if(t==24){ // vidrio de junta fina: paños de 1,4 x 2,1 m sellados con silicona oscura
        vec2 id=floor(u/vec2(1.4,2.1)); float m=max(raya(u.x,1.4,.035,w.x),raya(u.y,2.1,.035,w.y)), a=h1(id+s*17.);
        hGiro=vec3(h1(id+3.)-.5,h1(id+11.)-.5,0.)*.014*(1.-smoothstep(.3,1.2,f));
        c*=(.80+.40*a)*(.75+.5*fract(u.y/8.4)); c=mix(c,vec3(.016),m*.85);
        hMet*=.5*(1.-m); hRug=mix(.06,.55,m); hVid=(1.-m)*(1.-smoothstep(.12,.5,f)); hAlt=-m*.01*cerca;
        float luz=h1(floor(u/vec2(4.2,4.2))+s*9.); hEmi=vec3(1.,.78,.52)*br*uNoche*.36*(1.-m)*(.05+step(.42,luz)*luz); t=4;
      }
      #endif
      #if PARTE==1
      else if(t==20){ // bronce patinado, modelado a palillo. u.x: canal (0, sin canales); u.y: luz que entra en el punto
        vec3 p=vec3(vHP.x,vHY,vHP.y), an=abs(n), pe=an*an*an; pe/=pe.x+pe.y+pe.z+1e-4; float luz=clamp(u.y,0.,1.), hueco=1.-luz;
        #define TRI(e,o) (texture2D(uRuido,p.zy*e+o)*pe.x+texture2D(uRuido,p.xz*e+o)*pe.y+texture2D(uRuido,p.xy*e+o)*pe.z)
        vec4 m1=TRI(vec2(.42,.17),.1), m2=TRI(vec2(1.7,.9),.6), m3=TRI(vec2(.09,.05),.3);
        float fb=length(fwidth(p)), kf=1.-smoothstep(.004,.022,fb), kc=1.-smoothstep(.02,.09,fb);
        hAlt=(m1.r*.016+m1.a*.007)*kc+(m2.r*.0045+m2.g*.0008)*kf; // palillo ancho y golpe menudo
        if(u.x>.5){ // canales de las banderas, del ancho de una mano
          float x=u.x+(m3.r-.5)*.8, wr=fwidth(u.x), on=abs(fract(x)-.5)*2., k=1.-smoothstep(.22,.62,wr); on=1.-(1.-on)*(1.-on);
          hAlt+=on*.022*k; luz*=mix(.60,.24+.76*on,k); hueco=1.-luz;
        }
        float arriba=smoothstep(.15,.85,n.y), escurre=texture2D(uRuido,vec2(p.x+p.z,p.y*.09)*.7).r;
        c*=.72+.56*m1.r; c=mix(c,vec3(.052,.034,.019),.55*smoothstep(.50,.78,m3.r)); // pardo donde la pátina se adelgaza
        c=mix(c,vec3(.040,.074,.060)*(.7+.7*m2.r),clamp(smoothstep(.30,.85,hueco+.35*(m1.a-.5))*.62+smoothstep(.62,.80,escurre)*.30*(1.-an.y),0.,.75)); // verdín en lo hondo y en los chorreados
        float polvo=arriba*(.35+.65*smoothstep(.34,.66,m1.r*.5+m3.a*.5))*luz; c=mix(c,vec3(.150,.145,.134),polvo*.66); // polvo y palomas en lo que mira al cielo
        float roce=smoothstep(.86,1.,luz)*smoothstep(.52,.74,m2.r)*(1.-arriba); c=mix(c,vec3(.150,.105,.060),roce*.34); // aristas donde asoma el metal
        c*=mix(.42,1.,luz); hMet=mix(.62,.12,clamp(polvo+hueco*.8,0.,1.))+.2*roce; hRug=clamp(mix(.40,.74,clamp(hueco*.8+polvo,0.,1.))+(m2.r-.5)*.22-.10*roce,.2,1.); hRug=mix(hRug,.24,uMojado*.7);
      }
      else if(t==21){ // ladrillo de la catedral: hiladas delgadas y parejas. Semilla media: dovelas de un arco; semilla alta: mechinales
        bool dov=s>.4&&s<.6; vec2 q=dov?u.yx:u, wq=dov?w.yx:w; float fila=floor(q.y/.072), z=h1(vec2(floor(q.x/.25+.5*mod(fila,2.)),fila));
        float junta=max(raya(q.y,.072,.011,wq.y),raya(q.x+.125*mod(fila,2.),.25,.010,wq.x));
        c*=mix(1.,.90+.20*z,cerca)*(.96+.08*g1.r); c*=mix(vec3(1.),mix(vec3(.70,.63,.62),vec3(1.12,1.04,.94),step(.5,z)),(cerca*.22+fino*.45)*(step(z,.07)+step(.86,z)));
        if(!dov){ // cada metro, dos hiladas más claras; al pie, humedad
          c=mix(c,vec3(.44,.32,.225),raya(u.y+.2,1.008,.144,w.y)*.38); c*=1.-.22*exp(-max(u.y,0.)*1.1)*(.6+.8*g1.a);
        }
        c=mix(c,vec3(.40,.335,.27),junta*.55);
        if(s>.6){ vec2 e=vec2(2.05,1.008), g=u/e; g.x+=.5*mod(floor(g.y),2.); vec2 k=(fract(g)-.5)*e; c*=1.-.82*step(.22,h1(floor(g)+7.))*tapa1(.062-max(abs(k.x),abs(k.y)),f)*(1.-smoothstep(.12,.4,f)); }
        hAlt=(-junta*.006+z*.002+g2.r*.002)*fino; hRug=.90;
      }
      else if(t==22){ // lámina limpia de la catedral. Semilla media: cúpula; semilla alta: seto recortado
        if(s>.75){
          vec2 q=(abs(n.y)>.6?vHP:vec2(dot(vHP,vec2(.8,.6)),vHY))*27., i=floor(q), k=fract(q)-.5; float a=h1(i)*6.283, z=h1(i+4.); k=mat2(cos(a),sin(a),-sin(a),cos(a))*k;
          float hoja=1.-smoothstep(.25,.62,length(k*vec2(1.,1.9))); c*=mix(.86,mix(.30,.62+.66*z,hoja),cerca)*(.75+.5*g1.r); hAlt=hoja*.007*cerca; hRug=.8;
        } else {
          bool cup=s>.4; vec2 e=cup?vec2(1.30,.62):vec2(2.44,.61), id=floor(u/e); float corre=.5*e.x*mod(id.y,2.); id.x=floor((u.x+corre)/e.x);
          float j=max(raya(u.y,e.y,.020,w.y),raya(u.x+corre,e.x,.016,w.x)*.7);
          c*=(1.-(cup?.34:.20)*j)*(.965+.07*h1(id)*cerca)*(.97+.06*g1.r); hAlt=(-j*.006+(g1.r+g1.a)*.012)*cerca; // la lámina ondula apenas entre remaches
        }
      }
      #endif
      #if PARTE==2
      else if(t==29){ // bronce de los monumentos; v trae la oclusión de la escultura y u su altura
        float ao=clamp(u.y,0.,1.); vec2 q=vec2(vHP.x+vHP.y*.63,u.x*1.1); vec4 b1=texture2D(uRuido,q*.83), b2=texture2D(uRuido,q*4.7);
        float gota=texture2D(uRuido,vec2(q.x*1.9,u.x*.11)).r, fb=1.-smoothstep(.004,.03,f+fwidth(q.x));
        c*=(.62+.55*b1.r)*mix(1.,.80+.40*b2.r,fb)*mix(.30,1.,ao);
        float verde=smoothstep(.55,.80,gota*.55+b1.a*.45+(1.-ao)*.22-max(-n.y,0.)*.1); c=mix(c,vec3(.075,.120,.095)*(.7+.6*b2.g),verde*.42);
        hRug=clamp(hRug+(b1.a-.5)*.22+verde*.25-.06*ao,.2,.9); hMet*=1.-verde*.55; hAlt=b2.r*.0022*fb; t=12;
      }
      else if(t==30){ // piedra, concreto y jardín de los parques (js/parques.js); la semilla dice cuál
        int q=int(vHC.a*255.+.5); vec4 g3=texture2D(uRuido,u*.41+.17), g4=texture2D(uRuido,u*2.3), g5=texture2D(uRuido,u*.031+.6);
        float seco=1.-uMojado, medio=1.-smoothstep(.03,.25,f); hRug=mix(hRug,hRug*.62,uMojado);
        if(q==0||q==3){ // concreto: 0 picado a cincel, 3 muro o borde con juntas; la lluvia lo oscurece desde arriba
          float ch=texture2D(uRuido,vec2(u.x*.37,u.y*.05+.3)).r*.6+texture2D(uRuido,vec2(u.x*1.7,u.y*.11)).a*.4, muroP=1.-smoothstep(.3,.6,abs(n.y));
          c*=(.80+.38*g3.r)*mix(1.,.86+.28*g4.g,fino); c*=1.-.34*smoothstep(.52,.78,ch)*muroP; c=mix(c,c*vec3(.78,.80,.70),smoothstep(.55,.80,g5.r*.5+g3.a*.5)*.5);
          if(q==0) hAlt=(g4.r*.006+g3.g*.0016)*cerca;
          else { float j=raya(u.x,.95,.012,w.x); c*=1.-.45*j; hAlt=-j*.006*cerca+g4.r*.0014*fino; }
        }
        else if(q==1){ // losa del paseo: hiladas en anillo y franjas oscuras que salen del centro
          float r=length(u), a=atan(u.y,u.x), hil=floor(r/.62), lado=6.28318/floor(r*6.28318/1.15+.5), ar=a+hil*.37*lado; vec2 id=vec2(floor(ar/lado),hil);
          float ja=raya(ar,lado,.012/r,max(fwidth(ar)*step(fwidth(ar),1.),f/r)), jr=raya(r,.62,.012,f), z=h1(id+3.);
          float fr=abs(fract(a/.2618+.5)-.5)*.2618*r, banda=tapa1(.32-fr,f)*step(24.05,r)*step(r,33.2);
          vec3 tono=mix(vec3(1.03,1.,.95),mix(vec3(1.05,.97,.88),vec3(.92,.96,1.),h1(id+9.)),medio); c*=tono*mix(1.,.82+.34*z,medio)*(.82+.34*g3.r)*mix(1.,.90+.20*g4.g,fino);
          c=mix(c,vec3(.215,.205,.190)*(.80+.40*g3.r),banda*.72); float j=max(ja,jr); c*=1.-.46*j;
          c*=1.-.20*smoothstep(.55,.8,g5.a*.6+g3.a*.4); hAlt=(-j*.005+z*.0016)*cerca+g4.r*.0010*fino;
        }
        else if(q==2){ // losas atravesadas de la pasarela, con vetas de óxido
          float fila=floor(u.x/.44), cor=h1(vec2(fila,5.))*1.3, col=floor((u.y+cor)/1.18), z=h1(vec2(col,fila)), j=max(raya(u.x,.44,.010,w.x),raya(u.y+cor,1.18,.010,w.y));
          vec4 v=texture2D(uRuido,u*vec2(.55,.21)+z*3.7); c*=(.80+.32*z)*(.84+.32*g3.r)*mix(1.,.90+.20*g4.g,fino);
          c=mix(c,c*vec3(1.34,.93,.66),smoothstep(.60,.74,v.r)*.65*medio); c=mix(c,c*vec3(.70,.73,.76),smoothstep(.58,.78,v.a)*.55);
          float raja=1.-smoothstep(.0,.012,abs(v.g*.12+v.r-.52)); c*=1.-.25*raja*fino*step(.72,z); c*=1.-.52*j;
          hAlt=(-j*.005+z*.0022+v.r*.0025)*cerca+g4.r*.0010*fino;
        }
        else if(q==4){ // seto podado: hojitas apretadas, verde amarillo arriba y hueco adentro
          vec2 p=n.y>.6?vHP:vec2(vHP.x+vHP.y,u.y); vec4 h2=texture2D(uRuido,p*2.1), h3=texture2D(uRuido,p*5.3); float hoja=clamp(1.15-h2.b*1.25,0.,1.), hoja2=clamp(1.1-h3.b*1.2,0.,1.), v=mix(.5,hoja*.6+hoja2*.4,medio);
          c*=(.34+1.05*v)*(.78+.44*g3.r)*mix(.62,1.12,smoothstep(-.1,.9,n.y)); c=mix(c,c*vec3(1.30,1.10,.55),smoothstep(.55,.8,g5.r*.4+h2.a*.6)*.55); hAlt=v*.022*cerca; hRug=.80;
        }
        else if(q==5){ // prado cuidado: la misma brizna del suelo (relieve.js)
          vec2 p=vHP; vec4 nA=texture2D(uRuido,p/2.7)*.55+texture2D(uRuido,mat2(.6,-.8,.8,.6)*p/8.3)*.45; nA=clamp((nA-.5)*1.35+.5,0.,1.);
          vec4 f1=texture2D(uRuido,mat2(.9,.44,-.44,.9)*p/1.61), f2=texture2D(uRuido,mat2(.6,-.8,.8,.6)*p/.57), nB=texture2D(uRuido,p/29.);
          float grano=clamp((f1.g*.5+f2.g*.5-.5)*1.9+.5,0.,1.), pie=1.-smoothstep(10.,42.,length(vViewPosition));
          c*=mix(vec3(.84,.88,.80),vec3(1.16,1.12,1.05),nB.r)*mix(.80+.40*nA.r,.42+.80*grano+.34*(nA.r*.6+nA.a*.4),pie);
          c=mix(c,vec3(.150,.112,.060)*(.7+.6*grano),smoothstep(.62,.80,nB.b*.5+nA.a*.5)*.45); hAlt=(grano*.012+f1.r*.02)*pie; hRug=.99;
        }
        else if(q==6){ // laja irregular: piezas de tres a cinco lados con junta de tierra
          vec2 p=u/.52, ip=floor(p), fp=fract(p); float d1=9., d2=9.; vec2 id=vec2(0.);
          for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 k=vec2(float(i),float(j)), o2=vec2(h1(ip+k+1.7),h1(ip+k+8.3)); float d=length(k+o2-fp); if(d<d1){ d2=d1; d1=d; id=ip+k; } else if(d<d2) d2=d; }
          float b=(d2-d1)*.52, j=1.-smoothstep(.014,.030+f*1.2,b), z=h1(id+4.); j*=1.-smoothstep(.15,.5,f)*.6;
          c*=(.74+.46*z)*(.80+.40*g3.r)*mix(1.,.88+.24*g4.g,fino)*mix(vec3(1.),mix(vec3(1.06,.98,.88),vec3(.92,.98,1.02),h1(id+2.)),.8);
          c=mix(c,vec3(.115,.105,.082)*(.7+.6*g4.g),j*.8); hAlt=(-j*.010+z*.004+g3.r*.003)*cerca;
        }
        else if(q==7){ // piso de la isla: anillos concéntricos de piedra
          float r=length(u), a=atan(u.y,u.x), hil=floor(r/.55), n1=max(6.,floor(hil*3.5+6.)), ar=a+hil*.31; vec2 id=vec2(floor(ar/6.28318*n1),hil);
          float j=max(raya(r,.55,.010,f),raya(ar,6.28318/n1,.010/max(r,.2),max(fwidth(ar)*step(fwidth(ar),1.),f/max(r,.2)))), z=h1(id+3.);
          float aro=tapa1(.07-abs(r-1.65),f)+tapa1(.07-abs(r-2.75),f); c*=(.82+.30*z)*(.84+.32*g3.r)*mix(1.,.90+.20*g4.g,fino); c=mix(c,c*vec3(.66,.60,.55),aro*.7); c*=1.-.48*j; hAlt=(-j*.005+z*.0015)*cerca;
        }
        else if(q==8){ // tierra de jardinera con corteza
          float k=clamp(1.2-texture2D(uRuido,u*1.7).b*1.3,0.,1.); c*=(.5+.9*k)*(.7+.6*g4.g); hAlt=k*.03*cerca; hRug=.97;
        }
        else if(q==9){ // ladrillo de la plazoleta, en espina de pescado
          vec2 p=mat2(.7071,.7071,-.7071,.7071)*u/.115; float e=floor(p.x)+floor(p.y), m=mod(floor(p.x)-floor(p.y),4.); vec2 fp=fract(p), id; vec2 bl;
          if(m<.5){ id=floor(p); bl=vec2(fp.x*.5,fp.y); } else if(m<1.5){ id=floor(p)-vec2(1.,0.); bl=vec2(fp.x*.5+.5,fp.y); } else if(m<2.5){ id=floor(p)+17.; bl=vec2(fp.x,fp.y*.5+.5); id.y-=1.; } else { id=floor(p)+17.; bl=vec2(fp.x,fp.y*.5); }
          vec2 bo=min(bl,1.-bl)*(m<1.5?vec2(.23,.115):vec2(.115,.23)); float j=(1.-smoothstep(.003,.007+f,min(bo.x,bo.y)))*(1.-smoothstep(.03,.12,f)), z=h1(id);
          c*=mix(1.,.72+.52*z,cerca)*(.80+.40*g3.r); c=mix(c,vec3(.20,.18,.155),j*.62); c*=1.-.22*smoothstep(.55,.8,g5.a); hAlt=(-j*.005+z*.002)*cerca;
        }
        else if(q==10){ // madera barnizada
          float veta=texture2D(uRuido,vec2(u.x*.7,u.y*7.+u.x*.2)).r; c*=(.62+.70*veta)*(.86+.28*g3.r); hAlt=veta*.002*fino; hRug=.62;
        }
        else if(q==11){ // cemento de una escultura: u es la altura y v la oclusión
          float ao=clamp(vHU.y,0.,1.); vec2 p=vec2(vHP.x+vHP.y*.63,vHU.x); vec4 k1=texture2D(uRuido,p*1.9), k2=texture2D(uRuido,p*7.3); float gota=texture2D(uRuido,vec2(p.x*2.3,p.y*.16)).r, fb=1.-smoothstep(.003,.02,fwidth(p.x)+fwidth(p.y));
          c*=(.80+.36*k1.r)*mix(1.,.86+.28*k2.r,fb)*mix(.34,1.,ao); c=mix(c,vec3(.10,.105,.085)*(.7+.6*k1.g),smoothstep(.52,.82,gota*.6+k1.a*.4+(1.-ao)*.18)*.42); hAlt=k2.r*.0016*fb;
        }
        c*=mix(1.,.62,uMojado*step(.5,float(q!=4&&q!=5))); t=12;
      }
      #endif
      #if PARTE==3
      else if(t==31){ // estanque de El Lago: fondo pintado visto a través del agua
        float r=length(u); vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition), nv=cross(dx,dy), r1=cross(dy,nv), r2=cross(nv,dx);
        vec2 rayo=-(dFdx(u)*dot(vViewPosition,r1)+dFdy(u)*dot(vViewPosition,r2))/max(length(nv)*abs(dot(vViewPosition,nv)),1e-20);
        // ondas: dos capas de ruido que se cruzan, más las gotas cuando llueve
        float T=uTh, lejosA=1.-smoothstep(25.,140.,length(vViewPosition)); vec2 e=vec2(.03,0.), q1=mat2(.86,.51,-.51,.86)*u/3.1+vec2(T*.021,T*.013), q2=mat2(.6,-.8,.8,.6)*u/1.27-vec2(T*.034,-T*.027), q3=u/9.7+vec2(-T*.007,T*.009);
        float a0=texture2D(uRuido,q1).r, b0=texture2D(uRuido,q2).a, c0=texture2D(uRuido,q3).r;
        vec2 G=vec2(texture2D(uRuido,q1+e.xy).r-a0,texture2D(uRuido,q1+e.yx).r-a0)*.34+vec2(texture2D(uRuido,q2+e.xy).a-b0,texture2D(uRuido,q2+e.yx).a-b0)*.24+vec2(texture2D(uRuido,q3+e.xy).r-c0,texture2D(uRuido,q3+e.yx).r-c0)*.30;
        if(uMojado>.05&&lejosA>.01){ for(int k=0;k<2;k++){ vec2 p=u/.62+float(k)*vec2(.37,.71), ip=floor(p), o2=vec2(h1(ip+float(k)*7.),h1(ip+3.+float(k)*5.))*.6+.2, d=fract(p)-o2; float fa=fract(T*1.3+h1(ip+11.)), l=length(d), on=sin((l-fa*.45)*46.)*exp(-abs(l-fa*.45)*22.)*(1.-fa); G+=d/max(l,.02)*on*.16*uMojado*lejosA; } }
        G*=mix(.35,1.,lejosA); hGiro=(viewMatrix*vec4(-G.x,0.,-G.y,0.)).xyz;
        // el rayo se quiebra al entrar y llega al fondo unos centímetros más allá
        float ta=length(rayo), si=ta/sqrt(1.+ta*ta)/1.33, tr=si/sqrt(1.-si*si), H=.42; vec2 p=u+rayo/max(ta,1e-4)*tr*H-G*.5; float R=length(p), an=abs(atan(p.y,abs(p.x))), fp=max(f,length(fwidth(p))*.7);
        vec2 ap=abs(p); float oc=max(max(ap.x,ap.y),(ap.x+ap.y)*.7071);
        vec3 claro=vec3(.52,.43,.125), rojo=vec3(.255,.082,.052), verde=vec3(.056,.078,.066);
        float cu=tapa1((.455-an)*R,fp), dn=tapa1(oc*1.0-15.4,fp); vec3 fo=mix(mix(rojo,verde,dn),claro,cu);
        float man2=texture2D(uRuido,p*.043+.2).r*.55+texture2D(uRuido,p*.31).a*.45, lama=smoothstep(.50,.78,texture2D(uRuido,p*.021+.7).r*.5+man2*.5);
        fo*=.72+.56*man2; fo=mix(fo,vec3(.075,.088,.040),lama*.38); fo*=1.-.30*raya(p.x,3.,.03,fp)*(1.-cu)-.18*raya(p.y,3.,.03,fp)*(1.-cu);
        fo*=mix(1.,.86+.28*texture2D(uRuido,p*2.1).g,fino); // mortero del fondo
        float ca=pow(1.-abs(texture2D(uRuido,p/1.9+vec2(T*.031,-T*.024)).r-texture2D(uRuido,p/2.3+vec2(-T*.027,T*.019)).a)*2.4,3.); fo*=1.+.42*clamp(ca,-.4,1.)*lejosA*(1.-uNoche);
        float hondo=H/max(sqrt(1.-si*si),.3); c=fo*exp(-hondo*vec3(.52,.33,.48))+vec3(.009,.013,.011);
        // orilla: el agua se adelgaza contra el borde y deja una línea húmeda
        float ori=min(23.-r,r-5.9); c*=mix(.62,1.,smoothstep(0.,.35,ori));
        { // hojas y pétalos que flotan
          vec2 z=u/1.15+vec2(T*.006,-T*.004), iz=floor(z); float hay=step(.80,h1(iz+21.)); vec2 d=(fract(z)-.5-(vec2(h1(iz+2.),h1(iz+6.))-.5)*.6)*1.15; float g=h1(iz+9.)*6.28+T*.03; d=mat2(cos(g),sin(g),-sin(g),cos(g))*d;
          float hj=hay*tapa1(.050-length(d*vec2(1.,2.1)),f)*(1.-smoothstep(.012,.05,f)); c=mix(c,mix(vec3(.42,.20,.27),vec3(.20,.12,.045),step(.5,h1(iz+13.))),hj); hRug=mix(hRug,.7,hj); hLago=1.-hj;
        }
        hMet=0.; hRug=max(hRug,mix(.16,.06,lejosA)); t=12;
      }
      #endif
      #ifdef OBRA
        float y01=(vYo-uObraH.x)/uObraH.y, hecho=trh(uObraH.w>.5?.58:.18,.93)*1.02;
        if(y01>max(trh(.34,.80)*1.02,uDesde)) discard;
        bool alza=uObraH.w>.5;
        hViejo=!alza&&y01>uDesde?0.:step(hecho,y01);
        if(alza&&hViejo>.5){ // obra gris: placas y columnas de concreto con bloque entre ellas
          float junta=max(raya(u.x,.40,.02,w.x),raya(u.y,.20,.02,w.y)), viga=max(raya(u.y,3.,.42,w.y),raya(u.x,4.2,.4,w.x));
          c=mix(vec3(.38,.215,.135)*(1.-.25*junta),vec3(.40,.385,.355),viga)*(.82+.3*man); if(t==4||t==5) c=vec3(.05,.05,.052); hMet=0.; hRug=.95; hAlt=0.; hGiro=vec3(0.); br=0.; hEmi=vec3(0.);
        }
      #else
        hViejo=1.;
      #endif
      if(t!=4&&t!=5&&t!=9) hEmi=c*vec3(1.,.72,.42)*br*uNoche*(.25+.75*exp(-max(u.y,0.)*.05));
      #if PARTE==1
      if(t==21||t==22&&s<.75){ float x=(fract(u.x/4.9)-.5)*4.9/(.60+.17*max(u.y,0.)); hEmi=c*(t==21?vec3(1.,.72,.44):vec3(.62,.50,.33))*br*uNoche*(.42+2.8*exp(-x*x)/(1.+.012*u.y*u.y)); } // reflectores al pie de cada cuerpo
      if(t==20&&uNoche>.01){ // cuatro reflectores en las esquinas de la base y algo de luz de la plaza
        float luzR=0.; vec3 q=vec3(vHP.x,vHY,vHP.y);
        for(int i=0;i<4;i++){ vec3 l=(i==0?vec3(REFLECTOR0):i==1?vec3(REFLECTOR1):i==2?vec3(REFLECTOR2):vec3(REFLECTOR3))-q; float d2=dot(l,l); luzR+=pow(clamp(dot(n,l)/sqrt(d2)*.88+.12,0.,1.),1.4)*22./(9.+d2)*(i<2?1.35:.65); }
        hEmi=(c+.007)*vec3(1.,.80,.55)*uNoche*u.y*(luzR*4.2+texture2D(uMapa,vHP/uCaja*.5+.5).r*.8);
      }
      #endif
      if(t==7||t==8||t==12||t==13||(t==26||t==0)&&n.y>.5&&br>.08) hEmi+=c*vec3(1.,.80,.55)*texture2D(uMapa,vHP/uCaja*.5+.5).r*uNoche*3.6*(n.y>.5?1.:.55*exp(-max(u.y,0.)*.25)); // pisos, sardineles y bancas reciben la luz de las luminarias
      float lejosH=length(vViewPosition);
      #ifdef DANADO
      if(hViejo>.5&&abs(n.y)<.5&&t!=4&&t!=5&&t!=9){ // de cerca el daño se ve en el muro: grietas finas por zonas y polvo al pie (ubicación ilustrativa)
        vec2 q=u+s*37.; float ve=1.-smoothstep(70.,190.,lejosH);
        if(ve>.01){
          vec2 tuerce=vec2(hn(q*.9),hn(q*.9+31.))-.5; float d=abs(hn(q*vec2(.30,.20)+tuerce*.42)-.5), zonaG=smoothstep(.50,.66,hn(q*.085+3.));
          float gr=(1.-smoothstep(.002,.005+fwidth(d)*1.3,d))*zonaG*ve; c*=1.-.72*gr; hAlt-=gr*.012*cerca;
          c=mix(c,vec3(.34,.30,.25)*(.8+.4*man),(1.-smoothstep(.2,2.6,u.y+1.3*g1.r))*.34*ve*pared);
        }
      }
      #endif
      float tinte=uTinteH*hViejo;
      #ifndef LOTE
      tinte*=smoothstep(90.,300.,lejosH); // el color del mapa se apaga al llegar: en la calle se ven los materiales
      #endif
      #ifdef OBRA
        if(alza) tinte=0.;
      #endif
      #ifdef LOTE
        tinte*=smoothstep(60.,220.,length(vViewPosition)); // demolido: rojo de lejos, como los demás lotes (sismo.js); de cerca, su color natural
        c=mix(c,vec3(.30,.013,.009)*(.25+2.9*dot(c,vec3(.2126,.7152,.0722))),.84*tinte); hEmi+=vec3(.46,.018,.012)*.09*uNoche*tinte; tinte=0.;
      #endif
      if(tinte>0.){ // la misma marca de «Dañado» que usan los demás edificios
        const vec3 LUM=vec3(.2126,.7152,.0722);
        bool techo=normalize(n).y>.7;
        float lum=dot(c,LUM);
        if(techo) lum=mix(lum,dot(pow(vHC.rgb,vec3(2.2)),LUM),.75); // atenúa las vetas de la cubierta
        c=mix(c,vec3(.86,.33,.035)*(techo?.30+1.7*lum:.10+1.25*lum),tinte*(techo?.86:.46));
        hMet*=1.-tinte*.8;
        if(techo) hEmi=vec3(.86,.33,.035)*.375*uNoche*tinte;
      }
      return c;
    }`;
  // Grupo de cada tipo de acabado: 0 los corrientes, 1 plaza y Catedral, 2 monumentos y parques, 3 el estanque
  const GRUPO = new Uint8Array(256);
  for (const t of [13, 20, 21, 22]) GRUPO[t] = 1;
  for (const t of [29, 30]) GRUPO[t] = 2;
  GRUPO[31] = 3;
  // Ordena los triángulos de una geometría por grupo y devuelve el material o la lista de materiales con que se dibuja
  function reparte(U, g, m) {
    const K = g.attributes.hk.array, I = g.index.array, n = [0, 0, 0, 0];
    for (let i = 0; i < I.length; i += 3) n[GRUPO[K[I[i] * 4]]] += 3;
    if (n[0] === I.length) return m;
    const ini = n.map((_, k) => n.slice(0, k).reduce((a, b) => a + b, 0)), va = ini.slice(), J = new I.constructor(I.length), lista = [];
    for (let i = 0; i < I.length; i += 3) {
      const k = GRUPO[K[I[i] * 4]], j = va[k];
      J[j] = I[i]; J[j + 1] = I[i + 1]; J[j + 2] = I[i + 2];
      va[k] += 3;
    }
    I.set(J);
    const otros = m.userData.partes ||= [m];
    n.forEach((c, k) => {
      if (!c) return;
      if (!otros[k]) {
        otros[k] = material(U, false, null, false, k);
        Object.assign(otros[k], { polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor, polygonOffsetUnits: m.polygonOffsetUnits });
      }
      g.addGroup(ini[k], c, lista.push(otros[k]) - 1);
    });
    return lista;
  }
  Ciudad.reparteHito = reparte;
  // obra (opcional): { uObraH, uDesde } de un lugar en reconstrucción. salas: con los cuartos que se ven de noche
  // sitio de los reflectores del Bolívar Desnudo; se conoce cuando el relieve ya fijó el nivel de la plaza
  const conReflectores = glsl => [[4.55, 2.05], [4.55, -2.05], [-4.55, 2.05], [-4.55, -2.05]].reduce((t, [u, v], i) => {
    const p = PlazaBolivar.mundo(u, v), y = PlazaBolivar.NIVEL + PlazaBolivar.SOBRE + PlazaBolivar.BASE + .1;
    return t.replace('REFLECTOR' + i, [p[0], y, p[1]].map(x => x.toFixed(2)).join());
  }, glsl);
  // parte: qué grupo de acabados lleva. Un solo sombreador con todos tardaba 20 s en compilar; así cada malla usa solo lo suyo (reparte)
  function material(U, danado, obra, salas, parte = danado === 'lote' ? 9 : 0) {
    const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide });
    m.defines = { ...m.defines, PARTE: parte };
    if (obra) m.defines = { ...m.defines, OBRA: '' };
    if (danado) m.defines = { ...m.defines, [danado === 'lote' ? 'LOTE' : 'DANADO']: '' };
    if (salas) m.defines = { ...m.defines, SALAS: '' };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uNoche: U.uNoche, uMojado: U.uMojado, uTinteH: danado ? U.uTinte : { value: 0 }, uRuido: U.uRuido, uSolH: U.uSol, uMapa: U.uMapa, uCaja: U.uCaja }, obra);
      s.uniforms.uTh = U.uT; // ondas del Parque El Lago
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 hc; attribute vec4 hk; attribute vec2 hu; varying vec4 vHC; varying vec4 vHK; varying vec2 vHU, vHP; varying vec3 vHN; varying float vHY;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHC=hc; vHK=hk; vHU=hu; vHN=normal; vHP=(modelMatrix*vec4(position,1.)).xz; vHY=position.y;\n#ifdef USE_INSTANCING\nvHP=(instanceMatrix*vec4(position,1.)).xz;\n#endif\n' + (obra ? ' vYo=position.y;' : ''))
        .replace('varying vec4 vHC;', (obra ? 'varying float vYo; ' : '') + 'varying vec4 vHC;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uSolH;\n' + conReflectores(GLSL_COMUN.replace(' varying float vHD;', '')))
        .replace('#include <color_fragment>', 'diffuseColor.rgb=acabado(vHN);')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(hRug,.05,1.);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=hMet;')
        .replace('#include <normal_fragment_maps>', `{
          vec3 px=dFdx(-vViewPosition), py=dFdy(-vViewPosition), r1=cross(py,normal), r2=cross(normal,px);
          float det=dot(px,r1)*faceDirection;
          vec3 g=sign(det)*(dFdx(hAlt)*r1+dFdy(hAlt)*r2);
          g/=max(abs(det),1e-9); normal=normalize(normal-g/(1.+dot(g,g)*1.3)+1e-9); normal=normalize(normal+hGiro);
        }`)
        .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
          #if NUM_DIR_LIGHTS > 0
          #if PARTE==3
          if(hLago>.01){ // el estanque refleja los árboles y las fachadas que lo rodean
            vec3 R=inverseTransformDirection(reflect(-geometry.viewDir,normal),viewMatrix); radiance=orillaLago(R,radiance,irradiance+directionalLights[0].color*.30);
          }
          #elif PARTE==0
          if(hVid>.01){ // el vidrio refleja la hilera de edificios de enfrente bajo el horizonte de los tejados
            vec3 R=inverseTransformDirection(reflect(-geometry.viewDir,normal),viewMatrix); float az=atan(R.z,R.x)*7., H=.10+.34*h1(vec2(floor(az),3.)), w=fwidth(R.y)+.004;
            float ven=step(abs(fract(az*5.)-.5),.24)*step(abs(fract(R.y*17.)-.5),.24);
            vec3 casas=mix(vec3(.30,.27,.23),vec3(.46,.42,.37),h1(vec2(floor(az),9.)))*(1.-.55*ven);
            radiance=mix(radiance,casas*(irradiance*.30+directionalLights[0].color*max(-dot(vHN,uSolH),0.)*.24+vec3(1.,.62,.30)*uNoche*.04),(1.-smoothstep(H-w,H+w,R.y))*hVid);
          }
          #endif
          #endif`)
        .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=hEmi${obra ? '*mix(1.,.12,hViejo)' : danado ? '*.12' : ''};`)
        .replace('#include <output_fragment>', '#include <output_fragment>\ngl_FragColor.a=hRug>.98?.99:1.;'); // el césped no refleja cuando llueve (post.js)
    };
    m.customProgramCacheKey = () => 'hito' + !!danado + !!obra;
    return m;
  }

  // ---------------------------------------------------------------- colores
  const ALUM = 0xb0b5b9, TEJA = 0x8a5a44, VID = 0x39464d, CONC = 0xa7a39a, BLAN = 0xe4e3dd;

  // ---------------------------------------------------------------- Catedral
  function domoNervado(o, x, y, z, r, h, lados, color, linterna) {
    const f = 180 / lados, p = [];
    for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2 * .93; p.push([r * Math.cos(a), h * Math.sin(a) / Math.sin(Math.PI / 2 * .93)]); }
    o.pintar(color, TIPO.lamina, .42, .55).torno(x, y, z, p, lados, false, f);
    o.pintar(0xb4babd, 0, .45, .5);
    for (let i = 0; i < lados; i++) {
      const a = (f + i * 360 / lados) * GRADO;
      for (let j = 1; j < p.length; j++) o.tubo([x + Math.cos(a) * p[j - 1][0], y + p[j - 1][1], z + Math.sin(a) * p[j - 1][0]], [x + Math.cos(a) * p[j][0], y + p[j][1], z + Math.sin(a) * p[j][0]], r * .022, r * .022, 4);
    }
    if (linterna) linterna(p[p.length - 1][0], y + h);
  }
  // cuerpo octogonal: una cara plana por lado con sus vanos
  function octogono(o, x, y, z, ap, h, vanos, lados = 8) {
    const w = 2 * ap * Math.tan(Math.PI / lados);
    for (let i = 0; i < lados; i++) {
      const g = i * 360 / lados, a = g * GRADO, nx = Math.cos(a), nz = Math.sin(a);
      // cara con normal (nx, nz): el eje x local de la cara apunta a (nz, -nx)
      o.con(x + nx * ap - nz * w / 2, y, z + nz * ap + nx * w / 2, g - 90, q => q.muro(w, h, vanos(i, w, g)));
    }
  }
  const octo = (x, z, ap, fase = 22.5) => anillo(0, 0, 1, 8).map((_, i) => {
    const a = (fase + i * 45) * GRADO, r = ap / Math.cos(22.5 * GRADO);
    return [x + Math.cos(a) * r, z + Math.sin(a) * r];
  });

  // arquivolta: orden de ladrillo que rodea un portal, metido z0..z1 en el muro. w y h: luz libre por fuera del orden
  function arquivolta(o, x, y, w, h, z0, z1, g) {
    const R = w / 2, c = y + h - R, afuera = [[R, y]], eje = t => { const a = t * Math.PI; return [Math.cos(a), Math.sin(a)]; };
    const p = r => [[x + r, y], ...Array.from({ length: 13 }, (_, i) => { const d = eje(i / 12); return [x + d[0] * r, c + d[1] * r]; }), [x - r, y]];
    const e = p(R + .02), d = p(R - g);
    let u = 0;
    for (let i = 1; i < e.length; i++) {
      const l = Math.hypot(e[i][0] - e[i - 1][0], e[i][1] - e[i - 1][1]), recto = i === 1 || i === e.length - 1, uv = recto ? 0 : [[u, 0], [u + l, 0], [u + l, g], [u, g]];
      const m = [x - (d[i][0] + d[i - 1][0]) / 2, recto ? 0 : c - (d[i][1] + d[i - 1][1]) / 2, 0];
      o.cara([[...e[i - 1], z0], [...e[i], z0], [...d[i], z0], [...d[i - 1], z0]], uv, [0, 0, 1]);
      o.cara([[...d[i - 1], z0], [...d[i], z0], [...d[i], z1], [...d[i - 1], z1]], recto ? 0 : [[u, 0], [u + l, 0], [u + l, z0 - z1], [u, z0 - z1]], m);
      u += l;
    }
  }
  // puerta de dos hojas con tableros en relieve y abanico de madera sobre el dintel
  function puertaDeArco(o, x, y, w, h, z, madera, vidrio) {
    const R = w / 2, c = y + h - R, oscura = { ...madera, c: madera.c.map((v, i) => i < 3 ? Math.round(v * .72) : v) };
    o.t = madera;
    o.cara([[x - R, y, z], [x + R, y, z], [x + R, c, z], [x - R, c, z]], 0, [0, 0, 1]);
    o.t = vidrio;
    o.tapaVertical(Array.from({ length: 15 }, (_, i) => [x + Math.cos(i / 14 * Math.PI) * R, c + Math.sin(i / 14 * Math.PI) * R]), z);
    o.t = oscura;
    o.caja(x, c - .11, z + .06, w, .24, .16, false).caja(x, y, z + .05, .13, c - y, .12);
    for (const s of [-1, 1]) {
      o.caja(x + s * (R - .07), y, z + .05, .14, c - y, .12);
      for (let i = 0; i < 4; i++) { // tableros
        const a = (c - y - .3) / 4, cx = x + s * R / 2;
        o.t = oscura;
        o.caja(cx, y + .1 + i * a, z + .02, R - .34, a - .13, .06, false);
        o.t = madera;
        o.caja(cx, y + .19 + i * a, z + .05, R - .54, a - .31, .07, false);
      }
      o.pintar(0x8d7a45, 0, .35, .7).torno(x + s * .16, y + 1.05, z + .16, [[0, -.05], [.05, 0], [0, .05]], 6);
    }
    o.t = madera;
    for (let i = 1; i < 6; i++) { const a = i / 6 * Math.PI; o.viga([x + Math.cos(a) * R * .34, c + Math.sin(a) * R * .34, z + .05], [x + Math.cos(a) * R * .98, c + Math.sin(a) * R * .98, z + .05], .07, .07); }
    for (const q of [.34, .70]) for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI, b = (i + 1) / 8 * Math.PI; o.viga([x + Math.cos(a) * R * q, c + Math.sin(a) * R * q, z + .05], [x + Math.cos(b) * R * q, c + Math.sin(b) * R * q, z + .05], .06, .07); }
  }
  // bastidor de madera de una ventana de arco: parteluz y travesaños
  function bastidor(o, v, z, est) {
    const a = o.t, c = v.y + v.h - v.w / 2, n = Math.max(2, Math.round((c - v.y) / .8));
    o.t = est;
    o.caja(v.x, v.y, z, .07, v.h - .04, .07);
    for (let i = 0; i <= n; i++) o.caja(v.x, v.y + (c - v.y) * i / n, z, v.w, .07, .06, false);
    o.t = a;
  }
  // rosetón: aro central, doce pétalos de vidrio y tracería
  function roseton(o, x, y, R, z, plomo) {
    const V = [0x6f3a2c, 0x4d6470, 0x84683a, 0x4b5a3c], seg = 24, p = (r, i) => [x + Math.cos(i / seg * Math.PI * 2) * r, y + Math.sin(i / seg * Math.PI * 2) * r, z];
    [[0, .46], [.46, 1.02], [1.02, R]].forEach(([a, b], k) => {
      for (let i = 0; i < seg; i++) {
        o.pintar(V[((i >> 1) * (k + 1) + k) % 4], TIPO.luz, .22, .15, .20);
        o.cara([p(a, i), p(b, i), p(b, i + 1), p(a, i + 1)], 0, [0, 0, 1]);
      }
    });
    o.t = plomo;
    for (const r of [.46, 1.02]) for (let i = 0; i < seg; i++) o.viga([...p(r, i).slice(0, 2), z + .04], [...p(r, i + 1).slice(0, 2), z + .04], .07, .07);
    for (let i = 0; i < 12; i++) o.viga([...p(.46, i * 2).slice(0, 2), z + .03], [...p(R, i * 2).slice(0, 2), z + .03], .06, .06);
    o.viga([x - .2, y, z + .05], [x + .2, y, z + .05], .06, .05).viga([x, y - .32, z + .05], [x, y + .3, z + .05], .06, .05);
  }
  // hilera de dentellones al pie de una cornisa, por fuera de un polígono
  function dentellones(o, P, y, paso, a, h, vuelo, lados) {
    const g = signo(P);
    P.forEach((p, i) => {
      if (lados && !lados.includes(i)) return;
      const q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.round(l / paso), ux = (q[0] - p[0]) / l, uz = (q[1] - p[1]) / l;
      for (let k = 0; k < n; k++) {
        const t = (k + .5) * l / n;
        o.con(p[0] + ux * t + uz * g * vuelo / 2, y, p[1] + uz * t - ux * g * vuelo / 2, Math.atan2(uz, ux) / GRADO, m => m.caja(0, 0, 0, a, h, vuelo, false));
      }
    });
  }

  function catedral(o) {
    const lad = estilo(0x866a57, TIPO.ladrilloFino, .92, 0, .34, .9), ladF = estilo(0x7a5c4a, TIPO.ladrilloFino, .92, 0, .34, .3), dov = estilo(0x735444, TIPO.ladrilloFino, .92, 0, .34, .5);
    const oliva = estilo(0x787769, TIPO.laminaFina, .66, .08, .30, .2), corn = estilo(0x75807f, 0, .6, .15, .30), negro = estilo(0x16120f, 0, .9), porton = estilo(0x5a3a25, TIPO.puerta, .62);
    const vit = estilo(0x2b3438, TIPO.vitral, .2, .35, .22, .3), mad = estilo(0x5c3a29, 0, .75);
    const W = 29.5, R = W / 2, PB = 4.7; // ancho y torrecillas medidos sobre la foto de frente
    const usa = t => { o.t = t; return o; };
    // --- cuerpo: naves y muros laterales (x de -62 a 0)
    const X0 = -64, ZN = 14.1;
    for (const s of [-1, 1]) {
      const a = s < 0 ? [-3, -ZN] : [X0, ZN], b = s < 0 ? [X0, -ZN] : [-3, ZN];
      const vanos = l => {
        const v = [];
        for (let i = 0; i < 9; i++) {
          const x = 4 + i * 6.4, puerta = i % 3 === 1;
          if (x > l - 3) break;
          if (puerta) v.push({ x, y: .4, w: 2.4, h: 4.6, arco: 1, d: .6, fondo: porton, aro: dov, anchoAro: .4, dovelas: 1 });
          else for (const e of [-.85, .85]) v.push({ x: x + e, y: 3.6, w: 1.1, h: 3.6, arco: 1, d: .4, fondo: vit, aro: dov, anchoAro: .24, dovelas: 1 });
        }
        return v;
      };
      // recorrido en sentido tal que el muro mire hacia afuera
      usa(lad).muroEntre(a, b, 0, 10.4, vanos);
      for (let i = 0; i <= 9; i++) {
        const x = -4.4 - i * 6.4;
        usa(ladF).caja(x, -9, s * (ZN + .25), .9, 18.4, .7);
        usa(ladF).cara([[x - .45, 9.4, s * (ZN + .6)], [x + .45, 9.4, s * (ZN + .6)], [x + .45, 9.85, s * ZN], [x - .45, 9.85, s * ZN]], 0, [0, 1, s]);
      }
      usa(ladF).caja((X0 - 3) / 2, 2.55, s * (ZN + .04), Math.abs(X0) - 3, .16, .12, false);
      usa(ladF).caja((X0 - 3) / 2, 7.75, s * (ZN + .04), Math.abs(X0) - 3, .16, .12, false);
      dentellones(usa(ladF), s < 0 ? [[-3, -ZN], [X0, -ZN]] : [[X0, ZN], [-3, ZN]], 9.86, .62, .26, .26, .26, [0]);
      usa(ladF).caja((X0 - 3) / 2, 10.1, s * (ZN + .2), Math.abs(X0) - 3, .55, .9, false);
      // cubierta inclinada de la nave lateral
      o.pintar(TEJA, TIPO.teja, .9);
      o.cara([[X0, 10.5, s * (ZN + .5)], [-3, 10.5, s * (ZN + .5)], [-3, 13.4, s * 6.4], [X0, 13.4, s * 6.4]], [[0, 0], [61, 0], [61, 8.4], [0, 8.4]], [0, 1, 0]);
      // claristorio
      const c = s < 0 ? [-3, -6.4] : [X0, 6.4], d = s < 0 ? [X0, -6.4] : [-3, 6.4];
      usa(oliva).muroEntre(c, d, 13, 5.2, l => Array.from({ length: 14 }, (_, i) => ({ x: 3 + i * 4.2, y: 1.2, w: 1.2, h: 2.7, arco: 1, d: .3, fondo: vit, aro: corn, anchoAro: .18 })).filter(v => v.x < l - 2));
      usa(corn).caja((X0 - 3) / 2, 18, s * 6.5, Math.abs(X0) - 3, .5, .8, false);
    }
    usa(ladF).muros(rect(X0, -1, -ZN - .02, ZN + .02), -9, .02);
    o.pintar(TEJA, TIPO.teja, .9).dosAguas(X0, -4, -6.4, 6.4, 18.5, 3.1, .6);
    usa(oliva).cara([[X0, 18.2, -6.4], [X0, 18.2, 6.4], [X0, 21.4, 0]], 0, [-1, 0, 0]);

    // --- transepto
    const tx = -59.7;
    for (const s of [-1, 1]) {
      o.con(tx, 0, 0, s < 0 ? -90 : 90, q => { // x local hacia afuera del crucero
        usa(lad).muros(rect(6, 15.2, -5, 5), -9, 11);
        usa(oliva).con(15.2, 11, 5, -90, t => t.muro(10, 7.6, [
          { x: 3.2, y: 2, w: 1.3, h: 3.4, arco: 1, d: .3, fondo: vit, aro: corn, anchoAro: .2 },
          { x: 6.8, y: 2, w: 1.3, h: 3.4, arco: 1, d: .3, fondo: vit, aro: corn, anchoAro: .2 }]));
        for (const e of [-1, 1]) usa(oliva).cara([[6, 11, 5 * e], [15.2, 11, 5 * e], [15.2, 18.6, 5 * e], [6, 18.6, 5 * e]], 0, [0, 0, e]);
        usa(oliva).cara([[15.2, 18.4, -5], [15.2, 18.4, 5], [15.2, 21.6, 0]], 0, [1, 0, 0]);
        usa(ladF).losa(rect(5.6, 15.2, -5, 5), 10.6, 11.2, .35);
        usa(corn).losa(rect(5.6, 15.2, -5, 5), 18, 18.6, .45);
        for (const e of [-1, 1]) usa(corn).viga([15.5, 18.5, 5.5 * e], [15.5, 21.9, 0], .5, .5);
        o.pintar(TEJA, TIPO.teja, .9).dosAguas(4, 15.6, -5, 5, 18.6, 3.1, .5);
      });
    }

    // --- crucero: base cuadrada, tambor octogonal, domo y linterna con aguja
    usa(oliva).muros(rect(tx - 6.4, tx + 6.4, -6.4, 6.4), 17, 21.4).tapa(rect(tx - 6.4, tx + 6.4, -6.4, 6.4), 21.4);
    usa(oliva).torno(tx, 21.2, 0, [[7.4, 0], [6.5, 1.4]], 8, false, 22.5);
    octogono(usa(oliva), tx, 22.4, 0, 6, 4.8, (i, w) => [-.7, .7].map(e => ({ x: w / 2 + e, y: .9, w: 1, h: 2.7, arco: 1, d: .3, fondo: vit, aro: corn, anchoAro: .16 })));
    usa(corn).losa(octo(tx, 0, 6), 27, 27.7, .5).tapa(octo(tx, 0, 6.4), 27.65);
    domoNervado(o, tx, 27.7, 0, 6.2, 5.6, 8, ALUM, (r, y) => {
      usa(corn).torno(tx, y - .5, 0, [[1.7, 0], [1.7, .7]], 8, false, 22.5);
      for (let i = 0; i < 8; i++) { const a = (i * 45 + 22.5) * GRADO; usa(corn).tubo([tx + Math.cos(a) * 1.25, y, Math.sin(a) * 1.25], [tx + Math.cos(a) * 1.2, y + 2.4, Math.sin(a) * 1.2], .16, .16, 6); }
      usa(negro).torno(tx, y, 0, [[.7, 0], [.7, 2.4]], 8, false);
      o.pintar(ALUM, TIPO.laminaFina, .40, .72, .2, .5).torno(tx, y + 2.3, 0, [[1.75, 0], [1.5, .25], [1.1, 1], [.5, 1.7], [.2, 3.6], [.05, 4.6]], 8, false, 22.5);
      usa(corn).cruz(tx, y + 6.8, 0, 1.5, 90);
    });

    // --- ábsides
    const absis = (x, z, r, h) => {
      usa(lad).torno(x, -9, z, [[r, 0], [r, 9 + h]], 28, true, 80, 200);
      usa(ladF).torno(x, h - 2.6, z, [[r + .02, 0], [r + .3, .2], [r + .3, .5], [r, .6]], 28, true, 80, 200);
      for (let i = 0; i < Math.round(r * 5.6); i++) { // canes bajo la cornisa
        const a = (81 + i * 198 / (Math.round(r * 5.6) - 1)) * GRADO;
        o.con(x + Math.cos(a) * (r + .12), h - 1.02, z + Math.sin(a) * (r + .12), a / GRADO, q => usa(ladF).caja(0, 0, 0, .30, .34, .26, false));
      }
      usa(ladF).torno(x, 4.2, z, [[r + .01, 0], [r + .10, .05], [r + .10, .22], [r, .27]], 28, true, 80, 200);
      usa(ladF).torno(x, h - .7, z, [[r, 0], [r + .45, .35], [r + .45, .8], [r - .2, .8]], 28, true, 80, 200);
      for (let i = 0; i < 5; i++) {
        const a = (108 + i * 36) * GRADO, n = [Math.cos(a), Math.sin(a)], sale = r * Math.cos(.85 / r) + .06;
        o.con(x + n[0] * sale - n[1] * .85, h - 8.6, z + n[1] * sale + n[0] * .85, a / GRADO - 90, q => { // arco ciego
          usa(lad).muro(1.7, 5.4, [{ x: .85, y: .3, w: 1.05, h: 4.5, arco: 1, d: .12, fondo: ladF, aro: dov, anchoAro: .3, dovelas: 1 }]);
        });
      }
      o.pintar(ALUM, TIPO.laminaFina, .46, .5, .2, .5).torno(x, h + .05, z, [[r + .55, 0], [r * .5, r * .26], [.05, r * .42]], 28, true, 80, 200);
    };
    absis(-73.4, 0, 5.9, 13.4);
    usa(lad).muros(rect(-73.6, X0 + .1, -5.9, 5.9), -9, 13.4);
    o.pintar(TEJA, TIPO.teja, .9).dosAguas(-73.6, X0, -5.9, 5.9, 13.4, 2.6, .5);
    absis(-70.4, -8.9, 3.4, 10.6);
    absis(-70.4, 8.9, 3.4, 10.6);
    for (const s of [-1, 1]) usa(lad).muros(rect(-70.6, X0 + .1, s < 0 ? -12.3 : 5.5, s < 0 ? -5.5 : 12.3), -9, 10.6).tapa(rect(-70.6, X0 + .1, s < 0 ? -12.3 : 5.5, s < 0 ? -5.5 : 12.3), 10.6);

    // --- fachada oriental. Se dibuja en un marco cuyo x va del costado sur al norte
    o.con(0, 0, R, -90, q => {
      const cen = W - PB * 2;
      usa(ladF).caja(W / 2, -9, -.35, W + .5, 9.7, 1.7);
      // cuerpo central, primer nivel: tres portales
      const PORT = [[2.7, 3.1, 5.3], [cen / 2, 3.6, 5.9], [cen - 2.7, 3.1, 5.3]], portal = ([x, w, h]) => ({ x, y: .7, w, h, arco: 1, d: 1.3, aro: dov, anchoAro: .58, dovelas: 1 });
      for (let i = 0; i < 3; i++) o.pintar(0x99948a, TIPO.placa, .88).caja(W / 2, 0, .5 + .19 * (3 - i), cen - .2, .22 + i * .15, .38 * (3 - i)); // gradas del atrio al zócalo
      q.con(PB, 0, 0, 0, t => {
        usa(lad).muro(cen, 7.9, PORT.map(portal));
        for (const [x, w, h] of PORT) {
          usa(dov);
          arquivolta(o, x, .7, w, h, -.32, -.74, .24);
          arquivolta(o, x, .7, w - .48, h - .24, -.74, -1.16, .22);
          puertaDeArco(o, x, .7, w - .92, h - .46, -1.16, porton, vit);
          usa(ladF); // impostas donde arranca el arco
          for (const e of [-1, 1]) o.caja(x + e * (w / 2 + .30), .7 + h - w / 2 - .14, .06, .72, .2, .2, false);
          o.pintar(0xffe2b8, TIPO.luz, .5, 0, .5).caja(x, .7 + h - .72, -.5, .16, .22, .16, false); // farol del portal
        }
        usa(ladF).caja(cen / 2, 6.95, .03, cen, .14, .14, false);
        usa(ladF).caja(cen / 2, 7.35, .02, cen, .5, .5, false);
        // galería: piso, muro retirado, siete columnas y arquitrabe
        usa(ladF).caja(cen / 2, 7.7, -.65, cen, .35, 1.7, false);
        t.con(0, 7.9, -1.5, 0, g => {
          const v = [], b = cen / 8;
          for (let i = 0; i < 8; i++) {
            const c = b * (i + .5), arco = [0, 3, 4, 7].includes(i);
            v.push(arco ? { x: c, y: .9, w: 1.05, h: 3, arco: 1, d: .3, fondo: vit, aro: dov, anchoAro: .24, dovelas: 1 } : { x: c, y: 2.5, w: 1.15, oculo: 1, d: .3, fondo: vit, aro: dov, anchoAro: .24, dovelas: 1 });
          }
          usa(lad).muro(cen, 5.2, v);
          for (const k of v) if (k.arco) bastidor(o, k, -.24, mad);
        });
        for (let i = 1; i < 8; i++) { // columnas de ladrillo con basa y capitel cuadrados
          const x = cen / 8 * i;
          usa(ladF).torno(x, 8.05, -.2, [[.36, .2], [.30, .3], [.285, 4.2], [.36, 4.32], [.37, 4.5]], 14).caja(x, 8.05, -.2, .82, .22, .82, false).caja(x, 12.5, -.2, .86, .36, .86, false);
        }
        for (const z of [-.2, -1.05]) usa(ladF).caja(cen / 2, 12.85, z, cen, .55, .85, false);
        // cornisa sobre canes
        for (let i = 0; i <= 36; i++) usa(ladF).caja(cen / 36 * i, 13.1, .32, .22, .5, .5, false).caja(cen / 36 * i, 12.86, .22, .16, .26, .24, false);
        usa(lad).caja(cen / 2, 13.35, -.5, cen, .8, 1.6);
        usa(ladF).caja(cen / 2, 13.75, .1, cen, .7, 1.5, false);
        // muro revestido con rosetón y frontón aplicado
        t.con(-PB, 14.4, -.5, 0, m => {
          usa(oliva).muro(W, 7, [{ x: W / 2, y: 3.1, w: 3, oculo: 1, d: .3, aro: corn, anchoAro: .34 }]);
          roseton(o, W / 2, 3.1, 1.5, -.28, estilo(0x2c2724, 0, .6, .3));
          for (const s of [-1, 1]) usa(corn).viga([W / 2 + s * 9.95, 2.5, .08], [W / 2, 6.2, .08], .22, .22).viga([W / 2 + s * 9.95, 2.68, .16], [W / 2, 6.38, .16], .36, .13);
        });
      });
      // pabellones de las esquinas
      for (const x0 of [0, W - PB]) q.con(x0, 0, .7, 0, t => {
        const vent = (x, y, w, h) => ({ x, y, w, h, arco: 1, d: .45, fondo: vit, aro: dov, anchoAro: .3, dovelas: 1, basto: 1 });
        const fondo = -6.6;
        const nivel = (y, h, v, est) => { // frente, dos costados y espalda
          const lado = v.map(k => ({ ...k, x: 3.3 }));
          usa(est);
          const pared = (a, w, q) => {
            a.muro(w, h, q);
            for (const k of q) if (k.basto) bastidor(a, k, -(k.d - .1), mad);
          };
          o.con(0, y, 0, 0, a => pared(a, PB, v));
          o.con(PB, y, 0, -90, a => pared(a, -fondo, lado));
          o.con(0, y, fondo, 90, a => pared(a, -fondo, lado));
          o.cara([[0, y, fondo], [PB, y, fondo], [PB, y + h, fondo], [0, y + h, fondo]], 0, [0, 0, -1]);
        };
        const P = rect(0, PB, fondo, 0);
        // nicho ciego con repisa entre las fajas del primer piso
        nivel(0, 7.6, [{ x: PB / 2, y: 2.75, w: 1.25, h: 3.1, arco: 1, d: .32, fondo: ladF, aro: dov, anchoAro: .28, dovelas: 1 }], lad);
        usa(ladF).caja(PB / 2, 2.52, .08, 1.9, .2, .42, false);
        usa(ladF).losa(P, 0, .75, .2).losa(P, 2.1, 2.35, .1).losa(P, 6.3, 6.5, .1).losa(P, 7.4, 7.62, .14).losa(P, 7.62, 8, .32);
        dentellones(usa(ladF), P, 7.36, .56, .24, .26, .27, [1, 2, 3]);
        dentellones(usa(ladF), P, 12.84, .56, .26, .28, .40, [1, 2, 3]);
        nivel(7.6, 6, [vent(PB / 2, 1.2, 1.5, 3.7)], lad);
        usa(ladF).losa(P, 12.55, 12.8, .16).losa(P, 13.1, 13.55, .45).losa(P, 13.55, 13.85, .62).losa(P, 13.85, 14.3, .78);
        usa(ladF).tapa(crecer(P, .75), 14.3);
        nivel(14.3, 8.5, [{ x: PB / 2, y: 1.7, w: 1.05, h: 3.7, arco: 1, d: .5, fondo: negro, aro: corn, anchoAro: .22, basto: 1 }], oliva);
        usa(corn).losa(P, 21.9, 22.02, .08).losa(P, 22.3, 22.65, .25).losa(P, 22.65, 23.1, .5).tapa(crecer(P, .5), 23.1);
        // transición acampanada, cuerpo octogonal, domo bajo y cruz
        const cx = PB / 2, cz = fondo / 2, oc = octo(cx, cz, 2.3), cu = [[2.4, 1.3], [1.35, 2.9], [-1.35, 2.9], [-2.4, 1.3], [-2.4, -1.3], [-1.35, -2.9], [1.35, -2.9], [2.4, -1.3]].map(p => [cx + p[0], cz + p[1]]);
        usa(oliva).trama([cu.map(p => [p[0], 23.1, p[1]]), oc.map(p => [p[0], 24.7, p[1]])]);
        octogono(usa(oliva), cx, 24.7, cz, 2.3, 5.7, i => i % 2 ? [] : [{ x: .95, y: 1.2, w: .85, h: 3.2, arco: 1, d: .4, fondo: negro, aro: corn, anchoAro: .16, basto: 1 }]);
        usa(corn).losa(oc, 29.8, 30.1, .25).losa(oc, 30.1, 30.4, .45).tapa(octo(cx, cz, 2.75), 30.4);
        domoNervado(o, cx, 30.4, cz, 2.45, 1.7, 8, ALUM, (r, y) => {
          o.pintar(ALUM, 0, .45, .5).torno(cx, y - .15, cz, [[.4, 0], [.4, .5], [.18, .7], [.05, 1]], 8);
          usa(corn).cruz(cx, y + .8, cz, 1.3);
        });
      });
      // reja de hierro del atrio
      const vanoReja = x => Math.abs(x - W / 2) > 2;
      o.pintar(0x1a1a1b, 0, .55, .45);
      for (let i = 0; i <= 148; i++) { // barrotes con punta de lanza
        const x = .4 + i * .194;
        if (vanoReja(x)) o.torno(x, .1, 3.4, [[.016, 0], [.016, 1.86], [.034, 1.90], [0, 2.06]], 4, false);
      }
      for (const y of [.30, 1.02, 1.76]) for (const [a, b] of [[.4, W / 2 - 2], [W / 2 + 2, W - .4]]) o.caja((a + b) / 2, y, 3.4, b - a, .05, .05, false);
      for (const x of [.4, 3.9, 7.4, 10.9, W / 2 - 2, W / 2 + 2, W - 10.9, W - 7.4, W - 3.9, W - .4]) o.caja(x, .1, 3.4, .11, 2.05, .11).torno(x, 2.15, 3.4, [[.05, 0], [.09, .08], [0, .2]], 6);
      for (const e of [-1, 1]) o.con(W / 2 + e * 2, .1, 3.4, e < 0 ? -62 : -118, h => { // hojas abiertas hacia el atrio: hacia afuera tapaban el paso contra el cerramiento de obra
        for (let i = 1; i < 10; i++) h.torno(i * .194, 0, 0, [[.016, 0], [.016, 1.86], [.034, 1.90], [0, 2.06]], 4, false);
        for (const y of [.2, .92, 1.66]) h.caja(.95, y, 0, 1.9, .05, .05, false);
      });
      o.pintar(0x99948a, TIPO.placa, .88).caja(W / 2, -4, 1.9, W + .6, 4.1, 3.6);
      for (const x of [3.2, 9.6, W - 9.6, W - 3.2]) { // materas de concreto con arbustos
        o.pintar(0xa39e93, 0, .92).torno(x, -.35, 4.35, [[.30, 0], [.46, .75], [.50, .78], [.50, .92], [.42, .92], [.42, .84], [0, .84]], 14);
        o.pintar(0x3f5a2a, TIPO.laminaFina, .8, 0, 0, .9).torno(x, .45, 4.35, [[.22, 0], [.50, .28], [.52, .55], [.34, .82], [0, .92]], 9);
      }
    });

    // --- torre central con relojes, domo y linterna
    const cx = -6.8, L = 5.75;
    const cu = [[6.9, 3.1], [3.1, 6.9], [-3.1, 6.9], [-6.9, 3.1], [-6.9, -3.1], [-3.1, -6.9], [3.1, -6.9], [6.9, -3.1]].map(p => [cx + p[0], p[1]]);
    usa(oliva).muros(rect(-13.8, -1.3, -9, 9), 14, 21.4).tapa(rect(-13.8, -.5, -R + PB, R - PB), 21.4);
    usa(corn).caja(-.35, 20.95, 0, .9, .5, W - PB * 2, false);
    usa(oliva).trama([cu.map(p => [p[0], 21.3, p[1]]), octo(cx, 0, 6.15).map(p => [p[0], 23.2, p[1]]), octo(cx, 0, L).map(p => [p[0], 25.4, p[1]])]);
    octogono(usa(oliva), cx, 25.4, 0, L, 4, () => []);
    // relojes en caras alternas
    for (let i = 0; i < 8; i += 2) {
      const a = i * 45 * GRADO;
      o.con(cx + Math.cos(a) * (L + .02), 27.7, Math.sin(a) * (L + .02), i * 45 - 90, q => {
        o.pintar(0xf0f0ea, 0, .5, 0, .85);
        const k = anillo(0, 0, .95, 28).map(p => o.vert([p[0], p[1], .16], [0, 0, 1], p[0], 0));
        for (let j = 1; j < 27; j++) o.tri(k[0], k[j], k[j + 1]);
        usa(corn);
        const e = anillo(0, 0, .95, 28), f = anillo(0, 0, 1.16, 28);
        for (let j = 0; j < 28; j++) { const n = (j + 1) % 28; o.cara([[e[j][0], e[j][1], .2], [e[n][0], e[n][1], .2], [f[n][0], f[n][1], .2], [f[j][0], f[j][1], .2]], 0, [0, 0, 1]); o.cara([[f[j][0], f[j][1], 0], [f[n][0], f[n][1], 0], [f[n][0], f[n][1], .2], [f[j][0], f[j][1], .2]], 0, [f[j][0], f[j][1], 0]); }
        o.pintar(0x1c1c1c, 0, .6);
        for (let j = 0; j < 12; j++) { const g = j * 30 * GRADO; o.caja(Math.sin(g) * .8, Math.cos(g) * .8 - .06, .18, .05, .12, .03, false); }
        o.viga([0, 0, .2], [.36, .2, .2], .03, .07).viga([0, 0, .21], [-.1, .7, .21], .03, .05);
      });
    }
    usa(corn).losa(octo(cx, 0, L), 29.2, 29.5, .3).losa(octo(cx, 0, L), 29.5, 29.95, .6).tapa(octo(cx, 0, L + .6), 29.95);
    octogono(usa(oliva), cx, 29.9, 0, L - .15, 5.6, (i, w) => [-.62, .62].map(e => ({ x: w / 2 + e, y: 1, w: .92, h: 3, arco: 1, d: .45, fondo: vit, marco: corn, aro: corn, anchoAro: .14 })));
    for (let i = 0; i < 8; i++) { // guardapolvo que une cada pareja de ventanas
      const a = i * 45 * GRADO, ap = L - .1;
      o.con(cx + Math.cos(a) * ap, 33.1, Math.sin(a) * ap, i * 45 - 90, () => {
        usa(corn);
        for (let j = 0; j < 8; j++) { const p = j / 8 * Math.PI, r = (j + 1) / 8 * Math.PI; o.viga([Math.cos(p) * 1.42, Math.sin(p) * 1.25, .12], [Math.cos(r) * 1.42, Math.sin(r) * 1.25, .12], .22, .16); }
      });
    }
    usa(corn).losa(octo(cx, 0, L - .15), 35.3, 35.7, .35).losa(octo(cx, 0, L - .15), 35.7, 36.3, .75).tapa(octo(cx, 0, L + .6), 36.3);
    domoNervado(o, cx, 36.3, 0, 6.1, 5.1, 8, ALUM, (r, y) => {
      usa(corn).torno(cx, y - .45, 0, [[1.75, 0], [1.75, .5], [1.5, .7]], 8, false, 22.5);
      octogono(usa(corn), cx, y + .2, 0, 1.2, 2.1, () => [{ x: .5, y: .25, w: .56, h: 1.6, arco: 1, d: .22, fondo: negro }]);
      usa(corn).torno(cx, y + 2.3, 0, [[1.3, 0], [1.6, .2], [1.6, .4]], 8, false, 22.5);
      o.pintar(ALUM, TIPO.laminaFina, .40, .72, .2, .5).torno(cx, y + 2.7, 0, [[1.5, 0], [1.2, .5], [.6, 1], [.12, 1.25]], 8, false, 22.5);
      usa(corn).torno(cx, y + 3.9, 0, [[.0, 0], [.2, .15], [.2, .3], [0, .5]], 8).cruz(cx, y + 4.2, 0, 1.7, 90);
    });

  }

  // ---------------------------------------------------------------- edificio de pisos con antepechos en relieve
  function bloque(o, poli, y0, y1, pisos, op = {}) {
    const h = (y1 - y0) / pisos, ante = op.ante ?? .38, vuelo = op.vuelo ?? .35, primero = op.primero ?? 0;
    o.pintar(op.vidrio ?? VID, op.tipoVidrio ?? TIPO.ventana, .14, .5, op.luz ?? .34, op.semilla ?? .4).muros(poli, y0, y1, 3 / h);
    o.pintar(op.banda ?? BLAN, op.tipoBanda ?? TIPO.liso, .82, 0);
    for (let i = primero; i < pisos; i++) o.losa(poli, y0 + i * h - .12, y0 + i * h + h * ante, vuelo);
    o.losa(poli, y1 - .25, y1 + (op.pretil ?? .9), vuelo);
    o.pintar(op.cubierta ?? 0x8d8c88, TIPO.concreto, .95).tapa(poli, y1 + .15);
    return o;
  }
  // equipos de cubierta discretos
  function equipos(o, x, z, y, lista) {
    for (const [dx, dz, a, h, f] of lista) o.pintar(0xa9abaa, TIPO.lamina, .7, .25).caja(x + dx, y, z + dz, a, h, f);
  }
  // cuadra un polígono a un marco local (mundo -> local) para edificios casi rectangulares
  function aLocal(o, poli) {
    const m = o.marco;
    return poli.map(([x, z]) => { const dx = x - m.x, dz = z - m.z; return [dx * m.c + dz * m.s, -dx * m.s + dz * m.c]; });
  }
  const zocalo = (o, poli, y0, y1 = 0, color = CONC) => o.pintar(color, TIPO.concreto, .92).muros(crecer(poli, .12), y0, y1).tapa(crecer(poli, .12), y1);

  function anexoCatedral(o, base, min) {
    const P = [[1573.4, 61.4], [1575.6, 58.4], [1577, 46], [1609.6, 49.6], [1607.4, 65]].map(p => [p[0] - 1610, p[1] - 50]);
    zocalo(o, P, min - base, .1);
    bloque(o, P, 0, 9.6, 3, { ante: .5, vuelo: .12, banda: 0xc2c0b8, tipoBanda: TIPO.liso, luz: .2 });
  }

  // ---------------------------------------------------------------- Plaza de Bolívar
  const ESTATUA = PlazaBolivar.ESTATUA;
  // parte de un polígono que cae dentro de un rectángulo [x0, x1, z0, z1]
  const recorta = (q, r) => {
    [[0, r[0], 1], [0, r[1], -1], [1, r[2], 1], [1, r[3], -1]].forEach(([e, lim, sg]) => {
      const sal = [], dentro = p => (p[e] - lim) * sg >= 0;
      q.forEach((b, i) => {
        const a = q[(i + q.length - 1) % q.length];
        if (dentro(a) !== dentro(b)) {
          const t = (lim - a[e]) / (b[e] - a[e]);
          sal.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        }
        if (dentro(b)) sal.push(b);
      });
      q = sal;
    });
    return q;
  };
  const LADRILLO_PISO = 0x5a463e, GRADA = 0x605d57, BANCO = 0x98948a, HIERRO = 0x1b1d1f;
  // Dibujo en planta (u, v) de PlazaBolivar: x local = u, z local = v
  function plaza(o) {
    const { NIVEL, SOBRE, SUBE, GRADAS, HUELLA } = PlazaBolivar, [A, B, C, D] = PlazaBolivar.ESQUINAS, y0 = NIVEL + SOBRE;
    const L = p => PlazaBolivar.local(...p), alza = p => PlazaBolivar.subida(...PlazaBolivar.mundo(...p));
    const pie = PlazaBolivar.pie(), n = pie.length, mz = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    o.lugar(ESTATUA[0], y0, ESTATUA[1], PlazaBolivar.RUMBO);
    const a = L(A), b = L(B), c = L(C), d = L(D);
    const enOriente = v => mz(d, a, (v - d[1]) / (a[1] - d[1])), enSur = u => mz(c, d, (u - c[0]) / (d[0] - c[0]));

    // explanada: plana, en paños de 9 m para que quien camina encuentre rápido su piso
    const norte = enOriente(pie[n - 1][1]), poli = [...pie, norte, a, b, c, enSur(pie[0][0])];
    o.pintar(LADRILLO_PISO, TIPO.plaza, .9, 0, 0, .2);
    for (const t of THREE.ShapeUtils.triangulateShape(poli.map(p => new THREE.Vector2(...p)), [])) {
      const q = t.map(i => poli[i]);
      for (let i = -3; i < 7; i++) for (let j = -5; j < 6; j++) {
        const r = recorta(q, [i * 9, i * 9 + 9, j * 9, j * 9 + 9]);
        if (r.length < 3) continue;
        const k = r.map(p => o.vert([p[0], 0, p[1]], [0, 1, 0], p[0], p[1]));
        for (let m = 2; m < k.length; m++) o.tri(k[0], k[m - 1], k[m]);
      }
    }

    // gradas: la contrahuella se va cerrando hacia el norte, donde la calle baja hasta la explanada
    const nor = pie.map((p, i) => {
      const s = pie[Math.max(0, i - 1)], t = pie[Math.min(n - 1, i + 1)], l1 = Math.hypot(p[0] - s[0], p[1] - s[1]) || 1, l2 = Math.hypot(t[0] - p[0], t[1] - p[1]) || 1;
      const e1 = i ? [(p[0] - s[0]) / l1, (p[1] - s[1]) / l1] : [(t[0] - p[0]) / l2, (t[1] - p[1]) / l2], e2 = i < n - 1 ? [(t[0] - p[0]) / l2, (t[1] - p[1]) / l2] : e1;
      const k = 1 + e1[0] * e2[0] + e1[1] * e2[1];
      return [-(e1[1] + e2[1]) / k, (e1[0] + e2[0]) / k];
    });
    const linea = (i, k) => [pie[i][0] + nor[i][0] * HUELLA * k, pie[i][1] + nor[i][1] * HUELLA * k];
    const alto = pie.map(alza);
    const T3 = (p, y) => [p[0], y, p[1]];
    for (let i = 1; i < n; i++) for (let k = 0; k < GRADAS; k++) {
      const p = linea(i - 1, k), q = linea(i, k), h = [alto[i - 1], alto[i]], y = (j, m) => h[j] * m / GRADAS, af = [-nor[i][0], 0, -nor[i][1]];
      if (h[0] + h[1] < .02) continue;
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]), u = i * 2.1;
      o.pintar(0x6b6862, TIPO.placa, .88).cara([T3(p, y(0, k)), T3(q, y(1, k)), T3(q, y(1, k + 1)), T3(p, y(0, k + 1))], [[u, 0], [u + l, 0], [u + l, .14], [u, .14]], af);
      if (k === GRADAS - 1) continue;
      const r = linea(i, k + 1), s = linea(i - 1, k + 1);
      o.pintar(GRADA, TIPO.placa, .85).cara([T3(p, y(0, k + 1)), T3(q, y(1, k + 1)), T3(r, y(1, k + 1)), T3(s, y(0, k + 1))], [[u, 0], [u + l, 0], [u + l, HUELLA], [u, HUELLA]], [0, 1, 0]);
    }

    // andén alto entre las gradas y la calle
    const recto = pie.findIndex((p, i) => i && Math.abs(p[1] - pie[i - 1][1]) > 1) - 1, tangente = recto + 4;
    const afuera = pie.map((p, i) => {
      if (i <= recto) return enSur(p[0]);
      if (i < tangente) return [enSur(pie[recto][0] - 6), enSur(pie[recto][0] - 13), d][i - recto - 1];
      const t = clamp((i - tangente) / (n - 1 - tangente), 0, 1);
      return enOriente(d[1] + 8 + (pie[n - 1][1] - d[1] - 8) * t);
    });
    o.pintar(LADRILLO_PISO, TIPO.plaza, .9, 0, 0, .2);
    const M = 5, filas = pie.map((p, i) => Array.from({ length: M + 1 }, (_, k) => mz(linea(i, GRADAS - 1), afuera[i], k / M)));
    const cima = p => o.vert([p[0], alza(p), p[1]], [0, 1, 0], p[0], p[1]);
    let antes = filas[0].map(cima);
    for (let i = 1; i < n; i++) {
      const K = filas[i].map(cima);
      for (let k = 0; k < M; k++) {
        o.tri(antes[k], K[k], K[k + 1]);
        o.tri(antes[k], K[k + 1], antes[k + 1]);
      }
      antes = K;
      if (i === tangente) { // hacia el oriente, losetas grises
        o.pintar(0x5e5b55, TIPO.plaza, .9, 0, 0, .8);
        antes = filas[i].map(cima);
      }
    }

    // sardinel perimetral y bolardos de concreto con cabeza amarilla
    const borde = [a, b, c, d];
    for (let e = 0; e < 4; e++) {
      const p = borde[e], q = borde[(e + 1) % 4], l = Math.hypot(q[0] - p[0], q[1] - p[1]), m = Math.ceil(l / 6), en = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l];
      o.pintar(0x9a978f, TIPO.placa, .85);
      for (let i = 0; i < m; i++) {
        const r = mz(p, q, i / m), s = mz(p, q, (i + 1) / m);
        o.viga([r[0], alza(r) - .13, r[1]], [s[0], alza(s) - .13, s[1]], .34, .32);
      }
      const nb = Math.round(l / 2.9);
      for (let i = 1; i < nb; i++) {
        const r = mz(p, q, i / nb), x = r[0] + en[0] * .5, z = r[1] + en[1] * .5, y = alza([x, z]);
        o.pintar(0x8d8a83, 0, .9).torno(x, y - .05, z, [[.115, 0], [.105, .66]], 7);
        o.pintar(0xc79a1f, 0, .7).torno(x, y + .61, z, [[.12, 0], [.12, .07], [.085, .15], [0, .17]], 7);
      }
    }

    // bancas largas de concreto en los costados norte y sur
    for (const [p, q, adentro] of [[a, b, -4.2], [d, c, 4.2]]) for (let i = 1; i < 9; i++) {
      const t = mz(p, q, i / 9), x = t[0], z = t[1] + adentro, y = alza([x, z]);
      o.pintar(BANCO, TIPO.placa, .8).trama([[-1.75, .29], [-1.7, .30], [1.7, .30], [1.75, .29]].map(([dx, h]) => [[x + dx, y + .36, z - h], [x + dx, y + .47, z - h], [x + dx, y + .49, z - h + .03], [x + dx, y + .49, z + h - .03], [x + dx, y + .47, z + h], [x + dx, y + .36, z + h]]), true);
      o.pintar(0x8b8780, TIPO.placa, .85);
      for (const dx of [-1.15, 1.15]) o.caja(x + dx, y - .1, z, .34, .47, .44);
    }

    // jardineras con banco sobre las gradas del sur, en los dos sitios donde las muestran las fotos
    for (const u of [28.5, 15.5]) {
      const p = enSur(u), z = p[1] + PlazaBolivar.SUR - 2.15, y = alza([u, z]);
      o.pintar(0x9c988e, TIPO.placa, .85);
      for (const dz of [-.62, .62]) o.caja(u, y - .1, z + dz, 7.6, .72, .16);
      for (const dx of [-3.72, 3.72]) o.caja(u + dx, y - .1, z, .16, .72, 1.1);
      o.caja(u, y + .34, z + .98, 7.6, .11, .56, false);
      for (const dx of [-3, 0, 3]) o.caja(u + dx, y - .1, z + .95, .3, .45, .4);
      o.pintar(0x3a2f26, 0, .98).tapa([[u - 3.7, z - .6], [u + 3.7, z - .6], [u + 3.7, z + .6], [u - 3.7, z + .6]], y + .5);
      seto(o, u, y + .46, z, 3.62, .52, u);
    }

    // alcorques de los árboles: tierra a ras y un aro de concreto
    const alcorque = (p, r, y) => {
      o.pintar(0x3a2f26, 0, .98).torno(p[0], y + .012, p[1], [[r, 0], [0, .03]], 14);
      o.pintar(0x8b8780, 0, .9).torno(p[0], y, p[1], [[r + .16, -.02], [r + .16, .05], [r - .02, .05], [r - .02, .0]], 14, false);
    };
    for (const p of PlazaBolivar.palmas()) alcorque(L(p), .62, 0);
    for (let i = 0; i < 4; i++) for (const s of MANGOS_POR_COSTADO[i]) {
      const p = borde[i], q = borde[(i + 1) % 4], l = Math.hypot(q[0] - p[0], q[1] - p[1]), t = mz(p, q, s), x = t[0] - (q[1] - p[1]) / l * 3.1, z = t[1] + (q[0] - p[0]) / l * 3.1;
      alcorque([x, z], .85, alza([x, z]));
    }

    // luminarias: poste negro con dos brazos curvos
    PlazaBolivar.faroles().forEach(([x, z, haciaX, haciaZ]) => {
      const p = L([x, z]), q = L([haciaX, haciaZ]), y = PlazaBolivar.altura(x, z) - y0, dx = q[0] - p[0], dz = q[1] - p[1];
      farolDoble(o, p[0], y, p[1], dx, dz);
    });

    // astas detrás de la estatua, en arco (nueve, según fotos), con esfera arriba y reflectores hacia el monumento
    for (let i = 0; i < 9; i++) {
      const g = (128 + i * 13) * GRADO, x = Math.cos(g) * 12.4, z = Math.sin(g) * 12.4;
      o.pintar(0x2a2d31, 0, .5, .45).torno(x, -.05, z, [[.21, 0], [.21, .10], [.115, .16], [.105, 5], [.085, 11.2], [.06, 11.25]], 9);
      o.pintar(0x23262a, 0, .42, .6).torno(x, 11.18, z, [[.05, 0], [.13, .08], [.155, .19], [.12, .30], [0, .36]], 9);
      if (i % 3 === 1) {
        const ex = -Math.cos(g), ez = -Math.sin(g);
        o.pintar(HIERRO, 0, .6, .4).caja(x + ex * .22, 10.72, z + ez * .22, .3, .26, .3, false);
        o.pintar(0xffe9c6, TIPO.luz, .5, 0, .8).caja(x + ex * .30, 10.70, z + ez * .30, .2, .03, .2, false);
      }
      // las banderas las pone y las mueve js/viento.js
    }
  }
  // seto recortado a mano: caja redondeada con bultos
  function seto(o, x, y, z, medio, ancho, semilla) {
    o.pintar(0x3f5a2a, TIPO.laminaFina, .8, 0, 0, .9);
    o.manto((u, v) => {
      const g = v * Math.PI, e = 2 / 5, c = Math.cos(g), s = Math.sin(g), b = 1 + .10 * Math.sin(u * 31 + semilla) * Math.sin(g * 3 + u * 17) + .07 * Math.sin(u * 53 + v * 9), fin = Math.pow(Math.sin(Math.PI * clamp(u, .004, .996)), .22);
      return [x + (u * 2 - 1) * medio, y + Math.pow(Math.abs(s), e) * .68 * b * fin, z + Math.sign(c) * Math.pow(Math.abs(c), e) * ancho * b * (.6 + .4 * fin)];
    }, 44, 10);
  }
  function farolDoble(o, x, y, z, dx, dz) {
    o.pintar(HIERRO, 0, .5, .5).torno(x, y - .05, z, [[.17, 0], [.17, .12], [.11, .18], [.10, .62], [.13, .66], [.13, .72], [.075, .80], [.058, 5.3], [.085, 5.34], [.085, 5.42], [.05, 5.5], [.042, 6.75], [.075, 6.80], [.07, 6.92], [0, 7.02]], 8);
    for (const s of [-1, 1]) {
      const p = [[.03, 5.72], [.34, 5.80], [.78, 6.16], [1.08, 6.60], [1.33, 6.78], [1.52, 6.70], [1.55, 6.56]].map(([d, h]) => [x + dx * d * s, y + h, z + dz * d * s]);
      o.pintar(HIERRO, 0, .5, .5);
      for (let i = 1; i < p.length; i++) o.tubo(p[i - 1], p[i], .036, .034, 5);
      o.tubo([x + dx * .04 * s, y + 6.45, z + dz * .04 * s], p[3], .018, .018, 4);
      const q = p[p.length - 1];
      o.torno(q[0], q[1] - .30, q[2], [[.27, 0], [.255, .06], [.16, .20], [.06, .26], [.05, .32], [0, .33]], 10);
      o.pintar(0xffe2b8, TIPO.luz, .5, 0, .9).torno(q[0], q[1] - .36, q[2], [[0, 0], [.13, .015], [.20, .06], [.2, .07]], 10);
    }
  }
  // sitio de los mangos a lo largo de cada costado (los siembra vegetacion.js)
  const MANGOS_POR_COSTADO = [7, 6, 4, 5].map((n, i) => Array.from({ length: n }, (_, k) => i % 2 ? (k + .75) / (n + .5) : ((n === 4 ? 2 * k : k) + 1.5) / 9));

  // ---------------------------------------------------------------- Bolívar Desnudo (x hacia el frente, y = 0 en la cara superior de la base)
  // El caballo y el jinete vienen modelados en js/bolivar.js; las banderas acanaladas, el mástil y el pie se arman aquí.
  // En el acabado bronce, u es la coordenada de canal (0 si no hay) y v la luz que alcanza a entrar en ese punto.
  function bolivarDesnudo(o) {
    const m = BolivarDesnudo.malla(), k0 = o.n, bronce = () => o.pintar(0x39342e, TIPO.bronce, .46, .55, .5);
    bronce();
    for (let i = 0; i < m.O.length; i++) o.vert([m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]], [m.N[i * 3], m.N[i * 3 + 1], m.N[i * 3 + 2]], 0, m.O[i]);
    for (const i of m.I) o.I.push(k0 + i);
    BolivarDesnudo.PANOS.forEach((q, k) => { for (const lado of [-1, 1]) panoAcanalado(o, k, lado, q.n); });
    // núcleo macizo entre los paños: cierra el paso de la luz y recibe el vientre del caballo
    const secs = [[2.6, 3.45, 3.95, .05], [2, 2.7, 4.15, .16], [1.3, 1.9, 4.25, .24], [.5, 1.5, 4.25, .28], [-.3, 1.9, 4.15, .28], [-1, 2.5, 4, .22], [-1.5, 2.9, 3.8, .06]], K = secs.map(([x, y0, y1, w]) => Array.from({ length: 13 }, (_, i) => {
      const g = i / 6 * Math.PI, c = Math.cos(g), s = Math.sin(g);
      return o.vert([x, (y0 + y1) / 2 + s * (y1 - y0) / 2, c * w], [0, s, c], 1 + i * 2.5, .22 + .2 * Math.max(0, s));
    }));
    for (let j = 1; j < K.length; j++) for (let i = 0; i < 12; i++) {
      o.tri(K[j - 1][i], K[j - 1][i + 1], K[j][i + 1]);
      o.tri(K[j - 1][i], K[j][i + 1], K[j][i]);
    }
    // mástil, larguero de atrás y tablero del pie
    const tubo = (p, r) => {
      const aros = p.map((q, i) => {
        const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), e = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
        return Array.from({ length: 9 }, (_, j) => {
          const g = j / 4 * Math.PI, c = Math.cos(g), s = Math.sin(g);
          return o.vert([q[0] + e[0] * c * r, q[1] + e[1] * c * r, s * r * 1.5], [e[0] * c, e[1] * c, s], 0, .75);
        });
      });
      for (let i = 1; i < aros.length; i++) for (let j = 0; j < 8; j++) {
        o.tri(aros[i - 1][j], aros[i - 1][j + 1], aros[i][j + 1]);
        o.tri(aros[i - 1][j], aros[i][j + 1], aros[i][j]);
      }
    };
    tubo([[3.10, 3.74], [2.72, 3.13], [1.9, 1.85], [1.05, .53], [.70, -.03]], .115);
    tubo([[.02, 1.16], [-.40, .52], [-.77, -.03]], .10);
    for (const z of [-1, 1]) {
      const q = [[.70, 0], [-.76, 0], [.02, 1.2], [1.48, 1.2]].map(([x, y]) => o.vert([x, y, z * .15], [0, 0, z], 0, y ? .4 : .8));
      o.tri(q[0], q[1], q[2]);
      o.tri(q[0], q[2], q[3]);
      // placa fundida con renglones en relieve, sin texto legible
      const e = [.555, .832], pl = (s, t, d) => [.02 + s + e[0] * t, e[1] * t, z * (.15 + d)];
      const lamina = (s0, s1, t0, t1, d, luz) => {
        const v = [[s0, t0], [s1, t0], [s1, t1], [s0, t1]].map(([s, t]) => o.vert(pl(s, t, d), [0, 0, z], 0, luz));
        o.tri(v[0], v[1], v[2]);
        o.tri(v[0], v[2], v[3]);
      };
      lamina(-.42, .30, .14, .74, .012, .95);
      for (let i = 0; i < 5; i++) lamina(-.34 + (i % 2) * .05, .22 - (i * 7 % 3) * .06, .64 - i * .10, .675 - i * .10, .02, 1);
    }
  }
  // Un paño de las banderas: dos caras y sus cantos
  function panoAcanalado(o, k, lado, canales) {
    const NU = 26, NV = 14, col = NV + 1, e = 1e-3, f = (u, v) => BolivarDesnudo.tela(k, lado, u, v);
    const pts = [], nor = [], n0 = o.n, M = (NU + 1) * col;
    for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
      const u = i / NU, v = j / NV, a = f(Math.min(1, u + e), v), b = f(Math.max(0, u - e), v), c = f(u, Math.min(1, v + e)), d = f(u, Math.max(0, v - e));
      const x = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], y = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
      let n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
      const l = (Math.hypot(...n) || 1) * (n[2] * lado < 0 ? -1 : 1);
      n = [n[0] / l, n[1] / l, n[2] / l];
      pts.push(f(u, v));
      nor.push(n);
    }
    const p = (i, cara) => pts[i].map((x, h) => x + nor[i][h] * .028 * cara);
    const luz = (i, cara) => {
      const u = Math.floor(i / col) / NU, v = i % col / NV;
      return (cara < 0 ? .30 : .55 + .45 * Math.min(1, u * 1.4)) * (k ? .55 + .45 * (1 - v) : 1 - .35 * Math.exp(-v * 9));
    };
    for (const cara of [1, -1]) for (let i = 0; i < M; i++) o.vert(p(i, cara), nor[i].map(x => x * cara), 1 + i % col / NV * canales, luz(i, cara));
    for (const base of [n0, n0 + M]) for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
      const a = base + i * col + j;
      o.tri(a, a + 1, a + col + 1);
      o.tri(a, a + col + 1, a + col);
    }
    const canto = (l, n) => { // sin canales: un borde tan angosto titila
      const v = l.map(i => [1, -1].map(cara => o.vert(p(i, cara), n, 0, .6)));
      for (let i = 1; i < v.length; i++) {
        o.tri(v[i - 1][0], v[i][0], v[i][1]);
        o.tri(v[i - 1][0], v[i][1], v[i - 1][1]);
      }
    };
    canto(Array.from({ length: NU + 1 }, (_, i) => i * col), [0, 1, 0]);
    canto(Array.from({ length: NU + 1 }, (_, i) => i * col + NV), [0, -1, 0]);
    canto(Array.from({ length: col }, (_, j) => NU * col + j), [-1, 0, 0]);
  }
  // Base de 10 x 5 m en granito gris, con zócalo, placa genérica y un reflector en cada esquina. y = 0 en la cara superior
  function baseBolivar(o, alto) {
    const g = 0x77787a;
    o.pintar(g, TIPO.placa, .62, 0, .10).caja(0, -alto - .05, 0, 9.84, alto - .10, 4.84).pintar(0x7f8182, TIPO.placa, .55, 0, .06).caja(0, -.15, 0, 10, .15, 5, false);
    o.pintar(0x55575a, TIPO.placa, .7).caja(0, -alto - .05, 0, 10.36, .17, 5.36);
    o.pintar(0x4a3d2c, 0, .45, .6).caja(5.0 - .06, -.86, 0, .08, .46, 1.1).pintar(0x9a8a63, 0, .5, .5);
    for (let i = 0; i < 4; i++) o.caja(5.0 - .01, -.50 - i * .09, (i * 5 % 3 - 1) * .05, .02, .035, .8 - (i * 7 % 4) * .1);
    for (const x of [-4.55, 4.55]) for (const z of [-2.05, 2.05]) {
      o.pintar(HIERRO, 0, .6, .4).caja(x, 0, z, .42, .13, .42);
      o.pintar(0xffe9c6, TIPO.luz, .5, 0, .7).caja(x, .13, z, .32, .012, .32);
    }
  }

  // ---------------------------------------------------------------- Viaducto César Gaviria Trujillo
  const EJE = { a: [2563.6, -50.5], u: [.33, -.944], pilonos: [113.4, 325], ini: -2, fin: 440 };
  const viaducto = (...a) => Ciudad.grandes.viaducto(...a); // está en grandes.js, como las demás obras de gran tamaño
  Ciudad.kitHitos = Object.assign(Ciudad.kitHitos || {}, { Obra, TIPO, GRADO, EJE, estilo, crecer, signo, rect, anillo, bloque, equipos, aLocal, zocalo, material });

  // ---------------------------------------------------------------- Edificio Invico
  const INVICO = [[2162, 728.2], [2175.2, 717.6], [2178.8, 722.2], [2185.4, 717.2], [2186.8, 719], [2191, 715.8], [2194.2, 720], [2192.8, 721], [2196.8, 726.2], [2191.2, 730.6], [2189.6, 728.6], [2182.2, 734.2], [2180, 731.6], [2176.6, 734], [2177.8, 735.6], [2171.2, 740.6]];
  function invicoAntes(o, min) {
    const P = aLocal(o, INVICO), h = 3, H = 45;
    zocalo(o, P, min, .15, 0x77756f);
    // núcleo gris oscuro que asoma en las franjas verticales entre bloques
    o.pintar(0x4f545b, TIPO.liso, .85).prisma(crecer(P, -.8), 0, H + 1.2);
    // local comercial del primer nivel
    o.pintar(0x2c3336, TIPO.cortina, .12, .5, .5, .7).muros(crecer(P, -.45), 0, 3.6);
    // dos cuerpos desfasados con antepechos blancos y ventanas corridas
    const x = P.map(p => p[0]), z = P.map(p => p[1]), x0 = Math.min(...x), x1 = Math.max(...x), z0 = Math.min(...z), z1 = Math.max(...z);
    const xm = (x0 + x1) / 2, zm = (z0 + z1) / 2;
    const cuerpos = [rect(x0 + .3, xm - 1.6, zm - 8.6, zm + 7.4), rect(xm + .6, x1 - .4, zm - 7.2, zm + 8.4)];
    cuerpos.forEach((q, n) => {
      const [a, , c] = q, X0 = a[0], X1 = c[0], Z0 = a[1], Z1 = c[1];
      for (let i = 1; i < 15; i++) {
        const y = i * h;
        for (const s of [-1, 1]) {
          const zf = s < 0 ? Z0 : Z1;
          o.pintar(0x26292c, TIPO.vivienda, .16, .4, .36, .2 + n * .3).cara([[X0, y, zf - s * .9], [X1, y, zf - s * .9], [X1, y + h, zf - s * .9], [X0, y + h, zf - s * .9]], [[X0, y], [X1, y], [X1, y + h], [X0, y + h]], [0, 0, s]);
          o.pintar(0xe6e6e2, 0, .8).caja((X0 + X1) / 2, y - .14, zf - s * .42, X1 - X0, 1.28, .95, false);
          o.pintar(0x54595d, 0, .5, .4);
          for (const k of [.27, .5, .73]) o.caja(X0 + (X1 - X0) * k, y + 1.1, zf - s * .8, .22, 1.8, .22);
        }
      }
      for (const [xf, s] of [[X0, -1], [X1, 1]]) { // culatas blancas ciegas
        o.pintar(0xdcdcd6, 0, .85).caja(xf - s * .2, .2, (Z0 + Z1) / 2, .5, H + .6, Z1 - Z0 - .3);
        o.pintar(0xc9c9c2, 0, .85).caja(xf - s * .15, .2, (Z0 + Z1) / 2 + s * 1.5, .62, H + .6, .35);
      }
      o.pintar(0xe6e6e2, 0, .8).losa(q, H - .4, H + 1, .12).tapa(q, H + .3);
    });
    o.pintar(0x9a988f, TIPO.concreto, .9).tapa(crecer(P, .6), 3.72).losa(P, 3.35, 3.8, .9);
    // remate: cuarto de máquinas con cubierta baja a cuatro aguas y mástil
    o.pintar(0xd5d4cd, 0, .85).caja(xm, H, zm, 9, 3.2, 7);
    o.pintar(0x7f7b75, TIPO.lamina, .7, .2).trama([rect(xm - 5, xm + 5, zm - 4, zm + 4).map(p => [p[0], H + 3.2, p[1]]), rect(xm - 2, xm + 2, zm - .2, zm + .2).map(p => [p[0], H + 4.8, p[1]])], true);
    o.pintar(0xb9bcbd, 0, .5, .6).tubo([xm + 1, H + 4.5, zm], [xm + 1, H + 12, zm], .09, .04, 6);
  }
  function invicoDespues(o, suelo) {
    // lote despejado con restos menores; volumen y disposición ilustrativos
    const P = aLocal(o, INVICO), y0 = o.marco.y, y = (x, z) => suelo(...o.mundo(x, z)) - y0;
    const x = P.map(p => p[0]), z = P.map(p => p[1]), x0 = Math.min(...x) - 1.5, x1 = Math.max(...x) + 1.5, z0 = Math.min(...z) - 1.5, z1 = Math.max(...z) + 1.5;
    const mont = (a, b) => {
      let h = .22;
      for (const [cx, cz, r, k] of [[-7, 2, 6, 1.5], [6, -2, 7, 1.15], [1, 5, 4, .7]]) h += k * Math.exp(-((a - cx) ** 2 + (b - cz) ** 2) / (r * r) * 1.8);
      return h + (rnd(Math.round(a * 7) + Math.round(b * 11) * 57) - .5) * .28;
    };
    const n = 42, base = o.n;
    o.pintar(0x9b9084, 0, .97);
    const F = (i, j) => { const a = x0 + (x1 - x0) * i / n, b = z0 + (z1 - z0) * j / n, w = Math.min(i, n - i, j, n - j) / 6; return [a, y(a, b) + (w >= 1 ? mont(a, b) : .1 + (mont(a, b) - .1) * w), b]; };
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const p = F(i, j), q = F(Math.min(n, i + 1), j), r = F(i, Math.min(n, j + 1));
      const nx = p[1] - q[1], nz = p[1] - r[1], l = Math.hypot(nx, .8, nz) || 1;
      o.vert(p, [nx / l, .8 / l, nz / l], p[0], p[2]);
    }
    // el lote sigue la huella real: los vecinos quedan en pie
    const L0 = P, dentro = (a, b) => { let c = false; for (let i = 0, j = L0.length - 1; i < L0.length; j = i++) { const p = L0[i], q = L0[j]; if ((p[1] > b) !== (q[1] > b) && a < (q[0] - p[0]) * (b - p[1]) / (q[1] - p[1]) + p[0]) c = !c; } return c; };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (dentro(x0 + (x1 - x0) * (i + .5) / n, z0 + (z1 - z0) * (j + .5) / n)) { const k = base + j * (n + 1) + i; o.tri(k, k + 1, k + n + 2); o.tri(k, k + n + 2, k + n + 1); }
    for (let i = 0; i < 260; i++) { // fragmentos de concreto y ladrillo
      const a = x0 + 2 + rnd(i * 3.1) * (x1 - x0 - 4), b = z0 + 2 + rnd(i * 5.7) * (z1 - z0 - 4), t = .2 + rnd(i * 7.3) ** 3 * 1.5;
      if (!dentro(a, b)) continue;
      o.pintar([0xb5b1a8, 0x9a978f, 0x9a5b48, 0xcac7bd][i % 4], 0, .95).con(a, y(a, b) + mont(a, b) - t * .15, b, rnd(i) * 180, q => {
        const e = (rnd(i * 1.7) - .5) * t * .8;
        q.viga([-t * .6, e, 0], [t * .6, -e, 0], t * (.5 + rnd(i * 9) * .4), t * .32);
      });
    }
    // cerramiento verde de obra
    const E = L0;
    E.forEach((a, i) => {
      const b = E[(i + 1) % E.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.round(L / 2.4));
      for (let j = 0; j < m; j++) {
        const q = t => { const p = [a[0] + (b[0] - a[0]) * t / m, a[1] + (b[1] - a[1]) * t / m]; return [p[0], y(...p), p[1]]; }, A = q(j), B = q(j + 1);
        o.pintar(0x3f7a62, 0, .9).cara([[A[0], A[1] + .1, A[2]], [B[0], B[1] + .1, B[2]], [B[0], B[1] + 2, B[2]], [A[0], A[1] + 2, A[2]]]);
        o.pintar(0x8a7a60, 0, .9).caja(A[0], A[1] - .3, A[2], .09, 2.5, .09);
      }
    });
  }

  // ---------------------------------------------------------------- Megacable
  // está en grandes.js

  // ---------------------------------------------------------------- Estadio
  const estadio = (...a) => Ciudad.grandes.estadio(...a);
  const obelisco = o => Ciudad.parques.obelisco(o, (x, z) => ciudad.suelo(x, z)); // js/parques.js

  // ---------------------------------------------------------------- Aeropuerto Matecaña
  const aeropuerto = (...a) => Ciudad.grandes.aeropuerto(...a);

  // ---------------------------------------------------------------- torres
  // Torre octogonal: caras largas de vidrio azul, chaflanes con pares de aletas de concreto, coronación y basamento de paneles rosados (según fotos)
  function diarioOtun(o, suelo) {
    const p = [[1686.6, 275], [1699, 276], [1705.6, 281.8], [1704.6, 293.6], [1697.8, 297.4], [1684.2, 296.2], [1678.6, 290.4], [1679.6, 280]], y0 = suelo(1692, 286);
    o.lugar(1692.1, y0, 286.3, 94.4);
    let P = aLocal(o, p);
    if (signo(P) > 0) P = P.reverse(); // así el eje z de cada cara mira hacia afuera
    const H = 85, B0 = 4.6, B1 = 12.4, C0 = H - 9.4, h = (C0 - B1) / 21, min = Math.min(...p.map(q => suelo(...q))) - y0 - 1.5;
    const rosa = estilo(0x9a745d, TIPO.panel, .78, 0, .10, .3), aleta = estilo(0xb3aca0, TIPO.concreto, .9, 0, .10), azul = estilo(0x3a5a7c, TIPO.cortina, .05, .78, .30, .12), oscuro = estilo(0x20262b, TIPO.cortina, .1, .5, .62, .3);
    const usa = t => { o.t = t; return o; };
    zocalo(o, P, min, .12, 0x7d6257);
    usa(oscuro).muros(crecer(P, -2.2), 0, B0);
    usa(azul).muros(crecer(P, -.55), B1 - .3, H - 1, 3 / h);
    usa(rosa).tapa(crecer(P, .1), B0 - .02, false);
    P.forEach((a, i) => {
      const b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), g = Math.atan2(b[1] - a[1], b[0] - a[0]) / GRADO, largo = L > 9.5;
      o.con(a[0], 0, a[1], g, q => {
        // basamento: paneles con ventanas cuadradas hundidas
        const nv = Math.max(2, Math.round(L / 2.5)), vanos = [];
        for (let k = 0; k < nv; k++) vanos.push({ x: L * (k + .5) / nv, y: 4.7, w: 1.45, h: 1.55, d: .38, fondo: oscuro }); // una sola hilera, como en la foto
        usa(rosa).con(0, B0, .10, 0, m => m.muro(L, B1 - B0, vanos));
        o.caja(L / 2, B0 - .35, -.1, L + .1, .5, .7, false).caja(L / 2, B1 - .15, .06, L + .14, .45, .55, false);
        // columnas del primer piso, que queda retirado
        for (const x of [.55, L - .55]) usa(aleta).caja(x, 0, -.45, .9, B0, .9);
        if (largo) {
          usa(rosa);
          for (const x of [.22, L - .22]) o.caja(x, B1, -.2, .44, H - B1, .7); // el vidrio llega casi hasta la esquina
          // ventanas proyectantes abiertas, repartidas al azar
          for (let f = 0; f < 21; f++) for (let k = 0; k < 6; k++) {
            if ((f * 7 + k * 11 + i * 5) % 9 > 1) continue;
            const x = 1.7 + (L - 3.4) * (k + .5) / 6, y = B1 + (f + .32) * h;
            o.pintar(0x1c2f45, 0, .12, .6).cara([[x - .55, y + .8, -.5], [x + .55, y + .8, -.5], [x + .55, y + .06, -.18], [x - .55, y + .06, -.18]], 0, [0, .4, 1]);
            o.pintar(0x10151a, 0, .9).cara([[x - .55, y + .8, -.51], [x - .55, y + .06, -.18], [x - .55, y, -.51]], 0, [-1, 0, 0]);
          }
        } else {
          // chaflán: dos aletas de concreto que pasan de largo y, entre ellas, un paño rosado
          usa(rosa).caja(L / 2, B1, -.42, 2.5, H - B1 + .6, .7).caja(.45, B1, -.16, .9, H - B1, .8).caja(L - .45, B1, -.16, .9, H - B1, .8);
          for (const e of [-1, 1]) usa(aleta).caja(L / 2 + e * 1.35, .1, .12, .62, H + 3.2, 1.35);
          usa(aleta).caja(L / 2, H + 2.1, .02, 3.32, 1.3, 1.15, false);
          o.pintar(0x7f5a4d, 0, .8).caja(L / 2, B1, -.06, .14, H - B1, .06);
        }
        // coronación: hilera de ventanas cuadradas, faja de vidrio y remate macizo
        const nc = Math.max(3, Math.round(L / 1.75));
        usa(rosa).con(0, C0, .06, 0, m => m.muro(L, 3.2, Array.from({ length: nc }, (_, k) => ({ x: L * (k + .5) / nc, y: .9, w: 1.05, h: 1.25, d: .5, fondo: oscuro }))));
        usa(rosa).caja(L / 2, H - 2.1, -.05, L + .1, 2.3, .8, false).caja(L / 2, H + .2, .02, L + .3, .35, 1.1, false);
      });
    });
    o.pintar(0x8d8a83, TIPO.concreto, .9).tapa(P, H + .1);
    usa(rosa).prisma(crecer(P, -5), H, H + 3.4);
    o.pintar(0x9da1a3, TIPO.laminaFina, .6, .3, 0, .2).caja(-2, H + 3.4, 1.5, 3.4, 1.5, 2.6);
    o.pintar(0xc4c7c8, 0, .5, .5).tubo([1, H + 3, 1], [1, H + 12, 1], .12, .05, 6).tubo([-3, H + 3, -1], [-3, H + 8, -1], .08, .04, 6);
    o.pintar(0xd6281e, TIPO.luz, .5, 0, .9).caja(1, H + 12, 1, .35, .35, .35);
    // primer piso comercial sin avisos: puerta con marquesina, jardineras y parasoles
    P.forEach((a, i) => {
      const b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), g = Math.atan2(b[1] - a[1], b[0] - a[0]) / GRADO;
      if (L < 9.5) return;
      o.con(a[0], 0, a[1], g, () => {
        o.pintar(0x2a2d30, 0, .5, .4).caja(L / 2, 2.75, -1.5, 3.4, .16, 1.9, false).caja(L / 2, .1, -2.12, .08, 2.6, .08);
        for (const e of [-1, 1]) {
          o.pintar(0x2a2d30, 0, .5, .4).caja(L / 2 + e * 1.1, .1, -2.12, .1, 2.6, .1);
          o.pintar(0x7f5a4d, TIPO.placa, .85).caja(L / 2 + e * 3.1, .1, -.75, 2.1, .5, .55);
          o.pintar(0x3f5a2a, TIPO.laminaFina, .8, 0, 0, .9).torno(L / 2 + e * 3.1, .52, -.75, [[.24, 0], [.36, .2], [.26, .45], [0, .55]], 8).torno(L / 2 + e * 2.5, .52, -.75, [[.2, 0], [.3, .18], [.2, .36], [0, .44]], 7).torno(L / 2 + e * 3.7, .52, -.75, [[.2, 0], [.32, .2], [.2, .42], [0, .5]], 7);
        }
      });
    });
  }
  const okoTower = (...a) => Ciudad.grandes.okoTower(...a);
  const torrePlaza = (...a) => Ciudad.grandes.torrePlaza(...a);
  const monaco = (...a) => Ciudad.grandes.monaco(...a);
  // ---------------------------------------------------------------- edificios que miran a la Plaza de Bolívar, según fotos (alturas y espaldas aproximadas)
  // Recorre las caras de una huella: x de 0 a L sobre la cara, z hacia afuera. fn(L, i)
  function porCaras(o, P, fn) {
    P.forEach((a, i) => {
      const b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      o.con(a[0], 0, a[1], Math.atan2(b[1] - a[1], b[0] - a[0]) / GRADO, () => fn(L, i));
    });
  }
  // huella en el mundo -> marco local con las caras ordenadas para que z mire hacia afuera; la cara 0 es la que da a la plaza
  function sitio(o, suelo, p, frente) {
    const cx = p.reduce((t, q) => t + q[0], 0) / p.length, cz = p.reduce((t, q) => t + q[1], 0) / p.length, y = Math.max(...frente.map(i => suelo(...p[i]))) + .42;
    o.lugar(cx, y, cz, 90);
    let P = aLocal(o, p), k = frente[0];
    if (signo(P) > 0) { P = P.reverse(); k = P.length - 1 - frente[1]; }
    P = P.slice(k).concat(P.slice(0, k));
    zocalo(o, P, Math.min(...p.map(q => suelo(...q))) - y - 1.5, .02);
    return P;
  }
  // culatas y espaldas sin fachada, a ras del lote
  function costados(o, P, y0, y1, con) {
    porCaras(o, P, (L, i) => { if (!con.includes(i)) o.cara([[0, y0, 0], [L, y0, 0], [L, y1, 0], [0, y1, 0]], 0, [0, 0, 1]); });
  }
  // ventana con marco: el vidrio coincide con la retícula del acabado, para que cada hoja tenga su propio cuarto
  function ventana(o, x0, x1, y0, y1, z, hojas, marco, semilla, luz = .34) {
    const w = x1 - x0, h = y1 - y0, k = Math.round((x0 + semilla * 50) * 1.7), piso = Math.round(y0 / 3);
    o.pintar(0x39464d, TIPO.ventana, .12, .5, luz, .4).cara([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [[k * 1.2, piso * 3 + .35], [(k + hojas) * 1.2, piso * 3 + .35], [(k + hojas) * 1.2, piso * 3 + 2.7], [k * 1.2, piso * 3 + 2.7]], [0, 0, 1]);
    o.t = marco;
    for (let i = 0; i <= hojas; i++) o.caja(x0 + w * i / hojas, y0, z + .03, i % hojas ? .05 : .08, h, .07);
    for (const y of [y0, y1 - .06]) o.caja((x0 + x1) / 2, y, z + .03, w, .07, .08, false);
    if (h > 1.7) o.caja((x0 + x1) / 2, y0 + h * .68, z + .03, w, .05, .06, false);
  }
  // primer piso de comercio, sin avisos: vitrinas, cortinas metálicas, entradas hundidas y toldos lisos
  function comercio(o, L, h, n, semilla, muro, col) {
    const a = L / n, azar = k => { const v = Math.sin(semilla * 91.7 + k * 47.3) * 43758.5; return v - Math.floor(v); };
    const marco = estilo(0x4b4e50, 0, .45, .5);
    for (let i = 0; i < n; i++) {
      const x0 = i * a + .22, x1 = (i + 1) * a - .22, xm = (x0 + x1) / 2, q = azar(i), z = -.55;
      o.t = muro;
      o.caja(xm, h - .75, -.35, a - .4, .75, .7, false);
      if (q < .34) { // cortina metálica cerrada
        o.pintar([0x8b9093, 0x74797c, 0x9aa09e][Math.floor(azar(i + 9) * 3)], TIPO.corrugado, .55, .35).cara([[x0, .02, z + .25], [x1, .02, z + .25], [x1, h - .75, z + .25], [x0, h - .75, z + .25]], [[0, 0], [0, 1], [h - .75, 1], [h - .75, 0]], [0, 0, 1]); // u a lo alto: las tablillas quedan horizontales
        o.pintar(0x55595b, 0, .5, .4).caja(xm, .02, z + .28, x1 - x0, .12, .06).caja(xm, h - 1.02, z + .34, x1 - x0, .28, .26, false);
      } else {
        const puerta = q > .72; // vitrina con puerta, o entrada al edificio
        ventana(o, x0, x1, puerta ? .02 : .48, h - .78, z, Math.max(2, Math.round((x1 - x0) / 1.2)), marco, semilla + i, .8);
        o.t = muro;
        if (!puerta) o.caja(xm, 0, z + .1, x1 - x0, .48, .3);
        else o.pintar(0xc9ccce, 0, .3, .7).caja(xm + .12, .95, z + .10, .03, .45, .05, false);
        o.pintar(0x8d8a83, TIPO.placa, .85).caja(xm, 0, z + .45, x1 - x0, .05, .9);
      }
      if (azar(i + 21) > .55) { // toldo liso
        const c = col[Math.floor(azar(i + 33) * col.length)];
        o.pintar(c, TIPO.liso, .9).cara([[x0, h - .35, .02], [x1, h - .35, .02], [x1, h - .95, 1.05], [x0, h - .95, 1.05]], 0, [0, 1, .5]);
        o.cara([[x0, h - .95, 1.05], [x1, h - .95, 1.05], [x1, h - 1.17, 1.06], [x0, h - 1.17, 1.06]], 0, [0, 0, 1]);
      }
      if (azar(i + 5) > .5) o.pintar(0xfff0d8, TIPO.luz, .5, 0, .45).caja(xm, h - .80, -.2, .9, .05, .12, false);
    }
    o.t = muro;
    for (let i = 0; i <= n; i++) o.caja(clamp(i * a, .22, L - .22), 0, -.33, .44, h, .72);
  }
  const TOLDOS = [0x6c3632, 0x3a5547, 0x424f60, 0x958a72];

  function manzanasPlaza(o, suelo) {
    const usa = t => { o.t = t; return o; };
    // edificio blanco de ventanales anchos
    {
      const P = sitio(o, suelo, [[1753.4, 86.8], [1754.4, 76.4], [1776.4, 78.4], [1775.4, 89]], [0, 1]), H = 23.2, bl = estilo(0xc9ccca, TIPO.liso, .8, 0, 0, .3), marco = estilo(0x9da2a4, 0, .4, .6);
      usa(estilo(0xb5b6b1, TIPO.concreto, .92)).muros(crecer(P, -.62), 0, H).tapa(P, H);
      costados(o, P, 3.9, H, [0]);
      porCaras(o, P, (L, i) => {
        if (i) return;
        comercio(o, L, 3.9, 3, 1.3, bl, TOLDOS);
        for (let f = 0; f < 6; f++) {
          const y = 3.9 + f * 3.2;
          usa(bl).caja(L / 2, y, .08, L, 1.02, .5, false).caja(L / 2, y + 2.9, .08, L, .3, .5, false);
          for (const x of [.3, L / 2, L - .3]) usa(bl).caja(x, y + 1, .08, x === L / 2 ? .42 : .6, 1.95, .5);
          for (const [a, b] of [[.6, L / 2 - .21], [L / 2 + .21, L - .6]]) ventana(o, a, b, y + 1.02, y + 2.9, -.05, 4, marco, 3 + f + a, .3);
          o.pintar(0x8f9492, 0, .8).caja(L / 2, y + .98, .345, L, .035, .03, false);
        }
        // remate en curva hacia el patio de atrás
        usa(bl).trama([0, 1, 2, 3, 4, 5].map(k => { const c = k / 5 * Math.PI / 2, z = .3 - Math.sin(c) * 5.5, y = H + .2 + (1 - Math.cos(c)) * 1.9; return [[0, H - .2, z], [L, H - .2, z], [L, y, z], [0, y, z]]; }), true);
      });
      equipos(o, 4, 0, H, [[0, 0, 3, 2.2, 3.2], [4.5, 1.5, 1.2, 1.1, 1.2]]);
    }
    // edificio gris de antepechos corridos y ventanas en faja
    {
      const P = sitio(o, suelo, [[1752.4, 97.2], [1753.4, 87.2], [1775, 89.4], [1774, 99.2]], [0, 1]), H = 31.2, gr = estilo(0xa5a7a3, TIPO.concreto, .88, 0, 0, .4), marco = estilo(0x6d7072, 0, .5, .4);
      usa(estilo(0x9b9c97, TIPO.concreto, .92)).muros(crecer(P, -.62), 0, H).tapa(P, H);
      costados(o, P, 0, H + 1.4, [0]);
      porCaras(o, P, (L, i) => {
        if (i) return;
        comercio(o, L, 3.9, 3, 4.1, gr, TOLDOS);
        for (let f = 0; f < 9; f++) {
          const y = 3.9 + f * 3.03;
          usa(gr).caja(L / 2, y, .42, L, 1.28, .22, false).caja(L / 2, y - .02, .1, L, .16, .7, false);
          ventana(o, .35, L - .35, y + 1.05, y + 2.86, -.18, 8, marco, 11 + f, .34);
        }
        for (const x of [.17, L - .17]) usa(gr).caja(x, 3.9, .12, .34, H - 3.9 + 1.4, .82);
        usa(gr).caja(L / 2, H, .42, L, 1.5, .22, false).caja(L / 2, H + 1.4, .2, L, .12, .7, false);
      });
      usa(gr).caja(5, H, 0, 4.4, 3.2, 4);
    }
    // edificio crema de pilastras y ventanas de hojas menudas
    {
      const P = sitio(o, suelo, [[1779.6, 125], [1749.8, 122], [1752.4, 97.6], [1782, 100.4]], [1, 2]), H = 21.4, B = 5.2, cr = estilo(0xb0a380, TIPO.liso, .9, 0, 0, .6), pil = estilo(0xa09372, TIPO.concreto, .92, 0, 0, .2), marco = estilo(0x6f6a5c, 0, .6, .3);
      usa(estilo(0xa39c88, TIPO.concreto, .92)).muros(crecer(P, -.62), 0, H).tapa(P, H);
      costados(o, P, 0, H, [0, 3]);
      porCaras(o, P, (L, i) => {
        if (i !== 0 && i !== 3) return;
        const n = Math.round(L / 3.05), a = L / n, h = (H - B) / 4;
        comercio(o, L, 3.7, Math.round(L / 4.1), 7.7 + i, estilo(0x6b6557, TIPO.concreto, .9), TOLDOS);
        usa(cr).caja(L / 2, 3.7, .1, L, .5, 1.1, false);
        for (let k = 0; k < n; k++) ventana(o, k * a + .2, (k + 1) * a - .2, 4.2, B + .1, -.2, 3, marco, 40 + k, .3);
        for (let f = 0; f < 4; f++) {
          const y = B + f * h;
          usa(cr).caja(L / 2, y, .10, L, 1.18, .34, false).caja(L / 2, y + 1.16, .16, L, .09, .52, false).caja(L / 2, y + h - .3, .08, L, .3, .3, false);
          for (let k = 0; k < n; k++) {
            const x0 = k * a + .18, x1 = (k + 1) * a - .18;
            ventana(o, x0, x1, y + 1.24, y + h - .28, -.08, 4, marco, 50 + k * 3 + f * 17, .3);
            if ((k * 5 + f * 7) % 6 === 0) { // una hoja abierta
              const xa = x0 + (x1 - x0) * .25;
              o.t = marco;
              o.con(xa, y + 1.26, 0, -58, q => q.caja(.3, 0, 0, .58, h - 1.6, .04, false));
            }
            if ((k * 3 + f * 11) % 13 === 5) o.pintar(0xc4c7c5, 0, .6, .2).caja((x0 + x1) / 2, y + .35, .48, .78, .55, .34, false).pintar(0x3a3d3f, 0, .7).torno((x0 + x1) / 2 - .1, y + .62, .655, [[.2, 0], [.2, .01]], 8); // aire acondicionado
          }
        }
        for (let k = 0; k <= n; k++) usa(pil).caja(clamp(k * a, .16, L - .16), 3.9, .2, .32, H - 3.9 + .75, .62);
        usa(cr).caja(L / 2, H - .05, .1, L, .35, .5, false);
      });
      o.pintar(0x8d877a, TIPO.placa, .95).caja(3, H, 0, 5, 2.4, 6);
    }
    // hotel de piedra y ventanas en damero, con terraza cubierta
    {
      const P = sitio(o, suelo, [[1717, 21.2], [1721, -5], [1749.6, -.6], [1745.6, 25.6]], [3, 0]), B = 7.4, h = 3.15, H = B + 7 * h, bl = estilo(0xd0cfca, TIPO.liso, .85, 0, 0, .3), marco = estilo(0x2f3335, 0, .5, .4);
      usa(estilo(0xb9b6ad, TIPO.liso, .9, 0, 0, .7)).muros(crecer(P, -.62), 0, H).tapa(P, H);
      costados(o, P, 0, H + 1, [0, 1, 3]);
      porCaras(o, P, (L, i) => {
        if (i === 2) return;
        comercio(o, L, 3.9, Math.round(L / 4.6), 12.9 + i, estilo(0x3b3431, TIPO.liso, .8), [0x7c2230]);
        usa(estilo(0x2f2a28, TIPO.liso, .8)).caja(L / 2, 6.4, -.1, L, 1, .8, false);
        const nv = Math.round(L / 3.4);
        for (let k = 0; k < nv; k++) ventana(o, L * k / nv + .2, L * (k + 1) / nv - .2, 4.3, 6.4, -.25, 3, marco, 70 + k, .6);
        o.pintar(0x84202f, TIPO.liso, .7).caja(L / 2, 3.95, .35, L + .3, .32, 1.1, false).caja(L / 2, 7.05, .25, L + .3, .30, .9, false); // fajas rojas lisas
        const n = Math.round(L / 1.55), a = L / n;
        for (let f = 0; f < 7; f++) for (let k = 0; k < n; k++) {
          const y = B + f * h, x0 = k * a, vano = ((k + f * 2) >> 1) % 2 === 0;
          if (vano) {
            ventana(o, x0 + .08, x0 + a - .08, y + .55, y + 2.55, -.05, 1, marco, 90 + k + f * 31, .36);
            usa(bl).caja(x0 + a / 2, y, .08, a, .55, .3, false).caja(x0 + a / 2, y + 2.55, .08, a, .6, .3, false);
          } else o.pintar([0xb3a68a, 0xbfb59c, 0xa89b80][(k * 7 + f * 3) % 3], TIPO.placa, .8, 0, 0, .2 + (k % 5) * .1).caja(x0 + a / 2, y + .12, .12, a - .04, h - .16, .34, false);
        }
        usa(bl).caja(L / 2, H - .1, .16, L + .5, .55, .9, false).caja(.5, B, .25, 1, H - B + 4.1, .9).caja(.28, 0, .1, .56, B, .8);
        // baranda de vidrio y cubierta de la terraza
        o.pintar(0xa9bcc0, 0, .08, .35).caja(L / 2 + .4, H + .45, .35, L - 1.2, 1.05, .04);
        o.pintar(0x4a332c, 0, .8).caja(L / 2 + .2, H + 3.7, -1.2, L - .4, .3, 4.6, false).caja(L / 2 + .2, H + 3.45, 1, L - .4, .3, .25, false);
        for (let k = 1; k < 7; k++) o.caja(L * k / 6 - .3, H, -.2, .16, 3.7, .16);
        ventana(o, 1.2, L - .4, H + .1, H + 3.6, -3.2, Math.round(L / 1.6), marco, 130 + i, .7);
      });
      usa(bl).caja(0, H, 0, 16, 3.6, 12);
    }
    // torre de vidrio con borde blanco y ventanas proyectantes, sobre un basamento de arcos
    {
      const P = sitio(o, suelo, [[1717, 21.2], [1702, 19.2], [1705.2, -3], [1720.4, -.8]], [0, 1]), B = 8.6, H = 58, bl = estilo(0xd6d6d2, TIPO.liso, .82, 0, 0, .3), vid = estilo(0x3d5254, TIPO.cortina, .06, .7, .20, .75), oscuro = estilo(0x23292c, TIPO.cortina, .1, .5, .6, .4);
      usa(vid).muros(crecer(P, -.2), B, H, 3 / 3.3).tapa(P, H);
      porCaras(o, P, (L, i) => {
        const n = Math.max(2, Math.round(L / 4.6)), a = L / n;
        usa(bl).muro(L, B, Array.from({ length: n }, (_, k) => ({ x: a * (k + .5), y: .02, w: a - 1.3, h: 6.6, arco: 1, d: .9, fondo: oscuro, aro: estilo(0xb9b8b2, TIPO.liso, .85), anchoAro: .22 })));
        o.caja(L / 2, B - .3, .15, L + .3, .5, .9, false).caja(L / 2, .02, .06, L, .6, .14);
        usa(bl).caja(i === 1 || i === 3 ? .5 : L - .9, B, .05, i === 1 || i === 3 ? 1 : 1.8, H - B + 1.6, .8).caja(L / 2, H - .2, .05, L, 1.8, .7, false);
        // hojas abiertas que reflejan el cielo
        for (let f = 0; f < 14; f++) for (let k = 0; k < 5; k++) if ((f * 5 + k * 7 + i * 3) % 6 === 0) {
          const x = 1.2 + (L - 3.6) * (k + .5) / 5, y = B + (f + .30) * 3.5;
          o.pintar(0xb9c7cc, 0, .08, .6).cara([[x - .55, y + 1.1, -.14], [x + .55, y + 1.1, -.14], [x + .55, y, .28], [x - .55, y, .28]], 0, [0, .3, 1]);
          o.pintar(0x14181a, 0, .9).cara([[x - .55, y + 1.1, -.16], [x - .55, y, .28], [x - .55, y, -.16]], 0, [-1, 0, 0]);
        }
      });
      usa(bl).caja(0, H, 0, 8, 3.4, 8);
      o.pintar(0xc4c7c8, 0, .5, .5).tubo([2, H + 3.4, 1], [2, H + 11, 1], .1, .05, 6);
    }
  }

  // ---------------------------------------------------------------- terminal, iglesias y centros comerciales
  const terminal = (...a) => Ciudad.grandes.terminal(...a);
  const centroVictoria = (...a) => Ciudad.grandes.centroVictoria(...a);
  const parqueArboleda = (...a) => Ciudad.grandes.parqueArboleda(...a);
  const unicentro = (...a) => Ciudad.grandes.unicentro(...a);

  // ---------------------------------------------------------------- parque El Lago y monumentos menores
  // sus modelos están en js/parques.js
  const [parqueLago, fundadores, prometeo, viajero, rebeca, palindromo] = ['lago', 'fundadores', 'prometeo', 'viajero', 'rebeca', 'palindromo'].map(n => (o, suelo) => Ciudad.parques[n](o, suelo));

  // obras de restauración: andamio y cerramiento. Ubicación ilustrativa.
  // Andamio tubular de marcos: parales con placa de apoyo, largueros, barandas, rodapié, diagonales, tablones y malla de protección por tramos
  function andamio(o, x0, x1, z, s, h, pie) {
    const n = Math.round((x1 - x0) / 2.4), L = (x1 - x0) / n, AN = 1.05, tubo = () => o.pintar(0x8f9294, 0, .42, .65), Z = d => z + s * AN * d;
    for (let i = 0; i <= n; i++) {
      const x = x0 + i * L;
      for (const d of [0, 1]) {
        const y = pie(x, Z(d));
        tubo().tubo([x, y, Z(d)], [x, h + 1.15, Z(d)], .032, .032, 6);
        o.pintar(0x8a6a45, 0, .95).caja(x, y - .1, Z(d), .34, .15, .30);
      }
      tubo();
      for (let y = 2; y <= h; y += 2) o.tubo([x, y - .08, Z(-.05)], [x, y - .08, Z(1.1)], .028, .028, 5).tubo([x, y - 1.05, Z(0)], [x, y - .1, Z(.5)], .02, .02, 4);
    }
    for (let y = 2; y <= h; y += 2) {
      const largo = n * L, xm = (x0 + x1) / 2;
      tubo();
      for (const d of [0, 1]) o.tubo([x0 - .15, y - .02, Z(d)], [x1 + .15, y - .02, Z(d)], .028, .028, 5);
      for (const e of [.5, 1.0]) o.tubo([x0 - .1, y + e, Z(1)], [x1 + .1, y + e, Z(1)], .024, .024, 5);
      for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { // tablones, alguno corrido
        const azar = ((i * 7 + k * 5 + y * 3) % 11) / 11;
        o.pintar([0xa88758, 0x94764c, 0xb39364][(i + k + y) % 3], 0, .92).caja(x0 + (i + .5) * L + (azar - .5) * .3, y + .01, Z(.18 + k * .30), L + .18, .045, .27, false);
      }
      o.pintar(0xa07f4f, 0, .92).caja(xm, y + .05, Z(1.02), largo, .15, .03, false);
      for (let i = (y >> 1) % 2; i < n; i += 2) tubo().tubo([x0 + i * L, y - 2 + (y > 2 ? 0 : .3), Z(1.04)], [x0 + (i + 1) * L, y - .1, Z(1.04)], .02, .02, 4);
      const e = (y * 3) % n; // escalera de mano entre plataformas
      o.pintar(0xc0a13a, 0, .6, .3);
      for (const q of [0, .36]) o.viga([x0 + (e + .25) * L, y - 2 + .05, Z(.30) + q * s], [x0 + (e + .62) * L, y + .7, Z(.30) + q * s], .05, .05);
      for (let k = 1; k < 9; k++) o.caja(x0 + (e + .25 + .37 * k / 9) * L, y - 1.95 + 2.65 * k / 9, Z(.30) + .18 * s, .03, .03, .36, false);
    }
    // malla verde, amarrada a los parales y con pliegues; faltan paños para dejar ver la obra
    for (let i = 0; i < n; i += 2) for (let k = 0; k < 3; k++) {
      const y0 = 2 + k * h / 3.1, y1 = Math.min(h + .9, y0 + h / 3.1);
      if ((i * 5 + k * 7) % 9 < 3) continue;
      o.pintar([0x3a6350, 0x426d58, 0x33594a][(i + k) % 3], TIPO.liso, .95).manto((u, v) => {
        const x = x0 + (i + u * 2) * L, c = Math.abs(Math.sin(u * Math.PI * 2)), y = y1 + (y0 - y1) * v;
        return [Math.min(x, x1), y - .10 * c * (1 - v), Z(1.06) + s * (.10 * c * Math.sin(v * 5 + i) + .035 * Math.sin(u * 23 + v * 6 + k))];
      }, 12, 6);
    }
  }
  function obrasCatedral(o, suelo, y0) {
    const pie = (x, z) => suelo(...o.mundo(x, z)) - y0 + .32;
    for (const s of [-1, 1]) andamio(o, -52, -9, s * 15.15, s, 12, pie);
    // cubierta provisional en un tramo del techo, con listones que la sujetan
    o.pintar(0xa9afae, TIPO.corrugado, .6, .2);
    for (const s of [-1, 1]) {
      o.pintar(0xa9afae, TIPO.corrugado, .6, .2).cara([[-46, 18.45, s * 7.1], [-22, 18.45, s * 7.1], [-22, 21.95, 0], [-46, 21.95, 0]], [[0, 0], [24, 0], [24, 8], [0, 8]], [0, 1, s * .4]);
      o.pintar(0x8a6a45, 0, .95);
      for (const t of [.15, .5, .85]) o.viga([-46, 18.5 + 3.5 * t, s * 7.1 * (1 - t)], [-22, 18.5 + 3.5 * t, s * 7.1 * (1 - t)], .09, .06);
    }
    // cerramiento de obra frente al atrio: lámina verde sobre parales, con la puerta abierta frente al portal
    for (let i = 0; i <= 13; i++) {
      const z = -15 + i * 2.5, y = suelo(...o.mundo(5.6, z)) - y0 + .3, puerta = i === 6;
      o.pintar(0x7f6a4c, 0, .9).caja(5.56, y - .2, z - 1.25, .09, 2.45, .09);
      if (i === 13) break;
      o.pintar(puerta ? 0x4b7463 : 0x3a5f51, TIPO.corrugado, .8, .1);
      if (puerta) o.caja(5.47, y + .06, z - 2.42, .05, 2.0, 2.30); // la hoja queda plegada contra la lámina: atravesada, atajaba a quien salía del atrio
      else o.caja(5.6, y, z, .05, 2.1, 2.42).pintar(0x7f6a4c, 0, .9).caja(5.55, y + 1.85, z, .05, .08, 2.5, false);
    }
  }

  const F_OSM = { nombre: 'OpenStreetMap', url: 'https://www.openstreetmap.org/copyright' };
  const F_FOTOS = { nombre: 'Wikimedia Commons, fotos de referencia', url: 'https://commons.wikimedia.org/wiki/Category:Pereira' };
  const F_ARTE = { nombre: 'Arte Público Pereira, inventario municipal, 2021', url: 'https://aeromate.gov.co/wp-content/uploads/2022/05/Arte-Publico-Pereira-PDF-2021.pdf' };
  // fuentes de las medidas y fechas del texto, cuando la fuente principal es la nota del sismo
  const FUENTE_TEXTO = {
    'Catedral de Nuestra Señora de la Pobreza': [{ nombre: 'Tesis sobre la catedral, Universidad Nacional de Colombia, 2025', url: 'https://bffrepositorio.unal.edu.co/server/api/core/bitstreams/cbb52ac8-66d6-4c94-b0fa-ce987e909ea9/content' }],
    'Bolívar Desnudo': [F_ARTE],
    'Viaducto César Gaviria Trujillo': [{ nombre: 'Wikipedia, César Gaviria Trujillo Viaduct', url: 'https://en.wikipedia.org/wiki/C%C3%A9sar_Gaviria_Trujillo_Viaduct' }],
    ...Object.fromEntries(['Alcaldía de Pereira', 'Gobernación de Risaralda', 'Centro Cultural Lucy Tejada', 'Iglesia de Nuestra Señora de la Valvanera', 'Megabús'].map(n => [n, [F_FOTOS]])),
    'Megacable': [{ nombre: 'POMA', url: 'https://poma.net/en/work/megacable-pereira' }, { nombre: 'Wikipedia, Megacable (Pereira)', url: 'https://es.wikipedia.org/wiki/Megacable_(Pereira)' }],
    'Estadio Hernán Ramírez Villegas': [{ nombre: 'Wikipedia, Estadio Hernán Ramírez Villegas', url: 'https://en.wikipedia.org/wiki/Estadio_Hern%C3%A1n_Ram%C3%ADrez_Villegas' }],
    'Aeropuerto Internacional Matecaña': [{ nombre: 'El Tiempo, nueva terminal del aeropuerto', url: 'https://www.eltiempo.com/colombia/otras-ciudades/el-aeropuerto-matecana-de-pereira-estrena-obras-536124' }]
  };
  // nombres largos que se abrevian en las etiquetas del mapa
  const CORTOS = { 'Iglesia de Nuestra Señora de la Valvanera': 'Iglesia La Valvanera', 'Antigua Estación del Ferrocarril': 'Antigua Estación', 'Obelisco del Parque Olaya Herrera': 'Obelisco' };
  // nombre, x, z, altura de la etiqueta sobre el suelo, texto, estado tras el sismo, fuente, vista, aproximado
  const FICHAS = [
    ['Catedral de Nuestra Señora de la Pobreza', 1614, 36, 50, 'Fachada de ladrillo y torre central con relojes, reconstruida entre 1906 y 1917. La linterna llega a 46 m.', 'Sigue en pie, con daños severos y obras de restauración. El andamio del modelo es ilustrativo.', { nombre: 'ACI Prensa / EWTN, 18 dic 2026', url: 'https://www.ewtnnews.com/es/mundo/america/restauracion-catedrales-basilicas-terremoto-colombia' }, [1640, 40, 112, 88, 12], false],
    ['Plaza de Bolívar', 1703, 75, 10, 'Centro cívico de Pereira, con piso de ladrillo, bandas grises, mangos y palmas. Las gradas, los faroles, las bancas y el sitio de cada árbol son aproximados, según fotos.', 'No se encontró la fecha exacta de reapertura.', { nombre: 'La Patria, 22 dic 2026', url: 'https://www.lapatria.com/eje-cafetero/hasta-aqui-pudimos-solos-damnificados-del-terremoto-en-pereira-instalaron-un-sos-en-la' }, [1705, 78, 100, 110, 38], false],
    ['Bolívar Desnudo', 1719.6, 81.1, 14, 'Bronce de Rodrigo Arenas Betancourt, de unos 9 m de alto. Se modeló a partir de fotos: las formas, la base y la orientación son aproximadas.', 'Sigue en su lugar. No se encontró una evaluación técnica de la obra.', { nombre: 'EFE en Infobae, 11 ago 2026', url: 'https://www.infobae.com/america/agencias/2026/08/11/pereira-vive-entre-la-busqueda-de-desaparecidos-y-la-zozobra-un-dia-despues-del-terremoto/' }, [1719.6, 81, 27, 300, 7], false],
    ['Viaducto César Gaviria Trujillo', 2636, -257, 62, 'Puente atirantado de 1997 entre Pereira y Dosquebradas. Tramo central de 211 m y 72 tirantes. La posición de los pilonos y los detalles de barandas, amortiguadores y juntas son aproximados.', 'No se encontró un reporte oficial sobre su estado después del sismo.', { nombre: 'Wikipedia, César Gaviria Trujillo Viaduct', url: 'https://en.wikipedia.org/wiki/C%C3%A9sar_Gaviria_Trujillo_Viaduct' }, [2636, -257, 260, 250, 4], false],
    ['Megacable', 2628, 1664, 22, 'Cable aéreo de 3,4 km y cuatro estaciones, en servicio desde 2021. La altura de cada pilona, el interior de las estaciones y sus plazoletas son aproximados.', 'Volvió a operar el 24 de agosto. Megabús descartó daño estructural.', { nombre: 'Alcaldía de Pereira, 13 oct 2026', url: 'https://www.pereira.gov.co/publicaciones/11392/megabus-presento-balance-de-gestion-y-avances-en-la-recuperacion-de-los-sistemas-de-transporte-tras-el-sismo-del-10-de-agosto/' }, [2628, 1664, 130, 320, 18], false],
    ['Edificio Invico', 2181, 726, 54, 'Torre de 15 pisos en la avenida Circunvalar, inaugurada en 1973.', 'Las columnas del piso 12 fallaron. Fue implosionado el 29 de noviembre. El lote se muestra de forma ilustrativa.', { nombre: 'El Tiempo, 29 nov 2026', url: 'https://www.eltiempo.com/colombia/otras-ciudades/invico-el-edificio-que-marco-la-historia-de-pereira-y-que-tuvo-que-ser-demolido-tras-el-terremoto-por-que-no-pudo-salvarse-3605359' }, [2181, 727, 105, 250, 42], false],
    ['Alcaldía de Pereira', 1786, 57, 38, 'Palacio Municipal, en la carrera 7 con calle 19. Los balcones corridos y las columnas de la entrada siguen fotografías; alturas y pisos son estimados.', 'Quedó en pie, pero fue evacuado. En noviembre seguía desocupado.', { nombre: 'Minuto60, 17 nov 2026', url: 'https://www.minuto60.com/colombia/pereira-denuncian-posibles-pliegos-amarrados-contrato-millonario/19071' }, [1778, 57, 98, 282, 18], true],
    ['Gobernación de Risaralda', 1728, 672, 25, 'Palacio Departamental, de concreto a la vista, con una gran cornisa de aletas y una explanada en gradas. Alturas estimadas en fotografías.', 'Desocupado por daños graves. Un primer estudio apunta a demoler el bloque de seis pisos.', { nombre: 'Alerta (RCN), 24 nov 2026', url: 'https://www.alerta.com.co/actualidad-nacional/edificio-gobernacion-risaralda-debera-ser-demolido-terremoto-255414' }, [1722, 652, 92, 250, 18], true],
    ['Palacio de Justicia', -318, -162, 25, 'Bloque de ladrillo y bandas de concreto entre las carreras 7 y 8. La portada se ubicó sobre la calle 41 por su dirección; alturas y costados son estimados.', 'Uso restringido. Cayó parte del enchape de ladrillo. En la portada, el modelo sigue las fotografías; en lo demás es ilustrativo.', { nombre: 'Rama Judicial, sismo del 10 ago 2026', url: 'https://www.ramajudicial.gov.co/web/direccion-seccional-de-administracion-judicial-de-pereira/sismo-10-08-2026' }, [-312, -163, 95, 72, 16], true],
    ['Centro Cultural Lucy Tejada', 1963, 307, 26, 'Gran marco inclinado de paneles claros con ventanal, junto a Ciudad Victoria. Las alturas, la plazoleta y el cuerpo bajo del museo son estimados.', 'Estaba en evaluación, según Bonart.', { nombre: 'Bonart, 2026', url: 'https://www.bonart.cat/en/n/47111/the-earthquake-shakes-colombia39s-cultural-heritage-and-leaves-emblematic-spaces-in-pereira-in-ruins' }, [1963, 300, 115, 24, 16], true],
    ['Teatro Santiago Londoño', 1768, 541, 24, 'Teatro municipal, dentro del complejo Fiducentro. Huella real. No se encontraron fotografías de la fachada: el volumen curvo y las aletas son supuestos.', 'Sufrió daños graves. La Patria informó que será demolido; Telecafé, que su destino seguía pendiente.', { nombre: 'La Patria, 13 nov 2026', url: 'https://www.lapatria.com/eje-cafetero/entre-lagrimas-y-flores-pereira-despide-al-teatro-santiago-londono-y-al-mural-metafora' }, [1764, 540, 100, 128, 19], true],
    ['Estadio Hernán Ramírez Villegas', -4675, 1143, 30, 'Estadio de la Villa Olímpica, inaugurado en 1971. Cubierta trazada con OpenStreetMap; graderías, rampas, taquillas y altura de las torres de luces aproximadas.', 'Muros, vidrios y zonas internas con daños. Cerrado durante todo 2026.', { nombre: 'Infobae, 17 sep 2026', url: 'https://www.infobae.com/colombia/deportes/2026/09/17/deportivo-pereira-en-crisis-economica-y-sin-estadio-el-hernan-ramirez-villegas-seguira-cerrado-hasta-2027/' }, [-4675, 1140, 300, 330, 27], false],
    ['Obelisco de la Villa Olímpica', -4713.8, 963.3, 39, 'Aguja estriada de 35 m con remate rojo, en el centro de una glorieta. El jardín se aproxima a las fotos.', '', F_OSM, [-4714, 964, 90, 330, 8], false],
    ['Aeropuerto Internacional Matecaña', -3103, -39, 24, 'Terminal abierta en 2020, con cubierta curva y pista de unos 2 km. Alturas, puentes de abordaje, cerca y torre de control (sitio y altura) aproximados. Los aviones son simulados.', 'Tres personas murieron al caer el cielo raso. En diciembre operaba el 100 % de los vuelos, con obras pendientes.', { nombre: 'Ciudad Región, 25 dic 2026', url: 'https://ciudadregion.com/regiones/risaralda/pereira/aeropuerto-matecana-pereira-185000-viajeros-diciembre' }, [-3095, -10, 210, 18, 16], false],
    ['Terminal de Transportes', 1855, 1458, 15, 'Terminal de buses, de dos niveles. Huella y vías de OpenStreetMap; fachada, cubierta, andenes y bahías aproximados. Los buses estacionados son simulados.', 'Un informe de agosto la reportó cerrada. No se encontró su estado posterior.', { nombre: 'Asocapitales, informe del sismo', url: 'https://www.asocapitales.co/sites/default/files/2026-08/informe-sismo-11-30.pdf' }, [1850, 1455, 190, 60, 28], true],
    ['Edificio Diario del Otún', 1692, 286, 92, 'Torre octogonal de 23 pisos y 85 m, con pilastras rosadas y vidrio azul. El primer piso y la corona son aproximados.', '', F_OSM, [1692, 286, 240, 35, 12], false],
    ['OKO Tower', 2708, 1117, 74, 'Torre de 22 pisos. Fachada, balcones, vestíbulo y jardines aproximados.', '', F_OSM, [2708, 1117, 200, 128, 11], true],
    ['Mónaco', 2850, 1465, 88, 'Conjunto residencial de 27 pisos. La distribución de las torres, los balcones y la plataforma son aproximados.', '', F_OSM, [2850, 1465, 250, 215, 8], true],
    ['Iglesia San José', 2026, 616, 34, 'Iglesia de la carrera 13 con calle 15. Huella real; la fachada, la torre y las naves son aproximadas.', 'Afectación severa: la aguja central se desprendió durante el sismo.', { nombre: 'El Universo, daños en Pereira', url: 'https://www.eluniverso.com/noticias/internacional/estos-son-los-danos-en-pereira-por-terremoto-nota/' }, [2034, 616, 96, 67, 14], true],
    ['Iglesia del Claret', 1234, -56, 40, 'Templo neogótico con torre lateral, reloj, aguja y cúpula, frente al parque El Lago. Alturas estimadas en fotografías.', 'No se encontró un reporte sobre su estado después del sismo.', F_FOTOS, [1232, -44, 95, 12, 16], false],
    ['Iglesia de Nuestra Señora de la Valvanera', 2240, 62, 40, 'Iglesia blanca y ocre con torre octagonal de relojes, en la carrera 7 con calle 14. Huella real; alturas estimadas en fotografías.', 'OpenStreetMap la marca con daños. No se encontró un reporte técnico de su estado.', F_OSM, [2234, 72, 94, 340, 12], true],
    ['Antigua Estación del Ferrocarril', 1631, 695, 22, 'Estación amarilla y azul con torre del reloj, en el parque Olaya Herrera. Se identificó en el mapa al comparar su huella con fotografías; las alturas y los vagones son aproximados.', 'No se encontró un reporte sobre su estado después del sismo.', F_FOTOS, [1631, 693, 58, 203, 11], true],
    ['Obelisco del Parque Olaya Herrera', 1636.8, 637, 9, 'Obelisco negro sobre una plataforma redonda con gradas. Medidas estimadas en fotografías. El prado y la arboleda del parque se parecen a las fotos, pero el sitio y la especie de cada árbol, los faroles y las bancas son supuestos.', 'No se encontró un reporte sobre su estado después del sismo.', F_FOTOS, [1636.8, 637, 30, 205, 11], true],
    ['Megabús', 1589.9, 597.7, 9, 'Las estaciones del mapa siguen el sitio y el largo registrados en OpenStreetMap; todas usan el mismo modelo, aproximado a partir de fotografías, y no indican cuáles están abiertas.', '', F_OSM, [1589.9, 597.7, 38, 97, 12], true],
    ['Parque El Lago Uribe Uribe', 1236, 23, 8, 'Estanque circular con el fondo de colores, pasarelas a una isla central, pérgolas curvas y busto de Rafael Uribe Uribe. Medidas estimadas en fotos; las especies de los árboles son supuestas.', '', F_FOTOS, [1236, 23, 95, 10, 36], true],
    ['Monumento a los Fundadores', 2249.4, 732, 11, 'Obra de 1969 en la avenida Circunvalar: 7 m de alto, alas de concreto y una figura de bronce. La escultura es una interpretación hecha a partir de fotos; las jardineras son aproximadas.', '', F_ARTE, [2249.4, 732, 18, 325, 8], false],
    ['Prometeo', 2431.2, 2197.8, 8, 'Figura horizontal de 4,2 m sobre una columna tallada, en la Universidad Tecnológica de Pereira. La escultura es una interpretación hecha a partir de fotos y el jardín es supuesto.', '', F_ARTE, [2431.2, 2197.8, 14, 285, 7], false],
    ['El Viajero', -2746, 200.5, 16, 'Silueta de lámina de un viajero con maletín, de unos 12 m de alto. El prado que la rodea es aproximado.', '', F_ARTE, [-2746, 200.5, 32, 340, 7], false],
    ['La Rebeca', 3222.2, 766.6, 5, 'Aguadora arrodillada, en cemento, de 1,85 m con su base. Los rasgos de la figura y el jardín son aproximados.', '', F_ARTE, [3222.2, 766.6, 11, 85, 10], false],
    ['Palíndromo', 2220.9, 2854.4, 7, 'Tres planos de acero pintado con franjas blancas y negras, de 4 m de alto. El prado que lo rodea es aproximado.', '', F_ARTE, [2220.9, 2854.4, 16, 20, 8], false],
    ['Ciudad Victoria', 2042, 323, 26, 'Centro comercial de cinco pisos. Fachadas y plaza cívica según fotografías; niveles, escaleras y lámina de agua aproximados.', '', F_OSM, [2042, 323, 115, 312, 22], true],
    ['Parque Arboleda', 2910, 836, 28, 'Centro comercial en la avenida Circunvalar. Fachada, terrazas, acceso y sótanos a la vista aproximados.', '', F_OSM, [2905, 836, 210, 300, 26], true],
    ['Unicentro', -3486, 670, 20, 'Centro comercial de la avenida 30 de Agosto. Altura, fachada, accesos y parqueaderos aproximados.', '', F_OSM, [-3486, 670, 230, 160, 12], true]
  ];
  const UNICENTRO = [[-3661.4,731.8], [-3662.8,728.2], [-3665,725], [-3668,722.6], [-3671.4,721], [-3675.4,720.2], [-3679.4,720.6], [-3681.6,705.4], [-3673.2,704.2], [-3673.4,702], [-3658.4,699.6], [-3662.6,671], [-3671.4,672.2], [-3669.6,666], [-3663.4,665.2], [-3663.8,662], [-3630.6,655.4], [-3629.6,660.6], [-3560.2,652.4], [-3560.4,648], [-3549.2,646.2], [-3548.6,652.2], [-3543.6,652.2], [-3543.6,650], [-3523,644.8], [-3506.2,638.2], [-3508,634.2], [-3499.4,630], [-3497.8,633.4], [-3459.6,609], [-3458.2,611], [-3449.6,606.2], [-3452.4,600.2], [-3395.4,571], [-3394,575], [-3386.6,571], [-3387.8,568], [-3331.4,536.6], [-3308.6,578.8], [-3308.6,586.6], [-3317.2,591], [-3319.2,588], [-3344.2,601.4], [-3361,611.2], [-3358.4,618.4], [-3365.8,622.2], [-3361.6,632.8], [-3357.8,634.2], [-3358.8,639.8], [-3354.8,640.8], [-3359,658.8], [-3363,658], [-3368,685.4], [-3370.2,694.2], [-3372,697.6], [-3374.6,700.4], [-3377.6,702.8], [-3381.2,704.4], [-3385,705], [-3388.8,705], [-3392.8,704], [-3396.4,702.2], [-3399.6,699.4], [-3402,696.2], [-3414.8,671.2], [-3417.6,672.8], [-3431.4,649.6], [-3469.2,670.4], [-3471.4,666.4], [-3497.6,681], [-3495.6,685], [-3505.4,691.2], [-3513.2,694.4], [-3521.6,695.6], [-3559,699.2], [-3558.4,704.4], [-3583.4,707.8], [-3581.2,722.8], [-3637.4,730.6], [-3636,737], [-3645.2,738.2], [-3645.8,732.8], [-3661,735.6]];

  // Piezas que comparten los archivos de lugares que se cargan después de este (civicos.js)
  Ciudad.kitHitos = Object.assign(Ciudad.kitHitos || {}, {
    Obra, TIPO, GRADO, estilo, crecer, rect, octo, octogono, anillo, signo, aLocal, bloque, equipos, zocalo, domoNervado, cap, eli, esculpir, ponerEscultura, material
  });

  mezcla(class {
    alturaTablero() { // altura del tablero del viaducto a s metros del extremo de Pereira
      const punto = s => [EJE.a[0] + EJE.u[0] * s, EJE.a[1] + EJE.u[1] * s];
      const a = this.suelo(...punto(-20)), b = this.suelo(...punto(458));
      const L = 454, N = 60, T = [];
      for (let i = 0; i <= N; i++) {
        const s = -6 + (L + 6) * i / N, [x, z] = punto(s);
        let y = NaN;
        if (typeof this.tableroEn === 'function') {
          for (const l of [0, 4.5, -4.5]) {
            const r = this.tableroEn(x - EJE.u[1] * l, z + EJE.u[0] * l), v = r && typeof r === 'object' ? r.y : r;
            if (Number.isFinite(v)) { y = v; break; }
          }
        }
        if (!Number.isFinite(y)) for (const r of this.V || []) if (r.br && r.q) { // calzada de puente más cercana
          for (let k = 1; k < r.q.length; k++) {
            const p = r.q[k - 1], q = r.q[k], ex = q[0] - p[0], ez = q[2] - p[2], t = clamp(((x - p[0]) * ex + (z - p[2]) * ez) / (ex * ex + ez * ez || 1), 0, 1);
            if (Math.hypot(p[0] + ex * t - x, p[2] + ez * t - z) < 9 && r.w > 5) { y = p[1] + (q[1] - p[1]) * t; break; }
          }
          if (Number.isFinite(y)) break;
        }
        T.push(Number.isFinite(y) ? y : a + (b - a) * (s + 20) / 478);
      }
      return s => { const k = clamp((s + 6) / (L + 6) * N, 0, N - .001), i = k | 0; return T[i] + (T[i + 1] - T[i]) * (k - i); };
    }

    hitos() {
      const { gobernacion, lucyTejada, alcaldia, palacioJusticia, claret, sanJose, teatro, estacionTren, obeliscoOlaya, valvanera, paradasBus } = Ciudad.civicos;
      this.abiertos = new Set(Ciudad.abiertosHitos.map(p => this.edificioEn(...p)).filter(b => b >= 0)); // se puede entrar en su huella
      const t0 = performance.now(), suelo = (x, z) => this.suelo(x, z), mat = material(this.U, false), matD = material(this.U, true);
      // el piso de la plaza queda siempre por encima del adoquín general de vias.js
      const matP = material(this.U, false);
      Object.assign(matP, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
      // Los cuartos que se ven de noche cuestan compilar y la carga no los espera: se preparan en segundo plano, como las
      // fachadas completas, y entran con ellas (salasHitos). En calidad baja no se usan.
      const conSalas = est.cal !== 'baja';
      this.salas = [{ lista: material(this.U, false, null, true), mats: [mat, matP] }, { lista: material(this.U, true, null, true), mats: [matD] }];
      if (conSalas) this.porCompilar?.push(...this.salas.map(s => [s.lista]));
      const poner = (o, padre, m = mat, capa = 'hitos', g = o.geometria()) => {
        const malla = new THREE.Mesh(g, reparte(this.U, g, m));
        malla.castShadow = malla.receiveShadow = true;
        return this.capa(capa, malla, padre);
      };
      const lote = (...fs) => { const o = new Obra(); o.tramos = []; for (const f of fs) { const i = o.I.length; f(o); o.tramos.push([i, o.I.length - i]); } return o; };

      // --- plaza y centro
      const yc = suelo(1652.5, 39.6);
      const enCatedral = f => o => { o.lugar(1650.4, yc, 39.5, 95.9); f(o); };
      poner(lote(enCatedral(catedral), o => { o.lugar(1610, yc, 50, 90); anexoCatedral(o, yc, Math.min(suelo(1573, 61), suelo(1577, 46))); }));
      poner(lote(plaza, o => {
        o.lugar(ESTATUA[0], this.pisoPlaza(...ESTATUA) + PlazaBolivar.BASE, ESTATUA[1], PlazaBolivar.RUMBO);
        baseBolivar(o, PlazaBolivar.BASE);
        bolivarDesnudo(o);
      }), this.raiz, matP);
      poner(lote(o => alcaldia(o, suelo), o => torrePlaza(o, suelo), o => manzanasPlaza(o, suelo), o => diarioOtun(o, suelo), o => lucyTejada(o, suelo), o => centroVictoria(o, suelo), o => estacionTren(o, suelo), o => obeliscoOlaya(o, suelo), o => Ciudad.parques.olaya(o, suelo)));
      poner(lote(o => parqueLago(o, suelo), o => claret(o, suelo)));

      // --- viaducto
      const alto = this.alturaTablero(), sm = (EJE.pilonos[0] + EJE.pilonos[1]) / 2;
      poner(lote(o => viaducto(o, suelo, alto)));
      this.viaducto = new THREE.Vector3(EJE.a[0] + EJE.u[0] * sm, alto(sm), EJE.a[1] + EJE.u[1] * sm);

      // --- resto de la ciudad, agrupado por zonas para descartar lo que no se ve
      poner(lote(o => palacioJusticia(o, suelo, false)));
      poner(lote(o => estadio(o, suelo), o => { o.lugar(-4713.8, suelo(-4713.8, 963.3), 963.3); obelisco(o); }));
      poner(lote(o => aeropuerto(o, suelo), o => viajero(o, suelo)));
      poner(lote(o => unicentro(o, suelo, UNICENTRO)));
      poner(lote(o => okoTower(o, suelo), o => monaco(o, suelo), o => parqueArboleda(o, suelo), o => rebeca(o, suelo), o => fundadores(o, suelo)));
      poner(lote(o => terminal(o, suelo), o => prometeo(o, suelo), o => palindromo(o, suelo)));

      // --- lo que cambió con el sismo, según fuentes
      const marcoInvico = o => o.lugar(2179.5, suelo(2179.5, 728.5), 728.5, 53);
      const pisoInvico = Math.min(...INVICO.map(p => suelo(...p))) - suelo(2179.5, 728.5) - 1.5;
      const oAntes = lote(o => { marcoInvico(o); invicoAntes(o, pisoInvico); }, o => sanJose(o, suelo, true)), mAntes = poner(oAntes, this.antes);
      const mInv = poner(lote(o => { marcoInvico(o); invicoDespues(o, suelo); }), this.despues, material(this.U, 'lote')), invD = [0, mInv.geometry.index.count];
      const oHoy = lote(enCatedral(o => obrasCatedral(o, suelo, yc)), o => palacioJusticia(o, suelo, true)), mHoy = poner(oHoy, this.despues);
      const mJose = poner(lote(o => sanJose(o, suelo, false)), this.despues, matD);
      // edificios marcados como dañados: misma forma, con tinte y sin luces interiores en «Después»
      const oDan = lote(o => gobernacion(o, suelo), o => teatro(o, suelo), o => valvanera(o, suelo)), danados = oDan.geometria();
      poner(null, this.antes, mat, 'hitos', danados);
      const mDan = poner(null, this.despues, matD, 'hitos', danados);
      // Para la reconstrucción imaginada (obra.js): qué parte de cada malla es cada lugar.
      // p: punto dentro del edificio; hoy: lo que se retira; sano: lo que queda; alto: hasta dónde llega el andamio; desde: fracción que nunca se cae
      const [invA, joseA] = oAntes.tramos, [catD, palD] = oHoy.tramos, [gob, tea, val] = oDan.tramos, joseD = [0, mJose.geometry.index.count];
      this.obraHitos = {
        mat, crea: u => material(this.U, true, u, conSalas),
        lista: [
          { nombre: 'Edificio Invico', p: [[2181, 726]], alza: 1, hoy: [mInv, invD], sano: [mAntes, invA], alto: 46, total: 57, desde: 0 },
          { nombre: 'Iglesia San José', p: [[2028, 616]], alza: 0, hoy: [mJose, joseD], sano: [mAntes, joseA], alto: 17, total: 36, desde: .62 },
          { nombre: 'Gobernación de Risaralda', p: [[1728, 679], [1724, 628], [1748, 640]], alza: 0, hoy: [mDan, gob], sano: [mDan, gob], alto: [21, 14.6, 9], total: 24, desde: 2 },
          { nombre: 'Teatro Santiago Londoño', p: [[1752, 550]], alza: 0, hoy: [mDan, tea], sano: [mDan, tea], alto: 14, total: 22, desde: 2 },
          { nombre: 'Iglesia de Nuestra Señora de la Valvanera', p: [[2240, 60], [2229.5, 80], [2230, 73], [2231.5, 69], [2232.5, 63]], alza: 0, hoy: [mDan, val], sano: [mDan, val], alto: [19, 36, 12, 12, 12], total: 39, desde: 2 },
          { nombre: 'Catedral de Nuestra Señora de la Pobreza', p: [[1608, 34]], alza: 0, extra: [mHoy, catD] },
          { nombre: 'Palacio de Justicia', p: [[-306, -172], [-310, -173]], alza: 0, extra: [mHoy, palD], alto: 21 }
        ]
      };

      this.megacable(mat, suelo);
      this.hitosGrandes(mat, suelo);
      paradasBus(this, this.cabinas.material, this.raiz); // el mismo material de las cabinas: ninguna compilación de más
      this.tiempoHitos = performance.now() - t0;

      this.fichasHitos = FICHAS.map(([nombre, x, z, h, texto, estado, fuente, v, aprox]) => ({
        nombre, corto: CORTOS[nombre], x, z, y: (nombre.startsWith('Viaducto') ? this.viaducto.y : suelo(x, z)) + h, texto, estado, fuente, fuenteTexto: FUENTE_TEXTO[nombre],
        vista: { x: v[0], z: v[1], d: v[2], g: v[3], i: v[4] }, aprox
      }));
    }

    // Pone o quita los cuartos en un grupo de hitos. Falso si el navegador todavía no termina de compilarlos
    salasHitos({ lista, mats }, si) {
      if (si && !this.compilado(lista)) return false;
      for (const m of mats) {
        const { SALAS, ...resto } = m.defines;
        m.defines = si ? { ...resto, SALAS: '' } : resto;
        m.needsUpdate = true; // toma el programa que ya está listo: no compila de nuevo
      }
      return true;
    }

  });
}
