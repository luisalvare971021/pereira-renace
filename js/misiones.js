// Pereira Renace: motor de misiones, personajes, frentes de obra, portada, tablero de juego y guardado.
// No hay puntajes ni dinero: solo avanza la reconstrucción, que es imaginada. Los daños de partida son los de las fuentes.
'use strict';
const MODOS = {
  pie: { n: 1, nombre: 'A pie', cambia: 'Siga a pie', icono: 'pie' },
  moto: { n: 2, nombre: 'Moto', cambia: 'Súbase a la moto', icono: 'moto' },
  carro: { n: 3, nombre: 'Carro', cambia: 'Súbase al carro', icono: 'carro' },
  volqueta: { n: 4, nombre: 'Volqueta', cambia: 'Súbase a la volqueta', icono: 'volqueta' },
  bici: { n: 5, nombre: 'Bicicleta', cambia: 'Súbase a la bicicleta', icono: 'bici' }
};
const RECONSTRUCCION = 'Reconstrucción imaginada';

const juego = (() => {
  const vacio = () => ({ v: 1, hechas: [], hechos: [], despejados: [], arboles: [], pos: null, visto: false, curso: null, modos: [] });
  let G = vacio();               // lo que se guarda
  const J = {
    hechos: new Set(), version: 0, frentes: [], total: 1, armado: false,
    empieza, sale, mision, marcas, hechosDe, pintaLista, fichaMapa, entra, viaja, abrePausa, cierraTodo, notaDe, miraTraba, viajaObjetivo, cambia, entrada: 'vista',
    get actual() { return actual; }, get modal() { return modal; }, get guardado() { return G; }
  };
  let actual = null;             // { m, i, pts, ids, frente, total }
  let destino = null;            // punto libre marcado en el mapa
  let elegida = null;            // misión a la que se viajó desde el mapa, todavía sin aceptar
  let ayuda = null;              // modo cuya ayuda falta mostrar
  let modal = null;              // 'dialogo' | 'tarjeta' | 'pausa'
  let presiona = false;
  let sostiene = null;           // { p, t, dur }
  let gente = [];
  let paso = null;

  // ---- guardado: si el marco bloquea el almacenamiento, se juega sin guardar
  function lee() {
    try {
      const d = JSON.parse(localStorage.getItem('pereira-renace'));
      if (d?.v === 1) G = { ...vacio(), ...d };
    } catch (e) { /* sin almacenamiento */ }
    J.hechos = new Set(G.hechos.filter(b => ciudad.estadoObra(b)));
    J.version++;
  }
  function guarda() {
    if (est.andar && est.juego) G.pos = { x: Math.round(B.x * 10) / 10, z: Math.round(B.z * 10) / 10, g: Math.round(B.g) };
    G.hechos = [...J.hechos];
    if (actual) G.curso = cursoDe();
    try {
      localStorage.setItem('pereira-renace', JSON.stringify(G));
    } catch (e) { /* sin almacenamiento */ }
  }

  // ---- sitios accesibles
  const libreDe = (x, z) => {
    const v = ciudad.viaMasCercana(x, z);
    return !v || v.d > v.w / 2 + .4;
  };
  // Andén más cercano, sin caer dentro de un edificio ni en otra calzada
  function acera(x, z) {
    const v = mapaJuego.tramoCerca(x, z);
    if (!v) return { x, z, g: 0 };
    const lado = (x - v.x) * -v.tz + (z - v.z) * v.tx >= 0 ? 1 : -1;
    for (const corre of [0, 3, -3, 6, -6, 10, -10, 15, -15, 22, -22]) for (const s of [lado, -lado]) for (const sale of [1.3, .9, 1.9, 2.6]) {
      const o = s * (v.w / 2 + sale);
      const px = v.x + v.tx * corre - v.tz * o;
      const pz = v.z + v.tz * corre + v.tx * o;
      if (despejado(px, pz, .5) && libreDe(px, pz)) return { x: px, z: pz, g: Math.atan2(v.tz * s, -v.tx * s) / rad };
    }
    return { x: v.x, z: v.z, g: 0 };
  }
  // Si entre la calle y el punto quedó una cerca de obra, el punto pasa al borde de la calzada
  function sacaDeCerca(p) {
    p.revisado = true;
    const v = ciudad.viaMasCercana(p.x, p.z);
    if (!v || v.br || v.d < v.w / 2) return;
    const y = H(p.x, p.z);
    const lado = (ax, az, bx, bz, x, z) => (bx - ax) * (z - az) - (bz - az) * (x - ax);
    for (const l of Marcha.entorno.muros.values()) for (const m of l) {
      if (m.y1 < y + .5 || m.y0 > y + 1.6) continue;
      if (lado(m.ax, m.az, m.bx, m.bz, p.x, p.z) * lado(m.ax, m.az, m.bx, m.bz, v.x, v.z) >= 0) continue;
      if (lado(p.x, p.z, v.x, v.z, m.ax, m.az) * lado(p.x, p.z, v.x, v.z, m.bx, m.bz) >= 0) continue;
      const k = Math.max(0, v.w / 2 - .7) / v.d;
      p.x = v.x + (p.x - v.x) * k;
      p.z = v.z + (p.z - v.z) * k;
      return;
    }
  }
  // La parada de un vehículo se corre a lo ancho de la calle hasta donde de verdad cabe
  function despejaMeta(p) {
    const v = mapaJuego.tramoCerca(p.x, p.z);
    if (!v) return;
    const cabe = (x, z) => Marcha.entorno.empuja(x, z, 1.5, pisoCalle(x, z), false) < .04;
    if (cabe(p.x, p.z)) return;
    const lado = (p.x - v.x) * -v.tz + (p.z - v.z) * v.tx;
    for (let k = 1; k < 24; k++) {
      const o = lado + Math.ceil(k / 2) * .5 * (k % 2 ? -1 : 1) * (lado < 0 ? -1 : 1);
      const x = v.x - v.tz * o;
      const z = v.z + v.tx * o;
      if (Math.abs(o) > v.w / 2 + .5 || !cabe(x, z)) continue;
      p.x = x;
      p.z = z;
      return;
    }
  }
  const despejado = (x, z, r) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => ciudad.edificioEn(x + a, z + b) < 0);
  // Borde derecho de la calzada, con el rumbo de la vía
  function calzada(x, z) {
    const v = mapaJuego.tramoCerca(x, z);
    if (!v) return { x, z, g: 0 };
    const lado = (x - v.x) * -v.tz + (z - v.z) * v.tx >= 0 ? 1 : -1;
    const o = lado * Math.max(0, v.w / 2 - 1.6);
    const d = v.uni ? 1 : lado;
    return { x: v.x - v.tz * o, z: v.z + v.tx * o, g: Math.atan2(v.tx * d, v.tz * d) / rad };
  }
  // Quien espera en un andén no debe quedar metido en una reja ni detrás de una caneca: se corre lo mínimo a lo largo de la cuadra
  function esperaEn(m) {
    const s = sitio(m.en[0], m.en[1], m.en[2]), v = m.en[2] ? null : mapaJuego.tramoCerca(s.x, s.z);
    if (!v) return s;
    const estorbos = [], anota = (x, z, r) => { if (Math.abs(x - s.x) < 14 && Math.abs(z - s.z) < 14) estorbos.push([x, z, r]); };
    for (const [tipo, lista] of Object.entries(ciudad.muebles || {})) if (!/cabeza|mensula|transformador/.test(tipo)) for (const q of lista) anota(q[0], q[2], 1.35);
    for (const f of [...ciudad.faroles || [], ...ciudad.semaforos || []]) anota(f[0], f[2], 1.1);
    Marcha.entorno.arboles((x, z, y, r) => anota(x, z, 1 + r), s.x - 14, s.x + 14, s.z - 14, s.z + 14);
    const lado = (s.x - v.x) * -v.tz + (s.z - v.z) * v.tx >= 0 ? 1 : -1;
    for (let k = 0; k < 25; k++) for (const sale of [1.3, 1.1, .9, 1.6, 1.9]) {
      const corre = Math.ceil(k / 2) * .8 * (k % 2 ? 1 : -1), o = lado * (v.w / 2 + sale), x = v.x + v.tx * corre - v.tz * o, z = v.z + v.tz * corre + v.tx * o;
      if (despejado(x, z, .95) && libreDe(x, z) && estorbos.every(([a, b, r]) => Math.hypot(a - x, b - z) > r)) return { x, z, g: s.g };
    }
    return s;
  }
  const sitio = (x, z, en) => en === 'libre' ? { x, z } : en === 'calzada' ? calzada(x, z) : en === 'puente' ? (v => ({ x: v.x, z: v.z }))(mapaJuego.tramoCerca(x, z)) : acera(x, z);
  function edificioCerca([x, z]) {
    const b = ciudad.edificioEn(x, z);
    if (b >= 0) return b;
    let r = -1;
    let m = 40;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of ciudad.cel.get((Math.floor(x / 40) + i) * 1000 + Math.floor(z / 40) + j) || []) {
      const c = ciudad.centro(q);
      const d = Math.hypot(c[0] - x, c[1] - z);
      if ((ciudad.dm[q] & 15) && d < m) { m = d; r = q; }
    }
    return r;
  }
  function danadosEn([x0, z0, x1, z1], d = [1, 2, 3]) {
    const r = new Set();
    for (let i = Math.floor(x0 / 40); i <= Math.floor(x1 / 40); i++) for (let j = Math.floor(z0 / 40); j <= Math.floor(z1 / 40); j++) for (const b of ciudad.cel.get(i * 1000 + j) || []) {
      if (!d.includes(ciudad.dm[b] & 15)) continue;
      const c = ciudad.centro(b);
      if (c[0] >= x0 && c[0] <= x1 && c[1] >= z0 && c[1] <= z1) r.add(b);
    }
    return [...r].sort((a, b) => a - b);
  }
  // Escoge n candidatos bien repartidos: siempre el más alejado de los ya elegidos
  function reparte(l, n, minimo) {
    const r = l.length ? [l[0]] : [];
    while (r.length < n) {
      let mejor = null;
      let m = minimo;
      for (const q of l) {
        const d = Math.min(...r.map(p => Math.hypot(p.x - q.x, p.z - q.z)));
        if (d > m) { m = d; mejor = q; }
      }
      if (!mejor) break;
      r.push(mejor);
    }
    return r;
  }
  function enOrden(l, x, z) { // recorrido por cercanía
    const r = [];
    const q = [...l];
    while (q.length) {
      q.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
      const p = q.shift();
      r.push(p);
      x = p.x;
      z = p.z;
    }
    return r;
  }
  const frenteDe = (b, en) => ({ ...sitio(...ciudad.centro(b), en), b });
  function puestos(ids, n) {
    const l = ids.map(b => frenteDe(b)).filter(p => Math.hypot(p.x - ciudad.centro(p.b)[0], p.z - ciudad.centro(p.b)[1]) < 60);
    // un solo edificio, o muy pocos: puestos alrededor, siempre alcanzables desde la calle
    if (ids.length < n) for (const b of ids) {
      const k = ciudad.ini[b];
      const c = ciudad.centro(b);
      for (let i = 0; i < ciudad.nv[b]; i++) {
        const j = (i + 1) % ciudad.nv[b];
        for (const t of [.2, .5, .8]) {
          const x = (ciudad.co[(k + i) * 2] * (1 - t) + ciudad.co[(k + j) * 2] * t) / 5;
          const z = (ciudad.co[(k + i) * 2 + 1] * (1 - t) + ciudad.co[(k + j) * 2 + 1] * t) / 5;
          const p = acera(x, z);
          if (Math.hypot(p.x - x, p.z - z) < 16) l.push({ ...p, b, g: Math.atan2(c[0] - p.x, c[1] - p.z) / rad });
        }
      }
    }
    return enOrden(reparte(l, n, 6), B.x, B.z);
  }

  // ---- objetos de apoyo en la calle
  const OBJ = {};
  let matObj = null;
  const puesta = [];
  const FORMA = {
    mercado(p) {
      for (const [x, z, a] of [[-.32, 0, .36], [.3, .05, .32], [0, -.3, .4]]) {
        p.caja(x, a / 2, z, .44, a, .34, [.42, .29, .16, 2]);
        p.caja(x, a + .004, z, .09, .008, .345, [.55, .47, .34, 2]);
      }
      p.caja(.02, .47, -.3, .3, .14, .22, [.55, .53, .48, 2]);
    },
    botiquin(p) {
      for (const [x, y] of [[-.25, 0], [.25, 0], [0, .33]]) {
        p.caja(x, y + .16, 0, .46, .32, .36, [.70, .70, .68, 2]);
        p.caja(x, y + .16, .183, .16, .05, .008, [.04, .28, .30, 2]);
        p.caja(x, y + .16, .183, .05, .16, .008, [.04, .28, .30, 2]);
      }
    },
    planos(p) {
      for (const s of [-1, 1]) for (const z of [-.3, .3]) p.tubo([[s * .55, 0, z, .022], [s * .48, .8, z * .8, .022]], 6, [.30, .20, .11, 2]);
      p.caja(0, .82, 0, 1.25, .04, .75, [.36, .25, .14, 2]);
      p.caja(-.1, .845, 0, .8, .006, .55, [.62, .66, .70, 2]);
      p.tubo([[-.45, .88, -.26, .035], [.4, .88, -.3, .035]], 10, [.66, .65, .60, 2]);
    },
    materiales(p) {
      p.caja(0, .06, 0, 1.3, .12, 1, [.30, .20, .11, 2]);
      for (let y = 0; y < 4; y++) for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) p.caja(-.42 + i * .2 + (y % 2) * .02, .17 + y * .105, -.24 + j * .46, .185, .095, .4, [.33 + (i * 7 + y) % 3 * .02, .115, .055, 2]);
      for (let i = 0; i < 3; i++) p.caja(.46, .2 + i * .14, 0, .34, .13, .62, [.50, .48, .43, 2], .9);
    },
    puesto(p) {
      for (const s of [-1, 1]) for (const z of [-.18, .18]) p.tubo([[s * .6, 0, z * 1.5, .025], [s * .5, .72, z * .3, .025]], 5, [.34, .22, .12, 2]);
      p.caja(0, .75, 0, 1.6, .05, .26, [.40, .27, .15, 2]);
      p.caja(-.35, .82, 0, .4, .09, .18, [.35, .12, .06, 2]);
      p.caja(.3, .8, .02, .24, .05, .12, [.45, .45, .46, 3]);
      p.tubo([[1.15, 0, .1, .17], [1.15, .03, .1, .17], [1.15, .05, .1, .11], [1.15, .5, .1, .03]], 12, [.62, .17, .02, 2]);
      p.tubo([[1.15, .22, .1, .083], [1.15, .32, .1, .066]], 12, [.70, .70, .68, 2]);
    },
    llaves(p) { FORMA.planos(p); },
    acopio(p) {
      const g = [.07, .13, .11, 0];
      p.caja(0, .12, 0, 2, .1, 4.2, g);
      for (const s of [-1, 1]) {
        p.caja(s * 1.02, .72, 0, .07, 1.2, 4.3, g);
        for (let k = -2; k <= 2; k++) p.caja(s * 1.08, .72, k * .95, .06, 1.1, .1, g);
        p.caja(0, .72, s * 2.14, 2, 1.2, .07, g);
      }
      for (let k = 0; k < 26; k++) p.caja(rnd(k) * 1.6 - .8, 1.05 + rnd(k + 40) * .32, rnd(k + 80) * 3.6 - 1.8, .25 + rnd(k + 9) * .4, .2 + rnd(k + 5) * .2, .25 + rnd(k + 3) * .5, k % 4 ? [.34, .32, .29, 2] : [.33, .13, .07, 2]);
    },
    retono(p) {
      p.tubo([[0, 0, 0, .13], [0, .2, 0, .15], [0, .22, 0, .12]], 10, [.05, .04, .035, 2]);
      p.tubo([[0, .2, 0, .014], [.02, .6, .01, .011], [0, 1, 0, .006]], 5, [.17, .11, .06, 2]);
      for (let i = 0; i < 14; i++) {
        const a = i * 2.4;
        const y = .55 + i * .035;
        const r = .20 - i * .007;
        p.tubo([[0, y, 0, .004], [Math.sin(a) * r * .6, y + .07, Math.cos(a) * r * .6, .045, .006], [Math.sin(a) * r, y + .04, Math.cos(a) * r, .005]], 5, [.07, .16 + (i % 3) * .02, .035, 2]);
      }
    }
  };
  function geoDe(k) {
    if (!OBJ[k]) {
      const p = new Pieza();
      FORMA[k](p);
      OBJ[k] = p.geometria(35);
    }
    return OBJ[k];
  }
  function ponObjeto(k, x, z, g = 0) {
    if (!matObj) matObj = Pieza.material(ciudad.U, false, false);
    const m = new THREE.Mesh(geoDe(k), matObj);
    m.position.set(x, mapaJuego.alturaEn(x, z), z);
    m.rotation.y = g * rad;
    m.castShadow = m.receiveShadow = true;
    ciudad.raiz.add(m);
    puesta.push(m);
    sombraP = null;
    return m;
  }
  function quitaObjetos() {
    for (const m of puesta) ciudad.raiz.remove(m);
    puesta.length = 0;
  }

  // ---- personajes: la figura de los peatones, quieta y con casco si está en obra
  let figura = null;
  let casco = null;
  const TOPEG = 24;
  const obreros = [];
  function armaGente() {
    const base = ciudad.genteCerca?.im;
    if (!base) return;
    const g = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(base.geometry.attributes)) if (!a.isInstancedBufferAttribute) g.setAttribute(k, a);
    if (base.geometry.index) g.setIndex(base.geometry.index);
    // la zancada de los peatones se anula en brazos y piernas: aquí la gente está de pie
    if (g.attributes.aE) {
      const quieta = g.attributes.aE.clone();
      for (let i = 0; i < quieta.count; i++) if (quieta.getX(i) < 4.5) quieta.setX(i, 0);
      g.setAttribute('aE', quieta);
    }
    g.setAttribute('iTi', new THREE.InstancedBufferAttribute(new Float32Array(TOPEG * 3), 3));
    g.setAttribute('iEs', new THREE.InstancedBufferAttribute(new Float32Array(TOPEG * 4), 4));
    figura = new THREE.InstancedMesh(g, base.material, TOPEG);
    figura.castShadow = figura.receiveShadow = true;
    figura.frustumCulled = false;
    const p = new Pieza();
    p.esfera(0, 1.70, .0, .112, .115, .128, 16, 6, [.70, .45, .04, 0], 0, .5);
    p.tubo([[0, 1.695, .02, .125, .15], [0, 1.708, .02, .122, .147]], 16, [.70, .45, .04, 0]);
    casco = new THREE.InstancedMesh(p.geometria(50), new THREE.MeshStandardMaterial({ color: new THREE.Color(.62, .36, .03), roughness: .42 }), TOPEG);
    casco.frustumCulled = false;
    ciudad.raiz.add(figura, casco);
    gente = MISIONES.map(m => {
      const s = esperaEn(m);
      return { m, ...PERSONAJES[m.persona], x: s.x, z: s.z, g: s.g || 0, g0: s.g || 0, y: mapaJuego.alturaEn(s.x, s.z) };
    });
  }
  const CON_CASCO = new Set(['hernan', 'jairo', 'nubia', 'carolina']);
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  function mueveGente(dt) {
    if (!figura) return;
    let n = 0;
    let k = 0;
    const pon = (q, conCasco) => {
      if (ciudad.gentio?.personaje(q, q.m ? q.m.persona : 'obrero', dt, charla?.q === q ? 1 : 0, q.m ? B : null)) return; // personas.js
      if (n >= TOPEG) return;
      _q.setFromEuler(_e.set(0, q.g * rad, 0));
      _m.compose(v3.set(q.x, q.y, q.z), _q, new THREE.Vector3(q.alto, q.alto, q.alto));
      figura.setMatrixAt(n, _m);
      figura.geometry.attributes.iTi.setXYZ(n, ...q.camisa);
      figura.geometry.attributes.iEs.setXYZW(n, 1.5708, q.pan, q.piel, q.pelo);
      if (conCasco) casco.setMatrixAt(k++, _m);
      n++;
      ciudad.manchas?.pon?.(q.x, q.y + .02, q.z, Math.sin(q.g * rad), Math.cos(q.g * rad), 0, 1, 1, 1, .22, .16, 1.7, 0, 0, 0, 0);
    };
    for (const q of gente) {
      const d = Math.hypot(q.x - B.x, q.z - B.z);
      if (!est.juego || d > 220) continue;
      if (d < 25 && !q.asentada) { q.y = pisoCalle(q.x, q.z); q.asentada = true; } // altura exacta del piso, ya cerca
      const meta = d < 9 ? Math.atan2(B.x - q.x, B.z - q.z) / rad : q.g0;
      q.g += (((meta - q.g) % 360 + 540) % 360 - 180) * (1 - Math.exp(-dt * 5));
      pon(q, CON_CASCO.has(q.m.persona));
    }
    if (est.juego) for (const q of obreros) if (Math.hypot(q.x - B.x, q.z - B.z) < 220) pon(q, true);
    if (est.juego) controlJuego.solidos = gente.map(q => ({ x: q.x, z: q.z, r: .3 })); // no se atraviesa a la gente
    figura.count = n;
    casco.count = k;
    figura.visible = n > 0;
    casco.visible = k > 0;
    figura.instanceMatrix.needsUpdate = casco.instanceMatrix.needsUpdate = true;
    figura.geometry.attributes.iTi.needsUpdate = figura.geometry.attributes.iEs.needsUpdate = true;
  }

  // ---- bosque sembrado: nueve grupos en una rejilla suelta, once árboles en cada uno
  const sitiosBosque = [];
  const centrosBosque = [];
  const plantados = new Set();   // grupos que ya están en la ciudad
  function armaBosque() {
    const s = MISIONES.find(m => m.id === 'bosque').pasos[0];
    const [cx, cz] = s.centro;
    // si un punto cae en una construcción o en la vía, se corre al sitio libre más cercano
    const libre = (x, z, r) => {
      for (let i = 0; i < 90; i++) {
        const px = x + Math.sin(i * 2.399) * Math.sqrt(i) * 1.1;
        const pz = z + Math.cos(i * 2.399) * Math.sqrt(i) * 1.1;
        const v = ciudad.viaMasCercana(px, pz);
        if (despejado(px, pz, r) && !(v && v.d < v.w / 2 + 2.5)) return [px, pz];
      }
      return [x, z];
    };
    for (let g = 0; g < s.n; g++) {
      const [gx, gz] = libre(cx + (g % 3 - 1) * 18 + (rnd(g + 3) - .5) * 3, cz + (Math.floor(g / 3) - 1) * 18 + (rnd(g + 13) - .5) * 3, 2.4);
      centrosBosque.push([gx, gz]);
      for (let i = 0; i < s.cada; i++) { // un claro en el centro para quien siembra
        const a = (i + g * .37) / s.cada * 6.2832;
        const r = i % 2 ? 7.9 : 5.3;
        const [x, z] = libre(gx + Math.sin(a) * r, gz + Math.cos(a) * r, 1.2);
        sitiosBosque.push({ x, z, g });
      }
    }
  }
  function siembraGrupo(g, animado) {
    if (!G.arboles.includes(g)) G.arboles.push(g);
    if (plantados.has(g)) return;
    plantados.add(g);
    ciudad.plantaArboles(sitiosBosque.filter(q => q.g === g), animado);
  }

  // ---- misiones
  function mision(id) {
    const m = MISIONES.find(q => q.id === id);
    if (!m) return;
    if (!est.juego) empieza();
    empiezaMision(m, null);
  }
  // c: avance guardado de esa misma misión, para seguir donde iba
  function empiezaMision(m, frente, c) {
    if (actual) deja(true);
    destino = elegida = G.curso = null;
    actual = { m, frente, i: c ? c.i - 1 : -1, pts: [], ids: [] };
    if (c) for (const s of m.pasos.slice(0, c.i)) if (s.t === 'carga' && s.p < 1) despejaParte(edificioCerca(s.ed), s.p, false);
    siguePaso();
    if (c && paso) {
      for (const p of actual.pts) if (c.listos.includes(p.k)) {
        p.hecho = true;
        if (p.o && paso.t !== 'construye') ciudad.raiz.remove(p.o);
      }
      const van = actual.pts.filter(p => p.hecho).length;
      if (van && van === actual.pts.length) siguePaso();
      else if (van && paso.t === 'construye') ciudad.reconstruye(porLevantar(), van / actual.pts.length, false);
    }
    if (est.andar === 'volqueta') B.carga = c && paso?.t === 'descarga' ? 1 : 0;
    if (c && paso) avisa(`Sigue en curso «${m.titulo}».${pideModo()}`, 5000);
    guarda();
    pinta();
  }
  // Lo necesario para retomar: paso, puntos ya resueltos y, en un frente de obra, sus pasos
  function cursoDe() {
    const listo = !!paso?.cerrado;
    const c = { id: actual.m.id, i: actual.i + (listo ? 1 : 0), listos: listo ? [] : actual.pts.filter(p => p.hecho).map(p => p.k) };
    if (actual.frente) Object.assign(c, { frente: actual.frente.id, pasos: actual.m.pasos });
    return c;
  }
  function retoma() {
    const c = G.curso;
    const f = c.pasos && J.frentes.find(q => q.id === c.frente);
    const m = c.pasos ? f && misionFrente(f, c.pasos) : MISIONES.find(q => q.id === c.id);
    if (m) empiezaMision(m, f || null, c);
    else G.curso = null;
  }
  const pideModo = () => est.andar && paso?.modo && est.andar !== paso.modo ? ` ${MODOS[paso.modo].cambia}${tacto.on ? '.' : `: tecla ${MODOS[paso.modo].n}.`}` : '';
  // Una obra que ya se entregó no vuelve atrás al repetir la misión
  const porLevantar = () => actual.ids.filter(b => !J.hechos.has(b));
  function despejaParte(b, p, animado) {
    if (!J.hechos.has(b) && !G.despejados.includes(b)) ciudad.despejaEscombros(b, p, animado);
  }
  function deja(callado) {
    if (!actual) return;
    G.curso = { ...cursoDe(), pausa: !callado };
    const ids = porLevantar();
    if (ids.length) ciudad.reconstruye(ids, 0, false); // lo que quedó a medias vuelve a como estaba
    actual = null;
    paso = null;
    limpiaPaso();
    if (!callado) {
      avisa('Misión suspendida. Puede retomarla desde el mapa.');
      guarda();
    }
    pinta();
  }
  function limpiaPaso() {
    quitaObjetos();
    obreros.length = 0;
    sostiene = null;
    borraMarca();
    mapaJuego.objetivo(null);
    J.version++;
  }
  function siguePaso() {
    limpiaPaso();
    actual.i++;
    paso = actual.m.pasos[actual.i];
    if (!paso) return termina();
    actual.pts = resuelve(paso);
    if (!actual.pts.length) return siguePaso();
    for (const p of actual.pts) {
      p.k = `${Math.round(p.x)},${Math.round(p.z)}`; // identifica el punto en el avance guardado
      p.r = paso.r || (paso.modo && paso.modo !== 'pie' ? 7 : paso.t === 'mira' ? 5 : 3.4);
      const k = { recoge: paso.objeto, construye: 'puesto', descarga: 'acopio', siembra: 'retono' }[paso.t];
      if (k) {
        const s = paso.t === 'descarga' ? acera(p.x, p.z) : p;
        p.o = ponObjeto(k, s.x, s.z, (s.g ?? 0) + (paso.t === 'descarga' ? 90 : 0));
      }
      if (paso.t === 'construye') {
        const lx = Math.cos((p.g || 0) * rad);
        const lz = -Math.sin((p.g || 0) * rad);
        const q = { x: p.x + lx * 1.9, z: p.z + lz * 1.9 };
        if (despejado(q.x, q.z, .3)) obreros.push({ ...q, labor: true, y: mapaJuego.alturaEn(q.x, q.z), g: (p.g || 0) - 90, camisa: [.62, .24, .03], pan: rnd(p.x), piel: rnd(p.z), pelo: .6 + rnd(p.x + 2) * .3, alto: .94 + rnd(p.z + 1) * .1 });
      }
    }
    if (pideModo()) avisa(pideModo().trim(), 5000);
    pinta();
  }
  // Convierte la descripción de un paso en puntos concretos de la ciudad
  function resuelve(s) {
    const en = s.en || (s.t === 'carga' || s.t === 'descarga' ? 'calzada' : 'acera');
    if (s.t === 'descarga') {
      const l = ACOPIOS.map(([x, z]) => ({ ...calzada(x, z), nombre: 'Punto de acopio' })).filter(p => Math.hypot(p.x - B.x, p.z - B.z) > 90);
      return [l.sort((a, b) => Math.hypot(a.x - B.x, a.z - B.z) - Math.hypot(b.x - B.x, b.z - B.z))[0]];
    }
    if (s.t === 'carga') {
      const b = s.b ?? edificioCerca(s.ed);
      return [{ ...frenteDe(b, 'calzada'), nombre: 'Lote por despejar' }];
    }
    if (s.t === 'siembra') {
      return centrosBosque.map(([x, z], grupo) => ({ x, z, grupo, hecho: false }));
    }
    if (s.t === 'construye') {
      const ids = (s.ids || (s.eds ? s.eds.map(edificioCerca) : danadosEn(s.zona).slice(0, s.tope))).filter(b => b >= 0);
      actual.ids = ids;
      return puestos(ids, s.n).map(p => ({ ...p, nombre: 'Puesto de obra' }));
    }
    if (s.zona) {
      const c = danadosEn(s.zona, s.d).map(b => frenteDe(b)).filter(p => Math.hypot(p.x - ciudad.centro(p.b)[0], p.z - ciudad.centro(p.b)[1]) < 34);
      return enOrden(reparte(c, s.n, 12), B.x, B.z).map(p => ({ ...p, nombre: s.nombre || 'Edificación marcada' }));
    }
    return s.puntos.map(p => {
      if (Array.isArray(p)) return { ...sitio(p[0], p[1], en), nombre: p[2] };
      const b = p.ed ? edificioCerca(p.ed) : ciudad.edificioEn(...(lugar(p.lugar)?.p || [0, 0]));
      const q = p.ed ? frenteDe(b) : sitio(p.x, p.z, p.en || en);
      return { ...q, b, nombre: p.nombre, lugar: p.lugar };
    });
  }
  const ACTUAR = { recoge: ['Recoger', .8], entrega: ['Entregar', .9], mira: ['Mirar de cerca', .9], carga: ['Cargar escombros', 4.5], descarga: ['Descargar', 2.6], construye: ['Trabajar en la obra', 2.8], siembra: ['Sembrar', 2.4] };
  const pendiente = () => {
    if (!actual) return null;
    const l = actual.pts.filter(p => !p.hecho);
    if (!paso.libre && paso.t !== 'construye') return l[0];
    let r = actual.foco && !actual.foco.hecho && l.includes(actual.foco) ? actual.foco : null;
    // no cambia de punto a mitad de camino: solo si pasa junto a otro
    let m = r ? Math.min(14, Math.hypot(r.x - B.x, r.z - B.z) - 8) : 1e9;
    for (const p of l) {
      const d = Math.hypot(p.x - B.x, p.z - B.z);
      if (d < m) { m = d; r = p; }
    }
    return actual.foco = r;
  };
  function logra(p) {
    p.hecho = true;
    sostiene = null;
    presiona = false;
    if (paso.t !== 'ir') tacto.vibra(28);
    if (p.o) {
      if (paso.t !== 'construye' && paso.t !== 'descarga') ciudad.raiz.remove(p.o);
      if (paso.t === 'siembra') sombraP = null;
    }
    const van = actual.pts.filter(q => q.hecho).length;
    if (paso.t === 'mira') {
      if (p.lugar) {
        fichaLugar(lugar(p.lugar), p.b >= 0 ? p.b : undefined);
        if (p.b >= 0) marca(p.b);
      } else fichaEd(p.b);
      fichaEn = { x: B.x, z: B.z };
    }
    if (paso.t === 'carga') {
      if (paso.p >= 1 || paso.p === undefined) despeja([p.b]);
      else despejaParte(p.b, paso.p, true);
    }
    if (paso.t === 'construye') {
      const fin = van === actual.pts.length;
      const ids = porLevantar();
      if (ids.length) ciudad.reconstruye(ids, van / actual.pts.length, true);
      if (fin) entregaObra(actual.ids);
      suena('obra');
    } else if (paso.t === 'siembra') {
      siembraGrupo(p.grupo, true);
    } else if (paso.t !== 'ir') suena('accion');
    if (paso.alLlegar) {
      fichaLugar(lugar(paso.alLlegar));
      fichaEn = { x: B.x, z: B.z };
    }
    if (van === actual.pts.length) {
      const m = actual;
      paso = { ...paso, cerrado: true };
      mapaJuego.objetivo(null);
      setTimeout(() => actual === m && siguePaso(), { mira: 2600, construye: 3200, siembra: 3800 }[paso.t] || 500);
    }
    guarda();
    pinta();
  }
  function entregaObra(ids) {
    for (const b of ids) J.hechos.add(b);
    J.version++;
    guarda();
  }
  function despeja(ids) {
    for (const b of ids) if (!J.hechos.has(b)) {
      ciudad.despejaEscombros(b, 1, true);
      if (!G.despejados.includes(b)) G.despejados.push(b);
    }
  }
  function termina() {
    const { m, frente } = actual;
    if (m.despeja) despeja(danadosEn(m.despeja, [3]));
    actual = null;
    paso = null;
    G.curso = null;
    limpiaPaso();
    if (frente) {
      const c = [0, 0, 0, 0];
      for (const b of frente.ids) c[ciudad.dm[b] & 15]++;
      suena('logro');
      tarjeta(`<p class="sobre">Frente de obra entregado</p><h3>${esc(frente.barrio || 'Pereira')}</h3>
        <p>${frente.ids.length} ${frente.ids.length === 1 ? 'edificación' : 'edificaciones'} de pie en el juego. <b class="rotulo">${RECONSTRUCCION}</b></p>
        <div class="dato"><h4>Dato real</h4><p>En este frente, las fuentes registran ${cuentaReal(c)}.</p>${fuentesFrente(frente.ids)}</div>`,
      [['Buscar otro frente', () => mapaJuego.abre({ x: frente.x, z: frente.z, e: angosta() ? .45 : .7 })], ['Seguir', null, true]]);
    } else {
      if (!G.hechas.includes(m.id)) G.hechas.push(m.id);
      if (!m.silencio) suena('logro');
      tarjetaMision(m);
    }
    guarda();
    pinta();
  }
  // Fuentes del daño de un grupo de edificios, sin repetir
  function fuentesFrente(ids) {
    let s = 0;
    const l = new Set();
    for (const b of ids) {
      s |= ciudad.dm[b] >> 4;
      if (!(ciudad.dm[b] & 15)) for (const q of LUG) if (q.f && q.p && ciudad.edificioEn(...q.p) === b) q.f.forEach(k => l.add(k));
    }
    const notas = [s & 1 && 'Las marcas de OpenStreetMap las ponen voluntarios.', s & 2 && 'Copernicus observó desde satélite el 11 de agosto.', 'No es un dictamen oficial.'];
    return `<p class="fino">${notas.filter(Boolean).join(' ')}</p><p class="fuentes"><span>Corte: 27 dic 2026.</span> ${s & 1 ? '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' : ''}${s & 2 ? enlace('copernicus') : ''}${s & 4 ? enlace('infobae4') : ''}${enlaces([...l])}</p>`;
  }
  function tarjetaMision(m) {
    const q = PERSONAJES[m.persona];
    const D = COMPARATIVO.datos;
    const dato = m.dato;
    const cifra = k => {
      const d = D.find(o => o.clave === k);
      return `<p class="cifra"><b>${d.valor.toLocaleString('es-CO')}</b> ${esc(d.unidad)}</p><p>${esc(d.texto)}</p><p class="fuentes"><span>Corte: ${esc(d.corte)}.</span> ${enlaces(d.f)}</p>`;
    };
    const sitio = n => {
      const l = COMPARATIVO.lugares.find(o => o.nombre === n);
      return `<p><strong>${esc(l.nombre)}.</strong> ${esc(l.despues)}</p><p class="fuentes"><span>Corte: ${esc(l.corte)}.</span> ${enlaces(l.f)}</p>`;
    };
    const sigue = MISIONES.find(o => !G.hechas.includes(o.id));
    const partes = [dato.clave && cifra(dato.clave), dato.mas && cifra(dato.mas), dato.lugar && sitio(dato.lugar)].filter(Boolean).join('<hr>');
    const botones = sigue ? [['Quedarme aquí', null], [`Siguiente: ${sigue.titulo}`, () => vaMision(sigue), true]] : [['Quedarme aquí', null], ['Ver los frentes de obra', () => mapaJuego.abre(), true]];
    tarjeta(`<p class="sobre">${m.silencio ? 'Parque de la Paz' : `Misión ${MISIONES.indexOf(m) + 1} de ${MISIONES.length} terminada`}</p><h3>${esc(m.titulo)}</h3>
      <p class="cita">${esc(m.cierra)}<small>${esc(q.nombre)}, ${esc(q.oficio)}. Personaje ficticio.</small></p>
      ${/^(carga|circunvalar|clase|local|cuadra|bosque)$/.test(m.id) ? `<p><b class="rotulo">${{ bosque: 'Siembra imaginada', carga: 'Despeje imaginado', circunvalar: 'Despeje imaginado' }[m.id] || RECONSTRUCCION}</b></p>` : ''}
      <div class="dato"><h4>Dato real</h4>${partes}</div>${sigue ? '' : '<p>Terminó las doce misiones. Quedan los frentes de obra de toda la ciudad, y se pueden trabajar uno por uno desde el mapa.</p>'}`, botones);
  }

  // ---- frentes de obra: despejar, construir y entregar
  const nombreFrente = f => f.barrio ? `Frente de obra, ${f.barrio}` : 'Frente de obra';
  // c: cuántas edificaciones hay por marca. La Catedral y el Palacio de Justicia no tienen marca en el mapa, pero sí daño en su ficha
  function cuentaReal(c) {
    const l = [[c[3], 'colapsada o demolida', 'colapsadas o demolidas'], [c[2], 'dañada', 'dañadas'], [c[1], 'posiblemente dañada', 'posiblemente dañadas'], [c[0], 'con daño descrito en su ficha, sin marca en el mapa', 'con daño descrito en su ficha, sin marca en el mapa']]
      .filter(q => q[0]).map(q => `${q[0]} ${q[0] === 1 ? q[1] : q[2]}`);
    return l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}` : l[0];
  }
  function hechosDe(ids) {
    let n = 0;
    for (const b of ids) if (J.hechos.has(b)) n++;
    return n;
  }
  const misionFrente = (f, pasos) => ({ id: 'frente', titulo: nombreFrente(f), pasos });
  const suspendido = f => !actual && !!G.curso?.pasos && G.curso.frente === f.id;
  function trabaja(f) {
    if (suspendido(f)) return retoma();
    const ids = f.ids.filter(b => !J.hechos.has(b));
    if (!ids.length) return avisa('Este frente ya está entregado.');
    const caidos = ids.filter(b => (ciudad.dm[b] & 15) === 3 && !G.despejados.includes(b));
    const pasos = [];
    if (caidos.length) pasos.push({ t: 'carga', texto: 'Despeje el frente', modo: 'volqueta', b: caidos[0], todos: caidos }, { t: 'descarga', texto: 'Lleve la carga al punto de acopio', modo: 'volqueta' });
    pasos.push({ t: 'construye', texto: 'Trabaje en los puestos de obra', modo: 'pie', ids, n: clamp(Math.round(ids.length / 3), 3, 5) });
    const c = acera(f.x, f.z);
    pasos.push({ t: 'entrega', texto: 'Entregue el frente a sus vecinos', objeto: 'llaves', puntos: [[c.x, c.z, 'Entrega']], en: 'libre' });
    empiezaMision(misionFrente(f, pasos), f);
  }
  let frenteCerca = null;
  let tFrente = 0;
  function buscaFrente(dt) {
    tFrente -= dt;
    if (tFrente > 0) return;
    tFrente = .5;
    frenteCerca = null;
    if (actual || !G.hechas.includes('carga')) return;
    let m = 22;
    for (const f of J.frentes) {
      if (Math.abs(f.x - B.x) > 90 || Math.abs(f.z - B.z) > 90) continue;
      if (!f.a) f.a = acera(f.x, f.z);
      const d = Math.hypot(f.a.x - B.x, f.a.z - B.z);
      if (d < m && hechosDe(f.ids) < f.ids.length) { m = d; frenteCerca = f; }
    }
  }

  // Si quien juega insiste en moverse y no avanza, se le ofrece volver a la vía
  const traba = { x: 0, z: 0, t: 0, si: false };
  function miraTraba(dt) {
    const q = Marcha.tactil;
    const quiere = !modal && !mapaJuego.abierto && (['w', 's', 'arrowup', 'arrowdown'].some(k => tec.has(k)) || q.gas || q.freno || Math.abs(q.y) > .3);
    if (Math.hypot(B.x - traba.x, B.z - traba.z) > 2.2) Object.assign(traba, { x: B.x, z: B.z, t: 0, si: false });
    else if (quiere && Math.abs(B.v) < 1) traba.t += dt;
    if (traba.t > 6) traba.si = true;
  }
  function vuelveAVia() {
    let p = est.andar === 'pie' ? acera(B.x, B.z) : calzada(B.x, B.z);
    const g = mapaJuego.guia;
    // con una ruta trazada, vuelve unos metros más adelante y ya mirando hacia donde sigue
    if (est.andar !== 'pie' && g?.pts && g.pts.length - g.i > 3) {
      const k = Math.min(g.i + 4, g.pts.length - 2);
      const [q, r] = [g.pts[k], g.pts[Math.min(k + 2, g.pts.length - 1)]];
      p = { x: q[0], z: q[2], g: Math.atan2(r[0] - q[0], r[2] - q[2]) / rad };
    }
    traba.t = 0;
    traba.si = false;
    velo(() => {
      if (!est.andar) return;
      andar(est.andar, p);
      ciudad.despejaTrafico(B.x, B.z, 26); // si lo encerró un trancón, sale con la vía libre
    });
  }

  // ---- cuadro a cuadro
  let fichaEn = null;
  let tPos = 0;
  let avisoE = '';
  function actualiza(dt) {
    if (!est.andar) return;
    if (modal || mapaJuego.abierto) tec.clear();
    mueveGente(dt);
    if (charla?.encuadre) acomodaCharla(dt);
    if (ayuda && est.juego && !modal && !mapaJuego.abierto && $('aviso').hidden) { // después del aviso de la misión, si lo hay
      avisa(ayudaDe(ayuda), 9000, true);
      G.modos.push(ayuda);
      ayuda = null;
    }
    if (fichaEn && Math.hypot(fichaEn.x - B.x, fichaEn.z - B.z) > 14) {
      fichaEn = null;
      cierraFicha();
    }
    let pide = '';
    let avance = 0;
    if (est.juego) {
      buscaFrente(dt);
      tPos += dt;
      if (tPos > 12) { tPos = 0; guarda(); }
      const p = paso && !paso.cerrado ? pendiente() : null;
      const q = persona();
      if (p) {
        const d = Math.hypot(p.x - B.x, p.z - B.z);
        if (d < 22 && !p.revisado) {
          sacaDeCerca(p);
          if (paso.modo && paso.modo !== 'pie') despejaMeta(p);
        }
        if (!destino) mapaJuego.objetivo(p);
        const cerca = d < (paso.modo === 'pie' && est.andar !== 'pie' ? 14 : p.r); // en vehículo, avisa con tiempo que hay que bajarse
        if (paso.t === 'ir') {
          // en un puente cuenta ir por el tablero, no pasar por debajo
          if (cerca && !(paso.en === 'puente' && Math.abs(B.y - mapaJuego.alturaEn(p.x, p.z)) > 4)) logra(p);
        } else if (cerca && paso.modo && est.andar !== paso.modo) pide = `Aquí necesita ${{ moto: 'la moto', carro: 'el carro', volqueta: 'la volqueta', pie: 'ir a pie', bici: 'la bicicleta' }[paso.modo]}${tacto.on ? '' : `: tecla ${MODOS[paso.modo].n}`}`;
        else if (cerca) {
          const [verbo, dur] = ACTUAR[paso.t];
          pide = 'E' + verbo;
          if (presiona && !modal && Math.abs(B.v) < 2) {
            if (!sostiene || sostiene.p !== p) {
              sostiene = { p, t: 0 };
              if (paso.t === 'construye' || paso.t === 'carga') suena('obra');
            }
            sostiene.t += dt;
            avance = Math.min(1, sostiene.t / dur);
            if (paso.t === 'carga') B.carga = avance;
            if (paso.t === 'descarga') B.carga = 1 - avance;
            if (avance >= 1) {
              if (paso.todos) despeja(paso.todos);
              logra(p);
            }
          } else if (sostiene) {
            // soltar no borra lo hecho: se retoma donde quedó
            avance = Math.min(1, sostiene.t / dur);
          }
        } else if (d > p.r + 6) sostiene = null;
      } else if (!actual && !destino) {
        const s = sugerida();
        const g = s && gente.find(o => o.m === s);
        mapaJuego.objetivo(g && Math.hypot(g.x - B.x, g.z - B.z) > 3 ? { x: g.x, z: g.z, r: 1.4 } : null);
      }
      if (destino) sigueDestino();
      if (!pide && q && !modal) pide = `EHablar con ${q.nombre}`;
      else if (!pide && frenteCerca && !actual && !modal) pide = 'ETrabajar en este frente de obra';
    } else if (destino) sigueDestino();
    if (!pide && !modal && !actual) pide = ciudad.emboladores?.aviso() || '';
    miraTraba(dt);
    if (!pide && traba.si) pide = 'EVolver a la vía';
    if (!pide && !modal) pide = Propios.aviso();
    mapaJuego.actualiza(dt);
    mapaJuego.mini(dt);
    pintaAviso(modal || mapaJuego.abierto ? '' : pide, avance);
    pintaMira();
  }
  function sigueDestino() {
    mapaJuego.objetivo(destino);
    if (Math.hypot(destino.x - B.x, destino.z - B.z) > 12) return;
    destino = null;
    mapaJuego.objetivo(null);
    avisa('Llegó al punto que marcó.');
    pinta();
  }
  const aMedias = m => !actual && G.curso?.id === m.id;
  const sugerida = () => elegida || MISIONES.find(aMedias) || MISIONES.find(m => !G.hechas.includes(m.id));
  function persona() {
    let r = null;
    let m = est.andar === 'pie' ? 4.2 : 5.5;
    for (const q of gente) {
      if (actual?.m === q.m) continue;
      const d = Math.hypot(q.x - B.x, q.z - B.z);
      if (d < m) { m = d; r = q; }
    }
    return r;
  }
  addEventListener('accion', e => {
    if (!est.andar) return;
    if (!e.detail.baja) {
      presiona = false;
      return;
    }
    if (modal === 'dialogo') return sigueDialogo();
    if (modal || mapaJuego.abierto) return;
    if (/^E(Sentarse|Levantarse)/.test(avisoE)) return ciudad.emboladores.accion();
    if (tacto.on && /^F[A-Z]/.test(avisoE)) return Propios.tecla(); // el botón grande también sube y baja
    if (!est.juego) return traba.si ? vuelveAVia() : undefined;
    const p = paso && !paso.cerrado && paso.t !== 'ir' ? pendiente() : null;
    if (p && paso.modo && est.andar !== paso.modo && avisoE.startsWith('Aquí necesita')) return solicita(paso.modo); // se baja o se sube ahí mismo
    if (p && Math.hypot(p.x - B.x, p.z - B.z) < p.r) {
      presiona = true;
      return;
    }
    const q = persona();
    if (q) return habla(q);
    if (frenteCerca && !actual) return trabaja(frenteCerca);
    if (traba.si) return vuelveAVia();
    presiona = !!p; // pulsó un poco antes de llegar: cuenta en cuanto entre al círculo
    if (tacto.on && !(p && Math.hypot(p.x - B.x, p.z - B.z) < p.r + 15)) avisa('Este botón se enciende junto a una persona o a un punto de trabajo.', 3500);
  });
  addEventListener('mando', () => avisoE = '\0'); // cambió entre teclas y botones: se vuelve a rotular
  addEventListener('blur', () => presiona = false);

  // ---- tablero
  const metros = d => d >= 950 ? `${(d / 1000).toLocaleString('es-CO', { maximumFractionDigits: 1 })} km` : `${Math.max(5, Math.round(d / 5) * 5)} m`;
  // Lo que muestra el botón grande del teléfono
  const ROTULOS = [
    [/^EHablar/, 'Hablar', 'habla'], [/^ERecoger/, 'Recoger', 'recoge', 1], [/^EEntregar/, 'Entregar', 'entrega', 1], [/^EMirar/, 'Mirar', 'ojo', 1],
    [/^ECargar/, 'Cargar', 'pala', 1], [/^EDescargar/, 'Descargar', 'recoge', 1], [/^ETrabajar en la obra/, 'Construir', 'martillo', 1], [/^ESembrar/, 'Sembrar', 'siembra', 1],
    [/^FSubirse/, 'Subirse', 'sube'], [/^FBajarse/, 'Bajarse', 'baja'], [/^ESentarse/, 'Sentarse', 'silla'], [/^ELevantarse/, 'Levantarse', 'vuelta'], [/^ETrabajar en este/, 'Trabajar', 'martillo'], [/^EVolver/, 'A la vía', 'vuelta']
  ];
  function rotuloAccion(t) {
    if (!t) return null;
    if (!/^[EF][A-ZÁ]/.test(t)) return paso?.modo ? { texto: paso.modo === 'pie' ? 'Bajarse' : 'Subirse', icono: MODOS[paso.modo].icono, sostenida: 0 } : null;
    const r = ROTULOS.find(q => q[0].test(t));
    return r ? { texto: r[1], icono: r[2], sostenida: r[3] || 0 } : null;
  }
  function pintaAviso(t, avance) {
    const e = $('avisoE');
    if (t !== avisoE) {
      avisoE = t;
      e.hidden = !t;
      const tecla = /^[EF][A-ZÁ]/.test(t);
      if (tecla) $('avisoEP').querySelector('kbd').textContent = t[0];
      e.classList.toggle('con-tecla', tecla && !tacto.on);
      $('avisoET').textContent = tecla ? t.slice(1) : t;
      $('avisoES').textContent = tecla && /Cargar|Descargar|Trabajar en la|Sembrar|Mirar|Recoger|Entregar/.test(t) ? 'Mantenga pulsado' : '';
      Mando.accion(rotuloAccion(t));
      // en el teléfono el botón lo dice casi todo; con palabras, solo lo que pide un cambio
      if (tacto.on && /^Aquí necesita/.test(t)) avisa(`${t}.`, 4000);
      if (tacto.on && /^EVolver a la vía/.test(t)) avisa('Si quedó atascado, toque «A la vía».', 5000);
    }
    if (t) $('avisoEP').style.setProperty('--p', avance.toFixed(3));
    Mando.avance(t ? avance : 0);
  }
  let tMira = 0;
  let paneles = [];              // lo que la etiqueta de distancia no debe pisar
  let zona = { left: 0, top: 0, right: innerWidth, bottom: innerHeight }; // pantalla útil, sin muesca ni barra de gestos
  const mira = { t: 0, dx: 0, dy: 0, w: 60, h: 28, fuera: false, elegido: -1 };
  function midePaneles() {
    zona = $('seguro').getBoundingClientRect();
    paneles = ['cab', 'objetivo', 'miniC', 'avance', ...(tacto.on ? ['aviso', 'vehiculos', 'mandoPalanca', 'mandoFlechas', 'mandoAccion', 'mandoCorre', 'mandoSalta', 'mandoCamara', 'mandoPito', 'mandoMano', 'mandoFreno', 'mandoGas'] : [])]
      .map(k => $(k).getBoundingClientRect()).filter(r => r.width && (tacto.on || r.top < innerHeight / 2));
    const r = $('miraD').getBoundingClientRect();
    if (r.width) Object.assign(mira, { w: r.width, h: r.height });
  }
  // Sitio libre más cercano a (x, y) para la etiqueta, que se apoya por su borde inferior. Prueba al lado, encima y debajo de cada panel
  function sitioMira(x, y, fuera) {
    const aire = 6 * tacto.k;
    const cola = fuera ? 0 : 6 * tacto.k;
    const { w, h } = mira;
    const [x0, x1] = [zona.left + w / 2 + aire, zona.right - w / 2 - aire];
    const [y0, y1] = [zona.top + h + aire, zona.bottom - cola - aire];
    const cabe = (a, b) => a >= x0 && a <= x1 && b >= y0 && b <= y1 && !paneles.some(r => a + w / 2 > r.left - 2 && a - w / 2 < r.right + 2 && b + cola > r.top - 2 && b - h < r.bottom + 2);
    x = clamp(x, x0, Math.max(x0, x1));
    y = clamp(y, y0, Math.max(y0, y1));
    if (cabe(x, y)) { mira.elegido = -1; return [x, y]; }
    const X = [x];
    const Y = [y];
    for (const r of paneles) {
      X.push(r.left - w / 2 - aire, r.right + w / 2 + aire);
      Y.push(r.top - cola - aire, r.bottom + h + aire);
    }
    let mejor = [x, y];
    let menos = 1e9;
    let elegido = -1;
    X.forEach((a, i) => Y.forEach((b, j) => {
      const k = i * 100 + j;
      // de lado cuesta más que en alto, porque la etiqueta deja de señalar el lugar; el sitio de antes lleva ventaja
      const c = Math.abs(a - x) * (fuera ? 1.2 : 1.8) + Math.abs(b - y) - (k === mira.elegido ? 24 * tacto.k : 0);
      if (c < menos && cabe(a, b)) { menos = c; mejor = [a, b]; elegido = k; }
    }));
    mira.elegido = elegido;
    return mejor;
  }
  function pintaMira() {
    const m = $('mira');
    const g = mapaJuego.guia;
    if (g) $('objD').textContent = g.d < 6 ? 'Aquí' : metros(g.d);
    else if (!actual && !destino && gente.some(q => Math.hypot(q.x - B.x, q.z - B.z) < 6)) $('objD').textContent = 'Aquí'; // al lado del personaje ya no hay guía
    if (!g || modal || mapaJuego.abierto) {
      m.hidden = true;
      return;
    }
    const directo = Math.hypot(g.x - B.x, g.z - B.z);
    v3.set(g.x, g.y + 2.6 + Math.min(9, directo * .02), g.z).project(cam);
    const t = performance.now();
    if (t - tMira > 250) {
      tMira = t;
      $('miraD').textContent = metros(g.d); // antes de medir: «1,2 km» es más ancho que «99 m»
      midePaneles();
    }
    const detras = v3.z > 1;
    const lado = v3.x > 0 !== detras ? 1 : -1; // a la espalda, el borde por donde conviene girar
    const libre = (zona.right - zona.left) / 2 - mira.w / 2;
    let px = (v3.x + 1) / 2 * innerWidth;
    const fuera = detras || Math.abs(px - (zona.left + zona.right) / 2) > libre;
    if (fuera) px = lado > 0 ? zona.right : zona.left;
    const py = (1 - clamp(detras ? -1 : v3.y, -.35, fuera ? .4 : .62)) / 2 * innerHeight;
    const [sx, sy] = sitioMira(px, py, fuera);
    // se corre hasta el sitio libre sin brincos; al pasar de un borde al otro, de una vez
    const k = fuera !== mira.fuera || m.hidden ? 1 : 1 - Math.exp(-Math.min(100, t - mira.t) * .012);
    mira.t = t;
    if (fuera !== mira.fuera) tMira = 0; // con la flecha es más ancha: se mide de nuevo en el cuadro que sigue
    mira.fuera = fuera;
    mira.dx += (sx - px - mira.dx) * k;
    mira.dy += (sy - py - mira.dy) * k;
    m.hidden = directo < (fuera ? 5 : 12); // de cerca y a la vista basta el anillo del piso: así no tapa a la persona
    m.classList.toggle('borde', fuera);
    m.classList.toggle('izq', fuera && lado < 0);
    m.classList.toggle('der', fuera && lado > 0);
    m.classList.toggle('corrida', !fuera && Math.abs(mira.dx) > mira.w * .3);
    const medio = mira.w / 2 + 6 * tacto.k;
    m.style.transform = `translate3d(${clamp(px + mira.dx, zona.left + medio, Math.max(zona.left + medio, zona.right - medio)).toFixed(1)}px,${(py + mira.dy).toFixed(1)}px,0)`;
  }
  function pinta() {
    if (!J.armado) return;
    const n = J.hechos.size;
    const pc = n / J.total * 100;
    $('avanceP').textContent = `${pc.toLocaleString('es-CO', { maximumFractionDigits: 1 })} %`;
    $('avanceN').textContent = `${num(n)} de ${num(J.total)} edificaciones`;
    $('avanceB').style.width = `${Math.max(n ? 1 : 0, pc)}%`;
    $('pAvance').textContent = `En el juego, ciudad reconstruida: ${$('avanceP').textContent}, ${$('avanceN').textContent}.`;
    todos('#vehiculos button').forEach(b => {
      b.setAttribute('aria-pressed', b.dataset.modo === est.andar);
      b.classList.toggle('pide', !!paso?.modo && !paso.cerrado && paso.modo !== est.andar && b.dataset.modo === paso.modo);
    });
    const o = $('objetivo');
    let sobre = '';
    let texto = '';
    let detalle = '';
    if (destino) {
      sobre = 'Destino marcado';
      texto = 'Siga la línea hasta el punto';
      if (actual) detalle = `Luego: ${actual.m.titulo}`;
    } else if (est.juego && actual && paso) {
      const m = actual.m;
      sobre = actual.frente ? m.titulo : `${MISIONES.indexOf(m) + 1}. ${m.titulo}`;
      texto = paso.texto;
      const van = actual.pts.filter(p => p.hecho).length;
      const p = actual.pts.find(q => !q.hecho);
      if (actual.pts.length > 1 && !m.silencio) detalle = `${van} de ${actual.pts.length}`;
      else if (p?.nombre) detalle = p.nombre;
    } else if (est.juego) {
      const s = sugerida();
      sobre = !s ? 'Reconstrucción libre' : aMedias(s) ? 'Misión suspendida' : 'Siguiente misión';
      texto = s ? `Hable con ${PERSONAJES[s.persona].nombre}` : 'Elija un frente de obra en el mapa';
      detalle = s ? s.titulo : '';
    }
    o.hidden = !texto;
    $('objS').textContent = sobre;
    $('objT').textContent = texto;
    $('objN').textContent = detalle;
    $('objD').hidden = !texto || (!actual && !destino && !sugerida());
    $('objX').hidden = !actual && !destino;
    $('objX').title = destino ? 'Quitar el destino' : 'Suspender la misión';
    $('objX').setAttribute('aria-label', $('objX').title);
  }

  // ---- diálogo
  let charla = null;
  function habla(q) {
    presiona = false;
    abreModal('dialogo');
    const repetida = G.hechas.includes(q.m.id);
    const sigue = aMedias(q.m);
    charla = { q, sigue, i: 0, lineas: sigue ? ['Esta misión quedó a medias. ¿Seguimos donde iba?'] : repetida ? [q.m.cierra, '¿Quiere volver a hacer este recorrido?'] : q.m.dice };
    $('dNombre').textContent = q.nombre;
    $('dOficio').textContent = `${q.oficio[0].toUpperCase()}${q.oficio.slice(1)}. Personaje ficticio`;
    pintaDialogo();
    if (est.andar === 'pie') encuadraCharla(q);
  }
  // Rumbo de cámara que deja ver a las dos personas: de medio lado y sin pared detrás
  function rumboCharla(q) {
    const g = Math.atan2(q.x - B.x, q.z - B.z) / rad;
    const gira = a => ((a % 360) + 540) % 360 - 180;
    const l = [g + 35, g - 35].sort((a, b) => Math.abs(gira(a - Marcha.cg)) - Math.abs(gira(b - Marcha.cg)));
    const y = B.y + 1.5;
    const libre = a => Marcha.entorno.rayo(B.x, y, B.z, B.x - Math.sin(a * rad) * 3.6, y + .4, B.z - Math.cos(a * rad) * 3.6);
    return { g, cg: libre(l[0]) >= libre(l[1]) - .05 ? l[0] : l[1] };
  }
  // Rumbo al llegar a pie: hacia el objetivo o a lo largo de la calle, con espacio detrás para la cámara
  function rumboLlegada(x, z) {
    const v = mapaJuego.tramoCerca(B.x, B.z);
    const l = [B.g, B.g + 180];
    if (v) l.unshift(Math.atan2(v.tx, v.tz) / rad, Math.atan2(-v.tx, -v.tz) / rad);
    if (Math.hypot(x - B.x, z - B.z) > 2) {
      const a = Math.atan2(x - B.x, z - B.z) / rad;
      const gira = b => Math.abs(((b - a) % 360 + 540) % 360 - 180);
      l.sort((p, q) => gira(p) - gira(q));
      l.unshift(a);
    }
    const y = B.y + 1.5;
    const rayo = (a, d, sube) => Marcha.entorno.rayo(B.x, y, B.z, B.x + Math.sin(a * rad) * d, y + sube, B.z + Math.cos(a * rad) * d);
    const libre = l.map(a => rayo(a, -4.6, .8));
    let i = l.findIndex((a, k) => libre[k] > .95 && rayo(a, 7, 0) > .95); // que tampoco quede de cara a una pared
    if (i < 0) i = libre.findIndex(k => k > .95);
    return l[i >= 0 ? i : libre.indexOf(Math.max(...libre))];
  }
  function encuadraCharla(q) {
    const r = $('dialogo').getBoundingClientRect();
    const centro = (56 + Math.max(150, r.top)) / 2; // mitad de lo que el panel deja a la vista
    const baja = Math.max(0, Math.atan(Math.tan(cam.fov / 2 * rad) * (1 - 2 * centro / innerHeight)));
    charla.encuadre = { ...rumboCharla(q), t: 0 };
    Marcha.foco = { x: q.x, z: q.z, baja };
    Marcha.enfoca = true;
  }
  function acomodaCharla(dt) {
    const e = charla.encuadre;
    e.t += dt;
    if (e.t > 1.4) return; // después, quien juega puede mirar alrededor
    const k = 1 - Math.exp(-dt * 5);
    B.g += (((e.g - B.g) % 360 + 540) % 360 - 180) * k;
    Marcha.cg += (((e.cg - Marcha.cg) % 360 + 540) % 360 - 180) * k;
  }
  function pintaDialogo() {
    const fin = charla.i === charla.lineas.length - 1;
    $('dTexto').textContent = charla.lineas[charla.i];
    $('dSigue').hidden = fin;
    $('dNo').hidden = $('dSi').hidden = !fin;
    $('dMision').textContent = fin ? `${charla.q.m.titulo}. ${charla.q.m.resumen}` : '';
    $('dSi').textContent = charla.sigue ? 'Retomar' : actual ? 'Cambiar a esta misión' : 'Aceptar';
    (fin ? $('dSi') : $('dSigue')).focus({ preventScroll: true });
  }
  function sigueDialogo() {
    if (!charla) return;
    if (charla.i < charla.lineas.length - 1) {
      charla.i++;
      return pintaDialogo();
    }
    acepta();
  }
  function acepta() {
    const { sigue, q: { m } } = charla;
    cierraModal();
    if (sigue) return retoma();
    if (m.modo && m.modo !== est.andar) cambia(m.modo);
    empiezaMision(m, null);
  }

  // ---- tarjeta, pausa y capas modales
  function abreModal(n) {
    if (modal && modal !== n) $(modal).hidden = true;
    modal = n;
    presiona = false;
    $(n).hidden = false;
    $('aviso').hidden = true;
    document.body.classList.add('en-modal');
  }
  function cierraModal() {
    if (!modal) return;
    $(modal).hidden = true;
    if (modal === 'pausa') guardaAmbiente();
    modal = null;
    charla = null;
    Marcha.enfoca = false;
    document.body.classList.remove('en-modal');
    document.activeElement?.blur?.();
  }
  function tarjeta(html, botones) {
    cierraFicha();
    mapaJuego.cierra();
    $('tarjetaC').innerHTML = html;
    $('tarjetaC').scrollTop = 0;
    const pie = $('tarjetaB');
    pie.innerHTML = '';
    for (const [t, f, fuerte] of botones) {
      const b = document.createElement('button');
      b.className = fuerte ? 'btn fuerte' : 'btn';
      b.textContent = t;
      b.onclick = () => {
        cierraModal();
        f?.();
      };
      pie.append(b);
    }
    abreModal('tarjeta');
    pie.lastChild.focus({ preventScroll: true });
  }
  function abrePausa() {
    if (modal === 'pausa') return cierraModal();
    if (modal) return;
    mapaJuego.cierra();
    cierraFicha();
    $('pausaT').textContent = est.juego ? 'Pausa' : 'Opciones';
    $('pReinicia').hidden = $('pReiniciaC').hidden = true;
    $('pReinicia').hidden = !est.juego;
    $('pSalir').textContent = est.juego ? 'Salir del juego' : 'Terminar el recorrido';
    $('pausaA').append($('ambienteC'));
    $('pControlesS').textContent = `Controles: ${MODOS[est.andar].nombre.toLowerCase()}`;
    $('pControlesT').open = !tacto.on; // en el teléfono los botones ya llevan su nombre
    pintaControles();
    abreModal('pausa');
    $('pSigue').focus({ preventScroll: true });
  }
  function pintaControles() {
    if (est.andar) $('pControles').innerHTML = control.lista(est.andar).map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
  }
  addEventListener('mando', pintaControles);
  const guardaAmbiente = () => $('pAmbiente').append($('ambienteC'));
  function cierraTodo() { // lo usa la tecla Escape: devuelve verdadero si cerró algo
    if (mapaJuego.abierto) return mapaJuego.cierra(), true;
    if (modal) return cierraModal(), true;
    if (est.andar && !$('ficha').hidden) return cierraFicha(), true;
    if (est.andar) return abrePausa(), true;
    return false;
  }

  // ---- mapa grande: lista, ficha del punto y viaje
  function marcas(grande) {
    const l = [];
    if (grande) {
      if (est.juego) MISIONES.forEach((m, i) => {
        const q = gente[i];
        if (q) l.push({ x: q.x, z: q.z, texto: String(i + 1), mision: m, hecho: G.hechas.includes(m.id) });
      });
      return l;
    }
    if (est.juego) for (const q of gente) l.push({ x: q.x, z: q.z, hecho: G.hechas.includes(q.m.id) });
    if (actual) for (const p of actual.pts) if (!p.hecho && p !== actual.foco) l.push({ x: p.x, z: p.z });
    const g = mapaJuego.guia;
    if (g) l.push({ x: g.x, z: g.z, fijo: true });
    return l;
  }
  function pintaLista() {
    const L = $('mapaLista');
    L.hidden = !est.juego;
    if (!est.juego) return;
    const listos = J.frentes.filter(f => hechosDe(f.ids) === f.ids.length).length;
    L.innerHTML = `<ul class="claves-mapa" aria-label="Convenciones">${$('mapaC').innerHTML}</ul>` + CAPITULOS.map((c, k) => `<h4>${c}</h4><ul>${MISIONES.map((m, i) => [m, i]).filter(([m]) => m.cap === k).map(([m, i]) => {
      const hecha = G.hechas.includes(m.id);
      const activa = actual?.m === m;
      return `<li><button data-m="${m.id}"${activa ? ' aria-current="true"' : ''}><i class="${hecha ? 'si' : ''}">${hecha ? ico('hecho') : i + 1}</i><span>${esc(m.titulo)}<small>${activa ? 'En curso' : aMedias(m) ? 'Suspendida' : hecha ? 'Terminada' : esc(m.resumen)}</small></span></button></li>`;
    }).join('')}</ul>`).join('') + `<h4>Frentes de obra</h4><p class="fino">${num(listos)} de ${num(J.frentes.length)} entregados. Toque un cuadro del mapa para trabajar en ese frente.</p>`;
  }
  function fichaMapa(s) {
    const F = $('mapaF');
    F.hidden = !s;
    if (!s) return;
    let html = '';
    const botones = [];
    if (s.mision) {
      const m = s.mision;
      const q = PERSONAJES[m.persona];
      html = `<p class="sobre">Misión ${MISIONES.indexOf(m) + 1}</p><h3>${esc(m.titulo)}</h3><p>${esc(m.resumen)}</p><p class="fino">La encarga ${esc(q.nombre)}, ${esc(q.oficio)}.</p>`;
      if (actual?.m === m && pendiente()) botones.push(['Ir al objetivo', viajaObjetivo, true]);
      else if (aMedias(m)) botones.push(['Ir allí', () => vaMision(m)], ['Retomar', () => { mapaJuego.cierra(); retoma(); }, true]);
      else botones.push(['Marcar ruta', () => ponDestino(s.x, s.z)], ['Ir allí', () => vaMision(m), true]);
    } else if (s.frente) {
      const f = s.frente;
      const n = hechosDe(f.ids);
      const listo = n === f.ids.length;
      const c = [0, 0, 0, 0];
      for (const b of f.ids) c[ciudad.dm[b] & 15]++;
      html = `<p class="sobre">Frente de obra</p><h3>${esc(f.barrio || 'Sin nombre de barrio')}</h3><p>${f.ids.length} ${f.ids.length === 1 ? 'edificación' : 'edificaciones'} con daño según las fuentes: ${cuentaReal(c)}.</p><p class="fino">${listo ? `En el juego: reconstruido por usted. ${RECONSTRUCCION}.` : n ? `En el juego: ${n} ya están en pie.` : 'En el juego: sin intervenir.'}</p>`;
      botones.push(['Solo ir', () => viaja(f.x, f.z)]);
      if (est.juego && !listo) botones.push([suspendido(f) ? 'Retomar' : 'Trabajar aquí', () => { viaja(f.x, f.z, () => trabaja(f)); }, true]);
    } else {
      const b = barrioDe(s.x, s.z);
      html = `<h3>${esc(b || 'Punto en el mapa')}</h3>`;
      botones.push(['Marcar ruta', () => ponDestino(s.x, s.z)], ['Ir aquí', () => viaja(s.x, s.z), true]);
    }
    $('mapaFC').innerHTML = html;
    const pie = $('mapaFB');
    pie.innerHTML = '';
    for (const [t, f, fuerte] of botones) {
      const b = document.createElement('button');
      b.className = fuerte ? 'btn fuerte' : 'btn';
      b.textContent = t;
      b.onclick = f;
      pie.append(b);
    }
  }
  function barrioDe(x, z) {
    let r = '';
    let m = 420;
    for (const [n, k, bx, bz] of ciudad.m.places) if (k === 'barrio') {
      const d = Math.hypot(bx - x, bz - z);
      if (d < m) { m = d; r = n; }
    }
    return r;
  }
  function ponDestino(x, z) { // un desvío no cancela la misión: al llegar se retoma
    mapaJuego.cierra();
    const p = calzada(x, z);
    elegida = null;
    destino = { x: p.x, z: p.z, r: 4 };
    pinta();
  }
  function viaja(x, z, alLlegar, g) {
    mapaJuego.cierra();
    if (alLlegar && est.andar && Math.hypot(x - B.x, z - B.z) < 60) return alLlegar();
    elegida = null;
    velo(() => {
      const p = est.andar === 'pie' ? acera(x, z) : calzada(x, z);
      andar(est.andar || 'pie', { x: p.x, z: p.z, g: g ?? p.g });
      if (g === undefined && est.andar === 'pie') B.g = Marcha.cg = rumboLlegada(x, z);
      destino = null;
      mapaJuego.objetivo(null);
      alLlegar?.();
      guarda();
      pinta();
    });
  }
  // Acerca al paso en curso y deja un último tramo por recorrer, sobre la misma ruta
  function viajaObjetivo() {
    mapaJuego.cierra(); // aunque no haya a dónde ir: con el mapa abierto no se puede manejar
    const p = pendiente();
    if (!p) return;
    const pie = est.andar === 'pie';
    destino = null;
    const P = mapaJuego.ruta(B.x, B.z, p.x, p.z, pie, B.y);
    const resto = pie ? 25 : 70;
    const largo = P?.length ? P[P.length - 1][3] : 0;
    if (largo < resto + 60) return viaja(p.x, p.z);
    const i = P.findIndex(q => largo - q[3] < resto);
    const [a, b] = [P[i], P[i + 1]];
    viaja(a[0], a[2], null, Math.atan2(b[0] - a[0], b[2] - a[2]) / rad);
  }
  function vaMision(m) {
    const q = gente[MISIONES.indexOf(m)];
    const l = m.en[2] === 'libre' ? { x: q.x + 2.2, z: q.z + 1.6 } : null;
    mapaJuego.cierra();
    velo(() => { // la misión en curso sigue hasta que se acepte otra
      if (est.andar !== 'pie') andar('pie');
      let p = l;
      if (!p) for (const [a, b] of [[2.4, 0], [-2.4, 0], [0, 2.4], [0, -2.4], [1.8, 1.8], [-1.8, -1.8]]) if (despejado(q.x + a, q.z + b, .4)) { p = { x: q.x + a, z: q.z + b }; break; }
      p = p || q;
      andar('pie', { x: p.x, z: p.z, g: Math.atan2(q.x - p.x, q.z - p.z) / rad });
      Marcha.cg = rumboCharla(q).cg; // de medio lado, para no tapar a quien espera
      destino = null;
      elegida = m;
      guarda();
      pinta();
    });
  }
  function velo(f) {
    const v = $('velo');
    if (reducido) return f();
    v.classList.add('on');
    setTimeout(() => {
      try { f(); } finally { setTimeout(() => v.classList.remove('on'), 220); }
    }, 260);
  }

  // ---- entrar y salir
  function empieza() {
    J.entrada = 'juego';
    cierraInicio();
    cierraRecorrido();
    cierraPop();
    cierraFicha();
    if (est.vuelo) volar(false);
    if (est.juego) return;
    est.juego = true;
    modo('despues');
    const p = G.pos || { x: 1697, z: 92, g: 234 }; // deja a Amparo, la primera persona con quien se habla, a la vista y libre de paneles
    andar(est.andar || 'pie', p);
    if (J.hechos.size) ciudad.reconstruye([...J.hechos], 1, false);
    for (const b of G.despejados) if (!J.hechos.has(b)) ciudad.despejaEscombros(b, 1);
    for (const g of G.arboles) siembraGrupo(g, false);
    dispatchEvent(new CustomEvent('juego', { detail: { on: true } }));
    clases();
    pinta();
    if (!G.visto) {
      G.visto = true;
      tarjeta(`<h3>Pereira necesita manos</h3>
        <p>Esta es la ciudad según los datos reunidos al 27 de diciembre de 2026. Los daños y las cifras vienen de fuentes públicas.</p>
        <p>Los personajes son ficticios y todo lo que usted reconstruya es imaginado. Aquí no hay puntajes ni afán: solo una ciudad que vuelve a levantarse.</p>
        <p class="fino"><span class="conDedos">Mueva el pulgar en un lado de la pantalla para caminar. En el otro, el botón grande sirve para hablar y trabajar.</span><span class="conTeclas">W A S D para moverse, E para hablar y trabajar, F para subirse a su vehículo o bajarse, G para el mapa.</span> En la pausa están todos los controles.</p>`, [['Empezar', null, true]]);
    }
    if (G.curso && !G.curso.pausa) retoma(); // recargó o fue a ver el antes y el después
    guarda();
  }
  // Devuelve el aviso de la misión guardada, si había una en curso
  function sale() {
    if (!est.juego) return '';
    let nota = '';
    guarda();
    if (actual) {
      nota = `«${actual.m.titulo}» quedó guardada y sigue cuando vuelva a «Reconstruir».`;
      deja(true);
    }
    destino = elegida = ayuda = null;
    est.juego = false;
    controlJuego.solidos = [];
    limpiaPaso();
    if (figura) figura.visible = casco.visible = false;
    dispatchEvent(new CustomEvent('juego', { detail: { on: false } }));
    sombraP = null;
    clases();
    pinta();
    return nota;
  }
  // Las tres entradas: 'juego', 'libre' y 'vista'
  function entra(cual, conModo) {
    if (modal) cierraModal();
    mapaJuego.cierra();
    if (cual === 'juego') return empieza();
    const nota = sale();
    cierraInicio();
    J.entrada = cual;
    if (cual === 'libre') {
      cierraRecorrido();
      cierraPop();
      cierraFicha();
      if (est.modo === 'comparar') modo('despues');
      const donde = est.andar ? undefined : { x: 1697, z: 92, g: 200 };
      const m = conModo || est.andar || 'pie';
      andar(m, donde && m !== 'pie' ? calzada(1706, 118) : donde);
    } else {
      if (est.andar) andar(null);
      modo('comparar');
      corte(.5);
      ir(INI, 1600);
    }
    clases();
    pinta();
    if (nota) avisa(nota, 6000);
  }
  function clases() {
    const b = document.body.classList;
    b.toggle('calle', !!est.andar);
    b.toggle('juego', !!est.juego);
    todos('#entradas button, #pEntradas [data-e]').forEach(q => q.setAttribute('aria-pressed', q.dataset.e === J.entrada));
    $('bPausa').dataset.r = est.juego ? 'Pausa' : 'Opciones';
    $('bCuadro').querySelector('span').innerHTML = est.juego ? 'Así está Pereira' : 'Cuadro<i> comparativo</i>';
    acomoda();
  }
  addEventListener('andar', e => {
    if (!e.detail.modo) {
      $('aviso').hidden = true; // lo que se decía en la calle ya no aplica
      const nota = sale();
      if (nota) avisa(nota, 6000);
      destino = null;
      mapaJuego.objetivo(null);
      $('mira').hidden = true;
      pintaAviso('', 0);
      if (modal) cierraModal();
      mapaJuego.cierra();
      if (J.entrada !== 'vista') J.entrada = 'vista';
    } else if (J.entrada === 'vista') J.entrada = 'libre';
    if (est.juego && e.detail.modo) $('aviso').hidden = true; // un aviso del modo anterior ya no sirve
    ayuda = est.juego && e.detail.modo && !G.modos.includes(e.detail.modo) ? e.detail.modo : null;
    clases();
    pinta();
  });
  function cambia(m) {
    if (!est.andar || m === est.andar) return;
    if (Math.abs(B.v) > 4) return avisa('Frene antes de cambiar de vehículo.');
    // un vehículo no arranca en mitad de la plaza: sale de la vía más cercana
    const v = ciudad.viaMasCercana(B.x, B.z);
    if (m !== 'pie' && est.andar === 'pie' && (!v || v.d > v.w / 2)) andar(m, calzada(B.x, B.z));
    else andar(m);
    if (m === 'volqueta') B.carga = J.lleva();
    pinta();
  }
  J.lleva = () => paso?.t === 'descarga' ? 1 : 0; // cuánto carga la volqueta al subirse
  const solicita = m => Propios.pide(m) || cambia(m); // lo que pide la persona se hace caminando; lo que pide el código, de una vez

  // ---- portada
  function abreInicio() {
    $('inicio').hidden = false;
    document.body.classList.add('en-inicio');
    const n = G.hechas.length;
    const sigue = n || J.hechos.size;
    $('iJuegoT').textContent = sigue ? 'Seguir reconstruyendo' : 'Reconstruir la ciudad';
    $('iJuegoD').textContent = sigue ? `${n} de ${MISIONES.length} misiones terminadas` : 'Doce misiones y cientos de frentes de obra';
    const espera = () => { // cuando la vista ya está lista, un giro muy lento de fondo
      if ($('inicio').hidden) return;
      if (!window.pereira?.listo) return setTimeout(espera, 200);
      modo('despues');
      if (!reducido) deriva = .7;
      $('iJuego').focus({ preventScroll: true });
    };
    espera();
  }
  function cierraInicio() {
    if ($('inicio').hidden) return;
    deriva = 0;
    $('inicio').hidden = true;
    document.body.classList.remove('en-inicio');
  }

  function reinicia() {
    if (actual) deja(true);
    ciudad.reiniciaObra();
    G = { ...vacio(), visto: true, modos: G.modos };
    elegida = null;
    J.hechos = new Set();
    J.version++;
    plantados.clear();
    guarda();
    cierraModal();
    andar('pie', { x: 1697, z: 92, g: 234 });
    guarda();
    pinta();
    avisa('La reconstrucción vuelve a empezar.');
  }
  const suena = k => { try { if (typeof sonido !== 'undefined') sonido.toca?.(k); } catch (e) { /* sin audio */ } };
  function pintaSonido() {
    const on = typeof sonido !== 'undefined' && sonido.on;
    $('bSonido').innerHTML = ico(on ? 'sonido' : 'mudo');
    $('pSonido').textContent = on ? 'Sonido: activado' : 'Sonido: apagado';
    $('bSonido').setAttribute('aria-pressed', !!on);
    $('bSonido').setAttribute('aria-label', on ? 'Silenciar' : 'Activar el sonido');
  }
  // Nota que interfaz.js agrega a la ficha de un edificio
  function notaDe(b) {
    if (!est.juego) return '';
    if (J.hechos.has(b)) return `<p class="juego">En el juego: reconstruido por usted. ${RECONSTRUCCION}.</p>`;
    if (G.despejados.includes(b)) return '<p class="juego">En el juego: lote despejado por usted.</p>';
    return '';
  }

  // ---- arranque
  J.arma = () => {
    if (J.armado) return;
    J.armado = true;
    J.total = ciudad.avanceObra().total;
    J.frentes = ciudad.frentes();
    for (const f of J.frentes) if (f.barrio === 'Pereira') f.barrio = 'Centro';
    lee();
    armaGente();
    armaBosque();
    mapaJuego.eventosMapa();
    $('vehiculos').innerHTML = Object.entries(MODOS).map(([k, m]) => `<button data-modo="${k}" title="${m.nombre} (${m.n})" aria-label="${m.nombre}">${ico(m.icono)}<span>${m.nombre}</span><kbd>${m.n}</kbd></button>`).join('');
    $('vehiculos').onclick = e => {
      const b = e.target.closest('button');
      if (b) solicita(b.dataset.modo);
      $('vehiculos').classList.toggle('abierto');
      b?.blur();
    };
    addEventListener('pointerdown', e => { if (!e.target.closest?.('#vehiculos')) $('vehiculos').classList.remove('abierto'); }, true);
    $('iJuego').onclick = () => entra('juego');
    todos('#iModos button').forEach(b => b.onclick = () => entra('libre', b.dataset.modo));
    $('iVista').onclick = () => entra('vista');
    $('iMetodo').onclick = () => cuadro(true, 's-metodo');
    todos('#entradas button, #pEntradas [data-e]').forEach(b => b.onclick = () => {
      if (b.dataset.e !== J.entrada || !$('inicio').hidden) entra(b.dataset.e);
      b.blur();
    });
    $('dSigue').onclick = sigueDialogo;
    $('dSi').onclick = acepta;
    $('dNo').onclick = () => {
      elegida = null;
      cierraModal();
      pinta();
    };
    $('objX').onclick = () => {
      if (destino) destino = null;
      else if (actual) deja();
      mapaJuego.objetivo(null);
      pinta();
    };
    $('bMapa').onclick = $('mini').onclick = () => mapaJuego.abre();
    $('bPausa').onclick = abrePausa;
    $('pSonido').onclick = $('bSonido').onclick = () => {
      if (typeof sonido !== 'undefined') sonido.alterna?.();
      pintaSonido();
    };
    $('pSigue').onclick = $('pausaX').onclick = cierraModal;
    $('pMapa').onclick = () => {
      cierraModal();
      mapaJuego.abre();
    };
    $('pCuadro').onclick = () => {
      cierraModal();
      cuadro(true);
    };
    $('pReinicia').onclick = () => {
      $('pReinicia').hidden = true;
      $('pReiniciaC').hidden = false;
      $('pReiniciaNo').focus();
      $('pReiniciaC').scrollIntoView({ block: 'nearest' });
    };
    $('pReiniciaNo').onclick = () => {
      $('pReinicia').hidden = false;
      $('pReiniciaC').hidden = true;
    };
    $('pReiniciaSi').onclick = reinicia;
    $('pSalir').onclick = () => {
      cierraModal();
      entra('vista');
    };
    $('mapaLista').onclick = e => {
      const b = e.target.closest('[data-m]');
      if (!b) return;
      const i = MISIONES.findIndex(m => m.id === b.dataset.m);
      const q = gente[i];
      const s = { mision: MISIONES[i], x: q.x, z: q.z };
      mapaJuego.elige(s);
      mapaJuego.centra(q.x, q.z, .6);
      fichaMapa(s);
    };
    addEventListener('keydown', e => {
      if (!est.andar || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !$('cuadro').hidden) return;
      if (e.target.matches?.('input,select,textarea') && e.target.type !== 'checkbox') return;
      const k = e.key.toLowerCase();
      if (k === 'g' && !modal) return mapaJuego.abierto ? mapaJuego.cierra() : mapaJuego.abre();
      if (modal || mapaJuego.abierto) return;
      const n = /^(?:Digit|Numpad)([1-5])$/.exec(e.code)?.[1] || k; // con Mayús pulsada llega el símbolo, no el número
      const m = Object.keys(MODOS).find(q => String(MODOS[q].n) === n);
      if (m) solicita(m);
    });
    // en la calle, un clic sin arrastrar abre la ficha del edificio
    let clic = null;
    $('lienzo').addEventListener('pointerdown', e => clic = [e.clientX, e.clientY, performance.now()]);
    $('lienzo').addEventListener('pointerup', e => {
      if (!est.andar || modal || mapaJuego.abierto || !clic || e.button) return;
      const dedo = e.pointerType !== 'mouse';
      if (Math.hypot(e.clientX - clic[0], e.clientY - clic[1]) > (dedo ? 9 : 5) || performance.now() - clic[2] > (dedo ? 260 : 400)) return;
      const q = Marcha.tactil;
      if (dedo && (Math.abs(B.v) > 2.5 || q.x || q.y || q.gas || pt.size)) return; // en marcha, un roce no abre fichas
      if (!control.clic(e)) J.abreEn(e.clientX, e.clientY);
    });
    J.abreEn = (x, y) => { // ficha del edificio que se ve en ese punto de la pantalla
      const p = pica(x, y);
      if (p && p.b >= 0 && Math.hypot(p.x - B.x, p.z - B.z) < 160) {
        fichaEd(p.b);
        fichaEn = { x: B.x, z: B.z };
      } else cierraFicha();
    };
    addEventListener('sonido', pintaSonido);
    for (const n of ['beforeunload', 'pagehide', 'webglcontextlost']) addEventListener(n, () => est.juego && guarda(), true);
    document.addEventListener('visibilitychange', () => document.hidden && est.juego && guarda()); // el teléfono puede cerrar la página sin avisar
    pintaSonido();
    pinta();
    clases();
    abreInicio();
  };
  J.actualiza = actualiza;
  return J;
})();
// Enlaces que usa app.js
const armaJuego = () => juego.arma();
const actualizaJuego = dt => juego.actualiza(dt);
