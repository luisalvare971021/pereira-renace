// Vegetación: especies procedurales con hojas recortadas, malla cercana, malla media e impostores horneados para lo lejano.
// La posición de unos 4.000 árboles viene de OpenStreetMap; el resto, y la especie de todos, es simulada.
'use strict';
{
  // Especies (fila del atlas de impostores)
  const REDONDO = 0, ALTO = 1, SAMAN = 2, TULIPAN = 3, PALMA_REAL = 4, PALMA_BAJA = 5, GUADUA = 6, ORNAMENTAL = 7, ARBUSTO = 8, MANGO = 9;
  const N_ESPECIES = 10;
  // Celdas de la textura de hojas (columna, fila) en una rejilla de 4 x 4
  const HOJA_A = [0, 0], HOJA_B = [1, 0], HOJA_FINA = [2, 0], HOJA_FLOR = [3, 0], HOJA_CHICA = [0, 1], HOJA_GUADUA = [1, 1], FRONDA = [2, 1];
  const CORTEZA = [0, 2], CULMO = [1, 2], ESTIPE = [2, 2], VAINA = [3, 2];
  const FLORIDA = [0, 3]; // racimos casi blancos: el tinte de cada árbol les da el color

  const azar = semilla => {
    let a = semilla >>> 0;
    return () => {
      a = a + 0x6D2B79F5 >>> 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  };

  // ---- textura de hojas, dibujada en un lienzo
  function texturaHojas(lado) {
    const lienzo = document.createElement('canvas');
    lienzo.width = lienzo.height = lado;
    const c = lienzo.getContext('2d', { willReadFrequently: true }), K = lado / 4, r = azar(7);
    const celda = ([i, j], dibuja, ancho = 1) => {
      c.save();
      c.beginPath();
      c.rect(i * K, j * K, K * ancho, K);
      c.clip();
      c.translate(i * K, j * K);
      c.scale(K, K);
      dibuja();
      c.restore();
    };
    const hoja = (x, y, ang, largo, ancho, tono, sat, luz) => {
      c.save();
      c.translate(x, y);
      c.rotate(ang);
      c.fillStyle = `hsl(${tono},${sat}%,${luz}%)`;
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(largo * .4, -ancho, largo, 0);
      c.quadraticCurveTo(largo * .4, ancho, 0, 0);
      c.fill();
      c.fillStyle = `hsla(${tono - 6},${sat}%,${luz * .72}%,.55)`;
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(largo * .4, ancho, largo, 0);
      c.lineTo(0, 0);
      c.fill();
      c.restore();
    };
    // racimo: hojas que salen de ramitas; se pinta de atrás (oscuro) hacia adelante (claro)
    const racimo = (n, largo, ancho, tono, sat, luz, radio = .44) => {
      for (let k = 0; k < n; k++) {
        const a = r() * 6.283, d = Math.sqrt(r()) * radio * (.86 + .14 * Math.sin(a * 5 + tono)), frente = k / n;
        const x = .5 + Math.cos(a) * d * .82, y = .5 + Math.sin(a) * d * .82;
        hoja(x, y, a + (r() - .5) * 1.9, largo * (.7 + r() * .6), ancho * (.7 + r() * .6), tono + (r() - .5) * 16, sat * (.8 + r() * .4), luz * (.62 + frente * .5 + (r() - .5) * .22));
      }
    };
    celda(HOJA_A, () => racimo(400, .080, .030, 86, 40, 28));
    celda(HOJA_B, () => racimo(300, .100, .033, 92, 37, 26));
    celda(HOJA_FINA, () => racimo(620, .058, .013, 82, 38, 30, .46));
    celda(HOJA_FLOR, () => {
      racimo(300, .095, .032, 92, 40, 25);
      for (let k = 0; k < 9; k++) {
        const a = r() * 6.283, d = r() * .32, x = .5 + Math.cos(a) * d, y = .5 + Math.sin(a) * d;
        for (let q = 0; q < 9; q++) hoja(x, y, r() * 6.283, .055, .022, 14 + r() * 10, 78, 40 + r() * 9);
      }
    });
    celda(HOJA_CHICA, () => racimo(480, .062, .023, 102, 35, 25));
    celda(HOJA_GUADUA, () => {
      for (let k = 0; k < 230; k++) {
        const x = .5 + (r() - .5) * .8, y = .08 + r() * .66, q = 1 - Math.abs(x - .5) * 1.5;
        if (r() < q) hoja(x, y, 1.57 + (r() - .5) * 1.7, .15 * (.6 + r() * .7), .013, 82 + r() * 14, 34, 23 + r() * 12);
      }
    });
    celda(FRONDA, () => {
      // hoja de palma: raquis horizontal y folíolos a ambos lados
      for (let k = 0; k < 120; k++) {
        const u = k / 120, x = .04 + u * 1.82, abre = Math.pow(Math.sin(Math.PI * Math.min(1, u * .86 + .13)), .7);
        for (const s of [-1, 1]) hoja(x, .5, s * (1.15 - u * .55 + (r() - .5) * .16), .44 * abre * (.86 + r() * .2), .014, 86 + r() * 12, 40, 23 + r() * 12);
      }
      c.strokeStyle = 'hsl(74,34%,38%)';
      c.lineWidth = .016;
      c.beginPath();
      c.moveTo(0, .5);
      c.lineTo(1.9, .5);
      c.stroke();
    }, 2);
    const lleno = (color, trazos) => () => {
      c.fillStyle = color;
      c.fillRect(0, 0, 1, 1);
      trazos();
    };
    celda(CORTEZA, lleno('hsl(28,14%,38%)', () => {
      for (let k = 0; k < 420; k++) {
        c.fillStyle = `hsla(${22 + r() * 16},${8 + r() * 12}%,${10 + r() * 46}%,.5)`;
        c.fillRect(r(), r(), .008 + r() * .022, .06 + r() * .2);
      }
    }));
    celda(CULMO, lleno('hsl(72,34%,36%)', () => {
      for (let k = 0; k < 8; k++) {
        c.fillStyle = 'hsl(60,22%,62%)';
        c.fillRect(0, k / 8, 1, .018);
        c.fillStyle = 'hsl(78,30%,20%)';
        c.fillRect(0, k / 8 + .018, 1, .01);
      }
    }));
    celda(ESTIPE, lleno('hsl(40,8%,56%)', () => {
      for (let k = 0; k < 46; k++) {
        c.fillStyle = `hsla(35,8%,${30 + r() * 20}%,.4)`;
        c.fillRect(0, r(), 1, .008);
      }
    }));
    celda(VAINA, lleno('hsl(92,38%,32%)', () => {}));
    celda(FLORIDA, () => {
      racimo(60, .075, .022, 30, 14, 34, .42);
      for (let k = 0; k < 120; k++) {
        const a = r() * 6.283, d = Math.sqrt(r()) * .40, x = .5 + Math.cos(a) * d, y = .5 + Math.sin(a) * d, luz = 52 + k * .30 + r() * 8;
        for (let q = 0; q < 6; q++) hoja(x, y, q * 1.05 + r() * .5, .034 + r() * .014, .020, 330 + r() * 30, 16, luz);
      }
    });
    // los píxeles vacíos llevan el verde medio para que los niveles lejanos no se ennegrezcan
    const img = c.getImageData(0, 0, lado, lado), d = img.data;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 6) {
      d[i] = 66;
      d[i + 1] = 88;
      d[i + 2] = 40;
      d[i + 3] = 0;
    }
    const t = new THREE.DataTexture(new Uint8Array(d.buffer), lado, lado);
    t.encoding = THREE.sRGBEncoding;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  }

  // ---- constructor de mallas
  class Malla {
    constructor(semilla, detalle) {
      this.r = azar(semilla);
      this.det = detalle; // 1 cerca, 0 media distancia
      this.P = []; this.N = []; this.T = []; this.C = []; this.S = []; this.I = [];
    }
    vert(p, n, u, v, c, hoja, vaiven) {
      this.P.push(p.x, p.y, p.z);
      this.N.push(n.x, n.y, n.z);
      this.T.push(u, v);
      this.C.push(c);
      this.S.push(hoja, vaiven);
      return this.P.length / 3 - 1;
    }
    // raiz: cuánto se abren las raíces en los primeros tres anillos
    tubo(pts, radios, lados, celda, claro = 1, vaiven = 0, raiz = 0) {
      const base = this.P.length / 3, eje = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3(), p = new THREE.Vector3();
      pts.forEach((q, i) => {
        eje.subVectors(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
        a.set(1, 0, .01).cross(eje).normalize();
        b.crossVectors(eje, a);
        for (let k = 0; k <= lados; k++) {
          const g = k / lados * 6.2832;
          n.copy(a).multiplyScalar(Math.cos(g)).addScaledVector(b, Math.sin(g));
          const abre = raiz && i < 3 ? raiz * [1, .8, .28][i] : 0;
          p.copy(q).addScaledVector(n, radios[i] * (1 + abre * (Math.cos(g * 5 + 1) * .6 + Math.cos(g * 3 + 2.6) * .4)));
          if (abre) { const d = abre * (3 * Math.sin(g * 5 + 1) + 1.2 * Math.sin(g * 3 + 2.6)); n.addScaledVector(a, -Math.sin(g) * d).addScaledVector(b, Math.cos(g) * d).normalize(); }
          this.vert(p, n, (celda[0] + .03 + .94 * k / lados) / 4, (celda[1] + .03 + .94 * i / (pts.length - 1)) / 4, raiz && i < 2 ? claro * .58 : claro, 0, vaiven * i / (pts.length - 1));
          if (i && k) {
            const q0 = base + i * (lados + 1) + k;
            this.I.push(q0 - 1, q0 - lados - 2, q0, q0, q0 - lados - 2, q0 - lados - 1);
          }
        }
      });
    }
    // tarjeta de follaje: normales redondeadas que heredan el volumen de la copa
    tarjeta(centro, mira, lado, celda, normal, luz, vaiven, alto = 1) {
      const u = new THREE.Vector3(this.r() - .5, this.r() - .5, this.r() - .5).cross(mira).normalize(), v = new THREE.Vector3().crossVectors(mira, u).normalize();
      const base = this.P.length / 3, p = new THREE.Vector3(), n = new THREE.Vector3();
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        p.copy(centro).addScaledVector(u, x * lado / 2).addScaledVector(v, y * lado / 2 * alto);
        n.copy(normal).addScaledVector(u, x * .28).addScaledVector(v, y * .28).normalize();
        this.vert(p, n, (celda[0] + .5 + x * .49) / 4, (celda[1] + .5 + y * .49) / 4, luz, 1, vaiven);
      }
      this.I.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    // copa: lista de lóbulos {c, r:[x,y,z]}
    copa(lobulos, tarjetas, lado, celdas, raraCelda, rara = 0, rel = this.det ? 5 : 2) {
      const r = this.r, n = this.det ? tarjetas : Math.ceil(tarjetas * .30), L = lado * (this.det ? 1 : 1.72);
      const centro = new THREE.Vector3(); let y0 = 1e9, y1 = -1e9, peso = 0;
      for (const l of lobulos) {
        const w = l.r[0] * l.r[1] * l.r[2];
        centro.addScaledVector(l.c, w);
        peso += w;
        y0 = Math.min(y0, l.c.y - l.r[1]);
        y1 = Math.max(y1, l.c.y + l.r[1]);
      }
      centro.multiplyScalar(1 / peso);
      const area = lobulos.map(l => Math.pow(l.r[0] * l.r[1] * l.r[2], .667)), total = area.reduce((a, b) => a + b);
      const d = new THREE.Vector3(), p = new THREE.Vector3(), nn = new THREE.Vector3(), m = new THREE.Vector3(), e = new THREE.Vector3();
      lobulos.forEach((l, k) => {
        const q = Math.max(3, Math.round(n * area[k] / total)), giro = r() * 6.28;
        for (let i = 0; i < q; i++) {
          const y = 1 - 2 * (i + .5) / q, s = Math.sqrt(1 - y * y), g = giro + i * 2.39996;
          d.set(Math.cos(g) * s, y, Math.sin(g) * s);
          const h = .74 + r() * .24;
          p.set(l.c.x + d.x * l.r[0] * h, l.c.y + d.y * l.r[1] * h, l.c.z + d.z * l.r[2] * h);
          // qué tan enterrada queda dentro de otros lóbulos
          let hondo = 0;
          for (const o of lobulos) if (o !== l) {
            const f = Math.hypot((p.x - o.c.x) / o.r[0], (p.y - o.c.y) / o.r[1], (p.z - o.c.z) / o.r[2]);
            hondo = Math.max(hondo, 1 - f);
          }
          if (hondo > .45) continue;
          e.subVectors(p, centro).normalize();
          nn.copy(d).multiplyScalar(.65).addScaledVector(e, .6);
          nn.y += .12;
          nn.normalize();
          m.copy(d).add(new THREE.Vector3(r() - .5, r() - .5, r() - .5).multiplyScalar(1.25)).normalize();
          const alto = (p.y - y0) / (y1 - y0), luz = (.52 + .52 * Math.pow(clamp(alto, 0, 1), .8)) * (1 - hondo * 1.1) * (.86 + r() * .28);
          const flor = raraCelda && r() < rara * (alto > .45 ? 1.5 : .3);
          this.tarjeta(p, m, L * (.8 + r() * .45), flor ? raraCelda : celdas[r() * celdas.length | 0], nn, luz, .4 + alto * .6);
        }
        // relleno oscuro interior: evita que se vea el cielo a través de la copa
        for (let i = 0; i < rel; i++) {
          m.set(r() - .5, r() - .5, r() - .5).normalize();
          p.copy(l.c).addScaledVector(m, l.r[1] * .25);
          this.tarjeta(p, m, Math.min(l.r[0], l.r[1] * 1.6) * 1.35, celdas[0], new THREE.Vector3(m.x, .6, m.z).normalize(), .34, .3);
        }
      });
    }
    fronda(origen, rumbo, sube, largo, ancho, luz) {
      const n = this.det ? 5 : 3, s = Math.sin(rumbo), c = Math.cos(rumbo), lat = new THREE.Vector3(c, 0, -s), p = new THREE.Vector3().copy(origen), dir = new THREE.Vector3(), nor = new THREE.Vector3(), q = new THREE.Vector3();
      const base = this.P.length / 3; let ang = sube;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        dir.set(s * Math.cos(ang), Math.sin(ang), c * Math.cos(ang));
        nor.crossVectors(dir, lat).normalize();
        if (nor.y < 0) nor.negate();
        for (const k of [-1, 0, 1]) {
          q.copy(p).addScaledVector(lat, k * ancho / 2).addScaledVector(nor, -Math.abs(k) * ancho * .16);
          const nv = new THREE.Vector3().copy(nor).addScaledVector(lat, k * .5).normalize();
          this.vert(q, nv, (FRONDA[0] + .02 + t * 1.94) / 4, (FRONDA[1] + .5 + k * .47) / 4, luz * (.72 + .28 * t), 1, .3 + t);
        }
        if (i) for (const k of [0, 1]) {
          const a = base + i * 3 + k;
          this.I.push(a, a - 3, a + 1, a + 1, a - 3, a - 2);
        }
        p.addScaledVector(dir, largo / n);
        ang -= (1.35 + sube * .35) / n;
      }
    }
    geometria() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(this.T, 2));
      g.setAttribute('aLuz', new THREE.Float32BufferAttribute(this.C, 1));
      g.setAttribute('aHoja', new THREE.Float32BufferAttribute(this.S, 2));
      g.setIndex(this.I);
      return g;
    }
  }

  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  // Medidas en metros a escala 1. centro y radio definen el cuadro del impostor.
  const ESPECIES = [];
  // Ramas que se abren y se vuelven a abrir; cada punta lleva un racimo de hojas de tamaño desigual y entre racimos queda aire.
  // El azar es propio y no depende del nivel de detalle: la silueta es la misma de cerca y a media distancia.
  function ramaje(m, semilla, o) {
    const q = azar(semilla), racimos = [], pasos = 3;
    const rama = (origen, rumbo, sube, largo, grueso, hijas) => {
      const pts = [origen], rad = [grueso * 1.32], p = origen.clone();
      let r = rumbo, s = sube;
      for (let i = 1; i <= pasos; i++) {
        r += (q() - .5) * .55;
        s += (q() - .5) * .30 + o.curva;
        p.add(V3(Math.cos(r) * Math.cos(s), Math.sin(s), Math.sin(r) * Math.cos(s)).multiplyScalar(largo / pasos));
        pts.push(p.clone());
        rad.push(grueso * (1 - .60 * i / pasos));
      }
      if (m.det || hijas) m.tubo(pts, rad, m.det ? (hijas ? 8 : 4) : 3, CORTEZA, .82, .35);
      for (let k = 0; k < hijas; k++) {
        const de = pts[k % 2 ? pasos : pasos - 1];
        rama(de, r + (k - (hijas - 1) / 2) * o.abre + (q() - .5) * .7, s + (q() - .5) * .55, largo * (.45 + q() * .32), grueso * .36, 0);
      }
      if (!hijas || q() < .35) {
        const t = o.racimo * (.70 + q() * .62);
        racimos.push({ c: p.clone(), r: [t, t * o.chato * (.85 + q() * .3), t * (.8 + q() * .4)] });
      }
    };
    // fuste con raíz ensanchada y leve inclinación; de él salen las ramas a alturas distintas
    const dx = (q() - .5) * .35, dz = (q() - .5) * .35, g = o.grueso, h = o.fuste, cima = o.cima || h;
    const eje = [V3(0, -.6, 0), V3(0, .12, 0), V3(dx * .2, .55, dz * .2), V3(dx * .7, h * .6, dz * .5), V3(dx, h, dz)], rad = [g * 1.6, g * 1.32, g * 1.02, g * .86, g * .74];
    if (cima > h) { eje.push(V3(dx * 1.6, (h + cima) / 2, dz * .6), V3(dx * .8, cima, dz * 1.4)); rad.push(g * .46, g * .16); }
    m.tubo(eje, rad, m.det ? 16 : 5, CORTEZA, .9, 0, m.det ? .24 : 0);
    const giro = q() * 6.28;
    for (let k = 0; k < o.ramas; k++) {
      const t = k / Math.max(1, o.ramas - 1), y = h * (.86 + .14 * t) + (cima - h) * t * .72, d = cima > h ? 1 - t * .35 : 1;
      rama(V3(dx * y / h, y, dz * y / h), giro + k * 2.39996 + (q() - .5) * .5, o.sube + (q() - .5) * .32 + t * .15, o.largo * d * (.82 + q() * .34), g * .46 * d, o.hijas);
    }
    if (cima > h) racimos.push({ c: V3(dx * .8, cima + .2, dz * 1.4), r: [o.racimo * .9, o.racimo * .9, o.racimo * .9] });
    else rama(V3(dx, h - .05, dz), giro, 1.35, o.largo * .85, g * .42, o.hijas);
    m.copa(racimos, o.hojas, o.lado, o.celdas, o.flor, o.flores || 0, m.det ? 2 : 1);
  }

  ESPECIES[REDONDO] = {
    centro: 4.5, radio: 5, copa: 3.7, arma: m => ramaje(m, 31, { fuste: 2.3, grueso: .24, ramas: 5, hijas: 3, sube: .78, curva: .05, abre: 1.0, largo: 2.7, racimo: 1.25, chato: .72, hojas: 235, lado: 1.42, celdas: [HOJA_A, HOJA_A, HOJA_B] }),
  };
  ESPECIES[ALTO] = {
    centro: 6.2, radio: 6.7, copa: 3.3, arma: m => ramaje(m, 57, { fuste: 3.3, cima: 9.4, grueso: .27, ramas: 8, hijas: 2, sube: .72, curva: .08, abre: 1.2, largo: 2.5, racimo: 1.25, chato: .80, hojas: 245, lado: 1.42, celdas: [HOJA_B, HOJA_A] }),
  };
  ESPECIES[SAMAN] = {
    centro: 5.0, radio: 8.6, copa: 7.6, arma: m => ramaje(m, 83, { fuste: 2.5, grueso: .44, ramas: 6, hijas: 4, sube: .66, curva: -.07, abre: .82, largo: 5.0, racimo: 1.95, chato: .40, hojas: 330, lado: 1.85, celdas: [HOJA_FINA, HOJA_FINA, HOJA_A] }),
  };
  // Mango viejo de plaza: fuste corto y grueso, y una copa redonda, cerrada y oscura
  ESPECIES[MANGO] = {
    centro: 4.7, radio: 5.7, copa: 5, arma: m => {
      const q = azar(211), L = [], giro = q() * 6.28;
      m.tubo([V3(0, -.6, 0), V3(0, .15, 0), V3(.05, .8, .04), V3(.10, 2.3, .06), V3(.12, 3.0, .05)], [.60, .48, .36, .32, .30], m.det ? 14 : 5, CORTEZA, .82);
      for (const [n, d, y, a, b, g0] of [[6, 1.7, 6.35, 1.75, 1.35, 0], [8, 3.15, 4.95, 1.75, 1.4, .4], [8, 3.55, 3.55, 1.35, 1.0, .1]]) for (let k = 0; k < n; k++) {
        const g = giro + g0 + k * 6.283 / n + (q() - .5) * .35, e = d * (.90 + q() * .22), c = V3(Math.cos(g) * e, y + (q() - .5) * .5, Math.sin(g) * e), t = .88 + q() * .28;
        L.push({ c, r: [a * t, b * t, a * t] });
        if (d > 3 && k % 2 === (y < 4 ? 1 : 0)) m.tubo([V3(.10, 2.35 + q() * .5, .05), V3(c.x * .42, 3.5 + (y - 4) * .4, c.z * .42), V3(c.x * .86, c.y - .2, c.z * .86)], [.19, .14, .06], m.det ? 6 : 3, CORTEZA, .7, .2);
      }
      L.push({ c: V3(0, 7.2, 0), r: [1.8, 1.25, 1.8] }, { c: V3(0, 5.2, 0), r: [2.4, 1.8, 2.4] });
      m.copa(L, 540, 1.30, [HOJA_A, HOJA_A, HOJA_B], null, 0, m.det ? 2 : 1);
    },
  };
  ESPECIES[TULIPAN] = {
    centro: 5.1, radio: 5.7, copa: 3.2, arma: m => ramaje(m, 119, { fuste: 2.7, cima: 7.6, grueso: .23, ramas: 7, hijas: 2, sube: .92, curva: .06, abre: 1.1, largo: 2.2, racimo: 1.12, chato: .86, hojas: 210, lado: 1.38, celdas: [HOJA_B], flor: HOJA_FLOR, flores: .30 }),
  };
  ESPECIES[PALMA_REAL] = {
    centro: 7.6, radio: 8.2, copa: 3, arma: m => {
      m.tubo([V3(0, -.6, 0), V3(0, 1.2, 0), V3(.02, 4.5, 0), V3(.05, 8.5, 0), V3(.05, 10.4, 0)], [.31, .25, .27, .20, .17], m.det ? 8 : 4, ESTIPE);
      m.tubo([V3(.05, 10.3, 0), V3(.05, 11, 0), V3(.05, 12, 0)], [.18, .20, .07], m.det ? 7 : 4, VAINA);
      const n = m.det ? 21 : 16, o = V3(.05, 11.8, 0);
      for (let k = 0; k < n; k++) m.fronda(o, k * 2.39996, 1.25 - 1.62 * (k / n), 3.5 * (.85 + m.r() * .25), 1.35, .62 + .38 * (1 - k / n));
    },
  };
  ESPECIES[PALMA_BAJA] = {
    centro: 4, radio: 4.6, copa: 2.8, arma: m => {
      m.tubo([V3(0, -.6, 0), V3(.12, 1.4, 0), V3(.4, 3.2, .1), V3(.75, 4.7, .15)], [.24, .17, .14, .12], m.det ? 7 : 4, ESTIPE, .72);
      const n = m.det ? 19 : 11, o = V3(.75, 4.65, .15);
      for (let k = 0; k < n; k++) m.fronda(o, k * 2.39996, 1.2 - 1.75 * (k / n), 3 * (.85 + m.r() * .3), 1.25, .55 + .45 * (1 - k / n));
    },
  };
  ESPECIES[GUADUA] = {
    centro: 6.6, radio: 7.6, copa: 4, arma: m => {
      const n = m.det ? 15 : 7, r = m.r;
      for (let k = 0; k < n; k++) {
        const a = k * 2.39996, d = .35 + .9 * Math.sqrt(k / n), h = 9.5 + r() * 3.6, vuela = 1.4 + 2.6 * (k / n) + r() * .6, pts = [], rad = [], tramos = m.det ? 5 : 3;
        for (let i = 0; i <= tramos; i++) {
          const t = i / tramos;
          pts.push(V3(Math.cos(a) * (d + vuela * t * t), -.5 + h * (t - .14 * t * t * t), Math.sin(a) * (d + vuela * t * t)));
          rad.push(.075 * (1 - t * .8));
        }
        m.tubo(pts, rad, m.det ? 4 : 3, CULMO, .95, .8);
        const hojas = m.det ? 10 : 6;
        for (let i = 0; i < hojas; i++) {
          const t = .36 + .66 * (i + r()) / hojas, q = V3(Math.cos(a) * (d + vuela * t * t), -.5 + h * (t - .14 * t * t * t), Math.sin(a) * (d + vuela * t * t));
          q.x += (r() - .5) * 1.4;
          q.z += (r() - .5) * 1.4;
          const nor = V3(q.x, 1.6 + t * 2, q.z).normalize(), mira = V3(Math.cos(a) + r() - .5, .7 * r(), Math.sin(a) + r() - .5).normalize();
          m.tarjeta(q, mira, (m.det ? 1.9 : 2.8) * (1.1 - t * .25), HOJA_GUADUA, nor, .45 + .6 * t, .4 + t);
        }
      }
    },
  };
  ESPECIES[ORNAMENTAL] = {
    centro: 2.6, radio: 2.9, copa: 1.6, arma: m => ramaje(m, 149, { fuste: 1.35, grueso: .085, ramas: 4, hijas: 3, sube: .98, curva: .04, abre: .95, largo: 1.25, racimo: .62, chato: .80, hojas: 130, lado: .74, celdas: [HOJA_CHICA] }),
  };
  ESPECIES[ARBUSTO] = {
    centro: .8, radio: 1.7, copa: 1.3, arma: m => {
      m.copa([{ c: V3(.1, .80, -.05), r: [.62, .58, .66] }, { c: V3(.68, .50, .3), r: [.55, .46, .50] }, { c: V3(-.55, .52, -.42), r: [.60, .48, .52] }, { c: V3(-.38, .60, .52), r: [.46, .50, .44] }, { c: V3(.35, .42, -.68), r: [.48, .38, .50] }], 74, .66, [HOJA_CHICA, HOJA_A], null, 0, m.det ? 3 : 1);
    },
  };

  // Guayacán en flor: casi sin hojas, ramas a la vista y nubes de flores. Va después de las demás especies
  const GUAYACAN = N_ESPECIES;
  ESPECIES[GUAYACAN] = {
    centro: 4.3, radio: 4.7, copa: 3.3, arma: m => ramaje(m, 173, { fuste: 2.4, grueso: .19, ramas: 6, hijas: 3, sube: .84, curva: .05, abre: .95, largo: 2.45, racimo: 1.0, chato: .74, hojas: 215, lado: 1.18, celdas: [FLORIDA] }),
  };

  // Mata baja en flor, para jardines
  const MATA = GUAYACAN + 1;
  ESPECIES[MATA] = {
    centro: .7, radio: 1.35, copa: 1, arma: m => m.copa([{ c: V3(.05, .68, 0), r: [.60, .52, .60] }, { c: V3(.55, .42, .28), r: [.46, .38, .44] }, { c: V3(-.50, .44, -.34), r: [.50, .40, .46] }, { c: V3(-.20, .42, .52), r: [.44, .38, .42] }], 64, .56, [HOJA_CHICA, FLORIDA], null, 0, m.det ? 2 : 1),
  };

  // De muy cerca la textura de la corteza se ve en bloques: ahí se dibujan las grietas, las placas y algo de liquen. vTr: metros del árbol
  const CORTEZA_CERCA = `
    float kCorteza=0.; vec2 gCorteza=vec2(0.);
    float azc(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
    float ruc(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); vec2 o=vec2(0.,1.);
      return mix(mix(mix(azc(i),azc(i+o.yxx),f.x),mix(azc(i+o.xyx),azc(i+o.yyx),f.x),f.y),mix(mix(azc(i+o.xxy),azc(i+o.yxy),f.x),mix(azc(i+o.xyy),azc(i+o.yyy),f.x),f.y),f.z); }
    vec2 grietas(vec3 p){ // x: hondura de la grieta; y: placa
      float w=ruc(p*vec3(7.,3.,7.)), g=1.-abs(2.*ruc(vec3(p.x*21.,p.y*4.2,p.z*21.)+w*1.6)-1.), h=1.-abs(2.*ruc(vec3(p.x*50.,p.y*9.,p.z*50.)+w*2.+9.)-1.);
      return vec2(min(smoothstep(.58,1.,g)*.78+smoothstep(.62,1.,h)*.30,1.),ruc(vec3(p.x*12.,p.y*4.,p.z*12.)+3.)); }
    float alturaC(vec3 p){ vec2 r=grietas(p); return r.y*.006-r.x*.009; }
    vec3 corteza(vec3 lejos){
      vec3 p=vTr, dx=dFdx(p), dy=dFdy(p); float paso=length(abs(dx)+abs(dy)); kCorteza=1.-smoothstep(.006,.018,paso); if(kCorteza<=0.) return lejos;
      vec2 r=grietas(p); float h=r.y*.006-r.x*.009, grano=mix(.5,ruc(p*150.),1.-smoothstep(.0015,.006,paso));
      gCorteza=vec2(alturaC(p+dx),alturaC(p+dy))-h; // un valor por punto: con dFdx el relieve salía en cuadritos
      vec3 c=vec3(.128,.108,.088)*(.66+.62*r.y)*(.80+.40*grano)*(1.-.62*r.x);
      c=mix(c,vec3(.185,.195,.155)*(.7+.6*grano),.42*smoothstep(.56,.74,ruc(p*3.3+5.))*(1.-r.x));
      return mix(lejos,c*mix(.62,1.,smoothstep(.02,.42,p.y+.10*(r.y-.5)))*mix(.60,1.,smoothstep(.0,.09,p.y)),kCorteza);
    }
    vec3 rugosa(vec3 n){
      vec3 a=dFdx(-vViewPosition), b=dFdy(-vViewPosition), r=cross(b,n), s=cross(n,a); float d=dot(a,r);
      return normalize(mix(n,normalize(abs(d)*n-sign(d)*(gCorteza.x*r+gCorteza.y*s)),kCorteza));
    }`;
  const CUPO = 600; // árboles que se pueden sembrar en el juego
  // Los 22 mangos de la Plaza de Bolívar (El Diario, 2026): siete sobre la carrera 7, seis sobre la calle 20, cinco sobre la calle 19
  // y los cuatro restantes, por descarte, sobre la carrera 8. El sitio exacto de cada uno a lo largo de su costado es simulado.
  const PLAZA = PlazaBolivar.ESQUINAS, POR_COSTADO = [7, 6, 4, 5];
  const mangos = () => PLAZA.flatMap((a, i) => {
    const b = PLAZA[(i + 1) % 4], n = POR_COSTADO[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
    return Array.from({ length: n }, (_, k) => {
      const s = i % 2 ? l * (k + .75) / (n + .5) : l * ((n === 4 ? 2 * k : k) + 1.5) / 9; // al norte y al sur, entre las bancas (hitos.js)
      return [a[0] + ux * s + uz * 3.1, a[1] + uz * s - ux * 3.1];
    });
  });
  const enPlaza = (x, z) => PLAZA.every((a, i) => { const b = PLAZA[(i + 1) % 4]; return (x - a[0]) * (b[1] - a[1]) - (z - a[1]) * (b[0] - a[0]) > 0; });

  // ---- impostores: 4 giros x 4 alturas de vista por especie, con color y normal
  const GIROS = 4, ALTURAS = 4, COLS = GIROS * ALTURAS;
  function hornea(geos, hojas, celda) {
    const W = COLS * celda, Hh = ESPECIES.length * celda;
    const mat = normal => new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { t: { value: hojas } }, defines: normal ? { NORMAL: 1 } : {},
      vertexShader: `attribute float aLuz; attribute vec2 aHoja; varying vec2 u; varying vec3 n; varying float l;
        void main(){ u=uv; l=aLuz; n=normalMatrix*normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform sampler2D t; varying vec2 u; varying vec3 n; varying float l;
        void main(){ vec4 c=texture2D(t,u); if(c.a<.36) discard;
        #ifdef NORMAL
          vec3 k=normalize(n); k.z=max(k.z,.12); gl_FragColor=vec4(normalize(k)*.5+.5,1.);
        #else
          gl_FragColor=vec4(sqrt(c.rgb*l),1.);
        #endif
        }`,
    });
    const esc = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, COLS * 2, ESPECIES.length * 2, 0, -4, 4);
    geos.forEach((g, e) => {
      for (let a = 0; a < GIROS; a++) for (let h = 0; h < ALTURAS; h++) {
        const o = new THREE.Mesh(g), giro = new THREE.Group(), k = .97 / ESPECIES[e].radio;
        o.position.y = -ESPECIES[e].centro;
        giro.add(o);
        giro.rotation.set(h * Math.PI / 6, a * 1.7, 0);
        giro.scale.setScalar(k);
        giro.position.set((a * ALTURAS + h) * 2 + 1, e * 2 + 1, 0);
        esc.add(giro);
      }
    });
    const viejo = ren.getRenderTarget(), color = new THREE.Color(), alfa = ren.getClearAlpha();
    ren.getClearColor(color);
    const pinta = (material, r, g, b) => {
      const rt = new THREE.WebGLRenderTarget(W, Hh, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, samples: 4 });
      esc.overrideMaterial = material;
      ren.setRenderTarget(rt);
      ren.setClearColor(new THREE.Color(r, g, b), 0);
      ren.clear();
      ren.render(esc, cam);
      material.dispose();
      return rt.texture;
    };
    const res = [pinta(mat(false), .22, .31, .13), pinta(mat(true), .5, .5, 1)];
    ren.setRenderTarget(viejo);
    ren.setClearColor(color, alfa);
    return res;
  }

  // Alfa estable a cualquier distancia: compensa la pérdida de cobertura de los niveles y suaviza el borde con MSAA.
  const ALFA = `
    uniform float uDuro;
    float recorta(float a){ float s=clamp((a-.5)/max(fwidth(a),.06)+.5,0.,1.); return s; }`;

  mezcla(class {
    // utilidad compartida con hitos.js
    junta(gs) {
      const P = [], N = [], C = [];
      for (const [g, c] of gs) {
        const q = g.index ? g.toNonIndexed() : g;
        P.push(...q.attributes.position.array);
        N.push(...q.attributes.normal.array);
        for (let i = 0; i < q.attributes.position.count; i++) C.push(...c);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
      return g;
    }

    arboles() {
      this.bosque = []; // app.js lo recorre; aquí cada malla decide sola qué se ve
      const pobre = est.cal === 'baja';
      this.UV = { uCam: { value: new THREE.Vector3() }, uCorte: { value: 230 }, uMedio: { value: 85 }, uLejos: { value: 9000 }, uDuro: { value: 0 }, uT: this.U.uT };
      const hojas = texturaHojas(pobre ? 1024 : 2048);
      const cerca = ESPECIES.map((e, i) => { const m = new Malla(101 + i * 17, 1); e.arma(m); return m.geometria(); });
      const medio = ESPECIES.map((e, i) => { const m = new Malla(101 + i * 17, 0); e.arma(m); return m.geometria(); });
      const [tCol, tNor] = hornea(cerca, hojas, 128);
      this.siembra();
      const grupo = this.capa('arboles', new THREE.Group());
      grupo.add(this.impostores(tCol, tNor));
      const mat = [this.materialHojas(hojas, 0), this.materialHojas(hojas, 1)], tope = [260, 1500];
      this.mallasArbol = [cerca, medio].map((geos, nivel) => geos.map(g => {
        const im = new THREE.InstancedMesh(g, mat[nivel], tope[nivel]);
        g.setAttribute('iTinte', new THREE.InstancedBufferAttribute(new Float32Array(tope[nivel] * 3), 3));
        im.frustumCulled = false;
        im.receiveShadow = true;
        im.count = 0;
        im.visible = false;
        grupo.add(im);
        return im;
      }));
      this.grupoArboles = grupo;
      this.creaPasto(); // matas de cerca (pasto.js)
      this.ultArbol = [1e9, 0, 0];
    }

    // Elige sitio, especie, tamaño y tono de cada árbol
    siembra() {
      const t = dec(this.d.vias.tr, Int16Array), n = t.length / 2, { hx, hz } = this.m, osm = n - 3997;
      // rejilla de 3 m: 1 calzada, 2 borde de vía, 4 ribera
      const paso = 3, ax = Math.ceil(2 * hx / paso) + 1, az = Math.ceil(2 * hz / paso) + 1, R = new Uint8Array(ax * az);
      const marca = (x, z, r, bit) => {
        const i0 = Math.max(0, (x - r + hx) / paso | 0), i1 = Math.min(ax - 1, (x + r + hx) / paso | 0), j0 = Math.max(0, (z - r + hz) / paso | 0), j1 = Math.min(az - 1, (z + r + hz) / paso | 0);
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) R[j * ax + i] |= bit;
      };
      for (const v of this.V) if (v.cl < 4) for (let i = 1; i < v.q.length; i++) {
        const a = v.q[i - 1], b = v.q[i], l = Math.hypot(b[0] - a[0], b[2] - a[2]), m = Math.ceil(l / 4);
        for (let k = 0; k <= m; k++) {
          const x = a[0] + (b[0] - a[0]) * k / (m || 1), z = a[2] + (b[2] - a[2]) * k / (m || 1);
          marca(x, z, v.w / 2 + 4.5, 2);
          marca(x, z, v.w / 2 - .6, 1);
        }
      }
      for (const [, w, c] of this.m.water) for (let i = 2; i < c.length; i += 2) {
        const l = Math.hypot(c[i] - c[i - 2], c[i + 1] - c[i - 1]), m = Math.ceil(l / 12);
        for (let k = 0; k <= m; k++) marca(c[i - 2] + (c[i] - c[i - 2]) * k / (m || 1), c[i - 1] + (c[i + 1] - c[i - 1]) * k / (m || 1), w / 2 + 24, 4);
      }
      // densidad de vecinos en celdas de 20 m
      const D = new Map(), cd = (x, z) => Math.floor((x + hx) / 20) * 1000 + Math.floor((z + hz) / 20);
      for (let i = 0; i < n; i++) { const c = cd(t[i * 2] / 5, t[i * 2 + 1] / 5); D.set(c, (D.get(c) || 0) + 1); }
      const L = (Ciudad.siembraHitos || []).filter(([x, z]) => { const b = this.edificioEn(x, z); return b < 0 || this.propios?.has(b); }).map(([x, z, e, s], i) => [x, this.suelo(x, z) - .05, z, s, e, rnd(i + .77) * 6.283, 7e4 + i]), verde = this.colorSuelo(); // empieza con los árboles de las grandes obras (grandes.js)
      // un árbol del mapa que cae en la calzada pasa al borde de la vía; si no hay sitio, no se siembra
      const tramos = new Map(), claveT = (x, z) => Math.floor(x / 40) * 1000 + Math.floor(z / 40);
      for (const v of this.V) if (v.cl < 4) for (let i = 1; i < v.q.length; i++) {
        const a = v.q[i - 1], b = v.q[i], m = v.w / 2 + 2, t = { ax: a[0], az: a[2], dx: b[0] - a[0], dz: b[2] - a[2], w: v.w };
        for (let p = Math.floor((Math.min(a[0], b[0]) - m) / 40); p <= Math.floor((Math.max(a[0], b[0]) + m) / 40); p++) for (let q = Math.floor((Math.min(a[2], b[2]) - m) / 40); q <= Math.floor((Math.max(a[2], b[2]) + m) / 40); q++) {
          const k = p * 1000 + q;
          if (tramos.has(k)) tramos.get(k).push(t);
          else tramos.set(k, [t]);
        }
      }
      const enCalzada = (x, z) => {
        let r = null, m = .4;
        for (const t of tramos.get(claveT(x, z)) || []) {
          const l2 = t.dx * t.dx + t.dz * t.dz || 1, k = clamp(((x - t.ax) * t.dx + (z - t.az) * t.dz) / l2, 0, 1), px = t.ax + t.dx * k, pz = t.az + t.dz * k, falta = t.w / 2 + .4 - Math.hypot(x - px, z - pz);
          if (falta > m) { m = falta; r = { x: px, z: pz, nx: -t.dz / Math.sqrt(l2), nz: t.dx / Math.sqrt(l2), w: t.w }; }
        }
        return r;
      };
      const alBorde = (x, z) => {
        const v = enCalzada(x, z);
        if (!v) return [x, z];
        const lado = (x - v.x) * v.nx + (z - v.z) * v.nz < 0 ? -1 : 1;
        for (const s of [lado, -lado]) {
          const px = v.x + v.nx * s * (v.w / 2 + .8), pz = v.z + v.nz * s * (v.w / 2 + .8);
          if (!enCalzada(px, pz) && this.edificioEn(px, pz) < 0) return [px, pz];
        }
        return null;
      };
      const despejado = (x, z) => DESPEJE_HITOS.some(d => Math.hypot(x - d[0], z - d[1]) < d[2]);
      const DE_PARQUE = { redondo: REDONDO, alto: ALTO, saman: SAMAN, tulipan: TULIPAN, real: PALMA_REAL, palma: PALMA_BAJA, ornamental: ORNAMENTAL, arbusto: ARBUSTO, guayacan: GUAYACAN, florido: MATA };
      Ciudad.parques.siembra((x, z) => this.suelo(x, z)).forEach(([x, y, z, especie, s, tinte], i) => L.push([x, y, z, s, DE_PARQUE[especie], rnd(i + .41) * 6.283, 8e4 + i, tinte]));
      for (let i = 0; i < n; i++) {
        let x = t[i * 2] / 5, z = t[i * 2 + 1] / 5;
        const deOsm = i >= osm, r1 = rnd(i), r2 = rnd(i + .37), r3 = rnd(i + .71);
        const q = R[((z + hz) / paso | 0) * ax + ((x + hx) / paso | 0)];
        if (q & 1) {
          const p = deOsm && alBorde(x, z);
          if (!p) continue;
          [x, z] = p;
        }
        if (despejado(x, z) || enPlaza(x, z) || this.edificioEn(x, z) >= 0) continue;
        let dens = 0;
        for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) dens += D.get(cd(x + a * 20, z + b * 20)) || 0;
        let pegado = 0;
        for (const [a, b] of [[3.2, 0], [-3.2, 0], [0, 3.2], [0, -3.2]]) if (this.edificioEn(x + a, z + b) >= 0) pegado = 1;
        const bosque = dens > 9 && !(q & 2);
        let e, s = .8 + r2 * .5;
        if (pegado) e = r1 < .45 ? ORNAMENTAL : r1 < .7 ? ARBUSTO : r1 < .88 ? PALMA_BAJA : PALMA_REAL;
        else if (q & 4 && r1 < .5) e = GUADUA;
        else if (bosque) e = r1 < .42 ? REDONDO : r1 < .74 ? ALTO : r1 < .86 ? SAMAN : r1 < .93 ? GUADUA : r1 < .965 ? TULIPAN : PALMA_BAJA;
        else if (deOsm || q & 2) e = r1 < .30 ? ORNAMENTAL : r1 < .60 ? REDONDO : r1 < .74 ? ALTO : r1 < .81 ? TULIPAN : r1 < .90 ? PALMA_REAL : r1 < .96 ? PALMA_BAJA : SAMAN;
        else e = r1 < .36 ? REDONDO : r1 < .52 ? ALTO : r1 < .64 ? SAMAN : r1 < .72 ? GUADUA : r1 < .86 ? ARBUSTO : r1 < .90 ? TULIPAN : r1 < .95 ? PALMA_BAJA : PALMA_REAL;
        if (e === ORNAMENTAL) s *= 1.15;
        if (e === ARBUSTO) s *= 1.2;
        if (bosque) s *= 1.32;
        const y = this.suelo(x, z);
        L.push([x, y - .1, z, s, e, r3 * 6.283, i]);
        // el bosque denso se completa con copas bajas simuladas para que el dosel sea continuo
        if (dens > 3 && !deOsm && !pegado) for (let k = 0; k < 2; k++) {
          const a = (k + rnd(i * 3 + .11) + rnd(i * 3 + k + .31) * .5) * 3.1416, d = 5 + rnd(i * 5 + k + .23) * 5.5, x2 = x + Math.cos(a) * d, z2 = z + Math.sin(a) * d;
          if (Math.abs(x2) > hx - 2 || Math.abs(z2) > hz - 2) continue;
          if (R[((z2 + hz) / paso | 0) * ax + ((x2 + hx) / paso | 0)] & 3 || despejado(x2, z2) || this.edificioEn(x2, z2) >= 0) continue;
          const g2 = verde && verde(x2, z2);
          if (g2 && (g2[1] < g2[0] * 1.06 || g2[1] > .30)) continue; // solo donde el satélite muestra verde
          L.push([x2, this.suelo(x2, z2) - .1, z2, .82 + rnd(i + k * 7.3) * .62, k ? ALTO : REDONDO, a, i + .5 + k * .1]);
        }
      }
      mangos().forEach(([x, z], i) => L.push([x, this.pisoPlaza(x, z) - .14, z, 1.10 + rnd(i + .31) * .26, MANGO, rnd(i + .77) * 6.283, -9 - i]));
      PlazaBolivar.palmas().forEach(([x, z], i) => L.push([x, this.pisoPlaza(x, z) - .1, z, .92 + rnd(i + .13) * .26, PALMA_REAL, rnd(i + .57) * 6.283, -5 - i * .1]));
      SIEMBRA_HITOS.forEach(([x, z, e, s], i) => L.push([x, this.suelo(x, z) - .05, z, s, e, rnd(i + .41) * 6.283, 9e4 + i])); // los que se ven en las fotos de los lugares emblemáticos
      // orden por celdas de 60 m para buscar rápido lo cercano
      const CE = this.celdaArbol = 60, nx = this.nxArbol = Math.ceil(2 * hx / CE), nz = this.nzArbol = Math.ceil(2 * hz / CE);
      const celda = a => clamp((a[2] + hz) / CE | 0, 0, nz - 1) * nx + clamp((a[0] + hx) / CE | 0, 0, nx - 1);
      for (const a of L) a.c = celda(a);
      L.sort((a, b) => a.c - b.c);
      const N = L.length, Q = N + CUPO, A = this.arbol = { n: N, nuevos: 0, x: new Float32Array(Q), y: new Float32Array(Q), z: new Float32Array(Q), s: new Float32Array(Q), g: new Float32Array(Q), e: new Uint8Array(Q), tinte: new Float32Array(Q * 3), ini: new Uint32Array(nx * nz + 1) };
      L.forEach((a, i) => {
        A.x[i] = a[0]; A.y[i] = a[1]; A.z[i] = a[2]; A.s[i] = a[3]; A.e[i] = a[4]; A.g[i] = a[5];
        const v = .82 + rnd(a[6] + .9) * .36, calido = rnd(a[6] + .53) - .5;
        let tr = v * (1 + calido * .30), tg = v, tb = v * (1 - calido * .22);
        const g = verde && verde(a[0], a[2]);
        if (g) { // acerca el tono al verde que se ve en el satélite
          tr *= clamp(Math.pow(g[0] / .085, .5), .78, 1.3);
          tg *= clamp(Math.pow(g[1] / .115, .5), .78, 1.3);
          tb *= clamp(Math.pow(g[2] / .060, .4), .8, 1.25);
        }
        if (a[6] <= -5 && a[6] > -9) { tr = .56 + v * .08; tg = .62 + v * .08; tb = .50; } // palmas de la plaza
        if (a[6] <= -9) { tr = .60 + v * .12; tg = .66 + v * .12; tb = .54; } // el mango es de verde oscuro
        A.tinte.set([tr, tg, tb], i * 3);
        A.ini[a.c + 1]++;
      });
      for (let i = 0; i < nx * nz; i++) A.ini[i + 1] += A.ini[i];
      L.forEach((a, i) => { if (a[7]) A.tinte.set(a[7], i * 3); }); // árboles de flor: color propio
    }

    // Lee el color de la textura del suelo (ya cargada por el relieve), reducida. Devuelve una función o null.
    colorSuelo() {
      let img = null;
      this.raiz.traverse(o => { const i = !img && o.material && o.material.map && o.material.map.image; if (i && i.width > 3000 && !i.data) img = i; });
      if (!img) return null;
      try {
        const w = 1024, h = Math.round(w * img.height / img.width), c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const x = c.getContext('2d', { willReadFrequently: true });
        x.drawImage(img, 0, 0, w, h);
        const d = x.getImageData(0, 0, w, h).data, { hx, hz } = this.m, lin = Float32Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 2.2)), s = [0, 0, 0];
        return (a, b) => {
          const k = (clamp((b + hz) / (2 * hz) * h | 0, 0, h - 1) * w + clamp((a + hx) / (2 * hx) * w | 0, 0, w - 1)) * 4;
          s[0] = lin[d[k]];
          s[1] = lin[d[k + 1]];
          s[2] = lin[d[k + 2]];
          return s;
        };
      } catch (e) { return null; }
    }

    impostores(tCol, tNor) {
      const A = this.arbol, n = A.n, g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      const P = new Float32Array((n + CUPO) * 4), Q = new Uint8Array((n + CUPO) * 4);
      for (let i = 0; i < n; i++) {
        const e = ESPECIES[A.e[i]], s = A.s[i];
        P.set([A.x[i], A.y[i] + e.centro * s, A.z[i], e.radio * s], i * 4);
        Q.set([A.e[i], A.g[i] * 7.3 % GIROS | 0, clamp(e.centro * s * 12, 0, 255), 0], i * 4);
      }
      g.setAttribute('iP', new THREE.InstancedBufferAttribute(P, 4));
      g.setAttribute('iQ', new THREE.InstancedBufferAttribute(Q, 4));
      g.setAttribute('iTinte', new THREE.InstancedBufferAttribute(A.tinte, 3));
      g.instanceCount = n;
      const vert = sombra => `
        attribute vec4 iP; attribute vec4 iQ; attribute vec3 iTinte;
        uniform vec3 uCam${sombra ? ', uSol' : ''}; uniform float uCorte, uLejos;
        varying vec2 vA, vB; varying float vM, vVe; varying vec3 vTi, vR, vU, vF;
        vec3 imR, imU, imF, imPos;
        void impostor(vec2 q){
          vec3 c=iP.xyz, derV=${sombra ? 'vec3(1.,0.,0.)' : 'vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])'};
          // en la sombra se mira desde el sol: three.js no le pasa viewMatrix al material de profundidad
          imF=${sombra ? 'uSol' : 'normalize(cameraPosition-c)'};
          vec3 h=vec3(imF.z,0.,-imF.x);
          imR=normalize(mix(derV,h/max(length(h),1e-4),smoothstep(.12,.3,length(h))));
          imR=normalize(imR-imF*dot(imR,imF)); imU=cross(imF,imR);
          imPos=c+(imR*q.x+imU*q.y)*iP.w;
          float a=asin(clamp(imF.y,0.,1.))/.5235988, a0=min(floor(a),${ALTURAS - 2}.); vM=a-a0;
          vec2 u=q*.5+.5, cel=vec2(${COLS}.,${ESPECIES.length}.); float col=iQ.y*${ALTURAS}.+a0;
          vA=(vec2(col,iQ.x)+u)/cel; vB=(vec2(col+1.,iQ.x)+u)/cel; vTi=iTinte;
          float d=distance(uCam,c);
          vVe=${sombra ? '1.' : 'smoothstep(uCorte-34.,uCorte-14.,d)*(1.-smoothstep(uLejos*.94,uLejos,d))'};
        }`;
      const frag = `
        uniform sampler2D tCol, tNor; varying vec2 vA, vB; varying float vM, vVe; varying vec3 vTi, vR, vU, vF;
        ${ALFA}
        float nivel(){ vec2 a=vA*vec2(textureSize(tCol,0)), x=dFdx(a), y=dFdy(a); return clamp(.5*log2(max(dot(x,x),dot(y,y))),0.,4.); }`;
      const un = { ...this.UV, tCol: { value: tCol }, tNor: { value: tNor }, uSol: this.U.uSol };
      const mat = new THREE.MeshStandardMaterial({ roughness: .82, metalness: 0, envMapIntensity: .9 });
      mat.alphaToCoverage = true;
      mat.onBeforeCompile = s => {
        Object.assign(s.uniforms, un, { uNoche: this.U.uNoche, uMapa: this.U.uMapa, uCaja: this.U.uCaja });
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uSol; uniform float uNoche; uniform sampler2D uMapa; uniform vec2 uCaja; varying float vLz;' + vert(false))
          .replace('#include <beginnormal_vertex>', 'impostor(position.xy); vec3 objectNormal=imF; vR=(viewMatrix*vec4(imR,0.)).xyz; vU=(viewMatrix*vec4(imU,0.)).xyz; vF=(viewMatrix*vec4(imF,0.)).xyz;')
          .replace('#include <begin_vertex>', 'vec3 transformed=imPos;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvLz=uNoche<=0.?0.:uNoche*max(texture2D(uMapa,iP.xz/uCaja*.5+.5).r,.11)*(1.5-.7*position.y); if(vVe<=0.) gl_Position=vec4(2.,2.,2.,1.);')
          .replace('#include <shadowmap_vertex>', 'worldPosition.xyz+=uSol*iP.w*.9;\n#include <shadowmap_vertex>');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLz;' + frag + '\nfloat aFin;')
          .replace('#include <map_fragment>', `
            float lo=nivel(); vec4 ta=mix(textureLod(tCol,vA,lo),textureLod(tCol,vB,lo),vM);
            aFin=recorta(ta.a*(1.+lo*.22))*vVe; if(aFin<mix(.02,.5,uDuro)) discard;
            ta.rgb/=max(ta.a,.04); // el fondo del atlas es negro: se deshace la mezcla del borde
            diffuseColor.rgb=ta.rgb*ta.rgb*vTi*vec3(.80,.86,.82);`)
          .replace('#include <normal_fragment_begin>', `
            float faceDirection=1.; vec4 tq=mix(textureLod(tNor,vA,lo),textureLod(tNor,vB,lo),vM); vec3 tn=tq.xyz/max(tq.a,.04)*2.-1.;
            vec3 normal=normalize(vR*tn.x+vU*tn.y+vF*tn.z);
            #if NUM_DIR_LIGHTS > 0
              normal=normalize(normal+directionalLights[0].direction*.30);
            #endif
            vec3 geometryNormal=normal;`)
          .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.55)*vLz;')
          .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularF90=.10;')
          .replace('#include <output_fragment>', '#include <output_fragment>\ngl_FragColor.a=aFin;');
      };
      mat.customProgramCacheKey = () => 'impostor';
      const prof = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      prof.onBeforeCompile = s => {
        Object.assign(s.uniforms, un);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + vert(true))
          .replace('#include <begin_vertex>', 'impostor(position.xy); vec3 transformed=imPos-imF*iP.w*.25;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + frag)
          .replace('#include <alphatest_fragment>', 'float lo=nivel(); if(mix(textureLod(tCol,vA,lo).a,textureLod(tCol,vB,lo).a,vM)*(1.+lo*.22)<.5) discard;');
      };
      prof.customProgramCacheKey = () => 'impostorProf';
      const m = new THREE.Mesh(g, mat);
      m.customDepthMaterial = prof;
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      return this.mallaImpostores = m;
    }

    // nivel 0: cerca (completo); 1: distancia media
    materialHojas(hojas, nivel) {
      const mat = new THREE.MeshStandardMaterial({ map: hojas, roughness: .72, metalness: 0, side: THREE.DoubleSide });
      mat.alphaToCoverage = true;
      mat.onBeforeCompile = s => {
        Object.assign(s.uniforms, this.UV, { uSol: this.U.uSol, uNoche: this.U.uNoche, uMapa: this.U.uMapa, uCaja: this.U.uCaja, uViento: this.viento() });
        s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
          attribute float aLuz; attribute vec2 aHoja; attribute vec3 iTinte; uniform vec3 uCam, uSol; uniform float uCorte, uMedio, uT; ${GLSL_VIENTO}
          varying vec3 vMu, vTi, vTr; varying float vHo, vVe;`)
          .replace('#include <begin_vertex>', `#include <begin_vertex>
            vTr=position;
            vec3 pie=instanceMatrix[3].xyz; float d=distance(uCam,pie);
            vVe=${nivel ? 'smoothstep(uMedio-14.,uMedio-5.,d)*(1.-smoothstep(uCorte-13.,uCorte,d))' : '1.-smoothstep(uMedio-5.,uMedio,d)'};
            vHo=aHoja.x; vTi=mix(vec3(1.),iTinte,vHo)*aLuz;
            // viento: el tronco se dobla despacio, cada rama a su ritmo y las hojas tiemblan; la ráfaga llega a cada árbol cuando le toca
            float fa=pie.x*.21+pie.z*.17, fz=uViento.z*(.30+1.15*racha(pie.xz)), al=max(position.y,0.)*.11;
            vec2 dv=vec2(dot(instanceMatrix[0].xz,uViento.xy),dot(instanceMatrix[2].xz,uViento.xy))/dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz), dl=vec2(-dv.y,dv.x);
            vec2 br=al*sqrt(al)*fz*(dv*(.13+.075*sin(uT*1.25+fa*3.)+.03*sin(uT*2.3+fa*5.))+dl*.05*sin(uT*.93+fa*2.));
            br+=aHoja.y*(.10+fz)*(dv*.115*sin(uT*1.9+dot(position.xz,vec2(.7,.9))+fa)+dl*.075*cos(uT*1.5+position.x*.8+fa));
            vec2 te=vHo*aHoja.y*(.25+fz)*vec2(sin(uT*5.3+position.x*2.7+position.y*1.9+fa),sin(uT*6.7+position.z*2.3+position.y+fa));
            transformed.xz+=br+te*.040; transformed.y+=te.x*te.y*.05-dot(br,br)*.4;`)
          .replace('#include <project_vertex>', '#include <project_vertex>\nvMu=vec3((instanceMatrix*vec4(transformed,1.)).xz,transformed.y); if(vVe<=0.) gl_Position=vec4(2.,2.,2.,1.);')
          .replace('#include <shadowmap_vertex>', 'worldPosition.xyz+=uSol*aHoja.x*1.6;\n#include <shadowmap_vertex>');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vMu, vTi, vTr; varying float vHo, vVe; uniform float uNoche; uniform sampler2D uMapa; uniform vec2 uCaja; float aFin; ${ALFA}${nivel ? '' : CORTEZA_CERCA}`)
          .replace('#include <map_fragment>', `
            vec4 tx=texture2D(map,vUv); vec2 px=vUv*vec2(textureSize(map,0)); float lo=max(0.,.5*log2(max(dot(dFdx(px),dFdx(px)),dot(dFdy(px),dFdy(px)))));
            aFin=mix(1.,recorta(tx.a*(1.+min(lo,6.)*.17)),vHo)*vVe; if(aFin<mix(.02,.5,uDuro)) discard;
            ${nivel ? '' : 'if(vHo<.5) tx.rgb=corteza(tx.rgb);'}
            diffuseColor.rgb=tx.rgb*vTi*vec3(.80,.86,.82);`)
          .replace('#include <normal_fragment_begin>', `
            float faceDirection=1.; vec3 normal=normalize(vNormal);
            ${nivel ? '' : 'if(kCorteza>0.) normal=rugosa(normal);'}
            #if NUM_DIR_LIGHTS > 0
              // hoja translúcida: deja pasar luz cuando se mira a contraluz
              vec3 ls=directionalLights[0].direction; float contra=pow(max(dot(-normalize(vViewPosition),ls),0.),3.)*vHo;
              normal=normalize(normal+ls*(.34+.5*contra)*vHo); diffuseColor.rgb*=1.+contra*vec3(.85,.90,.10);
            #endif
            vec3 geometryNormal=normal;`)
          // de noche el tronco y la copa reciben la luz de las luminarias, como el piso; sube y se apaga
          .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.55)*max(texture2D(uMapa,vMu.xy/uCaja*.5+.5).r,mix(.05,.11,vHo))*exp(-max(vMu.z,0.)*mix(.28,.10,vHo))*uNoche*mix(1.9,2.3,vHo);')
          .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularF90=mix(1.,.08,vHo); material.specularColor*=1.-.5*vHo;') // sin esto, a contraluz la copa se ve blanca
          .replace('#include <output_fragment>', '#include <output_fragment>\ngl_FragColor.a=aFin;');
      };
      mat.customProgramCacheKey = () => 'hojas' + nivel;
      return mat;
    }

    // Árboles sembrados en el juego: [{ x, z }]. Solo se ven con est.juego. Animado: brotan y crecen en unos segundos.
    plantaArboles(puntos, animado) {
      const A = this.arbol, especies = [ORNAMENTAL, REDONDO, ORNAMENTAL, TULIPAN, REDONDO, ALTO];
      const l = Array.isArray(puntos) ? puntos : [puntos];
      let puestos = 0;
      for (const { x, z } of l) {
        if (A.nuevos >= CUPO) break;
        const k = A.n + A.nuevos++, r = rnd(x * 3.1 + z * 7.7), tono = .9 + rnd(x + z) * .3;
        A.x[k] = x;
        A.z[k] = z;
        A.y[k] = this.suelo(x, z) - .1;
        A.e[k] = especies[r * 6 | 0];
        A.g[k] = rnd(x - z) * 6.283;
        A.tinte.set([tono * .98, tono * 1.06, tono * .9], k * 3);
        const talla = .5 + rnd(z * 1.9) * .22; // recién sembrados: más bajos que los demás
        this.brotes = this.brotes || [];
        this.brotes.push({ k, talla, t0: performance.now() + (animado ? puestos * 45 : 0), dura: animado ? 2600 : 0 });
        puestos++;
      }
      return puestos;
    }
    quitaArboles() { this.arbol.nuevos = 0; this.brotes = []; }
    creceArboles() {
      if (!this.brotes?.length || !est.juego) return false;
      const A = this.arbol, g = this.mallaImpostores.geometry, P = g.attributes.iP, Q = g.attributes.iQ, t = performance.now();
      this.brotes = this.brotes.filter(b => {
        const v = b.dura ? clamp((t - b.t0) / b.dura, 0, 1) : 1, s = A.s[b.k] = b.talla * (1 - (1 - v) ** 3), e = ESPECIES[A.e[b.k]];
        P.array.set([A.x[b.k], A.y[b.k] + e.centro * s, A.z[b.k], e.radio * s], b.k * 4);
        Q.array.set([A.e[b.k], A.g[b.k] * 7.3 % GIROS | 0, clamp(e.centro * s * 12, 0, 255), 0], b.k * 4);
        return v < 1;
      });
      for (const a of [P, Q, g.attributes.iTinte]) { // solo se sube el tramo de los sembrados
        a.updateRange.offset = A.n * a.itemSize;
        a.updateRange.count = CUPO * a.itemSize;
        a.needsUpdate = true;
      }
      return true;
    }

    // Reparte los árboles cercanos entre los niveles de detalle. Se llama cada cuadro; solo trabaja si la cámara se movió.
    actualizaArboles(cam, cal) {
      if (!this.arbol) return;
      const U = this.UV, c = cam.position, [medio, corte, lejos] = { alta: [130, 340, 12000], media: [85, 230, 9000], baja: [40, 110, 3500] }[cal] || [85, 230, 9000];
      U.uCam.value.copy(c);
      U.uMedio.value = medio;
      U.uCorte.value = corte;
      U.uLejos.value = lejos;
      U.uDuro.value = cal === 'baja' ? 1 : 0;
      const u = this.ultArbol;
      const nuevos = est.juego ? this.arbol.nuevos : 0;
      if (nuevos !== this.mallaImpostores.geometry.instanceCount - this.arbol.n) { this.mallaImpostores.geometry.instanceCount = this.arbol.n + nuevos; u[0] = 1e9; }
      if (this.creceArboles()) u[0] = 1e9;
      if (Math.hypot(c.x - u[0], c.y - u[1], c.z - u[2]) < 4 && u[3] === cal) return;
      this.ultArbol = [c.x, c.y, c.z, cal];
      const A = this.arbol, CE = this.celdaArbol, nx = this.nxArbol, { hx, hz } = this.m, R = corte + 5;
      const n = this.mallasArbol.map(l => l.map(() => 0));
      if (c.y - this.suelo(c.x, c.z) < R + 20) {
        const i0 = Math.max(0, Math.floor((c.x - R + hx) / CE)), i1 = Math.min(nx - 1, Math.floor((c.x + R + hx) / CE)), j0 = Math.max(0, Math.floor((c.z - R + hz) / CE)), j1 = Math.min(this.nzArbol - 1, Math.floor((c.z + R + hz) / CE));
        const reparte = k => {
          const d = Math.hypot(A.x[k] - c.x, A.y[k] - c.y, A.z[k] - c.z), e = A.e[k];
          if (A.s[k] <= 0) return;
          for (let q = 0; q < 2; q++) {
            if (q ? d < medio - 19 || d > R : d > medio + 5) continue;
            const im = this.mallasArbol[q][e], i = n[q][e];
            if (i >= im.instanceMatrix.count) continue;
            n[q][e]++;
            const s = A.s[k], cs = Math.cos(A.g[k]) * s, sn = Math.sin(A.g[k]) * s, M = im.instanceMatrix.array, o = i * 16;
            M[o] = cs; M[o + 1] = 0; M[o + 2] = -sn; M[o + 3] = 0;
            M[o + 4] = 0; M[o + 5] = s; M[o + 6] = 0; M[o + 7] = 0;
            M[o + 8] = sn; M[o + 9] = 0; M[o + 10] = cs; M[o + 11] = 0;
            M[o + 12] = A.x[k]; M[o + 13] = A.y[k]; M[o + 14] = A.z[k]; M[o + 15] = 1;
            im.geometry.attributes.iTinte.array.set(A.tinte.subarray(k * 3, k * 3 + 3), i * 3);
          }
        };
        for (let j = j0; j <= j1; j++) for (let k = A.ini[j * nx + i0]; k < A.ini[j * nx + i1 + 1]; k++) reparte(k);
        for (let k = A.n; k < A.n + nuevos; k++) reparte(k);
      }
      this.mallasArbol.forEach((l, q) => l.forEach((im, e) => {
        const m = n[q][e];
        im.count = m;
        im.visible = m > 0;
        if (!m) return;
        im.instanceMatrix.updateRange.count = m * 16;
        im.instanceMatrix.needsUpdate = true;
        const t = im.geometry.attributes.iTinte;
        t.updateRange.count = m * 3;
        t.needsUpdate = true;
      }));
    }
  });
}
