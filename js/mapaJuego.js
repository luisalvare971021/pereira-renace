// Mapa del juego: plano dibujado con los datos de la ciudad, minimapa, mapa grande, ruta por la red vial y marcador del objetivo.
'use strict';
const mapaJuego = (() => {
  const TEMA = {
    dia: { suelo: '#dfe5e2', edificio: '#c3cbcd', via: '#ffffff', borde: '#aebabf', sendero: '#eef1ef', agua: '#9cc3d3', texto: '#14232b', halo: '#ffffffd9', d: ['', '#d9c62f', '#e39a1f', '#cf3a2b'], hecho: '#1f8a66', guia: '#0b6f87' },
    noche: { suelo: '#17262f', edificio: '#2b3d48', via: '#566b77', borde: '#0e1a21', sendero: '#34474f', agua: '#1f4a5e', texto: '#edf2f4', halo: '#0e1a21d9', d: ['', '#f2e14c', '#eba52c', '#e8594a'], hecho: '#46c69a', guia: '#7ed3e4' }
  };
  const tema = () => TEMA[document.body.classList.contains('noche') ? 'noche' : 'dia'];
  const hechos = b => juego.hechos.has(b);

  // ---- índices, se arman una sola vez
  const CELDA = 200;
  const clave = (i, j) => (i + 100) * 1000 + j + 100;
  let vias = null;       // celda -> índices de vía
  let danados = null;    // celda -> edificios con daño
  let vista = null;      // última pasada que dibujó cada vía
  let pasada = 0;
  function indexa() {
    vias = new Map();
    danados = new Map();
    vista = new Uint32Array(ciudad.V.length);
    const mete = (m, k, v) => {
      const l = m.get(k);
      if (!l) m.set(k, [v]);
      else if (l[l.length - 1] !== v) l.push(v);
    };
    ciudad.V.forEach((r, n) => {
      for (const p of r.q) mete(vias, clave(Math.floor(p[0] / CELDA), Math.floor(p[2] / CELDA)), n);
    });
    for (let b = 0; b < ciudad.dm.length; b++) {
      if (!(ciudad.dm[b] & 15)) continue;
      const [x, z] = ciudad.centro(b);
      mete(danados, clave(Math.floor(x / CELDA), Math.floor(z / CELDA)), b);
    }
  }
  function contorno(c, b) {
    const n = ciudad.nv[b];
    const k = ciudad.ini[b];
    c.moveTo(ciudad.co[k * 2] / 5, ciudad.co[k * 2 + 1] / 5);
    // sin closePath: el relleno se cierra solo, y closePath se vuelve lentísimo en trazos de miles de contornos
    for (let i = 1; i < n; i++) c.lineTo(ciudad.co[(k + i) * 2] / 5, ciudad.co[(k + i) * 2 + 1] / 5);
  }

  // ---- plano: dibuja en metros el rectángulo pedido. e = píxeles por metro
  function dibuja(c, x, z, e, w, h) {
    if (!vias) indexa();
    const P = tema();
    const x0 = x - w / 2 / e;
    const x1 = x + w / 2 / e;
    const z0 = z - h / 2 / e;
    const z1 = z + h / 2 / e;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = P.suelo;
    c.fillRect(0, 0, w, h);
    c.setTransform(e, 0, 0, e, w / 2 - x * e, h / 2 - z * e);
    c.lineJoin = c.lineCap = 'round';
    c.strokeStyle = P.agua;
    for (const [, ancho, q] of ciudad.m.water) {
      c.lineWidth = Math.max(ancho, 1.6 / e);
      c.beginPath();
      for (let i = 0; i < q.length; i += 2) i ? c.lineTo(q[i], q[i + 1]) : c.moveTo(q[i], q[i + 1]);
      c.stroke();
    }
    const celdas = [];
    for (let i = Math.floor(x0 / CELDA) - 1; i <= Math.floor(x1 / CELDA) + 1; i++) for (let j = Math.floor(z0 / CELDA) - 1; j <= Math.floor(z1 / CELDA) + 1; j++) celdas.push(clave(i, j));
    // edificios: solo cuando se alcanzan a distinguir
    const cerca = e > .32;
    if (cerca) {
      const ya = new Set();
      let tanda = 0;
      c.fillStyle = P.edificio;
      c.beginPath();
      for (let i = Math.floor(x0 / 40); i <= Math.floor(x1 / 40); i++) for (let j = Math.floor(z0 / 40); j <= Math.floor(z1 / 40); j++) {
        for (const b of ciudad.cel.get(i * 1000 + j) || []) {
          if (ya.has(b)) continue;
          ya.add(b);
          if (ciudad.dm[b] & 15) continue;
          contorno(c, b);
          if (++tanda % 400) continue;
          c.fill();
          c.beginPath();
        }
      }
      c.fill();
    }
    // vías, de las menores a las avenidas
    pasada++;
    const grupos = [[], [], [], [], []];
    for (const k of celdas) for (const n of vias.get(k) || []) {
      if (vista[n] === pasada) continue;
      vista[n] = pasada;
      const r = ciudad.V[n];
      if (r.cl > 2 && e < .5 || r.cl === 2 && e < .09) continue;
      grupos[r.cl].push(r);
    }
    const traza = (cl, color, extra) => {
      c.strokeStyle = color;
      const minimo = [2.6, 2, 1.1, .9, .8][cl] / e;
      const porAncho = new Map();
      for (const r of grupos[cl]) {
        const a = Math.max(r.w, minimo) + extra;
        if (!porAncho.has(a)) porAncho.set(a, []);
        porAncho.get(a).push(r);
      }
      for (const [a, l] of porAncho) {
        c.lineWidth = a;
        c.beginPath();
        for (const r of l) r.q.forEach((p, i) => i ? c.lineTo(p[0], p[2]) : c.moveTo(p[0], p[2]));
        c.stroke();
      }
    };
    traza(4, P.sendero, 0);
    traza(3, P.sendero, 0);
    if (cerca) for (const cl of [2, 1, 0]) traza(cl, P.borde, 1.6 / e);
    for (const cl of [2, 1, 0]) traza(cl, P.via, 0);
    // daño y avance
    const lado = 2.2 / e;
    for (let d = 1; d <= 4; d++) {
      c.fillStyle = d === 4 ? P.hecho : P.d[d];
      c.beginPath();
      for (const k of celdas) for (const b of danados.get(k) || []) {
        if ((hechos(b) ? 4 : ciudad.dm[b] & 15) !== d) continue;
        if (cerca) contorno(c, b);
        else {
          const [bx, bz] = ciudad.centro(b);
          c.rect(bx - lado / 2, bz - lado / 2, lado, lado);
        }
      }
      c.fill();
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
  }

  // Lienzo guardado que solo se vuelve a dibujar cuando la vista se sale de él
  class Plano {
    constructor() {
      this.lienzo = document.createElement('canvas');
      this.c = this.lienzo.getContext('2d', { alpha: false });
      this.e = 0;
    }
    asegura(x, z, e, lado) {
      const margen = (this.lienzo.width / this.e - lado / e) / 2;
      const igual = this.e === e && this.tema === tema() && this.version === juego.version && this.lado === lado;
      if (igual && Math.abs(x - this.x) < margen && Math.abs(z - this.z) < margen) return;
      const n = Math.round(lado * 1.7);
      if (this.lienzo.width !== n) this.lienzo.width = this.lienzo.height = n;
      Object.assign(this, { x, z, e, lado, tema: tema(), version: juego.version });
      dibuja(this.c, x, z, e, n, n);
    }
  }

  // ---- ruta por la red vial (A*). A pie se ignora el sentido de las vías
  let red = null;
  function armaRed() {
    const G = ciudad.red;
    const n = G.sal.length;
    const padre = Int32Array.from({ length: n }, (_, i) => i);
    const raiz = i => {
      while (padre[i] !== i) i = padre[i] = padre[padre[i]];
      return i;
    };
    const vecinos = Array.from({ length: n }, () => []);
    for (let e = 0; e < G.ini.length; e++) {
      if (G.mega[e]) continue;
      vecinos[G.a[e]].push([e, G.b[e], 0]);
      vecinos[G.b[e]].push([e, G.a[e], G.uni[e]]);
      padre[raiz(G.a[e])] = raiz(G.b[e]);
    }
    // solo sirve la parte conectada más grande
    const cuenta = new Map();
    for (let i = 0; i < n; i++) cuenta.set(raiz(i), (cuenta.get(raiz(i)) || 0) + 1);
    const mayor = [...cuenta].sort((a, b) => b[1] - a[1])[0][0];
    const px = new Float32Array(n);
    const pz = new Float32Array(n);
    const util = new Uint8Array(G.ini.length);
    for (let e = 0; e < G.ini.length; e++) {
      const i = G.ini[e];
      const f = i + G.n[e] - 1;
      px[G.a[e]] = G.x[i];
      pz[G.a[e]] = G.z[i];
      px[G.b[e]] = G.x[f];
      pz[G.b[e]] = G.z[f];
      util[e] = !G.mega[e] && raiz(G.a[e]) === mayor ? 1 : 0;
    }
    red = { G, vecinos, px, pz, util, g: new Float32Array(n), de: new Int32Array(n), por: new Int32Array(n), sello: new Uint32Array(n), listo: new Uint32Array(n), vez: 0, penas: new Uint8Array(G.ini.length) };
  }
  // tramo útil más cercano: { d, e, s, x, z, y, tx, tz, w, uni, br }
  // Tableros de puente en celdas de 20 m: [x, z, altura, medio ancho]
  function armaTableros() {
    const t = red.tableros = new Map();
    for (const r of ciudad.V) if (r.br) for (let k = 1; k < r.q.length; k++) { // también los peatonales
      const a = r.q[k - 1];
      const b = r.q[k];
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 2));
      for (let i = 0; i <= n; i++) {
        const q = [0, 2, 1].map(j => a[j] + (b[j] - a[j]) * i / n);
        q.push(Math.max(r.w / 2, 1.2));
        const c = clave(Math.floor(q[0] / 20), Math.floor(q[1] / 20));
        if (!t.has(c)) t.set(c, []);
        t.get(c).push(q);
      }
    }
  }
  function sinAltura(x, z) { // ¿hay un tablero tan bajo que un vehículo no cabe debajo?
    const i = Math.floor(x / 20);
    const j = Math.floor(z / 20);
    const y = H(x, z);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of red.tableros.get(clave(i + a, j + b)) || []) {
      const alto = q[2] - y;
      if (alto > .9 && alto < 3.4 && Math.hypot(q[0] - x, q[1] - z) < q[3] - .2) return true;
    }
    return false;
  }
  // Encarece los tramos que en el modelo pasan bajo o contra una construcción, y los pasos estrechos con andamios
  const ESTRECHOS = [[1620, 17, 16]]; // costado de la catedral
  function pena(e, aPie) {
    const { G, penas } = red;
    if (!red.tableros) armaTableros();
    if (!penas[e]) {
      let v = 1;
      if (!G.br[e]) for (let k = G.ini[e] + 1; k < G.ini[e] + G.n[e] && v === 1; k++) {
        const l = G.s[k] - G.s[k - 1];
        const n = Math.max(1, Math.ceil(l / 2.5));
        for (let i = 0; i < n && v === 1; i++) {
          const x = G.x[k - 1] + (G.x[k] - G.x[k - 1]) * i / n;
          const z = G.z[k - 1] + (G.z[k] - G.z[k - 1]) * i / n;
          if (ciudad.edificioEn(x, z) >= 0) v = 2;
          else if (sinAltura(x, z) || ESTRECHOS.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2])) v = 3;
        }
      }
      penas[e] = v;
    }
    return penas[e] === 1 || penas[e] === 3 && aPie ? 0 : 900;
  }
  // y, opcional: altura de quien pregunta, para no confundir un puente con la vía que pasa debajo
  function tramoCerca(x, z, y) {
    if (!red) armaRed();
    const { G, util } = red;
    let mejor = null;
    let m = 1e9;
    for (const alcance of [1, 3, 10, 40, 160]) {
      const i0 = Math.floor(x / 40);
      const j0 = Math.floor(z / 40);
      for (let i = i0 - alcance; i <= i0 + alcance; i++) for (let j = j0 - alcance; j <= j0 + alcance; j++) {
        const l = G.rej.get(i * 1000 + j);
        if (!l) continue;
        for (let q = 0; q < l.length; q += 2) {
          const e = l[q];
          if (!util[e]) continue;
          const k = l[q + 1];
          const ax = G.x[k - 1];
          const az = G.z[k - 1];
          const dx = G.x[k] - ax;
          const dz = G.z[k] - az;
          const L = Math.hypot(dx, dz) || 1;
          const t = clamp(((x - ax) * dx + (z - az) * dz) / (L * L), 0, 1);
          let d = Math.hypot(ax + dx * t - x, az + dz * t - z);
          if (d >= m) continue;
          if (y !== undefined && Math.abs((G.br[e] ? G.y[k - 1] + (G.y[k] - G.y[k - 1]) * t : H(x, z)) - y) > 2.5) d += 60;
          if (d >= m) continue;
          m = d;
          mejor = { d, e, s: G.s[k - 1] + L * t, x: ax + dx * t, z: az + dz * t, y: G.y[k - 1] + (G.y[k] - G.y[k - 1]) * t, tx: dx / L, tz: dz / L, w: G.w[e], uni: G.uni[e], br: G.br[e] };
        }
      }
      if (mejor && m < alcance * 40) break;
    }
    return mejor;
  }
  function ruta(ax, az, bx, bz, aPie, ay, rumbo) {
    const A = tramoCerca(ax, az, ay);
    const Z = tramoCerca(bx, bz);
    if (!A || !Z) return null;
    const { G, vecinos, px, pz, g, de, por, sello, listo } = red;
    const vez = ++red.vez;
    const contra = aPie ? 1 : 5;
    const tramos = [];
    if (A.e === Z.e && (aPie || !G.uni[A.e] || Z.s >= A.s)) tramos.push([A.e, A.s, Z.s]);
    else {
      const monton = [];
      const sube = (f, i) => {
        let k = monton.push([f, i]) - 1;
        while (k && monton[k][0] < monton[(k - 1) >> 1][0]) {
          const p = (k - 1) >> 1;
          [monton[k], monton[p]] = [monton[p], monton[k]];
          k = p;
        }
      };
      const saca = () => {
        const r = monton[0];
        const u = monton.pop();
        if (monton.length) {
          monton[0] = u;
          for (let k = 0; ;) {
            let q = 2 * k + 1;
            if (q >= monton.length) break;
            if (q + 1 < monton.length && monton[q + 1][0] < monton[q][0]) q++;
            if (monton[q][0] >= monton[k][0]) break;
            [monton[k], monton[q]] = [monton[q], monton[k]];
            k = q;
          }
        }
        return r;
      };
      const relaja = (i, coste, desde, e) => {
        if (sello[i] === vez && g[i] <= coste) return;
        sello[i] = vez;
        g[i] = coste;
        de[i] = desde;
        por[i] = e;
        sube(coste + Math.hypot(px[i] - bx, pz[i] - bz), i);
      };
      // en un vehículo, salir por donde ya se va cuesta menos que dar la vuelta en plena calle
      const va = rumbo === undefined ? 0 : Math.sin(rumbo * rad) * A.tx + Math.cos(rumbo * rad) * A.tz;
      relaja(G.b[A.e], G.L[A.e] - A.s + (va < -.3 ? 160 : 0), -1, A.e);
      relaja(G.a[A.e], A.s * (G.uni[A.e] ? contra : 1) + (va > .3 ? 160 : 0), -1, A.e);
      let fin = -1;
      let total = 1e9;
      while (monton.length) {
        const [f, i] = saca();
        if (f >= total) break;
        if (listo[i] === vez) continue;
        listo[i] = vez;
        if (i === G.a[Z.e] && g[i] + Z.s < total) { total = g[i] + Z.s; fin = i; }
        const vuelta = (G.L[Z.e] - Z.s) * (G.uni[Z.e] ? contra : 1);
        if (i === G.b[Z.e] && g[i] + vuelta < total) { total = g[i] + vuelta; fin = i; }
        for (const [e, j, alReves] of vecinos[i]) relaja(j, g[i] + G.L[e] * (alReves ? contra : 1) + (alReves && !aPie ? 150 : 0) + pena(e, aPie), i, e); // ni un tramo corto en contravía, si hay otro camino cercano
      }
      if (fin < 0) return null;
      tramos.push(fin === G.a[Z.e] ? [Z.e, 0, Z.s] : [Z.e, G.L[Z.e], Z.s]);
      let i = fin;
      while (de[i] >= 0) {
        const e = por[i];
        tramos.unshift(G.b[e] === i ? [e, 0, G.L[e]] : [e, G.L[e], 0]);
        i = de[i];
      }
      tramos.unshift([A.e, A.s, i === G.b[A.e] ? G.L[A.e] : 0]);
    }
    return alisa(tramos, aPie);
  }
  // Une los tramos en puntos cada 4 m, por el carril derecho, y suaviza las esquinas
  function alisa(tramos, aPie) {
    const { G } = red;
    const pts = [];
    const pon = (e, s, d) => {
      let k = G.ini[e] + 1;
      const fin = G.ini[e] + G.n[e] - 1;
      while (k < fin && G.s[k] < s) k++;
      const l = G.s[k] - G.s[k - 1] || 1;
      const t = clamp((s - G.s[k - 1]) / l, 0, 1);
      const dx = (G.x[k] - G.x[k - 1]) / l;
      const dz = (G.z[k] - G.z[k - 1]) / l;
      const lat = aPie || G.uni[e] ? 0 : G.w[e] / 4;
      const x = G.x[k - 1] + (G.x[k] - G.x[k - 1]) * t - dz * lat * d;
      const z = G.z[k - 1] + (G.z[k] - G.z[k - 1]) * t + dx * lat * d;
      const y = G.y[k - 1] + (G.y[k] - G.y[k - 1]) * t;
      pts.push([x, G.br[e] ? y : Math.max(H(x, z), y - .5), z, 0, G.br[e]]);
    };
    for (const [e, s0, s1] of tramos) {
      const l = Math.abs(s1 - s0);
      const d = s1 >= s0 ? 1 : -1;
      const n = Math.max(1, Math.round(l / 4));
      for (let i = 0; i < n; i++) pon(e, s0 + (s1 - s0) * (i + .5) / n, d);
    }
    for (let k = 0; k < 2; k++) for (let i = 1; i < pts.length - 1; i++) {
      pts[i][0] += ((pts[i - 1][0] + pts[i + 1][0]) / 2 - pts[i][0]) * .5;
      pts[i][2] += ((pts[i - 1][2] + pts[i + 1][2]) / 2 - pts[i][2]) * .5;
    }
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i];
      if (!p[4]) p[1] = Math.max(H(p[0], p[2]), p[1] - .3);
      p[3] = pts[i - 1][3] + Math.hypot(p[0] - pts[i - 1][0], p[2] - pts[i - 1][2]);
    }
    return pts;
  }

  // ---- guía viva: cinta en el suelo, haz del objetivo y distancia
  let guia = null;       // { x, z, pts, i }
  let tRuta = 0;
  let cinta = null;
  let haz = null;
  let aro = null;
  const MAXC = 90;
  function armaEscena() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXC * 6), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(MAXC * 4), 2).setUsage(THREE.DynamicDrawUsage));
    const idx = [];
    for (let i = 0; i < MAXC - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(idx);
    const comun = { transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true };
    const uniforms = { uNoche: ciudad.U.uNoche, uFin: { value: 300 }, uT: ciudad.U.uT };
    cinta = new THREE.Mesh(g, new THREE.ShaderMaterial({
      ...comun, uniforms, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -16,
      vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 vU; uniform float uNoche, uFin;
        void main() {
          float borde = 1. - smoothstep(.78, 1., abs(vU.x));
          float p = fract((vU.y + abs(vU.x) * .55) / 4.);
          float f = max(fwidth((vU.y + abs(vU.x) * .55) / 4.), .001);
          float flecha = smoothstep(.0, f, p) * (1. - smoothstep(.55, .55 + f, p));
          flecha = mix(flecha, .55, smoothstep(.25, .8, f));
          float a = borde * mix(.30, .92, flecha) * smoothstep(1.5, 7., vU.y) * (1. - smoothstep(uFin - 60., uFin, vU.y));
          gl_FragColor = vec4(vec3(.05, .62, .80) * mix(1.25, .55, uNoche), a);
        }`
    }));
    cinta.frustumCulled = false;
    cinta.renderOrder = 3;
    haz = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 24, 1, true).translate(0, .5, 0), new THREE.ShaderMaterial({
      ...comun, blending: THREE.AdditiveBlending, uniforms: { uNoche: ciudad.U.uNoche, uCerca: { value: 1 } },
      vertexShader: 'varying float vY; varying vec3 vN, vV; void main() { vY = position.y; vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * vec3(position.x, 0., position.z); vV = -p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying float vY; varying vec3 vN, vV; uniform float uNoche, uCerca; void main() { float c = abs(dot(normalize(vN), normalize(vV))); float a = pow(1. - vY, 1.7) * smoothstep(0., .9, c) * smoothstep(0., .02, vY) * uCerca; gl_FragColor = vec4(vec3(.10, .75, .95) * mix(.75, .35, uNoche) * a, 1.); }'
    }));
    haz.frustumCulled = false;
    haz.renderOrder = 6;
    aro = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      ...comun, depthTest: true, uniforms: { uNoche: ciudad.U.uNoche }, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -16,
      vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform float uNoche; void main() { gl_FragColor = vec4(vec3(.08, .72, .92) * mix(1.4, .7, uNoche), .85); }'
    }));
    aro.renderOrder = 4;
    for (const o of [cinta, haz, aro]) {
      o.visible = false;
      ciudad.raiz.add(o);
    }
  }
  function alturaEn(x, z) {
    if (PlazaBolivar.margen(x, z) > .3) return ciudad.pisoPlaza(x, z) + .02;
    const v = ciudad.viaMasCercana(x, z);
    if (v && v.br && v.d < v.w / 2 + 1) return v.y + ciudad.alzaCalzada();
    return H(x, z) + (v && v.d < v.w / 2 + .3 ? ciudad.alzaCalzada() : ciudad.alzaAnden());
  }
  function objetivo(p) { // p: { x, z, r } o null
    if (!cinta) armaEscena();
    if (!p) {
      guia = null;
      cinta.visible = haz.visible = aro.visible = false;
      return;
    }
    if (guia && guia.x === p.x && guia.z === p.z) return;
    guia = { x: p.x, z: p.z, r: p.r || 3, y: alturaEn(p.x, p.z), pts: null, i: 0, d: Math.hypot(p.x - B.x, p.z - B.z) };
    tRuta = 0;
    haz.position.set(p.x, guia.y + 2.4, p.z); // por encima de la gente
    aro.position.set(p.x, guia.y + .06, p.z);
    haz.visible = aro.visible = true;
  }
  // ¿hay paso libre en línea recta hasta el objetivo? Se revisa unas veces por segundo
  let tPaso = 0;
  let libre = false;
  function despejadoHasta(d) {
    if (T < tPaso && T > tPaso - 1) return libre;
    tPaso = T + .3;
    libre = true;
    const dx = guia.x - B.x;
    const dz = guia.z - B.z;
    // tres líneas: el centro y los hombros, para no rozar una esquina
    for (let m = 1.2; m < d - .6 && libre; m += .8) for (const lado of [0, .45, -.45]) {
      if (ciudad.edificioEn(B.x + (dx * m - dz * lado) / d, B.z + (dz * m + dx * lado) / d) >= 0) libre = false;
    }
    return libre;
  }
  function actualiza(dt) {
    if (!guia) return;
    const directo = Math.hypot(guia.x - B.x, guia.z - B.z);
    tRuta -= dt;
    // avanza sobre la ruta y recalcula si uno se sale
    let lejos = 1e9;
    if (guia.pts) {
      const P = guia.pts;
      for (let i = Math.max(0, guia.i - 6); i < Math.min(P.length, guia.i + 9); i++) { // ventana corta: la ruta puede cruzarse a sí misma en un puente
        const d = Math.hypot(P[i][0] - B.x, P[i][2] - B.z);
        if (d < lejos) { lejos = d; guia.i = i; }
      }
    }
    if (tRuta <= 0 && lejos > 32) {
      guia.pts = ruta(B.x, B.z, guia.x, guia.z, est.andar === 'pie' || est.andar === 'bici', B.y, est.andar === 'pie' ? undefined : B.g);
      guia.i = 0;
      tRuta = 1.6;
    }
    const P = guia.pts;
    if (P) apartaRuta();
    guia.d = P && P.length > 1 ? Math.max(directo, P[P.length - 1][3] - P[guia.i][3]) : directo;
    if (directo < 40) guia.d = directo;
    const cerca = clamp((directo - 6) / 60, 0, 1);
    haz.scale.set(.5 + cerca * 1.3 + directo * .0016, 16 + Math.min(110, directo * .22), .5 + cerca * 1.3 + directo * .0016);
    haz.material.uniforms.uCerca.value = clamp((directo - 5) / 25, .12, 1);
    guia.recto = est.andar === 'pie' && directo < 45 && despejadoHasta(directo); // a pie, cerca y a la vista: se va derecho
    aro.scale.setScalar(guia.r * (1 + Math.sin(T * 2.2) * .03));
    pintaCinta(directo);
  }
  // Los puntos próximos se corren de lado si caen contra un muro, una baranda o un poste
  function apartaRuta() {
    const P = guia.pts;
    const pie = est.andar === 'pie';
    const radio = { pie: .4, bici: .5, moto: .55, carro: 1.15, volqueta: 1.45 }[est.andar] || 1;
    let toca = false;
    for (let i = guia.i; i < Math.min(P.length, guia.i + 8); i++) {
      const p = P[i];
      if (p[5]) continue;
      p[5] = 1;
      const choca = (x, z) => Marcha.entorno.empuja(x, z, radio, (p[4] ? p[1] : ciudad.suelo(x, z)) + .15, pie) > .04;
      if (!choca(p[0], p[2])) continue;
      const a = P[Math.max(0, i - 1)];
      const b = P[Math.min(P.length - 1, i + 1)];
      const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
      for (let k = 1; k <= 14; k++) {
        const o = Math.ceil(k / 2) * .7 * (k % 2 ? 1 : -1);
        const x = p[0] - (b[2] - a[2]) / l * o;
        const z = p[2] + (b[0] - a[0]) / l * o;
        if (choca(x, z)) continue;
        p[0] = x;
        p[2] = z;
        toca = true;
        // los puntos vecinos acompañan el corrimiento, para rodear la esquina sin rozarla
        for (const j of [i - 1, i + 1]) {
          const q = P[j];
          if (!q || j <= guia.i) continue;
          const qx = q[0] - (b[2] - a[2]) / l * o * .6;
          const qz = q[2] + (b[0] - a[0]) / l * o * .6;
          if (choca(qx, qz)) continue;
          q[0] = qx;
          q[2] = qz;
        }
        break;
      }
    }
    if (toca) ultima = null;
  }
  let ultima = null;
  function pintaCinta(directo) {
    const P = guia.pts;
    cinta.visible = !!P && P.length > 2 && directo > 14 && !guia.recto;
    if (!cinta.visible || (ultima && ultima.P === P && ultima.i === guia.i)) return;
    ultima = { P, i: guia.i };
    const pos = cinta.geometry.attributes.position.array;
    const uv = cinta.geometry.attributes.uv.array;
    const alza = ciudad.alzaCalzada() + .05;
    const medio = est.andar === 'pie' ? .42 : .62;
    let n = 0;
    for (let i = guia.i; i < P.length && n < MAXC; i++, n++) {
      const a = P[Math.max(0, i - 1)];
      const b = P[Math.min(P.length - 1, i + 1)];
      const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
      const nx = -(b[2] - a[2]) / l * medio;
      const nz = (b[0] - a[0]) / l * medio;
      const [x, y, z, s, br] = P[i];
      const yl = br ? y : Math.max(y, H(x + nx, z + nz));
      const yr = br ? y : Math.max(y, H(x - nx, z - nz));
      pos.set([x + nx, yl + alza, z + nz, x - nx, yr + alza, z - nz], n * 6);
      uv.set([1, s - P[guia.i][3], -1, s - P[guia.i][3]], n * 4);
    }
    cinta.material.uniforms.uFin.value = Math.min(300, P[Math.min(P.length - 1, guia.i + n - 1)][3] - P[guia.i][3]);
    cinta.geometry.setDrawRange(0, Math.max(0, n - 1) * 6);
    cinta.geometry.attributes.position.needsUpdate = cinta.geometry.attributes.uv.needsUpdate = true;
  }

  // ---- minimapa circular, con el rumbo hacia arriba
  const planoMini = new Plano();
  let tMini = 0;
  let escMini = 0;
  function pin(c, x, y, r, color, borde) {
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fillStyle = color;
    c.fill();
    c.lineWidth = r * .36;
    c.strokeStyle = borde;
    c.stroke();
  }
  function mini(dt) {
    const l = $('mini');
    if (!l || l.offsetParent === null) return;
    tMini -= dt;
    if (tMini > 0) return;
    tMini = tacto.deMano ? 1 / 15 : 1 / 30;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const n = Math.round(l.clientWidth * dpr);
    if (l.width !== n) l.width = l.height = n;
    const c = l.getContext('2d');
    const P = tema();
    const radio = est.andar === 'pie' ? 130 : 210;
    const meta = n / 2 / radio;
    escMini += (meta - escMini) * (escMini ? .12 : 1);
    if (Math.abs(meta - escMini) < .003) escMini = meta;
    planoMini.asegura(B.x, B.z, meta, n * 1.25);
    // el rumbo es el de la mirada: hacia donde apunta la cámara
    const giro = Math.atan2(cam.matrixWorld.elements[8], cam.matrixWorld.elements[10]);
    const f = escMini / planoMini.e;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = P.suelo;
    c.fillRect(0, 0, n, n);
    c.translate(n / 2, n / 2);
    c.rotate(giro);
    c.save();
    c.scale(f, f);
    const w = planoMini.lienzo.width;
    c.drawImage(planoMini.lienzo, -w / 2 + (planoMini.x - B.x) * planoMini.e, -w / 2 + (planoMini.z - B.z) * planoMini.e);
    c.restore();
    const e = escMini;
    if (guia?.pts && !guia.recto) {
      c.strokeStyle = P.guia;
      c.lineWidth = 3.2 * dpr;
      c.lineJoin = 'round';
      c.beginPath();
      for (let i = guia.i, k = 0; i < guia.pts.length && k < 160; i++, k++) {
        const p = guia.pts[i];
        k ? c.lineTo((p[0] - B.x) * e, (p[2] - B.z) * e) : c.moveTo((p[0] - B.x) * e, (p[2] - B.z) * e);
      }
      c.stroke();
    }
    const R = n / 2 - 9 * dpr;
    for (const q of juego.marcas()) {
      let x = (q.x - B.x) * e;
      let y = (q.z - B.z) * e;
      const d = Math.hypot(x, y);
      if (d > R) {
        if (!q.fijo) continue;
        x *= R / d;
        y *= R / d;
      }
      pin(c, x, y, (q.fijo ? 5.5 : 4) * dpr, q.fijo ? P.guia : q.hecho ? P.hecho : P.texto, P.halo);
    }
    // norte
    c.save();
    c.translate(0, -R);
    c.rotate(-giro);
    c.font = `700 ${11 * dpr}px Archivo, "Segoe UI", sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = 3 * dpr;
    c.strokeStyle = P.halo;
    c.strokeText('N', 0, 0);
    c.fillStyle = P.texto;
    c.fillText('N', 0, 0);
    c.restore();
    // quien juega
    c.rotate(Math.PI - B.g * rad);
    flecha(c, dpr, P);
    c.setTransform(1, 0, 0, 1, 0, 0);
  }
  function flecha(c, dpr, P) {
    c.beginPath();
    c.moveTo(0, -9 * dpr);
    c.lineTo(6.2 * dpr, 7 * dpr);
    c.lineTo(0, 3.6 * dpr);
    c.lineTo(-6.2 * dpr, 7 * dpr);
    c.closePath();
    c.fillStyle = P.guia;
    c.strokeStyle = P.halo;
    c.lineWidth = 2.4 * dpr;
    c.stroke();
    c.fill();
  }

  // ---- mapa grande
  const G = { x: 1900, z: 400, e: .3, sel: null, abierto: false };
  let sucio = false;
  let tBase = 0;
  const base = document.createElement('canvas');
  let baseV = null;
  function limitaMapa() {
    const m = ciudad.m;
    const l = $('mapaL');
    const minimo = Math.max(l.clientWidth / (2 * m.hx), l.clientHeight / (2 * m.hz)) * .9;
    G.e = clamp(G.e, minimo, 3);
    G.x = clamp(G.x, -m.hx, m.hx);
    G.z = clamp(G.z, -m.hz, m.hz);
    sucio = true;
  }
  function abre(centro) {
    if ($('velo').classList.contains('on')) return; // a mitad de un viaje dejaría quieto a quien llega
    G.abierto = true;
    $('mapa').hidden = false;
    document.body.classList.add('en-mapa');
    G.sel = null;
    baseV = null;
    juego.pintaLista();
    centra(centro?.x ?? B.x, centro?.z ?? B.z, centro?.e ?? (angosta() ? .32 : .42));
    juego.fichaMapa(null);
    requestAnimationFrame(cuadroMapa);
    $('mapaX').focus({ preventScroll: true });
  }
  function cierra() {
    if (!G.abierto) return;
    G.abierto = false;
    $('mapa').hidden = true;
    document.body.classList.remove('en-mapa');
  }
  const aPantalla = (x, z) => [(x - G.x) * G.e + $('mapaL').clientWidth / 2, (z - G.z) * G.e + $('mapaL').clientHeight / 2];
  const aMundo = (px, py) => [(px - $('mapaL').clientWidth / 2) / G.e + G.x, (py - $('mapaL').clientHeight / 2) / G.e + G.z];
  function cuadroMapa(t) {
    if (!G.abierto) return;
    requestAnimationFrame(cuadroMapa);
    if (!sucio) return;
    const l = $('mapaL');
    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = Math.round(l.clientWidth * dpr);
    const h = Math.round(l.clientHeight * dpr);
    if (!w || !h) return;
    if (l.width !== w || l.height !== h) {
      l.width = w;
      l.height = h;
      baseV = null;
    }
    const c = l.getContext('2d');
    const P = tema();
    // la base se redibuja al soltar o cada 200 ms; mientras tanto se estira la anterior
    const igual = baseV && baseV.x === G.x && baseV.z === G.z && baseV.e === G.e && baseV.P === P && baseV.version === juego.version;
    if (!igual && (!baseV || t - tBase > 200)) {
      if (base.width !== w || base.height !== h) {
        base.width = w;
        base.height = h;
      }
      dibuja(base.getContext('2d'), G.x, G.z, G.e * dpr, w, h);
      baseV = { x: G.x, z: G.z, e: G.e, P, version: juego.version };
      tBase = performance.now();
    } else if (igual) sucio = false;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = P.suelo;
    c.fillRect(0, 0, w, h);
    const f = G.e / baseV.e;
    c.drawImage(base, w / 2 - w / 2 * f + (baseV.x - G.x) * G.e * dpr, h / 2 - h / 2 * f + (baseV.z - G.z) * G.e * dpr, w * f, h * f);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    rotula(c, P);
  }
  function rotula(c, P) {
    const W = $('mapaL').clientWidth;
    const Hh = $('mapaL').clientHeight;
    const dentro = (x, y, m = 30) => x > -m && y > -m && x < W + m && y < Hh + m;
    if (guia?.pts) {
      c.strokeStyle = P.guia;
      c.lineWidth = 4;
      c.lineJoin = 'round';
      c.beginPath();
      guia.pts.slice(guia.i).forEach((p, i) => i ? c.lineTo(...aPantalla(p[0], p[2])) : c.moveTo(...aPantalla(p[0], p[2])));
      c.stroke();
    }
    // frentes de obra
    if (G.e > .16) for (const q of juego.frentes) {
      const [x, y] = aPantalla(q.x, q.z);
      if (!dentro(x, y)) continue;
      const n = juego.hechosDe(q.ids);
      const r = clamp(4 + G.e * 5, 5, 9);
      const listo = n === q.ids.length;
      c.beginPath();
      c.roundRect ? c.roundRect(x - r, y - r, r * 2, r * 2, 3) : c.rect(x - r, y - r, r * 2, r * 2);
      c.fillStyle = listo ? P.hecho : P.halo;
      c.fill();
      c.lineWidth = G.sel?.frente === q ? 3.5 : 1.6;
      c.strokeStyle = listo ? P.halo : P.texto;
      c.stroke();
    }
    // nombres de barrio
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    const cajas = [];
    const texto = (n, x, y, tam, peso) => {
      c.font = `${peso} ${tam}px Archivo, "Segoe UI", sans-serif`;
      const m = c.measureText(n).width / 2 + 6;
      const q = [x - m, y - tam, x + m, y + tam];
      if (cajas.some(o => pisa(q, o))) return;
      cajas.push(q);
      c.lineWidth = 4;
      c.strokeStyle = P.halo;
      c.strokeText(n, x, y);
      c.fillStyle = P.texto;
      c.fillText(n, x, y);
    };
    const marcas = juego.marcas(true);
    for (const q of marcas) {
      const [x, y] = aPantalla(q.x, q.z);
      cajas.push([x - 15, y - 15, x + 15, y + 15]);
    }
    if (G.e > .55) for (const l of LUG) {
      if (!l.p) continue;
      const [x, y] = aPantalla(...l.p);
      if (dentro(x, y)) texto(l.corto || l.nombre, x, y, 13, 600);
    }
    for (const [n, k, bx, bz] of ciudad.m.places) {
      if (k !== 'barrio' || n.length > 24 || /^(manzana|mz)/i.test(n)) continue;
      const [x, y] = aPantalla(bx, bz);
      if (dentro(x, y)) texto(n, x, y, 13, 500);
    }
    // misiones
    for (const q of marcas) {
      const [x, y] = aPantalla(q.x, q.z);
      if (!dentro(x, y)) continue;
      const sel = G.sel?.mision && G.sel.mision === q.mision;
      pin(c, x, y, sel ? 15 : 12, q.hecho ? P.hecho : P.guia, P.halo);
      c.fillStyle = document.body.classList.contains('noche') ? '#0e1a21' : '#ffffff';
      c.font = '700 13px Archivo, "Segoe UI", sans-serif';
      c.fillText(q.texto || '', x, y + 1);
    }
    if (G.sel?.x !== undefined && !G.sel.mision && !G.sel.frente) {
      const [x, y] = aPantalla(G.sel.x, G.sel.z);
      pin(c, x, y, 7, P.texto, P.halo);
    }
    if (est.andar) {
      const [x, y] = aPantalla(B.x, B.z);
      c.save();
      c.translate(x, y);
      c.rotate(Math.PI - B.g * rad);
      flecha(c, 1.35, P);
      c.restore();
    }
  }
  function toca(px, py) {
    const [x, z] = aMundo(px, py);
    const cerca = (l, tope) => {
      let r = null;
      let m = tope;
      for (const q of l) {
        const [a, b] = aPantalla(q.x, q.z);
        const d = Math.hypot(a - px, b - py);
        if (d < m) { m = d; r = q; }
      }
      return r;
    };
    const m = cerca(juego.marcas(true), 20);
    const f = !m && G.e > .16 && cerca(juego.frentes, 15);
    G.sel = m ? { mision: m.mision, x: m.x, z: m.z } : f ? { frente: f, x: f.x, z: f.z } : Math.abs(x) < ciudad.m.hx && Math.abs(z) < ciudad.m.hz ? { x, z } : null;
    sucio = true;
    juego.fichaMapa(G.sel);
  }
  function eventosMapa() {
    const l = $('mapaL');
    const dedos = new Map();
    let movido = 0;
    l.onpointerdown = e => {
      l.setPointerCapture(e.pointerId);
      dedos.set(e.pointerId, [e.offsetX, e.offsetY]);
      movido = dedos.size > 1 ? 99 : 0;
    };
    l.onpointermove = e => {
      const a = dedos.get(e.pointerId);
      if (!a) return;
      const b = [e.offsetX, e.offsetY];
      movido += Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
      if (dedos.size === 1) {
        G.x -= (b[0] - a[0]) / G.e;
        G.z -= (b[1] - a[1]) / G.e;
      } else {
        const otro = [...dedos].find(([id]) => id !== e.pointerId)[1];
        const k = Math.hypot(b[0] - otro[0], b[1] - otro[1]) / Math.max(20, Math.hypot(a[0] - otro[0], a[1] - otro[1]));
        acercaEn((b[0] + otro[0]) / 2, (b[1] + otro[1]) / 2, k);
        G.x -= (b[0] - a[0]) / 2 / G.e;
        G.z -= (b[1] - a[1]) / 2 / G.e;
      }
      dedos.set(e.pointerId, b);
      limitaMapa();
    };
    const suelta = e => {
      if (!dedos.delete(e.pointerId)) return;
      if (e.type === 'pointerup' && movido < 7 && e.button === 0) toca(e.offsetX, e.offsetY);
    };
    l.onpointerup = l.onpointercancel = suelta;
    l.addEventListener('wheel', e => {
      e.preventDefault();
      acercaEn(e.offsetX, e.offsetY, Math.exp(-clamp(e.deltaY * (e.deltaMode === 1 ? 30 : 1), -160, 160) * .0022));
    }, { passive: false });
    $('mapaMas').onclick = () => acercaEn(l.clientWidth / 2, l.clientHeight / 2, 1.5);
    $('mapaMenos').onclick = () => acercaEn(l.clientWidth / 2, l.clientHeight / 2, 1 / 1.5);
    $('mapaYo').onclick = () => { // la ficha abierta taparía la posición
      G.sel = null;
      juego.fichaMapa(null);
      centra(B.x, B.z);
    };
    $('mapaX').onclick = cierra;
    addEventListener('resize', () => G.abierto && limitaMapa());
  }
  function acercaEn(px, py, k) {
    const [x, z] = aMundo(px, py);
    G.e *= k;
    limitaMapa();
    const [x2, z2] = aMundo(px, py);
    G.x += x - x2;
    G.z += z - z2;
    limitaMapa();
  }
  function centra(x, z, e) {
    if (e) G.e = e;
    // la lista tapa un lado del mapa: se centra en lo que queda a la vista
    const l = $('mapaLista');
    const lado = !l.hidden && !angosta() ? (l.offsetWidth + 24) / 2 / G.e : 0;
    G.x = x - lado;
    G.z = z + (!l.hidden && angosta() ? $('mapaL').clientHeight * .2 / G.e : 0);
    limitaMapa();
  }
  return {
    objetivo, actualiza, mini, abre, cierra, centra, ruta, tramoCerca, alturaEn, eventosMapa, dibuja,
    elige(s) { G.sel = s; sucio = true; },
    repinta() { sucio = true; },
    get abierto() { return G.abierto; },
    get guia() { return guia; }
  };
})();
