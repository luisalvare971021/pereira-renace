// Bucle principal y arranque.
'use strict';

// ---- sombras: cada cascada se vuelve a dibujar solo cuando la vista se sale de su zona
const soloAntes = () => est.modo === 'antes' && !est.juego;
function sombras() {
  if (est.cal === 'baja') return sinSombras();
  const c = est.bici ? [B.x, B.z, 34] : [V.x, V.z, clamp(V.d * .34, 40, 900)];
  const nuevo = !sombraP;
  if (nuevo) sombraP = [];
  ciudad.antes.visible = soloAntes();
  ciudad.despues.visible = !soloAntes();
  const y = H(c[0], c[1]);
  let dibujadas = 0;
  soles.forEach((l, i) => {
    const r = Math.min(c[2] * [1, 3.2, 10][i], [900, 2600, 7000][i]);
    const p = sombraP[i];
    if (p && Math.hypot(c[0] - p[0], c[1] - p[1]) < r * .16 && Math.abs(r / p[2] - 1) < .2) return;
    if (!nuevo && i === 2 && p && T - p[3] < .5) return;
    if (!nuevo && p && est.bici && dibujadas) return; // en marcha, una cascada por cuadro para no dar tirones
    dibujadas++;
    sombraP[i] = [c[0], c[1], r, T];
    // se ancla a la rejilla de téxeles para que el borde de la sombra no tiemble
    l.target.position.set(c[0], y, c[1]);
    l.position.copy(l.target.position).addScaledVector(est.dir, 3500 + r);
    const s = l.shadow.camera;
    const R = r * 1.12;
    s.left = s.bottom = -R;
    s.right = s.top = R;
    s.near = 50;
    s.far = 7000 + r * 2.4;
    s.updateProjectionMatrix();
    l.shadow.normalBias = R / l.shadow.mapSize.x * 2.4;
    l.shadow.radius = 1.6;
    l.shadow.needsUpdate = true;
  });
}
// En calidad baja no se apagan las luces con sombra (obligaría a recompilar todo): se dibuja una vez un mapa vacío, fuera de la ciudad.
function sinSombras() {
  if (sombraP) return;
  sombraP = [];
  for (const l of soles) {
    if (l.shadow.mapSize.x > 8) { // vacío da igual de qué tamaño sea: así no ocupa memoria
      l.shadow.map?.dispose();
      l.shadow.map = null;
      l.shadow.mapSize.set(8, 8);
    }
    l.target.position.set(1e5, 0, 1e5);
    l.position.copy(l.target.position).addScaledVector(est.dir, 100);
    const s = l.shadow.camera;
    s.left = s.bottom = -1;
    s.right = s.top = 1;
    s.near = 50;
    s.far = 150;
    s.updateProjectionMatrix();
    l.shadow.needsUpdate = true;
  }
}

