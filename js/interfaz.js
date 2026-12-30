// Interfaz: etiquetas del mapa, fichas, capas, ambiente, buscador, recorrido y cuadro comparativo.
'use strict';
const ico = n => `<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const todos = (s, o = document) => [...o.querySelectorAll(s)];
const nor = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const angosta = () => innerWidth / tacto.k <= 640;
const enlace = k => `<a href="${esc(FUENTES[k][1])}" target="_blank" rel="noopener">${esc(FUENTES[k][0])}</a>`;
const enlaces = l => [...new Set(l)].map(enlace).join('');

// ---- lugares: los del cuadro comparativo más los que aporte hitos.js
let LUG = [];
function vistaDe(v) {
  if (Array.isArray(v)) return v.length >= 5 ? { x: v[0], z: v[1], d: v[2], g: v[3], i: v[4] } : { d: v[0], g: v[1], i: v[2] };
  return v || { d: 320, i: 28 };
}
function armaLugares() {
  LUG = COMPARATIVO.lugares.map((l, i) => ({ ...l, orden: i }));
  for (const f of ciudad.fichasHitos || []) {
    if (!f || !Number.isFinite(f.x) || !Number.isFinite(f.z)) continue;
    const n = nor(f.nombre || '');
    const comparte = l => l.p && Math.hypot(l.p[0] - f.x, l.p[1] - f.z) < 60 && n.split(' ').some(w => w.length > 7 && nor(l.nombre).includes(w));
    const igual = LUG.find(l => nor(l.nombre) === n || nor(l.corto || '') === n) || LUG.find(comparte);
    const v = vistaDe(f.vista);
    const vista = { ...v, d: Math.max(60, v.d * 1.4), i: Math.max(v.i, 11) }; // un poco más de contexto alrededor
    if (igual) {
      igual.modelo = f;
      if (!/^(Plaza|Edificio Invico|Viaducto)/.test(igual.nombre)) igual.v = vista; // esas tres se ven mejor desde más lejos
      if (igual.nombre !== 'Megacable') igual.p = [f.x, f.z];
      continue;
    }
    LUG.push({ nombre: f.nombre, corto: f.corto || f.nombre, p: [f.x, f.z], v: vista, modelo: f, orden: 100 + LUG.length });
  }
}
const lugar = nombre => LUG.find(l => l.nombre === nombre);
function vuelaA(l) {
  const v = { x: l.p[0], z: l.p[1], ...l.v };
  if (!angosta() && !$('gira').hidden) { // centra el lugar en el espacio que deja libre la tarjeta
    const f = ($('gira').getBoundingClientRect().right + innerWidth - 64) / 2 / innerWidth;
    const lateral = (f - .5) * 2 * Math.tan(cam.fov / 2 * rad) * innerWidth / innerHeight * v.d;
    const g = (v.g ?? V.g) * rad;
    v.x -= Math.cos(g) * lateral;
    v.z += Math.sin(g) * lateral;
    corte(f);
  }
  if (angosta()) { // la ficha tapa la mitad inferior: sube el lugar en la pantalla
    v.i = Math.max(v.i || 28, 28); // desde más arriba, para que no se atraviesen los edificios vecinos
    const s = v.d * .3 / Math.max(.45, Math.sin((v.i || 28) * rad)) * .75;
    const g = (v.g ?? V.g) * rad;
    v.x += Math.sin(g) * s;
    v.z += Math.cos(g) * s;
    v.d *= 1.25;
  }
  ir(v);
}

// ---- contorno del edificio elegido
let marcaObj = null;
function borraMarca() {
  if (!marcaObj) return;
  for (const o of marcaObj) {
    o.parent?.remove(o);
    o.geometry.dispose();
  }
  marcaObj = null;
}
const matMarca = () => matMarca.m || (matMarca.m = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  uniforms: { uRes: { value: new THREE.Vector2(1, 1) }, uNoche: ciudad.U.uNoche },
  vertexShader: `attribute vec3 otro; attribute vec2 lado; uniform vec2 uRes;
    void main() {
      vec4 a = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      vec4 b = projectionMatrix * modelViewMatrix * vec4(otro, 1.);
      vec2 d = (b.xy / max(b.w, .1) - a.xy / max(a.w, .1)) * uRes * lado.y;
      d = length(d) > 1e-4 ? normalize(d) : vec2(1., 0.);
      a.xy += (vec2(-d.y, d.x) * lado.x - d * lado.y * -.5) * 2.4 / uRes * a.w * 2.;
      a.z -= .0004 * a.w;
      gl_Position = a;
    }`,
  fragmentShader: 'uniform float uNoche; void main() { gl_FragColor = vec4(vec3(.12, .95, 1.5) * mix(1.5, .75, uNoche), 1.); }'
}));
const matRelleno = () => matRelleno.m || (matRelleno.m = new THREE.MeshBasicMaterial({
  color: new THREE.Color(.1, .8, 1.3), transparent: true, opacity: .26, depthWrite: false, side: THREE.DoubleSide
}));
function marca(b) {
  borraMarca();
  const n = ciudad.nv[b];
  const k = ciudad.ini[b];
  const P = [];
  for (let i = 0; i < n; i++) P.push([ciudad.co[(k + i) * 2] / 5, ciudad.co[(k + i) * 2 + 1] / 5]);
  const piso = P.map(p => H(p[0], p[1]) + .4);
  const crea = (techo, padre) => {
    const pos = [];
    const otro = [];
    const lado = [];
    const idx = [];
    const seg = (a, c) => {
      const q = pos.length / 3;
      for (const [p, o, s, f] of [[a, c, -1, 1], [a, c, 1, 1], [c, a, -1, -1], [c, a, 1, -1]]) {
        pos.push(...p);
        otro.push(...o);
        lado.push(s, f);
      }
      idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
    };
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const [a, c] = [P[i], P[j]];
      const ya = techo ?? piso[i] + .8;
      const yc = techo ?? piso[j] + .8;
      seg([a[0], ya, a[1]], [c[0], yc, c[1]]);
      if (techo !== null) {
        seg([a[0], piso[i], a[1]], [c[0], piso[j], c[1]]);
        const prev = P[(i + n - 1) % n];
        const quiebre = Math.abs(giroCorto(Math.atan2(c[1] - a[1], c[0] - a[0]) - Math.atan2(a[1] - prev[1], a[0] - prev[0])));
        if (quiebre > .5) seg([a[0], piso[i], a[1]], [a[0], ya, a[1]]);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('otro', new THREE.Float32BufferAttribute(otro, 3));
    g.setAttribute('lado', new THREE.Float32BufferAttribute(lado, 2));
    g.setIndex(idx);
    const linea = new THREE.Mesh(g, matMarca());
    const r = new THREE.BufferGeometry();
    r.setAttribute('position', new THREE.Float32BufferAttribute(P.flatMap((p, i) => [p[0], (techo ?? piso[i] + .5) + .25, p[1]]), 3));
    r.setIndex(THREE.ShapeUtils.triangulateShape(P.map(p => new THREE.Vector2(...p)), []).flat());
    const relleno = new THREE.Mesh(r, matRelleno());
    for (const o of [linea, relleno]) {
      o.frustumCulled = false;
      o.renderOrder = 5;
      padre.add(o);
      marcaObj.push(o);
    }
  };
  marcaObj = [];
  const alto = ciudad.alt[b] + .15;
  if ((ciudad.dm[b] & 15) === 3) {
    const ahora = techoAhora(b, true);
    crea(alto, ciudad.antes);
    crea(ahora > ciudad.suelo(...ciudad.centro(b)) + 2 ? ahora + .15 : null, ciudad.despues);
  } else crea(alto, ciudad.raiz);
}

// ---- fichas
const ESTADO = ['Sin daño marcado en las fuentes', 'Posiblemente dañado', 'Dañado', 'Colapsado o demolido'];
let modAltura = null;
function abreFicha(html) {
  $('fichaC').innerHTML = html;
  $('fichaC').scrollTop = 0;
  $('ficha').hidden = false;
  document.body.classList.add('con-ficha');
  $('aviso').hidden = true;
  if (innerWidth / tacto.k <= 700) { // en el celular la ficha y el recorrido ocupan el mismo sitio
    cierraPop();
    cierraRecorrido();
  }
}
function cierraFicha() {
  $('ficha').hidden = true;
  document.body.classList.remove('con-ficha');
  borraMarca();
}
function pisosDe(b, prensa) {
  const n = ciudad.lv[b] & 127;
  const cuantos = `${n} ${n === 1 ? 'piso' : 'pisos'}`;
  if (prensa) return [cuantos, 'Según la prensa.'];
  if (ciudad.lv[b] & 128) return [cuantos, 'Según el registro de OpenStreetMap.'];
  const aprox = `${n === 1 ? 'Cerca de' : 'Unos'} ${cuantos}`;
  if (modAltura?.[b] & 1) return [aprox, 'Cálculo a partir de la altura satelital de Google Open Buildings 2.5D (2023).'];
  return [aprox, 'Estimación según las construcciones vecinas.'];
}
function danoDe(b) {
  const d = ciudad.dm[b] & 15;
  const s = ciudad.dm[b] >> 4;
  const f = [];
  if (s & 1) f.push('voluntarios de OpenStreetMap');
  if (s & 2) f.push('<a href="https://mapping.emergency.copernicus.eu/activations/EMSR916/" target="_blank" rel="noopener">Copernicus EMS</a>, desde satélite, el 11 de agosto');
  if (s & 4) f.push(enlace('infobae4'));
  return { d, f };
}
const notaJuego = b => typeof juego !== 'undefined' && b >= 0 ? juego.notaDe(b) : '';
function fichaEd(b) {
  const [n, dir, id, rel] = ciudad.m.info[b] || [];
  const l = LUG.find(q => q.p && Math.hypot(q.p[0] - ciudad.centro(b)[0], q.p[1] - ciudad.centro(b)[1]) < 90 && ciudad.edificioEn(...q.p) === b);
  marca(b);
  if (l) return fichaLugar(l, b);
  const { d, f } = danoDe(b);
  const [pisos, origen] = pisosDe(b);
  abreFicha(`<h3>${esc(n || dir || 'Edificio sin nombre registrado')}</h3>${n && dir ? `<p class="dir">${esc(dir)}</p>` : ''}
    <p class="est d${d}">${ESTADO[d]}</p>${notaJuego(b)}
    <p class="fino">${d ? `Lo marcaron ${f.join(' y ')}. No es un dictamen oficial.` : 'Que no esté marcado no garantiza que sea seguro. No es un dictamen oficial.'}</p>
    <dl><dt>Altura</dt><dd>${pisos}<small>${origen}</small></dd></dl>
    ${modAltura?.[b] & 2 ? '<p class="fino">Contorno detectado por Google Open Buildings en imágenes satelitales. No figura en OpenStreetMap y puede ser impreciso.</p>' : ''}
    ${id ? `<p class="pie"><a href="https://www.openstreetmap.org/${rel ? 'relation' : 'way'}/${+id}" target="_blank" rel="noopener">Ver en OpenStreetMap</a></p>` : ''}`);
}
function cuerpoLugar(l) {
  if (!l.antes) {
    const m = l.modelo || {};
    const f = m.fuente?.url ? `<p class="fuentes"><a href="${esc(m.fuente.url)}" target="_blank" rel="noopener">${esc(m.fuente.nombre || 'Fuente')}</a></p>` : '';
    return `<p>${esc(m.texto || '')}</p>${m.estado ? `<p><b>Después</b>${esc(m.estado)}</p>` : ''}${f}`;
  }
  return `<p><b>Antes</b>${esc(l.antes)}</p><p><b>Después</b>${esc(l.despues)}</p><p class="fuentes"><span>Corte: ${esc(l.corte)}.</span> ${enlaces(l.f)}</p>`;
}
function fuentesModelo(m) { // de dónde salen los datos técnicos del modelo
  const f = (m.fuenteTexto || []).map(q => `<a href="${esc(q.url)}" target="_blank" rel="noopener">${esc(q.nombre)}</a>`).join('');
  return f ? `<div class="relato"><p class="fuentes"><span>Datos del lugar:</span> ${f}</p></div>` : '';
}
function fichaLugar(l, b) {
  if (b === undefined) borraMarca();
  const m = l.modelo;
  const aprox = m ? `<p class="fino">${l.antes && l.nombre !== 'Edificio Invico' ? `${esc(m.texto || '')} ` : ''}Modelo 3D propio, aproximado: combina la huella del mapa, fotografías de referencia y medidas publicadas o estimadas.</p>${l.antes && l.nombre !== 'Edificio Invico' ? fuentesModelo(m) : ''}` : '';
  let dato = '';
  if (b >= 0) {
    const { d } = danoDe(b);
    const [pisos, origen] = pisosDe(b, l.nombre === 'Edificio Invico');
    const altura = m ? '' : `<dt>Altura en el mapa</dt><dd>${pisos}<small>${origen}</small></dd>`;
    const marca = d ? `<dt>Marca de daño, no es un dictamen oficial</dt><dd><span class="est d${d}">${ESTADO[d]}</span></dd>` : '';
    if (altura || marca) dato = `<dl>${altura}${marca}</dl>`;
  }
  abreFicha(`<h3>${esc(l.nombre)}</h3>${notaJuego(b)}<div class="relato">${cuerpoLugar(l)}</div>${dato}${aprox}`);
}
// Clic en el mapa
function toca(px, py) {
  if (est.bici) return;
  const e = ETQ.find(q => q.v && q.l && px > q.caja[0] && px < q.caja[2] && py > q.caja[1] && py < q.caja[3]);
  if (e) {
    const b = ciudad.edificioEn(...e.l.p);
    if (b >= 0) marca(b);
    return fichaLugar(e.l, b >= 0 ? b : undefined);
  }
  const p = pica(px, py);
  if (p && p.b >= 0) return fichaEd(p.b);
  if (p && cercaViaducto(p)) return fichaLugar(lugar('Viaducto César Gaviria Trujillo'));
  cierraFicha();
}
function cercaViaducto(p) {
  const [ax, az, bx, bz] = [2563, -50, 2713, -479];
  const t = clamp(((p.x - ax) * (bx - ax) + (p.z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1);
  return Math.hypot(p.x - ax - (bx - ax) * t, p.z - az - (bz - az) * t) < 24;
}

// ---- etiquetas
const ETQ = [];
const MAX_ETQ = () => est.bici ? 5 : angosta() ? 7 : 13;
function etiquetas() {
  const caja = $('etiquetas');
  const pon = (n, clase, x, z, y, radio, pr, l) => {
    const s = document.createElement('span');
    s.className = clase;
    s.innerHTML = `<b>${esc(n)}</b>`;
    const b = ciudad.edificioEn(x, z);
    // donde el edificio ya no está, la etiqueta baja al lote en «Después»
    const yD = l && b >= 0 && (ciudad.dm[b] & 15) === 3 ? H(x, z) + 1.5 : y;
    ETQ.push({ s, n, x, z, y, yA: y, yD, b, radio, pr, l, v: false, w: 0, caja: [0, 0, 0, 0], fuera: 0 });
  };
  const alto = { 'Viaducto César Gaviria Trujillo': 5200, 'Aeropuerto Internacional Matecaña': 6000, 'Edificio Invico': 2600, 'Megacable': 2600, 'Catedral de Nuestra Señora de la Pobreza': 2400, 'Plaza de Bolívar': 2600, 'Universidad Tecnológica de Pereira': 3600, 'Estadio Hernán Ramírez Villegas': 3600, 'Hospital Universitario San Jorge': 2200, 'Bolívar Desnudo': 420 };
  for (const l of LUG) {
    if (!l.p || /^(Carrera|Centro)/.test(l.nombre)) continue;
    const [x, z] = l.p;
    const b = ciudad.edificioEn(x, z);
    let y = b >= 0 ? ciudad.alt[b] + 3 : H(x, z) + 9;
    if (l.nombre.startsWith('Viaducto') && ciudad.viaducto) y = ciudad.viaducto.y + 54;
    else if (Number.isFinite(l.modelo?.y) && l.nombre !== 'Megacable') y = Math.max(y, l.modelo.y);
    pon(l.corto || l.nombre, 'hito', x, z, y, alto[l.nombre] || (l.orden < 100 ? 1500 : 1100), l.orden < 100 ? (alto[l.nombre] ? 0 : 1) : 2, l);
  }
  for (const [n, x, z] of ciudad.m.stations) if (n !== 'Olaya Herrera') pon('Estación ' + n, 'hito', x, z, H(x, z) + 22, 1500, 2, lugar('Megacable'));
  const RADIO = { barrio: 2600, parque: 900, monumento: 600, 'institución': 600, salud: 700 };
  const ORDEN = { barrio: 3, parque: 4, monumento: 5, salud: 5, 'institución': 6 };
  const ruido = /^(manzana|mz\.?|etapa|sector|bloque|torre|cai|c\.a\.i|pereira$|centro$|sala|mirador$)|\b(etapa|manzana|unidad residencial|conjunto)\b/i;
  for (const [n, k, x, z] of ciudad.m.places) {
    if (!RADIO[k] || n.length > 30 || ruido.test(n)) continue;
    if (k !== 'barrio' && ETQ.some(e => e.l && Math.hypot(e.x - x, e.z - z) < 110)) continue;
    pon(n, k, x, z, H(x, z) + (k === 'barrio' ? 26 : 12), n === 'Dosquebradas' ? 6000 : RADIO[k], ORDEN[k]);
  }
  pon('Centro', 'barrio', 1719, 240, H(1719, 240) + 30, 5200, 3);
  caja.append(...ETQ.map(e => e.s));
}
const v3 = new THREE.Vector3();
let zonas = [];                              // rectángulos ocupados por la interfaz
let tEtq = 0;
let tZonas = 0;
function mideZonas() {
  zonas = todos('.ui, #modo, .lado, #tirador, #aviso').filter(e => e.offsetParent !== null || getComputedStyle(e).position === 'fixed').map(e => e.getBoundingClientRect()).filter(r => r.width && r.height).map(r => [r.left - 6, r.top - 6, r.right + 6, r.bottom + 6]);
}
const pisa = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
function tapada(e) { // ¿se interpone una loma o, si la cámara no está muy alta, un edificio?
  const c = cam.position;
  if (c.y - H(c.x, c.z) < 220) {
    const despues = viendoDespues(e.X);
    for (let m = 4; m < Math.min(e.d - 25, 900); m += 7) {
      const t = m / e.d;
      const x = c.x + (e.x - c.x) * t;
      const z = c.z + (e.z - c.z) * t;
      const b = ciudad.edificioEn(x, z);
      if (b >= 0 && b !== e.b && techoAhora(b, despues) > c.y + (e.y - c.y) * t) return true;
    }
  }
  for (let k = 1; k < 16; k++) {
    const t = k / 16;
    if (c.y + (e.y - c.y) * t < H(c.x + (e.x - c.x) * t, c.z + (e.z - c.z) * t)) return true;
  }
  return false;
}
function proyecta(e) {
  // en el juego, la etiqueta sube con la obra
  e.y = est.juego && e.yA !== e.yD ? Math.max(e.yD, ciudad.altoObra(e.b) + 3) : e.yD;
  v3.set(e.x, e.y, e.z).project(cam);
  if (e.yA !== e.yD && !viendoDespues((v3.x + 1) / 2 * innerWidth)) {
    e.y = e.yA;
    v3.set(e.x, e.y, e.z).project(cam);
  }
  if (v3.z >= 1 || Math.abs(v3.x) > 1 || Math.abs(v3.y) > 1) return false;
  const X = (v3.x + 1) / 2 * innerWidth;
  const Y = (1 - v3.y) / 2 * innerHeight;
  const m = e.w / 2;
  e.X = X;
  e.Y = Y;
  if (e.l) e.caja = [X - m, Y - 50, X + m, Y - 20];
  else e.caja = [X - m, Y - 12, X + m, Y + 12];
  return true;
}
function elige() {
  const c = cam.position;
  const lista = [];
  if (est.etq !== false && !document.body.classList.contains('limpia')) {
    for (const e of ETQ) {
      e.d = Math.hypot(e.x - c.x, e.y - c.y, e.z - c.z);
      if (e.d < e.radio * (est.bici ? .3 : 1)) lista.push(e);
    }
  }
  // primero la importancia, después la cercanía; las visibles llevan ventaja para que no parpadeen
  const valor = e => e.pr * 1.2 + e.d / e.radio * 2 - (e.v ? .8 : 0);
  lista.sort((a, b) => valor(a) - valor(b));
  const elegidas = new Set();
  const cajas = [];
  let barrios = 0;
  for (const e of lista) {
    if (elegidas.size >= MAX_ETQ()) break;
    if (!e.l && e.s.className.startsWith('barrio') && barrios >= 6) continue;
    if (!e.w) e.w = e.s.offsetWidth;
    if (!proyecta(e)) continue;
    const q = e.caja;
    if (q[0] < 4 || q[2] > innerWidth - 4 || q[1] < 60) continue;
    const holgura = [q[0] - 10, q[1] - 6, q[2] + 10, q[3] + (e.l ? 22 : 6)];
    if (zonas.some(z => pisa(q, z)) || cajas.some(o => pisa(holgura, o)) || tapada(e)) continue;
    cajas.push(holgura);
    elegidas.add(e);
    if (e.s.className.startsWith('barrio')) barrios++;
  }
  const t = performance.now();
  for (const e of ETQ) {
    const si = elegidas.has(e);
    if (si === e.v) continue;
    e.v = si;
    e.fuera = t + 260;
    e.s.classList.toggle('v', si);
  }
}
function pintaEtq() {
  const t = performance.now();
  if (t - tZonas > 450) {
    tZonas = t;
    mideZonas();
    pulso();
  }
  if (t - tEtq > 180) {
    tEtq = t;
    elige();
  }
  for (const e of ETQ) {
    if (!e.v && t > e.fuera) continue;
    if (!proyecta(e)) {
      if (e.v) {
        e.v = false;
        e.fuera = 0;
        e.s.classList.remove('v');
      }
      continue;
    }
    e.s.style.transform = `translate3d(${e.X.toFixed(1)}px,${e.Y.toFixed(1)}px,0)`;
  }
}

// ---- estado que se refleja en la interfaz un par de veces por segundo
let horaVista = -1;
// Una sola vez: acostado se ve más calle
let tGiro = 0;
function sugiereGiro() {
  if (tGiro < 0 || !est.bici || !tacto.deMano || !tacto.on || !$('aviso').hidden || document.body.classList.contains('en-modal') || mapaJuego.abierto) return;
  if (innerWidth > innerHeight || Math.min(screen.width, screen.height) > 600) return;
  if (++tGiro < 26) return; // unos 12 s de juego
  tGiro = -1;
  try {
    if (localStorage.getItem('pereira-renace.giro')) return;
    localStorage.setItem('pereira-renace.giro', '1');
  } catch (e) { /* sin almacenamiento */ }
  avisa('Si gira el teléfono, verá más calle.', 5000);
}
function pulso() {
  const b = document.body;
  b.classList.toggle('noche', ciudad.U.uNoche.value > .5);
  b.classList.toggle('ve-dano', est.modo !== 'antes' && est.color !== false);
  if (marcaObj) matMarca().uniforms.uRes.value.set(innerWidth, innerHeight);
  $('n2d').setAttribute('aria-pressed', !est.bici && V.i > 80);
  $('bBiciB').setAttribute('aria-pressed', est.bici);
  $('tirador').setAttribute('aria-valuetext', `Antes ocupa el ${Math.round(est.corte * 100)} %`);
  sugiereGiro();
  if (est.bici && !$('gira').hidden) cierraRecorrido();
  if (est.bici) cierraPop();
  if (horaVista !== est.hora) {
    horaVista = est.hora;
    todos('#momentos button').forEach(q => q.setAttribute('aria-pressed', Math.abs(+q.dataset.h - est.hora) < 1));
  }
}

// ---- capas
const CAP = [
  ['lSismo', [['color', 'Color por daño', '', 1], ['copernicus', 'Puntos y zona de Copernicus', '182 puntos, 11 ago', 0], ['bloqueos', 'Vías bloqueadas', '11 puntos, 11 ago', 0]]],
  ['lCiudad', [['etq', 'Nombres', '', 1], ['edificios', 'Edificios', '', 1], ['hitos', 'Lugares emblemáticos', '', 1], ['vias', 'Calles y puentes', '', 1], ['arboles', 'Árboles', 'la mayoría simulados', 1], ['agua', 'Ríos y quebradas', '', 1], ['cable', 'Megacable', 'cabinas simuladas', 1], ['trafico', 'Tráfico', 'simulado', 1], ['peatones', 'Peatones', 'simulados', 1], ['alumbrado', 'Alumbrado', 'de noche, simulado', 1]]]
];
function capa(k, on) {
  est[k] = on;
  if (k === 'color') {
    ciudad.U.uTinte.value = on ? 1 : 0;
    ciudad.matLote?.color?.set(on ? 0x9c2413 : 0x7d7466);
  } else (ciudad.capas[k] || []).forEach(o => o.visible = on);
  sombraP = null;
  sucia = true;
}
function armaPanel() {
  try {
    modAltura = dec(ciudad.d.edificios.mo, Uint8Array);
  } catch (e) {
    modAltura = null;
  }
  armaLugares();
  for (const [id, l] of CAP) {
    $(id).innerHTML = l.map(([k, n, s, on]) => `<label class="capa"><span>${n}${s ? `<small>${s}</small>` : ''}</span><input type="checkbox" role="switch" id="c-${k}" ${on ? 'checked' : ''}></label>`).join('');
    for (const [k, , , on] of l) {
      $('c-' + k).onchange = e => capa(k, e.target.checked);
      capa(k, !!on);
    }
  }
  const MOM = [['Amanecer', 370], ['Mañana', 630], ['Tarde', 930], ['Atardecer', 1045], ['Noche', 1200]];
  $('momentos').innerHTML = MOM.map(([n, h]) => `<button data-h="${h}">${n}</button>`).join('');
  $('momentos').onclick = e => {
    const b = e.target.closest('button');
    if (b) ponHora(+b.dataset.h);
  };
  const CLI = [['sol', 'Sol'], ['nubes', 'Sol y nubes'], ['nublado', 'Nublado'], ['lluvia', 'Lluvia'], ['niebla', 'Niebla']];
  $('clima').innerHTML = CLI.map(([k, n]) => `<button data-c="${k}" aria-pressed="${k === est.clima}">${n}</button>`).join('');
  $('clima').onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    est.clima = b.dataset.c;
    todos('#clima button').forEach(q => q.setAttribute('aria-pressed', q === b));
    ambiente();
  };
}
let animHora = 0;
function ponHora(h) { // recorre la luz hasta la hora pedida
  const a = est.hora;
  const id = ++animHora;
  const t0 = performance.now();
  if (est.pasa) $('bTiempo').click();
  const paso = t => {
    if (id !== animHora) return;
    const u = reducido ? 1 : clamp((t - t0) / 1100, 0, 1);
    est.hora = Math.round(a + (h - a) * u * u * (3 - 2 * u));
    $('hora').value = est.hora;
    ambiente();
    if (u < 1) requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}

// ---- avisos
let av;
function avisa(t, ms = 3500, ayuda = false) { // ayuda: explica los controles y se reescribe si cambian
  $('aviso').textContent = t;
  if (ayuda) $('aviso').dataset.ayuda = 1;
  else delete $('aviso').dataset.ayuda;
  $('aviso').hidden = false;
  clearTimeout(av);
  av = setTimeout(() => $('aviso').hidden = true, ms);
}

// ---- buscador
let IDX = [];
function abreBusqueda() {
  if (est.bici) return;
  if (document.body.classList.contains('limpia')) limpia(false);
  document.body.classList.add('busca');
  $('q').focus();
}
function cierraBusqueda() {
  document.body.classList.remove('busca');
  $('res').hidden = true;
  $('q').setAttribute('aria-expanded', 'false');
  $('q').removeAttribute('aria-activedescendant');
}
function armaBusqueda() {
  const visto = new Set();
  const pon = (n, tipo, x, z, l) => {
    const k = nor(n) + tipo;
    if (visto.has(k)) return;
    visto.add(k);
    IDX.push({ n, tipo, x, z, l, k: nor(n) });
  };
  for (const l of LUG) if (l.p) pon(l.nombre, 'destacado', l.p[0], l.p[1], l);
  for (const p of ciudad.m.places) if (!/^(manzana|mz)\b/i.test(p[0])) pon(p[0], p[1], p[2], p[3]);
  for (const r of ciudad.V) {
    const n = ciudad.m.names[r.nm];
    if (n && !visto.has(nor(n) + 'vía')) {
      const q = r.q[r.q.length >> 1];
      pon(n, 'vía', q[0], q[2]);
    }
  }
  for (const [b, i] of Object.entries(ciudad.m.info)) if (!i[0] && i[1]) {
    const c = ciudad.centro(+b);
    pon(i[1], 'dirección', c[0], c[1]);
  }
  const res = $('res');
  const q = $('q');
  let l = [];
  let sel = -1;
  const va = i => {
    const d = l[i];
    if (!d) return;
    q.value = d.n;
    q.blur();
    cierraBusqueda();
    if (d.l) {
      vuelaA(d.l);
      return fichaLugar(d.l);
    }
    cierraFicha();
    ir({ x: d.x, z: d.z, d: d.tipo === 'barrio' ? 850 : 320, i: 34 });
  };
  const resalta = () => {
    todos('li[role=option]', res).forEach((o, i) => {
      o.setAttribute('aria-selected', i === sel);
      if (i === sel) o.scrollIntoView({ block: 'nearest' });
    });
    if (sel >= 0) q.setAttribute('aria-activedescendant', 'op' + sel);
    else q.removeAttribute('aria-activedescendant');
  };
  q.oninput = () => {
    const t = nor(q.value.trim());
    const g = t.match(/^(-?\d+[.,]\d+)[ ,;]+(-?\d+[.,]\d+)$/);
    const m = ciudad.m;
    if (g) {
      const la = +g[1].replace(',', '.');
      const lo = +g[2].replace(',', '.');
      const x = (lo - m.lon) * m.kx;
      const z = -(la - m.lat) * m.ky;
      l = Math.abs(x) > m.hx || Math.abs(z) > m.hz ? [] : [{ n: `Coordenadas ${la}, ${lo}`, tipo: 'punto', x, z }];
    } else {
      const nota = i => {
        const p = i.k.indexOf(t);
        return (p === 0 ? 0 : i.k[p - 1] === ' ' ? 40 : 90) + i.k.length * .5 - (i.l ? 60 : i.tipo === 'barrio' ? 15 : 0);
      };
      l = t.length < 2 ? [] : IDX.filter(i => i.k.includes(t)).sort((a, b) => nota(a) - nota(b)).slice(0, 8);
    }
    sel = l.length ? 0 : -1;
    res.hidden = t.length < 2;
    q.setAttribute('aria-expanded', !res.hidden);
    res.innerHTML = l.map((d, i) => `<li role="option" id="op${i}" data-i="${i}">${esc(d.n)}<small>${esc(d.tipo)}</small></li>`).join('') || '<li class="vacio">Sin resultados dentro del mapa</li>';
    resalta();
  };
  q.onkeydown = e => {
    const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (d && l.length) {
      e.preventDefault();
      sel = (sel + d + l.length) % l.length;
      resalta();
    } else if (e.key === 'Enter') va(Math.max(0, sel));
  };
  q.onfocus = () => {
    cierraPop();
    if (q.value) {
      q.select();
      q.oninput();
    }
  };
  q.onblur = () => setTimeout(() => {
    if (document.activeElement !== q) cierraBusqueda();
  }, 160);
  res.onpointerdown = e => e.preventDefault();
  res.onclick = e => {
    const o = e.target.closest('[data-i]');
    if (o) va(+o.dataset.i);
  };
  $('bBuscar').onclick = abreBusqueda;
  $('bQx').onclick = () => {
    q.value = '';
    q.blur();
    cierraBusqueda();
  };
}

// ---- paneles flotantes
function cierraPop(foco) {
  for (const b of todos('#riel [aria-expanded=true]')) {
    b.setAttribute('aria-expanded', 'false');
    $(b.dataset.pop).hidden = true;
    if (foco) b.focus();
  }
}
function alternaPop(b) {
  const abierto = b.getAttribute('aria-expanded') === 'true';
  cierraPop();
  if (abierto) return;
  if (angosta()) cierraFicha();
  b.setAttribute('aria-expanded', 'true');
  $(b.dataset.pop).hidden = false;
  $('aviso').hidden = true;
}

// ---- recorrido guiado
let PAR = [];
let par = 0;
function pasoRecorrido(i) {
  par = clamp(i, 0, PAR.length - 1);
  const l = PAR[par];
  $('giraN').textContent = `Parada ${par + 1} de ${PAR.length}`;
  $('giraC').innerHTML = `<h3>${esc(l.nombre)}</h3><div class="relato">${cuerpoLugar(l)}</div>`;
  $('giraC').scrollTop = 0;
  $('gPrevio').disabled = par === 0;
  const fin = par === PAR.length - 1;
  $('gSigue').innerHTML = fin ? 'Terminar' : 'Siguiente' + ico('sigue');
  $('gPuntos').innerHTML = PAR.map((_, k) => `<i${k === par ? ' class="on"' : ''}></i>`).join('');
  borraMarca();
  modo('comparar');
  corte(.5);
  vuelaA(l);
  if (!reducido) {
    const fin2 = anim;
    const espera = () => { // al llegar, un giro muy lento
      if ($('gira').hidden || PAR[par] !== l) return;
      if (anim === fin2 && anim) return requestAnimationFrame(espera);
      if (!anim && !pt.size && !est.bici) deriva = .9;
    };
    requestAnimationFrame(espera);
  }
}
function abreRecorrido() {
  if (est.bici) bici(false);
  if (est.vuelo) volar(false);
  cierraPop();
  cierraFicha();
  PAR = COMPARATIVO.recorrido.map(r => r.lugar ? lugar(r.lugar) : r).filter(l => l && l.p);
  $('gira').hidden = false;
  $('aviso').hidden = true;
  $('bGira').setAttribute('aria-pressed', 'true');
  document.body.classList.add('en-gira');
  pasoRecorrido(0);
  $('gSigue').focus({ preventScroll: true });
}
function cierraRecorrido() {
  if ($('gira').hidden) return;
  $('gira').hidden = true;
  $('bGira').setAttribute('aria-pressed', 'false');
  document.body.classList.remove('en-gira');
  deriva = 0;
  corte(.5);
}

// ---- cuadro comparativo
let foco = null;
const FONDO = ['#lienzo', '#cab', '#riel', '#nav', '#pie', '#base', '#ficha', '#gira', '#cortina', '.pop', '#inicio', '#objetivo', '#vehiculos', '#miniC', '#dialogo', '#tarjeta', '#pausa', '#mapa', '#mando', '#caida'];
function cuadro(on, seccion) {
  if (on && !$('hoja').firstChild) armaCuadro();
  $('cuadro').hidden = !on;
  document.body.classList.toggle('leyendo', on); // el cuadro sí se puede ampliar y seleccionar
  if (!on) sinAmpliar();
  todos(FONDO.join()).forEach(e => e.inert = on);
  if (on) {
    foco = document.activeElement;
    $('cuadro').scrollTop = 0;
    $('cuadro').querySelector('[data-cierra]').focus({ preventScroll: true });
    if (seccion) $(seccion).scrollIntoView();
  } else foco?.focus?.({ preventScroll: true });
}
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const barra = (v, max, clase) => `<span class="pista"><i class="${clase}" style="width:${(v / max * 100).toFixed(2)}%"></i></span>`;
function armaCuadro() {
  const Q = COMPARATIVO;
  const s = (window.pereira?.ciudad?.m || window.PEI?.meta)?.stats || {};
  const campos = { total: s.total, google: s.google, osm: s.total - s.google, known: s.known, mod: s.mod, resto: s.total - s.known - s.mod, d3: s.d3 };
  const llena = t => t.replace(/\{(\w+)\}/g, (_, k) => Number.isFinite(campos[k]) ? num(campos[k]) : 'sin dato');
  const SEC = [];
  const sec = (id, corto, titulo, html) => {
    SEC.push([id, corto]);
    return `<section id="${id}"><h3>${titulo}</h3>${html}</section>`;
  };
  const maxN = Math.max(...Q.niveles.map(n => n[1]));
  const sumaN = Q.niveles.reduce((a, n) => a + n[1], 0);
  const niveles = `<p class="guia">Viviendas por nivel de daño, del más grave al más leve</p><div class="barras" role="table" aria-label="Viviendas por nivel de daño">
    ${Q.niveles.map(([n, v], i) => `<div role="row"><span role="cell">${n}</span>${barra(v, maxN, 'n' + i)}<b role="cell">${num(v)}<small>${(v / sumaN * 100).toLocaleString('es-CO', { maximumFractionDigits: 0 })} %</small></b></div>`).join('')}
    </div><p class="nota">${Q.notaNiveles} Los porcentajes son sobre la suma. Corte: ${Q.fuenteNiveles[1]}. ${enlace(Q.fuenteNiveles[0])}</p>`;
  const de = Q.demoliciones;
  const demol = `<p class="guia">Demoliciones ejecutadas frente a las autorizadas</p><div class="avance"><b>${de.ejecutadas}</b>${barra(de.ejecutadas, de.autorizadas, 'eje')}<b>más de ${de.autorizadas}</b></div>
    <p class="nota">${de.nota} Corte: ${de.corte}. ${de.f.map(enlace).join(', ')}</p>`;
  const fila = (n, a, d, corte, f, ver) => `<tr><th scope="row">${esc(n)}${ver}</th><td data-t="Antes">${esc(a)}</td><td data-t="Después">${esc(d)}</td><td data-t="Corte y fuentes" class="fte"><span>${esc(corte)}</span>${enlaces(f)}</td></tr>`;
  const tabla = (c1, filas) => `<table class="stack"><thead><tr><th scope="col">${c1}</th><th scope="col">Antes</th><th scope="col">Después</th><th scope="col">Corte y fuentes</th></tr></thead><tbody>${filas}</tbody></table>`;
  const lugares = tabla('Lugar', Q.lugares.map((l, i) => fila(l.nombre, l.antes, l.despues, l.corte, l.f, l.p ? `<button class="ver" data-v="${i}" aria-label="Ver ${esc(l.nombre)} en 3D">Ver en 3D</button>` : '')).join(''));
  const temas = tabla('Tema', Q.temas.map(t => fila(...t, '')).join(''));
  let mes = '';
  const crono = Q.cronologia.map(c => {
    const [a, m, d] = c.fecha.split('-').map(Number);
    const nuevo = mes !== `${a}-${m}`;
    mes = `${a}-${m}`;
    const hora = c.hora ? `, ${+c.hora.slice(0, 2) % 12 || 12}:${c.hora.slice(3)} ${+c.hora.slice(0, 2) < 12 ? 'a.' : 'p.'} m.` : '';
    return `${nuevo ? `<li class="mes">${MESES[m - 1][0].toUpperCase() + MESES[m - 1].slice(1)} de ${a}</li>` : ''}<li><time datetime="${c.fecha}">${d} ${MESES[m - 1].slice(0, 3)}${hora}</time><div><b>${esc(c.titulo)}</b><p>${esc(c.texto)}</p><p class="fte">${enlaces(c.f)}</p></div></li>`;
  }).join('');
  const conf = Q.conflictos.map(c => `<div class="choque"><h4>${esc(c.tema)}</h4><ul>${c.versiones.map(([v, k, f]) => `<li><b>${esc(v)}</b><span class="fte"><span>${esc(k)}</span>${enlace(f)}</span></li>`).join('')}</ul><p>${esc(c.nota)}</p></div>`).join('');
  const datos = `<details><summary>Ver las ${Q.datos.length} cifras verificadas</summary><table class="stack datos"><thead><tr><th scope="col">Dato</th><th scope="col">Cifra</th><th scope="col">Confianza</th><th scope="col">Corte y fuentes</th></tr></thead><tbody>
    ${Q.datos.map(d => `<tr><th scope="row">${esc(d.texto)}</th><td data-t="Cifra"><b>${d.valor.toLocaleString('es-CO')}</b> ${esc(d.unidad)}</td><td data-t="Confianza">${esc(d.confianza)}</td><td data-t="Corte y fuentes" class="fte"><span>${esc(d.corte)}</span>${enlaces(d.f)}</td></tr>`).join('')}</tbody></table></details>`;
  $('hoja').innerHTML = `<section id="s-resumen"><h2 id="ct">Pereira, antes y después</h2><p class="lead">${Q.entradilla}</p><p class="contexto">${Q.contexto}</p><p class="fte">${enlaces(Q.fuentesEntradilla)}</p>
    <div class="claves">${Q.cifras.map(([v, q, m, c, f]) => `<div><b>${v}</b><p>${q}</p><p class="matiz">${m}</p><p class="fte"><span>${c}</span>${enlaces(f)}</p></div>`).join('')}</div>${datos}</section>`
    + sec('s-dano', 'Daños', 'Daño en viviendas y demoliciones', niveles + demol)
    + sec('s-lugares', 'Lugares', 'Lugar por lugar', lugares)
    + sec('s-temas', 'Temas', 'Por tema', temas)
    + sec('s-crono', 'Cronología', 'Cronología', `<ol class="crono">${crono}</ol>`)
    + sec('s-choques', 'Discrepancias', 'Dónde no coinciden las fuentes', `<div class="choques">${conf}</div>`)
    + sec('s-vacios', 'Vacíos', 'Lo que no se encontró', `<p class="guia">Datos buscados hasta el 27 de diciembre de 2026, sin una fuente comprobable.</p><ul class="lista">${Q.vacios.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`)
    + sec('s-metodo', 'Método', 'Método y créditos', `<dl class="metodo">${Q.metodo.map(([t, x]) => `<dt>${t}</dt><dd>${llena(x)}</dd>`).join('')}</dl><h4>Créditos</h4><ul class="creditos">${Q.creditos.map(([t, x, u]) => `<li><b>${t}</b><a href="${esc(u)}" target="_blank" rel="noopener">${esc(x)}</a></li>`).join('')}</ul>`);
  $('indice').innerHTML = [['s-resumen', 'Resumen'], ...SEC].map(([id, n]) => `<a href="#${id}">${n}</a>`).join('');
  $('indice').onclick = e => {
    const a = e.target.closest('a');
    if (!a) return;
    e.preventDefault();
    $(a.hash.slice(1)).scrollIntoView({ behavior: reducido ? 'auto' : 'smooth' });
  };
  const vigia = new IntersectionObserver(l => {
    for (const e of l) if (e.isIntersecting) todos('#indice a').forEach(a => {
      const si = a.hash === '#' + e.target.id;
      if (si) {
        a.setAttribute('aria-current', 'true');
        $('indice').scrollLeft = a.offsetLeft - $('indice').clientWidth / 2 + a.offsetWidth / 2;
      } else a.removeAttribute('aria-current');
    });
  }, { root: $('cuadro'), rootMargin: '-15% 0px -75% 0px' });
  todos('#hoja > section').forEach(x => vigia.observe(x));
  $('hoja').onclick = e => {
    const b = e.target.closest('.ver');
    if (!b || !window.pereira?.listo) return;
    const l = lugar(Q.lugares[b.dataset.v].nombre);
    cuadro(false);
    juego.entra('vista');
    cierraRecorrido();
    cierraPop();
    modo('comparar');
    corte(.5);
    vuelaA(l);
    fichaLugar(l);
  };
}
// Si la vista 3D falla, el cuadro se puede leer igual
$('cargaCuadro').onclick = leeSin3d;
function leeSin3d() {
  if (document.body.classList.contains('sin3d')) return cuadro(true);
  document.body.classList.add('sin3d');
  todos('[data-cierra=cuadro]').forEach(b => b.onclick = () => cuadro(false));
  addEventListener('keydown', e => { // sin 3D no se registra el teclado de camara.js
    if (e.key === 'Escape' && !$('cuadro').hidden) cuadro(false);
  });
  cuadro(true);
}

// ---- interfaz limpia y pantalla completa
function limpia(on = !document.body.classList.contains('limpia')) {
  document.body.classList.toggle('limpia', on);
  $('bMostrar').hidden = !on;
  if (on) {
    cierraPop();
    cierraFicha();
  }
}
// Safari de iPad usa el nombre antiguo; en iPhone no existe y se explica otra manera
const RAIZ = document.documentElement;
const hayPlena = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
const enPlena = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
function pantalla() {
  const no = () => avisa('Este marco no permite la pantalla completa.');
  try {
    let p;
    if (enPlena()) p = document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen();
    else p = RAIZ.requestFullscreen ? RAIZ.requestFullscreen({ navigationUI: 'hide' }) : RAIZ.webkitRequestFullscreen();
    p?.catch?.(no);
  } catch (e) { no(); }
}
function pintaPlena() {
  const on = enPlena();
  const t = on ? 'Salir de pantalla completa' : 'Pantalla completa';
  $('bPlena').innerHTML = ico(on ? 'reduce' : 'completa');
  $('bPlena').title = t;
  $('bPlena').dataset.r = on ? 'Reducir' : 'Ampliar'; // rótulo de la barra del teléfono
  $('bPlena').setAttribute('aria-label', t);
  $('bPlena2').textContent = $('pPlena').textContent = t;
}

// ---- pantalla táctil: ajustes de los botones, escala y ampliación del navegador
function pintaAjustes() {
  todos('#pBotones [data-ajuste]').forEach(g => todos('button', g).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === String(tacto.ajustes[g.dataset.ajuste]))));
}
// Si el lector amplió la página, vuelve a su tamaño: en la calle los dos dedos sirven para otra cosa
function sinAmpliar() {
  if (!(window.visualViewport?.scale > 1.01)) return;
  const m = document.querySelector('meta[name=viewport]');
  const previo = m.content;
  m.content = previo + ',maximum-scale=1';
  setTimeout(() => m.content = previo, 400);
}
// En «sitio de escritorio» el teléfono dibuja la página ancha y la encoge. Aquí se agranda la interfaz en la misma medida
const REGLAS = [];
function ajustaEscala() {
  const lados = [screen.width, screen.height].sort((a, b) => a - b);
  const natural = innerWidth > innerHeight ? lados[1] : lados[0];
  const k = tacto.deMano && natural > 200 && innerWidth / natural > 1.15 ? innerWidth / natural : 1;
  if (Math.abs(k - tacto.k) < .02) return;
  tacto.k = k;
  if (!REGLAS.length) for (const h of document.styleSheets) try {
    for (const r of h.cssRules) if (/\d+px/.test(r.media?.mediaText)) REGLAS.push([r, r.media.mediaText]);
  } catch (e) { /* hoja de otro sitio: las letras */ }
  for (const [r, t] of REGLAS) r.media.mediaText = t.replace(/([\d.]+)px/g, (_, n) => `${(n * k).toFixed(1)}px`);
  RAIZ.style.setProperty('--k', k.toFixed(3));
  RAIZ.classList.toggle('agranda', k !== 1);
}
let medida = '';
function remide() { // giro del teléfono o barra del navegador que aparece y desaparece
  const m = `${innerWidth}x${innerHeight}`;
  if (m === medida) return;
  medida = m;
  ajustaEscala();
  acomoda();
  tam();
}

// ---- si el equipo suelta la vista 3D (falta de memoria, otra aplicación), se explica y se vuelve a abrir donde iba
const VUELVE = (() => {
  try {
    const r = JSON.parse(sessionStorage.getItem('pereira-renace.vuelve'));
    sessionStorage.removeItem('pereira-renace.vuelve');
    return r && Date.now() - r.t < 9e5 ? r : null;
  } catch (e) { return null; }
})();
$('lienzo').addEventListener('webglcontextlost', e => {
  e.preventDefault();
  est.caida = true;
  const lista = !!window.pereira?.listo;
  try {
    const r = { t: Date.now(), n: (VUELVE?.n || 0) + 1 };
    if (lista && $('inicio').hidden) Object.assign(r, { entrada: juego.entrada, modo: est.andar, x: B.x, z: B.z, g: B.g });
    sessionStorage.setItem('pereira-renace.vuelve', JSON.stringify(r));
  } catch (x) { /* sin almacenamiento: se vuelve a la portada */ }
  let guardado = false;
  try { guardado = lista && est.juego && !!localStorage.getItem('pereira-renace'); } catch (x) { /* sin almacenamiento */ }
  $('caidaT').textContent = tacto.deMano ? 'Su equipo detuvo la vista 3D' : 'El navegador detuvo la vista 3D';
  $('caidaP').textContent = `Suele pasar cuando falta memoria.${guardado ? ' Su avance quedó guardado.' : ''} Vuelva a abrirla para seguir donde iba.${VUELVE ? ' Antes, cierre otras aplicaciones o pestañas.' : ''}`;
  $('caida').hidden = false;
  $('caidaB').focus({ preventScroll: true });
});
$('caidaB').onclick = () => location.reload();
$('caidaC').onclick = leeSin3d;
function vuelveDondeIba() { // la llama app.js cuando la ciudad ya está lista
  if (!VUELVE?.entrada) return;
  const { entrada, modo: m, x, z, g } = VUELVE;
  if (m) andar(m, { x, z, g });
  juego.entra(entrada, m || undefined);
}
function escapa() {
  if (!$('cuadro').hidden) return cuadro(false);
  if (document.activeElement === $('q')) {
    $('q').blur();
    return cierraBusqueda();
  }
  if (document.querySelector('#riel [aria-expanded=true]')) return cierraPop(true);
  if (document.body.classList.contains('limpia')) return limpia(false);
  if (juego.cierraTodo()) return;
  if (est.bici) return bici(false);
  if (est.vuelo) return volar(false);
  if (!$('ficha').hidden) return cierraFicha();
  cierraRecorrido();
}
// En pantallas angostas y en la calle, la hora vive dentro del panel de ambiente
function acomoda() {
  const destino = angosta() || document.body.classList.contains('calle') ? $('huecoHora') : $('pie');
  if ($('horaL').parentNode !== destino) destino.append($('horaL'));
  tZonas = 0;
}
function eventos() {
  todos('#modo button').forEach(b => b.onclick = () => modo(b.dataset.m));
  // en el teléfono, dentro de la pausa
  const pintaMomento = () => todos('#pMomento button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === est.modo));
  todos('#pMomento button').forEach(b => b.onclick = () => {
    modo(b.dataset.m);
    pintaMomento();
  });
  new MutationObserver(pintaMomento).observe($('pausa'), { attributeFilter: ['hidden'] });
  // el aviso se acomoda debajo del objetivo, que ocupa una, dos o tres líneas
  new ResizeObserver(() => {
    const h = $('objetivo').getBoundingClientRect().height / tacto.k;
    RAIZ.style.setProperty('--obj', h ? `${Math.ceil(h + 6)}px` : '0px');
  }).observe($('objetivo'));
  todos('#riel button').forEach(b => b.onclick = () => alternaPop(b));
  $('bCuadro').onclick = () => cuadro(true);
  $('bCred').onclick = $('bMetodo').onclick = () => cuadro(true, 's-metodo');
  const CIERRA = { cuadro: () => cuadro(false), ficha: cierraFicha, pop: () => cierraPop(true), gira: cierraRecorrido };
  todos('[data-cierra]').forEach(b => b.onclick = () => CIERRA[b.dataset.cierra]());
  $('nN').onclick = () => ir({ g: 0 }, 700);
  $('nMas').onclick = () => acerca(.58);
  $('nMenos').onclick = () => acerca(1.7);
  $('n2d').onclick = cenital;
  $('nIni').onclick = () => ir(INI);
  $('bGira').onclick = () => $('gira').hidden ? abreRecorrido() : cierraRecorrido();
  $('gPrevio').onclick = () => pasoRecorrido(par - 1);
  $('gSigue').onclick = () => par === PAR.length - 1 ? cierraRecorrido() : pasoRecorrido(par + 1);
  $('bBiciB').onclick = () => {
    cierraPop();
    cierraFicha();
    bici(!est.bici);
  };
  $('bVuelo').onclick = () => {
    cierraPop();
    volar(!est.vuelo);
  };
  $('bTiempo').onclick = () => {
    est.pasa = !est.pasa;
    animHora++;
    $('bTiempo').setAttribute('aria-pressed', est.pasa);
    $('bTiempo').innerHTML = ico(est.pasa ? 'pausa' : 'play');
  };
  $('hora').oninput = e => {
    animHora++;
    est.hora = +e.target.value;
    ambiente();
  };
  $('calidad').value = est.cal;
  if (tacto.deMano) $('calidad').querySelector('[value=alta]').remove(); // no cabe en la memoria de un teléfono
  $('calidad').onchange = e => {
    est.cal = e.target.value;
    avisa('Ajustando la calidad de imagen');
    requestAnimationFrame(() => requestAnimationFrame(ponCalidad)); // deja pintar el aviso antes de la pausa
  };
  $('bLimpia').onclick = $('bLimpia2').onclick = () => limpia(true);
  $('bMostrar').onclick = () => limpia(false);
  if (hayPlena) {
    for (const k of ['bPlena', 'bPlena2', 'pPlena']) {
      $(k).hidden = false;
      $(k).onclick = pantalla;
    }
    for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, pintaPlena);
    pintaPlena();
  } else $('pIphone').hidden = !(tacto.deMano && 'standalone' in navigator && !navigator.standalone);
  $('pBotones').onclick = e => {
    const b = e.target.closest('[data-v]');
    if (!b) return;
    const v = b.dataset.v;
    tacto.ajusta(b.parentNode.dataset.ajuste, v === 'true' ? true : v === 'false' ? false : v);
    pintaAjustes();
    tacto.vibra(12);
  };
  $('pVibra').hidden = !navigator.vibrate;
  pintaAjustes();
  const t = $('tirador');
  t.onpointerdown = e => t.setPointerCapture(e.pointerId);
  t.onpointermove = e => {
    if (t.hasPointerCapture(e.pointerId)) corte(e.clientX / innerWidth);
  };
  t.onkeydown = e => {
    const d = { ArrowLeft: est.corte - .03, ArrowRight: est.corte + .03, Home: .03, End: .97 }[e.key];
    if (d === undefined) return;
    e.preventDefault();
    corte(d);
  };
  const ayudaMapa = () => tacto.on
    ? [['Un dedo', 'mover el mapa'], ['Pellizcar', 'acercar o alejar'], ['Torcer dos dedos', 'girar'], ['Dos dedos arriba o abajo', 'inclinar'], ['Tocar', 'abrir la ficha de un edificio']]
    : [['Arrastrar', 'mover el mapa'], ['Clic derecho o Mayús', 'girar e inclinar'], ['Rueda', 'acercar hacia el cursor'], ['Clic', 'abrir la ficha de un edificio'], ['W A S D', 'desplazarse'], ['Q E, R F', 'girar, inclinar'], ['N, V', 'norte, vista desde arriba'], ['B', 'recorrer en bicicleta'], ['H', 'ocultar la interfaz'], ['/', 'buscar']];
  const pintaAyuda = () => $('ayuda').innerHTML = ayudaMapa().map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
  pintaAyuda();
  addEventListener('mando', () => {
    pintaAyuda();
    pintaAjustes();
    if (est.andar && !$('aviso').hidden && $('aviso').dataset.ayuda) avisa(ayudaDe(est.andar), 6000, true); // la ayuda visible cambia con el modo
  });
  addEventListener('resize', () => {
    medida = '';
    remide();
  });
  window.visualViewport?.addEventListener('resize', () => visualViewport.scale < 1.01 && remide());
  addEventListener('orientationchange', () => { // Safari informa el tamaño nuevo un poco después
    for (const t of [120, 420, 900]) setTimeout(remide, t);
  });
  medida = `${innerWidth}x${innerHeight}`;
  ajustaEscala();
  acomoda();
  // al jugar, el navegador no amplía, no selecciona ni abre su menú
  for (const n of ['gesturestart', 'gesturechange']) document.addEventListener(n, e => $('cuadro').hidden && e.preventDefault(), { passive: false });
  document.addEventListener('contextmenu', e => {
    if (est.bici && tacto.on && $('cuadro').hidden && !e.target.closest?.('a,input')) e.preventDefault();
  });
  addEventListener('andar', e => e.detail.modo && sinAmpliar());
  let nuevo = true;
  try {
    nuevo = !localStorage.getItem('pereira-renace.visto');
    localStorage.setItem('pereira-renace.visto', '1');
  } catch (e) { /* marco sin almacenamiento */ }
  if (nuevo) setTimeout(() => {
    if (!est.bici && $('gira').hidden && $('inicio').hidden) avisa(tacto.on ? 'Mueva el mapa con un dedo. Con dos, acerque, gire e incline.' : 'Arrastre para mover el mapa. Con clic derecho, gire e incline.', 6500);
  }, 1800);
}
