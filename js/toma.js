// Cámara de la calle: acompaña a quien camina o conduce, con peso propio y sin atravesar paredes.
// Toma.cuadro(dt) se llama una vez por cuadro, después de mover a quien juega. Lo que comparten otros módulos sigue en
// Marcha: cg (rumbo de la cámara), mx (mirada alrededor del vehículo), ci (inclinación), cd (distancia), cy (altura del pivote).
// Ángulos en grados: el rumbo g mira hacia (sen g, cos g) y crece hacia la izquierda.
'use strict';
const Toma = (() => {
const suaviza = (k, dt) => 1 - Math.exp(-dt * k);
const vuelta = g => ((g % 360) + 540) % 360 - 180;
const rampa = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const blando = (v, tope) => tope * Math.tanh(v / tope); // recorta sin escalón

// ---------------------------------------------------------------- paredes y techos cercanos
// Se juntan en listas al avanzar y las recorren todos los rayos del cuadro. La distancia sale exacta, sin saltos entre muestras.
const cerca = { x: 1e9, z: 1e9, y: 0, r: 0, t: -1, edad: 99, casas: [], muros: [], techos: [] };
let sello = 0;
function junta(x, z, y, r) {
  const E = Marcha.entorno, Q = cerca;
  if (E.t === Q.t && ++Q.edad < 20 && r <= Q.r && Math.abs(x - Q.x) + Math.abs(z - Q.z) < 1.2 && Math.abs(y - Q.y) < .6) return;
  r += .7; // con holgura, para no repetir el trabajo mientras la distancia crece
  Object.assign(Q, { x, z, y, r, t: E.t, edad: 0 });
  Q.casas.length = Q.muros.length = Q.techos.length = 0;
  sello++;
  const R = r + 1.6, C = E.CELDA, despues = est.juego || est.modo === 'despues';
  for (let i = Math.floor((x - R) / C); i <= Math.floor((x + R) / C); i++) for (let j = Math.floor((z - R) / C); j <= Math.floor((z + R) / C); j++) {
    const k = i * 8192 + j;
    for (const c of E.casas.get(k) || []) {
      if (c.sello === sello) continue;
      c.sello = sello;
      if (c.a0 > x + R || c.a1 < x - R || c.c0 > z + R || c.c1 < z - R || c.lote && E.abierto(c.b)) continue;
      c.techo = techoAhora(c.b, despues);
      Q.casas.push(c);
    }
    for (const m of E.muros.get(k) || []) {
      if (m.sello === sello) continue;
      m.sello = sello;
      if (m.y1 > y - 1.2 && m.y0 < y + R) Q.muros.push(m);
    }
    for (const t of E.pisos.get(k) || []) { // lo que cuelga por encima: tableros de puentes, marquesinas, placas
      if (t.sello === sello || t.lote) continue;
      t.sello = sello;
      if (t.ay + Math.max(0, t.by, t.cy) < y + .5 || t.ay + Math.min(0, t.by, t.cy) > y + R) continue;
      if (t.grueso === undefined) { // la triangulación es la cara de arriba: por debajo, un puente tiene losa y viga
        const h = ciudad.tableroEn(t.ax + (t.bx + t.cx) / 3, t.az + (t.bz + t.cz) / 3);
        t.grueso = h !== null && Math.abs(h - t.ay - (t.by + t.cy) / 3) < .8 ? 1.5 : .12;
      }
      Q.techos.push(t);
    }
  }
}
// Corte de un rayo con el triángulo a, a+u, a+v; 1e9 si no lo toca
function corta(ox, oy, oz, dx, dy, dz, ax, ay, az, ux, uy, uz, vx, vy, vz) {
  const px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz;
  if (Math.abs(det) < 1e-9) return 1e9;
  const tx = ox - ax, ty = oy - ay, tz = oz - az, u = (tx * px + ty * py + tz * pz) / det;
  if (u < -.001 || u > 1.001) return 1e9;
  const qx = ty * uz - tz * uy, qy = tz * ux - tx * uz, qz = tx * uy - ty * ux, v = (dx * qx + dy * qy + dz * qz) / det;
  if (v < -.001 || u + v > 1.001) return 1e9;
  const s = (vx * qx + vy * qy + vz * qz) / det;
  return s > 0 ? s : 1e9;
}
// Cuánto se puede alejar la cámara desde (ox, oy, oz) en la dirección unitaria d, hasta L metros, dejando aire con lo que tope
const AIRE = .26;
function alcance(ox, oy, oz, dx, dy, dz, L) {
  let t = L, aire = 0;
  for (const c of cerca.casas) {
    const x1 = ox + dx * t, z1 = oz + dz * t, p = c.p, n = p.length;
    if (Math.max(ox, x1) < c.a0 || Math.min(ox, x1) > c.a1 || Math.max(oz, z1) < c.c0 || Math.min(oz, z1) > c.c1) continue;
    for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
      const ax = p[j], az = p[j + 1], ex = p[i] - ax, ez = p[i + 1] - az, den = dx * ez - dz * ex;
      if (Math.abs(den) < 1e-9) continue;
      const wx = ax - ox, wz = az - oz, s = (wx * ez - wz * ex) / den, u = (wx * dz - wz * dx) / den;
      if (s < 0 || s >= t || u < 0 || u > 1) continue;
      const x = ox + dx * s, z = oz + dz * s, y = oy + dy * s, suelo = ciudad.suelo(x, z);
      if (y > Math.max(suelo + 1.4, c.techo + ciudad.cumbre(c.b, x + dx * .3, z + dz * .3)) + .25) continue;
      t = s;
      // más arriba de la primera planta sobresalen balcones, toldos y aleros
      aire = Math.min((AIRE + .55 * rampa(2.3, 3.1, y - suelo)) * Math.hypot(ex, ez) / Math.abs(den), .45 + .5 * rampa(2.3, 3.1, y - suelo));
    }
  }
  const x0 = Math.min(ox, ox + dx * L), x1 = Math.max(ox, ox + dx * L), z0 = Math.min(oz, oz + dz * L), z1 = Math.max(oz, oz + dz * L);
  for (const m of cerca.muros) {
    if (!m.t && (m.ax < x0 && m.bx < x0 || m.ax > x1 && m.bx > x1 || m.az < z0 && m.bz < z0 || m.az > z1 && m.bz > z1)) continue;
    let s;
    let paso = 1;
    if (m.t) {
      const [a, b, c] = m.t;
      s = corta(ox, oy, oz, dx, dy, dz, a[0], a[1], a[2], b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]);
      if (s >= t) continue;
      const ex = m.bx - m.ax, ez = m.bz - m.az;
      paso = Math.abs(dx * ez - dz * ex) / (Math.hypot(ex, ez) || 1);
    } else {
      const ex = m.bx - m.ax, ez = m.bz - m.az, den = dx * ez - dz * ex;
      if (Math.abs(den) < 1e-9) continue;
      const wx = m.ax - ox, wz = m.az - oz, u = (wx * dz - wz * dx) / den;
      s = (wx * ez - wz * ex) / den;
      if (s < 0 || s >= t || u < 0 || u > 1) continue;
      const y = oy + dy * s;
      if (m.y1 < y + .16 || m.y0 > y + .3) continue; // un murete que apenas roza la mirada no acerca la cámara
      paso = Math.abs(den) / Math.hypot(ex, ez);
    }
    t = s;
    aire = Math.min(AIRE / Math.max(paso, .01), .45);
  }
  for (const q of cerca.techos) {
    const s = corta(ox, oy, oz, dx, dy, dz, q.ax, q.ay - Math.min(q.grueso, Math.max(0, q.ay - oy - .4)), q.az, q.bx, q.by, q.bz, q.cx, q.cy, q.cz);
    if (s >= t) continue;
    t = s;
    aire = .4;
  }
  return Math.max(0, t - aire);
}
// Aparta la cámara de una pared que le queda al lado: se desliza por ella en vez de asomarse por dentro.
// Si alcanza a cruzarla, el empujón la devuelve a su lado y se apaga con la profundidad, para que no haya un salto de cara a cara.
const sitio = { x: 0, z: 0, d: 0, nx: 0, nz: 0, u: 0 };
const HONDO = .35;
function roce(ax, az, bx, bz) {
  const S = sitio, ex = bx - ax, ez = bz - az, u = clamp(((S.x - ax) * ex + (S.z - az) * ez) / (ex * ex + ez * ez || 1), 0, 1), px = S.x - ax - ex * u, pz = S.z - az - ez * u, q = px * px + pz * pz;
  if (q >= S.d || q < 1e-8) return false;
  S.d = q;
  S.nx = px;
  S.nz = pz;
  S.u = u;
  return true;
}
function aparta(x, y, z, r, qx, qz) {
  const S = sitio;
  S.x = x;
  S.z = z;
  for (let vez = 0; vez < 2; vez++) {
    S.d = HONDO * HONDO;
    let cruza = false;
    for (const c of cerca.casas) {
      if (S.x < c.a0 - r || S.x > c.a1 + r || S.z < c.c0 - r || S.z > c.c1 + r || y > c.techo + .3) continue;
      const p = c.p, n = p.length;
      let mejor = false, dentro = false;
      for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
        mejor = roce(p[j], p[j + 1], p[i], p[i + 1]) || mejor;
        if (p[i + 1] > S.z !== p[j + 1] > S.z && S.x < (p[j] - p[i]) * (S.z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) dentro = !dentro;
      }
      if (mejor) cruza = dentro;
    }
    for (const m of cerca.muros) {
      if (Math.min(m.ax, m.bx) > S.x + r || Math.max(m.ax, m.bx) < S.x - r || Math.min(m.az, m.bz) > S.z + r || Math.max(m.az, m.bz) < S.z - r) continue;
      const q = Marcha.entorno.franja(m, y - .15, y + .15);
      if (!q || !roce(q.ax, q.az, q.bx, q.bz)) continue;
      const ex = q.bx - q.ax, ez = q.bz - q.az;
      cruza = S.u > 0 && S.u < 1 && ((S.x - q.ax) * ez - (S.z - q.az) * ex) * ((qx - q.ax) * ez - (qz - q.az) * ex) < 0;
    }
    const l = Math.sqrt(S.d), empuja = cruza ? -(l + r * (1 - l / HONDO)) : r - l;
    if (l >= HONDO - 1e-4 || !cruza && empuja < 1e-4) break;
    S.x += S.nx / l * empuja;
    S.z += S.nz / l * empuja;
  }
}

