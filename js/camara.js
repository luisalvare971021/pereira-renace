// Cámara: órbita amortiguada, arrastre con el punto fijo bajo el cursor, gestos, teclado, transiciones y vuelo.
// V = { x, z: punto que se mira; y: su altura; d: distancia; g: giro en grados; i: inclinación en grados }
'use strict';
const H = (x, z) => ciudad.suelo(x, z);
const LIM = { dMin: 11, dMax: 14000, iMin: 4, iMax: 89.5 };
const lz = $('lienzo');
const mira = new THREE.Raycaster();
const puntoNdc = new THREE.Vector2();

// ---- rayos sobre la ciudad
function rayo(px, py) {
  puntoNdc.set(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2);
  mira.setFromCamera(puntoNdc, cam);
  return mira.ray;
}
const viendoDespues = px => est.juego || est.modo === 'despues' || (est.modo === 'comparar' && px / innerWidth > est.corte);
// Primer punto de suelo o edificio bajo el cursor: { x, y, z, b } o null si apunta al cielo
function pica(px, py) {
  const { origin: o, direction: d } = rayo(px, py);
  const despues = viendoDespues(px);
  const { hx, hz } = ciudad.m;
  for (let t = 2, n = 0; t < 24000 && n < 9000; n++) {
    const x = o.x + d.x * t;
    const y = o.y + d.y * t;
    const z = o.z + d.z * t;
    const suelo = H(x, z);
    const aire = y - suelo;
    if (aire <= 0) return { x, y: suelo, z, b: -1 };
    if (aire > 130) {
      // muy por encima de cualquier edificio: salta
      if (d.y > .02) return null;
      t += Math.max(4, (aire - 120) * .7);
      continue;
    }
    if (Math.abs(x) < hx && Math.abs(z) < hz) {
      const b = ciudad.edificioEn(x, z);
      if (b >= 0) {
        const techo = Math.max(suelo + 1.5, techoAhora(b, despues));
        if (y < techo) return { x, y, z, b };
      }
    }
    t += Math.max(1.1, t * .0015);
  }
  return null;
}

// ---- estado del movimiento
const meta = { d: V.d, g: V.g, i: V.i };     // hacia donde tiende la cámara
const previa = { x: V.x, z: V.z, d: V.d, g: V.g, i: V.i };
const vel = { x: 0, z: 0 };                  // inercia del desplazamiento, m/s
let ancla = null;                            // { px, py, x, y, z, tipo }: punto del mundo que no debe moverse de su píxel
let anim = null;
let destino = null;                          // adonde va la animación en curso
let deriva = 0;                              // giro lento durante el recorrido, grados/s
let pisoCam = 0;
const alturaMira = () => Math.min(6, V.d * .24); // de cerca mira más abajo: una escultura queda centrada
let acorta = 1;                              // acerca la cámara al objetivo si quedaría dentro de un edificio alto
let tCam = 0;

