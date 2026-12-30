// Sonido sintetizado con WebAudio: motores, pasos, ambiente y tonos del juego. No usa archivos ni red.
// Permanece apagado hasta el primer gesto, como exigen los navegadores.
'use strict';
const sonido = (() => {
  let ctx = null, salida = null, vivo = 0, ruidoBlanco = null, ruidoGrave = null, motor = null, capas = null, chirrido = null, proximoPajaro = 4, izquierda = 1;
  const CLAVE = 'pereira-renace.sonido';
  const yo = { on: true };
  try { yo.on = localStorage.getItem(CLAVE) !== '0'; } catch (e) { /* sin almacenamiento */ }

  const ahora = () => ctx.currentTime;
  const hacia = (param, valor, tau = .08) => param.setTargetAtTime(valor, ahora(), tau);
  function buferRuido(segundos, grave) {
    const n = ctx.sampleRate * segundos | 0, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    let a = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      if (grave) { a = (a + .02 * w) / 1.02; d[i] = a * 3.2; } else d[i] = w * .5;
    }
    for (let i = 0, m = Math.min(4000, n >> 2); i < m; i++) d[i] = d[i] * (i / m) + d[n - m + i] * (1 - i / m); // empalme sin chasquido
    return b;
  }
  const ganancia = (v, destino) => { const g = ctx.createGain(); g.gain.value = v; g.connect(destino); return g; };
  const filtro = (tipo, f, q, destino) => { const x = ctx.createBiquadFilter(); x.type = tipo; x.frequency.value = f; x.Q.value = q; x.connect(destino); return x; };
  const bucle = (bufer, destino) => { const s = ctx.createBufferSource(); s.buffer = bufer; s.loop = true; s.connect(destino); s.start(0, Math.random()); return s; };

  // Abrir la salida de audio puede tomar un par de segundos la primera vez: se hace con la portada a la vista, no con el primer toque
  let previo = null;
  const abreAntes = () => {
    if (!window.pereira?.listo) return setTimeout(abreAntes, 400);
    setTimeout(() => { try { if (yo.on && !ctx) previo = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* se intenta de nuevo con el primer toque */ } }, 1500);
  };
  setTimeout(abreAntes, 1000);
  function arma() {
    ctx = previo || new (window.AudioContext || window.webkitAudioContext)();
    const limite = ctx.createDynamicsCompressor();
    limite.threshold.value = -16;
    limite.connect(ctx.destination);
    salida = ganancia(0, limite);
    ruidoBlanco = buferRuido(2, false);
    ruidoGrave = buferRuido(3, true);
    // motor: explosiones (dos osciladores con distorsión suave) que pasan por el filtro del escape
    const vol = ganancia(0, salida), escape = filtro('lowpass', 300, .9, vol), curva = ctx.createWaveShaper(), k = new Float32Array(257);
    for (let i = 0; i < 257; i++) k[i] = Math.tanh((i / 128 - 1) * 2.4);
    curva.curve = k;
    curva.connect(escape);
    const osc = (tipo, v) => { const o = ctx.createOscillator(), g = ganancia(v, curva); o.type = tipo; o.connect(g); o.start(); return { o, g }; };
    motor = { vol, escape, a: osc('sawtooth', .55), b: osc('triangle', .5), c: osc('sine', .4), rpm: 0, admision: ganancia(0, vol) };
    bucle(ruidoGrave, motor.admision);
    // capas continuas: rodadura, viento, ciudad, lluvia y grillos
    const capa = (bufer, tipo, f, q) => { const g = ganancia(0, salida); return { g, f: (() => { const x = filtro(tipo, f, q, g); bucle(bufer, x); return x; })() }; };
    capas = { rueda: capa(ruidoGrave, 'bandpass', 260, .5), viento: capa(ruidoBlanco, 'bandpass', 700, .4), ciudad: capa(ruidoGrave, 'lowpass', 190, .3), lluvia: capa(ruidoBlanco, 'highpass', 1900, .3), grillos: null };
    // vehículos: grano del piso suelto, lata que roza y lluvia sobre el techo
    capas.grano = capa(ruidoBlanco, 'bandpass', 900, .5);
    capas.roce = capa(ruidoBlanco, 'bandpass', 2300, 1.6);
    capas.techo = capa(ruidoBlanco, 'bandpass', 620, .8);
    // chirrido de llantas: dos tonos ásperos que tiemblan con ruido
    const chi = ganancia(0, salida), paso = filtro('bandpass', 1050, 1.1, chi), tiembla = ganancia(900, paso.detune);
    bucle(ruidoGrave, tiembla);
    chirrido = { g: chi, paso, o: [1, 1.34].map((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = 780 * f;
      bucle(ruidoGrave, ganancia(280, o.frequency));
      o.connect(ganancia(i ? .35 : .6, paso));
      o.start();
      return { o, f };
    }) };
    bucle(ruidoBlanco, ganancia(.5, paso));
    const gr = ganancia(0, salida), trem = ganancia(.5, gr), o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), pulso = ctx.createOscillator(), pg = ganancia(.5, trem.gain);
    o1.frequency.value = 4150;
    o2.frequency.value = 4390;
    pulso.type = 'square';
    pulso.frequency.value = 13;
    o1.connect(trem);
    o2.connect(trem);
    pulso.connect(pg);
    for (const o of [o1, o2, pulso]) o.start();
    capas.grillos = { g: gr };
    setTimeout(alasDeBandada, 600);
  }
  // Una bandada que alza vuelo: palmadas de ala muy cortas, cada paloma a su ritmo; tupidas al comienzo y cada vez más ralas
  let alas = null;
  function alasDeBandada() {
    const R = ctx.sampleRate, b = ctx.createBuffer(2, R * 2.2 | 0, R), [L, D] = [b.getChannelData(0), b.getChannelData(1)], ruido = ruidoBlanco.getChannelData(0);
    let quedan = 34;
    const unas = () => { // de a tres palomas por turno, para no detener la imagen
      for (let k = 0; k < 3 && quedan > 0; k++, quedan--) {
        const lado = Math.random(), f = 8.2 + Math.random() * 2.4, v = .35 + Math.random() * .65;
        let t = Math.random() ** 1.9 * .75;
        for (let i = 0, n = 7 + Math.random() * 6 | 0; i < n && t < 2.1; i++, t += (1 + i * .02) / f) {
          const ini = t * R | 0, largo = R * (.012 + Math.random() * .012) | 0, a = v * Math.exp(-i * .28), de = Math.random() * (ruido.length - largo) | 0;
          for (let j = 0, bajo = 0; j < largo && ini + j < L.length; j++) {
            bajo += (ruido[de + j] - bajo) * .42;
            const q = bajo * a * Math.min(1, j / 40) * (1 - j / largo) ** 2;
            L[ini + j] += q * (1 - lado);
            D[ini + j] += q * lado;
          }
        }
      }
      if (quedan > 0) setTimeout(unas, 30); else alas = b;
    };
    unas();
  }
  function despierta() {
    if (!yo.on) return;
    try {
      if (!ctx) arma();
      if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
    } catch (e) { ctx = null; }
  }
  for (const n of ['pointerdown', 'keydown', 'touchend']) addEventListener(n, despierta, { passive: true, capture: true });
  document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : yo.on && ctx.resume(); });
  // si la escena se detiene (cuadro comparativo abierto), el motor no queda sonando
  setInterval(() => { if (ctx && performance.now() - vivo > 400) hacia(salida.gain, 0, .12); }, 250);

  const listo = () => ctx && yo.on && ctx.state === 'running';
  function soplo(bufer, tipo, f, q, v, dura, cuando = 0, ataque = .004) { // golpe corto de ruido filtrado
    const t = ahora() + cuando, g = ganancia(0, salida), x = filtro(tipo, f, q, g), s = ctx.createBufferSource();
    s.buffer = bufer;
    s.connect(x);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + ataque);
    g.gain.exponentialRampToValueAtTime(.0004, t + ataque + dura);
    s.start(t, Math.random());
    s.stop(t + ataque + dura + .05);
  }
  function nota(f, v, dura, cuando = 0, tipo = 'sine', f2 = f, ataque = .012) {
    const t = ahora() + cuando, g = ganancia(0, salida), o = ctx.createOscillator();
    o.type = tipo;
    o.frequency.setValueAtTime(f, t);
    if (f2 !== f) o.frequency.exponentialRampToValueAtTime(f2, t + dura);
    o.connect(g);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + ataque);
    g.gain.exponentialRampToValueAtTime(.0004, t + ataque + dura);
    o.start(t);
    o.stop(t + ataque + dura + .05);
  }

  // Carácter de cada motor: ralentí y máximo (rpm), explosiones por vuelta, brillo, volumen y cuánto ronca al soltar el acelerador.
  // La marcha, las revoluciones y el corte de cada cambio vienen de la física (manejo.js)
  const MOTORES = {
    moto: { min: 1400, max: 8200, exp: .5, brillo: 620, vol: .17, golpe: .5, ronca: .5 },
    carro: { min: 800, max: 5400, exp: 1.5, brillo: 380, vol: .11, golpe: .25, ronca: .3 },
    volqueta: { min: 620, max: 2300, exp: 1.5, brillo: 300, vol: .20, golpe: .8, ronca: .9 },
  };
  let marcha = 1, rodaba = 0;
  function suenaMotor(dt) {
    const m = MOTORES[est.andar], S = FISICA;
    if (!m) { hacia(motor.vol.gain, 0, .12); return; }
    const v = Math.abs(B.v), corta = S.corte > 0, gas = corta ? 0 : B.gas || 0;
    const giro = B.v < -.2 ? v / 6 : S.rpm, quiere = m.min + (m.max - m.min) * (v < .3 && !S.patina ? gas * .3 : clamp(giro, 0, 1.08) * .92 + gas * .05);
    if (!motor.rpm) motor.rpm = m.min;
    motor.rpm += (quiere - motor.rpm) * (1 - Math.exp(-dt * (quiere > motor.rpm ? 16 : corta ? 13 : 8)));
    // al soltar el acelerador el motor retiene: pierde brillo y ronca más grave
    const f = motor.rpm / 60 * m.exp, carga = corta ? .16 : .42 + gas * .58, retiene = gas || v < 3 ? 0 : clamp(S.rpm, 0, 1);
    hacia(motor.a.o.frequency, f, .02);
    hacia(motor.b.o.frequency, f * 2.005, .02);
    hacia(motor.c.o.frequency, f * .5, .02);
    hacia(motor.c.g.gain, .4 + retiene * m.ronca * .6, .08);
    hacia(motor.escape.frequency, m.brillo * (.5 + carga * .85) + f * (1.4 + gas), corta ? .025 : .06);
    hacia(motor.admision.gain, m.golpe * (.25 + carga * .5 + retiene * m.ronca * .4), .06);
    hacia(motor.vol.gain, m.vol * (.40 + carga * .60) * (dentro() ? .8 : 1), corta ? .02 : .06);
    if (est.andar === 'volqueta') {
      if (S.marcha !== marcha && v > 1) soplo(ruidoGrave, 'lowpass', 320, 1, .22, .07);
      if (rodaba > 1 && v < .15) { soplo(ruidoBlanco, 'highpass', 2600, .4, .05, .34, .05, .02); rodaba = 0; } // aire de los frenos al detenerse
    }
    rodaba = Math.max(v, rodaba * (v < .15 ? 0 : 1));
    marcha = S.marcha;
  }
  function suenaLlantas(ruedas, v, llueve) {
    const d = ruedas && !Marcha.aire ? Marcha.desliza || 0 : 0, tierra = ruedas && Marcha.tierra, pesa = est.andar === 'volqueta' ? .78 : est.andar === 'moto' ? 1.22 : 1;
    const c = est.andar === 'bici' ? .12 : 1, chilla = tierra ? 0 : clamp((d - .16) / .7, 0, 1) * clamp(v / 4 + FISICA.patina, 0, 1) * (llueve ? .18 : 1) * c;
    hacia(chirrido.g.gain, chilla * .062, chilla ? .04 : .09);
    for (const q of chirrido.o) hacia(q.o.frequency, (640 + 260 * d + Math.min(v, 25) * 7) * q.f * pesa, .06);
    hacia(chirrido.paso.frequency, (900 + 420 * d) * pesa, .06);
    hacia(capas.grano.g.gain, tierra ? Math.min(.16, v * .012 + d * .09) : 0, .08);
    const roce = ruedas ? Marcha.roce?.k || 0 : 0;
    hacia(capas.roce.g.gain, roce * (.07 + Math.random() * .05), .03);
    hacia(capas.roce.f.frequency, 1500 + v * 70, .08);
  }
  const dentro = () => typeof vistaDentro === 'function' && vistaDentro();

  // Una vez por cuadro, solo a nivel de calle
  yo.cuadro = dt => {
    vivo = performance.now();
    if (!listo()) return;
    hacia(salida.gain, .8, .2);
    suenaMotor(dt);
    const v = Math.abs(B.v), ruedas = est.andar !== 'pie', noche = ciudad.U.uNoche.value, llueve = est.clima === 'lluvia';
    suenaLlantas(ruedas, v, llueve);
    hacia(capas.rueda.g.gain, ruedas && !Marcha.aire ? Math.min(.34, v * (est.andar === 'bici' ? .008 : .022)) * (llueve ? 1.5 : 1) : 0, .1);
    hacia(capas.rueda.f.frequency, 160 + v * 26 + (llueve ? 700 : 0), .1);
    // el viento crece con el cuadrado de la velocidad; en la cabina llega apagado
    const cabina = est.andar === 'carro' || est.andar === 'volqueta', sopla = ruedas ? clamp((v - 3) / 24, 0, 1) ** 2 : 0;
    hacia(capas.viento.g.gain, sopla * (cabina ? dentro() ? .05 : .085 : .15), .15);
    hacia(capas.viento.f.frequency, 480 + v * 26, .15);
    hacia(capas.techo.g.gain, llueve && cabina ? dentro() ? .11 : .035 : 0, .3);
    hacia(capas.ciudad.g.gain, .15 - noche * .06, .5);
    hacia(capas.lluvia.g.gain, llueve ? cabina && dentro() ? .022 : .055 : 0, .4);
    hacia(capas.grillos.g.gain, noche > .6 && !llueve ? .0032 : 0, .6);
    proximoPajaro -= dt;
    if (proximoPajaro < 0) {
      proximoPajaro = 5 + Math.random() * 11;
      if (noche < .3 && !llueve) {
        const f = 2500 + Math.random() * 1500, n = 2 + Math.random() * 4 | 0;
        for (let i = 0; i < n; i++) nota(f * (1 + (Math.random() - .5) * .1), .008, .07, i * (.11 + Math.random() * .05), 'sine', f * (1.12 + Math.random() * .25));
      }
    }
  };
  yo.paso = v => {
    if (!listo()) return;
    const fuerte = clamp(v / 5, .35, 1), mojado = est.clima === 'lluvia';
    izquierda = -izquierda;
    soplo(ruidoGrave, 'lowpass', 330 + izquierda * 30, .8, .30 * fuerte, .07);
    soplo(ruidoBlanco, 'bandpass', (mojado ? 2600 : 1500) + Math.random() * 400, .7, (mojado ? .05 : .026) * fuerte, mojado ? .13 : .06, .018);
  };
  // fuerza: m/s que se perdieron de golpe. tipo: 'muro', 'lata' (otro vehículo) o 'cae' (la suspensión al aterrizar)
  yo.golpe = (fuerza, tipo = 'muro') => {
    if (!listo()) return;
    const v = clamp(fuerza / 9, .12, 1);
    if (tipo === 'cae') {
      soplo(ruidoGrave, 'lowpass', 150, 1.2, .9 * v, .16);
      nota(74, .16 * v, .16, 0, 'sine', 42, .004);
      return;
    }
    soplo(ruidoGrave, 'lowpass', 180 + 120 * v, .8, .95 * v, .16 + .16 * v);
    nota(96, .20 * v, .18, 0, 'sine', 46, .003);
    soplo(ruidoBlanco, 'bandpass', 950, .8, .13 * v, .10 + .16 * v, .008);
    if (tipo !== 'lata') return;
    for (const [f, a, t] of [[312, .05, .16], [547, .034, .12], [1213, .016, .09]]) nota(f * (.94 + Math.random() * .12), a * v, t, .002, 'triangle', f * .9, .002);
    if (v > .45) soplo(ruidoBlanco, 'highpass', 3400, .5, .05 * v, .22, .03);
  };
  // Palomas (js/palomas.js). fuerza: cuántas alzan vuelo, de 0 a 1; d: distancia en metros
  yo.aleteo = (fuerza, d) => {
    if (!listo() || !alas || d > 70) return;
    const s = ctx.createBufferSource(), g = ganancia(1.25 * clamp(fuerza, .15, 1) / (1 + (d / 9) ** 1.5), salida);
    s.buffer = alas;
    s.playbackRate.value = .94 + Math.random() * .12;
    s.connect(filtro('lowpass', 5200 / (1 + d / 18), .4, filtro('highpass', 260, .4, g)));
    s.start(0, 0, .5 + 1.7 * clamp(fuerza, .15, 1));
  };
  yo.arrullo = d => { // tres sílabas graves con garganteo
    if (!listo()) return;
    const v = .045 / (1 + (d / 3.5) ** 2), tono = 285 + Math.random() * 50, t = ahora();
    if (v < .003) return;
    const g = ganancia(0, salida), trem = ganancia(.68, filtro('lowpass', 620, .5, g)), o = ctx.createOscillator(), p = ctx.createOscillator();
    o.type = 'triangle';
    o.connect(trem);
    p.frequency.value = 20 + Math.random() * 5;
    p.connect(ganancia(.32, trem.gain));
    let u = t + .02;
    for (const [dura, alto, vol] of [[.26, 1, .7], [.52, 1.17, 1], [.34, .95, .6]]) {
      o.frequency.setValueAtTime(tono * alto * .94, u);
      o.frequency.linearRampToValueAtTime(tono * alto, u + dura * .4);
      o.frequency.linearRampToValueAtTime(tono * alto * .90, u + dura);
      g.gain.setValueAtTime(0, u);
      g.gain.linearRampToValueAtTime(v * vol, u + dura * .3);
      g.gain.linearRampToValueAtTime(0, u + dura);
      u += dura + .06;
    }
    for (const x of [o, p]) { x.start(t); x.stop(u + .05); }
  };
  // Pito de cada vehículo: suena mientras se sostiene y tiene un toque mínimo. La bicicleta lleva timbre.
  const PITOS = { moto: [560, 566], carro: [415, 523], volqueta: [262, 330, 392] };
  let bocina = null;
  yo.pito = on => {
    if (!on) {
      const p = bocina;
      bocina = null;
      if (p) setTimeout(() => {
        hacia(p.g.gain, 0, .025);
        for (const o of p.o) o.stop(ahora() + .2);
      }, Math.max(0, 170 - (performance.now() - p.t)));
      return;
    }
    if (bocina) return;
    despierta();
    if (!listo()) return;
    if (est.andar === 'bici') {
      for (const t of [0, .16]) { nota(2350, .05, .55, t, 'sine', 2350, .002); nota(3890, .018, .3, t, 'sine', 3890, .002); }
      return;
    }
    const f = PITOS[est.andar];
    if (!f) return;
    const g = ganancia(0, salida), x = filtro('lowpass', est.andar === 'volqueta' ? 1500 : 2300, .7, g);
    bocina = { g, t: performance.now(), o: f.map(h => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = h;
      o.connect(x);
      o.start();
      return o;
    }) };
    hacia(g.gain, .075, .012);
  };
  // Pito de otro conductor, a d metros: uno o dos toques cortos, más apagados con la distancia. azar: de 0 a 1, propio de cada vehículo
  yo.pitoAjeno = (d, tipo, azar) => {
    if (!listo() || d > 70) return;
    const v = .05 / (1 + (d / 11) ** 1.6), g = ganancia(0, filtro('lowpass', 2400 / (1 + d / 22), .6, salida)), t = ahora() + .01, toques = azar > .55 ? 2 : 1;
    let u = t;
    for (let i = 0; i < toques; i++) {
      const dura = .13 + azar * .16;
      g.gain.setTargetAtTime(v, u, .012);
      g.gain.setTargetAtTime(0, u + dura, .025);
      u += dura + .12;
    }
    for (const h of PITOS[tipo]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = h * (.93 + azar * .14);
      o.connect(g);
      o.start(t);
      o.stop(u + .2);
    }
  };
  // 'logro': cierre sobrio de una misión. 'accion': respuesta corta. 'obra': martillo y material de construcción.
  yo.toca = cual => {
    despierta();
    if (!listo()) return;
    vivo = performance.now();
    hacia(salida.gain, .8, .02);
    if (cual === 'logro') [[261.6, 0], [329.6, .16], [392, .32], [523.3, .52]].forEach(([f, t]) => { nota(f, .085, 1.9, t, 'sine', f, .03); nota(f * 2, .018, 1.2, t, 'triangle', f * 2, .03); });
    else if (cual === 'accion') { nota(523, .05, .10, 0, 'sine'); nota(784, .035, .14, .06, 'sine'); }
    else if (cual === 'obra') {
      const f = 900 + Math.random() * 350;
      nota(f, .045, .09, 0, 'triangle', f * .82, .002);
      nota(f * 2.71, .018, .06, 0, 'sine', f * 2.6, .002);
      soplo(ruidoGrave, 'lowpass', 520, 1, .34, .08);
      soplo(ruidoBlanco, 'bandpass', 2300, .6, .022, .16, .05, .03);
    }
  };
  yo.alterna = on => {
    yo.on = on === undefined ? !yo.on : !!on;
    try { localStorage.setItem(CLAVE, yo.on ? '1' : '0'); } catch (e) { /* sin almacenamiento */ }
    if (yo.on) despierta(); else if (ctx) { hacia(salida.gain, 0, .03); setTimeout(() => { if (!yo.on) ctx.suspend(); }, 160); }
    if (typeof avisa === 'function') avisa(yo.on ? 'Sonido activado' : 'Sonido silenciado', 1600);
    dispatchEvent(new CustomEvent('sonido', { detail: { on: yo.on } }));
    return yo.on;
  };
  return yo;
})();