// Desde el segundo piso sobresalen balcones, avisos y aires acondicionados: a esa altura la cámara va más separada de la fachada
const VUELO = 1.5, saliente = { x: 0, z: 0 };
function esquivaBalcones(x, y, z) {
  saliente.x = saliente.z = 0;
  const alto = rampa(2.05, 2.4, y - ciudad.suelo(x, z));
  if (alto <= 0) return;
  const S = sitio;
  S.x = x;
  S.z = z;
  S.d = VUELO * VUELO;
  let hay = false;
  for (const c of cerca.casas) {
    if (x < c.a0 - VUELO || x > c.a1 + VUELO || z < c.c0 - VUELO || z > c.c1 + VUELO || y > c.techo + .3) continue;
    const p = c.p, n = p.length;
    let mejor = false, dentro = false;
    for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
      mejor = roce(p[j], p[j + 1], p[i], p[i + 1]) || mejor;
      if (p[i + 1] > z !== p[j + 1] > z && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) dentro = !dentro;
    }
    if (dentro) return;
    hay = hay || mejor;
  }
  if (!hay) return;
  const l = Math.sqrt(S.d), q = (VUELO - l) / l * alto;
  saliente.x = S.nx * q;
  saliente.z = S.nz * q;
}
// La volqueta propia es más alta que la mirada. Si la cámara va a quedar entre el platón, a pie lo bordea por el lado
// de la persona; con la persona adelante, atrás o al timón, pasa por encima
const bordo = { x: 0, y: 0, z: 0 }, propia = { x: 0, y: 0, z: 0, s: 0, c: 1, medio: null };
function esquiva(v, x, y, z, qx, qz, lado) {
  const m = v.medio, a = m[0] + .4, l = m[1] + .4, alto = v.y + m[2] + .5, dx = x - v.x, dz = z - v.z;
  const la = dx * v.c - dz * v.s, hondo = l - Math.abs(dx * v.s + dz * v.c);
  if (Math.abs(la) >= a || hondo <= 0 || y >= alto) return;
  const suyo = (qx - v.x) * v.c - (qz - v.z) * v.s, k = Math.min(1, hondo / .8);
  if (!lado && Math.abs(suyo) > m[0]) lado = Math.sign(suyo);
  if (!lado) { bordo.y = (alto - y) * k; return; }
  const q = (lado * a - la) * k * Math.min(1, (alto - y) / .5);
  bordo.x = v.c * q;
  bordo.z = -v.s * q;
}
function bordea(x, y, z, qx, qz) {
  bordo.x = bordo.y = bordo.z = 0;
  if (est.andar === 'volqueta') {
    const g = B.g * rad;
    propia.x = B.x;
    propia.y = B.y;
    propia.z = B.z;
    propia.s = Math.sin(g);
    propia.c = Math.cos(g);
    propia.medio = Marcha.P.medio;
    esquiva(propia, x, y, z, qx, qz, 0);
  } else if (typeof Propios === 'object' && Propios.parqueados.volqueta) {
    const v = Propios.parqueados.volqueta, V = Propios.escena;
    esquiva(v, x, y, z, qx, qz, V && V.p === v ? V.lado : 0);
  }
}