function pose() {
  const c = Math.cos(V.i * rad) * V.d * acorta;
  const x = V.x + Math.sin(V.g * rad) * c;
  const z = V.z + Math.cos(V.g * rad) * c;
  const y = Math.max(V.y + Math.sin(V.i * rad) * V.d * acorta, pisoCam);
  cam.position.set(x, y, z);
  cam.lookAt(V.x, V.y, V.z);
  cam.updateMatrixWorld();
}
// Techo de un edificio en el momento que se ve: un lote colapsado no tiene, y en el juego sube con la obra
function techoAhora(b, despues) {
  if (!despues || (ciudad.dm[b] & 15) !== 3) return ciudad.alt[b];
  return est.juego ? ciudad.altoObra(b) : -1e3;
}
// Altura mínima para no enterrarse ni atravesar edificios
function pisoEn(x, z) {
  let piso = H(x, z) + 2.6;
  const despues = est.juego || est.modo === 'despues';
  for (const [a, b] of [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]]) {
    const e = ciudad.edificioEn(x + a, z + b);
    if (e >= 0) piso = Math.max(piso, techoAhora(e, despues) + 3);
  }
  return piso;
}
// Corrige V para que el punto anclado quede bajo su píxel
function sujeta(a) {
  for (let k = 0; k < 2; k++) {
    const { origin: o, direction: d } = rayo(a.px, a.py);
    if (d.y > -.025) return;
    const t = (a.y - o.y) / d.y;
    if (t <= 0) return;
    let dx = a.x - (o.x + d.x * t);
    let dz = a.z - (o.z + d.z * t);
    const l = Math.hypot(dx, dz);
    const tope = V.d * .4 + 20;
    if (l > tope) { dx *= tope / l; dz *= tope / l; }
    V.x += dx;
    V.z += dz;
    pose();
  }
}
function limita() {
  const m = ciudad.m;
  V.x = clamp(V.x, -m.hx, m.hx);
  V.z = clamp(V.z, -m.hz, m.hz);
  V.d = clamp(V.d, LIM.dMin, LIM.dMax);
  V.i = clamp(V.i, LIM.iMin, LIM.iMax);
}
function ponCam() {
  const ahora = performance.now();
  const dt = clamp((ahora - tCam) / 1000, .001, .1);
  tCam = ahora;
  if (est.bici) return;
  if (gesto && pt.size === 2) dosDedos();
  const externo = V.d !== previa.d || V.g !== previa.g || V.i !== previa.i;
  if (externo) { // ir(), el vuelo u otro módulo movieron V directamente
    meta.d = V.d;
    meta.g = V.g;
    meta.i = V.i;
  } else {
    const k = reducido ? 1 : 1 - Math.exp(-dt * 13);
    meta.d = clamp(meta.d, LIM.dMin, LIM.dMax);
    meta.i = clamp(meta.i, LIM.iMin, LIM.iMax);
    meta.g += deriva * dt;
    V.d *= Math.pow(meta.d / V.d, k);
    V.g += (meta.g - V.g) * k;
    V.i += (meta.i - V.i) * k;
  }
  if (!ancla && !anim) {
    V.x += vel.x * dt;
    V.z += vel.z * dt;
    const freno = Math.exp(-dt * 4.2);
    vel.x *= freno;
    vel.z *= freno;
  }
  limita();
  if (Math.abs(V.g) > 720) {
    const vueltas = Math.trunc(V.g / 360) * 360;
    V.g -= vueltas;
    meta.g -= vueltas;
  }
  V.y += (H(V.x, V.z) + alturaMira() - V.y) * (1 - Math.exp(-dt * 7));
  // si un edificio alto se interpone, busca un lugar libre más cerca del objetivo
  let libre = 1;
  if (V.i < 45) {
    for (; libre > .3; libre *= .9) {
      const q = Math.cos(V.i * rad) * V.d * libre;
      const falta = pisoEn(V.x + Math.sin(V.g * rad) * q, V.z + Math.cos(V.g * rad) * q) - V.y - Math.sin(V.i * rad) * V.d * libre;
      if (falta < 9) break;
    }
    if (libre <= .3) libre = 1;
  }
  acorta += (libre - acorta) * (pisoCam ? 1 - Math.exp(-dt * 6) : 1);
  // el piso sube rápido y baja despacio para que el paso sobre los techos sea suave
  const c = Math.cos(V.i * rad) * V.d * acorta;
  const piso = pisoEn(V.x + Math.sin(V.g * rad) * c, V.z + Math.cos(V.g * rad) * c);
  pisoCam = pisoCam ? pisoCam + (piso - pisoCam) * (1 - Math.exp(-dt * (piso > pisoCam ? 16 : 3))) : piso;
  pisoCam = Math.max(pisoCam, H(V.x + Math.sin(V.g * rad) * c, V.z + Math.cos(V.g * rad) * c) + 1.8);
  pose();
  if (ancla) {
    const x0 = V.x;
    const z0 = V.z;
    sujeta(ancla);
    limita();
    pose();
    if (ancla.tipo === 'arrastre') {
      const k = 1 - Math.exp(-dt * 18);
      vel.x += ((V.x - x0) / dt - vel.x) * k;
      vel.z += ((V.z - z0) / dt - vel.z) * k;
    } else if (ancla.tipo === 'zoom' && Math.abs(Math.log(meta.d / V.d)) < .003) ancla = null;
  }
  Object.assign(previa, { x: V.x, z: V.z, d: V.d, g: V.g, i: V.i });
  $('aguja').style.transform = `rotate(${V.g.toFixed(1)}deg)`;
}
function detiene() {
  anim = null;
  ancla = null;
  deriva = 0;
  vel.x = vel.z = 0;
  if (est.vuelo) volar(false);
}

const vaA = () => anim && destino ? destino : { ...V };

