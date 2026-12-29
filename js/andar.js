// Recorrer la ciudad a nivel de calle: a pie, en bicicleta, moto, carro o volqueta.
// Entorno sólido, conducción, cámara, controles táctiles y cambio de modo.
'use strict';
// accion: verdadero mientras se mantiene E o el botón Acción. quieto: congela los controles (diálogos, mapa abierto).
// solidos: círculos {x, z, r} que otros módulos agregan para que no se atraviesen.
const controlJuego = { accion: false, quieto: false, solidos: [] };

const { andar, bici, recorreCalle, teclaCalle, miraCalle, acercaCalle, cambiaVista, vistaDentro, pisoCalle, ayudaDe, controlesDe, Marcha, Mando } = (() => {
// medio: [medio ancho, medio largo, alto, farolas]. c: círculos de choque [adelante, radio]. eje: distancia entre ejes.
// lat: aceleración lateral cómoda; baja: inclinación de la mirada en primera persona; cam: [distancia, altura del pivote, inclinación, ángulo de visión]
const ANDAR = {
  pie: { medio: [.3, .3, 1.75, false], c: [[0, .33]], cam: [3.5, 1.42, 9, 52] },
  bici: { medio: [.3, .85, 1.7, true], c: [[.5, .3], [-.5, .3]], eje: 1.04, atras: .5, max: 7.5, prisa: 10.5, reversa: 1.2, acel: 3, freno: 6, lat: 5, giro: 36, cam: [4.3, 1.45, 9, 52], baja: 20 },
  moto: { medio: [.38, 1.02, 1.6, true], c: [[.62, .36], [-.55, .36]], eje: 1.31, atras: .62, max: 13.9, prisa: 16.67, reversa: 1.6, acel: 5.2, freno: 8.5, lat: 6.5, giro: 34, cam: [4.7, 1.5, 10, 54], baja: 17 },
  carro: { medio: [.86, 2.21, 1.46, true], c: [[1.42, .87], [.48, .87], [-.48, .87], [-1.42, .87]], eje: 2.70, atras: 1.34, max: 13.9, prisa: 16.67, reversa: 4.2, acel: 4.2, freno: 8.5, lat: 5.6, giro: 33, cam: [6.4, 1.45, 12, 54], baja: 2 },
  volqueta: { medio: [1.18, 3.1, 2.8, true], c: [[2.05, 1.16], [.75, 1.16], [-.6, 1.16], [-1.95, 1.16]], eje: 3.70, atras: 1.72, max: 10.5, prisa: 12.5, reversa: 3, acel: 2.5, freno: 6.5, lat: 3.6, giro: 36, cam: [10.2, 2.5, 13, 54], baja: 7 },
};
// a pie se sube cualquier escalón que también se pueda bajar: así nadie queda atrapado entre un andén alto y un muro
const TREPA = .85;
const suaviza = (k, dt) => 1 - Math.exp(-dt * k);
const vuelta = g => ((g % 360) + 540) % 360 - 180;

// ---------------------------------------------------------------- entorno sólido alrededor de quien recorre
// Reúne en una rejilla pequeña el piso (calzadas, andenes, plazas, tableros) y los obstáculos cercanos.
const Entorno = {
  x: 1e9, z: 1e9, y: 0, t: 0, RADIO: 42, CELDA: 6,
  pisos: new Map(), muros: new Map(), casas: new Map(), postes: new Map(),
  clave(x, z) { return Math.floor(x / this.CELDA) * 8192 + Math.floor(z / this.CELDA); },
  mete(mapa, x0, x1, z0, z1, q) {
    const C = this.CELDA;
    for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let j = Math.floor(z0 / C); j <= Math.floor(z1 / C); j++) {
      const k = i * 8192 + j, l = mapa.get(k);
      if (l) l.push(q); else mapa.set(k, [q]);
    }
  },
  // Índice de triángulos de una malla fija por celdas de 48 m; se arma la primera vez que se visita
  cubetas(malla) {
    const g = malla.geometry, firma = (g.index || g.attributes.position).count;
    if (g.userData.cubetas?.firma === firma) return g.userData.cubetas;
    if (!g.boundingBox) g.computeBoundingBox();
    const b = g.boundingBox, L = 48, P = g.attributes.position.array, I = g.index?.array, n = firma / 3 | 0;
    const nx = Math.floor((b.max.x - b.min.x) / L) + 1, nz = Math.floor((b.max.z - b.min.z) / L) + 1, ini = new Uint32Array(nx * nz + 1);
    const celdas = fn => {
      for (let t = 0; t < n; t++) {
        let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
        for (let k = 0; k < 3; k++) {
          const v = (I ? I[t * 3 + k] : t * 3 + k) * 3, x = P[v], z = P[v + 2];
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (z < z0) z0 = z;
          if (z > z1) z1 = z;
        }
        const i1 = Math.min(nx - 1, (x1 - b.min.x) / L | 0), j1 = Math.min(nz - 1, (z1 - b.min.z) / L | 0);
        for (let i = (x0 - b.min.x) / L | 0; i <= i1; i++) for (let j = (z0 - b.min.z) / L | 0; j <= j1; j++) fn(j * nx + i, t);
      }
    };
    celdas(c => ini[c + 1]++);
    for (let c = 0; c < nx * nz; c++) ini[c + 1] += ini[c];
    const lista = new Uint32Array(ini[nx * nz]), va = ini.slice();
    celdas((c, t) => { lista[va[c]++] = t; });
    return g.userData.cubetas = { firma, nx, nz, L, x: b.min.x, z: b.min.z, ini, lista };
  },
  mallas() {
    const K = ciudad.capas, sirve = m => m.isMesh && !m.isInstancedMesh && m.visible && m.geometry?.attributes.position;
    const l = [...(K.vias || []), ...(K.hitos || [])].filter(m => sirve(m) && (m.parent !== ciudad.antes || est.modo === 'antes' && !est.juego) && (m.parent !== ciudad.despues || est.juego || est.modo !== 'antes'));
    if (ciudad.matLote) for (const m of K.edificios) if (m.material === ciudad.matLote && sirve(m)) l.push(m);
    return l;
  },
  // Renueva la rejilla al avanzar. El trabajo se reparte en varios cuadros y se cambia de una vez al terminar.
  actualiza(x, z, forzar, y = Marcha.piso) {
    const t = performance.now(), lejos = Math.hypot(x - this.x, z - this.z);
    if (forzar || lejos > this.RADIO - 12) {
      this.obra = this.junta(x, z, y);
      while (!this.obra.next().done);
      this.obra = null;
      return;
    }
    // también se renueva cada tanto en el juego, porque la obra cambia los lotes
    if (!this.obra && (lejos > 9 || Math.abs(y - this.y) > 4 || est.juego && t - this.t > 2500)) this.obra = this.junta(x, z, y);
    if (!this.obra) return;
    do if (this.obra.next().done) { this.obra = null; return; } while (performance.now() - t < 1.2);
  },
  * junta(x, z, y) {
    const R = this.RADIO, x0 = x - R, x1 = x + R, z0 = z - R, z1 = z + R, N = this.nueva = { y, pisos: new Map(), muros: new Map(), casas: new Map(), postes: new Map(), menudo: new Map() };
    let cuenta = 0;
    for (const malla of this.mallas()) {
      const q = this.cubetas(malla), P = malla.geometry.attributes.position.array, I = malla.geometry.index?.array, lote = malla.material === ciudad.matLote;
      const i0 = Math.max(0, Math.floor((x0 - q.x) / q.L)), i1 = Math.min(q.nx - 1, Math.floor((x1 - q.x) / q.L)), j0 = Math.max(0, Math.floor((z0 - q.z) / q.L)), j1 = Math.min(q.nz - 1, Math.floor((z1 - q.z) / q.L));
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (let k = q.ini[j * q.nx + i]; k < q.ini[j * q.nx + i + 1]; k++) {
        this.triangulo(P, I, q.lista[k] * 3, x0, x1, z0, z1, lote);
        if (++cuenta % 300 === 0) yield;
      }
      yield;
    }
    for (const m of N.menudo.values()) this.mete(N.muros, Math.min(m.ax, m.bx), Math.max(m.ax, m.bx), Math.min(m.az, m.bz), Math.max(m.az, m.bz), m);
    yield;
    this.edificios(x0, x1, z0, z1);
    yield;
    const poste = (px, pz, y, r) => { if (px > x0 && px < x1 && pz > z0 && pz < z1) this.mete(N.postes, px - r, px + r, pz - r, pz + r, { x: px, z: pz, y, r }); };
    for (const f of ciudad.faroles || []) poste(f[0], f[2], f[1], .13);
    for (const f of ciudad.semaforos || []) poste(f[0], f[2], f[1], .13);
    for (const f of ciudad.pilas || []) poste(f[0], f[2], ciudad.suelo(f[0], f[2]), .85);
    this.arboles(poste, x0, x1, z0, z1);
    const v = ciudad.capas.bloqueos?.[0]; // vallas de las vías bloqueadas
    if (v?.isInstancedMesh && v.visible && (est.juego || est.modo !== 'antes')) for (let i = 0, M = v.instanceMatrix.array; i < v.count; i++) for (const s of [-.6, 0, .6]) poste(M[i * 16 + 12] + M[i * 16] * s, M[i * 16 + 14] + M[i * 16 + 2] * s, M[i * 16 + 13], .32);
    Object.assign(this, { x, z, y, t: performance.now(), pisos: N.pisos, muros: N.muros, casas: N.casas, postes: N.postes });
  },
  triangulo(P, I, t, x0, x1, z0, z1, lote) {
    const a = (I ? I[t] : t) * 3, b = (I ? I[t + 1] : t + 1) * 3, c = (I ? I[t + 2] : t + 2) * 3;
    const ax = P[a], ay = P[a + 1], az = P[a + 2], bx = P[b], by = P[b + 1], bz = P[b + 2], cx = P[c], cy = P[c + 1], cz = P[c + 2];
    const ix = Math.min(ax, bx, cx), sx = Math.max(ax, bx, cx), iz = Math.min(az, bz, cz), sz = Math.max(az, bz, cz);
    if (ix > x1 || sx < x0 || iz > z1 || sz < z0) return;
    const y0 = Math.min(ay, by, cy), y1 = Math.max(ay, by, cy);
    if (y0 > this.nueva.y + 9 || y1 < this.nueva.y - 8) return; // techos, torres y lo que queda bajo un puente
    const nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay), ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax), l = Math.hypot(nx, ny, nz);
    if (l < 1e-5) return;
    const recorta = (mapa, q) => this.mete(mapa, Math.max(ix, x0), Math.min(sx, x1), Math.max(iz, z0), Math.min(sz, z1), q);
    if (Math.abs(ny) / l > .62) {
      // coeficientes para la altura: y = ay + u·(b−a) + v·(c−a)
      const det = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
      if (Math.abs(det) > 1e-7) recorta(this.nueva.pisos, { ax, ay, az, bx: bx - ax, bz: bz - az, cx: cx - ax, cz: cz - az, by: by - ay, cy: cy - ay, det, lote });
      return;
    }
    if (lote) return;
    if (y1 - y0 < .12) return;
    // proyección en planta: el lado más largo
    const d = [[ax, az, bx, bz], [bx, bz, cx, cz], [cx, cz, ax, az]].sort((p, q) => Math.hypot(q[2] - q[0], q[3] - q[1]) - Math.hypot(p[2] - p[0], p[3] - p[1]))[0];
    if (Math.hypot(d[2] - d[0], d[3] - d[1]) < .6) { // molduras y piezas pequeñas: se funden las que caen en el mismo sitio
      const k = Math.round((d[0] + d[2]) * 1.5) * 16384 + Math.round((d[1] + d[3]) * 1.5), m = this.nueva.menudo.get(k);
      if (m && y0 < m.y1 + .4 && y1 > m.y0 - .4) { m.y0 = Math.min(m.y0, y0); m.y1 = Math.max(m.y1, y1); }
      else this.nueva.menudo.set(m ? k + Math.random() : k, { ax: d[0], az: d[1], bx: d[2], bz: d[3], y0, y1 });
      return;
    }
    const muro = { ax: d[0], az: d[1], bx: d[2], bz: d[3], y0, y1 };
    // un muro alto (torres y tirantes del Viaducto) solo estorba a la altura de quien pasa
    if (y1 - y0 > 2) muro.t = [[ax, ay, az], [bx, by, bz], [cx, cy, cz]];
    recorta(this.nueva.muros, muro);
  },
  // Parte de un muro que queda entre dos alturas, como segmento en planta; null si no hay
  franja(m, y0, y1) {
    if (m.y1 < y0 || m.y0 > y1) return null;
    if (!m.t) return m;
    const l = m.t.filter(p => p[1] >= y0 && p[1] <= y1);
    for (let i = 0; i < 3; i++) for (const y of [y0, y1]) {
      const a = m.t[i], b = m.t[(i + 1) % 3], k = (y - a[1]) / (b[1] - a[1]);
      if (k >= 0 && k <= 1) l.push([a[0] + (b[0] - a[0]) * k, y, a[2] + (b[2] - a[2]) * k]);
    }
    let mejor = null, largo = -1;
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
      const d = Math.hypot(l[i][0] - l[j][0], l[i][2] - l[j][2]);
      if (d > largo) { largo = d; mejor = { ax: l[i][0], az: l[i][2], bx: l[j][0], bz: l[j][2] }; }
    }
    return mejor;
  },
  edificios(x0, x1, z0, z1) {
    const vistos = new Set(), co = ciudad.co;
    for (let i = Math.floor(x0 / 40); i <= Math.floor(x1 / 40); i++) for (let j = Math.floor(z0 / 40); j <= Math.floor(z1 / 40); j++) for (const b of ciudad.cel.get(i * 1000 + j) || []) {
      if (vistos.has(b)) continue;
      vistos.add(b);
      const n = ciudad.nv[b], k = ciudad.ini[b], p = [];
      let a0 = 1e9, a1 = -1e9, c0 = 1e9, c1 = -1e9;
      for (let q = 0; q < n; q++) {
        const x = co[(k + q) * 2] / 5, z = co[(k + q) * 2 + 1] / 5;
        p.push(x, z);
        a0 = Math.min(a0, x); a1 = Math.max(a1, x); c0 = Math.min(c0, z); c1 = Math.max(c1, z);
      }
      if (a0 > x1 || a1 < x0 || c0 > z1 || c1 < z0) continue;
      const lote = (ciudad.dm[b] & 15) === 3;
      this.mete(this.nueva.casas, Math.max(a0, x0) - 1.9, Math.min(a1, x1) + 1.9, Math.max(c0, z0) - 1.9, Math.min(c1, z1) + 1.9, { b, p, a0, a1, c0, c1, lote });
    }
  },
  arboles(poste, x0, x1, z0, z1) {
    const A = ciudad.arbol, C = ciudad.celdaArbol, { hx, hz } = ciudad.m;
    if (!A || est.arboles === false) return;
    const nx = ciudad.nxArbol, nz = ciudad.nzArbol, lim = (v, n) => clamp(v | 0, 0, n - 1);
    for (let j = lim((z0 + hz) / C, nz); j <= lim((z1 + hz) / C, nz); j++) for (let i = lim((x0 + hx) / C, nx); i <= lim((x1 + hx) / C, nx); i++) for (let k = A.ini[j * nx + i]; k < A.ini[j * nx + i + 1]; k++) {
      if (A.e[k] === 8) continue; // arbusto
      poste(A.x[k], A.z[k], A.y[k], [.20, .24, .34, .24, .20, .14, .45, .14][A.e[k]] * A.s[k]);
    }
  },
  // Piso más alto que se puede alcanzar desde la altura ref: calzada, andén, plaza, tablero de puente o terreno
  piso(x, z, ref, paso = .55) {
    let y = ciudad.suelo(x, z);
    const tope = ref + paso;
    for (const t of this.pisos.get(this.clave(x, z)) || []) {
      const px = x - t.ax, pz = z - t.az, u = (px * t.cz - t.cx * pz) / t.det, v = (t.bx * pz - px * t.bz) / t.det;
      if (u < -.001 || v < -.001 || u + v > 1.001) continue;
      const h = t.ay + u * t.by + v * t.cy;
      if (h > y && h <= (t.lote ? ref + Math.min(paso, .55) + .5 : tope)) y = h;
    }
    return y;
  },
  // Un lote caído se puede cruzar a pie; los vehículos se quedan afuera de su cerramiento
  abierto(b) {
    if (!est.juego && est.modo !== 'despues') return false;
    return typeof ciudad.pasable === 'function' && est.juego ? ciudad.pasable(b) : (ciudad.dm[b] & 15) === 3;
  },
  // Saca un círculo de los obstáculos. Escribe el centro corregido en Choque y devuelve cuánto tuvo que moverlo.
  empuja(x, z, r, y, pie) {
    const X = x, Z = z;
    let hondo = false;
    const aparta = (px, pz, R) => { // empuja lejos de un punto
      const dx = x - px, dz = z - pz, d = Math.hypot(dx, dz);
      if (!(d < R)) return;
      if (d < 1e-4) { x += R; return; }
      x = px + dx / d * R;
      z = pz + dz / d * R;
    };
    const k = this.clave(x, z), C = this.CELDA;
    for (const c of this.casas.get(k) || []) {
      const margen = c.lote && !pie ? .6 : 0, R = r + margen;
      if (x < c.a0 - R || x > c.a1 + R || z < c.c0 - R || z > c.c1 + R) continue;
      if (ciudad.alt[c.b] < y + .4 && !(c.lote && y - ciudad.suelo(x, z) < 2) || c.lote && pie && this.abierto(c.b)) continue;
      const p = c.p, n = p.length;
      let dentro = false, m = 1e9, mx = 0, mz = 0;
      for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
        const ax = p[j], az = p[j + 1], bx = p[i], bz = p[i + 1];
        if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) dentro = !dentro;
        const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = (ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2;
        if (d < m) { m = d; mx = ax + dx * t; mz = az + dz * t; }
      }
      m = Math.sqrt(m);
      if (dentro) {
        hondo = hondo || m > .5;
        const q = (m + R) / (m || 1);
        if (m < 1e-4) continue;
        x += (mx - x) * q;
        z += (mz - z) * q;
      } else if (m < R) aparta(mx, mz, R);
    }
    // muros de los hitos, barandas de puentes y estatuas; se miran las celdas que toca el círculo
    const vistas = new Set([k, this.clave(x - r, z - r), this.clave(x + r, z - r), this.clave(x - r, z + r), this.clave(x + r, z + r)]);
    for (const q of vistas) {
      for (const muro of this.muros.get(q) || []) {
        const m = this.franja(muro, y + (pie ? TREPA + .05 : .55), y + (pie ? 1.7 : 1.5));
        if (!m) continue;
        const dx = m.bx - m.ax, dz = m.bz - m.az, t = clamp(((x - m.ax) * dx + (z - m.az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
        aparta(m.ax + dx * t, m.az + dz * t, r);
      }
      for (const p of this.postes.get(q) || []) if (Math.abs(p.y - y) < 3) aparta(p.x, p.z, p.r + r);
    }
    for (const s of controlJuego.solidos) aparta(s.x, s.z, s.r + r);
    Choque.x = x;
    Choque.z = z;
    Choque.hondo = Choque.hondo || hondo;
    return Math.hypot(x - X, z - Z);
  },
  // Verdadero si el segmento de a hasta b, a esas alturas, queda libre de paredes. Devuelve la fracción libre.
  rayo(ax, ay, az, bx, by, bz) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.ceil(L / .3));
    for (let i = 1; i <= n; i++) {
      const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = ay + (by - ay) * t, b = ciudad.edificioEn(x, z);
      if (b >= 0) {
        const techo = Math.max(ciudad.suelo(x, z) + 1.4, techoAhora(b, est.juego || est.modo === 'despues') + ciudad.cumbre(b, x, z));
        if (y < techo + .25) return (i - 1) / n;
      }
      for (const muro of this.muros.get(this.clave(x, z)) || []) {
        const m = this.franja(muro, y + .16, y + .3); // un murete que apenas roza la mirada no acerca la cámara
        if (!m) continue;
        const dx = m.bx - m.ax, dz = m.bz - m.az, u = clamp(((x - m.ax) * dx + (z - m.az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
        if (Math.hypot(m.ax + dx * u - x, m.az + dz * u - z) < .2) return (i - 1) / n;
      }
    }
    return 1;
  },
};
const Choque = { x: 0, z: 0, hondo: false };

// ---------------------------------------------------------------- estado de la marcha
const Marcha = {
  foco: null, enfoca: false, fk: 0, // persona con la que se conversa: { x, z, baja }
  M: null, P: null, vista: 0, zoom: 1, piso: 0, vx: 0, vz: 0, cg: 0, ci: 10, cd: 4, cy: 0, alza: 0, ux: 0, uz: 0, ex: 0, ez: 0, quietoRaton: 9, golpe: 0,
  tactil: { x: 0, y: 0, gas: 0, freno: 0, corre: false, mano: false, desde: 0, frenaba: false, reversa: false, para: false },
};

// Controles unificados: f adelante/atrás, l izquierda/derecha
function mandos() {
  const q = Marcha.tactil;
  // con un diálogo o el mapa abiertos no se avanza
  const mapa = typeof mapaJuego !== 'undefined' && mapaJuego.abierto;
  if (controlJuego.quieto || mapa || document.body.classList.contains('en-modal')) {
    if (tacto.on) Mando.suelta();
    q.frenaba = q.para = false;
    return { f: 0, l: 0, prisa: false, mano: true };
  }
  const f = eje('w', 'arrowup', 's', 'arrowdown'), l = eje('a', 'arrowleft', 'd', 'arrowright'), pie = est.andar === 'pie';
  // en un vehículo la palanca es el timón; empujada derecho hacia arriba o hacia abajo también acelera o frena, para jugar con una mano
  const empuje = !q.gas && !q.freno && Math.abs(q.y) > .6 && Math.abs(q.y) > Math.abs(q.x) * 1.5 ? Math.sign(q.y) * (Math.abs(q.y) - .2) / .8 : 0;
  // con el dedo, frenar es un pedal: detiene y sostiene. La reversa pide otra pulsación, hecha ya quieto
  const frena = !pie && (q.freno > 0 || empuje < 0);
  if (frena && !q.frenaba) q.reversa = B.v < .4;
  q.frenaba = frena;
  q.para = frena && !q.reversa && f >= 0;
  return {
    f: clamp(f + (pie ? q.y : q.gas - q.freno + empuje), -1, 1),
    l: clamp(l - (pie ? q.x : Math.sign(q.x) * Math.abs(q.x) ** 1.4), -1, 1), // giro fino cerca del centro
    prisa: tec.has('shift') || q.corre || !pie && q.gas > 0 && performance.now() - q.desde > 2500, mano: tec.has(' ') || q.mano, para: q.para,
  };
}

// Choque con los vehículos del tráfico: rectángulos orientados
function empujaTrafico(x, z, r) {
  let tx = x, tz = z;
  ciudad.vehiculosCerca(x, z, r, (cx, cz, s, c, l, a) => {
    const dx = tx - cx, dz = tz - cz, u = dx * s + dz * c, w = dx * c - dz * s, pu = clamp(u, -l, l), pw = clamp(w, -a, a), du = u - pu, dw = w - pw, d = Math.hypot(du, dw);
    if (!(d < r)) return; // dicho así, un vehículo sin posición válida tampoco empuja
    let nu, nw;
    if (d > 1e-4) { nu = pu + du / d * r; nw = pw + dw / d * r; }
    else if (l - Math.abs(u) < a - Math.abs(w)) { nu = (u < 0 ? -1 : 1) * (l + r); nw = w; }
    else { nu = u; nw = (w < 0 ? -1 : 1) * (a + r); }
    tx = cx + nu * s + nw * c;
    tz = cz + nu * c - nw * s;
  });
  Choque.x = tx;
  Choque.z = tz;
  return Math.hypot(tx - x, tz - z);
}

const ESQUINAS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
// Corrige la pose del modo P contra todo lo sólido. Devuelve el desplazamiento total que hizo falta.
function corrige(P) {
  const pie = P === ANDAR.pie, x0 = B.x, z0 = B.z;
  let falta = 0;
  Choque.hondo = false;
  for (let it = 0; it < 5; it++) {
    falta = 0;
    for (const [o, r] of P.c) {
      const g = B.g * rad, s = Math.sin(g), c = Math.cos(g);
      let x = B.x + s * o, z = B.z + c * o;
      const cx = x, cz = z;
      Entorno.empuja(x, z, r, Marcha.piso, pie);
      x = Choque.x;
      z = Choque.z;
      empujaTrafico(x, z, r);
      const dx = Choque.x - cx, dz = Choque.z - cz, d = Math.hypot(dx, dz);
      if (d < 1e-4) continue;
      falta = Math.max(falta, d);
      // una parte del empujón gira el vehículo y el resto lo traslada
      const de = o ? clamp((dx * c - dz * s) * o / (o * o + (P.medio[1] * .75) ** 2), -.05, .05) : 0;
      B.g += de / rad;
      B.x += dx - c * de * o;
      B.z += dz + s * de * o;
    }
    if (P.medio[0] > .6) for (const [m, n] of ESQUINAS) { // los círculos no llegan a las esquinas: sin esto se le metían al carro de al lado
      const g = B.g * rad, s = Math.sin(g), c = Math.cos(g), o = m * (P.medio[1] - .3), e = n * (P.medio[0] - .3), x = B.x + s * o + c * e, z = B.z + c * o - s * e, d = empujaTrafico(x, z, .3);
      if (d < 1e-4) continue;
      const dx = Choque.x - x, dz = Choque.z - z, de = clamp((o * (dx * c - dz * s) - e * (dx * s + dz * c)) / (o * o + e * e + (P.medio[1] * .75) ** 2), -.05, .05);
      falta = Math.max(falta, d);
      B.g += de / rad;
      B.x += dx - (c * o - s * e) * de;
      B.z += dz + (s * o + c * e) * de;
    }
    if (falta < .004) break;
  }
  return { falta, dx: B.x - x0, dz: B.z - z0 };
}
const cabe = (P, x, z, g) => {
  const y = Entorno.piso(x, z, Marcha.piso, 1), s = Math.sin(g * rad), c = Math.cos(g * rad);
  return P.c.every(([o, r]) => Entorno.empuja(x + s * o, z + c * o, r + .05, y, P === ANDAR.pie) < .002);
};

// Avance de un paso corto con choques. Devuelve la fuerza del golpe (m/s perdidos).
function avanza(P, dx, dz, dg) {
  const x = B.x, z = B.z, g = B.g, m = ciudad.m, paso = Math.hypot(dx, dz);
  B.x = clamp(x + dx, -m.hx + 6, m.hx - 6);
  B.z = clamp(z + dz, -m.hz + 6, m.hz - 6);
  B.g = g + dg;
  const q = corrige(P), alto = Entorno.piso(B.x, B.z, Marcha.piso, P === ANDAR.pie ? TREPA : .45);
  // no cae de un tablero ni de un muro de contención
  const cae = Marcha.piso - alto > .85 + paso * 1.3;
  if (q.falta > .06 && !Choque.hondo || cae) {
    B.x = x;
    B.z = z;
    B.g = g;
    return 1;
  }
  Marcha.piso = alto;
  const l = Math.hypot(q.dx, q.dz);
  if (l < .002 || paso < 1e-5) return 0;
  return clamp(-(q.dx * dx + q.dz * dz) / (l * paso), 0, 1); // 1 = choque de frente
}

// ---------------------------------------------------------------- a pie
function camina(dt, q) {
  const P = ANDAR.pie, fuerza = Math.min(1, Math.hypot(q.f, q.l)), enLote = ciudad.edificioEn(B.x, B.z) >= 0;
  const tope = enLote ? 1.1 : q.prisa || Marcha.tactil.corre ? 5.2 : 2.05;
  let metaX = 0, metaZ = 0;
  if (fuerza > .08) {
    const a = Marcha.cg * rad, s = Math.sin(a), c = Math.cos(a), l = Math.hypot(q.f, q.l);
    metaX = (s * q.f + c * q.l) / l * tope * fuerza;
    metaZ = (c * q.f - s * q.l) / l * tope * fuerza;
    const quiere = Math.atan2(metaX, metaZ) / rad, d = vuelta(quiere - B.g), gira = clamp(d, -540 * dt, 540 * dt) * suaviza(14, dt) * 1.4;
    B.g += Math.abs(gira) > Math.abs(d) ? d : gira;
    B.dobla += (clamp(d / 50, -1, 1) - B.dobla) * suaviza(6, dt);
    // para dar media vuelta primero gira y luego avanza
    const listo = clamp(1.25 - Math.abs(d) / 110, .12, 1);
    metaX *= listo;
    metaZ *= listo;
  } else B.dobla *= 1 - suaviza(8, dt);
  const k = suaviza(fuerza > .08 ? 8 : 11, dt);
  Marcha.vx += (metaX - Marcha.vx) * k;
  Marcha.vz += (metaZ - Marcha.vz) * k;
  let v = Math.hypot(Marcha.vx, Marcha.vz);
  const n = Math.max(1, Math.ceil(v * dt / .15)), x0 = B.x, z0 = B.z;
  for (let i = 0; i < n; i++) avanza(P, Marcha.vx * dt / n, Marcha.vz * dt / n, 0);
  // la velocidad visible es la que de verdad se logró: contra un muro no patina
  const real = dt > 0 ? Math.min(v, Math.hypot(B.x - x0, B.z - z0) / dt) : 0;
  B.v += (real - B.v) * suaviza(12, dt);
  if (B.v < .03) B.v = 0;
  B.gas = fuerza;
}

// ---------------------------------------------------------------- sobre ruedas
function conduce(dt, q) {
  const P = Marcha.P, v = ciudad.viaMasCercana(B.x, B.z), enVia = v && v.d < v.w / 2 + 2.2, peso = est.andar === 'volqueta' ? 1 - B.carga * .35 : 1;
  const volcado = est.andar === 'volqueta' && B.vuelca > .05;
  let tope = q.prisa ? P.prisa : P.max;
  if (!enVia) tope = Math.min(tope, est.andar === 'volqueta' ? 5 : 7);
  if (volcado) tope = 1.5;
  let a = 0;
  B.quiere = q.mano ? 0 : Math.sign(q.f); // adelante, atrás o nada: el tráfico le abre campo si no lo deja (movimiento.js)
  B.frena = false;
  if (q.f > 0) a = B.v < -.2 ? P.freno : P.acel * peso * q.f * Math.max(0, 1 - Math.pow(Math.max(0, B.v) / tope, 3)) * (B.v < 2 ? 1 : 1 - .35 * B.v / P.prisa);
  else if (q.f < 0) {
    if (B.v > .25) { a = P.freno * q.f; B.frena = true; }
    else if (q.para) { B.v = 0; B.frena = true; }
    else a = B.v > -P.reversa ? -P.acel * .6 : 0;
  } else a = -Math.sign(B.v) * Math.min(Math.abs(B.v) / Math.max(dt, .001), .55 + Math.abs(B.v) * .09); // motor
  if (B.v > tope) a = Math.min(a, -(B.v - tope) * 1.6 - .8);
  // pendiente: ayuda o cuesta; detenido, el vehículo se sostiene solo
  if (Math.abs(B.v) > .3 || q.f && !q.para) a -= Math.sin(B.cabeceo) * (est.andar === 'bici' ? 3.2 : 2.2) * Math.sign(q.f && Math.abs(B.v) < .3 ? 0 : 1);
  const antes = B.v;
  B.v += a * dt;
  if (antes > 0 && B.v < 0 && (!q.f || q.para)) B.v = 0;
  if (q.mano) { // freno de mano
    const d = P.freno * 1.05 * dt;
    B.v = Math.abs(B.v) <= d ? 0 : B.v - Math.sign(B.v) * d;
    B.frena = true;
  }
  if (!q.f && Math.abs(B.v) < .08) B.v = 0;
  // si hay una persona adelante, frena solo. Al arrancar en reversa, la que está al frente no lo retiene
  const libre = (ciudad.genteDelante ?? 1e3) - .9, invierte = antes >= 0 && B.v < 0;
  if (libre < 25 && !est.vuelo && !invierte) {
    const seguro = libre <= .1 ? 0 : Math.sqrt(2 * P.freno * .8 * libre);
    if (Math.abs(B.v) > seguro) { B.v = Math.sign(B.v) * Math.max(seguro, Math.abs(B.v) - (libre < .8 ? 30 : 12) * dt); B.frena = true; }
  }

  // dirección: el ángulo disponible baja con la velocidad para no volcarse
  const vel = Math.abs(B.v), maximo = Math.min(P.giro * rad, Math.atan(P.lat * P.eje / Math.max(vel * vel, .1)));
  B.dobla += (q.l - B.dobla) * suaviza(q.l ? 5.5 : 8, dt);
  if (Math.abs(B.dobla) < .002) B.dobla = 0;
  let giro = B.dobla * maximo;
  // sin mover el timón, sigue la calle por su carril derecho. Con un vehículo pegado al frente solo se endereza: no se mete contra la fila de al lado
  const pegado = ciudad.alFrente < 5 || ciudad.abre;
  if (v && !q.l && Math.abs(B.dobla) < .2 && B.v > (pegado ? .1 : 2) && v.d < v.w / 2 + 1 && !q.mano) {
    const s = Math.sin(B.g * rad) * v.tx + Math.cos(B.g * rad) * v.tz > 0 ? 1 : -1, lat = carril(v, P);
    const quiere = Math.atan2(v.tx * s, v.tz * s) / rad + (pegado ? 0 : clamp((v.lado * s - lat) * 5, -14, 14)), d = vuelta(quiere - B.g);
    if (Math.abs(d) < 42) giro += clamp(d * rad * P.eje / Math.max(vel, 3) * 1.7, -maximo * .8, maximo * .8);
  }
  B.volante = (B.volante || 0) + (giro - (B.volante || 0)) * suaviza(12, dt);
  // derrape leve con el freno de mano
  const patina = q.mano && vel > 5 && P.eje > 1.2 ? B.dobla * .30 : 0;
  Marcha.derrape = (Marcha.derrape || 0) + (patina - (Marcha.derrape || 0)) * suaviza(patina ? 4 : 5, dt);

  const n = Math.max(1, Math.ceil(vel * dt / .22)), x0 = B.x, z0 = B.z;
  let golpe = 0;
  for (let i = 0; i < n; i++) {
    const h = dt / n, g = B.g * rad, dir = g - Marcha.derrape * .5, w = B.v * Math.tan(B.volante) / P.eje * (1 + Math.abs(Marcha.derrape)) * h;
    // el eje trasero avanza derecho; el centro gira alrededor de él
    const dx = Math.sin(dir) * B.v * h + (Math.sin(g + w) - Math.sin(g)) * P.atras, dz = Math.cos(dir) * B.v * h + (Math.cos(g + w) - Math.cos(g)) * P.atras;
    golpe = avanza(P, dx, dz, w / rad);
    if (golpe > .02) {
      const perdida = Math.abs(B.v) * golpe;
      if (perdida > 1.2 && Marcha.golpe <= 0) {
        sonido.golpe(perdida);
        tacto.vibra(35);
        Marcha.golpe = .45;
        Marcha.sacude = Math.min(1, perdida / 9);
      }
      B.v *= golpe > .8 ? (Math.abs(B.v) > 2 ? -.08 : 0) : 1 - golpe * golpe * .75;
      if (golpe > .8) break;
    }
  }
  // lo que lo aparta de un andén alto o de otro vehículo lo corre de a poco, sin saltos
  const corrido = Math.hypot(B.x - x0, B.z - z0), cabeEn = (vel + 3) * dt;
  if (corrido > cabeEn) { B.x = x0 + (B.x - x0) * cabeEn / corrido; B.z = z0 + (B.z - z0) * cabeEn / corrido; }
  Marcha.golpe -= dt;
  B.gas = q.f > 0 ? q.f : 0;
  B.acel = (B.acel || 0) + (clamp((B.v - antes) / Math.max(dt, .004), -10, 6) - (B.acel || 0)) * suaviza(7, dt);
}
// corrimiento a la derecha del eje para ir por el carril
const carril = (v, P) => v.uni ? Math.max(0, v.w / 2 - Math.max(1.3, P.medio[0] + .55)) * (v.w > 5 ? 1 : 0) : Math.max(v.w / 4, Math.min(v.w / 2 - P.medio[0] - .2, P.medio[0] + .25));

// ---------------------------------------------------------------- pose del modelo sobre el piso
function asienta(dt) {
  const P = Marcha.P, M = Marcha.M, g = B.g * rad, s = Math.sin(g), c = Math.cos(g), pie = est.andar === 'pie';
  const [an, la] = P.medio, l = pie ? .28 : la * .66, a = pie ? .1 : an * .8, h = (o, e) => Entorno.piso(B.x + s * o + c * e, B.z + c * o - s * e, Marcha.piso + Math.sin(B.cabeceo) * o, .5);
  let y, cab, lad = 0;
  if (pie) {
    y = Marcha.piso;
    cab = clamp(Math.atan2(h(l, 0) - h(-l, 0), 2 * l), -.5, .5);
  } else if (an < .5) { // dos ruedas
    const d = h(l, 0), t = h(-l, 0);
    y = (d + t) / 2;
    cab = Math.atan2(d - t, 2 * l);
  } else {
    const di = h(l, a), dd = h(l, -a), ti = h(-l, a), td = h(-l, -a);
    y = (di + dd + ti + td) / 4;
    cab = Math.atan2(di + dd - ti - td, 4 * l);
    lad = Math.atan2(di + ti - dd - td, 4 * a);
  }
  cab = clamp(cab, -.5, .5);
  // se adelanta con la pendiente y luego corrige: sin rezago cuesta arriba ni saltos en los sardineles
  const previo = B.y;
  B.y += B.v * Math.sin(B.cabeceo) * dt;
  B.y = Math.abs(y - B.y) > 2.5 ? y : B.y + (y - B.y) * suaviza(pie ? 14 : 16, dt);
  B.cabeceo += (cab - B.cabeceo) * suaviza(9, dt);
  B.ladeo = (B.ladeo || 0) + (clamp(lad, -.35, .35) - (B.ladeo || 0)) * suaviza(9, dt);
  const giroV = B.v * B.v * Math.tan(B.volante || 0) / (P.eje || 1); // aceleración lateral
  const inclina = est.andar === 'moto' ? clamp(-Math.atan(giroV / 9.8), -.62, .62) : est.andar === 'bici' ? clamp(-Math.atan(giroV / 9.8), -.42, .42) : 0;
  B.incl = (B.incl || 0) + (inclina - (B.incl || 0)) * suaviza(7, dt);
  M.g.position.set(B.x, B.y, B.z);
  if (pie) M.g.rotation.set(0, g, 0, 'YXZ');
  else M.g.rotation.set(-B.cabeceo, g, B.ladeo + B.incl, 'YXZ');
  if (M.cuerpo && an > .5) { // suspensión
    const grande = est.andar === 'volqueta' ? .6 : 1;
    Marcha.bal = (Marcha.bal || 0) + (clamp(giroV * .009, -.05, .05) * grande - (Marcha.bal || 0)) * suaviza(6, dt);
    M.cuerpo.rotation.set(clamp(-B.acel * .0055, -.022, .034) * grande, 0, Marcha.bal);
    M.cuerpo.position.y = Math.abs(B.acel || 0) * -.0012;
  }
  M.material.userData.freno.value += ((B.frena && B.v >= -.1 ? 1 : 0) - M.material.userData.freno.value) * suaviza(18, dt);
  M.posa(dt);
  Marcha.subida = dt > 0 ? (B.y - previo) / dt : 0;
}

// ---------------------------------------------------------------- cámara
const VISTAS = ['detrás', 'cerca', 'primera persona'];
function cambiaVista() {
  Marcha.vista = (Marcha.vista + 1) % VISTAS.length;
  Marcha.zoom = 1;
  Marcha.ci = Marcha.vista === 2 ? Marcha.P.baja || 0 : Marcha.P.cam[2];
  muestraModelo();
}
function acercaCalle(delta) {
  Marcha.zoom = clamp(Marcha.zoom * Math.exp(delta), .55, 1.9);
}
function miraCalle(dx, dy) { // arrastre del puntero, en píxeles
  const primera = Marcha.vista === 2;
  Marcha.quietoRaton = 0;
  if (pt.size === 2) { // dos dedos sobre la imagen: acercan o alejan
    const [a, b] = [...pt.values()], d = Math.max(30, Math.hypot(a[0] - b[0], a[1] - b[1]));
    if (Marcha.pinza) acercaCalle(Math.log(Marcha.pinza / d));
    Marcha.pinza = d;
    return;
  }
  Marcha.pinza = 0;
  // en una pantalla pequeña el mismo gesto recorre menos píxeles
  const k = tacto.on ? .26 * clamp(620 * tacto.k / Math.min(innerWidth, innerHeight), .8, 1.6) / tacto.k : .26;
  if (est.andar === 'pie') Marcha.cg -= dx * k;
  else Marcha.mx = clamp((Marcha.mx || 0) - dx * k, primera ? -125 : -180, primera ? 125 : 180);
  Marcha.ci = clamp(Marcha.ci + dy * k * .62, primera ? -45 : -14, primera ? 45 : 62);
}
function muestraModelo() {
  const M = Marcha.M, dentro = Marcha.vista === 2;
  if (!M) return;
  M.g.visible = !(Marcha.oculta || dentro && est.andar === 'pie');
  M.cabeza.forEach(m => m.visible = !dentro && (m !== M.casco || est.andar !== 'pie' || !!est.juego));
  if (M.cabina) M.cabina.visible = dentro;
}
function camaraCalle(dt) {
  const P = Marcha.P, M = Marcha.M, pie = est.andar === 'pie', primera = Marcha.vista === 2;
  Marcha.quietoRaton += dt;
  if (pt.size) Marcha.quietoRaton = 0;
  if (pt.size < 2) Marcha.pinza = 0;
  // al avanzar, la mirada vuelve despacio al frente
  if (!pie) {
    if (Math.abs(B.v) > 1 && Marcha.quietoRaton > 1.2) Marcha.mx = (Marcha.mx || 0) * (1 - suaviza(1.6, dt));
    Marcha.cg += vuelta(B.g - Marcha.cg) * suaviza(primera ? 30 : 3.6 + Math.abs(B.v) * .12, dt);
  } else {
    // el giro entra y sale poco a poco, sin umbrales que lo corten de golpe
    const d = vuelta(B.g - Marcha.cg), quiere = Marcha.quietoRaton > .7 ? clamp((B.v - .4) / 1.2, 0, 1) * clamp((150 - Math.abs(d)) / 40, 0, 1) : 0;
    Marcha.sigue = (Marcha.sigue || 0) + (quiere - (Marcha.sigue || 0)) * suaviza(5, dt);
    Marcha.cg += d * suaviza(primera ? 2.2 : 1.5, dt) * Math.sin(Math.min(1.57, Math.abs(d) * rad)) ** .5 * Marcha.sigue;
  }
  if (primera) return camaraDentro(dt, P, M, pie);

  // en el teléfono la figura se ve completa y por encima de los botones
  const vertical = innerHeight > innerWidth, aire = !tacto.on ? 1 : !vertical ? 1.14 : pie ? 1.12 : 1.24;
  const cerca = Marcha.vista === 1 ? .66 : 1, quiereD = P.cam[0] * cerca * aire * Marcha.zoom * (1 + Math.min(1, Math.abs(B.v) / 16) * (pie ? .04 : .10));
  const inc = clamp(Marcha.ci + Marcha.alza, -14, 80) * rad, an = (Marcha.cg + (pie ? 0 : Marcha.mx || 0) + 180) * rad, sa = Math.sin(an), ca = Math.cos(an);
  // altura del pivote: acompaña la subida y filtra los sardineles
  const py = B.y + P.cam[1];
  Marcha.cy = Math.abs(py - Marcha.cy) > 4 ? py : Marcha.cy + Marcha.subida * dt * .75 + (py - Marcha.cy) * suaviza(7, dt);
  const h = Math.cos(inc), alto = Math.sin(inc);
  // tres rayos: el centro y los costados de la cámara
  let libre = 1;
  for (const e of [0, .24, -.24]) libre = Math.min(libre, Entorno.rayo(B.x, Marcha.cy, B.z, B.x + sa * h * (quiereD + .4) + ca * e, Marcha.cy + alto * (quiereD + .4), B.z + ca * h * (quiereD + .4) - sa * e));
  const D = Math.max(.35, Math.min(quiereD, libre * (quiereD + .4) - .4));
  // dos miradas más abiertas avisan de la pared que está por aparecer, para acercarse sin saltos
  let aviso = 1;
  for (const e of [.24, -.24]) aviso = Math.min(aviso, Entorno.rayo(B.x, Marcha.cy, B.z, B.x + Math.sin(an + e) * h * quiereD, Marcha.cy + alto * quiereD, B.z + Math.cos(an + e) * h * quiereD));
  const Dm = Math.min(D, quiereD * (.45 + .55 * aviso));
  const previa = Marcha.cd;
  Marcha.cd += (Dm - Marcha.cd) * suaviza(D < Marcha.cd ? 16 : Dm < Marcha.cd ? 5 : 2.4, dt);
  // si lo que aparece es una obra que se levanta, se acerca deprisa pero sin corte
  const subeObra = est.juego && ciudad.O?.anim.size > 0;
  if (Math.min(Marcha.cd, D + .5) < previa) {
    const cd = Math.max(Math.min(Marcha.cd, D + .5), previa - (subeObra ? 9 : 22) * dt);
    // solo corta de golpe si, de otro modo, la cámara quedaría dentro de un edificio
    const b = subeObra ? -1 : ciudad.edificioEn(B.x + sa * h * cd, B.z + ca * h * cd);
    Marcha.cd = b >= 0 && !ciudad.pasable(b) && Marcha.cy + alto * cd < ciudad.alt[b] + ciudad.cumbre(b, B.x + sa * h * cd, B.z + ca * h * cd) ? Math.min(cd, D + .5) : cd;
  }
  // con una pared detrás, sube para seguir viendo
  let falta = clamp(1 - Marcha.cd / quiereD, 0, 1);
  if (Marcha.cd < 1.1) { // pared alta pegada a la espalda: subir no ayuda, se mira al frente
    const s = clamp(Marcha.ci + 46, -14, 80) * rad, r = quiereD + .4, l = Math.cos(s) * r;
    if (Entorno.rayo(B.x, Marcha.cy, B.z, B.x + sa * l, Marcha.cy + Math.sin(s) * r, B.z + ca * l) * r < 1.5) falta = 0;
  }
  Marcha.alza += (falta * falta * 46 - Marcha.alza) * suaviza(3, dt);
  const cx = B.x + sa * h * Marcha.cd, cz = B.z + ca * h * Marcha.cd;
  const minimo = Entorno.piso(cx, cz, Marcha.cy + 1, 0) + .38, cy = Math.max(Marcha.cy + alto * Marcha.cd, minimo);
  // la cámara tiene peso: en un frenazo o un choque se adelanta un poco y vuelve
  const kx = (B.x - (Marcha.bx ?? B.x)) / Math.max(dt, .004), kz = (B.z - (Marcha.bz ?? B.z)) / Math.max(dt, .004), salto = Math.hypot(kx, kz) > 40;
  Marcha.bx = B.x;
  Marcha.bz = B.z;
  if (salto) Marcha.ux = Marcha.uz = Marcha.ex = Marcha.ez = 0;
  else {
    const f = suaviza(12, dt);
    Marcha.ux += (kx - Marcha.ux) * f;
    Marcha.uz += (kz - Marcha.uz) * f;
    Marcha.ex = clamp((Marcha.ex + (Marcha.ux - kx) * dt) * (1 - suaviza(11, dt)), -.45, .45);
    Marcha.ez = clamp((Marcha.ez + (Marcha.uz - kz) * dt) * (1 - suaviza(11, dt)), -.45, .45);
  }
  cam.position.set(cx + Marcha.ex, cy, cz + Marcha.ez);
  if (Marcha.sacude > .01) { // golpe: un solo cabeceo que se apaga
    cam.position.y -= Marcha.sacude * .07;
    Marcha.sacude *= 1 - suaviza(9, dt);
  }
  const ad = pie ? 0 : Math.min(1, P.cam[0] * .12) * Math.cos((Marcha.mx || 0) * rad), g = B.g * rad;
  // en un diálogo se mira entre los dos, y las figuras suben por encima del panel
  const F = Marcha.foco;
  Marcha.fk += ((Marcha.enfoca ? 1 : 0) - Marcha.fk) * suaviza(4, dt);
  const fk = F ? Marcha.fk : 0, fx = fk && (F.x - B.x) * .5 * fk, fz = fk && (F.z - B.z) * .5 * fk;
  cam.lookAt(B.x + Marcha.ex + Math.sin(g) * ad + fx, Marcha.cy, B.z + Marcha.ez + Math.cos(g) * ad + fz);
  if (fk > .001) cam.rotateX(-F.baja * fk);
  Marcha.sube = (Marcha.sube || 0) + ((!tacto.on ? 0 : vertical ? .10 : .035) - (Marcha.sube || 0)) * suaviza(4, dt);
  if (Marcha.sube > .001) cam.rotateX(-Marcha.sube * (1 - fk));
  const tapa = Marcha.cd < (pie ? .85 : P.medio[1] * .55);
  if (tapa !== !!Marcha.oculta) { Marcha.oculta = tapa; muestraModelo(); }
  lente(P.cam[3] + clamp(Math.abs(B.v) - 5, 0, 12) * .75, dt);
}
const ALZA = .5;
const _ojo = new THREE.Vector3(), _hacia = new THREE.Vector3(), _giroOjo = new THREE.Quaternion(), _euler = new THREE.Euler();
function camaraDentro(dt, P, M, pie) {
  if (pie) {
    const paso = reducido ? 0 : Math.min(1, B.v / 2) * .016;
    Marcha.cy = Math.abs(B.y - Marcha.cy) > 3 ? B.y : Marcha.cy + Marcha.subida * dt * .8 + (B.y - Marcha.cy) * suaviza(9, dt);
    const a = (Marcha.cg) * rad;
    cam.position.set(B.x, Marcha.cy + 1.62 + Math.cos((M.fase || 0) * 12.566) * paso, B.z);
    _euler.set(-Marcha.ci * rad, a + Math.PI, 0, 'YXZ');
    cam.quaternion.setFromEuler(_euler);
    return lente(62, dt);
  }
  const ojo = M.ojo || (est.andar === 'moto' ? [0, 1.53, -.12] : [0, 1.60, -.06]);
  _ojo.set(...ojo);
  _ojo.z += (Marcha.alto || 0) * .15;
  M.g.updateMatrixWorld();
  _ojo.applyMatrix4((M.cuerpo && P.medio[0] > .5 ? M.cuerpo : M.g).matrixWorld);
  cam.position.copy(_ojo);
  // con el teléfono vertical, en dos ruedas, la mirada sube para que se vea la calle y no el tanque
  Marcha.alto = (Marcha.alto || 0) + ((tacto.on && innerHeight > innerWidth && P.medio[0] < .5 ? 1 : 0) - (Marcha.alto || 0)) * suaviza(5, dt);
  _euler.set((Marcha.alto * P.baja * ALZA - Marcha.ci) * rad, Math.PI + (Marcha.mx || 0) * rad, 0, 'YXZ');
  // la vista acompaña la pendiente completa y solo parte de la inclinación
  cam.quaternion.setFromEuler(new THREE.Euler(-B.cabeceo * .9, B.g * rad, (B.ladeo + B.incl) * .55, 'YXZ')).multiply(_giroOjo.setFromEuler(_euler));
  lente(66, dt);
}
function lente(fov, dt) {
  const angosta = innerWidth / innerHeight < .8 ? 1.18 : 1;
  cam.fov += (fov * angosta - cam.fov) * suaviza(3, dt);
}

// ---------------------------------------------------------------- luz propia de noche
function alumbraPaso() {
  const n = ciudad.U.uNoche.value, pie = est.andar === 'pie', P = Marcha.P;
  faro.intensity = n > .05 ? n * (pie ? 1.3 : est.andar === 'bici' ? 1.6 : 3.4) : 0;
  if (!faro.intensity) return;
  const g = (pie ? Marcha.cg : B.g + (B.volante || 0) / rad * .5) * rad, s = Math.sin(g), c = Math.cos(g), o = pie ? .25 : P.medio[1], y = B.y + (pie ? 1.25 : Math.min(1.05, P.medio[2] * .55));
  faro.position.set(B.x + s * o, y, B.z + c * o);
  faro.target.position.set(B.x + s * (o + 14), y - (pie ? 2.4 : 1.1) + Math.sin(B.cabeceo) * 14, B.z + c * (o + 14));
  faro.angle = pie ? .42 : .52;
  faro.distance = pie ? 26 : 60;
}

// ---------------------------------------------------------------- cuadro a cuadro (lo llama app.js)
let conJuego = false;
// Un dato inválido de algún objeto vecino no puede dejar la pantalla en negro: se vuelve al último lugar bueno,
// antes de que lo hereden la cámara y la figura
const bien = { x: 0, z: 0, g: 0, piso: 0 };
function afirma() {
  if (Number.isFinite(B.x + B.z + B.g + B.v + B.gas + (B.volante || 0) + Marcha.vx + Marcha.vz + Marcha.piso)) {
    Object.assign(bien, { x: B.x, z: B.z, g: B.g, piso: Marcha.piso });
    return;
  }
  console.warn('Posición inválida: se vuelve al último lugar bueno', est.andar, bien.x, bien.z);
  Object.assign(B, { x: bien.x, z: bien.z, g: bien.g, v: 0, gas: 0, dobla: 0, volante: 0 });
  Object.assign(Marcha, { vx: 0, vz: 0, piso: bien.piso });
}
function recorreCalle(dt) {
  if (!Marcha.M) return;
  Entorno.actualiza(B.x, B.z);
  if (conJuego !== !!est.juego) { // el casco de obra solo se usa en el juego
    conJuego = !!est.juego;
    muestraModelo();
  }
  const q = mandos();
  if (est.andar === 'pie') camina(dt, q);
  else conduce(dt, q);
  afirma();
  asienta(dt);
  camaraCalle(dt);
  alumbraPaso();
  if (tacto.on) Mando.pinta();
  sonido.cuadro(dt);
}

// ---------------------------------------------------------------- entrar, cambiar de modo y salir
function viaCerca(x, z) {
  let puente = null; // si lo más cercano es un puente, se arranca sobre su tablero
  for (const alcance of [2, 6, 20, 60]) {
    const v = ciudad.viaMasCercana(x, z, alcance);
    if (v && !v.br) return v;
    puente = puente || v;
  }
  return puente;
}
// Busca un lugar donde el modo quepa: el pedido, el carril de la vía cercana o un punto libre alrededor
function ubica(modo, x, z, g) {
  const P = ANDAR[modo], prueba = (x, z, g, ref) => {
    Marcha.piso = ref;
    Entorno.actualiza(x, z, true);
    return cabe(P, x, z, g) ? { x, z, g, piso: Entorno.piso(x, z, ref, .6) } : null;
  };
  const suelto = ciudad.suelo(x, z) + .45, dentro = ciudad.edificioEn(x, z) >= 0, v = viaCerca(x, z);
  if (modo === 'pie') {
    if (!dentro) { const p = prueba(x, z, g ?? 0, v?.br && v.d < v.w / 2 ? v.y + .4 : suelto); if (p) return { ...p, g: g ?? orientado(v, x, z, V.g + 180) }; }
    for (let r = 1.5; r < 60; r += 1.5) for (let a = 0; a < 12; a++) {
      const q = a / 12 * 6.283 + r, px = x + Math.sin(q) * r, pz = z + Math.cos(q) * r;
      if (ciudad.edificioEn(px, pz) >= 0) continue;
      if (Math.hypot(px - Entorno.x, pz - Entorno.z) > 25) Entorno.actualiza(px, pz, true);
      Marcha.piso = ciudad.suelo(px, pz) + .45;
      if (cabe(P, px, pz, 0)) return { x: px, z: pz, g: g ?? orientado(v, px, pz, V.g + 180), piso: Entorno.piso(px, pz, Marcha.piso, .6) };
    }
  } else {
    if (!dentro && g !== undefined && v && v.d < v.w / 2 + 3) { const p = prueba(x, z, g, v.br ? v.y + .4 : suelto); if (p) return p; }
    if (v) {
      const rumbo = orientado(v, x, z, g ?? V.g + 180);
      for (let k = 0; k < 40; k++) { // a lo largo de la calle, hacia un lado y otro
        const o = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 5, w = k ? ciudad.viaMasCercana(v.x + v.tx * o, v.z + v.tz * o) : v;
        if (!w || w.br !== v.br || w.w < P.medio[0] * 2 + .4) continue;
        let r = orientado(w, w.x, w.z, rumbo);
        const s = Math.sin(r * rad) * w.tx + Math.cos(r * rad) * w.tz > 0 ? 1 : -1, lat = carril(w, P), px = w.x - w.tz * s * lat, pz = w.z + w.tx * s * lat, p = prueba(px, pz, r, w.br ? w.y + .4 : ciudad.suelo(px, pz) + .45);
        if (p) return p;
      }
    }
  }
  return { x, z, g: g ?? 0, piso: suelto };
}
// rumbo de la vía más parecido al deseado, respetando el sentido único
function orientado(v, x, z, quiere) {
  if (!v) return quiere;
  const a = Math.atan2(v.tx, v.tz) / rad;
  return v.uni || Math.abs(vuelta(a - quiere)) < 90 ? a : a + 180;
}
const AYUDA_ANDAR = {
  pie: 'W A S D para caminar, Mayús para correr. Arrastre para mirar.',
  bici: 'W para pedalear, A y D para girar, S para frenar. Arrastre para mirar.',
  moto: 'W para acelerar, A y D para girar, S para frenar. Espacio: freno de mano. Mayús: más rápido.',
  carro: 'W para acelerar, A y D para girar, S para frenar y retroceder. Espacio: freno de mano.',
  volqueta: 'W para acelerar, A y D para girar, S para frenar y retroceder. Es pesada: frene con tiempo.',
};
const AYUDA_TACTIL = {
  pie: 'Camine con el pulgar LADO y arrastre la imagen para mirar.',
  bici: 'GIRE y pedalee con el botón grande.',
  moto: 'GIRE y acelere con el botón grande.',
  carro: 'GIRE y acelere con el botón grande.',
  volqueta: 'GIRE y acelere con el botón grande. Es pesada: frene con tiempo.',
};
function ayudaDe(modo) {
  if (!tacto.on) return `${AYUDA_ANDAR[modo]} C: cambiar cámara.`;
  const lado = tacto.ajustes.lado === 'derecha' ? 'derecho' : 'izquierdo';
  return AYUDA_TACTIL[modo].replace('GIRE', tacto.ajustes.giro === 'flechas' ? 'Gire con las flechas' : 'Gire con el pulgar LADO').replace('LADO', lado);
}
// Lista de controles del modo, para la pausa: [control, para qué sirve]
function controlesDe(modo) {
  const pie = modo === 'pie', atras = modo === 'carro' || modo === 'volqueta' ? 'Frenar y retroceder' : 'Frenar';
  if (tacto.on) return [
    [!pie && tacto.ajustes.giro === 'flechas' ? 'Flechas' : 'Palanca', pie ? 'Caminar, donde apoye el pulgar' : 'Girar'],
    ...(pie ? [['Correr', 'Un toque lo deja puesto']] : [[modo === 'bici' ? 'Pedalear' : 'Acelerar', 'Manténgalo para ir más rápido'], ['Frenar', 'Detenerse. Ya quieto, púlselo otra vez para retroceder'], ['Freno de mano', 'Parar en seco'], [modo === 'bici' ? 'Timbre' : 'Pito', 'Avisar']]),
    est.juego ? ['Botón grande', 'Hablar y trabajar: se enciende cuando hay algo que hacer'] : ['A la vía', 'Aparece si queda atascado'],
    ['Arrastrar la imagen', 'Mirar alrededor'], ['Dos dedos', 'Acercar o alejar'], ['Tocar un edificio', 'Ver su ficha, si va despacio'], ['Minimapa', 'Abrir el mapa'],
  ];
  return [
    ...(pie ? [['W A S D', 'Caminar'], ['Mayús', 'Correr']] : [['W', modo === 'bici' ? 'Pedalear' : 'Acelerar'], ['A D', 'Girar'], ['S', atras], ['Espacio', 'Freno de mano'], ['Mayús', 'Ir más rápido'], ['P', modo === 'bici' ? 'Timbre' : 'Pito']]),
    ['Arrastrar', 'Mirar alrededor'], ['Rueda', 'Acercar la cámara'], ['C', 'Cambiar cámara'], ['E', est.juego ? 'Hablar y trabajar' : 'Volver a la vía si queda atascado'],
    ['1 a 5', 'Cambiar de vehículo'], ['G', 'Mapa'], ['M', 'Sonido'],
  ];
}
// modo: 'pie' | 'moto' | 'carro' | 'volqueta' | 'bici', o null para volver a la vista del mapa. donde: {x, z, g} opcional.
function andar(modo, donde) {
  modo = ANDAR[modo] ? modo : null;
  if (modo === est.andar && !donde) return;
  const venia = est.andar;
  if (est.vuelo) volar(false);
  anim = null;
  if (typeof cierraFicha === 'function') cierraFicha();
  if (Marcha.M) Marcha.M.g.visible = false;
  if (modo) {
    const libre = venia && !donde, lugar = ubica(modo, donde?.x ?? (libre ? B.x : V.x), donde?.z ?? (libre ? B.z : V.z), donde?.g ?? (libre ? B.g : undefined));
    if (!venia) Marcha.fovMapa = cam.fov;
    const P = Marcha.P = ANDAR[modo], salto = !venia || !!donde || Math.hypot(lugar.x - B.x, lugar.z - B.z) > 12;
    est.andar = modo;
    est.bici = true;
    Marcha.M = modelo(modo);
    Marcha.piso = lugar.piso;
    Object.assign(B, { x: lugar.x, z: lugar.z, g: lugar.g, y: lugar.piso, v: 0, gas: 0, acel: 0, dobla: 0, volante: 0, incl: 0, ladeo: 0, cabeceo: 0, frena: false, o: Marcha.M.g, medio: P.medio });
    Object.assign(Marcha, { vx: 0, vz: 0, mx: 0, derrape: 0, alza: 0, sacude: 0, subida: 0, oculta: false, ci: Marcha.vista === 2 ? P.baja || 0 : P.cam[2], cy: B.y + (Marcha.vista === 2 ? 0 : P.cam[1]) });
    Object.assign(bien, { x: B.x, z: B.z, g: B.g, piso: lugar.piso });
    if (salto) Object.assign(Marcha, { cg: B.g, cd: P.cam[0], zoom: 1, fk: 0 });
    ciudad.despejaTrafico?.(B.x, B.z, 5 + P.medio[1]);
    Entorno.actualiza(B.x, B.z, true);
    for (let i = 0; i < 30; i++) asienta(.05); // la primera imagen ya sale nivelada
    V.x = B.x;
    V.z = B.z;
    sombraP = null;
    document.activeElement?.blur?.();
    muestraModelo();
    if (!est.juego && typeof avisa === 'function') avisa(ayudaDe(modo), 6000, true);
  } else {
    est.andar = null;
    est.bici = false;
    B.o = null;
    B.v = 0;
    Marcha.M = null;
    faro.intensity = 0;
    cam.fov = Marcha.fovMapa || 46;
    sueltaAccion();
    Object.assign(V, { x: B.x, z: B.z, d: 260, g: Marcha.cg + 180, i: 28 });
    sombraP = null;
  }
  const c = document.body.classList;
  c.toggle('bici', !!modo);
  if (modo) document.body.dataset.andar = modo; else delete document.body.dataset.andar;
  const boton = $('bBici');
  if (boton) boton.textContent = modo ? 'Salir' : 'Bicicleta';
  $('bBiciB')?.setAttribute('aria-pressed', !!modo);
  dispatchEvent(new CustomEvent('andar', { detail: { modo } }));
}
// Altura del piso visible (calzada, andén, plaza o terreno), precisa a menos de 40 m de quien recorre
function pisoCalle(x, z) { return Entorno.piso(x, z, ciudad.suelo(x, z) + .3, .6); }
Marcha.entorno = Entorno;
const vistaDentro = () => est.bici && Marcha.vista === 2;
// Envoltura para el código que solo conoce la bicicleta
const bici = on => andar(on ? 'bici' : null);

// ---------------------------------------------------------------- tecla E y botón Acción
function pulsaAccion() {
  if (controlJuego.accion || !est.bici) return;
  controlJuego.accion = true;
  dispatchEvent(new CustomEvent('accion', { detail: { baja: true } }));
}
function sueltaAccion() {
  if (!controlJuego.accion) return;
  controlJuego.accion = false;
  dispatchEvent(new CustomEvent('accion', { detail: { baja: false } }));
}
// Teclas propias de la calle. Devuelve verdadero si la tecla quedó atendida.
function teclaCalle(e, k) {
  if (!est.bici) return false;
  if (k === ' ') {
    if (e.target.matches?.('button,a,[role=button]')) return false;
    e.preventDefault();
    return true;
  }
  if (k === 'e') { if (!e.repeat) pulsaAccion(); return true; }
  if (e.repeat) return false;
  if (k === 'c') { cambiaVista(); return true; }
  if (k === 'm') { sonido.alterna(); return true; }
  if (k === 'p') { if (est.andar !== 'pie') sonido.pito(true); return true; }
  if (k === 'b') { // en el juego se cambia con las teclas 1 a 5
    if (est.juego || document.body.classList.contains('en-modal') || mapaJuego.abierto) return true;
    if (est.andar === 'bici') andar(null);
    else juego.cambia('bici');
    return true;
  }
  return k === 'n' || k === 'v'; // norte y vista 2D son del mapa
}
addEventListener('keyup', e => {
  const k = e.key.toLowerCase();
  if (k === 'e') sueltaAccion();
  if (k === 'p') sonido.pito(false);
});
addEventListener('blur', () => {
  sueltaAccion();
  sonido.pito(false);
});

// ---------------------------------------------------------------- controles táctiles
// Palanca que nace bajo el pulgar, flechas opcionales para el volante y botones según el modo.
// Mando.accion(e) rotula el botón principal: { texto, icono, sostenida } o null. Mando.avance(0..1) llena su anillo.
const Mando = (() => {
  const css = document.createElement('style');
  css.textContent = `
#mando { position: fixed; inset: 0; z-index: 4; pointer-events: none; display: none; --il: max(14px, calc(env(safe-area-inset-left, 0px) + 6px)); --ir: max(14px, calc(env(safe-area-inset-right, 0px) + 6px)); --ib: calc(18px + env(safe-area-inset-bottom, 0px)); --pal: 124px; }
body.bici.tactil:not(.limpia):not(.en-modal):not(.en-mapa) #mando { display: block; }
#mando, #mando * { touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }
#mandoZona { position: absolute; left: 0; bottom: 0; width: 48%; height: 45%; pointer-events: auto; }
#mandoPalanca { position: absolute; left: var(--il); bottom: var(--ib); width: var(--pal); height: var(--pal); border-radius: 50%; background: #1020288c; box-shadow: inset 0 0 0 2px #ffffffb3, 0 1px 10px #0003; }
#mandoPalanca.activa { background: #102028a6; }
#mandoPalanca::after { content: attr(data-r); position: absolute; inset: auto 0 15px; text-align: center; font: 650 12px/1 Archivo, "Segoe UI", system-ui, sans-serif; color: #fff; text-shadow: 0 1px 3px #000a; }
#mandoPalanca.activa::after { opacity: 0; }
/* los anillos van en trazos: conic-gradient detenía la imagen la primera vez que se pintaba */
#mandoPalanca .anillo { position: absolute; left: 9px; top: 9px; width: calc(100% - 18px); height: calc(100% - 18px); fill: none; stroke: #fffc; stroke-width: 3.6; stroke-dasharray: 24 66; stroke-dashoffset: 12; pointer-events: none; }
#mandoPomo { position: absolute; left: 50%; top: 50%; width: 54px; height: 54px; margin: -27px 0 0 -27px; border-radius: 50%; background: #fbfcfcee; box-shadow: 0 2px 8px #0006; will-change: transform; }
#mandoFlechas { position: absolute; left: var(--il); bottom: var(--ib); display: none; gap: 9px; pointer-events: auto; }
.mb { --x: 0px; --y: 0px; --d: 60px; position: absolute; right: calc(var(--ir) + var(--x)); bottom: calc(var(--ib) + var(--y)); width: var(--d); height: var(--d); border-radius: 50%; display: grid; place-content: center; justify-items: center; gap: 1px; color: #fff; background: #102028bd; box-shadow: inset 0 0 0 1.5px #ffffff66, 0 2px 9px #0004; font: 650 12px/1.08 Archivo, "Segoe UI", system-ui, sans-serif; pointer-events: auto; text-align: center; }
.mb svg { width: 26px; height: 26px; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; pointer-events: none; display: block; }
.mb.activo { background: #0b6f87; }
#mandoFlechas .mb { position: relative; right: auto; bottom: auto; --d: min(78px, calc((100vw / var(--k, 1) - 212px) / 2)); }
#mandoFlechas svg { width: 34px; height: 34px; }
#mandoGas, #mandoFreno { font-size: 12.5px; }
#mandoGas { --d: 84px; }
#mandoGas svg { width: 32px; height: 32px; }
#mandoFreno { --d: 70px; --x: 94px; }
#mandoCorre { --d: 74px; --x: 5px; }
#mandoAccion { --d: 84px; --y: 94px; font-size: 13.5px; background: #1020288c; color: #ffffffb8; }
#mandoAccion small { font: 500 11px/1 Archivo, "Segoe UI", system-ui, sans-serif; }
#mandoAccion small:empty { display: none; }
#mandoAccion.puede { background: #14805f; color: #fff; box-shadow: inset 0 0 0 2px #fff, 0 0 0 5px #14805f59, 0 2px 12px #0005; }
#mandoAccion.puede.activo { background: #0e6a4e; }
#mandoAccion .anillo { position: absolute; left: -8px; top: -8px; width: calc(var(--d) + 16px); height: calc(var(--d) + 16px); fill: none; stroke-width: 6; stroke-linecap: butt; transform: rotate(-90deg); opacity: 0; }
#mandoAccion .anillo circle { stroke: #ffffff38; }
#mandoAccion .anillo circle + circle { stroke: #fff; stroke-dasharray: var(--p, 0) 2; }
#mandoAccion.llena .anillo { opacity: 1; }
#mandoMano { --d: 66px; --x: 9px; --y: 192px; font-size: 11.5px; }
#mandoMano svg { width: 21px; height: 21px; }
#mandoPito { --d: 58px; --x: 13px; --y: 268px; }
#mandoCamara { --d: 58px; --x: 13px; --y: 336px; font-size: 11.5px; }
#mandoPito svg, #mandoCamara svg { width: 23px; height: 23px; }
body[data-andar=pie] :is(#mandoGas, #mandoFreno, #mandoMano, #mandoPito), body:not([data-andar=pie]) #mandoCorre { display: none; }
body[data-andar=pie] #mandoAccion { --y: 86px; }
body[data-andar=pie] #mandoCamara { --y: 184px; }
body:not(.juego) #mandoAccion:not(.puede) { display: none; }
body.flechas:not([data-andar=pie]) :is(#mandoZona, #mandoPalanca) { display: none; }
body.flechas:not([data-andar=pie]) #mandoFlechas { display: flex; }
#vehiculos { transition: opacity .15s; }
#vehiculos.abierto ~ #mando :is(#mandoAccion, #mandoMano, #mandoCamara) { opacity: 0; pointer-events: none; }
body.con-palanca #vehiculos:not(.abierto) { opacity: .25; }
body.zurdo #mandoZona { left: auto; right: 0; }
body.zurdo :is(#mandoPalanca, #mandoFlechas) { left: auto; right: var(--ir); }
body.zurdo #mandoBotones .mb { right: auto; left: calc(var(--il) + var(--x)); }
/* La primera vez, el mando que hay que usar se mueve y late hasta que se usa */
@keyframes mandoLate { from { box-shadow: inset 0 0 0 2px #fff, 0 0 0 0 #ffffffd9; } 70%, to { box-shadow: inset 0 0 0 2px #fff, 0 0 0 18px #fff0; } }
@keyframes mandoSube { 0%, 25%, 90%, to { transform: none; } 45%, 70% { transform: translateY(-26px); } }
@keyframes mandoLados { 0%, 15%, 50%, 90%, to { transform: none; } 25%, 40% { transform: translateX(-24px); } 65%, 80% { transform: translateX(24px); } }
body.nuevo-palanca #mandoPalanca:not(.activa), body.nuevo-gas #mandoGas:not(.activo), body.nuevo-accion #mandoAccion.puede:not(.activo) { animation: mandoLate 1.5s ease-out infinite; }
body.nuevo-palanca #mandoPalanca:not(.activa) #mandoPomo { animation: mandoLados 3s ease-in-out infinite; }
body.nuevo-palanca[data-andar=pie] #mandoPalanca:not(.activa) #mandoPomo { animation-name: mandoSube; animation-duration: 1.8s; }
@media (prefers-reduced-motion: reduce) {
  #mandoPalanca, #mandoPomo, #mandoGas, #mandoAccion { animation: none !important; }
  body.nuevo-palanca #mandoPalanca:not(.activa), body.nuevo-gas #mandoGas:not(.activo) { box-shadow: inset 0 0 0 2px #fff, 0 0 0 5px #ffffff8c; }
}
@media (max-height: 500px) {
  #mando { --ib: calc(14px + env(safe-area-inset-bottom, 0px)); --pal: 112px; }
  #mandoZona { width: 44%; height: 66%; }
  #mandoGas { --d: 78px; }
  #mandoFreno { --d: 66px; --x: 88px; }
  #mandoAccion, body[data-andar=pie] #mandoAccion { --d: 76px; --y: 86px; font-size: 13px; }
  #mandoCorre { --d: 68px; --x: 4px; }
  body[data-andar=pie] #mandoAccion { --y: 78px; }
  #mandoMano { --d: 62px; --x: 162px; --y: 2px; font-size: 11px; }
  #mandoPito { --d: 54px; --x: 90px; --y: 80px; }
  #mandoCamara, body[data-andar=pie] #mandoCamara { --d: 56px; --x: 153px; --y: 74px; font-size: 11px; }
  body[data-andar=pie] #mandoCamara { --x: 90px; --y: 91px; }
  body.flechas #mandoFlechas .mb { --d: 74px; }
}
/* vertical y bajito, o con la barra del navegador a la vista: Pito y Cámara pasan a una segunda columna */
@media (max-width: 640px) and (min-height: 501px) and (max-height: 680px) {
  body:not([data-andar=pie]) #mandoPito { --x: 100px; --y: 92px; }
  body:not([data-andar=pie]) #mandoCamara { --x: 100px; --y: 158px; }
  #vehiculos.abierto ~ #mando #mandoPito { opacity: 0; pointer-events: none; }
}
@media (min-width: 700px) and (min-height: 700px) {
  #mando { --il: 24px; --ir: 24px; --ib: 28px; --pal: 148px; }
  #mandoPomo { width: 64px; height: 64px; margin: -32px 0 0 -32px; }
  #mandoPalanca::after { bottom: 20px; font-size: 13px; }
}`;
  document.head.append(css);
  const ICO = {
    mano: '<path d="M8 12V6.2a1.5 1.5 0 0 1 3 0V11m0-1V4.8a1.5 1.5 0 0 1 3 0V11m0-4.2a1.5 1.5 0 0 1 3 0V14c0 4-2 6.5-5.5 6.5-3 0-4.2-1.5-5.5-4L4.5 13.6c-.8-1.6 1-2.6 2-1.3L8 14"/>',
    habla: '<path d="M4.5 5.5h15v10h-8.5L6.5 19.5v-4h-2z"/><path d="M8.5 9h7M8.5 12h4.5"/>',
    recoge: '<path d="M12 3.5v8M8.5 8.3 12 11.8l3.5-3.5M4.5 13v6.5h15V13"/>',
    entrega: '<path d="M12 12V4M8.5 7.3 12 3.8l3.5 3.5M4.5 13v6.5h15V13"/>',
    ojo: '<path d="M2.8 12S6 5.8 12 5.8 21.2 12 21.2 12 18 18.2 12 18.2 2.8 12 2.8 12z"/><circle cx="12" cy="12" r="2.7"/>',
    pala: '<path d="M13 11 20 4M17.5 3.5l3 3M10.5 9.5l4 4-4.5 5c-2 2-5 2.5-6.5 2 -.5-1.5 0-4.5 2-6.5z"/>',
    martillo: '<path d="M4 20 13 11M11 5.5l3.5-2 6 6-2 3.5-2.5-1-2.5 2.5-3.5-3.5 2-2.5z"/>',
    siembra: '<path d="M12 20v-8M12 13c0-4-2.5-6-7-6 0 4 2.5 6 7 6zM12 11c0-3.5 2.5-6 7-6 0 4-2.5 6-7 6zM6.5 20h11"/>',
    silla: '<path d="M7 3.5v9.5h9.5M7 13v7M16.5 13v7M7 16.5h9.5M16.5 9.5V13M12 9.5h4.5"/>',
    vuelta: '<path d="M8.5 4.5 4.5 8.5l4 4M4.5 8.5H14a5.5 5.5 0 0 1 0 11H8"/>',
  };
  const boton = (id, nombre, dibujo, rotulo) => `<button type="button" class="mb" id="${id}" aria-label="${nombre}"><svg viewBox="0 0 24 24" aria-hidden="true">${dibujo}</svg>${rotulo ? `<span>${rotulo}</span>` : ''}</button>`;
  const caja = document.createElement('div');
  caja.id = 'mando';
  caja.innerHTML = `<div id="mandoZona"></div><div id="mandoPalanca" role="img" aria-label="Palanca de movimiento"><svg class="anillo" viewBox="0 0 106 106" aria-hidden="true"><circle cx="53" cy="53" r="51" pathLength="360"/></svg><div id="mandoPomo"></div></div>
    <div id="mandoFlechas">${boton('mandoIzq', 'Girar a la izquierda', '<path d="M15 5l-7 7 7 7"/>')}${boton('mandoDer', 'Girar a la derecha', '<path d="M9 5l7 7-7 7"/>')}</div>
    <div id="mandoBotones">
    ${boton('mandoCamara', 'Cambiar cámara', '<path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.4"/>', 'Cámara')}
    ${boton('mandoPito', 'Pito', '<path d="M4 10v4h3l7 4.5v-13L7 10zM17.5 9a4.3 4.3 0 0 1 0 6"/>', 'Pito')}
    ${boton('mandoMano', 'Freno de mano', '<circle cx="12" cy="12" r="8.5"/><path d="M10 16.5v-9h2.8a2.6 2.6 0 0 1 0 5.2H10"/>', 'Freno<br>de mano')}
    <button type="button" class="mb" id="mandoAccion" aria-label="Acción"><svg viewBox="0 0 24 24" aria-hidden="true">${ICO.mano}</svg><span>Acción</span><small></small><svg class="anillo" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46.5"/><circle cx="50" cy="50" r="46.5" pathLength="1"/></svg></button>
    ${boton('mandoFreno', 'Frenar', '<path d="M12 5v14M6 13l6 6 6-6"/>', 'Frenar')}
    ${boton('mandoGas', 'Acelerar', '<path d="M12 19V5M6 11l6-6 6 6"/>', 'Acelerar')}
    ${boton('mandoCorre', 'Correr', '<path d="M6 6l6 6-6 6M13 6l6 6-6 6"/>', 'Correr')}</div>`;
  document.body.append(caja);

  const q = Marcha.tactil, zona = $('mandoZona'), pal = $('mandoPalanca'), pomo = $('mandoPomo'), quieto = [];
  const activa = (id, si) => $(id).classList.toggle('activo', si);
  // iOS: sin esto, tocar cerca del borde vuelve a la página anterior y mantener pulsado abre la lupa
  caja.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  caja.addEventListener('contextmenu', e => e.preventDefault());
  // Dedos que hay de verdad en la pantalla: si al navegador se le pierde un «levantar», ningún botón queda sordo
  const vivos = new Set();
  addEventListener('pointerdown', e => {
    if (e.isPrimary) vivos.clear();
    vivos.add(e.pointerId);
  }, true);
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => vivos.delete(e.pointerId), true);
  // Un botón que sigue a su propio dedo. mueve recibe el evento mientras esté pulsado
  function sigue(o, baja, sube, mueve) {
    let dedo = null;
    const suelta = e => {
      if (dedo === null || e && e.pointerId !== dedo) return;
      dedo = null;
      sube();
    };
    o.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (e.button > 0 || dedo !== null && vivos.has(dedo)) return;
      suelta();
      dedo = e.pointerId;
      try { o.setPointerCapture(dedo); } catch (x) { /* el dedo ya se levantó */ }
      baja(e);
    });
    o.addEventListener('click', e => { // teclado o lector de pantalla: clic sin dedo
      if (e.detail || dedo !== null) return;
      baja(e);
      setTimeout(sube, 90);
    });
    if (mueve) o.addEventListener('pointermove', e => { if (e.pointerId === dedo) mueve(e); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) o.addEventListener(n, suelta);
    quieto.push(() => suelta());
  }

  // palanca: su centro queda donde se apoya el pulgar y lo acompaña si se pasa del borde
  let cx = 0, cy = 0, ox = 0, oy = 0, R = 60;
  const lleva = e => {
    let x = e.clientX - cx, y = e.clientY - cy;
    const l = Math.hypot(x, y);
    if (l > R) {
      cx += x - x / l * R;
      cy += y - y / l * R;
      x *= R / l;
      y *= R / l;
    }
    const k = Math.hypot(x, y) / R, fuerza = clamp((k - .13) / .77, 0, 1) / (k || 1);
    q.x = x / R * fuerza;
    q.y = -y / R * fuerza;
    pal.style.transform = `translate(${(cx - ox) / tacto.k}px,${(cy - oy) / tacto.k}px)`;
    pomo.style.transform = `translate(${x * .72 / tacto.k}px,${y * .72 / tacto.k}px)`;
  };
  sigue(zona, e => {
    pal.style.transform = '';
    const r = pal.getBoundingClientRect(), m = 8;
    R = r.width / 2 || 60;
    ox = r.left + R;
    oy = r.top + R;
    cx = clamp(e.clientX, R + m, innerWidth - R - m);
    cy = clamp(e.clientY, R + m, innerHeight - R - m);
    pal.classList.add('activa');
    document.body.classList.add('con-palanca'); // el botón de vehículo se aparta mientras tanto
    lleva(e);
  }, () => {
    q.x = q.y = 0;
    pal.style.transform = pomo.style.transform = '';
    pal.classList.remove('activa');
    document.body.classList.remove('con-palanca');
  }, lleva);

  // parejas: el dedo puede pasar de un botón al otro sin levantarse
  function pareja(a, b, pon) {
    const cual = e => {
      const lejos = o => { const r = $(o).getBoundingClientRect(); return Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) / r.width; };
      return lejos(a) <= lejos(b) ? a : b;
    };
    let va = null;
    const cambia = n => {
      if (n === va) return;
      va = n;
      activa(a, n === a);
      activa(b, n === b);
      pon(n === a, n === b);
      if (n) tacto.vibra(8);
    };
    for (const o of [a, b]) sigue($(o), () => cambia(o), () => cambia(null), e => cambia(cual(e)));
  }
  pareja('mandoGas', 'mandoFreno', (gas, freno) => {
    if (gas && !q.gas) q.desde = performance.now();
    q.gas = +gas;
    q.freno = +freno;
  });
  pareja('mandoIzq', 'mandoDer', (izq, der) => q.x = der - izq);

  sigue($('mandoAccion'), () => { activa('mandoAccion', true); if (lista) { tacto.vibra(10); aprende('accion', true, 0); } pulsaAccion(); }, () => { activa('mandoAccion', false); sueltaAccion(); });
  sigue($('mandoMano'), () => { activa('mandoMano', q.mano = true); tacto.vibra(8); }, () => activa('mandoMano', q.mano = false));
  sigue($('mandoPito'), () => { activa('mandoPito', true); sonido.pito(true); }, () => { activa('mandoPito', false); sonido.pito(false); });
  sigue($('mandoCamara'), () => { activa('mandoCamara', true); cambiaVista(); tacto.vibra(8); }, () => activa('mandoCamara', false));
  // Correr: un toque lo deja puesto; mantenerlo pulsado corre solo mientras tanto
  let desde = 0, estaba = false;
  const corre = si => { q.corre = si; activa('mandoCorre', si); $('mandoCorre').setAttribute('aria-pressed', si); };
  sigue($('mandoCorre'), () => { desde = performance.now(); estaba = q.corre; corre(true); tacto.vibra(8); }, () => corre(performance.now() - desde < 280 && !estaba));

  // Mandos que la persona ya usó. Los demás se señalan solos en la pantalla
  const APRENDIDO = 'pereira-renace.mandos', MANDOS = ['palanca', 'gas', 'accion'], sabe = new Set(), usa = {};
  try { for (const k of JSON.parse(localStorage.getItem(APRENDIDO)) || []) sabe.add(k); } catch (e) { /* sin almacenamiento */ }
  const pintaNuevo = () => { for (const k of MANDOS) document.body.classList.toggle('nuevo-' + k, !sabe.has(k)); };
  pintaNuevo();
  function aprende(k, usando, rato = 450) {
    if (sabe.has(k)) return;
    const t = performance.now();
    if (!usando) { usa[k] = 0; return; }
    if (!usa[k]) usa[k] = t;
    if (t - usa[k] < rato) return;
    sabe.add(k);
    pintaNuevo();
    try { localStorage.setItem(APRENDIDO, JSON.stringify([...sabe])); } catch (e) { /* sin almacenamiento */ }
  }

  let firma = '', lista = false, lleno = -1, modoAntes = null;
  const yo = {
    ICO,
    accion(e) {
      const f = e ? e.texto + e.sostenida : '';
      if (f === firma) return;
      firma = f;
      const b = $('mandoAccion');
      if (e && !lista) tacto.vibra(14);
      lista = !!e;
      b.classList.toggle('puede', lista);
      b.querySelector('svg').innerHTML = ICO[e?.icono] || document.getElementById('i-' + e?.icono)?.innerHTML || ICO.mano;
      b.querySelector('span').textContent = e?.texto || 'Acción';
      b.querySelector('small').textContent = e?.sostenida ? 'mantenga' : '';
      b.setAttribute('aria-label', e ? e.texto + (e.sostenida ? ', mantenga pulsado' : '') : 'Acción');
    },
    avance(p) {
      if (p === lleno) return;
      lleno = p;
      $('mandoAccion').classList.toggle('llena', p > 0);
      $('mandoAccion').style.setProperty('--p', p.toFixed(3));
    },
    suelta() { for (const f of quieto) f(); },
    // El freno dice lo que va a pasar: frenar o, ya detenido, dar reversa
    pinta() {
      aprende('palanca', Math.hypot(q.x, q.y) > .3);
      aprende('gas', q.gas > 0);
      const atras = !q.para && (Math.abs(B.v) < .4 && !q.gas || B.v < -.1), t = !atras ? 'Frenar' : est.andar === 'carro' || est.andar === 'volqueta' ? 'Reversa' : 'Atrás', b = $('mandoFreno').lastChild;
      if (b.textContent === t) return;
      b.textContent = t;
      $('mandoFreno').setAttribute('aria-label', t);
    },
  };
  addEventListener('andar', () => {
    if (est.andar === modoAntes) return; // solo cambió de lugar: el dedo sigue puesto y sigue valiendo
    modoAntes = est.andar;
    yo.suelta();
    corre(false);
    pal.dataset.r = est.andar === 'pie' ? 'Caminar' : 'Girar';
    pal.setAttribute('aria-label', est.andar === 'pie' ? 'Palanca para caminar' : 'Palanca para girar');
    const t = est.andar === 'bici' ? 'Pedalear' : 'Acelerar';
    $('mandoGas').lastChild.textContent = t;
    $('mandoGas').setAttribute('aria-label', t);
    $('mandoPito').lastChild.textContent = est.andar === 'bici' ? 'Timbre' : 'Pito';
    $('mandoPito').setAttribute('aria-label', est.andar === 'bici' ? 'Timbre' : 'Pito');
  });
  addEventListener('mando', yo.suelta);
  addEventListener('blur', yo.suelta);
  document.addEventListener('visibilitychange', yo.suelta);
  return yo;
})();

return { andar, bici, recorreCalle, teclaCalle, miraCalle, acercaCalle, cambiaVista, vistaDentro, pisoCalle, ayudaDe, controlesDe, Marcha, Mando };
})();
