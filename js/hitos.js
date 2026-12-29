// Lugares emblemáticos: modelos a partir de huellas de OpenStreetMap, medidas publicadas y fotos de referencia.
// Cada ficha indica qué parte del modelo es aproximada.
'use strict';

// Puntos dentro de los edificios que este módulo reemplaza (edificios.js no los genera).
const HUELLAS_HITOS = [
  [1608, 34],     // Catedral
  [1727, 78.5],   // huella automática sin fuente en plena Plaza de Bolívar
  [2181, 726],    // Edificio Invico
  [1786, 57], [1787, 46], [1789, 73],   // Alcaldía
  [1728, 679], [1724, 628], [1748, 640], // Gobernación
  [-360, -166], [-366, -188],           // Palacio de Justicia
  [1963, 307],    // Centro Cultural Lucy Tejada
  [1752, 550],    // Teatro Santiago Londoño y Fiducentro
  [1692, 286],    // Edificio Diario del Otún
  [2708, 1117],   // OKO Tower
  [1779, 160],    // torre de 20 pisos junto a la plaza
  [2855, 1468],   // Mónaco
  [1867, 1470],   // Terminal de Transportes
  [2028, 616],    // Iglesia San José
  [1234, -58],    // Iglesia del Claret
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
  [2431.2, 2197.8, 11], [3222.2, 766.6, 9], [2220.9, 2854.4, 5]
];