// ---- transiciones: trayectoria de zoom y desplazamiento de van Wijk y Nuij (2003)
function ir(d, ms) {
  const b = vaA(); // lo que no se pide se toma del destino en curso, para no cancelarlo
  if (est.bici) bici(false);
  if (est.vuelo) volar(false);
  ancla = null;
  deriva = 0;
  vel.x = vel.z = 0;
  const a = { ...V };
  const f = { x: d.x ?? b.x, z: d.z ?? b.z, d: clamp(d.d ?? b.d, LIM.dMin, LIM.dMax), g: d.g ?? b.g, i: d.i ?? b.i };
  const dg = ((f.g - a.g) % 360 + 540) % 360 - 180;
  if (reducido || ms <= 1) {
    Object.assign(V, f, { g: a.g + dg });
    V.y = H(V.x, V.z) + alturaMira();
    pisoCam = 0;
    anim = null;
    return;
  }
  const rho = 1.25;
  const r2 = rho * rho;
  const L = Math.hypot(f.x - a.x, f.z - a.z);
  let S;
  let en;
  if (L < 2) {
    S = Math.abs(Math.log(f.d / a.d)) / rho;
    en = u => [u, a.d * Math.pow(f.d / a.d, u)];
  } else {
    const b0 = (f.d * f.d - a.d * a.d + r2 * r2 * L * L) / (2 * a.d * r2 * L);
    const b1 = (f.d * f.d - a.d * a.d - r2 * r2 * L * L) / (2 * f.d * r2 * L);
    const q0 = Math.log(-b0 + Math.sqrt(b0 * b0 + 1));
    const q1 = Math.log(-b1 + Math.sqrt(b1 * b1 + 1));
    S = (q1 - q0) / rho;
    en = u => {
      const s = rho * u * S + q0;
      const w = a.d * Math.cosh(q0) / Math.cosh(s);
      const avance = a.d / r2 * (Math.cosh(q0) * Math.tanh(s) - Math.sinh(q0));
      return [clamp(avance / L, 0, 1), w];
    };
  }
  const dur = ms ?? clamp(700 + S * 620 + Math.abs(dg) * 4, 700, 4600);
  const t0 = performance.now();
  destino = f;
  anim = t => {
    const u = clamp((t - t0) / dur, 0, 1);
    const e = u * u * u * (u * (u * 6 - 15) + 10);
    const [p, w] = en(e);
    V.x = a.x + (f.x - a.x) * p;
    V.z = a.z + (f.z - a.z) * p;
    V.d = u === 1 ? f.d : w;
    V.g = a.g + dg * e;
    V.i = a.i + (f.i - a.i) * e;
    if (u === 1) anim = null;
  };
}

// ---- puntero
const pt = new Map();                        // punteros activos: id -> [x, y]
let mvd = 0;                                 // píxeles recorridos: distingue clic de arrastre
let accion = null;                           // 'mover' | 'girar'
let gesto = null;                            // estado de dos dedos
let tMov = 0;

