// Física de los vehículos propios: llantas, caja de cambios, inclinación de las dos ruedas, choques y suspensión.
// Sin escena ni controles: andar.js la alimenta y la pinta. Todo va por unidad de masa (m/s²) y en el marco del vehículo:
// u hacia adelante, w hacia la izquierda, r giro propio en rad/s (positivo hacia la izquierda, como B.g y B.volante).
'use strict';
const Manejo = (() => {
  const G = 9.81;
  const mide = (v, a, b) => v < a ? a : v > b ? b : v;
  const hacia = (k, h) => 1 - Math.exp(-k * h);
  const rampa = (v, a, b) => { const t = mide((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // eje: distancia entre ejes; atras: del centro al eje trasero; alto: centro de gravedad; giro2: radio de giro al cuadrado.
  // agarre, rigD, rigT, forma: curva de las llantas (delantera y trasera). motriz: parte de la fuerza que va adelante.
  // acel y pot: empuje en primera y potencia por kilo; cambios: velocidad a la que sube cada marcha; corte: lo que tarda el cambio.
  // freno y reparto (parte delantera); lat: aceleración lateral a la que apunta el timón a fondo.
  // muelle: { w: frecuencia, z: amortiguación, cab2, lad2: radios de giro², hc, hl: brazos de cabeceo y balanceo, baja, sube: recorridos }
  const FICHA = {
    carro: { masa: 1180, eje: 2.70, atras: 1.34, alto: .54, giro2: 1.95, agarre: 1.04, rigD: 9.5, rigT: 12, forma: 1.42, motriz: .15, acel: 4.5, pot: 52, arranca: 1.95, cambios: [5.2, 9.6, 15.4, 22, 40], corte: .17, freno: 8.3, reparto: .64, lat: 8.3, viento: .0011, max: 16.9, prisa: 28.1, reversa: 5, giro: 34,
      ruedas: [[-.762, 1.36], [.762, 1.36], [-.762, -1.34], [.762, -1.34]], muelle: { w: 9.2, z: .36, cab2: 1.45, lad2: .36, hc: .95, hl: .40, baja: .085, sube: .085 } },
    volqueta: { masa: 7600, carga: 6200, eje: 3.70, atras: 1.72, alto: 1.15, giro2: 3.6, agarre: .86, rigD: 8.5, rigT: 11, forma: 1.40, motriz: 0, acel: 2.8, pot: 22, arranca: 1.2, cambios: [2.4, 4.8, 8, 12.2, 30], corte: .42, freno: 7.1, reparto: .58, lat: 4.9, viento: .0014, max: 12.7, prisa: 18.3, reversa: 3.2, giro: 37,
      ruedas: [[-.96, 1.98], [.96, 1.98], [-.84, -1.72], [.84, -1.72]], muelle: { w: 8.2, z: .34, cab2: 3.2, lad2: .75, hc: 1.6, hl: .62, baja: .10, sube: .10 } },
    moto: { masa: 215, eje: 1.31, atras: .62, alto: .62, giro2: .42, agarre: 1.06, rigD: 11, rigT: 14, forma: 1.35, motriz: 0, acel: 5.4, pot: 70, arranca: 1.45, cambios: [5.6, 10, 15.2, 21.5, 40], corte: .11, freno: 8.9, reparto: .66, lat: 7.8, viento: .0016, max: 16.9, prisa: 28.1, reversa: 1.6, giro: 36,
      ruedas: [[0, .69], [0, -.62]], inclina: { w: 7.4, z: .82, tope: .74, contra: .085 }, muelle: { w: 10.5, z: .34, cab2: .62, lad2: 1, hc: .40, hl: 0, baja: .07, sube: .10 }, caballito: .15 },
    bici: { masa: 86, eje: 1.04, atras: .5, alto: .95, giro2: .22, agarre: .92, rigD: 12, rigT: 15, forma: 1.35, motriz: 0, acel: 3, pot: 13, arranca: 1.3, cambios: [60], corte: 0, freno: 5.6, reparto: .6, lat: 5.6, viento: .0042, max: 7.7, prisa: 10.8, reversa: 1.2, giro: 38,
      ruedas: [[0, .54], [0, -.5]], inclina: { w: 7.8, z: .85, tope: .52, contra: .07 }, muelle: { w: 13, z: .55, cab2: .5, lad2: 1, hc: .10, hl: 0, baja: .03, sube: .04 }, caballito: 0 },
  };
  for (const F of Object.values(FICHA)) F.n = F.ruedas.length;

  function nuevo() {
    return { u: 0, w: 0, r: 0, delta: 0, timon: 0, lean: 0, vlean: 0, aLon: 0, aLat: 0, pedal: 0, gas: 0, marcha: 1, rpm: 0, corte: 0, sinMano: 9,
      patina: 0, bloquea: 0, desliza: 0, deslizaD: 0, deslizaT: 0, beta: 0, apoyoD: 1, apoyoT: 1,
      // suspensión
      Y: 0, vY: 0, cab: 0, vcab: 0, lad: 0, vlad: 0, h: new Float64Array(4), hv: new Float64Array(4), va: new Float64Array(4), carga: new Float64Array(4), aire: 0, vuela: 0, cae: 0, salto: 0, saltoV: 0, tope: 0 };
  }
  function para(S) {
    S.u = S.w = S.r = S.delta = S.timon = S.lean = S.vlean = S.aLon = S.aLat = S.pedal = S.gas = S.corte = S.patina = S.bloquea = S.desliza = S.deslizaD = S.deslizaT = S.beta = S.salto = S.saltoV = 0;
    S.marcha = 1;
  }

  // Empuje del motor (m/s²) con caja automática: entre marcha y marcha la fuerza se corta un instante
  function motor(S, F, gas, prisa, peso, h) {
    const c = F.cambios, v = Math.abs(S.u);
    if (S.corte > 0) S.corte -= h;
    else if (S.u >= 0) {
      const tope = c[S.marcha - 1] * (prisa ? 1.08 : .92 + gas * .08);
      if (v > tope && S.marcha < c.length) { S.marcha++; if (gas > .3) S.corte = F.corte; }
      else if (S.marcha > 1 && v < c[S.marcha - 2] * (prisa && gas > .5 ? .86 : .70)) S.marcha--;
    } else S.marcha = 1;
    const a = S.marcha > 1 ? c[S.marcha - 2] * .55 : 0, b = c[S.marcha - 1], rpm = mide((v - a) / (b - a), 0, 1.1);
    S.rpm += (Math.max(rpm, S.patina * .9) - S.rpm) * hacia(S.corte > 0 ? 9 : 14, h);
    if (S.corte > 0) return 0;
    const brio = prisa ? 1 + (F.arranca - 1) * (1 - rampa(v, 2, 9)) : 1;
    return gas * Math.min(F.acel * brio, F.pot / Math.max(v, 1)) * (.90 + .30 * rpm * (1.15 - rpm)) * peso;
  }

  // Un subpaso de h segundos (≤ 1/120). m: { gas, freno: 0..1, atras, mano, delta: ángulo pedido (rad), mu, arrastre, pend, tope, prisa, peso, clava, ayuda }
  function paso(S, F, m, h) {
    const L = F.eje, b = F.atras, a = L - b, V = Math.hypot(S.u, S.w), vuela = S.aire > 0;
    S.sinMano = m.mano ? 0 : S.sinMano + h;
    S.gas += (m.gas - S.gas) * hacia(9, h);
    S.pedal += (m.freno - S.pedal) * hacia(m.freno > S.pedal ? 16 : 22, h);

    // ---- timón: lo pedido, más un contravolante suave cuando la cola se va
    const bt = V > 1.5 && S.u > 0 ? Math.atan2(S.w - b * S.r, S.u) : 0, exceso = bt - mide(bt, -.075, .075), contra = exceso * (m.mano ? .55 : .9) * rampa(V, 3, 7);
    if (F.inclina) inclina(S, F, m, contra, h);
    else {
      const giro = F.giro * .0174533;
      S.delta += (mide(m.delta + contra, -giro, giro) - S.delta) * hacia(13, h);
      S.timon = S.delta;
    }

    // ---- fuerzas a lo largo
    const pide = m.atras ? -F.acel * .6 * m.atras * (S.u > -F.reversa ? 1 : 0) : motor(S, F, S.gas * mide((m.tope - S.u) / .8, 0, 1), m.prisa, m.peso, h);
    const quieto = Math.abs(S.u) < .3 && !m.gas && !m.atras;
    // sin acelerar, el motor retiene; por encima del tope vuelve a él poco a poco
    let roza = .12 + F.viento * V * V + m.arrastre + (m.gas || m.atras ? 0 : .42 + .055 * V);
    if (!m.gas && !m.atras && S.u < 0) roza += 1.3; // rodando hacia atrás sin pedirlo, se detiene solo
    if (S.u > m.tope + .3) roza += Math.min(2.6, .5 + (S.u - m.tope) * .30);
    const freno = S.pedal * F.freno;
    let ax = 0, ay = 0, dr = 0;
    if (vuela) { ax = -F.viento * V * V * Math.sign(S.u); dr = -S.r * .6; S.patina += (S.gas * .8 - S.patina) * hacia(6, h); S.bloquea = 0; }
    else {
      const mu = F.agarre * m.mu, pasa = mide(S.aLon, -11, 11) * F.alto / L * (S.aLon < 0 ? .5 : 1), // al frenar se suaviza: el carro mete la punta sin trompear
         Nd = Math.max(1, G * b / L - pasa) * Math.max(.02, S.apoyoD), Nt = Math.max(1, G * a / L + pasa) * Math.max(.02, S.apoyoT);
      // delantera
      const c = Math.cos(S.delta), s = Math.sin(S.delta), vfy = S.w + a * S.r, lx = c * S.u + s * vfy, ly = c * vfy - s * S.u, av = Math.atan2(ly, Math.abs(lx) + .4), sx = lx < 0 ? -1 : 1;
      const giraD = Math.min(1, Math.abs(lx) * 4);
      let fd = pide * F.motriz - sx * freno * F.reparto * giraD;
      const maxD = mu * Nd;
      fd = mide(fd, -.94 * maxD, .94 * maxD);
      const ld = -maxD * Math.sin(F.forma * Math.atan(F.rigD * av)) * Math.sqrt(Math.max(.05, 1 - .80 * (fd / maxD) ** 2));
      // trasera
      const vty = S.w - b * S.r, at = Math.atan2(vty, Math.abs(S.u) + .4), maxT = mu * Nt, sg = S.u < 0 ? -1 : 1;
      let ft = 0, lt = 0;
      if (m.mano) { // bloqueada: la fuerza se opone a como resbala, no a donde apunta la llanta
        const v = Math.max(.7, Math.hypot(S.u, vty)), k = .80 * maxT;
        ft = -k * S.u / v;
        lt = -k * vty / v;
        S.patina *= 1 - hacia(12, h);
        S.bloquea += (rampa(V, .6, 2.5) - S.bloquea) * hacia(25, h);
      } else {
        const empuja = pide * (1 - F.motriz), retiene = Math.min(freno * (1 - F.reparto), (.86 - .50 * rampa(Math.abs(at), .03, .14)) * maxT), sobra = Math.abs(empuja) / maxT - .90;
        S.patina += (mide(pide > 0 && !m.freno ? sobra * 2.2 : 0, 0, 1) - S.patina) * hacia(sobra > 0 ? 10 : 7, h);
        S.bloquea *= 1 - hacia(14, h);
        ft = mide(empuja, -.92 * maxT, .92 * maxT) - sg * retiene * Math.min(1, Math.abs(S.u) * 4);
        lt = -maxT * Math.sin(F.forma * Math.atan(F.rigT * at)) * Math.sqrt(Math.max(.05, 1 - .78 * (ft / maxT) ** 2));
      }
      ax = fd * c - ld * s + ft;
      ay = fd * s + ld * c + lt;
      dr = (a * (fd * s + ld * c) - b * lt) / F.giro2;
      ax -= sg * roza * Math.min(1, Math.abs(S.u) * 3);
      if (m.mano) ax -= sg * 2.6 * m.mu * Math.min(1, Math.abs(S.u) * 3);
      if (!quieto) ax += m.pend;
      if (m.ayuda) ax -= sg * m.ayuda; // hay alguien adelante: esto detiene aunque el piso resbale
      // cuando gira más de lo que el agarre sostiene, un par suave lo recoge; con el freno de mano se deja ir y al soltarlo vuelve poco a poco
      const queda = Math.sqrt(1 - .85 * Math.min(1, S.aLon * S.aLon / (mu * mu * G * G))), limite = .92 * mu * G * (m.mano ? 1 : queda) / Math.max(V, 3), quiereR = mide(S.u * Math.tan(S.delta - contra) / L, -limite, limite), recoge = (m.mano ? .9 : (1.6 + 3 * rampa(S.sinMano, .15, 1.1)) * (1 + 1.6 * S.pedal)) * (F.inclina ? 2.6 : 1);
      if (Math.abs(S.r) > Math.abs(quiereR) || S.r * quiereR < 0) dr -= (S.r - quiereR) * recoge * rampa(V, 2, 6);
      const be = V > 2 && S.u > 0 ? Math.atan2(S.w, S.u) : 0, libre = F.inclina ? .30 : .62, lado = be - mide(be, -libre, libre);
      if (F.inclina && !m.mano) dr += (mide(G * Math.tan(S.lean) / Math.max(V, 3), -limite, limite) - S.r) * 9 * rampa(V, 3, 7); // en dos ruedas la inclinación manda el giro
      if (lado) dr += lado * (F.inclina ? 60 : 26) - S.r * rampa(Math.abs(lado), 0, .3) * 3;
      S.deslizaD = rampa(Math.abs(av), .13, .34) * rampa(V, 2.5, 6) + (S.pedal > .9 ? .22 * rampa(V, 4, 9) : 0);
      S.deslizaT = Math.max(rampa(Math.abs(at), .10, .32) * rampa(V, 2.5, 6), S.patina * .9, S.bloquea * rampa(V, 1, 5));
    }
    const antes = S.u;
    S.u += (ax + S.w * S.r) * h;
    S.w += (ay - antes * S.r) * h;
    S.r += dr * h;
    // frenar o rozar detiene, no devuelve
    if (!m.atras && antes > 0 && S.u < 0 && !vuela) S.u = 0;
    if (!m.gas && antes < 0 && S.u > 0 && !vuela) S.u = 0;
    if (m.clava || quieto && Math.abs(S.u) < .08) S.u = 0;

    // ---- despacio manda la geometría: el eje trasero avanza derecho. Así parquear es fácil y nada tiembla al detenerse
    if (!vuela) {
      const k = rampa(V, 1.4, 4.2), rk = S.u * Math.tan(S.delta) / L, q = (1 - k) * mide(h * 90, 0, 1);
      S.r += (rk - S.r) * q;
      S.w += (rk * b - S.w) * q;
    }
    const f = hacia(11, h);
    S.aLon += ((vuela ? 0 : (S.u - antes) / h - S.w * S.r * rampa(V, 2, 5)) - S.aLon) * f;
    S.aLat += ((vuela ? 0 : V > 3 ? ay : S.u * S.r) - S.aLat) * f;
    S.beta = V > 2 && S.u > 0 ? Math.atan2(S.w, S.u) : 0;
    const d = vuela ? 0 : mide(Math.max(S.deslizaD, S.deslizaT), 0, 1);
    S.desliza += (d - S.desliza) * hacia(d > S.desliza ? 18 : 9, h);
    if (vuela) S.deslizaD = S.deslizaT = 0;
  }

  // Moto y bicicleta: el timón pide inclinación, la máquina cae hacia ese lado y de ahí nace el giro.
  // Mientras cae, el manubrio apunta un poco al contrario
  function inclina(S, F, m, contra, h) {
    const I = F.inclina, u = Math.abs(S.u), L = F.eje, giro = F.giro * .0174533, k = rampa(u, 2.2, 6);
    const tope = Math.min(I.tope, Math.atan(F.lat * m.mu / G)), quiere = mide(Math.atan(u * u * Math.tan(m.delta) / (L * G)), -tope, tope);
    S.vlean += (I.w * I.w * (quiere - S.lean) - 2 * I.z * I.w * S.vlean) * h;
    S.lean += S.vlean * h;
    const de = Math.atan(L * G * Math.tan(S.lean) / Math.max(u * u, 9)) + Math.tan(S.lean) * .022, meta = mide(m.delta * (1 - k) + (de + contra) * k, -giro, giro);
    S.delta += (meta - S.delta) * hacia(16, h);
    S.timon = S.delta - I.contra * mide(S.vlean, -2.2, 2.2) * k;
  }

  // Ángulo del timón que, a esta velocidad, pide la aceleración lateral de la ficha
  function maximo(F, u, mu) {
    const v2 = Math.max(u * u, .1), lat = F.lat * Math.min(1, mu * 1.05);
    return Math.min(F.giro * .0174533, Math.atan(lat * F.eje / v2) + (F.inclina ? 0 : lat * .0042 * rampa(Math.abs(u), 4, 10)));
  }

  // ---- choque: impulso en un punto (px, pz) relativo al centro, en ejes del mundo, con normal (nx, nz) que apunta hacia afuera del obstáculo.
  // s, c: seno y coseno del rumbo. O: el otro vehículo { masa, giro2, vx, vz, vg, px, pz } o null si es un muro. Devuelve los m/s que se perdieron
  const Impulso = { x: 0, z: 0, roce: 0 };
  function choca(S, F, masa, s, c, px, pz, nx, nz, O, rebote, roce) {
    const vx = S.u * s + S.w * c, vz = S.u * c - S.w * s, I = masa * F.giro2 * 1.25;
    let ax = vx + S.r * pz, az = vz - S.r * px;
    if (O) { ax -= O.vx + O.vg * O.pz; az -= O.vz - O.vg * O.px; }
    const vn = ax * nx + az * nz;
    Impulso.x = Impulso.z = Impulso.roce = 0;
    if (vn >= 0) return 0;
    const brazo = (x, z, X, Z) => z * X - x * Z, bn = brazo(px, pz, nx, nz), tx = -nz, tz = nx, bt = brazo(px, pz, tx, tz);
    let kn = 1 / masa + bn * bn / I, kt = 1 / masa + bt * bt / I;
    if (O) {
      const J = O.masa * O.giro2, on = brazo(O.px, O.pz, nx, nz), ot = brazo(O.px, O.pz, tx, tz);
      kn += 1 / O.masa + on * on / J;
      kt += 1 / O.masa + ot * ot / J;
    }
    const e = -vn < 1.2 ? 0 : rebote * mide(6 / -vn, .25, 1), jn = -(1 + e) * vn / kn, vt = ax * tx + az * tz, jt = mide(-vt / kt, -roce * jn, roce * jn);
    const X = nx * jn + tx * jt, Z = nz * jn + tz * jt, dx = X / masa, dz = Z / masa;
    S.u += dx * s + dz * c;
    S.w += dx * c - dz * s;
    S.r = mide(S.r + (pz * X - px * Z) / I, -3.2, 3.2);
    Impulso.x = X;
    Impulso.z = Z;
    Impulso.roce = Math.abs(vt);
    return Math.hypot(dx, dz);
  }

  // ---- suspensión: un resorte con amortiguador por rueda sostiene el cuerpo. piso: altura bajo cada rueda al final del subpaso
  function apoya(S, F, piso) { // deja todo quieto y en equilibrio sobre este piso
    let y = 0, cab = 0, lad = 0, zz = 0, xx = 0, zm = 0;
    for (let i = 0; i < F.n; i++) { y += piso[i] / F.n; zm += F.ruedas[i][1] / F.n; }
    for (let i = 0; i < F.n; i++) {
      const [x, z] = F.ruedas[i];
      cab += piso[i] * (z - zm); zz += (z - zm) ** 2;
      lad += piso[i] * x; xx += x * x;
    }
    S.cab = cab / zz;
    S.lad = xx ? lad / xx : 0;
    S.Y = y - S.cab * zm;
    S.vY = S.vcab = S.vlad = S.aire = S.vuela = S.cae = S.salto = S.saltoV = S.tope = 0;
    S.apoyoD = S.apoyoT = 1;
    for (let i = 0; i < F.n; i++) { S.h[i] = S.hv[i] = piso[i]; S.va[i] = 0; S.carga[i] = 1; }
  }
  function suspende(S, F, piso, h) {
    const U = F.muelle, n = F.n, k = U.w * U.w / n, d = 2 * U.z * U.w / n, v = Math.hypot(S.u, S.w), trepa = .6 + v * .42;
    let fy = 0, fc = 0, fl = 0, toca = 0, ad = 0, at = 0, tope = 0;
    for (let i = 0; i < n; i++) {
      const x = F.ruedas[i][0], z = F.ruedas[i][1], cuerpo = S.Y + S.cab * z + S.lad * x, vc = S.vY + S.vcab * z + S.vlad * x;
      // la llanta es redonda: trepa un borde a una velocidad que depende de la marcha, y cae por su peso
      const antes = S.h[i], dif = piso[i] - antes;
      let hi, va;
      if (dif > 0) { hi = antes + Math.min(dif, trepa * h); va = (hi - antes) / h; S.va[i] = Math.max(0, va); }
      else { S.va[i] = Math.max(S.va[i] - 34 * h, dif / h, -7); hi = antes + S.va[i] * h; va = S.va[i]; }
      const cuelga = cuerpo - U.baja - .03;
      if (hi < cuelga) { hi = cuelga; S.va[i] = va = mide((hi - antes) / h, -7, 7); } // colgada del vehículo, no más abajo
      S.h[i] = hi;
      const t = hi - cuerpo; // compresión: 0 en reposo
      let f = 0;
      if (t > -U.baja && hi - piso[i] < .03) {
        f = G / n + (t < 0 ? G / n / U.baja : k) * t + d * mide(va - vc, -2.6, 3.4);
        if (t > U.sube) { if (vc < va) f += (t - U.sube) * k * 12 - (vc - va) * d; tope = Math.max(tope, t - U.sube); } // el tope de caucho frena la caída, no la devuelve
        f = mide(f, 0, G * 3.4 / n);
        toca++;
        const p = mide(f * n / G, 0, 1.5);
        if (z > 0) ad += p; else at += p;
      }
      S.carga[i] = f * n / G;
      fy += f;
      fc += f * z;
      fl += f * x;
    }
    const lados = n / 2, q = hacia(20, h);
    S.apoyoD += (Math.min(1.12, ad / lados) - S.apoyoD) * q;
    S.apoyoT += (Math.min(1.12, at / lados) - S.apoyoT) * q;
    S.vY += (fy - G) * h;
    S.vcab += (fc + (toca ? mide(S.aLon, -9, 7) * U.hc : 0)) / U.cab2 * h;
    if (n > 2) S.vlad += (fl + (toca ? S.aLat * U.hl : 0)) / U.lad2 * h;
    if (!toca) { // en el aire se acomoda a la pendiente que lo espera abajo: así cae sobre todas las ruedas
      const a = F.ruedas[0][1] - F.ruedas[n - 1][1], cab = n > 2 ? (piso[0] + piso[1] - piso[2] - piso[3]) / 2 / a : (piso[0] - piso[1]) / a;
      S.vcab += ((mide(cab, -.4, .4) - S.cab) * 16 - S.vcab * 6) * h;
      if (n > 2) S.vlad += ((mide((piso[0] - piso[1]) / 2 / F.ruedas[0][0], -.3, .3) - S.lad) * 16 - S.vlad * 6) * h;
    }
    S.Y += S.vY * h;
    S.cab = mide(S.cab + S.vcab * h, -.6, .6);
    S.lad = mide(S.lad + S.vlad * h, -.6, .6);
    // el cuerpo nunca toca el piso: al final del recorrido, el golpe se lo lleva el tope de caucho
    let hunde = 0, alto = 1e9, medio = 0, baja = 0; // baja: a qué velocidad cae la calle
    for (let i = 0; i < n; i++) {
      const cuerpo = S.Y + S.cab * F.ruedas[i][1] + S.lad * F.ruedas[i][0];
      hunde = Math.max(hunde, S.h[i] - cuerpo - U.sube * 1.45);
      alto = Math.min(alto, cuerpo - U.baja - piso[i]);
      medio += (cuerpo - U.baja - piso[i]) / n;
      baja += Math.min(0, S.va[i]) / n;
      S.hv[i] = Math.max(S.h[i], cuerpo - U.baja);
    }
    if (hunde > 0) { S.Y += hunde; if (S.vY < baja) S.vY = baja + Math.min(.7, (baja - S.vY) * .12); }
    S.tope = tope;
    if (!toca && alto > .012) { S.vuela += h; S.aire = Math.max(.001, medio); }
    else {
      if (S.vuela > .12) S.cae = Math.max(S.cae, mide(-S.vCaida / 5, .12, 1));
      S.vuela = S.aire = 0;
    }
    S.vCaida = S.vY;
    // caballito: con todo el empuje la rueda de adelante se despega y vuelve a caer
    if (F.caballito) {
      const quiere = S.aire ? S.salto : F.caballito * rampa(S.aLon, 4.6, 7) * rampa(S.gas, .75, 1) * rampa(v, 1.2, 4) * (1 - rampa(v, 10, 15));
      S.saltoV += ((quiere - S.salto) * 60 - S.saltoV * 11) * h;
      S.salto += S.saltoV * h;
      if (S.salto < 0) { S.salto = 0; if (S.saltoV < -.25) S.vcab += S.saltoV * .8; S.saltoV = 0; }
    }
  }
  return { FICHA, G, nuevo, para, paso, maximo, choca, Impulso, apoya, suspende, rampa };
})();
