// Estado posterior al sismo: lotes con escombros y capas de datos.
// Los escombros y cerramientos son esquemáticos: no reconstruyen lo que hay en cada sitio.
'use strict';
{
  // Une geometrías simples en una, con color lineal por vértice. piezas = [geometría, [r, g, b]]
  const une = piezas => {
    const P = [], N = [], C = [];
    for (const [g0, c] of piezas) {
      const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position.array, n = g.attributes.normal.array;
      for (let i = 0; i < p.length; i += 3) { P.push(p[i], p[i + 1], p[i + 2]); N.push(n[i], n[i + 1], n[i + 2]); C.push(c[0], c[1], c[2]); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    return g;
  };
  const caja = (a, h, f, x = 0, y = 0, z = 0, giro = 0) => new THREE.BoxGeometry(a, h, f).rotateY(giro).translate(x, y, z);
  const varilla = (pts, r = .016) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 4, r, 3, false);
  const OXIDO = [.13, .062, .035];

  // placa partida con acero expuesto en el borde roto
  const placa = s => {
    const f = new THREE.Shape(), pts = [[-1, -.62], [.55, -.66], [.95, -.25], [.70, .05], [1.02, .38], [.62, .64], [-.35, .60], [-1.02, .66]];
    pts.forEach(([x, y], i) => { const a = x + (rnd(s + i) - .5) * .22, b = y + (rnd(s + i + 40) - .5) * .18; if (i) f.lineTo(a, b); else f.moveTo(a, b); });
    const g = new THREE.ExtrudeGeometry(f, { depth: .13, bevelEnabled: false }).rotateX(-Math.PI / 2), l = [[g, [.40, .385, .355]]];
    for (let i = 0; i < 2; i++) { const z = -.3 + i * .5, c = rnd(s + i + 70) - .5; l.push([varilla([[.5, .07, z], [1.1, .08, z + c * .1], [1.4 + c * .3, .16 + rnd(s + i) * .25, z + c * .4]]), OXIDO]); }
    return une(l);
  };
  const terron = s => { const g = new THREE.IcosahedronGeometry(.5, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .72 + .5 * rnd(Math.round(x * 90) * 3 + Math.round(y * 90) * 7 + Math.round(z * 90) * 13 + s); p.setXYZ(i, x * k, y * k * .7, z * k); } g.computeVertexNormals(); return une([[g, [.385, .36, .32]]]); };
  const ladrillos = s => { const l = []; for (let i = 0; i < 9; i++) { const a = rnd(s + i) * 6.28, d = rnd(s + i + 20) * .75, t = rnd(s + i + 60); l.push([caja(.30, .11, .15, 0, 0, 0).rotateZ((t - .5) * 1.1).rotateY(a * 2).translate(Math.cos(a) * d, .06 + t * .10, Math.sin(a) * d), t < .3 ? [.36, .33, .28] : [.33 + t * .06, .155 + t * .03, .09]]); } return une(l); };
  const maraña = s => { const l = []; for (let i = 0; i < 5; i++) { const q = k => rnd(s + i * 5 + k) - .5; l.push([varilla([[q(1) * .5, 0, q(2) * .5], [q(3) * .7, .55, q(4) * .7], [q(5) * 1.4, .9 + q(6) * .5, q(7) * 1.4], [q(5) * 2.2, .75 + q(8) * .8, q(7) * 2.2]], .014), OXIDO]); } return une(l); };

  mezcla(class {
    // Tramo de vía más cercano a un punto: posición, dirección unitaria y ancho
    viaCercana(x, z) {
      const co = this.coVias || (this.coVias = dec(this.d.vias.co, Int16Array)); let k = 0, mejor = 1e9, r = null;
      for (const [cl, w, , , , n] of this.m.roads) {
        for (let i = 1; i < n && cl < 5; i++) {
          const ax = co[(k + i - 1) * 2] / 5, az = co[(k + i - 1) * 2 + 1] / 5, dx = co[(k + i) * 2] / 5 - ax, dz = co[(k + i) * 2 + 1] / 5 - az, l2 = dx * dx + dz * dz || 1, t = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1), d = Math.hypot(ax + dx * t - x, az + dz * t - z);
          if (d < mejor) { const l = Math.sqrt(l2); mejor = d; r = { x: ax + dx * t, z: az + dz * t, ux: dx / l, uz: dz / l, w, d }; }
        }
        k += n;
      }
      return r;
    }

    materialLote() {
      const m = new THREE.MeshStandardMaterial({ color: 0x9c2413, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
      m.onBeforeCompile = s => {
        s.uniforms.uTinte = this.U.uTinte; s.uniforms.uNoche = this.U.uNoche;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float orilla; varying float vO; varying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvO = orilla; vW = position;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          varying float vO; varying vec3 vW; uniform float uTinte, uNoche;
          float az2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
          float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(az2(i), az2(i + vec2(1., 0.)), f.x), mix(az2(i + vec2(0., 1.)), az2(i + 1.), f.x), f.y); }`)
          .replace('#include <color_fragment>', `
          float px = fwidth(vW.x) + fwidth(vW.z), n = ruido(vW.xz * .45) * .5 + ruido(vW.xz * 1.9) * .3 + ruido(vW.xz * 6.) * .2, k = 1. - smoothstep(.15, .6, px);
          vec2 g = floor(vW.xz * 9. + (vec2(ruido(vW.xz * 5.), ruido(vW.xz * 5. + 7.)) - .5) * 3.); float gr = az2(g);
          vec3 c = mix(vec3(.17, .15, .125), vec3(.36, .33, .285), n); c = mix(c, vec3(.23, .145, .10), step(.88, gr) * k * .7); c *= 1. + (gr - .5) * .55 * k;
          float lum = dot(c, vec3(.2126, .7152, .0722)), filo = 1. - smoothstep(.07, .07 + fwidth(vO), vO);
          float tinte = uTinte * smoothstep(60., 220., length(vViewPosition)); // de cerca se ven los colores naturales
          vec3 rojo = mix(vec3(.30, .013, .009) * (.25 + 2.9 * lum), vec3(.46, .018, .012), filo * .9);
          diffuseColor.rgb = mix(c, rojo, .84 * tinte);`)
          .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(.46, .018, .012) * .09 * uNoche * tinte;');
      };
      m.customProgramCacheKey = () => 'lote-cerca'; return m;
    }

    materialCascote() { // con el color por daño activo, de lejos las piezas toman un velo rojizo
      const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 });
      m.onBeforeCompile = s => { s.uniforms.uTinte = this.U.uTinte; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTinte;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .13, .09) * (.35 + 1.4 * diffuseColor.g), .55 * uTinte * smoothstep(60., 220., length(vViewPosition)));'); };
      m.customProgramCacheKey = () => 'cascote-cerca'; return m;
    }

    // Lotes de los edificios colapsados o demolidos
    escombros(lista) {
      const P = [], O = [], I = [], tramos = new Map(), zonas = new Map(), T = [0, .10, .34, .62, .86], hx = this.m.hx, hz = this.m.hz;
      const perfil = [.0, .30, .72, .95, 1];
      for (const b of lista) {
        const k = this.ini[b], m = this.nv[b], borde = [], area = this.areaEd[b], S = b * 1.37; let cx = 0, cz = 0; const q = [];
        for (let i = 0; i < m; i++) { const x = this.co[(k + i) * 2] / 5, z = this.co[(k + i) * 2 + 1] / 5; q.push([x, z]); cx += x / m; cz += z / m; }
        for (let i = 0; i < m; i++) { const a = q[i], c = q[(i + 1) % m], n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 2.2)); for (let j = 0; j < n; j++) borde.push([a[0] + (c[0] - a[0]) * j / n, a[1] + (c[1] - a[1]) * j / n]); }
        const alto = clamp(Math.sqrt(area) * .10 * (1 + (this.lv[b] & 127) * .10), .5, 3.4), n = borde.length, o = P.length / 3, i0 = I.length;
        // montones suaves: ruido continuo en planta, no por vértice
        const nodo = (i, j) => rnd(i * 3.17 + j * 57.3 + 11), monte = (x, z, e) => { const u = x / e, v = z / e, i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, a = s * s * (3 - 2 * s), c = t * t * (3 - 2 * t); return (nodo(i, j) * (1 - a) + nodo(i + 1, j) * a) * (1 - c) + (nodo(i, j + 1) * (1 - a) + nodo(i + 1, j + 1) * a) * c; };
        const cota = (x, z, t, r) => this.suelo(x, z) + .14 + (t ? alto * r * (.25 + .95 * monte(x, z, 4.6) + .35 * monte(x + 90, z, 1.9)) : 0);
        T.forEach((t, r) => { for (const [bx, bz] of borde) { const x = bx + (cx - bx) * t, z = bz + (cz - bz) * t; P.push(x, cota(x, z, t, perfil[r]), z); O.push(t); } });
        P.push(cx, cota(cx, cz, 1, .8), cz); O.push(1); const pico = o + n * T.length;
        for (let r = 0; r < T.length; r++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = o + r * n + i, c = o + r * n + j; if (r < T.length - 1) I.push(a, a + n, c, c, a + n, c + n); else I.push(a, pico, c); }
        tramos.set(b, { v: o, nv: P.length / 3 - o, i: i0, ni: I.length - i0 });
        const c = Math.floor((cx + hx) / 700) * 100 + Math.floor((cz + hz) / 700), z = zonas.get(c) || { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9, l: [] }; zonas.set(c, z);
        z.x0 = Math.min(z.x0, cx); z.x1 = Math.max(z.x1, cx); z.z0 = Math.min(z.z0, cz); z.z1 = Math.max(z.z1, cz); z.l.push({ b, q, borde, cx, cz, area, alto, S, k });
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('orilla', new THREE.Float32BufferAttribute(O, 1)); g.setIndex(I); g.computeVertexNormals();
      this.matLote = this.materialLote(); const lote = new THREE.Mesh(g, this.matLote); lote.receiveShadow = true; this.capa('edificios', lote, this.despues);
      this.obraLotes = { malla: lote, tramos, zonas: [] }; // lo usa obra.js para retirar escombros lote por lote

      const cascote = this.materialCascote(), malla = this.materialMalla(), formas = [placa(1), placa(9), terron(3), terron(8), ladrillos(5), maraña(2)];
      this.porCompilar?.push([cascote, true], [malla]);
      for (const z of zonas.values()) {
        const caja = [z.x0, z.x1, z.z0, z.z1, this.suelo((z.x0 + z.x1) / 2, (z.z0 + z.z1) / 2)];
        const grandes = this.capa('edificios', new Ciudad.Cercano(caja, 750, () => this.piezas(z.l, formas, cascote, 0, 4)), this.despues);
        const menudos = this.capa('edificios', new Ciudad.Cercano(caja, 330, () => [...this.piezas(z.l, formas, cascote, 4, 6), this.cerramiento(z.l, malla)]), this.despues);
        this.obraLotes.zonas.push({ lotes: z.l.map(l => l.b), grandes, menudos });
      }
    }

    piezas(lotes, formas, mat, desde, hasta) {
      const D = [.10, .07, .16, .12, .14, .035], MX = [26, 18, 44, 34, 40, 9], o = new THREE.Object3D(), c = new THREE.Color(), sale = [];
      for (let f = desde; f < hasta; f++) {
        const M = [], K = [], tramos = new Map();
        for (const { b, borde, cx, cz, area, alto, S } of lotes) {
          const n = clamp(Math.round(area * D[f]), f < 4 ? 3 : 1, MX[f]); tramos.set(b, [M.length, n]);
          for (let i = 0; i < n; i++) {
            const a = q => rnd(S + f * 131 + i * 7.13 + q), p = borde[a(1) * borde.length | 0], t = f === 5 ? .3 + .6 * a(2) : f < 2 ? .30 + .67 * (1 - Math.sqrt(a(2))) : .12 + .85 * (1 - Math.sqrt(a(2))), x = p[0] + (cx - p[0]) * t, z = p[1] + (cz - p[1]) * t;
            const e = f < 2 ? .55 + .85 * a(3) : f < 4 ? .45 + 1.1 * a(3) * a(3) : 1, y = this.suelo(x, z) + .14 + alto * clamp(t * 2.1, 0, .95) * .9 - (f < 2 ? .06 : .02);
            const tira = Math.min(.55, .2 + alto * .22); o.position.set(x, y, z); o.rotation.set(f === 5 ? 0 : (a(4) - .5) * 2 * tira, a(5) * 6.283, f === 5 ? 0 : (a(6) - .5) * 2 * tira); o.scale.set(e, f < 2 ? .8 + e * .5 : e * (.7 + .5 * a(7)), e); o.updateMatrix(); M.push(o.matrix.clone());
            const v = .72 + .5 * a(8); K.push(c.clone().setRGB(v, v * (.97 + .03 * a(9)), v * (.92 + .06 * a(9))));
          }
        }
        const im = new THREE.InstancedMesh(formas[f], mat, M.length); M.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, K[i]); }); im.frustumCulled = false; im.castShadow = f < 4; im.receiveShadow = true; im.tramosLote = tramos; this.recortaPieza?.(im); sale.push(im);
      }
      return sale;
    }

    materialMalla() { // tela verde de cerramiento de obra
      const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .8 });
      m.onBeforeCompile = s => {
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 tela; varying vec2 vT;').replace('#include <project_vertex>', '#include <project_vertex>\nvT = tela;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vT;').replace('#include <color_fragment>', `#include <color_fragment>
          if (vT.y > -.5) { float w = fwidth(vT.x) / .05, k = 1. - smoothstep(.3, .9, w); diffuseColor.rgb *= 1. - .25 * k * (.5 + .5 * sin(vT.x * 125.7)); diffuseColor.rgb *= .84 + .22 * sin(vT.x * 2.3 + sin(vT.x * .9) * 2.) * smoothstep(0., .5, vT.y) ; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.33, .30, .25), .5 * (1. - smoothstep(0., .5, vT.y))); }`);
      };
      m.customProgramCacheKey = () => 'tela'; return m;
    }
    cerramiento(lotes, mat) {
      const P = [], N = [], C = [], T = [], tramos = new Map(), v = (x, y, z, nx, nz, c, u, w) => { P.push(x, y, z); N.push(nx, 0, nz); C.push(...c); T.push(u, w); };
      const VERDE = [.045, .17, .085], PALO = [.30, .20, .11];
      for (const { b, q, k, S } of lotes) { const v0 = P.length / 3; q.forEach((a, i) => {
        if (this.contacto[k + i]) return; const c = q[(i + 1) % q.length], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz); if (l < 1.2) return;
        const ux = dx / l, uz = dz / l, nx = uz, nz = -ux, n = Math.max(1, Math.round(l / 2.4)), en = t => { const x = a[0] + dx * t + nx * .55, z = a[1] + dz * t + nz * .55; return [x, this.suelo(x, z), z]; };
        for (let j = 0; j <= n; j++) {
          const p = en(j / n); for (const [ex, ez, mx, mz] of [[ux, uz, nx, nz], [nx, nz, -ux, -uz]]) { const w = .045, y0 = p[1] - .2, y1 = p[1] + 2.05; const A = [p[0] - ex * w, p[2] - ez * w], B = [p[0] + ex * w, p[2] + ez * w]; for (const [Q, y] of [[A, y0], [B, y0], [B, y1], [A, y0], [B, y1], [A, y1]]) v(Q[0], y, Q[1], mx, mz, PALO, 0, -1); }
          if (j === n || (n > 3 && i === this.frente[b] && j === (n >> 1))) continue; // paso de acceso
          const r = en((j + 1) / n), u = j * l / n, u2 = (j + 1) * l / n, h = 1.78 + rnd(S + j) * .14, h2 = 1.78 + rnd(S + j + 1) * .14;
          for (const [Q, y, s, w] of [[p, .1, u, 0], [r, .1, u2, 0], [r, h2, u2, 1], [p, .1, u, 0], [r, h2, u2, 1], [p, h, u, 1]]) v(Q[0], Q[1] + y, Q[2], nx, nz, VERDE, s, w);
        }
      }); tramos.set(b, [v0, P.length / 3 - v0]); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('tela', new THREE.Float32BufferAttribute(T, 2));
      const o = new THREE.Mesh(g, mat); o.castShadow = true; o.receiveShadow = true; o.tramosCerca = tramos; this.recortaPieza?.(o); return o;
    }

    // Alfiler fino cuya cabeza conserva un tamaño legible en pantalla
    alfileres(puntos, color, barra) {
      const cab = new THREE.SphereGeometry(1, 20, 14), tallo = new THREE.CylinderGeometry(.13, .13, 1, 6, 1, true).translate(0, .5, 0), n1 = cab.attributes.position.count, n2 = tallo.attributes.position.count, g = new THREE.BufferGeometry();
      const P = new Float32Array((n1 + n2) * 3), H = new Float32Array(n1 + n2), I = [...cab.index.array, ...Array.from(tallo.index.array, i => i + n1)]; P.set(cab.attributes.position.array); P.set(tallo.attributes.position.array, n1 * 3); H.fill(1, 0, n1);
      g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('cabeza', new THREE.BufferAttribute(H, 1)); g.setIndex(I);
      const m = new THREE.ShaderMaterial({ uniforms: { uCol: { value: new THREE.Color(...color) }, uBarra: { value: barra ? 1 : 0 }, uNoche: this.U.uNoche },
        vertexShader: `attribute float cabeza; varying float vH; varying vec3 vP, vV;
          void main(){ vec4 c = modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.); float d = length(c.xyz), k = clamp(d * .0045, .3, 22.), alto = 7. + d * .022;
            vec3 p = cabeza > .5 ? vec3(0., alto, 0.) + position * k : vec3(position.x * k, position.y * alto, position.z * k); vH = cabeza; vP = position;
            vec4 q = modelViewMatrix * instanceMatrix * vec4(p, 1.); vV = normalize(mat3(modelViewMatrix) * position); vP.xy = vV.xy; gl_Position = projectionMatrix * q; }`,
        fragmentShader: `uniform vec3 uCol; uniform float uBarra, uNoche; varying float vH; varying vec3 vP, vV;
          void main(){ vec3 n = normalize(vV); float w = fwidth(n.z) + .02; vec3 c = vec3(.80);
            if (vH > .5) { c = mix(vec3(.88), uCol * (.86 + .22 * n.y), smoothstep(.52 - w, .52 + w, n.z)); if (uBarra > .5) c = mix(c, vec3(.9), step(abs(vP.y), .17) * step(abs(vP.x), .58)); }
            gl_FragColor = vec4(c * mix(1., .5, uNoche), 1.); }` });
      const im = new THREE.InstancedMesh(g, m, puntos.length), o = new THREE.Object3D(); puntos.forEach(([x, y, z], i) => { o.position.set(x, y, z); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.frustumCulled = false; return im;
    }

    // ---- capas de datos del sismo (solo "después")
    datosSismo() {
      const color = { 3: [.62, .045, .025], 2: [.86, .33, .035], 1: [.90, .66, .08] };
      for (const n of [3, 2, 1]) {
        const l = this.m.cems.filter(c => c[2] === n).map(([x, z]) => { const b = this.edificioEn(x, z), pie = b >= 0 && (this.dm[b] & 15) !== 3; return [x, pie ? this.alt[b] : this.suelo(x, z), z]; });
        if (l.length) this.capa('copernicus', this.alfileres(l, color[n]), this.despues);
      }
      // límite del área analizada por Copernicus: filo claro y velo tenue
      const A = this.m.aoi, P = [], V = [], I = []; let k = 0, s = 0;
      for (let i = 1; i < A.length; i++) { const n = Math.max(1, Math.ceil(Math.hypot(A[i][0] - A[i - 1][0], A[i][1] - A[i - 1][1]) / 20)); for (let j = i > 1 ? 1 : 0; j <= n; j++) { const x = A[i - 1][0] + (A[i][0] - A[i - 1][0]) * j / n, z = A[i - 1][1] + (A[i][1] - A[i - 1][1]) * j / n, y = this.suelo(x, z); P.push(x, y - 2, z, x, y + 20, z); V.push(0, s, 1, s); s += Math.hypot(A[i][0] - A[i - 1][0], A[i][1] - A[i - 1][1]) / n; if (k) I.push(k - 2, k, k - 1, k, k + 1, k - 1); k += 2; } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('sube', new THREE.Float32BufferAttribute(V, 2)); g.setIndex(I);
      const velo = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uNoche: this.U.uNoche },
        vertexShader: 'attribute vec2 sube; varying vec2 v; void main(){ v = sube; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: 'uniform float uNoche; varying vec2 v; void main(){ float w = fwidth(v.x), g = max(w * 1.1, .015), filo = smoothstep(1. - g - w, 1. - g, v.x) * step(fract(v.y / 60.), .68); gl_FragColor = vec4(vec3(.95, .96, .98) * mix(1., .45, uNoche), max(filo * .85, v.x * v.x * .10)); }' })); velo.renderOrder = 5;
      this.capa('copernicus', velo, this.despues);

      // vías bloqueadas: vallas de obra a lo ancho de la calzada y un alfiler para ubicarlas de lejos
      const NAR = [.72, .20, .03], BLA = [.70, .69, .66], MET = [.22, .22, .21], partes = [];
      for (const y of [.95, .58]) for (let i = 0; i < 8; i++) partes.push([caja(.235, .24, .035, -.82 + i * .235, y, 0), i % 2 ? BLA : NAR]);
      for (const s of [-.8, .8]) { partes.push([caja(.05, 1.2, .05).rotateX(.22).translate(s, .58, .13), MET], [caja(.05, 1.2, .05).rotateX(-.22).translate(s, .58, -.13), MET]); }
      const valla = une(partes), M = [], o = new THREE.Object3D(), pines = [];
      for (const [x, z] of this.m.blocked) {
        const r = this.viaCercana(x, z) || { x, z, ux: 1, uz: 0, w: 6, d: 99 }, c = r.d < 25 ? r : { ...r, x, z }, n = clamp(Math.round(c.w / 2.1), 2, 6);
        for (let i = 0; i < n; i++) { const t = (i - (n - 1) / 2) * 2.05, px = c.x - c.uz * t, pz = c.z + c.ux * t; o.position.set(px, this.suelo(px, pz) + .3, pz); o.rotation.y = Math.atan2(c.ux, c.uz) + (rnd(i + x) - .5) * .16; o.updateMatrix(); M.push(o.matrix.clone()); }
        pines.push([c.x, this.suelo(c.x, c.z), c.z]);
      }
      const im = new THREE.InstancedMesh(valla, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55 }), M.length); M.forEach((m, i) => im.setMatrixAt(i, m)); im.frustumCulled = false; im.castShadow = true;
      this.capa('bloqueos', im, this.despues); this.capa('bloqueos', this.alfileres(pines, [.62, .045, .025], true), this.despues);
      this.armaObra?.(); // obra.js: reconstrucción imaginada, solo dentro del juego
    }
  });
}
