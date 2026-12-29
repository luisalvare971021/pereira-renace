// Núcleo: utilidades, clase Ciudad, consultas de suelo y edificios, y orden de construcción.
// Coordenadas: x = este, z = sur, y = altura (m) sobre Y0. Origen en el centro del recuadro.
'use strict';
THREE.ColorManagement.enabled = true;
const Y0 = 1400;
const dec = (s, T) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new T(a.buffer); };
const rnd = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const pausa = () => new Promise(r => setTimeout(r));

class Ciudad {
  constructor(datos) {
    this.m = datos.meta; this.d = datos;
    this.U = { uNoche: { value: 0 }, uMojado: { value: 0 }, uGris: { value: 0 }, uTinte: { value: 1 }, uT: { value: 0 }, uSol: { value: new THREE.Vector3(0, 1, 0) } };
    this.raiz = new THREE.Group(); this.antes = new THREE.Group(); this.despues = new THREE.Group();
    this.raiz.add(this.antes, this.despues);
    this.capas = {};
  }
  capa(n, o, padre) { (this.capas[n] = this.capas[n] || []).push(o); (padre || this.raiz).add(o); return o; }

  // ---- relieve
  suelo(x, z) {
    const { nx, nz, hx, hz } = this.m, H = this.H;
    const fx = clamp((x + hx) / (2 * hx) * (nx - 1), 0, nx - 1.001), fz = clamp((z + hz) / (2 * hz) * (nz - 1), 0, nz - 1.001);
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * nx + i;
    // misma diagonal que la malla del terreno
    return u + v < 1 ? H[k] + (H[k + 1] - H[k]) * u + (H[k + nx] - H[k]) * v
      : H[k + nx + 1] + (H[k + nx] - H[k + nx + 1]) * (1 - u) + (H[k + 1] - H[k + nx + 1]) * (1 - v);
  }
  centro(b) { let x = 0, z = 0; const n = this.nv[b], k = this.ini[b]; for (let i = 0; i < n; i++) { x += this.co[(k + i) * 2] / 5 / n; z += this.co[(k + i) * 2 + 1] / 5 / n; } return [x, z]; }
  enPoli(x, z, b) { let c = false; const n = this.nv[b], k = this.ini[b], co = this.co; for (let i = 0, j = n - 1; i < n; j = i++) { const ax = co[(k + i) * 2] / 5, az = co[(k + i) * 2 + 1] / 5, bx = co[(k + j) * 2] / 5, bz = co[(k + j) * 2 + 1] / 5; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c; }
  edificioEn(x, z) {
    const l = this.cel.get(Math.floor(x / 40) * 1000 + Math.floor(z / 40)), K = this.recuadro || this.recuadros(), X = x * 5, Z = z * 5;
    if (l) for (let i = 0; i < l.length; i++) { const b = l[i], k = b * 4; if (X >= K[k] && X <= K[k + 1] && Z >= K[k + 2] && Z <= K[k + 3] && this.enPoli(x, z, b)) return b; }
    return -1;
  }
  // caja de cada edificio [x mín, x máx, z mín, z máx], en las unidades de co: descarta casi todos sin recorrer sus muros
  recuadros() {
    const { nv, ini, co } = this, K = this.recuadro = new Int16Array(nv.length * 4);
    for (let b = 0; b < nv.length; b++) {
      let x0 = 32767, x1 = -32768, z0 = 32767, z1 = -32768;
      for (let q = 0, k = ini[b] * 2; q < nv[b]; q++, k += 2) { x0 = Math.min(x0, co[k]); x1 = Math.max(x1, co[k]); z0 = Math.min(z0, co[k + 1]); z1 = Math.max(z1, co[k + 1]); }
      K[b * 4] = x0; K[b * 4 + 1] = x1; K[b * 4 + 2] = z0; K[b * 4 + 3] = z1;
    }
    return K;
  }
  async construir(av, alTerminarPaso) {
    const n = this.m.nb.toLocaleString('es-CO');
    // [avance inicial, avance final, texto, trabajo]
    const pasos = [
      [.02, .10, 'Levantando el relieve', () => this.relieve()],
      [.10, .45, `Levantando ${n} edificios`, p => this.edificios(p)],
      [.45, .62, 'Trazando calles y puentes', () => this.vias()],
      [.62, .66, 'Trazando ríos y quebradas', () => this.agua()],
      [.66, .74, 'Sembrando árboles', () => this.arboles()],
      [.74, .86, 'Modelando los lugares emblemáticos', () => this.hitos()],
      [.86, .90, 'Ubicando los datos del terremoto', () => this.datosSismo()],
      [.90, .93, 'Poniendo la ciudad en movimiento', () => this.trafico()],
    ];
    this.tiempos = {};
    for (const [a, b, texto, trabajo] of pasos) {
      av(a, texto);
      await pausa();
      const t = performance.now();
      await trabajo(p => av(a + (b - a) * p));
      this.tiempos[texto] = Math.round(performance.now() - t);
      alTerminarPaso?.();
    }
  }
}
// Cada módulo agrega sus métodos a Ciudad con mezcla(class { ... })
const mezcla = k => { for (const n of Object.getOwnPropertyNames(k.prototype)) if (n !== 'constructor') Object.defineProperty(Ciudad.prototype, n, Object.getOwnPropertyDescriptor(k.prototype, n)); };