// ---------------------------------------------------------------- estado
const K = {
  modo: null, vista: 0, atras: false,
  x: 0, z: 0, g: 0, v: 0,                    // de quien juega, en el cuadro anterior
  vx: 0, vz: 0, w: 0, aLon: 0, aLat: 0,      // velocidad (m/s), giro (grados/s) y aceleraciones medidas
  ux: 0, uz: 0, va: 0,                       // velocidad sin filtrar y rapidez con calma
  ex: 0, ez: 0, evx: 0, evz: 0,              // resorte: cuánto se queda o se adelanta la cámara
  wc: 0, guia: 0, roza: 0,                   // giro de la persecución, mirada hacia la curva
  an: 0, wm: 0,                              // ángulo de la cámara y su velocidad
  sigue: 0, vuelve: 0, prisa: 0, hombro: 0, h: 1, cuesta: 0, sube: 0, lib: 9, fino: 0, vd: 0, apx: 0, apz: 0, techo: 12, ox: 0, oy: 0, oz: 0,
  gx: 0, gy: 0, gz: 0, gr: 0, gvx: 0, gvy: 0, gvz: 0, gvr: 0, golpe: 0, tGolpe: 9, sacude: 0, // sacudida
  by: 0, bv: 0, cae: 0, aire: 0, ayer: 0,    // descenso al aterrizar
  cx: 0, cy: 0, cz: 0, cvx: 0, cvy: 0, cvz: 0, // cabeza, dentro del vehículo
  bus: 99, tBus: 0, cadaBus: 0, vela: 0, t: 0, holgura: 1, antes: false, dentro: false,
  viaje: 1, dura: .6,                        // viaje entre dos encuadres: 0 al empezar, 1 terminado
};
const pos = new THREE.Vector3(), giro = new THREE.Quaternion(), dPos = new THREE.Vector3(), dGiro = new THREE.Quaternion(), QUIETO = new THREE.Quaternion();
const _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _v = new THREE.Vector3();
let hayPose = false;

function empiezaDeCero() {
  Object.assign(K, { vx: 0, vz: 0, ux: 0, uz: 0, w: 0, aLon: 0, aLat: 0, ex: 0, ez: 0, evx: 0, evz: 0, wc: 0, guia: 0, wm: 0, sigue: 0, vuelve: 0, prisa: 0, h: 1, sube: 0, lib: 9, fino: 0, vd: 0, gx: 0, gy: 0, gz: 0, gr: 0, gvx: 0, gvy: 0, gvz: 0, gvr: 0, by: 0, bv: 0, cae: 0, aire: 0, ayer: 0, cx: 0, cy: 0, cz: 0, cvx: 0, cvy: 0, cvz: 0, bus: 99, tBus: 0, sacude: 0 });
  Object.assign(K, { x: B.x, z: B.z, g: B.g, v: B.v, va: B.v });
}
// Resorte amortiguado de una coordenada, en pasos cortos para que no dependa del ritmo del equipo
function resorte(nombre, vel, rigidez, freno, dt) {
  const n = Math.ceil(dt * 120), h = dt / n;
  let e = K[nombre], v = K[vel];
  for (let i = 0; i < n; i++) {
    v += (-rigidez * rigidez * e - 2 * freno * rigidez * v) * h;
    e += v * h;
  }
  K[nombre] = e;
  K[vel] = v;
}
function golpea(x, z, k) { // sacudida corta en la dirección del choque
  if (reducido || K.tGolpe < .12) return;
  K.tGolpe = 0;
  const l = Math.hypot(x, z) || 1, a = Marcha.cg * rad;
  K.gvx += x / l * k * 3.4;
  K.gvz += z / l * k * 3.4;
  K.gvy -= k * 1.7;
  K.gvr += Math.sign(x * Math.cos(a) - z * Math.sin(a) || 1) * k * 42;
}
// Mide el movimiento real de quien juega y lo que se siente en la cámara
function mide(dt, pie) {
  dt = Math.max(dt, .002);
  const dx = B.x - K.x, dz = B.z - K.z, crudaX = dx / dt, crudaZ = dz / dt;
  K.x = B.x;
  K.z = B.z;
  const w = vuelta(B.g - K.g) / dt, dv = B.v - K.v;
  K.g = B.g;
  K.v = B.v;
  K.t += dt;
  K.tGolpe += dt;
  if (Math.hypot(crudaX, crudaZ) > 45) return empiezaDeCero(); // cambió de lugar
  const f = suaviza(15, dt);
  K.vx += (crudaX - K.vx) * f;
  K.vz += (crudaZ - K.vz) * f;
  K.w += (clamp(w, -200, 200) - K.w) * suaviza(9, dt);
  K.va += (B.v - K.va) * suaviza(3.2, dt);
  K.aLon += (clamp(dv / dt, -14, 9) - K.aLon) * suaviza(8, dt);
  K.aLat += (clamp(B.v * K.w * rad, -11, 11) - K.aLat) * suaviza(9, dt);
  // la cámara conserva la velocidad que traía: se queda al arrancar y se adelanta al frenar
  K.evx -= crudaX - K.ux;
  K.evz -= crudaZ - K.uz;
  K.ux = crudaX;
  K.uz = crudaZ;
  resorte('ex', 'evx', pie ? 7 : 3.9, pie ? 1 : .85, dt);
  resorte('ez', 'evz', pie ? 7 : 3.9, pie ? 1 : .85, dt);
  // choques: lo que avise la conducción o, si no avisa, una pérdida brusca de velocidad
  const G = Marcha.golpeA, golpe = Marcha.golpe || 0, sac = Marcha.sacude || 0;
  if (golpe > K.golpe + .02) {
    if (G) golpea(-G.x, -G.z, clamp(G.k * 1.2, .06, 1)); // golpeA empuja al vehículo; la cámara sigue de largo
    else golpea(K.vx, K.vz, clamp(Math.abs(dv) / 9, .06, 1));
  } else if (G && sac > K.sacude + .05) K.bv -= reducido ? 0 : sac * 1.1; // cayó de un sardinel o de un salto
  K.golpe = golpe;
  if (Marcha.sacude > .01) Marcha.sacude *= 1 - suaviza(9, dt);
  K.sacude = Marcha.sacude || 0;
  resorte('gx', 'gvx', 27, .2, dt);
  resorte('gy', 'gvy', 27, .24, dt);
  resorte('gz', 'gvz', 27, .2, dt);
  resorte('gr', 'gvr', 22, .24, dt);
  // aterrizaje
  const cae = Marcha.cae || 0, aire = Math.max(0, Marcha.aire || 0);
  if (!reducido) {
    if (cae > K.cae + .05) K.bv -= cae * 4.2;
    else if (!pie && K.aire > .04 && aire < .01) K.bv -= clamp(-K.ayer * .45, 0, 2);
  }
  K.ayer = (aire - K.aire) / dt;
  K.aire = aire;
  K.cae = cae;
  resorte('by', 'bv', 15, .62, dt);
}