// ---- pintura
function pinta(despues, x, w) {
  ciudad.antes.visible = !despues;
  ciudad.despues.visible = despues;
  const x0 = Math.round(x * post.w);
  const x1 = Math.round((x + w) * post.w);
  post.col.scissorTest = w < 1;
  post.col.scissor.set(x0, 0, x1 - x0, post.h);
  ren.setRenderTarget(post.col);
  ren.render(esc3, cam);
}
function pintaEscena() {
  if (est.juego) return pinta(true, 0, 1); // el juego ocurre siempre después del terremoto
  if (est.modo !== 'comparar') return pinta(est.modo === 'despues', 0, 1);
  pinta(false, 0, est.corte);
  pinta(true, est.corte, 1 - est.corte);
}
// Descarta lo que por distancia o altura no alcanza a verse
function ajustaVisibles(c, alt) {
  const lejos = { alta: 6000, media: 3200, baja: 1500 }[est.cal] * ritmo.alcance;
  for (const m of ciudad.bosque) m.visible = est.arboles !== false && Math.hypot(m.centro[0] - c.x, m.centro[1] - c.z) < lejos + 640;
  for (const m of ciudad.capas.edificios) {
    const q = m.geometry.boundingSphere;
    if (!q || m.isInstancedMesh || m.parent !== ciudad.raiz) continue;
    m.visible = est.edificios !== false && (!est.bici || Math.hypot(q.center.x - c.x, q.center.z - c.z) < 2200 * ritmo.alcance + q.radius);
  }
  ciudad.postes.visible = est.alumbrado !== false && alt < 260;
  ciudad.mov[2].im.visible = est.peatones !== false && alt < 500;
  ciudad.luces.visible = est.alumbrado !== false && ciudad.U.uNoche.value > .03;
}
// En teléfonos y tabletas la nitidez y el alcance siguen al ritmo del equipo: por debajo de 30 cuadros baja
// la resolución y, si eso no ayuda, acorta la ciudad que se dibuja. Cuando sobran cuadros, los recupera.
const ritmo = (() => {
  const CLAVE = 'pereira-renace.nitidez';
  const PASOS = [.5, .6, .7, .85, 1, 1.2, 1.45, 1.75, 2.1];
  const yo = { on: tacto.deMano, i: 4, alcance: 1, fps: 0, cambios: 0 };
  if (yo.on) {
    yo.alcance = .8;
    try { Object.assign(yo, JSON.parse(localStorage.getItem(CLAVE))); } catch (e) { /* sin almacenamiento */ }
    if (VUELVE) Object.assign(yo, { i: Math.min(yo.i, 2), alcance: Math.min(yo.alcance, .6) }); // viene de quedarse sin memoria
    yo.i = clamp(yo.i | 0, 0, PASOS.length - 1);
    yo.alcance = clamp(+yo.alcance || .8, .4, 1);
  }
  const maximo = () => {
    let i = PASOS.length - 1;
    while (i > 4 && PASOS[i - 1] >= devicePixelRatio) i--;
    return i;
  };
  const techo = {};              // hasta cuándo no se intenta de nuevo un escalón que no aguantó
  let n = 0;
  let suma = 0;
  let salta = 1.5;               // segundos sin medir tras cargar o tras un cambio
  let sobran = 0;
  let tirones = 0;
  let antes = 0;
  let prueba = null;             // { baja | sube, antes, otra }
  let terco = 0;                 // hasta cuándo bajar la resolución no sirve
  let raudo = 15;                // segundos de arranque: una sola medida buena basta y se sube de a dos escalones
  let enCalle = false;
  addEventListener('andar', e => { // la calle pesa distinto que la portada: se mide de nuevo
    if (!e.detail.modo || enCalle) return;
    enCalle = true;
    n = suma = sobran = 0;
    salta = Math.max(salta, .5);
    prueba = null;
    if (raudo > -1) raudo = 15;
  });
  yo.aplica = () => {
    const r = Math.min(PASOS[Math.min(yo.i, maximo())], Math.max(1, devicePixelRatio)) / tacto.k;
    if (!yo.on || Math.abs(ren.getPixelRatio() - r) < .01) return;
    ren.setPixelRatio(r);
    tam();
  };
  function pon(i, alcance, p) {
    prueba = p;
    yo.i = i;
    yo.alcance = alcance;
    yo.cambios++;
    n = suma = sobran = 0;
    salta = .7;
    yo.aplica();
    try { localStorage.setItem(CLAVE, JSON.stringify({ i, alcance })); } catch (e) { /* sin almacenamiento */ }
  }
  yo.mide = t => {
    const dt = (t - antes) / 1000; // el bucle recorta el suyo a 0,1 s y aquí interesa el verdadero
    antes = t;
    if (!yo.on || document.hidden || mapaJuego.abierto) return;
    if (raudo > 0) raudo = Math.max(0, raudo - Math.min(dt, .2)); // el primer cuadro trae consigo toda la carga
    if (salta > 0) { salta -= dt; return; }
    tirones = dt > .24 ? tirones + 1 : 0;
    if (tirones && tirones < 4) return; // un tirón suelto no cuenta; varios seguidos, sí
    n++;
    suma += dt;
    if (suma < (raudo > 0 ? .8 : 1.4) || n < 12 && suma < 3) return;
    const f = yo.fps = n / suma;
    const p = prueba;
    n = suma = 0;
    prueba = null;
    if (f < 42 && (enCalle || p?.sube)) raudo = -1; // no sobra tanto: de aquí en adelante, con calma
    if (p?.sube && f < 42) { // no lo aguantó
      techo[p.sube] = t + 9e4;
      if (p.de) return pon(p.de[0], p.de[1], null);
      return p.sube === 'alcance' ? pon(yo.i, yo.alcance - .2, null) : pon(yo.i - 1, yo.alcance, null);
    }
    if (p?.baja && f < p.antes * 1.08) {
      // la escena pudo ponerse más pesada justo entonces: prueba otro escalón antes de concluir
      if (!p.otra && yo.i > 0) return pon(Math.max(0, yo.i - 2), yo.alcance, { baja: p.baja, antes: f, otra: true });
      terco = t + 12e4; // no era la resolución: se devuelve y se acorta la vista
      return pon(p.baja, Math.max(.4, yo.alcance - .2), null);
    }
    if (f < 29.5) {
      if (yo.i > 0 && t > terco) return pon(Math.max(0, yo.i - (f < 18 ? 2 : 1)), yo.alcance, { baja: yo.i, antes: f });
      if (yo.alcance > .41) return pon(yo.i, Math.max(.4, yo.alcance - .2), null);
      return;
    }
    if (raudo > 0 && f > 55) {
      const i = Math.min(maximo(), yo.i + 2);
      if ((i > yo.i || yo.alcance < .99) && !(techo[i] > t)) return pon(i, 1, { sube: i, de: [yo.i, yo.alcance] });
    }
    sobran = f > 52 ? sobran + 1 : 0;
    if (sobran < 3) return;
    sobran = 0;
    if (yo.alcance < .99 && !(techo.alcance > t)) return pon(yo.i, Math.min(1, yo.alcance + .2), { sube: 'alcance' });
    if (yo.i < maximo() && !(techo[yo.i + 1] > t)) pon(yo.i + 1, yo.alcance, { sube: yo.i + 1 });
  };
  return yo;
})();
function ponCalidad() {
  calidad();
  ritmo.aplica();
}
// Fondo del terreno a la mitad de su tamaño: en un teléfono libera cerca de 170 MB
async function aligeraSuelo(original) {
  try {
    const b = dec(original.slice(original.indexOf(',') + 1), Uint8Array);
    let i = 2; // el tamaño de un JPEG está en su bloque SOF (C0 a C2)
    while (i < b.length && !(b[i + 1] >= 0xC0 && b[i + 1] <= 0xC2)) i += 2 + (b[i + 2] << 8 | b[i + 3]);
    // desde un Blob, el navegador lo abre y lo reduce en otro hilo mientras aquí se arma la ciudad
    return await createImageBitmap(new Blob([b], { type: 'image/jpeg' }), { resizeWidth: (b[i + 7] << 8 | b[i + 8]) >> 1, resizeHeight: (b[i + 5] << 8 | b[i + 6]) >> 1, resizeQuality: 'high' });
  } catch (e) { return original; }
}

