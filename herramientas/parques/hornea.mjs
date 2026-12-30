// Hornea una escultura: malla fina, oclusión, simplificación y una foto de control. Uso: node hornea.mjs pieza carpeta [paso]
import fs from 'node:fs';
import { malla, oclusion, simplifica, limpia, dibuja, png } from '../bolivar/motor.mjs';
import { PIEZAS } from './esculturas.mjs';

const [, , nombre, sal, paso] = process.argv, q = PIEZAS[nombre], h = +paso || q.paso;
let t = Date.now();
const lapso = que => { console.log(que, Date.now() - t, 'ms'); t = Date.now(); };
const m = await malla(new URL('./esculturas.mjs', import.meta.url).href, nombre, h, q.min, q.max, 4);
lapso('fina ' + m.I.length / 3);
const largo = Math.max(...q.max.map((v, i) => v - q.min[i]));
oclusion(m, largo / 95, 40, largo * .22);
lapso('oclusión');
const nv = m.P.length / 3;
m.At = new Float32Array(nv * 4);
for (let i = 0; i < nv; i++) m.At.set([m.N[i * 3], m.N[i * 3 + 1], m.N[i * 3 + 2], m.A[i]], i * 4);
let r = m;
if (!paso) {
  const L = limpia({ P: m.P, At: m.At, I: m.I });
  r = simplifica(L, q.meta, { peso: (P, v) => q.peso(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]), atr: [4e-4, 4e-4, 4e-4, 1e-4].map(v => v * (largo / 9) ** 2 * 4) });
  lapso('reducida ' + r.I.length / 3);
  fs.writeFileSync(`${sal}/${nombre}.json`, JSON.stringify({ P: [...r.P].map(v => +v.toFixed(5)), At: [...r.At].map(v => +v.toFixed(4)), I: Array.from({ length: r.I.length / 3 }, (_, t) => [r.I[t * 3], r.I[t * 3 + 2], r.I[t * 3 + 1]]).flat() }));
}
// foto de control: cuatro lados
const n2 = r.P.length / 3, N = new Float32Array(n2 * 3), A = new Float32Array(n2);
for (let i = 0; i < n2; i++) {
  const l = Math.hypot(r.At[i * 4], r.At[i * 4 + 1], r.At[i * 4 + 2]) || 1;
  for (let k = 0; k < 3; k++) N[i * 3 + k] = r.At[i * 4 + k] / l;
  A[i] = r.At[i * 4 + 3];
}
// el dibujante espera piezas del tamaño de una estatua ecuestre: se agranda para que su sombra caiga bien
const c = q.min.map((v, i) => (v + q.max[i]) / 2), k = 8 / largo, G = { P: r.P.map((v, i) => (v - c[i % 3]) * k + [1, 4.5, 0][i % 3]), N, I: r.I, A };
const vistas = nombre === 'fundadores' || nombre === 'prometeo' ? [[0, 1, 13], [6, -4, 11], [0, 3, -13], [-10, 2, 7]] : [[13, 1, 0], [9, 2, 9], [0, 1, 13], [-10, 3, 6]];
vistas.forEach((v, i) => fs.writeFileSync(`${sal}/${nombre}_${i}.png`, png(dibuja(G, { w: 800, h: 640, ojo: [1 + v[0], 4.5 + v[1], v[2]], mira: [1, 4.5, 0], fov: 38, gris: 1, sol: [v[0] * .5 + .3, 9, v[2] * .7 + 3] }))));
lapso('fotos');
