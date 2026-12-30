// Esculturas de los parques: figura del Monumento a los Fundadores, Prometeo de la UTP, La Rebeca y busto de Rafael Uribe Uribe.
// Llegan modeladas y empacadas; se hicieron con herramientas/parques (anatomía por piezas, malla, simplificación y oclusión).
// Ejes: x al frente, y arriba. Metros.
'use strict';

const Esculturas = {
  // Devuelve { P: posiciones, N: normales, O: oclusión 0..1, I: índices }. Cada pieza se desempaca una sola vez.
  malla(nombre) {
    const pieza = Esculturas.PIEZAS[nombre], cadena = atob(pieza.datos), b = new Uint8Array(cadena.length);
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
    for (let i = 0; i < nv * 3; i++) P[i] = pieza.min[i % 3] + Q[i] * pieza.paso;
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
    return { P, N, O, I };
  },

  PIEZAS: {
/*PIEZAS*/
  }
};