// Si el equipo no da abasto, baja la calidad un escalón
let fps = 60;
let bajo = 0;
function cuidaRitmo(t, dt) {
  fps += (1 / dt - fps) * .04;
  window.pereira.fps = fps;
  ritmo.mide(t);
  if (document.visibilityState !== 'visible' || t < 15000 || fps >= 17 || est.cal === 'baja') { bajo = 0; return; }
  if (++bajo <= 150) return;
  bajo = 0;
  fps = 40;
  est.cal = est.cal === 'alta' ? 'media' : 'baja';
  $('calidad').value = est.cal;
  avisa('Ajustando la calidad de imagen a su equipo');
  requestAnimationFrame(() => requestAnimationFrame(ponCalidad));
}

// ---- cuadro a cuadro
let ant = 0;
const camAntes = new THREE.Vector3();
function cuadroA(t) {
  if (est.caida) return; // sin contexto no hay nada que pintar: interfaz.js ofrece volver a abrir
  requestAnimationFrame(cuadroA);
  const dt = clamp((t - ant) / 1000 || .016, .001, .1); // la hora del primer cuadro puede venir antes que la del arranque: nunca hacia atrás
  ant = t;
  control.cuadro(dt);
  if (!$('cuadro').hidden) return;
  T += dt;
  if (est.pasa) {
    est.hora = (est.hora + dt * 24) % 1440;
    $('hora').value = est.hora;
    ambiente();
  }
  if (anim) anim(t);
  if (est.vuelo) vuela(dt);
  if (est.bici) recorreCalle(dt);
  else {
    teclas(dt);
    ponCam();
  }
  if (typeof actualizaJuego === 'function') actualizaJuego(dt);
  ciudad.palomas?.mueve(dt);                        // antes de mover: ahí se envían a la tarjeta las sombras de contacto
  ciudad.emboladores?.mueve(dt, T);
  Propios.mueve(dt);
  ciudad.mover(dt, T);
  cu.t.value = T;
  const c = cam.position;
  const alt = c.y - H(c.x, c.z);
  if (lluvia.visible) { // las gotas se ven venir de frente cuando hay velocidad
    const u = lluvia.material.uniforms.uVel.value;
    lluvia.material.uniforms.uPant.value.set(post.w, post.h);
    const salto = camAntes.distanceTo(c) > 5;
    u.lerp(camAntes.subVectors(c, camAntes).multiplyScalar(salto ? 0 : 1 / dt).clampLength(0, 20), Math.min(1, dt * 6));
  }
  camAntes.copy(c);
  if (mapaJuego.abierto && tacto.deMano) return; // el mapa tapa la calle: no se gasta batería en pintarla
  ajustaVisibles(c, alt);
  cam.near = est.bici ? .15 : clamp(alt * .06, .15, 30);
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  sombras();
  ren.info.autoReset = false;
  ren.info.reset();
  if (envSucio && entorno(!est.pasa)) envSucio = false;
  post.aplicar(cam, ciudad.H ? 60 : 0, pintaEscena);
  pintaEtq();
  cuidaRitmo(t, dt);
}