// ---------------------------------------------------------------- hacia dónde mira
function orientaPie(dt, primera) {
  // la mirada vuelve al frente muy despacio, solo si la persona no la está dirigiendo; con el ratón preso, casi nada
  const d = vuelta(B.g - Marcha.cg), a = Math.abs(d), manda = Marcha.preso || Mando.gamepad?.activo, espera = Marcha.preso ? 2.8 : 1;
  const quiere = Marcha.trance || Marcha.enfoca || Marcha.atras ? 0 : rampa(espera, espera + 1.2, Marcha.quietoRaton) * rampa(.5, 1.9, B.v) * (manda ? rampa(85, 45, a) : rampa(155, 110, a));
  K.sigue += (quiere - K.sigue) * suaviza(2.6, dt);
  Marcha.cg += blando(d * (primera ? 1.8 : 1.35), Marcha.preso ? 22 : 60) * K.sigue * dt;
}
function orientaRuedas(dt, primera) {
  const v = Math.abs(B.v), rapidez = Math.hypot(K.vx, K.vz);
  // al soltar el ratón, la vista regresa despacio detrás del vehículo
  const espera = Marcha.preso || Mando.gamepad?.activo ? 1.6 : 1.1, quiere = v > 1.2 && !Marcha.atras ? rampa(espera, espera + .8, Marcha.quietoRaton) : 0;
  K.vuelve += (quiere - K.vuelve) * suaviza(3, dt);
  const k = K.vuelve * dt;
  Marcha.mx = (Marcha.mx || 0) - blando((Marcha.mx || 0) * 2.3, 85) * k;
  Marcha.ci += blando(((primera ? Marcha.P.baja || 0 : Marcha.P.cam[2]) - Marcha.ci) * 1.6, 30) * k;
  if (primera) {
    Marcha.cg = B.g;
    K.wc = K.w;
    return;
  }
  // sigue hacia donde va de verdad y no solo hacia donde apunta: en un derrape se ve el costado
  const roza = B.v > 1.5 && rapidez > 1.5 ? clamp(vuelta(Math.atan2(K.vx, K.vz) / rad - B.g), -50, 50) * rampa(2, 7, rapidez) * .8 : 0;
  K.roza += (roza - K.roza) * suaviza(6, dt);
  const meta = B.g + K.roza, rig = 4.6 + v * .09, n = Math.ceil(dt * 120), h = dt / n;
  for (let i = 0; i < n; i++) {
    K.wc += (rig * rig * vuelta(meta - Marcha.cg) + 2 * rig * (K.w * .6 - K.wc)) * h;
    Marcha.cg += K.wc * h;
  }
}

// ---------------------------------------------------------------- distancia libre
const PASO = .075, ANTES = 9, DEMORA = .11; // instantes futuros que se miran, y lo que tarda el resorte en obedecer
const L = { x: 0, y: 0, z: 0, an: 0, s: 0, c: 1, D: 0, rapidez: 0, pase: 0, ahora: 0, pronto: 0 }; // el rayo del cuadro y su resultado
function haciaAtras(x, z, a, lado) {
  const s = Math.sin(a), c = Math.cos(a);
  return Math.min(L.D, alcance(x + c * lado, L.y, z - s * lado, s * L.c, L.s, c * L.c, L.D + .3));
}
function dentroDe(t) { // lo que cabrá en t segundos, si todo sigue como va
  const m = L.rapidez > .3 ? Math.min(L.rapidez * t, L.pase) / L.rapidez : 0;
  return haciaAtras(L.x + K.vx * m, L.z + K.vz * m, L.an + clamp(K.wm * t, -100, 100) * rad, 0);
}
// Distancia que cabe ahora y la que obliga lo que viene: se acerca desde antes, a un paso que no se nota, y así la pared nunca la sorprende
function libre(dt) {
  const D = L.D, c = haciaAtras(L.x, L.z, L.an, 0), i = haciaAtras(L.x, L.z, L.an, .27), d = haciaAtras(L.x, L.z, L.an, -.27);
  // un poste o una columna delgada no acerca la cámara, salvo que se quede tapando
  const delgado = c < D - .3 && Math.max(i, d) > D - .05;
  K.fino = delgado ? K.fino + dt : 0;
  L.ahora = L.pronto = delgado && K.fino < .4 ? Math.max(i, d) : Math.max(c, Math.min(i, d));
  L.rapidez = Math.hypot(K.vx, K.vz);
  if (Math.abs(K.wm) < 8 && L.rapidez < .6) return;
  L.pase = L.rapidez > .3 ? alcance(L.x, L.y, L.z, K.vx / L.rapidez, 0, K.vz / L.rapidez, L.rapidez * PASO * ANTES + .4) : 0;
  const ritmo = Math.max(5.5, D / (PASO * ANTES - DEMORA));
  let previa = 1e9;
  for (let n = 1; n <= ANTES; n++) {
    const t = n * PASO, f = dentroDe(t);
    // un estorbo que solo dura un instante es un poste: se deja pasar
    if (previa < D - .3 && f > D - .05 && n < ANTES) previa = 1e9;
    if (previa < 1e8) L.pronto = Math.min(L.pronto, previa + ritmo * Math.max(0, t - PASO - DEMORA));
    previa = f;
  }
  L.pronto = Math.min(L.pronto, previa + ritmo * Math.max(0, ANTES * PASO - DEMORA));
}
// Un bus o un camión parado justo detrás taparía la vista: la cámara se mete por delante de él, sin afán
const bus = { m: 99, s: 0, c: 1, D: 0, t0: 0, t1: 0 };
function franjaBus(o, d, q) {
  if (Math.abs(d) < 1e-6) {
    if (Math.abs(o) > q) bus.t1 = -1;
    return;
  }
  const p = (-q - o) / d, r = (q - o) / d;
  bus.t0 = Math.max(bus.t0, Math.min(p, r));
  bus.t1 = Math.min(bus.t1, Math.max(p, r));
}
function miraBus(cx, cz, vs, vc, l, a) {
  if (a < 1.05) return;
  const ox = B.x - cx, oz = B.z - cz;
  bus.t0 = 0;
  bus.t1 = bus.D + .5;
  franjaBus(ox * vs + oz * vc, bus.s * vs + bus.c * vc, l + .3);
  franjaBus(ox * vc - oz * vs, bus.s * vc - bus.c * vs, a + .3);
  if (bus.t0 < bus.t1 && bus.t0 > .5) bus.m = Math.min(bus.m, bus.t0);
}
function carroGrande(an, D, alto, dt) {
  if (--K.cadaBus > 0) return K.bus;
  K.cadaBus = 5;
  bus.m = 99;
  bus.s = Math.sin(an * rad);
  bus.c = Math.cos(an * rad);
  bus.D = D;
  if (alto < 3.2) ciudad.vehiculosCerca(B.x, B.z, D + 1, miraBus);
  K.tBus = bus.m < D ? K.tBus + 5 * dt : 0;
  K.bus = K.tBus > .35 ? Math.max(bus.m, Marcha.P.medio[1] + 1) : 99;
  return K.bus;
}