{
  const GRADO = Math.PI / 180;
  const TIPO = {
    liso: 0, ladrillo: 1, lamina: 2, teja: 3, cortina: 4, ventana: 5, concreto: 6, adoquin: 7,
    cesped: 8, luz: 9, asientos: 10, panel: 11, placa: 12, plaza: 13, pista: 14, estanque: 15, corrugado: 16, puerta: 17, vitral: 18, vivienda: 19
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

    vert(p, n, u, v) {
      const m = this.marco, t = this.t;
      this.P.push(m.x + p[0] * m.c - p[2] * m.s, m.y + p[1], m.z + p[0] * m.s + p[2] * m.c);
      this.N.push(n[0] * m.c - n[2] * m.s, n[1], n[0] * m.s + n[2] * m.c);
      this.C.push(t.c[0], t.c[1], t.c[2], t.c[3]);
      this.K.push(t.k[0], t.k[1], t.k[2], t.k[3]);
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
      const [a, b, c] = ps;
      const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const f = ps.length > 3 ? [ps[3][0] - a[0], ps[3][1] - a[1], ps[3][2] - a[2]] : [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      let n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
      const l = Math.hypot(...n) || 1;
      n = n.map(t => t / l);
      if (afuera && n[0] * afuera[0] + n[1] * afuera[1] + n[2] * afuera[2] < 0) n = n.map(t => -t);
      const k = ps.map((p, i) => {
        if (uv) return this.vert(p, n, uv[i][0], uv[i][1]);
        const h = Math.hypot(n[0], n[2]);
        if (h < .35) return this.vert(p, n, p[0], p[2]);
        return this.vert(p, n, (p[0] * -n[2] + p[2] * n[0]) / h, p[1] / (Math.abs(n[1]) > .2 ? h : 1));
      });
      this.tri(k[0], k[1], k[2]);
      if (k.length > 3) this.tri(k[0], k[2], k[3]);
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
            const b = (a + 1) % q.length, cy = v.oculo ? v.y : v.y + v.h - v.w / 2;
            const fuera = p => {
              const dy = Math.max(0, p[1] - cy), dx = p[0] - v.x, l = v.oculo ? Math.hypot(dx, p[1] - cy) : Math.hypot(dx, dy) || 1;
              return [p[0] + dx / l * e, p[1] + (v.oculo ? p[1] - cy : dy) / l * e];
            };
            const A = q[a], B = q[b], Ao = fuera(A), Bo = fuera(B);
            this.cara([[A[0], A[1], s], [B[0], B[1], s], [Bo[0], Bo[1], s], [Ao[0], Ao[1], s]], 0, [0, 0, 1]);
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
      g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(this.N, t => Math.round(clamp(t, -1, 1) * 127)), 3, true));
      g.setAttribute('hc', new THREE.BufferAttribute(Uint8Array.from(this.C), 4, true));
      g.setAttribute('hk', new THREE.BufferAttribute(Uint8Array.from(this.K), 4, false));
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
    uniform float uNoche, uMojado, uTinteH; uniform sampler2D uRuido, uMapa; uniform vec2 uCaja; varying vec2 vHP;
    vec3 hEmi; float hRug, hMet, hAlt, hViejo, hVid; vec3 hGiro;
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
    vec3 acabado(vec3 n){
      int t=int(vHK.x+.5); vec2 u=vHU, w=fwidth(u); float f=max(w.x,w.y), s=floor(vHC.a*255.+.5)/255., br=vHK.w/255.; // sin redondear, el azar de cada cuarto cambia de un píxel a otro
      #ifdef SALAS
      // hacia dónde avanza la mirada sobre la textura por cada metro que entra en la fachada
      vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition), nv=cross(dx,dy), r1=cross(dy,nv), r2=cross(nv,dx);
      vec2 rayo=-(dFdx(u)*dot(vViewPosition,r1)+dFdy(u)*dot(vViewPosition,r2))/max(length(nv)*abs(dot(vViewPosition,nv)),1e-20);
      #endif
      vec3 c=pow(vHC.rgb,vec3(2.2));
      hRug=vHK.y/255.; hMet=vHK.z/255.; hAlt=0.; hVid=0.; hEmi=vec3(0.); hGiro=vec3(0.);
      bool vitral=t==18, vivienda=t==19; if(t>17) t=5;
      vec4 g1=texture2D(uRuido,u*.097+s*3.1), g2=texture2D(uRuido,u.yx*.61);
      float cerca=1.-smoothstep(.02,.12,f), fino=1.-smoothstep(.006,.03,f), man=g1.r*.62+g2.r*.38;
      float pared=t<3||t==6||t==11||t==12?1.-smoothstep(.28,.46,abs(n.y)):0.; // gradual: en una escultura, un corte seco deja una costura de puntos claros
      if(pared>0.){ // polvo, escurrimientos y grano del revoque o de la piedra
        float ch=texture2D(uRuido,vec2(u.x*.31+s,u.y*.017+s*.7)).r*.6+texture2D(uRuido,vec2(u.x*.9,u.y*.05)).a*.4;
        c*=mix(1.,(1.-.30*smoothstep(.46,.74,ch))*(.93+.14*mix(.5,g2.g,fino)),pared); hAlt+=(g2.r*.0035+g2.g*.0010)*fino*pared;
      }
      if(t==0){ c*=.93+.14*man; }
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
      else if(t==7||t==13){ // adoquín; 13: Plaza de Bolívar, con bandas diagonales y arco alrededor de la estatua
        float fila=floor(u.y/.11), a=h1(vec2(floor(u.x/.22+.5*mod(fila,2.)),fila));
        float junta=max(raya(u.y,.11,.012,w.y),raya(u.x+.11*mod(fila,2.),.22,.012,w.x));
        c*=mix(1.,.78+.44*a,cerca)*(.86+.28*man);
        vec4 g3=texture2D(uRuido,u*.0137+.31), g4=texture2D(uRuido,u*.041); float charco=0.;
        if(t==13){
          // barro cocido de varias hornadas, gastado por el paso, con remiendos y polvo gris en los rincones
          float hor=h1(floor(vec2(u.x/.22+.5*mod(fila,2.),fila)/vec2(9.,14.))+3.);
          c*=mix(vec3(.92,.80,.66),vec3(.70,.64,.60),smoothstep(.30,.72,g3.r*.6+g4.a*.4));
          c=mix(c,c*vec3(1.22,1.02,.88),step(.90,hor)*cerca*.8); c=mix(c,vec3(.115,.098,.085),step(.93,a)*cerca*.55);
          c=mix(c,vec3(.205,.178,.150)*(.8+.4*g2.g),smoothstep(.50,.78,g4.r*.55+g1.a*.45)*.46);
          c*=mix(1.,.80+.40*g2.r,fino)*(1.-.30*smoothstep(.62,.80,g3.a));
          vec2 ch=floor(u/.55), pt=(fract(u/.55)-.5)*.55-(vec2(h1(ch+5.),h1(ch+9.))-.5)*.4; c*=1.-.55*step(.74,h1(ch))*tapa1(.016+.018*h1(ch+2.)-length(pt),f)*(1.-smoothstep(.01,.03,f));
          charco=uMojado*smoothstep(.56,.70,g4.r*.6+g3.a*.4); c=mix(vec3(dot(c,vec3(.35,.5,.15))),c,.80)*.94;
          float R=length(u), g=0.;
          float lad=abs(u.y);
          g=max(g,raya((u.x-lad)*.7071,9.,.75,f)*tapa1(R-15.6,f)*tapa1(u.x+7.,f));
          float arco=tapa1(.8-abs(R-14.8),f);
          float los=max(raya(u.x+u.y,1.27,.02,f),raya(u.x-u.y,1.27,.02,f)); c=mix(c,vec3(.200,.192,.176)*(.72+.42*a*cerca+.30*man)*(1.-.35*los),g*.9);
          c=mix(c,vec3(.33,.315,.285)*(.70+.24*a*cerca+.34*man),arco);
        }
        c*=1.-.42*junta; hAlt=(-junta*.007+a*.0025+g2.r*.002)*cerca*(1.-charco); hRug=mix(mix(.90,.72,g1.r),.36,uMojado); hRug=mix(hRug,.05,charco); c*=1.-.34*uMojado;
      }
      else if(t==8){ // césped de la cancha, con franjas de corte
        float fr=step(.5,fract(u.x/11.)); c*=.9+.16*fr+.12*(man-.5); c*=.92+.16*h1(floor(u*9.))*cerca; hRug=.99;
      }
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
      if(t==7||t==8||t==12||t==13) hEmi+=c*vec3(1.,.80,.55)*texture2D(uMapa,vHP/uCaja*.5+.5).r*uNoche*3.6*(n.y>.5?1.:.55*exp(-max(u.y,0.)*.25)); // pisos, sardineles y bancas reciben la luz de las luminarias
      float tinte=uTinteH*hViejo;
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
  // obra (opcional): { uObraH, uDesde } de un lugar en reconstrucción. salas: con los cuartos que se ven de noche
  function material(U, danado, obra, salas) {
    const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide });
    if (obra) m.defines = { ...m.defines, OBRA: '' };
    if (danado === 'lote') m.defines = { ...m.defines, LOTE: '' };
    if (salas) m.defines = { ...m.defines, SALAS: '' };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uNoche: U.uNoche, uMojado: U.uMojado, uTinteH: danado ? U.uTinte : { value: 0 }, uRuido: U.uRuido, uSolH: U.uSol, uMapa: U.uMapa, uCaja: U.uCaja }, obra);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 hc; attribute vec4 hk; attribute vec2 hu; varying vec4 vHC; varying vec4 vHK; varying vec2 vHU, vHP; varying vec3 vHN;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHC=hc; vHK=hk; vHU=hu; vHN=normal; vHP=(modelMatrix*vec4(position,1.)).xz;' + (obra ? ' vYo=position.y;' : ''))
        .replace('varying vec4 vHC;', (obra ? 'varying float vYo; ' : '') + 'varying vec4 vHC;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uSolH;\n' + GLSL_COMUN.replace(' varying float vHD;', ''))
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
          if(hVid>.01){ // el vidrio refleja la hilera de edificios de enfrente bajo el horizonte de los tejados
            vec3 R=inverseTransformDirection(reflect(-geometry.viewDir,normal),viewMatrix); float az=atan(R.z,R.x)*7., H=.10+.34*h1(vec2(floor(az),3.)), w=fwidth(R.y)+.004;
            float ven=step(abs(fract(az*5.)-.5),.24)*step(abs(fract(R.y*17.)-.5),.24);
            vec3 casas=mix(vec3(.30,.27,.23),vec3(.46,.42,.37),h1(vec2(floor(az),9.)))*(1.-.55*ven);
            radiance=mix(radiance,casas*(irradiance*.30+directionalLights[0].color*max(-dot(vHN,uSolH),0.)*.24+vec3(1.,.62,.30)*uNoche*.04),(1.-smoothstep(H-w,H+w,R.y))*hVid);
          }
          #endif`)
        .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=hEmi${obra ? '*mix(1.,.12,hViejo)' : danado ? '*.12' : ''};`)
        .replace('#include <output_fragment>', '#include <output_fragment>\ngl_FragColor.a=hRug>.98?.99:1.;'); // el césped no refleja cuando llueve (post.js)
    };
    m.customProgramCacheKey = () => 'hito' + !!danado + !!obra;
    return m;
  }

  // ---------------------------------------------------------------- colores
  const LAD = 0xa0785f, LADO = 0x8a634d, OLIVA = 0x8f8c78, CORN = 0x9ba3a2, ALUM = 0xc9ced2, TEJA = 0x8a5a44, OSC = 0x2a2622;
  const VID = 0x39464d, CONC = 0xa7a39a, BLAN = 0xe4e3dd, GRIS = 0x8b8f91;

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

  function catedral(o) {
    const lad = estilo(LAD, TIPO.ladrillo, .92, 0, .3, .9), ladF = estilo(LADO, TIPO.ladrillo, .92, 0, .3, .3);
    const oliva = estilo(OLIVA, TIPO.lamina, .7, .1, .3), corn = estilo(CORN, 0, .6, .15, .3), negro = estilo(0x16120f, 0, .9), porton = estilo(0x5d3a22, TIPO.puerta, .62);
    const vit = estilo(0x2b3438, TIPO.vitral, .2, .35, .22, .3);
    const W = 29.5, R = W / 2, PB = 5.9;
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
          if (puerta) v.push({ x, y: .4, w: 2.4, h: 4.6, arco: 1, d: .6, fondo: porton, aro: ladF, anchoAro: .4 });
          else for (const e of [-.85, .85]) v.push({ x: x + e, y: 3.6, w: 1.1, h: 3.6, arco: 1, d: .4, fondo: vit, aro: ladF, anchoAro: .22 });
        }
        return v;
      };
      // recorrido en sentido tal que el muro mire hacia afuera
      usa(lad).muroEntre(a, b, 0, 10.4, vanos);
      for (let i = 0; i <= 9; i++) {
        const x = -4.4 - i * 6.4;
        usa(ladF).caja(x, -9, s * (ZN + .25), .9, 18.4, .7);
      }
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
      o.pintar(ALUM, TIPO.lamina, .42, .55).torno(tx, y + 2.3, 0, [[1.75, 0], [1.5, .25], [1.1, 1], [.5, 1.7], [.2, 3.6], [.05, 4.6]], 8, false, 22.5);
      usa(corn).cruz(tx, y + 6.8, 0, 1.5, 90);
    });

    // --- ábsides
    const absis = (x, z, r, h) => {
      usa(lad).torno(x, -9, z, [[r, 0], [r, 9 + h]], 28, true, 80, 200);
      usa(ladF).torno(x, h - 2.6, z, [[r + .02, 0], [r + .3, .2], [r + .3, .5], [r, .6]], 28, true, 80, 200);
      usa(ladF).torno(x, h - .7, z, [[r, 0], [r + .45, .35], [r + .45, .8], [r - .2, .8]], 28, true, 80, 200);
      for (let i = 0; i < 5; i++) {
        const a = (108 + i * 36) * GRADO, n = [Math.cos(a), Math.sin(a)];
        o.con(x + n[0] * (r + .03) - n[1] * .75, h - 7.6, z + n[1] * (r + .03) + n[0] * .75, a / GRADO - 90, q => usa(ladF).muro(1.5, 4.2, [{ x: .75, y: .3, w: .95, h: 3.5, arco: 1, d: .1, fondo: vit }], {}));
      }
      o.pintar(ALUM, TIPO.lamina, .5, .45).torno(x, h + .05, z, [[r + .55, 0], [r * .5, r * .26], [.05, r * .42]], 28, true, 80, 200);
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
      const portal = (x, w, h) => ({ x, y: .7, w, h, arco: 1, d: 1.3, fondo: porton, aro: ladF, anchoAro: .55 });
      q.con(PB, 0, 0, 0, t => {
        usa(lad).muro(cen, 7.9, [portal(3.3, 3.1, 5.3), portal(cen / 2, 3.6, 5.9), portal(cen - 3.3, 3.1, 5.3)]);
        usa(ladF).caja(cen / 2, 7.35, .02, cen, .5, .5, false);
        // galería: piso, muro retirado, siete columnas y arquitrabe
        usa(ladF).caja(cen / 2, 7.7, -.65, cen, .35, 1.7, false);
        t.con(0, 7.9, -1.5, 0, g => {
          const v = [], b = cen / 8;
          for (let i = 0; i < 8; i++) {
            const c = b * (i + .5), arco = [0, 3, 4, 7].includes(i);
            v.push(arco ? { x: c, y: .9, w: 1.05, h: 3, arco: 1, d: .3, fondo: vit, aro: ladF, anchoAro: .2 } : { x: c, y: 2.5, w: 1.15, oculo: 1, d: .3, fondo: vit, aro: ladF, anchoAro: .22 });
          }
          usa(lad).muro(cen, 5.2, v);
        });
        o.pintar(0xc08a62, 0, .85, 0, .12);
        for (let i = 1; i < 8; i++) t.torno(cen / 8 * i, 8.05, -.2, [[.42, 0], [.42, .22], [.3, .34], [.27, 4.3], [.42, 4.5], [.45, 4.8]], 12);
        for (const z of [-.2, -1.05]) usa(ladF).caja(cen / 2, 12.85, z, cen, .55, .85, false);
        // cornisa sobre canes
        for (let i = 0; i <= 36; i++) usa(ladF).caja(cen / 36 * i, 13.1, .35, .22, .55, .5, false);
        usa(lad).caja(cen / 2, 13.35, -.5, cen, .8, 1.6);
        usa(ladF).caja(cen / 2, 13.75, .1, cen, .7, 1.5, false);
        // muro revestido con rosetón y frontón aplicado
        t.con(-PB, 14.4, -.5, 0, m => {
          usa(oliva).muro(W, 7, [{ x: W / 2, y: 3.1, w: 3, oculo: 1, d: .35, fondo: estilo(0x3b3a34, TIPO.liso, .35, .3, .5), aro: corn, anchoAro: .32 }]);
          for (let i = 0; i < 6; i++) { const a = i * 30 * GRADO; usa(corn).viga([W / 2 - Math.cos(a) * 1.5, 3.1 - Math.sin(a) * 1.5, -.25], [W / 2 + Math.cos(a) * 1.5, 3.1 + Math.sin(a) * 1.5, -.25], .1, .1); }
          for (const s of [-1, 1]) usa(corn).viga([W / 2 + s * 8.6, 2.9, .1], [W / 2, 6.3, .1], .32, .34);
        });
      });
      // pabellones de las esquinas
      for (const x0 of [0, W - PB]) q.con(x0, 0, .7, 0, t => {
        const vent = (x, y, w, h) => ({ x, y, w, h, arco: 1, d: .45, fondo: vit, aro: ladF, anchoAro: .28 });
        const fondo = -6.6;
        const nivel = (y, h, v, est) => { // frente, dos costados y espalda
          const lado = v.map(k => ({ ...k, x: 3.3 }));
          usa(est);
          o.con(0, y, 0, 0, a => a.muro(PB, h, v));
          o.con(PB, y, 0, -90, a => a.muro(-fondo, h, lado));
          o.con(0, y, fondo, 90, a => a.muro(-fondo, h, lado));
          o.cara([[0, y, fondo], [PB, y, fondo], [PB, y + h, fondo], [0, y + h, fondo]], 0, [0, 0, -1]);
        };
        const P = rect(0, PB, fondo, 0);
        nivel(0, 7.6, [], lad);
        usa(ladF).losa(P, 0, .75, .2).losa(P, 2.1, 2.35, .1).losa(P, 4.2, 4.45, .1).losa(P, 6.2, 6.45, .1).losa(P, 7.4, 8, .32);
        nivel(7.6, 6, [vent(PB / 2, 1.2, 1.5, 3.7)], lad);
        usa(ladF).losa(P, 12.7, 13.1, .2).losa(P, 13.1, 13.6, .45).losa(P, 13.6, 14.3, .75);
        usa(ladF).tapa(crecer(P, .75), 14.3);
        nivel(14.3, 7.2, [{ x: PB / 2, y: 1.3, w: 1.05, h: 3.7, arco: 1, d: .5, fondo: negro, aro: corn, anchoAro: .22 }], oliva);
        usa(corn).losa(P, 21, 21.35, .25).losa(P, 21.35, 21.8, .5).tapa(crecer(P, .5), 21.8);
        // transición acampanada, cuerpo octogonal, domo bajo y cruz
        const cx = PB / 2, cz = fondo / 2, oc = octo(cx, cz, 2.35), cu = [[3, 1.35], [1.35, 3], [-1.35, 3], [-3, 1.35], [-3, -1.35], [-1.35, -3], [1.35, -3], [3, -1.35]].map(p => [cx + p[0], cz + p[1]]);
        usa(oliva).trama([cu.map(p => [p[0], 21.8, p[1]]), oc.map(p => [p[0], 23.6, p[1]])]);
        octogono(usa(oliva), cx, 23.6, cz, 2.35, 4.7, i => i % 2 ? [] : [{ x: .97, y: .9, w: .85, h: 2.6, arco: 1, d: .4, fondo: negro, aro: corn, anchoAro: .16 }]);
        usa(corn).losa(oc, 28.1, 28.4, .25).losa(oc, 28.4, 28.7, .45).tapa(octo(cx, cz, 2.8), 28.7);
        domoNervado(o, cx, 28.7, cz, 2.5, 1.7, 8, ALUM, (r, y) => {
          o.pintar(ALUM, 0, .45, .5).torno(cx, y - .15, cz, [[.4, 0], [.4, .5], [.18, .7], [.05, 1]], 8);
          usa(corn).cruz(cx, y + .8, cz, 1.3);
        });
      });
      // reja de hierro del atrio
      o.pintar(0x1f1f20, 0, .6, .4);
      for (let i = 0; i <= 74; i++) { const x = .4 + i * .388; if (Math.abs(x - W / 2) > 2) q.caja(x, .1, 3.4, .045, 2, .045); }
      for (const y of [.35, 1.8]) for (const [a, b] of [[.4, W / 2 - 2], [W / 2 + 2, W - .4]]) q.caja((a + b) / 2, y, 3.4, b - a, .06, .06, false);
      o.pintar(0x9d978c, TIPO.placa, .85).caja(W / 2, -4, 1.9, W + .6, 4.1, 3.6);
    });

    // --- torre central con relojes, domo y linterna
    const cx = -6.8, L = 5.75;
    const cu = [[6.9, 3.1], [3.1, 6.9], [-3.1, 6.9], [-6.9, 3.1], [-6.9, -3.1], [-3.1, -6.9], [3.1, -6.9], [6.9, -3.1]].map(p => [cx + p[0], p[1]]);
    usa(oliva).muros(rect(-13.8, -.5, -9, 9), 14, 21.4).tapa(rect(-13.8, -.5, -R + PB, R - PB), 21.4);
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
      o.pintar(ALUM, TIPO.lamina, .42, .55).torno(cx, y + 2.7, 0, [[1.5, 0], [1.2, .5], [.6, 1], [.12, 1.25]], 8, false, 22.5);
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
  const PLAZA = [[1746.4, 41.4], [1667.6, 32.3], [1662.6, 108.7], [1737, 118.4]];
  const ESTATUA = [1719.6, 81.1];
  function plaza(o, suelo) {
    // piso tendido sobre el terreno; coordenadas del dibujo relativas a la estatua y a su rumbo
    const g = (276 - 90) * GRADO, c = Math.cos(g), s = Math.sin(g), n = 34;
    o.lugar(0, 0, 0).pintar(0x8a6152, TIPO.plaza, .88);
    const [A, B, C, D] = PLAZA, base = o.n;
    const p = (u, v) => [0, 1].map(k => (A[k] * (1 - u) + B[k] * u) * (1 - v) + (D[k] * (1 - u) + C[k] * u) * v);
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const [x, z] = p(i / n, j / n), dx = x - ESTATUA[0], dz = z - ESTATUA[1], e = 1.5;
      const nx = suelo(x - e, z) - suelo(x + e, z), nz = suelo(x, z - e) - suelo(x, z + e), l = Math.hypot(nx, 2 * e, nz);
      o.vert([x, suelo(x, z) + .44, z], [nx / l, 2 * e / l, nz / l], dx * c + dz * s, -dx * s + dz * c);
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = base + j * (n + 1) + i;
      o.tri(k, k + 1, k + n + 2);
      o.tri(k, k + n + 2, k + n + 1);
    }
    // sardinel perimetral
    o.pintar(0x9a978f, TIPO.placa, .85);
    for (let e = 0; e < 4; e++) {
      const a = PLAZA[e], b = PLAZA[(e + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.ceil(L / 4);
      for (let i = 0; i < m; i++) {
        const q = t => { const x = a[0] + (b[0] - a[0]) * t / m, z = a[1] + (b[1] - a[1]) * t / m; return [x, suelo(x, z) + .32, z]; };
        o.viga(q(i), q(i + 1), .35, .34);
      }
    }
    // bancas de concreto en los costados
    for (const [a, b] of [[A, B], [D, C]]) for (let i = 1; i < 9; i++) {
      const t = i / 9, sx = a === A ? 1 : -1, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t + sx * 4.2;
      o.lugar(x, suelo(x, z) + .44, z, 96.5).pintar(0xb3afa5, TIPO.placa, .8).caja(0, .35, 0, 3.2, .16, .55, false).caja(-1.2, -.3, 0, .3, .7, .45).caja(1.2, -.3, 0, .3, .7, .45);
    }
    // astas detrás de la estatua, en arco (nueve, según fotos)
    const y0 = suelo(...ESTATUA);
    o.lugar(ESTATUA[0], y0, ESTATUA[1], 276);
    for (let i = 0; i < 9; i++) {
      const a = (180 - 52 + i * 13) * GRADO, x = Math.cos(a) * 12.4, z = Math.sin(a) * 12.4, w = o.mundo(x, z), y = suelo(...w) + .44 - y0;
      o.pintar(0x3b3d3f, 0, .5, .5).torno(x, y - .4, z, [[.28, 0], [.28, .7], [.11, .75], [.075, 11.4], [.0, 11.45]], 8);
      o.pintar(0x8a7a40, 0, .35, .8).torno(x, y + 11, z, [[0, 0], [.13, .1], [.13, .2], [0, .32]], 8);
      const col = [0, [0xd9b400, 0x1f3f86, 0xb3202a], 0, [0x2f7a4a, 0x2f7a4a, 0x2f7a4a], 0, [0xb3202a, 0xd9a400, 0xb3202a], 0, [0xd9b400, 0x1f3f86, 0xb3202a], 0][i];
      if (col) col.forEach((k, j) => o.pintar(k, 0, .9).manto((u, v) => { // paño caído, sin viento
        const ancho = .5 + v * .1;
        return [x - .1 - (j + u) / 3 * ancho, y + 10.6 - v * 2.7 - (j + u) / 3 * .75, z + Math.sin((j + u) * 3.3 + v * 1.4) * .11 * (1 - v * .3)];
      }, 4, 8));
    }
  }

  // ---------------------------------------------------------------- Bolívar Desnudo (x hacia el frente, y = 0 en la cara superior de la base)
  function bolivarDesnudo(o) {
    const patas = [], cola = [], crin = [], pelo = [], fuego = [];
    // caballo: manos recogidas y patas estiradas atrás
    const pata = (...p) => { for (let i = 1; i < p.length; i++) patas.push(cap(p[i - 1][0], p[i][0], p[i - 1][1], p[i][1])); };
    pata([[2.75, 5.35, .42], .4], [[3.75, 5.42, .5], .21], [[3.62, 4.72, .5], .125], [[3.36, 4.45, .5], .14]);
    pata([[3.36, 4.45, .5], .13], [[3.16, 4.42, .5], .16]);
    pata([[2.6, 5.2, -.42], .4], [[3.5, 4.98, -.54], .2], [[3.12, 4.44, -.52], .12], [[2.86, 4.34, -.52], .15]);
    pata([[-.95, 5.6, .4], .56], [[-.95, 4.98, .52], .33], [[-1.95, 5.02, .5], .17], [[-2.6, 4.62, .5], .11], [[-2.9, 4.46, .5], .15]);
    pata([[-.8, 5.55, -.4], .56], [[-.7, 4.86, -.52], .33], [[-1.7, 4.8, -.5], .17], [[-2.3, 4.42, -.5], .11], [[-2.58, 4.26, -.5], .15]);
    for (let i = 0; i < 9; i++) {
      const z = (i - 4) * .1, d = Math.sin(i * 2.3) * .22;
      cola.push(cap([-1.5, 6.12, z * .3], [-2.25, 6.15 + d * .4, z], .13, .11), cap([-2.25, 6.15 + d * .4, z], [-2.95, 5.72 + d, z * 1.6], .11, .08), cap([-2.95, 5.72 + d, z * 1.6], [-3.45 - d * .6, 5.28 + d * 1.3, z * 1.9], .08, .025));
    }
    for (let i = 0; i < 9; i++) {
      const t = i / 8, x = 3.72 - t * 1.15, y = 7.18 - t * .42, s = i % 2 ? 1 : -1;
      crin.push(cap([x, y, 0], [x - .42, y + .1 - t * .05, .12 * s], .13, .08), cap([x - .42, y + .1, .12 * s], [x - .82, y - .06, .2 * s], .08, .025));
    }
    const caballo = [
      eli([2.35, 5.62, 0], [1.02, .92, .66]), eli([1.15, 5.45, 0], [1.4, .78, .7]), eli([-.65, 5.72, 0], [1.08, .86, .72]),
      cap([2.6, 6, 0], [3.72, 6.86, 0], .62, .35), cap([3.75, 6.92, 0], [4.72, 6.36, 0], .31, .185),
      eli([4.02, 6.62, 0], [.36, .3, .2]), eli([4.84, 6.27, 0], [.2, .17, .17]), cap([4.35, 6.38, 0], [4.72, 6.12, 0], .12, .09),
      cap([3.62, 7.12, .14], [3.55, 7.44, .19], .08, .025), cap([3.62, 7.12, -.14], [3.55, 7.44, -.19], .08, .025), ...patas
    ];
    // jinete: tronco inclinado, brazo derecho con la antorcha, izquierdo recogido
    const jinete = [
      eli([1.42, 6.42, 0], [.42, .4, .44]), cap([1.55, 6.55, 0], [2.55, 7.08, 0], .36, .42), eli([2.62, 7.14, 0], [.5, .42, .6]),
      cap([2.78, 7.28, -.5], [2.78, 7.28, .5], .22), eli([2.25, 7.2, .22], [.5, .2, .24]), eli([2.25, 7.2, -.22], [.5, .2, .24]),
      cap([2.95, 7.4, 0], [3.28, 7.66, 0], .17, .15),
      eli([3.42, 7.93, 0], [.29, .33, .23]), cap([3.5, 7.78, 0], [3.68, 7.7, 0], .14, .09), cap([3.68, 7.98, 0], [3.76, 7.86, 0], .045, .05), cap([3.6, 8.04, -.1], [3.6, 8.04, .1], .07),
      cap([2.82, 7.3, .56], [3.72, 7.6, .66], .21, .15), cap([3.72, 7.6, .66], [4.62, 7.98, .56], .15, .1), eli([4.78, 8.05, .55], [.17, .15, .14]),
      cap([2.74, 7.22, -.6], [2.12, 6.62, -.88], .2, .15), cap([2.12, 6.62, -.88], [2.98, 6.78, -.48], .15, .1), eli([3.08, 6.82, -.44], [.15, .15, .14])
    ];
    const piernas = [];
    for (const s of [-1, 1]) piernas.push(cap([1.4, 6.3, .3 * s], [2.2, 5.72, .8 * s], .34, .22), cap([2.2, 5.72, .8 * s], [1.55, 5.26, .86 * s], .2, .19), cap([1.55, 5.26, .86 * s], [.85, 4.9, .84 * s], .18, .1), cap([.85, 4.9, .84 * s], [.55, 4.66, .86 * s], .1, .07));
    for (let i = 0; i < 8; i++) { const a = i / 7 * 2 - 1; pelo.push(cap([3.4, 8.18, a * .14], [3.08, 8.1 - Math.abs(a) * .2, a * .26], .09, .05)); }
    // llama de la antorcha, barrida hacia atrás
    fuego.push(cap([4.72, 7.95, .55], [4.95, 8.2, .55], .1, .16), eli([5.35, 8.42, .55], [.5, .3, .3]), eli([5.75, 8.5, .55], [.24, .24, .2]));
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2, z = .55 + Math.sin(a) * .26, y = 8.45 + Math.cos(a) * .22, f = .5 + .5 * Math.sin(i * 1.9);
      fuego.push(cap([5.75, y, z], [5, y + .12 * f, z + .05], .13, .13), cap([5, y + .12 * f, z + .05], [4.2 - f * .35, y + .2 + f * .16, z * 1.02], .12, .025));
    }
    const m = esculpir([
      { k: .34, p: caballo }, { k: .07, p: cola }, { k: .06, p: crin }, { k: .17, p: jinete }, { k: .16, p: piernas }, { k: .05, p: pelo }, { k: .08, p: fuego }
    ], .06, [-3.9, 4, -1.5], [6.3, 9.2, 1.5]);
    o.pintar(0x78715f, 0, .5, .5, .16);
    ponerEscultura(o, m);

    // cuatro banderas acanaladas que sostienen el grupo
    const mz = (a, b, t) => a + (b - a) * t;
    const bandera = (A, B, C, D, amp, panza, z0, fase) => { // A-B borde delantero (arriba-abajo), D-C borde trasero
      const f = grueso => (u, v) => {
        const w = u * u * (3 - 2 * u);
        const x = mz(mz(A[0], B[0], v), mz(D[0], C[0], v), u) - Math.sin(v * Math.PI) * .25 * u;
        const y = mz(mz(A[1], B[1], v), mz(D[1], C[1], v), u) - Math.sin(u * Math.PI) * .38 * (1 - v * .6) + Math.sin(u * 5 + v * 3 + fase) * .1 * u;
        const cu = Math.pow(Math.sin(Math.PI * Math.min(1, .12 + u * .8)), .8);
        const z = z0 * (1 - v * .72) + panza * cu * (1 - v * .75) + Math.sin(u * 6.5 + v * 2 + fase) * .2 * w * (1 - v * .5);
        const canal = Math.sin(v * 17 * Math.PI) * amp * (.35 + .65 * (1 - v * .3));
        return [x, y, z + (canal + grueso) * Math.sign(panza)];
      };
      o.manto(f(.05), 34, 102).manto(f(-.05), 22, 34);
    };
    o.pintar(0x716a59, 0, .54, .5, .14);
    bandera([2.95, 3.95], [1.0, -.05], [-.75, -.05], [-3.0, 1.75], .045, .62, .2, 0);
    bandera([2.8, 4.05], [.95, -.05], [-.7, -.05], [-3.2, 2.1], .045, -.62, -.2, 1.1);
    bandera([2.7, 4.25], [1.9, 3.1], [-2.6, 2.35], [-3.85, 3.6], .05, .7, .28, 2);
    bandera([2.6, 4.3], [1.8, 3.1], [-2.9, 2.5], [-3.6, 3.95], .05, -.7, -.28, .6);
    // núcleo macizo entre los paños y pliegues bajo el vientre
    o.trama([[-1.1, -.1, .22, .5], [-1.0, 1.4, .3, .8], [-1.2, 2.7, .42, 1.2], [-.6, 4, .4, 1.5], [.1, 4.75, .25, 1.0]].map(([x, y, w, l], i) => anillo(0, 0, 1, 14).map(p => [x + [.95, 1.0, 1.3, 1.1, .8][i] + p[0] * l, y, p[1] * w])), true);
    for (let i = 0; i < 7; i++) {
      const z = (i - 3) * .17;
      o.manto((u, v) => { const a = v * Math.PI * 2, r = .17 * Math.sin(Math.PI * clamp(u * .9 + .08, 0, 1)); return [3.0 - u * 5.4, 4.32 + Math.sin(u * 5 + i) * .12 + u * .06 + Math.cos(a) * r, z * (1 + u * .6) + Math.sin(a) * r]; }, 18, 8);
    }
  }
  function baseBolivar(o) {
    o.pintar(0xa9a79f, TIPO.placa, .75, 0, .10).caja(0, -2.5, 0, 10, 4.35, 5).pintar(0x9b9991, TIPO.placa, .7).caja(0, 1.85, 0, 10.2, .15, 5.2, false);
  }

  // ---------------------------------------------------------------- Viaducto César Gaviria Trujillo
  const EJE = { a: [2563.6, -50.5], u: [.33, -.944], pilonos: [113.4, 325], ini: -2, fin: 440 };
  function viaducto(o, suelo, alto) {
    const [ux, uz] = EJE.u, rumbo = Math.atan2(ux, -uz) / GRADO;
    const g = s => suelo(EJE.a[0] + ux * s, EJE.a[1] + uz * s);
    o.lugar(EJE.a[0], 0, EJE.a[1], rumbo);
    const conc = estilo(CONC, TIPO.concreto, .88, 0, .32), rojo = estilo(0xa5282b, 0, .55, .2, .05), malla = estilo(0xb7babb, 0, .55, .35, .04);
    const usa = t => { o.t = t; return o; };
    const paso = 5.5, N = Math.round((EJE.fin - EJE.ini) / paso), S = i => EJE.ini + (EJE.fin - EJE.ini) * i / N;
    // tablero: losa, vigas de borde rojas, viguetas y ménsulas
    for (let i = 0; i < N; i++) {
      const a = S(i), b = S(i + 1), ya = alto(a), yb = alto(b);
      const v = (z, dy, w, h) => o.viga([a, ya + dy, z], [b, yb + dy, z], w, h);
      usa(conc);
      v(0, -.5, 26.2, .42);
      for (const z of [-13.2, 13.2]) {
        usa(rojo);
        v(z, -1.55, .32, 2.1);
        v(z, -2.62, .8, .14);
        v(z, -.5, .8, .14);
        usa(conc);
        v(z * .955, -.12, 2.5, .3); // andén
        o.pintar(0xd6ab22, 0, .5, .3);
        v(z * .83, .55, .1, .3);
        o.pintar(0xa5282b, 0, .55, .3);
        v(z * 1.012, 1.02, .08, .08);
        v(z * 1.012, .6, .05, .05);
      }
      usa(rojo).viga([a, ya - 1.5, -13], [a, ya - 1.5, 13], .3, 1.3);
      if (i % 2) o.viga([a, ya - 2.3, 0], [b, yb - 2.3, 0], .4, .2);
      // mamparas metálicas inclinadas hacia adentro
      usa(malla);
      for (const s of [-1, 1]) {
        const p = (q, y, h) => [q, y + h, s * (13.35 - h * .33)];
        for (let k = 0; k < 4; k++) { const q = a + (b - a) * k / 4, y = ya + (yb - ya) * k / 4; o.viga(p(q, y, .05), p(q, y, 2.7), k ? .05 : .11, k ? .05 : .11); }
        for (const h of [.45, .9, 1.35, 1.8, 2.25, 2.7]) o.viga(p(a, ya, h), p(b, yb, h), .1, h > 2.6 ? .1 : .045);
      }
      for (const z of [-10.95, 10.95]) o.pintar(0xd6ab22, 0, .5, .3).caja(a, ya, z, .1, .72, .1);
    }
    // pilonos en forma de diamante
    for (const sp of EJE.pilonos) {
      const yt = alto(sp), pie = Math.min(g(sp - 3), g(sp + 3)) - 3, cima = yt + 56, codo = yt - 4;
      const sec = (y, z, a, b) => { // sección achaflanada
        const c = .5;
        return [[-a, -b + c], [-a + c, -b], [a - c, -b], [a, -b + c], [a, b - c], [a - c, b], [-a + c, b], [-a, b - c]].map(p => [sp + p[0], y, z + p[1]]);
      };
      usa(conc);
      for (const l of [-1, 1]) {
        const z = y => y > codo ? (15.9 - (y - codo) / (cima - 8 - codo) * 13.9) : 5.4 + (y - pie) / (codo - pie) * 10.5;
        o.trama([pie, codo].map((y, i) => sec(y, l * z(y), 2.6 - i * .2, 1.75 - i * .1)));
        o.trama([sec(codo, l * z(codo), 2.4, 1.65), sec(codo + 3, l * z(codo + 3), 2.35, 1.6), sec(cima - 8, l * 2, 2.1, 1.5)]);
        o.caja(sp, pie - 4, l * 5.4, 9, 4.6, 7);
      }
      o.trama([[cima - 9.4, 3.35, 1.0], [cima - 6, 3.1, 1.05], [cima, 2.7, 1]].map(([y, b, q]) => sec(y, 0, 2.1 * q, b)), true);
      o.viga([sp, codo + .2, -15.5], [sp, codo + .2, 15.5], 3, 2.2);
      o.caja(sp, pie - 1.5, 0, 6, 2, 12);
      // emblema romboidal en las dos caras de la corona
      for (const e of [-1, 1]) for (const [r, d, k] of [[1.9, .06, 0xd2501e], [1.0, .1, 0xe9e4d6], [.55, .14, 0xd2501e]]) {
        o.pintar(k, 0, .6, 0, .35);
        const x = sp + e * (2.13 + d), y = cima - 4.2;
        o.cara([[x, y - r * 1.25, 0], [x, y, r], [x, y + r * 1.25, 0], [x, y, -r]], 0, [e, 0, 0]);
      }
      o.pintar(0xd6281e, TIPO.luz, .5, 0, .9).caja(sp, cima, 0, .5, .5, .5);
      // tirantes: nueve por pierna y por lado
      for (let i = 1; i <= 9; i++) for (const q of [-1, 1]) for (const l of [-1, 1]) {
        const y = cima - 7 - (9 - i) * 2.55, z = l * (15.9 - (y - codo) / (cima - 8 - codo) * 13.9 + .9), d = sp + q * (6 + i * 10.95);
        const A = [sp + q * 1.9, y, Math.abs(z) < 1.4 ? l * 1.4 : z], B = [d, alto(clamp(d, EJE.ini, EJE.fin)) + .1, l * 13.2];
        o.pintar(0xe6e6e0, 0, .5, .05, .22).tubo(A, B, .13, .13, 5);
        o.pintar(0x4b4d4e, 0, .6, .4).tubo(B, [B[0] + (A[0] - B[0]) * .035, B[1] + (A[1] - B[1]) * .035, B[2] + (A[2] - B[2]) * .035], .24, .2, 6);
      }
    }
  }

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
  const PILONAS = [[1705.9, 967.2], [1806.9, 1136.1], [1949.2, 1344.4], [2139.2, 1435.9], [2518.5, 1610.6], [2548.8, 1625.6], [2652, 1675.9], [2671.2, 1685.2], [2871.9, 1782.5], [3164.5, 1924.4], [3446.6, 2061.1], [3774.1, 2219.9], [3972.1, 2315.8], [4208.6, 2430.5]];
  const ESTACIONES = [
    { p: [[1527, 677.4], [1502.2, 674.2], [1504.8, 655], [1547.4, 660.6], [1545, 679.8], [1538.8, 679], [1540.8, 682.6], [1532.8, 687.4]], c: [1535.5, 669.5] },
    { p: [[1900.6, 1338.4], [1901.4, 1331], [1909.8, 1332], [1910.6, 1326.6], [1916.6, 1312.8], [1929, 1320.2], [1939.8, 1325.2], [1943.8, 1336.4], [1939.8, 1345.4], [1930.2, 1344.4], [1909.2, 1341.4]], c: [1923.3, 1330.6] },
    { p: [[2607, 1683], [2616.2, 1665], [2604.6, 1659.2], [2609.2, 1650], [2620.8, 1655.8], [2626, 1645.6], [2642, 1653.6], [2637.2, 1663.2], [2644, 1666.6], [2640, 1674.4], [2633.2, 1671], [2632.2, 1673], [2650.8, 1682.4], [2641.6, 1700.4]], c: [2627.6, 1664] },
    { p: [[4297, 2453.4], [4292.6, 2474], [4262.4, 2467.6], [4263.6, 2461.8], [4254.6, 2458.2], [4258.6, 2450], [4265.6, 2452.6], [4266.8, 2447]], c: [4274.4, 2462.4] }
  ];
  // Alturas de cable: no hay dato por pilona; se resuelven para librar el terreno dentro del rango publicado (7 a 52 m)
  function trazarCable(suelo) {
    const orden = (p) => p[0] + p[1];
    const A = [...PILONAS.map(p => ({ x: p[0], z: p[1], h: 15 })), ...ESTACIONES.map((e, i) => ({ x: e.c[0], z: e.c[1], h: 10.8, est: i + 1 }))].sort((a, b) => orden([a.x, a.z]) - orden([b.x, b.z]));
    for (const a of A) { a.g = suelo(a.x, a.z); a.y = a.g + a.h; }
    const flecha = L => L * .02;
    for (let it = 0; it < 60; it++) for (let i = 1; i < A.length; i++) {
      const a = A[i - 1], b = A[i], L = Math.hypot(b.x - a.x, b.z - a.z);
      for (let t = .08; t < .95; t += .06) {
        const y = a.y + (b.y - a.y) * t - 4 * flecha(L) * t * (1 - t), f = suelo(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t) + 12.5 - y;
        if (f <= 0) continue;
        if (!a.est) a.y = Math.min(a.g + 52, a.y + f * (1 - t) * 1.2);
        if (!b.est) b.y = Math.min(b.g + 52, b.y + f * t * 1.2);
      }
    }
    const ruta = [];
    for (let i = 1; i < A.length; i++) {
      const a = A[i - 1], b = A[i], L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(2, Math.ceil(L / 14));
      for (let j = i > 1 ? 1 : 0; j <= n; j++) { const t = j / n; ruta.push([a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - 4 * flecha(L) * t * (1 - t), a.z + (b.z - a.z) * t]); }
    }
    return { apoyos: A, ruta };
  }
  function pilonaCable(o, h) { // x local a lo largo del cable; h: altura del cable
    o.pintar(0xc9cccc, 0, .5, .35, .04);
    const p = [[1.25, 0], [1.25, .12], [1.0, .14]];
    const tr = Math.max(2, Math.round(h / 9));
    for (let i = 0; i < tr; i++) { const r = 1 - i * .5 / tr, y = i * h / tr, y1 = (i + 1) * h / tr - .5; p.push([r, y + .2], [r - .3 / tr, y1 - .25], [r + .08, y1 - .22], [r + .08, y1 - .08], [r - .4 / tr, y1]); }
    o.torno(0, 0, 0, p, 18);
    o.pintar(0x9f9c94, TIPO.concreto, .9).torno(0, -4, 0, [[1.9, 0], [1.9, 4.6], [1.5, 4.9], [0, 4.9]], 20);
    o.pintar(0x8b9092, 0, .55, .45);
    o.viga([0, h + .15, -3.5], [0, h + .15, 3.5], .55, .6);
    for (const s of [-1, 1]) {
      o.viga([-3, h - .45, s * 2.6], [3, h - .45, s * 2.6], .12, .3);
      o.viga([0, h + .2, s * 2.6], [0, h - .5, s * 2.6], .4, .3);
      o.viga([-2.6, h - .9, s * 3.4], [2.6, h - .9, s * 3.4], .7, .06); // pasarela
      o.viga([-2.6, h + .1, s * 3.75], [2.6, h + .1, s * 3.75], .04, .04);
      for (const e of [-2.6, 0, 2.6]) o.viga([e, h - .9, s * 3.75], [e, h + .1, s * 3.75], .04, .04);
      o.pintar(0x3a3d3f, 0, .6, .3);
      for (let i = 0; i < 6; i++) o.tubo([-2.5 + i, h - .3, s * 2.6 - .07], [-2.5 + i, h - .3, s * 2.6 + .07], .27, .27, 10, true);
      o.pintar(0x8b9092, 0, .55, .45);
    }
    o.viga([.0, h + .4, -3.1], [0, h + 1.7, -2.2], .14, .14).viga([0, h + .4, 3.1], [0, h + 1.7, 2.2], .14, .14).viga([0, h + 1.7, -2.3], [0, h + 1.7, 2.3], .16, .16);
    o.pintar(0x777b7d, 0, .6, .4); // escalera
    for (const s of [-.22, .22]) o.tubo([1.08, .4, s], [.62, h - .6, s], .03, .03, 4);
    for (let y = .8; y < h - .8; y += .6) { const x = 1.08 - .46 * y / h; o.tubo([x, y, -.22], [x, y, .22], .02, .02, 3); }
  }
  function salida(P, giro) { // distancia del origen al borde del polígono en una dirección
    const dx = Math.cos(giro * GRADO), dz = Math.sin(giro * GRADO);
    let r = 0;
    P.forEach((p, i) => {
      const q = P[(i + 1) % P.length], ex = q[0] - p[0], ez = q[1] - p[1], D = dx * ez - dz * ex;
      if (Math.abs(D) < 1e-6) return;
      const t = (p[0] * ez - p[1] * ex) / D, u = (p[0] * dz - p[1] * dx) / D;
      if (t > 0 && u >= 0 && u <= 1) r = Math.max(r, t);
    });
    return r;
  }
  function estacion(o, e, a, dirs, suelo) { // marco del mundo con origen en el apoyo; a.y es la altura del cable
    const P = e.p.map(p => [p[0] - a.x, p[1] - a.z]), min = Math.min(...e.p.map(p => suelo(...p))) - a.g - 1.5;
    const y0 = a.y - a.g - 5.6, y1 = y0 + 9.4;
    zocalo(o, P, min, .15, 0x9d9a92);
    // primer nivel abierto sobre columnas, con núcleo oscuro
    o.pintar(0x2e3133, TIPO.panel, .75, .1, .1).muros(crecer(P, -3.2), 0, y0);
    o.pintar(0xa7a49b, TIPO.concreto, .9);
    const q = crecer(P, -.9);
    q.forEach((p, i) => {
      const r = q[(i + 1) % q.length], L = Math.hypot(r[0] - p[0], r[1] - p[1]), n = Math.max(1, Math.round(L / 7));
      for (let j = 0; j < n; j++) o.caja(p[0] + (r[0] - p[0]) * j / n, min, p[1] + (r[1] - p[1]) * j / n, .8, y0 - min, .8);
    });
    o.pintar(0xb9b8b2, TIPO.concreto, .85).losa(P, y0 - .5, y0 + .1, .25).tapa(P, y0 + .05).tapa(crecer(P, .25), y0 - .48, false);
    // caja superior de paneles claros con franja de vidrio
    o.pintar(0x2b3438, TIPO.cortina, .12, .5, .6, .6).muros(crecer(P, -.25), y0, y1);
    o.pintar(0xc9cccb, TIPO.panel, .55, .15, .05).losa(P, y0 + 3.3, y1 + 1.1, .2).losa(P, y0 + .1, y0 + 1, .2);
    o.pintar(0xb4b7b7, TIPO.corrugado, .6, .3).tapa(P, y1 + .3);
    equipos(o, 0, 0, y1 + .3, [[-3, 2, 3, 1.4, 2.2], [3, -1, 2.2, 1.1, 2.2]]);
    // boca del cable: marquesina corrugada sobre columnas y mecanismo
    for (const g of dirs) o.con(0, 0, 0, g, () => {
      const yc = a.y - a.g, r0 = salida(P, g) - 1.5, l = r0 + 12; // distancia del eje al borde del edificio
      if (r0 > 40) return;
      o.pintar(0x8b9092, TIPO.corrugado, .6, .35).cara([[r0, yc + 2.6, -5.4], [l, yc + 3.6, -5.4], [l, yc + 3.6, 5.4], [r0, yc + 2.6, 5.4]], [[0, 0], [12, 0], [12, 11], [0, 11]], [0, 1, 0]);
      for (const s of [-1, 1]) {
        o.cara([[r0, yc + 2.6, 5.4 * s], [l, yc + 3.6, 5.4 * s], [l - 2.6, yc - .6, 5.4 * s], [r0, yc - 1, 5.4 * s]], [[0, 3.6], [12, 4.6], [9.4, .4], [0, 0]], [0, 0, s]);
        o.pintar(0x5d6163, 0, .55, .4).viga([r0 - 3, yc + .3, 2.6 * s], [l + 1.5, yc + .3, 2.6 * s], .3, .4);
        for (let i = 0; i < 12; i++) o.pintar(0x2d2f30, 0, .6, .3).tubo([r0 + .5 + i * 1.05, yc - .25, 2.6 * s - .09], [r0 + .5 + i * 1.05, yc - .25, 2.6 * s + .09], .32, .32, 10, true);
        o.pintar(0x8b9092, TIPO.corrugado, .6, .35);
      }
      o.pintar(0x4d5153, 0, .7, .3).caja(r0 + 4.5, yc - 6.2, 0, 11, .35, 10.2, false); // andén
      const w = o.mundo(r0 + 7, 0), gy = suelo(...w) - a.g;
      o.pintar(0xa7a49b, TIPO.concreto, .9).caja(r0 + 7, gy - 2, 0, 1.6, yc - 6.2 - gy + 2, 2.6);
      o.pintar(0xfff0d0, TIPO.luz, .5, 0, .35).caja(l - 4, yc + 2.9, 0, .2, .08, 6, false);
    });
  }
  function cabina() {
    const o = new Obra(), aro = (y, a, b) => {
      const q = [], r = .28;
      for (const [sx, sz, f] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) for (let i = 0; i <= 3; i++) { const g = (f + i * 30) * GRADO; q.push([sx * (a - r) + Math.cos(g) * r, y, sz * (b - r) + Math.sin(g) * r]); }
      return q;
    };
    const verde = [0x14864e, 0, .32, .1, .04];
    o.pintar(...verde).trama([[-5.05, .82], [-4.9, .98], [-4.12, 1.18]].map(([y, r]) => aro(y, r, r * .94)), true);
    o.pintar(0x2b2628, 0, .08, .45, 0).trama([[-4.12, 1.15], [-4.0, 1.165], [-3.06, 1.03]].map(([y, r]) => aro(y, r, r * .94)));
    o.pintar(0xffe2b0, TIPO.luz, .5, 0, .22).trama([[-3.12, .9], [-3.1, .9]].map(([y, r]) => aro(y, r, r * .94)), true);
    o.pintar(...verde).trama([[-3.06, 1.06], [-2.82, 1.0], [-2.7, .84]].map(([y, r]) => aro(y, r, r * .94)), true);
    for (const x of [-1, 1]) for (const z of [-1, 1]) o.viga([x * 1.08, -4.14, z * 1.0], [x * .95, -3.02, z * .88], .15, .15);
    for (const y of [-4.35, -4.5, -4.65]) for (const s of [-1, 1]) { const r = 1.0 + (y + 4.9) * .25; o.pintar(0x1a9a5b, 0, .35, .1).caja(0, y, s * r * .95, 1.5, .05, .06, false).caja(s * r, y, 0, .06, .05, 1.3, false); }
    for (const s of [-1, 1]) o.pintar(0xd7dada, 0, .35, .6).tubo([-.85, -5.0, s * 1.02], [.85, -5.0, s * 1.02], .035, .035, 6);
    o.pintar(0x20283a, TIPO.cortina, .15, .4, 0, .4).caja(-.35, -2.62, -.35, .8, .04, .6, false);
    // brazo curvo y mordaza
    o.pintar(0x9da2a3, 0, .45, .6).caja(0, -2.7, 0, 1.1, .1, .4, false);
    const B = [[0, -2.65, 0], [0, -2.2, .02], [0, -1.7, .16], [0, -1.1, .3], [0, -.55, .26], [0, -.1, .06]];
    for (let i = 1; i < B.length; i++) o.tubo(B[i - 1], B[i], .075, .075, 8);
    o.pintar(0x4c5051, 0, .5, .6).caja(0, -.16, 0, .55, .22, .2, false);
    return o.geometria();
  }

  // ---------------------------------------------------------------- Estadio
  const EST_IN = [62.2, 62.2, 62.5, 63.1, 63.9, 65.1, 66.5, 68.2, 70.4, 72.8, 75.7, 78.9, 82.6, 86.7, 91.3, 97, 101, 103, 104.4, 104.3, 103, 101, 97, 92, 88, 84.9, 81.8, 78.9, 76.5, 74.3, 72.5, 71.1, 70, 69.1, 68.4, 68, 67.9, 68, 68.2, 68.9, 70.2, 71.3, 72.9, 74.8, 77.2, 79.3, 81.7, 84.5, 87.5, 91, 95, 99, 101, 102, 102.5, 102, 101, 98, 94, 90, 85.5, 81.5, 77.9, 74.8, 72, 69.8, 67.7, 66, 64.7, 63.7, 62.9, 62.4];
  const EST_EX = [104.2, 104.3, 104.4, 104.4, 104.3, 104.3, 104.3, 104.3, 104.2, 104.6, 106, 112.6, 116.1, 118.9, 121.3, 123.2, 124.6, 125.3, 125.5, 125.3, 124.3, 122.8, 120.9, 118.2, 115.2, 111, 106, 103.6, 103.5, 104, 104.4, 104.9, 105.2, 105.4, 105.5, 105.7, 105.8, 105.8, 105.8, 105.6, 105.4, 105.1, 104.8, 104.5, 104.1, 104.4, 106, 108.9, 111.6, 114, 115.9, 117.9, 119.7, 120.4, 120.9, 121.2, 120.7, 119.3, 117.6, 116.1, 114.1, 111, 107, 103, 102.5, 102.8, 103, 103.2, 103.4, 103.7, 103.9, 104.1];
  function estadio(o, suelo) {
    const C = [-4675, 1143.5], n = 72, dir = i => { const a = i * 5 * GRADO; return [Math.cos(a), Math.sin(a)]; };
    let Y = -1e9;
    for (let i = 0; i < n; i += 2) for (const r of [0, 20, 40, 58]) { const d = dir(i); Y = Math.max(Y, suelo(C[0] + d[0] * r, C[1] + d[1] * r)); }
    Y += .25;
    o.lugar(C[0], Y, C[1]);
    const g = (i, r) => { const d = dir(i); return suelo(C[0] + d[0] * r, C[1] + d[1] * r) - Y; };
    const P = (i, r, y) => { const d = dir(i % n); return [d[0] * r, y, d[1] * r]; };
    const at = (T, i) => T[(i + n) % n];
    const ini = i => at(EST_IN, i) - 5, fin = i => at(EST_EX, i) - 5, alto = i => 2 + (fin(i) - ini(i)) * .37;
    const banda = (fa, fb, nor, uv) => { for (let i = 0; i < n; i++) o.cara([fa(i), fa(i + 1), fb(i + 1), fb(i)], uv && uv(i), nor || [0, 1, 0]); };
    // pista atlética, zona verde y cancha
    o.pintar(0x5b4a42, 0, .95).tapa(Array.from({ length: n }, (_, i) => P(i, ini(i) + .4, 0)).map(p => [p[0], p[2]]), 0);
    o.pintar(0x567f3a, TIPO.cesped, .95).tapa(Array.from({ length: n }, (_, i) => { const d = dir(i), r = Math.min(ini(i) - 9.5, 37.5 / Math.max(.01, Math.abs(d[0])), 62); return [d[0] * r, d[1] * r]; }), .05);
    o.con(0, .09, 0, 91.2, q => {
      const A = 52.35, B = 34.1, l = (x0, z0, x1, z1) => o.cara([[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]], 0, [0, 1, 0]), e = .09;
      o.pintar(0x5d8f3a, TIPO.cesped, .95);
      o.tapa(rect(-A - 1.5, A + 1.5, -B - 1.5, B + 1.5), -.01);
      o.pintar(0xf2f2ee, 0, .9);
      const H = (x0, x1, z) => q.con(0, .03, 0, 0, () => l(x0, z - e, x1, z + e)), V = (z0, z1, x) => q.con(0, .03, 0, 0, () => l(x - e, z0, x + e, z1));
      H(-A, A, -B); H(-A, A, B); V(-B, B, -A); V(-B, B, A); V(-B, B, 0);
      for (const s of [-1, 1]) {
        V(-20.15, 20.15, s * (A - 16.5)); V(-9.15, 9.15, s * (A - 5.5));
        for (const z of [-20.15, 20.15]) H(Math.min(s * A, s * (A - 16.5)), Math.max(s * A, s * (A - 16.5)), z);
        for (const z of [-9.15, 9.15]) H(Math.min(s * A, s * (A - 5.5)), Math.max(s * A, s * (A - 5.5)), z);
        for (const z of [-3.66, 3.66]) o.tubo([s * A, 0, z], [s * A, 2.44, z], .06, .06, 6);
        o.tubo([s * A, 2.44, -3.66], [s * A, 2.44, 3.66], .06, .06, 6);
      }
      for (let i = 0; i < 40; i++) { const a = i * 9 * GRADO, b = (i + 1) * 9 * GRADO; o.viga([Math.cos(a) * 9.15, .03, Math.sin(a) * 9.15], [Math.cos(b) * 9.15, .03, Math.sin(b) * 9.15], .18, .01); }
    });
    // graderías: dos anillos con colores del estadio
    const med = i => ini(i) + (fin(i) - ini(i)) * .5, ym = i => 2 + (med(i) - ini(i)) * .32;
    const tono = i => { const s = (i % n) / n; return s < .125 || s > .875 ? 0x44689f : s < .375 ? 0xb99c33 : s < .625 ? 0x44689f : 0xb99c33; };
    for (let i = 0; i < n; i++) {
      const u0 = i * 7, uv = L => [[u0, 0], [u0 + 7, 0], [u0 + 7, L], [u0, L]];
      o.pintar(tono(i), TIPO.asientos, .75);
      o.cara([P(i, ini(i), 1.9), P(i + 1, ini(i + 1), 1.9), P(i + 1, med(i + 1), ym(i + 1)), P(i, med(i), ym(i))], uv(med(i) - ini(i)), [0, 1, 0]);
      o.cara([P(i, med(i) + 1.4, ym(i) + 1.6), P(i + 1, med(i + 1) + 1.4, ym(i + 1) + 1.6), P(i + 1, fin(i + 1), alto(i + 1) + 2.4), P(i, fin(i), alto(i) + 2.4)], uv(fin(i) - med(i)), [0, 1, 0]);
    }
    o.pintar(CONC, TIPO.concreto, .9);
    banda(i => P(i, ini(i), -.2), i => P(i, ini(i), 1.95), [0, 0, 0]);
    banda(i => P(i, med(i), ym(i)), i => P(i, med(i) + 1.4, ym(i)));
    banda(i => P(i, med(i) + 1.4, ym(i)), i => P(i, med(i) + 1.4, ym(i) + 1.6), [0, 0, 0]);
    // fachada exterior: pórticos y zócalo de concreto
    const uvm = (h0, h1) => i => [[i * 9, h0(i)], [i * 9 + 9, h0(i + 1)], [i * 9 + 9, h1(i + 1)], [i * 9, h1(i)]];
    const pie = i => g(i % n, fin(i)) - 1.5, tope = i => alto(i) + 3.4;
    banda(i => P(i, fin(i), alto(i) + .2), i => P(i, fin(i), tope(i)), [0, 0, 0], uvm(i => alto(i), tope));
    o.pintar(0x4a4c4d, TIPO.panel, .85, 0, .06);
    banda(i => P(i, fin(i) - 2.4, pie(i)), i => P(i, fin(i) - 2.4, alto(i) + .3), [0, 0, 0], uvm(pie, alto));
    o.pintar(0xb5b2a9, TIPO.concreto, .9);
    for (let i = 0; i < n; i++) o.viga(P(i, fin(i) - .6, pie(i)), P(i, fin(i) - .6, alto(i) + .6), .9, 1.6);
    banda(i => P(i, fin(i) - 2.4, 5.2), i => P(i, fin(i) + .3, 5.2));
    banda(i => P(i, fin(i) + .3, 4.6), i => P(i, fin(i) + .3, 5.9), [0, 0, 0]);
    // cubierta blanca en anillo, con borde y cerchas exteriores
    const yi = 20.6, ye = 18.4, rm = i => (at(EST_IN, i) + at(EST_EX, i)) / 2;
    const uvr = (a, b) => i => [[i * 7, a], [i * 7 + 7, a], [i * 7 + 7, b], [i * 7, b]];
    o.pintar(0xe6e6e2, TIPO.lamina, .55, .12, .03);
    banda(i => P(i, at(EST_IN, i), yi), i => P(i, rm(i), yi + .5), 0, uvr(0, 20));
    banda(i => P(i, rm(i), yi + .5), i => P(i, at(EST_EX, i), ye), 0, uvr(20, 40));
    o.pintar(0xf0f0ec, 0, .6, .1, .05);
    banda(i => P(i, at(EST_IN, i), yi), i => P(i, at(EST_IN, i), yi - .9), [0, 0, 0]);
    banda(i => P(i, at(EST_EX, i), ye), i => P(i, at(EST_EX, i), ye - 1.1), [0, 0, 0]);
    o.pintar(0xb9bcbc, TIPO.corrugado, .7, .1);
    banda(i => P(i, at(EST_IN, i), yi - .5), i => P(i, at(EST_EX, i), ye - .5), [0, -1, 0], uvr(0, 40));
    o.pintar(0xdfe1e0, 0, .5, .3, .05);
    for (let i = 0; i < n; i++) {
      const a = at(EST_EX, i), b = at(EST_IN, i), y0 = g(i, a + 2.4) - .5;
      o.tubo(P(i, a + 2.4, y0), P(i, a - .4, ye + 2.2), .26, .2, 6);
      o.tubo(P(i, a - .4, ye + 2.2), P(i, rm(i), yi + 1.7), .15, .13, 5);
      o.tubo(P(i, rm(i), yi + 1.7), P(i, b + 1.5, yi + .2), .13, .1, 5);
      o.tubo(P(i, a - .4, ye + 2.2), P(i, a - 1, ye - .6), .12, .12, 5);
      o.tubo(P(i, a + 1.3, (y0 + ye) / 2 + 1), P(i, fin(i), alto(i) + 2.4), .12, .12, 5);
      o.tubo(P(i, a - 6, ye + 1.9), P(i, a - 6, ye + .4), .07, .07, 4);
    }
    for (let i = 0; i < n; i += 3) if (!(i % 18 < 4 || i % 18 > 14) || i % 2) o.pintar(0xf4f8ff, TIPO.luz, .4, 0, .12).viga(P(i, at(EST_IN, i) + .3, yi - 1.1), P(i + 1, at(EST_IN, i + 1) + .3, yi - 1.1), .3, .35);
  }
  function obelisco(o) {
    o.pintar(0x9a978f, TIPO.placa, .85).torno(0, -2, 0, [[4.6, 0], [4.6, 2.5], [3.2, 2.6], [3.2, 3.2], [0, 3.2]], 24, false);
    const n = 24, q = (r, k) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, s = r * (i % 2 ? k : 1); return [Math.cos(a) * s, Math.sin(a) * s]; });
    const sec = (y, r) => q(r, .86).map(p => [p[0], y, p[1]]);
    o.pintar(0xd3dbe1, TIPO.liso, .6, 0, .35).trama([sec(1, 1.75), sec(12, 1.4), sec(26, .95)]);
    o.pintar(0x8e3b2e, 0, .5, .3, .2).trama([sec(26, 1.05), sec(27.4, 1.0), sec(35, .06)], true);
  }

  // ---------------------------------------------------------------- Aeropuerto Matecaña
  const PISTA = [[-2305.2, -59.7], [-4234.7, 564.1]];
  const ARCO = [[-3199.8, -35], [-3190.5, -39.2], [-3179.7, -46], [-3169.3, -53.5], [-3160.9, -59.9], [-3143.9, -69], [-3127.9, -76.1], [-3103.9, -83.7], [-3080, -88.1], [-3058.6, -89.8], [-3041.7, -90], [-3021.9, -91.3]];
  function aeropuerto(o, suelo) {
    const y0 = Math.max(suelo(-3100, -10), suelo(-3040, -30), suelo(-3170, 10)) + .5;
    o.lugar(0, y0, 0);
    const A = [-3186.6, 6.8], B = [-3007.9, -49.5], cuerpo = [...ARCO, B, A];
    const min = Math.min(...cuerpo.map(p => suelo(...p))) - y0 - 2;
    zocalo(o, cuerpo, min, .1);
    // vidrio verdoso en retícula blanca, tres hileras
    o.pintar(0x6d8d85, TIPO.cortina, .1, .55, .62, .95).muros(cuerpo, .1, 13, .7);
    o.pintar(0xdcdedc, TIPO.panel, .6, .1).losa(cuerpo, 4.6, 5.3, .5).losa(cuerpo, 9, 9.5, .25);
    // cubierta larga y curva con alero profundo
    const enArco = u => { const t = u * (ARCO.length - 1), i = Math.min(ARCO.length - 2, t | 0), f = t - i; return [ARCO[i][0] + (ARCO[i + 1][0] - ARCO[i][0]) * f, ARCO[i][1] + (ARCO[i + 1][1] - ARCO[i][1]) * f]; };
    const n0 = [-.301, -.954];
    const techo = dy => (u, v) => {
      const e = -.03 + u * 1.06, a = [A[0] + (B[0] - A[0]) * e, A[1] + (B[1] - A[1]) * e], c = enArco(clamp(u, 0, 1));
      const k = -4.5 + v * (Math.hypot(c[0] - a[0], c[1] - a[1]) + 11);
      const L = Math.hypot(c[0] - a[0], c[1] - a[1]) + 6.5, t = clamp(k / L, -.2, 1.1);
      return [a[0] + n0[0] * k, 13.4 + 3.6 * Math.sin(Math.PI * clamp(t * .92 + .1, 0, 1)) - (t < .03 ? (.03 - t) * 6 : 0) + dy, a[1] + n0[1] * k];
    };
    o.pintar(0xb9babb, TIPO.lamina, .45, .4).manto(techo(.55), 40, 18, 188, 70);
    o.pintar(0xe4e5e3, 0, .7).manto(techo(0), 30, 12);
    for (const v of [0, 1]) { // canto del alero
      const f = techo(0);
      for (let i = 0; i < 40; i++) { const a = f(i / 40, v), b = f((i + 1) / 40, v); o.cara([a, b, [b[0], b[1] + .55, b[2]], [a[0], a[1] + .55, a[2]]], 0); }
    }
    o.pintar(0x1f2a3c, TIPO.cortina, .18, .5, 0, .5); // paneles solares
    for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) {
      const f = techo(.78), u = .1 + i * .09, v = .34 + j * .19;
      o.cara([f(u, v), f(u + .075, v), f(u + .075, v + .14), f(u, v + .14)], [[0, 0], [13, 0], [13, 9], [0, 9]], [0, 1, 0]);
    }
    // columnas del costado de plataforma
    o.pintar(0xe4e5e2, 0, .6, .1);
    for (let i = 0; i <= 16; i++) { const x = A[0] + (B[0] - A[0]) * i / 16 + .9, z = A[1] + (B[1] - A[1]) * i / 16 + 2.9; o.tubo([x, min, z], [x, 13.2, z], .35, .28, 10); }
    // tres muelles hacia la plataforma
    const M = [[[-3042.2, -39.1], [-3034.4, -15], [-3040.9, -13], [-3048.8, -36.9]], [[-3081.2, -27], [-3073, -2.8], [-3079.2, -.7], [-3087.5, -25]], [[-3118.6, -15.2], [-3111, 8.7], [-3117.3, 10.8], [-3125.1, -13.2]], [[-3156.6, -3.2], [-3148.6, 20.8], [-3155.3, 22.9], [-3163.2, -1.1]]];
    for (const m of M) {
      zocalo(o, m, min, .1);
      o.pintar(0x4b5052, TIPO.panel, .8).muros(m, .1, 4.4);
      o.pintar(0x6d8d85, TIPO.cortina, .1, .55, .6, .95).muros(m, 4.4, 8.2);
      o.pintar(0xdcdedc, TIPO.lamina, .55, .2).losa(m, 4.1, 4.7, .3).losa(m, 8, 8.7, .6).tapa(crecer(m, .6), 8.7);
    }
    // puentes de abordaje
    for (const [m, s] of [[M[1], 1], [M[2], 1], [M[3], 1]]) {
      const p = [(m[1][0] + m[2][0]) / 2, (m[1][1] + m[2][1]) / 2], q = [p[0] + 9 * s + 4, p[1] + 13];
      o.pintar(0xd4d7d6, TIPO.corrugado, .6, .3).viga([p[0], 6.2, p[1]], [q[0], 5.4, q[1]], 2.6, 2.7);
      o.pintar(0x5b5f61, 0, .7, .3).caja(q[0], -3, q[1], .7, 7.2, .7).pintar(0x3f7f79, 0, .6, .1).caja(q[0], 3.9, q[1], 3.8, 3.1, 3.4, false);
    }
    // pista con señalización
    const L = Math.hypot(PISTA[1][0] - PISTA[0][0], PISTA[1][1] - PISTA[0][1]), ux = (PISTA[1][0] - PISTA[0][0]) / L, uz = (PISTA[1][1] - PISTA[0][1]) / L;
    const alt = s => { let y = 0, w = 0; for (let k = -60; k <= 60; k += 15) { const t = clamp(s + k, 0, L); let m = -1e9; for (const l of [-22, 0, 22]) m = Math.max(m, suelo(PISTA[0][0] + ux * t - uz * l, PISTA[0][1] + uz * t + ux * l)); y += m; w++; } return y / w; };
    const N = 200, perfil = Array.from({ length: N + 1 }, (_, i) => alt(L * i / N));
    o.lugar(0, 0, 0).pintar(0x55585b, TIPO.pista, .92);
    const base = o.n;
    for (let i = 0; i <= N; i++) for (const l of [-24, 0, 24]) {
      const s = L * i / N, x = PISTA[0][0] + ux * s - uz * l, z = PISTA[0][1] + uz * s + ux * l;
      o.vert([x, Math.max(perfil[i], suelo(x, z)) + .22, z], [0, 1, 0], l, s);
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < 2; j++) { const k = base + i * 3 + j; o.tri(k, k + 1, k + 4); o.tri(k, k + 4, k + 3); }
    // aviones estacionados (simulados, sin aerolínea) en posiciones 9, 10 y 12 de OpenStreetMap
    for (const [a, b, franja] of [[[-3037.1, 60.8], [-3058.8, -6.4], 0x35618c], [[-3075.9, 73.3], [-3097.7, 5.7], 0x8c3b35], [[-3150.1, 108.2], [-3173.9, 29.4], 0x5a6c74]]) {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, cx = b[0] - dx * 36, cz = b[1] - dz * 36;
      let y = -1e9;
      for (const t of [-15, -4, 0, 4, 15]) y = Math.max(y, suelo(cx + dx * t, cz + dz * t));
      o.lugar(cx, y + .15, cz, Math.atan2(dx, -dz) / GRADO);
      avion(o, franja);
    }
  }
  function avion(o, franja) { // bimotor de pasillo único: 37,6 m de largo y 35,8 m de envergadura
    const R = 1.98, Y = 3.55;
    const perfil = [[-18.8, .16, 1.35], [-16.5, .75, .95], [-13, 1.4, .5], [-9, 1.86, .12], [-6, R, 0], [12.5, R, 0], [14.8, 1.86, -.06], [16.6, 1.45, -.2], [17.9, .88, -.38], [18.6, .4, -.52], [18.8, .04, -.58]];
    const en = t => { const k = t * (perfil.length - 1), i = Math.min(perfil.length - 2, k | 0), f = k - i; return perfil[i].map((v, j) => v + (perfil[i + 1][j] - v) * f); };
    o.pintar(0xecedee, 0, .32, .1, .06).manto((u, v) => { const [x, r, d] = en(u), a = v * Math.PI * 2; return [x, Y + d + Math.sin(a) * r, Math.cos(a) * r]; }, 40, 20);
    o.pintar(0x1b2126, 0, .2, .4, .0);
    for (const s of [-1, 1]) {
      for (let x = -11.5; x < 13; x += .82) o.con(x, Y + .42, s * (R * .978), 0, q => q.caja(0, 0, 0, .3, .42, .03, false));
      o.cara([[17.0, Y + .15, s * .98], [16.1, Y + .35, s * 1.32], [16.1, Y + .85, s * 1.02], [16.8, Y + .7, s * .62]], 0);
      // ala, estabilizador y motor
      o.pintar(0xc9cdd0, 0, .4, .35);
      const ala = (x0, y0, z0, c0, x1, y1, z1, c1, g) => {
        const sec = (x, y, z, c) => [[x, y, z], [x - c * .3, y + c * g, z], [x - c, y, z], [x - c * .3, y - c * g * .5, z]];
        o.trama([sec(x0, y0, s * z0, c0), sec(x1, y1, s * z1, c1)], true);
      };
      ala(4.2, Y - 1.2, 1.2, 7.2, 0, Y - .75, 6.6, 4.1, .06);
      ala(0, Y - .75, 6.6, 4.1, -5.4, Y + .15, 17.2, 1.5, .055);
      ala(-5.4, Y + .15, 17.2, 1.5, -6.3, Y + 2.2, 17.8, .7, .05);
      ala(-13.6, Y + .9, .6, 3.6, -16.6, Y + 1.4, 6.2, 1.4, .05);
      o.pintar(0xdfe2e4, 0, .35, .3).tubo([4.6, Y - 2.05, s * 5.75], [2.3, Y - 2.05, s * 5.75], 1.06, 1.05, 18).tubo([2.3, Y - 2.05, s * 5.75], [.1, Y - 1.95, s * 5.75], 1.05, .62, 18);
      o.pintar(0x202427, 0, .5, .5).tubo([4.5, Y - 2.05, s * 5.75], [4.4, Y - 2.05, s * 5.75], .92, .92, 18, true).tubo([.1, Y - 1.95, s * 5.75], [-.9, Y - 1.95, s * 5.75], .42, .12, 12);
      o.pintar(0xc9cdd0, 0, .4, .35).viga([2.6, Y - 1.05, s * 5.75], [-.6, Y - .85, s * 5.75], .25, .7);
      o.pintar(0x55595b, 0, .5, .5).tubo([-1.4, Y - 1.3, s * 3.7], [-1.4, .55, s * 3.7], .14, .12, 8);
      o.pintar(0x17181a, 0, .85);
      for (const e of [-.42, .42]) o.tubo([-1.4, .56, s * 3.7 + e - .18], [-1.4, .56, s * 3.7 + e + .18], .56, .56, 14, true);
    }
    o.pintar(franja, 0, .4, .1, .05).trama([[-12.6, Y + 1.7, 5.9], [-17.1, Y + 7.6, 1.9]].map(([x, y, c]) => [[x, y, 0], [x - c * .35, y, .19], [x - c, y, 0], [x - c * .35, y, -.19]]), true);
    o.pintar(0x55595b, 0, .5, .5).tubo([12.6, Y - 1.7, 0], [12.6, .4, 0], .1, .1, 8).pintar(0x17181a, 0, .85);
    for (const e of [-.22, .22]) o.tubo([12.6, .4, e - .1], [12.6, .4, e + .1], .4, .4, 12, true);
  }

  // ---------------------------------------------------------------- edificios públicos
  // hilera de aletas verticales de concreto a lo largo de un contorno
  function aletas(o, poli, y0, y1, paso, prof, grueso) {
    const s = signo(poli);
    poli.forEach((a, i) => {
      const b = poli[(i + 1) % poli.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / paso));
      const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, nx = dz * s, nz = -dx * s;
      for (let j = 0; j <= n; j++) {
        const t = L * j / n, x = a[0] + dx * t, z = a[1] + dz * t;
        // aleta trapezoidal: más saliente arriba
        const p = (d, y, w) => [x + nx * d + dx * w, y, z + nz * d + dz * w], g = grueso / 2;
        o.cara([p(prof * .35, y0, -g), p(prof, y1, -g), p(prof, y1, g), p(prof * .35, y0, g)], 0, [nx, -.3, nz]);
        for (const w of [-g, g]) o.cara([p(0, y0, w), p(prof * .35, y0, w), p(prof, y1, w), p(0, y1, w)], 0, [dx * w, 0, dz * w]);
      }
    });
  }
  function gobernacion(o, suelo) {
    const vol = [
      { p: [[1693.6, 663.4], [1765.2, 670.8], [1762.8, 694.8], [1691.2, 687.8]], n: 6 },
      { p: [[1712.2, 638.4], [1714.6, 616.4], [1735, 618.6], [1733, 640.4]], n: 2 },
      { p: [[1735.2, 667.8], [1738.4, 637.6], [1733.4, 636.8], [1734.4, 625.4], [1739.8, 625.8], [1740.6, 618], [1759, 619.8], [1757.4, 634], [1761.4, 634.4], [1760.2, 644.6], [1756.4, 644], [1753.6, 669.6]], n: 2 }
    ];
    const y0 = suelo(1728, 660);
    o.lugar(1728, y0, 679, 95.7);
    for (const v of vol) {
      const P = aLocal(o, v.p), min = Math.min(...v.p.map(q => suelo(...q))) - y0 - 1.5, h = 3.6, H = v.n * h, alta = v.n > 2;
      zocalo(o, P, min, .3, 0x8e8b84);
      const D = crecer(P, alta ? -2.6 : -1.6);
      o.pintar(0x2a2f33, TIPO.ventana, .15, .45, .3, .6).muros(D, .3, H - h, 3 / h);
      o.pintar(0x8e8b84, TIPO.concreto, .92);
      for (let i = 1; i < v.n; i++) o.losa(D, i * h - .3, i * h + .85, alta && i === 1 ? 2.3 : 1);
      // pilares macizos
      const C = crecer(P, -1.5);
      C.forEach((a, i) => {
        const b = C[(i + 1) % C.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / (alta ? 11 : 9)));
        for (let j = 0; j < n; j++) o.caja(a[0] + (b[0] - a[0]) * j / n, min, a[1] + (b[1] - a[1]) * j / n, 1.5, H - h - min, 1.5);
      });
      // último piso volado con aletas y aberturas profundas
      o.tapa(P, H - h, false).muros(P, H - h - .1, H - h + .5);
      o.pintar(0x1f2326, TIPO.ventana, .2, .4, .3, .2).muros(crecer(P, -.8), H - h + .4, H - .8, 1);
      o.pintar(0x98958d, TIPO.concreto, .92);
      aletas(o, crecer(P, -.8), H - h + .4, H - .5, 1.15, 1.5, .28);
      o.losa(P, H - .6, H + .9, .7).tapa(crecer(P, .1), H + .2);
      o.pintar(0x7d7a74, TIPO.concreto, .95).tapa(P, H + .25);
      if (alta) o.pintar(0x8e8b84, TIPO.concreto, .92).caja(12, H, 0, 13, 3.4, 8).caja(-18, H, 2, 7, 2.4, 6);
    }
    // muro ciego curvo, rampa y mástiles frente al acceso
    o.pintar(0x98958d, TIPO.concreto, .92).torno(-14, 0, -30, [[5, -2], [5, 5.2], [4.6, 5.2], [4.6, -2]], 18, true, 150, 150);
    for (let i = 0; i < 3; i++) o.pintar(0x2b2d2f, 0, .5, .4).tubo([-2 + i * 1.6, -1, -27], [-2 + i * 1.6, 9.5, -27], .09, .06, 8);
  }
  function alcaldia(o, suelo) {
    const A = [[1755.8, 61.4], [1757.4, 46], [1815.4, 52.2], [1813.8, 67.6]], N = [[1759.6, 46.2], [1760.4, 39.6], [1814.4, 45.4], [1813.6, 52]], S = [[1794, 78.6], [1793.6, 81.8], [1782.4, 80.6], [1782.8, 75.8], [1777.2, 75.2], [1778, 68.4], [1804, 71], [1803.2, 79.6]];
    const y0 = suelo(1754, 54);
    o.lugar(1785.6, y0, 56.8, 96.1);
    const a = aLocal(o, A), x0 = -29.1, x1 = 29.1, zz = 7.7, min = p => Math.min(...p.map(q => suelo(...q))) - y0 - 1.5, h = 3.3;
    zocalo(o, a, min(A), .1, 0xb6ad92);
    const pied = [0xcfc3a2, TIPO.placa, .8, 0, .06];
    // cuerpo delantero hacia la plaza: 7 niveles, balcones al occidente
    const F = rect(x0, -11, -zz, zz), H1 = 7 * h + .8;
    o.pintar(...pied).muros(F, 0, H1).tapa(F, H1);
    o.pintar(0x4e5558, TIPO.cortina, .14, .45, .45, .6).cara([[x0 - .05, .3, -zz + 1], [x0 - .05, .3, zz - 1], [x0 - .05, h - .2, zz - 1], [x0 - .05, h - .2, -zz + 1]], 0, [-1, 0, 0]);
    for (let i = 1; i <= 6; i++) {
      const y = i * h + .4;
      o.pintar(0x4e5558, TIPO.ventana, .14, .45, .3, .3).cara([[x0 - .06, y, -zz + .8], [x0 - .06, y, zz - .8], [x0 - .06, y + h - .4, zz - .8], [x0 - .06, y + h - .4, -zz + .8]], [[0, i * 3], [13.8, i * 3], [13.8, i * 3 + 3], [0, i * 3 + 3]], [-1, 0, 0]);
      o.pintar(0xd8cfb4, TIPO.liso, .8, 0, .05).caja(x0 - 1.05, y - .3, 0, 2.1, .32, zz * 2 - .3, false);
      o.pintar(0xe6e4dc, 0, .5, .2);
      for (const e of [.45, .8, 1.1]) o.viga([x0 - 2.02, y + e, -zz + .2], [x0 - 2.02, y + e, zz - .2], .05, .05);
      for (let k = 0; k <= 12; k++) o.caja(x0 - 2.02, y, -zz + .2 + k * (zz * 2 - .4) / 12, .05, 1.1, .05);
    }
    for (const s of [-1, 1]) o.pintar(...pied).caja(x0 - 1.05, 0, s * (zz - .12), 2.2, H1 + .4, .5);
    o.pintar(...pied).losa(F, H1 - .2, H1 + .9, .15);
    // ventanas corridas en los costados
    const franja = (X0, X1, z, y, k, sem, u = Math.round(X0 / 3.6) * 3.6, v = Math.round(y / h) * 3) => o.pintar(0x4e5558, TIPO.ventana, .14, .45, .3, sem).cara([[X0, y, z], [X1, y, z], [X1, y + k, z], [X0, y + k, z]], [[u, v + .6], [u + X1 - X0, v + .6], [u + X1 - X0, v + 2.6], [u, v + 2.6]], [0, 0, Math.sign(z)]);
    for (let i = 1; i < 7; i++) for (const s of [-1, 1]) franja(x0 + 3, -12.5, s * (zz + .04), i * h + 1.3, 1.7, .2);
    // cuerpo alto retrocedido con remate escalonado
    const T = rect(-11, x1, -zz, zz), H2 = 10 * h;
    o.pintar(...pied).muros(T, 0, H2).tapa(T, H2);
    for (let i = 1; i < 10; i++) for (const s of [-1, 1]) for (let k = 0; k < 6; k++) {
      const X = -9.4 + k * 6.5;
      if (s > 0 && i < 6 && X > -8 && X < 18) continue;
      franja(X, X + 4.9, s * (zz + .05), i * h + 1, 1.9, .3);
      o.pintar(0xddd5bc, 0, .8).caja(X + 2.45, i * h + 2.9, s * (zz + .16), 5.3, .16, .4, false).caja(X + 2.45, i * h + .84, s * (zz + .12), 5.3, .16, .3, false);
    }
    o.pintar(...pied).losa(T, H2 - .3, H2 + 1.2, .15);
    const U = rect(-7, x1 - 5, -5, 5);
    o.muros(U, H2, H2 + 3.4).tapa(U, H2 + 3.4).losa(U, H2 + 3.2, H2 + 4.2, .15);
    equipos(o, 16, 0, H2 + 3.5, [[0, 0, 4, 1.6, 3], [-8, 1, 2.6, 1.2, 2]]);
    o.pintar(0xc9cccc, 0, .4, .5).tubo([x0 + 2, H1, 0], [x0 + 2, H1 + 8, 0], .07, .04, 6);
    // volúmenes laterales
    bloque(o, aLocal(o, N), 0, 7 * 3.1, 7, { banda: 0xcfc3a2, tipoBanda: TIPO.placa, vuelo: .08, ante: .45, luz: .25 });
    zocalo(o, aLocal(o, N), min(N), .1, 0xb6ad92);
    bloque(o, aLocal(o, S), 0, 4 * 3.1, 4, { banda: 0xcfcbb8, vuelo: .08, ante: .45, luz: .25 });
    zocalo(o, aLocal(o, S), min(S), .1, 0xb6ad92);
  }
  function palacioJusticia(o, suelo, parches) {
    const V = [
      [[[-335.4, -164.2], [-336.6, -156.4], [-339.2, -156.6], [-341, -147.6], [-369.8, -155.6], [-371, -152.4], [-379.6, -153.8], [-377.4, -164], [-380.4, -165.2], [-379.6, -172], [-383.6, -172.4], [-382.2, -184.4], [-338.8, -176.6], [-340, -164.6]], 5],
      [[[-347.8, -194.6], [-350, -179.6], [-375.6, -183.2], [-371.8, -198]], 2]
    ];
    const y0 = suelo(-355, -185);
    o.lugar(-360, y0, -166, 99.2);
    for (const [p, n] of V) {
      const P = aLocal(o, p), min = Math.min(...p.map(q => suelo(...q))) - y0 - 1.5, h = 3.8, H = n * h, s = signo(P);
      zocalo(o, P, min, .4, 0xa9a79c);
      if (!parches) {
        o.pintar(0x39424a, TIPO.ventana, .14, .45, .3, .5).muros(crecer(P, -1.1), .4, H, 3 / h);
        o.pintar(0x8b897f, TIPO.concreto, .9).tapa(P, H + .3);
      }
      P.forEach((a, i) => {
        const b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (L < 1.5) return;
        const [u, w] = s > 0 ? [b, a] : [a, b]; // recorrido con el exterior al frente
        const m = Math.max(1, Math.round(L / 9)), paso = L / m;
        for (let k = 0; k < m; k++) {
          const f = t => [u[0] + (w[0] - u[0]) * t / L, u[1] + (w[1] - u[1]) * t / L], A = f(k * paso), B = f(k * paso + paso * .46);
          const vent = [];
          for (let q = 0; q < n; q++) vent.push({ x: paso * .23, y: q * h + 1.3, w: Math.min(1.5, paso * .24), h: 1.3, d: .3, fondo: estilo(0x39424a, TIPO.ventana, .14, .4, .3) });
          if (parches) { // enchape caído: marco de concreto y bloque a la vista
            if ((i + k) % 2) continue;
            for (let q = 1; q < n; q++) {
              const y = q * h + .2, g = Math.atan2(B[1] - A[1], B[0] - A[0]) / GRADO, W = Math.hypot(B[0] - A[0], B[1] - A[1]);
              if (rnd(i * 7 + k * 3 + q) < .35) continue;
              o.con(A[0], y, A[1], g, () => {
                const x1 = W * (.05 + rnd(q + i) * .1), x2 = W * .3;
                const q1 = [[x1, 0], [x2, .3], [x2 * .93, 1.4], [x2 * 1.02, 2.5], [x2 * .8, 3.3], [x1 * 1.6, 3.1], [x1 * 1.1, 1.8]];
                o.pintar(0xb98a68, TIPO.ladrillo, .95, 0, 0, .3);
                const z = q1.map(p1 => o.vert([p1[0], p1[1], .07], [0, 0, 1], p1[0] * .4, p1[1] * .4));
                for (const t of THREE.ShapeUtils.triangulateShape(q1.map(p1 => new THREE.Vector2(...p1)), [])) o.tri(z[t[0]], z[t[1]], z[t[2]]);
                o.pintar(0x9c9a92, TIPO.concreto, .95).cara([[x1 * 1.05, 2.45, .1], [x2 * .97, 2.45, .1], [x2 * .9, 2.95, .1], [x1 * 1.4, 2.95, .1]], 0, [0, 0, 1]);
              });
            }
          } else o.pintar(0xa65c45, TIPO.ladrillo, .9, 0, .05, .3).muroEntre(A, B, .3, H - .3, () => vent);
        }
      });
      if (parches) continue;
      // bandas anchas de concreto abujardado
      o.pintar(0xa9a79c, TIPO.corrugado, .92, 0, .04);
      for (let q = 2; q < n; q++) o.losa(crecer(P, -.8), q * h - .7, q * h + .6, .85);
      o.losa(P, H - .8, H + 1.6, .9);
      o.pintar(0xa9a79c, TIPO.concreto, .92).losa(P, .1, .6, .5);
      if (n > 2) o.caja(3, H, 0, 9, 3, 7).caja(-10, H, 1, 5, 2.2, 5);
    }
    if (!parches) { // gradería de ladrillo del acceso (costado norte)
      o.pintar(0xb9afa0, TIPO.placa, .85);
      for (let i = 0; i < 7; i++) o.caja(14, -3.5, -14.5 - i * .45, 13, 3.8 - i * .24, .5);
    }
  }
  function lucyTejada(o, suelo) {
    const p = [[1931.4, 278.8], [1998.2, 290.4], [1993.8, 334.4], [1927.2, 326.2]], y0 = suelo(1995, 312);
    o.lugar(1962.6, y0, 307.5, 97.8);
    const P = aLocal(o, p), xs = P.map(q => q[0]).sort((a, b) => a - b), zs = P.map(q => q[1]).sort((a, b) => a - b);
    const x0 = (xs[0] + xs[1]) / 2, x1 = (xs[2] + xs[3]) / 2, z0 = (zs[0] + zs[1]) / 2, z1 = (zs[2] + zs[3]) / 2, H = 21, min = Math.min(...p.map(q => suelo(...q))) - y0 - 1.5;
    const crema = [0xe4ddd0, TIPO.panel, .7, 0, .1];
    zocalo(o, rect(x0, x1, z0, z1), min, .1, 0xc9c1b2);
    // Fachadas largas (norte y sur): marco profundo que vuela sobre el gran ventanal
    const D = 4.2;
    o.pintar(...crema).muros(rect(x0 + .1, x1 - .1, z0 + D, z1 - D), 0, H).tapa(rect(x0, x1, z0, z1), H + .6);
    o.pintar(0x9a9a96, TIPO.corrugado, .7, .2).tapa(rect(x0 + 1.5, x1 - 1.5, z0 + 1.5, z1 - 1.5), H + .7);
    for (const s of [-1, 1]) {
      const zf = s < 0 ? z0 : z1, L = x1 - x0;
      o.con(s > 0 ? x0 : x1, 0, zf, s > 0 ? 0 : 180, () => {
        const f = -D;
        // marco: machón ciego a un lado, dintel alto y remate
        o.pintar(...crema);
        const vacio = { x: L * .585, y: 5.6, w: L * .73, h: 12.6, d: D - .35, marco: estilo(0xd8c4ac, TIPO.panel, .8), fondo: estilo(0x2f3a40, TIPO.cortina, .08, .6, .55, .15) };
        const caja = { x: L * .1, y: 11, w: 3, h: 6, d: .8, fondo: estilo(0x2f3a40, TIPO.cortina, .08, .6, .4, .15) };
        const bajos = [];
        for (let i = 0; i < 9; i++) bajos.push({ x: L * .27 + i * 5.1, y: .4, w: 4.2, h: 3.4, d: .9, fondo: estilo(0x2f3a40, TIPO.cortina, .08, .55, .8, .2) });
        o.muro(L, H + 1.4, [vacio, caja, ...bajos]);
        o.cara([[0, H + 1.4, 0], [L, H + 1.4, 0], [L, H + 1.4, f], [0, H + 1.4, f]], 0, [0, 1, 0]);
        // franja alta de ventanas y antepecho entre hileras de vidrio
        o.pintar(0xe4ddd0, TIPO.liso, .7).caja(L * .585, 9.4, -2.4, L * .73, .5, 1.8, false);
        o.pintar(0x2f3a40, TIPO.ventana, .1, .5, .4, .4).cara([[L * .24, 18.9, .04], [L * .96, 18.9, .04], [L * .96, 20.1, .04], [L * .24, 20.1, .04]], [[0, .5], [48, .5], [48, 2.3], [0, 2.3]], [0, 0, 1]);
        // marquesina y escalera exterior
        o.pintar(...crema).caja(L * .5, 4.2, 1.6, L * .5, .4, 3.2, false);
        o.pintar(0x7a5a48, 0, .85);
        for (let i = 0; i < 26; i++) o.caja(L * .78 + i * .38, 4.6 - (i + 1) * .177 - .15, 3.2, .4, .18, 3, false);
        o.pintar(...crema);
        o.cara([[L * .78, 0, 4.72], [L * .78 + 9.9, 0, 4.72], [L * .78, 4.6, 4.72]], 0, [0, 0, 1]);
        o.viga([L * .78, 5.4, 4.75], [L * .78 + 9.9, .9, 4.75], .12, .9);
      });
    }
    for (const [x, s] of [[x0, -1], [x1, 1]]) { // culatas panelizadas con rendijas
      o.con(x, 0, s > 0 ? z1 : z0, s > 0 ? -90 : 90, () => {
        const L = z1 - z0, oscuro = estilo(0x2f3a40, TIPO.ventana, .1, .5, .35, .3);
        o.pintar(...crema).muro(L, H + 1.4, [
          { x: L * .3, y: 3, w: 9, h: .9, d: .4, fondo: oscuro }, { x: L * .62, y: 6.6, w: 12, h: .9, d: .4, fondo: oscuro },
          { x: L * .24, y: 9.8, w: 6, h: .9, d: .4, fondo: oscuro }, { x: L * .78, y: 11.5, w: 2.6, h: 7, d: .9, fondo: oscuro }, { x: L * .45, y: 14.4, w: 10, h: .9, d: .4, fondo: oscuro }]);
      });
    }
    equipos(o, 0, 0, H + .7, [[-12, 0, 7, 2.6, 5], [6, -4, 4, 1.6, 3], [16, 5, 3, 1.4, 3]]);
  }
  function teatro(o, suelo) {
    const p = [[1697.8, 596.2], [1707, 517.2], [1721.8, 518.8], [1733.4, 524.4], [1757.6, 527.4], [1762.2, 523.6], [1778.2, 525.4], [1784.4, 533.6], [1782.8, 549.6], [1778.6, 552.8], [1775.8, 578.6], [1778.8, 582.4], [1776.2, 604.6]];
    const y0 = suelo(1745, 522);
    o.lugar(1752, y0, 555, 96.6);
    const P = aLocal(o, p), min = Math.min(...p.map(q => suelo(...q))) - y0 - 1.5;
    zocalo(o, P, min, .1);
    bloque(o, P, 0, 10.4, 3, { banda: 0xd6d1c4, tipoBanda: TIPO.panel, vuelo: .15, ante: .52, luz: .2, cubierta: 0x8e8c86 });
    // sala y caja escénica: volumen ciego sobre la huella del teatro
    const T = aLocal(o, [[1751, 541], [1767.5, 527.6], [1784, 541], [1768, 556]]);
    o.pintar(0xc7bfae, TIPO.panel, .85, 0, .05).prisma(T, 10, 15.5).losa(T, 15.2, 16, .2);
    const c = T.reduce((q, r) => [q[0] + r[0] / 4, q[1] + r[1] / 4], [0, 0]), E = T.map(q => [c[0] + (q[0] - c[0]) * .55, c[1] + (q[1] - c[1]) * .55]);
    o.pintar(0xb9b09e, TIPO.panel, .85).prisma(E, 15.5, 21).losa(E, 20.8, 21.5, .15);
    equipos(o, -20, 14, 10.6, [[0, 0, 5, 2, 4], [9, 8, 3, 1.4, 3], [-9, -12, 6, 1.8, 3]]);
  }

  // ---------------------------------------------------------------- torres
  function diarioOtun(o, suelo) {
    const p = [[1686.6, 275], [1699, 276], [1705.6, 281.8], [1704.6, 293.6], [1697.8, 297.4], [1684.2, 296.2], [1678.6, 290.4], [1679.6, 280]], y0 = suelo(1692, 286);
    o.lugar(1692.1, y0, 286.3, 94.4);
    const P = aLocal(o, p), H = 85, h = H / 23, min = Math.min(...p.map(q => suelo(...q))) - y0 - 1.5, s = signo(P);
    zocalo(o, P, min, .1, 0x8e6f5b);
    o.pintar(0x20262b, TIPO.cortina, .1, .5, .6, .3).muros(crecer(P, -1.4), 0, 7.4);
    o.pintar(0x2b4360, TIPO.cortina, .07, .72, .32, .12).muros(crecer(P, -.5), 7.2, H - 7.4, 3 / h);
    const conc = [0xa88b78, TIPO.concreto, .85, 0, .10];
    P.forEach((a, i) => { // pilastras rosadas en los vértices y al centro de las caras largas
      const b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), g = Math.atan2(b[1] - a[1], b[0] - a[0]) / GRADO;
      o.con(a[0], 0, a[1], g, () => {
        const z = s > 0 ? .35 : -.35, W = Math.min(1.7, L * .2);
        o.pintar(...conc).caja(W / 2, 0, z, W, H, .9).caja(L - W / 2, 0, z, W, H, .9);
        if (L > 11) {
          o.pintar(0xc9c2b6, TIPO.concreto, .85, 0, .10).caja(L / 2, 0, z * .3, 1.5, H + 3.4, 1.9);
          o.pintar(...conc).caja(L / 2 - 1.5, 0, z, .8, H, .9).caja(L / 2 + 1.5, 0, z, .8, H, .9);
        }
        // corona: dos hileras de aberturas cuadradas
        o.pintar(...conc);
        for (const y of [H - 7.6, H - 4.4, H - 1.2]) o.caja(L / 2, y, z * .6, L, 1.2, .8, false);
        const n = Math.max(2, Math.round(L / 2.4));
        for (let k = 0; k <= n; k++) o.caja(L * k / n, H - 7, z * .6, .55, 6.6, .75);
      });
    });
    o.pintar(...conc).losa(P, 6.7, 7.7, .35);
    o.pintar(0x1d2225, 0, .7).muros(crecer(P, -1.1), H - 7.4, H);
    o.pintar(0x8d8a83, TIPO.concreto, .9).tapa(P, H);
    o.pintar(0xc9c2b6, TIPO.concreto, .85).prisma(crecer(P, -5), H, H + 4.2);
    o.pintar(0xc4c7c8, 0, .5, .5).tubo([1, H + 4, 1], [1, H + 13, 1], .12, .05, 6).tubo([-3, H + 4, -1], [-3, H + 9, -1], .08, .04, 6);
    o.pintar(0xd6281e, TIPO.luz, .5, 0, .9).caja(1, H + 13, 1, .35, .35, .35);
  }
  function okoTower(o, suelo) {
    const p = [[2698.6, 1105.6], [2718.8, 1105.8], [2719.4, 1129.2], [2696.8, 1129]], y0 = suelo(2708, 1117), min = Math.min(...p.map(q => suelo(...q))) - y0 - 1.5;
    o.lugar(2708.2, y0, 1117.3, 90.6);
    const P = aLocal(o, p), h = 3.1, H = 22 * h;
    zocalo(o, P, min, .1, 0x6f7071);
    o.pintar(0x33454f, TIPO.cortina, .09, .6, .4, .75).muros(crecer(P, -1.3), 0, H, 3 / h);
    o.pintar(0xe3e3de, 0, .75, 0, .04);
    for (let i = 1; i <= 22; i++) o.losa(crecer(P, -1.3), i * h - .22, i * h + .06, i % 2 ? 1.5 : 1.15);
    P.forEach((a, i) => { // esquinas y pantallas verticales
      const b = P[(i + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]), g = Math.atan2(b[1] - a[1], b[0] - a[0]) / GRADO;
      o.con(a[0], 0, a[1], g, () => {
        const z = signo(P) > 0 ? .5 : -.5;
        o.pintar(0x55585a, TIPO.panel, .7, .1).caja(L * .5, 0, z, 3.2, H + 1.4, 1);
        o.pintar(0xe3e3de, 0, .75).caja(.35, 0, z, .7, H + 1.4, 1).caja(L * .27, 0, z, .35, H, 1).caja(L * .73, 0, z, .35, H, 1);
        o.pintar(0x9fb4b8, 0, .12, .3); // barandas de vidrio
        for (let k = 1; k < 22; k++) for (const c of [L * .14, L * .86]) o.caja(c, k * h + .06, -z * .3, L * .22, .95, .05);
      });
    });
    o.pintar(0x8d8c88, TIPO.concreto, .9).tapa(P, H + .1).pintar(0xe3e3de, 0, .75).losa(crecer(P, -.3), H - .1, H + 1.3, .35).caja(0, H, 0, 9, 4, 7);
  }
  function torrePlaza(o, suelo) { // torre blanca con paños granate, según fotos de la plaza
    const p = [[1785, 146.6], [1791.8, 147.6], [1788.4, 174], [1771.2, 171.8], [1771.4, 167.4], [1764.4, 166.4], [1766, 153.4], [1772.4, 153.4], [1773, 145.4], [1785.4, 144.2]], y0 = suelo(1777, 158), min = Math.min(...p.map(q => suelo(...q))) - y0 - 1.5;
    o.lugar(1777.2, y0, 157.9, 97.2);
    const P = aLocal(o, p), h = 3, H = 60;
    zocalo(o, P, min, .1);
    o.pintar(0x2c3338, TIPO.cortina, .12, .5, .6, .5).muros(crecer(P, -.6), 0, 5.8);
    bloque(o, P, 6, H, 18, { banda: 0xe9e8e3, vuelo: .3, ante: .4, luz: .36, semilla: .8, tipoVidrio: TIPO.vivienda });
    P.forEach((a, i) => {
      const b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), g = Math.atan2(b[1] - a[1], b[0] - a[0]) / GRADO;
      if (L < 3) return;
      o.con(a[0], 0, a[1], g, () => {
        const z = signo(P) > 0 ? .05 : -.05, n = Math.max(1, Math.round(L / 5.5));
        for (let k = 0; k < n; k++) {
          const x = L * (k + .5) / n;
          o.pintar(0x7c2b30, TIPO.liso, .8, 0, .03).caja(x - .95, 6, -z * 2, 1.5, H - 6, .34 + .3);
          o.pintar(0xe9e8e3, 0, .8, 0, .03).caja(x + .1, 6, -z * 2, .5, H - 5, .9);
        }
        o.pintar(0xe9e8e3, 0, .8, 0, .03).caja(.3, 0, -z * 2, .6, H + 1, .9);
      });
    });
    o.pintar(0xe9e8e3, 0, .8).caja(3, H, 2, 8, 4.4, 7);
    o.pintar(0xb9bcbd, 0, .5, .5);
    for (let i = 0; i < 6; i++) o.tubo([1 + i * .9, H + 4.4, i % 2 * 3], [1 + i * .9, H + 8 + i % 3 * 1.5, i % 2 * 3], .06, .04, 5);
  }
  function monaco(o, suelo) { // la disposición de las torres dentro de la huella es estimada
    const p = [[2866.8, 1402.6], [2878.8, 1423.2], [2865.6, 1473.8], [2858.4, 1528.8], [2804.4, 1495.6]], y0 = suelo(2850, 1465), min = Math.min(...p.map(q => suelo(...q))) - y0 - 1.5;
    o.lugar(2850, y0, 1465, 90);
    const P = aLocal(o, p);
    zocalo(o, P, min, .2, 0x8f8a80);
    bloque(o, P, .2, 7.4, 2, { banda: 0xcfc9ba, vuelo: .1, ante: .5, luz: .3 });
    o.pintar(0x5f7a48, TIPO.liso, .95).tapa(crecer(P, -3), 7.7);
    [[2, -32, 118], [-8, 18, 32]].forEach(([x, z, g], n) => o.con(x, 7.4, z, g, () => {
      const q = [[-13, -8], [-4, -8], [-4, -10], [4, -10], [4, -8], [13, -8], [13, 8], [4, 8], [4, 10], [-4, 10], [-4, 8], [-13, 8]], h = 2.9, H = 25 * h;
      bloque(o, q, 0, H, 25, { banda: n ? 0xdedad0 : 0xe2dfd6, vuelo: .3, ante: .36, luz: .4, semilla: .3 + n * .3, tipoVidrio: TIPO.vivienda });
      for (const X of [-13, 13]) o.pintar(0x96604c, TIPO.ladrillo, .9, 0, .03, .3).caja(X, 0, 0, .9, H + 1.2, 9);
      for (const s of [-1, 1]) for (const X of [-4.2, 4.2]) o.pintar(0x96604c, TIPO.ladrillo, .9, 0, .03, .3).caja(X, 0, s * 8.7, .8, H + 1.2, 2.2);
      o.pintar(0xd2cec3, 0, .8).caja(0, H, 0, 9, 4, 6);
    }));
  }

  // ---------------------------------------------------------------- terminal, iglesias y centros comerciales
  function terminal(o, suelo) {
    const p = [[1890.2, 1392.8], [1897.8, 1414.6], [1914.4, 1425.6], [1913.6, 1429.8], [1869.6, 1444.2], [1859, 1459.4], [1864, 1521], [1847.4, 1522.2], [1832, 1513.2], [1810, 1514.8], [1800.8, 1423.8]], y0 = suelo(1850, 1440);
    const min = Math.min(...p.map(q => suelo(...q))) - y0 - 1.5;
    o.lugar(1845, y0, 1460, 84.3);
    const P = aLocal(o, p);
    zocalo(o, P, min, .15);
    bloque(o, P, .15, 8.4, 2, { banda: 0xd3cdbf, tipoBanda: TIPO.panel, vuelo: .5, ante: .3, luz: .55, cubierta: 0x9a9b98 });
    // lucernarios corridos y andenes cubiertos hacia el patio de buses
    for (let i = 0; i < 4; i++) o.pintar(0xb4b7b6, TIPO.corrugado, .6, .25).con(-30 + i * 14, 8.6, 14, 90, () => o.dosAguas(-24, 24, -4.5, 4.5, 0, 1.7, .3, .2));
    o.pintar(0xc2c5c4, TIPO.corrugado, .6, .25).caja(26, 5.2, 36, 12, .4, 60, false);
    o.pintar(0x8b8f91, 0, .6, .3);
    for (let i = 0; i < 9; i++) o.caja(30, suelo(...o.mundo(30, 8 + i * 7)) - y0 - 1, 8 + i * 7, .4, 6.4 - (suelo(...o.mundo(30, 8 + i * 7)) - y0), .4);
  }
  function naveIglesia(o, L, W, h, cumbre, muro, trazo) { // nave con contrafuertes y ventanas ojivales; x: 0 (fachada) a -L
    for (const s of [-1, 1]) {
      const a = s < 0 ? [0, -W / 2] : [-L, W / 2], b = s < 0 ? [-L, -W / 2] : [0, W / 2];
      const n = Math.floor(L / 5.6);
      o.t = muro;
      o.muroEntre(a, b, 0, h, l => Array.from({ length: n }, (_, i) => ({ x: l / n * (i + .5), y: 2.6, w: 1.4, h: h * .52, arco: 1, d: .35, fondo: estilo(0x33424a, TIPO.vitral, .2, .35, .3), aro: trazo, anchoAro: .2 })));
      o.t = trazo;
      for (let i = 0; i <= n; i++) o.caja(-L * i / n, -4, s * (W / 2 + .35), .7, h + 3.2, .9);
      o.caja(-L / 2, h - .35, s * W / 2, L, .5, .7, false);
    }
    o.t = muro;
    o.cara([[-L, -4, -W / 2], [-L, -4, W / 2], [-L, h, W / 2], [-L, h, -W / 2]], 0, [-1, 0, 0]);
    o.cara([[-L, h, -W / 2], [-L, h, W / 2], [-L, h + cumbre, 0]], 0, [-1, 0, 0]);
    o.muros(rect(-L, 0, -W / 2 - .02, W / 2 + .02), -5, .1);
    o.pintar(0x8f5b46, TIPO.teja, .9).dosAguas(-L, -.4, -W / 2, W / 2, h, cumbre, .6);
  }
  function aguja(o, x, y, z, r, h, color, ganchos) {
    o.pintar(color, TIPO.lamina, .7, .1).torno(x, y, z, [[r, 0], [r * .62, h * .36], [.12, h]], 8, false, 22.5);
    if (ganchos) for (let i = 0; i < 8; i++) for (let j = 1; j < 9; j++) { const a = (22.5 + i * 45) * GRADO, t = j / 10, q = t < .36 ? r * (1 - t / .36 * .38) : r * .62 * (1 - (t - .36) / .64) + .1; o.caja(x + Math.cos(a) * (q + .08), y + h * t, z + Math.sin(a) * (q + .08), .22, .3, .22); }
    o.cruz(x, y + h - .1, z, r * .9, 90);
  }
  function claret(o, suelo) { // neogótica: fachada al parque (sur), torre a un costado
    const y0 = suelo(1231, -30);
    o.lugar(1231.6, y0, -31.2, 185.7);
    const muro = estilo(0xe8d9a8, 0, .85, 0, .18), piedra = estilo(0xa9a596, 0, .85, 0, .1), vit = estilo(0x33424a, TIPO.vitral, .2, .35, .35), W = 20.2;
    naveIglesia(o, 53, W, 10.5, 6.2, muro, piedra);
    // fachada: piñón con portal, rosetón y cruz
    o.con(0, 0, W / 2, -90, () => {
      const N = 14, X = 0;
      o.t = muro;
      o.muro(W, 10.5, [
        { x: X + N / 2, y: .3, w: 3, h: 5.4, arco: 1, d: .9, fondo: estilo(0x4a3022, 0, .7), aro: piedra, anchoAro: .5 },
        { x: X + N / 2, y: 8, w: 2.6, oculo: 1, d: .4, fondo: vit, aro: piedra, anchoAro: .35 },
        { x: 2.4, y: 1.4, w: 1.3, h: 4.6, arco: 1, d: .4, fondo: vit, aro: piedra, anchoAro: .25 }, { x: N - 2.4, y: 1.4, w: 1.3, h: 4.6, arco: 1, d: .4, fondo: vit, aro: piedra, anchoAro: .25 }]);
      o.cara([[0, 10.5, 0], [N, 10.5, 0], [N / 2, 18.6, 0]], 0, [0, 0, 1]);
      o.cara([[0, 10.5, -.6], [N, 10.5, -.6], [N / 2, 18.6, -.6]], 0, [0, 0, -1]);
      o.t = piedra;
      o.viga([-.3, 10.4, 0], [N / 2, 18.9, 0], .9, .5).viga([N + .3, 10.4, 0], [N / 2, 18.9, 0], .9, .5).cruz(N / 2, 18.9, 0, 2.6);
      // torre: base cuadrada con lancetas pareadas, cuerpo octogonal con reloj y aguja con frondas
      const tx = 17, a = 3.1, est = [[-4, 9], [9, 16.5]];
      for (const [b, t] of est) for (let k = 0; k < 4; k++) o.con(tx, b, -a + .6, k * 90, () => o.con(-a, 0, a, 0, () => {
        o.t = muro;
        o.muro(a * 2, t - b, b < 0 ? [] : [-1, 1].map(e => ({ x: a + e * .95, y: 1.4, w: 1.05, h: 4.6, arco: 1, d: .45, fondo: estilo(0x1d1f20, 0, .9), aro: piedra, anchoAro: .18 })));
      }));
      o.t = piedra;
      const R = rect(tx - a, tx + a, -2 * a + .6, .6), cz = -a + .6;
      for (const y of [.2, 8.7, 16.2]) o.losa(R, y, y + .6, .35);
      o.tapa(R, 16.8);
      octogono((o.t = muro, o), tx, 16.8, cz, 2.6, 7.2, i => i % 2 ? [{ x: 1.08, y: 1.2, w: .8, h: 4, arco: 1, d: .4, fondo: estilo(0x1d1f20, 0, .9) }] : []);
      for (let i = 0; i < 8; i += 2) { const g = i * 45 * GRADO; o.pintar(0xf0eee2, 0, .5, 0, .9).tubo([tx + Math.cos(g) * 2.6, 21, cz + Math.sin(g) * 2.6], [tx + Math.cos(g) * 2.72, 21, cz + Math.sin(g) * 2.72], .85, .85, 20, true); }
      o.t = piedra;
      o.losa(octo(tx, cz, 2.6), 24, 24.7, .45).tapa(octo(tx, cz, 3), 24.7);
      for (let i = 0; i < 8; i++) { const g = (22.5 + i * 45) * GRADO; o.torno(tx + Math.cos(g) * 2.95, 24.4, cz + Math.sin(g) * 2.95, [[.25, 0], [.22, 1.2], [0, 2.3]], 6, false); }
      aguja(o, tx, 24.7, cz, 2.35, 12.5, 0x9b9788, true);
    });
    // domo gris del crucero
    o.t = muro;
    octogono(o, -41, 14, 0, 4.4, 4.6, (i, w) => [{ x: w / 2, y: .9, w: 1.2, h: 2.8, arco: 1, d: .3, fondo: vit }]);
    o.t = piedra;
    o.losa(octo(-41, 0, 4.4), 18.4, 18.9, .35);
    domoNervado(o, -41, 18.9, 0, 4.6, 3.8, 8, 0x8f9596, (r, y) => o.pintar(0x8f9596, 0, .6, .3).torno(-41, y - .2, 0, [[.7, 0], [.7, 1.4], [.1, 2.3]], 8).cruz(-41, y + 2, 0, 1.4, 90));
  }
  function sanJose(o, suelo, conAguja) { // solo se conocen la huella y que tenía una aguja central; el resto es una aproximación
    const y0 = suelo(2006, 612);
    o.lugar(2004.6, y0, 609.6, 286.3);
    const muro = estilo(0xddd5c4, 0, .85, 0, .1), piedra = estilo(0xb7b0a2, 0, .85, 0, .06), W = 22;
    naveIglesia(o, 50, W, 9.5, 6, muro, piedra);
    o.con(0, 0, W / 2, -90, () => {
      o.t = muro;
      o.muro(W, 11.5, [
        { x: W / 2, y: .3, w: 3.2, h: 5.6, arco: 1, d: .9, fondo: estilo(0x4a3022, 0, .7), aro: piedra, anchoAro: .5 },
        { x: 4, y: .3, w: 2, h: 4, arco: 1, d: .7, fondo: estilo(0x4a3022, 0, .7), aro: piedra, anchoAro: .35 }, { x: W - 4, y: .3, w: 2, h: 4, arco: 1, d: .7, fondo: estilo(0x4a3022, 0, .7), aro: piedra, anchoAro: .35 }]);
      o.t = piedra;
      o.caja(W / 2, 11.2, -.2, W + .4, .7, 1, false);
      const a = 3, cx = W / 2, cz = -a + .5;
      for (let k = 0; k < 4; k++) o.con(cx, 8, cz, k * 90, () => o.con(-a, 0, a, 0, () => { o.t = muro; o.muro(a * 2, 10, [{ x: a, y: 5, w: 1.5, h: 3.8, arco: 1, d: .5, fondo: estilo(0x1d1f20, 0, .9), aro: piedra, anchoAro: .22 }]); }));
      o.t = piedra;
      const R = rect(cx - a, cx + a, cz - a, cz + a);
      o.losa(R, 17.6, 18.4, .4).tapa(R, 18.3);
      if (conAguja) aguja(o, cx, 18.3, cz, 3, 14, 0x7d8184, false);
      else { // muñón roto
        const s = y => octo(cx, cz, 2.9 - y * .16).map((p, i) => [p[0], 18.3 + y * (.5 + rnd(i * 3.7) * .9), p[1]]);
        o.pintar(0x7d8184, TIPO.lamina, .75, .1).trama([octo(cx, cz, 2.77).map(p => [p[0], 18.3, p[1]]), s(1.8)]);
        o.pintar(0x5b4a3a, 0, .95);
        for (let i = 0; i < 9; i++) { const g = i * 40 * GRADO, r = 1.2 + rnd(i) * 1.2; o.viga([cx + Math.cos(g) * r, 18.4, cz + Math.sin(g) * r], [cx + Math.cos(g + 1) * r * .7, 19 + rnd(i * 2) * 1.4, cz + Math.sin(g + 1) * r * .7], .16, .16); }
      }
    });
  }
  function centroVictoria(o, suelo) {
    const A = [[2011.4, 340.4], [2013.8, 319], [2073, 325.8], [2070.6, 346.8]], B = [[2013.6, 318.8], [2016.6, 301], [2054.4, 305], [2055, 299.8], [2065.8, 301], [2065.2, 306.4], [2075.4, 307.4], [2073.4, 324]], y0 = suelo(2012, 325);
    o.lugar(2042, y0, 323, 96.5);
    const a = aLocal(o, A), b = aLocal(o, B), m = q => Math.min(...q.map(r => suelo(...r))) - y0 - 1.5;
    zocalo(o, a, m(A), .1); zocalo(o, b, m(B), .1);
    bloque(o, a, 0, 19, 5, { banda: 0xedefef, tipoBanda: TIPO.panel, vuelo: .5, ante: .34, luz: .6 });
    bloque(o, b, 0, 17, 5, { banda: 0x8a8d8a, tipoBanda: TIPO.panel, vuelo: .2, ante: .42, luz: .5 });
    o.pintar(0xa93430, TIPO.panel, .7).losa(b, 17, 18.4, .35);
    o.pintar(0x2c4fa0, 0, .7).losa(a, 4.1, 4.5, 2.1);
    // claraboya en bóveda y marco blanco
    o.pintar(0x7fa3b5, TIPO.cortina, .1, .5, .7, .9).manto((u, v) => [-22 + u * 44, 19.3 + Math.sin(v * Math.PI) * 3.2, 9 + Math.cos(v * Math.PI) * 5.5], 22, 12, 44, 15);
    const xs = a.map(p => p[0]), X0 = Math.min(...xs) + 1;
    o.pintar(0xedefef, TIPO.panel, .7).caja(X0, 0, 10, 1.4, 22, 20).caja(X0 + 5, 20.6, 10, 11, 1.4, 20, false);
  }
  function parqueArboleda(o, suelo) { // volumen y pisos según OpenStreetMap; fachada aproximada
    const p = [[2925.6, 761], [2926.2, 756.2], [2944, 758], [2943, 769], [2946.2, 797.2], [2946.4, 838], [2948.8, 872.4], [2945.6, 897.6], [2944.2, 909.8], [2938.6, 919.4], [2924.2, 917.6], [2925.8, 908], [2910.2, 906.2], [2909, 916], [2876.4, 912], [2882.4, 834.8], [2880.8, 803.8], [2870.2, 794.4], [2845.2, 792], [2848, 766], [2853.2, 753.4]], y0 = suelo(2880, 800);
    o.lugar(2910, y0, 836, 90);
    const P = aLocal(o, p), min = Math.min(...p.map(q => suelo(...q))) - y0 - 1.5;
    zocalo(o, P, min, .1, 0x8f8c84);
    o.pintar(0x3d5158, TIPO.cortina, .1, .55, .6, .85).muros(crecer(P, -.6), 0, 20.5, .75);
    o.pintar(0xdcd7ca, TIPO.panel, .75, 0, .05).losa(P, 5, 7.6, .3).losa(P, 11.6, 19, .3).losa(P, 19, 21.6, .05);
    o.pintar(0x8f7a5e, TIPO.panel, .8).losa(P, 8.4, 8.8, 1.1);
    o.pintar(0x9b9a95, TIPO.concreto, .9).tapa(P, 20.6);
    for (const [x, z, a, f] of [[4, -30, 12, 34], [2, 30, 14, 44]]) {
      o.pintar(0x8fb0b8, TIPO.cortina, .1, .5, .75, .9).con(x, 20.6, z, 90, () => o.manto((u, v) => [(u - .5) * f, Math.sin(v * Math.PI) * 3, Math.cos(v * Math.PI) * a / 2], 20, 10, f, a * 1.3));
      o.pintar(0xdcd7ca, 0, .8).losa(rect(x - a / 2, x + a / 2, z - f / 2, z + f / 2), 20.6, 21.4, .4);
    }
    equipos(o, 0, 0, 20.7, [[22, -50, 7, 2.4, 5], [-20, 50, 8, 2.4, 5], [24, 14, 5, 2, 9], [-14, 0, 4, 1.6, 4], [25, 52, 6, 2, 5]]);
  }
  function unicentro(o, suelo, poli) { // altura y cubierta aproximadas
    const y0 = suelo(-3490, 690);
    o.lugar(-3486.4, y0, 669.6, 69.3);
    const P = aLocal(o, poli), min = Math.min(...poli.map(q => suelo(...q))) - y0 - 1.5;
    zocalo(o, P, min, .1, 0xa09d94);
    o.pintar(0x33454f, TIPO.cortina, .1, .5, .7, .7).muros(crecer(P, -.4), 0, 12.4, .75);
    o.pintar(0xe2ddd1, TIPO.panel, .75, 0, .05).losa(P, 4.6, 12.8, .25);
    o.pintar(0xb5603f, TIPO.panel, .8).losa(P, 12.8, 13.8, .4);
    o.pintar(0xa3a29d, TIPO.corrugado, .75, .15).tapa(P, 12.6);
    const dentro = (x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    for (let x = -180; x < 180; x += 13) { // claraboya central por tramos
      let s = 0, k = 0;
      for (let z = -70; z <= 70; z += 4) if (dentro(x + 6, z)) { s += z; k++; }
      if (k < 7) continue;
      const z = s / k;
      o.pintar(0x8fb0b8, TIPO.cortina, .1, .5, .8, .9).manto((u, v) => [x + u * 12.6, 13.2 + Math.sin(v * Math.PI) * 2.8, z + Math.cos(v * Math.PI) * 5], 6, 10, 12.6, 14);
      if (rnd(x) > .3) equipos(o, x, z, 12.7, [[4, 14, 4, 1.8, 3], [2, -15, 5, 1.6, 3]].filter(e => dentro(x + e[0], z + e[1])));
    }
  }

  // ---------------------------------------------------------------- parque El Lago y monumentos menores
  function parqueLago(o, suelo) {
    const C = [1236, 23], R = 28;
    let Y = -1e9;
    for (let i = 0; i < 24; i++) for (const r of [8, 18, R + 1]) Y = Math.max(Y, suelo(C[0] + Math.cos(i * .2618) * r, C[1] + Math.sin(i * .2618) * r));
    Y += .1;
    o.lugar(C[0], Y, C[1], 96);
    const min = i => { const w = o.mundo(Math.cos(i) * (R + 6), Math.sin(i) * (R + 6)); return suelo(...w) - Y - .6; };
    const n = 72, P = (r, a, y) => [Math.cos(a) * r, y, Math.sin(a) * r], paso = Math.PI * 2 / n;
    const aro = (r0, r1, y0, y1) => { for (let i = 0; i < n; i++) o.cara([P(r0, i * paso, y0), P(r0, (i + 1) * paso, y0), P(r1, (i + 1) * paso, y1), P(r1, i * paso, y1)], 0, r0 === r1 ? 0 : [0, 1, 0]); };
    o.pintar(0xa89d8d, TIPO.adoquin, .85); aro(R, R + 6, .18, .18);
    o.pintar(0x9a978f, TIPO.placa, .85);
    for (let i = 0; i < n; i++) o.cara([P(R + 6, i * paso, min(i * paso)), P(R + 6, (i + 1) * paso, min((i + 1) * paso)), P(R + 6, (i + 1) * paso, .18), P(R + 6, i * paso, .18)], 0);
    // fondo del estanque en sectores de color
    for (let i = 0; i < n; i++) {
      const a = (i + .5) * 360 / n, e = Math.min(Math.abs(a % 180 - 0), Math.abs(a % 180 - 180)), claro = e < 24;
      for (const [r0, r1, k] of [[5.8, 13, claro ? 0x9c9458 : 0x86503c], [13, 20, claro ? 0x9c9458 : Math.abs(e - 58) < 24 ? 0x86503c : 0x46584f], [20, R - .5, claro ? 0x9c9458 : 0x46584f]]) {
        o.pintar(k, TIPO.estanque, .06, .02);
        o.cara([P(r0, i * paso, .02), P(r0, (i + 1) * paso, .02), P(r1, (i + 1) * paso, .02), P(r1, i * paso, .02)], 0, [0, 1, 0]);
      }
    }
    o.pintar(0xc9c5b8, TIPO.placa, .8);
    aro(R - .6, R - .6, 0, .5); aro(R - .6, R, .5, .5); aro(R, R, .5, .1);
    // isla y pasarela de piedra
    o.torno(0, -1, 0, [[6, 0], [6, 1.35]], 40).pintar(0xcfc8b8, TIPO.adoquin, .85).torno(0, .35, 0, [[6, 0], [0, 0.001]], 40);
    o.pintar(0xc9c5b8, TIPO.placa, .8);
    for (let i = 0; i < 40; i++) { const a = i * 9, b = a + 9, f = Math.min(Math.abs(a % 180), 180 - a % 180) > 14; if (f) o.viga(P(5.8, a * GRADO, .65), P(5.8, b * GRADO, .65), .35, .6); }
    for (const s of [-1, 1]) { o.caja(s * 17, -.6, 0, 22.4, .92, 2.6); for (const z of [-1.4, 1.4]) o.viga([s * 5.8, .55, z], [s * 28.4, .5, z], .35, .5); }
    o.pintar(0xd9d6cc, 0, .8);
    for (let i = 0; i < 44; i++) { const a = i / 44 * Math.PI * 2, r = i % 2 ? 24 : 17; if (Math.abs(Math.sin(a)) > .12) o.torno(Math.cos(a) * r, 0, Math.sin(a) * r, [[.38, 0], [.38, .28], [.2, .38], [0, .38]], 10); }
    // pérgolas blancas en arco
    o.pintar(0xe6e4dd, 0, .75, 0, .05);
    for (const c of [90, 270]) for (let i = 0; i <= 26; i++) {
      const a = (c - 45 + i * 90 / 26) * GRADO, b = (c - 45 + (i + 1) * 90 / 26) * GRADO;
      o.viga(P(R + 2.2, a, 3.05), P(R + 5.4, a, 3.05), .12, .18);
      if (i % 4 === 0) for (const r of [R + 2.7, R + 4.9]) o.caja(...P(r, a, .1), .28, 2.8, .28);
      if (i < 26) for (const r of [R + 2.7, R + 4.9]) o.viga(P(r, a, 2.9), P(r, b, 2.9), .16, .22);
    }
  }
  // figura humana horizontal de bronce: x hacia la cabeza
  const cuerpoHorizontal = brazoArriba => [
    { k: .12, p: [
      eli([-.35, 0, 0], [.34, .2, .24]), cap([-.2, .02, 0], [.55, .1, 0], .17, .2), eli([.62, .13, 0], [.32, .2, .3]),
      cap([-.4, -.02, .13], [-1.15, .06, .17], .17, .115), cap([-1.15, .06, .17], [-1.1, -.42, .16], .11, .075), cap([-1.1, -.42, .16], [-.98, -.62, .16], .06, .045),
      cap([-.4, -.04, -.13], [-1.05, -.2, -.17], .17, .115), cap([-1.05, -.2, -.17], [-1.75, -.36, -.16], .11, .06), cap([-1.75, -.36, -.16], [-1.95, -.42, -.16], .055, .035),
      cap([.75, .18, -.27], [1.45, .12, -.34], .11, .085), cap([1.45, .12, -.34], [2.1, .16, -.36], .08, .055), eli([2.22, .17, -.36], [.13, .04, .07]),
      ...(brazoArriba
        ? [cap([.72, .2, .27], [.8, .85, .3], .11, .085), cap([.8, .85, .3], [.76, 1.45, .28], .08, .055), eli([.76, 1.58, .28], [.07, .13, .05])]
        : [cap([.75, .18, .27], [1.45, .2, .36], .11, .085), cap([1.45, .2, .36], [2.1, .28, .38], .08, .055), eli([2.22, .3, .38], [.13, .04, .07])]),
      cap([.88, .2, 0], [1.05, .28, 0], .1, .09), eli([1.16, .36, 0], [.19, .16, .14])] },
    { k: .05, p: Array.from({ length: 9 }, (_, i) => { const a = i * .7; return cap([.55 + Math.cos(a) * .18, .3, Math.sin(a) * .2], [.45 + Math.cos(a) * .36, .5 + Math.sin(i * 2.1) * .06, Math.sin(a) * .34], .07, .03); }) }
  ];
  const escalar = (g, e) => g.map(x => ({ k: x.k * e, p: x.p.map(p => p.r ? eli(p.c.map(t => t * e), p.r.map(t => t * e)) : cap(p.a.map(t => t * e), p.b.map(t => t * e), p.ra * e, p.rb * e)) }));
  function fundadores(o, suelo) {
    const y0 = suelo(2249.4, 732);
    o.lugar(2249.4, y0, 732, 100);
    o.pintar(0xb0aca2, TIPO.adoquin, .9).caja(0, -1.6, 0, 9, 1.75, 8);
    const c = [0xa29e94, TIPO.concreto, .92, 0, .22];
    o.pintar(...c).caja(0, .1, 0, 1.7, 1.45, 1.5).trama([[1.5, 2.15], [2.45, 2.5]].map(([y, a]) => [[-a, y, -.8], [a, y, -.8], [a, y, .8], [-a, y, .8]]), true);
    for (const s of [-1, 1]) o.trama([[1.5, 2.0, 2.7, .9], [2.6, 2.35, 3.0, .85], [4.75, 2.9, 3.2, .5]].map(([y, a, b, w]) => [[s * a, y, -w], [s * b, y, -w], [s * b, y, w], [s * a, y, w]]), true);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) o.viga([s * (2.75 + i * .07), 1.9 + i * .5, -.6 + (i % 2) * .5], [s * (2.85 + i * .07), 2.3 + i * .5, .1 + (i % 2) * .5], .16, .12); // relieves
    o.trama([[2.4, .34], [5.65, .24]].map(([y, r]) => anillo(0, 0, r, 6).map(p => [p[0], y, p[1]])), true);
    o.pintar(0x3e3a35, 0, .42, .75, .2);
    o.con(0, 5.85, 0, 0, () => ponerEscultura(o, esculpir(escalar(cuerpoHorizontal(true), 1.12), .055, [-2.5, -1, -.9], [2.8, 2.2, .9])));
  }
  function prometeo(o, suelo) {
    const y0 = suelo(2431.2, 2197.8);
    o.lugar(2431.2, y0, 2197.8, 60);
    o.pintar(0xb0aca2, TIPO.placa, .9).torno(0, -1.5, 0, [[2.6, 0], [2.6, 1.7], [0, 1.7]], 24, false);
    o.pintar(0xa29e94, TIPO.concreto, .92, 0, .22).caja(0, .1, 0, .8, 3.23, .8);
    o.pintar(0x3e3a35, 0, .42, .75, .2).con(-.2, 3.55, 0, 0, () => ponerEscultura(o, esculpir(escalar(cuerpoHorizontal(false), 1), .05, [-2.2, -.9, -.8], [2.6, .9, .8])));
    for (const s of [-1, 1]) o.con(2.15, 3.85, s * .37, 0, () => { for (let i = 0; i < 5; i++) o.pintar(0x8a7a44, 0, .35, .8).tubo([0, 0, 0], [Math.sin(i * 1.2566) * .3, Math.cos(i * 1.2566) * .3, 0], .08, .005, 5); });
  }
  function viajero(o, suelo) { // silueta de lámina: 12 m de alto y 10 m de ancho
    const y0 = suelo(-2746, 200.5);
    o.lugar(-2746, y0, 200.5, 72);
    o.pintar(0xa7a49b, TIPO.concreto, .9).caja(0, -2, 0, 9, 2.5, 2.4);
    const pieza = (color, q, g = .4) => {
      for (let r = 0; r < 2; r++) q = q.flatMap((a, i) => { // redondea los vértices de la silueta
        const b = q[(i + 1) % q.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.min(.3, .32 / L);
        return [[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], [b[0] + (a[0] - b[0]) * t, b[1] + (a[1] - b[1]) * t]];
      });
      const s = signo(q), V = q.map(p => new THREE.Vector2(...p));
      o.pintar(color, 0, .55, .2, .16);
      for (const z of [-g, g]) { const k = q.map(p => o.vert([p[0], p[1] + .5, z], [0, 0, Math.sign(z)], p[0], 0)); for (const t of THREE.ShapeUtils.triangulateShape(V, [])) o.tri(k[t[0]], k[t[1]], k[t[2]]); }
      q.forEach((a, i) => { const b = q[(i + 1) % q.length]; o.cara([[a[0], a[1] + .5, -g], [b[0], b[1] + .5, -g], [b[0], b[1] + .5, g], [a[0], a[1] + .5, g]], 0, [(b[1] - a[1]) * s, -(b[0] - a[0]) * s, 0]); });
    };
    const N = 0x1c1c1c, B = 0xededed;
    pieza(N, [[-1.3, 9.1], [1.0, 9.3], [1.7, 8.6], [1.5, 5.4], [-1.0, 5.1], [-1.8, 7.6]]);                // saco
    pieza(N, [[-1.0, 5.2], [.7, 5.4], [-.6, 3.2], [-3.2, 1.5], [-3.8, 2.2], [-1.9, 3.7]]);              // pierna trasera
    pieza(N, [[.1, 5.3], [1.5, 5.5], [2.9, 3.2], [3.2, .7], [2.3, .6], [1.8, 2.9]]);                    // pierna delantera
    pieza(N, [[1.2, 9.1], [1.7, 8.5], [3.2, 7.4], [4.8, 8.2], [4.6, 8.9], [3.1, 8.4]]);                 // brazo adelante
    pieza(N, [[-1.3, 9.0], [-1.7, 8.1], [-3.2, 6.7], [-3.3, 5.5], [-3.9, 5.6], [-3.9, 7.0]]);           // brazo atrás
    pieza(0x6b4632, [[-4.9, 5.4], [-2.6, 5.5], [-2.5, 3.8], [-4.8, 3.7]], .5);                          // maletín
    pieza(B, [[2.2, .75], [4.2, .5], [4.1, 0], [2.2, 0]]);
    pieza(B, [[-3.3, 1.6], [-3.9, 2.3], [-5, 1.4], [-4.5, .8]]);
    pieza(0xd9b492, [[-.4, 9.2], [-.6, 10.4], [.1, 10.9], [1.2, 10.7], [1.3, 9.9], [.8, 9.2]]);
    pieza(B, [[-.35, 9.35], [.75, 9.35], [.4, 7.9]], .46);
    pieza(0x2e8b57, [[.12, 9.25], [.5, 9.25], [.72, 7.4], [.42, 6.9], [.1, 7.5]], .5);
    pieza(0xe0772a, [[-1.3, 10.5], [2.0, 10.75], [2.0, 11.05], [-1.3, 10.8]], .5);
    pieza(B, [[-.6, 10.85], [1.3, 11], [1.1, 12], [-.4, 11.9]], .44);
  }
  function rebeca(o, suelo) {
    const y0 = suelo(3222.2, 766.6);
    o.lugar(3222.2, y0, 766.6, 0);
    o.pintar(0xa8a59b, TIPO.placa, .9).torno(0, -1.5, 0, [[1.8, 0], [1.8, 1.65], [0, 1.65]], 24, false).caja(0, .1, 0, 1.0, .6, .8);
    const p = [eli([0, .28, 0], [.24, .2, .2]), cap([0, .35, 0], [.06, .75, 0], .15, .15), eli([.07, .78, 0], [.14, .12, .2]), cap([.1, .9, 0], [.13, .98, 0], .055, .05), eli([.16, 1.08, 0], [.1, .12, .09]),
      cap([.02, .24, .1], [.42, .16, .12], .12, .08), cap([.42, .14, .12], [.02, .06, .13], .08, .045), cap([.02, .24, -.1], [.38, .42, -.13], .12, .08), cap([.38, .42, -.13], [.36, .05, -.13], .075, .045),
      cap([.08, .84, .17], [.26, .6, .24], .055, .045), cap([.26, .6, .24], [.42, .55, .06], .042, .035), cap([.08, .84, -.17], [.3, .66, -.2], .055, .045), cap([.3, .66, -.2], [.42, .62, -.04], .042, .035), eli([.48, .55, 0], [.13, .17, .13])];
    o.pintar(0xcfcabd, 0, .85, 0, .2).con(-.12, .72, 0, 0, () => ponerEscultura(o, esculpir([{ k: .06, p }], .028, [-.4, -.1, -.4], [.8, 1.35, .45])));
  }
  function palindromo(o, suelo) {
    o.lugar(2220.9, suelo(2220.9, 2854.4), 2854.4, 30);
    o.pintar(0xa7a49b, TIPO.concreto, .9).caja(0, -1.5, 0, 4.2, 1.7, 2.6);
    for (const [g, x] of [[0, -.9], [60, 0], [-55, .9]]) o.con(x, .2, 0, g, () => { for (let i = 0; i < 16; i++) o.pintar(i % 2 ? 0x1c1c1c : 0xededed, 0, .5, .2, .12).caja(0, i * .25, 0, 1.27, .25, .06, false); });
  }

  // obras de restauración: andamio y cerramiento. Ubicación ilustrativa.
  function obrasCatedral(o, suelo, y0) {
    const andamio = (x0, x1, z, s, h, base) => {
      o.pintar(0xb9b2a4, 0, .5, .5);
      const n = Math.round((x1 - x0) / 2.5);
      for (let i = 0; i <= n; i++) for (const d of [0, 1.1]) o.tubo([x0 + i * 2.5, base, z + s * d], [x0 + i * 2.5, h + 1, z + s * d], .05, .05, 5);
      for (let y = 2; y <= h; y += 2) {
        for (const d of [0, 1.1]) for (const e of [0, 1]) o.viga([x0, y + e, z + s * d], [x0 + n * 2.5, y + e, z + s * d], .05, .05);
        o.pintar(0x9b7b52, 0, .9).caja(x0 + n * 1.25, y - .06, z + s * .55, n * 2.5, .06, 1.05, false).pintar(0xb9b2a4, 0, .5, .5);
      }
      for (let i = 0; i < n; i += 2) o.viga([x0 + i * 2.5, 0, z + s * 1.15], [x0 + i * 2.5 + 2.5, 4, z + s * 1.15], .05, .05);
      o.pintar(0x5f8f78, 0, .95);
      for (let i = 0; i < n; i += 3) o.cara([[x0 + i * 2.5, 2, z + s * 1.2], [x0 + i * 2.5 + 5, 2, z + s * 1.2], [x0 + i * 2.5 + 5, h, z + s * 1.2], [x0 + i * 2.5, h, z + s * 1.2]], 0, [0, 0, s]);
    };
    andamio(-52, -9, -16.4, -1, 12, -7);
    andamio(-52, -9, 16.4, 1, 12, -7);
    // cubierta provisional en un tramo del techo
    o.pintar(0xc3c8c6, TIPO.corrugado, .6, .2);
    for (const s of [-1, 1]) o.cara([[-46, 18.45, s * 7.1], [-22, 18.45, s * 7.1], [-22, 21.95, 0], [-46, 21.95, 0]], [[0, 0], [24, 0], [24, 8], [0, 8]], [0, 1, s * .4]);
    for (let i = 0; i < 13; i++) {
      const z = -15 + i * 2.5, y = suelo(...o.mundo(5.2, z)) - y0;
      o.pintar(0x3f7a62, 0, .9).caja(5.2, y, z, .06, 2.1, 2.44).pintar(0x8a7a60, 0, .9).caja(5.2, y, z - 1.25, .1, 2.3, .1);
    }
  }

  const F_OSM = { nombre: 'OpenStreetMap', url: 'https://www.openstreetmap.org/copyright' };
  const F_ARTE = { nombre: 'Arte Público Pereira, inventario municipal, 2021', url: 'https://aeromate.gov.co/wp-content/uploads/2022/05/Arte-Publico-Pereira-PDF-2021.pdf' };
  // fuentes de las medidas y fechas del texto, cuando la fuente principal es la nota del sismo
  const FUENTE_TEXTO = {
    'Catedral de Nuestra Señora de la Pobreza': [{ nombre: 'Tesis sobre la catedral, Universidad Nacional de Colombia, 2025', url: 'https://bffrepositorio.unal.edu.co/server/api/core/bitstreams/cbb52ac8-66d6-4c94-b0fa-ce987e909ea9/content' }],
    'Bolívar Desnudo': [F_ARTE],
    'Viaducto César Gaviria Trujillo': [{ nombre: 'Wikipedia, César Gaviria Trujillo Viaduct', url: 'https://en.wikipedia.org/wiki/C%C3%A9sar_Gaviria_Trujillo_Viaduct' }],
    'Megacable': [{ nombre: 'POMA', url: 'https://poma.net/en/work/megacable-pereira' }, { nombre: 'Wikipedia, Megacable (Pereira)', url: 'https://es.wikipedia.org/wiki/Megacable_(Pereira)' }],
    'Estadio Hernán Ramírez Villegas': [{ nombre: 'Wikipedia, Estadio Hernán Ramírez Villegas', url: 'https://en.wikipedia.org/wiki/Estadio_Hern%C3%A1n_Ram%C3%ADrez_Villegas' }],
    'Aeropuerto Internacional Matecaña': [{ nombre: 'El Tiempo, nueva terminal del aeropuerto', url: 'https://www.eltiempo.com/colombia/otras-ciudades/el-aeropuerto-matecana-de-pereira-estrena-obras-536124' }]
  };
  // nombre, x, z, altura de la etiqueta sobre el suelo, texto, estado tras el sismo, fuente, vista, aproximado
  const FICHAS = [
    ['Catedral de Nuestra Señora de la Pobreza', 1614, 36, 50, 'Fachada de ladrillo y torre central con relojes, reconstruida entre 1906 y 1917. La linterna llega a 46 m.', 'Sigue en pie, con daños severos y obras de restauración. El andamio del modelo es ilustrativo.', { nombre: 'ACI Prensa / EWTN, 18 dic 2026', url: 'https://www.ewtnnews.com/es/mundo/america/restauracion-catedrales-basilicas-terremoto-colombia' }, [1650, 40, 105, 82, 15], false],
    ['Plaza de Bolívar', 1703, 75, 10, 'Centro cívico de Pereira, con piso de adoquín rojo y bandas grises.', 'No se encontró la fecha exacta de reapertura.', { nombre: 'La Patria, 22 dic 2026', url: 'https://www.lapatria.com/eje-cafetero/hasta-aqui-pudimos-solos-damnificados-del-terremoto-en-pereira-instalaron-un-sos-en-la' }, [1705, 78, 100, 110, 38], false],
    ['Bolívar Desnudo', 1719.6, 81.1, 14, 'Bronce de Rodrigo Arenas Betancourt: 9 m de alto sobre una base de 2 m. La orientación del modelo es estimada.', 'Sigue en su lugar. No se encontró una evaluación técnica de la obra.', { nombre: 'EFE en Infobae, 11 ago 2026', url: 'https://www.infobae.com/america/agencias/2026/08/11/pereira-vive-entre-la-busqueda-de-desaparecidos-y-la-zozobra-un-dia-despues-del-terremoto/' }, [1719.6, 81, 27, 330, 6], false],
    ['Viaducto César Gaviria Trujillo', 2636, -257, 62, 'Puente atirantado de 1997 entre Pereira y Dosquebradas. Tramo central de 211 m y 72 tirantes. La posición de los pilonos es estimada.', 'No se encontró un reporte oficial sobre su estado después del sismo.', { nombre: 'Wikipedia, César Gaviria Trujillo Viaduct', url: 'https://en.wikipedia.org/wiki/C%C3%A9sar_Gaviria_Trujillo_Viaduct' }, [2640, -262, 330, 300, 9], false],
    ['Megacable', 2628, 1664, 22, 'Cable aéreo de 3,4 km y cuatro estaciones, en servicio desde 2021. La altura de cada pilona es estimada.', 'Volvió a operar el 24 de agosto. Megabús descartó daño estructural.', { nombre: 'Alcaldía de Pereira, 13 oct 2026', url: 'https://www.pereira.gov.co/publicaciones/11392/megabus-presento-balance-de-gestion-y-avances-en-la-recuperacion-de-los-sistemas-de-transporte-tras-el-sismo-del-10-de-agosto/' }, [2628, 1664, 130, 320, 18], false],
    ['Edificio Invico', 2181, 726, 54, 'Torre de 15 pisos en la avenida Circunvalar, inaugurada en 1973.', 'Las columnas del piso 12 fallaron. Fue implosionado el 29 de noviembre. El lote se muestra de forma ilustrativa.', { nombre: 'El Tiempo, 29 nov 2026', url: 'https://www.eltiempo.com/colombia/otras-ciudades/invico-el-edificio-que-marco-la-historia-de-pereira-y-que-tuvo-que-ser-demolido-tras-el-terremoto-por-que-no-pudo-salvarse-3605359' }, [2180, 727, 120, 300, 36], false],
    ['Alcaldía de Pereira', 1786, 57, 40, 'Palacio Municipal, en la carrera 7 con calle 19. Alturas y pisos estimados.', 'Quedó en pie, pero fue evacuado. En noviembre seguía desocupado.', { nombre: 'Minuto60, 17 nov 2026', url: 'https://www.minuto60.com/colombia/pereira-denuncian-posibles-pliegos-amarrados-contrato-millonario/19071' }, [1776, 58, 105, 262, 20], true],
    ['Gobernación de Risaralda', 1728, 672, 27, 'Palacio Departamental, de concreto a la vista. Altura estimada por número de pisos.', 'Desocupado por daños graves. Un primer estudio apunta a demoler el bloque de seis pisos.', { nombre: 'Alerta (RCN), 24 nov 2026', url: 'https://www.alerta.com.co/actualidad-nacional/edificio-gobernacion-risaralda-debera-ser-demolido-terremoto-255414' }, [1728, 662, 125, 330, 22], true],
    ['Palacio de Justicia', -360, -168, 24, 'Bloque de ladrillo y bandas de concreto entre las carreras 7 y 8. Altura estimada.', 'Uso restringido. Cayó parte del enchape de ladrillo; en el modelo, los sitios exactos son ilustrativos.', { nombre: 'Rama Judicial, sismo del 10 ago 2026', url: 'https://www.ramajudicial.gov.co/web/direccion-seccional-de-administracion-judicial-de-pereira/sismo-10-08-2026' }, [-358, -170, 95, 170, 18], true],
    ['Centro Cultural Lucy Tejada', 1963, 307, 28, 'Gran marco de paneles claros con ventanal, junto a Ciudad Victoria. Altura y ubicación de las fachadas estimadas.', 'Estaba en evaluación, según Bonart.', { nombre: 'Bonart, 2026', url: 'https://www.bonart.cat/en/n/47111/the-earthquake-shakes-colombia39s-cultural-heritage-and-leaves-emblematic-spaces-in-pereira-in-ruins' }, [1963, 300, 115, 24, 16], true],
    ['Teatro Santiago Londoño', 1768, 541, 26, 'Teatro municipal, dentro del complejo Fiducentro. Huella real; volumen y fachada aproximados.', 'Sufrió daños graves. La Patria informó que será demolido; Telecafé, que su destino seguía pendiente.', { nombre: 'La Patria, 13 nov 2026', url: 'https://www.lapatria.com/eje-cafetero/entre-lagrimas-y-flores-pereira-despide-al-teatro-santiago-londono-y-al-mural-metafora' }, [1758, 546, 125, 150, 26], true],
    ['Estadio Hernán Ramírez Villegas', -4675, 1143, 30, 'Estadio de la Villa Olímpica, inaugurado en 1971. Cubierta trazada con OpenStreetMap; graderías aproximadas.', 'Muros, vidrios y zonas internas con daños. Cerrado durante todo 2026.', { nombre: 'Infobae, 17 sep 2026', url: 'https://www.infobae.com/colombia/deportes/2026/09/17/deportivo-pereira-en-crisis-economica-y-sin-estadio-el-hernan-ramirez-villegas-seguira-cerrado-hasta-2027/' }, [-4675, 1140, 300, 330, 27], false],
    ['Obelisco de la Villa Olímpica', -4713.8, 963.3, 39, 'Aguja estriada de 35 m con remate rojo.', '', F_OSM, [-4714, 964, 90, 330, 8], false],
    ['Aeropuerto Internacional Matecaña', -3103, -39, 24, 'Terminal abierta en 2020, con cubierta curva y pista de unos 2 km. Altura estimada. Los aviones son simulados.', 'Tres personas murieron al caer el cielo raso. En diciembre operaba el 100 % de los vuelos, con obras pendientes.', { nombre: 'Ciudad Región, 25 dic 2026', url: 'https://ciudadregion.com/regiones/risaralda/pereira/aeropuerto-matecana-pereira-185000-viajeros-diciembre' }, [-3095, -10, 210, 18, 16], false],
    ['Terminal de Transportes', 1855, 1458, 15, 'Terminal de buses, de dos niveles. Huella real; fachada y cubierta aproximadas.', 'Un informe de agosto la reportó cerrada. No se encontró su estado posterior.', { nombre: 'Asocapitales, informe del sismo', url: 'https://www.asocapitales.co/sites/default/files/2026-08/informe-sismo-11-30.pdf' }, [1850, 1455, 190, 60, 28], true],
    ['Edificio Diario del Otún', 1692, 286, 92, 'Torre octogonal de 23 pisos y 85 m, con pilastras rosadas y vidrio azul.', '', F_OSM, [1692, 286, 300, 35, 16], false],
    ['OKO Tower', 2708, 1117, 74, 'Torre de 22 pisos. Fachada aproximada.', '', F_OSM, [2708, 1117, 260, 115, 15], true],
    ['Mónaco', 2850, 1465, 88, 'Conjunto residencial de 27 pisos. La distribución de las torres y la fachada son aproximadas.', '', F_OSM, [2850, 1465, 210, 50, 14], true],
    ['Iglesia San José', 2026, 616, 34, 'Iglesia de la carrera 13. Huella real; el resto del volumen es aproximado.', 'Afectación severa: la aguja central se desprendió durante el sismo.', { nombre: 'El Universo, daños en Pereira', url: 'https://www.eluniverso.com/noticias/internacional/estos-son-los-danos-en-pereira-por-terremoto-nota/' }, [2020, 614, 95, 292, 16], true],
    ['Iglesia del Claret', 1234, -56, 40, 'Templo neogótico con torre lateral, reloj y aguja, frente al parque El Lago. Alturas estimadas.', '', F_OSM, [1234, -44, 85, 0, 16], false],
    ['Parque El Lago Uribe Uribe', 1236, 23, 8, 'Estanque circular de colores con isla central y pérgolas. Medidas estimadas en fotos.', '', { nombre: 'Wikimedia Commons, fotos de referencia', url: 'https://commons.wikimedia.org/wiki/Category:Pereira' }, [1236, 23, 95, 10, 36], true],
    ['Monumento a los Fundadores', 2249.4, 732, 11, 'Obra de 1969 en la avenida Circunvalar: 7 m de alto, alas de concreto y una figura de bronce.', '', F_ARTE, [2249.4, 732, 25, 325, 14], false],
    ['Prometeo', 2431.2, 2197.8, 8, 'Figura horizontal de 4,2 m sobre una columna tallada, en la Universidad Tecnológica de Pereira.', '', F_ARTE, [2431.2, 2197.8, 17, 285, 8], false],
    ['El Viajero', -2746, 200.5, 16, 'Silueta de lámina de un viajero con maletín, de unos 12 m de alto.', '', F_ARTE, [-2746, 200.5, 32, 340, 7], false],
    ['La Rebeca', 3222.2, 766.6, 5, 'Aguadora arrodillada, en cemento, de 1,85 m con su base.', '', F_ARTE, [3222.2, 766.6, 11, 85, 10], false],
    ['Palíndromo', 2220.9, 2854.4, 7, 'Tres planos de acero pintado con franjas blancas y negras, de 4 m de alto.', '', F_ARTE, [2220.9, 2854.4, 25, 0, 10], false],
    ['Ciudad Victoria', 2042, 323, 26, 'Centro comercial de cinco pisos junto a la plaza cívica. Fachada aproximada.', '', F_OSM, [2042, 323, 115, 312, 22], true],
    ['Parque Arboleda', 2910, 836, 28, 'Centro comercial de cinco pisos en la avenida Circunvalar. Fachada aproximada.', '', F_OSM, [2905, 836, 210, 300, 26], true],
    ['Unicentro', -3486, 670, 20, 'Centro comercial de la avenida 30 de Agosto. Altura y fachada aproximadas.', '', F_OSM, [-3486, 670, 330, 340, 30], true]
  ];
  const UNICENTRO = [[-3661.4,731.8], [-3662.8,728.2], [-3665,725], [-3668,722.6], [-3671.4,721], [-3675.4,720.2], [-3679.4,720.6], [-3681.6,705.4], [-3673.2,704.2], [-3673.4,702], [-3658.4,699.6], [-3662.6,671], [-3671.4,672.2], [-3669.6,666], [-3663.4,665.2], [-3663.8,662], [-3630.6,655.4], [-3629.6,660.6], [-3560.2,652.4], [-3560.4,648], [-3549.2,646.2], [-3548.6,652.2], [-3543.6,652.2], [-3543.6,650], [-3523,644.8], [-3506.2,638.2], [-3508,634.2], [-3499.4,630], [-3497.8,633.4], [-3459.6,609], [-3458.2,611], [-3449.6,606.2], [-3452.4,600.2], [-3395.4,571], [-3394,575], [-3386.6,571], [-3387.8,568], [-3331.4,536.6], [-3308.6,578.8], [-3308.6,586.6], [-3317.2,591], [-3319.2,588], [-3344.2,601.4], [-3361,611.2], [-3358.4,618.4], [-3365.8,622.2], [-3361.6,632.8], [-3357.8,634.2], [-3358.8,639.8], [-3354.8,640.8], [-3359,658.8], [-3363,658], [-3368,685.4], [-3370.2,694.2], [-3372,697.6], [-3374.6,700.4], [-3377.6,702.8], [-3381.2,704.4], [-3385,705], [-3388.8,705], [-3392.8,704], [-3396.4,702.2], [-3399.6,699.4], [-3402,696.2], [-3414.8,671.2], [-3417.6,672.8], [-3431.4,649.6], [-3469.2,670.4], [-3471.4,666.4], [-3497.6,681], [-3495.6,685], [-3505.4,691.2], [-3513.2,694.4], [-3521.6,695.6], [-3559,699.2], [-3558.4,704.4], [-3583.4,707.8], [-3581.2,722.8], [-3637.4,730.6], [-3636,737], [-3645.2,738.2], [-3645.8,732.8], [-3661,735.6]];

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
        const malla = new THREE.Mesh(g, m);
        malla.castShadow = malla.receiveShadow = true;
        return this.capa(capa, malla, padre);
      };
      const lote = (...fs) => { const o = new Obra(); o.tramos = []; for (const f of fs) { const i = o.I.length; f(o); o.tramos.push([i, o.I.length - i]); } return o; };

      // --- plaza y centro
      const yc = suelo(1652.5, 39.6);
      const enCatedral = f => o => { o.lugar(1650.4, yc, 39.5, 95.9); f(o); };
      poner(lote(enCatedral(catedral), o => { o.lugar(1610, yc, 50, 90); anexoCatedral(o, yc, Math.min(suelo(1573, 61), suelo(1577, 46))); }));
      const ye = suelo(1719.6, 81.1);
      poner(lote(o => plaza(o, suelo), o => { o.lugar(1719.6, ye, 81.1, 276); baseBolivar(o); o.con(-.6, 2, 0, 0, bolivarDesnudo); }), this.raiz, matP);
      poner(lote(o => alcaldia(o, suelo), o => torrePlaza(o, suelo), o => diarioOtun(o, suelo), o => lucyTejada(o, suelo), o => centroVictoria(o, suelo)));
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
      const oDan = lote(o => gobernacion(o, suelo), o => teatro(o, suelo)), danados = oDan.geometria();
      poner(null, this.antes, mat, 'hitos', danados);
      const mDan = poner(null, this.despues, matD, 'hitos', danados);
      // Para la reconstrucción imaginada (obra.js): qué parte de cada malla es cada lugar.
      // p: punto dentro del edificio; hoy: lo que se retira; sano: lo que queda; alto: hasta dónde llega el andamio; desde: fracción que nunca se cae
      const [invA, joseA] = oAntes.tramos, [catD, palD] = oHoy.tramos, [gob, tea] = oDan.tramos, joseD = [0, mJose.geometry.index.count];
      this.obraHitos = {
        mat, crea: u => material(this.U, true, u, conSalas),
        lista: [
          { nombre: 'Edificio Invico', p: [[2181, 726]], alza: 1, hoy: [mInv, invD], sano: [mAntes, invA], alto: 46, total: 57, desde: 0 },
          { nombre: 'Iglesia San José', p: [[2028, 616]], alza: 0, hoy: [mJose, joseD], sano: [mAntes, joseA], alto: 18, total: 34, desde: .54 },
          { nombre: 'Gobernación de Risaralda', p: [[1728, 679], [1724, 628], [1748, 640]], alza: 0, hoy: [mDan, gob], sano: [mDan, gob], alto: [22, 7.6, 7.6], total: 26, desde: 2 },
          { nombre: 'Teatro Santiago Londoño', p: [[1752, 550]], alza: 0, hoy: [mDan, tea], sano: [mDan, tea], alto: 11, total: 22, desde: 2 },
          { nombre: 'Catedral de Nuestra Señora de la Pobreza', p: [[1608, 34]], alza: 0, extra: [mHoy, catD] },
          { nombre: 'Palacio de Justicia', p: [[-360, -166]], alza: 0, extra: [mHoy, palD], alto: 19 }
        ]
      };

      this.megacable(mat, suelo);
      this.tiempoHitos = performance.now() - t0;

      this.fichasHitos = FICHAS.map(([nombre, x, z, h, texto, estado, fuente, v, aprox]) => ({
        nombre, x, z, y: (nombre.startsWith('Viaducto') ? this.viaducto.y : suelo(x, z)) + h, texto, estado, fuente, fuenteTexto: FUENTE_TEXTO[nombre],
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

    megacable(mat, suelo) {
      const grupo = new THREE.Group(), { apoyos, ruta } = trazarCable(suelo), o = new Obra();
      const rumbo = (a, b) => Math.atan2(b.x - a.x, -(b.z - a.z)) / GRADO;
      apoyos.forEach((a, i) => {
        const p = apoyos[Math.max(0, i - 1)], q = apoyos[Math.min(apoyos.length - 1, i + 1)];
        if (a.est) {
          const dirs = [];
          if (p !== a) dirs.push(rumbo(a, p) - 90);
          if (q !== a) dirs.push(rumbo(a, q) - 90);
          o.lugar(a.x, a.g, a.z, 90);
          estacion(o, ESTACIONES[a.est - 1], a, dirs, suelo);
        } else {
          o.lugar(a.x, a.g, a.z, rumbo(p, q));
          pilonaCable(o, a.y - a.g);
        }
      });
      this.rutaCable = ruta;
      this.acCable = [0];
      for (let i = 1; i < ruta.length; i++) this.acCable.push(this.acCable[i - 1] + Math.hypot(ruta[i][0] - ruta[i - 1][0], ruta[i][2] - ruta[i - 1][2]));
      // cables portadores: tubo fino de cerca y línea de lejos
      const L = [];
      o.lugar(0, 0, 0, 90).pintar(0x2f3335, 0, .55, .5);
      for (const l of [-2.6, 2.6]) for (let i = 1; i < ruta.length; i++) {
        const p = ruta[i - 1], c = ruta[i], d = Math.hypot(c[0] - p[0], c[2] - p[2]) || 1, nx = -(c[2] - p[2]) / d * l, nz = (c[0] - p[0]) / d * l;
        const A = [p[0] + nx, p[1], p[2] + nz], B = [c[0] + nx, c[1], c[2] + nz];
        o.tubo(A, B, .045, .045, 4);
        L.push(...A, ...B);
      }
      const malla = new THREE.Mesh(o.geometria(), mat);
      malla.castShadow = malla.receiveShadow = true;
      grupo.add(malla);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(L, 3));
      grupo.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x2f3335, transparent: true, opacity: .55 })));
      this.cabinas = new THREE.InstancedMesh(cabina(), material(this.U, false), 50); // material aparte: no tienen cuartos que mostrar y así no se compilan de más
      this.cabinas.frustumCulled = false;
      this.cabinas.castShadow = true;
      grupo.add(this.cabinas);
      this.capa('cable', grupo);
    }
  });
}
