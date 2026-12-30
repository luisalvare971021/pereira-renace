// Relieve detallado, montañas lejanas y material del suelo.
// La malla de alturas (this.H) se ajusta al cargar: las calles quedan niveladas de lado a lado,
// la pista del aeropuerto queda plana y los ríos corren por un cauce que siempre baja.
'use strict';

// La Plaza de Bolívar: contorno, monumento y altura del piso. Lo usan el relieve, los hitos, las vías, los árboles y la gente que vive allí.
// El piso es plano; al sur y al oriente la calle queda más alta y se sube por cuatro gradas que rodean la estatua (según fotos; las medidas son aproximadas).
const PlazaBolivar = {
  ESQUINAS: [[1746.4, 41.4], [1667.6, 32.3], [1662.6, 108.7], [1737, 118.4]], // nororiente, noroccidente, suroccidente, suroriente
  ESTATUA: [1719.6, 81.1],
  RUMBO: 276,
  BASE: 1.35,     // alto de la base de la estatua sobre el piso
  SOBRE: .44,     // del relieve al piso visible
  NIVEL: 0,       // altura del relieve bajo la plaza; la fija allanaPlaza
  SUBE: .56, GRADAS: 4, HUELLA: .38,
  RADIO: 16.6,    // de la estatua al pie de las gradas
  SUR: 11.6,      // del borde sur al pie de las gradas

  // u: metros hacia el frente de la estatua (occidente); v: hacia el norte
  local(x, z) {
    const g = (PlazaBolivar.RUMBO - 90) * Math.PI / 180, c = Math.cos(g), s = Math.sin(g), dx = x - PlazaBolivar.ESTATUA[0], dz = z - PlazaBolivar.ESTATUA[1];
    return [dx * c + dz * s, -dx * s + dz * c];
  },
  mundo(u, v) {
    const g = (PlazaBolivar.RUMBO - 90) * Math.PI / 180, c = Math.cos(g), s = Math.sin(g);
    return [PlazaBolivar.ESTATUA[0] + u * c - v * s, PlazaBolivar.ESTATUA[1] + u * s + v * c];
  },
  // metros hacia adentro del costado i (0 norte, 1 occidente, 2 sur, 3 oriente); negativo afuera
  adentro(i, x, z) {
    const a = PlazaBolivar.ESQUINAS[i], b = PlazaBolivar.ESQUINAS[(i + 1) % 4];
    return ((x - a[0]) * (b[1] - a[1]) - (z - a[1]) * (b[0] - a[0])) / Math.hypot(b[0] - a[0], b[1] - a[1]);
  },
  margen(x, z) {
    return Math.min(...[0, 1, 2, 3].map(i => PlazaBolivar.adentro(i, x, z)));
  },
  // cuánto sube la calle en ese punto: todo al suroriente, nada hacia el norte ni en la esquina suroccidental
  subida(x, z) {
    const [u, v] = PlazaBolivar.local(x, z), t = clamp((v + 2) / 17, 0, 1), q = clamp((u - 34) / 17, 0, 1);
    return PlazaBolivar.SUBE * (1 - t * t * (3 - 2 * t)) * (1 - q * q * (3 - 2 * q));
  },
  // pie de las gradas, de occidente a oriente y luego al norte alrededor de la estatua: [u, v]
  pie() {
    if (PlazaBolivar.linea) return PlazaBolivar.linea;
    const R = PlazaBolivar.RADIO, fi = Math.PI / 6, l = [], [, , C, D] = PlazaBolivar.ESQUINAS;
    const sur = x => { // punto de la línea sur a esa u
      const c = PlazaBolivar.local(...C), d = PlazaBolivar.local(...D), t = (x - c[0]) / (d[0] - c[0]), L = Math.hypot(d[0] - c[0], d[1] - c[1]);
      return [x, c[1] + (d[1] - c[1]) * t + PlazaBolivar.SUR * L / Math.abs(d[0] - c[0])];
    };
    const T = [-R * Math.cos(fi), -R * Math.sin(fi)], cruce = sur(-4.2), fin = [cruce[0], cruce[1]];
    // la diagonal es tangente al arco: se busca dónde corta la línea sur
    for (let i = 0; i < 6; i++) fin[1] = sur(fin[0] = T[0] + Math.sin(fi) * (T[1] - fin[1]) / Math.cos(fi))[1];
    for (let u = 51; u > fin[0] + 2; u -= 3.3) l.push(sur(u));
    for (let k = 0; k < 4; k++) l.push([fin[0] + (T[0] - fin[0]) * k / 4, fin[1] + (T[1] - fin[1]) * k / 4]);
    for (let g = 30; g >= -66; g -= 6) l.push([-R * Math.cos(g * Math.PI / 180), -R * Math.sin(g * Math.PI / 180)]);
    return PlazaBolivar.linea = l;
  },
  // luminarias dobles: [x, z, hacia dónde mira el primer brazo x, z]; costado, parte del largo y metros hacia adentro. Quedan por dentro de los mangos, para que la copa no les tape la luz
  faroles() {
    const E = PlazaBolivar.ESQUINAS, l = [];
    for (const [i, t, d] of [[0, .173, 11.6], [0, .46, 11.6], [0, .748, 11.6], [1, .295, 11.6], [1, .655, 11.6], [2, .213, 13.2], [2, .464, 13.2], [2, .714, 13.2], [3, .06, 4.4], [3, .42, 1.6], [3, .74, 5.6]]) {
      const a = E[i], b = E[(i + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, x = a[0] + ux * t * L + uz * d, z = a[1] + uz * t * L - ux * d;
      l.push([x, z, x + ux, z + uz]);
    }
    return l;
  },
  // palmas reales al pie de las gradas del sur y por dentro de los mangos del occidente y del norte: [x, z]
  palmas() {
    const l = [];
    for (let i = 0; i < 8; i++) l.push(PlazaBolivar.mundo(47 - i * 6.3, -22.4));
    const E = PlazaBolivar.ESQUINAS;
    for (const [i, n, a, b] of [[0, 6, 8, 65], [1, 6, 18, 64]]) for (let k = 0; k < n; k++) {
      const p = E[i], q = E[i + 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L, t = a + (b - a) * k / (n - 1);
      l.push([p[0] + ux * t + uz * 9.4, p[1] + uz * t - ux * 9.4]);
    }
    return l;
  },
  // altura del piso visible en cualquier punto de la plaza
  altura(x, z) {
    const y = PlazaBolivar.NIVEL + PlazaBolivar.SOBRE, [u, v] = PlazaBolivar.local(x, z);
    if (v > 15.2 || u > 51 || u > -6 && PlazaBolivar.adentro(2, x, z) > PlazaBolivar.SUR || Math.hypot(u, v) < PlazaBolivar.RADIO) return y;
    // distancia a la línea del pie y de qué lado queda
    const l = PlazaBolivar.pie();
    let m = 1e9, lado = 1;
    for (let i = 1; i < l.length; i++) {
      const a = l[i - 1], ex = l[i][0] - a[0], ez = l[i][1] - a[1], L2 = ex * ex + ez * ez, t = clamp(((u - a[0]) * ex + (v - a[1]) * ez) / L2, 0, 1), dx = u - a[0] - ex * t, dz = v - a[1] - ez * t, d = Math.hypot(dx, dz);
      if (d < m) { m = d; lado = ex * dz - ez * dx; }
    }
    if (lado <= 0) return y;
    return y + PlazaBolivar.subida(x, z) * Math.min(PlazaBolivar.GRADAS, Math.ceil(m / PlazaBolivar.HUELLA + 1e-6)) / PlazaBolivar.GRADAS;
  }
};

{
  const suave = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // Ruido repetible en una textura: R y A nubes de varias escalas, G grano fino, B celdas.
  function texturaRuido() {
    const N = 512;
    const datos = new Uint8Array(N * N * 4);
    const azar = (x, y, s) => { const h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return h - Math.floor(h); };
    const capa = (frec, semilla) => {
      const tabla = new Float32Array(frec * frec);
      for (let i = 0; i < tabla.length; i++) tabla[i] = azar(i % frec, i / frec | 0, semilla);
      const sal = new Float32Array(N * N);
      for (let y = 0; y < N; y++) {
        const fy = y / N * frec, j = fy | 0, v = fy - j, sv = v * v * (3 - 2 * v), j0 = j * frec, j1 = (j + 1) % frec * frec;
        for (let x = 0; x < N; x++) {
          const fx = x / N * frec, i = fx | 0, u = fx - i, su = u * u * (3 - 2 * u), i1 = (i + 1) % frec;
          const a = tabla[j0 + i], b = tabla[j0 + i1], c = tabla[j1 + i], d = tabla[j1 + i1];
          sal[y * N + x] = (a + (b - a) * su) * (1 - sv) + (c + (d - c) * su) * sv;
        }
      }
      return sal;
    };
    const mezclaCapas = (frecs, semilla) => {
      const sal = new Float32Array(N * N);
      let peso = .5;
      for (const f of frecs) {
        const c = capa(f, semilla + f);
        for (let i = 0; i < sal.length; i++) sal[i] += c[i] * peso;
        peso *= .5;
      }
      return sal;
    };
    const r = mezclaCapas([5, 11, 23, 47, 97], 1), a = mezclaCapas([7, 15, 31, 61], 9), g = mezclaCapas([256, 128], 5);
    const C = 18, px = [], py = [];
    for (let i = 0; i < C * C; i++) { px.push(azar(i, 3, 2)); py.push(azar(i, 8, 4)); }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const k = y * N + x, fx = x / N * C, fy = y / N * C, i = fx | 0, j = fy | 0;
      let d = 9;
      for (let n = -1; n <= 1; n++) for (let m = -1; m <= 1; m++) {
        const q = (j + n + C) % C * C + (i + m + C) % C, ex = i + m + px[q] - fx, ey = j + n + py[q] - fy;
        d = Math.min(d, ex * ex + ey * ey);
      }
      datos[k * 4] = clamp((r[k] - .485) * 1.9 + .5, 0, 1) * 255;
      datos[k * 4 + 1] = clamp((g[k] - .375) * 1.5 + .5, 0, 1) * 255;
      datos[k * 4 + 2] = clamp(Math.sqrt(d), 0, 1) * 255;
      datos[k * 4 + 3] = clamp((a[k] - .47) * 1.9 + .5, 0, 1) * 255;
    }
    const t = new THREE.DataTexture(datos, N, N, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  }

  // Corrige el verde azulado de la imagen satelital hacia un verde andino creíble (color lineal).
  const GLSL_COLOR = `
    float verdor(vec3 c){ return smoothstep(.02,.30,(c.g-max(c.r,c.b))/(c.r+c.g+c.b+.004)*2.2); }
    vec3 natural(vec3 c,float v){
      vec3 h=c*vec3(.72,.56,.40);
      h=mix(vec3(dot(h,vec3(.3,.6,.1))),h,.86);
      vec3 d=mix(vec3(dot(c,vec3(.3,.6,.1)))*vec3(1.07,1.,.90),c,.45)*.62; d/=1.+1.1*max(0.,dot(d,vec3(.3,.6,.1))-.12);
      return mix(d,h,v);
    }
    // En este clima ningún lote queda pelado: la maleza cubre a parches el suelo que la foto de satélite trae gris o café.
    // g: grano de cerca, m: manchas medianas, n: manchas grandes. Lo muy claro es concreto y se deja. pasto.js usa la misma cuenta
    float maleza(vec3 c,float g,float m,float n){ return smoothstep(.43,.57,m*.42+n*.34+g*.24)*(1.-smoothstep(.17,.30,dot(c,vec3(.3,.6,.1)))); }
    vec3 yerba(vec3 c){ return (dot(c,vec3(.3,.6,.1))*.55+.028)*vec3(.83,1.02,.40); }`;

  mezcla(class {
    leeVias() {
      const co = dec(this.d.vias.co, Int16Array);
      this.V = [];
      let k = 0;
      for (const [cl, w, br, uni, nm, n] of this.m.roads) {
        const p = [], nodo = [];
        for (let i = 0; i < n; i++) {
          const x = co[(k + i) * 2], z = co[(k + i) * 2 + 1];
          p.push([x / 5, z / 5]);
          nodo.push((x + 32768) * 65536 + z + 32768);
        }
        k += n;
        this.V.push({ cl, w, br, uni, nm, p, nodo });
      }
    }

    // Recorre los vértices de la malla a menos de R metros de (x,z).
    cercaDe(x, z, R, f) {
      const { nx, nz, hx, hz } = this.m, dx = 2 * hx / (nx - 1), dz = 2 * hz / (nz - 1);
      const i0 = Math.max(0, Math.ceil((x - R + hx) / dx)), i1 = Math.min(nx - 1, Math.floor((x + R + hx) / dx));
      const j0 = Math.max(0, Math.ceil((z - R + hz) / dz)), j1 = Math.min(nz - 1, Math.floor((z + R + hz) / dz));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const d = Math.hypot(-hx + i * dx - x, -hz + j * dz - z);
        if (d < R) f(j * nx + i, d);
      }
    }

    // El modelo de elevación trae el viaducto como si fuera una loma. Se rehace el cañón uniendo en línea
    // recta el terreno que hay a cada lado, sin tocar los estribos ni lo que ya esté más bajo.
    quitaLomaViaducto() {
      const [ax, az, bx, bz] = [2563.6, -50.5, 2713.1, -479.1], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
      const IZQ = -112, DER = 78; // hasta donde llega la loma a cada lado del eje, medido en el modelo
      const { nx, nz, hx, hz } = this.m, dx = 2 * hx / (nx - 1), dz = 2 * hz / (nz - 1), nueva = this.H.slice();
      this.cercaDe((ax + bx) / 2, (az + bz) / 2, 300, k => {
        const x = -hx + k % nx * dx, z = -hz + Math.floor(k / nx) * dz;
        const s = (x - ax) * ux + (z - az) * uz, l = -(x - ax) * uz + (z - az) * ux;
        if (l <= IZQ || l >= DER) return;
        const lado = o => this.suelo(ax + ux * s - uz * o, az + uz * s + ux * o);
        const t = (l - IZQ) / (DER - IZQ), recto = lado(IZQ) + (lado(DER) - lado(IZQ)) * t;
        const parte = suave(-40, 5, s) * (1 - suave(385, 430, s));
        nueva[k] += Math.min(0, recto - nueva[k]) * parte;
      });
      this.H = nueva;
    }

    // Nivela el terreno bajo las calles para que la calzada no quede ladeada en las lomas.
    asientaVias() {
      const H = this.H, n = H.length, suma = new Float32Array(n), peso = new Float32Array(n), tope = new Float32Array(n);
      for (const r of this.V) {
        if (r.br || r.cl > 3) continue;
        const pts = [], R = r.w / 2 + (r.cl < 3 ? 14 : 9);
        for (let i = 1; i < r.p.length; i++) {
          const a = r.p[i - 1], b = r.p[i], m = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 7) || 1;
          for (let j = i > 1 ? 1 : 0; j <= m; j++) pts.push([a[0] + (b[0] - a[0]) * j / m, a[1] + (b[1] - a[1]) * j / m]);
        }
        const h = pts.map(p => this.suelo(p[0], p[1])), importancia = [4, 3, 2, 1][r.cl];
        pts.forEach((p, i) => {
          let s = 0, c = 0;
          for (let j = Math.max(0, i - 2); j <= Math.min(h.length - 1, i + 2); j++) { s += h[j]; c++; }
          this.cercaDe(p[0], p[1], R, (k, d) => {
            const t = 1 - d / R, w = t * t * importancia;
            suma[k] += s / c * w; peso[k] += w; tope[k] = Math.max(tope[k], t);
          });
        });
      }
      for (let k = 0; k < n; k++) if (peso[k]) H[k] += (suma[k] / peso[k] - H[k]) * suave(.05, .45, tope[k]);
    }

    // Quita el ladeo que queda en las calles, más angostas que la celda de 20 m. Cada punto de la calzada
    // pone dos condiciones a los vértices del triángulo que pisa: bordes a la misma altura (con holgura)
    // y eje sobre su perfil suavizado. Se corrige lo mínimo, por turnos, hasta que casi todas se cumplen.
    enderezaVias(vueltas = 6) {
      const { nx, nz, hx, hz } = this.m, H = this.H, base = H.slice(), tope = this.topeDeCorte();
      const puntos = [];
      for (const r of this.V) {
        if (r.br || r.cl > 2) continue;
        const X = [], Z = [], OX = [], OZ = [], Y = [];
        for (let i = 1; i < r.p.length; i++) {
          const a = r.p[i - 1], b = r.p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.ceil(l / 7);
          for (let j = 0; j < m; j++) {
            const t = (j + .5) / m, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
            X.push(x); Z.push(z);
            OX.push(-(b[1] - a[1]) / l * r.w / 2); OZ.push((b[0] - a[0]) / l * r.w / 2);
            Y.push(this.suelo(x, z));
          }
        }
        for (let i = 0; i < X.length; i++) {
          const v = Math.min(4, i, X.length - 1 - i);
          let s = 0;
          for (let j = i - v; j <= i + v; j++) s += Y[j];
          puntos.push(X[i], Z[i], OX[i], OZ[i], s / (2 * v + 1), r.w * .08, [.9, .7, .5][r.cl]);
        }
      }
      const n = puntos.length / 7 * 2, V = new Uint32Array(n * 6), C = new Float32Array(n * 6);
      const meta = new Float32Array(n), holgura = new Float32Array(n), fuerza = new Float32Array(n);
      let c = 0, usados = 0;
      const pon = (k, w) => { // junta los pesos repetidos de un mismo vértice
        const q = c * 6;
        for (let i = 0; i < usados; i++) if (V[q + i] === k) { C[q + i] += w; return; }
        V[q + usados] = k;
        C[q + usados++] = w;
      };
      const suma = (x, z, w) => { // aporte de cada vértice en suelo(x, z)
        const fx = clamp((x + hx) / (2 * hx) * (nx - 1), 0, nx - 1.001), fz = clamp((z + hz) / (2 * hz) * (nz - 1), 0, nz - 1.001);
        const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * nx + i;
        if (u + v < 1) { pon(k, (1 - u - v) * w); pon(k + 1, u * w); pon(k + nx, v * w); }
        else { pon(k + nx + 1, (u + v - 1) * w); pon(k + nx, (1 - u) * w); pon(k + 1, (1 - v) * w); }
      };
      const cierra = (objetivo, margen, f) => {
        let c2 = 0;
        for (let q = c * 6; q < c * 6 + 6; q++) c2 += C[q] * C[q];
        meta[c] = objetivo;
        holgura[c] = margen;
        fuerza[c++] = c2 > 1e-4 ? f / c2 : 0;
        usados = 0;
      };
      for (let i = 0; i < puntos.length; i += 7) {
        const x = puntos[i], z = puntos[i + 1], ox = puntos[i + 2], oz = puntos[i + 3], f = puntos[i + 6];
        suma(x + ox, z + oz, 1);
        suma(x - ox, z - oz, -1);
        cierra(0, puntos[i + 5], f);
        suma(x, z, 1);
        cierra(puntos[i + 4], .1, f * .5);
      }
      for (let it = 0; it < vueltas + 3; it++) for (let i = 0, q = 0; i < n; i++, q += 6) {
        if (it >= vueltas && !(i & 1)) continue; // las últimas vueltas solo alisan el eje, para que no queden escalones
        const e = H[V[q]] * C[q] + H[V[q + 1]] * C[q + 1] + H[V[q + 2]] * C[q + 2] + H[V[q + 3]] * C[q + 3] + H[V[q + 4]] * C[q + 4] + H[V[q + 5]] * C[q + 5] - meta[i];
        if (Math.abs(e) <= holgura[i]) continue;
        const sobra = (e - Math.sign(e) * holgura[i]) * fuerza[i];
        for (let k = q; k < q + 6; k++) { const v = V[k]; H[v] = clamp(H[v] - C[k] * sobra, base[v] - tope[v], base[v] + tope[v]); }
      }
    }

    // Cuánto puede moverse cada vértice al enderezar vías: poco junto a edificios, para no enterrarlos ni dejarlos al aire.
    topeDeCorte() {
      const { nx, nz, hx, hz, nb } = this.m, tope = new Float32Array(this.H.length).fill(12);
      const nv = dec(this.d.edificios.nv, Uint8Array), co = dec(this.d.edificios.co, Int16Array);
      for (let b = 0, k = 0; b < nb; k += nv[b++]) {
        const i = clamp(Math.floor((co[k * 2] / 5 + hx) / (2 * hx) * (nx - 1)), 0, nx - 2), j = clamp(Math.floor((co[k * 2 + 1] / 5 + hz) / (2 * hz) * (nz - 1)), 0, nz - 2), q = j * nx + i;
        tope[q] = tope[q + 1] = tope[q + nx] = tope[q + nx + 1] = 3;
      }
      return tope;
    }

    // Plaza de Bolívar: el modelo de elevación le pone lomas de hasta seis metros que no tiene. La manzana y las cuatro calles que la
    // rodean quedan a nivel, con la calle más alta donde hay gradas, y el desnivel se reparte en las cuadras vecinas.
    allanaPlaza() {
      const { nx, hx, hz, nz } = this.m, H = this.H, P = PlazaBolivar, nodos = [];
      let suma = 0, n = 0;
      this.cercaDe(1703, 75, 165, k => {
        const x = -hx + k % nx * 2 * hx / (nx - 1), z = -hz + Math.floor(k / nx) * 2 * hz / (nz - 1), m = P.margen(x, z);
        if (m < -112) return;
        nodos.push([k, x, z, m]);
        if (m > -45) { suma += H[k]; n++; }
      });
      P.NIVEL = suma / n;
      for (const [k, x, z, m] of nodos) {
        const meta = P.NIVEL + (m > 18 || m > 13 && P.local(x, z)[1] < 0 ? -.43 : P.subida(x, z)); // bajo el centro el relieve se esconde: el piso lo pone hitos.js
        H[k] += (meta - H[k]) * suave(-110, -26, m);
      }
      if (typeof LLANOS_HITOS !== 'undefined') for (const [x0, x1, z0, z1, y] of LLANOS_HITOS) {
        for (let j = Math.ceil((z0 + hz) / (2 * hz) * (nz - 1)); -hz + j * 2 * hz / (nz - 1) <= z1; j++)
          for (let i = Math.ceil((x0 + hx) / (2 * hx) * (nx - 1)); -hx + i * 2 * hx / (nx - 1) <= x1; i++) H[j * nx + i] = y;
      }
    }

    // Altura del piso que se ve en la Plaza de Bolívar
    pisoPlaza(x, z) { return PlazaBolivar.altura(x, z); }

    asientaPista() {
      const [x0, z0, x1, z1] = [-2305.2, -59.7, -4304.6, 586.2], L = Math.hypot(x1 - x0, z1 - z0), n = 70, h = [];
      for (let i = 0; i <= n; i++) h.push(this.suelo(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n));
      const liso = h.map((_, i) => { let s = 0, c = 0; for (let j = -7; j <= 7; j++) { const w = 8 - Math.abs(j); s += h[clamp(i + j, 0, n)] * w; c += w; } return s / c; });
      const { nx, nz, hx, hz } = this.m;
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const x = -hx + i * 2 * hx / (nx - 1), z = -hz + j * 2 * hz / (nz - 1);
        const t = clamp(((x - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / L / L, 0, 1);
        const d = Math.hypot(x - x0 - (x1 - x0) * t, z - z0 - (z1 - z0) * t);
        if (d > 95) continue;
        const f = t * n, a = Math.min(n - 1, f | 0), y = liso[a] + (liso[a + 1] - liso[a]) * (f - a), k = j * nx + i;
        this.H[k] += (y - this.H[k]) * (1 - suave(48, 95, d));
      }
    }

    // Perfil del agua que nunca sube aguas abajo, y cauce tallado en la malla.
    asientaRios() {
      const vias = this.m.water.map(([nombre, w, c]) => { const p = []; for (let i = 0; i < c.length; i += 2) p.push([c[i], c[i + 1]]); return { nombre, w, p, visto: false }; });
      const clave = p => Math.round(p[0]) + '_' + Math.round(p[1]), inicio = new Map(), finales = new Set();
      for (const v of vias) { inicio.set(clave(v.p[0]), v); finales.add(clave(v.p[v.p.length - 1])); }
      this.rios = [];
      const orden = [...vias].sort((a, b) => b.w - a.w || finales.has(clave(a.p[0])) - finales.has(clave(b.p[0])));
      for (const v of orden) {
        if (v.visto) continue;
        const pts = [];
        for (let q = v; q && !q.visto && q.w === v.w; q = inicio.get(clave(q.p[q.p.length - 1]))) {
          q.visto = true;
          for (let i = 1; i < q.p.length; i++) {
            const a = q.p[i - 1], b = q.p[i], m = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9) || 1;
            for (let j = pts.length ? 1 : 0; j <= m; j++) pts.push([a[0] + (b[0] - a[0]) * j / m, a[1] + (b[1] - a[1]) * j / m]);
          }
        }
        if (pts.length > 1) this.rios.push({ nombre: v.nombre, w: v.w, p: pts });
      }
      for (const r of this.rios) {
        const p = r.p, rio = r.w > 8;
        const h = p.map((c, i) => {
          const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          let m = 1e9;
          for (const e of rio ? [-14, -7, 0, 7, 14] : [-6, 0, 6]) m = Math.min(m, this.suelo(c[0] - (b[1] - a[1]) / l * e, c[1] + (b[0] - a[0]) / l * e));
          return m;
        });
        // regresión monótona: promedia los tramos donde el modelo de elevación sube
        const bl = [];
        for (const v of h) {
          bl.push([v, 1]);
          while (bl.length > 1 && bl[bl.length - 1][0] > bl[bl.length - 2][0]) { const b = bl.pop(), a = bl[bl.length - 1]; a[0] = (a[0] * a[1] + b[0] * b[1]) / (a[1] + b[1]); a[1] += b[1]; }
        }
        const y = [];
        for (const [v, n] of bl) for (let i = 0; i < n; i++) y.push(v);
        r.y = y.map((_, i) => { let s = 0, c = 0; for (let j = -4; j <= 4; j++) { const q = clamp(i + j, 0, y.length - 1); s += y[q]; c++; } return s / c - (rio ? .5 : .2); });
      }
      const H = this.H, n = H.length;
      for (const rio of [false, true]) {
        const dist = new Float32Array(n).fill(1e9), nivel = new Float32Array(n), R = rio ? 46 : 20;
        for (const r of this.rios) if ((r.w > 8) === rio) r.p.forEach((p, i) => this.cercaDe(p[0], p[1], R, (k, d) => { if (d < dist[k]) { dist[k] = d; nivel[k] = r.y[i]; } }));
        for (let k = 0; k < n; k++) {
          const d = dist[k];
          if (d > R) continue;
          if (rio) {
            const lecho = nivel[k] - 1.5 + suave(8, 15, d) * 1.1, orilla = Math.max(H[k], nivel[k] + .7);
            H[k] = lecho + (orilla - lecho) * suave(13, 40, d);
          } else {
            const baja = clamp(H[k] - nivel[k] + .6, 0, 3.5);
            H[k] -= baja * (1 - suave(7, 20, d));
          }
        }
      }
    }

    async relieve() {
      const { nx, nz, hx, hz, fn, fr } = this.m;
      const carga = async src => {
        const img = await src; // app.js entrega el suelo ya reducido en el teléfono
        if (typeof img !== 'string') return textura(img);
        const o = new Image();
        o.src = img;
        await o.decode();
        return textura(o);
      };
      const textura = img => {
        const t = new THREE.Texture(img);
        t.encoding = THREE.sRGBEncoding;
        t.anisotropy = 8;
        t.flipY = false;
        t.needsUpdate = true;
        if (img.close) t.onUpdate = () => { t.onUpdate = null; img.close(); }; // ya está en la tarjeta
        return t;
      };
      const fotos = Promise.all([carga(this.d.suelo), carga(this.d.lejos)]); // se abren en otro hilo mientras aquí se calcula el terreno
      this.H = Float32Array.from(dec(this.d.terreno.h, Int16Array), v => (v + 10000) / 10 - Y0);
      this.leeVias();
      this.quitaLomaViaducto();
      this.asientaVias();
      this.enderezaVias();
      this.allanaPlaza();
      this.allanaParques();
      this.asientaPista();
      this.asientaObras?.(); // terrenos llanos de las grandes obras (grandes.js)
      this.asientaRios();

      const [tex, lejos] = await fotos;
      this.texturaSuelo = tex; // pasto.js toma de aquí el color de las matas
      const nada = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
      nada.needsUpdate = true;
      // uniformes compartidos con vías; uMapa: R = luz de luminarias, G = lecho de río
      Object.assign(this.U, { uRuido: { value: texturaRuido() }, uMapa: { value: nada }, uCaja: { value: new THREE.Vector2(hx, hz) }, uLejos: { value: lejos }, uRadio: { value: fr } });

      const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: .95 });
      const { OLAYA } = Ciudad.parques, PR = OLAYA.PRADO, EX = OLAYA.EXPLANADA, n = v => v.toFixed(5);
      mat.onBeforeCompile = s => {
        for (const k of ['uMojado', 'uNoche', 'uRuido', 'uMapa', 'uCaja', 'uLejos', 'uRadio']) s.uniforms[k] = this.U[k];
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying float vD;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvW=position; vD=length(mvPosition.xyz);');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vW; varying float vD;
          uniform float uMojado,uNoche,uRadio; uniform sampler2D uRuido,uMapa,uLejos; uniform vec2 uCaja;
          vec2 gBache=vec2(0.); float gRug=.95; vec2 gMapa=vec2(0.);
          ${GLSL_COLOR}`)
          .replace('#include <map_fragment>', `
          vec2 p=vW.xz;
          vec4 nA=texture2D(uRuido,p/2.7)*.55+texture2D(uRuido,mat2(.6,-.8,.8,.6)*p/8.3)*.45; nA=clamp((nA-.5)*1.35+.5,0.,1.);
          vec4 nB=texture2D(uRuido,mat2(.8,.6,-.6,.8)*p/29.), nC=texture2D(uRuido,p/310.);
          nB=mix(nB,vec4(.5),smoothstep(500.,2400.,vD)*.8);
          float cerca=1.-smoothstep(60.,420.,vD), muyCerca=1.-smoothstep(12.,70.,vD);
          // el borde entre píxeles de la imagen se deshace con ruido
          vec2 corre=((nB.ra-.5)*3.4+(nA.ra-.5)*1.4)*cerca/(2.*uCaja);
          vec3 fina=texture2D(map,vUv+corre).rgb, media=texture2D(map,vUv,3.).rgb;
          float v0=verdor(fina), vm=verdor(media);
          vec3 c=mix(media,fina,clamp(max(v0,vm)*1.3+.25*(1.-cerca),0.,1.));
          float borde=min(uCaja.x-abs(p.x),uCaja.y-abs(p.y));
          vec3 cl=texture2D(uLejos,(p/uRadio)*.5+.5).rgb;
          c=mix(cl,c,smoothstep(0.,900.,borde+(nC.r-.5)*260.));
          float v=verdor(c);
          c=natural(c,v);
          float mz=maleza(c,nA.r,nB.r,nC.g)*(1.-v); c=mix(c,yerba(c),mz); v=max(v,mz*.72);
          float lum=dot(c,vec3(.3,.6,.1));
          // vegetación: manchas de pasto, rastrojo y tierra
          vec3 pasto=c*mix(vec3(.80,.82,.78),vec3(1.20,1.18,1.12),nB.r);
          pasto=mix(pasto,pasto*vec3(1.22,1.05,.86),smoothstep(.56,.82,nB.a)*.45);
          pasto*=mix(1.,.58+.84*nA.r,cerca)*mix(1.,.62+.76*nA.g,muyCerca);
          vec3 tierra=vec3(.150,.098,.060)*(.75+.5*nA.r);
          float calva=smoothstep(.66,.80,nB.b*.55+nC.a*.45+(nA.r-.5)*.3)*smoothstep(.035,.09,lum)*.6;
          pasto=mix(pasto,tierra,calva*cerca);
          // suelo duro: patios de concreto, afirmado y polvo
          vec2 losa=abs(fract(p/2.4)-.5); float junta=smoothstep(.478,.492,max(losa.x,losa.y));
          vec3 duro=c*(.80+.40*nB.r)*(.88+.24*nC.a);
          float zona=smoothstep(.46,.60,nB.a*.6+nC.r*.4);
          duro=mix(duro*vec3(1.06,.96,.84),duro*(1.-.22*junta*muyCerca),zona);
          duro*=mix(1.,.80+.40*nA.r,cerca)*mix(1.,.84+.32*nA.g,muyCerca);
          duro*=1.-.30*smoothstep(.56,.74,nA.a*.5+nB.b*.5)*cerca;
          float mv=smoothstep(.25,.65,v+(nA.r-.5)*.5*cerca);
          // parque Olaya Herrera: prado podado y explanada de la estación (contorno en parques.js)
          vec2 oq=p-vec2(${n(OLAYA.C[0])},${n(OLAYA.C[1])});
          if(abs(oq.x)<115.&&abs(oq.y)<75.){
            oq=vec2(dot(oq,vec2(${n(OLAYA.c)},${n(OLAYA.s)})),dot(oq,vec2(${n(-OLAYA.s)},${n(OLAYA.c)})));
            vec2 e1=abs(oq-vec2(${n(PR[0])},${n(PR[1])}))-vec2(${n(PR[2])},${n(PR[3])}), e2=abs(oq-vec2(${n(EX[0])},${n(EX[1])}))-vec2(${n(EX[2])},${n(EX[3])});
            float explanada=1.-smoothstep(-.12,.12,max(e2.x,e2.y)), prado=(1.-smoothstep(-.7,.2,max(e1.x,e1.y)+(nA.r-.5)*.8))*(1.-explanada);
            vec3 podado=vec3(.0685,.0844,.0252)*mix(vec3(.84,.88,.80),vec3(1.16,1.12,1.05),nB.r)*mix(1.,.72+.56*nA.r,cerca)*mix(1.,.62+.76*nA.g,muyCerca);
            pasto=mix(pasto,podado,prado); mv=mix(mv,1.-.55*smoothstep(.66,.84,nB.b*.5+nA.a*.5)*muyCerca,prado);
            duro=mix(duro,vec3(.185,.178,.162)*(.86+.28*nB.r)*(1.-.20*junta*muyCerca)*mix(1.,.84+.32*nA.g,muyCerca),explanada); mv*=1.-explanada; zona=mix(zona,1.,explanada);
          }
          c=mix(duro,pasto,mv);
          // a pocos metros: briznas en el prado; losas con juntas o recebo con piedra en el piso duro
          float pie=1.-smoothstep(10.,42.,vD); vec2 gPie=vec2(0.);
          if(pie>.01){
            vec2 q1=mat2(.9,.44,-.44,.9)*p/1.61, q2=mat2(.6,-.8,.8,.6)*p/.57; vec4 f1=texture2D(uRuido,q1), f2=texture2D(uRuido,q2);
            float grano=clamp((f1.g*.5+f2.g*.5-.5)*1.9+.5,0.,1.), mancha=nA.r*.6+nA.a*.4; // el grano fino no repite dibujo; las manchas vienen de escalas mayores
            vec3 llano=pasto/max(mix(1.,.58+.84*nA.r,cerca)*mix(1.,.62+.76*nA.g,muyCerca),.3); // sin las manchas pensadas para verse de lejos
            vec3 brizna=mix(llano,vec3(dot(llano,vec3(.35,.5,.15)))*vec3(.84,1.14,.44),.55)*(.34+.86*grano+.30*mancha)*mix(vec3(.90,1.04,.82),vec3(1.14,1.04,.92),f1.a*.4+nA.a*.6);
            vec2 lq=floor(p/2.4); float tono=fract(sin(dot(lq,vec2(12.9898,78.233)))*43758.5), px=max(fwidth(p.x),fwidth(p.y)), jd=(.5-max(losa.x,losa.y))*2.4, raja=1.-smoothstep(.010,.014+px*1.4,jd);
            float gris=dot(duro,vec3(.33,.45,.22)); vec3 loza=mix(vec3(gris),duro,.45)*vec3(1.03,1.,.95)*(.84+.22*tono)*(.74+.36*grano+.12*mancha); loza=mix(loza,vec3(.055,.058,.040),raja*.72);
            vec3 recebo=duro*(.44+.60*grano+.42*mancha); recebo=mix(recebo,vec3(gris)*1.3,smoothstep(.60,.70,f2.r*.7+f1.b*.3)*.40); recebo=mix(recebo,recebo*.6,smoothstep(.60,.70,f2.b*.6+f1.r*.4)*.5);
            c=mix(c,mix(mix(recebo,loza,zona),brizna,mv),pie);
            gPie=(vec2(texture2D(uRuido,q1+vec2(.02,0.)).r,texture2D(uRuido,q1+vec2(0.,.02)).r)-f1.r)*mix(.9,1.6,mv)*mix(1.-.7*zona,1.,mv)*pie;
          }
          // lecho de los ríos: grava y piedra
          gMapa=texture2D(uMapa,p/uCaja*.5+.5).rg;
          float grava=smoothstep(.35,.62,gMapa.g+(nA.r-.5)*.35)*smoothstep(20.,320.,borde+(nC.r-.5)*60.);
          vec3 cg=mix(vec3(.085,.080,.070),vec3(.24,.23,.21),smoothstep(.2,.7,texture2D(uRuido,p/6.).b))*(.7+.6*nA.g);
          c=mix(c,cg,grava);
          vec2 r8=mat2(.6,-.8,.8,.6)*p/8.3; float n8=texture2D(uRuido,r8).r;
          gBache=(vec2(texture2D(uRuido,r8+vec2(.036,-.048)).r,texture2D(uRuido,r8+vec2(.048,.036)).r)-n8)*mix(.7,1.9,mv)*cerca;
          vec2 q9=vec2(texture2D(uRuido,mat2(.8,.6,-.6,.8)*(p+vec2(3.,0.))/29.).r,texture2D(uRuido,mat2(.8,.6,-.6,.8)*(p+vec2(0.,3.))/29.).r)-nB.r;
          gBache+=q9*1.1*mv*(1.-smoothstep(500.,1500.,vD))+gPie;
          float llanoS=(vec4(normalize(vNormal),0.)*viewMatrix).y, lejosS=smoothstep(140.,620.,vD);  // el agua se empoza en lo plano y de cerca; en una ladera lejana el brillo parecía nieve
          float charco=uMojado*(1.-mv)*smoothstep(.42,.62,nB.r)*smoothstep(.965,.992,llanoS)*(1.-lejosS);
          c*=1.-uMojado*mix(.34,.20,mv);
          gRug=mix(mix(.93,.99,mv),mix(mix(.62,.42,smoothstep(.93,.99,llanoS)),.72,mv)+.3*lejosS*(1.-mv),uMojado); gRug=mix(gRug,.08,charco*.85); gBache*=1.-charco;
          diffuseColor.rgb=c;`)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRug;')
          .replace('#include <normal_fragment_maps>', 'normal=normalize(normal-(viewMatrix*vec4(gBache.x,0.,gBache.y,0.)).xyz);')
          .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.55)*gMapa.r*uNoche*3.6;')
          .replace('#include <output_fragment>', '#include <output_fragment>\ngl_FragColor.a=1.-.01*mv;'); // el prado no refleja cuando llueve (post.js)
      };
      const paso = 100, dx = 2 * hx / (nx - 1), dz = 2 * hz / (nz - 1), H = this.H;
      const normal = (a, b) => {
        const sx = (H[b * nx + Math.min(nx - 1, a + 1)] - H[b * nx + Math.max(0, a - 1)]) / (2 * dx);
        const sz = (H[Math.min(nz - 1, b + 1) * nx + a] - H[Math.max(0, b - 1) * nx + a]) / (2 * dz), l = Math.hypot(sx, 1, sz);
        return [-sx / l, 1 / l, -sz / l];
      };
      for (let j0 = 0; j0 < nz - 1; j0 += paso) for (let i0 = 0; i0 < nx - 1; i0 += paso) {
        const ni = Math.min(paso, nx - 1 - i0) + 1, nj = Math.min(paso, nz - 1 - j0) + 1;
        const P = new Float32Array(ni * nj * 3), N = new Float32Array(ni * nj * 3), T = new Float32Array(ni * nj * 2), I = [];
        for (let j = 0; j < nj; j++) for (let i = 0; i < ni; i++) {
          const a = i0 + i, b = j0 + j, k = j * ni + i, x = -hx + a * dx, z = -hz + b * dz;
          P.set([x, H[b * nx + a], z], k * 3);
          T.set([(x + hx) / (2 * hx), (z + hz) / (2 * hz)], k * 2);
          N.set(normal(a, b), k * 3);
          if (i < ni - 1 && j < nj - 1) I.push(k, k + ni, k + 1, k + 1, k + ni, k + ni + 1);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(P, 3));
        g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
        g.setAttribute('uv', new THREE.BufferAttribute(T, 2));
        g.setIndex(I);
        g.computeBoundingSphere();
        for (const a of [...Object.values(g.attributes), g.index]) a.onUpload(function () { this.array = null; }); // las alturas se consultan en H
        const m = new THREE.Mesh(g, mat);
        m.receiveShadow = true;
        m.renderOrder = 1; // después de edificios y vías: evita pintar dos veces el mismo píxel
        this.raiz.add(m);
      }
      this.montanas(normal);
    }

    // Montañas de 80 km con un hueco donde va la zona detallada y una franja que cose los dos bordes.
    montanas(normal) {
      const { nx, nz, hx, hz, fn, fr } = this.m, celda = 2 * fr / (fn - 1), H = this.H;
      const F = Float32Array.from(dec(this.d.terreno.f, Int16Array), v => v - Y0);
      const alto = (x, z) => {
        const u = clamp((x + fr) / celda, 0, fn - 1.001), v = clamp((z + fr) / celda, 0, fn - 1.001), a = u | 0, b = v | 0, s = u - a, t = v - b, k = b * fn + a;
        return (F[k] * (1 - s) + F[k + 1] * s) * (1 - t) + (F[k + fn] * (1 - s) + F[k + fn + 1] * s) * t;
      };
      const i0 = Math.floor((fr - hx - 250) / celda), j0 = Math.floor((fr - hz - 250) / celda), X = fr - i0 * celda, Z = fr - j0 * celda;
      const P = [], N = [], sectores = Array.from({ length: 10 }, () => []);
      const sector = (x, z) => sectores[Math.min(9, Math.floor((Math.atan2(z, x) / Math.PI + 1) * 5))];
      for (let j = 0; j < fn; j++) for (let i = 0; i < fn; i++) {
        const k = j * fn + i;
        P.push(-fr + i * celda, F[k], -fr + j * celda);
        const sx = (F[j * fn + Math.min(fn - 1, i + 1)] - F[j * fn + Math.max(0, i - 1)]) / (2 * celda), sz = (F[Math.min(fn - 1, j + 1) * fn + i] - F[Math.max(0, j - 1) * fn + i]) / (2 * celda), l = Math.hypot(sx, 1, sz);
        N.push(-sx / l, 1 / l, -sz / l);
        const hueco = i >= i0 && i < fn - 1 - i0 && j >= j0 && j < fn - 1 - j0;
        if (i < fn - 1 && j < fn - 1 && !hueco) sector(-fr + (i + .5) * celda, -fr + (j + .5) * celda).push(k, k + fn, k + 1, k + 1, k + fn, k + fn + 1);
      }
      const borde = [];
      for (let i = 0; i < nx - 1; i++) borde.push([i, 0]);
      for (let j = 0; j < nz - 1; j++) borde.push([nx - 1, j]);
      for (let i = nx - 1; i > 0; i--) borde.push([i, nz - 1]);
      for (let j = nz - 1; j > 0; j--) borde.push([0, j]);
      borde.push([0, 0]);
      const anillos = [0, .06, .16, .3, .5, .75, 1], v0 = P.length / 3, na = anillos.length;
      borde.forEach(([a, b], q) => {
        const x = -hx + a * 2 * hx / (nx - 1), z = -hz + b * 2 * hz / (nz - 1), y = H[b * nx + a], salto = y - alto(x, z), n0 = normal(a, b);
        anillos.forEach((t, r) => {
          const x2 = x + (x / hx * X - x) * t, z2 = z + (z / hz * Z - z) * t, e = 40;
          P.push(x2, r ? alto(x2, z2) + salto * (1 - t) * (1 - t) : y, z2);
          const sx = (alto(x2 + e, z2) - alto(x2 - e, z2)) / (2 * e), sz = (alto(x2, z2 + e) - alto(x2, z2 - e)) / (2 * e), l = Math.hypot(sx, 1, sz);
          const nxz = [-sx / l, 1 / l, -sz / l].map((v, i) => v * t + n0[i] * (1 - t)), m = Math.hypot(...nxz);
          N.push(nxz[0] / m, nxz[1] / m, nxz[2] / m);
          if (q && r) { const k = v0 + q * na + r; sector(x2, z2).push(k - 1, k, k - na - 1, k, k - na, k - na - 1); }
        });
      });
      const mat = new THREE.MeshStandardMaterial({ roughness: .97 });
      mat.onBeforeCompile = s => {
        for (const k of ['uMojado', 'uRuido', 'uLejos', 'uRadio', 'uCaja']) s.uniforms[k] = this.U[k];
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying float vD;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvW=position; vD=length(mvPosition.xyz);');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vW; varying float vD; uniform float uMojado,uRadio; uniform sampler2D uRuido,uLejos; uniform vec2 uCaja; vec2 gBache=vec2(0.);
          ${GLSL_COLOR}`)
          .replace('#include <map_fragment>', `
          vec2 p=vW.xz;
          vec4 nB=texture2D(uRuido,p/173.), nC=texture2D(uRuido,p/1310.);
          vec3 c=texture2D(uLejos,(p+(nB.ra-.5)*70.)/uRadio*.5+.5).rgb;
          float v=verdor(c); c=natural(c,v);
          float monte=v*(1.-smoothstep(.06,.12,dot(c,vec3(.3,.6,.1))));   // lo oscuro y verde es bosque
          // junto a la zona detallada el grano se apaga para que no se note la unión
          vec2 fuera=max(abs(p)-uCaja,0.); float lejania=smoothstep(0.,2600.,max(fuera.x,fuera.y)); monte*=lejania;
          c*=mix(.90+.20*nB.r,.76+.48*nB.b,monte)*(.88+.24*nC.r);
          vec2 b1=vec2(texture2D(uRuido,(p+vec2(6.,0.))/173.).b,texture2D(uRuido,(p+vec2(0.,6.))/173.).b)-nB.b;
          vec2 b2=vec2(texture2D(uRuido,(p+vec2(40.,0.))/1310.).r,texture2D(uRuido,(p+vec2(0.,40.))/1310.).r)-nC.r;
          gBache=b1*mix(.1,1.,monte)*(1.-smoothstep(3000.,16000.,vD))+b2*2.2*lejania;
          diffuseColor.rgb=c*(1.-.2*uMojado);`)
          .replace('#include <normal_fragment_maps>', 'normal=normalize(normal-(viewMatrix*vec4(gBache.x,0.,gBache.y,0.)).xyz);');
      };
      // un gajo por rumbo: solo se dibujan los que mira la cámara
      const pos = new THREE.Float32BufferAttribute(P, 3), nor = new THREE.Float32BufferAttribute(N, 3);
      for (const I of sectores) {
        const g = new THREE.BufferGeometry(), caja = new THREE.Box3(), v = new THREE.Vector3();
        g.setAttribute('position', pos);
        g.setAttribute('normal', nor);
        g.setIndex(I);
        for (const k of I) caja.expandByPoint(v.fromBufferAttribute(pos, k));
        g.boundingSphere = caja.getBoundingSphere(new THREE.Sphere());
        const o = new THREE.Mesh(g, mat);
        o.renderOrder = 2;
        this.raiz.add(o);
      }
    }
  });
}
