// Grandes obras de la ciudad: viaducto, aeropuerto, estadio, terminal, Megacable, centros comerciales y torres.
// Las huellas salen de OpenStreetMap y los rasgos de fotografías de referencia; lo que no se pudo confirmar se declara en las fichas de hitos.js.
'use strict';
{
  const { Obra, TIPO, GRADO, EJE, estilo, crecer, signo, rect, anillo, bloque, equipos, aLocal, zocalo, material } = Ciudad.kitHitos;
  // acabados propios (el código está en hitos.js). losas: concreto liso en muros y placas con juntas en pisos; silla: fila de asientos; verde: grama y setos
  Object.assign(TIPO, { losas: 26, silla: 27, verde: 28 });

  // ---------------------------------------------------------------- piezas compartidas
  const reparte = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
  const usar = o => t => { o.t = t; return o; };

  // Lleva un perfil [[z, y], ...] a lo largo de x por las estaciones xs, apoyado en la altura alto(x). Sin tapas.
  function corre(o, perfil, xs, alto, cerrado = false, v0 = 0) {
    let v = v0;
    for (let i = cerrado ? 0 : 1; i < perfil.length; i++) {
      const a = perfil[(i + perfil.length - 1) % perfil.length], b = perfil[i], dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy);
      if (l < 1e-4) continue;
      let nz = dy / l, ny = -dz / l;
      if (ny < -.5) { ny = -ny; nz = -nz; }
      let ant = -1;
      for (const x of xs) {
        const y = alto(x), k = o.punto(x, y + a[1], a[0], 0, ny, nz, x, v);
        o.punto(x, y + b[1], b[0], 0, ny, nz, x, v + l);
        if (ant >= 0) { o.tri(ant, k, k + 1); o.tri(ant, k + 1, ant + 1); }
        ant = k;
      }
      v += l;
    }
    return o;
  }

  // Barra recta de sección rectangular sin tapas, para piezas que se repiten cientos de veces. w: ancho horizontal, h: el otro lado.
  function barra(o, ax, ay, az, bx, by, bz, w, h = w) {
    let dx = bx - ax, dy = by - ay, dz = bz - az;
    const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    dx /= l; dy /= l; dz /= l;
    let sx = -dz, sz = dx;
    const m = Math.sqrt(sx * sx + sz * sz);
    if (m < .02) { sx = 1; sz = 0; } else { sx /= m; sz /= m; }
    const tx = -sz * dy, ty = sz * dx - sx * dz, tz = sx * dy, p = w / 2, q = h / 2;
    for (let i = 0; i < 4; i++) {
      const c = i === 0 ? 1 : i === 2 ? -1 : 0, s = i === 1 ? 1 : i === 3 ? -1 : 0;
      const nx = sx * c + tx * s, ny = ty * s, nz = sz * c + tz * s, d = c ? p : q, e = c ? q : p;
      const ex = c ? tx : sx, ey = c ? ty : 0, ez = c ? tz : sz;
      const k = o.n, X = nx * d, Y = ny * d, Z = nz * d, U = ex * e, V = ey * e, W = ez * e;
      o.punto(ax + X - U, ay + Y - V, az + Z - W, nx, ny, nz, 0, 0);
      o.punto(ax + X + U, ay + Y + V, az + Z + W, nx, ny, nz, e * 2, 0);
      o.punto(bx + X + U, by + Y + V, bz + Z + W, nx, ny, nz, e * 2, l);
      o.punto(bx + X - U, by + Y - V, bz + Z - W, nx, ny, nz, 0, l);
      o.tri(k, k + 1, k + 2);
      o.tri(k, k + 2, k + 3);
    }
    return o;
  }
  const entre = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  const entre2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

  // Terrenos que en la realidad son llanos y que el modelo de elevación deja con lomas. p: polígono; y(x, z): altura; borde: metros de empalme;
  // libra: segmento (la pista) junto al que no se toca nada.
  const PLANOS = [];
  const suave = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const lejos = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], f = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(x - a[0] - dx * f, z - a[1] - dz * f); };
  const adentro = (q, x, z) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const a = q[i], b = q[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const alBorde = (q, x, z) => { let d = 1e9; for (let i = 0; i < q.length; i++) d = Math.min(d, lejos(x, z, q[i], q[(i + 1) % q.length])); return d; };

  // Piso que sigue el relieve: el polígono del mundo se corta por los triángulos del terreno, así ningún pedazo de suelo lo atraviesa.
  // El marco de la obra debe ser el del mundo (o.lugar(0, 0, 0)). uv(x, z): coordenadas de la textura.
  function pisoEn(o, ciudad, poli, alza, uv = (x, z) => [x, z]) {
    const { nx, nz, hx, hz } = ciudad.m, H = ciudad.H, px = 2 * hx / (nx - 1), pz = 2 * hz / (nz - 1);
    const xs = poli.map(p => p[0]), zs = poli.map(p => p[1]);
    const corta = (q, a, b) => { // deja lo que queda del lado interior de la recta a-b
      const r = [], lado = p => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
      for (let i = 0; i < q.length; i++) {
        const c = q[i], d = q[(i + 1) % q.length], u = lado(c), v = lado(d);
        if (u >= 0) r.push(c);
        if (u > 0 && v < 0 || u < 0 && v > 0) { const t = u / (u - v); r.push([c[0] + (d[0] - c[0]) * t, c[1] + (d[1] - c[1]) * t]); }
      }
      return r;
    };
    if (signo(poli) < 0) poli = poli.slice().reverse();
    for (let j = Math.floor((Math.min(...zs) + hz) / pz); j <= Math.floor((Math.max(...zs) + hz) / pz); j++) {
      const z0 = -hz + j * pz, z1 = z0 + pz, banda = corta(corta(poli, [0, z0], [1, z0]), [1, z1], [0, z1]);
      if (banda.length < 3) continue;
      for (let i = Math.floor((Math.min(...xs) + hx) / px); i <= Math.floor((Math.max(...xs) + hx) / px); i++) {
        const x0 = -hx + i * px, x1 = x0 + px, celda = corta(corta(banda, [x1, 0], [x1, 1]), [x0, 1], [x0, 0]);
        if (celda.length < 3) continue;
        const a = H[j * nx + i], b = H[j * nx + i + 1], c = H[(j + 1) * nx + i], d = H[(j + 1) * nx + i + 1];
        for (const alto of [false, true]) {
          const q = alto ? corta(celda, [x0, z1], [x1, z0]) : corta(celda, [x1, z0], [x0, z1]);
          if (q.length < 3) continue;
          const y = p => { const u = (p[0] - x0) / px, v = (p[1] - z0) / pz; return alto ? d + (c - d) * (1 - u) + (b - d) * (1 - v) : a + (b - a) * u + (c - a) * v; };
          const gx = (alto ? d - c : b - a) / px, gz = (alto ? d - b : c - a) / pz, l = Math.hypot(gx, 1, gz), k = o.n;
          for (const p of q) { const t = uv(p[0], p[1]); o.punto(p[0], y(p) + alza, p[1], -gx / l, 1 / l, -gz / l, t[0], t[1]); }
          for (const t of THREE.ShapeUtils.triangulateShape(q.map(p => new THREE.Vector2(p[0], p[1])), [])) o.tri(k + t[0], k + t[1], k + t[2]);
        }
      }
    }
    return o;
  }

  Ciudad.grandes = { rejas: {}, lejanos: [] }; // rejas: mallas y barandas caladas de cada lugar, que llevan material propio
  const FANTASMAS = []; // puntos dentro de huellas que no son edificios: no se dibujan ni estorban el paso
  Ciudad.siembraHitos = Ciudad.siembraHitos || []; // árboles de estos lugares: [x, z, especie, escala]; los planta vegetacion.js

  Obra.prototype.alMundo = function (p) { const [x, z] = this.mundo(p[0], p[2]); return [x, this.marco.y + p[1], z]; };

  // Fachadas planas que miran a +z del marco. liso: paño; hueco: vano con jambas y fondo retrocedido d metros (los pisos del vidrio se ajustan al alto)
  const liso = (o, t, x0, x1, y0, y1, z = 0) => { o.t = t; o.cara([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], 0, [0, 0, 1]); return o; };
  const hueco = (o, x0, x1, y0, y1, d, fondo, marco, z = 0) => {
    const h = y1 - y0, e = 3 * Math.max(1, Math.round(h / 4)), l = x1 - x0;
    o.t = fondo;
    o.cara([[x0, y0, z - d], [x1, y0, z - d], [x1, y1, z - d], [x0, y1, z - d]], [[x0, 0], [x0 + l, 0], [x0 + l, e], [x0, e]], [0, 0, 1]);
    o.t = marco;
    o.cara([[x0, y0, z], [x0, y0, z - d], [x0, y1, z - d], [x0, y1, z]], 0, [1, 0, 0]);
    o.cara([[x1, y0, z], [x1, y0, z - d], [x1, y1, z - d], [x1, y1, z]], 0, [-1, 0, 0]);
    o.cara([[x0, y0, z], [x1, y0, z], [x1, y0, z - d], [x0, y0, z - d]], 0, [0, 1, 0]);
    o.cara([[x0, y1, z], [x1, y1, z], [x1, y1, z - d], [x0, y1, z - d]], 0, [0, -1, 0]);
    return o;
  };
  // Baranda tubular entre dos puntos [x, y, z]
  const baranda = (o, a, b, h = 1.05, filas = 3, paso = 1.8, g = .05) => {
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(l / paso));
    for (let i = 0; i <= n; i++) { const p = entre(a, b, i / n); barra(o, p[0], p[1], p[2], p[0], p[1] + h, p[2], g); }
    for (let k = 1; k <= filas; k++) barra(o, a[0], a[1] + h * k / filas, a[2], b[0], b[1] + h * k / filas, b[2], k === filas ? g * 1.3 : g * .7);
    return o;
  };
  // Escalera recta de a hasta b [x, y, z] con peldaños, costados y pasamanos; ancho en metros
  const escalera = (o, a, b, ancho, piso, metal, contra = .17) => {
    if (a[1] > b[1]) [a, b] = [b, a];
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round((b[1] - a[1]) / contra)), h = (b[1] - a[1]) / n, w = ancho / 2;
    o.con(a[0], a[1], a[2], Math.atan2(b[2] - a[2], b[0] - a[0]) / GRADO, () => {
      o.t = piso;
      const p = l / n;
      for (let i = 0; i < n; i++) {
        o.cara([[i * p, i * h, -w], [i * p, i * h, w], [i * p, (i + 1) * h, w], [i * p, (i + 1) * h, -w]], 0, [-1, 0, 0]);
        o.cara([[i * p, (i + 1) * h, -w], [i * p, (i + 1) * h, w], [i * p + p, (i + 1) * h, w], [i * p + p, (i + 1) * h, -w]], 0, [0, 1, 0]);
      }
      for (const s of [-w, w]) o.cara([[0, -.6, s], [l, -.6, s], [l, n * h, s], [0, h, s]], 0, [0, 0, s]);
      if (metal) { o.t = metal; for (const s of ancho > 7 ? [-w + .1, 0, w - .1] : [-w + .1, w - .1]) baranda(o, [.1, h, s], [l, n * h, s], .95, 2, 1.6); }
    });
    return o;
  };
  // Revoluciona un perfil [[radio, altura], ...] entre dos ángulos (grados, 0 al oriente y en sentido horario) compartiendo vértices
  const gira = (o, cx, cz, perfil, a0, a1, lados, y = 0) => {
    let v = 0;
    for (let j = 1; j < perfil.length; j++) {
      const p = perfil[j - 1], q = perfil[j], dr = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dr, dy);
      if (l < 1e-4) continue;
      let nr = -dy / l, ny = dr / l, ant = -1;
      if (ny < -.02) { nr = -nr; ny = -ny; }
      for (let i = 0; i <= lados; i++) {
        const a = (a0 + (a1 - a0) * i / lados) * GRADO, c = Math.cos(a), s = Math.sin(a), u = (a - a0 * GRADO) * Math.max(p[0], q[0]);
        const k = o.punto(cx + c * p[0], y + p[1], cz + s * p[0], c * nr, ny, s * nr, u, v);
        o.punto(cx + c * q[0], y + q[1], cz + s * q[0], c * nr, ny, s * nr, u, v + l);
        if (ant >= 0) { o.tri(ant, k, k + 1); o.tri(ant, k + 1, ant + 1); }
        ant = k;
      }
      v += l;
    }
    return o;
  };

  // Cerca perimetral: murete de ladrillo, postes, malla y alambre en rollo. La malla calada va en «rejas», con material propio.
  function vallado(o, rejas, suelo, pts, h, op = {}) {
    const muro = estilo(op.muro ?? 0x9a5f45, op.muro ? TIPO.losas : TIPO.ladrillo, .92), poste = estilo(0xb4b9b9, 0, .5, .5), murete = op.murete ?? .5;
    let u = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 5)), nx = -(b[1] - a[1]) / l * .11, nz = (b[0] - a[0]) / l * .11;
      for (let k = 0; k < n; k++) {
        const p = entre2(a, b, k / n), q = entre2(a, b, (k + 1) / n), yp = suelo(...p), yq = suelo(...q), d = l / n;
        if (murete) {
          o.t = muro;
          for (const s of [-1, 1]) o.cara([[p[0] + nx * s, yp - .4, p[1] + nz * s], [q[0] + nx * s, yq - .4, q[1] + nz * s], [q[0] + nx * s, yq + murete, q[1] + nz * s], [p[0] + nx * s, yp + murete, p[1] + nz * s]], [[u, 0], [u + d, 0], [u + d, murete + .4], [u, murete + .4]]);
          o.cara([[p[0] + nx, yp + murete, p[1] + nz], [q[0] + nx, yq + murete, q[1] + nz], [q[0] - nx, yq + murete, q[1] - nz], [p[0] - nx, yp + murete, p[1] - nz]], 0, [0, 1, 0]);
        }
        o.t = poste;
        barra(o, p[0], yp, p[1], p[0], yp + h, p[1], .07);
        if (op.corona !== 0) barra(o, p[0], yp + h, p[1], p[0] + nx * 3, yp + h + .42, p[1] + nz * 3, .05);
        rejas.pintar(0x9ba1a1, 0, .55, .5);
        rejas.cara([[p[0], yp + murete, p[1]], [q[0], yq + murete, q[1]], [q[0], yq + h, q[1]], [p[0], yp + h, p[1]]], [[u, 0], [u + d, 0], [u + d, h - murete], [u, h - murete]]);
        if (op.corona !== 0) { rejas.pintar(0x9ba1a1, 2, .5, .6); rejas.cara([[p[0] + nx * 1.4, yp + h - .05, p[1] + nz * 1.4], [q[0] + nx * 1.4, yq + h - .05, q[1] + nz * 1.4], [q[0] + nx * 1.4, yq + h + .5, q[1] + nz * 1.4], [p[0] + nx * 1.4, yp + h + .5, p[1] + nz * 1.4]], [[u, 0], [u + d, 0], [u + d, .55], [u, .55]]); }
        u += d;
      }
      const f = pts[i], y = suelo(...f);
      if (i === pts.length - 1) { o.t = poste; barra(o, f[0], y, f[1], f[0], y + h, f[1], .07); }
    }
  }

  // ---------------------------------------------------------------- Viaducto César Gaviria Trujillo
  // x: metros desde el extremo de Pereira; z: metros a la derecha del eje. Las alturas del tablero se miden desde la calzada.
  Ciudad.grandes.viaducto = function (o, suelo, alto) {
    const [ux, uz] = EJE.u, rumbo = Math.atan2(ux, -uz) / GRADO, usa = usar(o);
    const g = (s, l = 0) => suelo(EJE.a[0] + ux * s - uz * l, EJE.a[1] + uz * s + ux * l);
    o.lugar(EJE.a[0], 0, EJE.a[1], rumbo);
    const conc = estilo(0xb4b0a5, TIPO.losas, .86, 0, .30), losa = estilo(0xa39f95, TIPO.concreto, .9, 0, .17), rojo = estilo(0xa2322b, 0, .58, .12, .09), pasamano = estilo(0xa8302a, 0, .5, .15, .24);
    const gris = estilo(0xaeb2b2, 0, .48, .45, .15), grisO = estilo(0x9da2a3, 0, .5, .45, .11), amar = estilo(0xd9a81a, 0, .5, .12, .22), blanco = estilo(0xe6e6e1, 0, .45, .05, .22), oscuro = estilo(0x3e4142, 0, .6, .4);
    const { ini, fin } = EJE, xs = reparte(ini, fin, 20), tira = (t, p, cerrado, v0) => corre(usa(t), p, xs, alto, cerrado, v0);

    // --- tablero: losa, vigas de borde metálicas, viguetas y largueros
    tira(losa, [[-13.05, -.71], [13.05, -.71]]);
    // baranda del paso peatonal que llega desde Pereira, hasta donde empieza la malla
    usa(oscuro); for (const z of [9.12, 10.94]) baranda(o, [-34.5, alto(0) + .24, z], [ini, alto(0) - .06, z + .06], 1.1, 6, 1.6);
    baranda(o, [ini - .04, alto(ini) + .10, 11.0], [ini - .04, alto(ini) + .10, 12.9], 1.1, 6, 1.6); // cierra lo que sobra del andén: por ahí se caía a la viga
    for (const [x, d] of [[ini - .02, -1], [fin + .02, 1]]) { // viga de cierre en cada extremo
      const y = alto(x);
      usa(conc).cara([[x, y - 2.62, -13.5], [x, y - 2.62, 13.5], [x, y - .28, 13.5], [x, y - .28, -13.5]], 0, [d, 0, 0]);
      for (const s of [-1, 1]) o.cara([[x, y - .3, s * 9.6], [x, y - .3, s * 13.08], [x, y + .22, s * 13.08], [x, y + .10, s * 12.7], [x, y + .10, s * 9.6]], 0, [d, 0, 0]);
    }
    for (const s of [-1, 1]) {
      tira(losa, [[s * 8.5, .21], [s * 9.62, .21], [s * 9.62, .10], [s * 12.72, .10], [s * 12.72, .24], [s * 13.06, .24], [s * 13.06, -.30]]); // sobreancho y andén
      tira(rojo, [[s * 13.06, -.30], [s * 13.42, -.30], [s * 13.42, -.38], [s * 13.12, -.38], [s * 13.12, -2.46], [s * 13.46, -2.46], [s * 13.46, -2.56], [s * 12.72, -2.56], [s * 12.72, -2.46], [s * 13.04, -2.46], [s * 13.04, -.71]]);
      for (const z of [3.4, 7.6]) tira(rojo, [[s * z, -.71], [s * z, -1.42], [s * z - .16, -1.42], [s * z + .16, -1.42]]);
      // defensa metálica amarilla de doble onda y pasamanos rojo
      tira(amar, [[8.62, .80], [8.53, .77], [8.53, .68], [8.61, .62], [8.53, .56], [8.53, .47], [8.62, .44]].map(p => [s * p[0], p[1]]));
      tira(pasamano, [[8.90, 1.13], [8.90, 1.21], [8.98, 1.21], [8.98, 1.13]].map(p => [s * p[0], p[1]]), true);
      tira(pasamano, [[8.92, .92], [8.92, .97], [8.96, .97], [8.96, .92]].map(p => [s * p[0], p[1]]), true);
      // malla metálica: tablillas horizontales, travesaños y visera de lamas sobre el andén
      const zm = h => s * (12.92 - h * .24);
      for (let k = 0; k < 9; k++) { const h = .42 + k * .245; tira(k % 2 ? gris : grisO, [[zm(h), h], [zm(h) - s * .035, h + .105]]); }
      for (const h of [.30, 2.58]) tira(gris, [[zm(h), h], [zm(h), h + .09], [zm(h) - s * .09, h + .09], [zm(h) - s * .09, h]], true);
      for (let k = 0; k < 8; k++) { const t = (k + .5) / 8, z = 12.28 - t * 1.62, h = 2.66 + t * .52; tira(k % 2 ? gris : grisO, [[s * (z + .085), h - .035], [s * (z - .085), h + .055]]); }
      tira(gris, [[s * 10.62, 3.17], [s * 10.62, 3.26], [s * 10.54, 3.26], [s * 10.54, 3.17]], true);
      o.pintar(0x8d9294, 0, .5, .5);
      for (const h of [.55, 1.0]) tira(o.t, [[s * 12.5, h], [s * 12.5, h + .05], [s * 12.45, h + .05], [s * 12.45, h]], true);
      const nP = 400;
      for (let i = 0; i <= nP; i++) {
        const x = ini + (fin - ini) * i / nP, y = alto(x), lado = i % 2 ? .17 : -.17;
        usa(gris);
        barra(o, x - lado, y + .22, s * 12.95, x + lado, y + 2.62, s * 12.35, .055, .13);
        barra(o, x + lado, y + 2.60, s * 12.36, x + lado * .4, y + 3.20, s * 10.58, .055, .09);
      }
      const nR = 200;
      usa(pasamano);
      for (let i = 0; i <= nR; i++) { const x = ini + (fin - ini) * i / nR, y = alto(x); barra(o, x, y + .18, s * 8.76, x, y + .74, s * 8.76, .10, .12); barra(o, x, y + .72, s * 8.76, x, y + 1.16, s * 8.94, .09, .06); }
      for (let x = ini + 2.75; x < fin; x += 2.75) { // atiesadores del alma, por dentro y por fuera
        const y = alto(x);
        usa(rojo).cara([[x, y - 2.46, s * 13.12], [x, y - 2.46, s * 13.38], [x, y - .38, s * 13.38], [x, y - .38, s * 13.12]], 0, [1, 0, 0]);
      }
      usa(oscuro).tubo([ini, alto(ini) - 1.15, s * 11.4], [fin, alto(fin) - 1.15, s * 11.4], .16, .16, 8); // tubería colgada
    }
    usa(rojo);
    for (let i = 0; i <= 80; i++) { // viguetas transversales
      const x = ini + (fin - ini) * i / 80, y = alto(x);
      o.cara([[x, y - 1.95, -13.05], [x, y - 1.95, 13.05], [x, y - .71, 13.05], [x, y - .71, -13.05]], 0, [1, 0, 0]);
      o.cara([[x - .18, y - 1.95, -13.05], [x + .18, y - 1.95, -13.05], [x + .18, y - 1.95, 13.05], [x - .18, y - 1.95, 13.05]], 0, [0, -1, 0]);
      if (i < 80 && i % 2) for (const s of [-1, 1]) barra(o, x, y - 2.05, s * 12.9, x + 5.5, alto(x + 5.5) - 2.05, s * 4, .12, .12); // arriostramiento
    }
    // separador de concreto con su perfil inclinado y la doble línea amarilla a cada lado
    tira(losa, [[-.32, 0], [-.32, .09], [-.19, .34], [-.10, .86], [.10, .86], [.19, .34], [.32, .09], [.32, 0]]);
    for (const x of [ini, fin]) o.cara([[x, alto(x), -.32], [x, alto(x), .32], [x, alto(x) + .86, .10], [x, alto(x) + .86, -.10]], 0, [x === ini ? -1 : 1, 0, 0]);
    for (const s of [-1, 1]) for (const z of [.62, .86]) tira(estilo(0xc99a1c, 0, .8), [[s * z, .055], [s * (z + .11), .055]]);
    // juntas de dilatación, sumideros y bandas de los empalmes
    for (const x of [ini + .4, EJE.pilonos[0], (EJE.pilonos[0] + EJE.pilonos[1]) / 2, EJE.pilonos[1], fin - .4]) for (const s of [-1, 1]) {
      const y = alto(x) + .045, tramo = (t, a, b, h) => usa(t).cara([[x + a, y + h, s * .34], [x + b, y + h, s * .34], [x + b, y + h, s * 8.1], [x + a, y + h, s * 8.1]], 0, [0, 1, 0]);
      tramo(estilo(0x26282a, 0, .9), -.30, .30, 0);
      tramo(estilo(0x8f9496, 0, .4, .6), -.24, -.07, .012);
      tramo(o.t, .07, .24, .012);
    }
    for (let x = 6; x < fin; x += 11) for (const s of [-1, 1]) usa(estilo(0x2b2d2e, TIPO.corrugado, .7, .4)).cara([[x, alto(x) + .05, s * 7.72], [x + .8, alto(x) + .05, s * 7.72], [x + .8, alto(x) + .05, s * 8.06], [x, alto(x) + .05, s * 8.06]], 0, [0, 1, 0]);

    // --- pilonos: diamante de piernas esbeltas que se quiebran bajo el tablero y se cierran en dos pies cercanos
    const TOPE = 56, Z = y => 15.55 - y * .2705, CERCA = 1.05; // Z: separación del eje de cada pierna; y desde la calzada
    for (const sp of EJE.pilonos) {
      const yt = alto(sp), pie = Math.min(g(sp - 3), g(sp + 3), g(sp, 5), g(sp, -5)) - yt - 1.5, codo = -2.2;
      o.con(sp, yt, 0, 0, () => {
        const sec = (y, z, a, b, c = .42) => [[-a, y, z - b + c], [-a + c, y, z - b], [a - c, y, z - b], [a, y, z - b + c], [a, y, z + b - c], [a - c, y, z + b], [-a + c, y, z + b], [-a, y, z + b - c]];
        usa(conc);
        for (const l of [-1, 1]) {
          o.trama([[pie, 4.7, 2.75, 1.75], [pie + 5, 5.0, 2.62, 1.62], [codo - 1.6, 14.75, 2.35, 1.42], [codo + .2, 15.72, 2.32, 1.40], [codo + 1.8, Z(codo + 1.8), 2.25, 1.32], [TOPE - 6.5, Z(TOPE - 6.5), 1.95, 1.08]].map(([y, z, a, b]) => sec(y, l * z, a, b)));
          for (const [y, h] of [[-26, .05], [-17, .05], [-8, .05], [9, .05], [18, .05], [27, .05], [36, .05]]) if (y > pie + 6) { // juntas de vaciado marcadas
            const z = y < codo ? 5 + (y - pie - 5) / (codo - 1.6 - pie - 5) * 9.75 : Z(y);
            usa(estilo(0x8d897f, 0, .9)).trama([sec(y, l * z, 2.0 + (y < 0 ? .55 : .27 - y * .006), 1.12 + (y < 0 ? .42 : .2 - y * .004)), sec(y + h, l * z, 2.0 + (y < 0 ? .55 : .27 - y * .006), 1.12 + (y < 0 ? .42 : .2 - y * .004))]);
            usa(conc);
          }
        }
        // corona maciza y viga que une las piernas bajo el tablero
        o.trama([[TOPE - 7, 0, 1.99, Z(TOPE - 7) + 1.1], [TOPE - .5, 0, 1.92, 2.62], [TOPE, 0, 1.7, 2.4]].map(([y, z, a, b]) => sec(y, z, a, b)), true);
        o.trama([-15.2, -9, 9, 15.2].map(z => { const h = Math.abs(z) > 10 ? 5.6 : 4.9; return [[-1.45, -2.62, z], [1.45, -2.62, z], [1.45, -h, z], [-1.45, -h, z]]; }));
        // muro que ata los pies y zapata
        o.trama([[pie, 3.4], [pie + 7.5, 4.6]].map(([y, z]) => [[-1, y, -z], [1, y, -z], [1, y, z], [-1, y, z]]), true);
        usa(losa).caja(0, pie - 3, 0, 9.4, 3.3, 15.5).caja(0, pie - 3, 0, 7.6, 4.1, 13.6);
        // emblema romboidal en las dos caras de la corona
        for (const e of [-1, 1]) for (const [r, d, k] of [[1.75, .05, 0xd2501e], [1.22, .08, 0xe6dfcb], [.98, .11, 0xd2501e]]) {
          o.pintar(k, 0, .6, 0, .5);
          const x = e * (1.95 + d), y = TOPE - 3.1;
          o.cara([[x, y - r * 1.2, 0], [x, y, r], [x, y + r * 1.2, 0], [x, y, -r]], 0, [e, 0, 0]);
        }
        // remate: baranda, pararrayos y baliza
        usa(oscuro);
        for (const x of [-1.6, 1.6]) barra(o, x, TOPE + .95, -2.3, x, TOPE + .95, 2.3, .05);
        for (const z of [-2.3, 2.3]) { barra(o, -1.6, TOPE + .95, z, 1.6, TOPE + .95, z, .05); for (const x of [-1.6, 1.6]) barra(o, x, TOPE - .1, z, x, TOPE + .95, z, .05); }
        o.tubo([0, TOPE, .9], [0, TOPE + 3.4, .9], .05, .02, 5);
        o.pintar(0xd6281e, TIPO.luz, .5, 0, .9).caja(0, TOPE + .05, -1, .45, .5, .45);
        // reflectores que bañan las piernas de noche
        for (const l of [-1, 1]) for (const e of [-1, 1]) { usa(oscuro).caja(e * 3.6, .1, l * 13.9, .5, .5, .4); o.pintar(0xfff2d8, TIPO.luz, .4, 0, .5).caja(e * 3.6, .6, l * 13.9, .4, .04, .32); }
      });

      // --- tirantes: nueve por pierna y por lado, con funda blanca, tubos guía, amortiguadores y cable de atado
      for (const q of [-1, 1]) for (const l of [-1, 1]) {
        let atado = null;
        for (let i = 1; i <= 9; i++) {
          const y = 25.2 + i * 2.66, d = sp + q * (6 + i * 10.95), yb = alto(clamp(d, ini, fin));
          const A = [sp + q * 1.75, yt + y, l * (Z(y) + .55)], B = [d, yb - .55, l * 13.55], L = Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]), en = m => entre(B, A, m / L);
          usa(blanco).tubo(en(1.2), en(L - .6), .115, .115, 6);
          Ciudad.grandes.lejanos.push(o.alMundo(A), o.alMundo(B)); // de lejos el tubo mide menos de un píxel: lo sostiene una línea
          o.tubo(en(.2), en(3.1), .185, .175, 8);
          o.tubo(en(L - 2.3), en(L + .3), .175, .20, 8);
          usa(oscuro).tubo(en(3.05), en(3.42), .27, .27, 8, true).tubo(en(L - 2.62), en(L - 2.25), .235, .235, 8, true);
          // ménsula de anclaje en la viga de borde
          usa(rojo).trama([[d - .55, d + .55, -.42], [d - .55, d + .55, -1.9], [d - .2, d + .2, -2.75]].map(([a, b, h], k) => [[a, yb + h, l * 13.1], [b, yb + h, l * 13.1], [b, yb + h, l * (k > 1 ? 13.3 : 13.82)], [a, yb + h, l * (k > 1 ? 13.3 : 13.82)]]), true);
          // abrazadera y cable que ata el abanico
          const t = en(L * (.22 + .035 * i)), dir = entre(B, A, 1 / L).map((v, k) => v - B[k]);
          usa(oscuro).tubo(t.map((v, k) => v - dir[k] * .14), t.map((v, k) => v + dir[k] * .14), .19, .19, 6, true);
          if (atado) o.tubo(atado, t, .022, .022, 3);
          atado = t;
        }
      }
    }
  };

  // ---------------------------------------------------------------- Aeropuerto Matecaña
  // Marco propio: origen en el centro de la fachada de plataforma, x hacia el oriente (72,5°), z hacia la pista, y = 0 en la vía alta de salidas.
  const AERO = { x: -3097.25, z: -21.35, rumbo: 72.5, alto: -47.55, piso: -9.65 }; // piso: la plataforma respecto a la vía alta
  const ARCO = [[-3199.8, -35], [-3195.3, -36.9], [-3190.5, -39.2], [-3186.4, -41.6], [-3179.7, -46], [-3176.1, -48.5], [-3169.3, -53.5], [-3160.9, -59.9], [-3149.5, -66.2], [-3143.9, -69], [-3137.7, -71.9], [-3127.9, -76.1], [-3117, -80], [-3103.9, -83.7], [-3090.6, -86.6], [-3080, -88.1], [-3069.4, -89.1], [-3058.6, -89.8], [-3050.1, -90], [-3041.7, -90], [-3021.9, -91.3]];
  const PLATAFORMA = [[-3220.6, 27.9], [-3004.8, -42.8], [-2836, -98.2], [-2796.6, -82.9], [-2779, -24.6], [-3183.3, 104.8], [-3182.3, 107.5], [-3180.2, 114], [-3179.7, 118.1], [-3181, 125.5], [-3184.3, 133], [-3198.8, 148.2], [-3207.4, 151.2], [-3358.5, 200.1], [-3371.4, 183.9], [-3352.5, 169.2], [-3350.4, 171.5], [-3328.2, 151.4], [-3321.4, 145.3], [-3307.2, 131.4], [-3296.5, 141.8], [-3294, 144.1], [-3226, 121.7], [-3227, 118], [-3228.4, 113.2], [-3235.8, 87.3], [-3238.4, 78.9], [-3235, 69.8], [-3241.6, 58.1], [-3217.6, 37]];
  const PUESTOS = [ // eje de parqueo de cada puesto (OpenStreetMap): de la calle de rodaje a la terminal
    [8, [-2998.4, 48.4], [-3020.7, -18.3]], [9, [-3037.1, 60.8], [-3058.8, -6.4]], [10, [-3075.9, 73.3], [-3097.7, 5.7]], [11, [-3114, 85.6], [-3135.8, 17.6]], [12, [-3150.1, 108.2], [-3173.9, 29.4]]];
  const PISTA = [[-2305.2, -59.7], [-4304.6, 586.2]];
  PLANOS.push({ // la plataforma es un solo plano con leve caída hacia la pista
    p: PLATAFORMA, borde: 58, libra: PISTA,
    y: (x, z) => { const l = (x - AERO.x) * .3007 + (z - AERO.z) * .9537; return AERO.alto + AERO.piso - .1 - .012 * l; }
  }, { // vía baja de llegadas
    p: [[-3178, -57], [-3156, -73], [-3120, -86], [-3080, -98], [-3066, -100], [-3063, -92], [-3090, -84], [-3125, -74], [-3160, -57], [-3176, -46]], borde: 26,
    y: (x, z) => AERO.alto - 6.6 + .014 * (x + 3178)
  });
  // la vía alta de salidas corre a nivel frente al vestíbulo: [x, z, altura] de los cabos de sus tramos en OpenStreetMap
  Ciudad.nivelesPuente = [[-3184.1, -64.2, AERO.alto - .35], [-3173.5, -68.2, AERO.alto - .35], [-3058.7, -102.5, AERO.alto - .35]];

  Ciudad.grandes.aeropuerto = function (o, suelo) {
    const usa = usar(o), PF = AERO.piso;
    const marco = () => o.lugar(AERO.x, AERO.alto, AERO.z, AERO.rumbo);
    marco();
    const vidrio = estilo(0x4f7a6e, TIPO.cortina, .1, .55, .5, .95), vidrioB = estilo(0x3c5b55, TIPO.cortina, .12, .5, .5, .6), blanco = estilo(0xe6e8e6, 0, .5, .15, .06), panel = estilo(0xd5d8d6, TIPO.panel, .6, .15, .04);
    const conc = estilo(0xb3b0a7, TIPO.losas, .88, 0, .12), osc = estilo(0x3b4144, 0, .6, .4), verde = estilo(0x2b9a68, 0, .5, .05, .5), teal = estilo(0x1f8478, 0, .5, .05, .5), amar = estilo(0xd9a81a, 0, .55, .1, .1), rojo = estilo(0xb03028, 0, .6);
    const arco = aLocal(o, ARCO), S = [0];
    for (let i = 1; i < arco.length; i++) S.push(S[i - 1] + Math.hypot(arco[i][0] - arco[i - 1][0], arco[i][1] - arco[i - 1][1]));
    const largo = S[S.length - 1];
    // punto del borde curvo a la fracción t, desplazado d metros hacia adentro del edificio
    const enArco = (t, d = 0) => {
      const p = s => { let i = 1; while (i < S.length - 1 && S[i] < s) i++; const f = (s - S[i - 1]) / (S[i] - S[i - 1]); return [arco[i - 1][0] + (arco[i][0] - arco[i - 1][0]) * f, arco[i - 1][1] + (arco[i][1] - arco[i - 1][1]) * f]; };
      const a = p(clamp(t * largo - 7, 0, largo)), b = p(clamp(t * largo + 7, 0, largo)), c = p(clamp(t, 0, 1) * largo), l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [c[0] - (b[1] - a[1]) / l * d, c[1] + (b[0] - a[0]) / l * d];
    };
    const N = 42, V = 9.2, ENT = 5.6; // N: módulos de la fachada curva; V: alto del vidrio; ENT: retroceso del vidrio bajo el alero
    const vid = i => enArco(i / N, ENT), quad = (a, b, y0, y1, uv, sal = 0) => o.cara([[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1] - sal], [a[0], y1, a[1] - sal]], uv, [0, 0, -1]);

    // --- fachada curva sobre la vía de salidas: tres hileras de vidrio verdoso inclinado, con montantes blancos
    let u = 0;
    const suela = -13;
    for (let i = 0; i < N; i++) {
      const a = vid(i), b = vid(i + 1), l = Math.hypot(b[0] - a[0], b[1] - a[1]), puerta = i % 10 === 5;
      usa(vidrio);
      quad(a, b, puerta ? 3.1 : .1, V, [[u, puerta ? 3.1 : .1], [u + l, puerta ? 3.1 : .1], [u + l, V], [u, V]], .55);
      if (puerta) { // acceso: puertas retrocedidas, dintel con aviso en dos tonos de verde
        const nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l, en = (p, d) => [p[0] - nx * d, p[1] - nz * d];
        usa(estilo(0x20383a, TIPO.cortina, .1, .5, .9, .95)).cara([[en(a, 1.6)[0], .1, en(a, 1.6)[1]], [en(b, 1.6)[0], .1, en(b, 1.6)[1]], [en(b, 1.6)[0], 3.1, en(b, 1.6)[1]], [en(a, 1.6)[0], 3.1, en(a, 1.6)[1]]], [[0, 0], [l, 0], [l, 3], [0, 3]]);
        usa(blanco);
        for (const p of [a, b]) o.cara([[p[0], .1, p[1]], [en(p, 1.6)[0], .1, en(p, 1.6)[1]], [en(p, 1.6)[0], 3.1, en(p, 1.6)[1]], [p[0], 3.1, p[1]]], 0);
        o.cara([[a[0], 3.1, a[1]], [b[0], 3.1, b[1]], [en(b, 1.6)[0], 3.1, en(b, 1.6)[1]], [en(a, 1.6)[0], 3.1, en(a, 1.6)[1]]], 0, [0, -1, 0]);
        const m = entre([a[0], 0, a[1]], [b[0], 0, b[1]], .52), q = [m[0], m[2]];
        usa(teal); quad(en(a, -.42), en(q, -.42), 3.05, 4.35);
        usa(verde); quad(en(q, -.42), en(b, -.42), 3.05, 4.35);
        usa(estilo(0xf2f5f2, 0, .5, 0, .9)); quad(entre2(en(a, -.45), en(q, -.45), .18), entre2(en(a, -.45), en(q, -.45), .82), 3.62, 3.82); quad(entre2(en(q, -.45), en(b, -.45), .36), entre2(en(q, -.45), en(b, -.45), .62), 3.35, 4.05);
      }
      usa(blanco);
      barra(o, a[0], .1, a[1] - .06, a[0], V, a[1] - .61, .10, .16);
      for (const h of [.1, 3.1, 6.15, V - .06]) barra(o, a[0], h, a[1] - .07 - h * .06, b[0], h, b[1] - .07 - h * .06, .14, .09);
      // andén alto y piso bajo de llegadas
      const p = enArco(i / N, -.4), q = enArco((i + 1) / N, -.4);
      usa(estilo(0xa8a59c, TIPO.placa, .85, 0, .2)).cara([[a[0], .1, a[1]], [b[0], .1, b[1]], [q[0], .1, q[1]], [p[0], .1, p[1]]], 0, [0, 1, 0]);
      usa(conc); quad(p, q, -.95, .1);
      o.cara([[a[0], -.95, a[1]], [b[0], -.95, b[1]], [q[0], -.95, q[1]], [p[0], -.95, p[1]]], 0, [0, -1, 0]);
      usa(vidrioB); quad(a, b, suela, -.95, [[u, 1], [u + l, 1], [u + l, 13], [u, 13]]);
      if (i % 3 === 0) { const c = enArco(i / N, .5), w = o.mundo(...c), g = suelo(...w) - AERO.alto; if (g < -2) usa(conc).tubo([c[0], g - 1, c[1]], [c[0], -.95, c[1]], .42, .42, 10); }
      if (i % 5 === 2) usa(estilo(0xfff3da, TIPO.luz, .4, 0, .5)).caja((a[0] + b[0]) / 2, V + .35, (a[1] + b[1]) / 2 - 1.8, .5, .05, .5, false);
      u += l;
    }

    // --- costados y fachada de plataforma: base cerrada, corredor de llegada y sala con vidrio
    const X = 93.7, za = vid(0)[1], zb = vid(N)[1];
    for (const [x, z1, e] of [[-X, za, -1], [X, zb, 1]]) {
      const cara = (y0, y1, z0 = 0, zz = z1) => o.cara([[x, y0, z0], [x, y0, zz], [x, y1, zz], [x, y1, z0]], 0, [e, 0, 0]);
      usa(panel); cara(suela, -.95);
      usa(vidrio); cara(-.95, V + 1.2);
      usa(blanco);
      for (let k = 0; k <= 8; k++) barra(o, x + e * .08, -.95, z1 * k / 8, x + e * .08, V + 1.2, z1 * k / 8, .1, .16);
      for (const h of [-.9, 3.1, 6.15]) barra(o, x + e * .08, h, 0, x + e * .08, h, z1, .14, .1);
    }
    usa(estilo(0x5a6264, TIPO.corrugado, .7, .2, .1)).cara([[-X, suela, 0], [X, suela, 0], [X, -5, 0], [-X, -5, 0]], 0, [0, 0, 1]);
    usa(vidrio).cara([[-X, -4.4, 0], [X, -4.4, 0], [X, V - .4, 0], [-X, V - .4, 0]], [[0, -1.4], [X * 2, -1.4], [X * 2, V + 2.6], [0, V + 2.6]], [0, 0, 1]);
    usa(blanco);
    for (const [h, a, b] of [[-5, .6, .5], [-.95, .55, .35], [4.4, .18, .16], [V - .5, .3, .3]]) o.caja(0, h, b / 2, X * 2 + .3, a, b, false);
    for (let i = 0; i <= 40; i++) barra(o, -X + i * X / 20, -4.4, .08, -X + i * X / 20, V - .4, .08, .1, .18);
    for (let i = 0; i <= 16; i++) { // columnas altas que cargan el alero
      const x = -X + 1.5 + i * (X * 2 - 3) / 16;
      if ([54.6, 14.2, -25.3, -64.7].some(m => Math.abs(m - x) < 4.6)) continue;
      usa(blanco).tubo([x, PF - .6, 3.4], [x, 9.3, 3.4], .34, .26, 12);
      usa(conc).caja(x, PF - .6, 3.4, 1.1, 1.7, 1.1);
    }
    for (let i = 0; i < 9; i++) { // portones de equipaje
      const x = -84 + i * 20.5;
      usa(estilo(i % 3 ? 0x8b9294 : 0x2f3638, TIPO.corrugado, .7, .25)).caja(x, PF, .05, 6.4, 3.9, .12);
      usa(amar).caja(x - 3.6, PF, .5, .22, 1.1, .22).caja(x + 3.6, PF, .5, .22, 1.1, .22);
    }

    // --- cubierta: lámina curva de alero profundo, más alta sobre la vía
    const borde = (u, v) => { const c = enArco(clamp(u, 0, 1), -.6), e = (u * 1.05 - .025) * 2 - 1, x0 = e * (X + 1), z0 = 7.2; return [x0 + (c[0] + (u < .02 ? -4 : u > .98 ? 4 : 0) - x0) * v, z0 + (c[1] - z0) * v]; };
    const caida = u => 1.5 * Math.pow(Math.abs(u * 2 - 1), 2.4);
    const techo = (u, v) => { const p = borde(u, v); return [p[0], 10.1 + 2.5 * v + 4.7 * Math.pow(Math.sin(Math.PI * v), .8) - caida(u), p[1]]; };
    const cielo = (u, v) => { const p = borde(u, v), w = Math.max(0, (v - .82) / .18); return [p[0], 9.35 + .75 * v + 1.3 * w * w - caida(u) * (v > .9 ? (v - .9) * 10 : v < .1 ? (.1 - v) * 10 : 0) + (v < .1 ? (.1 - v) * 3 : 0), p[1]]; };
    usa(estilo(0xc3c6c7, TIPO.lamina, .42, .45)).manto(techo, 46, 16, 190, 76);
    usa(estilo(0x9fa3a3, TIPO.lamina, .5, .35, .05)).manto(cielo, 46, 14, 190, 76);
    usa(estilo(0xd4d6d6, 0, .38, .4, .05));
    for (const v of [0, 1]) for (let i = 0; i < 46; i++) { const a = techo(i / 46, v), b = techo((i + 1) / 46, v), c = cielo((i + 1) / 46, v), d = cielo(i / 46, v); o.cara([d, c, b, a], 0); }
    for (const q of [0, 1]) for (let i = 0; i < 16; i++) { const a = techo(q, i / 16), b = techo(q, (i + 1) / 16), c = cielo(q, (i + 1) / 16), d = cielo(q, i / 16); o.cara([d, c, b, a], 0); }
    for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) { // paneles solares sobre rieles
      const f = (a, b) => { const p = techo(a, b); return [p[0], p[1] + .32, p[2]]; }, a = .1 + i * .09, v = .30 + j * .19;
      usa(estilo(0x1f2a3c, TIPO.cortina, .18, .5, 0, .5)).cara([f(a, v), f(a + .075, v), f(a + .075, v + .15), f(a, v + .15)], [[0, 0], [13, 0], [13, 9], [0, 9]], [0, 1, 0]);
    }
    equipos(o, 0, 0, 0, []);

    // --- muelles hacia la plataforma, con su paso inferior, y puentes de abordaje telescópicos
    const M = [54.6, 14.2, -25.3, -64.7];
    for (const x of M) {
      const a = 6.6, z1 = 25.3;
      usa(conc);
      for (const z of [8.5, 16.5, 24.3]) for (const s of [-1, 1]) o.tubo([x + s * 2.5, PF - .6, z], [x + s * 2.5, -4.9, z], .32, .32, 10);
      usa(panel).caja(x, -5.4, z1 / 2, a + .3, .7, z1, false).caja(x, -1.35, z1 / 2, a + .7, .55, z1 + .5, false);
      usa(vidrio).muros(rect(x - a / 2, x + a / 2, 0, z1), -4.7, -1.35, .8);
      usa(blanco);
      for (let z = .5; z <= z1; z += 3) for (const s of [-1, 1]) barra(o, x + s * (a / 2 + .05), -4.7, z, x + s * (a / 2 + .05), -1.35, z, .12, .1);
      usa(estilo(0x575d5f, TIPO.corrugado, .7, .2)).caja(x, PF - .6, 3, a - 1, 4.4, 5.6);
      usa(verde).caja(x, -1.0, z1 + .32, 2.4, 1.5, .08);
      usa(estilo(0xf2f5f2, 0, .5, 0, .9)).caja(x, -.7, z1 + .38, .5, .9, .06);
    }
    for (const [m, , b, ocupa] of [[54.6, 0, PUESTOS[1][2], 1], [14.2, 0, PUESTOS[2][2], 1], [-25.3, 0, PUESTOS[3][2], 0], [-64.7, 0, PUESTOS[4][2], 1]]) {
      // rotonda al final del muelle; el túnel llega a la puerta delantera izquierda del avión
      const [px] = aLocal(o, [b])[0], fin = ocupa ? [px - 2.7, 49.7] : [m - 9, 43], ini = [m - 3.9, 23], dx = fin[0] - ini[0], dz = fin[1] - ini[1], l = Math.hypot(dx, dz), d = [dx / l, dz / l], P = t => [ini[0] + d[0] * t, -4.55 - (ocupa ? 1.75 : 1.2) * t / l, ini[1] + d[1] * t];
      usa(panel).torno(ini[0], -4.8, ini[1], [[2.1, 0], [2.1, 3.0], [1.9, 3.25], [0, 3.35]], 16);
      usa(conc).tubo([ini[0], PF - .5, ini[1]], [ini[0], -4.8, ini[1]], .55, .55, 12);
      const tunel = (t0, t1, a, h, t) => { const A = P(t0), B = P(t1); usa(t).viga([A[0], A[1] + h / 2, A[2]], [B[0], B[1] + h / 2, B[2]], a, h); };
      tunel(1.5, l * .56, 2.3, 2.65, estilo(0xcfd3d2, TIPO.corrugado, .6, .25));
      tunel(l * .5, l - 2.4, 2.7, 2.95, estilo(0xdfe2e0, TIPO.corrugado, .6, .25));
      for (const s of [-1, 1]) for (const [t0, t1, a] of [[2.5, l * .5, 1.17], [l * .54, l - 3, 1.37]]) { const A = P(t0), B = P(t1), k = [-d[1] * s * a, d[0] * s * a]; usa(vidrioB).cara([[A[0] + k[0], A[1] + 1.25, A[2] + k[1]], [B[0] + k[0], B[1] + 1.25, B[2] + k[1]], [B[0] + k[0], B[1] + 2.05, B[2] + k[1]], [A[0] + k[0], A[1] + 2.05, A[2] + k[1]]], [[0, .2], [t1 - t0, .2], [t1 - t0, 1.0], [0, 1.0]]); }
      const c = P(l * .74), e = P(l - 1.4); // tren de ruedas y cabina con su fuelle
      usa(osc);
      for (const s of [-1, 1]) { o.tubo([c[0] - d[1] * s * 1.7, PF + .5, c[2] + d[0] * s * 1.7], [c[0] - d[1] * s * 1.7, c[1] + .4, c[2] + d[0] * s * 1.7], .2, .2, 8); o.tubo([c[0] - d[1] * s * 1.2, PF + .5, c[2] + d[0] * s * 1.2], [c[0] - d[1] * s * 2.1, PF + .5, c[2] + d[0] * s * 2.1], .5, .5, 12, true); }
      o.viga([c[0] - d[1] * 1.9, c[1] - .1, c[2] + d[0] * 1.9], [c[0] + d[1] * 1.9, c[1] - .1, c[2] - d[0] * 1.9], .5, .4);
      const g = Math.atan2(d[1], d[0]) / GRADO;
      o.con(e[0], e[1], e[2], g, () => { usa(teal).caja(0, -.15, 0, 3.3, 3.1, 3.5, false); usa(vidrioB).caja(.4, 1.1, 0, 2.7, .95, 3.56, false); usa(osc).trama([[1.6, 1.5, 2.9], [2.5, 1.35, 2.65]].map(([x, w, h]) => [[x, .1, -w], [x, .1, w], [x, h, w], [x, h, -w]])); });
    }

    // --- torre de control: fuste de concreto con cabina de vidrio inclinado (sitio y altura estimados)
    o.con(-119, 0, -4, 0, () => {
      const g = Math.min(...[[-3, -3], [3, 3]].map(p => suelo(...o.mundo(...p)))) - AERO.alto;
      usa(conc).torno(0, g - 1.5, 0, [[3.1, 0], [3.0, 5], [2.55, 5.4], [2.45, 24.5], [4.3, 27.3], [4.3, 27.9]], 8, false, 22.5);
      usa(estilo(0x5f7f7c, TIPO.cortina, .1, .5, .5, .95));
      o.torno(0, g - 1.5, 0, [[2.52, 6], [2.50, 24]], 8, false, 22.5, 45);
      usa(estilo(0x35514f, 0, .08, .6, .15)).torno(0, g + 26.6, 0, [[3.7, 0], [4.35, 2.9]], 8, false, 22.5);
      usa(blanco);
      for (let i = 0; i < 8; i++) { const a = (22.5 + i * 45) * GRADO; barra(o, Math.cos(a) * 3.72, g + 26.5, Math.sin(a) * 3.72, Math.cos(a) * 4.38, g + 29.6, Math.sin(a) * 4.38, .16); }
      o.torno(0, g + 29.5, 0, [[4.4, 0], [4.95, .15], [4.95, .55], [1.4, 1.1], [0, 1.1]], 8, false, 22.5);
      usa(osc).torno(0, g + 26.35, 0, [[4.5, 0], [4.5, .1]], 8, false, 22.5);
      for (const h of [.55, 1.05]) o.torno(0, g + 26.35 + h, 0, [[4.45, 0], [4.45, .05]], 8, false, 22.5);
      o.tubo([0, g + 30.4, 0], [0, g + 36.5, 0], .07, .03, 5).tubo([1.2, g + 30.4, .6], [1.2, g + 33.4, .6], .05, .05, 5);
      o.pintar(0xd6281e, TIPO.luz, .5, 0, .9).caja(0, g + 36.4, 0, .35, .35, .35);
      usa(panel).caja(5.6, g - 1, 0, 7, 5.6, 9);
      usa(vidrioB).caja(5.6, g + 1.2, 0, 7.06, 1.6, 9.06, false);
    });

    // --- mástiles con reflectores y baranda amarilla de la vía alta
    for (const x of [-104, -45, -5.6, 34.4, 74.5, 118, 160]) { usa(estilo(0xc7cbca, 0, .5, .45)).tubo([x, PF - .5, 9.5], [x, 9 + (Math.abs(x) > 95 ? 0 : 5), 9.5], .26, .14, 8); const y = 9 + (Math.abs(x) > 95 ? 0 : 5); usa(osc).caja(x, y - .2, 9.7, 3.6, .7, .3, false); usa(estilo(0xfff8e8, TIPO.luz, .4, 0, .7)); for (const k of [-1.3, -.45, .45, 1.3]) o.caja(x + k, y - .1, 9.87, .6, .5, .06, false); }

    // --- plataforma de concreto y sus líneas
    const [cs, sn] = [Math.cos((AERO.rumbo - 90) * GRADO), Math.sin((AERO.rumbo - 90) * GRADO)], loc = (x, z) => [(x - AERO.x) * cs + (z - AERO.z) * sn, -(x - AERO.x) * sn + (z - AERO.z) * cs];
    const ciudad = Ciudad.grandes.ciudad;
    o.lugar(0, 0, 0);
    usa(estilo(0x8f8e88, TIPO.losas, .9, 0, .03, .2));
    pisoEn(o, ciudad, PLATAFORMA, .10, loc);
    const pinta = (a, b, w, color, alza = .30) => { // franja pintada entre dos puntos del mundo
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * w / 2, nz = (b[0] - a[0]) / l * w / 2, n = Math.max(1, Math.ceil(l / 14));
      o.t = color;
      for (let i = 0; i < n; i++) { const p = entre2(a, b, i / n), q = entre2(a, b, (i + 1) / n), y = (x, z) => suelo(x, z) + alza; o.cara([[p[0] + nx, y(p[0], p[1]), p[1] + nz], [p[0] - nx, y(p[0], p[1]), p[1] - nz], [q[0] - nx, y(q[0], q[1]), q[1] - nz], [q[0] + nx, y(q[0], q[1]), q[1] + nz]], 0, [0, 1, 0]); }
    };
    const AM = estilo(0xd8a51c, 0, .8), BL = estilo(0xe2e2dc, 0, .8), RO = estilo(0xb23a2e, 0, .8), NE = estilo(0x2a2a2a, 0, .9), alM = p => { marco(); const q = o.mundo(...p); o.lugar(0, 0, 0); return q; };
    const DIG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 8: 'abcdefg', 9: 'abfgcd' }, SEG = { a: [0, 0, 1, 0], b: [1, 0, 1, 1], c: [1, 1, 1, 2], d: [0, 2, 1, 2], e: [0, 1, 0, 2], f: [0, 0, 0, 1], g: [0, 1, 1, 1] };
    for (const [num, a, b] of PUESTOS) {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = [-d[1], d[0]], P = (t, k) => [b[0] - d[0] * t + n[0] * k, b[1] - d[1] * t + n[1] * k];
      pinta(a, P(18, 0), .45, NE, .20); pinta(a, P(18, 0), .22, AM, .215);
      pinta(P(19, -1.4), P(19, 1.4), .3, AM, .215);
      for (const s of [-1, 1]) { pinta(P(12, s * 19), P(56, s * 19), .16, RO, .20); pinta(P(12, s * 19), P(8, s * 14), .16, RO, .20); }
      pinta(P(8, -14), P(8, 14), .16, RO, .20);
      String(num).split('').forEach((c, i, t) => { for (const s of DIG[c]) { const [x0, y0, x1, y1] = SEG[s], g = (x, y) => P(64 + y * 1.7, (x - .5) * 1.7 + (i - (t.length - 1) / 2) * 2.6); pinta(g(x0, y0), g(x1, y1), .42, AM, .215); } });
    }
    for (const [x0, x1] of [[-105, 285]]) for (const z of [30.5, 38.5]) for (let x = x0; x < x1; x += 5) if (!PUESTOS.some(p => { const q = loc(...p[2]); return Math.abs(q[0] - x - 1.5) < 6; })) pinta(alM([x, z]), alM([x + 3, z]), .15, BL, .20); // vía de servicio
    // pista: luces de borde, umbrales y cono de viento
    const L = Math.hypot(PISTA[1][0] - PISTA[0][0], PISTA[1][1] - PISTA[0][1]), ux = (PISTA[1][0] - PISTA[0][0]) / L, uz = (PISTA[1][1] - PISTA[0][1]) / L, R = (s, l) => [PISTA[0][0] + ux * s - uz * l, PISTA[0][1] + uz * s + ux * l];
    for (let s = 0; s <= L; s += 60) for (const l of [-24.2, 24.2]) { const p = R(s, l), y = suelo(...p); usa(amar).caja(p[0], y, p[1], .3, .22, .3); o.pintar(s < 610 ? 0xffe9b8 : 0xf4f8ff, TIPO.luz, .4, 0, .8).caja(p[0], y + .22, p[1], .22, .2, .22); }
    for (const [s, c] of [[-2, 0x2fae5c], [L + 2, 0xc8372c]]) for (let l = -21; l <= 21; l += 3) { const p = R(s, l), y = suelo(...p); o.pintar(c, TIPO.luz, .4, 0, .8).caja(p[0], y, p[1], .24, .35, .24); }
    { const p = R(700, 58), y = suelo(...p); usa(blanco).tubo([p[0], y - .5, p[1]], [p[0], y + 7, p[1]], .09, .06, 6); const c = [0xd9601f, 0xe9e7df, 0xd9601f, 0xe9e7df, 0xd9601f]; c.forEach((k, i) => o.pintar(k, 0, .8).tubo([p[0] + .1 + i * .62, y + 6.9 - i * .10, p[1]], [p[0] + .72 + i * .62, y + 6.8 - i * .10, p[1]], .46 - i * .06, .40 - i * .06, 10)); }

    // --- aviones estacionados, simulados y sin aerolínea
    for (const [k, franja] of [[1, 0x35618c], [2, 0x8c3b35], [4, 0x5a6c74]]) {
      const [, a, b] = PUESTOS[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, cx = b[0] - dx * 36, cz = b[1] - dz * 36;
      o.lugar(cx, suelo(cx, cz) + .14, cz, Math.atan2(dx, -dz) / GRADO);
      avion(o, franja);
    }
    // --- cerca perimetral: murete de ladrillo, malla eslabonada y alambre en rollo
    const cerca = Ciudad.grandes.rejas.aeropuerto = new Obra(), C = (...q) => q.map(p => R(...p));
    vallado(o, cerca, suelo, C([-30, 30], [-24, -44], [22, -58], [80, -76], [330, -78], [470, -76], [980, -78]), 2.4);
    vallado(o, cerca, suelo, C([996, -78], [2080, -78], [2136, -34], [2146, 4], [2140, 70], [1980, 76], [1330, 78], [1262, 92]), 2.4);
    vallado(o, cerca, suelo, C([-24, 38], [30, 62], [90, 74], [390, 78], [436, 104], [452, 172]), 2.4);
    vallado(o, cerca, suelo, [[-2794, -86.5], [-2835.5, -101.6], [-2976, -56]], 2.4);
  };

  function avion(o, franja) { // bimotor de pasillo único: 37,6 m de largo y 35,8 m de envergadura
    const R = 1.98, Y = 3.55;
    const perfil = [[-18.8, .16, 1.35], [-16.5, .75, .95], [-13, 1.4, .5], [-9, 1.86, .12], [-6, R, 0], [12.5, R, 0], [14.8, 1.86, -.06], [16.6, 1.45, -.2], [17.9, .88, -.38], [18.6, .4, -.52], [18.8, .04, -.58]];
    const en = t => { const k = t * (perfil.length - 1), i = Math.min(perfil.length - 2, k | 0), f = k - i; return perfil[i].map((v, j) => v + (perfil[i + 1][j] - v) * f); };
    o.pintar(0xecedee, 0, .32, .1, .06).manto((u, v) => { const [x, r, d] = en(u), a = v * Math.PI * 2; return [x, Y + d + Math.sin(a) * r, Math.cos(a) * r]; }, 40, 20);
    o.pintar(0x1b2126, 0, .2, .4, .0);
    for (const s of [-1, 1]) {
      for (let x = -11.5; x < 13; x += .82) o.con(x, Y + .42, s * (R * .978), 0, q => q.caja(0, 0, 0, .3, .42, .03, false));
      o.cara([[17.0, Y + .15, s * .98], [16.1, Y + .35, s * 1.32], [16.1, Y + .85, s * 1.02], [16.8, Y + .7, s * .62]], 0);
      // ala, estabilizador y motor
      o.pintar(0xc9cdd0, 0, .4, .35);
      const ala = (x0, y0, z0, c0, x1, y1, z1, c1, g) => {
        const sec = (x, y, z, c) => [[x, y, z], [x - c * .3, y + c * g, z], [x - c, y, z], [x - c * .3, y - c * g * .5, z]];
        o.trama([sec(x0, y0, s * z0, c0), sec(x1, y1, s * z1, c1)], true);
      };
      ala(4.2, Y - 1.2, 1.2, 7.2, 0, Y - .75, 6.6, 4.1, .06);
      ala(0, Y - .75, 6.6, 4.1, -5.4, Y + .15, 17.2, 1.5, .055);
      ala(-5.4, Y + .15, 17.2, 1.5, -6.3, Y + 2.2, 17.8, .7, .05);
      ala(-13.6, Y + .9, .6, 3.6, -16.6, Y + 1.4, 6.2, 1.4, .05);
      o.pintar(0xdfe2e4, 0, .35, .3).tubo([4.6, Y - 2.05, s * 5.75], [2.3, Y - 2.05, s * 5.75], 1.06, 1.05, 18).tubo([2.3, Y - 2.05, s * 5.75], [.1, Y - 1.95, s * 5.75], 1.05, .62, 18);
      o.pintar(0x202427, 0, .5, .5).tubo([4.5, Y - 2.05, s * 5.75], [4.4, Y - 2.05, s * 5.75], .92, .92, 18, true).tubo([.1, Y - 1.95, s * 5.75], [-.9, Y - 1.95, s * 5.75], .42, .12, 12);
      o.pintar(0xc9cdd0, 0, .4, .35).viga([2.6, Y - 1.05, s * 5.75], [-.6, Y - .85, s * 5.75], .25, .7);
      o.pintar(0x55595b, 0, .5, .5).tubo([-1.4, Y - 1.3, s * 3.7], [-1.4, .55, s * 3.7], .14, .12, 8);
      o.pintar(0x17181a, 0, .85);
      for (const e of [-.42, .42]) o.tubo([-1.4, .56, s * 3.7 + e - .18], [-1.4, .56, s * 3.7 + e + .18], .56, .56, 14, true);
    }
    o.pintar(franja, 0, .4, .1, .05).trama([[-12.6, Y + 1.7, 5.9], [-17.1, Y + 7.6, 1.9]].map(([x, y, c]) => [[x, y, 0], [x - c * .35, y, .19], [x - c, y, 0], [x - c * .35, y, -.19]]), true);
    o.pintar(0x55595b, 0, .5, .5).tubo([12.6, Y - 1.7, 0], [12.6, .4, 0], .1, .1, 8).pintar(0x17181a, 0, .85);
    for (const e of [-.22, .22]) o.tubo([12.6, .4, e - .1], [12.6, .4, e + .1], .4, .4, 12, true);
  }

  // ---------------------------------------------------------------- Estadio Hernán Ramírez Villegas
  // Radios de los bordes interior y exterior de la cubierta cada 5°, desde el oriente y en sentido horario (OpenStreetMap)
  const EST_IN = [62.2, 62.2, 62.5, 63.1, 63.9, 65.1, 66.5, 68.2, 70.4, 72.8, 75.7, 78.9, 82.6, 86.7, 91.3, 97, 101, 103, 104.4, 104.3, 103, 101, 97, 92, 88, 84.9, 81.8, 78.9, 76.5, 74.3, 72.5, 71.1, 70, 69.1, 68.4, 68, 67.9, 68, 68.2, 68.9, 70.2, 71.3, 72.9, 74.8, 77.2, 79.3, 81.7, 84.5, 87.5, 91, 95, 99, 101, 102, 102.5, 102, 101, 98, 94, 90, 85.5, 81.5, 77.9, 74.8, 72, 69.8, 67.7, 66, 64.7, 63.7, 62.9, 62.4];
  const EST_EX = [104.2, 104.3, 104.4, 104.4, 104.3, 104.3, 104.3, 104.3, 104.2, 104.6, 106, 112.6, 116.1, 118.9, 121.3, 123.2, 124.6, 125.3, 125.5, 125.3, 124.3, 122.8, 120.9, 118.2, 115.2, 111, 106, 103.6, 103.5, 104, 104.4, 104.9, 105.2, 105.4, 105.5, 105.7, 105.8, 105.8, 105.8, 105.6, 105.4, 105.1, 104.8, 104.5, 104.1, 104.4, 106, 108.9, 111.6, 114, 115.9, 117.9, 119.7, 120.4, 120.9, 121.2, 120.7, 119.3, 117.6, 116.1, 114.1, 111, 107, 103, 102.5, 102.8, 103, 103.2, 103.4, 103.7, 103.9, 104.1];
  const EST = { x: -4675, z: 1143.5, y: -119.8 };
  PLANOS.push({ p: anillo(EST.x, EST.z, 122, 28), borde: 62, y: () => EST.y });
  DESPEJE_HITOS.push([EST.x, EST.z, 132]);

  Ciudad.grandes.estadio = function (o, suelo) {
    const usa = usar(o), Y = EST.y + .22, rejas = Ciudad.grandes.rejas.estadio = new Obra();
    o.lugar(EST.x, Y, EST.z);
    const en = (T, a) => { const k = ((a / 5) % 72 + 72) % 72, i = k | 0, f = k - i; return T[i] + (T[(i + 1) % 72] - T[i]) * f; }, rad = a => a * GRADO;
    const P = (a, r, y) => [Math.cos(rad(a)) * r, y, Math.sin(rad(a)) * r];
    // banda entre dos bordes [radio, altura] que dependen del ángulo; comparte vértices para ahorrar
    const aro = (A, B, a0 = 0, a1 = 360, paso = 3, v0 = 0) => {
      const n = Math.round((a1 - a0) / paso);
      let ant = -1, u = 0;
      for (let i = 0; i <= n; i++) {
        const a = a0 + (a1 - a0) * i / n, p = A(a), q = B(a), dr = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dr, dy) || 1, c = Math.cos(rad(a)), s = Math.sin(rad(a));
        let nr = -dy / l, ny = dr / l;
        if (ny < -.02) { nr = -nr; ny = -ny; }
        const k = o.punto(c * p[0], p[1], s * p[0], c * nr, ny, s * nr, u, v0);
        o.punto(c * q[0], q[1], s * q[0], c * nr, ny, s * nr, u, v0 + l);
        if (ant >= 0) { o.tri(ant, k, k + 1); o.tri(ant, k + 1, ant + 1); }
        ant = k;
        u += (a1 - a0) / n * GRADO * (p[0] + q[0]) / 2;
      }
    };
    const conc = estilo(0xa9a69d, TIPO.concreto, .9), placa = estilo(0xb1aea5, TIPO.losas, .9, 0, .04, .2), blanco = estilo(0xe3e5e4, 0, .5, .25, .05), lamina = estilo(0xdfe0de, TIPO.lamina, .5, .15, .03), cielo = estilo(0xb9bcbb, TIPO.corrugado, .7, .1, .06);
    const ladr = estilo(0x9c4f3a, TIPO.ladrillo, .92), osc = estilo(0x45494a, 0, .7, .3), vidrio = estilo(0x2f3f45, TIPO.cortina, .12, .5, .5, .4);

    // --- pista atlética de ocho carriles, cancha y zonas verdes. Eje mayor de norte a sur, girado 1,2°
    const ini = a => Math.min(en(EST_IN, a) - 8, 94), fin = a => en(EST_EX, a) - 5;
    usa(estilo(0x8c8a83, TIPO.losas, .95, 0, 0, .2)).tapa(Array.from({ length: 72 }, (_, i) => { const p = P(i * 5, ini(i * 5) + .5, 0); return [p[0], p[2]]; }), 0);
    o.con(0, 0, 0, 91.2, () => {
      const ov = (r, y, n = 20) => { const q = []; for (const s of [1, -1]) for (let i = 0; i <= n; i++) { const a = (-90 + 180 * i / n) * GRADO; q.push([s * (42.2 + Math.cos(a) * r), y, s * Math.sin(a) * r]); } return q; };
      const faja = (r0, r1, y, uv) => { const A = ov(r0, y), B = ov(r1, y); let u = 0; for (let i = 0; i < A.length; i++) { const j = (i + 1) % A.length, l = Math.hypot(B[j][0] - B[i][0], B[j][2] - B[i][2]); o.cara([A[i], A[j], B[j], B[i]], [[u, 0], [u + l, 0], [u + l, r1 - r0], [u, r1 - r0]], [0, 1, 0]); u += l; } };
      usa(estilo(0x7a4236, 0, .95)); faja(36.4, 46.4, .05);
      usa(estilo(0xe4e2da, 0, .9));
      for (let k = 0; k <= 8; k++) faja(36.5 + k * 1.22 - .04, 36.5 + k * 1.22 + .04, .075);
      usa(estilo(0x46652f, TIPO.cesped, .95)).tapa(ov(36.3, 0).map(p => [p[0], p[2]]), .06);
      const A = 52.35, B = 34.1, e = .06, l = (x0, z0, x1, z1) => o.cara([[x0, .115, z0], [x1, .115, z0], [x1, .115, z1], [x0, .115, z1]], 0, [0, 1, 0]);
      usa(estilo(0x4d7031, TIPO.cesped, .95)).tapa(rect(-A - 1.6, A + 1.6, -B - 1.6, B + 1.6), .09);
      usa(estilo(0xf2f2ee, 0, .9));
      const H = (x0, x1, z) => l(Math.min(x0, x1), z - e, Math.max(x0, x1), z + e), V = (z0, z1, x) => l(x - e, z0, x + e, z1), circ = (x, r, a0, a1, n) => { for (let i = 0; i < n; i++) { const p = rad(a0 + (a1 - a0) * i / n), q = rad(a0 + (a1 - a0) * (i + 1) / n), c = [Math.cos(p), Math.sin(p)], d = [Math.cos(q), Math.sin(q)]; o.cara([[x + c[0] * (r - e), .115, c[1] * (r - e)], [x + d[0] * (r - e), .115, d[1] * (r - e)], [x + d[0] * (r + e), .115, d[1] * (r + e)], [x + c[0] * (r + e), .115, c[1] * (r + e)]], 0, [0, 1, 0]); } };
      for (const s of [-1, 1]) {
        H(-A, A, s * B); V(-B, B, s * A); V(-20.15, 20.15, s * (A - 16.5)); V(-9.15, 9.15, s * (A - 5.5));
        for (const z of [-20.15, 20.15]) H(s * A, s * (A - 16.5), z);
        for (const z of [-9.15, 9.15]) H(s * A, s * (A - 5.5), z);
        circ(s * (A - 11), 9.15, s > 0 ? 127 : -53, s > 0 ? 233 : 53, 14); circ(s * (A - 11), .14, 0, 360, 8);
        // arco con su red
        usa(estilo(0xf4f4f0, 0, .4, .2));
        for (const z of [-3.66, 3.66]) o.tubo([s * A, 0, z], [s * A, 2.44, z], .06, .06, 8).tubo([s * A, 2.44, z], [s * (A + 1), 2.44, z], .025, .025, 4).tubo([s * (A + 1), 2.44, z], [s * (A + 2.1), 0, z], .025, .025, 4);
        o.tubo([s * A, 2.44, -3.66], [s * A, 2.44, 3.66], .06, .06, 8);
        const m = o.marco, Q = (x, y, z) => [m.x + x * m.c - z * m.s, m.y + y, m.z + x * m.s + z * m.c];
        rejas.pintar(0xf0f0ea, 3, .7);
        rejas.cara([Q(s * (A + 2.1), 0, -3.66), Q(s * (A + 2.1), 0, 3.66), Q(s * (A + 1), 2.44, 3.66), Q(s * (A + 1), 2.44, -3.66)], [[0, 0], [7.3, 0], [7.3, 2.7], [0, 2.7]]);
        for (const z of [-3.66, 3.66]) rejas.cara([Q(s * A, 0, z), Q(s * (A + 2.1), 0, z), Q(s * (A + 1), 2.44, z), Q(s * A, 2.44, z)], [[0, 0], [2.1, 0], [1, 2.44], [0, 2.44]]);
        rejas.cara([Q(s * A, 2.44, -3.66), Q(s * A, 2.44, 3.66), Q(s * (A + 1), 2.44, 3.66), Q(s * (A + 1), 2.44, -3.66)], [[0, 0], [7.3, 0], [7.3, 1], [0, 1]]);
        usa(estilo(0xf2f2ee, 0, .9));
      }
      V(-B, B, 0); circ(0, 9.15, 0, 360, 40); circ(0, .16, 0, 360, 8);
      for (const x of [-A, A]) for (const z of [-B, B]) { usa(estilo(0xe9d23a, 0, .6)).tubo([x, .1, z], [x, 1.6, z], .025, .025, 5); usa(estilo(0xc8372c, 0, .7)).cara([[x, 1.2, z], [x + .4, 1.25, z], [x + .4, 1.55, z], [x, 1.6, z]], 0); }
      for (const s of [-1, 1]) { // bancas de los equipos con techo curvo, y vallas bajas sin publicidad
        usa(blanco).manto((u, v) => [s * 14 + (u - .5) * 9, .1 + 2.1 * Math.sin(v * 1.7), 47.6 + 1.5 * (1 - Math.cos(v * 1.7))], 6, 5, 9, 3);
        usa(estilo(0x2f5fae, 0, .6)); for (let k = 0; k < 12; k++) o.caja(s * 14 - 4 + k * .72, .1, 48.6, .5, .5, .5).caja(s * 14 - 4 + k * .72, .6, 48.85, .5, .45, .08);
        for (let x = -48; x < 48; x += 6) usa(estilo((x / 6 & 1) ? 0x2c6a3e : 0xd9dcd6, 0, .7)).caja(x + 3, .06, s * 35.5 + (s > 0 ? 1.6 : -1.6), 5.9, .9, .08);
      }
    });

    // --- graderías: dos anillos de gradas reales; silletería azul con letras amarillas en los costados y concreto a la vista en las curvas
    const FILAS = 38, CORTE = 17, FRENTE = 1.9, costado = a => { const q = ((a % 360) + 360) % 360; return q < 58 || q > 300 || q > 122 && q < 240; };
    const perfil = (a, j) => { // radio y altura de la huella de la fila j
      const t = j / FILAS, r = ini(a) + (fin(a) - ini(a)) * t, k = (fin(a) - ini(a)) / 43;
      return [r + (j > CORTE ? 1.2 * (1 - (j - CORTE) / (FILAS - CORTE)) : 0), FRENTE + j * .36 * (.62 + .38 * k) + (j > CORTE ? 1.5 + (j - CORTE) * .05 : 0)];
    };
    usa(conc);
    aro(a => [ini(a), -.3], a => [ini(a), FRENTE]);
    for (let j = 0; j < FILAS; j++) {
      const alza = a => [perfil(a, j + 1)[0], perfil(a, j)[1]];
      usa(placa); aro(a => perfil(a, j), alza);
      usa(conc); aro(alza, a => perfil(a, j + 1));
    }
    const LETRA = { P: [31, 5, 5, 5, 2], E: [31, 21, 21, 21, 17], R: [31, 5, 13, 21, 2], I: [17, 17, 31, 17, 17], A: [30, 5, 5, 5, 30] }, TEXTO = 'PEREIRA', COL = 1.5, azul = 0x2c5aa0, amarillo = 0xd8b12a;
    const PX = [...TEXTO].flatMap(c => [...LETRA[c], 0]).slice(0, -1);
    for (let j = 0; j < FILAS; j++) if (j !== CORTE) for (let q = 0; q < 240; q++) {
      const a0 = q * COL, a1 = a0 + COL;
      if (!costado(a0) || !costado(a1 - .1) || q % 16 === 0) continue; // pasillos cada 24°
      const lado = a0 > 90 && a0 < 270 ? a0 - 180 : a0 > 180 ? a0 - 360 : a0, oriente = !(a0 > 90 && a0 < 270), c = Math.floor((lado + PX.length * COL / 2) / COL), f = 4 - Math.floor((j - 21) / 3);
      const letra = oriente && c >= 0 && c < PX.length && j >= 21 && j < 36 && f >= 0 && PX[c] >> f & 1, tono = letra ? amarillo : !oriente && Math.floor(q / 16) % 3 === 1 ? amarillo : azul;
      const S = (a, r, y) => P(a, r, y), A = perfil(a0, j), B = perfil(a1, j), d = Math.min(.5, (perfil(a0, j + 1)[0] - A[0]) * .5), u0 = a0 * GRADO * A[0], u1 = u0 + COL * GRADO * A[0];
      o.pintar(tono, TIPO.silla, .55, 0, 0, (q * 7 + j * 3) % 17 / 17);
      o.cara([S(a0, A[0] + d * .55, A[1] + .42), S(a1, B[0] + d * .55, B[1] + .42), S(a1, B[0] + d * 1.45, B[1] + .39), S(a0, A[0] + d * 1.45, A[1] + .39)], [[u0, 0], [u1, 0], [u1, .4], [u0, .4]], [0, 1, 0]);
      o.cara([S(a0, A[0] + d * 1.45, A[1] + .39), S(a1, B[0] + d * 1.45, B[1] + .39), S(a1, B[0] + d * 1.62, B[1] + .80), S(a0, A[0] + d * 1.62, A[1] + .80)], [[u0, .4], [u1, .4], [u1, .8], [u0, .8]], [0, 1, 0]);
    }
    // barandas del frente y del corredor intermedio, y vomitorios
    usa(blanco);
    for (let a = 0; a < 360; a += 3) for (const [r, y] of [[ini(a) + .1, FRENTE], [perfil(a, CORTE + 1)[0] - .1, perfil(a, CORTE + 1)[1]]]) {
      const b = a + 3, s = r - (r === ini(a) + .1 ? ini(a) : perfil(a, CORTE + 1)[0]), r1 = (r === ini(a) + .1 ? ini(b) : perfil(b, CORTE + 1)[0]) + s, y1 = r === ini(a) + .1 ? FRENTE : perfil(b, CORTE + 1)[1];
      for (const h of [.55, 1.05]) barra(o, ...P(a, r, y + h), ...P(b, r1, y1 + h), .05);
      barra(o, ...P(a, r, y), ...P(a, r, y + 1.05), .05);
    }
    for (let a = 12; a < 360; a += 24) { const p = perfil(a, CORTE), g = a; o.con(...P(a, p[0] - .3, p[1]), g, () => { usa(osc).caja(1.0, .02, 0, 1.2, 2.3, 2.2); usa(placa).caja(1.0, 2.3, 0, 1.6, .2, 2.8, false); }); }

    // --- exterior: columnas, vigas inclinadas a la vista, anillo de circulación, locales, muros de ladrillo, rampas y taquillas
    const alto = a => perfil(a, FILAS)[1], ANI = 5.2;
    usa(conc);
    aro(a => [fin(a), alto(a) - .5], a => [fin(a), alto(a) + 1.1]);
    aro(a => [fin(a) - .25, alto(a) + 1.1], a => [fin(a), alto(a) + 1.1]);
    aro(a => [fin(a) - 14, ANI - .5], a => [fin(a) + 1.4, ANI - .5]);
    aro(a => [fin(a) + 1.4, ANI - .5], a => [fin(a) + 1.4, ANI + 1.05]);
    usa(placa); aro(a => [fin(a) - 14, ANI], a => [fin(a) + 1.4, ANI]);
    aro(a => [fin(a) - 14, .06], a => [fin(a) + 12, .06], 0, 360, 5);
    usa(estilo(0x6d6b66, TIPO.panel, .85, 0, .06)); aro(a => [fin(a) - 9, ANI], a => [fin(a) - 9, perfil(a, 30)[1] - .6], 0, 360, 5);
    const claros = []; // tramos del primer piso: locales, bodegas y accesos
    for (let a = 0; a < 360; a += 6) {
      const b = a + 6, r = fin(a), acceso = a % 36 === 18;
      usa(conc);
      o.con(0, 0, 0, a, () => {
        o.caja(r - .4, -.4, 0, .9, alto(a) + .8, .55);
        const f = j => perfil(a, j); // viga inclinada bajo las gradas
        o.trama([[r - .2, alto(a) - .5, 1.0], [f(FILAS >> 1)[0] + 1, f(FILAS >> 1)[1] - .5, 1.2], [f(8)[0], f(8)[1] - .4, .8]].map(([x, y, h]) => [[x, y, -.26], [x, y, .26], [x, y - h, .26], [x, y - h, -.26]]));
        o.caja(f(24)[0], -.4, 0, .7, f(24)[1] - .4, .5);
      });
      if (!acceso) {
        const A = P(a, r - 5, 0), B = P(b, fin(b) - 5, 0), rojo = a >= 138 && a < 216 || a >= 330 || a < 24;
        usa(rojo ? ladr : estilo(0xc9c5ba, 0, .85)).cara([A, B, [B[0], ANI - .5, B[2]], [A[0], ANI - .5, A[2]]], 0);
        const m = (t, y0, y1, d, w, k) => { const p = entre(P(a, r - 5 + d, 0), P(b, fin(b) - 5 + d, 0), t - w), q = entre(P(a, r - 5 + d, 0), P(b, fin(b) - 5 + d, 0), t + w); usa(k).cara([[p[0], y0, p[2]], [q[0], y0, q[2]], [q[0], y1, q[2]], [p[0], y1, p[2]]], [[0, 0], [w * 20, 0], [w * 20, y1 - y0], [0, y1 - y0]]); };
        if (a % 12) { m(.3, .06, 2.5, .05, .10, estilo(0x3b4a50, 0, .5, .3)); m(.68, 1.1, 2.6, .05, .16, vidrio); } else m(.5, .06, 3.1, .05, .30, estilo(0x7f8789, TIPO.corrugado, .7, .3));
        if (rojo) { const A2 = P(a, r - .1, 0), B2 = P(b, fin(b) - .1, 0), y0 = ANI + 1.05, y1 = alto(a) - 1.6; usa(ladr).cara([[A2[0], y0, A2[2]], [B2[0], y0, B2[2]], [B2[0], y1, B2[2]], [A2[0], y1, A2[2]]], 0); }
      }
    }
    for (const [a0, sg] of [[34, 1], [146, -1], [222, 1], [318, -1]]) { // rampas curvas hasta el anillo
      const arco = 26, N = 13, r0 = a => fin(a) + 1.6, r1 = a => fin(a) + 5.2, y = i => .06 + ANI * i / N, ang = i => a0 + sg * arco * i / N;
      for (let i = 0; i < N; i++) {
        const a = ang(i), b = ang(i + 1);
        usa(placa).cara([P(a, r0(a), y(i)), P(b, r0(b), y(i + 1)), P(b, r1(b), y(i + 1)), P(a, r1(a), y(i))], 0, [0, 1, 0]);
        usa(conc);
        o.cara([P(a, r0(a), y(i) - .35), P(b, r0(b), y(i + 1) - .35), P(b, r1(b), y(i + 1) - .35), P(a, r1(a), y(i) - .35)], 0, [0, -1, 0]);
        for (const r of [r0, r1]) if (r === r1 || i < N - 2) o.cara([P(a, r(a), y(i) - .35), P(b, r(b), y(i + 1) - .35), P(b, r(b), y(i + 1) + 1.0), P(a, r(a), y(i) + 1.0)], 0);
        if (i > 3 && i % 3 === 1) o.caja(...P(a, (r0(a) + r1(a)) / 2, 0), .6, y(i) - .3, .6);
      }
      const a = ang(N), b = ang(N) + sg * 3; usa(placa).cara([P(a, r0(a) - .4, ANI), P(b, r0(b) - .4, ANI), P(b, r1(b), ANI), P(a, r1(a), ANI)], 0, [0, 1, 0]);
    }
    for (const a of [8, 62, 118, 262, 284, 350]) { // taquillas: casetas con ventanillas, alero y filas marcadas
      o.con(...P(a, fin(a) + 9.5, 0), a, () => {
        usa(estilo(0xd9d6cc, 0, .85)).caja(0, 0, 0, 2.6, 2.7, 9);
        usa(estilo(0x2c5aa0, TIPO.panel, .6, .1, .1)).caja(.3, 2.7, 0, 4.4, .35, 9.8, false);
        for (let k = -3; k <= 3; k += 1.5) { usa(vidrio).caja(1.32, 1.05, k, .06, 1.0, .9); usa(blanco).caja(1.45, .98, k, .35, .06, 1.0, false); for (const e of [2.2, 3.6]) barra(o, e, 0, k + .75, e, .95, k + .75, .05); barra(o, 2.2, .95, k + .75, 3.6, .95, k + .75, .05); }
        usa(estilo(0xfff3da, TIPO.luz, .4, 0, .5)).caja(1.7, 2.66, 0, .2, .04, 7, false);
      });
    }

    // --- cubiertas blancas: dos aleros altos sobre oriente y occidente, y dos bajos en las curvas
    const alero = (a0, a1, A, B, t) => {
      usa(lamina); aro(a => [A(a)[0], A(a)[1] + .55], a => [B(a)[0], B(a)[1] + .55], a0, a1, 3);
      usa(cielo); aro(A, B, a0, a1, 3);
      usa(blanco); for (const X of [A, B]) aro(a => [X(a)[0], X(a)[1] - .25], a => [X(a)[0], X(a)[1] + .6], a0, a1, 3);
      const n = Math.round((a1 - a0) / 6);
      for (let i = 0; i <= n; i++) { // cerchas radiales, columnas y puntales
        const a = a0 + (a1 - a0) * i / n, p = A(a), q = B(a), M = f => P(a, p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f - .1), fondo = Math.min(t, (q[0] - p[0]) * .09);
        if (q[0] - p[0] < 3) continue;
        const baja = (f, h) => { const w = M(f); w[1] -= h; return w; };
        barra(o, ...baja(.04, .1), ...baja(.62, fondo), .16); barra(o, ...baja(.62, fondo), ...baja(1, .3), .16);
        for (const [f, g] of [[.2, .34], [.34, .48], [.48, .62], [.62, .8]]) barra(o, ...M(f), ...baja(g, g > .62 ? fondo * .55 : fondo * g / .62), .09);
        const b = fin(a), w = M(1);
        usa(blanco); o.tubo(P(a, q[0] + .3, -.3), [w[0], w[1] - .1, w[2]], .2, .17, 8);
        o.tubo(P(a, b, alto(a) + 1), baja(.62, fondo), .15, .13, 6);
        o.tubo(P(a, q[0] + .3, 9), P(a, b, alto(a) - .2), .09, .09, 5);
      }
      const m = Math.round((a1 - a0) / 3); // celosía del borde exterior
      for (let i = 0; i < m; i++) { const a = a0 + (a1 - a0) * i / m, b = a0 + (a1 - a0) * (i + 1) / m, p = B(a), q = B(b), h = 1.9; if (p[0] - A(a)[0] < 3 && q[0] - A(b)[0] < 3) continue; barra(o, ...P(a, p[0], p[1] - h), ...P(b, q[0], q[1] - h), .13); barra(o, ...P(a, p[0], i % 2 ? p[1] - h : p[1]), ...P(b, q[0], i % 2 ? q[1] : q[1] - h), .09); barra(o, ...P(a, p[0], p[1] - h), ...P(a, p[0], p[1]), .09); }
    };
    const med = (a, c, w) => Math.max(0, Math.cos(clamp((a - c) / w, -1, 1) * Math.PI / 2));
    alero(116, 248, a => [Math.min(en(EST_IN, a), en(EST_EX, a) - .6), 18.9 + 7.2 * Math.pow(med(a, 182, 66), .8)], a => [en(EST_EX, a), 18.7], 2.4);
    alero(-65, 68, a => [Math.min(en(EST_IN, a), en(EST_EX, a) - .6), 18.9 + 7.2 * Math.pow(med(a, 1.5, 66.5), .8)], a => [en(EST_EX, a), 18.7], 2.4);
    alero(233, 311, a => [102.5, 16.6], a => [Math.max(106, en(EST_EX, a) - (a > 299 || a < 241 ? .8 : 0)), 17.2], 1.4);
    alero(51, 129, a => [104, 16.6], a => [Math.max(107, en(EST_EX, a) - (a < 65 || a > 116 ? .8 : 0)), 17.2], 1.4);
    // reflectores bajo el borde interior y cuatro torres de luces en celosía (la altura es estimada)
    for (const c of [182, 1.5]) for (let a = c - 42; a <= c + 42; a += 6) { const p = P(a, en(EST_IN, a) + .6, 18.2 + 7.2 * Math.pow(med(a, c, 66), .8)); o.con(...p, a, () => { usa(osc).caja(0, 0, 0, .3, .45, 2.4, false); usa(estilo(0xf4f8ff, TIPO.luz, .4, 0, .75)).cara([[-.18, .02, -1.1], [-.18, .02, 1.1], [-.2, .42, 1.1], [-.2, .42, -1.1]], 0, [-1, 0, 0]); }); }
    for (const a of [42, 138, 222, 318]) o.con(...P(a, en(EST_EX, a) + 7.5, 0), a + 180, () => {
      const H = 44, w = y => 1.5 - y * .021, tr = 11;
      usa(conc).caja(0, -.6, 0, 4.2, 1.1, 4.2);
      usa(estilo(0xc8cbca, 0, .5, .45));
      for (let k = 0; k < tr; k++) { const y0 = H * k / tr, y1 = H * (k + 1) / tr, p = w(y0), q = w(y1); for (const [x, z, x2, z2] of [[1, 1, -1, 1], [-1, 1, -1, -1], [-1, -1, 1, -1], [1, -1, 1, 1]]) { barra(o, x * p, y0, z * p, x * q, y1, z * q, .16); barra(o, x * p, y0, z * p, x2 * q, y1, z2 * q, .07); barra(o, x * q, y1, z * q, x2 * q, y1, z2 * q, .07); } }
      usa(osc).caja(.2, H - .1, 0, 1.6, .12, 8.4, false);
      for (let f = 0; f < 4; f++) for (let c = 0; c < 6; c++) { const y = H + .5 + f * 1.25, z = -3.4 + c * 1.36; usa(osc).caja(.55, y, z, .35, .85, 1.0, false); usa(estilo(0xf4f8ff, TIPO.luz, .4, 0, .85)).cara([[.735, y + .06, z - .42], [.735, y + .06, z + .42], [.735, y + .79, z + .42], [.735, y + .79, z - .42]], 0, [1, 0, 0]); }
      for (const z of [-4, 4]) barra(o, .4, H - .1, z, .4, H + 5.4, z, .12);
    });
    // árboles y palmas del costado norte y occidente, como en las fotos
  };

  // ---------------------------------------------------------------- Ciudad Victoria y su plaza cívica
  const CIVICA = { x: 1950, z: 406, y: 3.6, r0: 28, filas: 10 };
  const ANDEN10 = x => 7.9 - (x - 1912) * .0239; // la carrera 10 baja parejo entre las calles 17 y 16
  PLANOS.push(
    { p: [[1913, 332], [1999, 342], [1997, 358], [1910, 348]], borde: 24, y: x => ANDEN10(x) - .05 },
    { p: [[1921, 372], [1979, 379], [1981, 410], [1974, 466], [1916, 459], [1919, 410]], borde: 17, y: () => CIVICA.y - .28 }
  );
  FANTASMAS.push([1950, 406], [1956, 495], [1979, 518]); // el parqueadero bajo la plaza y la pasarela, que los datos traen como edificios

  Ciudad.grandes.centroVictoria = function (o, suelo) {
    const usa = usar(o), y0 = 12.05;
    o.lugar(2042, y0, 323, 96.5);
    const X0 = -28.5, X1 = 31.1, Z0 = -19.2, Z1 = 20.6, H = 15.7;
    const blanco = estilo(0xe6e7e5, TIPO.panel, .6, .05, .05), blancoL = estilo(0xe6e7e5, 0, .6, .05, .05), gris = estilo(0x7e8079, TIPO.losas, .92, 0, .03, .3), rojo = estilo(0xb3241f, TIPO.panel, .5, .1, .06), azul = estilo(0x1f3f9c, 0, .6, .05, .06);
    const vid = estilo(0x33454c, TIPO.cortina, .1, .5, .62, .55), vidC = estilo(0x46585c, TIPO.cortina, .1, .5, .8, .8), conc = estilo(0xb0ada4, TIPO.losas, .9, 0, .1, .7), osc = estilo(0x33373a, 0, .7, .3), metal = estilo(0xcfd3d3, 0, .4, .5), losa = estilo(0xc9c8c2, 0, .8, 0, .1);
    const pie = (x, z) => suelo(...o.mundo(x, z)) - y0, bajo = Math.min(pie(X0, Z1), pie(X0, 0)) - 1.6;

    // --- costado sur, sobre la carrera 10
    o.con(0, 0, Z1, 0, () => {
      // torre blanca de la esquina con la entrada al parqueadero, y sus ventanas en columna
      const g = pie(-25.2, Z1) + .05;
      hueco(o, -27.7, -23.1, g, g + 2.7, 5.5, estilo(0x101213, 0, .95), estilo(0x8c8b85, 0, .9, 0, .5));
      liso(o, blanco, X0, -27.7, bajo, H); liso(o, blanco, -23.1, -22.2, bajo, H); liso(o, blanco, -27.7, -23.1, g + 2.7, H); liso(o, blanco, -27.7, -23.1, bajo, g);
      usa(estilo(0xd8b12a, 0, .7)).caja(-25.4, g + 2.3, .1, 4.6, .26, .16, false); usa(osc); for (let k = 0; k < 6; k++) o.caja(-27.3 + k * .78, g + 2.31, .12, .36, .24, .17, false); // tope de altura
      for (const [a, b] of [[-4.2, -2.4], [.2, 2.4], [3.9, 6.1], [7.6, 12.4]]) hueco(o, -22.2, -20.3, a, b, .35, vid, blancoL);
      for (const [a, b] of [[bajo, -4.2], [-2.4, .2], [2.4, 3.9], [6.1, 7.6], [12.4, H]]) liso(o, blanco, -22.2, -20.3, a, b);
      usa(rojo).caja(-20.05, bajo, .15, .5, 13.4 - bajo, .7);
      // cajón de revoque gris con su ranura vertical
      const gz = 1.1;
      o.con(0, 0, gz, 0, () => {
        hueco(o, -14.8, -14.25, -2.6, 8.7, .5, vid, osc);
        liso(o, gris, -19.8, -14.8, bajo, 12.6); liso(o, gris, -14.25, -9.2, bajo, 12.6); liso(o, gris, -14.8, -14.25, bajo, -2.6); liso(o, gris, -14.8, -14.25, 8.7, 12.6);
      });
      usa(gris).cara([[-9.2, bajo, 0], [-9.2, bajo, gz], [-9.2, 12.6, gz], [-9.2, 12.6, 0]], 0, [1, 0, 0]);
      o.cara([[-19.8, 12.6, 0], [-9.2, 12.6, 0], [-9.2, 12.6, gz], [-19.8, 12.6, gz]], 0, [0, 1, 0]);
      liso(o, rojo, -19.8, -13.2, 12.6, 14.1, .06);
      // ventanas junto al cajón, vitrinas de dos pisos entre columnas y terraza del tercero
      for (const [a, b] of [[.15, 3.1], [3.9, 6.7], [7.6, 10.7]]) hueco(o, -9.2, -5.7, a, b, .4, vid, losa);
      for (const [a, b] of [[bajo, .15], [3.1, 3.9], [6.7, 7.6], [10.7, 11.9]]) liso(o, losa, -9.2, -5.7, a, b);
      const n = 5, x0 = -5.7, x1 = 19.6, p = (x1 - x0) / n;
      const avisos = [0x2d6f8e, 0xb7452f, 0xe0ddd4, 0x4d7a4a, 0xd9a43a, 0x6a4a78];
      liso(o, conc, x0, X1, bajo, .15);
      for (let i = 0; i < n; i++) {
        const a = x0 + i * p + .28, b = x0 + (i + 1) * p - .28;
        hueco(o, a, b, .15, 3.1, 1.0, vidC, losa); hueco(o, a, b, 3.75, 6.6, .45, vidC, losa);
        usa(estilo(avisos[i], 0, .5, 0, .35)); // avisos de color, sin nombres
        o.caja(a + p * .25, 2.45, -.55, p * .38, .5, .08, false); o.caja(b - p * .22, 4.0, -.36, p * .30, 2.1, .05, false);
        usa(vid).cara([[a, 7.35, -3.6], [b, 7.35, -3.6], [b, 10.9, -3.6], [a, 10.9, -3.6]], [[a, 0], [b, 0], [b, 3], [a, 3]], [0, 0, 1]);
      }
      for (let i = 0; i <= n; i++) { usa(losa).caja(x0 + i * p, .15, -.22, .56, 6.45, .5); usa(blancoL).caja(x0 + i * p, 7.35, -.5, .42, 4.1, .42); }
      for (const [a, b] of [[3.1, 3.75], [6.6, 7.35]]) liso(o, losa, x0, x1, a, b);
      usa(estilo(0x9d9a92, TIPO.placa, .8, 0, .2)).cara([[x0, 7.35, 0], [x1, 7.35, 0], [x1, 7.35, -3.6], [x0, 7.35, -3.6]], 0, [0, 1, 0]);
      usa(losa).cara([[x0, 10.9, 0], [x1, 10.9, 0], [x1, 10.9, -3.6], [x0, 10.9, -3.6]], 0, [0, -1, 0]);
      usa(azul).caja((x0 + x1) / 2 + .4, 6.75, .75, x1 - x0 + .8, .8, 1.5, false); usa(blancoL).caja((x0 + x1) / 2 + .4, 7.55, .75, x1 - x0 + .9, .1, 1.6, false);
      usa(metal); baranda(o, [x0, 7.65, 1.35], [x1 + .7, 7.65, 1.35], 1, 3, 2.5);
      usa(blancoL); // pérgola de lamas inclinadas
      for (const z of [.2, 2.6]) barra(o, x0 - .6, 10.95 + (2.6 - z) * .16, z, x1 + .5, 10.95 + (2.6 - z) * .16, z, .14, .22);
      for (let k = 0; k <= 44; k++) { const x = x0 - .5 + k * (x1 - x0 + .9) / 44; barra(o, x, 11.45, -.1, x + .22, 11.02, 3.0, .10, .24); }
      for (let i = 0; i <= n; i++) barra(o, x0 + i * p, 9.9, -.3, x0 + i * p, 10.95, 2.5, .10);
      liso(o, blancoL, 16.6, x1, 7.65, 10.9, .02); // paño blanco del extremo de la terraza
      liso(o, gris, x1, 25.4, bajo, 11.9, .02); liso(o, blanco, 25.4, X1, bajo, H);
      // franja corrida de ventanas del cuarto piso y cornisa blanca volada
      hueco(o, -13.2, 25.4, 11.9, 13.9, .8, vid, blancoL); liso(o, blancoL, -20.3, -13.2, 14.1, 14.4);
      liso(o, blancoL, -9.2, -5.7, 11.7, 11.9); liso(o, blancoL, x0, 25.4, 10.9, 11.9);
      usa(blanco).caja((X0 + X1) / 2 + 3, 13.9, .35, X1 - X0 - 6.2, 1.8, .9, false);
    });

    // --- costado occidental, sobre la calle 16: gradería de acceso, pórtico, terrazas con antepechos rojos
    o.con(X0, 0, 0, 90, () => { // aquí x corre hacia el sur y +z mira a la calle 16
      const A = -Z0, S = -4, T = 17.6, D = 7.4; // T: borde de la torre; S: fin de la gradería
      const u0 = Z0, prof = estilo(0x2b3a40, TIPO.cortina, .1, .5, .8, .85);
      liso(o, blanco, T, Z1, bajo, H);
      // gradería: sube de la calle al piso del pórtico
      const gs = Math.min(-1.2, pie(X0 - .5, 11) + .05);
      escalera(o, [11, gs, 0], [11, 0, -D + .6], 13, conc, null, .165);
      usa(metal); for (const x of [4.7, 9, 13.2, 17.3]) baranda(o, [x, gs + .1, -.1], [x, .1, -D + .8], .95, 2, 1.7);
      usa(conc).cara([[S + 8.4, 0, 0], [S + 8.4, 0, -D], [S + 8.4, bajo, -D], [S + 8.4, bajo, 0]], 0, [1, 0, 0]);
      liso(o, conc, u0, 4.4, bajo, 0); usa(estilo(0x9d9a92, TIPO.placa, .8, 0, .25)).cara([[u0, 0, 0], [4.4, 0, 0], [4.4, 0, -D], [u0, 0, -D]], 0, [0, 1, 0]);
      usa(metal); baranda(o, [u0 + 5, 0, -.15], [4.4, 0, -.15], 1, 3, 2);
      usa(prof).cara([[u0, 0, -D], [T, 0, -D], [T, 3.4, -D], [u0, 3.4, -D]], [[0, 0], [T - u0, 0], [T - u0, 3], [0, 3]], [0, 0, 1]);
      usa(estilo(0xd8d5cc, 0, .8, 0, .4)).cara([[u0, 3.4, 0], [T, 3.4, 0], [T, 3.4, -D], [u0, 3.4, -D]], 0, [0, -1, 0]);
      usa(blancoL).cara([[T, bajo, 0], [T, bajo, -D], [T, 3.4, -D], [T, 3.4, 0]], 0, [-1, 0, 0]); o.cara([[u0, 0, 0], [u0, 0, -D], [u0, 3.4, -D], [u0, 3.4, 0]], 0, [1, 0, 0]);
      for (let k = 0; k <= 5; k++) usa(losa).tubo([u0 + 1 + k * (T - u0 - 2) / 5, bajo * (k > 3 ? 1 : 0), -.9], [u0 + 1 + k * (T - u0 - 2) / 5, 3.4, -.9], .34, .34, 12);
      for (const x of [-14, -7, 0]) { usa(estilo(0xfff0d2, TIPO.luz, .4, 0, .55)).caja(x, 3.34, -3.6, 3, .05, .3, false); }
      // segundo y tercer piso: terrazas profundas con antepecho rojo
      hueco(o, u0, T, 3.9, 7.2, 3.6, prof, losa); hueco(o, u0, T, 7.9, 10.6, 2.8, prof, losa);
      for (const [a, b] of [[3.4, 3.9], [7.2, 7.9], [10.6, 11.6]]) liso(o, losa, u0, T, a, b);
      for (let k = 1; k < 5; k++) usa(losa).caja(u0 + k * (T - u0) / 5, 3.9, -.5, .45, 6.7, .45);
      usa(rojo).caja((u0 + T) / 2, 3.3, .35, T - u0 + .1, 2.25, .75, false); o.caja((u0 + T - 5.4) / 2, 7.1, .3, T - u0 - 5.4, 1.75, .65, false);
      usa(metal); baranda(o, [T - 5.4, 7.95, .05], [T, 7.95, .05], 1.05, 4, 1.4);
      usa(blancoL).caja((u0 + T) / 2, 10.75, .5, T - u0, .5, 1.9, false);
      hueco(o, u0, T, 11.6, 13.9, .7, vid, blancoL); usa(blanco).caja((u0 + Z1) / 2, 13.9, .35, Z1 - u0 + .8, 1.8, .9, false);
    });

    // --- norte y oriente: muros medianeros con pocas ventanas
    const n1 = Math.min(pie(-20, Z0), pie(20, Z0)) - 1.5, B = [[X0, Z0], [10.3, Z0], [10.3, -24.5], [21.2, -24.5], [21.2, Z0], [X1, Z0], [X1, Z1]];
    usa(estilo(0xcfd0cb, TIPO.panel, .7, 0, .03));
    for (let i = 1; i < B.length; i++) { const a = B[i - 1], b = B[i], sur = i === 6; o.cara([[a[0], n1, a[1]], [b[0], n1, b[1]], [b[0], H, b[1]], [a[0], H, a[1]]], 0, sur ? [1, 0, 0] : [0, 0, -1]); }
    o.con(0, 0, Z0 - .02, 180, () => { for (const y of [8.4, 12]) for (const x of [-7, -2, 3, 18, 23]) { usa(vid).caja(x, y, .05, 3.4, 1.5, .1, false); usa(losa).caja(x, y - .14, .1, 3.7, .14, .3, false); } });

    // --- cubierta: terraza, nivel retirado con toldo azul, claraboya en bóveda y equipos
    usa(estilo(0xb5b4ad, TIPO.losas, .92, 0, 0, .8)).tapa([[X0, Z0], [10.3, Z0], [10.3, -24.5], [21.2, -24.5], [21.2, Z0], [X1, Z0], [X1, Z1], [X0, Z1]], H - .25);
    usa(blancoL); for (const [x, z, a, f] of [[1.3, Z1 - .1, X1 - X0, .25], [X0 + .12, .7, .25, Z1 - Z0], [X1 - .12, .7, .25, Z1 - Z0], [-9, Z0 + .12, 38, .25]]) o.caja(x, H - .3, z, a, .85, f);
    const R0 = -23, R1 = 24, zR = 13.6;
    o.con(0, H - .25, 0, 0, () => {
      o.con(0, 0, zR, 0, () => { liso(o, blanco, R0, -18.4, 0, 4.6); hueco(o, -18.4, -15.6, .1, 3.4, .4, vid, blancoL); liso(o, blanco, -18.4, -15.6, 3.4, 4.6); hueco(o, -15.6, 21.5, .1, 3.6, 2.2, prof2(), blancoL); liso(o, blanco, -15.6, 21.5, 3.6, 4.6); liso(o, blanco, 21.5, R1, 0, 4.6); });
      usa(blanco); o.cara([[R0, 0, zR], [R0, 0, -14], [R0, 4.6, -14], [R0, 4.6, zR]], 0, [-1, 0, 0]); o.cara([[R1, 0, zR], [R1, 0, -14], [R1, 4.6, -14], [R1, 4.6, zR]], 0, [1, 0, 0]); o.cara([[R0, 0, -14], [R1, 0, -14], [R1, 4.6, -14], [R0, 4.6, -14]], 0, [0, 0, -1]);
      usa(estilo(0xc6c7c3, TIPO.lamina, .6, .2)).tapa(rect(R0, R1, -14, zR), 4.6);
      usa(blancoL).losa(rect(R0, R1, -14, zR), 4.3, 5.0, .3);
      // toldo azul con sus puntales
      usa(estilo(0x23479f, TIPO.corrugado, .75, 0, .05)).cara([[-14.6, 4.1, zR + .1], [20.6, 4.1, zR + .1], [20.6, 2.75, zR + 4.6], [-14.6, 2.75, zR + 4.6]], [[0, 0], [0, 35], [4.7, 35], [4.7, 0]], [0, 1, .3]);
      o.caja(3, 2.42, zR + 4.6, 35.2, .35, .06, false);
      usa(metal); for (let k = 0; k <= 7; k++) { const x = -14.5 + k * 5; barra(o, x, 0, zR + 4.4, x, 2.8, zR + 4.4, .08); barra(o, x, 1.6, zR + .1, x, 2.8, zR + 4.4, .06); }
      baranda(o, [R0, .3, Z1 - .5], [R1, .3, Z1 - .5], 1, 3, 3);
      const vA = 40;
      usa(estilo(0x7fa3b0, TIPO.cortina, .1, .5, .7, .95)).manto((u, v) => [-20 + u * vA, 4.6 + Math.sin(v * Math.PI) * 3.0, 1 + Math.cos(v * Math.PI) * 6.2], 20, 12, vA, 15);
      usa(blancoL); for (let k = 0; k <= 8; k++) { const x = -20 + k * vA / 8; let q; for (let j = 0; j <= 10; j++) { const a = j / 10 * Math.PI, w = [x, 4.62 + Math.sin(a) * 3.06, 1 + Math.cos(a) * 6.25]; if (q) barra(o, ...q, ...w, .16); q = w; } }
      for (const x of [-20, 20]) o.cara([[x, 4.6, -5.2], [x, 4.6, 7.2], [x, 6.8, 5.2], [x, 7.6, 1]], 0, [x, 0, 0]), o.cara([[x, 4.6, -5.2], [x, 7.6, 1], [x, 6.8, -3.2]], 0, [x, 0, 0]);
      equipos(o, 0, 0, 0, [[-26, -10, 2.5, 1.6, 4], [27, -4, 3.5, 2, 6], [27, 7, 3, 1.7, 4], [15, -21, 5, 2.2, 3]]);
      equipos(o, 0, 0, 4.6, [[-12, -9.5, 4, 1.8, 3], [2, -10, 5, 1.5, 3], [15, -9.5, 4, 2.1, 3]]);
    });
    plazaCivica(o, suelo);
    almacen(o, suelo);
  };
  // Almacén grande al costado oriental de la carrera 10, frente a la plaza: dos pisos de comercio y parqueadero en la cubierta.
  // La huella es de OpenStreetMap; alturas y fachadas son aproximadas
  const ALMACEN = [[2009.3, 365], [1998, 455], [2010.7, 456.6], [2016, 464.5], [2125.9, 479.8], [2150.9, 483.3], [2153, 468.4], [2132, 465.5], [2135.1, 442.9], [2127.3, 441.8], [2132.6, 403.4], [2112.7, 400.7], [2116, 376], [2079.8, 371.1], [2080.1, 368.9], [2025.1, 362], [2024.5, 366.9]];
  HUELLAS_HITOS.push([2050, 375]);
  function almacen(o, suelo) {
    const usa = usar(o), y0 = 6.1, H = 11.4;
    o.lugar(2070, y0, 420, 98);
    const P = aLocal(o, ALMACEN), min = -5.5;
    const crema = estilo(0xd8d2c4, TIPO.panel, .78, 0, .05), blanco = estilo(0xe9e6de, 0, .7, 0, .06), piedra = estilo(0x9f8f7c, TIPO.placa, .85, 0, .05), conc = estilo(0xa9a59b, TIPO.losas, .92, 0, .05), marco = estilo(0x43494b, 0, .5, .4), ocre = estilo(0xc08a3c, TIPO.lamina, .6, .1, .06);
    const vid = estilo(0x32444c, TIPO.cortina, .1, .5, .4, .7), vit = estilo(0x47595d, TIPO.cortina, .08, .5, .8, .9), luz = estilo(0xfff0d2, TIPO.luz, .4, 0, .6), metal = estilo(0xb9bfc0, 0, .4, .5);
    porLados(o, P, (L, i) => {
      const cr10 = i === 0, medio = Math.round(L / 9) >> 1;
      modulos(o, L, 9, suelo, y0, (a, b, g, G, k, n) => {
        const m = b - a, c = (a + b) / 2, pie = clamp(G, -4.6, 3), libre = 4.6 - pie;
        if (m < 4) return liso(o, piedra, a, b, min, 5), liso(o, crema, a, b, 5, H);
        if (libre < 2.4) liso(o, piedra, a, b, min, 5);
        else if (cr10 && k === medio) { // acceso principal: vestíbulo alto con marquesina
          pano(o, blanco, a, b, min, 5, [[.5, pie + .1 - min, m - 1, libre - .1, 2.6, vit, blanco]]);
          usa(marco).caja(c, pie + 2.75, -2.2, m - 1, .22, .5, false); for (let q = 0; q <= 5; q++) o.caja(c - 3 + q * 1.2, pie + .1, -2.4, .08, 2.65, .1, false);
          usa(blanco).caja(c, 4.7, 2.4, m + 5, .4, 5, false); usa(ocre).caja(c, 4.7, 4.95, m + 5, .42, .08, false); for (const x of [a - 1.6, b + 1.6]) usa(metal).tubo([x, g - .4, 4.2], [x, 4.7, 4.2], .15, .13, 10); for (const x of [-3, 0, 3]) usa(luz).caja(c + x, 4.64, 2.4, 1.6, .05, .2, false);
        } else if (k % 5 === 3 && !cr10) { // entrada de vehículos o de carga
          pano(o, piedra, a, b, min, 5, [[1, pie + .02 - min, m - 2, Math.min(3.8, libre - .3), 1.6, estilo(0x5b6163, TIPO.corrugado, .65, .3), marco]]);
        } else { // vitrinas corridas con alero
          pano(o, piedra, a, b, min, 5, [[.45, pie + .5 - min, m - .9, Math.min(3.1, libre - .8), .8, vit, blanco]]);
          usa(marco).caja(c, Math.min(pie + 3.8, 4.6), .55, m, .18, 1.2, false); usa(estilo([0x8c3f34, 0x2f6a72, 0x3f5f8a, 0x54713f, 0xc98f36][(i * 3 + k) % 5], 0, .55, 0, .3)).caja(c, Math.min(pie + 3.2, 4.1), -.3, m * .45, .45, .08, false);
        }
        // piso alto: franjas de vidrio entre paneles y tramos de celosía
        const t = rnd(i * 5.1 + k * 3.3);
        if (cr10 && Math.abs(k - medio) < 2) pano(o, blanco, a, b, 5, H + 1.6, [[.5, .7, m - 1, 5.2, .7, vid, marco]], .5);
        else if (t < .55) pano(o, crema, a, b, 5, H, [[1, 1.6, m - 2, 2.2, .35, vid, marco]]);
        else { liso(o, crema, a, b, 5, H); if (t > .75) { usa(ocre); for (let x = a + .8; x < b - .7; x += .62) o.caja(x, 5.7, .2, .12, 4.6, .3, false); } }
      });
      usa(blanco).caja(L / 2, 4.75, .16, L, .5, .4, false).caja(L / 2, H, .12, L + .3, 1.1, .5, false);
    });
    // cubierta de parqueo: placa, líneas, faroles, rampa cubierta y cuartos de equipos
    usa(conc).tapa(P, H + .02);
    const linea = estilo(0xe0ded4, 0, .85); usa(linea);
    for (let z = -44; z <= 44; z += 17.6) for (let x = -62; x <= 62; x += 2.6) if ([[x, z - 5.2], [x, z + 5.2]].every(q => adentro(P, q[0] - 1.5, q[1]) && adentro(P, q[0] + 1.5, q[1]))) o.cara([[x - .06, H + .05, z - 5], [x + .06, H + .05, z - 5], [x + .06, H + .05, z + 5], [x - .06, H + .05, z + 5]], 0, [0, 1, 0]);
    for (let z = -44; z <= 44; z += 17.6) for (let x = -52; x <= 60; x += 26) if (adentro(P, x, z) && adentro(P, x + 2, z + 2)) { usa(metal).tubo([x, H, z], [x, H + 6, z], .11, .08, 7).caja(x, H + 5.95, z, 1.7, .12, .4, false); usa(luz).caja(x, H + 5.9, z, 1.4, .05, .3, false); }
    equipos(o, 0, 0, H, [[-48, 9, 9, 3.2, 7], [20, -26, 7, 3, 6], [44, 9, 5, 2, 8]]);
  }
  const prof2 = () => estilo(0x2b3a40, TIPO.cortina, .1, .5, .7, .85);

  // Plaza cívica: explanada circular a nivel, graderías en abanico hacia la carrera 10 y escaleras a las calles 16 y 17.
  // La forma sigue fotografías y los árboles, OpenStreetMap; los niveles y la lámina de agua son aproximados.
  DESPEJE_HITOS.push([1982, 416.2, 2]); // deja libre la escalera de la calle 16
  Ciudad.grandes.luces = [[1924, 390, 40], [1974, 455, 40], [1921.5, 452, 40], [1950, 406, 34]]; // lo que alumbran de noche sus torres de reflectores: [x, z, radio]
  function plazaCivica(o, suelo) {
    const usa = usar(o), { x: cx, z: cz, y, r0, filas } = CIVICA;
    const piso = estilo(0xa58d7e, TIPO.losas, .9, 0, .16, .9), ladrillo = estilo(0x94604f, TIPO.adoquin, .92, 0, .12), clara = estilo(0xd9d5c9, 0, .9, 0, .14), conc = estilo(0xa09d94, TIPO.losas, .92, 0, .10, .2), concT = estilo(0xaba79d, TIPO.placa, .9, 0, .12), metal = estilo(0xb9bfc0, 0, .42, .55), pasto = estilo(0x55662f, TIPO.verde, .97);
    o.lugar(0, 0, 0);
    const EXP = [[1917, 377], [1919, 405], [1914.5, 459], [1973, 466.5], [1979.5, 432], [1983, 404], [1981, 380]];
    // explanada: placas rosadas, anillo de ladrillo, radios y arco blancos
    const n = 60, dir = a => [Math.cos(a * GRADO), Math.sin(a * GRADO)], P = (r, a, h = 0) => { const d = dir(a); return [cx + d[0] * r, y + h, cz + d[1] * r]; };
    usa(piso).tapa(EXP, y);
    const banda = (r, w, a0, a1, h) => gira(o, cx, cz, [[r - w / 2, 0], [r + w / 2, 0]], a0, a1, Math.max(4, Math.round((a1 - a0) / 6)), y + h);
    usa(ladrillo); banda(23.5, 6, 0, 360, .012);
    usa(clara); banda(26.7, .32, 0, 360, .022); banda(20.3, .32, 0, 360, .022); banda(10, .32, 0, 360, .022); banda(3, .22, 0, 360, .022);
    for (let a = 0; a < 360; a += 45) { const d = dir(a), l = a % 90 ? 20.2 : 26.6, p = P(3, a, .02), q = P(l, a, .02), w = .13; o.cara([[p[0] - d[1] * w, p[1], p[2] + d[0] * w], [p[0] + d[1] * w, p[1], p[2] - d[0] * w], [q[0] + d[1] * w, q[1], q[2] - d[0] * w], [q[0] - d[1] * w, q[1], q[2] + d[0] * w]], 0, [0, 1, 0]); }
    // zócalo de la explanada hacia las calles más bajas
    usa(conc);
    for (let i = 0; i < EXP.length; i++) { const a = EXP[i], b = EXP[(i + 1) % EXP.length]; o.cara([[a[0], y - 3, a[1]], [b[0], y - 3, b[1]], [b[0], y, b[1]], [a[0], y, a[1]]], 0); }

    // graderías: arcos que suben hacia el norte; donde el andén queda más bajo hay menos filas
    const A0 = 188, A1 = 338, hu = 1.05, techo = 6.55, alza = (techo - y) / filas, pf = [[r0, 0]];
    for (let j = 0; j < filas; j++) pf.push([r0 + j * hu, (j + 1) * alza], [r0 + (j + 1) * hu, (j + 1) * alza]);
    usa(concT); gira(o, cx, cz, pf, A0, A1, 50, y);
    const rF = r0 + filas * hu;
    for (const a of [A0, A1]) for (let j = 0; j < filas; j++) { usa(conc).cara([P(r0 + j * hu, a, 0), P(rF, a, 0), P(rF, a, (j + 1) * alza), P(r0 + j * hu, a, (j + 1) * alza)], 0); }
    for (const a of [203, 228, 253, 273, 298, 323]) { // escaleras blancas que cruzan las gradas, con peldaño intermedio y pasamanos
      const d = dir(a), w = .95, L = (r, s, h) => [cx + d[0] * r - d[1] * s, y + h, cz + d[1] * r + d[0] * s];
      usa(clara);
      for (let j = 0; j < filas; j++) for (const [dr, dh] of [[-hu * .5, .5], [0, 1]]) { const r = r0 + j * hu + dr, h = (j + dh) * alza + .012, r2 = r + hu * .5 + .02; o.cara([L(r, -w, h), L(r, w, h), L(r2, w, h), L(r2, -w, h)], 0, [0, 1, 0]); o.cara([L(r, -w, h - alza * .5 - .01), L(r, w, h - alza * .5 - .01), L(r, w, h), L(r, -w, h)], 0, [-d[0], 0, -d[1]]); for (const s of [-w, w]) o.cara([L(r, s, h - alza * .5), L(r2, s, h - alza * .5), L(r2, s, h), L(r, s, h)], 0); }
      usa(metal); baranda(o, L(r0 - .3, 0, .1), L(rF, 0, filas * alza), .95, 2, 2.2);
    }
    // terraza alta entre las gradas y el andén de la carrera 10
    const borde = [[1913.5, 347.6], [1935, 350.4], [1960, 353.6], [1980, 356.2], [1996, 358.3]], arco = [];
    for (let i = 0; i <= 24; i++) { const p = P(rF, 338 - i * (338 - 196) / 24); arco.push([p[0], p[2]]); }
    const terr = [...borde, [1992.6, 384], ...arco, [1911, 382]], yT = (x, z) => { const t = clamp((z - (343 + (x - 1913.5) * .133)) / 13, 0, 1); return techo * t + (ANDEN10(x) + .33) * (1 - t); };
    // altura del piso en la plaza, para quien aparece a pie en ella: el terreno queda más abajo
    Ciudad.grandes.pisoPlaza = (x, z) => {
      const r = Math.hypot(x - cx, z - cz), a = (Math.atan2(z - cz, x - cx) / GRADO + 360) % 360, abanico = a > A0 && a < A1;
      if (abanico && r >= r0 && r < rF) return y + (Math.floor((r - r0) / hu) + 1) * alza;
      if (r < r0 || adentro(EXP, x, z) && !(abanico && r >= rF)) return y;
      if (x > 1912 && x < 1994 && z < 384 && z > 342 + (x - 1913.5) * .133) return yT(x, z);
    };
    { // piso de la terraza en franjas, para que empalme con el andén inclinado
      const pasos = 9, filasT = [];
      for (let i = 0; i <= 40; i++) {
        const x = 1912 + i * 2.05, zi = 342 + (x - 1913.5) * .133, dx = x - cx, dentroR = rF * rF - dx * dx, zf = dentroR > 0 ? cz - Math.sqrt(dentroR) : 384;
        filasT.push(Array.from({ length: pasos + 1 }, (_, k) => { const z = zi + (Math.min(zf, 384) - zi) * k / pasos; return [x, yT(x, z), z]; }));
      }
      usa(estilo(0x9c8174, TIPO.losas, .9, 0, .16, .9));
      for (let i = 1; i < filasT.length; i++) for (let k = 0; k < pasos; k++) { const a = filasT[i - 1], b = filasT[i]; o.cara([a[k], b[k], b[k + 1], a[k + 1]], 0, [0, 1, 0]); }
      usa(conc); for (const f of [filasT[0], filasT[40]]) for (let k = 0; k < pasos; k++) o.cara([[f[k][0], y - 1.5, f[k][2]], [f[k + 1][0], y - 1.5, f[k + 1][2]], f[k + 1], f[k]], 0);
    }
    // lámina de agua escalonada en el extremo oriental de las gradas
    { const a0 = 341, a1 = 357; usa(conc); gira(o, cx, cz, [[r0 - 1.2, 0], [r0 - 1.2, .42], [r0 - .9, .42], [r0 - .9, .25]], a0, a1, 8, y);
      usa(estilo(0x3f7f86, TIPO.estanque, .06, .1, .1)); const q = [[r0 - .9, .3]]; for (let j = 0; j < 7; j++) q.push([r0 + .6 + j * hu * 1.2, .3 + j * .34], [r0 + .6 + j * hu * 1.2, .3 + (j + 1) * .34]); gira(o, cx, cz, q, a0, a1, 8, y);
      usa(conc); for (const a of [a0, a1]) for (let j = 0; j < 7; j++) o.cara([P(r0 + .6 + j * hu * 1.2, a, 0), P(r0 + .6 + 7 * hu * 1.2, a, 0), P(r0 + .6 + 7 * hu * 1.2, a, .4 + (j + 1) * .34), P(r0 + .6 + j * hu * 1.2, a, .4 + (j + 1) * .34)], 0);
      const rE = r0 + .6 + 7 * hu * 1.2, hE = .3 + 7 * .34; // espalda de concreto, con su remate y la caja de donde brota el agua
      gira(o, cx, cz, [[rE - .16, hE - .1], [rE - .16, hE + .22], [rE + .14, hE + .22], [rE + .14, -3]], a0, a1, 8, y);
      for (const a of [a0, a1]) o.cara([P(rE - .16, a, -3), P(rE + .14, a, -3), P(rE + .14, a, hE + .22), P(rE - .16, a, hE + .22)], 0); }

    // escaleras a las calles, con el nivel real de cada andén
    const baja = (p, q, w) => {
      const a = suelo(...p) + .12, b = y;
      if (Math.abs(a - b) < .5) { // casi a nivel: un tramo de placas en rampa, sin pasamanos que estorbe
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = -(q[1] - p[1]) / l * w / 2, nz = (q[0] - p[0]) / l * w / 2, c = [[p, a, -1], [p, a, 1], [q, b + .015, 1], [q, b + .015, -1]].map(([v, h, s]) => [v[0] + nx * s, h, v[1] + nz * s]);
        usa(concT).cara(c, 0, [0, 1, 0]);
        for (let i = 0; i < 4; i++) { const u = c[i], v = c[(i + 1) % 4]; o.cara([[u[0], u[1] - 1, u[2]], [v[0], v[1] - 1, v[2]], v, u], 0); }
        return;
      }
      escalera(o, [p[0], a, p[1]], [q[0], b, q[1]], w, concT, metal, .16);
    };
    baja([1989.4, 414.8], [1981.4, 413.8], 6); baja([1986, 436], [1978.4, 434.8], 9); baja([1909.4, 398], [1918.4, 399.2], 9); baja([1906, 446], [1915.4, 447.2], 12); baja([1943, 472], [1944.3, 463], 14);
    // bancas de concreto, bolardos y jardineras con pasto en los costados
    usa(conc);
    for (const [ax, az, bx, bz] of [[1980.6, 419.6, 1979.4, 429], [1977.6, 442, 1974.6, 460], [1918.6, 408, 1916.4, 436]]) for (let k = 0; k < 3; k++) { const p = entre2([ax, az], [bx, bz], (k + .15) / 3), q = entre2([ax, az], [bx, bz], (k + .85) / 3); o.viga([p[0], y + .24, p[1]], [q[0], y + .24, q[1]], .5, .48); }
    for (const [x, z] of [[1940.6, 347.2], [1946.4, 348.5], [1952.2, 349], [1959.1, 351], [1963.1, 350.6], [1966.7, 352.1], [1969.9, 351.6], [1974.6, 353.4], [1981, 354]]) { const h = yT(x, z); usa(conc).torno(x, h - .3, z, [[.95, 0], [.95, .62], [.78, .62], [.78, .45]], 12); usa(pasto).torno(x, h - .3, z, [[.78, .5], [0, .58]], 12); }
    // torres de reflectores y toldos blancos de feria en el costado sur
    for (const [x, z, h] of [[1924, 390, yT(1924, 380) - .1], [1974, 455, y], [1921.5, 452, y]]) {
      usa(conc).caja(x, y - .5, z, .9, .9, .9);
      usa(estilo(0x2f5a4c, 0, .5, .4)).tubo([x, y - .2, z], [x, y + 15, z], .19, .12, 10);
      o.losa(rect(x - 1.3, x + 1.3, z - 1.3, z + 1.3), y + 15, y + 15.1, .08); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) barra(o, x, y + 15, z, x + a * 1.3, y + 15, z + b * 1.3, .07);
      for (let k = 0; k < 8; k++) { const g = k * 45 * GRADO; usa(estilo(0x2b2f31, 0, .6, .3)).caja(x + Math.cos(g) * 1.4, y + 15.15, z + Math.sin(g) * 1.4, .4, .5, .4, false); usa(estilo(0xfff1d6, TIPO.luz, .4, 0, .8)).caja(x + Math.cos(g) * 1.62, y + 15.2, z + Math.sin(g) * 1.62, .14, .36, .14, false); }
    }
    for (let k = 0; k < 6; k++) {
      const x = 1926 + k * 5.4, z = 454.6 + k * .7;
      usa(metal); for (const [a, b] of [[-1.45, -1.45], [1.45, -1.45], [1.45, 1.45], [-1.45, 1.45]]) barra(o, x + a, y, z + b, x + a, y + 2.25, z + b, .05);
      usa(estilo(0xeeeeea, 0, .8, 0, .06)); const e = 1.6, t = [x, y + 3.25, z], c = [[x - e, y + 2.2, z - e], [x + e, y + 2.2, z - e], [x + e, y + 2.2, z + e], [x - e, y + 2.2, z + e]];
      for (let i = 0; i < 4; i++) { const p = c[i], q = c[(i + 1) % 4]; o.cara([p, q, t], 0, [0, 1, 0]); o.cara([[p[0], p[1] - .25, p[2]], [q[0], q[1] - .25, q[2]], q, p], 0); }
      usa(estilo([0x8a5a3a, 0x9c7b4a, 0x5f7a5a][k % 3], 0, .8)).caja(x, y, z - .8, 2.4, .8, .7);
    }
  }

  // ---------------------------------------------------------------- piezas de edificios
  // Recorre los lados de un polígono local con un marco por lado: x va de 0 a L y +z mira hacia afuera
  const porLados = (o, P, fn) => {
    const s = signo(P), n = P.length;
    for (let i = 0; i < n; i++) {
      const [p, q] = s > 0 ? [P[(i + 1) % n], P[i]] : [P[i], P[(i + 1) % n]], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (L > .05) o.con(p[0], 0, p[1], Math.atan2(q[1] - p[1], q[0] - p[0]) / GRADO, () => fn(L, i));
    }
  };
  // Parte un lado en módulos y llama fn(x0, x1, terreno, k, n) con la altura del terreno más baja y más alta al pie del módulo
  const modulos = (o, L, paso, suelo, y0, fn) => {
    const n = Math.max(1, Math.round(L / paso)), pie = x => suelo(...o.mundo(x, .6)) - y0;
    for (let k = 0; k < n; k++) { const a = L * k / n, b = L * (k + 1) / n, g = [pie(a), pie((a + b) / 2), pie(b)]; fn(a, b, Math.min(...g), Math.max(...g), k, n); }
  };
  // Paño con vanos: vanos en coordenadas del paño [x, y, ancho, alto, fondo, estilo, estilo del marco]
  const pano = (o, t, x0, x1, y0, y1, vanos, z = 0) => o.con(x0, y0, z, 0, () => { o.t = t; o.muro(x1 - x0, y1 - y0, vanos.map(([x, y, w, h, d, fondo, marco]) => ({ x: x + w / 2, y, w, h, d, fondo, marco }))); });
  // Balcón: losa volada, antepecho de vidrio y pasamanos, en el marco de una fachada
  const balcon = (o, x0, x1, y, d, losa, vidrio, metal, alto = 1.05) => {
    o.t = losa;
    o.cara([[x0, y - .2, d], [x1, y - .2, d], [x1, y, d], [x0, y, d]], 0, [0, 0, 1]);
    o.cara([[x0, y, 0], [x1, y, 0], [x1, y, d], [x0, y, d]], 0, [0, 1, 0]);
    o.cara([[x0, y - .2, 0], [x1, y - .2, 0], [x1, y - .2, d], [x0, y - .2, d]], 0, [0, -1, 0]);
    for (const [x, e] of [[x0, -1], [x1, 1]]) o.cara([[x, y - .2, 0], [x, y - .2, d], [x, y, d], [x, y, 0]], 0, [e, 0, 0]);
    o.t = vidrio;
    const e = .05;
    o.cara([[x0 + e, y, d - e], [x1 - e, y, d - e], [x1 - e, y + alto, d - e], [x0 + e, y + alto, d - e]], 0, [0, 0, 1]);
    for (const [x, s] of [[x0 + e, -1], [x1 - e, 1]]) o.cara([[x, y, 0], [x, y, d - e], [x, y + alto, d - e], [x, y + alto, 0]], 0, [s, 0, 0]);
    o.t = metal;
    o.cara([[x0, y + alto, d], [x1, y + alto, d], [x1, y + alto, d - .1], [x0, y + alto, d - .1]], 0, [0, 1, 0]);
    o.cara([[x0, y + alto - .06, d], [x1, y + alto - .06, d], [x1, y + alto, d], [x0, y + alto, d]], 0, [0, 0, 1]);
  };
  // Seto recortado con lomo irregular: a a lo largo de x, h de alto y f de fondo
  const seto = (o, x, y, z, a, h, f, k = 0) => {
    const n = Math.max(2, Math.round(a / 1.3));
    o.pintar(k ? 0x586a34 : 0x3f5a2c, TIPO.verde, .97, 0, .02, .9);
    o.trama(reparte(0, 1, n).map((t, i) => {
      const e = i === 0 || i === n ? .72 : .9 + .2 * rnd(x + i * 1.7), H = h * e, w = f / 2 * (i === 0 || i === n ? .8 : .94 + .14 * rnd(z + i)), X = x + (t - .5) * a;
      return [[X, y, z - w * .9], [X, y + H * .62, z - w], [X, y + H, z - w * .55], [X, y + H, z + w * .55], [X, y + H * .62, z + w], [X, y, z + w * .9]];
    }), true);
  };
  // Bus intermunicipal genérico: 11 m, largo en x, frente hacia +x. Simulado, sin empresa
  function bus(o, color, franja) {
    const pint = estilo(color, 0, .38, .12, .05), fr = estilo(franja, 0, .4, .1, .05), vid = estilo(0x1b2328, 0, .08, .5), neg = estilo(0x191a1b, 0, .85), cr = estilo(0xc7cbcc, 0, .3, .7);
    const sec = (x, w, b, t) => [[x, b, -w], [x, b + 1.15, -w - .03], [x, t - .5, -w], [x, t - .08, -w + .22], [x, t, -w + .5], [x, t, w - .5], [x, t - .08, w - .22], [x, t - .5, w], [x, b + 1.15, w + .03], [x, b, w]];
    o.t = pint; o.trama([sec(-5.5, 1.18, .55, 3.28), sec(-5.3, 1.25, .38, 3.42), sec(4.9, 1.25, .38, 3.42), sec(5.35, 1.22, .42, 3.25), sec(5.5, 1.14, .55, 2.5)], true);
    for (const s of [-1, 1]) {
      o.t = vid; o.cara([[-4.9, 1.75, s * 1.29], [4.7, 1.75, s * 1.29], [4.7, 2.85, s * 1.27], [-4.9, 2.85, s * 1.27]], 0, [0, 0, s]);
      o.t = pint; for (let x = -3.4; x < 4.6; x += 1.55) o.cara([[x, 1.75, s * 1.30], [x + .07, 1.75, s * 1.30], [x + .07, 2.85, s * 1.285], [x, 2.85, s * 1.285]], 0, [0, 0, s]);
      o.t = fr; o.cara([[-5.3, .75, s * 1.288], [1.5, .75, s * 1.288], [3.1, 1.6, s * 1.291], [-5.3, 1.6, s * 1.291]], 0, [0, 0, s]);
      o.t = neg; for (const x of [-3.2, 3.35]) o.tubo([x, .5, s * 1.0], [x, .5, s * 1.3], .5, .5, 14, true);
      o.t = cr; for (const x of [-3.2, 3.35]) o.tubo([x, .5, s * 1.27], [x, .5, s * 1.32], .26, .22, 10, true);
      o.t = neg; o.caja(5.5, 2.0, s * 1.5, .1, .5, .26, false); barra(o, 5.2, 2.6, s * 1.2, 5.5, 2.45, s * 1.5, .05);
      o.pintar(0xf4f2e6, TIPO.luz, .2, 0, .25).caja(5.48, .85, s * .85, .06, .22, .42, false); o.pintar(0xb3271f, TIPO.luz, .3, 0, .2).caja(-5.5, 1.0, s * .95, .05, .4, .2, false);
    }
    o.t = vid; o.cara([[5.53, 1.45, -1.08], [5.53, 1.45, 1.08], [5.40, 2.95, 1.10], [5.40, 2.95, -1.10]], 0, [1, 0, 0]); o.cara([[-5.52, 2.0, -.95], [-5.52, 2.0, .95], [-5.47, 2.9, .95], [-5.47, 2.9, -.95]], 0, [-1, 0, 0]);
    o.t = vid; o.cara([[4.0, .5, 1.295], [4.95, .5, 1.295], [4.95, 2.8, 1.275], [4.0, 2.8, 1.275]], 0, [0, 0, 1]);
    o.t = pint; o.caja(-1.5, 3.4, 0, 3.2, .26, 1.7);
  }
  // Farol o poste sencillo de jardín
  const poste = (o, x, y, z, h = 4.2) => { o.pintar(0x3d4446, 0, .5, .4).tubo([x, y, z], [x, y + h, z], .06, .045, 7).caja(x, y + h - .05, z, .5, .1, .5, false); o.pintar(0xfff0d2, TIPO.luz, .4, 0, .85).caja(x, y + h - .09, z, .4, .05, .4, false); };

  // ---------------------------------------------------------------- Parque Arboleda
  // Huella de OpenStreetMap; fachada, terrazas y niveles de sótano aproximados
  const ARBOLEDA = [[2925.6, 761], [2926.2, 756.2], [2944, 758], [2943, 769], [2946.2, 797.2], [2946.4, 838], [2948.8, 872.4], [2945.6, 897.6], [2944.2, 909.8], [2938.6, 919.4], [2924.2, 917.6], [2925.8, 908], [2910.2, 906.2], [2909, 916], [2876.4, 912], [2882.4, 834.8], [2880.8, 803.8], [2870.2, 794.4], [2845.2, 792], [2848, 766], [2853.2, 753.4]];
  Ciudad.grandes.parqueArboleda = function (o, suelo) {
    const usa = usar(o), y0 = 46.25, H = 14.2;
    o.lugar(2910, y0, 836, 90);
    const P = aLocal(o, ARBOLEDA), min = Math.min(...ARBOLEDA.map(q => suelo(...q))) - y0 - 1.6;
    const piedra = estilo(0xcdbd9e, TIPO.placa, .82, 0, .05), blanco = estilo(0xe6e3da, 0, .7, 0, .05), conc = estilo(0xa8a49a, TIPO.losas, .92, 0, .04), bronce = estilo(0x6d5038, TIPO.lamina, .55, .25, .06), madera = estilo(0x9a6a42, TIPO.corrugado, .75, 0, .08);
    const vid = estilo(0x3d5158, TIPO.cortina, .1, .55, .35, .8), vidT = estilo(0x46585c, TIPO.cortina, .1, .5, .7, .85), osc = estilo(0x17191a, 0, .95), marco = estilo(0x4b5052, 0, .5, .4), claro = estilo(0x9fb4b2, 0, .1, .35, .03), metal = estilo(0xb9bfc0, 0, .4, .5), piso = estilo(0xb9b3a6, TIPO.placa, .85, 0, .1);
    porLados(o, P, (L, i) => {
      const portal = i === 12; // el entrante del costado sur, por donde se entra a pie
      if (portal) return;
      modulos(o, L, 8.4, suelo, y0, (a, b, g, G, k, n) => {
        const m = b - a, az = rnd(i * 13 + k * 3.7), chico = m < 5.5;
        // sótanos de parqueo a la vista donde la calle baja: muro con ranuras de ventilación
        if (g < .1) {
          const v = [];
          if (!chico) for (let y = -4.1; y > g - .6; y -= 3.6) if (y + .9 > G + .3) v.push([.7, y + .9 - min, m - 1.4, 1.5, .7, osc, conc]);
          pano(o, conc, a, b, min, 0, v);
          usa(marco); for (const [x, y, w] of v) for (let q = 1; q < 4; q++) barra(o, a + x, y + min + q * .375, -.12, a + x + w, y + min + q * .375, -.12, .06, .2);
        }
        // piso de almacenes: vitrinas retrocedidas entre columnas
        if (!chico && G < 1.1 && g > -3.2) {
          pano(o, piedra, a, b, 0, 4.4, [[.55, .12, m - 1.1, 3.5, 1.1, vidT, blanco]]);
          usa(estilo([0x8c3f34, 0x2f6a72, 0xd4cdbd, 0x54713f, 0x7a5a86, 0xc98f36][(i * 5 + k) % 6], 0, .55, 0, .35)).caja((a + b) / 2, 3.0, -.62, m * .42, .55, .08, false);
        } else pano(o, piedra, a, b, 0, 4.4, chico ? [] : [[.8, 1.5, m - 1.6, 1.9, .3, vid, marco]]);
        // dos pisos altos: terrazas con jardineras, muro de vidrio con aletas o paño de piedra con ranuras
        const tipo = chico ? 0 : az < .36 ? 1 : az < .66 ? 2 : 0;
        if (tipo === 1) {
          pano(o, blanco, a, b, 4.4, H - 1.2, [[.3, .5, m - .6, 3.6, 2.7, vidT, blanco], [.3, 4.75, m - .6, 3.4, 2.7, vidT, blanco]]);
          for (const y of [4.9, 9.15]) { usa(blanco).caja((a + b) / 2, y, .25, m - .7, .5, .75, false); seto(o, (a + b) / 2, y + .5, .22, m - 1, .38 + az * .3, .5, k & 1); }
          usa(madera).cara([[a + .3, 8.49, 0], [b - .3, 8.49, 0], [b - .3, 8.49, -2.7], [a + .3, 8.49, -2.7]], 0, [0, -1, 0]);
        } else if (tipo === 2) {
          pano(o, blanco, a, b, 4.4, H - 1.2, [[.25, .4, m - .5, 8.0, .5, vid, marco]]);
          usa(bronce); for (let q = 0; q <= 5; q++) o.caja(a + .3 + q * (m - .6) / 5, 4.8, .1, .1, 8, .55, false);
        } else pano(o, piedra, a, b, 4.4, H - 1.2, m < 3.4 ? [] : [[m * .24, 1.0, .8, 6.8, .45, vid, marco], [m * .62, 1.0, .8, 6.8, .45, vid, marco]]);
      });
      // marquesina corrida y cornisa
      const alto = suelo(...o.mundo(L / 2, 1)) - y0;
      if (alto < 2.4) { usa(bronce).caja(L / 2, 4.25, .75, L + .2, .32, 1.6, false); usa(estilo(0xfff0d2, TIPO.luz, .4, 0, .4)).caja(L / 2, 4.2, 1.1, L - 1, .05, .14, false); }
      usa(blanco).caja(L / 2, H - 1.2, .25, L + .5, 1.5, .7, false);
    });
    // acceso: atrio de vidrio de tres pisos, marquesina de madera sobre columnas en árbol y gradas hacia la avenida
    porLados(o, P, (L, i) => {
      if (i !== 12) return;
      pano(o, blanco, 0, L, min, H - 1.2, [[.4, -min, L - .8, H - 2.2, .8, estilo(0x3f585e, TIPO.cortina, .08, .55, .95, .95), marco]]);
      usa(marco); for (let k = 0; k <= 4; k++) o.caja(L * .5 - 4.4 + k * 2.2, 0, -.7, .1, 2.6, .12, false); o.caja(L * .5, 2.6, -.4, 9.4, .22, .9, false);
      usa(estilo(0x20282b, 0, .1, .5)).caja(L * .5, .05, -.74, 8.6, 2.5, .06, false);
      usa(madera).cara([[-.2, 6.0, -.4], [L + .2, 6.0, -.4], [L + 1.5, 6.9, 13.5], [-1.5, 6.9, 13.5]], 0, [0, -1, 0]);
      usa(blanco).cara([[-.2, 6.35, -.4], [L + .2, 6.35, -.4], [L + 1.5, 7.25, 13.5], [-1.5, 7.25, 13.5]], 0, [0, 1, 0]);
      o.cara([[-1.5, 6.9, 13.5], [L + 1.5, 6.9, 13.5], [L + 1.5, 7.25, 13.5], [-1.5, 7.25, 13.5]], 0, [0, 0, 1]); for (const [x, X] of [[-.2, -1.5], [L + .2, L + 1.5]]) o.cara([[x, 6, -.4], [X, 6.9, 13.5], [X, 7.25, 13.5], [x, 6.35, -.4]], 0, [X, 0, 0]);
      for (const x of [2.6, L - 2.6]) { usa(bronce).tubo([x, -2, 10.8], [x, 3.4, 10.8], .2, .17, 10); for (const [e, f] of [[-2, -3], [2, -3], [-2, 2], [2, 2]]) o.tubo([x, 3.3, 10.8], [x + e, 6.72 + f * .06, 10.8 + f], .12, .08, 7); }
      usa(estilo(0xfff0d2, TIPO.luz, .4, 0, .7)); for (let k = 0; k < 8; k++) o.caja(1.6 + (k % 4) * (L - 3.2) / 3, 6.2 + (k > 3 ? .45 : 0), k > 3 ? 8 : 2.5, .35, .05, .35, false);
      usa(piso).cara([[0, .02, 0], [L, .02, 0], [L, .02, 5.4], [0, .02, 5.4]], 0, [0, 1, 0]);
      const pg = suelo(...o.mundo(L / 2, 9.4)) - y0 + .1;
      if (pg < -.1) escalera(o, [L / 2, pg, 9.4], [L / 2, 0, 5.4], L - .2, piso, metal, .16);
    });
    // plazoleta de acceso sobre la avenida, con jardineras, bancas y postes
    usa(estilo(0x9b9a95, TIPO.losas, .92, 0, 0, .3)).tapa(P, H - .9);
    // cubierta: lucernarios, terraza ajardinada y equipos
    for (const [x, z, a, f] of [[4, -30, 12, 34], [2, 30, 14, 44]]) {
      usa(estilo(0x7f9fa8, TIPO.cortina, .1, .5, .75, .95)).con(x, H - .5, z, 90, () => o.manto((u, v) => [(u - .5) * f, Math.sin(v * Math.PI) * 3, Math.cos(v * Math.PI) * a / 2], 16, 10, f, a * 1.3));
      usa(blanco).losa(rect(x - a / 2, x + a / 2, z - f / 2, z + f / 2), H - .9, H + .1, .4);
      usa(marco); for (let k = 0; k <= 6; k++) { let q; for (let j = 0; j <= 8; j++) { const g = j / 8 * Math.PI, w = [x + Math.cos(g) * (a / 2 + .04), H - .48 + Math.sin(g) * 3.05, z - f / 2 + k * f / 6]; if (q) barra(o, ...q, ...w, .12); q = w; } }
      for (const s of [-1, 1]) { const Z = z + s * f / 2, q = [[x + a / 2, H - .5, Z]]; for (let j = 1; j <= 8; j++) q.push([x + Math.cos(j / 8 * Math.PI) * a / 2, H - .5 + Math.sin(j / 8 * Math.PI) * 3, Z]); usa(vidT); for (let j = 1; j < 8; j++) o.cara([q[0], q[j], q[j + 1]], 0, [0, 0, s]); }
    }
    equipos(o, 0, 0, H - .9, [[22, -50, 7, 2.4, 5], [-20, 50, 8, 2.4, 5], [27, 14, 5, 2, 9], [-14, 0, 4, 1.6, 4], [27, 40, 5, 2, 5], [20, -62, 4, 1.8, 6], [-40, -62, 8, 2.2, 5]]);
    o.lugar(0, 0, 0);
    usa(estilo(0xa9a294, TIPO.placa, .88, 0, .12));
    pisoEn(o, Ciudad.grandes.ciudad, [[2876, 911.5], [2909.2, 915.6], [2910.4, 906.6], [2925.6, 908.4], [2924, 917.2], [2939, 919], [2944.6, 909.6], [2947.6, 910], [2947.2, 924.6], [2918, 921.8], [2875.6, 917.4]], .13);
    for (const [x, z, a, g] of [[2884, 916, 9, 7], [2898, 917.8, 9, 7], [2931, 921.4, 8, 7], [2942, 921.6, 5, 7]]) o.con(x, suelo(x, z), z, g, () => { usa(conc).caja(0, -.6, 0, a, 1.15, 1.7); seto(o, 0, .5, 0, a - .3, .45, 1.4, a > 8 ? 0 : 1); usa(madera).caja(0, .45, 1.05, a * .7, .08, .5, false); });
    for (const [x, z] of [[2891, 918], [2907, 919.6], [2929, 922.6], [2944, 923]]) poste(o, x, suelo(x, z), z);
  };

  // ---------------------------------------------------------------- Unicentro
  // Alturas, accesos y parqueaderos aproximados
  const UNI = [[-3661.4, 731.8], [-3673.4, 702], [-3629.6, 660.6], [-3508, 634.2], [-3394, 575], [-3331.4, 536.6], [-3308.6, 578.8], [-3358, 640], [-3372, 697.6], [-3402, 696.2], [-3431, 649.6], [-3505, 691], [-3581, 722.8]];
  PLANOS.push({ p: UNI, borde: 52, y: (x, z) => -93.55 }, { p: [[-3514, 716], [-3630, 775], [-3611, 796], [-3502, 738]], borde: 22, y: () => -93.9 }, { p: [[-3471, 693], [-3451, 683], [-3414, 749], [-3435, 760]], borde: 18, y: () => -93.9 });
  Ciudad.grandes.unicentro = function (o, suelo, poli) {
    const usa = usar(o), y0 = -93.35, H = 12.2;
    o.lugar(-3486.4, y0, 669.6, 69.3);
    const P = aLocal(o, poli), min = -4;
    const crema = estilo(0xe0d9c9, TIPO.panel, .78, 0, .05), terra = estilo(0xb5653f, TIPO.panel, .8, 0, .05), blanco = estilo(0xeae7de, 0, .7, 0, .06), conc = estilo(0xa8a49a, TIPO.losas, .92, 0, .04), marco = estilo(0x4b5052, 0, .5, .4);
    const vid = estilo(0x33454f, TIPO.cortina, .1, .5, .35, .7), vidT = estilo(0x44565b, TIPO.cortina, .1, .5, .75, .8), claro = estilo(0x7f9fa8, TIPO.cortina, .1, .5, .8, .95);
    const metal = estilo(0xb9bfc0, 0, .4, .5), luz = estilo(0xfff0d2, TIPO.luz, .4, 0, .5);
    let portales = 0;
    porLados(o, P, (L, i) => {
      if (L < 4) { liso(o, crema, 0, L, min, H); usa(terra).caja(L / 2, H, .1, L + .3, 1, .5, false); return; }
      const largo = L > 36, medio = Math.floor(Math.round(L / 9) / 2);
      modulos(o, L, 9, suelo, y0, (a, b, g, G, k, n) => {
        const m = b - a, az = rnd(i * 7.3 + k * 2.1), c = (a + b) / 2;
        if (largo && k === medio && portales < 7) { // portal de acceso: marco alto con arco y marquesina curva
          portales++;
          pano(o, blanco, a, b, min, H + 2.6, [[1.1, .05 - min, m - 2.2, 9.4, 2.2, estilo(0x3f585e, TIPO.cortina, .08, .55, .95, .95), blanco]], .9);
          for (const x of [a, b]) o.t = blanco, o.cara([[x, min, 0], [x, min, .9], [x, H + 2.6, .9], [x, H + 2.6, 0]], 0, [x === a ? -1 : 1, 0, 0]);
          o.cara([[a, H + 2.6, .9], [b, H + 2.6, .9], [b, H + 2.6, -3], [a, H + 2.6, -3]], 0, [0, 1, 0]);
          usa(terra).caja(c, H + .3, .95, m * .62, 1.3, .14, false);
          usa(marco).caja(c, 2.7, -.9, m - 2.2, .25, .6, false); for (let q = 0; q <= 4; q++) o.caja(c - 2.6 + q * 1.3, 0, -1.2, .08, 2.7, .1, false); usa(estilo(0x20282b, 0, .1, .5)).caja(c, .05, -1.25, 5.2, 2.6, .05, false);
          usa(metal).manto((u, v) => [a - 1 + (m + 2) * u, 4.3 + Math.sin(u * Math.PI) * 1.1, .9 + v * 5], 10, 2, m + 2, 5); usa(blanco).manto((u, v) => [a - 1 + (m + 2) * u, 4.12 + Math.sin(u * Math.PI) * 1.1, .9 + v * 5], 10, 2, m + 2, 5);
          for (const x of [a - .3, b + .3]) usa(metal).tubo([x, g - .5, 5.2], [x, 4.4, 5.2], .16, .13, 9);
          usa(luz).caja(c, 4.9, 2.6, m * .6, .05, .2, false);
          usa(estilo(0xa9a294, TIPO.placa, .88, 0, .12)).caja(c, g - .6, 4.4, m + 5, .75 - g > .3 ? .75 : .72, 8);
          return;
        }
        if (az < .52) { // almacenes con vitrina y piso alto cerrado
          pano(o, crema, a, b, min, H, [[.6, .1 - min, m - 1.2, 3.6, 1.0, vidT, blanco], ...(az < .3 ? [[1.2, 6.2 - min, m - 2.4, 3.0, .35, vid, marco]] : [])]);
          usa(estilo([0x8c3f34, 0x2f6a72, 0x3f5f8a, 0x54713f, 0xc98f36][(i * 3 + k) % 5], 0, .55, 0, .3)).caja(c, 3.0, -.5, m * .4, .5, .08, false);
          usa(terra).caja(c, 4.2, .6, m, .28, 1.4, false);
        } else if (az < .76) { // pilastras con vidrio alto
          pano(o, crema, a, b, min, H, [[1.0, .4 - min, m - 2, 8.8, .5, vid, marco]]);
          usa(blanco); for (const x of [a + .45, b - .45]) o.caja(x, min, .15, .8, H - min, .5);
        } else { // muro ciego con jardinera y enredadera
          liso(o, crema, a, b, min, H); usa(terra).caja(c, 7.6, .06, m, .35, .16, false);
          if (g > -1.2 && G < 1.2) { usa(conc).caja(c, g - .4, .75, m - 1.4, .95, 1.1); seto(o, c, g + .5, .72, m - 1.7, .5 + az * .4, .85, k & 1); }
        }
      });
      usa(terra).caja(L / 2, H, .12, L + .4, 1.05, .6, false); usa(blanco).caja(L / 2, H + 1.05, .2, L + .5, .16, .8, false);
    });
    usa(estilo(0xa3a29d, TIPO.corrugado, .75, .15)).tapa(P, H - .2);
    for (let x = -180; x < 180; x += 13) { // claraboya central por tramos, con sus arcos
      let s = 0, k = 0;
      for (let z = -70; z <= 70; z += 4) if (adentro(P, x + 6, z)) { s += z; k++; }
      if (k < 7) continue;
      const z = s / k;
      usa(claro).manto((u, v) => [x + u * 12.6, H + .3 + Math.sin(v * Math.PI) * 2.8, z + Math.cos(v * Math.PI) * 5], 4, 9, 12.6, 14);
      usa(blanco).losa(rect(x, x + 12.6, z - 5, z + 5), H - .2, H + .5, .3);
      for (const X of [x, x + 6.3]) { let q; for (let j = 0; j <= 8; j++) { const g = j / 8 * Math.PI, w = [X, H + .32 + Math.sin(g) * 2.84, z + Math.cos(g) * 5.04]; if (q) barra(o, ...q, ...w, .14); q = w; } }
      if (rnd(x) > .3) equipos(o, x, z, H - .2, [[4, 14, 4, 1.8, 3], [2, -15, 5, 1.6, 3]].filter(e => adentro(P, x + e[0], z + e[1])));
    }
    // parqueaderos del costado sur: pavimento, líneas y árboles en las islas
    o.lugar(0, 0, 0);
    for (const [p, a, b, n] of [[[[-3512.4, 716.6], [-3628.4, 776.6], [-3610.6, 794.4], [-3501, 736.4]], [-3505, 728], [-3617, 787], 42], [[[-3470.6, 694.4], [-3452, 685], [-3416, 749.8], [-3435, 758.6]], [-3459.5, 692], [-3426, 752.6], 22]]) {
      usa(estilo(0x5b5b5a, TIPO.liso, .95, 0, 0, .6)); pisoEn(o, Ciudad.grandes.ciudad, p, .12);
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
      usa(estilo(0xdedcd2, 0, .85));
      for (let k = 0; k <= n; k++) for (const s of [-1, 1]) { const q = [a[0] + ux * l * k / n, a[1] + uz * l * k / n], e = [q[0] - uz * s * 5, q[1] + ux * s * 5]; if (Ciudad.grandes.ciudad.edificioEn(...e) < 0) o.cara([[q[0] - ux * .06, suelo(...q) + .15, q[1] - uz * .06], [q[0] + ux * .06, suelo(...q) + .15, q[1] + uz * .06], [e[0] + ux * .06, suelo(...e) + .15, e[1] + uz * .06], [e[0] - ux * .06, suelo(...e) + .15, e[1] - uz * .06]], 0, [0, 1, 0]); }
      for (let k = 0; k <= 3; k++) { const q = entre2(a, b, k / 3), y = suelo(...q); usa(conc).torno(q[0], y - .2, q[1], [[1.1, 0], [1.1, .42], [.9, .42], [.9, .3]], 10); o.pintar(0x55662f, TIPO.verde, .97).torno(q[0], y - .2, q[1], [[.9, .32], [0, .4]], 10); }
    }
  };

  // ---------------------------------------------------------------- Terminal de Transportes
  // Huella y vías internas de OpenStreetMap; no se consiguieron fotos: la arquitectura, los andenes y las bahías son aproximados
  const TERMINAL = [[1890.2, 1392.8], [1897.8, 1414.6], [1914.4, 1425.6], [1913.6, 1429.8], [1869.6, 1444.2], [1859, 1459.4], [1864, 1521], [1847.4, 1522.2], [1832, 1513.2], [1810, 1514.8], [1800.8, 1423.8]];
  HUELLAS_HITOS.push([1845, 1428]);
  FANTASMAS.push([1835, 1523], [1810, 1518], [1800, 1528]); // buses vistos desde el aire, en el patio
  const nivelT = z => 6.95 + (z - 1460) * .012;
  PLANOS.push({ p: [[1893, 1388], [1917, 1424], [1916, 1433], [1872, 1448], [1866, 1462], [1872, 1545], [1852, 1555], [1800, 1552], [1791, 1440], [1797, 1418]], borde: 34, y: (x, z) => nivelT(z) });
  Ciudad.grandes.terminal = function (o, suelo) {
    const usa = usar(o), y0 = 7.25, H = 8.6;
    o.lugar(1845, y0, 1460, 84.3);
    const P = aLocal(o, TERMINAL), min = -3;
    const conc = estilo(0xb4b0a6, TIPO.losas, .9, 0, .06), ladr = estilo(0xa8664a, TIPO.ladrillo, .92, 0, .04), blanco = estilo(0xe2dfd5, 0, .75, 0, .06), marco = estilo(0x474c4e, 0, .5, .4), piso = estilo(0xaaa598, TIPO.placa, .85, 0, .14), lam = estilo(0xb9bdbc, TIPO.corrugado, .6, .25, .03), metal = estilo(0x4a5f77, 0, .5, .35), amar = estilo(0xd8a51c, 0, .75);
    const vid = estilo(0x3a4b52, TIPO.cortina, .1, .5, .55, .7), luz = estilo(0xfff3dc, TIPO.luz, .4, 0, .75);
    porLados(o, P, (L, i) => {
      const norte = i === 10, anden = i === 9 || i === 7 || i === 6 || i === 8;
      modulos(o, L, 7.2, suelo, y0, (a, b, g, G, k, n) => {
        const m = b - a, c = (a + b) / 2;
        if (m < 3) return liso(o, conc, a, b, min, H);
        if (norte) { // vestíbulo de acceso: vidrio alto entre columnas
          const puerta = k % 4 === 2;
          pano(o, blanco, a, b, min, H, [[.35, .05 - min, m - .7, 7.0, 1.3, estilo(0x3f565c, TIPO.cortina, .08, .55, .85, .9), blanco]]);
          if (puerta) { usa(marco); for (let q = 0; q <= 4; q++) o.caja(c - 2.4 + q * 1.2, 0, -1.15, .08, 2.5, .1, false); o.caja(c, 2.5, -1.05, 5, .2, .4, false); usa(estilo(0x20282b, 0, .1, .5)).caja(c, .05, -1.2, 4.8, 2.45, .05, false); usa(estilo(0x2f6a9a, 0, .5, 0, .5)).caja(c, 2.75, -.8, 3.6, .6, .1, false); }
        } else if (anden) { // locales y salidas numeradas a los andenes, persianas en concreto arriba
          pano(o, conc, a, b, min, H, [[.5, .05 - min, m - 1, 3.2, 1.6, vid, blanco], [.5, 5.3 - min, m - 1, 2.0, .4, vid, marco]]);
          usa(estilo(0x23527a, 0, .5, 0, .45)).caja(c, 3.5, .12, 1.5, .75, .1, false);
          usa(blanco); numero(o, k + 1, c, 3.62, .2, .5);
        } else {
          pano(o, k % 3 === 1 ? ladr : conc, a, b, min, H, k % 3 === 1 ? [[m * .3, 5.2 - min, m * .4, 1.8, .3, vid, marco]] : [[.7, 1.0 - min, m - 1.4, 2.0, .35, vid, marco], [.7, 5.0 - min, m - 1.4, 2.2, .35, vid, marco]]);
        }
        usa(conc).caja(a, min, .18, .5, H - min, .5);
      });
      usa(blanco).caja(L / 2, H, .3, L + .6, 1.1, 1.0, false); usa(conc).caja(L / 2, 4.3, .2, L, .45, .6, false);
    });
    usa(estilo(0xa09e97, TIPO.losas, .92)).tapa(P, H + .1);
    // naves: bóvedas de lámina con testeros de vidrio y lucernario en la cumbrera
    const nave = (x0, x1, z, r) => {
      usa(lam).manto((u, v) => [x0 + (x1 - x0) * u, H + .7 + Math.sin(v * Math.PI) * r * .52, z + Math.cos(v * Math.PI) * r], 2, 12, x1 - x0, r * 2.4);
      usa(estilo(0x8fb0b8, TIPO.cortina, .1, .4, .7, .95)).manto((u, v) => { const w = .42 + v * .16; return [x0 + 1 + (x1 - x0 - 2) * u, H + .85 + Math.sin(w * Math.PI) * r * .52, z + Math.cos(w * Math.PI) * r]; }, 2, 3, x1 - x0, 3);
      for (const X of [x0, x1]) { const q = [[X, H + .7, z - r], [X, H + .7, z + r]]; for (let j = 1; j < 10; j++) q.push([X, H + .7 + Math.sin(j / 10 * Math.PI) * r * .5, z + Math.cos(j / 10 * Math.PI) * r]); usa(vid); for (let j = 1; j < q.length - 1; j++) o.cara([q[0], q[j], q[j + 1]], 0, [X === x0 ? -1 : 1, 0, 0]); }
      usa(conc); for (const s of [-1, 1]) o.caja((x0 + x1) / 2, H + .1, z + s * r, x1 - x0, .7, .5);
    };
    for (let k = 0; k < 5; k++) nave(-39 + (k > 3 ? 4 : 0), k < 2 ? 44 : 12, -24 + k * 16.4, 7.6);
    equipos(o, 0, 0, H + .1, [[30, 6, 5, 1.8, 4], [18, 30, 4, 2, 5], [24, -39, 6, 1.6, 3]]);

    // marquesina y escalinata del acceso norte
    porLados(o, P, (L, i) => {
      if (i !== 10) return;
      usa(blanco).caja(L / 2, 4.9, 4.2, L * .86, .45, 7.6, false); usa(lam).caja(L / 2, 5.35, 4.2, L * .87, .08, 7.7, false);
      for (let k = 0; k <= 7; k++) { const x = L * .1 + k * L * .8 / 7, g = suelo(...o.mundo(x, 6.6)) - y0; usa(metal).tubo([x, g - .4, 6.6], [x, 4.95, 6.6], .19, .16, 10); usa(luz).caja(x + 4, 4.86, 3.2, 2.6, .05, .25, false); }
      const g = suelo(...o.mundo(L * .5, 8)) - y0 + .12;
      usa(piso).caja(L / 2, min, 2.6, L * .9, -min + .05, 5.2);
      if (g < -.1) { usa(piso); const n = Math.max(1, Math.round(-g / .16)), xs = [L * .05, L * .95], q = [[5.2, .05]]; for (let k = 0; k < n; k++) q.push([5.2 + k * .34, .05 - (k + 1) * (.05 - g) / n], [5.2 + (k + 1) * .34, .05 - (k + 1) * (.05 - g) / n]); corre(o, q, xs, () => 0); usa(metal); for (let k = 0; k <= 4; k++) baranda(o, [L * (.05 + k * .225), .05, 5.2], [L * (.05 + k * .225), g, 5.2 + n * .34], .95, 2, 1.4); }
    });

    // andenes del costado occidental: cubierta en voladizo, plataforma alta con borde amarillo, bahías en espina y buses
    const colores = [[0xe9e9e4, 0x2e7d4f], [0xf0efe9, 0x2b5b9a], [0xd9a52a, 0x8a2f2a], [0xe6e4dd, 0xb2432f], [0xdfe3e6, 0x3a3f7a], [0x3f7f63, 0xe6e4dc]];
    porLados(o, P, (L, i) => {
      if (i === 9) {
        const pie = x => suelo(...o.mundo(x, 5)) - y0, F = 4.2;
        usa(piso).caja(L / 2, min, F / 2, L - 1, -min + .05, F); usa(amar).cara([[.6, .062, F - .45], [L - .6, .062, F - .45], [L - .6, .062, F - .1], [.6, .062, F - .1]], 0, [0, 1, 0]);
        usa(lam).cara([[0, 5.1, .2], [L, 5.1, .2], [L, 5.9, 8.4], [0, 5.9, 8.4]], [[0, 0], [L, 0], [L, 8.3], [0, 8.3]], [0, 1, 0]); usa(blanco).cara([[0, 4.95, .2], [L, 4.95, .2], [L, 5.7, 8.4], [0, 5.7, 8.4]], 0, [0, -1, 0]); o.caja(L / 2, 5.45, 8.4, L, .55, .15, false);
        const n = Math.round(L / 7.2);
        for (let k = 0; k <= n; k++) { const x = clamp(L * k / n, .5, L - .5); usa(metal).tubo([x, .05, 3.3], [x, 5.3, 3.3], .17, .15, 9); barra(o, x, 4.2, 3.3, x, 5.65, 7.9, .14, .26); barra(o, x, 4.85, .3, x, 5.55, 7.9, .12, .3); usa(luz).caja(x + 3.4, 5.2, 4.2, 2.4, .05, .2, false); }
        usa(estilo(0x3f6f8a, 0, .45, .1, .03)); for (let x = 4; x < L - 4; x += 7.2) for (let q = 0; q < 4; q++) { o.caja(x + q * .58, .45, 1.1, .5, .06, .48, false); o.caja(x + q * .58, .5, .86, .5, .45, .05, false); } // sillas de espera
        const paso = 5.1, nb = Math.floor((L - 14) / paso);
        for (let k = 0; k < nb; k++) {
          const x = 8 + k * paso, g = pie(x), d = [Math.SQRT1_2, Math.SQRT1_2], p = (t, w) => [x + d[0] * t - d[1] * w, F + .5 + d[1] * t + d[0] * w];
          usa(amar); { const a = p(0, -1.8), b = p(11.5, -1.8), e = .07; o.cara([[a[0] - e, g + .16, a[1]], [a[0] + e, g + .16, a[1]], [b[0] + e, g + .16, b[1]], [b[0] - e, g + .16, b[1]]], 0, [0, 1, 0]); }
          usa(conc); { const a = p(.5, 0); o.con(a[0], g, a[1], 135, () => o.caja(0, 0, 0, 2.2, .24, .3)); }
          if (rnd(k * 3.3) < .62) { const c = p(6.3, 0), [q, r] = colores[k % 6]; o.con(c[0], suelo(...o.mundo(...c)) - y0 + .1, c[1], 225, () => bus(o, q, r)); }
        }
      }
      if (i === 7) { const g = x => suelo(...o.mundo(x, 9)) - y0; for (const [x, z, k] of [[-3, 24, 1], [2, 24, 3], [7, 24, 4]]) o.con(x, suelo(...o.mundo(x, z)) - y0 + .1, z, 90, () => bus(o, ...colores[k])); }
    });
    // pavimento del patio de buses y del acceso, isla con jardín
    o.lugar(0, 0, 0);
    const ciudad = Ciudad.grandes.ciudad;
    usa(estilo(0x84827c, TIPO.losas, .93, 0, 0, .2));
    pisoEn(o, ciudad, [[1788.4, 1430], [1801, 1424], [1810.2, 1515], [1832, 1513.4], [1847.4, 1522.4], [1864, 1521.2], [1868.6, 1541], [1868, 1551], [1796.4, 1551]], .10);
    usa(estilo(0xa39d90, TIPO.placa, .88, 0, .1)); pisoEn(o, ciudad, [[1799, 1423.6], [1890, 1392], [1885.6, 1379.6], [1806, 1408], [1794, 1417]], .11);
    for (const [x, z] of [[1812, 1412.4], [1831, 1405.8], [1850, 1399.2], [1869, 1392.6]]) { const y = suelo(x, z); usa(conc).torno(x, y - .4, z, [[1.5, 0], [1.5, .85], [1.25, .85], [1.25, .7]], 14); o.pintar(0x55662f, TIPO.verde, .97).torno(x, y - .4, z, [[1.25, .75], [0, .9]], 14); poste(o, x + 6, suelo(x + 6, z - 2), z - 2); }
    // franjas verdes entre la vía interna y las avenidas
    o.pintar(0x55662f, TIPO.verde, .97); for (const p of [[[1776, 1428], [1786, 1424], [1787.4, 1512], [1777.6, 1513]], [[1866.6, 1488], [1875, 1488], [1876, 1536], [1871, 1537]], [[1815, 1375], [1882, 1375], [1881, 1379.4], [1812, 1403]]]) pisoEn(o, ciudad, p, .06);
    for (const [x, z] of [[1797, 1470], [1799, 1500], [1812, 1546], [1856, 1546]]) { const y = suelo(x, z); usa(estilo(0xc7cbca, 0, .5, .45)).tubo([x, y - .3, z], [x, y + 11, z], .14, .08, 8); usa(marco).caja(x, y + 10.9, z, 1.8, .16, .5, false); usa(luz).caja(x, y + 10.86, z, 1.6, .05, .4, false); }
  };
  // Número de una o dos cifras en siete trazos, en el marco de una fachada; (x, y) es el centro de la base
  const TRAZOS = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgecd', 7: 'abc', 8: 'abcdefg', 9: 'abfgcd' };
  function numero(o, n, x, y, z, h) {
    const w = h * .5, g = h * .15, S = { a: [0, 2, 1, 2], b: [1, 1, 1, 2], c: [1, 0, 1, 1], d: [0, 0, 1, 0], e: [0, 0, 0, 1], f: [0, 1, 0, 2], g: [0, 1, 1, 1] }, t = String(n);
    [...t].forEach((c, i) => { for (const s of TRAZOS[c]) { const [a, b, d, e] = S[s], X = x + (i - (t.length - 1) / 2) * w * 1.6 - w / 2, x0 = X + a * w - g / 2, x1 = X + d * w + g / 2, y0 = y + b * h / 2 - g / 2, y1 = y + e * h / 2 + g / 2; o.cara([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], 0, [0, 0, 1]); } });
  }

  // ---------------------------------------------------------------- torres
  // Jardín frontal: bordillo de concreto, pasto y arbustos sobre el terreno, en el marco del mundo
  const jardin = (o, suelo, p, matas = 3) => {
    const ciudad = Ciudad.grandes.ciudad;
    o.pintar(0x55662f, TIPO.verde, .97); pisoEn(o, ciudad, p, .2);
    o.pintar(0xb0ada3, TIPO.losas, .92);
    for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / 5)); for (let k = 0; k < n; k++) { const q = entre2(a, b, k / n), r = entre2(a, b, (k + 1) / n); barra(o, q[0], suelo(...q) + .14, q[1], r[0], suelo(...r) + .14, r[1], .16, .34); } }
    const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cz = p.reduce((s, q) => s + q[1], 0) / p.length;
    for (let k = 0; k < matas; k++) { const a = rnd(cx + k * 3.1) * 6.28, r = .35 + rnd(cz + k) * .3, q = entre2([cx, cz], p[(k * 2 + 1) % p.length], r); seto(o, q[0] + Math.cos(a) * .4, suelo(...q) + .1, q[1] + Math.sin(a) * .4, 1.1 + rnd(k) * .8, .6 + rnd(k + 2) * .4, 1 + rnd(k + 5) * .5, k & 1); }
  };

  Ciudad.grandes.okoTower = function (o, suelo) { // el remate, el vestíbulo y los jardines son aproximados
    const usa = usar(o), p = [[2698.6, 1105.6], [2718.8, 1105.8], [2719.4, 1129.2], [2696.8, 1129]], y0 = 37.7, min = Math.min(...p.map(q => suelo(...q))) - y0 - 1.5;
    o.lugar(2708.2, y0, 1117.3, 90.6);
    const P = aLocal(o, p), h = 3.1, B = 5.2, N = 21, H = B + N * h, Q = crecer(P, -1.35);
    const blanco = estilo(0xe3e3de, 0, .72, 0, .05), gris = estilo(0x4c5052, TIPO.panel, .7, .1, .03), conc = estilo(0xaaa79e, TIPO.losas, .9, 0, .05), marco = estilo(0x3b4042, 0, .45, .45), metal = estilo(0xc4cacb, 0, .35, .6);
    const vid = estilo(0x33454f, TIPO.cortina, .09, .6, .42, .75), baranda1 = estilo(0x9fb8bb, 0, .08, .4, .02), piedra = estilo(0x8d8578, TIPO.placa, .8, 0, .06), madera = estilo(0x8f6340, TIPO.corrugado, .7, 0, .1);
    usa(vid).muros(Q, B, H, 3 / h);
    usa(conc).muros(crecer(P, .1), min, .1).tapa(crecer(P, .1), .1);
    // vestíbulo de doble altura detrás de columnas redondas
    usa(estilo(0x43565c, TIPO.cortina, .08, .55, .85, .92)).muros(crecer(P, -3.4), .1, B, 3 / (B - .1));
    usa(estilo(0xd9d5cb, 0, .8, 0, .35)).tapa(crecer(P, .3), B - .35, false); usa(blanco).losa(P, B - .35, B + .25, .35);
    usa(estilo(0xfff0d2, TIPO.luz, .4, 0, .7));
    porLados(o, P, (L, i) => { for (let k = 0; k < 4; k++) o.caja(L * (k + .5) / 4, B - .4, -1.6, .4, .05, .4, false); });
    porLados(o, P, (L, i) => {
      usa(blanco); for (const x of [.7, L * .27, L * .73, L - .7]) o.tubo([x, min, -.75], [x, B - .3, -.75], .38, .38, 14);
      // núcleo oscuro central, pantallas blancas y dos filas de balcones por costado
      usa(gris).caja(L * .5, .1, -.55, 3.2, H + 1.6, 1.3); usa(vid).caja(L * .5, B + .4, .12, .9, H - B - .8, .03, false);
      usa(blanco).caja(.3, B, -.65, .6, H - B + 1.3, 1.3).caja(L - .3, B, -.65, .6, H - B + 1.3, 1.3).caja(L * .27 + .9, B, -.85, .3, H - B, .95).caja(L * .73 - .9, B, -.85, .3, H - B, .95);
      for (let k = 0; k < N; k++) {
        const y = B + k * h + .06, d = k % 2 ? .55 : .2;
        for (const [a, b] of [[.6, L * .27 + .75], [L * .73 - .75, L - .6]]) { o.con(0, 0, -1.35, 0, () => balcon(o, a, b, y, 1.35 + d, blanco, baranda1, metal)); usa(marco); for (const x of [a + (b - a) * .33, a + (b - a) * .66]) o.caja(x, y, -1.3, .07, h - .3, .08, false); }
        usa(blanco); for (const [a, b] of [[L * .27 + 1.05, L * .5 - 1.6], [L * .5 + 1.6, L * .73 - 1.05]]) o.cara([[a, y - .24, -1.0], [b, y - .24, -1.0], [b, y + .42, -1.0], [a, y + .42, -1.0]], 0, [0, 0, 1]);
      }
    });
    // remate: losa volada, pérgola y cuarto de máquinas
    usa(conc).tapa(P, H + .05); usa(blanco).losa(P, H - .2, H + .3, .55); usa(baranda1).muros(crecer(P, .3), H + .3, H + 1.4); usa(metal); porLados(o, crecer(P, .3), L => barra(o, 0, H + 1.42, 0, L, H + 1.42, 0, .07));
    usa(gris).caja(0, H, 0, 9.4, 4.4, 7.4); usa(blanco).losa(rect(-4.7, 4.7, -3.7, 3.7), H + 4.4, H + 4.8, .8); usa(blanco).tapa(rect(-5, 5, -4, 4), H + 4.75);
    usa(blanco); for (const s of [-1, 1]) for (let k = 0; k < 9; k++) barra(o, -8 + k * 2, H + 3.1, s * 4.2, -8 + k * 2, H + 3.1, s * 9.4, .12, .24); for (const s of [-1, 1]) for (const z of [4.4, 9.2]) { barra(o, -8.4, H + 2.95, s * z, 8.4, H + 2.95, s * z, .16, .24); for (const x of [-8, 0, 8]) barra(o, x, H, s * z, x, H + 2.9, s * z, .16); }
    o.pintar(0xd6281e, TIPO.luz, .5, 0, .9).caja(0, H + 6.4, 0, .3, .3, .3); usa(metal).tubo([0, H + 4.7, 0], [0, H + 6.5, 0], .05, .04, 5);
    // acceso por la calle 8: marquesina, escalera, muro bajo y jardines
    porLados(o, P, (L, i) => {
      if (i !== 1 && i !== 2) return;
      const c = L * .5, g = suelo(...o.mundo(c, 4.6)) - y0 + .14;
      if (i === 1) {
        usa(marco).caja(c, 3.35, 1.6, 7.2, .28, 4.4, false); usa(madera).cara([[c - 3.5, 3.33, -.4], [c + 3.5, 3.33, -.4], [c + 3.5, 3.33, 3.7], [c - 3.5, 3.33, 3.7]], 0, [0, -1, 0]); usa(marco); for (const x of [c - 3.2, c + 3.2]) o.tubo([x, g - .4, 3.4], [x, 3.4, 3.4], .09, .09, 8);
        usa(piedra).caja(c, min, 1.5, 7.4, -min + .1, 3); if (g < -.05) escalera(o, [c, g, 4.8], [c, .1, 3], 7.2, piedra, metal, .16);
        usa(estilo(0x20282b, 0, .1, .5)).caja(c, .1, -3.3, 3.2, 2.6, .1, false);
      } else { usa(piedra).caja(c, min, .8, 9, -min + .1, 1.6); if (g < -.05) escalera(o, [c, g, 3.4], [c, .1, 1.6], 5, piedra, metal, .16); }
    });
    o.lugar(0, 0, 0);
    usa(estilo(0xb3ada0, TIPO.placa, .86, 0, .12)); pisoEn(o, Ciudad.grandes.ciudad, [[2694.6, 1101.6], [2725.6, 1101.6], [2723.6, 1130.6], [2719, 1132.4], [2693.6, 1134]], .13);
    jardin(o, suelo, [[2720.4, 1103.4], [2724.6, 1103.4], [2723.9, 1112.4], [2720.6, 1112.4]]); jardin(o, suelo, [[2720.8, 1121.8], [2723.4, 1121.8], [2722.8, 1129], [2720.9, 1129]], 2); jardin(o, suelo, [[2698, 1130.4], [2705, 1130.4], [2705, 1133], [2698, 1133.6]], 2);
    for (const [x, z] of [[2721.4, 1114.4], [2720.9, 1120], [2709, 1132]]) poste(o, x, suelo(x, z), z, 3.4);
  };

  Ciudad.grandes.torrePlaza = function (o, suelo) { // torre blanca con paños granate, según fotos de la plaza; balcones y primer piso aproximados
    const usa = usar(o), p = [[1785, 146.6], [1791.8, 147.6], [1788.4, 174], [1771.2, 171.8], [1771.4, 167.4], [1764.4, 166.4], [1766, 153.4], [1772.4, 153.4], [1773, 145.4], [1785.4, 144.2]], y0 = 26.6, min = Math.min(...p.map(q => suelo(...q))) - y0 - 1.5;
    o.lugar(1777.2, y0, 157.9, 97.2);
    const P = aLocal(o, p), H = 60.4, B = 6.4, h = 3;
    const blanco = estilo(0xe9e8e3, 0, .8, 0, .04), gran = estilo(0x7c2b30, TIPO.liso, .8, 0, .04), conc = estilo(0xa8a49a, TIPO.losas, .92), vidB = estilo(0x9fb4b4, 0, .1, .35, .02), metal = estilo(0x3b4042, 0, .5, .45), vidT = estilo(0x3c4b50, TIPO.cortina, .1, .5, .7, .6), marmol = estilo(0x6f675d, TIPO.placa, .6, .05, .05), luz = estilo(0xfff0d2, TIPO.luz, .4, 0, .7);
    usa(conc).muros(crecer(P, .12), min, .1).tapa(crecer(P, .12), .1);
    bloque(o, P, B, B + 18 * h, 18, { banda: 0xe9e8e3, vuelo: .22, ante: .4, luz: .36, semilla: .8, tipoVidrio: TIPO.vivienda });
    porLados(o, P, (L, i) => {
      if (L < 3) { liso(o, marmol, 0, L, min, B); return; }
      // primer piso: locales retrocedidos entre pilares forrados en piedra, con aleros corridos
      modulos(o, L, 4.6, suelo, y0, (a, b, g, G, k, n) => {
        const m = b - a;
        pano(o, marmol, a, b, min, B - .2, [[.4, Math.max(.1, G + .12) - min, m - .8, 3.2 - Math.max(0, G), 1.2, vidT, blanco], [.4, 4.2 - min, m - .8, 1.5, .3, vidT, blanco]]);
        usa(estilo([0x2f6a72, 0x8c3f34, 0xc98f36, 0x3f5f8a][(i + k) % 4], 0, .55, 0, .3)).caja((a + b) / 2, 2.75, -.7, m * .5, .42, .07, false);
      });
      usa(blanco).caja(L / 2, 3.65, .55, L + .3, .26, 1.5, false); usa(luz).caja(L / 2, 3.6, .8, L * .7, .05, .12, false); usa(blanco).caja(L / 2, B - .35, .2, L + .3, .5, .8, false);
      const n = Math.max(1, Math.round(L / 5.5));
      for (let k = 0; k < n; k++) {
        const x = L * (k + .5) / n;
        usa(gran).caja(x - .95, B, .12, 1.5, H - B, .5); usa(blanco).caja(x + .1, B, .22, .5, H - B + .9, .8);
        if (L > 9) for (let f = 1; f < 18; f++) balcon(o, x + .4, Math.min(L - .7, x + L / n * .5 + .9), B + f * h + .02, 1.25, blanco, vidB, metal);
      }
      usa(blanco).caja(.3, 0, .1, .6, H + 1.2, .8);
    });
    const c = porLados; c(o, P, (L, i) => { if (i !== 9) return; usa(metal).caja(L / 2, 3.1, 1.9, 5, .2, 3.6, false); for (const x of [L / 2 - 2.3, L / 2 + 2.3]) barra(o, x, 5.4, .3, x, 3.3, 3.4, .06); });
    usa(blanco).caja(3, H, 2, 8, 4.4, 7).losa(rect(-1, 7, -1.5, 5.5), H + 4.2, H + 4.7, .4); usa(metal).caja(-5, H + .3, 0, 3.4, 1.5, 2.4); usa(blanco); for (const z of [-7, 9]) usa(estilo(0x3e6f9a, 0, .5)).torno(-2, H + .3, z, [[1.1, 0], [1.25, 1.5], [.3, 1.8], [0, 1.8]], 14);
    o.pintar(0xb9bcbd, 0, .5, .5);
    for (let i = 0; i < 6; i++) o.tubo([1 + i * .9, H + 4.4, i % 2 * 3], [1 + i * .9, H + 8 + i % 3 * 1.5, i % 2 * 3], .06, .04, 5);
  };

  Ciudad.grandes.monaco = function (o, suelo) { // la disposición de las torres dentro de la huella es estimada
    const usa = usar(o), p = [[2866.8, 1402.6], [2878.8, 1423.2], [2865.6, 1473.8], [2858.4, 1528.8], [2804.4, 1495.6]], y0 = 30.2, T = 8.6, min = Math.min(...p.map(q => suelo(...q))) - y0 - 1.5;
    o.lugar(2850, y0, 1465, 90);
    const P = aLocal(o, p);
    const piedra = estilo(0xb9a88c, TIPO.placa, .85, 0, .06), blanco = estilo(0xe2dfd6, 0, .78, 0, .05), conc = estilo(0xa5a197, TIPO.losas, .92, 0, .04), ladr = estilo(0x96604c, TIPO.ladrillo, .9, 0, .03, .3), osc = estilo(0x17191a, 0, .95), marco = estilo(0x3f4547, 0, .5, .45), vidB = estilo(0x9fb8b8, 0, .08, .4, .02), metal = estilo(0xb9bfc0, 0, .4, .5);
    const vid = estilo(0x33454f, TIPO.cortina, .1, .5, .5, .8), pasto = estilo(0x55662f, TIPO.verde, .97), deck = estilo(0xa57e55, TIPO.corrugado, .8, 0, .04), luz = estilo(0xfff0d2, TIPO.luz, .4, 0, .8);
    // plataforma de dos niveles que sigue la loma: portón de parqueo, vestíbulo, ventanas y jardineras en la base
    let porton = false, lobby = false;
    porLados(o, P, (L, i) => {
      modulos(o, L, 7.6, suelo, y0, (a, b, g, G, k, n) => {
        const m = b - a, c = (a + b) / 2, libre = T - G, calle = i === 0 || i === 1 || i === 2;
        const y = Math.max(G, g) + .15 - min;
        if (libre < 2.2) { liso(o, piedra, a, b, min, T); return; }
        if (calle && !porton && libre > 5 && i === 1) {
          porton = true;
          pano(o, conc, a, b, min, T, [[1, y, m - 2, 2.9, 1.2, estilo(0x5d6365, TIPO.corrugado, .65, .3), marco]]); usa(marco).caja(c, y + min + 3.0, .6, m - 1, .2, 1.6, false); usa(luz).caja(c, y + min + 2.95, .6, 2, .05, .16, false);
        } else if (calle && !lobby && porton && libre > 4.4) {
          lobby = true;
          pano(o, blanco, a, b, min, T, [[.5, y, m - 1, Math.min(3.4, libre - .7), 2.4, estilo(0x43565c, TIPO.cortina, .08, .55, .9, .9), blanco]]);
          usa(marco).caja(c, y + min + Math.min(3.4, libre - .7), 1.5, m, .24, 3.4, false); for (const x of [a + .4, b - .4]) o.tubo([x, g - .4, 2.9], [x, y + min + Math.min(3.4, libre - .7), 2.9], .08, .08, 8); usa(luz).caja(c, y + min + Math.min(3.4, libre - .7) - .05, 1.4, m * .6, .05, .16, false);
        } else {
          const v = [];
          if (libre > 6.4) v.push([.9, y + .7, m - 1.8, 1.3, .6, osc, conc]);
          v.push([.7, T - 2.6 - min, m - 1.4, 1.7, .4, vid, marco]);
          pano(o, k % 3 === 1 ? conc : piedra, a, b, min, T, v);
          usa(marco); if (libre > 6.4) for (let q = 1; q < 4; q++) barra(o, a + .9, y + min + .7 + q * .33, -.1, b - .9, y + min + .7 + q * .33, -.1, .05, .16);
          if (calle || i === 3) { usa(conc).caja(c, g - .6, .5, m - .5, .9 + (G - g) + .35, 1.0); seto(o, c, G + .62, .5, m - .9, .45 + rnd(k + i) * .4, .75, k & 1); }
        }
      });
      usa(blanco).caja(L / 2, T - .45, .2, L + .4, .6, .7, false); usa(vidB).cara([[0, T + .15, .3], [L, T + .15, .3], [L, T + 1.25, .3], [0, T + 1.25, .3]], 0, [0, 0, 1]); usa(metal); barra(o, 0, T + 1.27, .3, L, T + 1.27, .3, .07);
    });
    // cubierta de la plataforma: jardín, piscina y terraza de madera
    usa(pasto).tapa(P, T);
    usa(estilo(0xb9b3a6, TIPO.placa, .85, 0, .06)).tapa(crecer(P, -9), T + .04); usa(deck).tapa(rect(-26, -12, 24, 34), T + .08); usa(estilo(0x3f93a6, TIPO.estanque, .06, .1, .12)).tapa(rect(-24, -14, 26, 32), T + .12);
    for (let k = 0; k < 9; k++) { const q = crecer(P, -4)[k % 5], r = crecer(P, -4)[(k + 1) % 5], w = entre2(q, r, .3 + (k > 4 ? .4 : 0)); seto(o, w[0], T, w[1], 2.4, .8, 1.6, k & 1); }
    [[2, -32, 118], [-8, 18, 32]].forEach(([x, z, g], n) => o.con(x, T, z, g, () => {
      const q = [[-13, -8], [-4, -8], [-4, -10], [4, -10], [4, -8], [13, -8], [13, 8], [4, 8], [4, 10], [-4, 10], [-4, 8], [-13, 8]], h = 2.9, H = 25 * h, B = 3.9;
      usa(estilo(0x43565c, TIPO.cortina, .08, .55, .8, .9)).muros(crecer(q, -1.6), 0, B, 3 / B); usa(blanco); for (const [a, b] of q) o.caja(a * .97, 0, b * .97, .6, B, .6);
      usa(blanco).tapa(crecer(q, .2), B - .3, false);
      bloque(o, q, B, H, 24, { banda: n ? 0xdedad0 : 0xe2dfd6, vuelo: .2, ante: .3, luz: .4, semilla: .3 + n * .3, tipoVidrio: TIPO.vivienda });
      const hp = (H - B) / 24;
      for (const X of [-13, 13]) usa(ladr).caja(X, 0, 0, .9, H + 1.2, 7);
      for (const s of [-1, 1]) for (const X of [-4.2, 4.2]) usa(ladr).caja(X, 0, s * 8.9, .8, H + 1.2, 2.4);
      for (const s of [-1, 1]) o.con(0, 0, 0, s > 0 ? 0 : 180, () => { for (let f = 0; f < 24; f++) { const y = B + f * hp + .02; for (const X of [-1, 1]) o.con(0, 0, 8, 0, () => balcon(o, X > 0 ? 5.2 : -12.2, X > 0 ? 12.2 : -5.2, y, f % 3 === 2 ? 1.2 : 1.75, blanco, vidB, metal)); o.con(0, 0, 10, 0, () => balcon(o, -2.6, 2.6, y, .95, blanco, vidB, metal)); } });
      usa(blanco).caja(0, H, 0, 9, 4, 6).losa(rect(-4.5, 4.5, -3, 3), H + 3.8, H + 4.3, .7); usa(blanco).tapa(rect(-5, 5, -3.5, 3.5), H + 4.25);
      usa(metal).tubo([3, H + 4, 0], [3, H + 8, 0], .05, .03, 5); o.pintar(0xd6281e, TIPO.luz, .5, 0, .9).caja(3, H + 7.9, 0, .3, .3, .3);
    }));
  };

  // ---------------------------------------------------------------- Megacable
  const PILONAS = [[1705.9, 967.2], [1806.9, 1136.1], [1949.2, 1344.4], [2139.2, 1435.9], [2518.5, 1610.6], [2548.8, 1625.6], [2652, 1675.9], [2671.2, 1685.2], [2871.9, 1782.5], [3164.5, 1924.4], [3446.6, 2061.1], [3774.1, 2219.9], [3972.1, 2315.8], [4208.6, 2430.5]];
  const ESTACIONES = [
    { p: [[1527, 677.4], [1502.2, 674.2], [1504.8, 655], [1547.4, 660.6], [1545, 679.8], [1538.8, 679], [1540.8, 682.6], [1532.8, 687.4]], c: [1535.5, 669.5] },
    { p: [[1900.6, 1338.4], [1901.4, 1331], [1909.8, 1332], [1910.6, 1326.6], [1916.6, 1312.8], [1929, 1320.2], [1939.8, 1325.2], [1943.8, 1336.4], [1939.8, 1345.4], [1930.2, 1344.4], [1909.2, 1341.4]], c: [1923.3, 1330.6] },
    { p: [[2607, 1683], [2616.2, 1665], [2604.6, 1659.2], [2609.2, 1650], [2620.8, 1655.8], [2626, 1645.6], [2642, 1653.6], [2637.2, 1663.2], [2644, 1666.6], [2640, 1674.4], [2633.2, 1671], [2632.2, 1673], [2650.8, 1682.4], [2641.6, 1700.4]], c: [2627.6, 1664] },
    { p: [[4297, 2453.4], [4292.6, 2474], [4262.4, 2467.6], [4263.6, 2461.8], [4254.6, 2458.2], [4258.6, 2450], [4265.6, 2452.6], [4266.8, 2447]], c: [4274.4, 2462.4] }
  ];
  // Alturas de cable: no hay dato por pilona; se resuelven para librar el terreno dentro del rango publicado (7 a 52 m)
  function trazarCable(suelo) {
    const orden = (p) => p[0] + p[1];
    const A = [...PILONAS.map(p => ({ x: p[0], z: p[1], h: 15 })), ...ESTACIONES.map((e, i) => ({ x: e.c[0], z: e.c[1], h: 10.8, est: i + 1 }))].sort((a, b) => orden([a.x, a.z]) - orden([b.x, b.z]));
    for (const a of A) { a.g = suelo(a.x, a.z); a.y = a.g + a.h; }
    const flecha = L => L * .02;
    for (let it = 0; it < 60; it++) for (let i = 1; i < A.length; i++) {
      const a = A[i - 1], b = A[i], L = Math.hypot(b.x - a.x, b.z - a.z);
      for (let t = .08; t < .95; t += .06) {
        const y = a.y + (b.y - a.y) * t - 4 * flecha(L) * t * (1 - t), f = suelo(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t) + 12.5 - y;
        if (f <= 0) continue;
        if (!a.est) a.y = Math.min(a.g + 52, a.y + f * (1 - t) * 1.2);
        if (!b.est) b.y = Math.min(b.g + 52, b.y + f * t * 1.2);
      }
    }
    const ruta = [];
    for (let i = 1; i < A.length; i++) {
      const a = A[i - 1], b = A[i], L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(2, Math.ceil(L / 14));
      for (let j = i > 1 ? 1 : 0; j <= n; j++) { const t = j / n; ruta.push([a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - 4 * flecha(L) * t * (1 - t), a.z + (b.z - a.z) * t]); }
    }
    return { apoyos: A, ruta };
  }
  // Pilona tubular en tramos atornillados, con escalera enjaulada, travesaño, trenes de poleas y pasarelas. x local a lo largo del cable; h: altura del cable
  function pilonaCable(o, h) {
    const usa = usar(o), gris = estilo(0xc9cccc, 0, .5, .35, .04), acero = estilo(0x8b9092, 0, .55, .45), osc = estilo(0x35393b, 0, .6, .35), galv = estilo(0xaab0b1, 0, .45, .55), conc = estilo(0x9f9c94, TIPO.losas, .9);
    const tr = Math.max(2, Math.round(h / 9)), r = y => 1.02 - .42 * clamp(y / h, 0, 1), p = [[1.32, 0], [1.32, .1], [1.02, .1]];
    for (let i = 0; i < tr; i++) { const y1 = (i + 1) * h / tr - .35; p.push([r(y1), y1 - .1]); if (i < tr - 1) p.push([r(y1) + .13, y1 - .1], [r(y1) + .13, y1 + .1], [r(y1), y1 + .1]); }
    usa(gris).torno(0, 0, 0, p, 16);
    usa(conc).torno(0, -4, 0, [[1.95, 0], [1.95, 4.7], [1.8, 4.9], [0, 4.9]], 20);
    usa(osc); // tornillos de la base y de las bridas
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; o.caja(Math.cos(a) * 1.2, .98, Math.sin(a) * 1.2, .07, .14, .07); }
    for (let i = 1; i < tr; i++) { const y = i * h / tr - .35, R = r(y) + .1; for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; barra(o, Math.cos(a) * R, y - .16, Math.sin(a) * R, Math.cos(a) * R, y + .16, Math.sin(a) * R, .06); } }
    // escalera enjaulada por el costado del cable
    usa(galv);
    const ex = y => r(y) + .20;
    for (const s of [-.23, .23]) barra(o, ex(1), 1.2, s, ex(h), h - .5, s, .05);
    for (let y = 1.4; y < h - .7; y += .42) barra(o, ex(y), y, -.23, ex(y), y, .23, .03);
    for (let y = 3; y < h - .6; y += 1.25) { let q; for (let k = 0; k <= 6; k++) { const a = (-90 + k * 30) * GRADO, w = [ex(y) + .1 + Math.cos(a) * .58, y, Math.sin(a) * .40]; if (q) barra(o, ...q, ...w, .02, .07); q = w; } }
    for (const a of [-50, 0, 50]) barra(o, ex(3) + .1 + Math.cos(a * GRADO) * .58, 3, Math.sin(a * GRADO) * .40, ex(h) + .1 + Math.cos(a * GRADO) * .58, h - .7, Math.sin(a * GRADO) * .40, .05, .02);
    // travesaño de cajón que se adelgaza en las puntas
    usa(gris).trama([[-3.7, .36, .42], [-.7, .62, .8], [.7, .62, .8], [3.7, .36, .42]].map(([z, w, c]) => [[-w / 2, h + .45 - c, z], [w / 2, h + .45 - c, z], [w / 2, h + .45, z], [-w / 2, h + .45, z]]), true);
    for (const s of [-1, 1]) {
      const z = s * 2.6;
      usa(acero).viga([0, h + .1, z], [0, h - .52, z], .34, .34);
      for (const e of [-1, 1]) { barra(o, 0, h - .5, z, e * 1.75, h - .62, z, .16, .24); for (const f of [-1, 1]) barra(o, e * 1.75 - .95, h - .56, z + f * .13, e * 1.75 + .95, h - .56, z + f * .13, .05, .16); }
      usa(osc); for (let i = 0; i < 8; i++) { const x = -2.62 + (i & 3) * .58 + (i > 3 ? 3.5 : 0); o.tubo([x, h - .3, z - .07], [x, h - .3, z + .07], .25, .25, 12, true); }
      usa(galv); for (let i = 0; i < 8; i++) { const x = -2.62 + (i & 3) * .58 + (i > 3 ? 3.5 : 0); o.tubo([x, h - .3, z - .08], [x, h - .3, z + .08], .11, .11, 8, true); }
      // pasarela de rejilla con baranda y rodapié
      const zp = s * 3.55;
      usa(estilo(0x7d8385, TIPO.corrugado, .7, .4)).caja(0, h - 1.12, zp, 6.4, .06, .8, false);
      usa(galv); for (const Z of [zp + s * .4]) { baranda(o, [-3.2, h - 1.06, Z], [3.2, h - 1.06, Z], 1.05, 3, 1.3, .045); }
      for (const X of [-3.2, 3.2]) baranda(o, [X, h - 1.06, zp - .4], [X, h - 1.06, zp + .4], 1.05, 3, .8, .045);
      for (const X of [-2, 0, 2]) barra(o, X, h - 1.1, zp, X * .2, h + .1, s * 3.0, .07);
    }
    // caballete de mantenimiento sobre el travesaño
    usa(gris); for (const s of [-1, 1]) { barra(o, 0, h + .4, s * 3.3, 0, h + 1.95, s * 2.6, .16); barra(o, 0, h + .4, s * 1.4, 0, h + 1.95, s * 2.6, .12); barra(o, -1.1, h + 1.98, s * 2.6, 1.1, h + 1.98, s * 2.6, .18, .22); }
    barra(o, 0, h + 1.95, -2.7, 0, h + 1.95, 2.7, .16, .2);
    for (const s of [-1, 1]) { usa(acero).tubo([0, h + .4, s * .3], [0, h + 1.3, s * .3], .03, .03, 4); }
    usa(estilo(0xd9b12e, 0, .6)).caja(r(2) + .02, 1.7, .55, .03, .45, .34); // placa de seguridad
  }
  function salida(P, giro) { // distancia del origen al borde del polígono en una dirección
    const dx = Math.cos(giro * GRADO), dz = Math.sin(giro * GRADO);
    let r = 0;
    P.forEach((p, i) => {
      const q = P[(i + 1) % P.length], ex = q[0] - p[0], ez = q[1] - p[1], D = dx * ez - dz * ex;
      if (Math.abs(D) < 1e-6) return;
      const t = (p[0] * ez - p[1] * ex) / D, u = (p[0] * dz - p[1] * dx) / D;
      if (t > 0 && u >= 0 && u <= 1) r = Math.max(r, t);
    });
    return r;
  }
  Ciudad.grandes.estacion = (o, suelo, k) => { const { apoyos } = trazarCable(suelo), a = apoyos.find(q => q.est === k), i = apoyos.indexOf(a), dirs = [apoyos[i - 1], apoyos[i + 1]].filter(Boolean).map(b => Math.atan2(b.x - a.x, -(b.z - a.z)) / GRADO - 90); o.lugar(a.x, a.g, a.z, 90); estacion(o, ESTACIONES[k - 1], a, dirs, suelo); const b = apoyos[i + 1] || apoyos[i - 1]; o.lugar(b.x, b.g, b.z, 116); pilonaCable(o, b.y - b.g); };
  function estacion(o, e, a, dirs, suelo) { // marco del mundo con origen en el apoyo; a.y es la altura del cable
    const usa = usar(o), P = e.p.map(p => [p[0] - a.x, p[1] - a.z]), min = Math.min(...e.p.map(p => suelo(...p))) - a.g - 1.5;
    const y0 = a.y - a.g - 5.6, y1 = y0 + 9.4, yc = a.y - a.g;
    const conc = estilo(0xa9a69c, TIPO.losas, .9, 0, .08), panel = estilo(0xd2d5d4, TIPO.panel, .5, .18, .05), negro = estilo(0x25282a, TIPO.corrugado, .6, .3, .02), corr = estilo(0x9ba0a1, TIPO.corrugado, .55, .35), acero = estilo(0x5d6163, 0, .55, .4), osc = estilo(0x2d2f30, 0, .6, .3), galv = estilo(0xaab0b1, 0, .45, .55), verde = estilo(0x14864e, 0, .45, .05, .1), luz = estilo(0xfff0d2, TIPO.luz, .4, 0, .7);
    const vidrio = estilo(0x3b4c52, TIPO.cortina, .1, .5, .6, .85), dentro = crecer(P, -3.4), pie = (x, z) => suelo(...o.mundo(x, z)) - a.g;
    usa(conc).muros(crecer(P, .12), min, .15).tapa(crecer(P, .12), .15);
    // primer nivel: vestíbulo de vidrio retrocedido, volumen oscuro inclinado, columnas y torniquetes
    usa(vidrio).muros(dentro, .15, y0, 3 / Math.max(2.6, y0));
    usa(estilo(0xd6d3ca, 0, .8, 0, .3)).tapa(crecer(P, .25), y0 - .5, false);
    porLados(o, P, (L, i) => {
      const n = Math.max(1, Math.round(L / 7));
      for (let k = 0; k <= n; k++) usa(conc).caja(clamp(L * k / n, .9, L - .9), min, -.95, .8, y0 - min, .8);
      for (let k = 0; k < n; k++) usa(luz).caja(L * (k + .5) / n, y0 - .55, -1.9, Math.min(2.4, L / n * .5), .05, .16, false);
      if (L > 11 && i % 3 === 0) { // lamas negras inclinadas bajo la caja, como en la estación de la universidad
        usa(negro).cara([[L * .55, .5, -1.6], [L - 1.4, .5, -1.6], [L - 1.4, y0 - .5, .1], [L * .55, y0 - .5, .1]], [[0, 0], [L * .45, 0], [L * .45, y0], [0, y0]], [0, -.2, 1]);
      }
      // jardinera baja o torniquetes al borde
      const g = pie(L * .25, .8);
      if (L > 8 && L <= 13 && g < .3) { usa(galv); for (let k = 0; k < 4; k++) { const x = L * .5 - 1.8 + k * 1.2; o.caja(x, .15, -2.3, .26, .95, 1.1); for (const w of [0, 120, 240]) barra(o, x + .12, .95, -2.3, x + .12 + .42, .95 + Math.sin(w * GRADO) * .3, -2.3 + Math.cos(w * GRADO) * .3, .04); } usa(verde).caja(L * .5, 2.6, -2.3, 5.4, .4, .14, false); }
    });
    usa(estilo(0xb9b8b2, TIPO.losas, .85)).losa(P, y0 - .5, y0 + .1, .25).tapa(P, y0 + .05);
    // caja superior: franja de vidrio hundida entre paneles claros, con un paño que se inclina hacia afuera
    usa(vidrio).muros(crecer(P, -.35), y0, y1, 1);
    usa(panel).losa(P, y0 + 3.3, y1 + 1.1, .22).losa(P, y0 + .1, y0 + 1, .22);
    porLados(o, P, (L, i) => {
      usa(estilo(0x7f8586, 0, .5, .4)); for (let x = 1.2; x < L - .4; x += 2.4) o.caja(x, y0 + 1, -.2, .07, 2.3, .16, false);
      usa(estilo(0xe3e5e4, 0, .5, .2, .05)).caja(L / 2, y1 + 1.05, .16, L + .5, .16, .5, false);
      if (L > 14) { usa(estilo(0xe3e5e4, 0, .5, .2, .05)); for (const f of [.28, .62]) for (const Y of [4.4, 5.6, 6.8, 8]) o.cara([[L * f, y0 + Y, .235], [L * (f + .2), y0 + Y, .235], [L * (f + .2), y0 + Y + .05, .235], [L * f, y0 + Y + .05, .235]], 0, [0, 0, 1]); }
    });
    usa(estilo(0xb4b7b7, TIPO.corrugado, .6, .3)).tapa(P, y1 + .3);
    equipos(o, 0, 0, y1 + .3, [[-3, 2, 3, 1.4, 2.2], [3, -1, 2.2, 1.1, 2.2]]);
    // plazoleta de ladrillo alrededor, con bolardos y postes
    const mundo = crecer(P, 4.6).map(p => o.mundo(...p)), m0 = o.marco;
    o.lugar(0, 0, 0); usa(estilo(0x86604f, TIPO.adoquin, .92, 0, .08)); pisoEn(o, Ciudad.grandes.ciudad, mundo, .1); o.marco = m0;
    porLados(o, crecer(P, 4.2), (L, i) => { const n = Math.floor(L / 9); for (let k = 0; k <= n; k++) { const x = L * (k + .3) / (n + 1), g = pie(x, 0); if (k % 2) poste(o, x, g, 0, 4); else usa(osc).tubo([x, g - .1, 0], [x, g + .85, 0], .09, .09, 8, true); } });
    // boca del cable: caja corrugada sobre columnas, con cerchas, volantes, poleas y andén a la vista
    for (const g of dirs) o.con(0, 0, 0, g, () => {
      const r0 = salida(P, g) - 1.5, l = r0 + 12; // distancia del eje al borde del edificio
      if (r0 > 40) return;
      const T = x => yc + 2.6 + (x - r0) / 12;
      for (const [d, t] of [[0, corr], [-.16, estilo(0x55595a, TIPO.corrugado, .7, .3)]]) {
        usa(t).cara([[r0, T(r0) + d, -5.4], [l, T(l) + d, -5.4], [l, T(l) + d, 5.4], [r0, T(r0) + d, 5.4]], [[0, 0], [12, 0], [12, 11], [0, 11]], [0, d ? -1 : 1, 0]);
        for (const s of [-1, 1]) o.cara([[r0, T(r0), (5.4 + d) * s], [l, T(l), (5.4 + d) * s], [l - 2.6, yc - .6, (5.4 + d) * s], [r0, yc - 1, (5.4 + d) * s]], [[0, 3.6], [12, 4.6], [9.4, .4], [0, 0]], [0, 0, d ? -s : s]);
      }
      usa(acero); for (const x of [r0 + 2.4, r0 + 5.8, r0 + 9.2, l - .15]) { barra(o, x, T(x) - .3, -5.2, x, T(x) - .3, 5.2, .16, .3); for (const s of [-1, 1]) barra(o, x > l - 1 ? x - 2.3 : x, yc - .9, 5.15 * s, x, T(x) - .2, 5.15 * s, .16); }
      for (const s of [-1, 1]) {
        usa(acero).viga([r0 - 3, yc + .3, 2.6 * s], [l + 1.5, yc + .3, 2.6 * s], .3, .4); for (const x of [r0 + 2.4, r0 + 5.8, r0 + 9.2]) barra(o, x, yc + .4, 2.6 * s, x, T(x) - .3, 2.6 * s, .14);
        usa(osc); for (let i = 0; i < 13; i++) o.tubo([r0 + .2 + i * 1.05, yc - .25, 2.6 * s - .09], [r0 + .2 + i * 1.05, yc - .25, 2.6 * s + .09], .32, .32, 10, true);
        usa(galv); baranda(o, [r0 + .4, yc - 5.85, 5 * s], [r0 + 9.6, yc - 5.85, 5 * s], 1.05, 3, 1.6);
        usa(verde).caja(l - 2.2, yc - .9, 5.45 * s, 1.2, .5, .06, false);
      }
      usa(estilo(0x4d5153, 0, .7, .3)).caja(r0 + 4.5, yc - 6.2, 0, 11, .35, 10.2, false); usa(estilo(0xd8a51c, 0, .7)).caja(r0 + 9.8, yc - 5.86, 0, .25, .03, 10, false); // andén
      const w = r0 + 7, gy = pie(w, 0);
      usa(conc).caja(w, gy - 2, 0, 1.6, yc - 6.2 - gy + 2, 2.6); for (const s of [-1, 1]) usa(galv).tubo([w - 4, pie(w - 4, 4 * s) - .5, 4 * s], [w - 4, yc - 6.1, 4 * s], .2, .2, 10);
      usa(luz).caja(l - 4, yc + 2.9, 0, .2, .08, 6, false).caja(r0 + 4, yc + 2.5, 0, .2, .08, 6, false);
    });
  }
  // Cabina de diez puestos: carrocería verde, vidrios envolventes con marcos, puerta corrediza, brazo y mordaza. y = 0 en el cable
  const cabina = Ciudad.grandes.cabina = function () {
    const o = new Obra().lugar(0, 0, 0, 0), usa = usar(o), aro = (y, a, b, dx = 0) => { // rumbo 0: la puerta queda hacia el andén
      const q = [], r = .28;
      for (const [sx, sz, f] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) for (let i = 0; i <= 3; i++) { const g = (f + i * 30) * GRADO; q.push([dx + sx * (a - r) + Math.cos(g) * r, y, sz * (b - r) + Math.sin(g) * r]); }
      return q;
    };
    const verde = estilo(0x14864e, 0, .3, .12, .04), claro = estilo(0x1a9a5b, 0, .32, .12, .03), goma = estilo(0x191b1c, 0, .8), vidrio = estilo(0x222c30, 0, .05, .62, 0), alum = estilo(0xd2d6d6, 0, .32, .65), luz = estilo(0xffe2b0, TIPO.luz, .5, 0, .24);
    const faja = (t, F, tapa = false) => { usa(t).trama(F.map(([y, r]) => aro(y, r, r * .94)), tapa); };
    faja(verde, [[-5.05, .82], [-4.95, .95], [-4.78, 1.03], [-4.16, 1.17]], true);
    faja(goma, [[-4.16, 1.175], [-4.12, 1.175]]);
    faja(vidrio, [[-4.12, 1.15], [-4.0, 1.16], [-3.55, 1.10], [-3.10, 1.03]]);
    faja(goma, [[-3.11, 1.045], [-3.06, 1.045]]);
    faja(verde, [[-3.06, 1.07], [-2.92, 1.05], [-2.80, .97], [-2.72, .80]], true);
    faja(luz, [[-3.14, 1.036], [-3.12, 1.034]]);
    const R = y => 1.175 - (y + 4.12) * .122; // media anchura del vidrio según la altura
    for (const x of [-1, 1]) for (const z of [-1, 1]) { usa(verde).viga([x * (R(-4.14) - .09), -4.16, z * (R(-4.14) * .94 - .09)], [x * (R(-3.05) - .09), -3.04, z * (R(-3.05) * .94 - .09)], .17, .17); }
    for (const s of [-1, 1]) { // puerta de dos hojas a un costado y ventanilla al otro
      const z = y => s * (R(y) * .94 + .012), L = (x0, y0, x1, y1, w, t) => usa(t).viga([x0, y0, z(y0)], [x1, y1, z(y1)], w, .03);
      if (s > 0) { for (const x of [-.52, 0, .52]) L(x, -4.95, x, -3.08, x ? .06 : .035, x ? claro : goma); L(-.55, -3.3, .55, -3.3, .04, claro); usa(alum).caja(0, -2.98, 1.02, 1.5, .07, .1, false).caja(.12, -3.85, 1.10, .05, .3, .05, false).caja(-.12, -3.85, 1.10, .05, .3, .05, false); }
      else { L(-.72, -3.42, .72, -3.42, .045, goma); L(0, -3.42, 0, -3.1, .045, goma); }
      usa(alum).viga([s * (R(-3.7) + .02), -3.72, -.7], [s * (R(-3.7) + .02), -3.72, .7], .04, .04);
      for (const y of [-4.34, -4.48, -4.62]) { const r = 1.02 + (y + 4.9) * .235; usa(claro).caja(0, y, -r * .955, 1.4, .05, .05, false).caja(s * r, y, 0, .05, .05, 1.2, false); }
      usa(alum).tubo([-.85, -4.98, s * 1.04], [.85, -4.98, s * 1.04], .035, .035, 6); for (const x of [-.7, .7]) usa(alum).tubo([x, -4.98, s * 1.04], [x, -4.9, s * .9], .025, .025, 5);
      usa(estilo(0x3c4144, 0, .75)).caja(0, -4.02, s * .62, 1.5, .10, .36, false); // bancas
    }
    // techo: tapa de ventilación y colgador
    usa(estilo(0x39403f, 0, .5, .2)).caja(-.42, -2.74, -.34, .7, .10, .5, false).caja(.46, -2.74, .3, .5, .08, .4, false);
    usa(alum).caja(0, -2.74, 0, 1.15, .12, .34, false); for (const s of [-1, 1]) o.viga([s * .5, -2.66, 0], [s * .06, -2.2, .02], .08, .12);
    const B = [[0, -2.5, 0], [0, -2.2, .02], [0, -1.8, .13], [0, -1.35, .26], [0, -.9, .31], [0, -.5, .26], [0, -.1, .07]];
    for (let i = 1; i < B.length; i++) o.tubo(B[i - 1], B[i], .072, .072, 8);
    usa(estilo(0x4c5051, 0, .45, .6)).caja(0, -.17, 0, .6, .24, .2, false).caja(0, -.32, .16, .34, .2, .22, false); for (const x of [-.36, .36]) o.tubo([x, -.02, -.1], [x, -.02, .1], .07, .07, 8, true); usa(goma); for (const s of [-1, 1]) o.tubo([s * .16, -.34, .2], [s * .16, -.34, .34], .09, .09, 8, true);
    return o.geometria();
  };

  // ---------------------------------------------------------------- árboles de estos lugares
  // Se anotan al cargar el archivo porque el sembrado va antes que los edificios emblemáticos. Especies: 0 redondo, 4 palma real, 5 palma baja, 7 ornamental
  {
    const L = Ciudad.siembraHitos, fila = (n, f) => { for (let k = 0; k < n; k++) L.push(f(k)); };
    fila(26, k => { const a = 248 + k * 2.6 + rnd(k) * 1.6, r = EST_EX[Math.round(a / 5) % 72] + 17 + rnd(k + 5) * 7; return [EST.x + Math.cos(a * GRADO) * r, EST.z + Math.sin(a * GRADO) * r, k % 3 === 1 ? 4 : 0, .8 + rnd(k + 9) * .4]; }); // estadio
    L.push([2884, 916, 7, 1], [2898, 917.8, 7, 1.05], [2931, 921.4, 5, 1], [2942, 921.6, 5, 1], [2951.4, 889, 4, 1], [2951.8, 878, 4, .95], [2952.2, 866, 4, 1.05]); // Parque Arboleda
    for (const [a, b] of [[[-3505, 728], [-3617, 787]], [[-3459.5, 692], [-3426, 752.6]]]) fila(4, k => [...entre2(a, b, k / 3), k & 1 ? 7 : 0, .85]); // Unicentro
    fila(24, k => { const p = entre2([-3552, 634.6], [-3344, 533.4], k / 23); return [p[0] + rnd(k) * 2, p[1] + rnd(k + 7) * 2, k % 4 === 1 ? 4 : k % 4 === 3 ? 5 : 7, .85 + rnd(k + 3) * .3]; });
    L.push([1812, 1412.4, 4, .9], [1831, 1405.8, 5, .9], [1850, 1399.2, 4, .9], [1869, 1392.6, 4, .9]); // Terminal de Transportes
    fila(9, k => [1780.6 + rnd(k) * 1.6, 1432 + k * 9.6, [0, 7, 4, 0, 7][k % 5], .9 + rnd(k + 3) * .25]);
    fila(4, k => [1871, 1494 + k * 11, k & 1 ? 7 : 5, .85]);
    fila(7, k => [1822 + k * 9.4, 1379 + rnd(k) * 2.4, k & 1 ? 7 : 4, .95 + rnd(k + 5) * .2]);
    L.push([2722.4, 1106.4, 5, 1], [2722.2, 1125.4, 5, .95], [2722.4, 1110.6, 7, .6], [2701, 1131.8, 7, .6]); // OKO
    L.push([2882.4, 1444, 7, .7], [2877.4, 1461, 7, .7], [2869.6, 1512, 5, .8]); // Mónaco
  }

  // Mallas caladas: comparten atributos con los demás hitos, pero este material sí deja ver a través. Tipo 0: malla eslabonada; 2: alambre en rollo; 3: red
  function materialReja(U) {
    const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .55, metalness: .4 });
    m.alphaToCoverage = true;
    m.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 hc; attribute vec4 hk; attribute vec2 hu; varying vec4 vHC; varying vec2 vHU; varying float vT;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHC=hc; vHU=hu; vT=hk.x;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec4 vHC; varying vec2 vHU; varying float vT;
        // hilo de grosor w cada p metros; de lejos queda en su cobertura media
        float hilo(float x, float p, float w){ float f=max(fwidth(x),1e-4), d=abs(fract(x/p)-.5)*p; return mix(clamp((d-(p-w)*.5)/f+.5,0.,1.),w/p,smoothstep(.35,.9,f/p)); }`)
        .replace('#include <color_fragment>', `
          float a; vec2 u=vHU;
          if(vT<1.) a=max(hilo(u.x+u.y,.085,.012),hilo(u.x-u.y,.085,.012));
          else if(vT<2.5){ float v=(u.y-.27)/.27, r=sqrt(max(1.-v*v,0.)); a=max(hilo(u.x+r*.16,.32,.02),hilo(u.x-r*.16,.32,.02)); a=max(a,smoothstep(.86,.98,abs(v))*.55)*step(abs(v),1.); }
          else a=max(hilo(u.x,.12,.014),hilo(u.y,.12,.014));
          if(a<.03) discard;
          diffuseColor=vec4(pow(vHC.rgb,vec3(2.2)),clamp(a*1.25,0.,1.));`);
    };
    m.customProgramCacheKey = () => 'reja';
    return m;
  }

  HUELLAS_HITOS.push(...FANTASMAS);
  mezcla(class {
    megacable(mat, suelo) {
      const grupo = new THREE.Group(), { apoyos, ruta } = trazarCable(suelo), o = new Obra();
      const rumbo = (a, b) => Math.atan2(b.x - a.x, -(b.z - a.z)) / GRADO;
      apoyos.forEach((a, i) => {
        const p = apoyos[Math.max(0, i - 1)], q = apoyos[Math.min(apoyos.length - 1, i + 1)];
        if (a.est) {
          const dirs = [];
          if (p !== a) dirs.push(rumbo(a, p) - 90);
          if (q !== a) dirs.push(rumbo(a, q) - 90);
          o.lugar(a.x, a.g, a.z, 90);
          estacion(o, ESTACIONES[a.est - 1], a, dirs, suelo);
        } else {
          o.lugar(a.x, a.g, a.z, rumbo(p, q));
          pilonaCable(o, a.y - a.g);
        }
      });
      this.rutaCable = ruta;
      this.acCable = [0];
      this.pilonasCable = apoyos.map(a => ruta.findIndex(r => Math.hypot(r[0] - a.x, r[2] - a.z) < .01)); // puntos de la ruta con poleas, para el vaivén
      for (let i = 1; i < ruta.length; i++) this.acCable.push(this.acCable[i - 1] + Math.hypot(ruta[i][0] - ruta[i - 1][0], ruta[i][2] - ruta[i - 1][2]));
      // cables portadores: tubo fino de cerca y línea de lejos
      const L = [];
      o.lugar(0, 0, 0, 90).pintar(0x2f3335, 0, .55, .5);
      for (const l of [-2.6, 2.6]) for (let i = 1; i < ruta.length; i++) {
        const p = ruta[i - 1], c = ruta[i], d = Math.hypot(c[0] - p[0], c[2] - p[2]) || 1, nx = -(c[2] - p[2]) / d * l, nz = (c[0] - p[0]) / d * l;
        const A = [p[0] + nx, p[1], p[2] + nz], B = [c[0] + nx, c[1], c[2] + nz];
        o.tubo(A, B, .045, .045, 4);
        L.push(...A, ...B);
      }
      const gm = o.geometria(), malla = new THREE.Mesh(gm, Ciudad.reparteHito(this.U, gm, mat));
      malla.castShadow = malla.receiveShadow = true;
      grupo.add(malla);
      const g = new THREE.BufferGeometry();
      // la misma malla de líneas lleva los tirantes del viaducto, que de lejos tampoco alcanzan un píxel
      const D = Ciudad.grandes.lejanos.flat(), n = L.length / 3, C = new Float32Array((L.length + D.length) / 3 * 4);
      for (let i = 0; i < C.length; i += 4) C.set(i / 4 < n ? [.028, .034, .036, .55] : [.60, .60, .58, .8], i);
      g.setAttribute('position', new THREE.Float32BufferAttribute(L.concat(D), 3));
      g.setAttribute('color', new THREE.BufferAttribute(C, 4));
      grupo.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true })));
      this.cabinas = new THREE.InstancedMesh(cabina(), material(this.U, false), 50); // material aparte: no tienen cuartos que mostrar y así no se compilan de más
      this.cabinas.frustumCulled = false;
      this.cabinas.castShadow = true;
      grupo.add(this.cabinas);
      this.capa('cable', grupo);
    }

    // Nivela los terrenos de PLANOS; lo llama relieve.js cuando termina el relieve
    asientaObras() {
      Ciudad.grandes.ciudad = this;
      const { nx, nz, hx, hz } = this.m, H = this.H, dx = 2 * hx / (nx - 1), dz = 2 * hz / (nz - 1);
      for (const { p, y, borde, libra } of PLANOS) {
        const X = p.map(q => q[0]), Z = p.map(q => q[1]);
        for (let j = Math.max(0, Math.ceil((Math.min(...Z) - borde + hz) / dz)); j <= Math.min(nz - 1, (Math.max(...Z) + borde + hz) / dz); j++) {
          for (let i = Math.max(0, Math.ceil((Math.min(...X) - borde + hx) / dx)); i <= Math.min(nx - 1, (Math.max(...X) + borde + hx) / dx); i++) {
            const x = -hx + i * dx, z = -hz + j * dz, d = adentro(p, x, z) ? 0 : alBorde(p, x, z);
            if (d > borde) continue;
            const t = (1 - suave(dx * .6, borde, d)) * (libra ? suave(34, 84, lejos(x, z, ...libra)) : 1);
            H[j * nx + i] += (y(x, z) - H[j * nx + i]) * t;
          }
        }
      }
    }

    // Altura a la que se apoya quien aparece en (x, z): la del terreno, la de la plaza cívica o la del andén del Viaducto
    apoyoEn(x, z) {
      const dx = x - EJE.a[0], dz = z - EJE.a[1], s = dx * EJE.u[0] + dz * EJE.u[1], l = Math.abs(dx * EJE.u[1] - dz * EJE.u[0]);
      const piso = l > 9.7 && l < 12.6 && s > EJE.ini && s < EJE.fin ? this.alturaTablero()(s) + .1 : Ciudad.grandes.pisoPlaza?.(x, z);
      return Math.max(this.suelo(x, z), piso ?? -1e9);
    }

    // Lo que solo existe cerca de la cámara y las piezas que piden material propio
    hitosGrandes(mat, suelo) {
      for (const p of FANTASMAS) {
        const b = this.edificioEn(...p);
        if (b >= 0) for (const l of this.cel.values()) if (l.includes(b)) l.splice(l.indexOf(b), 1);
      }
      const M = materialReja(this.U);
      this.porCompilar?.push([M]);
      const reja = (o, radio) => {
        const xs = [], zs = [];
        for (let i = 0; i < o.P.length; i += 3) { xs.push(o.P[i]); zs.push(o.P[i + 2]); }
        const caja = [xs.reduce((a, b) => Math.min(a, b)), xs.reduce((a, b) => Math.max(a, b)), zs.reduce((a, b) => Math.min(a, b)), zs.reduce((a, b) => Math.max(a, b)), o.P[1]];
        this.capa('hitos', new Ciudad.Cercano(caja, radio, () => { const m = new THREE.Mesh(o.geometria(), M); m.receiveShadow = true; return [m]; }));
      };
      reja(Ciudad.grandes.rejas.aeropuerto, 220);
      reja(Ciudad.grandes.rejas.estadio, 130);
    }
  });
}