function anclaEn(px, py, tipo) {
  const p = pica(px, py);
  return p ? { px, py, x: p.x, y: p.y, z: p.z, tipo } : null;
}
function mueve(dx, dy) { // desplazamiento aproximado cuando el cursor apunta al cielo
  const k = V.d * .0011;
  const s = Math.sin(V.g * rad);
  const c = Math.cos(V.g * rad);
  V.x -= (dx * c + dy * s) * k;
  V.z -= (-dx * s + dy * c) * k;
}
lz.addEventListener('contextmenu', e => e.preventDefault());
lz.addEventListener('pointerdown', e => {
  if (Marcha.preso) return; // el ratón preso lo atiende control.js
  lz.setPointerCapture(e.pointerId);
  pt.set(e.pointerId, [e.clientX, e.clientY]);
  mvd = pt.size > 1 ? 99 : 0;
  detiene();
  document.activeElement?.blur?.();
  if (est.bici) return;
  accion = e.button === 2 || e.button === 1 || e.shiftKey || e.ctrlKey ? 'girar' : 'mover';
  gesto = null;
  if (pt.size === 2) {
    const [a, b] = [...pt.values()];
    const angulo = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const dist = Math.hypot(b[0] - a[0], b[1] - a[1]);
    gesto = { modo: null, a: [...a], b: [...b], dist, dist0: dist, angulo, angulo0: angulo, cy: (a[1] + b[1]) / 2 };
  } else if (accion === 'mover') ancla = anclaEn(e.clientX, e.clientY, 'arrastre');
  lz.classList.toggle('agarra', accion === 'mover');
});
const giroCorto = r => Math.atan2(Math.sin(r), Math.cos(r));
function dosDedos() {
  const [a, b] = [...pt.values()];
  const g = gesto;
  if (!g) return;
  const cx = (a[0] + b[0]) / 2;
  const cy = (a[1] + b[1]) / 2;
  const dist = Math.max(20, Math.hypot(b[0] - a[0], b[1] - a[1]));
  const angulo = Math.atan2(b[1] - a[1], b[0] - a[0]);
  if (!g.modo) {
    const ya = a[1] - g.a[1];
    const yb = b[1] - g.b[1];
    const abre = Math.abs(dist - g.dist0);
    const tuerce = Math.abs(giroCorto(angulo - g.angulo0));
    const juntos = ya * yb > 0 && Math.min(Math.abs(ya), Math.abs(yb)) > 7;
    if (juntos && abre < Math.abs(ya) * .7) g.modo = 'inclinar';
    else if (abre > 14 || tuerce > .1 || Math.abs(cx - (g.a[0] + g.b[0]) / 2) > 12) {
      g.modo = 'libre';
      ancla = anclaEn(cx, cy, 'dedos');
    } else return;
  } else if (g.modo === 'inclinar') meta.i += (cy - g.cy) * .28;
  else {
    V.d = clamp(V.d * g.dist / dist, LIM.dMin, LIM.dMax);
    V.g += giroCorto(angulo - g.angulo) / rad;
    if (ancla) {
      ancla.px = cx;
      ancla.py = cy;
    }
  }
  g.dist = dist;
  g.angulo = angulo;
  g.cy = cy;
}
lz.addEventListener('pointermove', e => {
  const p = pt.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p[0];
  const dy = e.clientY - p[1];
  mvd += Math.abs(dx) + Math.abs(dy);
  tMov = performance.now();
  pt.set(e.pointerId, [e.clientX, e.clientY]);
  if (est.bici) {
    miraCalle(dx, dy);
    return;
  }
  if (pt.size > 1) return; // dos dedos: se resuelve una vez por cuadro, en ponCam
  if (accion === 'girar') {
    meta.g -= dx * .28;
    meta.i += dy * .2;
  } else if (ancla) {
    ancla.px = e.clientX;
    ancla.py = e.clientY;
  } else mueve(dx, dy);
});
function suelta(e) {
  if (!pt.delete(e.pointerId)) return;
  lz.classList.remove('agarra');
  gesto = null;
  if (est.bici) return;
  const clic = e.type === 'pointerup' && mvd < 6 && e.button === 0 && accion === 'mover';
  if (pt.size === 1) { // queda un dedo: sigue moviendo desde donde está
    const [q] = pt.values();
    ancla = anclaEn(q[0], q[1], 'arrastre');
    accion = 'mover';
    vel.x = vel.z = 0;
    return;
  }
  ancla = null;
  if (clic || performance.now() - tMov > 70 || reducido) vel.x = vel.z = 0;
  else {
    const l = Math.hypot(vel.x, vel.z);
    const tope = V.d * 1.6;
    if (l > tope) {
      vel.x *= tope / l;
      vel.z *= tope / l;
    }
  }
  if (clic) toca(e.clientX, e.clientY);
}
lz.addEventListener('pointerup', suelta);
lz.addEventListener('pointercancel', suelta);
lz.addEventListener('dblclick', e => {
  if (est.bici) return;
  const p = pica(e.clientX, e.clientY);
  if (p) ir({ x: p.x, z: p.z, d: Math.max(90, V.d * .5) }, 900);
});
lz.addEventListener('wheel', e => {
  e.preventDefault();
  if (est.bici) return acercaCalle(clamp(e.deltaY * (e.deltaMode === 1 ? 30 : 1), -160, 160) * .0014);
  anim = null;
  deriva = 0;
  vel.x = vel.z = 0;
  if (est.vuelo) volar(false);
  const paso = clamp(e.deltaY * (e.deltaMode === 1 ? 30 : 1), -160, 160) * (e.ctrlKey ? .008 : .0017);
  meta.d = clamp(meta.d * Math.exp(paso), LIM.dMin, LIM.dMax);
  const mismo = ancla?.tipo === 'zoom' && Math.hypot(ancla.px - e.clientX, ancla.py - e.clientY) < 3;
  if (!mismo && !pt.size) ancla = anclaEn(e.clientX, e.clientY, 'zoom');
}, { passive: false });

