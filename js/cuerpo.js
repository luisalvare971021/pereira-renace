// El cuerpo de quien juega a pie, por encima de los clips de personas.js: inclinación, salto, caída, rodada, trepada y vida en reposo.
// El estado lo lleva andar.js (Marcha.pie). Aquí solo se calcula la pose, con las herramientas de ciudad.gentio.oficio.
// Espacio de la figura: +z al frente, +x a su izquierda, y hacia arriba, en metros sin escalar. Huesos: 0 pelvis, 1 a 3 espalda, 4 cuello, 5 cabeza,
// 6 a 10 brazo izquierdo (clavícula, brazo, antebrazo, mano, dedos), 11 a 15 el derecho, 16 a 19 pierna izquierda (muslo, pierna, pie, punta), 20 a 23 la derecha
'use strict';
const Cuerpo = (() => {
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  let O = null, J = null, t = null, G = null, dt = 0, p = null;
  const suave = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const va = (x, y, r) => x + (y - x) * (1 - Math.exp(-dt * r));
  const mezcla3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  // gira una articulación y todo lo que cuelga de ella
  const dobla = (b, u, a) => { if (a) O.gira(G, O.RAMA[b], O.eje(u, a), O.lugar(G, b)); };
  // curva suave por varios momentos: K = [[k, valor, valor...], ...]
  function curva(k, K) {
    const n = K.length;
    if (k <= K[0][0]) return K[0].slice(1);
    if (k >= K[n - 1][0]) return K[n - 1].slice(1);
    let i = 0;
    while (K[i + 1][0] < k) i++;
    const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(n - 1, i + 2)], L = c[0] - b[0], u = (k - b[0]) / L, u2 = u * u, u3 = u2 * u;
    return b.slice(1).map((_, q) => {
      const j = q + 1, m = i ? (c[j] - a[j]) / (c[0] - a[0]) * L : 0, w = i + 2 < n ? (d[j] - b[j]) / (d[0] - b[0]) * L : 0;
      return (2 * u3 - 3 * u2 + 1) * b[j] + (u3 - 2 * u2 + u) * m + (3 * u2 - 2 * u3) * c[j] + (u3 - u2) * w;
    });
  }

  // ---- cambio de una pose a otra sin saltos: la que había se deshace mientras entra la nueva
  function locales(G, e, P) { // de matrices globales a cuaterniones por hueso, como los pide PERSONAS.globales
    const E = PERSONAS.esq[e];
    for (let b = 0; b < 24; b++) {
      const a = PERSONAS.padre[b] * 12, o = b * 12, R = _R;
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) R[i * 3 + j] = a < 0 ? G[o + i * 4 + j] : G[a + i] * G[o + j] + G[a + 4 + i] * G[o + 4 + j] + G[a + 8 + i] * G[o + 8 + j];
      const w = R[0] + R[4] + R[8], q = b * 4;
      let x, y, z, d;
      if (w > 0) { const s = Math.sqrt(w + 1) * 2; d = s / 4; x = (R[7] - R[5]) / s; y = (R[2] - R[6]) / s; z = (R[3] - R[1]) / s; }
      else if (R[0] > R[4] && R[0] > R[8]) { const s = Math.sqrt(1 + R[0] - R[4] - R[8]) * 2; d = (R[7] - R[5]) / s; x = s / 4; y = (R[1] + R[3]) / s; z = (R[2] + R[6]) / s; }
      else if (R[4] > R[8]) { const s = Math.sqrt(1 + R[4] - R[0] - R[8]) * 2; d = (R[2] - R[6]) / s; x = (R[1] + R[3]) / s; y = s / 4; z = (R[5] + R[7]) / s; }
      else { const s = Math.sqrt(1 + R[8] - R[0] - R[4]) * 2; d = (R[3] - R[1]) / s; x = (R[2] + R[6]) / s; y = (R[5] + R[7]) / s; z = s / 4; }
      P.q[q] = x; P.q[q + 1] = y; P.q[q + 2] = z; P.q[q + 3] = d;
    }
    for (let c = 0; c < 3; c++) P.t[c] = G[3 + c * 4] / E.raiz;
    return P;
  }
  const _R = new Float32Array(9);
  const fundido = { k: 0, dura: .15, de: null, a: null };
  // guarda la pose tal como está para que la siguiente entre poco a poco
  function guarda(dura) {
    fundido.de = locales(G, t.e, fundido.de || O.pose());
    fundido.k = 1;
    fundido.dura = dura;
  }
  function funde() {
    if (fundido.k <= 0) return;
    fundido.k -= dt / fundido.dura;
    if (fundido.k <= 0) return;
    const P = locales(G, t.e, fundido.a || (fundido.a = O.pose()));
    O.junta(P, fundido.de, suave(0, 1, fundido.k));
    PERSONAS.globales(P.q, 0, P.t, 0, t.e, G);
  }

  // ---- estado propio de la pose
  const yo = { inX: 0, inZ: 0, lado: 0, ladoVa: 0, tLado: 3, aliento: 0, resp: 0, esprint: 0, gesto: null, tGesto: 9, kG: 0, ojea: null, tOjea: 3, ojG: 0, ojC: 0, lluvia: 0, adelanta: 0, fase: 'suelo', baja: 0, flex: 0, brazos: 0, abre: 0, gira: 0, mano: 1, t: 0 };
  const suma = Object.assign({}, { pitch: 0, roll: 0, corre: 0 }); // lo que usa planta()

  // Al empezar el cuadro: lee el estado y dice si la pose es propia (en el aire, rodando o trepando) o la de siempre con los pies plantados
  function cuadro(J_, t_, dt_) {
    J = J_; t = t_; dt = dt_; G = J.G; p = Marcha.pie; O = ciudad.gentio.oficio;
    yo.t += dt;
    const f = p.fase, g = B.g * rad, s = Math.sin(g), c = Math.cos(g), v = Math.abs(B.v), lejos = J.nPose !== undefined && performance.now() - J.nPose > 400;
    J.nPose = performance.now();
    if (lejos) { fundido.k = 0; yo.fase = f; yo.inX = yo.inZ = 0; }
    if (f !== yo.fase) {
      const larga = { rueda: .12, apoya: .12, trepa: .16, aire: p.brinca ? .10 : .16, toma: .06 };
      if (f !== 'toma') guarda(f === 'suelo' ? yo.fase === 'aire' ? .10 : yo.fase === 'toma' ? .1 : .22 : larga[f]);
      if (f === 'aire') { yo.despega = Math.hypot(Marcha.vx, Marcha.vz); yo.guia = Math.cos(J.ciclo * 6.28319) >= 0 ? 1 : -1; }
      yo.fase = f;
    }
    // inclinación: el cuerpo se va hacia donde acelera, también hacia adentro de la curva
    const frente = p.ax * s + p.az * c, lado = p.ax * c - p.az * s, k = reducido ? .5 : 1;
    yo.esprint = va(yo.esprint, clamp((v - 3.9) / 2, 0, 1), 4);
    yo.inX = va(yo.inX, clamp(frente * (frente < 0 ? .026 : .021), -.27, .19) * k + Math.atan(p.cuesta) * .24 * J.anda + yo.esprint * .09 - p.choque * .13 - (p.borde > 0 ? .10 * p.borde : 0), 11);
    yo.inZ = va(yo.inZ, clamp(lado * .021, -.27, .27) * k, 9);
    suma.pitch = yo.inX;
    suma.roll = yo.inZ;
    // cae y se recoge: flexión de un resorte con la velocidad del golpe
    const T = p.tGolpe ?? 9, w = p.golpe > 5.5 ? 7 : 10.5;
    yo.flex = f === 'toma' ? suave(0, p.dura, p.t) * (v > 1.2 ? .07 : .17) : f === 'apoya' ? .50 * suave(0, .16, p.t) * (1 - suave(.36, .66, p.t)) : T < 1.2 ? Math.min(.40, p.golpe * T * Math.exp(-w * T) + .05 * Math.exp(-12 * T)) : 0;
    reposo(v);
    yo.frena = va(yo.frena || 0, clamp(-frente / 8 - .2, 0, 1) * clamp(v / 2, 0, 1), 12); // frenar en serio baja la cadera
    suma.baja = yo.flex + yo.frena * .10 + Math.abs(yo.lado) * .008 + yo.esprint * .025 + (p.borde > 0 ? .05 * p.borde : 0);
    suma.dx = yo.lado * .030;
    return f === 'aire' || f === 'rueda' || f === 'trepa';
  }

  // ---- vida en reposo: cambia el peso de pierna, respira, mira a quien pasa y de vez en cuando hace un gesto
  function reposo(v) {
    const libre = p.fase === 'suelo' && v < .1 && J.labor < .05 && !Marcha.enfoca && !controlJuego.quieto;
    yo.aliento = v > 4.6 ? Math.min(1, yo.aliento + dt / 6) : Math.max(0, yo.aliento - dt / 11);
    yo.resp += dt * (1.45 + 2.3 * yo.aliento);
    yo.lluvia = va(yo.lluvia, est.clima === 'lluvia' ? 1 : 0, 1.2);
    yo.tLado -= dt;
    if (!libre) { yo.ladoVa = 0; yo.tLado = Math.max(yo.tLado, 1.5); }
    else if (yo.tLado < 0) { yo.ladoVa = yo.ladoVa ? Math.random() < .55 ? -yo.ladoVa : 0 : Math.random() < .5 ? 1 : -1; yo.tLado = 4.5 + Math.random() * 6; }
    yo.lado = va(yo.lado, yo.ladoVa, 2.2);
    // gestos
    if (!libre || p.quieto < 2) { yo.tGesto = Math.max(yo.tGesto, 5); if (yo.gesto) yo.suelta = true; }
    else if (!yo.gesto && (yo.tGesto -= dt) < 0) {
      const l = est.juego ? ['casco', 'reloj', 'estira', 'cintura'] : ['nuca', 'reloj', 'estira', 'cintura'], n = l.filter(q => q !== yo.ultimo && !(yo.lluvia > .5 && q === 'estira'));
      yo.gesto = yo.ultimo = n[Math.random() * n.length | 0];
      yo.k = 0;
      yo.suelta = false;
      yo.tGesto = 12 + Math.random() * 13;
    }
    if (yo.gesto) {
      yo.k += dt;
      const D = DURA[yo.gesto], q = yo.suelta ? 0 : suave(0, D[1], yo.k) * (1 - suave(D[0] - D[1] * 1.15, D[0], yo.k));
      yo.kG = yo.suelta ? Math.max(0, yo.kG - dt * 5) : q;
      if (yo.k > D[0] || yo.suelta && yo.kG <= 0) { yo.gesto = null; yo.kG = 0; }
    }
    ojeada(v, libre);
  }
  const DURA = { casco: [2.6, .55], nuca: [2.6, .55], reloj: [2.8, .55], estira: [3.4, .9], cintura: [6.5, .7] }; // [duración, entrada]
  // Escoge a alguien cercano, o un punto cualquiera, y lo mira un momento
  function ojeada(v, libre) {
    yo.tOjea -= dt;
    if (yo.ojea) {
      const q = yo.ojea, X_ = ciudad.gen;
      if (q.i >= 0) { q.x = X_.x[q.i]; q.z = X_.z[q.i]; if (X_.e[q.i] < 0) yo.ojea = null; }
      if (yo.tOjea < 0) { yo.ojea = null; yo.tOjea = (libre ? 1.2 : 2.6) + Math.random() * (libre ? 3.5 : 6); }
    } else if (yo.tOjea < 0) {
      const Q = ciudad.gen;
      let mejor = 1e9, i = -1;
      if (Q) for (let k = 0; k < Q.x.length; k++) {
        const dx = Q.x[k] - B.x, dz = Q.z[k] - B.z, d = dx * dx + dz * dz;
        if (d > 100 || d < 1.4 || Q.e[k] < 0) continue;
        const a = Math.abs(rumbo(dx, dz)), c = d * (.6 + Math.random()) + a;
        if (a < 78 && c < mejor) { mejor = c; i = k; }
      }
      if (i >= 0) yo.ojea = { i, x: 0, z: 0 };
      else if (libre) { const a = (B.g + (Math.random() - .5) * 110) * rad; yo.ojea = { i: -1, x: B.x + Math.sin(a) * 20, z: B.z + Math.cos(a) * 20, ca: Math.random() * 14 - 7 }; }
      yo.tOjea = yo.ojea ? 1.1 + Math.random() * 1.6 : 2;
    }
  }
  const rumbo = (dx, dz) => ((Math.atan2(dx, dz) / rad - B.g) % 360 + 540) % 360 - 180;
  // A dónde va la mirada, en grados [giro, caída]. camara: lo que pide la dirección de la cámara
  function mirada(camara, caida) {
    const v = Math.abs(B.v), q = yo.ojea;
    // antes de girar el cuerpo, la cabeza ya va para allá
    const antes = B.gas > .08 ? clamp(p.falta * .8 + p.w * .10, -58, 58) : 0;
    yo.adelanta = va(yo.adelanta, antes, 11);
    let gi = v > .3 ? camara * .45 : camara, ca = caida;
    if (q && Marcha.quietoRaton > 1.2 && Math.abs(antes) < 12) {
      const a = rumbo(q.x - B.x, q.z - B.z);
      if (Math.abs(a) < 84) { gi = a; ca = q.ca ?? 1; } else yo.ojea = null;
    }
    if (yo.kG > .02 && yo.gesto === 'reloj') { gi = gi * (1 - yo.kG) + 16 * yo.kG; ca = ca * (1 - yo.kG) + 27 * yo.kG; }
    if (yo.kG > .02 && yo.gesto === 'estira') ca -= 16 * yo.kG;
    ca += yo.lluvia * 7 + p.borde * 14;
    return [clamp(gi + yo.adelanta, -66, 66), ca];
  }

  // ---- encima del clip de caminar o correr, antes de plantar los pies
  function marcha() {
    const a = yo.esprint * J.anda;
    if (a > .02) { // esprintando, los brazos llegan más lejos y el codo va cerrado
      const u = Math.cos(J.ciclo * 6.28319) * .34 * a;
      dobla(7, X, u); dobla(12, X, -u);
      dobla(8, X, -.22 * a); dobla(13, X, -.22 * a);
    }
    // el torso se tuerce hacia donde va a girar
    const w = yo.adelanta * rad * .22;
    if (Math.abs(w) > .004) { O.gira(G, O.TRONCO[1], O.eje(Y, w * .5), O.lugar(G, 1)); O.gira(G, O.TRONCO[3], O.eje(Y, w * .5), O.lugar(G, 3)); }
    // respira: el pecho sube y los hombros lo acompañan; después de esprintar, más hondo
    const r = Math.sin(yo.resp), h = (.010 + .030 * yo.aliento) * (1 - .6 * J.anda);
    O.gira(G, O.TRONCO[2], O.eje(X, -r * h + yo.aliento * .05 * (1 - J.anda)), O.lugar(G, 2));
    dobla(6, Z, r * h * .8); dobla(11, Z, -r * h * .8);
    if (Math.abs(yo.lado) > .01) { // el peso en una pierna: la cadera se ladea y la espalda compensa
      O.gira(G, O.TODO, O.eje(Z, -yo.lado * .032), O.lugar(G, 0));
      O.gira(G, O.TRONCO[1], O.eje(Z, yo.lado * .046), O.lugar(G, 1));
      O.gira(G, O.TRONCO[3], O.eje(Z, -yo.lado * .012), O.lugar(G, 3));
    }
  }
  // ---- después de plantar los pies: brazos del salto, del susto y de los gestos, y la cabeza derecha
  function encima() {
    const e = t.e;
    // la cabeza se mantiene casi a plomo aunque el cuerpo se incline
    if (Math.abs(yo.inX) + Math.abs(yo.inZ) > .01) {
      dobla(4, X, -yo.inX * .3); dobla(5, X, -yo.inX * .3);
      dobla(4, Z, yo.inZ * .35); dobla(5, Z, yo.inZ * .35);
    }
    const f = yo.flex, T = p.tGolpe ?? 9;
    if (f > .004) {
      const toma = p.fase === 'toma', a = Math.min(1, f / .17);
      O.gira(G, O.TRONCO[1], O.eje(X, f * (toma ? 1.5 : 1.25)), O.lugar(G, 1));
      dobla(4, X, -f * .7);
      for (const [b, l] of [[7, 1], [12, -1]]) { // al tomar impulso van atrás; al caer se abren para equilibrar
        dobla(b, X, toma ? .75 * a : -.35 * a);
        dobla(b, Z, l * (toma ? .12 : .34) * a);
        dobla(b + 1, X, toma ? -.2 * a : -.35 * a);
      }
      if (p.fase === 'apoya') for (const l of [1, -1]) palma(l, [l * .24, .045, .50], suave(.03, .16, p.t) * (1 - suave(.34, .5, p.t)));
    }
    if (p.choque > .02) { // las manos amortiguan el golpe
      const a = suave(0, .6, p.choque);
      for (const [b, l] of [[7, 1], [12, -1]]) { dobla(b, X, -1.0 * a); dobla(b, Z, l * .12 * a); dobla(b + 1, X, -.95 * a); }
    }
    if (p.borde > .02) { // al filo: los brazos buscan el equilibrio
      const a = suave(0, .5, p.borde), u = yo.t * 9;
      for (const [b, l] of [[7, 1], [12, -1]]) { dobla(b, Z, l * (1.05 + .25 * Math.sin(u + l)) * a); dobla(b, X, .5 * Math.cos(u + l * .9) * a); dobla(b + 1, X, -.3 * a); }
      O.gira(G, O.TRONCO[1], O.eje(Z, .06 * Math.sin(u * .5) * a), O.lugar(G, 1));
    }
    if (yo.lluvia > .02 && p.fase === 'suelo') { // con lluvia, los hombros recogidos
      const a = yo.lluvia * (1 - .5 * J.corre);
      dobla(6, Z, .17 * a); dobla(11, Z, -.17 * a);
      dobla(6, Y, -.10 * a); dobla(11, Y, .10 * a);
      O.gira(G, O.TRONCO[2], O.eje(X, .07 * a), O.lugar(G, 2));
      if (J.anda < .5) for (const [b, l] of [[7, 1], [12, -1]]) { dobla(b, Z, -l * .05 * a); dobla(b + 1, X, -.30 * a * (1 - J.anda)); }
    }
    if (yo.kG > .003) gesto(yo.kG, e);
  }
  // lleva la muñeca a T (y la mano hacia d) con peso k
  function brazo(l, T, k, polo, d) {
    const b = l > 0 ? 7 : 12, M = O.lugar(G, b + 2);
    O.dobla(G, b, b + 1, b + 2, mezcla3(M, T, k), polo ? mezcla3(codo(b), polo, Math.min(1, k * 1.5)) : null);
    if (d) {
      const [x] = O.ejesDe(G, b + 2);
      O.gira(G, O.RAMA[b + 2], O.lleva(x, mezcla3(x, d, k)), O.lugar(G, b + 2));
    }
  }
  function codo(b) { // hacia dónde sale hoy el codo
    const A = O.lugar(G, b), K = O.lugar(G, b + 1), C = O.lugar(G, b + 2), u = mezcla3(A, C, .5);
    const d = [K[0] - u[0], K[1] - u[1], K[2] - u[2]], n = Math.hypot(...d);
    return n > .02 ? [d[0] / n, d[1] / n, d[2] / n] : [0, 0, -1];
  }
  // la palma sobre una superficie, con los dedos al frente
  function palma(l, T, k, polo) {
    if (k <= .003) return;
    const b = l > 0 ? 7 : 12;
    if (k > .5) { // si no alcanza, el hombro se adelanta
      const A = O.lugar(G, b), falta = Math.hypot(T[0] - A[0], T[1] - A[1], T[2] - A[2]) - .545;
      if (falta > 0) { const C = O.lugar(G, b - 1), r = [A[0] - C[0], A[1] - C[1], A[2] - C[2]], n = Math.hypot(...r), h = [T[0] - A[0], T[1] - A[1], T[2] - A[2]], m = Math.hypot(...h), w = Math.min(.7, falta / n) * k; O.gira(G, O.RAMA[b - 1], O.lleva(r, [r[0] / n + h[0] / m * w, r[1] / n + h[1] / m * w, r[2] / n + h[2] / m * w]), C); }
    }
    brazo(l, T, k, polo || [l * .8, .1, -.8]);
    const [x, y] = O.ejesDe(G, b + 2);
    O.orienta(G, b + 2, mezcla3(x, [l * .22, -.08, 1], k), mezcla3(y, [0, -1, 0], k));
  }
  function gesto(k, e) {
    const o = O.ojos(G, e), n = Math.sin(yo.k * 7);
    if (yo.gesto === 'casco') brazo(-1, [o[0] - .155, o[1] - .005 + n * .006 * k, o[2] + .075], k, [-1, -.35, .25], [.45, .85, -.15]);
    else if (yo.gesto === 'nuca') brazo(-1, [o[0] - .12, o[1] - .03 + n * .010 * k, o[2] - .20], k, [-1, .1, .1], [.7, .1, -.3]);
    else if (yo.gesto === 'reloj') brazo(1, [o[0] + .015, o[1] - .43, o[2] + .20], k, [1, -.55, -.1], [-1, .12, .12]);
    else if (yo.gesto === 'cintura') {
      const c = O.lugar(G, 0);
      for (const l of [1, -1]) brazo(l, [c[0] + l * .205, c[1] + .085, c[2] + .02], k, [l, .05, -.55], [-l * .5, -.25, .8]);
    } else if (yo.gesto === 'estira') {
      O.gira(G, O.TRONCO[1], O.eje(X, -.10 * k), O.lugar(G, 1));
      O.gira(G, O.TRONCO[3], O.eje(X, -.10 * k), O.lugar(G, 3));
      const c = O.ojos(G, e), a = .10 * Math.sin(yo.k * 1.7);
      for (const l of [1, -1]) brazo(l, [c[0] + l * (.17 + .05 * a), c[1] + .30 - (1 - k) * .1, c[2] - .10 + a * .2], k, [l, .2, -.35], [-l * .8, .75, -.1]);
    }
  }

  // ---- poses propias
  const base = () => { const P = yo.P || (yo.P = O.pose()); O.muestra(P, t.s, 'quieto', .12); PERSONAS.globales(P.q, 0, P.t, 0, t.e, G); };
  const pierna = (l, cadera, rodilla, pie) => { const b = l > 0 ? 16 : 20; dobla(b, X, -cadera); dobla(b + 1, X, rodilla); dobla(b + 2, X, pie); };
  const brazoSuelto = (l, frente, abre, codo_) => { const b = l > 0 ? 7 : 12; dobla(b, X, -frente); dobla(b, Z, l * abre); dobla(b + 1, X, -codo_); };
  const bajo = () => { // el punto más bajo de los zapatos
    let y = 9;
    t.suela.forEach((U, i) => U.forEach((q, j) => { const b = (18 + i * 4 + (j ? 1 : 0)) * 12; y = Math.min(y, G[b + 4] * q[0] + G[b + 5] * q[1] + G[b + 6] * q[2] + G[b + 7]); }));
    return y;
  };
  function aire() {
    base();
    const vy = Marcha.vy, h = Marcha.aire, resta = (vy + Math.sqrt(Math.max(0, vy * vy + 19.6 * h))) / 9.8, llega = 1 - suave(.05, .27, resta), sale = p.brinca ? 1 - suave(0, .20, p.t) : 0, medio = (1 - llega) * (1 - sale);
    const c = suave(1.4, 4, yo.despega || 0), L = yo.guia || 1, susto = suave(3.6, 6.5, -vy) * (1 - llega * .4), u = yo.t * 11, m = (a, b, d) => a * sale + b * medio + d * llega;
    const parado = { ca: [m(.05, .85, .42), m(.02, .62, .30)], ro: [m(.08, 1.35, .62), m(.10, 1.10, .52)], pi: [m(.75, .35, -.12), m(.75, .45, -.05)] };
    const salto = { ca: [m(.95, 1.12, .62), m(-.42, -.50, .05)], ro: [m(1.25, .85, .22), m(.25, 1.0, .85)], pi: [m(.2, .1, -.30), m(.8, .6, .25)] };
    const q = (a, b) => a + (b - a) * c;
    for (const [i, l] of [[0, L], [1, -L]]) pierna(l, q(parado.ca[i], salto.ca[i]) + susto * .22 * Math.sin(u * .6 + i * 3.1), q(parado.ro[i], salto.ro[i]), q(parado.pi[i], salto.pi[i]));
    const tronco = q(m(.02, .26, .20), m(.12, .22, .12));
    O.gira(G, O.TODO, O.eje(X, tronco * .5 + yo.inX * .5), O.lugar(G, 0));
    O.gira(G, O.TRONCO[1], O.eje(X, tronco * .5), O.lugar(G, 1));
    dobla(4, X, -tronco * .5);
    if (c > .05) O.gira(G, O.TRONCO[1], O.eje(Y, L * .22 * c * (1 - llega)), O.lugar(G, 1));
    for (const [i, l] of [[0, L], [1, -L]]) {
      const frente = q(m(1.75, .95, .55), i ? m(1.05, 1.15, .6) : m(-.75, -.60, -.1)), abre = q(m(.10, .42, .38), m(.10, .38, .42)), cod = q(m(.35, .55, .5), i ? m(1.1, .8, .6) : m(.9, .6, .4));
      brazoSuelto(l, frente * (1 - susto) + susto * (.5 + .7 * Math.sin(u + i * 2.4)), abre * (1 - susto) + susto * (1.05 + .3 * Math.cos(u + i * 2.4)), cod * (1 - susto * .6));
    }
    // al llegar, las suelas alcanzan el piso; al despegar, salen de él
    const y = bajo(), k = Math.max(llega, sale);
    O.mueve(G, O.TODO, 0, -y * k - (1 - k) * Math.max(0, y - .24), 0);
  }
  function rueda() { // voltereta sobre un hombro, hecha un ovillo
    const k = clamp(p.t / .78, 0, 1), ovillo = suave(0, .22, k) * (1 - suave(.66, 1, k)), vuelta_ = suave(.02, .86, k);
    base();
    O.gira(G, O.TRONCO[1], O.eje(X, .42 * ovillo), O.lugar(G, 1));
    O.gira(G, O.TRONCO[2], O.eje(X, .40 * ovillo), O.lugar(G, 2));
    O.gira(G, O.TRONCO[3], O.eje(X, .40 * ovillo), O.lugar(G, 3));
    dobla(4, X, .45 * ovillo); dobla(5, X, .40 * ovillo);
    pierna(1, 2.05 * ovillo + .3 * (1 - ovillo), 2.25 * ovillo + .5 * (1 - ovillo), .15);
    pierna(-1, 1.75 * ovillo + .1 * (1 - ovillo), 2.05 * ovillo + .35 * (1 - ovillo), .15);
    for (const l of [1, -1]) brazoSuelto(l, 1.15 * ovillo + .5 * (1 - ovillo), .10, 1.35 * ovillo + .4 * (1 - ovillo));
    const c = O.lugar(G, 1);
    O.gira(G, O.TODO, O.eje([.94, .10, .33], vuelta_ * 6.28319), c);
    apoya();
  }
  const GRUESO = [.13, .13, .13, .12, .08, .12, .08, .07, .06, .05, .04, .08, .07, .06, .05, .04, .11, .08, .07, .03, .11, .08, .07, .03]; // radio del cuerpo alrededor de cada hueso
  function apoya() { // baja o sube la figura hasta que apenas toque el piso
    let y = 9;
    for (let b = 0; b < 24; b++) y = Math.min(y, G[b * 12 + 7] - GRUESO[b]);
    O.mueve(G, O.TODO, 0, -y, 0);
    const c = O.lugar(G, 1);
    O.mueve(G, O.TODO, 0, 0, -c[2]);
  }
  // Trepar o pasar por encima. Todo se calcula en el plano del muro: r es la distancia recorrida desde donde empezó, y la altura es la del mundo
  function trepa() {
    const T = p.trepa;
    if (!T) return;
    const e = O.talla(t), k = T.k, h = T.h, alto = h < .72, rl = (r) => (r - T.r) / e, yl = y => (T.y0 + y - B.y) / e, fin = T.y1 - T.y0, L = Math.hypot(T.x1 - T.x0, T.z1 - T.z0), f = T.mano, a = Math.max(0, T.r0 - .30);
    base();
    const pies = [18, 22].map(b => O.ejesDe(G, b)), C0 = O.lugar(G, 0);
    // cadera: [k, altura sobre el piso de salida, inclinación del tronco]
    const paso = T.pasa ? h + (alto ? .44 : .31) : h + .52, K = T.pasa
      ? [[0, .895, .05], [.20, .80, .50], [.42, Math.max(.78, h * .72 + .36), .85], [.60, paso, alto ? .60 : 1.02], [.80, (paso + fin + .78) / 2 + .02, .60], [1, fin + .80, .22]]
      : [[0, .895, .05], [.20, .80, .50], [.44, Math.max(.80, h * .70 + .40), .92], [.64, paso, .86], [.84, h + .74, .42], [1, h + .875, .10]];
    const [yc, inc] = curva(k, K);
    O.mueve(G, O.TODO, 0, yl(yc * e) - C0[1], 0);
    O.gira(G, O.TODO, O.eje(X, inc * .6), O.lugar(G, 0));
    O.gira(G, O.TRONCO[1], O.eje(X, inc * .25), O.lugar(G, 1));
    O.gira(G, O.TRONCO[3], O.eje(X, inc * .25), O.lugar(G, 3));
    if (T.pasa && !alto) O.gira(G, O.TODO, O.eje(Z, f * .20 * suave(.3, .55, k) * (1 - suave(.75, 1, k))), O.lugar(G, 0));
    dobla(4, X, -inc * .35); dobla(5, X, -inc * .2);
    // pies: [k, recorrido, altura de la suela, punta hacia abajo]. Primero pasa el del lado contrario a la mano que sostiene
    const G1 = T.pasa
      ? [[[0, .02, 0, 0], [.26, a + .02, 0, .1], [.46, T.r0 - .10, h * .8 + .10, .5], [.60, (T.r0 + T.r1) / 2 + .12, h + .13, .2], [.76, T.r1 + .26, (h + fin) / 2 + .12, 0], [.94, L + .12, fin, 0], [1, L + .12, fin, 0]],
        [[0, -.05, 0, 0], [.36, a - .10, 0, .5], [.56, T.r0 - .22, h * .75 + .08, .8], [.72, (T.r0 + T.r1) / 2 - .02, h + .14, .7], [.88, T.r1 + .16, (h + fin) / 2 + .20, .4], [1, L - .12, fin, 0]]]
      : [[[0, .02, 0, 0], [.24, a + .02, 0, .1], [.42, T.r0 - .12, h * .85 + .10, .4], [.54, T.r0 + .14, h + .05, 0], [.60, T.r0 + .17, h, 0], [1, T.r0 + .17, h, 0]],
        [[0, -.05, 0, 0], [.46, a - .06, 0, .6], [.66, T.r0 - .16, h * .7 + .06, .8], [.80, T.r0 + .06, h + .12, .5], [.94, L + .06, h, 0], [1, L + .06, h, 0]]];
    for (let i = 0; i < 2; i++) {
      const l = i ? f : -f, b = l > 0 ? 16 : 20, [r, y, punta] = curva(k, G1[i]), [x0, y0] = pies[l > 0 ? 0 : 1];
      const tob = [l * (.10 + (T.pasa && !alto ? .06 * suave(.3, .6, k) * (1 - suave(.8, 1, k)) : 0)), yl(y * 1) + .085 + punta * .05, rl(r) - .06 - punta * .05];
      O.dobla(G, b, b + 1, b + 2, tob, [l * .30, .25, 1]);
      const c = Math.cos(punta), s = Math.sin(punta), por = v => [v[0], c * v[1] - s * v[2], s * v[1] + c * v[2]];
      O.orienta(G, b + 2, por(x0), por(y0));
    }
    // manos al borde
    const ancho = Math.min(.09, (T.r1 - T.r0) / 2 + .02);
    for (const l of [1, -1]) {
      const sosten = l === f, w = suave(.04, .20, k) * (1 - (sosten ? suave(T.pasa ? .70 : .62, T.pasa ? .86 : .80, k) : suave(.50, .64, k))) * (alto && !sosten ? 0 : h < .56 ? .0 : 1);
      if (w > .003) palma(l, [l * .235, yl(h) + .045, rl(T.r0 + ancho) - .06], w, [l * .75, .15, -.9]);
      if (w < .6) { const q = suave(.5, .8, k) * (1 - w); brazoSuelto(l, .35 * q, .35 * q, .35 * q); }
    }
  }
  // ---- subir a un vehículo o bajar de él. Todo va en el marco del vehículo, el mismo de la pose sentada.
  // K: [k, cadera x y z, giro, tronco, ladea, cabeza, tobillo izquierdo x y z punta, derecho x y z punta, muñeca izquierda x y z peso, derecha x y z peso]
  // V: { K, k, esc, fin: matrices de la pose sentada, cab: pendiente del vehículo }
  function monta(J_, t_, dt_, V) {
    J = J_; t = t_; dt = dt_; G = J.G; O = ciudad.gentio.oficio; p = Marcha.pie;
    J.nPose = performance.now();
    yo.fase = 'suelo';
    const q = curva(V.k, V.K), e = V.esc, giro = q[3], c = Math.cos(giro), s = Math.sin(giro), derecho = [c, 0, -s], frente = [s, 0, c];
    base();
    const C0 = O.lugar(G, 0), C = [q[0] / e, q[1] / e, q[2] / e];
    O.mueve(G, O.TODO, C[0] - C0[0], C[1] - C0[1], C[2] - C0[2]);
    O.gira(G, O.TODO, O.eje(Y, giro), C);
    O.gira(G, O.TODO, O.eje(derecho, q[4] * .5 + V.cab * (1 - V.k)), C); // en una cuesta, de pie va a plomo
    O.gira(G, O.TRONCO[1], O.eje(derecho, q[4] * .28), O.lugar(G, 1));
    O.gira(G, O.TRONCO[3], O.eje(derecho, q[4] * .22), O.lugar(G, 3));
    if (q[5]) { O.gira(G, O.TODO, O.eje(Z, q[5] * .55), C); O.gira(G, O.TRONCO[1], O.eje(Z, q[5] * .45), O.lugar(G, 1)); }
    dobla(4, derecho, q[6] * .4 - q[4] * .3); dobla(5, derecho, q[6] * .6 - q[4] * .35);
    for (const [l, i] of [[1, 7], [-1, 11]]) {
      const b = l > 0 ? 16 : 20, ci = Math.cos(q[i + 3]), si = Math.sin(q[i + 3]), por = v => [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
      O.dobla(G, b, b + 1, b + 2, [q[i] / e, q[i + 1] / e, q[i + 2] / e], por([l * .16, .35, 1]));
      O.orienta(G, b + 2, por([0, -ci, si]), por([l * .16, si, ci]));
    }
    for (const [l, i] of [[1, 15], [-1, 19]]) {
      const w = clamp(q[i + 3], 0, 1), b = l > 0 ? 7 : 12;
      dobla(b, Z, l * .10); dobla(b + 1, derecho, -.35);
      if (w > .01) brazo(l, [q[i] / e, q[i + 1] / e, q[i + 2] / e], w, [l * .8 * c - .5 * s, -.7, -l * .8 * s - .5 * c], null);
    }
    const w = suave(V.traje > .8 ? .94 : .84, 1, V.k);
    if (w > 0) { // lo último es la pose de manejar de verdad: al cambiar de una a otra no se nota
      const P = locales(G, t.e, yo.M1 || (yo.M1 = O.pose())), Q = locales(V.fin, t.e, yo.M2 || (yo.M2 = O.pose()));
      O.junta(P, Q, w);
      PERSONAS.globales(P.q, 0, P.t, 0, t.e, G);
    }
    funde();
    return G;
  }
  // Pasa la pose que hay a otro marco: gira a (radianes) y corre (x, y, z), en unidades de la figura. Sirve para que la siguiente entre sin salto
  function cambiaMarco(J_, t_, a, x, y, z, k, dura) {
    J = J_; t = t_; G = J.G; O = ciudad.gentio.oficio;
    O.gira(G, O.TODO, O.eje(Y, a), [0, 0, 0]);
    for (let b = 0; b < 24; b++) for (const i of [3, 7, 11]) G[b * 12 + i] *= k;
    O.mueve(G, O.TODO, x, y, z);
    guarda(dura);
  }
  function posa() {
    if (p.fase === 'aire') aire();
    else if (p.fase === 'rueda') rueda();
    else trepa();
  }

  return { cuadro, mirada, marcha, encima, posa, funde, monta, cambiaMarco, locales, guarda: (J_, t_, dura) => { J = J_; t = t_; G = J.G; O = ciudad.gentio.oficio; guarda(dura); }, suma, yo, curva, suave, dobla, brazo, palma,
    fundeVehiculo(J_, t_, dt_) { if (fundido.k <= 0) return; J = J_; t = t_; dt = dt_; G = J.G; O = ciudad.gentio.oficio; funde(); },
    pon(J_, t_, dt_) { J = J_; t = t_; dt = dt_; G = J.G; p = Marcha.pie; O = ciudad.gentio.oficio; } };
})();
