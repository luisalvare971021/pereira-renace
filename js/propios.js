// Los vehículos de quien juega: quedan parqueados donde se baja, y se sube y se baja de ellos caminando (tecla F, 1 a 5 o el botón).
// Las llamadas por código a andar() y juego.cambia() siguen siendo instantáneas; aquí solo entra lo que pide la persona.
// Marco del vehículo: +z al frente, +x a su izquierda, en metros desde el piso de su centro. La pose la calcula cuerpo.js (monta).
'use strict';
const Propios = (() => {
  const yo = { escena: null };
  const P = {};                                        // modo -> vehículo parqueado
  const CERCA = 30;                                    // hasta aquí va caminando por el suyo; más lejos, se lo acercan
  const vuelta = g => ((g % 360) + 540) % 360 - 180;
  const suave = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const A = () => Marcha.ayuda;
  // junto: a qué distancia del eje se para la persona. dura: segundos. recuesta: cuánto se ladea parqueado. traje: desde cuándo lleva la ropa del vehículo (el casco)
  const FICHA = {
    bici: { dura: 1.4, junto: [.68, -.22], recuesta: .13, ojo: [0, 1.60, -.06], traje: .90 },
    moto: { dura: 1.5, junto: [.76, -.20], recuesta: .17, ojo: [0, 1.53, -.12], traje: .90 },
    // puerta: z de sus bordes, altura de abajo, bisagra [x, z], grueso [adentro, afuera] y manijas
    carro: { dura: 1.5, junto: [1.26, -.58], recuesta: 0, puerta: { z0: -.36, z1: .62, y0: .33, y1: 1.40, x: .50, sale: .868, cabina: .72, techo: 1.26, medio: [.95, .05], cintura: 1.0, eje: [.835, .62], abre: 1.12, afuera: [.90, .84, -.20], adentro: [.74, .80, -.02] } },
    volqueta: { dura: 1.6, junto: [1.64, 1.42], recuesta: 0, puerta: { z0: 1.53, z1: 2.49, y0: 1.05, y1: 2.56, x: .90, sale: 1.155, cabina: .98, techo: 2.36, medio: [1.80, 1.95], cintura: 1.72, eje: [1.12, 2.49], abre: 1.42, afuera: [1.19, 1.43, 1.70], adentro: [1.00, 1.50, 1.85] } },
  };
  const tipoDe = modo => modo === 'carro' ? cabinas.SEDAN : modo === 'volqueta' ? cabinas.VOLQUETA : undefined;
  const alMundo = (v, x, z) => [v.x + x * v.c + z * v.s, v.z - x * v.s + z * v.c];
  const alMarco = (v, x, z) => { const a = x - v.x, b = z - v.z; return [a * v.c - b * v.s, a * v.s + b * v.c]; };

  // ================================================================ parquear y volver a usar
  // Con las luces apagadas: el mismo material, y el mismo programa, con su propia noche en cero
  const apagados = new Map();
  function sinLuz(m) {
    if (apagados.has(m)) return apagados.get(m);
    const datos = m.userData;
    m.userData = {}; // clone() pasa userData por JSON, y ahí van texturas
    const n = m.clone();
    m.userData = datos;
    n.onBeforeCompile = (s, r) => {
      m.onBeforeCompile(s, r);
      s.uniforms.uNoche = { value: 0 };
      if (s.uniforms.uFreno) s.uniforms.uFreno = { value: 0 };
    };
    n.customProgramCacheKey = () => m.customProgramCacheKey();
    apagados.set(m, n);
    return n;
  }
  function viste(M, parqueado) {
    const figura = new Set(M.figura || []);
    for (const o of figura) o.visible = !parqueado;
    if (M.yelmo) M.yelmo.visible = !parqueado;
    M.g.traverse(o => {
      if (!o.isMesh) return;
      if (parqueado) {
        if (!o.userData.prendido) { o.userData.prendido = o.material; o.material = sinLuz(o.material); }
      } else if (o.userData.prendido) { o.material = o.userData.prendido; o.userData.prendido = null; }
    });
  }
  // Deja el modelo del modo parqueado en (x, y, z), con rumbo g en grados, cabeceo rx y ladeo rz
  function parquea(modo, q) {
    toma(modo);
    const M = modelo(modo), F = FICHA[modo], a = q.g * rad;
    const v = P[modo] = { modo, M, F, tipo: tipoDe(modo), dentro: !!F.puerta, x: q.x, y: q.y, z: q.z, g: q.g, s: Math.sin(a), c: Math.cos(a), rx: q.rx, rz: q.rz, medio: A().ANDAR[modo].medio, t: 0, horno: null, hoja: 0, bajo: true };
    if (M.cuerpo) { M.cuerpo.rotation.set(0, 0, 0); M.cuerpo.position.y = 0; }
    M.posa(0); // con la dirección derecha
    viste(M, true);
    if (M.cabina) M.cabina.visible = false;
    coloca(v, v.rz - F.recuesta);
    pata(v, true);
    M.g.visible = true;
    return v;
  }
  function coloca(v, rz) {
    v.lad = rz;
    v.M.g.position.set(v.x, v.y, v.z);
    v.M.g.rotation.set(v.rx, v.g * rad, rz, 'YXZ');
  }
  // El modelo vuelve a manos de quien lo maneja
  function toma(modo) {
    const v = P[modo];
    if (!v) return;
    delete P[modo];
    enfria(v);
    cierraDeUna(v);
    pata(v, false);
    viste(v.M, false);
    v.M.g.visible = false;
  }
  // Pata de apoyo de la moto y de la bicicleta
  function pata(v, si) {
    const M = v.M;
    if (v.dentro) return;
    if (!M.pata) {
      const p = new Pieza(), largo = v.modo === 'moto' ? .30 : .285;
      p.tubo([[.05, largo + .01, -.10, .011], [.05 + largo * .42, .035, -.05, .010], [.05 + largo * .46, .012, -.03, .013]], 6, [.05, .05, .055, 3]);
      M.pata = new THREE.Mesh(p.geometria(50), M.material);
      M.pata.receiveShadow = true;
      (M.cuerpo || M.g).add(M.pata);
    }
    if (si && !M.pata.userData.prendido) { M.pata.userData.prendido = M.pata.material; M.pata.material = sinLuz(M.pata.material); }
    M.pata.visible = si;
  }

  // ---- ya parqueado, todas sus piezas se juntan en una malla por material: cuesta una llamada de dibujo en vez de cinco o más
  const _m = new THREE.Matrix4(), _n = new THREE.Matrix3(), _i = new THREE.Matrix4();
  function junta(piezas) { // [{ g: geometría, m: matriz o null }] -> una geometría
    const nombres = ['position', 'normal', 'aC', 'aE'].filter(n => piezas.some(q => q.g.attributes[n])), total = piezas.reduce((s, q) => s + q.g.attributes.position.count, 0), sale = new THREE.BufferGeometry();
    for (const n of nombres) {
      const tam = piezas.find(q => q.g.attributes[n]).g.attributes[n].itemSize, d = new Float32Array(total * tam);
      let o = 0;
      for (const { g, m } of piezas) {
        const a = g.attributes[n], cuantos = g.attributes.position.count;
        if (a) d.set(a.array.length === cuantos * tam ? a.array : a.array.subarray(0, cuantos * tam), o);
        if (m && (n === 'position' || n === 'normal')) {
          const e = n === 'position' ? m.elements : null, u = e ? null : _n.getNormalMatrix(m).elements;
          for (let i = o; i < o + cuantos * 3; i += 3) {
            const x = d[i], y = d[i + 1], z = d[i + 2];
            if (e) { d[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; d[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; d[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
            else { d[i] = u[0] * x + u[3] * y + u[6] * z; d[i + 1] = u[1] * x + u[4] * y + u[7] * z; d[i + 2] = u[2] * x + u[5] * y + u[8] * z; }
          }
        }
        o += cuantos * tam;
      }
      sale.setAttribute(n, new THREE.BufferAttribute(d, tam));
    }
    return sale;
  }
  function hornea(v) {
    const M = v.M, grupos = new Map(), fuera = new Set([M.cabina, ...(M.figura || []), M.yelmo]);
    M.g.updateMatrixWorld(true);
    _i.copy(M.g.matrixWorld).invert();
    const anda = o => {
      if (!o.visible || fuera.has(o)) return;
      if (o.isMesh && o.layers.mask) {
        const l = grupos.get(o.material) || grupos.set(o.material, []).get(o.material);
        l.push({ g: o.geometry, m: _m.multiplyMatrices(_i, o.matrixWorld).clone() });
      }
      for (const h of o.children) anda(h);
    };
    anda(M.g);
    v.horno = new THREE.Group();
    for (const [material, l] of grupos) {
      const o = new THREE.Mesh(junta(l), material);
      o.receiveShadow = true;
      v.horno.add(o);
    }
    v.horno.position.copy(M.g.position);
    v.horno.rotation.copy(M.g.rotation);
    esc3.add(v.horno);
    M.g.visible = false;
  }
  function enfria(v) {
    if (!v.horno) return;
    esc3.remove(v.horno);
    v.horno.children.forEach(o => o.geometry.dispose());
    v.horno = null;
    v.M.g.visible = true;
  }

  // ================================================================ puertas: salen del mismo modelo, recortadas con planos
  // Parte una geometría sin índice. elige(cx, cy, cz, nx) dice qué triángulos pueden ser de la puerta; planos: [eje, valor, signo]
  function corta(g, elige, planos) {
    const at = Object.entries(g.attributes).map(([n, a]) => ({ n, s: a.itemSize, d: a.array })), ancho = at.reduce((s, a) => s + a.s, 0), pos = at.find(a => a.n === 'position').d, nor = at.find(a => a.n === 'normal').d;
    let o = 0;
    for (const a of at) { a.o = o; o += a.s; }
    const dondeP = at.find(a => a.n === 'position').o, dentro = [], extra = [], queda = [], n = pos.length / 9;
    const vert = i => { const v = new Array(ancho); for (const a of at) for (let k = 0; k < a.s; k++) v[a.o + k] = a.d[i * a.s + k]; return v; };
    const abanico = (l, pol) => { for (let i = 2; i < pol.length; i++) l.push(pol[0], pol[i - 1], pol[i]); };
    for (let t = 0; t < n; t++) {
      const i = t * 9, cx = (pos[i] + pos[i + 3] + pos[i + 6]) / 3, cy = (pos[i + 1] + pos[i + 4] + pos[i + 7]) / 3, cz = (pos[i + 2] + pos[i + 5] + pos[i + 8]) / 3;
      let toca = elige(cx, cy, cz, (nor[i] + nor[i + 3] + nor[i + 6]) / 3);
      for (const [e, v, s] of planos) if (toca && [0, 3, 6].every(k => (pos[i + k + e] - v) * s <= 0)) toca = false;
      if (!toca) { queda.push(t); continue; }
      let pol = [vert(t * 3), vert(t * 3 + 1), vert(t * 3 + 2)];
      for (const [e, v, s] of planos) {
        const si = [], no = [], dist = q => (q[dondeP + e] - v) * s;
        for (let k = 0; k < pol.length; k++) {
          const a = pol[k], b = pol[(k + 1) % pol.length], da = dist(a), db = dist(b);
          (da >= 0 ? si : no).push(a);
          if (da >= 0 !== db >= 0) { const f = da / (da - db), m = a.map((x, j) => x + (b[j] - x) * f); si.push(m); no.push(m); }
        }
        if (no.length > 2) abanico(extra, no);
        pol = si;
        if (pol.length < 3) break;
      }
      if (pol.length > 2) abanico(dentro, pol);
    }
    const arma = (tris, sueltos) => {
      const r = new THREE.BufferGeometry(), total = tris.length * 3 + sueltos.length;
      for (const a of at) {
        const d = new Float32Array(total * a.s), T = a.s * 3;
        let w = 0;
        for (let k = 0; k < tris.length;) { // los que siguen de largo se copian juntos
          let j = k + 1;
          while (j < tris.length && tris[j] === tris[j - 1] + 1) j++;
          d.set(a.d.subarray(tris[k] * T, (tris[j - 1] + 1) * T), w);
          w += (j - k) * T;
          k = j;
        }
        for (const v of sueltos) for (let k = 0; k < a.s; k++) d[w++] = v[a.o + k];
        r.setAttribute(a.n, new THREE.BufferAttribute(d, a.s));
      }
      return r;
    };
    return { dentro: arma([], dentro), fuera: arma(queda, extra) };
  }
  // Del forro de la cabina solo las caras que miran hacia adentro: las otras asoman por fuera de la lata
  function haciaAdentro(g, Q, hoja = 0) { // hoja: lado de la puerta suelta, a la que solo se le quita la cara de afuera
    const p = g.attributes.position.array, n = g.attributes.normal.array, l = [], [my, mz] = Q.medio, total = p.length / 9;
    for (let t = 0; t < total; t++) {
      const i = t * 9, x = (p[i] + p[i + 3] + p[i + 6]) / 3, y = (p[i + 1] + p[i + 4] + p[i + 7]) / 3, z = (p[i + 2] + p[i + 5] + p[i + 8]) / 3;
      if (hoja ? n[i] * hoja < .3 : Math.abs(x) < Q.cabina - .06 && y < Q.techo || n[i] * -x + n[i + 1] * (my - y) + n[i + 2] * (mz - z) * .5 > 0) l.push(t);
    }
    const r = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(g.attributes)) {
      const T = a.itemSize * 3, d = new Float32Array(l.length * T);
      l.forEach((t, j) => d.set(a.array.subarray(t * T, t * T + T), j * T));
      r.setAttribute(k, new THREE.BufferAttribute(d, a.itemSize));
    }
    return r;
  }
  // La hoja del lado s (1 izquierda, -1 derecha) y el modelo sin ella
  function puerta(v, s) {
    const M = v.M, Q = v.F.puerta, K = M.hojas || (M.hojas = {});
    if (K[s]) return K[s];
    const casco = M.cuerpo.children[0], forro = M.cabina.children[0], z = [[2, Q.z0, 1], [2, Q.z1, -1]];
    const lata = corta(casco.geometry, (x, y, z_, nx) => x * s > Q.x && (nx * s > .42 || x * s > Q.sale) && y > Q.y0 - .3, [...z, [1, Q.y0, 1], [1, Q.y1, -1]]);
    const tapa = corta(forro.geometry, x => x * s > Q.cabina, [...z, [1, Q.y0, 1], [1, Q.cintura, -1]]);
    // canto de la hoja y marco del hueco
    const OSC = [.030, .031, .034, 2], medio = (Q.z0 + Q.z1) / 2, largo = Q.z1 - Q.z0, x0 = Q.eje[0] - .05, alto = Q.cintura - Q.y0, canto = new Pieza(), marco = new Pieza();
    for (const e of [Q.z0 + .012, Q.z1 - .012]) canto.caja(s * x0, Q.y0 + alto / 2, e, .09, alto - .02, .02, OSC);
    canto.caja(s * x0, Q.y0 + .012, medio, .09, .02, largo - .02, OSC);
    for (const e of [Q.z0 - .015, Q.z1 + .015]) marco.caja(s * (x0 - .02), Q.y0 + alto / 2, e, .12, alto, .03, OSC);
    marco.caja(s * (x0 - .02), Q.y0 - .015, medio, .14, .03, largo + .06, OSC);
    const eje = new THREE.Group();
    eje.position.set(s * Q.eje[0], 0, Q.eje[1]);
    const h = new THREE.Mesh(junta([{ g: lata.dentro }, { g: haciaAdentro(tapa.dentro, Q, s) }, { g: canto.geometria(50) }]), M.material);
    h.position.set(-s * Q.eje[0], 0, -Q.eje[1]);
    h.receiveShadow = true;
    eje.add(h);
    eje.visible = false;
    M.cuerpo.add(eje);
    return K[s] = { s, eje, casco: junta([{ g: lata.fuera }, { g: marco.geometria(50) }]), forro: haciaAdentro(tapa.fuera, Q), entero: [casco.geometry, forro.geometry] };
  }
  // Pone la puerta en su ángulo (0 cerrada, 1 abierta). Cerrada, el modelo vuelve a ser el de siempre
  function abre(v, a, s = v.lado) {
    if (!v.dentro) return;
    const M = v.M, antes = v.hoja, H = puerta(v, s);
    v.hoja = a;
    v.lado = s;
    if (a > .001) {
      if (!H.eje.visible) {
        M.cuerpo.children[0].geometry = H.casco;
        M.cabina.children[0].geometry = H.forro;
        H.eje.visible = true;
        const h = H.eje.children[0];
        h.material = M.cuerpo.children[0].material;
        sonido.golpe(.4);
      }
      H.eje.rotation.y = -s * v.F.puerta.abre * a;
    } else if (H.eje.visible) {
      H.eje.visible = false;
      [M.cuerpo.children[0].geometry, M.cabina.children[0].geometry] = H.entero;
      if (antes > .001) sonido.golpe(2.4);
    }
    M.cabina.visible = a > .001 || Marcha.vista === 2 && (Marcha.M === M || yo.escena?.p === v);
  }
  const cierraDeUna = v => { if (v.dentro && v.M.hojas) for (const s of [1, -1]) if (v.M.hojas[s]?.eje.visible) { v.hoja = 0; abre(v, 0, s); } };

  // ================================================================ poses para subir (bajarse es lo mismo al revés)
  // Por la izquierda. S: cadera, pies y manos de la pose de manejar. u: piso donde se para, medido desde el vehículo
  // [k, cadera x y z, giro, tronco, ladea, cabeza, pie izq x y z punta, pie der x y z punta, mano izq x y z peso, mano der x y z peso]
  function claves(modo, F, S, u) {
    const [cx, cy, cz] = S.cad, [L, R, ML, MR, C] = [S.izq, S.der, S.mizq, S.mder, S.cabeza], T = .085 + u, D = .895 + u, [jx, jz] = F.junto;
    if (modo === 'carro') {
      const Q = F.puerta, en = (a, [x, y, z]) => { const dx = x - Q.eje[0], dz = z - Q.eje[1], c = Math.cos(a * Q.abre), s = Math.sin(a * Q.abre); return [Q.eje[0] + dx * c - dz * s, y, Q.eje[1] + dx * s + dz * c]; };
      return [
        [0, jx, D, jz, -1.35, .06, 0, .06, jx + .03, T, jz + .11, 0, jx, T, jz - .12, 0, .96, .86, -.25, 0, 1.12, .82 + u, -.95, 0],
        [.10, jx - .02, D - .01, jz + .03, -1.30, .14, 0, .14, jx + .03, T, jz + .11, 0, jx, T, jz - .12, 0, ...en(0, Q.afuera), 1, 1.12, .84 + u, -.92, 0],
        [.22, jx + .06, D - .01, jz, -1.18, .10, 0, .12, jx + .04, T, jz + .13, 0, jx + .04, T, jz - .16, 0, ...en(.42, Q.afuera), .9, 1.10, .95 + u, -.80, 0],
        [.36, jx - .06, D - .02, jz + .20, -.85, .20, .06, .15, jx + .04, T, jz + .22, 0, .98, .30 + u, -.20, .1, 1.34, 1.02, .05, .35, .74, 1.30, -.42, .7],
        [.50, .92, .76, -.24, -.55, .44, .34, .28, jx - .06, T, -.22, 0, .50, .36, .22, .15, 1.08, .95, .20, .35, .60, 1.28, -.38, .6],
        [.64, .56, cy + .08, cz + .02, -.28, .34, .30, .18, 1.02, .34, .02, .1, R[0] + .03, R[1] + .03, R[2] - .06, .4, ...en(.92, Q.adentro), .45, MR[0], MR[1] + .03, MR[2] - .03, .7],
        [.78, cx + .03, cy + .01, cz, -.10, .10, .08, .06, .66, .44, .30, .25, ...R, .45, ...en(.62, Q.adentro), .95, ...MR, .95],
        [.91, cx, cy, cz, 0, .02, 0, 0, L[0] + .03, L[1] + .02, L[2] - .04, .4, ...R, .45, ...en(.04, Q.adentro), .8, ...MR, 1],
        [1, cx, cy, cz, 0, 0, 0, 0, ...L, .45, ...R, .45, ...ML, 1, ...MR, 1],
      ];
    }
    if (modo === 'volqueta') {
      const pz = 2.42, a1 = .585 + .085, a2 = .88 + .085, suelo = 1.05 + .085;
      return [
        [0, jx, D, jz, -1.35, .02, 0, -.10, jx + .03, T, jz + .11, 0, jx, T, jz - .12, 0, 1.28, 1.40, 1.66, 0, 1.45, .85 + u, 1.15, 0],
        [.09, jx - .04, D, jz + .02, -1.32, .04, 0, -.12, jx + .03, T, jz + .11, 0, jx, T, jz - .12, 0, 1.19, 1.43, 1.70, 1, 1.45, .85 + u, 1.15, 0],
        [.22, jx + .10, D, jz + .28, -1.15, .06, 0, -.05, jx + .10, T, jz + .50, 0, jx + .08, T, jz + .10, 0, 1.72, 1.40, 1.98, .5, 1.22, 1.62, 1.50, .4],
        [.36, 1.46, 1.05 + u * .6, 2.04, -1.20, .16, .04, 0, 1.50, T, 2.14, .2, 1.13, a1, pz - .12, .1, 1.16, 1.60, 2.27, .8, 1.12, 1.72, 1.50, .9],
        [.50, 1.22, 1.46, 2.05, -1.12, .22, .10, .10, 1.12, a2, pz, .1, 1.10, a1 + .10, pz - .20, .3, 1.13, 1.72, 2.27, .8, 1.10, 1.85, 1.52, .9],
        [.64, .90, 1.78, 2.03, -.80, .42, .26, .22, 1.10, a2, pz - .02, .2, .56, suelo + .02, 2.32, .1, 1.08, 1.76, 2.28, .6, .62, 1.80, 2.40, .6],
        [.78, cx + .08, cy + .08, cz + .04, -.28, .20, .12, .12, .92, suelo + .10, 2.38, .2, ...R, .4, 1.60, 1.52, 2.25, .3, ...MR, .9],
        [.91, cx + .01, cy, cz, -.02, .04, 0, 0, L[0] + .04, L[1] + .02, L[2] - .04, .4, ...R, .45, .98, 1.50, 1.92, .9, ...MR, 1],
        [1, cx, cy, cz, 0, 0, 0, 0, ...L, .45, ...R, .45, ...ML, 1, ...MR, 1],
      ];
    }
    const bici = modo === 'bici', alza = bici ? 1.02 : 1.10, cola = bici ? -.66 : -.92;
    return [ // la pierna de afuera pasa por detrás de la silla
      [0, jx, D, jz, -.35, .06, 0, .05, jx + .07, T, jz + .08, 0, jx - .09, T, jz - .06, 0, ML[0] + .10, ML[1] - .02, ML[2] - .10, 0, MR[0] + .30, MR[1] - .05, MR[2] - .25, 0],
      [.15, .52, D - .01, cz + .02, -.16, .20, .04, .12, .58, T, .02, 0, .38, T + .02, -.30, -.2, ...ML, 1, .24, cy + .16, cz - .02, .5], // la otra mano, a la silla
      [.29, .36, D + .04, cz, -.08, .40, .02, .06, .50, T, -.02, 0, .34, .60, -.72, -.7, ...ML, 1, .10, cy + .14, cz + .16, .9],
      [.42, .21, cy + .09, cz, 0, .46, -.04, .02, .42, T, -.02, 0, .02, alza, cola, -.8, ...ML, 1, 0, cy + .15, cz + .26, .9],
      [.55, .06, cy + .06, cz, .04, .32, 0, 0, .35, T, .02, 0, -.32, .66, -.52, -.4, ...ML, 1, ...MR, 1],
      [.70, 0, cy + .01, cz, 0, .24, 0, 0, L[0] + .02, L[1] + .02, L[2], 0, R[0] - .04, R[1] + .03, R[2] - .05, 0, ...ML, 1, ...MR, 1],
      [.86, 0, cy, cz, 0, .16, 0, .10, ...L, .02, ...R, .02, .17, C[1] + .10, C[2] + .05, 1, -.17, C[1] + .10, C[2] + .05, 1], // se pone el casco
      [.92, 0, cy, cz, 0, .16, 0, .04, ...L, .02, ...R, .02, .18, C[1] + .03, C[2] + .05, 1, -.18, C[1] + .03, C[2] + .05, 1],
      [1, 0, cy, cz, 0, .22, 0, 0, ...L, .02, ...R, .02, ...ML, 1, ...MR, 1],
    ];
  }
  // La misma tabla por el lado derecho
  const espejo = K => K.map(q => [q[0], -q[1], q[2], q[3], -q[4], q[5], -q[6], q[7], -q[12], q[13], q[14], q[15], -q[8], q[9], q[10], q[11], -q[20], q[21], q[22], q[23], -q[16], q[17], q[18], q[19]]);
  // cuánto va abierta la puerta en cada momento
  const vaPuerta = { carro: [[0, 0], [.10, 0], [.22, .42], [.36, 1], [.60, 1], [.78, .62], [.92, 0], [1, 0]], volqueta: [[0, 0], [.09, 0], [.22, .62], [.34, 1], [.66, 1], [.80, .70], [.93, 0], [1, 0]] };

  // ================================================================ la escena: subirse o bajarse
  const oficio = () => ciudad.gentio?.listo && ciudad.gentio.J.tipo ? ciudad.gentio.oficio : null;
  const pisoEn = (x, z, y) => Marcha.entorno.piso(x, z, y, .6);
  function empieza(v, lado, tipo) {
    const O = oficio(), J = ciudad.gentio.J, F = v.F, e0 = O.talla(J.tipo), fin = O.sentada(v.M, v.modo, new Float32Array(288));
    const de = (b, s) => { const q = O.lugar(fin, b); return [q[0] * s, q[1], q[2]]; }, S = lado > 0 ? { cad: de(0, 1), izq: de(18, 1), der: de(22, 1), mizq: de(9, 1), mder: de(14, 1), cabeza: de(5, 1) } : { cad: de(0, -1), izq: de(22, -1), der: de(18, -1), mizq: de(14, -1), mder: de(9, -1), cabeza: de(5, -1) };
    const [x, z] = alMundo(v, F.junto[0] * lado, F.junto[1]), u = clamp((pisoEn(x, z, v.y) - v.y + F.junto[1] * Math.sin(v.rx)) / Math.cos(v.rx), -.35, .45), K = claves(v.modo, F, S, u);
    const V = yo.escena = { p: v, tipo, lado, traje: F.traje || .5, K: lado > 0 ? K : espejo(K), k: tipo === 'sube' ? 0 : 1, e0, esc: e0, fin, cab: v.rx, rz: v.lad, u, de: [B.x, B.z], g: B.g, cy: B.y, suelto: false, vuelve: false, x, z };
    if (v.hoja > 0 && v.lado !== lado) cierraDeUna(v);
    v.lado = lado;
    Marcha.trance = { tipo, k: 0 };
    Object.assign(Marcha, { vx: 0, vz: 0, aire: 0, vy: 0 });
    Object.assign(B, { v: 0, gas: 0, dobla: 0 });
    enfria(v);
    if (tipo === 'sube') O.trae(v.modo, v.dentro);
    return V;
  }
  function sube(v, lado) {
    const O = oficio();
    if (!O) return monta(v);
    const [x, z] = alMarco(v, B.x, B.z), J = ciudad.gentio.J, e = O.talla(J.tipo), y = (B.y - v.y) / e;
    const V = empieza(v, lado, 'sube');
    Cuerpo.cambiaMarco(J, J.tipo, (B.g - v.g) * rad, x / e, y, z / e, 1, .26);
    return V;
  }
  function monta(v) { // ya sentado: el modo cambia sin que se note
    const { modo } = v;
    if (yo.escena) { Marcha.mx = vuelta(Marcha.cg - v.g); Marcha.cg = v.g; }
    yo.escena = null;
    Marcha.trance = null;
    if (v.dentro) cierraDeUna(v);
    andar(modo, { x: v.x, z: v.z, g: v.g, piso: v.y, rx: v.rx, rz: v.rz }, true);
    if (modo === 'volqueta') B.carga = juego.lleva();
  }
  // Se baja del vehículo en uso. Devuelve falso si no hay por dónde
  function baja() {
    const modo = est.andar, M = Marcha.M, F = FICHA[modo];
    if (!F) return false;
    const q = { x: B.x, y: M.g.position.y, z: B.z, g: B.g, rx: M.g.rotation.x, rz: B.ladeo || 0 }, a = q.g * rad, v0 = { x: q.x, z: q.z, s: Math.sin(a), c: Math.cos(a) };
    const lado = [1, -1].find(s => libreEn(v0, s, F, q.y));
    const O = oficio();
    if (!lado || !O) return false;
    Marcha.cg += Marcha.mx || 0;
    Marcha.mx = 0;
    andar('pie', { x: q.x, z: q.z, g: q.g, piso: q.y }, true);
    const v = parquea(modo, q);
    v.lad = v.rz; // apenas se baja la deja recostada en la pata
    v.M.g.rotation.z = v.rz;
    empieza(v, lado, 'baja');
    if (Marcha.vista === 2) { // los ojos arrancan donde estaban
      const ojo = v.M.ojo || F.ojo;
      [B.x, B.z] = alMundo(v, ojo[0], ojo[2]);
      Marcha.cy = Marcha.piso = B.y = v.y + ojo[1] - 1.62;
    }
    return true;
  }
  function libreEn(v, s, F, y) {
    const [x, z] = alMundo(v, F.junto[0] * s, F.junto[1]), h = pisoEn(x, z, y);
    return Math.abs(h - y) < .5 && A().hayCampo(x, z, h, .24) && A().empujaTrafico(x, z, .24) < .05;
  }
  // Un cuadro de la escena. Mover la palanca la corta: lo que ya no se puede soltar, se termina
  function avanza(dt, q) {
    const V = yo.escena, v = V.p, F = v.F, mueve = Math.hypot(q.f, q.l) > .3;
    if (!mueve) V.suelto = true;
    const corta = mueve && V.suelto;
    if (V.tipo === 'sube' && corta) {
      if (V.k < .32) return suelta(V);
      if (V.k < .56) V.vuelve = true;
    }
    if (V.tipo === 'baja' && corta && V.k < .26) return suelta(V);
    const atras = V.tipo === 'baja' || V.vuelve;
    V.k = clamp(V.k + dt / F.dura * (atras ? -1.06 : 1) * (corta ? 1.25 : 1), 0, 1);
    Marcha.trance.k = V.tipo === 'baja' ? 1 - V.k : V.k;
    const k = V.k, cerca = Cuerpo.curva(k, V.K);
    V.esc = 1 + (V.e0 - 1) * (1 - suave(.15, .5, k));
    // el vehículo se endereza cuando la pierna ya pasó
    V.rz = v.rz - F.recuesta * (1 - suave(.34, .66, k));
    coloca(v, V.rz);
    if (!v.dentro) v.M.pata.visible = k < .54;
    if (v.dentro) abre(v, Cuerpo.curva(k, vaPuerta[v.modo])[0], V.lado);
    // la persona, para la cámara y para los demás: de donde se paró al centro del vehículo
    const w = suave(.22, .95, k), [px, pz] = alMundo(v, cerca[0], cerca[2]), dentro = Marcha.vista === 2, ojo = v.M.ojo || F.ojo;
    let x = px + (v.x - px) * w, z = pz + (v.z - pz) * w, y = v.y + V.u * (1 - w);
    if (dentro) { // en primera persona mandan los ojos: salen agachados por la puerta y afuera se levantan
      const [ox, oz] = alMundo(v, ojo[0], ojo[2]), wx = suave(.58, .95, k), wy = suave(.30, .60, k);
      x = px + (ox - px) * wx;
      z = pz + (oz - pz) * wx;
      y = v.y + V.u + (ojo[1] - 1.62 - V.u) * wy;
    }
    const antes = B.y, pasa = 1 - Math.exp(-dt * 14); // quien venía caminando no llega de un salto a su puesto
    B.x += (x - B.x) * pasa;
    B.z += (z - B.z) * pasa;
    B.y += (y - B.y) * pasa;
    B.g = v.g + cerca[3] / rad;
    if (dentro || V.tipo === 'sube') Marcha.cg += vuelta(v.g - Marcha.cg) * (1 - Math.exp(-dt * (dentro ? 5 : 1.6))) * (Marcha.quietoRaton > .5 ? 1 : 0);
    B.cabeceo = 0;
    B.v = 0;
    Marcha.piso = B.y;
    Marcha.subida = dt > 0 ? (B.y - antes) / dt : 0;
    Marcha.pie.y = B.y;
    Marcha.M.g.position.set(B.x, B.y, B.z);
    if (V.tipo === 'sube' && k >= 1) monta(v);
    else if (atras && k <= 0) suelta(V);
    return true;
  }
  // Queda de pie donde va. La puerta termina de cerrarse sola
  function suelta(V) {
    const v = V.p, c = Cuerpo.curva(V.k, V.K), [x, z] = alMundo(v, c[0], c[2]), J = ciudad.gentio.J, O = oficio();
    yo.escena = null;
    Marcha.trance = null;
    B.x = x;
    B.z = z;
    B.g = v.g + c[3] / rad;
    Marcha.piso = B.y = pisoEn(x, z, v.y);
    Marcha.pie.reinicia();
    Marcha.M.g.position.set(B.x, B.y, B.z);
    if (O) {
      const e = O.talla(J.tipo), a = -c[3], co = Math.cos(a), se = Math.sin(a); // del marco del vehículo al de la persona
      Cuerpo.cambiaMarco(J, J.tipo, a, -(c[0] * co + c[2] * se) / e, (v.y - B.y) / e, -(-c[0] * se + c[2] * co) / e, V.esc / e, .24);
    }
    coloca(v, v.rz - v.F.recuesta);
    if (!v.dentro) v.M.pata.visible = true;
    if (v.M.yelmo) v.M.yelmo.visible = false;
    v.t = 0;
    return true;
  }

  // ================================================================ ir hasta el vehículo
  let plan = null, frena = null, tapa = null;          // tapa: un fundido corto, { t, haz }
  function ir(v, prisa) {
    plan = null;
    const [x, z] = alMarco(v, B.x, B.z), F = v.F, y = v.y, l = v.dentro ? [1, -1] : x >= 0 ? [1, -1] : [-1, 1], lado = l.find(s => libreEn(v, s, F, y));
    if (!lado) return funde(() => monta(v));
    // rodea el vehículo por fuera; si ya está de ese lado, va derecho
    const a = v.medio[0] + .52, b = v.medio[1] + .50, X = x * lado, [jx, jz] = F.junto, ruta = [];
    if (X < v.medio[0]) {
      const e = Math.abs(z) > v.medio[1] ? Math.sign(z) : Math.abs(b - z) + Math.abs(b - jz) < Math.abs(-b - z) + Math.abs(-b - jz) ? 1 : -1;
      if (X < -v.medio[0] && Math.abs(z) < b) ruta.push([-a, e * b]);
      ruta.push([a, e * b]);
    }
    ruta.push([jx, jz]);
    let largo = 0, px = X, pz = z;
    for (const [u, w] of ruta) { largo += Math.hypot(u - px, w - pz); px = u; pz = w; }
    plan = { v, lado, ruta: ruta.map(([u, w]) => alMundo(v, u * lado, w)), t: 0, largo, tope: 1.4 + largo / 2.5, suelto: false, lejos: 1e9, quieto: 0, desvio: 0, prisa: prisa || largo > 5 };
    const O = oficio();
    if (O) O.trae(v.modo, v.dentro);
    return true;
  }
  // Mueve la palanca por la persona. Si ella la toca, el plan se cancela
  function llevaPasos(dt, q) {
    const p = plan, mueve = Math.hypot(q.f, q.l) > .3;
    if (P[p.v.modo] !== p.v || est.andar !== 'pie') { plan = null; return; }
    if (!mueve) p.suelto = true;
    if (mueve && p.suelto || q.mano) { plan = null; return; }
    if (Marcha.pie.fase !== 'suelo') return;
    p.t += dt;
    const [x, z] = p.ruta[0], dx = x - B.x, dz = z - B.z, d = Math.hypot(dx, dz), ultimo = p.ruta.length === 1;
    if (!ultimo && d < .55) { p.ruta.shift(); p.lejos = 1e9; return llevaPasos(0, q); }
    if (d < p.lejos - .05) { p.lejos = d; p.quieto = 0; } else p.quieto += dt;
    if (ultimo && (d < .17 || d < .5 && p.quieto > .25)) {
      plan = null;
      sube(p.v, p.lado);
      return;
    }
    if (p.quieto > .8 || p.t > p.tope) { // algo lo ataja: aparece al lado
      plan = null;
      funde(() => { [B.x, B.z] = alMundo(p.v, p.v.F.junto[0] * p.lado, p.v.F.junto[1]); B.g = p.v.g - 80 * p.lado; Marcha.piso = B.y = pisoEn(B.x, B.z, p.v.y); Marcha.pie.reinicia(); sube(p.v, p.lado); });
      return;
    }
    // rodea árboles, postes y bancas en vez de rozarlos
    const va = Math.atan2(dx, dz), mira = Math.min(1.25, d), l = p.desvio < 0 ? -1 : 1;
    p.desvio = d < .6 ? 0 : [0, .4 * l, -.4 * l, .8 * l, -.8 * l, 1.2 * l, -1.2 * l].find(o => Marcha.entorno.empuja(B.x + Math.sin(va + o) * mira, B.z + Math.cos(va + o) * mira, .36, B.y, true) < .01) || 0;
    const a = va + p.desvio - Marcha.cg * rad, m = ultimo && d < 1.1 ? .45 + .4 * d : 1;
    q.f = Math.cos(a) * m;
    q.l = Math.sin(a) * m;
    q.prisa = p.prisa && (!ultimo || d > 2.6);
    q.mano = false;
  }
  // La imagen se cierra un instante, pasa lo que no debe verse y vuelve
  function funde(haz) {
    const e = $('velo');
    if (reducido || !e) { haz(); return true; }
    e.classList.add('on');
    tapa = { t: .24, haz };
    return true;
  }

  // ---- un buen sitio en la vía más cercana, contra el sardinel y ojalá fuera de cuadro
  const _v = new THREE.Vector3();
  const seVe = (x, y, z) => { _v.set(x, y + .8, z).project(cam); return _v.z < 1 && Math.abs(_v.x) < 1.15 && Math.abs(_v.y) < 1.3; };
  function sitio(modo) {
    const h = A(), F = h.ANDAR[modo], v0 = h.viaCerca(B.x, B.z), J = FICHA[modo];
    if (!v0) return null;
    let mejor = null, nota = 1e9;
    for (let k = 0; k < 18; k++) {
      const o = (k % 2 ? 1 : -1) * (k >> 1) * 2.6, w = k > 1 ? ciudad.viaMasCercana(v0.x + v0.tx * o, v0.z + v0.tz * o) : v0;
      if (!w || w.br || w.w < F.medio[0] * 2 + 2.4) continue;
      for (const l of [1, -1]) {
        const lat = w.w / 2 - F.medio[0] - .16, x = w.x - w.tz * l * lat, z = w.z + w.tx * l * lat, dir = w.uni ? 1 : l, d = Math.hypot(x - B.x, z - B.z);
        if (d < F.medio[1] + 1.1 || d > 17 || d > nota) continue;
        const y = Marcha.entorno.piso(x, z, ciudad.suelo(x, z) + .45, .6), g = Math.atan2(w.tx * dir, w.tz * dir) / rad;
        if (Math.abs(y - B.y) > 1.6 || !h.cabeEn(F, x, z, g, y) || ocupado(F, x, z, g)) continue;
        const v = { x, z, s: Math.sin(g * rad), c: Math.cos(g * rad) };
        if (!libreEn(v, 1, J, y) && !libreEn(v, -1, J, y)) continue;
        const ve = seVe(x, y, z), n = d + (ve ? 7 : 0) + (libreEn(v, 1, J, y) ? 0 : 2);
        if (n < nota) { nota = n; mejor = { x, y, z, g, ve }; }
      }
    }
    if (!mejor) return null;
    // se acomoda a la pendiente
    const a = mejor.g * rad, s = Math.sin(a), c = Math.cos(a), l = F.medio[1] * .66, e = F.medio[0] * .8, p = (i, j) => pisoEn(mejor.x + s * i * l + c * j * e, mejor.z + c * i * l - s * j * e, mejor.y);
    const di = p(1, 1), dd = p(1, -1), ti = p(-1, 1), td = p(-1, -1);
    mejor.y = (di + dd + ti + td) / 4;
    mejor.rx = -clamp(Math.atan2(di + dd - ti - td, 4 * l), -.5, .5);
    mejor.rz = F.medio[0] < .5 ? 0 : clamp(Math.atan2(di + ti - dd - td, 4 * e), -.35, .35);
    return mejor;
  }
  function ocupado(F, x, z, g) {
    const s = Math.sin(g * rad), c = Math.cos(g * rad);
    return F.c.some(([o, r]) => A().empujaTrafico(x + s * o, z + c * o, r + .25) > .02);
  }

  // ================================================================ lo que pide la persona
  const lejosDe = v => { const [x, z] = alMarco(v, B.x, B.z); return Math.hypot(Math.max(0, Math.abs(x) - v.medio[0]), Math.max(0, Math.abs(z) - v.medio[1])); };
  const ocupa = () => !!(plan || tapa || yo.escena || frena);
  // Teclas 1 a 5, botones de vehículo y «Aquí necesita»: verdadero si de aquí en adelante se encarga este archivo
  yo.pide = modo => {
    if (!est.andar) return false;
    if (yo.escena || tapa) return true;
    if (modo === est.andar) { plan = null; return true; }
    if (est.andar !== 'pie') return modo === 'pie' && bajarse();
    if (plan) { if (plan.v.modo === modo) return true; plan = null; }
    if (!oficio()) return false;
    if (Marcha.pie.fase !== 'suelo') return alCaer(() => yo.pide(modo) || juego.cambia(modo));
    const v = P[modo];
    if (v && Math.hypot(v.x - B.x, v.z - B.z) < CERCA && Math.abs(v.y - B.y) < 4) return ir(v, true);
    const s = sitio(modo);
    if (!s) return funde(() => juego.cambia(modo)); // lejos de toda vía: como siempre, pero sin el corte seco
    if (s.ve) return funde(() => ir(parquea(modo, s), true));
    return ir(parquea(modo, s), true);
  };
  function bajarse() {
    if (frena) return true;
    if (Math.abs(B.v) < .35) return baja() || funde(() => juego.cambia('pie'));
    frena = { t: 0, suelto: false };
    return true;
  }
  // Tecla F y botón Subirse o Bajarse
  yo.tecla = () => {
    if (!est.andar || yo.escena || tapa) return;
    if (est.andar !== 'pie') return void bajarse();
    if (plan) { plan = null; return; }
    if (Marcha.pie.fase !== 'suelo') return void alCaer(yo.tecla);
    const v = cercano(CERCA);
    if (v) ir(v, false);
    else avisa('No hay un vehículo suyo cerca. Pida uno con las teclas 2 a 5.');
  };
  // Lo que se pide en pleno salto o trepando se cumple al tocar el piso
  let luego = null;
  function alCaer(haz) {
    luego = { t: 1.6, haz };
    return true;
  }
  function cercano(tope) {
    let r = null, m = tope;
    for (const k in P) { const d = lejosDe(P[k]); if (d < m && Math.abs(P[k].y - B.y) < 3) { m = d; r = P[k]; } }
    return r;
  }
  const NOMBRE = { bici: 'a la bicicleta', moto: 'a la moto', carro: 'al carro', volqueta: 'a la volqueta' };
  // Lo que dice el aviso de la pantalla cuando no hay nada más que hacer
  let vistas = 0, tDetenido = 0;
  yo.aviso = () => {
    if (ocupa()) return '';
    if (est.andar === 'pie') { const v = cercano(2.2); return v ? `FSubirse ${NOMBRE[v.modo]}` : ''; }
    if (!FICHA[est.andar] || Math.abs(B.v) > .3) { if (tDetenido > 0 && tDetenido < 1e8 && !tacto.on) vistas++; tDetenido = 0; return ''; }
    if (!tDetenido) tDetenido = performance.now();
    const t = performance.now() - tDetenido;
    return t > 900 && (tacto.on || vistas < 2 && t < 6000) ? 'FBajarse' : ''; // en el teclado se recuerda un par de veces y ya
  };

  // Lo llama recorreCalle antes de mover a la persona. Verdadero: este cuadro lo lleva la escena
  yo.guia = (dt, q) => {
    if (tapa) {
      q.f = q.l = 0;
      q.mano = est.andar !== 'pie';
      if ((tapa.t -= dt) > 0) return false;
      const { haz } = tapa;
      tapa = null;
      try { haz(); } finally { setTimeout(() => $('velo').classList.remove('on'), 90); }
      return !!yo.escena;
    }
    if (yo.escena) return avanza(dt, q);
    if (luego && ((luego.t -= dt) < 0 || est.andar !== 'pie')) luego = null;
    if (luego && Marcha.pie.fase === 'suelo') {
      const { haz } = luego;
      luego = null;
      haz();
      return !!yo.escena;
    }
    if (frena) {
      const f = frena, gas = q.f > .3;
      f.t += dt;
      if (!gas) f.suelto = true;
      if (est.andar === 'pie' || gas && f.suelto || f.t > 6) { frena = null; return false; }
      q.f = B.v < 0 ? 1 : -1; // con el pedal: el freno de mano, de prisa, haría derrapar
      q.mano = false;
      q.para = true;
      if (Math.abs(B.v) < .35) { frena = null; if (!baja()) funde(() => juego.cambia('pie')); return !!yo.escena; }
      return false;
    }
    if (plan) llevaPasos(dt, q);
    return !!yo.escena;
  };
  // Alguien cambió el modo o el lugar por código: todo lo que iba a medias se deja
  yo.corta = () => {
    if (yo.escena) {
      const v = yo.escena.p;
      yo.escena = null;
      Marcha.trance = null;
      cierraDeUna(v);
      coloca(v, v.rz - v.F.recuesta);
      if (!v.dentro) v.M.pata.visible = true;
    }
    plan = frena = luego = null;
    if (tapa) { tapa = null; $('velo').classList.remove('on'); }
  };
  yo.toma = toma;
  yo.parqueados = P;

  // ================================================================ cuadro a cuadro
  const solidos = [];
  yo.mueve = dt => {
    enlaza();
    if (!est.andar) return;
    const quien = yo.escena?.p, l = controlJuego.solidos;
    for (let i = l.length - 1; i >= 0; i--) if (l[i].propio) l.splice(i, 1);
    let n = 0;
    for (const k in P) {
      const v = P[k], d = Math.hypot(v.x - cam.position.x, v.z - cam.position.z);
      if (v !== quien) {
        v.t += dt;
        if (v.hoja > 0) abre(v, Math.max(0, v.hoja - dt * 2.4));
        else if (!v.horno && v.t > 1.1 && plan?.v !== v) hornea(v);
        const o = v.horno || v.M.g;
        o.visible = d < 260;
        if (v.t > 5 && v.t % 1 < dt) arrima(v);
      }
      if (d < 60) for (const o of v.dentro ? [-.62, 0, .62] : [-.35, .35]) { // la gente lo rodea
        const q = solidos[n] || (solidos[n] = { x: 0, z: 0, r: 0, propio: true });
        n++;
        q.x = v.x + v.s * o * v.medio[1];
        q.z = v.z + v.c * o * v.medio[1];
        q.r = v.medio[0] + (v.dentro ? .1 : 0);
        l.push(q);
      }
    }
  };
  // Si quedó atravesado en un carril y ya nadie lo ve, amanece contra el sardinel: así no represa el tráfico
  function arrima(v) {
    if (v.arrimado || seVe(v.x, v.y, v.z) || Math.hypot(v.x - B.x, v.z - B.z) < 14) return;
    const w = ciudad.viaMasCercana(v.x, v.z, 4), F = A().ANDAR[v.modo], lat = w ? w.w / 2 - F.medio[0] - .16 : 0;
    v.arrimado = true;
    if (!w || w.br || w.d > w.w / 2 || w.d > lat - .4 || lat < .6) return;
    const dir = v.s * w.tx + v.c * w.tz > 0 ? 1 : -1, g = Math.atan2(w.tx * dir, w.tz * dir) / rad, x = w.x - w.tz * dir * lat, z = w.z + w.tx * dir * lat;
    const y = Marcha.entorno.piso(x, z, v.y, .5);
    if (Math.abs(y - v.y) > .5 || seVe(x, y, z)) return;
    enfria(v);
    Object.assign(v, { x, y: v.y, z, g, s: Math.sin(g * rad), c: Math.cos(g * rad), t: 0 });
    coloca(v, v.lad);
  }
  // El resto de la ciudad se entera de que ahí hay un vehículo
  let enlazado = false;
  function enlaza() {
    if (enlazado) return;
    enlazado = true;
    const cerca = ciudad.vehiculosCerca, bultos = ciudad.juntaBultos, pinta = ciudad.pintaJugador;
    ciudad.vehiculosCerca = function (x, z, R, fn) {
      cerca.call(this, x, z, R, fn);
      for (const k in P) { const v = P[k]; if (Math.abs(v.y - B.y) < 3 && Math.abs(v.x - x) < R + 5 && Math.abs(v.z - z) < R + 5) fn(v.x, v.z, v.s, v.c, v.medio[1], v.medio[0], -1); }
    };
    ciudad.juntaBultos = function (ojo, jug) {
      bultos.call(this, ojo, jug);
      const b = this.bultos;
      for (const k in P) {
        const v = P[k], n = b.n;
        if (n >= b.i.length || Math.hypot(v.x - ojo.x, v.z - ojo.z) > 70) continue;
        b.n++;
        b.i[n] = -3; b.x[n] = v.x; b.y[n] = v.y; b.z[n] = v.z; b.s[n] = v.s; b.c[n] = v.c; b.l[n] = v.medio[1]; b.a[n] = v.medio[0]; b.v[n] = 0;
      }
    };
    ciudad.pintaJugador = function () {
      pinta.call(this);
      for (const k in P) { // sombra de contacto
        const v = P[k], [a, l, alto] = v.medio;
        if (Math.hypot(v.x - cam.position.x, v.z - cam.position.z) < 160) this.manchas.pon(v.x, v.y + .03, v.z, v.s, v.c, -Math.tan(v.rx), 1, 1, 1, a < .5 ? .17 : a, l, alto, 0, 0, 0, 0);
      }
    };
  }
  // El interior tras los vidrios, vacío. Lo llama personas.js; cuando hay alguien subiendo lo pinta con esa persona
  yo.pinta = vacio => {
    if (!est.andar) return;
    for (const k in P) { const v = P[k]; if (v.dentro && v !== yo.escena?.p) vacio(v.tipo, v.x, v.y, v.z, v.s, v.c, v.rx, v.lad); }
  };
  return yo;
})();