// ---- teclado
const tec = new Set();
addEventListener('blur', () => tec.clear());
addEventListener('keydown', e => {
  if (e.key === 'Escape') return control.escapa() || escapa();
  const o = e.target;
  if (o.matches?.('input,select,textarea') && o.type !== 'checkbox') return;
  if (!$('cuadro').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (o.id === 'tirador' && /^(arrow|home|end)/.test(k)) return;
  if (k.startsWith('arrow')) e.preventDefault();
  if (teclaCalle(e, k)) {
    if (k === ' ') tec.add(k);
    return;
  }
  if (e.repeat) {
    tec.add(k);
    return;
  }
  tec.add(k);
  if (k === 'n') ir({ g: 0 }, 700);
  else if (k === 'v') cenital();
  else if (k === 'b') bici(true);
  else if (k === 'h' && !document.body.classList.contains('en-modal')) limpia();
  else if (k === '/') {
    e.preventDefault();
    abreBusqueda();
  }
});
addEventListener('keyup', e => {
  tec.delete(e.key.toLowerCase());
  if (e.key === 'Shift' || e.key === '=' || e.key === '-') { // «+» y «_» llegan con otro nombre si se suelta antes Mayús
    tec.delete('+');
    tec.delete('_');
  }
});
const cenital = () => ir({ i: vaA().i > 80 ? 32 : 89.5 }, 900);
const acerca = f => ir({ d: vaA().d * f }, 420);
const eje = (a, b, c, d) => (tec.has(a) || tec.has(b) ? 1 : 0) - (tec.has(c) || tec.has(d) ? 1 : 0);
function teclas(dt) {
  const f = eje('w', 'arrowup', 's', 'arrowdown');
  const l = eje('d', 'arrowright', 'a', 'arrowleft');
  const q = eje('q', 'q', 'e', 'e');
  const inc = eje('r', 'r', 'f', 'f');
  const zoom = eje('-', '_', '+', '=');
  if (!f && !l && !q && !inc && !zoom) return;
  anim = null;
  deriva = 0;
  if (est.vuelo) volar(false);
  if (f || l) {
    const v = V.d * .75 * (tec.has('shift') ? 2.4 : 1);
    const s = Math.sin(V.g * rad);
    const c = Math.cos(V.g * rad);
    const k = 1 - Math.exp(-dt * 9);
    vel.x += ((l * c - f * s) * v - vel.x) * k;
    vel.z += ((-l * s - f * c) * v - vel.z) * k;
  }
  meta.g += q * dt * 62;
  meta.i += inc * dt * 34;
  meta.d *= Math.exp(zoom * dt * 1.5);
}

// ---- vuelo automático: curva continua por lugares de la ciudad
// x, z, distancia, giro (sin saltos entre paradas), inclinación
const RUTA = [
  [1950, 250, 1500, 24, 30], [1703, 75, 420, 66, 27], [1900, 420, 520, 110, 24], [2180, 730, 380, 150, 24],
  [2636, -257, 720, 236, 15], [2300, 300, 1100, 290, 24], [1760, 1000, 620, 325, 22], [2390, 2200, 1050, 372, 24],
  [900, 700, 1900, 392, 27], [-3090, 60, 1050, 425, 23], [-400, 100, 2300, 410, 28]
];
const VUELTA = 360;                          // giro total al cerrar la ruta
let partida = null;
function volar(on) {
  if (on && est.bici) bici(false);
  if (on) cierraRecorrido?.();
  est.vuelo = on;
  vuelo = on ? 0 : null;
  partida = on ? { ...V } : null;
  anim = null;
  ancla = null;
  deriva = 0;
  $('bVuelo').setAttribute('aria-pressed', on);
}
function vuela(dt) {
  vuelo += dt / 12;
  const n = RUTA.length;
  const i = Math.floor(vuelo);
  const f = vuelo - i;
  const en = (k, j) => {
    const q = ((k % n) + n) % n;
    return RUTA[q][j] + (j === 3 ? Math.floor(k / n) * VUELTA : 0);
  };
  const curva = j => {
    const a = en(i - 1, j);
    const b = en(i, j);
    const c = en(i + 1, j);
    const d = en(i + 2, j);
    return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f);
  };
  const p = { x: curva(0), z: curva(1), d: Math.max(160, curva(2)), g: curva(3), i: clamp(curva(4), 9, 60) };
  const u = clamp(vuelo * 12 / 5, 0, 1);     // los primeros 5 s enlazan con la vista actual
  if (partida && u < 1) {
    const e = u * u * u * (u * (u * 6 - 15) + 10);
    const dg = ((p.g - partida.g) % 360 + 540) % 360 - 180;
    for (const k of ['x', 'z', 'i']) p[k] = partida[k] + (p[k] - partida[k]) * e;
    p.d = partida.d * Math.pow(p.d / partida.d, e);
    p.g = partida.g + dg * e;
  } else if (partida) partida = null;
  Object.assign(V, p);
}
