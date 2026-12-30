// Las banderas acanaladas que sostienen el grupo: paños entre dos bordes, con canales a lo largo (la coordenada de canal va aparte)
const curva = (p, u) => { const n = p.length - 1, t = Math.min(n - 1e-6, Math.max(0, u * n)), i = Math.floor(t), f = t - i, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(n, i + 2)], f2 = f * f, f3 = f2 * f; return b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f3)); };
export const PANOS = [
  // borde de arriba, borde de abajo [x, y, separación del eje], panza, canales, tono de sombra
  { a: [[3.02, 3.62, .05], [2.2, 3.66, .26], [1.4, 3.50, .52], [.6, 3.10, .72], [-.3, 2.62, .74], [-1.3, 2.18, .62], [-2.64, 1.80, .78]], b: [[.98, .52, .10], [.75, .66, .20], [.40, .80, .34], [-.1, .90, .48], [-.7, .96, .56], [-1.4, 1.02, .60], [-2.22, 1.22, .74]], panza: .16, n: 42, onda: .05 },
  { a: [[2.75, 3.72, .05], [2.0, 3.86, .20], [1.2, 3.97, .36], [.5, 3.92, .50], [-.2, 3.76, .60], [-1.02, 3.62, .72]], b: [[2.3, 3.40, .05], [1.5, 3.28, .24], [.9, 3.10, .42], [.3, 2.86, .54], [-.2, 2.70, .60], [-.72, 2.74, .66]], panza: .12, n: 15, onda: .04 },
  { a: [[1.6, 3.80, .04], [.8, 3.82, .18], [0, 3.70, .34], [-.7, 3.52, .50], [-1.4, 3.40, .60], [-2.14, 3.30, .70]], b: [[1.2, 3.1, .04], [.5, 2.85, .20], [-.2, 2.55, .36], [-.8, 2.42, .48], [-1.4, 2.36, .56], [-2.06, 2.32, .62]], panza: .10, n: 16, onda: .05 },
  { a: [[1.9, 4.04, .05], [1.2, 4.24, .24], [.5, 4.30, .40], [-.3, 4.18, .50], [-1.1, 3.96, .54], [-1.84, 3.92, .60]], b: [[1.7, 3.80, .05], [1.0, 3.88, .22], [.3, 3.80, .36], [-.5, 3.62, .46], [-1.2, 3.46, .52], [-1.90, 3.36, .56]], panza: .10, n: 10, onda: .05 },
  { a: [[.2, 3.70, .04], [-.8, 3.72, .18], [-1.6, 3.76, .34], [-2.3, 3.70, .52], [-2.9, 3.62, .72], [-3.32, 3.44, .92]], b: [[.0, 3.1, .04], [-.7, 2.84, .16], [-1.3, 2.62, .28], [-1.8, 2.46, .42], [-2.2, 2.34, .58], [-2.50, 2.30, .78]], panza: .12, n: 17, onda: .07 },
];
export function velas(NU = 26, NV = 14) {
  const P = [], N = [], I = [], U = [], A = []; const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], uni = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
  PANOS.forEach((q, k) => { for (const s of [-1, 1]) {
    const f = (u, v) => { const a = curva(q.a, u), b = curva(q.b, u), w = 1 - Math.pow(1 - u, 2.2), pz = Math.sin(Math.PI * Math.min(1, v * .85 + .12)); return [a[0] + (b[0] - a[0]) * v + Math.sin(v * 5 + k + s) * .05 * u, a[1] + (b[1] - a[1]) * v - Math.sin(u * 6.5 + k * 1.3 + s * .9) * q.onda * w * (1 - v * .4), s * (a[2] + (b[2] - a[2]) * v + q.panza * pz * w + Math.sin(u * 7 + v * 3 + k * 1.7 + s * 1.3) * q.onda * 1.3 * w)]; };
    const e = 1e-3, n0 = P.length / 3, col = NV + 1;
    for (let cara = 0; cara < 2; cara++) for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
      const u = i / NU, v = j / NV, p = f(u, v), du = f(Math.min(1, u + e), v).map((x, h) => x - f(Math.max(0, u - e), v)[h]), dv = f(u, Math.min(1, v + e)).map((x, h) => x - f(u, Math.max(0, v - e))[h]); let n = uni(cruz(du, dv)); if (n[2] * s < 0) n = n.map(x => -x); const c = cara ? -1 : 1;
      P.push(...p.map((x, h) => x + n[h] * .028 * c)); N.push(...n.map(x => x * c)); U.push(1 + v * q.n); A.push((cara ? .30 : .55 + .45 * Math.min(1, u * 1.4)) * (k ? .55 + .45 * (1 - v) : 1 - .35 * Math.exp(-v * 9)));
    }
    const M = (NU + 1) * col, tri = (a, b, c, g) => g ? I.push(a, b, c) : I.push(a, c, b);
    for (let cara = 0; cara < 2; cara++) for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = n0 + cara * M + i * col + j, g = (s > 0) !== (cara === 1); tri(a, a + 1, a + col, g); tri(a + 1, a + col + 1, a + col, g); }
    // cantos: dos triángulos por tramo, con vértices propios
    const canto = (la, afuera) => { for (let i = 1; i < la.length; i++) { const [a, b] = [la[i - 1], la[i]], V = [a, b, b + M, a + M], b0 = P.length / 3; const pa = V.map(v => P.slice(v * 3, v * 3 + 3)); let n = uni(cruz(pa[1].map((x, h) => x - pa[0][h]), pa[3].map((x, h) => x - pa[0][h]))); const giro = n[0] * afuera[0] + n[1] * afuera[1] < 0; if (giro) n = n.map(x => -x); V.forEach((v, h) => { P.push(...pa[h]); N.push(...n); U.push(U[v]); A.push(.8); }); giro ? I.push(b0, b0 + 2, b0 + 1, b0, b0 + 3, b0 + 2) : I.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3); } };
    const fila = j => Array.from({ length: NU + 1 }, (_, i) => n0 + i * col + j); canto(fila(0), [0, 1]); canto(fila(NV), [0, -1]); canto(Array.from({ length: col }, (_, j) => n0 + NU * col + j), [-1, 0]);
  } });
  return { P: new Float32Array(P), N: new Float32Array(N), I: new Uint32Array(I), At: new Float32Array(U), A: new Float32Array(A) };
}
// mástiles y panel del pie, como cajas y tubos sencillos: [x, y, z, radio]
export const PALOS = [[[3.06, 3.68, 0], [1.9, 1.86, 0], [.74, 0, 0], .11], [[-.05, 1.05, 0], [-.40, .52, 0], [-.76, 0, 0], .10]];
