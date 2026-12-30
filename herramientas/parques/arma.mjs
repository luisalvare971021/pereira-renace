// Empaca las esculturas horneadas en js/esculturas.js y comprueba la ida y vuelta. Uso: node arma.mjs carpeta ../../js/esculturas.js
// Formato de cada pieza: recorrido por aristas con banderas en bits, referencias en medios bytes, posiciones por paralelogramo,
// normales octaédricas y oclusión de 5 bits.
import fs from 'node:fs';
import vm from 'node:vm';

const [, , de, sal] = process.argv, PIEZAS = ['fundadores', 'prometeo', 'rebeca', 'uribe'];

const octaedro = (x, y, z) => {
  const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
  let a = x / s, b = y / s;
  if (z < 0) [a, b] = [(1 - Math.abs(b)) * (a >= 0 ? 1 : -1), (1 - Math.abs(a)) * (b >= 0 ? 1 : -1)];
  return [Math.round((a * .5 + .5) * 254), Math.round((b * .5 + .5) * 254)];
};

function empaca({ P, At, I }) {
  const nv = P.length / 3, nt = I.length / 3, min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  P.forEach((v, i) => { min[i % 3] = Math.min(min[i % 3], v); max[i % 3] = Math.max(max[i % 3], v); });
  const paso = +(Math.max(...max.map((v, i) => v - min[i])) / 4000).toPrecision(2);
  for (let k = 0; k < 3; k++) min[k] = Math.floor(min[k] * 100) / 100;
  const Q = P.map((v, i) => Math.round((v - min[i % 3]) / paso)), clave = (a, b) => a * nv + b, arista = new Map();
  for (let t = 0; t < nt; t++) for (let e = 0; e < 3; e++) arista.set(clave(I[t * 3 + e], I[t * 3 + (e + 1) % 3]), t);
  const hecho = new Uint8Array(nt), id = new Int32Array(nv).fill(-1), orden = [], bits = [], medios = [], restos = [], normales = [], sombra = [];
  const referencia = v => {
    if (v < 14) return medios.push(v);
    if (v < 142) return medios.push(14, v - 14 & 15, v - 14 >> 4);
    medios.push(15);
    v -= 142;
    do { medios.push(v & 7 | (v > 7 ? 8 : 0)); v >>= 3; } while (v);
  };
  const corto = v => {
    v = v < 0 ? -v * 2 - 1 : v * 2;
    while (v > 127) { restos.push(v & 127 | 128); v >>>= 7; }
    restos.push(v);
  };
  const p3 = v => [Q[v * 3], Q[v * 3 + 1], Q[v * 3 + 2]];
  const nuevo = (v, espera) => {
    id[v] = orden.length;
    orden.push(v);
    for (let i = 0; i < 3; i++) corto(Q[v * 3 + i] - espera[i]);
    normales.push(...octaedro(At[v * 4], At[v * 4 + 1], At[v * 4 + 2]));
    sombra.push(Math.max(0, Math.min(31, Math.round(At[v * 4 + 3] * 31))));
  };
  const pila = [];
  for (let s = 0; s < nt; s++) {
    if (hecho[s]) continue;
    const tri = [I[s * 3], I[s * 3 + 1], I[s * 3 + 2]];
    let antes = orden.length ? p3(orden[orden.length - 1]) : [0, 0, 0];
    for (const v of tri) {
      bits.push(id[v] < 0 ? 1 : 0);
      if (id[v] < 0) nuevo(v, antes);
      else referencia(orden.length - 1 - id[v]);
      antes = p3(v);
    }
    hecho[s] = 1;
    for (let e = 2; e >= 0; e--) pila.push([tri[e], tri[(e + 1) % 3], tri[(e + 2) % 3]]);
    while (pila.length) {
      const [a, b, c] = pila.pop(), t = arista.get(clave(b, a));
      if (t === undefined || hecho[t]) { bits.push(0); continue; }
      bits.push(1);
      hecho[t] = 1;
      const v = [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]].find(x => x !== a && x !== b);
      if (id[v] < 0) {
        const A = p3(a), B = p3(b), D = p3(c);
        bits.push(1);
        nuevo(v, A.map((x, i) => x + B[i] - D[i]));
      } else {
        bits.push(0);
        let f = -1;
        for (let z = 0; z < 71 && z < pila.length && f < 0; z++) {
          const p = pila[pila.length - 1 - z];
          if (p[0] === v || p[1] === v) f = z * 2 + (p[0] === v ? 0 : 1);
        }
        referencia(f >= 0 ? f : 142 + orden.length - 1 - id[v]);
      }
      pila.push([v, b, a], [a, v, b]);
    }
  }
  const B1 = Buffer.alloc(Math.ceil(bits.length / 8)), B2 = Buffer.alloc(Math.ceil(medios.length / 2)), O = [], cab = Buffer.alloc(16);
  bits.forEach((b, i) => { if (b) B1[i >> 3] |= 1 << (i & 7); });
  medios.forEach((b, i) => { B2[i >> 1] |= b << (i & 1) * 4; });
  for (let i = 0; i < sombra.length; i += 3) {
    const w = sombra[i] | (sombra[i + 1] || 0) << 5 | (sombra[i + 2] || 0) << 10;
    O.push(w & 255, w >> 8);
  }
  [nv, nt, B1.length, B2.length].forEach((v, i) => cab.writeUInt32LE(v, i * 4));
  return { min, paso, datos: Buffer.concat([cab, B1, B2, Buffer.from(normales), Buffer.from(O), Buffer.from(restos)]).toString('base64') };
}

const listas = PIEZAS.map(n => {
  const p = empaca(JSON.parse(fs.readFileSync(`${de}/${n}.json`)));
  return `    ${n}: { min: [${p.min.join(', ')}], paso: ${p.paso}, datos: '${p.datos}' }`;
});
const texto = fs.readFileSync(new URL('./plantilla.js', import.meta.url), 'utf8').replace('/*PIEZAS*/', () => listas.join(',\n'));
fs.writeFileSync(sal, texto);

const x = vm.createContext({ atob: t => Buffer.from(t, 'base64').toString('latin1') });
vm.runInContext(texto + ';globalThis.E = Esculturas', x);
for (const n of PIEZAS) {
  const t = performance.now(), r = x.E.malla(n), ms = performance.now() - t, j = JSON.parse(fs.readFileSync(`${de}/${n}.json`));
  const clave = v => v.map(q => Math.round(q * 50)).join(), A = new Set();
  for (let i = 0; i < j.I.length; i += 3) A.add([0, 1, 2].map(e => clave(j.P.slice(j.I[i + e] * 3, j.I[i + e] * 3 + 3))).sort().join('|'));
  let mal = 0;
  for (let i = 0; i < r.I.length; i += 3) if (!A.has([0, 1, 2].map(e => clave([...r.P.slice(r.I[i + e] * 3, r.I[i + e] * 3 + 3)])).sort().join('|'))) mal++;
  console.log(n, 'vértices', r.P.length / 3, 'triángulos', r.I.length / 3, 'ms', ms.toFixed(1), 'distintos por redondeo', mal);
}
console.log('bytes', texto.length);
