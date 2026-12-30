// Ratón preso y control de juego en la calle.
// Ratón: un clic sobre la imagen lo captura y desde ahí se mira sin arrastrar. Lo sueltan Esc, un diálogo, el mapa, la pausa o una ficha;
// si lo soltó el juego, vuelve solo al cerrar el panel. Si el navegador lo niega, queda el arrastre de siempre.
// Control de juego: se detecta al pulsar cualquier botón. Escribe Mando.gamepad, que lee mandos() en andar.js, y lo demás lo pide
// con las mismas teclas del teclado. Sin control conectado no se consulta nada.
'use strict';
const control = (() => {
  const VISTO = 'pereira-renace.raton';
  const RITMO = { baja: .065, media: .11, alta: .18 };       // grados por píxel con el ratón preso
  const cuerpo = document.body;
  const imagen = $('lienzo');
  tacto.ajustes.sensible ??= 'media';
  tacto.ajustes.invertir ??= false;
  const ritmo = () => RITMO[tacto.ajustes.sensible] || RITMO.media;
  const arriba = () => tacto.ajustes.invertir ? -1 : 1;
  const enCalle = () => !!est.andar && $('cuadro').hidden && !cuerpo.classList.contains('en-modal') && !cuerpo.classList.contains('en-inicio') && !mapaJuego.abierto;

  // ---------------------------------------------------------------- ratón preso
  let puede = !!imagen.requestPointerLock && !tacto.deMano;
  let tomado = 0;             // hora en que quedó preso
  let suelto = -1e4;          // hora en que se soltó
  let pide = 0;               // hora de la última petición sin respuesta
  let negadas = 0;            // a la segunda negación seguida se deja de pedir y queda el arrastre
  let vuelve = false;         // lo soltó un panel del juego: se retoma al cerrarlo
  let toque = null;           // clic que pidió la captura, por si el navegador la niega
  let veces = 0;              // cuántas veces se ha explicado cómo volver
  const punto = document.createElement('i');
  punto.id = 'puntoMira';
  punto.hidden = true;
  cuerpo.append(punto);
  const libre = () => enCalle() && !tacto.on && $('ficha').hidden && !document.hidden;

  function prende(e) {
    toque = e ? [e.clientX, e.clientY] : null;
    pide = performance.now();
    try {
      const r = imagen.requestPointerLock();
      r?.catch?.(niega);
    } catch (x) {
      niega();
    }
  }
  function niega() {
    if (!pide) return; // la promesa y el evento avisan los dos
    pide = 0;
    const t = performance.now();
    if (t - suelto < 2500) return; // recién soltado con Esc, el navegador pide esperar un momento: sirve el siguiente clic
    if (!toque) return;
    if (++negadas > 1) puede = false;
    juego.abreEn(...toque);
  }
  function cambio() {
    const si = document.pointerLockElement === imagen;
    if (si === !!Marcha.preso) return;
    const t = performance.now();
    pide = 0;
    Marcha.preso = si;
    cuerpo.classList.toggle('preso', si);
    pt.clear();
    if (si) {
      tomado = t;
      negadas = 0;
      vuelve = false;
      if (!libre()) return document.exitPointerLock();
      let visto = false;
      try {
        visto = !!localStorage.getItem(VISTO);
        localStorage.setItem(VISTO, 1);
      } catch (e) { /* sin almacenamiento */ }
      if (!visto) avisa('Mueva el ratón para mirar. Un clic abre la ficha del edificio que quede en el centro. Esc suelta el ratón.', 8000);
      return;
    }
    suelto = t;
    punto.hidden = true;
    if (enCalle() && !vuelve && !document.hidden && $('ficha').hidden && veces++ < 2) avisa('Ratón libre. Un clic sobre la imagen lo retoma. Esc otra vez abre la pausa.', 4500);
  }
  document.addEventListener('pointerlockchange', cambio);
  document.addEventListener('pointerlockerror', niega);
  addEventListener('webglcontextlost', () => Marcha.preso && document.exitPointerLock(), true);
  document.addEventListener('mousemove', e => {
    if (!Marcha.preso) return;
    const dx = e.movementX;
    const dy = e.movementY;
    if (Math.abs(dx) > 500 || Math.abs(dy) > 500 || performance.now() - tomado < 60) return; // salto falso del puntero al quedar preso
    if (dx || dy) Marcha.gira(-dx * ritmo(), dy * ritmo() * .78 * arriba());
  });
  // Clic en la calle sin arrastrar. Verdadero si ya quedó atendido
  function clic(e) {
    if (e.pointerType !== 'mouse') return false;
    if (Marcha.preso) {
      if (performance.now() - tomado > 600) ficha();
      return true;
    }
    if (!puede || tacto.on || !enCalle()) return false;
    cierraFicha();
    prende(e);
    return true;
  }
  // Ficha de lo que está en el centro de la imagen; en marcha no se abre, para no tapar la calle
  function ficha() {
    if (Math.abs(B.v) < 2.5) juego.abreEn(innerWidth / 2, innerHeight / 2);
  }
  addEventListener('keydown', e => {
    if (e.key.toLowerCase() !== 'i' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !enCalle() || e.target.matches?.('input,select,textarea')) return;
    if ($('ficha').hidden) ficha();
    else cierraFicha();
  });
  // Un punto discreto en el centro avisa que hay un edificio con ficha
  let tPunto = 0;
  function cuadroRaton(t) {
    if (vuelve && !est.andar) vuelve = false; // salió de la calle: al volver, el ratón se toma con un clic
    if (Marcha.preso && !libre()) {
      vuelve = true;
      document.exitPointerLock();
    } else if (vuelve && !Marcha.preso && !pide && libre() && t - suelto > 120) {
      vuelve = false;
      prende();
    }
    if (!Marcha.preso || t < tPunto) return;
    tPunto = t + 220;
    const p = Math.abs(B.v) < 2.5 && !controlJuego.quieto ? pica(innerWidth / 2, innerHeight / 2) : null;
    punto.hidden = !(p && p.b >= 0 && Math.hypot(p.x - B.x, p.z - B.z) < 160);
  }

  // ---------------------------------------------------------------- control de juego
  const G = Mando.gamepad = { activo: false, x: 0, y: 0, gas: 0, freno: 0, mano: false, prisa: false, atras: false };
  const BOTON = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, LS: 10, RS: 11, SUBE: 12, BAJA: 13, IZQ: 14, DER: 15 };
  const TECLAS = { X: ['e', 'KeyE'], Y: ['f', 'KeyF'], LB: ['p', 'KeyP'], BACK: ['c', 'KeyC'] };
  const hundidas = new Set();  // botones que están haciendo de tecla
  const ORDEN = ['pie', 'moto', 'carro', 'volqueta', 'bici'];
  let hay = false;
  let antes = 0;               // botones pulsados en el cuadro anterior, un bit por botón
  let corre = false;           // clic de la palanca izquierda: corre hasta detenerse
  let fondo = 0;               // tiempo con el acelerador a fondo
  let giro = 0;                // la mirada toma velocidad si la palanca se sostiene
  let repite = 0;              // espera para repetir en los menús
  let tGolpe = 9;
  const mira = () => { hay = !!elegido(); if (!hay) usa(false); };
  addEventListener('gamepadconnected', mira);
  addEventListener('gamepaddisconnected', mira);
  function elegido() {
    let q = null;
    for (const g of navigator.getGamepads?.() || []) if (g?.connected && g.axes.length >= 4 && g.buttons.length >= 10 && (!q || g.mapping === 'standard' && q.mapping !== 'standard')) q = g;
    return q;
  }
  function usa(si) { // manda lo último que se usó: el control o el teclado
    if (si === G.activo) return;
    G.activo = si;
    if (!si) {
      Object.assign(G, { x: 0, y: 0, gas: 0, freno: 0, mano: false, prisa: false, atras: false });
      sueltaTeclas();
    }
    cuerpo.classList.toggle('con-control', si);
    rotula();
    dispatchEvent(new CustomEvent('mando', { detail: { on: tacto.on } }));
    if (si && est.andar && enCalle()) avisa(ayudaDe(est.andar), 6000, true);
  }
  addEventListener('keydown', e => e.isTrusted && usa(false), true);
  addEventListener('pointerdown', e => e.isTrusted && usa(false), true);

  function tecla(tipo, [key, code]) {
    cuerpo.dispatchEvent(new KeyboardEvent(tipo, { key, code, bubbles: true, cancelable: true }));
  }
  function sueltaTeclas() {
    for (const n of hundidas) tecla('keyup', TECLAS[n]);
    hundidas.clear();
  }
  // Zona muerta redonda y curva suave: fino cerca del centro, todo al fondo
  const vara = { x: 0, y: 0 };
  function palanca(x, y, muerta, curva) {
    const l = Math.hypot(x, y);
    const k = l > muerta ? clamp((l - muerta) / (.96 - muerta), 0, 1) ** curva / l : 0;
    vara.x = x * k;
    vara.y = y * k;
    return vara;
  }
  // La tecla que se pide en pantalla se rotula con el botón que hace lo mismo
  const EQUIVALE = { E: 'X', F: 'Y' };
  const rotulo = $('avisoEP').querySelector('kbd');
  function rotula() {
    const l = rotulo.textContent;
    if (G.activo && EQUIVALE[l]) rotulo.textContent = EQUIVALE[l];
    else if (!G.activo) for (const k in EQUIVALE) if (EQUIVALE[k] === l) rotulo.textContent = k;
  }
  function cuadroControl(dt) {
    const g = elegido();
    if (!g) return mira();
    if (G.activo) rotula();
    let ahora = 0;
    for (let i = 0; i < Math.min(17, g.buttons.length); i++) if (g.buttons[i].pressed || g.buttons[i].value > .5) ahora |= 1 << i;
    const nuevos = ahora & ~antes;
    const [ix, iy, dx, dy] = g.axes;
    if (nuevos || Math.hypot(ix, iy) > .4 || Math.hypot(dx, dy) > .4) usa(true);
    const baja = n => (ahora >> BOTON[n] & 1) === 1;
    const pulsa = n => (nuevos >> BOTON[n] & 1) === 1;
    antes = ahora;
    if (!G.activo) return;
    if (!enCalle()) {
      Object.assign(G, { x: 0, y: 0, gas: 0, freno: 0, mano: false, prisa: false, atras: false });
      sueltaTeclas();
      return menu(dt, pulsa, ix, iy, dy);
    }
    const pie = est.andar === 'pie';
    const v = Math.abs(B.v);
    const p = palanca(ix, iy, .16, pie ? 1.15 : 1);
    G.y = pie ? -p.y : 0;
    // el timón solo mira el eje horizontal, con su propia zona muerta
    G.x = pie ? p.x : Math.sign(ix) * clamp((Math.abs(ix) - .1) / .86, 0, 1) ** 1.6;
    G.gas = clamp((g.buttons[BOTON.RT].value - .04) / .92, 0, 1);
    G.freno = clamp((g.buttons[BOTON.LT].value - .04) / .92, 0, 1);
    G.mano = baja('A') || !pie && baja('RB');
    fondo = G.gas > .95 ? fondo + dt : 0;
    if (pulsa('LS')) corre = !corre;
    if (Math.hypot(G.x, G.y) < .3) corre = false;
    G.prisa = baja('B') || (pie ? corre : fondo > 1.5);
    G.atras = baja('RS');
    // mirar: curva, y un poco más rápido si se sostiene hasta el fondo
    const m = palanca(dx, dy, .14, 1.9);
    const l = Math.hypot(m.x, m.y);
    giro += ((l > .9 ? 1 : 0) - giro) * (1 - Math.exp(-dt * 3));
    if (l) {
      const k = ritmo() / RITMO.media * (1 + giro * .45) * dt;
      Marcha.gira(-m.x * 145 * k, m.y * 72 * k * arriba());
    }
    for (const n in TECLAS) {
      if (pulsa(n)) {
        hundidas.add(n);
        tecla('keydown', TECLAS[n]);
      } else if (hundidas.has(n) && !baja(n)) {
        hundidas.delete(n);
        tecla('keyup', TECLAS[n]);
      }
    }
    if (pulsa('B') && !$('ficha').hidden) cierraFicha();
    if (pulsa('START')) juego.abrePausa();
    if (pulsa('SUBE')) mapaJuego.abre();
    if (pulsa('BAJA')) $('ficha').hidden ? ficha() : cierraFicha();
    const paso = pulsa('DER') - pulsa('IZQ');
    if (paso) {
      const n = (ORDEN.indexOf(est.andar) + paso + ORDEN.length) % ORDEN.length + 1; // las mismas teclas 1 a 5
      tecla('keydown', [`${n}`, `Digit${n}`]);
      tecla('keyup', [`${n}`, `Digit${n}`]);
    }
    // un choque se siente en las manos
    const S = Toma.estado;
    if (S.tGolpe < tGolpe && v < 30 && tacto.ajustes.vibra) {
      const fuerza = clamp(Math.hypot(S.gvx, S.gvz) / 3.4, .1, 1);
      g.vibrationActuator?.playEffect?.('dual-rumble', { duration: 90 + fuerza * 160, strongMagnitude: fuerza * .8, weakMagnitude: fuerza * .5 })?.catch?.(() => {});
    }
    tGolpe = S.tGolpe;
  }
  // En los paneles: cruceta o palanca izquierda para escoger, A acepta, B o Start cierra, palanca derecha desplaza el texto
  const PANELES = ['caida', 'cuadro', 'dialogo', 'tarjeta', 'pausa', 'mapa', 'inicio'];
  function menu(dt, pulsa, ix, iy, dy) {
    const panel = PANELES.map($).find(e => e && !e.hidden);
    if (!panel) return;
    if (pulsa('B') || pulsa('START')) return tecla('keydown', ['Escape', 'Escape']);
    const visibles = [...panel.querySelectorAll('button,summary,a[href],input,select')].filter(e => !e.disabled && e.getClientRects().length);
    const actual = visibles.indexOf(document.activeElement);
    if (pulsa('A') || pulsa('X')) return (visibles[actual] || panel.querySelector('.fuerte:not([hidden])') || visibles[0])?.click();
    if (Math.abs(dy) > .2) (panel.querySelector('.caja') || panel).scrollTop += dy * 900 * dt;
    let paso = pulsa('BAJA') + pulsa('DER') - pulsa('SUBE') - pulsa('IZQ');
    const empuja = Math.abs(iy) > .55 ? Math.sign(iy) : Math.abs(ix) > .55 ? Math.sign(ix) : 0;
    repite = empuja ? repite - dt : 0;
    if (empuja && repite <= 0) {
      paso = empuja;
      repite = repite < -.9 || !repite ? .38 : .16;
    }
    if (!paso || !visibles.length) return;
    const e = visibles[actual < 0 ? 0 : (actual + paso + visibles.length) % visibles.length];
    e.focus();
    e.scrollIntoView({ block: 'nearest' });
  }

  // ---------------------------------------------------------------- lo que se explica en pantalla
  const AYUDA = {
    pie: 'Palanca izquierda para caminar, B para correr, A para saltar, palanca derecha para mirar. X: hablar y trabajar. Y: subir a un vehículo.',
    ruedas: 'RT para acelerar, LT para frenar y retroceder, palanca izquierda para girar. RB: freno de mano. Y: bajarse.'
  };
  function ayuda(modo, texto) { // texto: la ayuda del teclado
    if (G.activo) return AYUDA[modo === 'pie' ? 'pie' : 'ruedas'];
    const mirar = Marcha.preso ? 'Mueva el ratón para mirar.' : puede ? 'Un clic en la imagen permite mirar con el ratón.' : 'Arrastre para mirar.';
    return texto.includes('Arrastre para mirar.') ? texto.replace('Arrastre para mirar.', mirar) : texto.replace('C: cambiar', `${mirar} C: cambiar`);
  }
  function lista(modo) { // controles de la pausa: [control, para qué sirve]
    const l = controlesDe(modo);
    if (!G.activo) {
      const i = tacto.on ? -1 : l.findIndex(q => q[0] === 'Arrastrar');
      if (i >= 0) l.splice(i, 1, puede ? ['Ratón', 'Mirar alrededor. Un clic en la imagen lo activa y Esc lo suelta'] : l[i],
        puede ? ['Clic o I', 'Ficha del edificio que está en el centro'] : ['Clic', 'Ficha del edificio'], ['X sostenida', 'Mirar hacia atrás']);
      return l;
    }
    const bici = modo === 'bici';
    return [
      ...(modo === 'pie' ? [['Palanca izquierda', 'Caminar'], ['B', 'Correr. También con un clic de la palanca izquierda'], ['A', 'Saltar, trepar un muro bajo o pasar por encima'], ['Y', 'Subir a un vehículo']]
        : [['RT', bici ? 'Pedalear' : 'Acelerar'], ['LT', 'Frenar y retroceder'], ['Palanca izquierda', 'Girar'], ['RB o A', 'Freno de mano'], ['LB', bici ? 'Timbre' : 'Pito'], ['Y', 'Bajarse']]),
      ['Palanca derecha', 'Mirar alrededor. Con un clic sostenido, hacia atrás'], ['X', est.juego ? 'Hablar y trabajar' : 'Volver a la vía si queda atascado'], ['Back', 'Cambiar cámara'],
      ['Cruceta a los lados', 'Cambiar de vehículo'], ['Cruceta arriba', 'Mapa'], ['Cruceta abajo', 'Ficha del edificio que está en el centro'], ['Start', 'Pausa']
    ];
  }

  return {
    clic, ficha, ayuda, lista,
    // Una vez por cuadro, también con un panel abierto
    cuadro(dt) {
      if (puede) cuadroRaton(performance.now());
      if (hay) cuadroControl(dt);
    },
    // Esc suelta el ratón y nada más: verdadero si esa pulsación ya se gastó en soltarlo. La siguiente abre la pausa
    escapa() {
      if (!Marcha.preso) return performance.now() - suelto < 180 && !vuelve;
      document.exitPointerLock();
      return true;
    },
    get puede() { return puede; }
  };
})();
