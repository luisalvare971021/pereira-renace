// Bolívar Desnudo: la escultura llega ya modelada y empacada. Se hizo aparte, a mano y por fotos de referencia,
// con las herramientas de herramientas/bolivar (campo de distancias, malla, simplificación y oclusión).
// Ejes: x al frente del caballo, y arriba desde la cara superior de la base, z a la derecha del jinete. Metros.
'use strict';

const BolivarDesnudo = {
  MIN: [/*MIN*/],
  PASO: /*PASO*/,

  // Devuelve { P: posiciones, N: normales, O: oclusión 0..1, I: índices }.
  malla() {
    const cadena = atob(BolivarDesnudo.datos);
    const b = new Uint8Array(cadena.length);
    for (let i = 0; i < b.length; i++) b[i] = cadena.charCodeAt(i);
    const [nv, nt, nBits, nMedios] = new Uint32Array(b.buffer, 0, 4);
    const inicioMedios = 16 + nBits, inicioN = inicioMedios + nMedios, inicioO = inicioN + nv * 2;
    let bit = 0, medio = 0, lee = inicioO + Math.ceil(nv / 3) * 2;
    const bandera = () => {
      const v = b[16 + (bit >> 3)] >> (bit & 7) & 1;
      bit++;
      return v;
    };
    const medioByte = () => {
      const v = b[inicioMedios + (medio >> 1)] >> (medio & 1) * 4 & 15;
      medio++;
      return v;
    };
    const referencia = () => {
      const v = medioByte();
      if (v < 14) return v;
      if (v === 14) return 14 + medioByte() + medioByte() * 16;
      let r = 0, k = 0, t;
      do {
        t = medioByte();
        r += (t & 7) << k;
        k += 3;
      } while (t & 8);
      return 142 + r;
    };
    const Q = new Int32Array(nv * 3), I = new Uint32Array(nt * 3);
    let n = 0, m = 0;
    // vértice nuevo: diferencia contra la posición prevista
    const nuevo = (x, y, z) => {
      const previsto = [x, y, z];
      for (let i = 0; i < 3; i++) {
        let v = 0, k = 0, t;
        do {
          t = b[lee++];
          v |= (t & 127) << k;
          k += 7;
        } while (t & 128);
        Q[n * 3 + i] = previsto[i] + (v & 1 ? -(v + 1) / 2 : v / 2);
      }
      return n++;
    };
    const pila = [];
    while (m < nt * 3) {
      const tri = [];
      let ant = n - 1;
      for (let i = 0; i < 3; i++) {
        if (bandera()) ant = ant < 0 ? nuevo(0, 0, 0) : nuevo(Q[ant * 3], Q[ant * 3 + 1], Q[ant * 3 + 2]);
        else ant = n - 1 - referencia();
        tri.push(ant);
        I[m++] = ant;
      }
      for (let e = 2; e >= 0; e--) pila.push(tri[e], tri[(e + 1) % 3], tri[(e + 2) % 3]);
      while (pila.length) {
        const c = pila.pop(), d = pila.pop(), a = pila.pop();
        if (!bandera()) continue;
        let v;
        if (bandera()) v = nuevo(Q[a * 3] + Q[d * 3] - Q[c * 3], Q[a * 3 + 1] + Q[d * 3 + 1] - Q[c * 3 + 1], Q[a * 3 + 2] + Q[d * 3 + 2] - Q[c * 3 + 2]);
        else {
          const r = referencia();
          v = r < 142 ? pila[pila.length - 3 - (r >> 1) * 3 + (r & 1)] : n - 1 - (r - 142);
        }
        I[m++] = d;
        I[m++] = a;
        I[m++] = v;
        pila.push(v, d, a, a, v, d);
      }
    }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), O = new Float32Array(nv);
    for (let i = 0; i < nv * 3; i++) P[i] = BolivarDesnudo.MIN[i % 3] + Q[i] * BolivarDesnudo.PASO;
    for (let i = 0; i < nv; i++) {
      let x = b[inicioN + i * 2] / 127 - 1, y = b[inicioN + i * 2 + 1] / 127 - 1;
      const z = 1 - Math.abs(x) - Math.abs(y);
      if (z < 0) {
        const t = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1);
        y = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1);
        x = t;
      }
      const l = Math.hypot(x, y, z) || 1;
      N[i * 3] = x / l;
      N[i * 3 + 1] = y / l;
      N[i * 3 + 2] = z / l;
      const par = inicioO + Math.floor(i / 3) * 2;
      O[i] = ((b[par] | b[par + 1] << 8) >> i % 3 * 5 & 31) / 31;
    }
    BolivarDesnudo.datos = '';
    return { P, N, O, I };
  },

  // Las banderas acanaladas que sostienen el grupo, un paño por fila:
  // a: borde de arriba y b: borde de abajo, en puntos [x, y, separación del eje]; panza; n: canales; onda
  PANOS: [
/*PANOS*/
  ],

  // punto de un borde por el que pasa una curva suave
  borde(p, u) {
    const n = p.length - 1, t = Math.min(n - 1e-6, Math.max(0, u * n)), i = Math.floor(t), f = t - i;
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(n, i + 2)];
    return b.map((v, k) => .5 * (2 * v + (c[k] - a[k]) * f + (2 * a[k] - 5 * v + 4 * c[k] - d[k]) * f * f + (3 * v - a[k] - 3 * c[k] + d[k]) * f * f * f));
  },

  // punto del paño k; lado: -1 izquierda, 1 derecha; u del mástil a la punta, v de arriba abajo
  tela(k, lado, u, v) {
    const q = BolivarDesnudo.PANOS[k], a = BolivarDesnudo.borde(q.a, u), b = BolivarDesnudo.borde(q.b, u);
    const w = 1 - Math.pow(1 - u, 2.2), panza = Math.sin(Math.PI * Math.min(1, v * .85 + .12));
    return [
      a[0] + (b[0] - a[0]) * v + Math.sin(v * 5 + k + lado) * .05 * u,
      a[1] + (b[1] - a[1]) * v - Math.sin(u * 6.5 + k * 1.3 + lado * .9) * q.onda * w * (1 - v * .4),
      lado * (a[2] + (b[2] - a[2]) * v + q.panza * panza * w + Math.sin(u * 7 + v * 3 + k * 1.7 + lado * 1.3) * q.onda * 1.3 * w)
    ];
  },

  datos: '/*DATOS*/'
};
