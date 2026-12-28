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
  const lejos = { alta: 6000, media: 3200, baja: 1500 }[est.cal];
  for (const m of ciudad.bosque) m.visible = est.arboles !== false && Math.hypot(m.centro[0] - c.x, m.centro[1] - c.z) < lejos + 640;
  for (const m of ciudad.capas.edificios) {
    const q = m.geometry.boundingSphere;
    if (!q || m.isInstancedMesh || m.parent !== ciudad.raiz) continue;
    m.visible = est.edificios !== false && (!est.bici || Math.hypot(q.center.x - c.x, q.center.z - c.z) < 2200 + q.radius);
  }
  ciudad.postes.visible = est.alumbrado !== false && alt < 260;
  ciudad.mov[2].im.visible = est.peatones !== false && alt < 500;
  ciudad.luces.visible = est.alumbrado !== false && ciudad.U.uNoche.value > .03;
}
// Si el equipo no da abasto, baja la calidad un escalón
let fps = 60;
let bajo = 0;
function cuidaRitmo(t, dt) {
  fps += (1 / dt - fps) * .04;
  window.pereira.fps = fps;
  if (document.visibilityState !== 'visible' || t < 15000 || fps >= 17 || est.cal === 'baja') { bajo = 0; return; }
  if (++bajo <= 150) return;
  bajo = 0;
  fps = 40;
  est.cal = est.cal === 'alta' ? 'media' : 'baja';
  $('calidad').value = est.cal;
  avisa('Ajustando la calidad de imagen a su equipo');
  requestAnimationFrame(() => requestAnimationFrame(calidad));
}

// ---- cuadro a cuadro
let ant = 0;
const camAntes = new THREE.Vector3();
function cuadroA(t) {
  requestAnimationFrame(cuadroA);
  const dt = Math.min(.1, (t - ant) / 1000 || .016);
  ant = t;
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
  ciudad.mover(dt, T);
  cu.t.value = T;
  const c = cam.position;
  const alt = c.y - H(c.x, c.z);
  if (lluvia.visible) { // las gotas se ven venir de frente cuando hay velocidad
    const u = lluvia.material.uniforms.uVel.value;
    const salto = camAntes.distanceTo(c) > 5;
    u.lerp(camAntes.subVectors(c, camAntes).multiplyScalar(salto ? 0 : 1 / dt).clampLength(0, 20), Math.min(1, dt * 6));
  }
  camAntes.copy(c);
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
  calidad();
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
  ciudad.precompilaCerca();
  avance(.93, 'Preparando la luz');
  await esperaProgramas(p => avance(.93 + p * .06));
  marca('sombreadores');
  cuadroA(performance.now());
  ren.getContext().finish();
  marca('primerCuadro');
  avance(1, 'Listo');
  window.pereira.listo = true;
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
    setTimeout(() => $('carga').remove(), 850);
  }, 100));
})().catch(e => {
  console.error(e);
  if ($('cargaTexto')) $('cargaTexto').textContent = 'No se pudo cargar la ciudad. Recargue la página o pruebe con otro navegador.';
});