// ---------------------------------------------------------------- cuadro a cuadro
function cuadro(dt) {
  const P = Marcha.P, pie = est.andar === 'pie', primera = Marcha.vista === 2;
  Marcha.quietoRaton += dt;
  if (pt.size) Marcha.quietoRaton = 0;
  if (pt.size < 2) Marcha.pinza = 0;
  const atras = !!Marcha.atras, cambia = est.andar !== K.modo || Marcha.vista !== K.vista;
  // aparecer en otro sitio es un corte; pasar de un modo a otro ahí mismo, un viaje corto de la cámara
  const corte = !hayPose || Math.hypot(B.x - K.x, B.z - K.z) > (est.andar !== K.modo ? 14 : 3);
  if (corte || est.andar !== K.modo) empiezaDeCero();
  // la mirada se conserva al subir o al bajar: a pie es el rumbo mismo; en un vehículo, el giro a su alrededor
  if (pie && Marcha.mx) {
    Marcha.cg += Marcha.mx;
    Marcha.mx = 0;
  } else if (!pie && !corte && est.andar !== K.modo) {
    Marcha.mx = vuelta(Marcha.cg + (Marcha.mx || 0) - B.g);
    Marcha.cg = B.g;
  }
  const salta = corte || cambia || atras !== K.atras;
  K.modo = est.andar;
  K.vista = Marcha.vista;
  K.atras = atras;
  mide(dt, pie);
  if (pie) orientaPie(dt, primera);
  else orientaRuedas(dt, primera);
  if (primera) cuadroDentro(dt, P, Marcha.M, pie);
  else cuadroFuera(dt, P, pie, salta);
  // viaje: la diferencia con el encuadre anterior se deshace poco a poco
  if (corte || !cambia && atras !== K.antes) K.viaje = 1;
  else if (cambia && !reducido) {
    dPos.copy(pos).sub(cam.position);
    dGiro.copy(cam.quaternion).invert().multiply(giro);
    const l = dPos.length();
    K.viaje = l > 16 ? 1 : 0;
    K.dura = primera || K.dentro ? .32 : clamp(.42 + l * .055, .5, 1);
  }
  K.antes = atras;
  K.dentro = primera;
  if (K.viaje < 1) {
    if (!cambia) K.viaje = Math.min(1, K.viaje + dt / K.dura);
    const u = K.viaje, k = 1 - u * u * u * (u * (u * 6 - 15) + 10);
    cam.position.addScaledVector(dPos, k);
    cam.quaternion.multiply(_q.copy(QUIETO).slerp(dGiro, k));
  }
  pos.copy(cam.position);
  giro.copy(cam.quaternion);
  hayPose = true;
}