// ---- arranque
(async () => {
  let ultimo = '';
  const avance = (p, t) => {
    $('cargaBarra').style.width = p * 100 + '%';
    if (t && t !== ultimo) $('cargaTexto').textContent = ultimo = t;
  };
  const M = ciudad.tiempos0 = { descarga: Math.round(performance.now()) };
  const marca = n => { M[n] = Math.round(performance.now()); };
  if (tacto.deMano) ciudad.d.suelo = aligeraSuelo(ciudad.d.suelo); // relieve() la espera cuando la necesita
  marca('fondo');
  ajustaEscala();
  ponCalidad();
  ambiente();
  entorno(true);
  precompilaPost();
  await ciudad.construir(avance, precompila);
  marca('ciudad');
  modelo('pie'); // deja compilado el material de las figuras y los vehículos propios
  armaPanel();
  armaBusqueda();
  armaCuadro();
  etiquetas();
  eventos();
  if (typeof armaJuego === 'function') armaJuego();
  mapaJuego.objetivo(null); // deja en la escena la guía del juego, para compilarla con el resto
  marca('interfaz');
  ambiente();
  modo('comparar');
  corte(.5);
  V.y = H(V.x, V.z);
  Object.assign(window.pereira, { V, est, ir, modo, corte, bici, andar, B, ambiente, sonido, controlJuego });
  precompila();
  if (VUELVE?.entrada) ciudad.precompilaCerca(); // vuelve directo a la calle: lo de cerca se necesita ya
  avance(.93, 'Preparando la luz');
  await esperaProgramas(p => avance(.93 + p * .06));
  marca('sombreadores');
  cuadroA(performance.now());
  ren.getContext().finish();
  marca('primerCuadro');
  avance(1, 'Listo');
  window.pereira.listo = true;
  vuelveDondeIba();
  setTimeout(() => { if (!ciudad.colaCerca) ciudad.precompilaCerca(); }, 900); // con la portada a la vista: así la carga no lo espera
  // índice de choques, por partes, mientras se ve la portada: evita un tirón al entrar a la calle
  const mallas = Marcha.entorno.mallas();
  const indexa = () => {
    if (!mallas.length) return;
    Marcha.entorno.cubetas(mallas.pop());
    setTimeout(indexa, 40);
  };
  setTimeout(indexa, 60);
  requestAnimationFrame(() => setTimeout(() => {
    $('carga').style.opacity = 0;
    $('carga').style.pointerEvents = 'none'; // la portada ya se ve: que responda desde el primer toque
    setTimeout(() => $('carga').remove(), 850);
  }, 100));
})().catch(e => {
  console.error(e);
  if ($('cargaTexto')) $('cargaTexto').textContent = 'No se pudo cargar la ciudad. Recargue la página o pruebe con otro navegador.';
});
