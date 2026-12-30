// Motor de escultura: campo de distancias por grupos, malla (surface nets), simplificación por cuádricas, oclusión y dibujo por software.
import zlib from 'node:zlib';
const H = Math.hypot;
export const V = {
  mas: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], menos: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  cruz: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], punto: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  uni: a => { const l = H(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mez: (a, b, t) => a.map((v, i) => v + (b[i] - v) * t),
};
// ---- primitivas. ELI: elipsoide orientado; CAD: cadena de conos redondeados, con achatamiento y estrías
export function E(c, r, eje, lado) { // eje: hacia dónde apunta r[0]; lado: hacia dónde apunta (más o menos) r[2]
  const x = V.uni(eje || [1, 0, 0]); let z = lado || (Math.abs(x[2]) > .9 ? [1, 0, 0] : [0, 0, 1]);
  z = V.uni(V.mas(z, x, -V.punto(z, x))); const y = V.cruz(z, x);
  return { t: 0, c, r, x, y, z, b: [...c, Math.max(...r)] };
}
export function curva(p, n = 5) { // Catmull-Rom sobre puntos [x,y,z,r]
  const q = [], N = p.length; if (N < 3) return p.map(a => [...a]);
  for (let i = 0; i < N - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(N - 1, i + 2)];
    for (let j = 0; j < n; j++) { const t = j / n, t2 = t * t, t3 = t2 * t; q.push(b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3))); }
  }
  q.push([...p[N - 1]]); for (const a of q) a[3] = Math.max(.004, a[3]); return q;
}
// p: [[x,y,z,r],...]; o: {n: normal del achatamiento, f: factor (<1 aplana), es: [cantidad, amplitud, fase], suave: subdivisiones}
export function C(p, o = {}) {
  const q = o.suave === 0 ? p : curva(p, o.suave || 5); let m = [0, 0, 0], R = 0;
  for (const a of q) m = V.mas(m, a, 1 / q.length); for (const a of q) R = Math.max(R, H(a[0] - m[0], a[1] - m[1], a[2] - m[2]) + a[3] * 1.15);
  const nn = o.n && V.uni(o.n), est = nn ? 1 / (o.f || 1) - 1 : 0, Es = a => nn ? V.mas(a.slice(0, 3), nn, V.punto(a, nn) * est) : a.slice(0, 3);
  for (let i = 0; i < q.length; i++) q[i] = [...Es(q[i]), q[i][3]];
  const s = []; let L = 0; for (let i = 1; i < q.length; i++) { const e = V.menos(q[i], q[i - 1]), l2 = V.punto(e, e) || 1e-9; s.push([q[i - 1], e, l2, q[i - 1][3], q[i][3] - q[i - 1][3], L]); L += Math.sqrt(l2); }
  return { t: 1, s, n: nn, est, f: o.f || 1, es: o.es, L, b: [...m, R * Math.max(1, o.f || 1)] };
}
// tronco por secciones a lo largo de x: [x, yArriba, yAbajo, medio ancho, exponente]
export function L(sec) {
  const x0 = sec[0][0], x1 = sec[sec.length - 1][0], m = [(x0 + x1) / 2, (Math.max(...sec.map(s => s[1])) + Math.min(...sec.map(s => s[2]))) / 2, 0];
  return { t: 2, sec, b: [...m, H((x1 - x0) / 2, ...[Math.max(...sec.map(s => s[1] - s[2])) / 2, Math.max(...sec.map(s => s[3]))])] };
}
export function dist(p, x, y, z) {
  if (p.t === 0) {
    const dx = x - p.c[0], dy = y - p.c[1], dz = z - p.c[2], a = (dx * p.x[0] + dy * p.x[1] + dz * p.x[2]) / p.r[0], b = (dx * p.y[0] + dy * p.y[1] + dz * p.y[2]) / p.r[1], c = (dx * p.z[0] + dy * p.z[1] + dz * p.z[2]) / p.r[2];
    const k0 = Math.sqrt(a * a + b * b + c * c); if (k0 < 1e-3) return -Math.min(...p.r);
    const k1 = Math.sqrt((a / p.r[0]) ** 2 + (b / p.r[1]) ** 2 + (c / p.r[2]) ** 2); return k0 * (k0 - 1) / k1;
  }
  if (p.t === 1) {
    let D = 1e9, U = null, l2 = 0; const n = p.n, f = p.f; let hn = 0;
    if (n) { hn = x * n[0] + y * n[1] + z * n[2]; const k = hn * p.est; x += n[0] * k; y += n[1] * k; z += n[2] * k; }
    for (const g of p.s) {
      const a = g[0], e = g[1], ax = x - a[0], ay = y - a[1], az = z - a[2]; let t = (ax * e[0] + ay * e[1] + az * e[2]) / g[2]; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ux = ax - e[0] * t, uy = ay - e[1] * t, uz = az - e[2] * t, l = Math.sqrt(ux * ux + uy * uy + uz * uz), r = g[3] + g[4] * t, d = l - r;
      if (d < D) { D = d; U = [ux, uy, uz, e, r, l]; }
    }
    if (n && U[5] > 1e-6) { const h = (U[0] * n[0] + U[1] * n[1] + U[2] * n[2]) * f, q2 = U[5] * U[5] - h * h / (f * f); l2 = Math.sqrt(Math.max(0, q2) + h * h) / U[5]; D *= Math.max(Math.min(1, f), Math.min(l2, Math.max(1, f))); }
    if (p.es && U && D < .15) { // estrías a lo largo: ángulo alrededor del eje
      const e = V.uni(U[3]); let a = n || (Math.abs(e[1]) > .8 ? [1, 0, 0] : [0, 1, 0]); a = V.uni(V.mas(a, e, -V.punto(a, e))); const b = V.cruz(e, a);
      const an = Math.atan2(U[0] * a[0] + U[1] * a[1] + U[2] * a[2], U[0] * b[0] + U[1] * b[1] + U[2] * b[2]); D -= p.es[1] * Math.min(1, U[4] / .06) * (Math.abs(Math.sin(an * p.es[0] / 2 + (p.es[2] || 0))) * 2 - 1.2);
    }
    return D;
  }
  if (p.t === 3) return conoPlano(p, x, y, z);
  if (p.t === 2) {
    const s = p.sec, N = s.length; let i = 0; const X = x < s[0][0] ? s[0][0] : x > s[N - 1][0] ? s[N - 1][0] : x; while (i < N - 2 && X > s[i + 1][0]) i++;
    let t = (X - s[i][0]) / (s[i + 1][0] - s[i][0]); const a = s[Math.max(0, i - 1)], b = s[i], c = s[i + 1], d = s[Math.min(N - 1, i + 2)], t2 = t * t, t3 = t2 * t;
    const h = k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3);
    const top = h(1), bot = h(2), w = Math.max(.02, h(3)), cy = (top + bot) / 2, ry = Math.max(.02, (top - bot) / 2), dy = (y - cy) / ry, dz = z / w, ex = s[i][4] || 2.2;
    const k = Math.pow(Math.pow(Math.abs(dy), ex) + Math.pow(Math.abs(dz), ex), 1 / ex); const rr = k > 1e-4 ? H(y - cy, z) / k : Math.min(ry, w); let q = (k - 1) * rr * .92; const ox = Math.abs(x - X); return ox > 0 ? (q > 0 ? H(q, ox) : Math.max(q, ox)) : q;
  }
}
// cono de caras planas de a hasta b, con canto redondeado
export function K(a, b, ra, rb, r = .01) { const e = V.menos(b, a), l = H(...e); return { t: 3, a, u: V.uni(e), l, ra, rb, r, b: [...V.mez(a, b, .5), H(l / 2, Math.max(ra, rb)) + r] }; }
const conoPlano = (p, x, y, z) => {
  const dx = x - p.a[0], dy = y - p.a[1], dz = z - p.a[2], h = dx * p.u[0] + dy * p.u[1] + dz * p.u[2], q = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - h * h)), py = h - p.l / 2, hh = p.l / 2;
  const cax = q - Math.min(q, py < 0 ? p.ra : p.rb), cay = Math.abs(py) - hh, k1x = p.rb, k1y = hh, k2x = p.rb - p.ra, k2y = p.l, t = Math.max(0, Math.min(1, ((k1x - q) * k2x + (k1y - py) * k2y) / (k2x * k2x + k2y * k2y)));
  const cbx = q - k1x + k2x * t, cby = py - k1y + k2y * t, s = cbx < 0 && cay < 0 ? -1 : 1; return s * Math.sqrt(Math.min(cax * cax + cay * cay, cbx * cbx + cby * cby)) - p.r;
};
// giro + escala + traslado de una pieza ya hecha: M = {o: origen, e: escala, x, y, z: ejes nuevos}
export function mueve(p, M) {
  const g = v => [0, 1, 2].map(i => M.x[i] * v[0] + M.y[i] * v[1] + M.z[i] * v[2]), P = v => V.mas(M.o, g(v), M.e), b = [...P(p.b), p.b[3] * M.e];
  if (p.t === 0) return { ...p, c: P(p.c), r: p.r.map(v => v * M.e), x: g(p.x), y: g(p.y), z: g(p.z), b };
  if (p.t === 1) { // el espacio estirado gira con su normal
    const n = p.n && g(p.n), des = v => p.n ? V.mas(v, p.n, V.punto(v, p.n) * (p.f - 1)) : v, es = v => n ? V.mas(v, n, V.punto(v, n) * p.est) : v;
    return { ...p, n, s: p.s.map(q => { const a = es(P(des(q[0]))), c = es(P(des(V.mas(q[0], q[1])))), e = V.menos(c, a); return [a, e, V.punto(e, e) || 1e-9, q[3] * M.e, q[4] * M.e, q[5] * M.e]; }), es: p.es && [p.es[0], p.es[1] * M.e, p.es[2]], b };
  }
  return { ...p, a: P(p.a), u: g(p.u), l: p.l * M.e, ra: p.ra * M.e, rb: p.rb * M.e, r: p.r * M.e, b };
}
// ---- campo: lista ordenada de grupos {op:'+'|'-', k: unión con lo anterior, ki: unión interna, p}
const smin = (a, b, k) => { const h = k - Math.abs(a - b); return h > 0 ? Math.min(a, b) - h * h / k * .25 : Math.min(a, b); };
export function campo(G, x, y, z) {
  let D = 1e9;
  for (let i = 0; i < G.length; i++) {
    const g = G[i]; let d = 1e9;
    if (g.op === '~') { // relieve sobre la superficie: surcos (+) y lomos (-)
      if (D > .3 || D < -.3) continue; let q = 0;
      for (const c of g.p) { let m = 1e9, a = 0; for (const s of c.s) { const o = s[0], e = s[1], ax = x - o[0], ay = y - o[1], az = z - o[2]; let t = (ax * e[0] + ay * e[1] + az * e[2]) / s[2]; t = t < 0 ? 0 : t > 1 ? 1 : t; const ux = ax - e[0] * t, uy = ay - e[1] * t, uz = az - e[2] * t, l = ux * ux + uy * uy + uz * uz; if (l < m) { m = l; a = s[3] + s[4] * t; } } q += a * Math.exp(-m / (g.w * g.w)); }
      D += q * g.k; continue;
    }
    for (let j = 0; j < g.p.length; j++) d = smin(d, dist(g.p[j], x, y, z), g.ki);
    D = g.op === '-' ? -smin(-D, d, g.k) : smin(D, d, g.k);
  }
  return D;
}
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
const B = 6;
const dims = (h, min, max) => [0, 1, 2].map(i => Math.ceil((max[i] - min[i]) / h / B) * B + 1);
function bloques(grupos, h, min, n, uno, de) { // bloques de este obrero
  const rad = B * h * .87, bl = []; let q = 0;
  for (let k = 0; k < n[2] - 1; k += B) for (let j = 0; j < n[1] - 1; j += B) for (let i = 0; i < n[0] - 1; i += B) {
    if (q++ % de !== uno) continue;
    const c = [min[0] + (i + B / 2) * h, min[1] + (j + B / 2) * h, min[2] + (k + B / 2) * h], G = []; let algo = false;
    for (const g of grupos) { const p = g.p.filter(q => H(q.b[0] - c[0], q.b[1] - c[1], q.b[2] - c[2]) - q.b[3] < rad * 1.6 + (g.op === '~' ? g.w * 2.6 : g.k + g.ki)); if (p.length) { G.push({ ...g, p }); if (g.op === '+') algo = true; } }
    if (!algo || Math.abs(campo(G, ...c)) > rad * 2.2) continue;
    // segundo recorte: solo lo que de verdad pasa cerca
    const G2 = []; for (const g of G) { const p = g.p.filter(q => dist(q, ...c) < rad * 1.9 + (g.op === '~' ? g.w * 2.6 : g.k + g.ki)); if (p.length) G2.push({ ...g, p }); }
    bl.push([i, j, k, G2]);
  }
  return bl;
}
if (!isMainThread && workerData?.escultor) setTimeout(async () => {
  const { h, min, max, uno, de, sab, vis, modulo, fn } = workerData, n = dims(h, min, max), F = new Float32Array(sab), visto = new Uint8Array(vis), id = (i, j, k) => (k * n[1] + j) * n[0] + i;
  const G0 = (await import(modulo))[fn](), bl = bloques(G0, h, min, n, uno, de), mapa = new Map();
  for (const [i, j, k, G] of bl) { mapa.set(id(i, j, k), G); for (let c1 = k; c1 <= k + B; c1++) for (let b1 = j; b1 <= j + B; b1++) for (let a1 = i; a1 <= i + B; a1++) { const q = id(a1, b1, c1); if (visto[q]) continue; visto[q] = 1; F[q] = campo(G, min[0] + a1 * h, min[1] + b1 * h, min[2] + c1 * h); } }
  parentPort.postMessage([...mapa.keys()]);
  parentPort.on('message', ({ P, N, blo, nv }) => { // proyección y normales
    const p = new Float32Array(P), nn = new Float32Array(N), b = new Int32Array(blo), e = h * .5;
    for (let i = 0; i < nv; i++) { const G = mapa.get(b[i]); if (!G) continue; for (let v2 = 0; v2 < 2; v2++) { const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2]; const g = [campo(G, x + e, y, z) - campo(G, x - e, y, z), campo(G, x, y + e, z) - campo(G, x, y - e, z), campo(G, x, y, z + e) - campo(G, x, y, z - e)], l = H(...g) || 1; if (!v2) { const d = Math.max(-h * .5, Math.min(h * .5, campo(G, x, y, z))); for (let q = 0; q < 3; q++) p[i * 3 + q] -= g[q] / l * d; } else for (let q = 0; q < 3; q++) nn[i * 3 + q] = g[q] / l; } }
    parentPort.postMessage('listo'); setTimeout(() => process.exit(0), 50);
  });
});
export async function malla(modulo, fn, h, min, max, hilos = 6) {
  const n = dims(h, min, max), id = (i, j, k) => (k * n[1] + j) * n[0] + i, tam = n[0] * n[1] * n[2], sab = new SharedArrayBuffer(tam * 4), vis = new SharedArrayBuffer(tam), F = new Float32Array(sab).fill(9);
  const W = [], bl = []; await Promise.all(Array.from({ length: hilos }, (_, uno) => new Promise((ok, mal) => { const w = new Worker(new URL(import.meta.url), { workerData: { escultor: 1, h, min, max, uno, de: hilos, sab, vis, modulo, fn } }); W.push(w); w.once('message', l => { bl.push(...l); ok(); }); w.once('error', mal); })));
  bl.sort((a, b) => a - b);
  const vert = new Int32Array(tam).fill(-1), P = [], I = [], celdas = [], gr = [];
  const E2 = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Float64Array(8);
  for (const q0 of bl) { const i0 = q0 % n[0], j0 = Math.floor(q0 / n[0]) % n[1], k0 = Math.floor(q0 / n[0] / n[1]); for (let k = k0; k < k0 + B; k++) for (let j = j0; j < j0 + B; j++) for (let i = i0; i < i0 + B; i++) {
    for (let q = 0; q < 8; q++) v[q] = F[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))];
    let m = 0, x = 0, y = 0, z = 0;
    for (const [a, b] of E2) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; m++; }
    if (!m) continue; vert[id(i, j, k)] = P.length / 3; P.push(min[0] + (i + x / m) * h, min[1] + (j + y / m) * h, min[2] + (k + z / m) * h); celdas.push([i, j, k]); gr.push(q0);
  } }
  const une = (a, b, c, d, s) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (s) I.push(a, b, c, a, c, d); else I.push(a, c, b, a, d, c); };
  for (const [i, j, k] of celdas) {
    const s = F[id(i, j, k)] < 0, V0 = (a, b, c) => vert[id(a, b, c)];
    if (j && k && s !== F[id(i + 1, j, k)] < 0) une(V0(i, j, k), V0(i, j - 1, k), V0(i, j - 1, k - 1), V0(i, j, k - 1), !s);
    if (i && k && s !== F[id(i, j + 1, k)] < 0) une(V0(i, j, k), V0(i - 1, j, k), V0(i - 1, j, k - 1), V0(i, j, k - 1), s);
    if (i && j && s !== F[id(i, j, k + 1)] < 0) une(V0(i, j, k), V0(i - 1, j, k), V0(i - 1, j - 1, k), V0(i, j - 1, k), !s);
  }
  const nv = P.length / 3, sp = new SharedArrayBuffer(nv * 12), sn = new SharedArrayBuffer(nv * 12), sb = new SharedArrayBuffer(nv * 4); new Float32Array(sp).set(P); new Int32Array(sb).set(gr);
  await Promise.all(W.map(w => new Promise(ok => { w.once('message', ok); w.postMessage({ P: sp, N: sn, blo: sb, nv }); })));
  return { P: Float32Array.from(new Float32Array(sp)), N: Float32Array.from(new Float32Array(sn)), I: new Uint32Array(I) };
}
export function normales(m) { const { P, I } = m, N = new Float32Array(P.length); for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], v = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]], n = V.cruz(u, v); for (const k of [a, b, c]) for (let q = 0; q < 3; q++) N[k + q] += n[q]; } for (let i = 0; i < N.length; i += 3) { const l = H(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } m.N = N; return m; }
// ---- oclusión: rejilla de ocupación y rayos por el hemisferio
export function oclusion(m, ce = .05, rayos = 48, alcance = 1.4) {
  const { P, N } = m, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i++) { const k = i % 3; lo[k] = Math.min(lo[k], P[i]); hi[k] = Math.max(hi[k], P[i]); }
  const n = [0, 1, 2].map(k => Math.ceil((hi[k] - lo[k]) / ce) + 3), O = new Uint8Array(n[0] * n[1] * n[2]), I = m.I, ix = (x, y, z) => { const i = Math.floor((x - lo[0]) / ce) + 1, j = Math.floor((y - lo[1]) / ce) + 1, k = Math.floor((z - lo[2]) / ce) + 1; return i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2] ? -1 : (k * n[1] + j) * n[0] + i; };
  for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, L2 = Math.max(H(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]), H(P[a] - P[c], P[a + 1] - P[c + 1], P[a + 2] - P[c + 2]), H(P[c] - P[b], P[c + 1] - P[b + 1], P[c + 2] - P[b + 2])), q = Math.max(1, Math.ceil(L2 / ce * 1.3)); for (let i = 0; i <= q; i++) for (let j = 0; j <= q - i; j++) { const u = i / q, v = j / q, w = 1 - u - v; const o = ix(P[a] * w + P[b] * u + P[c] * v, P[a + 1] * w + P[b + 1] * u + P[c + 1] * v, P[a + 2] * w + P[b + 2] * u + P[c + 2] * v); if (o >= 0) O[o] = 1; } }
  const D = []; for (let i = 0; i < rayos; i++) { const u = (i + .5) / rayos, a = i * 2.399963, r = Math.sqrt(u); D.push([r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - u)]); }
  const A = new Float32Array(P.length / 3);
  for (let i = 0; i < A.length; i++) {
    const nn = [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]], t = V.uni(Math.abs(nn[1]) > .9 ? V.cruz(nn, [1, 0, 0]) : V.cruz(nn, [0, 1, 0])), b = V.cruz(nn, t); let s = 0;
    for (const d of D) { const w = [0, 1, 2].map(k => t[k] * d[0] + b[k] * d[1] + nn[k] * d[2]); let l = ce * 1.9, libre = 1; while (l < alcance) { const o = ix(P[i * 3] + w[0] * l + nn[0] * ce * .6, P[i * 3 + 1] + w[1] * l + nn[1] * ce * .6, P[i * 3 + 2] + w[2] * l + nn[2] * ce * .6); if (o >= 0 && O[o]) { libre = l / alcance * .8; break; } l += ce * .9; } s += libre; }
    A[i] = s / D.length;
  }
  m.A = A; return m;
}
// ---- simplificación por cuádricas con montículo. At: atributos extra por vértice (se interpolan)
export function simplifica(m, meta, o = {}) {
  const P = Float64Array.from(m.P), nv = P.length / 3, I = Int32Array.from(m.I), nt = I.length / 3, Qd = new Float64Array(nv * 10), viva = new Uint8Array(nt).fill(1), At = m.At ? Float64Array.from(m.At) : null, na = At ? At.length / nv : 0, N0 = m.N;
  const vt = Array.from({ length: nv }, () => []), ver = new Int32Array(nv), muerto = new Uint8Array(nv);
  const normalT = (a, b, c) => { const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
  const suma = (v, n, d, w) => { const q = v * 10, [a, b, c] = n; const K = [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d]; for (let i = 0; i < 10; i++) Qd[q + i] += K[i] * w; };
  const cuenta = new Map(), kk = (a, b) => a < b ? a * nv + b : b * nv + a;
  for (let t = 0; t < nt; t++) { const [a, b, c] = [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]]; if (a === b || b === c || a === c) { viva[t] = 0; continue; } for (const v of [a, b, c]) vt[v].push(t); const n = normalT(a, b, c), l = H(...n); if (l < 1e-14) continue; const u = [n[0] / l, n[1] / l, n[2] / l], d = -(u[0] * P[a * 3] + u[1] * P[a * 3 + 1] + u[2] * P[a * 3 + 2]); for (const v of [a, b, c]) suma(v, u, d, l * .5 * (o.peso ? o.peso(P, v) : 1)); for (const [x, y] of [[a, b], [b, c], [c, a]]) { const k = kk(x, y); cuenta.set(k, (cuenta.get(k) || 0) + 1); } }
  // bordes abiertos: plano perpendicular para no comérselos
  for (let t = 0; t < nt; t++) if (viva[t]) { const T = [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]], n = V.uni(normalT(...T)); for (let i = 0; i < 3; i++) { const a = T[i], b = T[(i + 1) % 3]; if (cuenta.get(kk(a, b)) !== 1) continue; const e = [P[b * 3] - P[a * 3], P[b * 3 + 1] - P[a * 3 + 1], P[b * 3 + 2] - P[a * 3 + 2]], q = V.uni(V.cruz(e, n)), d = -(q[0] * P[a * 3] + q[1] * P[a * 3 + 1] + q[2] * P[a * 3 + 2]), w = V.punto(e, e) * 6; suma(a, q, d, w); suma(b, q, d, w); } }
  const err = (q, x, y, z) => q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9];
  const costo = (a, b) => {
    const q = []; for (let i = 0; i < 10; i++) q.push(Qd[a * 10 + i] + Qd[b * 10 + i]);
    const pa = [P[a * 3], P[a * 3 + 1], P[a * 3 + 2]], pb = [P[b * 3], P[b * 3 + 1], P[b * 3 + 2]], cand = [pa, pb, V.mez(pa, pb, .5)];
    const A = q[0], B = q[1], C2 = q[2], D = q[4], E3 = q[5], F = q[7], det = A * (D * F - E3 * E3) - B * (B * F - E3 * C2) + C2 * (B * E3 - D * C2), l2 = (pa[0] - pb[0]) ** 2 + (pa[1] - pb[1]) ** 2 + (pa[2] - pb[2]) ** 2;
    if (Math.abs(det) > 1e-12) { const r = [-q[3], -q[6], -q[8]], x = (r[0] * (D * F - E3 * E3) - B * (r[1] * F - E3 * r[2]) + C2 * (r[1] * E3 - D * r[2])) / det, y = (A * (r[1] * F - E3 * r[2]) - r[0] * (B * F - E3 * C2) + C2 * (B * r[2] - r[1] * C2)) / det, z = (A * (D * r[2] - r[1] * E3) - B * (B * r[2] - r[1] * C2) + r[0] * (B * E3 - D * C2)) / det; if ((x - cand[2][0]) ** 2 + (y - cand[2][1]) ** 2 + (z - cand[2][2]) ** 2 < l2 * 1.2) cand.push([x, y, z]); }
    let m2 = 1e99, w = null; for (const c of cand) { const e = err(q, ...c); if (e < m2) { m2 = e; w = c; } } let ea = 0; if (At && o.atr) for (let i = 0; i < na; i++) ea += (At[a * na + i] - At[b * na + i]) ** 2 * o.atr[i]; return [Math.max(0, m2) + l2 * 1e-7 + ea * l2, w];
  };
  const M = []; // montículo
  const mete = x => { M.push(x); let i = M.length - 1; while (i) { const p = (i - 1) >> 1; if (M[p][0] <= M[i][0]) break; [M[p], M[i]] = [M[i], M[p]]; i = p; } };
  const saca = () => { const r = M[0], u = M.pop(); if (M.length) { M[0] = u; let i = 0; for (;;) { let a = i * 2 + 1; if (a >= M.length) break; if (a + 1 < M.length && M[a + 1][0] < M[a][0]) a++; if (M[i][0] <= M[a][0]) break; [M[a], M[i]] = [M[i], M[a]]; i = a; } } return r; };
  const pone = (a, b) => { const [c, w] = costo(a, b); mete([c, a, b, ver[a], ver[b], w]); };
  for (const k of cuenta.keys()) pone(Math.floor(k / nv), k % nv);
  let vivos = viva.reduce((s, v) => s + v, 0);
  while (vivos > meta && M.length) {
    const [c, a, b, va, vb, w] = saca(); if (muerto[a] || muerto[b] || ver[a] !== va || ver[b] !== vb) continue; if (o.max && c > o.max) break;
    // no voltear caras ni crear agujas
    let mal = false; const comunes = new Set();
    for (const v of [a, b]) for (const t of vt[v]) { if (!viva[t]) continue; const T = [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]]; if (T.includes(a) && T.includes(b)) { comunes.add(t); continue; } const n0 = V.uni(normalT(...T)), i = T.indexOf(v), viejo = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]; P[v * 3] = w[0]; P[v * 3 + 1] = w[1]; P[v * 3 + 2] = w[2]; const n1 = normalT(...T), l = H(...n1); P[v * 3] = viejo[0]; P[v * 3 + 1] = viejo[1]; P[v * 3 + 2] = viejo[2]; if (l < 1e-12 || V.punto(n0, n1) / l < .25) { mal = true; break; } }
    if (mal || comunes.size > 2) continue;
    // enlace: los vecinos comunes deben ser exactamente los de las caras comunes
    const ve = v => { const s = new Set(); for (const t of vt[v]) if (viva[t]) for (let i = 0; i < 3; i++) s.add(I[t * 3 + i]); s.delete(v); return s; }, na1 = ve(a), nb1 = ve(b); let com = 0; for (const x of na1) if (nb1.has(x)) com++; if (com !== comunes.size) continue;
    if (At) { const pa = [P[a * 3], P[a * 3 + 1], P[a * 3 + 2]], pb = [P[b * 3], P[b * 3 + 1], P[b * 3 + 2]], e = V.menos(pb, pa), t = Math.max(0, Math.min(1, V.punto(V.menos(w, pa), e) / (V.punto(e, e) || 1))); for (let i = 0; i < na; i++) At[a * na + i] += (At[b * na + i] - At[a * na + i]) * t; }
    P[a * 3] = w[0]; P[a * 3 + 1] = w[1]; P[a * 3 + 2] = w[2]; for (let i = 0; i < 10; i++) Qd[a * 10 + i] += Qd[b * 10 + i]; muerto[b] = 1; ver[a]++;
    for (const t of comunes) { viva[t] = 0; vivos--; } for (const t of vt[b]) if (viva[t]) { for (let i = 0; i < 3; i++) if (I[t * 3 + i] === b) I[t * 3 + i] = a; vt[a].push(t); } vt[a] = vt[a].filter(t => viva[t]); vt[b] = [];
    for (const x of ve(a)) pone(a, x);
  }
  const mapa = new Int32Array(nv).fill(-1), P2 = [], A2 = [], I2 = []; for (let t = 0; t < nt; t++) if (viva[t]) for (let i = 0; i < 3; i++) { const v = I[t * 3 + i]; if (mapa[v] < 0) { mapa[v] = P2.length / 3; P2.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); for (let k = 0; k < na; k++) A2.push(At[v * na + k]); } I2.push(mapa[v]); }
  return { P: new Float32Array(P2), I: new Uint32Array(I2), At: At ? new Float32Array(A2) : null };
}
export function junta(ms) { const P = [], N = [], I = [], A = [], At = []; let n = 0; for (const m of ms) { for (const v of m.P) P.push(v); if (m.N) for (const v of m.N) N.push(v); for (const v of m.I) I.push(v + n); if (m.A) for (const v of m.A) A.push(v); if (m.At) for (const v of m.At) At.push(v); n += m.P.length / 3; } return { P: new Float32Array(P), N: N.length ? new Float32Array(N) : null, I: new Uint32Array(I), A: A.length ? new Float32Array(A) : null, At: At.length ? new Float32Array(At) : null }; }
// ---- dibujo por software: sol con sombra, cielo, brillo; ridge: At[0] = coordenada de pliegue
export function dibuja(m, o) {
  const W = o.w || 900, Hh = o.h || 700, sc = 2, w = W * sc, h = Hh * sc, Z = new Float32Array(w * h).fill(1e9), T = new Int32Array(w * h).fill(-1), Bc = new Float32Array(w * h * 2), { P, N, I, A, At } = m;
  const proy = (ojo, mira, fov, w, h, orto) => { const f = V.uni(V.menos(mira, ojo)), r = V.uni(V.cruz(f, [0, 1, 0])), u = V.cruz(r, f), k = orto ? h / orto : h / 2 / Math.tan(fov * Math.PI / 360); return (x, y, z) => { const a = x - ojo[0], b = y - ojo[1], c = z - ojo[2], d = a * f[0] + b * f[1] + c * f[2], X = a * r[0] + b * r[1] + c * r[2], Y = a * u[0] + b * u[1] + c * u[2]; return orto ? [w / 2 + X * k, h / 2 - Y * k, d] : [w / 2 + X * k / d, h / 2 - Y * k / d, d]; }; };
  const raster = (pr, w, h, Z, T, Bc) => { const n = P.length / 3, S = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const q = pr(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); S[i * 3] = q[0]; S[i * 3 + 1] = q[1]; S[i * 3 + 2] = q[2]; } for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3; if (S[a + 2] < .1 || S[b + 2] < .1 || S[c + 2] < .1) continue; const x0 = Math.max(0, Math.ceil(Math.min(S[a], S[b], S[c]))), x1 = Math.min(w - 1, Math.floor(Math.max(S[a], S[b], S[c]))), y0 = Math.max(0, Math.ceil(Math.min(S[a + 1], S[b + 1], S[c + 1]))), y1 = Math.min(h - 1, Math.floor(Math.max(S[a + 1], S[b + 1], S[c + 1]))); if (x1 < x0 || y1 < y0) continue; const ux = S[b] - S[a], uy = S[b + 1] - S[a + 1], vx = S[c] - S[a], vy = S[c + 1] - S[a + 1], det = ux * vy - vx * uy; if (Math.abs(det) < 1e-9) continue; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x - S[a], py = y - S[a + 1], u = (px * vy - vx * py) / det, v = (ux * py - px * uy) / det; if (u < 0 || v < 0 || u + v > 1) continue; const z = S[a + 2] + u * (S[b + 2] - S[a + 2]) + v * (S[c + 2] - S[a + 2]), k = y * w + x; if (z < Z[k]) { Z[k] = z; if (T) { T[k] = t; Bc[k * 2] = u; Bc[k * 2 + 1] = v; } } } } };
  raster(proy(o.ojo, o.mira, o.fov || 40, w, h), w, h, Z, T, Bc);
  const sol = V.uni(o.sol || [.35, .75, -.55]), sw = 1400, SZ = new Float32Array(sw * sw).fill(1e9), cen = [1, 4.5, 0], ps = proy(V.mas(cen, sol, 20), cen, 0, sw, sw, 12.5); raster(ps, sw, sw, SZ);
  const out = Buffer.alloc(W * Hh * 3), acc = new Float32Array(W * Hh * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = y * w + x, t = T[k]; let c = [.55, .66, .78]; if (t >= 0) {
      const a = I[t], b = I[t + 1], d = I[t + 2], u = Bc[k * 2], v = Bc[k * 2 + 1], q = 1 - u - v, g = (Q, n, i) => Q[a * n + i] * q + Q[b * n + i] * u + Q[d * n + i] * v; let n = V.uni([g(N, 3, 0), g(N, 3, 1), g(N, 3, 2)]); const p = [g(P, 3, 0), g(P, 3, 1), g(P, 3, 2)], vis = V.uni(V.menos(o.ojo, p)); if (V.punto(n, vis) < -.15) n = n.map(z => -z);
      let ao = A ? g(A, 1, 0) : 1, rid = 0; if (At && At[a] > 0) { const r = g(At, 1, 0); rid = Math.abs(((r % 1) + 1) % 1 - .5) * 2; ao *= .35 + .65 * rid; }
      const L1 = Math.max(0, V.punto(n, sol)), s = ps(...V.mas(p, n, .03)), si = Math.round(s[1]) * sw + Math.round(s[0]), som = s[0] > 0 && s[0] < sw && s[1] > 0 && s[1] < sw && SZ[si] < s[2] - .05 ? 0 : 1; const hv = V.uni(V.mas(vis, sol)), esp = Math.pow(Math.max(0, V.punto(n, hv)), 28) * .35 * som, cielo = .5 + .5 * n[1]; const al = o.gris ? .35 : .10, dif = al * (L1 * som * 2.6 + (.35 + .75 * cielo) * ao), fr = Math.pow(1 - Math.max(0, V.punto(n, vis)), 4) * .25 * ao; c = [dif * 1.04 + esp + fr * .5, dif + esp * .98 + fr * .55, dif * .92 + esp * .92 + fr * .62];
    }
    const j = ((y / sc | 0) * W + (x / sc | 0)) * 3; for (let i = 0; i < 3; i++) acc[j + i] += c[i] / sc / sc;
  }
  for (let i = 0; i < out.length; i++) out[i] = Math.min(255, Math.pow(acc[i] / (1 + acc[i] * .35) * 1.2, 1 / 2.2) * 255);
  return { W, H: Hh, d: out };
}
export function png({ W, H: h, d }) { const raw = Buffer.alloc((W * 3 + 1) * h); for (let y = 0; y < h; y++) d.copy(raw, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3); const T = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; } const crc = b => { let c = 0xffffffff; for (const v of b) c = T[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }, ch = (t, b) => { const l = Buffer.alloc(4); l.writeUInt32BE(b.length); const q = Buffer.concat([Buffer.from(t), b]), c = Buffer.alloc(4); c.writeUInt32BE(crc(q)); return Buffer.concat([l, q, c]); }; const ih = Buffer.alloc(13); ih.writeUInt32BE(W, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', ih), ch('IDAT', zlib.deflateSync(raw, { level: 4 })), ch('IEND', Buffer.alloc(0))]); }
// ---- limpieza: fuera piezas sueltas y cavidades, y cada abanico con su propio vértice (la red deja aristas con cuatro caras)
export function limpia(m, min = 400) {
  const nv = m.P.length / 3, na = m.At ? m.At.length / nv : 0, pa = Int32Array.from({ length: nv }, (_, i) => i), f = i => { while (pa[i] !== i) i = pa[i] = pa[pa[i]]; return i; };
  for (let t = 0; t < m.I.length; t += 3) { pa[f(m.I[t])] = f(m.I[t + 1]); pa[f(m.I[t + 1])] = f(m.I[t + 2]); }
  const tam = new Int32Array(nv); for (let i = 0; i < nv; i++) tam[f(i)]++;
  const I = []; for (let t = 0; t < m.I.length; t += 3) if (tam[f(m.I[t])] >= min) I.push(m.I[t], m.I[t + 1], m.I[t + 2]);
  const nt = I.length / 3, ar = new Map(), k = (a, b) => a < b ? a * nv + b : b * nv + a; for (let t = 0; t < nt; t++) for (let e = 0; e < 3; e++) { const q = k(I[t * 3 + e], I[t * 3 + (e + 1) % 3]); const l = ar.get(q); if (l) l.push(t); else ar.set(q, [t]); }
  const vt = Array.from({ length: nv }, () => []); for (let t = 0; t < nt; t++) for (let e = 0; e < 3; e++) vt[I[t * 3 + e]].push(t);
  const P = [], At = [], J = new Uint32Array(I.length);
  for (let v = 0; v < nv; v++) { const T = vt[v]; if (!T.length) continue; const g = new Map(T.map(t => [t, t])), r = t => { while (g.get(t) !== t) t = g.get(t); return t; };
    for (const t of T) for (let e = 0; e < 3; e++) { const w = I[t * 3 + e]; if (w === v) continue; const l = ar.get(k(v, w)); if (l.length === 2) g.set(r(l[0]), r(l[1])); }
    const id = new Map(); for (const t of T) { const q = r(t); if (!id.has(q)) { id.set(q, P.length / 3); P.push(m.P[v * 3], m.P[v * 3 + 1], m.P[v * 3 + 2]); for (let i = 0; i < na; i++) At.push(m.At[v * na + i]); } for (let e = 0; e < 3; e++) if (I[t * 3 + e] === v) J[t * 3 + e] = id.get(q); } }
  return { P: new Float32Array(P), At: new Float32Array(At), I: J };
}