const ONDA = (t, a, b) => Math.sin(t * a) * .6 + Math.sin(t * b + 1.7) * .4;
function cuadroFuera(dt, P, pie, salta) {
  const v = Math.abs(B.v), M = Marcha.M, veloz = clamp(Math.abs(K.va) / 27.8, 0, 1.15), calma = reducido ? .25 : 1;
  const F = Marcha.foco;
  Marcha.fk += ((Marcha.enfoca ? 1 : 0) - Marcha.fk) * suaviza(4, dt);
  const fk = F ? Marcha.fk : 0, tr = Marcha.trance, tk = tr ? tr.tipo === 'sube' ? tr.k : tr.tipo === 'baja' ? 1 - tr.k : 0 : 0;
  K.prisa += ((pie ? rampa(2.8, 4.7, v) : 0) - K.prisa) * suaviza(3, dt);

  // ---- ángulos
  const yaw = atras180() + (pie ? Marcha.cg : Marcha.atras ? B.g : Marcha.cg + (Marcha.mx || 0)), an = yaw + 180, A = yaw * rad, sA = Math.sin(A), cA = Math.cos(A);
  const wm = salta ? 0 : clamp(vuelta(an - K.an) / Math.max(dt, .002), -500, 500);
  K.an = an;
  K.wm += (wm - K.wm) * suaviza(12, dt);
  // en las cuestas acompaña la pendiente: baja al subir y se levanta al bajar
  const E = Marcha.entorno, alto = Marcha.piso + .4, lejos = pie ? 1.8 : P.medio[1] + .6;
  const pend = pie ? Math.atan2(E.piso(B.x + sA * lejos, B.z + cA * lejos, alto, .8) - E.piso(B.x - sA * lejos, B.z - cA * lejos, alto, .8), 2 * lejos) / rad : B.cabeceo / rad * Math.cos((yaw - B.g) * rad);
  K.cuesta += (clamp(pend, -16, 16) * .8 - K.cuesta) * (salta ? 1 : suaviza(pie ? 2.2 : 3, dt));
  const reversa = pie ? 0 : rampa(-.6, -2.5, K.va);
  const mira = Marcha.atras ? (pie ? 6 : 9) : Marcha.ci;
  // mirando hacia arriba, la cámara casi no baja: gira ella, y así se ven las fachadas
  let inc = mira - K.cuesta - veloz * 3.4 + reversa * 5 + tk * 3 + Marcha.alza;
  let ve = inc - Marcha.alza * .15;
  if (inc < 3) inc = 3 + (inc - 3) * .5;

  // ---- distancia deseada
  // en el teléfono la figura se ve completa y por encima de los botones
  const vertical = innerHeight > innerWidth, aire = !tacto.on ? 1 : !vertical ? 1.14 : pie ? 1.12 : 1.24, junto = Marcha.vista === 1 ? .66 : 1;
  const arriba = rampa(4, -34, mira) * .34;
  // al subir o bajar se abre desde ya hacia la distancia de ese vehículo
  const suyo = tk && (tr.modo || typeof Propios === 'object' && Propios.escena?.p.modo), dVeh = suyo ? Marcha.modos[suyo].cam[0] : P.cam[0] * 1.35;
  // de un vehículo largo no se acerca hasta que la persona sale a un lado, y se aleja apenas empieza a subir
  const tl = dVeh > 8 ? rampa(0, .6, tk) : tk;
  const D = (P.cam[0] + (dVeh - P.cam[0]) * tl) * junto * aire * Marcha.zoom * (1 - arriba) * (pie ? 1 + K.prisa * .15 : 1 - veloz * .05 + reversa * .06);

  // ---- bajo un puente o una marquesina la cámara baja, en vez de pegarse a la figura
  const cabeza = cerca.techos.length ? Math.min(D, sobre(0), sobre(D * .5), sobre(D)) : D;
  K.techo = salta ? cabeza : Math.min(D, K.techo + (cabeza - K.techo) * suaviza(cabeza < K.techo ? 5 : 2, dt));
  const tope = Math.asin(clamp((K.techo - .1) / D, -.1, 1)) / rad;
  if (inc > tope) {
    ve -= inc - tope;
    inc = tope;
  }
  inc = clamp(inc, -20, 80);
  const sI = Math.sin(inc * rad), cI = Math.cos(inc * rad);

  // ---- pivote: altura filtrada (acompaña la subida y no los sardineles), hombro y resorte
  const vuela = K.aire > .01 ? Math.max(0, K.aire * .6 - Math.max(0, B.y - Marcha.piso)) : 0, py = B.y + vuela + P.cam[1] - K.prisa * .07;
  Marcha.cy = salta || Math.abs(py - Marcha.cy) > 4 ? py : Marcha.cy + (Marcha.subida || 0) * dt * .75 + (py - Marcha.cy) * suaviza(7, dt);
  const quiereH = pie ? (Marcha.vista === 1 ? .46 : .40) * (!tacto.on ? 1 : vertical ? .4 : .85) * (1 - fk) * (1 - tk) * (Marcha.atras ? .5 : 1) : 0;
  K.hombro = salta ? quiereH : K.hombro + (quiereH - K.hombro) * suaviza(3.5, dt);
  const lon = blando((K.ex * sA + K.ez * cA) * calma, pie ? .5 : 1.15), lat = blando((-K.ex * cA + K.ez * sA) * calma, .6) * (pie ? .55 : .3) + K.hombro;
  // (sA, cA) es el frente de la cámara y (-cA, sA) su derecha
  const hx = -cA * lat, hz = sA * lat;
  junta(B.x, B.z, Marcha.cy, D + 1.2);
  const l = Math.hypot(hx, hz), cabe = l > .01 ? clamp((alcance(B.x, Marcha.cy, B.z, hx / l, 0, hz / l, l + .5) - .04) / l, 0, 1) : 1;
  K.h = salta ? cabe : K.h + (cabe - K.h) * suaviza(cabe < K.h ? 13 : 3, dt);
  const qx = B.x + hx * K.h, qz = B.z + hz * K.h;

  // ---- lo que cabe hasta la pared
  const Dq = Math.max(.6, D + Math.max(0, -lon));
  L.x = qx;
  L.y = Marcha.cy;
  L.z = qz;
  L.an = an * rad;
  L.s = sI;
  L.c = cI;
  L.D = Dq;
  libre(dt);
  const ahora = L.ahora, holgada = ahora > Dq - .02;
  let meta = Math.min(D, ahora, L.pronto);
  if (D > 3) meta = Math.min(meta, Math.max(1.4, carroGrande(an, Dq, Marcha.cy + sI * Dq - B.y, dt)));
  meta = Math.max(.3, meta);
  if (salta) {
    Marcha.cd = Math.max(.3, Math.min(D, ahora));
    K.vd = 0;
    K.lib = 9;
  } else {
    // se acerca con prontitud y se aleja con calma, siempre sin quiebres
    K.lib = meta < Marcha.cd - .02 ? 0 : K.lib + dt;
    const w = meta < Marcha.cd ? 17 : (suyo && dVeh > 8 ? 7 : 3.4) * rampa(0, .5, K.lib), n = Math.ceil(dt * 120), h = dt / n;
    let cd = Marcha.cd, vd = K.vd;
    for (let i = 0; i < n; i++) {
      vd += (w * w * (meta - cd) - 2 * Math.max(w, 7) * vd) * h;
      cd += vd * h;
    }
    // lo que apareció sin aviso: se corrige rápido, no de un cuadro a otro
    if (cd > ahora + .12) cd -= Math.min(cd - ahora - .12, 7 * dt);
    Marcha.cd = Math.max(.3, cd, Marcha.cd - 14.5 * dt);
    K.vd = vd;
  }
  // el resorte estira la distancia al arrancar, si hay campo, y la encoge al frenar
  K.holgura = salta ? +holgada : K.holgura + (holgada - K.holgura) * suaviza(holgada ? 3 : 12, dt);
  const cd = Math.max(.3, Marcha.cd - (lon < 0 ? lon * K.holgura : lon));
  // con una pared detrás, sube un poco para seguir viendo; si es alta y está pegada a la espalda, subir no ayuda
  let falta = clamp(1 - Marcha.cd / Dq, 0, 1);
  if (falta > .15) {
    const s = clamp(mira + 34, 0, 76) * rad;
    if (alcance(qx, Marcha.cy, qz, -sA * Math.cos(s), Math.sin(s), -cA * Math.cos(s), Dq) < Marcha.cd + .5) falta = 0;
  }
  Marcha.alza += (falta * falta * (pie ? 26 : 40) - Marcha.alza) * suaviza(2, dt);

  // ---- sitio de la cámara
  let x = qx - sA * cI * cd, y = Marcha.cy + sI * cd, z = qz - cA * cI * cd;
  aparta(x, y, z, .24, qx, qz);
  const ap = salta ? 1 : suaviza(18, dt);
  K.apx += (sitio.x - x - K.apx) * ap;
  K.apz += (sitio.z - z - K.apz) * ap;
  x += K.apx;
  z += K.apz;
  esquivaBalcones(x, y, z);
  bordea(x, y, z, qx, qz);
  const bo = salta ? 1 : suaviza(9, dt);
  K.ox += (bordo.x + saliente.x - K.ox) * bo;
  K.oy += (bordo.y - K.oy) * bo;
  K.oz += (bordo.z + saliente.z - K.oz) * bo;
  x += K.ox;
  y += K.oy;
  z += K.oz;
  // no se entierra: el piso la levanta sin escalones
  let piso = E.piso(x, z, Marcha.cy + 1, 0) + .36;
  const techo = ciudad.edificioEn(x, z);
  if (techo >= 0 && y > ciudad.alt[techo] - .3 && !ciudad.pasable(techo)) piso = Math.max(piso, techoAhora(techo, true) + ciudad.cumbre(techo, x, z) + .5);
  const empuja = Math.max(0, piso - y);
  K.sube = salta ? empuja : K.sube + (empuja - K.sube) * suaviza(empuja > K.sube ? 18 : 5, dt);
  y += K.sube;

  // ---- hacia la curva
  const guia = pie || Marcha.atras || B.v < .5 ? 0 : blando((K.w * .12 + (B.volante || 0) / rad * .12 * rampa(1, 6, v)) * Math.max(0, Math.cos((Marcha.mx || 0) * rad)), 11) * calma;
  K.guia += (guia - K.guia) * suaviza(3.4, dt);

  // ---- detalles: respiración, paso, piso áspero, choque y aterrizaje
  let mueveX = 0, mueveY = K.by + K.gy, cabeceo = 0, ladeo = K.gr;
  if (!reducido) {
    const T = K.t, quieta = pie ? 1 - rampa(.2, 1.4, v) : 0, vibra = pie ? 0 : aspereza(v), f = (M.fase || 0) * Math.PI * 2, s = K.prisa;
    mueveY += Math.sin(T * 1.55) * .006 * quieta + Math.cos(f * 2) * .017 * s + ONDA(T, 71, 103) * .013 * vibra;
    mueveX += Math.sin(T * .83 + 1) * .005 * quieta + Math.sin(f) * .016 * s + ONDA(T, 59, 89) * .008 * vibra;
    cabeceo += Math.sin(T * 1.55 + .8) * .05 * quieta + Math.cos(f * 2 + .6) * .14 * s + ONDA(T, 83, 61) * .07 * vibra;
    ladeo += Math.sin(f) * .22 * s;
    // el horizonte queda casi quieto: solo acompaña una parte de la inclinación de la moto
    ladeo -= (B.incl || 0) / rad * (pie ? 0 : .15) * Math.cos((yaw - B.g) * rad);
  }
  cam.position.set(x - cA * mueveX + K.gx, y + mueveY, z + sA * mueveX + K.gz);

  // ---- hacia dónde apunta
  let gira = yaw + K.guia, baja = ve - (pie ? 0 : 1.6) + Math.atan(K.sube / Math.max(1.4, cd)) / rad;
  if (fk > .001) { // en un diálogo se mira entre los dos, y las figuras suben por encima del panel
    const mx = B.x + (F.x - B.x) * .5 * fk - x, mz = B.z + (F.z - B.z) * .5 * fk - z;
    gira += vuelta(Math.atan2(mx, mz) / rad - gira) * fk;
    baja += F.baja / rad * fk;
  }
  Marcha.sube = (Marcha.sube || 0) + ((!tacto.on ? 0 : vertical ? .10 : .035) - (Marcha.sube || 0)) * suaviza(4, dt);
  baja += Marcha.sube / rad * (1 - fk);
  _e.set(clamp(-(baja + cabeceo), -85, 80) * rad, (gira + 180) * rad, ladeo * rad, 'YXZ');
  cam.quaternion.setFromEuler(_e);

  desvanece(dt, pie, P);
  const s = Math.pow(veloz, 1.15) * 16 * ABRE;
  lente(P.cam[3] + (pie ? K.prisa * 5 * ABRE : s + (reducido ? 0 : clamp(K.aLon, -5, 5) * .3)), dt, pie ? 2.4 : 2);
}
// Aire libre por encima del pivote, a d metros hacia la cámara
function sobre(d) {
  const a = K.an * rad;
  return alcance(B.x + Math.sin(a) * d, Marcha.cy, B.z + Math.cos(a) * d, 0, 1, 0, 12);
}
const atras180 = () => Marcha.atras ? 180 : 0;
// Piso áspero o mucha velocidad. Si la conducción no lo mide, se estima
function aspereza(v) {
  if (Marcha.vibra !== undefined) return clamp(Marcha.vibra + (Marcha.desliza || 0) * .3, 0, 1);
  return clamp(v / 16.7, 0, 1.2) ** 2 * .22;
}
// Muy cerca, la figura se deshace en puntos en vez de tapar; pegada a la cámara no se dibuja
function desvanece(dt, pie, P) {
  const c = cam.position, dx = c.x - B.x, dz = c.z - B.z;
  let tapa;
  if (pie) {
    const d = Math.hypot(dx, dz, Math.max(0, c.y - B.y - 1.75)), J = ciudad.gentio?.J, quiere = clamp((1.15 - d) / .7, 0, .82);
    K.vela += (quiere - K.vela) * suaviza(12, dt);
    tapa = d < (Marcha.M.conPersona ? .36 : .8);
    if (J && Marcha.M.conPersona && K.vela > .02) J.vela = K.vela + Math.min(.06, dt) / .4; // personas.js le resta ese paso antes de dibujar
  } else {
    const s = Math.sin(B.g * rad), k = Math.cos(B.g * rad);
    tapa = Math.abs(dx * s + dz * k) < P.medio[1] + .2 && Math.abs(dx * k - dz * s) < P.medio[0] + .25 && c.y - B.y < P.medio[2] + .25;
  }
  if (tapa !== !!Marcha.oculta) {
    Marcha.oculta = tapa;
    Marcha.muestra();
  }
}

