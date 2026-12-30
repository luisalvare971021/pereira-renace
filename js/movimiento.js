// Vehículos, peatones y cabinas del Megacable. Todo el movimiento es simulado: no representa aforos reales.
'use strict';

// ---- constructor de piezas: triángulos con color y material por vértice
// Material (cuarto componente): 0 pintura, 1 vidrio, 2 mate, 3 metal, 4 farola, 5 luz trasera, 6 aviso luminoso, 7 ropa, 8 piel,
// 20 placa y 21 aviso de taxi (salen del atlas de mobiliario.js)
class Pieza {
  constructor() { this.P = []; this.C = []; this.E = []; this.extra = [0, 0, 0, 0]; }
  tri(a, b, c, col) {
    for (const p of [a, b, c]) {
      this.P.push(p[0], p[1], p[2]);
      this.C.push(col[0], col[1], col[2], col[3] ?? 2);
      this.E.push(...this.extra);
    }
  }
  cuad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
  caja(x, y, z, w, h, l, col, adelgaza = 1) {
    const X = w / 2, Y = h / 2, Z = l / 2, v = (i, j, k) => [x + i * X * (j > 0 ? adelgaza : 1), y + j * Y, z + k * Z * (j > 0 ? adelgaza : 1)];
    const q = (a, b, c, d) => this.cuad(v(...a), v(...b), v(...c), v(...d), col);
    q([-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]);
    q([1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]);
    q([1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]);
    q([-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]);
    q([-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]);
    q([-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]);
  }
  // tubo por varios puntos [x,y,z,rx,rz?]; tapas en los extremos
  tubo(pts, lados, col) {
    const A = new THREE.Vector3(), B1 = new THREE.Vector3(), eje = new THREE.Vector3(), an = [];
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      eje.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      A.set(Math.abs(eje.x) > .9 ? 0 : 1, Math.abs(eje.x) > .9 ? 1 : 0, 0);
      A.addScaledVector(eje, -A.dot(eje)).normalize();
      B1.crossVectors(eje, A);
      const l = [];
      for (let k = 0; k < lados; k++) {
        const g = (k + .5) / lados * 6.28319, c = Math.cos(g) * p[3], s = Math.sin(g) * (p[4] ?? p[3]);
        l.push([p[0] + A.x * c + B1.x * s, p[1] + A.y * c + B1.y * s, p[2] + A.z * c + B1.z * s]);
      }
      an.push(l);
      if (i) for (let k = 0; k < lados; k++) {
        const m = (k + 1) % lados;
        this.cuad(an[i - 1][k], an[i - 1][m], l[m], l[k], col);
      }
    });
    const f = an[an.length - 1];
    for (let k = 1; k < lados - 1; k++) {
      this.tri(an[0][0], an[0][k + 1], an[0][k], col);
      this.tri(f[0], f[k], f[k + 1], col);
    }
  }
  esfera(x, y, z, rx, ry, rz, gajos, anillos, col, desde = 0, hasta = 1) {
    const p = (i, j) => {
      const t = (desde + (hasta - desde) * i / anillos) * Math.PI, g = j / gajos * 6.28319;
      return [x + rx * Math.sin(t) * Math.sin(g), y + ry * Math.cos(t), z + rz * Math.sin(t) * Math.cos(g)];
    };
    for (let i = 0; i < anillos; i++) for (let j = 0; j < gajos; j++) this.cuad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), col);
  }
  // lámina de medio ancho a y medio alto h que mira hacia +z (s = 1) o -z (s = -1); lleva las coordenadas del dibujo
  lamina(x, y, z, a, h, s, col) {
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      this.P.push(x + (i * 2 - 1) * a * s, y + (j * 2 - 1) * h, z);
      this.C.push(col[0], col[1], col[2], col[3]);
      this.E.push(i, j, 0, 0);
    }
  }
  // rueda con eje en x: llanta, costado y rin
  rueda(x, y, z, r, ancho, lados, rin) {
    const s = Math.sign(x) || 1, negro = [.018, .018, .02, 2], costado = [.03, .03, .032, 2];
    const p = (rr, xx, k) => [xx, y + rr * Math.cos(k / lados * 6.28319), z + rr * Math.sin(k / lados * 6.28319)], xe = x + s * ancho / 2, xi = x - s * ancho / 2;
    for (let k = 0; k < lados; k++) {
      const k2 = k + 1, g = (a, b, c, d, col) => s > 0 ? this.cuad(a, b, c, d, col) : this.cuad(d, c, b, a, col);
      g(p(r, xi, k), p(r, xi, k2), p(r, xe, k2), p(r, xe, k), negro);
      if (rin === true) g(p(r, xi, k2), p(r, xi, k), p(0, xi, k), p(0, xi, k2), negro); // cara interior
      g(p(r, xe, k), p(r, xe, k2), p(r * .66, xe, k2), p(r * .66, xe, k), costado);
      if (this.extra[3]) this.extra[1] += 1; // el rin se ve borroso cuando gira rápido
      g(p(r * .66, xe, k), p(r * .66, xe, k2), p(r * .1, xe - s * (this.extra[3] ? .005 : .02), k2), p(r * .1, xe - s * (this.extra[3] ? .005 : .02), k), !rin ? [.075, .075, .08, 3] : (rin > 1 ? k % rin : k % 2) ? [.05, .05, .055, 2] : [.42, .43, .45, 3]);
      if (this.extra[3]) this.extra[1] -= 1;
    }
  }
  // carrocería por estaciones [z, ancho/2, bajo, cintura, techo, techo/2, lateral, techo, luces]
  // lateral: 0 lata, 1 vidrio, 2 negro. techo: 0 lata, 1 vidrio, 2 negro. luces: 1 farola, 2 trasera
  carroceria(est, fino, faja) {
    const anillo = ([z, w, yb, ys, yr, wr]) => {
      const t = Math.max(ys, yr), a = ys - yb;
      return fino
        ? [[0, yb, z], [w * .88, yb, z], [w * .975, yb + a * .13, z], [w, yb + a * .34, z], [w * 1.004, yb + a * .62, z], [w * .985, yb + a * .87, z], [w * .93, ys, z], [wr, Math.max(ys, yr - .07), z], [wr * .93, Math.max(ys, yr - .015), z], [wr * .6, t + .015, z], [0, t + .028, z]]
        : [[w * .97, yb, z], [w, ys - .02, z], [wr, t, z], [0, t + .03, z]];
    };
    const neg = [.022, .022, .024, 2], pin = [1, 1, 1, 0], vid = [.012, .016, .02, 1], far = [.62, .65, .68, 4], col = [.30, .010, .010, 5], n = fino ? 10 : 3, cristal = fino ? 6 : 1;
    const elige = m => m === 2 ? neg : m ? vid : pin;
    const mat = (k, lat, tec, luz) => {
      if (fino && k < 2) return neg;
      if (k < cristal) {
        if (fino && luz && k >= 4) return luz > 1 ? col : k === 5 ? far : pin;
        return faja && k < (fino ? 4 : 1) ? faja : pin;
      }
      return k === cristal ? elige(lat) : elige(tec);
    };
    const R = est.map(anillo), esp = p => [-p[0], p[1], p[2]];
    for (let i = 1; i < est.length; i++) for (let k = 0; k < n; k++) {
      const a = R[i - 1][k], b = R[i][k], c = R[i][k + 1], d = R[i - 1][k + 1], q = est[i - 1], m = mat(k, q[6], q[7], q[8]);
      this.cuad(b, a, d, c, m);
      this.cuad(esp(a), esp(b), esp(c), esp(d), m);
    }
    for (const [r, s] of [[R[0], -1], [R[R.length - 1], 1]]) for (let k = 0; k < n; k++) {
      const a = r[k], b = r[k + 1], c = esp(b), d = esp(a), m = k < 2 && fino ? neg : faja && k < 4 && fino ? faja : pin;
      if (s > 0) this.cuad(d, a, b, c, m); else this.cuad(a, d, c, b, m);
    }
  }
  geometria(arista = 38) {
    const n = this.P.length / 3, P = this.P, F = new Float32Array(n), N = new Float32Array(n * 3), mapa = new Map(), corte = Math.cos(arista * Math.PI / 180);
    for (let i = 0; i < n; i += 3) {
      const a = i * 3, ux = P[a + 3] - P[a], uy = P[a + 4] - P[a + 1], uz = P[a + 5] - P[a + 2], vx = P[a + 6] - P[a], vy = P[a + 7] - P[a + 1], vz = P[a + 8] - P[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1;
      for (let k = 0; k < 3; k++) {
        N.set([x / l, y / l, z / l], (i + k) * 3);
        F[i + k] = l;
        const c = P[a + k * 3].toFixed(3) + ',' + P[a + k * 3 + 1].toFixed(3) + ',' + P[a + k * 3 + 2].toFixed(3);
        let q = mapa.get(c);
        if (!q) mapa.set(c, q = []);
        q.push(i + k);
      }
    }
    const S = new Float32Array(n * 3);
    for (const q of mapa.values()) for (const i of q) {
      let x = 0, y = 0, z = 0;
      for (const j of q) if (N[i * 3] * N[j * 3] + N[i * 3 + 1] * N[j * 3 + 1] + N[i * 3 + 2] * N[j * 3 + 2] > corte) {
        x += N[j * 3] * F[j];
        y += N[j * 3 + 1] * F[j];
        z += N[j * 3 + 2] * F[j];
      }
      const l = Math.hypot(x, y, z) || 1;
      S.set([x / l, y / l, z / l], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(S, 3));
    g.setAttribute('aC', new THREE.Float32BufferAttribute(this.C, 4));
    if (this.E.some(v => v)) g.setAttribute('aE', new THREE.Float32BufferAttribute(this.E, 4));
    return g;
  }
}

{
  // Tipos de vehículo
  const COMPACTO = 0, SEDAN = 1, CAMIONETA = 2, PLATON = 3, FURGON = 4, BUS = 5, ARTICULADO = 6, MOTO = 7, TAXI = 8, REMOLQUE = 9, MOTOSOLA = 10;
  const LARGO = [3.6, 4.4, 4.4, 5.1, 4.7, 9.4, 17.6, 2, 3.6, 7.4, 2], ANCHO = [1.6, 1.72, 1.84, 1.84, 1.8, 2.44, 2.54, .7, 1.6, 2.54, .6], ALTO = [1.5, 1.46, 1.7, 1.78, 1.95, 3, 3.2, 1.6, 1.5, 3.2, 1.1];
  // Por tipo: distancia entre ejes, radio de la rueda y metros que tarda la trompa en tomar el rumbo del recorrido
  const BATALLA = [2.3, 2.7, 2.7, 3.1, 2.95, 5.1, 5.4, 1.28, 2.3, 1, 1.28], RADIO = [.29, .31, .36, .38, .33, .48, .48, .3, .29, .48, .3], COLEO = [.7, .8, .8, .9, .85, 1.2, .8, .4, .7, 1, .4];
  const PLAN = 5; // tramos que cada vehículo lleva decididos por delante
  const SUELTA = 2.5; // metros que la cola se aleja de un cruce antes de dejarlo libre: ahí todavía estorba a quien sale por otro lado
  const NIVEL = 3; // metros de diferencia de altura desde los que se está en otra vía: encima o debajo de un puente
  const VISTA = 200; // metros alrededor de quien mira donde cada vehículo comprueba con su forma real que su camino esté libre
  // Metros que se montan dos rectángulos, o 0. De cada uno: centro, rumbo (seno y coseno), medio largo y medio ancho
  const montan = (x, z, s, c, l, a, X, Z, S, C, L, A) => {
    const dx = X - x, dz = Z - z, R = l + a + L + A;
    if (dx * dx + dz * dz > R * R) return 0;
    const cos = Math.abs(s * S + c * C), sen = Math.abs(s * C - c * S);
    return Math.max(0, Math.min(l + L * cos + A * sen - Math.abs(dx * s + dz * c), a + L * sen + A * cos - Math.abs(dx * c - dz * s),
      L + l * cos + a * sen - Math.abs(dx * S + dz * C), A + l * sen + a * cos - Math.abs(dx * C - dz * S)));
  };
  const NEGRO = [.022, .022, .024, 2], FARO = [.75, .78, .8, 4], COLA = [.34, .012, .012, 5], METAL = [.5, .51, .53, 3], VIDRIO = [.012, .016, .02, 1];

  function ruedas(p, zs, r, w, fino, ancho = .2) {
    if (!fino) {
      for (const z of zs) p.caja(0, r, z, w * 2 + .01, r * 1.9, r * 1.8, NEGRO);
      return;
    }
    for (const z of zs) for (const s of [-1, 1]) {
      // guardafango: disco oscuro apenas por fuera de la lata
      const R = r * 1.15, X = s * (w + .004), n = 10;
      for (let k = 0; k < n; k++) {
        const a = k / n * 3.14159, b = (k + 1) / n * 3.14159, q = [X, r + Math.sin(a) * R, z + Math.cos(a) * R], t = [X, r + Math.sin(b) * R, z + Math.cos(b) * R];
        if (s > 0) p.tri([X, r, z], t, q, NEGRO); else p.tri([X, r, z], q, t, NEGRO);
      }
      if (!Pieza.sinRuedas) {
        p.extra = [s * (w - ancho / 2 + .012), 0, z, r];
        p.rueda(s * (w - ancho / 2 + .012), r, z, r, ancho, 16, true);
        p.extra = [0, 0, 0, 0];
      }
    }
  }
  // junta de puertas, manijas, espejos, parrilla, exploradoras y placas
  let deTaxi = 0; // los de servicio público llevan placa blanca
  function detalles(p, w, y, zEsp, zf, zr, puertas, yb = .34) {
    for (const s of [-1, 1]) {
      p.tubo([[s * (w - .06), y + .03, zEsp + .02, .02], [s * (w + .07), y + .06, zEsp, .022]], 4, NEGRO);
      if (Pieza.sinRuedas) { // espejo con vidrio, para verlo de cerca
        p.tubo([[s * (w + .02), y + .105, zEsp + .045, .040, .022], [s * (w + .06), y + .11, zEsp + .035, .068, .040], [s * (w + .15), y + .11, zEsp + .01, .066, .040], [s * (w + .20), y + .10, zEsp - .01, .040, .026]], 14, [1, 1, 1, 0]);
        p.caja(s * (w + .115), y + .11, zEsp - .031, .125, .068, .008, [.11, .13, .15, 3]);
      } else p.esfera(s * (w + .10), y + .10, zEsp, .085, .065, .05, 7, 4, [1, 1, 1, 0]);
      for (const z of puertas) p.caja(s * (w + .001), (y + yb) / 2 + .02, z, .008, y - yb - .22, .014, NEGRO);
      for (const z of puertas.slice(0, -1)) p.caja(s * (w + .006), y - .13, z + .14, .022, .026, .13, [1, 1, 1, 0]);
    }
    p.caja(0, yb + .26, zf - .012, w * .92, .09, .035, NEGRO);
    p.caja(0, yb + .07, zf - .02, w * 1.15, .12, .05, NEGRO);
    p.caja(0, yb + .15, zf + .002, .35, .175, .016, NEGRO);
    p.lamina(0, yb + .15, zf + .012, .165, .0825, 1, [deTaxi, 0, 0, 20]);
    p.caja(0, yb + .36, zr + .006, .35, .175, .016, NEGRO);
    p.lamina(0, yb + .36, zr - .004, .165, .0825, -1, [deTaxi, 0, 0, 20]);
    p.caja(0, yb + .04, zr + .02, w * 1.3, .1, .06, NEGRO);
    for (const s of [-1, 1]) {
      p.caja(s * w * .60, yb + .075, zf - .035, .17, .075, .06, NEGRO);
      p.caja(s * w * .60, yb + .075, zf - .004, .10, .05, .012, FARO); // exploradora
      p.caja(s * w * .56, yb + .06, zr + .0, .13, .035, .03, COLA);   // reflectivo
      p.tubo([[s * w * .5, yb - .06, zr + .12, .028], [s * w * .5, yb - .06, zr - .015, .03]], 7, s > 0 ? METAL : NEGRO);
    }
  }
  const luzLejana = (p, w, y, zf, zr) => {
    for (const s of [-1, 1]) {
      p.caja(s * w, y, zf, .3, .14, .08, FARO);
      p.caja(s * w, y + .12, zr, .24, .16, .08, COLA);
    }
  };
  // Estaciones intermedias con curva suave (Hermite monótona) para ver la carrocería de cerca
  const curvas = est => {
    const sale = [], pend = (i, k) => {
      if (!i || i === est.length - 1) return 0;
      const a = (est[i][k] - est[i - 1][k]) / (est[i][0] - est[i - 1][0]), b = (est[i + 1][k] - est[i][k]) / (est[i + 1][0] - est[i][0]);
      return a * b <= 0 ? 0 : 2 * a * b / (a + b);
    };
    est.forEach((e, i) => {
      const luz = e[8] === 1 && e[0] < 1.9 ? 0 : e[8]; // farolas cortas, solo en la trompa
      sale.push([...e.slice(0, 8), luz]);
      const s = est[i + 1];
      if (!s) return;
      const L = s[0] - e[0], n = Math.min(6, Math.ceil(L / .09));
      for (let j = 1; j < n; j++) {
        const t = j / n, q = [e[0] + L * t];
        for (let k = 1; k < 6; k++) q.push((1 + 2 * t) * (1 - t) ** 2 * e[k] + t * (1 - t) ** 2 * L * pend(i, k) + t * t * (3 - 2 * t) * s[k] + t * t * (t - 1) * L * pend(i + 1, k));
        sale.push([...q, e[6], e[7], luz]);
      }
    });
    return sale;
  };
  const armaAuto = (est, f, ejes, r, det, luz) => {
    const p = new Pieza(), w = Math.max(...est.map(e => e[1]));
    p.carroceria(Pieza.sinRuedas ? curvas(est) : f ? est : est.filter(e => !e[9]), f);
    ruedas(p, ejes, r, w - .012, f, r > .34 ? .24 : .2);
    if (f) detalles(p, ...det); else luzLejana(p, ...luz);
    return p;
  };
  // la última columna marca estaciones que solo usa el modelo cercano
  const COMPACTA = [[-1.80, .50, .36, .70, .72, .44, 0, 0, 0], [-1.775, .66, .31, .80, .83, .56, 0, 0, 2, 1], [-1.70, .755, .27, .92, .99, .62, 0, 1, 2], [-1.36, .795, .24, .965, 1.43, .60, 0, 0, 0], [-1.12, .80, .22, .965, 1.485, .60, 1, 0, 0], [-.30, .80, .22, .955, 1.51, .605, 2, 0, 0], [-.22, .80, .22, .955, 1.51, .605, 1, 0, 0], [.10, .80, .22, .95, 1.495, .60, 1, 0, 0, 1], [.38, .80, .22, .945, 1.44, .59, 1, 1, 0], [1.0, .79, .23, .925, .965, .68, 0, 0, 0], [1.35, .775, .24, .87, .905, .64, 0, 0, 1], [1.62, .73, .27, .79, .815, .58, 0, 0, 1, 1], [1.76, .62, .30, .70, .715, .49, 0, 0, 0, 1], [1.82, .48, .35, .60, .61, .40, 0, 0, 0]];
  const FORMAS = {
    [COMPACTO]: f => armaAuto(COMPACTA, f, [-1.14, 1.16], .29, [.80, .955, .60, 1.82, -1.80, [-1.05, -.26, .68]], [.58, .70, 1.72, -1.76]),
    [TAXI](f) {
      deTaxi = 1;
      const p = FORMAS[COMPACTO](f);
      deTaxi = 0;
      p.caja(0, 1.585, -.1, .52, .15, .17, [.9, .82, .55, 6], .86);
      if (f) for (const s of [-1, 1]) p.lamina(0, 1.587, -.1 + s * .0825, .225, .062, s, [1, 1, 1, 21]);
      if (f) for (const s of [-1, 1]) p.caja(s * .806, .62, .2, .008, .12, .34, NEGRO);
      return p;
    },
    [SEDAN]: f => armaAuto([[-2.20, .50, .36, .74, .76, .44, 0, 0, 0], [-2.17, .70, .31, .86, .88, .60, 0, 0, 2, 1], [-2.06, .80, .27, .95, .98, .66, 0, 0, 2], [-1.80, .835, .25, .965, 1.0, .68, 0, 0, 0, 1], [-1.50, .85, .23, .97, 1.01, .68, 0, 1, 0], [-1.0, .855, .21, .96, 1.36, .60, 1, 0, 0], [-.70, .86, .21, .955, 1.42, .605, 1, 0, 0, 1], [-.40, .86, .21, .95, 1.445, .605, 2, 0, 0], [-.32, .86, .21, .95, 1.445, .605, 1, 0, 0], [.02, .86, .21, .945, 1.43, .60, 1, 0, 0, 1], [.30, .86, .21, .94, 1.385, .59, 1, 1, 0], [1.02, .85, .22, .915, .95, .72, 0, 0, 0], [1.55, .835, .24, .86, .89, .68, 0, 0, 1], [1.95, .78, .27, .78, .80, .60, 0, 0, 1, 1], [2.12, .66, .30, .69, .70, .50, 0, 0, 0, 1], [2.21, .48, .35, .58, .59, .40, 0, 0, 0]], f, [-1.34, 1.36], .31, [.86, .95, .55, 2.21, -2.20, [-1.14, -.36, .62]], [.62, .70, 2.08, -2.14]),
    [CAMIONETA]: f => armaAuto([[-2.18, .58, .46, .84, .87, .5, 0, 0, 0], [-2.14, .78, .41, .96, 1.0, .66, 0, 0, 2, 1], [-2.05, .875, .36, 1.05, 1.14, .73, 0, 1, 2], [-1.80, .90, .33, 1.085, 1.60, .69, 0, 0, 0], [-1.60, .91, .32, 1.09, 1.67, .69, 1, 0, 0], [-1.0, .915, .31, 1.085, 1.70, .70, 1, 0, 0, 1], [-.52, .92, .31, 1.08, 1.70, .70, 2, 0, 0], [-.42, .92, .31, 1.08, 1.70, .70, 1, 0, 0], [.0, .92, .31, 1.075, 1.68, .695, 1, 0, 0, 1], [.28, .92, .31, 1.07, 1.63, .68, 1, 1, 0], [.90, .91, .32, 1.06, 1.10, .80, 0, 0, 0], [1.50, .90, .34, 1.02, 1.055, .77, 0, 0, 1], [1.93, .85, .37, .96, .985, .70, 0, 0, 1, 1], [2.10, .74, .40, .86, .87, .60, 0, 0, 0, 1], [2.19, .58, .45, .72, .73, .48, 0, 0, 0]], f, [-1.32, 1.36], .36, [.92, 1.08, .52, 2.19, -2.18, [-1.24, -.47, .58], .42], [.68, .86, 2.06, -2.12]),
    [PLATON]: f => armaAuto([[-2.55, .80, .50, 1.02, 1.03, .78, 0, 2, 2], [-2.44, .885, .43, 1.06, 1.065, .85, 0, 2, 2], [-2.2, .895, .40, 1.065, 1.07, .86, 0, 2, 0, 1], [-.86, .90, .38, 1.075, 1.08, .86, 0, 2, 0], [-.80, .90, .38, 1.08, 1.62, .70, 0, 0, 0], [-.70, .90, .38, 1.08, 1.72, .70, 1, 0, 0], [.02, .90, .38, 1.07, 1.765, .70, 2, 0, 0], [.10, .90, .38, 1.07, 1.765, .70, 1, 0, 0], [.40, .90, .38, 1.07, 1.745, .69, 1, 0, 0, 1], [.66, .90, .38, 1.07, 1.70, .68, 1, 1, 0], [1.24, .90, .38, 1.06, 1.10, .80, 0, 0, 0], [1.85, .89, .40, 1.03, 1.06, .78, 0, 0, 1], [2.30, .84, .43, .97, .99, .70, 0, 0, 1, 1], [2.48, .74, .46, .87, .88, .60, 0, 0, 0, 1], [2.57, .58, .50, .73, .74, .48, 0, 0, 0]], f, [-1.5, 1.62], .38, [.9, 1.075, .88, 2.57, -2.55, [-.76, .06, .94], .46], [.70, .88, 2.42, -2.52]),
    [FURGON]: f => armaAuto([[-2.34, .74, .46, 1.0, 1.04, .66, 0, 0, 2], [-2.27, .87, .36, 1.07, 1.55, .72, 0, 1, 2], [-2.16, .885, .34, 1.08, 1.84, .755, 0, 0, 0], [-1.98, .89, .32, 1.08, 1.90, .76, 1, 0, 0], [-1.2, .90, .30, 1.08, 1.925, .77, 2, 0, 0], [-1.12, .90, .30, 1.08, 1.93, .77, 1, 0, 0], [-.42, .90, .30, 1.08, 1.93, .77, 2, 0, 0], [-.34, .90, .30, 1.08, 1.93, .77, 1, 0, 0], [.62, .90, .30, 1.07, 1.92, .76, 2, 0, 0], [.72, .90, .30, 1.07, 1.90, .76, 1, 0, 0], [1.24, .90, .30, 1.06, 1.77, .72, 1, 1, 0], [1.92, .87, .33, 1.02, 1.05, .76, 0, 0, 1], [2.16, .81, .36, .93, .95, .68, 0, 0, 1, 1], [2.28, .70, .40, .82, .83, .58, 0, 0, 0, 1], [2.35, .54, .44, .70, .71, .46, 0, 0, 0]], f, [-1.5, 1.45], .33, [.9, 1.07, 1.12, 2.35, -2.34, [-.38, .67, 1.36], .40], [.68, .82, 2.22, -2.30]),
    [BUS](f) { return caroBus(4.7, f, 1, 1, 3, [.60, .60, .58, 0]); },
    [ARTICULADO](f) { return caroBus(4.9, f, 1, 0, 3.2); },
    [REMOLQUE](f) { return caroBus(3.7, f, 0, 1, 3.2); },
    [MOTOSOLA]: () => FORMAS[MOTO](true, true),
    [MOTO](f, sola) {
      const p = new Pieza(), ropa = [1, 1, 1, 7], jean = [.045, .06, .11, 2], piel = [.36, .20, .12, 2], pint = [1, 1, 1, 0], n = 6;
      if (!f) { // silueta mínima para distancia
        for (const z of [-.62, .66]) p.caja(0, .3, z, .1, .56, .56, NEGRO);
        p.caja(0, .62, .0, .24, .36, 1.2, pint);
        p.caja(0, .72, -.84, .14, .09, .08, COLA);
        p.caja(0, .89, .58, .16, .16, .08, FARO);
        p.caja(0, .66, .06, .46, .34, .3, jean);
        p.caja(0, 1.14, -.14, .44, .62, .26, ropa, .85);
        p.esfera(0, 1.62, .03, .135, .15, .16, 5, 3, [.05, .05, .055, 0]);
        return p;
      }
      if (f) for (const z of [-.62, .66]) {
        p.extra = [0, 2, z, .3];
        p.rueda(.0, .3, z, .3, .1, 18, 3);
        p.rueda(-.001, .3, z, .3, .1, 18, 3);
        p.extra = [0, 0, 0, 0];
      } else for (const z of [-.62, .66]) p.caja(0, .3, z, .1, .56, .56, NEGRO);
      p.tubo([[0, .52, -.18, .13, .16], [0, .44, .2, .15, .17]], n, [.09, .09, .095, 3]);
      p.tubo([[0, .74, -.72, .05, .04], [0, .76, -.35, .13, .06], [0, .74, .05, .10, .07]], n, NEGRO);
      p.tubo([[0, .78, .0, .08, .08], [0, .86, .2, .15, .12], [0, .82, .42, .09, .10]], n, pint);
      p.tubo([[0, .66, -.86, .05, .03], [0, .62, -.4, .11, .08]], n, pint);
      p.caja(0, .72, -.86, .14, .07, .06, COLA);
      p.esfera(0, .89, .55, .072, .076, .06, 8, 5, FARO);
      if (f) {
        for (const s of [-1, 1]) {
          p.tubo([[s * .07, .3, .66, .025], [s * .06, .92, .44, .025]], 5, METAL);
          p.tubo([[s * .08, .98, .40, .018], [s * .36, 1.02, .30, .018]], 5, NEGRO);
          p.tubo([[s * .30, 1.03, .32, .01], [s * .33, 1.2, .34, .01]], 3, NEGRO);
          p.caja(s * .34, 1.24, .34, .1, .06, .02, NEGRO);
          p.tubo([[s * .08, .3, -.62, .02], [s * .06, .5, -.2, .03]], 4, NEGRO);
        }
        p.tubo([[.13, .32, -.05, .035], [.15, .36, -.75, .045]], 6, METAL);
        p.tubo([[0, .56, .92, .055, .012], [0, .645, .74, .06, .014], [0, .645, .58, .055, .014], [0, .56, .42, .045, .01]], 6, pint);
      }
      if (f) { p.caja(0, .60, -.925, .19, .13, .012, NEGRO); p.lamina(0, .60, -.933, .088, .058, -1, [0, 0, 0, 20]); }
      if (sola) { p.extra = [0, 0, -9, 0]; p.tubo([[-.10, .30, .02, .014], [-.27, .015, -.03, .016]], 5, METAL); return p; } // parqueada, en su pata
      // motociclista
      p.tubo([[0, .84, -.24, .16, .13], [0, 1.08, -.18, .15, .12], [0, 1.34, -.06, .2, .12], [0, 1.44, -.02, .09, .08]], f ? 8 : 5, ropa);
      for (const s of [-1, 1]) {
        p.tubo([[s * .1, .84, -.2, .085], [s * .2, .80, .2, .07], [s * .17, .42, .08, .05]], n, jean);
        p.caja(s * .17, .36, .13, .09, .08, .24, NEGRO);
        p.tubo([[s * .2, 1.36, -.05, .06], [s * .3, 1.12, .08, .05], [s * .32, 1.03, .27, .04]], n, ropa);
      }
      p.tubo([[0, 1.44, -.02, .055], [0, 1.54, .02, .05]], n, piel);
      p.esfera(0, 1.62, .03, .135, .15, .16, f ? 10 : 6, f ? 6 : 4, [.05, .05, .055, 0]);
      if (f) p.esfera(0, 1.62, .05, .125, .09, .155, 10, 4, VIDRIO);
      return p;
    },
  };
  function caroBus(medio, f, frente, cola, h = 3, faja) {
    const p = new Pieza(), w = h > 3.1 ? 1.27 : 1.22, est = [], L = medio * 2;
    if (cola) est.push([-medio, w - .22, .46, 1.32, h - .30, w - .34, 0, 0, 0], [-medio + .06, w - .08, .42, 1.33, h - .14, w - .2, 0, 0, 0]);
    est.push([-medio + .2, w, .36, 1.34, h - .05, w - .1, 0, 0, 0]);
    const n = Math.round((L - 1.2) / 1.45), paso = (L - 1.2) / n;
    for (let i = 0; i < n; i++) {
      const z = -medio + .42 + i * paso;
      est.push([z, w, .32, 1.34, h - .04, w - .09, 1, 0], [z + paso - .1, w, .32, 1.34, h - .04, w - .09, 2, 0]);
    }
    if (frente) est.push([medio - .5, w, .32, 1.30, h - .05, w - .1, 1, 0], [medio - .16, w - .03, .34, 1.24, h - .10, w - .13, 2, 0], [medio - .05, w - .12, .37, 1.18, h - .18, w - .22, 2, 0], [medio, w - .24, .42, 1.12, h - .30, w - .34, 0, 0]);
    else est.push([medio, w, .34, 1.34, h - .04, w - .09, 0, 0]);
    p.carroceria(est, f, faja);
    ruedas(p, frente ? [-medio + 2.1, medio - 2.2] : [-medio + 2.0], .48, w, f, .28);
    if (frente) {
      // panorámico y ruta
      p.caja(0, 1.86, medio - .005, w * 1.62, 1.3, .05, VIDRIO);
      p.caja(0, h - .47, medio + .022, w * 1.05, .2, .02, [.8, .46, .10, 6]);
      for (const s of [-1, 1]) {
        p.caja(s * (w - .40), .78, medio - .005, .30, .15, .05, FARO);
        if (f) p.caja(s * (w + .14), 2.2, medio - .1, .14, .38, .1, NEGRO);
      }
      p.caja(0, .55, medio + .01, w * 1.55, .16, .06, NEGRO);
      if (f) p.lamina(0, .62, medio + .056, .165, .0825, 1, [1, 0, 0, 20]);
    }
    if (cola) {
      p.caja(0, 2.05, -medio + .0, w * 1.45, .8, .05, VIDRIO);
      for (const s of [-1, 1]) p.caja(s * (w - .36), .95, -medio, .18, .34, .06, COLA);
      if (f) p.lamina(0, .80, -medio - .03, .165, .0825, -1, [1, 0, 0, 20]);
    }
    if (h > 3.1 && !frente) p.caja(0, 1.72, medio + .45, w * 1.8, h - .75, 1.0, [.03, .03, .032, 2]);
    if (f) {
      p.caja(0, h + .1, -medio * .35, w * 1.2, .22, 2.1, [.62, .62, .6, 2], .92);
      // puertas: a la derecha en el bus urbano (x negativo es la derecha del sentido de marcha)
      for (const z of [medio - 1.05, -medio * .15]) p.caja(-(w - .002), 1.38, z, .03, 1.95, .95, VIDRIO);
    }
    return p;
  }

  // ---- persona de pie: extra = [parte, pivote, signo, 0]. 1 muslo, 2 pierna, 3 brazo, 4 antebrazo, 5 pelo largo, 6 morral
  function persona(f) {
    const p = new Pieza(), n = f ? 7 : 4, piel = [1, 1, 1, 8], ropa = [1, 1, 1, 0], pant = [1, 1, 1, 7], pelo = [.02, .014, .01, 2], zap = [.05, .045, .04, 2];
    p.tubo([[0, .90, 0, .155, .115], [0, 1.06, 0, .135, .10], [0, 1.30, .005, .175, .115], [0, 1.43, 0, .15, .085], [0, 1.48, 0, .06, .055]], f ? 9 : 5, ropa);
    p.tubo([[0, .84, 0, .15, .115], [0, .95, 0, .155, .118]], f ? 9 : 5, pant);
    p.tubo([[0, 1.46, .0, .05], [0, 1.56, .01, .048]], n, piel);
    p.esfera(0, 1.655, .015, .083, .115, .098, f ? 9 : 5, f ? 7 : 4, piel);
    p.esfera(0, 1.668, -.008, .092, .118, .104, f ? 9 : 5, f ? 4 : 2, pelo, 0, .5);
    p.extra = [5, 1.5, 0, 0];
    p.tubo([[0, 1.70, -.05, .085, .05], [0, 1.5, -.075, .085, .035], [0, 1.36, -.09, .06, .02]], n, pelo);
    p.extra = [6, 1.2, 0, 0];
    p.caja(0, 1.22, -.17, .27, .36, .13, [.03, .035, .05, 2], .85);
    for (const s of [-1, 1]) {
      p.extra = [1, .90, s, 0];
      p.tubo([[s * .085, .92, 0, .088], [s * .088, .70, .005, .075], [s * .085, .49, .01, .056]], n, pant);
      p.extra = [2, .90, s, .49];
      p.tubo([[s * .085, .51, .01, .055], [s * .085, .34, -.01, .052], [s * .083, .09, -.015, .04]], n, pant);
      p.caja(s * .087, .045, .04, .085, .085, .25, zap, .8);
      p.extra = [3, 1.41, -s, 0];
      p.tubo([[s * .165, 1.415, 0, .044], [s * .205, 1.36, 0, .050], [s * .222, 1.26, -.005, .045], [s * .232, 1.13, -.01, .039]], n, ropa);
      p.extra = [4, 1.41, -s, 1.14];
      p.tubo([[s * .235, 1.15, -.01, .036], [s * .24, .93, .02, .028], [s * .235, .84, .04, .03]], n, piel);
    }
    return p;
  }

  const GLSL_MATERIAL = `
    float cod=vC.a; vec3 emi=vec3(0.); float rug=.8, met=0.; vec2 qx=dFdx(vQ), qy=dFdy(vQ);
    float lado=vEs.w*-sign(vLo.x), guino=step(.5,abs(vEs.w))*step(.5,max(lado,abs(vEs.w)-1.4))*step(.46,fract(uT*1.45));  // direccional: 1 derecha (-x), -1 izquierda, 2 las dos
    if(cod<.5){ diffuseColor.rgb=vC.rgb*vTi; rug=uPin;
      // polvo y salpicadura en la parte baja, distinto en cada vehículo
      float mugre=smoothstep(.95,.30,vLo.y+.18*sin(vLo.z*5.3+vEs.z*40.)*sin(vLo.z*2.1+1.7))*(.10+.42*fract(vEs.z*5.77));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.150,.125,.098),mugre); rug=mix(rug,.75,mugre); }
    else if(cod<1.5){ diffuseColor.rgb=vC.rgb; rug=.07; }
    else if(cod<2.5){ diffuseColor.rgb=vC.rgb; }
    else if(cod<3.5){ diffuseColor.rgb=vC.rgb; rug=.32; met=.75; }
    else if(cod<4.5){ diffuseColor.rgb=vC.rgb; rug=.12; emi=vec3(1.,.86,.62)*uNoche*7.*vLe+vec3(1.,.40,.02)*guino*4.5; }
    else if(cod<5.5){ diffuseColor.rgb=vC.rgb; rug=.2; emi=vec3(1.,.035,.02)*(uNoche*1.5*vLe+vEs.x*(1.2+1.8*uNoche))+vec3(1.,.36,.02)*guino*3.6; }
    else if(cod<6.5){ diffuseColor.rgb=vC.rgb; emi=vC.rgb*uNoche*2.2; }
    else if(cod<7.5) diffuseColor.rgb=vPa;
    else if(cod<19.5){ diffuseColor.rgb=vPi; rug=.6; }
    else if(cod<20.5){ float k=vC.r>.5?13.+floor(fract(vEs.z*31.)*2.99):floor(fract(vEs.z*31.)*12.99); // una de dieciséis placas
      diffuseColor.rgb=texture2DGradEXT(uSenales,vec2((floor(k*.5)+vQ.x)*.125,.25-(mod(k,2.)+1.-vQ.y)*.125),qx*.125,qy*.125).rgb*.8; rug=.45; emi=diffuseColor.rgb*uNoche*.35; }
    else { diffuseColor.rgb=texture2DGradEXT(uSenales,vec2(.875+vQ.x*.125,.375+vQ.y*.125),qx*.125,qy*.125).rgb; emi=diffuseColor.rgb*uNoche*1.7; }`;

  // Lo que la gente lleva en la mano, en una sola malla: iMo.x dice cuál se ve (1 paraguas, 2 bolsa, 3 celular, 4 celular al oído). El origen es el puño
  const objetos = () => {
    const p = new Pieza(), tela = [1, 1, 1, 0], dentro = [.42, .42, .42, 0], negro = [.02, .02, .022, 2], metal = [.32, .33, .34, 3], N = 8;
    p.extra = [0, 0, 0, -1];
    p.tubo([[0, .04, 0, .007], [0, .80, 0, .006]], 5, metal);
    p.tubo([[0, .78, 0, .010], [0, .86, 0, .003]], 5, metal);
    p.tubo([[0, -.11, 0, .013], [0, .05, 0, .013]], 6, negro);
    p.extra = [1, 0, 0, -1];
    const en = (r, j, y) => { const a = j / N * 6.28319; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
    for (let j = 0; j < N; j++) for (const [col, b] of [[tela, 0], [dentro, 1]]) {
      const A = [0, .80 - b * .006, 0], B = en(.27, j, .745 - b * .006), C = en(.27, j + 1, .745 - b * .006), D = en(.50, j, .585), E = en(.50, j + 1, .585), M = en(.44, j + .5, .62);
      const pon = (x, y, z) => (b ? p.tri(x, z, y, col) : p.tri(x, y, z, col));
      pon(A, B, C);
      pon(B, D, M);
      pon(B, M, C);
      pon(C, M, E);
    }
    p.extra = [0, 0, 0, -2];
    p.caja(0, -.36, 0, .13, .36, .31, tela, 1.12);
    for (const s of [-1, 1]) for (const z of [-1, 1]) p.tubo([[s * .055, -.20, z * .075, .006], [s * .008, -.012, z * .025, .006]], 3, [.7, .7, .7, 0]);
    p.extra = [0, 0, 0, -3];
    p.caja(0, .035, .004, .074, .152, .009, negro);
    p.cuad([.033, -.034, -.0015], [-.033, -.034, -.0015], [-.033, .104, -.0015], [.033, .104, -.0015], [.20, .26, .32, 6]);
    p.extra = [0, 0, 0, -4];
    p.caja(.004, .03, 0, .009, .152, .074, negro);
    // lo que arrastra el viento (viento.js): 5 hoja seca, 6 papel
    p.extra = [0, 0, 0, -5];
    for (const s of [1, -1]) for (const l of [1, -1]) { const a = [0, 0, -.075], b = [0, .004, .085], c = [l * .036, .013, .005]; if (s * l > 0) p.tri(a, b, c, tela); else p.tri(b, a, c, tela); }
    p.extra = [0, 0, 0, -6];
    for (const s of [1, -1]) { const q = [[-.10, .012, -.14], [-.105, .002, .14], [.10, .016, .145], [.105, .004, -.135]]; if (s > 0) p.cuad(...q, tela); else p.cuad(q[3], q[2], q[1], q[0], tela); }
    return p;
  };

  // Vehículos del tráfico. Rueda: aE = [centro x, 1 si es rin y 2 más si es de moto, centro z, radio]; en el resto, aE.w es cero.
  // iMo: x = giro de la rueda más ocho veces lo borroso del rin (0 a 7), y = dirección (positiva a la derecha), z = cabeceo, w = balanceo
  const GLSL_MARCHA = `vec3 pq=position; bool rueda=aE.w>0., moto=aE.y>1.5;
          if(aE.w<-.5){                                     // lo que la gente lleva en la mano
            vLo.y=2.;
            if(abs(aE.w+iMo.x)>.5) pq=vec3(0.);
            else if(aE.x>.5){ pq.y-=(1.-iMo.y)*length(pq.xz)*.8; pq.xz*=mix(.12,1.,iMo.y); }
          }
          if(aE.z<-8.&&iMo.x>0.) pq=vec3(0.,.3,0.); // la pata de la moto se recoge cuando alguien la maneja
          if(rueda){
            float bo=floor(iMo.x*.125), an=iMo.x-bo*8.;
            pq=gira(vec3(pq.x-aE.x,pq.y,pq.z-aE.z),aE.w,an); objectNormal=gira(objectNormal,0.,an);
            if(aE.z>0.){ float c=cos(iMo.y), n=sin(iMo.y); pq.xz=vec2(pq.x*c-pq.z*n,pq.x*n+pq.z*c); objectNormal.xz=vec2(objectNormal.x*c-objectNormal.z*n,objectNormal.x*n+objectNormal.z*c); pq.x+=sign(aE.x)*abs(n)*aE.w*.6; }
            pq.x+=aE.x; pq.z+=aE.z;
            if(fract(aE.y*.5)>.25&&bo>0.){ vC.rgb=mix(vC.rgb,vec3(moto?.14:.21),bo/7.); if(bo>3.) vC.a=3.; }
          }
          if(!rueda||moto){
            float c=cos(iMo.w), n=sin(iMo.w); pq.xy=vec2(pq.x*c-pq.y*n,pq.x*n+pq.y*c); objectNormal.xy=vec2(objectNormal.x*c-objectNormal.y*n,objectNormal.x*n+objectNormal.y*c);
            if(!rueda){ pq=gira(pq,0.,iMo.z); objectNormal=gira(objectNormal,0.,iMo.z); }
          }`;

  // Material común. inst: con color por instancia. gente: anima extremidades.
  const materialPiezas = (U, inst, gente, pintura = .3) => {
    const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 });
    m.userData.freno = { value: 0 }; // luz de freno de los materiales sin instancias
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uNoche: U.uNoche, uT: U.uT, uPin: { value: pintura }, uMapa: U.uMapa || { value: null }, uCaja: U.uCaja || { value: new THREE.Vector2(1, 1) }, uTinta: { value: new THREE.Color(1, 1, 1) }, uFreno: m.userData.freno, uSenales: U.uSenales || { value: null } });
      m.userData.s = s;
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec4 aC; ${inst ? 'attribute vec3 iTi; attribute vec4 iEs;' : 'uniform vec3 uTinta; uniform float uFreno;'} ${inst && !gente ? 'attribute vec4 iMo;' : ''} attribute vec4 aE;
        varying vec2 vQ; varying vec3 vLo; varying vec4 vC, vEs; varying vec3 vTi, vPa, vPi, vMu, vNm; varying float vLe; uniform float uT;
        vec3 paleta(float k){ k=fract(k)*8.; return k<2.?vec3(.028,.04,.085):k<3.?vec3(.05,.075,.13):k<4.?vec3(.02,.02,.024):k<5.?vec3(.16,.12,.08):k<6.?vec3(.09,.095,.1):k<7.?vec3(.045,.05,.035):vec3(.32,.30,.27); }
        vec3 tez(float k){ k=fract(k)*6.; return k<1.?vec3(.52,.32,.21):k<3.?vec3(.40,.225,.135):k<4.?vec3(.29,.15,.085):k<5.?vec3(.17,.082,.046):vec3(.085,.042,.026); }
        vec3 gira(vec3 p,float y,float a){ float c=cos(a), n=sin(a); p.y-=y; p=vec3(p.x,p.y*c-p.z*n,p.y*n+p.z*c); p.y+=y; return p; }`)
        .replace('#include <beginnormal_vertex>', `vec3 objectNormal=normal; vC=aC; ${inst ? 'vTi=iTi; vEs=iEs;' : 'vTi=uTinta; vEs=vec4(uFreno,0.,0.,0.);'} vPa=paleta(vEs.y); vPi=tez(vEs.z); vQ=aE.xy; vLo=position;
          ${gente ? `float fz=vEs.x, a1=0., a2=0.; vec3 pq=position;
          if(aE.x>.5&&aE.x<2.5){ a1=-sin(fz)*.46*aE.z; a2=aE.x>1.5?(.12+.62*max(0.,cos(fz)*aE.z)):0.; }
          else if(aE.x>2.5&&aE.x<4.5){ a1=-sin(fz)*.40*aE.z; a2=aE.x>3.5?-.32:0.; }
          if(a2!=0.){ pq=gira(pq,aE.w,a2); objectNormal=gira(objectNormal,0.,a2); }
          if(a1!=0.){ pq=gira(pq,aE.y,a1); objectNormal=gira(objectNormal,0.,a1); }
          if(aE.x>4.5&&aE.x<5.5&&vEs.w<.5) pq=vec3(0.,1.62,0.);
          if(aE.x>5.5&&fract(vEs.w*7.3)<.6) pq=vec3(0.,1.2,0.);
          pq.y+=abs(cos(fz))*.028-.012;` : inst ? GLSL_MARCHA : ''}`)
        .replace('#include <begin_vertex>', gente || inst ? 'vec3 transformed=pq;' : 'vec3 transformed=position;')
        .replace('#include <project_vertex>', `#include <project_vertex>\nvLe=clamp(length(mvPosition.xyz)/170.,1.,7.);
          mat4 aMu=modelMatrix${inst ? '*instanceMatrix' : ''}; vMu=(aMu*vec4(transformed,1.)).xyz; vNm=mat3(aMu)*objectNormal;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ; varying vec3 vLo; varying vec4 vC, vEs; varying vec3 vTi, vPa, vPi, vMu, vNm; varying float vLe; uniform float uNoche, uPin, uT; uniform sampler2D uMapa, uSenales; uniform vec2 uCaja;')
        .replace('#include <map_fragment>', GLSL_MATERIAL)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rug;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=met;')
        .replace('#include <output_fragment>', '#include <output_fragment>\nif(cod>.5&&cod<1.5) gl_FragColor.a=.40;') // el vidrio deja anotado cuánto tapa: personas.js pinta a quien va detrás
        .replace('#include <emissivemap_fragment>', `
          // luz del alumbrado público: el mismo mapa que ilumina la calzada, más fuerte en lo que mira hacia arriba
          float lz=max(texture2D(uMapa,vMu.xz/uCaja*.5+.5).r,.07)*(.42+.58*normalize(vNm).y);
          totalEmissiveRadiance+=emi+diffuseColor.rgb*vec3(1.,.80,.55)*max(lz,.02)*uNoche*2.6;`);
    };
    m.customProgramCacheKey = () => 'piezas' + inst + gente;
    return m;
  };

  // malla instanciada con color (iTi) y estado (iEs) por instancia; los vehículos llevan además su marcha (iMo)
  class Flota {
    constructor(geo, mat, tope, marcha) {
      this.im = new THREE.InstancedMesh(geo, mat, tope);
      this.ti = new THREE.InstancedBufferAttribute(new Float32Array(tope * 3), 3);
      this.es = new THREE.InstancedBufferAttribute(new Float32Array(tope * 4), 4);
      geo.setAttribute('iTi', this.ti);
      geo.setAttribute('iEs', this.es);
      for (const a of [this.im.instanceMatrix, this.ti, this.es]) a.setUsage(THREE.DynamicDrawUsage);
      if (marcha) { // a los modelos de lejos nunca se les escribe: quedan en ceros
        this.mo = new THREE.InstancedBufferAttribute(new Float32Array(tope * 4), 4);
        this.mo.setUsage(THREE.DynamicDrawUsage);
        geo.setAttribute('iMo', this.mo);
        this.andan = false; // si hay algo distinto de cero por subir
      }
      this.im.frustumCulled = false;
      this.im.receiveShadow = true;
      this.tope = tope;
      this.n = 0;
    }
    // tx,tz: dirección horizontal unitaria; p: pendiente; esc: escalas
    pon(x, y, z, tx, tz, p, sx, sy, sz, r, g, b, e0, e1, e2, e3) {
      if (this.n >= this.tope) return;
      const M = this.im.instanceMatrix.array, o = this.n * 16, l = 1 / Math.sqrt(1 + p * p), fx = tx * l, fy = p * l, fz = tz * l;
      M[o] = tz * sx; M[o + 1] = 0; M[o + 2] = -tx * sx; M[o + 3] = 0;
      M[o + 4] = -fy * tx * sy; M[o + 5] = l * sy; M[o + 6] = -fy * tz * sy; M[o + 7] = 0;
      M[o + 8] = fx * sz; M[o + 9] = fy * sz; M[o + 10] = fz * sz; M[o + 11] = 0;
      M[o + 12] = x; M[o + 13] = y; M[o + 14] = z; M[o + 15] = 1;
      const t = this.ti.array, e = this.es.array, i = this.n * 3, j = this.n * 4;
      t[i] = r; t[i + 1] = g; t[i + 2] = b;
      e[j] = e0; e[j + 1] = e1; e[j + 2] = e2; e[j + 3] = e3;
      this.n++;
      if (this.andan) this.marcha(0, 0, 0, 0);
    }
    // Ruedas y cuerpo del último que se puso: ver GLSL_MARCHA
    marcha(giro, dir, cabeceo, balanceo) {
      const m = this.mo.array, j = this.n * 4 - 4;
      m[j] = giro; m[j + 1] = dir; m[j + 2] = cabeceo; m[j + 3] = balanceo;
    }
    cierra() {
      this.im.count = this.n;
      this.im.visible = this.n > 0;
      if (this.n) for (const [a, k] of [[this.im.instanceMatrix, 16], [this.ti, 3], [this.es, 4]]) {
        a.updateRange.count = this.n * k;
        a.needsUpdate = true;
      }
      if (this.n && this.andan) {
        this.mo.updateRange.count = this.n * 4;
        this.mo.needsUpdate = true;
      }
      this.n = 0;
    }
  }

  // Pintura realista para Colombia: predominan blanco, grises y negro
  const PINTURAS = [[.70, .70, .68], [.70, .70, .68], [.70, .70, .68], [.34, .35, .36], [.34, .35, .36], [.13, .135, .14], [.13, .135, .14], [.022, .022, .024], [.022, .022, .024], [.33, .02, .022], [.33, .02, .022], [.03, .07, .19], [.05, .10, .16], [.16, .13, .09], [.06, .09, .06]];
  const CAMISAS = [[.62, .61, .58], [.62, .61, .58], [.05, .055, .06], [.05, .055, .06], [.10, .17, .30], [.03, .05, .11], [.36, .05, .045], [.42, .34, .20], [.10, .20, .13], [.45, .22, .20], [.22, .22, .23], [.40, .31, .12], [.17, .10, .20], [.30, .33, .36], [.62, .61, .58]];

  mezcla(class {
    // ---- red vial: tramos entre cruces, en arreglos planos
    redVial() {
      const V = this.V, usa = r => (r.cl < 3 || this.m.names[r.nm] === 'Megabus') && r.q && r.q.length > 1, clave = (x, z) => Math.round(x * 5) + '_' + Math.round(z * 5), cuenta = new Map();
      for (const r of V) if (usa(r)) for (const p of r.p || [r.q[0], r.q[r.q.length - 1]]) {
        const k = clave(p[0], p[p.length - 1]);
        cuenta.set(k, (cuenta.get(k) || 0) + 1);
      }
      for (const k of this.medios || []) { const z = k % 65536, c = (k - z) / 65536 - 32768 + '_' + (z - 32768); if (cuenta.has(c)) cuenta.set(c, 2); } // cruces peatonales a mitad de cuadra
      const nodos = new Map(), G = this.red = { llave: nodos, ini: [], n: [], L: [], w: [], cl: [], uni: [], mega: [], br: [], a: [], b: [], nm: [], x: [], y: [], z: [], s: [], tx: [], tz: [], p: [], sal: [], carr: [] };
      const nodo = (x, z) => {
        const k = clave(x, z);
        let i = nodos.get(k);
        if (i === undefined) { nodos.set(k, i = G.sal.length); G.sal.push([]); }
        return i;
      };
      const agrega = (r, q) => {
        const e = G.ini.length, o = G.x.length, n = q.length;
        let s = 0;
        for (let i = 0; i < n; i++) {
          if (i) s += Math.hypot(q[i][0] - q[i - 1][0], q[i][2] - q[i - 1][2]);
          // tangente promediada en cada vértice: las curvas quedan suaves
          let tx = 0, tz = 0, h = 0, w = 0;
          for (const [a, b] of [[i - 1, i], [i, i + 1]]) if (a >= 0 && b < n) {
            const l = Math.hypot(q[b][0] - q[a][0], q[b][2] - q[a][2]) || 1;
            tx += (q[b][0] - q[a][0]) / l;
            tz += (q[b][2] - q[a][2]) / l;
            h += (q[b][1] - q[a][1]) / l;
            w++;
          }
          const l = Math.hypot(tx, tz) || 1;
          G.x.push(q[i][0]); G.y.push(q[i][1]); G.z.push(q[i][2]); G.s.push(s); G.tx.push(tx / l); G.tz.push(tz / l); G.p.push(clamp(h / w, -.4, .4));
        }
        if (s < 1) { for (const k of ['x', 'y', 'z', 's', 'tx', 'tz', 'p']) G[k].length = o; return; }
        const a = nodo(q[0][0], q[0][2]), b = nodo(q[n - 1][0], q[n - 1][2]);
        G.ini.push(o); G.n.push(n); G.L.push(s); G.w.push(r.w); G.cl.push(r.cl); G.uni.push(r.uni ? 1 : 0); G.mega.push(r.cl > 2 ? 1 : 0); G.br.push(r.br ? 1 : 0); G.nm.push(r.nm); G.a.push(a); G.b.push(b);
        G.carr.push(Math.max(1, Math.floor((r.uni ? r.w : r.w / 2) / 3.2)));
        G.sal[a].push([e, 1]);
        if (!r.uni) G.sal[b].push([e, -1]);
      };
      for (const r of V) if (usa(r)) {
        let j = 0;
        for (let i = 1; i < r.q.length; i++) if (i === r.q.length - 1 || cuenta.get(clave(r.q[i][0], r.q[i][2])) > 1) {
          agrega(r, r.q.slice(j, i + 1));
          j = i;
        }
      }
      for (const k of ['ini', 'n', 'a', 'b', 'nm']) G[k] = Int32Array.from(G[k]);
      for (const k of ['L', 'w', 'x', 'y', 'z', 's', 'tx', 'tz', 'p']) G[k] = Float32Array.from(G[k]);
      // velocidad con la que se llega cómodo a cada punto según las curvas que siguen, en un sentido y en el otro
      G.ida = new Float32Array(G.x.length).fill(25);
      G.vuelta = new Float32Array(G.x.length).fill(25);
      for (let e = 0; e < G.ini.length; e++) {
        const o = G.ini[e], f = o + G.n[e] - 1;
        for (let k = o + 1; k < f; k++) {
          const ax = G.x[k] - G.x[k - 1], az = G.z[k] - G.z[k - 1], bx = G.x[k + 1] - G.x[k], bz = G.z[k + 1] - G.z[k];
          const dobla = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz)), largo = Math.max(5, (G.s[k + 1] - G.s[k - 1]) / 2);
          if (dobla > .02) G.ida[k] = G.vuelta[k] = clamp(Math.sqrt(2.2 * largo / dobla), 3, 25);
        }
        for (let k = f - 1; k >= o; k--) G.ida[k] = Math.min(G.ida[k], Math.sqrt(G.ida[k + 1] ** 2 + 2.8 * (G.s[k + 1] - G.s[k])));
        for (let k = o + 1; k <= f; k++) G.vuelta[k] = Math.min(G.vuelta[k], Math.sqrt(G.vuelta[k - 1] ** 2 + 2.8 * (G.s[k] - G.s[k - 1])));
      }
      G.libre = new Uint8Array(G.ini.length); // 0 sin revisar, 1 libre, 2 cruza un edificio
      G.anden = new Uint8Array(G.ini.length * 2);
      G.desde = new Float32Array(G.ini.length * 2);
      G.hasta = new Float32Array(G.ini.length * 2);
      G.grado = G.sal.map(() => 0);
      for (let e = 0; e < G.ini.length; e++) { G.grado[G.a[e]]++; G.grado[G.b[e]]++; }
      // línea de pare: donde dos calles llegan en ángulo cerrado se espera más atrás, antes de que se junten
      G.pare = new Float32Array(G.ini.length * 2).fill(4.5);
      const juntas = G.sal.map(() => []);
      for (let e = 0; e < G.ini.length; e++) {
        const k = G.ini[e], q = k + G.n[e] - 1;
        juntas[G.b[e]].push([e, 1, G.tx[q], G.tz[q], true]);
        juntas[G.a[e]].push([e, 0, -G.tx[k], -G.tz[k], !G.uni[e]]);
      }
      for (const l of juntas) for (const [e, d, tx, tz, llega] of l) for (const [f, , ux, uz] of l) {
        const cos = tx * ux + tz * uz;
        if (!llega || f === e || cos < .5) continue;
        const i = e * 2 + d, D = (G.w[e] + G.w[f]) * .42 / Math.max(.2, Math.sqrt(Math.max(0, 2 - 2 * cos))); // en paralelo, el redondeo da un coseno mayor que 1
        G.pare[i] = Math.max(G.pare[i], Math.min(D, 15, G.L[e] * .4), this.dondeSeSeparan(e, d, f, l.find(q => q[0] === f)[1]));
      }
      // rejilla para buscar la vía más cercana
      G.rej = new Map();
      for (let e = 0; e < G.ini.length; e++) for (let k = G.ini[e] + 1; k < G.ini[e] + G.n[e]; k++) {
        const c = Math.floor((G.x[k] + G.x[k - 1]) / 2 / 40) * 1000 + Math.floor((G.z[k] + G.z[k - 1]) / 2 / 40);
        let l = G.rej.get(c);
        if (!l) G.rej.set(c, l = []);
        l.push(e, k);
      }
    }
    // Calles que en los datos se cruzan sin compartir un nudo (casi todas, un puente que en el relieve quedó a la misma altura):
    // el tráfico las trata como un cruce más. G.oculto: por tramo y sentido, [{ nodo, s: metros desde el inicio, medio }]
    crucesOcultos() {
      const G = this.red, K = this.cruce, LADO = 24, rej = new Map(), vistos = new Set();
      G.oculto = {};
      const anota = (e, s, nodo, medio) => {
        for (const d of [1, 0]) if (d || !G.uni[e]) (G.oculto[e * 2 + d] ||= []).push({ nodo, s: d ? s : G.L[e] - s, medio });
      };
      for (let e = 0; e < G.ini.length; e++) for (let k = G.ini[e] + 1; k < G.ini[e] + G.n[e]; k++) {
        const ax = G.x[k - 1], az = G.z[k - 1], bx = G.x[k], bz = G.z[k], ux = bx - ax, uz = bz - az;
        for (let i = Math.floor(Math.min(ax, bx) / LADO); i <= Math.floor(Math.max(ax, bx) / LADO); i++) for (let j = Math.floor(Math.min(az, bz) / LADO); j <= Math.floor(Math.max(az, bz) / LADO); j++) {
          const c = i * 8192 + j, l = rej.get(c);
          if (!l) { rej.set(c, [e, k]); continue; }
          for (let q = 0; q < l.length; q += 2) {
            const f = l[q], n = l[q + 1];
            if (f === e || G.a[f] === G.a[e] || G.a[f] === G.b[e] || G.b[f] === G.a[e] || G.b[f] === G.b[e]) continue;
            const cx = G.x[n - 1], cz = G.z[n - 1], vx = G.x[n] - cx, vz = G.z[n] - cz, det = ux * vz - uz * vx;
            if (!det) continue;
            const t = ((cx - ax) * vz - (cz - az) * vx) / det, u = ((cx - ax) * uz - (cz - az) * ux) / det;
            if (t < 0 || t > 1 || u < 0 || u > 1) continue;
            const y = G.y[k - 1] + (G.y[k] - G.y[k - 1]) * t - G.y[n - 1] - (G.y[n] - G.y[n - 1]) * u, clave = f * 65536 + e;
            if (Math.abs(y) > 3.3 || vistos.has(clave) || !this.tramoLibre(e) || !this.tramoLibre(f)) continue;
            vistos.add(clave);
            const sen = Math.max(.35, Math.abs(det) / Math.hypot(ux, uz) / Math.hypot(vx, vz)), nodo = K.dentro.push(null) - 1;
            anota(e, G.s[k - 1] + (G.s[k] - G.s[k - 1]) * t, nodo, (G.w[f] / 2 + .8) / sen);
            anota(f, G.s[n - 1] + (G.s[n] - G.s[n - 1]) * u, nodo, (G.w[e] / 2 + .8) / sen);
          }
          l.push(e, k);
        }
      }
    }
    // Retira los parqueados que quedaron sobre un carril en uso, como los que dejaban sin paso al Megabús
    despejaCarriles() {
      const G = this.red;
      for (const q of this.parqueados || []) {
        const x = q[0], z = q[2], t = q[6], i0 = Math.floor(x / 40), j0 = Math.floor(z / 40);
        for (let i = i0 - 1; i <= i0 + 1 && !q.fuera; i++) for (let j = j0 - 1; j <= j0 + 1 && !q.fuera; j++) {
          const l = G.rej.get(i * 1000 + j) || [];
          for (let n = 0; n < l.length && !q.fuera; n += 2) {
            const e = l[n], k = l[n + 1], ax = G.x[k - 1], az = G.z[k - 1], dx = G.x[k] - ax, dz = G.z[k] - az, L = Math.hypot(dx, dz) || 1, s = ((x - ax) * dx + (z - az) * dz) / L;
            if (s < -1 || s > L + 1) continue;
            const la = ((z - az) * dx - (x - ax) * dz) / L, sen = Math.abs(q[3] * dz - q[4] * dx) / L, cos = Math.abs(q[3] * dx + q[4] * dz) / L;
            const junto = LARGO[t] / 2 * sen + ANCHO[t] / 2 * cos + (G.mega[e] ? 1.27 : .92) + .05;
            if (Math.abs(la) > G.w[e] / 2 + 2 || Math.abs(G.y[k] - q[1]) > NIVEL) continue;
            for (let c = 0; c < G.carr[e]; c++) if (Math.abs(la - this.lateral(e, c, 0)) < junto || !G.uni[e] && Math.abs(la + this.lateral(e, c, 0)) < junto) q.fuera = true;
          }
        }
      }
    }
    // Dos calzadas que se juntan casi en paralelo ya se montan antes del nodo: metros del nodo hacia atrás, por el tramo e,
    // hasta donde quien espera queda por fuera del recorrido de la otra
    dondeSeSeparan(e, d, f, df) {
      const G = this.red, junto = (G.w[e] + G.w[f]) * .47, tope = Math.min(36, G.L[e] * .8), a = { x: 0, y: 0, z: 0, tx: 0, tz: 0, p: 0 }, b = { ...a };
      let D = 0;
      for (let s = 6; s <= tope; s += 2) {
        this.punto(e, d ? 1 : -1, G.L[e] - s, 0, a);
        let m = 1e9;
        for (let q = Math.max(0, s - 10); q <= Math.min(G.L[f], s + 10); q += 2) { this.punto(f, df ? 1 : -1, G.L[f] - q, 0, b); m = Math.min(m, Math.hypot(a.x - b.x, a.z - b.z)); }
        if (m >= junto) break;
        D = s + 2;
      }
      return Math.min(D, tope);
    }
    // Punto de la red más cercano a (x,z): {d, e, x, y, z, tx, tz, w, uni, br, lado}
    viaMasCercana(x, z, alcance = 1, conMega = false, menos = -1) {
      const G = this.red, i0 = Math.floor(x / 40), j0 = Math.floor(z / 40);
      let mejor = null, m = 1e9;
      for (let i = i0 - alcance; i <= i0 + alcance; i++) for (let j = j0 - alcance; j <= j0 + alcance; j++) {
        const l = G.rej.get(i * 1000 + j);
        if (l) for (let q = 0; q < l.length; q += 2) {
          const e = l[q];
          if (e === menos || G.mega[e] && !conMega) continue;
          const k = l[q + 1], ax = G.x[k - 1], az = G.z[k - 1], dx = G.x[k] - ax, dz = G.z[k] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = Math.hypot(ax + dx * t - x, az + dz * t - z);
          if (d < m) {
            m = d;
            const L = Math.hypot(dx, dz) || 1;
            mejor = { d, e, x: ax + dx * t, y: G.y[k - 1] + (G.y[k] - G.y[k - 1]) * t, z: az + dz * t, tx: dx / L, tz: dz / L, w: G.w[e], uni: G.uni[e], br: G.br[e], lado: (x - ax) * -dz / L + (z - az) * dx / L };
          }
        }
      }
      return mejor;
    }
    // Altura de la superficie sobre el valor guardado en la red (depende de vias.js)
    alzaCalzada() { return this.altoCalzada ?? (this.tableroEn ? .26 : .28); }
    alzaAnden() { return this.altoAnden ?? (this.tableroEn ? .40 : .16); }
    tramoLibre(e) {
      const G = this.red;
      if (!G.libre[e]) {
        G.libre[e] = 1;
        if (!G.br[e]) for (let q = 0; q <= G.L[e] && G.libre[e] === 1; q += 3) {
          this.punto(e, 1, q, 0, PA);
          if (this.edificioEn(PA.x, PA.z) >= 0) G.libre[e] = 2;
        }
      }
      return G.libre[e] === 1;
    }
    // ¿Se puede caminar por ese costado? Deja en G.desde y G.hasta el trecho sin calzadas encima (metros desde el inicio)
    andenLibre(e, lado) {
      const G = this.red, i = e * 2 + (lado > 0 ? 1 : 0), L = G.L[e];
      if (!G.anden[i]) {
        G.anden[i] = 2;
        if (G.cl[e] === 2 && !this.tramoLibre(e)) return false;
        let a = 0, m0 = 0, m1 = 0;
        const n = Math.ceil(L), paso = L / n;
        for (let k = 0; k <= n + 1; k++) {
          const s = k * paso;
          let libre = k <= n;
          for (const o of [.95, 1.35]) if (libre) {
            this.punto(e, 1, s, lado * (G.w[e] / 2 + o), PO);
            const b = this.edificioEn(PO.x, PO.z);
            if (b >= 0 && (o < 1 && k % 3 === 1 || (this.dm[b] & 15) === 3)) libre = false; // un lote con escombros cierra el andén que tapa
            for (const puente of [false, true]) { // una calzada encima, salvo que pase por arriba o por debajo
              const q = libre && this.enCalzada?.(PO.x, PO.z, null, puente, .12);
              if (q && (!puente && !G.br[e] || Math.abs(q.s.t.Y[q.s.i - 1] + (q.s.t.Y[q.s.i] - q.s.t.Y[q.s.i - 1]) * q.t - PO.y) < NIVEL)) libre = false;
            }
          }
          if (libre) continue;
          if (s - paso - a > m1 - m0) { m0 = a; m1 = s - paso; }
          a = s + paso;
        }
        if (m1 - m0 > Math.min(6, L * .8)) { G.anden[i] = 1; G.desde[i] = m0; G.hasta[i] = m1; }
      }
      return G.anden[i] === 1;
    }
    // Metros que no se pueden caminar al final del tramo e para quien va en el sentido d por su lado l
    finAnden(e, d, l) {
      const G = this.red, i = e * 2 + (l * d > 0 ? 1 : 0);
      return this.andenLibre(e, l * d) ? d > 0 ? G.L[e] - G.hasta[i] : G.desde[i] : G.L[e];
    }
    // Pose en el tramo e, sentido d, a s metros de recorrido y corrida lat metros a la derecha
    punto(e, d, s, lat, r) {
      const G = this.red, L = G.L[e], g = d > 0 ? s : L - s, o = G.ini[e], S = G.s;
      let a = o, b = o + G.n[e] - 1;
      while (b - a > 1) { const m = a + b >> 1; if (S[m] <= g) a = m; else b = m; }
      const t = clamp((g - S[a]) / (S[b] - S[a] || 1), 0, 1);
      let tx = G.tx[a] + (G.tx[b] - G.tx[a]) * t, tz = G.tz[a] + (G.tz[b] - G.tz[a]) * t;
      const l = d / (Math.hypot(tx, tz) || 1);
      tx *= l;
      tz *= l;
      r.tx = tx;
      r.tz = tz;
      const ax = G.x[b] - G.x[a], az = G.z[b] - G.z[a], h = S[b] - S[a], u = t * (1 - t), h0 = u * (1 - t), h1 = u * t; // curva de Hermite: en los quiebres redondea
      r.x = G.x[a] + ax * t + h0 * (G.tx[a] * h - ax) - h1 * (G.tx[b] * h - ax) - tz * lat;
      r.z = G.z[a] + az * t + h0 * (G.tz[a] * h - az) - h1 * (G.tz[b] * h - az) + tx * lat;
      const y = G.y[a] + (G.y[b] - G.y[a]) * t;
      r.y = G.br[e] ? y : Math.max(this.suelo(r.x, r.z), y - .5);
      r.p = (G.p[a] + (G.p[b] - G.p[a]) * t) * d;
      return r;
    }
    // Hasta qué velocidad se puede ir en ese punto del tramo sin salirse en las curvas que siguen
    topeCurva(e, d, s) {
      const G = this.red, V = d > 0 ? G.ida : G.vuelta, S = G.s, g = d > 0 ? s : G.L[e] - s;
      let a = G.ini[e], b = a + G.n[e] - 1;
      while (b - a > 1) { const m = a + b >> 1; if (S[m] <= g) a = m; else b = m; }
      return V[a] + (V[b] - V[a]) * clamp((g - S[a]) / (S[b] - S[a] || 1), 0, 1);
    }
    // Cómo se pasa del carril c del tramo g al c2 del que sigue (ambos: tramo * 2 + sentido): { v: velocidad cómoda, antes: metros antes del cruce
    // donde empieza la curva, giro: 0 derecho, 1 en escuadra }. Se mide una vez sobre la curva misma
    velGiro(g, sigue, c, c2, pesado) {
      const M = this.giros ||= new Map(), clave = ((g * 65536 + sigue) * 8 + c) * 8 + c2;
      let r = M.get(clave);
      if (!r) {
        const G = this.red, q = g >> 1, s = sigue >> 1, d = g & 1 ? 1 : -1, d2 = sigue & 1 ? 1 : -1, antes = this.antesDelCruce(q, d, s, d2), des = Math.min(G.L[s] * .4, antes.m), p = pose(), n = 14;
        let peor = 0, x = 0, z = 0, tx = 0, tz = 0;
        for (let k = 0; k <= n; k++) {
          const u = .01 + .98 * k / n;
          if (!this.empalme(q, d, this.lateral(q, c, 0), s, d2, this.lateral(s, c2, 0), u < .5 ? (u * 2 - 1) * antes.a : (u * 2 - 1) * des, p)) continue;
          if (k) peor = Math.max(peor, Math.abs(Math.atan2(tx * p.tz - tz * p.tx, tx * p.tx + tz * p.tz)) / Math.max(.2, Math.hypot(p.x - x, p.z - z)));
          x = p.x; z = p.z; tx = p.tx; tz = p.tz;
        }
        const giro = 1 - antes.cos;
        M.set(clave, r = { v: clamp(Math.sqrt((giro < .1 ? 3 : 2.3) / Math.max(.001, peor)), 2.3, 25), antes: antes.a, giro });
      }
      return pesado && r.v < 25 ? { v: Math.max(2, r.v * .84), antes: r.antes, giro: r.giro } : r;
    }
    // Metros antes del cruce donde empieza la curva para pasar de un tramo a otro (a), sin contar lo corto que sea el tramo (m), y coseno del giro.
    // De frente se reparte en más distancia: hay calles que no casan de una cuadra a la otra
    antesDelCruce(e, d, e2, d2) {
      const G = this.red, p = G.ini[e] + (d > 0 ? G.n[e] - 1 : 0), r = G.ini[e2] + (d2 > 0 ? 0 : G.n[e2] - 1), cos = (G.tx[p] * G.tx[r] + G.tz[p] * G.tz[r]) * d * d2, m = (2.5 + Math.max(G.w[e], G.w[e2]) * .6) * (cos > .95 ? 1.6 : 1);
      ANTES.a = Math.min(G.L[e] * .4, m);
      ANTES.m = m;
      ANTES.cos = cos;
      return ANTES;
    }
    lateral(e, c, tiembla) {
      const G = this.red, n = G.carr[e], w = G.w[e], k = Math.min(c, n - 1);
      return (G.uni[e] ? (k + .5 + (G.quita ? G.quita[e] : 0)) / (G.pintados ? G.pintados[e] : n) * w - w / 2 : (k + .5) / n * w / 2) + (G.corre ? G.corre[e] : 0) + tiembla;
    }
    // Curva suave al pasar de un tramo a otro
    empalme(e, d, la, e2, d2, lb, s, r) {
      const G = this.red, { a, m } = this.antesDelCruce(e, d, e2, d2), b = Math.min(G.L[e2] * .4, m), u = (s + a) / (a + b); // parejo aunque un tramo sea mucho más corto que el otro
      if (u <= 0 || u >= 1) return false;
      this.punto(e, d, G.L[e] - a, la, PA);
      this.punto(e2, d2, b, lb, PB);
      // punto de control: cruce de las dos tangentes, si queda entre los dos extremos; si no, una curva en S
      const det = PA.tx * PB.tz - PA.tz * PB.tx, dx = PB.x - PA.x, dz = PB.z - PA.z, v = 1 - u;
      const k = Math.abs(det) > .12 ? (dx * PB.tz - dz * PB.tx) / det : 0, k2 = Math.abs(det) > .12 ? (dz * PA.tx - dx * PA.tz) / det : 0;
      let tx, tz;
      if (k > .4 && k2 > .4 && k < k2 * 2.5 && k2 < k * 2.5) {
        const cx = PA.x + PA.tx * k, cz = PA.z + PA.tz * k;
        tx = v * (cx - PA.x) + u * (PB.x - cx);
        tz = v * (cz - PA.z) + u * (PB.z - cz);
        r.x = v * v * PA.x + 2 * u * v * cx + u * u * PB.x;
        r.z = v * v * PA.z + 2 * u * v * cz + u * u * PB.z;
      } else {
        const q = Math.hypot(dx, dz) * .38, ax = PA.x + PA.tx * q, az = PA.z + PA.tz * q, bx = PB.x - PB.tx * q, bz = PB.z - PB.tz * q;
        tx = v * v * (ax - PA.x) + 2 * u * v * (bx - ax) + u * u * (PB.x - bx);
        tz = v * v * (az - PA.z) + 2 * u * v * (bz - az) + u * u * (PB.z - bz);
        r.x = v * v * v * PA.x + 3 * u * v * v * ax + 3 * u * u * v * bx + u * u * u * PB.x;
        r.z = v * v * v * PA.z + 3 * u * v * v * az + 3 * u * u * v * bz + u * u * u * PB.z;
      }
      const l = Math.hypot(tx, tz) || 1;
      r.y = PA.y * v + PB.y * u;
      if (!G.br[e] && !G.br[e2]) r.y = Math.max(this.suelo(r.x, r.z), r.y - .5);
      r.tx = tx / l;
      r.tz = tz / l;
      r.p = PA.p * v + PB.p * u;
      return true;
    }

    trafico() {
      this.redVial();
      this.amuebla?.(); // semáforos, señales y parqueados: mobiliario.js
      this.rutas = [];
      const baja = est.cal === 'baja', U = this.U;
      const mat = materialPiezas(U, true, false), matG = materialPiezas(U, true, true, .85);
      const gV = this.capa('trafico', new THREE.Group()), gP = this.capa('peatones', new THREE.Group());
      this.flota = [];
      const crea = (tipo, fino, tope) => {
        const f = new Flota(FORMAS[tipo](fino).geometria(), mat, tope, true);
        f.andan = fino;
        gV.add(f.im);
        return f;
      };
      const topes = [140, 90, 90, 50, 40, 30, 12, 240, 120, 12, 90];
      this.flotaCerca = topes.map((t, k) => crea(k, true, t));
      const lej = { [COMPACTO]: 700, [FURGON]: 200, [BUS]: 80, [ARTICULADO]: 40, [REMOLQUE]: 40, [MOTO]: 600 }, comp = {};
      for (const k in lej) comp[k] = crea(+k, false, lej[k]);
      this.flotaLejos = topes.map((_, k) => comp[k] || (k === PLATON || k === CAMIONETA ? comp[FURGON] : comp[COMPACTO]));
      this.flotas = [...this.flotaCerca, ...Object.values(comp)];
      this.genteCerca = new Flota(persona(true).geometria(50), matG, 420);
      this.genteLejos = new Flota(persona(false).geometria(60), matG, 900);
      this.objetos = new Flota(objetos().geometria(50), mat, baja ? 1 : 160, true);
      this.objetos.andan = true;
      gP.add(this.genteCerca.im, this.genteLejos.im);
      gV.add(this.objetos.im);
      this.creaViento?.(gV);
      const N = this.nCarro = baja ? 320 : 1000, M = this.nGente = baja ? 220 : 850;
      const F = n => new Float32Array(n), I = n => new Int32Array(n).fill(-1);
      this.reloj = 0;
      this.car = { t: new Uint8Array(N), e: I(N), d: new Int8Array(N), s: F(N), c: new Uint8Array(N), v: F(N), vm: F(N), j: F(N), j0: F(N), cede: F(N), gi: F(N), tapa: F(N), pe: I(N), pd: new Int8Array(N), pc: new Uint8Array(N), ne: I(N), nd: new Int8Array(N), nc: new Uint8Array(N), sg: I(N * PLAN), sc: new Uint8Array(N * PLAN), odo: F(N), para: F(N), esp: F(N), quieto: F(N), ve: new Uint8Array(N), fr: F(N), col: F(N * 3), sem: F(N), px: F(N), py: F(N), pz: F(N), h: F(N).fill(99),
        a: F(N), duda: F(N), rod: F(N), rz: F(N).fill(1), dir: F(N), giro: F(N), cab: F(N), vc: F(N), bal: F(N), vb: F(N), ds: F(N), vj: F(N), fil: F(N), mira: F(N), pa: F(N), pt: F(N), pito: F(N), qe: F(N).fill(-1), qs: F(N), qj: F(N), qp: F(N) }; // aceleración, demora al arrancar, metros rodados, metros de recorrido por metro real, y cuerpo: ver cuerpoCarro
      this.gen = { e: I(M), d: new Int8Array(M), s: F(M), l: new Int8Array(M), v: F(M), j: F(M), f: F(M), pe: I(M), pd: new Int8Array(M), ne: I(M), nd: new Int8Array(M), col: F(M * 3), a: F(M), b: F(M), c: F(M), al: F(M), x: F(M), y: F(M), z: F(M), ox: F(M), oz: F(M), hx: F(M), hz: F(M), esp: F(M), la: F(M), lv: F(M), fr: F(M).fill(1), fm: F(M).fill(1), em: F(M), ab: F(M), am: F(M), tp: new Uint8Array(M), vr: F(M), pr: F(M).fill(1), an: F(M).fill(.43), vo: F(M) }; // vr: velocidad real; pr: prisa; an: medio ancho; vo: rapidez con que se aparta
      this.sitioG = new Map();
      this.orden = new Float64Array(N);
      this.ocupa = new Float32Array(this.red.ini.length * 2); // metros de vehículo por tramo y sentido
      this.carga = new Float32Array(this.red.ini.length * 2);
      this.turnoCarga = 0;
      this.primero = new Map();
      this.cruce = { dentro: this.red.sal.map(() => null), pide: new Float32Array(this.red.sal.length) }; // quiénes tienen paso en cada cruce y quién lleva rato pidiéndolo
      this.pasos = Array.from({ length: N }, () => []); // cruces apartados por cada vehículo: { nodo, en: odómetro al llegar, sale: carril por el que sigue }
      this.trazos = new Array(N).fill(null);            // poses por el cruce: ver trazaPaso
      this.enPaso = [];                                 // personas que van por la calzada
      this.bultos = { n: 0, i: new Int16Array(420), x: F(420), y: F(420), z: F(420), s: F(420), c: F(420), l: F(420), a: F(420), v: F(420) }; // cuerpos de los vehículos cercanos
      this.ceden = new Map(); // vehículos que se arriman para abrirle paso a quien juega -> corrimiento al que van
      this.traba = new Int32Array(N).fill(-1); // quién le tapa el paso al que tiene apartado un cruce
      this.recula = new Set(); // los que retroceden un poco porque quedaron atravesados o pegados detrás
      this.trabados = new Set();
      this.ladoCede = new Map(); // a qué lado se arrimó cada uno, para que no cambie de idea
      this.apuro = 0;         // segundos que quien juega lleva queriendo avanzar sin poder
      this.crucesOcultos();
      this.despejaCarriles();
      this.zonaV = { x: 1e9, z: 0, r: 0 };
      this.zonaP = { x: 1e9, z: 0, r: 0 };
      this.manchas = this.creaManchas(gV);
      this.haces = this.creaHaces(gV);
      this.pinturas = PINTURAS;
      // app.js apaga los peatones desde lejos a través de mov[2].im
      this.mov = [{ im: gV }, { im: gV }, { im: gP }];
    }

    // Sombra de contacto y sombra proyectada de cada vehículo y persona (los mapas de sombra no se redibujan cada cuadro)
    creaManchas(padre) {
      const g = new THREE.PlaneGeometry(2, 2);
      g.rotateX(-Math.PI / 2);
      const m = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12,
        uniforms: { uSol: this.U.uSol, uNoche: this.U.uNoche, uGris: this.U.uGris }, // uGris: cielo cubierto, sin sombra marcada
        vertexShader: `attribute vec4 iEs; attribute vec3 iTi; varying vec2 vP, vQ; flat varying vec2 vS, vB; flat varying vec4 vM; uniform vec3 uSol; uniform float uNoche;
          // iEs: en un zapato, fuerza del núcleo y hacia dónde se alarga de noche (x, z del mundo). En lo demás, cero
          void main(){ vM=vec4(iTi,iEs.x); vec3 lx=instanceMatrix[0].xyz, lz=instanceMatrix[2].xyz, ly=instanceMatrix[1].xyz;
            float ys=max(dot(uSol,ly),.16); vS=-vec2(dot(uSol,lx),dot(uSol,lz))/ys*iTi.z*.8;
            if(iEs.x>0.) vS=vec2(dot(vec3(iEs.y,0.,iEs.z),lx),dot(vec3(iEs.y,0.,iEs.z),lz))*uNoche;
            vB=iTi.xy+(iEs.x>0.?.17:.45)+abs(vS)*.5; vQ=position.xz*vB; vP=vQ+vS*.5;
            gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(vP.x,0.,vP.y,1.); }`,
        fragmentShader: `varying vec2 vP, vQ; flat varying vec2 vS, vB; flat varying vec4 vM; uniform float uNoche, uGris;
          float caja(vec2 p,vec2 b){ vec2 d=abs(p)-b; return length(max(d,0.))+min(max(d.x,d.y),0.); }
          void main(){ vec2 b=vM.xy, o=vB-abs(vQ); float ll=dot(vS,vS), f=clamp(dot(vP,vS)/max(ll,1e-5),0.,1.), a, orilla=min(o.x,o.y); // f: en qué punto entre el pie y el final de la sombra
            if(vM.w>0.){ vec2 p=vP-vS*f; float d=length(vec2(p.x,max(abs(p.y)-b.y+b.x,0.)))-b.x; // suela
              a=vM.w*(1.-.75*f)*(1.-smoothstep(-.03,.05+.09*f,d))*smoothstep(0.,.05,orilla); }
            else { bool alguien=b.x<.3&&b.y<.3; float d;
              a=(alguien?.72+.08*uNoche:.72)*(1.-smoothstep(-.22,.34,caja(vP,b-.05)));
              if(alguien&&vM.z>.5) d=length(vP-vS*f)-mix(.11,.21,smoothstep(.08,.5,f))*(1.-.5*smoothstep(.76,1.,f)); // piernas, hombros y cabeza
              else { bool dos=b.x<.3; vec2 S=vS*(dos?.5:1.), h=b*(1.-.16*f), n=vec2(-vS.y,vS.x)/sqrt(max(ll,1e-5)); d=caja(vP-S*.5,h+abs(S)*.5); if(ll>1e-4) d=max(d,abs(dot(vP,n))-dot(h,abs(n))); // caja arrastrada a lo largo del sol
                if(dos) d=min(d,length(vP-vS*f)-.24*(1.-.45*smoothstep(.76,1.,f))); } // dos ruedas: la máquina llega a media altura; más arriba solo va quien maneja
              float k=1.-smoothstep(-.08,.10+.1*f,d);
              a=(1.-(1.-a)*(1.-k*.45*(1.-uNoche)*(1.-.85*uGris)))*smoothstep(0.,.12,orilla); }
            if(a<.01) discard; gl_FragColor=vec4(0.,0.,0.,a); }`,
      });
      const f = new Flota(g, m, 2300);
      f.im.renderOrder = 2;
      f.im.receiveShadow = false;
      this.raiz.add(f.im);
      return f;
    }
    // Luz de las farolas sobre la calzada
    creaHaces(padre) {
      const g = new THREE.PlaneGeometry(1, 1);
      g.rotateX(-Math.PI / 2);
      const m = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -14, uniforms: { uNoche: this.U.uNoche },
        vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }',
        fragmentShader: 'varying vec2 u; uniform float uNoche; void main(){ float y=1.-u.y, x=(u.x-.5)*2.; float an=mix(.32,1.,y); float a=exp(-x*x/(an*an)*3.2)*pow(max(1.-x*x,0.),2.)*smoothstep(0.,.1,y)*pow(max(1.-y,0.),1.5); gl_FragColor=vec4(vec3(1.,.82,.56)*a*.17*uNoche,1.); }',
      });
      const f = new Flota(g, m, 420);
      f.im.renderOrder = 3;
      padre.add(f.im);
      return f;
    }

    // Tramos candidatos dentro de la zona visible, con probabilidad según su jerarquía
    candidatos(zona, gente) {
      const G = this.red, E = [], W = [], D = [];
      let suma = 0;
      for (let e = 0; e < G.ini.length; e++) {
        const k = G.ini[e] + (G.n[e] >> 1);
        if (Math.hypot(G.x[k] - zona.x, G.z[k] - zona.z) > zona.r + G.L[e] * .4) continue;
        let w;
        if (gente) {
          if (G.mega[e] || G.br[e] && G.cl[e] < 1) continue;
          const c = Math.hypot(G.x[k] - 1800, G.z[k] - 120), cen = Math.exp(-c * c / 640000);
          w = G.L[e] / 1000 * (cen * 190 * (G.cl[e] < 2 ? 1.5 : 1) + 14);
        } else {
          if (!G.mega[e] && G.L[e] < 12) continue;
          w = G.L[e] / 1000 * (G.mega[e] ? 2.2 : G.carr[e] * (G.uni[e] ? 1 : 2) * [18, 14, 5.5][G.cl[e]]);
        }
        E.push(e);
        W.push(suma += w);
        D.push(w);
      }
      return { E, W, suma };
    }
    sortea(c) {
      const x = Math.random() * c.suma;
      let a = 0, b = c.W.length - 1;
      while (a < b) { const m = a + b >> 1; if (c.W[m] < x) a = m + 1; else b = m; }
      return c.E[a];
    }
    eligeSalida(nodo, e, d, tipo) {
      const G = this.red, k = G.ini[e] + (d > 0 ? G.n[e] - 1 : 0), tx = G.tx[k] * d, tz = G.tz[k] * d, bus = tipo === ARTICULADO;
      let suma = 0, ele = null;
      for (const s of G.sal[nodo]) {
        const [q, dq] = s;
        if (q === e || G.mega[q] && !bus || bus && !G.mega[q] && G.mega[e] && G.cl[q] > 1 || !this.tramoLibre(q)) continue;
        const o = G.ini[q] + (dq > 0 ? 0 : G.n[q] - 1), cos = (G.tx[o] * tx + G.tz[o] * tz) * dq;
        if (cos < -.75) continue;
        let w = Math.pow(1.05 + cos, 2) * [3, 3, 1, 1][G.cl[q]] * (G.nm[q] === G.nm[e] && G.nm[e] ? 3 : 1);
        if (bus && G.mega[q]) w *= 200;
        if (tipo === BUS && G.cl[q] > 1) w *= .05;
        w *= Math.max(.02, 1 - 1.5 * Math.max(this.ocupa[q * 2 + (dq > 0 ? 1 : 0)] / ((G.L[q] + 15) * G.carr[q]), this.carga[q * 2 + (dq > 0 ? 1 : 0)])) ** 2; // evita las calles llenas y las que llevan a una
        suma += w;
        if (Math.random() * suma < w) ele = s;
      }
      return ele;
    }

    // Qué tan llena va cada calle de la zona y lo que sigue después de ella (0 libre, 1 llena). Avanza por partes, sin tirones
    revisaCarga() {
      const G = this.red, E = this.candV.E, A = this.carga, O = this.ocupa, n = E.length;
      for (let k = Math.ceil(n / 24); k > 0; k--) {
        const e = E[this.turnoCarga = (this.turnoCarga + 1) % n];
        for (let f = G.uni[e] ? 1 : 0; f < 2; f++) {
          const l = G.sal[f ? G.b[e] : G.a[e]];
          let sigue = 1;
          for (const [q, d] of l) if (q !== e && !G.mega[q]) sigue = Math.min(sigue, A[q * 2 + (d > 0 ? 1 : 0)]);
          A[e * 2 + f] = Math.max(O[e * 2 + f] / ((G.L[e] + 15) * G.carr[e]), l.length > 1 || G.uni[e] && l.length ? sigue * .8 : 0);
        }
      }
    }

    // Coloca el vehículo i en un sitio libre de la zona
    siembraCarro(i, cand, inicial) {
      const C = this.car, G = this.red, Z = this.zonaV;
      this.sueltaCruce(i);
      C.e[i] = -1;
      if (!cand.E.length) return;
      for (let k = 0; k < 9; k++) {
        const e = this.sortea(cand);
        if (!this.tramoLibre(e)) continue;
        const d = G.uni[e] || Math.random() < .5 ? 1 : -1, c = Math.random() * G.carr[e] | 0, r = Math.random();
        let t = r < .37 ? MOTO : r < .51 ? TAXI : r < .69 ? COMPACTO : r < .80 ? SEDAN : r < .91 ? CAMIONETA : r < .95 ? PLATON : r < .98 ? FURGON : BUS;
        if (G.mega[e]) t = ARTICULADO;
        if (t === BUS && G.cl[e] > 1) t = COMPACTO;
        const s0 = Math.min(LARGO[t] / 2 + 4, G.L[e] * .4), s1 = G.L[e] - G.pare[e * 2 + (d > 0 ? 1 : 0)] - LARGO[t] / 2 - 1, s = s0 + Math.random() * (s1 - s0); // nunca encima del cruce
        if (!(s1 >= s0) || G.oculto[e * 2 + (d > 0 ? 1 : 0)]?.some(w => Math.abs(w.s - s) < w.medio + LARGO[t] / 2 + 1)) continue;
        this.punto(e, d, s, 0, PO);
        if (!inicial && Math.hypot(PO.x - Z.x, PO.z - Z.z) < Z.r * .6) continue;
        if (est.bici && Math.hypot(PO.x - B.x, PO.z - B.z) < 16) continue;
        let choca = false, lleno = LARGO[t] + 6;
        for (let j = 0; j < this.nCarro && !choca; j++) if (j !== i && C.e[j] >= 0) {
          const m = (LARGO[C.t[j]] + LARGO[t]) / 2 + 2.5;
          if (C.e[j] === e && C.d[j] === d && C.c[j] === c) lleno += LARGO[C.t[j]] + 6;
          if (C.e[j] === e ? C.d[j] === d && C.c[j] === c && Math.abs(C.s[j] - s) < m : Math.abs(C.px[j] - PO.x) < m && Math.abs(C.pz[j] - PO.z) < m && (s < m || s > G.L[e] - m)) choca = true;
        }
        if (choca || !inicial && lleno > LARGO[t] + 6 && lleno > G.L[e] * .5) continue; // el carril ya va lleno
        C.t[i] = t; C.e[i] = e; C.d[i] = d; C.s[i] = s; C.c[i] = c; C.pe[i] = -1; C.esp[i] = C.quieto[i] = C.tapa[i] = 0; C.fr[i] = 0; C.h[i] = 99; C.a[i] = C.duda[i] = C.dir[i] = C.giro[i] = C.cab[i] = C.vc[i] = C.bal[i] = C.vb[i] = C.ds[i] = C.vj[i] = C.fil[i] = C.mira[i] = C.pt[i] = C.pito[i] = 0; C.rz[i] = 1; C.px[i] = PO.x; C.py[i] = PO.y; C.pz[i] = PO.z;
        C.vm[i] = [15, 11.5, 8, 10][G.cl[e]] * (.82 + Math.random() * .34);
        C.v[i] = C.vm[i] * .7;
        C.j[i] = t === MOTO ? (Math.random() - .5) * 1.5 : (Math.random() - .5) * .3;
        C.j0[i] = C.j[i];
        C.cede[i] = C.gi[i] = 0;
        C.sem[i] = Math.random();
        const p = t === TAXI ? [.72, .44, .012] : t === ARTICULADO ? [.055, .30, .075] : t === BUS ? [[.62, .62, .6], [.08, .22, .40], [.42, .045, .04], [.10, .30, .16]][Math.random() * 4 | 0] : PINTURAS[Math.random() * PINTURAS.length | 0], v = .92 + Math.random() * .16;
        C.col[i * 3] = p[0] * v; C.col[i * 3 + 1] = p[1] * v; C.col[i * 3 + 2] = p[2] * v;
        this.planea(i);
        return;
      }
    }
    // Decide por dónde sigue: conserva los primeros tramos ya elegidos y completa hasta unos 60 m por delante
    planea(i, conserva = 0) {
      const C = this.car, G = this.red, k = i * PLAN;
      let e = C.e[i], d = C.d[i], c = C.c[i], largo = 0, m = 0;
      for (; m < PLAN; m++) {
        if (m >= conserva || C.sg[k + m] < 0) {
          const s = largo < 60 ? this.eligeSalida(d > 0 ? G.b[e] : G.a[e], e, d, C.t[i]) : null;
          if (!s) break;
          C.sg[k + m] = s[0] * 2 + (s[1] > 0 ? 1 : 0);
          const n = G.carr[s[0]], q = c + (G.quita && d > 0 ? G.quita[e] - G.quita[s[0]] : 0); // conserva el carril pintado; si la calle se ensancha, el de la orilla se reparte
          C.sc[k + m] = clamp(c === G.carr[e] - 1 && n > q + 1 ? q + Math.random() * (n - q) | 0 : q, 0, n - 1);
        }
        e = C.sg[k + m] >> 1;
        d = C.sg[k + m] & 1 ? 1 : -1;
        c = C.sc[k + m];
        largo += G.L[e];
      }
      C.sg.fill(-1, k + m, k + PLAN);
      C.ne[i] = C.sg[k] < 0 ? -1 : C.sg[k] >> 1;
      C.nd[i] = C.sg[k] & 1 ? 1 : -1;
      C.nc[i] = C.sc[k];
    }
    // Devuelve los cruces apartados por el vehículo i: todos, o los que quedan de ese punto de su recorrido en adelante.
    // Quien ya pasó la línea de un cruce conserva ese paso aunque la luz siguiente cambie: si no, quedaría varado adentro
    sueltaCruce(i, desde = -1e9) {
      const l = this.pasos[i], D = this.cruce.dentro;
      for (let q = l.length - 1; q >= 0; q--) if (l[q].en > desde) {
        const n = D[l[q].nodo], k = n.indexOf(i);
        if (k >= 0) n.splice(k, 1);
        l.splice(q, 1);
      }
    }
    // Recorrido del vehículo por el cruce: su pose cada 1,2 m hasta que su cola queda libre
    trazaPaso(i, hasta) {
      const x = [], y = [], z = [], s = [], c = [], en = [], o = this.car.odo[i], sale = this.car.t[i] === ARTICULADO ? 3.8 : 0;
      for (const p of this.pasos[i]) hasta = Math.max(hasta, p.fin - o); // también cubre los cruces que ya tiene apartados
      for (let a = 0; a <= hasta + 1.19; a += 1.2) {
        this.poseEn(i, a, PC);
        x.push(PC.x + PC.tx * sale);
        y.push(PC.y);
        z.push(PC.z + PC.tz * sale);
        s.push(PC.tx);
        c.push(PC.tz);
        en.push(o + a);
      }
      return { x, y, z, s, c, en, desde: 0, de: (this.car.e[i] * 2 + (this.car.d[i] > 0 ? 1 : 0)) * 4 + this.car.c[i] };
    }
    // ¿El vehículo i, al hacer el recorrido p, barre el espacio que le falta por barrer al vehículo j?
    seCruzan(i, p, j) {
      const q = this.trazos[j], C = this.car, ti = C.t[i], tj = C.t[j], l = (ti === ARTICULADO ? 4.9 : LARGO[ti] / 2) + .15, a = ANCHO[ti] / 2 + .1, L = (tj === ARTICULADO ? 4.9 : LARGO[tj] / 2) + .1, A = ANCHO[tj] / 2 + .05, R = (l + a + L + A) ** 2;
      if (!q) return false;
      const cola = tj === ARTICULADO ? 9 : 0; // el remolque pasa después por donde ya pasó la cabina
      while (q.desde + 1 < q.en.length && q.en[q.desde + 1] <= C.odo[j] - cola) q.desde++;
      const v = C.v[i], u = C.v[j], va = u > 2.5 && C.fr[j] < .4; // el otro ya va saliendo: basta con llegar después de él
      for (let b = q.desde; b < q.x.length; b++) for (let k = 0; k < p.x.length; k++) {
        const x = p.x[k] - q.x[b], z = p.z[k] - q.z[b], y = p.y[k] - q.y[b];
        if (x * x + z * z < R && montan(p.x[k], p.z[k], p.s[k], p.c[k], l, a, q.x[b], q.z[b], q.s[b], q.c[b], L, A) && Math.abs(y) < ALTO[y < 0 ? ti : tj]) {
          if (va && (Math.sqrt(v * v + 3.4 * Math.max(0, p.en[k] - C.odo[i])) - v) / 1.7 > (q.en[b] + cola - C.odo[j]) / u + .7) continue;
          return true;
        }
      }
      return false;
    }
    apartaPaso(i, paso) {
      const l = this.pasos[i];
      let k = l.length;
      while (k && l[k - 1].en > paso.en) k--;
      l.splice(k, 0, paso);
      (this.cruce.dentro[paso.nodo] ||= []).push(i);
    }
    // Pide paso donde otra calle atraviesa el tramo g sin nudo, a acc metros
    pideOculto(i, o, acc, g) {
      const medio = LARGO[this.car.t[i]] / 2, fin = acc + o.medio + medio, p = this.trazaPaso(i, fin);
      for (const j of this.cruce.dentro[o.nodo] || []) if (j !== i && this.traba[j] !== i && this.pasos[j].find(q => q.nodo === o.nodo)?.via >> 1 !== g >> 1 && this.seCruzan(i, p, j)) return false;
      this.trazos[i] = p;
      this.apartaPaso(i, { nodo: o.nodo, en: this.car.odo[i] + acc, fin: this.car.odo[i] + fin, sale: -1, via: g });
      return true;
    }
    // Si el vehículo j toma el mismo carril a la salida del cruce w: metros que le lleva de ventaja al vehículo i. Si no, 0
    vaPrimero(j, w, i) {
      if (w.sale < 0) return 0;
      const C = this.car, q = this.pasos[j].find(p => p.nodo === w.nodo);
      return q && q.sale === w.sale ? Math.max(.01, w.en - C.odo[i] - q.en + C.odo[j]) : 0;
    }
    // Pide paso para el cruce que está a acc metros, al final del tramo m del plan (-1: el actual). Aparta de una vez
    // todos los cruces seguidos donde no cabría detenerse, y solo si a la salida hay cupo. 1 pasa, 0 espera, -1 salida llena
    pideCruce(i, nodo, acc, m, paciente) {
      const C = this.car, G = this.red, K = this.cruce, k = i * PLAN, largo = LARGO[C.t[i]], L = [{ nodo, en: C.odo[i] + acc, sale: -1 }];
      if (K.pide[nodo] > 0 && !paciente) return 0;
      let u = acc, junto = acc, q = m + 1, gente = false;
      const ya = this.reloj;
      while (q < PLAN && C.sg[k + q] >= 0) {
        const g = C.sg[k + q], e = g >> 1, fin = g, n = g & 1 ? G.b[e] : G.a[e], ultimo = L[L.length - 1];
        if (ultimo.sale < 0) {
          ultimo.sale = g * 4 + C.sc[k + q];
          const o = G.brazo?.[g ^ 1];
          if (o && ya - o.pasan < .3) gente = true;
        }
        u += G.L[e];
        q++;
        if (u - junto >= G.pare[fin] + largo + 2.5 || u - junto > 40) break; // aquí ya cabe detenerse
        if (G.grado[n] > 2) { L.push({ nodo: n, en: C.odo[i] + u, sale: -1 }); junto = u; }
      }
      if (gente && !paciente) return 0;
      // cupo a la salida: hasta el primer vehículo de ese carril, menos los que ya van para allá
      const F = L[L.length - 1];
      if (F.sale >= 0) {
        const o = G.brazo?.[(F.sale >> 2) ^ 1];
        let falta = largo + 2 + (o?.zona === 1 ? o.d + 4.2 : 3), a = 0, hay = 1e3;
        for (const j of K.dentro[F.nodo] || []) if (j !== i) for (const p of this.pasos[j]) if (p.nodo === F.nodo && p.sale === F.sale && p.en > C.odo[j]) falta += LARGO[C.t[j]] + 2;
        for (let p = m + 1; p < PLAN && C.sg[k + p] >= 0 && a < falta; p++) {
          const g = C.sg[k + p];
          if (a === 0 && g * 4 + C.sc[k + p] !== F.sale) continue;
          const j = this.primero.get(g * 4 + C.sc[k + p]);
          if (j !== undefined && j !== i) { hay = a + C.s[j] - LARGO[C.t[j]] / 2 + Math.min(C.v[j] * 1.3, 8); break; }
          a += G.L[g >> 1];
        }
        if (hay < falta) return -1;
      }
      const p = this.trazaPaso(i, junto + largo / 2 + SUELTA);
      for (const w of L) for (const j of K.dentro[w.nodo] || []) {
        if (j === i || this.trazos[j]?.de === p.de || this.traba[j] === i) continue;
        const a = this.vaPrimero(j, w, i);
        if (a > 0) { if (a < (largo + LARGO[C.t[j]]) / 2 + 1.5) return 0; } // van al mismo carril: basta con quedar detrás
        else if (this.seCruzan(i, p, j)) return 0;
      }
      this.trazos[i] = p;
      for (const w of L) { w.fin = w.en + largo / 2 + SUELTA; this.apartaPaso(i, w); }
      return 1;
    }

    // ¿Va este vehículo delante del de quien juega, en la misma fila?
    vaDelante(j, i) {
      const C = this.car, dx = C.px[i] - j.x, dz = C.pz[i] - j.z, ad = dx * j.s + dz * j.c;
      return ad > 0 && ad < 45 && Math.abs(dx * j.c - dz * j.s) < 3.5 && j.s * Math.sin(C.h[i]) + j.c * Math.cos(C.h[i]) > .7;
    }
    // ¿Cabe el vehículo i si se corre dj metros a su derecha y gira dh, sin salirse de la calzada ni tocar a nadie?
    cabeAlLado(i, dj, dh) {
      const C = this.car, G = this.red, b = this.bultos, e = C.e[i], t = C.t[i], s = Math.sin(C.h[i]), c = Math.cos(C.h[i]), S = Math.sin(C.h[i] + dh), Q = Math.cos(C.h[i] + dh), l = LARGO[t] / 2 + .05, a = ANCHO[t] / 2 + .05, x = C.px[i], z = C.pz[i], X = x - c * dj, Z = z + s * dj;
      const la = this.lateral(e, C.c[i], C.j[i]), tope = G.w[e] / 2 - ANCHO[t] / 2 + (this.ceden.has(i) ? .55 : .2);
      if (dj && Math.abs(la + dj) > tope && Math.abs(la + dj) > Math.abs(la)) return false;
      const roce = Math.min(.002, Math.abs(dj) * .1 + 1e-4); // menor que el paso: si no, de a poquitos se le monta
      let libre = true;
      const choca = (qx, qz, qs, qc, ql, qa) => {
        const h = montan(X, Z, S, Q, l, a, qx, qz, qs, qc, ql, qa);
        if (h && h > montan(x, z, s, c, l, a, qx, qz, qs, qc, ql, qa) + roce) libre = false;
      };
      for (let k = 0; k < b.n && libre; k++) {
        const dx = b.x[k] - x, dz = b.z[k] - z;
        if (b.i[k] === i || Math.abs(dx) > 12 || Math.abs(dz) > 12 || Math.abs(b.y[k] - C.py[i]) > NIVEL) continue;
        if (b.i[k] === -2 && this.ceden.has(i)) continue; // de quien juega se está apartando, aunque ya lo toque
        choca(b.x[k], b.z[k], b.s[k], b.c[k], b.l[k], b.a[k]);
      }
      if (libre) this.parqueadosCerca?.(x, z, 8, q => { if (Math.abs(q[1] - C.py[i]) < NIVEL) choca(q[0], q[2], q[3], q[4], LARGO[q[6]] / 2, ANCHO[q[6]] / 2); });
      return libre;
    }
    // ¿Puede el vehículo i retroceder d metros sin tocar a nadie?
    cabeAtras(i, d) {
      const b = this.bultos;
      for (let k = 0; k < b.n; k++) if (b.i[k] === i) for (let q = 0; q < b.n; q++) {
        if (b.i[q] === i || Math.abs(b.x[q] - b.x[k]) > 14 || Math.abs(b.z[q] - b.z[k]) > 14 || Math.abs(b.y[q] - b.y[k]) > NIVEL) continue;
        const X = b.x[k] - b.s[k] * d, Z = b.z[k] - b.c[k] * d, h = montan(X, Z, b.s[k], b.c[k], b.l[k], b.a[k], b.x[q], b.z[q], b.s[q], b.c[q], b.l[q], b.a[q]);
        if (h && h > montan(b.x[k], b.z[k], b.s[k], b.c[k], b.l[k], b.a[k], b.x[q], b.z[q], b.s[q], b.c[q], b.l[q], b.a[q])) return false;
      }
      return true;
    }
    // Quien juega insiste en avanzar (o en retroceder) y el tráfico no lo deja: los que tiene al frente se reparten a los dos lados
    // de su camino, apretándose contra el de al lado y contra el borde, hasta dejarle por dónde pasar
    abrePaso(jug, dt) {
      const C = this.car, G = this.red, b = this.bultos, q = jug && est.andar !== 'pie' ? B.quiere || 0 : 0, M = this.ceden, A = this.recula;
      this.apuro = q && Math.abs(jug.v) < 1 ? Math.min(4, this.apuro + dt) : Math.max(0, this.apuro - dt * .5);
      M.clear();
      A.clear();
      for (const i of this.trabados) A.add(i);
      this.trabados.clear();
      this.alFrente = 99; // metros libres hasta el vehículo que tiene delante en su mismo sentido (lo usa la ayuda de manejo de andar.js)
      if (jug && est.andar !== 'pie') for (let k = 0; k < b.n; k++) {
        const dx = b.x[k] - jug.x, dz = b.z[k] - jug.z, ad = dx * jug.s + dz * jug.c;
        if (b.i[k] >= 0 && ad > 0 && ad < 25 && jug.s * b.s[k] + jug.c * b.c[k] > 0 && Math.abs(dx * jug.c - dz * jug.s) < jug.a + b.a[k] && Math.abs(b.y[k] - jug.y) < NIVEL) this.alFrente = Math.min(this.alFrente, ad - jug.l - b.l[k]);
      }
      if (!this.apuro) { this.abre = false; this.ladoCede.clear(); }
      else if (this.apuro > .35) this.abre = true; // no se cierran apenas arranca: hay que dejarlo pasar
      if (!this.abre || !q) return;
      const s = q < 0 ? -1 : 1, via = ciudad.viaMasCercana(jug.x, jug.z), L = [];
      let hx = jug.s * s, hz = jug.c * s;
      if (via && via.d < via.w / 2 + 1) { // el camino que le abren va con la calle, aunque él esté maniobrando un poco atravesado
        const k = via.tx * hx + via.tz * hz;
        if (Math.abs(k) > .6) { hx = via.tx * Math.sign(k); hz = via.tz * Math.sign(k); }
      }
      for (let k = 0; k < b.n; k++) {
        const i = b.i[k], dx = b.x[k] - jug.x, dz = b.z[k] - jug.z, ad = dx * hx + dz * hz, cos = hx * b.s[k] + hz * b.c[k];
        if (i < 0 || ad < -jug.l || ad > 17 || Math.abs(b.y[k] - jug.y) > NIVEL) continue;
        if (Math.abs(cos) < .8 || C.t[i] === ARTICULADO) { // atravesado en su camino
          if (C.v[i] < .4 && ad < jug.l + 9 && Math.abs(dx * hz - dz * hx) < jug.a + b.l[k] + .3) A.add(i);
          continue;
        }
        if (q < 0 && cos < 0 && C.v[i] < .4 && ad < jug.l + 11 && Math.abs(dx * hz - dz * hx) < jug.a + b.a[k] + 1) A.add(i); // viene detrás: le deja campo para retroceder
        const sen = Math.sqrt(1 - Math.min(1, cos * cos)), la = dx * hz - dz * hx; // la: a la izquierda de su camino
        if (Math.abs(la) > 8) continue;
        const e = C.e[i], der = Math.sign(cos), lat = this.lateral(e, C.c[i], C.j[i]), tope = G.w[e] / 2 - ANCHO[C.t[i]] / 2 + .55;
        // cuánto puede correrse hacia la izquierda y hacia la derecha del camino
        L.push({ i, ad, la, a: b.a[k] + b.l[k] * sen * .5, l: b.l[k], der, izq: Math.max(0, der > 0 ? lat + tope : tope - lat), dch: Math.max(0, der > 0 ? tope - lat : lat + tope) });
      }
      L.sort((p, r) => Math.abs(p.la) - Math.abs(r.la));
      const puestos = [], prueba = (p, d) => { // d: 1 izquierda, -1 derecha. Devuelve el sitio más cercano en el que queda por fuera del camino y de los demás
        let x = Math.max(p.la * d, jug.a + p.a + .12);
        for (const o of puestos) if (o.d === d && Math.abs(o.ad - p.ad) < o.l + p.l + .4) x = Math.max(x, o.x + o.a + p.a + .07);
        return { x, cabe: x - p.la * d <= (d > 0 ? p.izq : p.dch) + .02 };
      };
      for (const p of L) {
        let d = this.ladoCede.get(p.i) || (p.la >= 0 ? 1 : -1), r = prueba(p, d);
        if (!r.cabe && Math.abs(p.la) < 1.6) { const o = prueba(p, -d); if (o.cabe) { d = -d; r = o; } }
        this.ladoCede.set(p.i, d);
        const corre = Math.min(r.x - p.la * d, d > 0 ? p.izq : p.dch);
        puestos.push({ ad: p.ad, l: p.l, a: p.a, d, x: r.x });
        if (corre > .02) M.set(p.i, C.j[p.i] - corre * d * p.der);
        else if (Math.abs(p.la) < jug.a + p.a + 1) M.set(p.i, C.j[p.i]); // ya le dejó campo: ahí se queda hasta que pase
      }
    }
    // Uno de los dos es una moto que va entre filas y no se estorban
    vaAlLado(i, j) {
      const C = this.car;
      return !!(C.fil[i] || C.fil[j]) && Math.abs(C.j[i] - C.j[j]) > (ANCHO[C.t[i]] + ANCHO[C.t[j]]) / 2 + .1;
    }
    // Corrimiento que lo deja contra el andén de su derecha
    orillaDe(i) {
      const C = this.car, G = this.red, e = C.e[i];
      return clamp(G.w[e] / 2 - ANCHO[C.t[i]] / 2 - .2 - this.lateral(e, C.c[i], 0), C.j0[i], C.j0[i] + .8);
    }
    recoge(i, dt, detiene) {
      const C = this.car, h = C.pa[i] - C.s[i];
      if (h < -1) { C.pt[i] = 0; return; }
      detiene(Math.max(.2, h + 2));
      if (C.v[i] < .15) C.pt[i] = Math.max(0, C.pt[i] - dt);
    }
    // De cuando en cuando cada quien mira si le conviene otro sitio: pasarse al carril de al lado cuando el de adelante va lento o está detenido,
    // colarse en moto entre las filas quietas, o arrimarse a recoger a alguien
    buscaCampo(i, hueco, vl, v0, resta, lider, para) {
      const C = this.car, G = this.red, t = C.t[i], e = C.e[i], c = C.c[i], v = C.v[i], n = G.carr[e], libre = !this.pasos[i].length;
      if (t === MOTO) {
        if (C.fil[i]) { if (v > 3.2 || vl > 2.2 && hueco < 30 || hueco > 40 && para > 40) C.fil[i] = 0; }
        else if (v < 1.6 && vl < .5 && hueco < 6 && resta > 3 && lider >= 0 && this.reloj - (C.pa[i] || 0) > 0) {
          const la = this.lateral(e, c, 0), medio = (G.uni[e] ? G.w[e] / (G.pintados ? G.pintados[e] : n) : G.w[e] / 2 / n) / 2, tope = G.w[e] / 2 - .55;
          for (const s of C.sem[i] < .35 ? [1, -1] : [-1, 1]) {
            if (s < 0 && !c && !G.uni[e]) continue; // no se va contra el tráfico que viene
            const j = clamp(la + s * medio, -tope, tope) - la, era = C.j[i];
            if (Math.abs(j) < .6) continue;
            C.j[i] = j;
            const h = this.caminoLibre(i, 7);
            C.j[i] = era;
            if (h > 6) { C.fil[i] = j; break; }
          }
          if (!C.fil[i]) C.pa[i] = this.reloj + 1.5; // no cabe: vuelve a mirar en un rato
        }
      }
      if (n < 2 || t === ARTICULADO || C.pt[i] > 0 || C.fil[i] || !libre || C.s[i] < 7 || Math.abs(C.j[i] - C.j0[i]) > .4) return;
      if ((t === TAXI || t === BUS) && c === n - 1 && v > 2.5 && resta > 38 && Math.random() < .02) {
        C.pa[i] = C.s[i] + 8 + v * v / 3;
        C.pt[i] = 4 + Math.random() * 6;
        return;
      }
      if (resta < 20 + v * 2 || v < .8 && vl > .3 || vl > v0 * .75 || hueco > 7 + v * 1.8 || v < .5 && lider >= 0 && !(C.pt[lider] > 0)) return;
      if (C.ne[i] >= 0 && this.dobla(e, C.d[i], C.ne[i], C.nd[i])) return; // va a doblar: se queda en su carril
      for (const c2 of C.sem[i] < .5 ? [c - 1, c + 1] : [c + 1, c - 1]) {
        if (c2 < 0 || c2 >= n) continue;
        let ad = 1e3, cabe = true;
        for (let j = 0; j < this.nCarro && cabe; j++) {
          if (C.e[j] !== e || C.d[j] !== C.d[i] || C.c[j] !== c2) continue;
          const g = C.s[j] - C.s[i], m = (LARGO[t] + LARGO[C.t[j]]) / 2;
          if (g >= 0) ad = Math.min(ad, g - m); else if (-g - m < 2.5 + C.v[j] * .5 + Math.max(0, C.v[j] - v) * 2) cabe = false;
        }
        if (!cabe || ad < Math.max(hueco + (vl > v0 * .5 ? 12 : 4.5), 5 + v)) continue;
        C.j[i] += this.lateral(e, c, 0) - this.lateral(e, c2, 0);
        C.c[i] = c2;
        if (C.ne[i] >= 0) C.nc[i] = C.sc[i * PLAN] = clamp(c2 + (G.quita && C.d[i] > 0 ? G.quita[e] - G.quita[C.ne[i]] : 0), 0, G.carr[C.ne[i]] - 1);
        return;
      }
    }
    // Quien juega se le atravesó: un toque de pito al frenar y otro si sigue ahí, sin acosar
    pitaA(i, dt, v, apurado, ojo) {
      const C = this.car, antes = C.pito[i];
      C.pito[i] += dt;
      if (C.t[i] === ARTICULADO || this.reloj < (this.proximoPito || 0)) return;
      const cada = 5 + C.sem[i] * 5;
      if (!(apurado && v > 2.2 && antes < .3) && Math.floor((antes + cada - 2) / cada) === Math.floor((C.pito[i] + cada - 2) / cada)) return;
      this.proximoPito = this.reloj + 1.1;
      this.gentio?.atiende?.(C.px[i], C.pz[i]);
      sonido.pitoAjeno?.(Math.hypot(C.px[i] - ojo.x, C.pz[i] - ojo.z), C.t[i] === MOTO ? 'moto' : C.t[i] === BUS ? 'volqueta' : 'carro', C.sem[i]);
    }
    // ¿Viene el vehículo de quien juega detrás de este, en la misma calle?
    vaDetras(j, i) {
      const C = this.car, hx = Math.sin(C.h[i]), hz = Math.cos(C.h[i]), dx = j.x - C.px[i], dz = j.z - C.pz[i], ad = dx * hx + dz * hz;
      return ad < 0 && ad > -45 && Math.abs(dx * hz - dz * hx) < 7 && hx * j.s + hz * j.c > .5 && Math.abs(j.y - C.py[i]) < NIVEL;
    }
    mueveCarros(dt, cam) {
      const C = this.car, G = this.red, Z = this.zonaV, N = this.nCarro, K = this.cruce;
      if (this.renovar || !this.candV) {
        this.candV = this.candidatos(Z, false);
        this.meta = Math.min(N, Math.round(this.candV.suma));
      }
      const meta = this.meta;
      let nuevos = this.renovar === 2 ? N : 14;
      for (let i = 0; i < N; i++) {
        const fuera = C.e[i] < 0 || Math.hypot(C.px[i] - Z.x, C.pz[i] - Z.z) > Z.r * 1.18;
        if (i >= meta) { if (fuera && C.e[i] >= 0) { this.sueltaCruce(i); C.e[i] = -1; } continue; }
        const varado = C.quieto[i] > (C.e[i] >= 0 && G.sem && G.sem[C.e[i] * 2 + (C.d[i] > 0 ? 1 : 0)] >= 0 ? 48 : 13) && !C.ve[i]; // lleva mucho detenido y nadie lo mira: se retira y sale en otra parte
        if ((fuera || varado) && nuevos > 0) { nuevos--; this.siembraCarro(i, this.candV, this.renovar === 2); }
      }
      // orden por carril: cada vehículo conoce al que lleva adelante
      const O = this.orden, P = this.primero;
      let n = 0;
      this.ocupa.fill(0);
      for (let i = 0; i < N; i++) if (C.e[i] >= 0) this.ocupa[C.e[i] * 2 + (C.d[i] > 0 ? 1 : 0)] += LARGO[C.t[i]] + 2;
      for (let i = 0; i < N; i++) if (C.e[i] >= 0) O[n++] = (((C.e[i] * 2 + (C.d[i] > 0 ? 1 : 0)) * 4 + C.c[i]) * 32768 + Math.min(32767, C.s[i] * 8 | 0)) * 1024 + i;
      const o = O.subarray(0, n).sort();
      P.clear();
      for (let k = n - 1; k >= 0; k--) P.set(Math.floor(o[k] / 33554432), o[k] % 1024);
      if (this.candV.E.length) this.revisaCarga();
      const jug = this.jugador(), S = this.sem, ya = this.reloj, ojo = cam.position;
      this.juntaBultos(ojo, jug);
      this.abrePaso(jug, dt);
      for (let q = 0; q < K.pide.length; q++) if (K.pide[q] > 0) K.pide[q] -= dt;
      const cuadro = dt, turno = this.turnoLejos = (this.turnoLejos || 0) + 1 & 1; // a más de VISTA cada quien se mueve cuadro por medio, el doble
      for (let k = n - 1; k >= 0; k--) {
        if (this.choques?.t[o[k] % 1024] > 0 && this.resbala(o[k] % 1024, dt)) continue;
        const i = o[k] % 1024, carril = Math.floor(o[k] / 33554432), e = C.e[i], L = G.L[e], t = C.t[i], v = C.v[i], resta = L - C.s[i], ne = C.ne[i], fin0 = e * 2 + (C.d[i] > 0 ? 1 : 0);
        if (cuadro < .045 && (C.px[i] - ojo.x) ** 2 + (C.pz[i] - ojo.z) ** 2 > VISTA * VISTA) {
          if ((i & 1) === turno) continue;
          dt = cuadro * 2;
        }
        let hueco = 1e3, vl = 99, v0 = Math.min(C.vm[i], [17, 13, 9, 11][G.cl[e]], this.topeCurva(e, C.d[i], C.s[i])), kk = k + 1;
        while (kk < n && Math.floor(o[kk] / 33554432) === carril && this.vaAlLado(i, o[kk] % 1024)) kk++; // una moto entre filas no es el de adelante
        const primeroFila = !(kk < n && Math.floor(o[kk] / 33554432) === carril), lider = primeroFila ? -1 : o[kk] % 1024;
        if (!primeroFila) {
          const j = lider;
          hueco = C.e[j] < 0 ? 1e3 : C.s[j] + (C.e[j] === e && C.d[j] === C.d[i] ? 0 : L) - C.s[i] - (LARGO[t] + LARGO[C.t[j]]) / 2; // en este mismo cuadro pudo pasar al tramo que sigue
          vl = C.v[j];
        } else for (let m = 0, a = resta; m < PLAN && a < 48; m++) { // el último de la fila por la que va a seguir
          const g = C.sg[i * PLAN + m];
          if (g < 0 && (m || G.uni[e])) break;
          const j = P.get(g < 0 ? (fin0 ^ 1) * 4 + C.c[i] : g * 4 + C.sc[i * PLAN + m]); // sin salida: da la vuelta detrás del que la dio antes
          if (j !== undefined && j !== i) {
            hueco = a + C.s[j] - (LARGO[t] + LARGO[C.t[j]]) / 2;
            vl = C.v[j];
            break;
          }
          if (g < 0) break;
          a += G.L[g >> 1];
        }
        let para = 1e3; // metros hasta donde piensa detenerse: lo mira quien espera para cruzar a pie
        const detiene = h => { if (h < para) para = h; if (h < hueco) { hueco = h; vl = 0; } };
        // cebra a h metros: cede el paso a quien ya cruza y avisa en cuánto llega
        const cebra = (q, h, va) => {
          if (!q || h > 40 || h < -5 - LARGO[t]) return;
          if (h < -.3) { q.tapa = ya; return; } // está encima
          if (ya - q.pasan < .3 && h > v * v / 9) detiene(Math.max(h, .2));
          if (va && v > .6 && para > h) {
            const s = h / v;
            if (q.cuadro !== ya) { q.cuadro = ya; q.llega = s; } else if (s < q.llega) q.llega = s;
          }
        };
        const frena2 = v * v / 5, pasos = this.pasos[i], enFila = hueco, vLider = vl;
        if (G.brazo && C.s[i] < 5 + LARGO[t] + 16) { const q = G.brazo[fin0 ^ 1]; if (q) cebra(q, q.d - C.s[i] - .4 - LARGO[t] / 2, true); }
        // lo que viene por su recorrido: semáforos, cebras y cruces
        for (let m = -1, a = resta, g = fin0; ;) {
          const q = g >> 1, nodo = g & 1 ? G.b[q] : G.a[q], frente = a - G.pare[g] - LARGO[t] / 2, sigue = m + 1 < PLAN ? C.sg[i * PLAN + m + 1] : -1;
          if (frente > 75) break;
          let niega = false;
          if (G.oculto[g]) for (const w of G.oculto[g]) {
            const acc = a - G.L[q] + w.s, h = acc - w.medio - LARGO[t] / 2;
            if (niega || acc < -w.medio - LARGO[t] / 2 || h > 1.5 + frena2 || pasos.some(p => p.nodo === w.nodo)) continue;
            // no se detiene encima: entra si el de adelante le deja dónde quedar del otro lado
            if (hueco + Math.min(vl * 1.3, 8) < acc + w.medio + LARGO[t] / 2 + 1 && h > -.5 || C.tapa[i] < 0 || !this.pideOculto(i, w, acc, g)) { detiene(Math.max(h, 0)); niega = true; }
          }
          if (niega) break;
          const luz = S ? G.sem[g] : -1;
          let alto = false;
          if (luz >= 0 && frente > -1.3) { // se detiene en la línea; con el verde, cada quien tarda un poco en arrancar
            const l = S.luz[luz];
            if (l === 2 && !(S.lleva[luz] < 1.5 && v > 3 && frente < v * v / 9) || l === 1 && frente > v * v / 5.5 || l === 0 && v < .3 && S.lleva[luz] < .4 + C.sem[i] * .9 && frente < 1.5) {
              detiene(Math.max(frente, .2));
              if (pasos.length) this.sueltaCruce(i, C.odo[i] + a - .5);
              alto = true;
            }
          }
          if (G.brazo) cebra(G.brazo[g], frente, !alto);
          if (alto) break;
          const pasa = sigue >= 0 ? this.velGiro(g, sigue, m < 0 ? C.c[i] : C.sc[i * PLAN + m], C.sc[i * PLAN + m + 1], t === BUS || t === ARTICULADO) : DERECHO, vg = Math.min(pasa.v, G.grado[nodo] > 2 && pasa.giro < .25 ? G.cl[q] > 1 ? 5.5 : 9.5 : 25);
          if (vg < 25) v0 = Math.min(v0, Math.sqrt(vg * vg + 2 * 1.5 * Math.max(0, a - pasa.antes)));
          if (G.grado[nodo] > 2) {
            if (!pasos.some(p => p.nodo === nodo && p.en > C.odo[i])) {
              if (frente > 1.5 + frena2) break; // todavía no le toca pedir paso
              if (C.tapa[i] < 0) { detiene(Math.max(frente, 0)); break; }
              // la fila en la que va quien juega avanza primero
              const urge = jug && est.andar !== 'pie' && this.vaDetras(jug, i), r = this.pideCruce(i, nodo, a, m, C.esp[i] > 5 || urge);
              if (r < 1) {
                detiene(Math.max(frente, 0));
                if (v < .5 || urge) C.esp[i] += urge ? dt * 4 : dt;
                if (C.esp[i] > 5 && primeroFila) {
                  if (!r) K.pide[nodo] = .5;
                  else if (C.esp[i] > 7) { C.esp[i] = 4; this.planea(i, m + 1); } // la salida sigue llena: prueba otra
                }
                break;
              }
              C.esp[i] = 0;
            }
            for (const p of pasos) if (p.nodo === nodo && p.sale >= 0) for (const j of K.dentro[nodo]) if (j !== i) { // sigue a quien se le mete por delante en el mismo carril de salida
              const h = this.vaPrimero(j, p, i);
              if (h > .02 && h - (LARGO[t] + LARGO[C.t[j]]) / 2 < hueco) { hueco = h - (LARGO[t] + LARGO[C.t[j]]) / 2; vl = C.v[j]; }
            }
          }
          if (sigue < 0) break;
          if (G.brazo) { const o = G.brazo[sigue ^ 1]; if (o) cebra(o, a + o.d - .4 - LARGO[t] / 2, true); }
          m++;
          g = sigue;
          a += G.L[g >> 1];
        }
        // si alguien está en la calzada por donde va a pasar, frena aunque no sea en una cebra
        if (v > .1 && this.enPaso.length) {
          const h = this.genteEnfrente(i, v);
          if (h < 90) detiene(Math.max(h, 0));
        }
        C.para[i] = para;
        let porJug = false, topa = 1e3, tapado = 0; // tapado: lado hacia el que puede abrirse si quien recorre le cierra el paso
        if (jug) { // frena detrás de quien recorre la calle, vaya a pie o en vehículo
          const dx = jug.x - C.px[i], dz = jug.z - C.pz[i];
          if (dx * dx + dz * dz < 1600 && Math.abs(jug.y - C.py[i]) < NIVEL) {
            const hx = Math.sin(C.h[i]), hz = Math.cos(C.h[i]), ad = dx * hx + dz * hz, la = Math.abs(dx * hz - dz * hx);
            const cos = hx * jug.s + hz * jug.c, sen = Math.abs(hx * jug.c - hz * jug.s), largo = jug.l * Math.abs(cos) + jug.a * sen, ancho = jug.l * sen + jug.a * Math.abs(cos);
            const h = ad - (t === ARTICULADO ? 8.7 : LARGO[t] / 2) - largo - 1.1, rodea = C.cede[i] > .3 && dx * dx + dz * dz < 80;
            if (rodea) v0 = Math.min(v0, 2.4); // pasa a su lado despacio
            if (ad > 0 && h > -LARGO[t] && la < ANCHO[t] / 2 + ancho + (rodea && v > .25 ? .18 : .3) && h < hueco) {
              hueco = h;
              porJug = true;
              if (la < ANCHO[t] / 2 + ancho + .06) topa = h + .8; // lo tiene enfrente; si va a pasar a su lado, frena pero sin clavarse
              vl = Math.max(0, jug.v * cos);
              if (h < 6) tapado = dx * hz - dz * hx > 0 ? 1 : -1;
            }
          }
        }
        let tapa = -1, duro = hueco; // duro: metros de los que no puede pasar, porque ahí sí hay algo
        const cercano = (C.px[i] - ojo.x) ** 2 + (C.pz[i] - ojo.z) ** 2 < VISTA * VISTA;
        if (cercano) {
          const h = this.caminoLibre(i, Math.min(Math.max(hueco, 2), 3 + v * .9 + v * v / 5));
          duro = Math.min(h, para, topa);
          if (h < hueco) {
            hueco = h; vl = LIBRE.v;
            if (LIBRE.i === -2) porJug = true;
            else if (h < .4 && v < .1 && C.quieto[i] > 4 && LIBRE.atras) this.trabados.add(LIBRE.i); // quedaron trabados de lado: retrocede el de atrás
          }
          tapa = h < 2.6 ? LIBRE.i : -1;
        }
        // Tiene apartado un cruce pero está detenido. Si otro le tapa el paso, ese otro puede entrar sin esperarlo; y si
        // no ha pasado su línea, suelta el cruce. Sin esto se quedan esperándose el uno al otro
        this.traba[i] = -1;
        if (C.tapa[i] < 0) C.tapa[i] = Math.min(0, C.tapa[i] + dt);
        else if (v < .1 && pasos.length) {
          const afuera = C.odo[i] + LARGO[t] / 2 + G.pare[fin0];
          C.tapa[i] += dt;
          if (C.tapa[i] > 1) this.traba[i] = tapa;
          if (C.tapa[i] > 3 && pasos[pasos.length - 1].en > afuera) { this.sueltaCruce(i, afuera); C.tapa[i] = -1.5; }
        } else C.tapa[i] = 0;
        // se corre hacia un lado: porque quien juega necesita pasar, o porque lleva un rato detenido detrás de él y lo rodea
        if (C.pt[i] > 0) this.recoge(i, dt, detiene); // recoge a alguien: se detiene un momento contra el andén
        if (cercano && (C.mira[i] -= dt) < 0) {
          C.mira[i] = .35 + C.sem[i] * .3;
          this.buscaCampo(i, porJug ? hueco : enFila, porJug ? Math.abs(jug.v) : vLider, v0, resta, lider, para);
        }
        const arrima = this.ceden.get(i);
        if (tapado && v < .4) C.cede[i] += dt; else if (!tapado) C.cede[i] = Math.max(0, C.cede[i] - dt * .5);
        let lado = 0;
        if (arrima !== undefined) lado = arrima - C.j[i];
        else if (tapado && C.cede[i] > 2.5 && t !== ARTICULADO && t !== BUS) lado = clamp(C.j[i] + tapado, C.j0[i] - 2.8, C.j0[i] + 2.8) - C.j[i];
        else if (!tapado && C.cede[i] <= 0 && !this.apuro) lado = (C.pt[i] > 0 ? this.orillaDe(i) : C.fil[i] || C.j0[i]) - C.j[i];
        if (this.choques?.vuelve[i]) v0 = this.regresa(i, v, v0, dt); // lo golpearon: vuelve a su carril
        else if (arrima === undefined && !tapado) { // cambia de carril, se cuela o vuelve a su línea: arranca y termina suave, y solo si va andando
          const tope = C.fil[i] ? .1 + v * .26 : Math.min(1.25, v * .24), quiere = clamp(lado * 1.1, -tope, tope);
          C.vj[i] = clamp(C.vj[i] + clamp(quiere - C.vj[i], -1.6 * dt, 1.6 * dt), -.12 - v * .4, .12 + v * .4);
          if (Math.abs(lado) < .01 && Math.abs(C.vj[i]) < .03) C.vj[i] = 0;
          const paso = C.vj[i] * dt, h = (clamp(-C.vj[i] / Math.max(v, 1.1), -.4, .4) - C.gi[i]) * Math.min(1, dt * 7);
          if (paso || Math.abs(h) > 1e-5) {
            if (this.cabeAlLado(i, paso, h)) { C.j[i] += paso; C.gi[i] += h; }
            else if (this.cabeAlLado(i, paso, 0)) C.j[i] += paso;
            else C.vj[i] = 0;
          }
        } else if (Math.abs(lado) > .01) {
          const m = dt * ((arrima !== undefined ? .9 : .35) + Math.min(.35, v * .4)), paso = clamp(lado, -m, m);
          const gira = clamp(-paso / dt / Math.max(v, 4), -.22, .22);
          const h = (gira - C.gi[i]) * Math.min(1, dt * 5);
          if (this.cabeAlLado(i, paso, h)) { C.j[i] += paso; C.gi[i] += h; }
          else if (this.cabeAlLado(i, paso, 0)) C.j[i] += paso;
        } else if (C.gi[i] && this.cabeAlLado(i, 0, -C.gi[i] * Math.min(1, dt * 4))) C.gi[i] = Math.abs(C.gi[i]) < .002 ? 0 : C.gi[i] * (1 - Math.min(1, dt * 4));
        if (C.fil[i]) v0 = Math.min(v0, 2 + C.sem[i]); // entre filas, despacio
        const genio = C.sem[i] * 7.3 % 1, espacio = arrima !== undefined || jug && this.apuro && this.vaDelante(jug, i) ? .8 : C.fil[i] ? .5 : (t === MOTO ? 1.2 : 1.6) + genio * .7; // se arrima también al de adelante
        // modelo de seguimiento (IDM simplificado). Cada quien con su genio: unos guardan más distancia y salen más despacio
        const ac = t === BUS || t === ARTICULADO ? 1.2 : t === MOTO ? 2.1 + genio * .7 : 2 - genio * .7, z = espacio + v * (.95 + genio * .45) + Math.max(0, v * (v - vl) / 4.4);
        const rv = v * v / (v0 * v0), rz = z / Math.max(.3, hueco);
        let a = clamp(Math.max(-2.4, ac * (1 - rv * rv)) - (hueco < 999 ? ac * rz * rz : 0), -7, ac);
        if (v < .12 && hueco < 999) { // ve arrancar al de adelante y tarda en reaccionar
          C.duda[i] = a > .1 ? C.duda[i] + dt : 0;
          if (C.duda[i] < .2 + (C.sem[i] * 3.7 % 1) * .6) a = Math.min(a, -.8);
        } else C.duda[i] = 0;
        // pisa y suelta los pedales de a poco, salvo que ya no alcance a frenar por las buenas
        const apurado = hueco < 1 + v * v / 7;
        C.a[i] += clamp(a - C.a[i], (apurado ? -70 : -6.5) * dt, (v < .5 ? 2.6 : 4) * dt);
        const frena = Math.sqrt(28 * Math.max(0, duro - .3));
        let nv = v < .06 && a <= 0 ? 0 : clamp(v + C.a[i] * dt, 0, 22); // sin esto se arrima de a milímetros hasta montarse en el de adelante
        if (nv > frena) { nv = duro < .06 ? 0 : Math.max(frena, nv - 45 * dt); C.a[i] = Math.min(C.a[i], Math.max(-7, (nv - v) / Math.max(dt, .005))); }
        if (!nv && v < .4) C.a[i] = 0;
        C.v[i] = nv;
        if (porJug) this.pitaA(i, dt, v, apurado, ojo); else C.pito[i] = 0;
        if (this.recula.has(i) && v < .4 && C.s[i] > 1.5 && this.cabeAtras(i, .5)) {
          C.v[i] = 0;
          C.s[i] -= .9 * dt;
          C.odo[i] -= .9 * dt;
        }
        C.quieto[i] = Math.max(0, C.quieto[i] + (C.v[i] < .5 && !porJug ? dt : -dt * .7)); // demora acumulada en la fila
        C.fr[i] += ((C.a[i] < -.6 || C.v[i] < .25 ? 1 : 0) - C.fr[i]) * Math.min(1, dt * 12);
        const pasa = C.v[i] * dt * C.rz[i];
        C.s[i] += pasa;
        C.odo[i] += pasa;
        C.ds[i] += pasa;
        C.rod[i] += C.v[i] * dt;
        while (pasos.length && C.odo[i] > pasos[0].fin) { // ya salió: deja libre el cruce
          const l = K.dentro[pasos.shift().nodo], q = l.indexOf(i);
          if (q >= 0) l.splice(q, 1);
        }
        if (C.s[i] >= L) {
          if (ne < 0) { // calle sin salida: vuelve si es de doble sentido
            this.sueltaCruce(i);
            if (G.uni[e] || t === ARTICULADO || t === BUS) { C.e[i] = -1; C.px[i] = 1e9; dt = cuadro; continue; }
            C.pe[i] = -1;
            C.s[i] = 0;
            C.d[i] = -C.d[i];
            this.planea(i);
          } else {
            C.pe[i] = e; C.pd[i] = C.d[i]; C.pc[i] = C.c[i];
            C.pt[i] = C.fil[i] = 0;
            C.s[i] -= L;
            C.e[i] = ne; C.d[i] = C.nd[i]; C.c[i] = C.nc[i];
            C.vm[i] = [15, 11.5, 8, 10][G.cl[ne]] * (.82 + C.sem[i] * .34);
            const q = i * PLAN;
            C.sg.copyWithin(q, q + 1, q + PLAN);
            C.sc.copyWithin(q, q + 1, q + PLAN);
            C.sg[q + PLAN - 1] = -1;
            this.planea(i, PLAN);
          }
        }
        dt = cuadro;
      }
      this.pintaCarros(dt, cam);
    }

    // ---- golpes: cuando quien juega toca un vehículo, este se corre y gira hasta que la fricción lo para, espera un momento
    // y vuelve solo a su carril, avanzando. Se guarda aparte: vl a lo largo, vj hacia la derecha, vg giro; t lo que falta para arrancar
    cuerpoTrafico(i, x, z) {
      const C = this.car, N = this.nCarro, K = this.choques || (this.choques = { t: new Float32Array(N), vl: new Float32Array(N), vj: new Float32Array(N), vg: new Float32Array(N), vuelve: new Uint8Array(N) }), t = C.t[i], s = Math.sin(C.h[i]), c = Math.cos(C.h[i]), v = C.v[i] + K.vl[i];
      return Object.assign(CUERPO, { masa: MASA[t], giro2: (LARGO[t] * LARGO[t] + ANCHO[t] * ANCHO[t]) / 12, vx: v * s - K.vj[i] * c, vz: v * c + K.vj[i] * s, vg: K.vg[i], px: x - C.px[i], pz: z - C.pz[i] });
    }
    // Impulso (X, Z) en el último punto consultado con cuerpoTrafico
    golpeaTrafico(i, X, Z) {
      const C = this.car, K = this.choques, O = CUERPO, t = C.t[i], s = Math.sin(C.h[i]), c = Math.cos(C.h[i]), ligero = t === MOTO, k = Math.min(1, (ligero ? 1.6 : 9) / (Math.hypot(X, Z) / O.masa || 1)) / O.masa;
      if (t === ARTICULADO) return;
      const fuerza = Math.hypot(X, Z) * k;
      K.vl[i] += (X * s + Z * c) * k + C.v[i];
      K.vj[i] += (Z * s - X * c) * k;
      K.vg[i] = clamp(K.vg[i] + (O.pz * X - O.px * Z) * k / O.giro2, ligero ? -.4 : -2.6, ligero ? .4 : 2.6);
      C.v[i] = 0;
      K.t[i] = Math.max(K.t[i], .5 + Math.min(2.4, fuerza * .9) + C.sem[i] * .5);
      K.vuelve[i] = 1;
    }
    // Se desliza con las llantas trabadas. Devuelve verdadero mientras siga detenido por el golpe
    resbala(i, dt) {
      const C = this.car, K = this.choques, L = this.red.L[C.e[i]], v = Math.hypot(K.vl[i], K.vj[i]);
      C.fr[i] += (1 - C.fr[i]) * Math.min(1, dt * 12);
      C.para[i] = 0;
      if (v < .05 && Math.abs(K.vg[i]) < .04) { K.vl[i] = K.vj[i] = K.vg[i] = 0; K.t[i] -= dt; return K.t[i] > 0; }
      if (this.genteJunto(i, .5 + v * .12)) K.vl[i] = K.vj[i] = K.vg[i] = 0; // nunca alcanza a nadie
      const ds = clamp(K.vl[i] * dt, -Math.max(0, C.s[i] - .2), Math.max(0, L - .3 - C.s[i])), dj = K.vj[i] * dt, dg = K.vg[i] * dt;
      if (!this.cabeAtras(i, -ds)) K.vl[i] = 0;
      else { C.s[i] += ds; C.odo[i] += ds; }
      if (this.cabeAlLado(i, dj, dg)) { C.j[i] += dj; C.gi[i] = clamp(C.gi[i] + dg, -1, 1); }
      else { K.vj[i] = 0; K.vg[i] *= -.2; }
      const f = v > 0 ? Math.max(0, 1 - 6.5 * dt / v) : 0;
      K.vl[i] *= f;
      K.vj[i] *= f;
      K.vg[i] -= clamp(K.vg[i], -5 * dt, 5 * dt);
      return true;
    }
    genteJunto(i, m) {
      const C = this.car, G = this.gen, s = Math.sin(C.h[i]), c = Math.cos(C.h[i]), l = LARGO[C.t[i]] / 2 + m, a = ANCHO[C.t[i]] / 2 + m;
      for (let k = 0; k < this.nGente; k++) {
        const x = G.x[k] - C.px[i], z = G.z[k] - C.pz[i];
        if (x < 9 && x > -9 && z < 9 && z > -9 && G.e[k] >= 0 && Math.abs(x * s + z * c) < l && Math.abs(x * c - z * s) < a) return true;
      }
      return false;
    }
    // De vuelta a su carril: gira hacia él y solo se corre lo que avanza, como quien maneja. Devuelve la velocidad que se permite
    regresa(i, v, v0, dt) {
      const C = this.car, K = this.choques, falta = C.j[i] - C.j0[i], quiere = clamp(falta * .32, -.42, .42), paso = Math.max(v, .5) / 3.6 * dt, dg = clamp(quiere - C.gi[i], -paso, paso), dj = -v * Math.sin(C.gi[i]) * dt;
      if (this.cabeAlLado(i, dj, dg)) { C.j[i] += dj; C.gi[i] += dg; }
      else if (this.cabeAlLado(i, 0, dg)) C.gi[i] += dg;
      if (Math.abs(falta) < .1 && Math.abs(C.gi[i]) < .04) K.vuelve[i] = 0;
      return Math.min(v0, 2.4 + 6 * Math.max(0, .5 - Math.abs(C.gi[i])));
    }
    // Quien va en moto delante del jugador, en su camino: { d: metros libres, v: a qué velocidad se aleja } o null
    motoDelante(j, alcance) {
      const C = this.car, g = j.g * Math.PI / 180, s = Math.sin(g), c = Math.cos(g), [a, l] = j.medio;
      let hay = null;
      if (!C || !this.capas.trafico[0].visible) return null;
      for (let i = 0; i < this.nCarro; i++) if (C.t[i] === MOTO && C.e[i] >= 0 && C.h[i] < 90 && Math.abs(C.py[i] - j.y) < NIVEL) {
        const x = C.px[i] - j.x, z = C.pz[i] - j.z, d = x * s + z * c - l - 1;
        if (d < -1 || d > alcance || Math.abs(x * c - z * s) > a + .5 || hay && hay.d < d) continue;
        hay = MOTOAL;
        hay.d = d;
        hay.v = C.v[i] * (Math.sin(C.h[i]) * s + Math.cos(C.h[i]) * c);
      }
      return hay;
    }

    // Cuerpos de los vehículos cercanos a quien mira, tal como quedaron pintados; el articulado son dos. i = -2: quien juega
    juntaBultos(ojo, jug) {
      const C = this.car, b = this.bultos;
      b.n = 0;
      const pon = (i, x, y, z, s, c, l, a, v) => {
        const k = b.n;
        if (k >= b.i.length) return;
        b.n++;
        b.i[k] = i; b.x[k] = x; b.y[k] = y; b.z[k] = z; b.s[k] = s; b.c[k] = c; b.l[k] = l; b.a[k] = a; b.v[k] = v;
      };
      if (jug) pon(-2, jug.x, jug.y, jug.z, jug.s, jug.c, jug.l, jug.a, jug.v);
      for (let i = 0; i < this.nCarro; i++) {
        if (C.e[i] < 0 || C.h[i] > 90 || (C.px[i] - ojo.x) ** 2 + (C.pz[i] - ojo.z) ** 2 > (VISTA + 30) ** 2) continue;
        const t = C.t[i], s = Math.sin(C.h[i]), c = Math.cos(C.h[i]), x = C.px[i], y = C.py[i], z = C.pz[i];
        if (t !== ARTICULADO) { pon(i, x, y, z, s, c, LARGO[t] / 2, ANCHO[t] / 2, C.v[i]); continue; }
        pon(i, x + s * 3.8, y, z + c * 3.8, s, c, 4.9, 1.27, C.v[i]);
        this.poseRemolque(i, x, z, s, c, PB);
        pon(i, PB.x, y, PB.z, PB.tx, PB.tz, 3.7, 1.27, C.v[i]);
      }
    }
    // Metros que el vehículo i puede avanzar por su recorrido, hasta tope, sin tocar el cuerpo de otro. En LIBRE deja quién estorba y a qué velocidad se aleja
    caminoLibre(i, tope) {
      const C = this.car, b = this.bultos, t = C.t[i], art = t === ARTICULADO, l = art ? 4.9 : LARGO[t] / 2, a = ANCHO[t] / 2 + .06, sale = art ? 3.8 : 0, S = Math.sin(C.h[i]), Q = Math.cos(C.h[i]), x = C.px[i] + S * sale, z = C.pz[i] + Q * sale, y = C.py[i], e = C.e[i], d = C.d[i], c = C.c[i], recto = Math.abs(C.j[i] - C.j0[i]) < .3, largo = this.red.L[e], medio = C.s[i] > 8 && C.s[i] + tope < largo - 6;
      let n = 0;
      for (let k = 0; k < b.n; k++) {
        const j = b.i[k], dx = b.x[k] - x, dz = b.z[k] - z, R = tope + l + b.l[k] + b.a[k], dy = y - b.y[k];
        if (j === i || dx * dx + dz * dz > R * R || Math.abs(dy) > ALTO[dy < 0 ? t : j < 0 ? BUS : C.t[j]]) continue;
        const cos = b.s[k] * S + b.c[k] * Q, cola = j >= 0 && C.t[j] === ARTICULADO && b.l[k] < 4; // el remolque va por donde lo lleven: no puede ceder
        if (dx * S + dz * Q < (cos > .5 && b.v[k] > .3 && !cola ? 0 : -b.l[k] - (cos > .5 ? l * .8 : 0))) continue; // cede el que va atrás, pero al que está quieto al lado no se le echa encima la cola
        // en su misma calle cada uno va por su carril, y al de adelante ya lo sigue; en las puntas no basta: ahí ya van girando
        if (j >= 0 && C.e[j] === e && C.d[j] === d && recto && cos > .95 && Math.abs(C.j[j] - C.j0[j]) < .3 && C.s[j] > 8 && C.s[j] < largo - 8 && (C.c[j] === c || medio)) continue;
        CERCA[n++] = k;
      }
      if (!n) return 1e3;
      for (let p = 0; p <= tope + .8; p += .8) {
        this.poseEn(i, p, PC);
        const px = PC.x + PC.tx * sale, pz = PC.z + PC.tz * sale;
        for (let q = 0; q < n; q++) {
          const k = CERCA[q];
          const h = montan(px, pz, PC.tx, PC.tz, l, a, b.x[k], b.z[k], b.s[k], b.c[k], b.l[k], b.a[k]);
          if (!h) continue;
          if (!p) { // ya se tocan: si al avanzar se separan, no lo detiene
            this.poseEn(i, 1, PC);
            const sigue = montan(PC.x + PC.tx * sale, PC.z + PC.tz * sale, PC.tx, PC.tz, l, a, b.x[k], b.z[k], b.s[k], b.c[k], b.l[k], b.a[k]);
            this.poseEn(i, 0, PC);
            if (sigue <= h) { CERCA[q--] = CERCA[--n]; continue; }
          }
          LIBRE.i = b.i[k];
          LIBRE.atras = (b.x[k] - x) * S + (b.z[k] - z) * Q < 0;
          LIBRE.v = Math.max(0, b.v[k] * (b.s[k] * PC.tx + b.c[k] * PC.tz));
          let desde = Math.max(0, p - .8), paso = .4; // afina la medida, para que la frenada no vaya a saltos
          for (let r = 0; r < 3 && p; r++, paso /= 2) {
            this.poseEn(i, desde + paso, PC);
            if (!montan(PC.x + PC.tx * sale, PC.z + PC.tz * sale, PC.tx, PC.tz, l, a, b.x[k], b.z[k], b.s[k], b.c[k], b.l[k], b.a[k])) desde += paso;
          }
          return desde;
        }
      }
      return 1e3;
    }
    poseCarro(i, r) { return this.poseEn(i, 0, r); }
    // Pose que tendrá el vehículo i cuando haya avanzado a metros por su recorrido
    poseEn(i, a, r) {
      const C = this.car, G = this.red;
      let e = C.e[i], d = C.d[i], c = C.c[i], s = C.s[i] + a, pe = C.pe[i], pd = C.pd[i], pc = C.pc[i], k = i * PLAN;
      const fin = k + PLAN, j = C.j[i];
      while (s >= G.L[e] && k < fin && C.sg[k] >= 0) {
        s -= G.L[e];
        pe = e; pd = d; pc = c;
        e = C.sg[k] >> 1;
        d = C.sg[k] & 1 ? 1 : -1;
        c = C.sc[k++];
      }
      const la = this.lateral(e, c, j), g = k < fin ? C.sg[k] : -1;
      if (s > G.L[e] * .6 && g >= 0 && this.empalme(e, d, la, g >> 1, g & 1 ? 1 : -1, this.lateral(g >> 1, C.sc[k], j), s - G.L[e], r)) return r;
      if (s < G.L[e] * .4 && pe >= 0 && this.empalme(pe, pd, this.lateral(pe, pc, j), e, d, la, s, r)) return r;
      return this.punto(e, d, s, la, r);
    }
    // Metros libres hasta la primera persona que va por la calzada delante del vehículo i, o 99
    genteEnfrente(i, v) {
      const C = this.car, Q = this.gen, t = C.t[i], tope = v * v / 5 + 3 + v * .4, medio = LARGO[t] / 2;
      let l = null;
      for (const j of this.enPaso) {
        const x = Q.x[j] - C.px[i], z = Q.z[j] - C.pz[i], R = tope + medio + 2;
        if (x * x + z * z < R * R && Math.abs(Q.y[j] - C.py[i]) < NIVEL) (l ||= []).push(j);
      }
      if (!l) return 99;
      for (let a = medio + .2; a < medio + tope; a += .8) {
        this.poseEn(i, a, PC);
        for (const j of l) {
          const x = Q.x[j] - PC.x, z = Q.z[j] - PC.z, ad = x * PC.tx + z * PC.tz, la = x * PC.tz - z * PC.tx, va = (Q.hx[j] * PC.tz - Q.hz[j] * PC.tx) * Math.sign(-la || 1); // va > 0: camina hacia el recorrido
          if (Math.abs(ad) < .6 && Math.abs(la) < ANCHO[t] / 2 + .35 + (va > .3 ? Math.min(1.2, .25 * (a - medio)) : 0)) return a - medio - 1;
        }
      }
      return 99;
    }

    pintaCarros(dt, cam) {
      const C = this.car, c = cam.position, m = cam.matrixWorld.elements, fx = -m[8], fy = -m[9], fz = -m[10], baja = est.cal === 'baja', cerca = baja ? 30 : 120, noche = this.U.uNoche.value > .05, dy = this.alzaCalzada(), abre = Math.cos(Math.min(1.5, Math.atan(Math.tan(cam.fov * Math.PI / 360) * Math.hypot(1, cam.aspect)) + .05));
      this.pintaParqueados(cam, baja, dy, abre);
      const turno = this.turnoPose = (this.turnoPose || 0) + 1 & 1;
      for (let i = 0; i < this.nCarro; i++) {
        if (C.e[i] < 0) continue;
        if ((i & 1) === turno && C.h[i] < 90) { // lejos y por fuera de la vista: su sitio se calcula cuadro por medio
          const x = C.px[i] - c.x, y = C.py[i] - c.y, z = C.pz[i] - c.z, d = Math.sqrt(x * x + y * y + z * z);
          if (d > 90 && x * fx + y * fy + z * fz < d * abre - 12) continue;
        }
        const r = PO, t = C.t[i];
        if (C.h[i] < 90 && C.qe[i] === C.e[i] && C.qs[i] === C.s[i] && C.qj[i] === C.j[i] && !(this.choques?.t[i] > 0)) { // no se ha movido desde el cuadro anterior
          r.x = C.px[i];
          r.y = C.py[i];
          r.z = C.pz[i];
          r.p = C.qp[i];
          r.tx = Math.sin(C.h[i]);
          r.tz = Math.cos(C.h[i]);
        } else {
          this.poseCarro(i, r);
          C.qe[i] = C.e[i];
          C.qs[i] = C.s[i];
          C.qj[i] = C.j[i];
          C.qp[i] = r.p;
        }
        const av = Math.hypot(r.x - C.px[i], r.z - C.pz[i]);
        if (av > .004 || C.v[i] < .3) C.rz[i] = av > .004 && av < 2 && C.v[i] > .3 ? clamp(C.ds[i] / av, .5, 2.6) : 1; // en las curvas de los cruces el recorrido anotado es más largo que el real
        C.ds[i] = 0;
        C.px[i] = r.x;
        C.py[i] = r.y;
        C.pz[i] = r.z;
        let h = Math.atan2(r.tx, r.tz) + C.gi[i], dh = 0;
        if (C.h[i] < 90 && !(this.choques?.t[i] > 0)) { // la trompa alcanza el rumbo a medida que avanza, como quien lleva las ruedas de atrás a la rastra: quieto no gira
          dh = Math.atan2(Math.sin(h - C.h[i]), Math.cos(h - C.h[i])) * (1 - Math.exp(-av / COLEO[t]));
          h = C.h[i] + dh;
        }
        C.h[i] = h;
        const x = r.x - c.x, y = r.y - c.y, z = r.z - c.z, d = Math.sqrt(x * x + y * y + z * z);
        C.ve[i] = d < (est.bici ? 170 : 600) && (d < 24 || x * fx + y * fy + z * fz >= d * abre) ? 1 : 0;
        if (d > 24 && x * fx + y * fy + z * fz < d * abre) continue;
        const k = C.col, j = i * 3, tx = Math.sin(h), tz = Math.cos(h), Y = r.y + dy, fino = d < cerca * (t === MOTO ? .75 : 1);
        if (fino) this.cuerpoCarro(i, dt, dh);
        const montada = t === MOTO && fino && this.gentio?.monta(C.sem[i], r.x, Y, r.z, tx, tz, r.p, d, C.v[i], C.bal[i]), f = fino ? this.flotaCerca[montada ? MOTOSOLA : t] : this.flotaLejos[t];
        if (t !== MOTO && d < 45) this.gentio?.maneja(C.sem[i], t, r.x, Y, r.z, tx, tz, r.p, d, C.cab[i], C.bal[i]);
        const esc = fino ? 1 : t === TAXI || t === COMPACTO ? 1 : t === SEDAN ? 1.2 : t === CAMIONETA ? .95 : t === PLATON ? 1.08 : 1;
        if (t === ARTICULADO) { this.pintaArticulado(i, f, fino, r, Y, tx, tz, d); continue; }
        f.pon(r.x, Y, r.z, tx, tz, r.p, 1, fino ? 1 : t === CAMIONETA || t === PLATON ? .9 : 1, esc, k[j], k[j + 1], k[j + 2], C.fr[i], C.sem[i] * 7.7, C.sem[i], this.guino(i));
        if (fino) f.marcha(C.giro[i] || .001, C.dir[i], C.cab[i], C.bal[i]);
        if (t === MOTO && fino && !montada) { // chaqueta del motociclista
          const e = f.es.array, q = (f.n - 1) * 4;
          e[q + 1] = C.sem[i] * 13.1;
        }
        if (d < 26 && C.v[i] > 8.4) this.gentio?.atiende?.(r.x, r.z);
        if (d < 520) this.manchas.pon(r.x, Y + .025, r.z, tx, tz, r.p, 1, 1, 1, ANCHO[t] / 2, LARGO[t] / 2, ALTO[t], 0, 0, 0, 0);
        if (noche && d < 420) this.haces.pon(r.x + tx * (LARGO[t] / 2 + 6.2), Y + .09 + r.p * (LARGO[t] / 2 + 6.2), r.z + tz * (LARGO[t] / 2 + 6.2), tx, tz, r.p, t === MOTO ? 2.6 : 5, 1, 13, 1, 1, 1, 0, 0, 0, 0);
      }
    }
    // El cuerpo del vehículo: se clava de trompa al frenar, se sienta al arrancar y se recuesta hacia afuera en las curvas, sobre resortes;
    // las motos se inclinan hacia adentro. dh: lo que giró en este cuadro
    cuerpoCarro(i, dt, dh) {
      const C = this.car, t = C.t[i], v = C.v[i], w = dt > 0 ? dh / dt : 0, R = RADIO[t], k = Math.min(1, dt * 9);
      if (v > .4) C.dir[i] += (clamp(-Math.atan(BATALLA[t] * w / v), -.5, .5) - C.dir[i]) * k; // quieto, las ruedas quedan como iban
      C.giro[i] = C.rod[i] / R % 6.283185 + 8 * Math.round(clamp((v / R - 9) / 16, 0, 1) * 7);
      const pasos = dt > .024 ? 2 : 1, q = dt / pasos, moto = t === MOTO, A = clamp(-C.a[i] * (moto ? .004 : .0085), -.05, .05), L = moto ? 0 : clamp(v * w * (t === BUS || t === ARTICULADO ? .014 : .010), -.055, .055);
      for (let n = 0; n < pasos; n++) {
        C.vc[i] += ((A - C.cab[i]) * 78 - C.vc[i] * 6.2) * q;
        C.cab[i] += C.vc[i] * q;
        if (moto) continue;
        C.vb[i] += ((L - C.bal[i]) * 60 - C.vb[i] * 6.5) * q;
        C.bal[i] += C.vb[i] * q;
      }
      if (moto) C.bal[i] += (clamp(-Math.atan(v * w / 9.8) * 1.15, -.55, .55) - C.bal[i]) * Math.min(1, dt * 6);
    }
    // Direccional encendida: 1 derecha, -1 izquierda, 0 ninguna. Se prende al acercarse al cruce y se apaga al salir de él
    guino(i) {
      const C = this.car, G = this.red, e = C.e[i], s = C.s[i], corre = C.j0[i] - C.j[i];
      if (C.pt[i] > 0) return 2; // detenido a recoger: parpadean las dos
      if (Math.abs(corre) > .8 && C.t[i] !== MOTO && C.v[i] > 1) return corre > 0 ? 1 : -1;
      if (C.ne[i] >= 0 && G.L[e] - s < 34) return this.dobla(e, C.d[i], C.ne[i], C.nd[i]);
      return C.pe[i] >= 0 && s < 7 ? this.dobla(C.pe[i], C.pd[i], e, C.d[i]) : 0;
    }
    // Hacia dónde dobla quien pasa del tramo a al b: 1 derecha, -1 izquierda, 0 sigue derecho
    dobla(a, da, b, db) {
      const G = this.red, p = G.ini[a] + (da > 0 ? G.n[a] - 1 : 0), q = G.ini[b] + (db > 0 ? 0 : G.n[b] - 1), k = (G.tx[p] * G.tz[q] - G.tz[p] * G.tx[q]) * da * db;
      return k > .45 ? 1 : k < -.45 ? -1 : 0;
    }
    // Carros y motos parqueados (mobiliario.js decide dónde): usan las mismas formas del tráfico
    pintaParqueados(cam, baja, dy, abre) {
      const c = cam.position, m = cam.matrixWorld.elements, R = baja ? 70 : 260;
      if (!this.parqueadosCerca || c.y - this.suelo(c.x, c.z) > 260) return;
      this.parqueadosCerca(c.x, c.z, R, q => {
        const x = q[0] - c.x, y = q[1] - c.y, z = q[2] - c.z, d = Math.sqrt(x * x + y * y + z * z), t = q[6];
        if (d > R || d > 12 && -x * m[8] - y * m[9] - z * m[10] < d * abre || t === MOTOSOLA && d > 120) return;
        const fino = t === MOTOSOLA || d < (baja ? 18 : 80), f = fino ? this.flotaCerca[t] : this.flotaLejos[t], p = t === TAXI ? [.72, .44, .012] : PINTURAS[q[7] * PINTURAS.length | 0];
        const esc = fino || t === TAXI || t === COMPACTO ? 1 : t === SEDAN ? 1.2 : t === CAMIONETA ? .95 : t === PLATON ? 1.08 : 1;
        f.pon(q[0], q[1] + dy, q[2], q[3], q[4], q[5], 1, fino ? 1 : t === CAMIONETA || t === PLATON ? .9 : 1, esc, p[0], p[1], p[2], 0, 0, q[7], 0);
        if (fino && t !== MOTOSOLA && d < 45) this.gentio?.interior(q[7], t, q[0], q[1] + dy, q[2], q[3], q[4], q[5], d);
        if (d < 200) this.manchas.pon(q[0], q[1] + dy + .025, q[2], q[3], q[4], q[5], 1, 1, 1, ANCHO[t] / 2, LARGO[t] / 2, ALTO[t], 0, 0, 0, 0);
      });
    }
    // Centro y rumbo del remolque de un articulado que va en (x, z)
    poseRemolque(i, x, z, tx, tz, r) {
      const C = this.car, G = this.red, jx = x - tx * 1.9, jz = z - tz * 1.9, s = C.s[i] - 6.6, e = C.pe[i], la = e >= 0 ? this.lateral(e, C.pc[i], C.j[i]) : 0;
      // se apoya en la misma curva por la que pasó la cabina: si siguiera la calle recta hasta la esquina, daría un coletazo
      if (s >= 0) this.poseEn(i, -6.6, r);
      else if (e >= 0) { if (!this.empalme(e, C.pd[i], la, C.e[i], C.d[i], this.lateral(C.e[i], C.c[i], C.j[i]), s, r)) this.punto(e, C.pd[i], Math.max(0, G.L[e] + s), la, r); }
      else { r.x = x - tx * 6.6; r.z = z - tz * 6.6; }
      const ax = jx - r.x, az = jz - r.z, l = Math.hypot(ax, az) || 1;
      r.tx = ax / l;
      r.tz = az / l;
      r.x = jx - r.tx * 3.9;
      r.z = jz - r.tz * 3.9;
      return r;
    }
    pintaArticulado(i, f, fino, r, Y, tx, tz, d) {
      const C = this.car, k = C.col, j = i * 3, x = r.x, z = r.z, p = r.p;
      f.pon(x + tx * 3.8, Y + p * 3.8, z + tz * 3.8, tx, tz, p, 1, 1, 1, k[j], k[j + 1], k[j + 2], C.fr[i], 0, C.sem[i], this.guino(i));
      if (fino) f.marcha(C.giro[i], C.dir[i], 0, C.bal[i]);
      this.manchas.pon(x + tx * 3.8, Y + p * 3.8 + .025, z + tz * 3.8, tx, tz, p, 1, 1, 1, 1.27, 4.9, 3.2, 0, 0, 0, 0);
      // el remolque sigue la vía por detrás de la articulación
      const { x: cx, z: cz, tx: ax, tz: az } = this.poseRemolque(i, x, z, tx, tz, PB), jy = Y - p * 1.9;
      if (fino && d < 45) this.gentio?.interior(C.sem[i], REMOLQUE, cx, jy - p * 3.9, cz, ax, az, p, d, true);
      (fino ? this.flotaCerca : this.flotaLejos)[REMOLQUE].pon(cx, jy - p * 3.9, cz, ax, az, p, 1, 1, 1, k[j], k[j + 1], k[j + 2], C.fr[i], 0, C.sem[i], this.guino(i));
      if (fino) this.flotaCerca[REMOLQUE].marcha(C.giro[i], 0, 0, 0);
      this.manchas.pon(cx, jy - p * 3.9 + .025, cz, ax, az, p, 1, 1, 1, 1.27, 3.7, 3.2, 0, 0, 0, 0);
    }

    // ---- peatones
    siembraGente(i, cand, inicial) {
      const Q = this.gen, G = this.red, Z = this.zonaP;
      Q.e[i] = -1;
      if (!cand.E.length) return;
      for (let k = 0; k < 7; k++) {
        const e = this.sortea(cand), l = Math.random() < .5 ? 1 : -1;
        if (!this.andenLibre(e, l)) continue;
        const b = e * 2 + (l > 0 ? 1 : 0), s = G.desde[b] + Math.random() * (G.hasta[b] - G.desde[b]);
        this.punto(e, 1, s, 0, PO);
        if (!inicial && Math.hypot(PO.x - Z.x, PO.z - Z.z) < Z.r * .55) continue;
        const d = Math.random() < .5 ? 1 : -1, c = CAMISAS[Math.random() * CAMISAS.length | 0];
        Q.e[i] = e; Q.d[i] = d; Q.s[i] = d > 0 ? s : G.L[e] - s; Q.l[i] = l * d; Q.v[i] = 1 + Math.random() * .55; Q.j[i] = Q.l[i] * (.2 + Math.random() * .3); Q.f[i] = Math.random() * 6.28; Q.pe[i] = -1; Q.ox[i] = Q.oz[i] = Q.hx[i] = Q.hz[i] = Q.esp[i] = Q.la[i] = Q.lv[i] = Q.ab[i] = Q.am[i] = 0; Q.fr[i] = 1;
        Q.col.set(c, i * 3);
        Q.a[i] = Math.random(); Q.b[i] = Math.random(); Q.c[i] = Math.random(); Q.al[i] = (Q.c[i] > .5 ? .93 : 1) * (.94 + Math.random() * .12);
        Q.vr[i] = Q.v[i];
        Q.pr[i] = 1;
        Q.an[i] = .43;
        Q.vo[i] = 0;
        this.gentio?.nace(i);
        this.salidaGente(i);
        return;
      }
    }
    salidaGente(i) {
      const Q = this.gen, G = this.red, e = Q.e[i], d = Q.d[i], nodo = d > 0 ? G.b[e] : G.a[e], ops = [];
      Q.ne[i] = -1;
      if (this.finAnden(e, d, Q.l[i]) > .1) return; // el andén se acaba antes del cruce
      for (const [q] of G.sal[nodo]) if (q !== e && !G.mega[q]) ops.push([q, G.a[q] === nodo ? 1 : -1]);
      if (!ops.length) return;
      const [q, dq] = ops[Math.random() * ops.length | 0];
      if (this.finAnden(q, -dq, -Q.l[i]) < .1) { Q.ne[i] = q; Q.nd[i] = dq; }
    }
    // ¿Va pegada a otra persona que camina delante en el mismo sentido?
    sigueA(i) {
      const Q = this.gen, S = this.sitioG, x = Q.x[i], z = Q.z[i], hx = Q.hx[i], hz = Q.hz[i], a = Math.floor(x), b = Math.floor(z);
      if (!S.size) return false;
      for (let p = a - 1; p <= a + 1; p++) for (let q = b - 1; q <= b + 1; q++) for (const j of S.get(p * 8192 + q) || []) {
        if (j === i || Q.e[j] < 0 || Q.hx[j] * hx + Q.hz[j] * hz < .3 || Math.abs(Q.y[j] - Q.y[i]) > 2) continue;
        const dx = Q.x[j] - x, dz = Q.z[j] - z, ad = dx * hx + dz * hz;
        if (Math.abs(dx * hz - dz * hx) < .36 && ad < .65 && (ad > .02 || ad > -.02 && j < i)) return true;
      }
      return false;
    }
    // Postes, canecas, bolardos y troncos cerca de la cámara, por casillas de 4 m: [x, z, radio, ...]
    estorbos(c, R) {
      const Z = this.fijos || (this.fijos = { x: 1e9, z: 0, n: -1, m: new Map() }), F = this.faroles || [], S = this.semaforos || [], n = F.length + S.length;
      if (Math.abs(c.x - Z.x) < 14 && Math.abs(c.z - Z.z) < 14 && n === Z.n) return Z.m;
      Object.assign(Z, { x: c.x, z: c.z, n });
      Z.m.clear();
      const D = R + 19, pon = (x, z, y, r) => {
        if (Math.abs(x - c.x) > D || Math.abs(z - c.z) > D) return;
        const k = Math.floor(x / 4) * 8192 + Math.floor(z / 4), l = Z.m.get(k);
        if (l) l.push(x, z, r); else Z.m.set(k, [x, z, r]);
      };
      for (const f of F) pon(f[0], f[2], 0, .13);
      for (const f of S) pon(f[0], f[2], 0, .19);
      for (const f of this.pilas || []) pon(f[0], f[2], 0, .85);
      if (typeof Marcha !== 'undefined') Marcha.entorno?.arboles?.(pon, c.x - D, c.x + D, c.z - D, c.z + D);
      return Z.m;
    }
    // Cerca de la cámara nadie atraviesa a nadie ni al mobiliario: cada quien prevé el encuentro y se corre un poco (Q.la, metros hacia la fachada); si no cabe, frena el de atrás (Q.fr)
    separa(dt, c) {
      const Q = this.gen, R = est.cal === 'baja' ? 28 : 72, l = this.juntos || (this.juntos = []), CERCA = Math.min(R, 45), fijos = this.estorbos(c, CERCA), quietos = typeof controlJuego === 'undefined' ? [] : controlJuego.solidos, X = Q.x, Z = Q.z, HX = Q.hx, HZ = Q.hz, AIRE = .66;
      l.length = 0;
      for (let i = 0; i < this.metaP; i++) {
        if (Q.e[i] < 0 || !(HX[i] || HZ[i])) continue;
        if (Math.abs(X[i] - c.x) < R && Math.abs(Z[i] - c.z) < R && Math.abs(Q.y[i] - c.y) < 40) { l.push(i); Q.em[i] = 0; Q.fm[i] = 1; } else { Q.lv[i] = 0; Q.fr[i] = 1; Q.la[i] -= Q.la[i] * Math.min(1, dt * .3); }
      }
      // de occidente a oriente: así cada quien se compara solo con los que tiene a menos de 5 m
      const O = this.filaP || (this.filaP = new Float64Array(this.nGente));
      for (let k = 0; k < l.length; k++) O[k] = Math.round((X[l[k]] - c.x + R) * 32) * 4096 + l[k];
      O.subarray(0, l.length).sort();
      for (let k = 0; k < l.length; k++) l[k] = O[k] % 4096;
      // en: empuje sobre el eje derecho de cada quien; el que se cruza de frente se corre hacia el lado contrario y los dos quedan separados
      for (let a = 0; a < l.length; a++) {
        const i = l[a], hx = HX[i], hz = HZ[i], vi = Q.esp[i] ? 0 : Q.v[i], x = X[i], z = Z[i];
        let freno = 1;
        for (let b = a + 1; b < l.length; b++) {
          const j = l[b], dx = X[j] - x, dz = Z[j] - z;
          if (dx > 5.04) break;
          if (dx > 5 || dx < -5 || dz > 5 || dz < -5 || Math.abs(Q.y[j] - Q.y[i]) > 1.5) continue;
          const kx = HX[j], kz = HZ[j], vj = Q.esp[j] ? 0 : Q.v[j], wx = kx * vj - hx * vi, wz = kz * vj - hz * vi, w = wx * wx + wz * wz, t = w > .01 ? clamp(-(dx * wx + dz * wz) / w, 0, 2.6) : 0, mx = dx + wx * t, mz = dz + wz * t, m = Math.hypot(mx, mz);
          if (m > AIRE) continue;
          const f = .3 + (1 - m / AIRE) * (1.1 - t * .3), mismo = hx * kx + hz * kz, d = Math.hypot(dx, dz);
          let p = mz * hx - mx * hz, q = mx * kz - mz * kx;
          if (Math.abs(p) < .05 && Math.abs(q) < .05) { p = 1; q = mismo > 0 ? -1 : 1; }
          Q.em[i] -= Math.sign(p) * f;
          Q.em[j] -= Math.sign(q) * f;
          if (d < .74 && mismo > .1) { // van juntos: el de atrás afloja el paso hasta que haya sitio
            const ad = dx * hx + dz * hz;
            if (ad > .08) freno = Math.min(freno, d < .5 ? .12 : .5); else Q.fm[j] = Math.min(Q.fm[j], d < .5 ? .12 : .5);
          } else if (d < .56) { freno = Math.min(freno, .45); Q.fm[j] = Math.min(Q.fm[j], .45); }
        }
        // lo que no se mueve
        const fijo = (sx, sz, r) => {
          const dx = sx - x, dz = sz - z, ad = dx * hx + dz * hz;
          if (ad > 3.6 || ad < -.5) return;
          const p = dz * hx - dx * hz, aire = r + .33;
          if (Math.abs(p) > aire) return;
          Q.em[i] -= (Math.abs(p) < .04 ? -Q.l[i] : Math.sign(p)) * (.5 + 1.6 * (1 - Math.abs(p) / aire));
          if (ad > 0 && ad < r + .3 && Math.abs(p) < r + .2) freno = Math.min(freno, .3);
        };
        if (Math.abs(x - c.x) > CERCA || Math.abs(z - c.z) > CERCA) { Q.fm[i] = Math.min(Q.fm[i], freno); continue; }
        const a0 = Math.floor(x / 4), b0 = Math.floor(z / 4);
        for (let u = a0 - 1; u <= a0 + 1; u++) for (let v = b0 - 1; v <= b0 + 1; v++) { const s = fijos.get(u * 8192 + v); if (s) for (let k = 0; k < s.length; k += 3) fijo(s[k], s[k + 1], s[k + 2]); }
        for (const s of quietos) fijo(s.x, s.z, s.r);
        Q.fm[i] = Math.min(Q.fm[i], freno);
      }
      for (const i of l) {
        Q.fr[i] += (Q.fm[i] - Q.fr[i]) * Math.min(1, dt * 8);
        const E = Q.em[i] * Q.l[i], la = Q.la[i], meta = E ? clamp(E, -1, 1) * .42 + clamp(E, -1.6, 1.6) * .06 : Math.abs(la) > .02 ? clamp(-la * .7, -.2, .2) : 0;
        Q.lv[i] += (meta - Q.lv[i]) * Math.min(1, dt * 6);
        let n = la + Q.lv[i] * dt;
        if (n > .8 || n < -.62) { n = clamp(n, -.62, .8); Q.lv[i] = 0; } // ni contra la fachada ni a la calzada
        else if (n > la && n > .12) { const k = Q.l[i] * Q.an[i]; if (this.edificioEn(X[i] - HZ[i] * k, Z[i] + HX[i] * k) >= 0) { n = la; Q.lv[i] = 0; } }
        Q.la[i] = n;
      }
    }
    enLote(x, z) { const b = this.edificioEn(x, z); return b >= 0 && (this.dm[b] & 15) === 3; }
    // Metros que debe abrirse hacia la calzada quien camina por (x, z) para no rozar la fachada de su lado ni el cerramiento de un lote
    abreFachada(x, z, hx, hz, l, ancho) {
      for (let o = 0; o < 1.6; o += .3) {
        let cabe = true;
        for (let a = 0; a < 1 && cabe; a += .8) {
          const X = x + hx * a, Z = z + hz * a;
          if (this.edificioEn(X + hz * l * (o - ancho), Z - hx * l * (o - ancho)) >= 0) cabe = false;
          else cabe = !this.enLote(X + hz * l * (o - .8), Z - hx * l * (o - .8));
        }
        if (cabe) return o;
      }
      return 0;
    }
    mueveGente(dt, cam) {
      const Q = this.gen, G = this.red, Z = this.zonaP, M = this.nGente;
      if (this.renovarP || !this.candP) {
        this.candP = this.candidatos(Z, true);
        this.metaQ = Math.min(M, Math.round(this.candP.suma));
        if (this.renovarP === 2 || !(this.metaP > this.metaQ)) this.metaP = this.metaQ;
      }
      let nuevos = this.renovarP === 2 ? M : 12;
      const c = cam.position, m = cam.matrixWorld.elements, fx = -m[8], fy = -m[9], fz = -m[10], cerca = est.cal === 'baja' ? 25 : 55, dy = this.alzaAnden(), abre = Math.cos(Math.min(1.5, Math.atan(Math.tan(cam.fov * Math.PI / 360) * Math.hypot(1, cam.aspect)) + .05));
      const jug = this.jugador();
      // si al avanzar sobra gente, se retira de a poco y solo a quien no está a la vista
      for (let i = this.metaP - 1; i >= this.metaQ; i--) {
        if (Q.e[i] >= 0) { const x = Q.x[i] - c.x, y = Q.y[i] - c.y, z = Q.z[i] - c.z, d = Math.hypot(x, y, z); if (d < 220 && (d < 6 || x * fx + y * fy + z * fz > d * abre)) break; Q.e[i] = -1; }
        this.metaP = i;
      }
      this.genteDelante = 1e3;
      this.enPaso.length = 0;
      // ante alguien quieto basta con haberse hecho a un lado para seguir; si se mueve, se le espera
      const suelta = jug && Math.abs(jug.v) < .3 ? 0 : 1, S = this.sitioG;
      S.clear();
      if (jug) for (let i = 0; i < this.metaP; i++) if (Q.e[i] >= 0 && Q.hx[i] + Q.hz[i] && Math.abs(Q.x[i] - jug.x) < 40 && Math.abs(Q.z[i] - jug.z) < 40) {
        const k = Math.floor(Q.x[i]) * 8192 + Math.floor(Q.z[i]), l = S.get(k);
        if (l) l.push(i); else S.set(k, [i]);
      }
      this.separa(dt, c);
      this.turnoP = (this.turnoP || 0) + 1;
      for (let i = 0; i < M; i++) {
        if (i >= this.metaP) { Q.e[i] = -1; continue; }
        if (Q.e[i] < 0) { if (nuevos-- > 0) this.siembraGente(i, this.candP, this.renovarP === 2); continue; }
        const e = Q.e[i], L = G.L[e], espera = jug && Math.abs(jug.y - Q.y[i]) < NIVEL && this.estorba(jug, Q.x[i] - Q.ox[i] * suelta, Q.z[i] - Q.oz[i] * suelta, suelta ? .4 : .2) || this.sigueA(i) || this.esperaCruce(i);
        const meta = espera ? 0 : Q.v[i] * Q.fr[i] * Q.pr[i];
        Q.vr[i] += clamp(meta - Q.vr[i], -4.2 * dt, 2.1 * dt); // arranca y se detiene en un par de pasos
        const paso = Q.vr[i] * dt;
        Q.s[i] += paso * this.ritmoCruce(i);
        Q.esp[i] = espera ? Q.esp[i] + dt : 0;
        if (espera) Q.f[i] += (Math.round(Q.f[i] / Math.PI) * Math.PI - Q.f[i]) * Math.min(1, dt * 6); // junta los pies
        else Q.f[i] = (Q.f[i] + paso * 4.35) % 6.28319;
        if (Q.esp[i] > 4 && !this.rutas[i] && Q.s[i] > 1 && Q.s[i] < L - 1) { // no hay por dónde pasar: se devuelve
          Q.d[i] = -Q.d[i]; Q.l[i] = -Q.l[i]; Q.s[i] = L - Q.s[i]; Q.pe[i] = -1; Q.esp[i] = 0;
          this.salidaGente(i);
        }
        const fin = this.rutas[i] || Q.ne[i] >= 0 ? 0 : this.finAnden(e, Q.d[i], Q.l[i]);
        if (Q.s[i] >= L - fin) {
          if (Q.ne[i] < 0) { Q.d[i] = -Q.d[i]; Q.l[i] = -Q.l[i]; Q.s[i] = fin; Q.pe[i] = -1; }
          else { Q.pe[i] = e; Q.pd[i] = Q.d[i]; Q.s[i] -= L; Q.e[i] = Q.ne[i]; Q.d[i] = Q.nd[i]; }
          this.salidaGente(i);
        }
        const E = Q.e[i], lat = q => Q.l[i] * (G.w[q] / 2 + .95 + Q.j[i] * .55), s = Q.s[i], r = PO;
        if (!this.poseCruce(i, E, lat, r) && !(s > G.L[E] * .6 && Q.ne[i] >= 0 && this.empalme(E, Q.d[i], lat(E), Q.ne[i], Q.nd[i], lat(Q.ne[i]), s - G.L[E], r)) && !(s < G.L[E] * .4 && Q.pe[i] >= 0 && this.empalme(Q.pe[i], Q.pd[i], lat(Q.pe[i]), E, Q.d[i], lat(E), s, r))) this.punto(E, Q.d[i], s, lat(E), r);
        if (Math.hypot(r.x - Z.x, r.z - Z.z) > Z.r * 1.2) { Q.e[i] = -1; continue; }
        const hx = r.tx, hz = r.tz;
        if (Math.abs(Q.la[i]) > .004 || Q.lv[i]) { // corrimiento de separa(): el cuerpo gira un poco hacia donde se corre
          const k = Q.l[i] * Q.la[i], x = r.x - hz * k, z = r.z + hx * k, u = Q.l[i] * Q.lv[i] / Math.max(.7, Q.v[i]) * .8, n = Math.hypot(1, u);
          if (!G.br[E]) r.y += this.suelo(x, z) - this.suelo(r.x, r.z);
          r.x = x;
          r.z = z;
          r.tx = (hx - hz * u) / n;
          r.tz = (hz + hx * u) / n;
        }
        if (!G.br[E] && Math.abs(r.x - c.x) < 150 && Math.abs(r.z - c.z) < 150) {
          if ((i + this.turnoP) % 5 === 0) Q.am[i] = this.abreFachada(r.x, r.z, hx, hz, Q.l[i], Q.an[i]);
          Q.ab[i] += clamp(Q.am[i] - Q.ab[i], -dt * .7, dt * 1.3);
          if (Q.ab[i] > .001) {
            const x = r.x + hz * Q.l[i] * Q.ab[i], z = r.z - hx * Q.l[i] * Q.ab[i];
            r.y += this.suelo(x, z) - this.suelo(r.x, r.z);
            r.x = x;
            r.z = z;
          }
        }
        if (jug && Math.abs(jug.y - r.y) < NIVEL) this.aparta(i, jug, r, dt);
        r.x += Q.ox[i];
        r.z += Q.oz[i];
        Q.x[i] = r.x;
        Q.y[i] = r.y;
        Q.z[i] = r.z;
        Q.hx[i] = hx;
        Q.hz[i] = hz;
        const x = r.x - c.x, y = r.y - c.y, z = r.z - c.z, d = Math.sqrt(x * x + y * y + z * z);
        if (d > 8 && x * fx + y * fy + z * fz < d * abre) continue;
        const k = Q.col, j = i * 3, a = Q.al[i], Y = r.y + dy;
        if (this.gentio?.peaton(i, r, Y, d, dt)) continue; // personas.js
        (d < cerca ? this.genteCerca : this.genteLejos).pon(r.x, Y, r.z, r.tx, r.tz, 0, a, a, a, k[j], k[j + 1], k[j + 2], Q.f[i], Q.a[i], Q.b[i], Q.c[i]);
        if (d < 260) this.manchas.pon(r.x, Y + .02, r.z, r.tx, r.tz, r.p, 1, 1, 1, .22, .16, 1.7, 0, 0, 0, 0);
      }
    }

    // ---- paso de los peatones por las esquinas: de un andén a otro por la rampa y la cebra
    // Distancia del cruce a la que empieza la esquina del brazo b, del lado de quien llega (1 derecha, -1 izquierda); -1 si no cabe
    esquinaDe(b, lado) {
      if (!b || !b.red || !b.n.real) return -1;
      const c = Math.max(1, (b.e ? b.t.fin : b.t.ini)[lado > 0 === !!b.e ? 1 : 0]) + .3;
      return c < this.red.L[b.red[0]] * .48 ? c : -1;
    }
    // Traza el recorrido de la persona i desde el brazo b hasta el andén por el que sigue. null: no hay por dónde
    trazaCruce(i, b, c0, lat) {
      const ops = this.opcionesCruce(i, b);
      while (ops.length) {
        const r = this.armaCruce(i, b, c0, lat, ops.splice(Math.random() * ops.length | 0, 1)[0]);
        if (r) return r;
      }
      return null;
    }
    opcionesCruce(i, b) {
      const Q = this.gen, lado = Q.l[i], B4 = b.n.brazos, m = B4.length, k0 = B4.indexOf(b), paso = lado > 0 ? -1 : 1, ops = [];
      for (let k = 1; k < m && k < 4; k++) {
        const q = B4[(k0 + paso * k + m * 4) % m], c1 = this.esquinaDe(q, -lado);
        if (c1 < 0 || q.cl > 2 || q.t.r.br) continue;
        const dq = q.red[1] ? -1 : 1;
        if (!this.andenLibre(q.red[0], lado * dq)) continue;
        if (k < 3 || !ops.length) ops.push([k, q, c1, dq]);
      }
      return ops;
    }
    armaCruce(i, b, c0, lat, [k, q, c1, dq]) {
      const Q = this.gen, G = this.red, lado = Q.l[i], B4 = b.n.brazos, m = B4.length, k0 = B4.indexOf(b), paso = lado > 0 ? -1 : 1, X = [], Z = [], cruces = [], e = Q.e[i];
      const curva = (ax, az, atx, atz, bx, bz, btx, btz) => { // esquina redondeada entre dos rumbos
        const det = atx * btz - atz * btx;
        let cx = (ax + bx) / 2, cz = (az + bz) / 2;
        if (Math.abs(det) > .15) { const g = ((bx - ax) * btz - (bz - az) * btx) / det; if (g > 0 && g < 14) { cx = ax + atx * g; cz = az + atz * g; } }
        for (let j = X.length ? 1 : 0; j <= 5; j++) { const t = j / 5, v = 1 - t; X.push(v * v * ax + 2 * t * v * cx + t * t * bx); Z.push(v * v * az + 2 * t * v * cz + t * t * bz); }
      };
      this.punto(e, Q.d[i], G.L[e] - c0, lat(e), PA);
      let x = PA.x, z = PA.z, tx = PA.tx, tz = PA.tz;
      for (let j = 1; j < k; j++) {
        const w = B4[(k0 + paso * j + m * 4) % m];
        if (!w.red && (w.cl < 3 || w.t.r.mega)) return null; // por ahí pasan vehículos que no lo verían
        const D = Math.min(w.zona === 1 ? w.d + 1.1 + Math.abs(Q.j[i]) * 3.6 : w.corte + .8 + Math.abs(Q.j[i]) * 2, w.t.L * .45), h = w.t.r.w / 2 + .32;
        const n = this.puntoBrazo(w, D, -lado * h), f = this.puntoBrazo(w, D, lado * h), dx = f[0] - n[0], dz = f[1] - n[1], l = Math.hypot(dx, dz) || 1;
        curva(x, z, tx, tz, n[0], n[1], dx / l, dz / l);
        cruces.push({ b: w, i0: X.length - 1, i1: X.length, listo: false });
        X.push(f[0]); Z.push(f[1]);
        x = f[0]; z = f[1]; tx = dx / l; tz = dz / l;
      }
      this.punto(q.red[0], dq, c1, lat(q.red[0]), PB);
      curva(x, z, tx, tz, PB.x, PB.z, PB.tx, PB.tz);
      const U = [0];
      for (let j = 1; j < X.length; j++) {
        const l = Math.hypot(X[j] - X[j - 1], Z[j] - Z[j - 1]), p = Math.ceil(l / .7), cebra = cruces.some(c => c.i1 === j);
        U.push(U[j - 1] + l);
        for (let h = 0; h <= p; h++) if (this.enLote(X[j - 1] + (X[j] - X[j - 1]) * h / p, Z[j - 1] + (Z[j] - Z[j - 1]) * h / p)) return null; // la esquina está tapada por escombros
        if (!cebra) for (let h = 0; h < p; h++) if (this.enCalzada(X[j - 1] + (X[j] - X[j - 1]) * h / p, Z[j - 1] + (Z[j] - Z[j - 1]) * h / p, null, false, -.35)) return null; // la esquina se mete en otra calzada
      }
      return { e, d: Q.d[i], q: q.red[0], dq, c0, c1, X, Z, U, L: Math.max(.1, U[U.length - 1]), cruces, atras: .22 + Q.b[i] * 1.1, h: null };
    }
    avanceRuta(i, r) { const Q = this.gen, G = this.red; return clamp((Q.e[i] === r.e && Q.d[i] === r.d && Q.pe[i] !== r.e ? Q.s[i] - G.L[r.e] + r.c0 : r.c0 + Q.s[i]) / (r.c0 + r.c1), 0, 1) * r.L; }
    // ¿Debe esperar en el sardinel? También arma el recorrido al llegar a la esquina
    esperaCruce(i) {
      const Q = this.gen, G = this.red;
      if (!G.brazo) return false;
      const e = Q.e[i], d = Q.d[i], L = G.L[e];
      let r = this.rutas[i];
      if (r && !(r.e === e && r.d === d && Q.s[i] >= L - r.c0 - .01 || r.q === e && r.dq === d && Q.pe[i] === r.e && Q.s[i] <= r.c1)) r = this.rutas[i] = null;
      if (!r) {
        if (Q.s[i] < L * .52) return false; // la esquina nunca empieza antes de media cuadra
        const b = G.brazo[e * 2 + (d > 0 ? 1 : 0)], c0 = this.esquinaDe(b, Q.l[i]);
        if (c0 < 0 || Q.s[i] < L - c0) return false;
        Q.s[i] = L - c0;
        const lat = q => Q.l[i] * (G.w[q] / 2 + .95 + Q.j[i] * .55);
        r = this.trazaCruce(i, b, c0, lat);
        if (!r) { Q.d[i] = -d; Q.l[i] = -Q.l[i]; Q.s[i] = c0; Q.pe[i] = -1; this.salidaGente(i); return false; } // se devuelve
        this.rutas[i] = r;
        Q.ne[i] = r.q;
        Q.nd[i] = r.dq;
      }
      const u = this.avanceRuta(i, r);
      for (const c of r.cruces) {
        if (u > r.U[c.i1]) continue;
        if (!c.listo) {
          if (u < r.U[c.i0] - r.atras) break;
          if (!this.puedeCruzar(c.b)) { Q.esp[i] = -.1; return true; }
          c.listo = true;
        }
        c.b.pasan = this.reloj;
        if (u > r.U[c.i0] - .3 && u < r.U[c.i1] + .3) {
          this.enPaso.push(i);
          if ((i + this.turnoP) % 3 === 0) Q.tp[i] = this.tapado(i) ? 1 : 0;
          return Q.tp[i] === 1;
        }
        break;
      }
      return false;
    }
    // ¿Tiene un vehículo cerrándole el paso a medio cruzar?
    tapado(i) {
      const C = this.car, Q = this.gen, x = Q.x[i], z = Q.z[i], hx = Q.hx[i], hz = Q.hz[i];
      for (let j = 0; j < this.nCarro; j++) {
        if (C.e[j] < 0 || Math.abs(C.px[j] - x) > 10 || Math.abs(C.pz[j] - z) > 10 || Math.abs(C.py[j] - Q.y[i]) > NIVEL) continue;
        const s = Math.sin(C.h[j]), c = Math.cos(C.h[j]), l = LARGO[C.t[j]] / 2 + .3, a = ANCHO[C.t[j]] / 2 + .3, dentro = (X, Z) => Math.abs(X * s + Z * c) < l && Math.abs(X * c - Z * s) < a, dx = x - C.px[j], dz = z - C.pz[j];
        if (dentro(dx + hx * .35, dz + hz * .35) && !dentro(dx, dz)) return true;
      }
      return false;
    }
    // Con semáforo cruza con su luz; sin él, por turnos: junta a quienes esperan y deja pasar vehículos entre un grupo y otro
    puedeCruzar(b) {
      if (b.cl > 2 && !b.t.r.mega) return true;
      const ya = this.reloj;
      if (ya - b.tapa < .2) return false; // hay un vehículo encima de la cebra
      const llega = b.cuadro !== undefined && ya - b.cuadro < .2 ? b.llega : 99;
      if (b.grupo !== undefined && this.sem) return this.sem.pie[b.grupo] === 1 && llega > 1.1;
      if (ya < b.abre) return true;
      if (ya < (b.cierra || 0)) return false;
      if (!b.pide || ya - b.visto > 1) b.pide = ya;
      b.visto = ya;
      const lleva = ya - b.pide;
      if (lleva > 2) b.pasan = ya; // los que alcanzan a frenar, ceden
      if (llega > 3.4 || lleva > 2.6 && llega > 1.6) { b.abre = ya + 2.6; b.cierra = ya + 15; b.pide = 0; return true; }
      return false;
    }
    ritmoCruce(i) { const r = this.rutas[i]; return r ? (r.c0 + r.c1) / r.L : 1; }
    poseCruce(i, e, lat, r) {
      const Q = this.gen, G = this.red, d = Q.d[i];
      let R = this.rutas[i];
      if (R && R.q === e && Q.pe[i] === R.e && Q.s[i] > R.c1) { R = this.rutas[i] = null; Q.pe[i] = -1; } // terminó la esquina: sigue por el andén
      if (!R || !(R.e === e && R.d === d || R.q === e && R.dq === d && Q.pe[i] === R.e && Q.s[i] <= R.c1)) {
        // con una esquina armada adelante no se corta camino por la calzada
        if (Q.s[i] < G.L[e] * .4 && Q.pe[i] >= 0 || !G.brazo || this.esquinaDe(G.brazo[e * 2 + (d > 0 ? 1 : 0)], Q.l[i]) < 0) return false;
        this.punto(e, d, Q.s[i], lat(e), r);
        return true;
      }
      const u = this.avanceRuta(i, R), U = R.U;
      let a = 0, b = U.length - 1;
      while (b - a > 1) { const m = a + b >> 1; if (U[m] <= u) a = m; else b = m; }
      const t = clamp((u - U[a]) / (U[b] - U[a] || 1), 0, 1), dx = R.X[b] - R.X[a], dz = R.Z[b] - R.Z[a], l = Math.hypot(dx, dz) || 1;
      r.x = R.X[a] + dx * t;
      r.z = R.Z[a] + dz * t;
      r.y = this.suelo(r.x, r.z);
      for (const c of R.cruces) r.y -= .14 * clamp(Math.min(u - U[c.i0] + .5, U[c.i1] + .5 - u) / .8, 0, 1); // baja la rampa
      const H = R.h || (R.h = [dx / l, dz / l]), k = .14;
      H[0] += (dx / l - H[0]) * k;
      H[1] += (dz / l - H[1]) * k;
      const n = Math.hypot(H[0], H[1]) || 1;
      r.tx = H[0] / n;
      r.tz = H[1] / n;
      r.p = 0;
      return true;
    }

    // Zona alrededor de lo que se mira: 0 igual, 1 se corrió, 2 salto
    ajustaZona(Z, x, z, r) {
      const d = Math.hypot(x - Z.x, z - Z.z), razon = r / (Z.r || 1);
      if (d < Z.r * .12 && razon > .8 && razon < 1.25) return 0;
      const salto = d > Z.r * .9 || razon > 1.9 || razon < .4;
      Z.x = x;
      Z.z = z;
      Z.r = r;
      return salto ? 2 : 1;
    }

    mover(dt, T) {
      this.U.uT.value = T;
      cam.updateMatrixWorld();
      if (this.actualizaArboles && est.arboles !== false) this.actualizaArboles(cam, est.cal);
      const c = cam.position, m = cam.matrixWorld.elements, alt = Math.max(2, c.y - this.suelo(c.x, c.z));
      // centro de interés: adelante de la cámara, sobre el terreno
      const cae = Math.max(.12, m[9]), av = Math.min(alt / cae, 900 + alt), nz = Math.hypot(m[8], m[10]) || 1, h = av * Math.sqrt(Math.max(0, 1 - m[9] * m[9]));
      const px = c.x - m[8] / nz * h * .8, pz = c.z - m[10] / nz * h * .8;
      const vT = this.capas.trafico[0].visible && alt < 2600, vP = this.capas.peatones[0].visible && est.peatones !== false && alt < 500;
      dt = Math.min(dt, .06);
      this.reloj = (this.reloj || 0) + dt;
      this.avanzaSemaforos?.(dt);
      if (est.bici && this.sem) this.miraRojo();
      if (vT) {
        this.renovar = this.ajustaZona(this.zonaV, px, pz, est.cal === 'baja' ? clamp(av * 1.15 + 180, 340, 1700) : clamp(av * 1.15 + 260, 420, 1700));
        this.mueveCarros(dt, cam);
      }
      if (vP) {
        this.renovarP = this.ajustaZona(this.zonaP, px, pz, clamp(av * .7 + 110, 170, 420));
        this.mueveGente(dt, cam);
      } else this.genteDelante = 1e3;
      if (est.bici && B.o) this.pintaJugador();
      this.mueveViento?.(dt);
      for (const f of this.flotas) f.cierra();
      this.gentio?.cierra();
      this.objetos.cierra();
      this.genteCerca.cierra();
      this.genteLejos.cierra();
      this.manchas.cierra();
      this.haces.cierra();
      this.mueveCabinas(T);
    }

    // Pose y medidas de quien recorre la calle, o null
    jugador() {
      if (!est.bici) return null;
      // si derrapa, cuenta hacia dónde va y no hacia dónde apunta: así ve a la gente que tiene en su camino
      const der = est.andar !== 'pie' && B.v > 4 ? Marcha.derrape || 0 : 0, g = B.g * Math.PI / 180 - der, l = B.medio[1], a = B.medio[0] + Math.abs(Math.sin(der)) * l * .7;
      const eje = this.ejeJugador || { g: B.g }, dg = ((B.g - eje.g + 540) % 360 - 180) * Math.PI / 180, av = Math.hypot(B.x - eje.x, B.z - eje.z);
      if (!(av < .02)) { // curvatura del recorrido reciente, para prever hacia dónde dobla
        this.curva = av < 3 ? (this.curva || 0) * .8 + clamp(dg / av * Math.sign(B.v || 1), -.4, .4) * .2 : 0;
        this.ejeJugador = { g: B.g, x: B.x, z: B.z };
      }
      return { x: B.x, y: B.y, z: B.z, v: B.v, s: Math.sin(g), c: Math.cos(g), a, l, k: this.curva || 0 };
    }
    // Lugar respecto al jugador: ad adelante (en el sentido en que se mueve), la a la izquierda
    estorba(j, x, z, margen = .4) {
      const dx = x - j.x, dz = z - j.z, s = j.v < 0 ? -1 : 1, ad = (dx * j.s + dz * j.c) * s, la = dx * j.c - dz * j.s - this.desvio(j, ad);
      return ad > -j.l - .3 && ad < j.l + .5 + Math.abs(j.v) * 1.4 && Math.abs(la) < j.a + margen;
    }
    // corrimiento lateral de la trayectoria a una distancia ad
    desvio(j, ad) { return ad > 0 ? clamp(j.k * ad * ad / 2, -ad, ad) : 0; }
    // La persona i se hace a un lado y vuelve a su camino; anota a qué distancia queda para que el vehículo frene
    aparta(i, j, r, dt) {
      const Q = this.gen;
      let mx = 0, mz = 0;
      if (this.estorba(j, r.x, r.z)) {
        const la = (r.x - j.x) * j.c - (r.z - j.z) * j.s, pasa = this.desvio(j, ((r.x - j.x) * j.s + (r.z - j.z) * j.c) * (j.v < 0 ? -1 : 1)), lado = la < pasa ? -1 : 1;
        for (const s of [lado, -lado]) {
          const q = pasa + s * (j.a + .55) - la;
          mx = j.c * q;
          mz = -j.s * q;
          if (this.edificioEn(r.x + mx, r.z + mz) < 0) break;
          mx = mz = 0;
        }
      }
      // con tiempo da un paso al lado; si algo se le viene encima, corre
      const dx = mx - Q.ox[i], dz = mz - Q.oz[i], l = Math.hypot(dx, dz), llega = Math.max(0, Math.hypot(r.x + Q.ox[i] - j.x, r.z + Q.oz[i] - j.z) - j.l) / Math.max(.5, Math.abs(j.v));
      Q.vo[i] += clamp((l < .01 ? 0 : mx || mz ? clamp(l / Math.max(.1, llega * .6), 1.1, 4.4) : .9) - Q.vo[i], -9 * dt, 14 * dt);
      const k = l > 1e-4 ? Math.min(1, dt * Q.vo[i] / l) : 0;
      Q.ox[i] += dx * k;
      Q.oz[i] += dz * k;
      let x = r.x + Q.ox[i] - j.x, z = r.z + Q.oz[i] - j.z;
      const f = x * j.s + z * j.c, t = x * j.c - z * j.s, pf = j.l + .28 - Math.abs(f), pt = j.a + .28 - Math.abs(t);
      if (pf > 0 && pt > 0) { // nunca se superponen: la persona retrocede por el lado más corto
        const af = pf < pt ? pf * (f < 0 ? -1 : 1) : 0, al = pf < pt ? 0 : pt * (t < 0 ? -1 : 1), px = j.s * af + j.c * al, pz = j.c * af - j.s * al;
        Q.ox[i] += px;
        Q.oz[i] += pz;
        x += px;
        z += pz;
      }
      const ad = (x * j.s + z * j.c) * (j.v < 0 ? -1 : 1);
      // solo cuenta quien está al frente: alguien pegado al costado no detiene el vehículo
      if (ad > j.l - .15 && Math.abs(x * j.c - z * j.s - this.desvio(j, ad)) < j.a + .4) this.genteDelante = Math.min(this.genteDelante, ad - j.l);
    }
    // Vehículos del tráfico a menos de R metros: fn(x, z, seno, coseno, medio largo, medio ancho, índice)
    vehiculosCerca(x, z, R, fn) {
      const C = this.car;
      if (!C || !this.capas.trafico[0].visible) return;
      this.parqueadosCerca?.(x, z, R + 4, q => { if (Math.abs(q[1] - B.y) < NIVEL) fn(q[0], q[2], q[3], q[4], LARGO[q[6]] / 2, ANCHO[q[6]] / 2, -1); });
      for (let i = 0; i < this.nCarro; i++) {
        if (C.e[i] < 0 || C.h[i] > 90 || Math.abs(C.py[i] - B.y) > NIVEL || Math.abs(C.px[i] - x) > R + 9 || Math.abs(C.pz[i] - z) > R + 9) continue;
        const t = C.t[i], s = Math.sin(C.h[i]), c = Math.cos(C.h[i]);
        if (t === ARTICULADO) {
          fn(C.px[i] + s * 3.8, C.pz[i] + c * 3.8, s, c, 4.9, 1.27, i);
          this.poseRemolque(i, C.px[i], C.pz[i], s, c, PB);
          fn(PB.x, PB.z, PB.tx, PB.tz, 3.7, 1.27, i);
        } else fn(C.px[i], C.pz[i], s, c, LARGO[t] / 2, ANCHO[t] / 2, i);
      }
    }
    // Retira los vehículos que ocupan el lugar donde alguien va a aparecer
    despejaTrafico(x, z, r) {
      const C = this.car;
      this.parqueadosCerca?.(x, z, r + 4, q => { if (Math.hypot(q[0] - x, q[2] - z) < r + LARGO[q[6]] / 2) q.fuera = true; });
      for (let i = 0; i < this.nCarro; i++) if (C.e[i] >= 0 && Math.hypot(C.px[i] - x, C.pz[i] - z) < r + LARGO[C.t[i]] / 2) {
        this.sueltaCruce(i);
        C.e[i] = -1;
        C.px[i] = 1e9;
      }
    }
    // Sombra de contacto y luz de las farolas de quien recorre la calle
    pintaJugador() {
      const o = B.o.position, g = B.g * Math.PI / 180, tx = Math.sin(g), tz = Math.cos(g), p = Math.tan(B.cabeceo || 0), [a, l, alto, luz] = B.medio;
      const pie = est.andar === 'pie';
      if (!pie || !this.gentio?.J.tipo) this.manchas.pon(o.x, B.y + .03 - (Marcha.aire || 0), o.z, tx, tz, p, 1, 1, 1, a < .5 ? .17 : a, l * (pie ? .45 : 1), alto, 0, 0, 0, 0); // a pie la pone personas.js
      if (luz && this.U.uNoche.value > .05) {
        const d = l + 6.2;
        this.haces.pon(o.x + tx * d, o.y + .1 + p * d, o.z + tz * d, tx, tz, p, a < .5 ? 2.8 : 5.4, 1, 13, 1, 1, 1, 0, 0, 0, 0);
      }
    }

    mueveCabinas(T) {
      const im = this.cabinas, R = this.rutaCable, A = this.acCable;
      if (!im || !im.isInstancedMesh || !R || !A || A.length < 2 || im.parent && !im.parent.visible) return;
      const L = A[A.length - 1], n = im.count, M = im.instanceMatrix.array, sep = this.separaCable ?? 2.6;
      for (let i = 0; i < n; i++) {
        let s = (T * 5 + i * 2 * L / n) % (2 * L), d = 1;
        if (s > L) { s = 2 * L - s; d = -1; }
        let a = 0, b = A.length - 1;
        while (b - a > 1) { const m = a + b >> 1; if (A[m] <= s) a = m; else b = m; }
        const p = R[a], q = R[b], l = A[b] - A[a] || 1, t = (s - A[a]) / l, dx = (q[0] - p[0]) / l * d, dz = (q[2] - p[2]) / l * d, o = i * 16;
        // vaivén leve y cabina alineada con el cable
        let w = Math.sin(T * .9 + i * 1.7) * .02, w2 = 0; // w: de lado a lado; w2: cabeceo al salir de los trenes de poleas
        if (!reducido) for (const k of this.pilonasCable || []) {
          const e = (s - A[k]) * d + 3; // metros recorridos desde que la mordaza entra a las poleas
          if (e > 0 && e < 45) { const v = Math.min(1, e / 4) * Math.exp(-e / 13); w2 += v * .062 * Math.sin(e * .62); w += v * .022 * Math.sin(e * .41 + i); }
        }
        M[o] = dz; M[o + 1] = w; M[o + 2] = -dx; M[o + 3] = 0;
        M[o + 4] = -w * dz + w2 * dx; M[o + 5] = 1; M[o + 6] = w * dx + w2 * dz; M[o + 7] = 0;
        M[o + 8] = dx; M[o + 9] = -w2; M[o + 10] = dz; M[o + 11] = 0;
        M[o + 12] = p[0] + (q[0] - p[0]) * t - dz * sep; M[o + 13] = p[1] + (q[1] - p[1]) * t; M[o + 14] = p[2] + (q[2] - p[2]) * t + dx * sep; M[o + 15] = 1;
      }
      im.instanceMatrix.needsUpdate = true;
    }
  });
  const MASA = [950, 1150, 1700, 1900, 3200, 11000, 24000, 210, 1000, 9000, 120], CUERPO = {}, MOTOAL = { d: 0, v: 0 }; // kg, por tipo
  const pose = () => ({ x: 0, y: 0, z: 0, tx: 0, tz: 1, p: 0 }), PO = pose(), PA = pose(), PB = pose(), PC = pose(), CERCA = new Int16Array(420), LIBRE = { i: -1, v: 0 };
  const DERECHO = { v: 25, antes: 4, giro: 0 }, ANTES = { a: 0, m: 0, cos: 1 };
  Pieza.material = materialPiezas;
  Pieza.persona = persona;
  // carrocería de un vehículo del tráfico sin las ruedas, para armarlas aparte y que giren
  Pieza.auto = nombre => {
    Pieza.sinRuedas = true;
    const p = FORMAS[{ compacto: COMPACTO, sedan: SEDAN, camioneta: CAMIONETA, platon: PLATON }[nombre]](true);
    Pieza.sinRuedas = false;
    return p;
  };
}
