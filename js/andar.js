// Recorrer la ciudad a nivel de calle: a pie, en bicicleta, moto, carro o volqueta.
// Entorno sólido, conducción, cámara, controles táctiles y cambio de modo.
'use strict';
// accion: verdadero mientras se mantiene E o el botón Acción. quieto: congela los controles (diálogos, mapa abierto).
// solidos: círculos {x, z, r} que otros módulos agregan para que no se atraviesen.
const controlJuego = { accion: false, quieto: false, solidos: [] };

const { andar, bici, recorreCalle, FISICA, teclaCalle, miraCalle, acercaCalle, cambiaVista, vistaDentro, pisoCalle, ayudaDe, controlesDe, Marcha, Mando } = (() => {
// medio: [medio ancho, medio largo, alto, farolas]. c: círculos de choque [adelante, radio]. Lo que mueve a cada vehículo está en manejo.js
// baja: inclinación de la mirada en primera persona; cam: [distancia, altura del pivote, inclinación, ángulo de visión]
const ANDAR = {
  pie: { medio: [.3, .3, 1.75, false], c: [[0, .33]], cam: [3.5, 1.42, 9, 52] },
  bici: { medio: [.3, .85, 1.7, true], c: [[.5, .3], [-.5, .3]], cam: [4.3, 1.45, 9, 52], baja: 20 },
  moto: { medio: [.38, 1.02, 1.6, true], c: [[.62, .36], [-.55, .36]], cam: [4.7, 1.5, 10, 54], baja: 17 },
  carro: { medio: [.86, 2.21, 1.46, true], c: [[1.42, .87], [.48, .87], [-.48, .87], [-1.42, .87]], cam: [6.4, 1.45, 12, 54], baja: 2 },
  volqueta: { medio: [1.18, 3.1, 2.8, true], c: [[2.05, 1.16], [.75, 1.16], [-.6, 1.16], [-1.95, 1.16]], cam: [10.2, 2.5, 13, 54], baja: 7 },
};
for (const m of ['bici', 'moto', 'carro', 'volqueta']) ANDAR[m].F = Manejo.FICHA[m];
// a pie se sube cualquier escalón que también se pueda bajar: así nadie queda atrapado entre un andén alto y un muro
const TREPA = .85;
const suaviza = (k, dt) => 1 - Math.exp(-dt * k);
const vuelta = g => ((g % 360) + 540) % 360 - 180;

// ---------------------------------------------------------------- entorno sólido alrededor de quien recorre
// Reúne en una rejilla pequeña el piso (calzadas, andenes, plazas, tableros) y los obstáculos cercanos.
// metros que un punto está por fuera de la calzada más cercana
const fueraDeVia = (x, z) => { const v = ciudad.viaMasCercana(x, z); return v ? Math.max(0, v.d - v.w / 2) : 1e3; };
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
    if (!g.boundingBox || g.userData.cubetas || !Number.isFinite(g.boundingBox.max.x)) g.computeBoundingBox(); // si la malla cambió o se midió vacía, la caja ya no sirve
    const b = g.boundingBox, L = 48;
    if (!firma || !Number.isFinite(b.max.x - b.min.x + b.max.z - b.min.z)) return g.userData.cubetas = { firma, nx: 0, nz: 0, L, x: 0, z: 0, ini: new Uint32Array(1), lista: new Uint32Array(0) }; // sin nada adentro
    const P = g.attributes.position.array, I = g.index?.array, n = firma / 3 | 0;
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
    const K = ciudad.capas, sirve = m => m.isMesh && !m.isInstancedMesh && m.visible && m.geometry?.attributes.position?.count;
    const l = [...(K.vias || []), ...(K.hitos || [])].filter(m => sirve(m) && (m.parent !== ciudad.antes || est.modo === 'antes' && !est.juego) && (m.parent !== ciudad.despues || est.juego || est.modo !== 'antes'));
    if (ciudad.matLote) for (const m of K.edificios) if (m.material === ciudad.matLote && sirve(m)) l.push(m);
    return l;
  },
  // Renueva la rejilla al avanzar. El trabajo se reparte en varios cuadros y se cambia de una vez al terminar.
  actualiza(x, z, forzar, y = Marcha.piso) {
    const t = performance.now(), veloz = forzar || est.andar === 'pie' ? 0 : clamp((Math.abs(B.v) - 8) / 20, 0, 1);
    if (veloz) { // de prisa se arma con el centro adelante, para que lo sólido esté listo antes de llegar
      const d = Math.sign(B.v) * veloz * 16;
      x += Math.sin(B.g * rad) * d;
      z += Math.cos(B.g * rad) * d;
    }
    const lejos = Math.hypot(x - this.x, z - this.z);
    if (forzar || lejos > this.RADIO - 12) {
      this.obra = this.junta(x, z, y);
      while (!this.obra.next().done);
      this.obra = null;
      return;
    }
    // también se renueva cada tanto en el juego, porque la obra cambia los lotes
    if (!this.obra && (lejos > 9 || Math.abs(y - this.y) > 4 || est.juego && t - this.t > 2500)) this.obra = this.junta(x, z, y);
    if (!this.obra) return;
    do if (this.obra.next().done) { this.obra = null; return; } while (performance.now() - t < 1.2 + veloz * 1.3);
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
    // y uno largo que baja con la calle (el sardinel de una cuadra) solo mide lo que mide donde se toca
    if (y1 - y0 > 2 || y1 - y0 > .3 && Math.hypot(d[2] - d[0], d[3] - d[1]) > 1.5) muro.t = [[ax, ay, az], [bx, by, bz], [cx, cy, cz]];
    recorta(this.nueva.muros, muro);
  },
  // Parte de un muro que queda entre dos alturas, como segmento en planta; null si no hay
  franja(m, y0, y1) {
    if (m.y1 < y0 || m.y0 > y1) return null;
    if (!m.t) return m;
    const l = this.corte, f = this.trozo;
    let n = 0;
    for (let i = 0; i < 3; i++) {
      const a = m.t[i], b = m.t[(i + 1) % 3];
      if (a[1] >= y0 && a[1] <= y1) { l[n++] = a[0]; l[n++] = a[2]; }
      for (let j = 0; j < 2; j++) {
        const k = ((j ? y1 : y0) - a[1]) / (b[1] - a[1]);
        if (k >= 0 && k <= 1) { l[n++] = a[0] + (b[0] - a[0]) * k; l[n++] = a[2] + (b[2] - a[2]) * k; }
      }
    }
    let largo = -1;
    for (let i = 0; i < n; i += 2) for (let j = i + 2; j < n; j += 2) {
      const d = Math.hypot(l[i] - l[j], l[i + 1] - l[j + 1]);
      if (d > largo) { largo = d; f.ax = l[i]; f.az = l[i + 1]; f.bx = l[j]; f.bz = l[j + 1]; }
    }
    return largo < 0 ? null : f;
  },
  corte: new Float64Array(18), trozo: { ax: 0, az: 0, bx: 0, bz: 0 },
  // Altura del borde de un muro frente a un punto
  borde(m, x, z) {
    if (!m.t) return m.y1;
    const ux = m.bx - m.ax, uz = m.bz - m.az, l2 = ux * ux + uz * uz, en = p => ((p[0] - m.ax) * ux + (p[2] - m.az) * uz) / l2, u = clamp(((x - m.ax) * ux + (z - m.az) * uz) / l2, 0, 1);
    let y = m.y0;
    for (let i = 0; i < 3; i++) {
      const a = m.t[i], b = m.t[(i + 1) % 3], ua = en(a), ub = en(b), k = (u - ua) / (ub - ua);
      if (Math.abs(ub - ua) < 1e-4) { if (Math.abs(u - ua) < .01) y = Math.max(y, a[1], b[1]); }
      else if (k >= -.001 && k <= 1.001) y = Math.max(y, a[1] + (b[1] - a[1]) * k);
    }
    return y;
  },
  edificios(x0, x1, z0, z1) {
    const vistos = new Set(), co = ciudad.co;
    for (let i = Math.floor(x0 / 40); i <= Math.floor(x1 / 40); i++) for (let j = Math.floor(z0 / 40); j <= Math.floor(z1 / 40); j++) for (const b of ciudad.cel.get(i * 1000 + j) || []) {
      if (vistos.has(b) || ciudad.abiertos?.has(b)) continue; // en los lugares con pórticos o escaleras choca la malla, no la huella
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
      poste(A.x[k], A.z[k], A.y[k], [.20, .24, .34, .24, .20, .14, .45, .14, 0, .34][A.e[k]] * A.s[k]);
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
  // Lo más bajo que cuelga entre el pecho y la cabeza de quien está de pie a la altura y; 0 si nada le estorba
  techo(x, z, y, desde = .95) {
    let m = 0;
    for (const t of this.pisos.get(this.clave(x, z)) || []) {
      if (t.lote || t.ay + Math.max(0, t.by, t.cy) < y + desde || t.ay + Math.min(0, t.by, t.cy) > y + 1.74) continue;
      const px = x - t.ax, pz = z - t.az, u = (px * t.cz - t.cx * pz) / t.det, v = (t.bx * pz - px * t.bz) / t.det;
      if (u < -.001 || v < -.001 || u + v > 1.001) continue;
      const h = t.ay + u * t.by + v * t.cy;
      if (h > y + desde && h < y + 1.74 && (!m || h < m)) m = h;
    }
    return m;
  },
  // Un lote caído se puede cruzar a pie; los vehículos se quedan afuera de su cerramiento
  abierto(b) {
    if (!est.juego && est.modo !== 'despues') return false;
    return typeof ciudad.pasable === 'function' && est.juego ? ciudad.pasable(b) : (ciudad.dm[b] & 15) === 3;
  },
  // Saca un círculo de los obstáculos. Escribe el centro corregido en Choque y devuelve cuánto tuvo que moverlo.
  empuja(x, z, r, y, pie) {
    const X = x, Z = z;
    let hondo = false, fuera = -1;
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
      const x1 = x, z1 = z, blando = c.lote && !pie;
      if (blando) { // el borde de un lote dibujado encima de la vía no es una pared: empuja, a lo sumo, hasta la calzada
        if (fuera < 0) fuera = fueraDeVia(X, Z);
        if (!fuera) continue;
      }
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
      const l = Math.hypot(x - x1, z - z1);
      if (blando && l > fuera) {
        x = x1 + (x - x1) * fuera / l;
        z = z1 + (z - z1) * fuera / l;
      }
    }
    // muros de los hitos, barandas de puentes y estatuas; se miran las celdas que toca el círculo
    const vistas = new Set([k, this.clave(x - r, z - r), this.clave(x + r, z - r), this.clave(x - r, z + r), this.clave(x + r, z + r)]);
    for (const q of vistas) {
      for (const muro of this.muros.get(q) || []) {
        const m = this.franja(muro, y + (pie ? pie === true ? TREPA + .05 : pie : .55), y + (pie ? 1.7 : 1.5)); // a pie, pie puede traer desde qué altura estorba un muro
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
      if (b >= 0 && !ciudad.abiertos?.has(b)) {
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
  aire: 0, vy: 0, cae: 0, trance: null, // a pie: metros sobre el piso, velocidad vertical, golpe del aterrizaje (0 a 1) y animación que manda ({ tipo, k })
  tactil: { x: 0, y: 0, gas: 0, freno: 0, corre: false, mano: false, desde: 0, frenaba: false, reversa: false, para: false },
};

// Controles unificados: f adelante/atrás, l izquierda/derecha
const NADIE = { x: 0, y: 0, gas: 0, freno: 0, mano: false, prisa: false, atras: false };
function mandos() {
  const q = Marcha.tactil;
  // con un diálogo o el mapa abiertos no se avanza
  const mapa = typeof mapaJuego !== 'undefined' && mapaJuego.abierto;
  if (controlJuego.quieto || mapa || document.body.classList.contains('en-modal')) {
    if (tacto.on) Mando.suelta();
    q.frenaba = q.para = Marcha.atras = false;
    return { f: 0, l: 0, prisa: false, mano: true };
  }
  const f = eje('w', 'arrowup', 's', 'arrowdown'), l = eje('a', 'arrowleft', 'd', 'arrowright'), pie = est.andar === 'pie';
  // en un vehículo la palanca es el timón; empujada derecho hacia arriba o hacia abajo también acelera o frena, para jugar con una mano
  const c = Mando.gamepad?.activo ? Mando.gamepad : NADIE; // control de juego (control.js)
  Marcha.atras = tec.has('x') || c.atras;
  const empuje = !q.gas && !q.freno && Math.abs(q.y) > .6 && Math.abs(q.y) > Math.abs(q.x) * 1.5 ? Math.sign(q.y) * (Math.abs(q.y) - .2) / .8 : 0;
  // con el dedo, frenar es un pedal: detiene y sostiene. La reversa pide otra pulsación, hecha ya quieto
  const frena = !pie && (q.freno > 0 || empuje < 0);
  if (frena && !q.frenaba) q.reversa = B.v < .4;
  q.frenaba = frena;
  q.para = frena && !q.reversa && f >= 0;
  return {
    f: clamp(f + (pie ? q.y + c.y : q.gas - q.freno + empuje + c.gas - c.freno), -1, 1),
    l: clamp(l - (pie ? q.x : Math.sign(q.x) * Math.abs(q.x) ** 1.4) - c.x, -1, 1), // giro fino cerca del centro
    prisa: tec.has('shift') || q.corre || !pie && q.gas > 0 && performance.now() - q.desde > 2500 || c.prisa, mano: tec.has(' ') || q.mano || c.mano, para: q.para,
  };
}

// Choque con los vehículos del tráfico: rectángulos orientados. En Choque.i queda cuál fue (-1: uno parqueado)
function empujaTrafico(x, z, r) {
  let tx = x, tz = z;
  Choque.i = -1;
  ciudad.vehiculosCerca(x, z, r, (cx, cz, s, c, l, a, i) => {
    const dx = tx - cx, dz = tz - cz, u = dx * s + dz * c, w = dx * c - dz * s, pu = clamp(u, -l, l), pw = clamp(w, -a, a), du = u - pu, dw = w - pw, d = Math.hypot(du, dw);
    if (!(d < r)) return; // dicho así, un vehículo sin posición válida tampoco empuja
    let nu, nw;
    if (d > 1e-4) { nu = pu + du / d * r; nw = pw + dw / d * r; }
    else if (l - Math.abs(u) < a - Math.abs(w)) { nu = (u < 0 ? -1 : 1) * (l + r); nw = w; }
    else { nu = u; nw = (w < 0 ? -1 : 1) * (a + r); }
    tx = cx + nu * s + nw * c;
    tz = cz + nu * c - nw * s;
    Choque.i = i;
  });
  Choque.x = tx;
  Choque.z = tz;
  return Math.hypot(tx - x, tz - z);
}

const ESQUINAS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
// Lo que tocó un vehículo en el último avance: lo fijo y el tráfico, cada uno con el empujón total y el punto (o adelante, e a la izquierda, r radio)
const toque = () => ({ x: 0, z: 0, d: 0, o: 0, e: 0, r: 0, i: -1 }), FIJO = toque(), OTRO = toque();
const limpiaToques = () => { FIJO.x = FIJO.z = FIJO.d = FIJO.o = FIJO.e = OTRO.x = OTRO.z = OTRO.d = OTRO.o = OTRO.e = 0; };
function anotaToque(T, dx, dz, o, e, r, i) {
  const d = Math.hypot(dx, dz);
  if (d < 1e-4) return;
  T.x += dx;
  T.z += dz;
  T.d += d;
  T.o += o * d;
  T.e += e * d;
  T.r = r;
  T.i = i;
}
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
      Entorno.empuja(x, z, r, Marcha.piso + (pie ? Marcha.aire : 0), pie && (Marcha.pie.fase === 'aire' ? .14 : ESCALON + .05));
      anotaToque(FIJO, Choque.x - x, Choque.z - z, o, 0, r, -1);
      x = Choque.x;
      z = Choque.z;
      if (empujaTrafico(x, z, r) > 1e-4) anotaToque(OTRO, Choque.x - x, Choque.z - z, o, 0, r, Choque.i);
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
      anotaToque(OTRO, Choque.x - x, Choque.z - z, o, e, .3, Choque.i);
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
  if (P === ANDAR.pie && Entorno.techo(x, z, y, .1)) return false; // adentro de un pedestal o de un muro ancho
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
// Ritmos en m/s. Mayús (o Correr) trota y, si se sostiene, esprinta
const RITMO = { paseo: 1.5, paso: 2.05, trote: 3.6, carrera: 6.2 };
const ESCALON = .45;                                   // lo que se sube sin usar las manos ni alzar la rodilla
const ALTO_MAX = 1.55;                                 // lo que se trepa
const CAIDA = 4;                                       // desde más arriba no se deja caer: lo frena el borde
const GRAVEDAD = 9.8;
const BRINCO = 3.28;                                   // sube .55 m
// fase: 'suelo', 'toma' (se agacha antes de saltar), 'aire', 'rueda' (rodada al caer corriendo), 'apoya' (manos al piso al caer quieto) o 'trepa'
// y: altura de los pies. w: giro en grados por segundo. ax, az: aceleración de verdad, para inclinar el cuerpo. La figura la dibuja cuerpo.js
const Pie = Marcha.pie = {
  fase: 'suelo', t: 0, y: 0, w: 0, ax: 0, az: 0, falta: 0, quieto: 0, andado: 0, prisa: 0, pivote: 0, lado: 1, golpe: 0, vel: 0, corto: false,
  pide: 0, mano: true, brinca: false, desde: 0, borde: 0, choque: 0, chx: 0, chz: 0, tope: 0, empuje: 0, trepa: null, cuesta: 0, sinPiso: 0,
  reinicia() {
    Object.assign(this, { fase: 'suelo', t: 0, y: Marcha.piso, w: 0, ax: 0, az: 0, falta: 0, quieto: 0, andado: 0, prisa: 0, pivote: 0, pide: 0, mano: true, borde: 0, choque: 0, empuje: 0, trepa: null, cuesta: 0 });
    Object.assign(Marcha, { aire: 0, vy: 0, cae: 0, trance: null });
  },
};
const congelado = () => controlJuego.quieto || typeof mapaJuego !== 'undefined' && mapaJuego.abierto || document.body.classList.contains('en-modal');
const hayCampo = (x, z, y, r = .3) => ciudad.edificioEn(x, z) < 0 && Entorno.empuja(x, z, r, y, ESCALON + .05) < .03 && !Entorno.techo(x, z, y);

// ¿Desde (x, z), con el piso a la altura y, se puede volver a caminar lejos? Busca primero hacia afuera, así que en campo abierto termina enseguida.
// Evita caer a un foso, a un patio cerrado o a una quebrada sin salida.
const salidas = new Map();
function haySalida(x, z, y, arriba) {
  const L = .7, clave = Math.round(x / 1.2) * 8192 + Math.round(z / 1.2);
  if (salidas.t !== Entorno.t) { salidas.clear(); salidas.t = Entorno.t; }
  if (salidas.has(clave)) return salidas.get(clave);
  const vistos = new Set([0]), cola = [[0, 0, y, 0]];
  let sale = false;
  for (let n = 0; n < 420 && cola.length && !sale; n++) {
    let k = 0;
    for (let i = 1; i < cola.length; i++) if (cola[i][3] > cola[k][3]) k = i;
    const [i, j, h, d] = cola.splice(k, 1)[0];
    if (d > 9 || h > arriba - .5 && d > .5) sale = true;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const u = i + a, v = j + b, q = u * 256 + v;
      if (vistos.has(q)) continue;
      vistos.add(q);
      const px = x + u * L, pz = z + v * L, p = Entorno.piso(px, pz, h, TREPA);
      if (h - p < CAIDA && hayCampo(px, pz, p)) cola.push([u, v, p, Math.hypot(u, v) * L]);
    }
  }
  salidas.set(clave, sale);
  return sale;
}
// (ux, uz): hacia dónde va. El campo se mira un poco más afuera: justo en el borde, la cara del muro que deja atrás siempre estorba
function dejaCaer(x, z, y, piso, ux, uz) {
  if (y - piso > CAIDA) return false;
  if (y - piso < 1.2) return true;
  for (const r of LEJOS_DEL_BORDE) {
    const px = x + ux * r, pz = z + uz * r, h = Entorno.piso(px, pz, piso, .4);
    if (y - h <= CAIDA && hayCampo(px, pz, h, .28)) return haySalida(px, pz, h, y);
  }
  return false;
}
const LEJOS_DEL_BORDE = [0, .36, .62];

// Un paso corto a pie, con choques. Devuelve la parte de la velocidad que se perdió (0 a 1)
function avanzaPie(dx, dz) {
  const p = Pie, x = B.x, z = B.z, m = ciudad.m, paso = Math.hypot(dx, dz), aire = p.fase === 'aire', y = aire ? p.y : Marcha.piso;
  const vuelve = () => { B.x = x; B.z = z; return 1; };
  B.x = clamp(x + dx, -m.hx + 6, m.hx - 6);
  B.z = clamp(z + dz, -m.hz + 6, m.hz - 6);
  const q = corrige(ANDAR.pie), alto = Entorno.piso(B.x, B.z, y, aire ? .16 : TREPA);
  if (q.falta > .06 && !Choque.hondo) return vuelve();
  if (!aire && alto - y > ESCALON) { p.tope = alto - y; return vuelve(); }
  if (paso > 1e-5) { // la cabeza no cabe bajo algo tan bajo; quien ya está debajo sí puede salir
    const k = .2 / paso;
    if (Entorno.techo(B.x + dx * k, B.z + dz * k, Math.max(y, alto)) && !Entorno.techo(x, z, y)) return vuelve();
  }
  if (y - alto > (aire ? CAIDA + .3 : .38) && !dejaCaer(B.x, B.z, y, alto, dx / (paso || 1), dz / (paso || 1))) {
    p.borde = 1;                                       // muy alto, o abajo no hay por dónde salir: el borde lo frena
    return vuelve();
  }
  if (!aire && y - alto > .38) {                       // se acabó el piso
    p.fase = 'aire';
    p.t = 0;
    p.brinca = false;
    p.y = p.desde = y;
    Marcha.vy = 0;
  }
  Marcha.piso = alto;
  const l = Math.hypot(q.dx, q.dz);
  return l < .002 || paso < 1e-5 ? 0 : clamp(-(q.dx * dx + q.dz * dz) / (l * paso), 0, 1);
}

// Lo que hay al frente entre .45 y 1,55 m: { r0, r1, alto, s, c } o null. r0 y r1: dónde empieza y dónde termina; r1 infinito si arriba cabe una persona
function obstaculo(s, c, alcance, minimo, vez = 0) {
  const y = Marcha.piso + Marcha.aire, PASO_R = .07;
  let normal = null;
  const altura = r => {
    const x = B.x + s * r, z = B.z + c * r;
    if (ciudad.edificioEn(x, z) >= 0) return 99;
    let h = Entorno.piso(x, z, y, ALTO_MAX + .05) - y;
    for (const m of Entorno.muros.get(Entorno.clave(x, z)) || []) {
      const f = Entorno.franja(m, y + .3, y + ALTO_MAX + 1);
      if (!f) continue;
      const ux = f.bx - f.ax, uz = f.bz - f.az, l2 = ux * ux + uz * uz, t = clamp(((x - f.ax) * ux + (z - f.az) * uz) / (l2 || 1), 0, 1);
      if (Math.hypot(f.ax + ux * t - x, f.az + uz * t - z) > .1) continue;
      const cima = Entorno.borde(m, x, z) - y;
      if (cima > ALTO_MAX) return 99;                  // sigue más arriba, o hay algo encima
      if (cima > h) h = cima;
      if (!normal && l2 > .3 && cima > minimo) { const l = Math.sqrt(l2), g = (uz * s - ux * c) / l; normal = [uz / l * Math.sign(g), -ux / l * Math.sign(g), Math.abs(g)]; }
    }
    for (const q of Entorno.postes.get(Entorno.clave(x, z)) || []) if (Math.abs(q.y - y) < 3 && Math.hypot(q.x - x, q.z - z) < q.r + .12) return 99;
    return h;
  };
  let r0 = 0;
  for (let r = .12; r <= alcance; r += PASO_R) {
    const h = altura(r);
    if (h > ALTO_MAX) return null;
    if (h >= minimo) { r0 = r; break; }
  }
  if (!r0) return null;
  if (normal && !vez && normal[2] < .985) return normal[2] < .5 ? null : obstaculo(normal[0], normal[1], alcance + .15, minimo, 1); // de frente al muro, no de lado
  let alto = 0, r1 = r0;
  for (let r = r0; r <= r0 + .42; r += PASO_R) alto = Math.max(alto, altura(r));
  if (alto > ALTO_MAX) return null;
  while (r1 < r0 + 1.1 && altura(r1 + PASO_R) > alto - .32) r1 += PASO_R;
  if (altura(r1 + PASO_R) > ALTO_MAX) return null;
  return { r0, r1: r1 >= r0 + 1 ? Infinity : r1, alto, s, c };
}
Pie.frente = obstaculo;
// Una escalera se sube caminando: ahí Espacio salta, no apoya las manos
function esEscalera(o, y) {
  let h = y;
  for (let r = .1; r <= o.r0 + .45; r += .1) {
    const n = Entorno.piso(B.x + o.s * r, B.z + o.c * r, h, .26); // un peldaño; el asiento de una banca ya no
    if (n > h) h = n;
  }
  return h > y + o.alto - .2;
}
// Trepa o pasa por encima de lo que haya al frente, si del otro lado hay campo. Devuelve falso si no se puede
function intentaTrepar(alcance, minimo, maximo = ALTO_MAX) {
  const g = B.g * rad, o = obstaculo(Math.sin(g), Math.cos(g), alcance, minimo), p = Pie;
  if (!o || o.alto > maximo) return false;
  if (!Marcha.aire && esEscalera(o, Marcha.piso)) return false;
  const y = Marcha.piso + Marcha.aire, techo = y + o.alto, pasa = o.r1 !== Infinity, en = r => [B.x + o.s * r, B.z + o.c * r];
  const cabeArriba = () => { const [x, z] = en(o.r0 + .42), h = Entorno.piso(x, z, techo, .12); return h > techo - .3 && hayCampo(x, z, h, .24) && { x, z, y: h }; };
  const delOtroLado = () => {
    const [x, z] = en(o.r1 + .46), h = Entorno.piso(x, z, techo - .3, .25);
    return y - h <= CAIDA && hayCampo(x, z, h, .3) && empujaTrafico(x, z, .3) < .02 && (y - h < 1.2 || haySalida(x, z, h, y)) && { x, z, y: h };
  };
  const fin = pasa ? delOtroLado() || cabeArriba() : cabeArriba();
  if (!fin) return false;
  const v = Math.hypot(Marcha.vx, Marcha.vz), encima = fin.y > techo - .32, cae = !encima && y - fin.y > .75; // mucho más abajo: se descuelga y el resto lo cae
  p.trepa = { pasa: !encima, x0: B.x, z0: B.z, y0: B.y, x1: fin.x, z1: fin.z, y1: cae ? y - .45 : fin.y, piso: fin.y, cae, techo, r0: o.r0, r1: Math.min(o.r1, o.r0 + 1), s: o.s, c: o.c, g0: B.g, g1: Math.atan2(o.s, o.c) / rad, v, k: 0,
    dura: (.52 + .42 * o.alto) * (v > 3 && !encima ? .82 : 1), h: o.alto, mano: Math.random() < .5 ? 1 : -1 };
  p.fase = 'trepa';
  p.t = p.pide = p.empuje = 0;
  Marcha.aire = Marcha.vy = 0;
  Marcha.trance = { tipo: 'trepa', k: 0 };
  return true;
}
function trepa(dt) {
  const p = Pie, T = p.trepa, x = B.x, z = B.z;
  T.k = Math.min(1, T.k + dt / T.dura);
  Marcha.trance.k = T.k;
  // llega, sube casi vertical sobre las manos y sale al otro lado
  const L = Math.hypot(T.x1 - T.x0, T.z1 - T.z0), a = Math.max(0, T.r0 - .30), k = T.k, tramo = (u, v) => { const q = clamp((k - u) / (v - u), 0, 1); return q * q * (3 - 2 * q); };
  const r = T.v > 3 ? L * (k * .75 + .25 * tramo(0, 1)) : a * tramo(0, .3) + (L - a) * tramo(.3, .95);
  B.x = T.x0 + T.s * r;
  B.z = T.z0 + T.c * r;
  B.g = T.g0 + vuelta(T.g1 - T.g0) * tramo(0, .25);
  T.r = r;
  p.y = B.y;
  Marcha.vx = (B.x - x) / Math.max(dt, .004);
  Marcha.vz = (B.z - z) / Math.max(dt, .004);
  B.v = Math.hypot(Marcha.vx, Marcha.vz);
  p.ax = p.az = p.w = 0;
  if (T.k < 1) return;
  const sale = T.pasa ? Math.max(.5, T.v * .8) : .4;
  Marcha.vx = T.s * sale;
  Marcha.vz = T.c * sale;
  Marcha.trance = null;
  Marcha.piso = T.piso;
  p.trepa = null;
  p.t = 0;
  p.fase = T.cae ? 'aire' : 'suelo';
  p.y = p.desde = B.y;
  p.brinca = false;
  Marcha.vy = T.cae ? -1.6 : 0;
  if (!T.cae) { Marcha.cae = .22; p.golpe = T.pasa ? 2.4 : 1; p.tGolpe = 0; sonido.paso(3); }
}

function camina(dt, q) {
  const p = Pie, helado = congelado(), fuerza = Math.min(1, Math.hypot(q.f, q.l)), dado = fuerza > .08, x0 = B.x, z0 = B.z, vx0 = Marcha.vx, vz0 = Marcha.vz;
  if (q.mano && !p.mano && !helado) p.pide = .16;
  p.mano = q.mano || helado;
  p.t += dt;
  p.tGolpe = (p.tGolpe ?? 9) + dt;
  p.borde = Math.max(0, p.borde - dt * 1.1);
  p.choque = Math.max(0, p.choque - dt * 2);
  Marcha.cae = Math.max(0, Marcha.cae - dt * 2.2);
  if (p.fase === 'trepa') return trepa(dt);

  const quiere = dado ? Marcha.cg + Math.atan2(q.l, q.f) / rad : B.g, falta = vuelta(quiere - B.g), aire = p.fase === 'aire', suelto = !aire && p.fase !== 'rueda' && p.fase !== 'apoya' && !(p.choque > .3);
  let v = Math.hypot(Marcha.vx, Marcha.vz);
  p.falta = dado ? falta : 0;
  // ---- qué tan rápido
  const prisa = dado && (q.prisa || Marcha.tactil.corre);
  p.andado = dado ? p.andado + dt : 0;
  p.prisa = prisa ? p.prisa + dt : Math.max(0, p.prisa - dt * 4);
  p.quieto = dado || v > .1 || aire ? 0 : p.quieto + dt;
  let meta = 0;
  if (dado && suelto) {
    if (prisa) meta = (p.prisa > 1 ? RITMO.carrera : RITMO.trote) * clamp(fuerza * 1.1, .5, 1);
    else meta = fuerza > .85 ? p.andado > .6 ? RITMO.paso : RITMO.paseo : RITMO.paseo * Math.max(.35, fuerza / .85);
    if (ciudad.edificioEn(B.x, B.z) >= 0) meta = Math.min(meta, 1.1); // entre escombros se anda con cuidado
    meta *= 1 - clamp(Math.abs(p.cuesta) * (p.cuesta > 0 ? .55 : .4), 0, .4); // en gradas y cuestas se acorta el paso
  }
  // ---- giro: más lento cuanto más rápido va. Para devolverse corriendo clava un pie, frena y sale al otro lado
  if (!p.pivote && suelto && v > 2.6 && Math.abs(falta) > 125) { p.pivote = .62; p.lado = Math.sign(falta); }
  if (p.pivote) p.pivote = !dado || Math.abs(falta) < 30 || (p.pivote -= dt) <= 0 ? 0 : p.pivote;
  const giroMax = aire ? 90 : !suelto ? 60 : v < 2 ? 420 - 55 * v : v < 3.6 ? 310 - (v - 2) * 60 : Math.max(125, 214 - (v - 3.6) * 34);
  let w = dado ? clamp(falta * 9, -giroMax, giroMax) : 0;
  if (p.pivote) { w = p.lado * (v > 3 ? 190 : 470); meta = 0; }
  p.w += (w - p.w) * suaviza(p.pivote ? 14 : 18, dt);
  let gira = p.w * dt;
  if (dado && Math.abs(gira) > Math.abs(falta) && gira * falta > 0) { gira = falta; p.w = gira / Math.max(dt, .004); }
  B.g += gira;
  B.dobla += (clamp(falta / 50, -1, 1) * (dado ? 1 : 0) - B.dobla) * suaviza(7, dt);
  if (dado) meta *= clamp(1.3 - Math.abs(falta) / 100, 0, 1); // primero gira y luego avanza
  // ---- velocidad: a lo largo del rumbo, con aceleración limitada; lo que va de lado se apaga rozando
  const g = B.g * rad, s = Math.sin(g), c = Math.cos(g);
  let a, l;
  if (!aire) {
    if (!p.pivote && v > .01) { // el impulso acompaña el giro
      const h = gira * rad * .9, ch = Math.cos(h), sh = Math.sin(h), vx = Marcha.vx;
      Marcha.vx = vx * ch + Marcha.vz * sh;
      Marcha.vz = Marcha.vz * ch - vx * sh;
    }
    a = Marcha.vx * s + Marcha.vz * c;
    l = Marcha.vx * c - Marcha.vz * s;
    const sube = a < 2 ? 5.6 : a < 3.7 ? 5 : 3.2, baja = p.pivote ? 14 : p.fase === 'rueda' ? 2.6 : v > 2.6 ? 7 : 6.5;
    a += clamp((meta - a) * 9, -baja, sube) * dt;
    l -= clamp(l * 12, -14, 14) * dt;
    Marcha.vx = a * s + l * c;
    Marcha.vz = a * c - l * s;
    if (!dado && Math.hypot(Marcha.vx, Marcha.vz) < .04) Marcha.vx = Marcha.vz = 0;
  } else if (dado) { // en el aire apenas se corrige
    const quiereV = prisa ? 3.4 : 1.6, qs = Math.sin(quiere * rad), qc = Math.cos(quiere * rad), va = Marcha.vx * qs + Marcha.vz * qc;
    if (va < quiereV) { Marcha.vx += qs * 2.6 * dt; Marcha.vz += qc * 2.6 * dt; }
  }

  // ---- Espacio: trepar si hay algo a la medida; si no, saltar
  p.pide -= dt;
  if (p.pide > 0 && (suelto && p.fase === 'suelo' || aire && !p.brinca && p.t < .1)) {
    v = Math.hypot(Marcha.vx, Marcha.vz);
    p.pide = 0;
    if (aire || !intentaTrepar(.95 + v * .2, ESCALON + .03)) { p.fase = 'toma'; p.t = 0; p.dura = v > 1.2 ? .055 : .11; }
    else return trepa(dt);
  }
  if (p.fase === 'toma' && p.t >= p.dura) {
    p.fase = 'aire';
    p.t = 0;
    p.brinca = true;
    p.colgado = false;
    p.y = p.desde = B.y;
    Marcha.vy = BRINCO;
    sonido.paso(2.6);
  }

  // ---- avance
  v = Math.hypot(Marcha.vx, Marcha.vz);
  if (!aire && p.fase !== 'aire') entreGente(v, s, c, dt);
  const n = Math.max(1, Math.ceil(v * dt / .15));
  let golpe = 0;
  p.tope = 0;
  for (let i = 0; i < n; i++) golpe = Math.max(golpe, avanzaPie(Marcha.vx * dt / n, Marcha.vz * dt / n));
  const real = dt > 0 ? Math.min(v, Math.hypot(B.x - x0, B.z - z0) / dt) : 0;
  if (golpe > .5 && p.fase !== 'aire') tropieza(golpe, v, dt);
  else if (golpe > .5 && p.brinca && dado && !p.colgado) { p.colgado = true; intentaTrepar(.7, .3); } // saltó contra un muro: se agarra del borde
  else p.empuje = 0;
  if (golpe > .02 && real < v) { // contra una pared no se acumula impulso
    const k = Math.min(1, (real + .35) / Math.max(v, .01));
    Marcha.vx *= k;
    Marcha.vz *= k;
  }
  if (p.fase === 'trepa') return;

  // ---- vuelo y aterrizaje
  if (p.fase === 'aire') vuelaPie(dt);
  else if (p.fase === 'rueda' && p.t > .78 || p.fase === 'apoya' && p.t > .62) { p.fase = 'suelo'; p.t = 0; }

  // la velocidad visible es la que de verdad se logró: contra un muro no patina
  B.v += (real - B.v) * suaviza(24, dt);
  if (B.v < .03) B.v = 0;
  B.gas = fuerza;
  const k = suaviza(11, dt), i = 1 / Math.max(dt, .004);
  p.ax += (clamp((Marcha.vx - vx0) * i, -14, 14) - p.ax) * k;
  p.az += (clamp((Marcha.vz - vz0) * i, -14, 14) - p.az) * k;
}
// Las personas no se atraviesan: caminando se abre paso de lado; corriendo de frente contra alguien, frena y da un paso atrás
function entreGente(v, s, c, dt) {
  const Q = ciudad.gen, p = Pie;
  if (!Q || v < .3) return;
  for (let i = 0; i < Q.x.length; i++) {
    const dx = Q.x[i] - B.x, dz = Q.z[i] - B.z;
    if (dx > .8 || dx < -.8 || dz > .8 || dz < -.8 || Q.e[i] < 0 || Math.abs(Q.y[i] - B.y) > 1.2) continue;
    const d = Math.hypot(dx, dz) || .01, ad = dx * s + dz * c, lado = dx * c - dz * s;
    if (v > 3.1 && d < .74 && ad > Math.abs(lado) * 1.3) {
      if (p.choque <= 0) rebota(v, .9);
      return;
    }
    if (d < .56) { // los cuerpos se separan y quien camina se escurre por el lado libre, en vez de quedarse empujando
      const k = (.56 - d) / d * suaviza(14, dt), l = Math.abs(lado) > .03 ? -Math.sign(lado) : p.lado, u = ad > 0 ? l * Math.min(v, 1.6) * .8 * dt : 0;
      avanzaPie(c * u - dx * k, -s * u - dz * k);
    }
  }
}
function rebota(v, golpe) {
  const p = Pie, l = Math.max(v, .01);
  p.choque = 1;
  p.chx = -Marcha.vx / l;
  p.chz = -Marcha.vz / l;
  Marcha.vx = p.chx * 1.5;
  Marcha.vz = p.chz * 1.5;
  p.prisa = 0;
  sonido.golpe(golpe);
  tacto.vibra(25);
}
// Se topó con algo. Lo bajito se sube solo; de frente y corriendo, da un paso atrás
function tropieza(golpe, v, dt) {
  const p = Pie;
  p.empuje += dt;
  p.prueba = (p.prueba || 0) - dt;
  if (p.fase === 'suelo' && p.prueba <= 0 && p.empuje > (v > 3 ? .01 : .12) && B.gas > .08 && !p.borde) { // más alto que esto lo decide la persona, con Espacio
    p.prueba = .3;
    if (intentaTrepar(.75, ESCALON - .03, TREPA + .06)) return;
  }
  if (golpe > .8 && v > 3.1 && !p.borde && p.choque <= 0) rebota(v, 1.6);
  if (p.fase === 'suelo' && B.gas > .08 && !(p.choque > 0)) rodea(dt);
}
// Lo frenó una esquina o un poste con apenas el hombro: si por un lado hay paso, se corre hacia allá en vez de quedarse empujando
function rodea(dt) {
  const p = Pie, g = B.g * rad, s = Math.sin(g), c = Math.cos(g);
  const libre = e => { const x = B.x + s * .35 + c * e, z = B.z + c * .35 - s * e; return ciudad.edificioEn(x, z) < 0 && Entorno.empuja(x, z, .3, Marcha.piso, true) < .02; };
  const a = libre(.42), b = libre(-.42);
  if (!a && !b) return;
  const e = (a && b ? p.rodeo || 1 : p.rodeo = a ? 1 : -1) * 1.2 * dt;
  avanzaPie(c * e, -s * e);
}
function vuelaPie(dt) {
  const p = Pie;
  if (Marcha.vy > 0 && Entorno.techo(B.x, B.z, p.y + .06)) Marcha.vy = 0; // algo le tapa la cabeza
  p.y += Marcha.vy * dt - GRAVEDAD * dt * dt / 2;
  Marcha.vy -= GRAVEDAD * dt;
  p.y = Math.max(p.y, Marcha.piso);
  Marcha.aire = p.y - Marcha.piso;
  if (Marcha.aire > .004 || Marcha.vy > 0) return;
  const baja = -Marcha.vy, alto = baja * baja / 19.6, v = Math.hypot(Marcha.vx, Marcha.vz);
  Marcha.aire = Marcha.vy = 0;
  Marcha.cae = clamp((baja - 2) / 6.5, .08, 1);
  p.golpe = baja;
  p.tGolpe = p.t = 0;
  p.fase = alto > 1.7 ? v > 2.2 ? 'rueda' : 'apoya' : 'suelo';
  const queda = p.fase === 'rueda' ? Math.min(1, 3.6 / v) : p.fase === 'apoya' ? .15 : 1 - .3 * Marcha.cae;
  Marcha.vx *= queda;
  Marcha.vz *= queda;
  if (p.fase !== 'suelo') p.prisa = Math.min(p.prisa, .4);
  sonido.paso(2.5 + baja * .8);
  if (alto > 1) sonido.golpe(.6 + Marcha.cae * 2);
  tacto.vibra(10 + 35 * Marcha.cae | 0);
}
// Altura, pendiente y modelo. La cadera filtra los sardineles y las gradas; en el aire manda la caída
function asientaPie(dt) {
  const p = Pie, M = Marcha.M, g = B.g * rad, s = Math.sin(g), c = Math.cos(g), L = .42, previo = B.y;
  if (p.fase === 'trepa') {
    const T = p.trepa, q = clamp((T.k - .22) / .6, 0, 1);
    B.y = T.y0 + (T.y1 - T.y0) * q * q * (3 - 2 * q);
    Marcha.piso = Math.min(Marcha.piso, B.y);
    B.cabeceo *= 1 - suaviza(9, dt);
  } else if (p.fase === 'aire') {
    B.y = p.y;
    B.cabeceo *= 1 - suaviza(6, dt);
  } else {
    // un desnivel que no se camina no es pendiente
    const h = o => { const d = Entorno.piso(B.x + s * o, B.z + c * o, Marcha.piso, .5) - Marcha.piso; return Math.abs(d) < .38 ? d : 0; };
    const cab = clamp(Math.atan2(h(L) - h(-L), 2 * L), -.5, .5);
    B.y += B.v * Math.sin(B.cabeceo) * dt;
    B.y = Math.abs(Marcha.piso - B.y) > 2.5 ? Marcha.piso : B.y + (Marcha.piso - B.y) * suaviza(14, dt);
    B.cabeceo += (cab - B.cabeceo) * suaviza(9, dt);
    p.cuesta += (Math.tan(B.cabeceo) - p.cuesta) * suaviza(5, dt);
    p.y = B.y;
    Marcha.aire = 0;
  }
  B.ladeo = B.incl = 0;
  M.g.position.set(B.x, B.y, B.z);
  M.g.rotation.set(0, g, 0, 'YXZ');
  M.posa(dt);
  Marcha.subida = dt > 0 ? (B.y - previo) / dt : 0;
}

// ---------------------------------------------------------------- sobre ruedas
// La física está en manejo.js. Aquí entran los controles, las ayudas (carril, gente adelante) y los choques.
const FISICA = Manejo.nuevo(), ORDEN = { gas: 0, freno: 0, atras: 0, mano: false, delta: 0, mu: 1, arrastre: 0, pend: 0, tope: 0, prisa: false, peso: 1, clava: false, ayuda: 0 };
const QUIETA = { f: 0, l: 0, prisa: false, mano: true, para: false };
const PENDIENTE = { bici: 3.2, moto: 4.2, carro: 4.6, volqueta: 3 };
Object.assign(Marcha, { desliza: 0, aLat: 0, aLon: 0, vibra: 0, aire: 0, golpeA: { x: 0, z: 0, k: 0 }, tierra: false, roce: { x: 0, y: 0, z: 0, k: 0 }, rodar: [0, 0], esprinta: 0 });
function detenRuedas() {
  Manejo.para(FISICA);
  FISICA.nuevo = true;
  Marcha.desliza = Marcha.aLat = Marcha.aLon = Marcha.vibra = Marcha.aire = Marcha.roce.k = Marcha.esprinta = 0;
  Marcha.rodar[0] = Marcha.rodar[1] = 0;
}
function conduce(dt, q) {
  if (Marcha.trance) q = QUIETA; // está subiendo o bajando
  const P = Marcha.P, F = P.F, S = FISICA, O = ORDEN, volqueta = est.andar === 'volqueta', v = ciudad.viaMasCercana(B.x, B.z), enVia = v && v.d < v.w / 2 + 2.2;
  if (S.u !== B.v) { // alguien de afuera cambió la velocidad
    Manejo.para(S);
    S.u = B.v;
  }
  const vel = Math.hypot(S.u, S.w), mojado = ciudad.U.uMojado.value;
  // el piso: calzada, andén o plaza quedan por encima del terreno; lo demás es pasto o tierra
  Marcha.tierra = !(v && v.d < v.w / 2) && Marcha.piso < ciudad.suelo(B.x, B.z) + .05;
  O.mu = (Marcha.tierra ? .64 : 1) * (1 - mojado * (Marcha.tierra ? .14 : .26));
  O.arrastre = Marcha.tierra ? .7 : 0;
  O.tope = q.prisa ? F.prisa : F.max;
  if (!enVia) O.tope = Math.min(O.tope, volqueta ? 5 : 7.5);
  if (volqueta && B.vuelca > .05) O.tope = 1.5;
  O.prisa = q.prisa;
  O.peso = volqueta ? 1 - B.carga * .35 : 1;

  B.quiere = q.mano || q.para ? 0 : Math.sign(q.f); // adelante, atrás o nada: el tráfico le abre campo si no lo deja (movimiento.js)
  O.gas = q.f > 0 && S.u > -.2 ? q.f : 0;
  O.freno = q.f > 0 && S.u <= -.2 ? q.f : q.f < 0 && S.u > .25 ? -q.f : 0;
  O.freno *= volqueta ? 1 - B.carga * .16 : 1;
  O.atras = q.f < 0 && S.u <= .25 && !q.para ? -q.f : 0;
  O.clava = !!q.para && Math.abs(S.u) <= .25;
  O.mano = !!q.mano;
  B.frena = O.freno > 0 && S.u > 0 || O.clava || O.mano;
  // pendiente: ayuda o cuesta; detenido, el vehículo se sostiene solo
  O.pend = Math.abs(S.u) > .3 || q.f && !q.para ? -Math.sin(B.cabeceo) * PENDIENTE[est.andar] : 0;
  cuidaGente(O, F, dt);

  // dirección: a cada velocidad, el timón a fondo pide solo lo que las llantas pueden dar
  const maximo = Manejo.maximo(F, S.u, O.mu);
  B.dobla += (q.l - B.dobla) * suaviza(q.l ? 5.5 : 8, dt);
  if (Math.abs(B.dobla) < .002) B.dobla = 0;
  O.delta = B.dobla * maximo + sigueCarril(P, F, v, q, maximo);

  const n = Math.max(1, Math.ceil(dt * 120 - 1e-6), Math.ceil(vel * dt / .24)), h = dt / n, x0 = B.x, z0 = B.z, masa = F.masa + (F.carga || 0) * B.carga;
  let roza = 0;
  for (let i = 0; i < n; i++) {
    Manejo.paso(S, F, O, h);
    const g = B.g * rad, s = Math.sin(g), c = Math.cos(g), dx = (S.u * s + S.w * c) * h, dz = (S.u * c - S.w * s) * h;
    limpiaToques();
    const preso = avanza(P, dx, dz, S.r * h / rad) === 1;
    if (OTRO.d) roza = Math.max(roza, golpea(OTRO, P, F, masa, 0, 0));
    if (FIJO.d) roza = Math.max(roza, golpea(FIJO, P, F, masa, 0, 0));
    if (preso) { // no cupo: se quedó donde estaba y pierde lo que llevaba en esa dirección
      const l = Math.hypot(dx, dz);
      if (l > 1e-5 && !FIJO.d && !OTRO.d) golpea(FIJO, P, F, masa, -dx / l, -dz / l);
      S.r *= .6;
      if (Math.abs(S.u) > 1.5) S.u *= 1 - Math.min(.5, h * 9); // sin moverse no puede seguir ganando velocidad
    }
  }
  // lo que lo aparta de un andén alto o de otro vehículo lo corre de a poco, sin saltos
  const corrido = Math.hypot(B.x - x0, B.z - z0), cabeEn = (vel + 3) * dt;
  if (corrido > cabeEn) { B.x = x0 + (B.x - x0) * cabeEn / corrido; B.z = z0 + (B.z - z0) * cabeEn / corrido; }
  Marcha.golpe -= dt;
  Marcha.roce.k += (roza - Marcha.roce.k) * suaviza(roza > Marcha.roce.k ? 30 : 9, dt);

  // lo que otros leen
  B.v = S.u;
  B.gas = q.f > 0 ? q.f : 0;
  B.volante = S.timon;
  B.acel = clamp(S.aLon, -10, 6);
  Marcha.derrape = clamp(-(S.beta - clamp(S.beta, -.04, .04)), -.7, .7); // cuánto apunta la nariz hacia un lado de donde de verdad va
  Marcha.desliza = S.desliza;
  Marcha.aLat = S.aLat;
  Marcha.aLon = S.aLon;
  const patea = S.u < -.2 ? 0 : S.patina * (5 + 5 * S.gas);
  Marcha.rodar[0] = S.u * (1 - S.bloquea * (F.n === 2 ? 0 : .1));
  Marcha.rodar[1] = S.u * (1 - S.bloquea) + patea;
  Marcha.esprinta += ((est.andar === 'bici' && q.prisa && q.f > 0 && S.u > 1.5 && S.u < F.prisa * .97 ? 1 : 0) - Marcha.esprinta) * suaviza(3.5, dt);
}
// Si hay una persona adelante, frena solo, y con tiempo: la distancia crece con el cuadrado de la velocidad. También por quien va en moto o bicicleta.
function cuidaGente(O, F, dt) {
  const S = FISICA, vel = Math.abs(S.u), firme = F.freno * .88 * O.mu;
  O.ayuda = 0;
  if (est.vuelo) return;
  let seguro = 1e3, libre = (ciudad.genteDelante ?? 1e3) - .9;
  // al arrancar en reversa, la que está al frente no lo retiene
  if (libre < 25 + Math.max(0, vel - 12) * 3 && !(O.atras && S.u >= 0)) seguro = libre <= .1 ? 0 : Math.sqrt(2 * firme * libre);
  const m = S.u > 4 ? ciudad.motoDelante?.(B, vel * vel / 12 + 8) : null;
  if (m && m.d < 60) {
    const s = Math.max(0, m.v) + Math.sqrt(2 * firme * Math.max(0, m.d - .8));
    if (s < seguro) { seguro = s; libre = m.d; }
  }
  if (vel + .4 > seguro) O.gas = O.atras = 0;
  if (vel <= seguro) return;
  O.ayuda = Math.min((vel - seguro) / dt, libre < .8 ? 30 : 13);
  O.freno = 0;
  B.frena = true;
}
// Sin mover el timón, sigue la calle por su carril derecho. Con un vehículo pegado al frente solo se endereza: no se mete contra la fila de al lado
function sigueCarril(P, F, v, q, maximo) {
  const S = FISICA, pegado = ciudad.alFrente < 5 || ciudad.abre;
  if (!v || q.l || q.mano || Math.abs(B.dobla) >= .2 || S.u <= (pegado ? .1 : 2) || v.d >= v.w / 2 + 1 || Math.abs(S.beta) > .14) return 0;
  const gs = Math.sin(B.g * rad), gc = Math.cos(B.g * rad), s = gs * v.tx + gc * v.tz > 0 ? 1 : -1, lat = carril(v, P), rumbo = Math.atan2(v.tx * s, v.tz * s) / rad;
  let quiere = rumbo + (pegado ? 0 : clamp((v.lado * s - lat) * 5 * Math.min(1, 10 / S.u), -14, 14));
  if (S.u > 6) { // de prisa mira más adelante: así entra a tiempo en la curva
    const a = S.u * .55, w = ciudad.viaMasCercana(B.x + gs * a, B.z + gc * a);
    if (w && w.d < w.w / 2 + 3) {
      const k = gs * w.tx + gc * w.tz > 0 ? 1 : -1, d = vuelta(Math.atan2(w.tx * k, w.tz * k) / rad - rumbo);
      if (Math.abs(d) < 26) quiere += d * .55;
    }
  }
  const d = vuelta(quiere - B.g);
  if (F.inclina) maximo *= clamp(S.u / 9, .15, 1); // en dos ruedas, despacio, basta con poco
  return Math.abs(d) < 42 ? clamp(d * rad * F.eje / Math.max(S.u, 3) * 1.7, -maximo * .8, maximo * .8) : 0;
}
// Reparte un choque: frena, rebota y gira el vehículo según dónde y con qué ángulo pegó. T: qué tocó; nx, nz: normal si T no la trae.
// Devuelve qué tan fuerte roza, de 0 a 1
function golpea(T, P, F, masa, nx, nz) {
  const S = FISICA, g = B.g * rad, s = Math.sin(g), c = Math.cos(g), l = Math.hypot(T.x, T.z);
  if (l > 1e-6) {
    if (l < T.d * .25) return 0; // apretado por los dos lados: los empujones se anulan
    nx = T.x / l;
    nz = T.z / l;
  }
  const o = T.d ? T.o / T.d : P.medio[1], e = T.d ? T.e / T.d : 0, r = T.r || .5, px = s * o + c * e - nx * r, pz = c * o - s * e - nz * r;
  const otro = T.i >= 0 ? ciudad.cuerpoTrafico?.(T.i, B.x + px, B.z + pz) : null;
  const pierde = Manejo.choca(S, F, masa, s, c, px, pz, nx, nz, otro || null, otro ? .20 : .24, otro ? .30 : .16), I = Manejo.Impulso;
  if (!pierde) return 0;
  if (otro) ciudad.golpeaTrafico(T.i, -I.x, -I.z);
  const R = Marcha.roce;
  R.x = B.x + px;
  R.y = B.y + .45;
  R.z = B.z + pz;
  if (pierde > .9 && Marcha.golpe <= 0) {
    const k = clamp(pierde / 11, 0, 1);
    sonido.golpe(pierde, otro ? 'lata' : 'muro');
    tacto.vibra(25 + 45 * k | 0);
    Marcha.golpe = .28;
    if (!reducido) Marcha.sacude = Math.max(Marcha.sacude || 0, Math.min(1, pierde / 9));
    Object.assign(Marcha.golpeA, { x: nx, z: nz, k });
    if (est.andar !== 'bici' && k > .2) llantas.chispa(R.x, R.y, R.z, nx, nz, S.u * s + S.w * c, S.u * c - S.w * s, 18 * k);
  }
  return F.masa > 500 && I.roce > 2.5 ? Math.min(1, I.roce / 14) : 0;
}
// corrimiento a la derecha del eje para ir por el carril
const carril = (v, P) => v.uni ? Math.max(0, v.w / 2 - Math.max(1.3, P.medio[0] + .55)) * (v.w > 5 ? 1 : 0) : Math.max(v.w / 4, Math.min(v.w / 2 - P.medio[0] - .2, P.medio[0] + .25));

// ---------------------------------------------------------------- pose del modelo sobre el piso
function asienta(dt) {
  return est.andar === 'pie' ? asientaPie(dt) : asientaRuedas(dt);
}
// Vehículos: cada rueda sigue su pedazo de piso y el cuerpo va encima, colgado de los resortes
const BAJO = new Float64Array(4), LUEGO = new Float64Array(4), VA = new Float64Array(4);
function asientaRuedas(dt) {
  const F = Marcha.P.F, M = Marcha.M, S = FISICA, g = B.g * rad, s = Math.sin(g), c = Math.cos(g), n = F.n, R = F.ruedas, previo = B.y;
  let medio = 0;
  for (let i = 0; i < n; i++) {
    const [e, o] = R[i];
    const cuesta = Marcha.piso + clamp(Math.sin(B.cabeceo) * o, -.8, .8);
    // una rueda que asoma por el borde de un puente cuelga: no busca el fondo del valle
    LUEGO[i] = Math.max(Entorno.piso(B.x + s * o + c * e, B.z + c * o - s * e, cuesta, .5), cuesta - 1.1);
    medio += LUEGO[i] / n;
  }
  if (S.nuevo || Math.abs(medio - S.Y) > 4) {
    Manejo.apoya(S, F, LUEGO);
    S.nuevo = false;
    BAJO.set(LUEGO);
  }
  const N = Math.max(1, Math.ceil(dt * 120 - 1e-6));
  for (let k = 1; k <= N; k++) {
    for (let i = 0; i < n; i++) VA[i] = BAJO[i] + (LUEGO[i] - BAJO[i]) * k / N;
    Manejo.suspende(S, F, VA, dt / N);
  }
  BAJO.set(LUEGO);
  if (S.cae) { // aterrizó
    sonido.golpe(S.cae * 7, 'cae');
    tacto.vibra(20 + 40 * S.cae | 0);
    if (!reducido) Marcha.sacude = Math.max(Marcha.sacude || 0, S.cae * .8);
    S.cae = 0;
  }
  // el plano de las ruedas es B.y, B.cabeceo y B.ladeo; el cuerpo se mueve respecto a él
  const H = S.hv, largo = R[0][1] - R[n - 1][1], zm = (R[0][1] + R[n - 1][1]) / 2;
  const d = n > 2 ? (H[0] + H[1]) / 2 : H[0], t = n > 2 ? (H[2] + H[3]) / 2 : H[1];
  const pc = (d - t) / largo, pl = n > 2 ? ((H[1] - H[0]) / (2 * R[1][0]) + (H[3] - H[2]) / (2 * R[3][0])) / 2 : 0;
  B.y = (d + t) / 2 - pc * zm;
  B.cabeceo = Math.atan(pc);
  B.ladeo = Math.atan(pl);
  B.incl = n > 2 ? 0 : -S.lean;
  Marcha.aire = S.aire;
  const firme = S.u * S.u / 780, aspero = Marcha.tierra ? Math.min(1, Math.abs(S.u) / 6) * .55 : 0;
  Marcha.vibra += (clamp(S.aire ? 0 : Math.max(firme * .35, aspero), 0, 1) - Marcha.vibra) * suaviza(6, dt);
  if (n > 2) {
    M.g.position.set(B.x, B.y, B.z);
    M.g.rotation.set(-B.cabeceo, g, B.ladeo, 'YXZ');
    M.cuerpo.position.y = S.Y - B.y;
    M.cuerpo.rotation.set(-(S.cab - B.cabeceo), 0, S.lad - B.ladeo);
    for (let i = 0; i < n; i++) M.viaje[i] = H[i] - (B.y + pc * R[i][1] + pl * R[i][0]);
  } else { // el marco va con el cuerpo; las ruedas se corren dentro de él
    const salta = S.salto, y = S.Y - R[1][1] * Math.sin(salta);
    M.g.position.set(B.x, est.andar === 'bici' ? B.y - R[1][1] * Math.sin(salta) : y, B.z);
    M.g.rotation.set(-((est.andar === 'bici' ? B.cabeceo : S.cab) + salta), g, B.incl + (M.vence || 0), 'YXZ');
    M.viaje[0] = Math.max(-F.muelle.baja, H[0] - S.Y - S.cab * R[0][1] - salta * largo);
    M.viaje[1] = H[1] - S.Y - S.cab * R[1][1];
  }
  M.material.userData.freno.value += ((B.frena && B.v >= -.1 ? 1 : 0) - M.material.userData.freno.value) * suaviza(18, dt);
  M.posa(dt);
  Marcha.subida = dt > 0 ? (B.y - previo) / dt : 0;
}

// ---------------------------------------------------------------- cámara (el encuadre de cada cuadro lo hace toma.js)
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
  if (pt.size === 2) { // dos dedos sobre la imagen: acercan o alejan
    const [a, b] = [...pt.values()], d = Math.max(30, Math.hypot(a[0] - b[0], a[1] - b[1]));
    Marcha.quietoRaton = 0;
    if (Marcha.pinza) acercaCalle(Math.log(Marcha.pinza / d));
    Marcha.pinza = d;
    return;
  }
  Marcha.pinza = 0;
  // en una pantalla pequeña el mismo gesto recorre menos píxeles
  const k = tacto.on ? .26 * clamp(620 * tacto.k / Math.min(innerWidth, innerHeight), .8, 1.6) / tacto.k : .26;
  giraVista(-dx * k, dy * k * .62);
}
// Gira la mirada estos grados: hacia la izquierda y hacia abajo. La usan el arrastre, el ratón preso y el control de juego
function giraVista(lado, baja) {
  const pie = est.andar === 'pie', primera = Marcha.vista === 2;
  Marcha.quietoRaton = 0;
  if (pie) Marcha.cg += lado;
  else {
    const m = (Marcha.mx || 0) + lado;
    Marcha.mx = primera ? clamp(m, -125, 125) : vuelta(m); // por fuera se le puede dar toda la vuelta al vehículo
  }
  Marcha.ci = clamp(Marcha.ci + baja, primera ? (pie ? -62 : -45) : -38, primera ? (pie ? 60 : 45) : 62);
}
function muestraModelo() {
  const M = Marcha.M, dentro = Marcha.vista === 2;
  if (!M) return;
  M.g.visible = !(Marcha.oculta || dentro && est.andar === 'pie');
  M.cabeza.forEach(m => m.visible = !dentro && (m !== M.casco || est.andar !== 'pie' || !!est.juego));
  if (M.cabina) M.cabina.visible = dentro;
}
Marcha.muestra = muestraModelo;
Marcha.gira = giraVista;
Marcha.modos = ANDAR;
const camaraCalle = dt => Toma.cuadro(dt); // la cámara de la calle vive en toma.js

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
  detenRuedas();
  Pie.reinicia();
}
function recorreCalle(dt) {
  if (!Marcha.M) return;
  Entorno.actualiza(B.x, B.z);
  if (conJuego !== !!est.juego) { // el casco de obra solo se usa en el juego
    conJuego = !!est.juego;
    muestraModelo();
  }
  const q = mandos();
  if (Propios.guia(dt, q)) afirma(); // subiendo a su vehículo o bajando de él
  else {
    if (est.andar === 'pie') camina(dt, q);
    else conduce(dt, q);
    afirma();
    asienta(dt);
  }
  camaraCalle(dt);
  alumbraPaso();
  llantas.cuadro(dt);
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
  const P = ANDAR[modo], sube = modo === 'pie' ? 1 : .6; // a pie, la misma altura que revisa cabe(): si no, aparecía enterrado en una grada o en una tarima
  const prueba = (x, z, g, ref) => {
    Marcha.piso = ref;
    Entorno.actualiza(x, z, true);
    return cabe(P, x, z, g) ? { x, z, g, piso: Entorno.piso(x, z, ref, sube) } : null;
  };
  const suelto = ciudad.apoyoEn(x, z) + .45, dentro = ciudad.edificioEn(x, z) >= 0, v = viaCerca(x, z);
  if (modo === 'pie') {
    if (!dentro) { const p = prueba(x, z, g ?? 0, v?.br && v.d < v.w / 2 ? v.y + .4 : suelto); if (p) return { ...p, g: g ?? orientado(v, x, z, V.g + 180) }; }
    for (let r = 1.5; r < 60; r += 1.5) for (let a = 0; a < 12; a++) {
      const q = a / 12 * 6.283 + r, px = x + Math.sin(q) * r, pz = z + Math.cos(q) * r;
      if (ciudad.edificioEn(px, pz) >= 0) continue;
      if (Math.hypot(px - Entorno.x, pz - Entorno.z) > 25) Entorno.actualiza(px, pz, true);
      Marcha.piso = ciudad.apoyoEn(px, pz) + .45;
      if (cabe(P, px, pz, 0)) return { x: px, z: pz, g: g ?? orientado(v, px, pz, V.g + 180), piso: Entorno.piso(px, pz, Marcha.piso, sube) };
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
  pie: 'W A S D para caminar, Mayús para correr. Espacio: saltar o trepar. F: subirse a su vehículo.',
  bici: 'W para pedalear, A y D para girar, S para frenar. F: bajarse. Arrastre para mirar.',
  moto: 'W para acelerar, A y D para inclinarse, S para frenar. Espacio: freno de atrás. F: bajarse.',
  carro: 'W para acelerar, A y D para girar, S para frenar y retroceder. Espacio: freno de mano, para derrapar. F: bajarse.',
  volqueta: 'W para acelerar, A y D para girar, S para frenar y retroceder. Es pesada: frene con tiempo. F: bajarse.',
};
const AYUDA_TACTIL = {
  pie: 'Camine con el pulgar LADO y arrastre la imagen para mirar. Saltar también sirve para trepar.',
  bici: 'GIRE y pedalee con el botón grande.',
  moto: 'GIRE y acelere con el botón grande.',
  carro: 'GIRE y acelere con el botón grande.',
  volqueta: 'GIRE y acelere con el botón grande. Es pesada: frene con tiempo.',
};
function ayudaDe(modo) {
  if (Mando.gamepad?.activo || !tacto.on) return control.ayuda(modo, `${AYUDA_ANDAR[modo]} C: cambiar cámara.`);
  const lado = tacto.ajustes.lado === 'derecha' ? 'derecho' : 'izquierdo';
  return AYUDA_TACTIL[modo].replace('GIRE', tacto.ajustes.giro === 'flechas' ? 'Gire con las flechas' : 'Gire con el pulgar LADO').replace('LADO', lado);
}
// Lista de controles del modo, para la pausa: [control, para qué sirve]
function controlesDe(modo) {
  const pie = modo === 'pie', dos = modo === 'moto' || modo === 'bici';
  if (tacto.on) return [
    [!pie && tacto.ajustes.giro === 'flechas' ? 'Flechas' : 'Palanca', pie ? 'Caminar, donde apoye el pulgar' : 'Girar'],
    ...(pie ? [['Correr', 'Un toque lo deja puesto. Tras un segundo, más rápido'], ['Saltar', 'Saltar, trepar un muro bajo o pasar por encima']] : [[modo === 'bici' ? 'Pedalear' : 'Acelerar', 'Manténgalo para ir más rápido'], ['Frenar', 'Detenerse. Ya quieto, púlselo otra vez para retroceder'], ['Freno de mano', dos ? 'Traba la rueda de atrás' : 'Traba las ruedas de atrás, para derrapar'], [modo === 'bici' ? 'Timbre' : 'Pito', 'Avisar']]),
    est.juego ? ['Botón grande', 'Hablar y trabajar: se enciende cuando hay algo que hacer'] : ['A la vía', 'Aparece si queda atascado'],
    ['Arrastrar la imagen', 'Mirar alrededor'], ['Dos dedos', 'Acercar o alejar'], ['Tocar un edificio', 'Ver su ficha, si va despacio'], ['Minimapa', 'Abrir el mapa'],
  ];
  return [
    ...(pie ? [['W A S D', 'Caminar'], ['Mayús', 'Correr. Si la sostiene, más rápido'], ['Espacio', 'Saltar, trepar un muro bajo o pasar por encima']] : [['W', modo === 'bici' ? 'Pedalear' : 'Acelerar'], ['A D', 'Girar'], ['S', 'Frenar y retroceder'], ['Espacio', dos ? 'Freno de atrás' : 'Freno de mano, para derrapar'], ['Mayús', 'Ir más rápido'], ['P', modo === 'bici' ? 'Timbre' : 'Pito']]),
    ['Arrastrar', 'Mirar alrededor'], ['Rueda', 'Acercar la cámara'], ['C', 'Cambiar cámara'], ['E', est.juego ? 'Hablar y trabajar' : 'Volver a la vía si queda atascado'],
    ['F', pie ? 'Subirse a su vehículo' : 'Bajarse'], ['1 a 5', 'Cambiar de vehículo'], ['G', 'Mapa'], ['M', 'Sonido'],
  ];
}
// modo: 'pie' | 'moto' | 'carro' | 'volqueta' | 'bici', o null para volver a la vista del mapa. donde: {x, z, g} opcional.
// sigue: el cambio se ve (se sube o se baja caminando) y donde es el sitio exacto, con piso; la cámara no da saltos.
function andar(modo, donde, sigue) {
  modo = ANDAR[modo] ? modo : null;
  if (modo === est.andar && !donde) return;
  if (!sigue) Propios.corta();
  const venia = est.andar;
  if (est.vuelo) volar(false);
  anim = null;
  if (typeof cierraFicha === 'function') cierraFicha();
  if (Marcha.M) Marcha.M.g.visible = false;
  if (modo) {
    const libre = venia && !donde, lugar = sigue ? donde : ubica(modo, donde?.x ?? (libre ? B.x : V.x), donde?.z ?? (libre ? B.z : V.z), donde?.g ?? (libre ? B.g : undefined));
    if (!venia) Marcha.fovMapa = cam.fov;
    const P = Marcha.P = ANDAR[modo], salto = !sigue && (!venia || !!donde || Math.hypot(lugar.x - B.x, lugar.z - B.z) > 12);
    est.andar = modo;
    est.bici = true;
    Marcha.M = modelo(modo);
    Propios.toma(modo);
    Marcha.piso = lugar.piso;
    Object.assign(B, { x: lugar.x, z: lugar.z, g: lugar.g, y: lugar.piso, v: 0, gas: 0, acel: 0, dobla: 0, volante: 0, incl: 0, ladeo: lugar.rz || 0, cabeceo: -(lugar.rx || 0), frena: false, o: Marcha.M.g, medio: P.medio });
    Object.assign(Marcha, { vx: 0, vz: 0, derrape: 0, sacude: 0, subida: 0, oculta: false });
    if (!sigue) Object.assign(Marcha, { mx: 0, alza: 0, ci: Marcha.vista === 2 ? P.baja || 0 : P.cam[2], cy: B.y + (Marcha.vista === 2 ? 0 : P.cam[1]) });
    Object.assign(bien, { x: B.x, z: B.z, g: B.g, piso: lugar.piso });
    detenRuedas();
    Pie.reinicia();
    if (salto) Object.assign(Marcha, { cg: B.g, cd: P.cam[0], zoom: 1, fk: 0 });
    if (!sigue) {
      ciudad.despejaTrafico?.(B.x, B.z, 5 + P.medio[1]);
      Entorno.actualiza(B.x, B.z, true);
    }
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
    llantas.limpia(); // desde arriba nadie las actualiza: el humo quedaría detenido en el aire
    llantas.cuadro(0);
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
// lo que usa propios.js
Marcha.ayuda = { ANDAR, viaCerca, hayCampo, empujaTrafico, cabeEn: (P, x, z, g, y) => P.c.every(([o, r]) => Entorno.empuja(x + Math.sin(g * rad) * o, z + Math.cos(g * rad) * o, r + .05, y, false) < .002) };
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
    if (!e.repeat && est.andar === 'pie' && !congelado()) Pie.pide = .16; // un toque más corto que un cuadro también cuenta
    return true;
  }
  if (k === 'e') { if (!e.repeat) pulsaAccion(); return true; }
  if (e.repeat) return false;
  if (k === 'f') { if (!congelado()) Propios.tecla(); return true; }
  if (k === 'c') { cambiaVista(); return true; }
  if (k === 'm') { sonido.alterna(); return true; }
  if (k === 'p') { if (est.andar !== 'pie') sonido.pito(true); return true; }
  if (k === 'b') { // en el juego se cambia con las teclas 1 a 5
    if (est.juego || document.body.classList.contains('en-modal') || mapaJuego.abierto) return true;
    if (est.andar === 'bici') andar(null);
    else if (!Propios.pide('bici')) juego.cambia('bici');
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
#mandoSalta { --d: 66px; --x: 89px; --y: 1px; }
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
body[data-andar=pie] :is(#mandoGas, #mandoFreno, #mandoMano, #mandoPito), body:not([data-andar=pie]) :is(#mandoCorre, #mandoSalta) { display: none; }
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
  #mandoSalta { --d: 62px; --x: 81px; }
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
    sube: '<path d="M4 20V9.5A5.5 5.5 0 0 1 9.5 4H20v16zM8.5 11H16V7.5h-4A3.5 3.5 0 0 0 8.5 11zM16 14.5h1.5"/>',
    baja: '<path d="M12 20V9.5A5.5 5.5 0 0 1 17.5 4H21v16zM8.5 8.5 5 12l3.5 3.5M5 12h5"/>',
    salta: '<path d="M12 14V4M7.5 8.3 12 3.8l4.5 4.5M4.5 20c2-3.4 13-3.4 15 0"/>',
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
    ${boton('mandoSalta', 'Saltar o trepar', ICO.salta, 'Saltar')}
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

  sigue($('mandoSalta'), () => { activa('mandoSalta', q.mano = true); if (!congelado()) Pie.pide = .16; tacto.vibra(8); }, () => activa('mandoSalta', q.mano = false));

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

return { andar, bici, recorreCalle, FISICA, teclaCalle, miraCalle, acercaCalle, cambiaVista, vistaDentro, pisoCalle, ayudaDe, controlesDe, Marcha, Mando };
})();