// ---------------------------------------------------------------- primera persona
const ALZA = .5;
function cuadroDentro(dt, P, M, pie) {
  const v = Math.abs(B.v), veloz = clamp(v / 27.8, 0, 1.15);
  if (Marcha.oculta) {
    Marcha.oculta = false;
    Marcha.muestra();
  }
  K.an = Marcha.cg + (Marcha.mx || 0) + 180;
  K.wm = 0;
  if (pie) {
    K.prisa += (rampa(2.8, 4.7, v) - K.prisa) * suaviza(3, dt);
    const s = reducido ? 0 : Math.min(1, v / 2) * .016 + K.prisa * .016, f = (M.fase || 0) * Math.PI * 2, quieta = reducido ? 0 : 1 - rampa(.2, 1.4, v);
    const vuela = K.aire > .01 ? Math.max(0, K.aire - Math.max(0, B.y - Marcha.piso)) : 0, py = B.y + vuela;
    Marcha.cy = Math.abs(py - Marcha.cy) > 3 ? py : Marcha.cy + (Marcha.subida || 0) * dt * .8 + (py - Marcha.cy) * suaviza(9, dt);
    const a = (Marcha.cg + atras180()) * rad, x = Math.sin(f) * s * .8;
    cam.position.set(B.x - Math.cos(a) * x, Marcha.cy + 1.62 + Math.cos(f * 2) * s + Math.sin(K.t * 1.55) * .004 * quieta + K.by, B.z + Math.sin(a) * x);
    _e.set(-(Marcha.ci + Math.sin(K.t * 1.55 + .8) * .06 * quieta) * rad, a + Math.PI, (Math.sin(f) * .25 * K.prisa * (reducido ? 0 : 1) + K.gr) * rad, 'YXZ');
    cam.quaternion.setFromEuler(_e);
    return lente(62 + K.prisa * 5 * ABRE, dt, 2.4);
  }
  const dos = P.medio[0] < .5, ojo = M.ojo || (est.andar === 'moto' ? OJO_MOTO : OJO_BICI);
  // la cabeza tiene peso: se va hacia afuera en las curvas, atrás al acelerar y adelante al frenar
  const calma = reducido ? 0 : 1, aLon = clamp(Number.isFinite(Marcha.aLon) ? Marcha.aLon : K.aLon, -9, 6), aLat = clamp(Number.isFinite(Marcha.aLat) ? Math.abs(Marcha.aLat) * Math.sign(K.aLat) : K.aLat, -9, 9);
  const vibra = reducido ? 0 : aspereza(v), T = K.t, rig = 11;
  K.cvx += (-aLat * .010 * (dos ? .4 : 1) * calma) * rig * rig * dt;
  K.cvz += (-aLon * .011 * calma) * rig * rig * dt;
  K.cvy += -Math.abs(aLon) * .0012 * calma * rig * rig * dt;
  resorte('cx', 'cvx', rig, .62, dt);
  resorte('cy', 'cvy', rig, .62, dt);
  resorte('cz', 'cvz', rig, .62, dt);
  _v.set(ojo[0] + clamp(K.cx, -.09, .09), ojo[1] + K.cy + K.by * .5 + K.gy * .4 + ONDA(T, 71, 103) * .004 * vibra, ojo[2] + clamp(K.cz, -.10, .11) + (Marcha.alto || 0) * .15);
  if (Marcha.atras) _v.set(0, P.medio[2] * .82, -P.medio[1] - .1); // hacia atrás se mira desde la cola del vehículo
  M.g.updateMatrixWorld();
  _v.applyMatrix4((M.cuerpo && P.medio[0] > .5 ? M.cuerpo : M.g).matrixWorld);
  cam.position.copy(_v);
  // con el teléfono vertical, en dos ruedas, la mirada sube para que se vea la calle y no el tanque
  Marcha.alto = (Marcha.alto || 0) + ((tacto.on && innerHeight > innerWidth && dos ? 1 : 0) - (Marcha.alto || 0)) * suaviza(5, dt);
  // mira hacia donde va la curva, salvo que la persona esté mirando a otro lado
  const guia = B.v < .5 ? 0 : blando(K.w * .17 + (B.volante || 0) / rad * .20 * rampa(1, 5, v), dos ? 15 : 13) * Math.max(0, Math.cos((Marcha.mx || 0) * rad)) * (reducido ? .3 : 1);
  K.guia += (guia - K.guia) * suaviza(4, dt);
  if (Marcha.atras) _e.set(-6 * rad, 0, 0, 'YXZ');
  else _e.set((Marcha.alto * P.baja * ALZA - Marcha.ci + K.cz * 14 + ONDA(T, 83, 61) * .05 * vibra) * rad, Math.PI + ((Marcha.mx || 0) + K.guia) * rad, 0, 'YXZ');
  _q.setFromEuler(_e);
  // la vista acompaña la pendiente completa y solo parte de la inclinación; la cabeza se ladea un poco hacia adentro de la curva
  _e.set(-B.cabeceo * .9, B.g * rad, (B.ladeo || 0) * .55 + (B.incl || 0) * (reducido ? .2 : .48) + (K.cx * 22 + K.gr * .5) * rad, 'YXZ');
  cam.quaternion.setFromEuler(_e).multiply(_q);
  lente(66 + Math.pow(veloz, 1.15) * 11 * ABRE, dt, 2);
}
const OJO_MOTO = [0, 1.53, -.12], OJO_BICI = [0, 1.60, -.06];

const ABRE = reducido ? .35 : 1; // con menos movimiento, el lente casi no cambia con la velocidad
function lente(fov, dt, ritmo = 3) {
  const angosta = innerWidth / innerHeight < .8 ? 1.18 : 1;
  cam.fov += (fov * angosta - cam.fov) * suaviza(ritmo, dt);
}

addEventListener('andar', e => { if (!e.detail.modo) hayPose = false; }); // salió a la vista del mapa
return { cuadro, estado: K, alcance };
})();
