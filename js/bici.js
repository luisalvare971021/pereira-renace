// Modelos de quien recorre la ciudad: persona a pie, bicicleta, moto, carro y volqueta. La conducción está en andar.js.
'use strict';
// Pose compartida. x,z posición; g rumbo en grados; v velocidad (m/s); y altura del piso; o objeto 3D del modo activo;
// carga y vuelca (0 a 1) son el platón de la volqueta; medio = [medio ancho, medio largo, alto, tiene farolas]
const B = { x: 1690, z: 130, g: 0, v: 0, y: 0, o: null, carga: 0, vuelca: 0, dobla: 0, cabeceo: 0, medio: [.3, .3, 1.7, false] };

const { creaFigura, modelo } = (() => {
const NEGRO = [.02, .02, .022, 2], METAL = [.52, .53, .55, 3], GOMA = [.022, .021, .02, 2], PIEL = [.36, .20, .12, 2], PINTADO = [1, 1, 1, 0];
const GRIS = [.10, .10, .105, 2], FAROLA = [.75, .78, .8, 4], TRASERA = [.34, .012, .012, 5], DIRECCIONAL = [.55, .20, .02, 2];

// Material de piezas con un color de pintura propio
function pinturaPropia(color, rugosidad) {
  const m = Pieza.material(ciudad.U, false, false, rugosidad);
  m.color.set(0xffffff);
  const previo = m.onBeforeCompile;
  m.onBeforeCompile = s => { previo(s); s.uniforms.uTinta.value.setRGB(...color); };
  return m;
}
// Devuelve una función que convierte una Pieza en malla dentro del grupo dado
const armador = (material, raiz) => (pieza, padre = raiz, arista) => {
  const m = new THREE.Mesh(pieza.geometria(arista), material);
  m.receiveShadow = true;
  padre.add(m);
  return m;
};
const grupo = (padre, x = 0, y = 0, z = 0) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  padre.add(g);
  return g;
};
// anillo de sección circular con eje en x (llantas y timones)
function aro(p, R, r, lados, col, n = 40) {
  for (let i = 0; i < n; i++) for (let k = 0; k < lados; k++) {
    const q = (a, b) => { const u = a / n * 6.28319, v = b / lados * 6.28319, d = R + r * Math.cos(v); return [r * Math.sin(v), d * Math.sin(u), d * Math.cos(u)]; };
    p.cuad(q(i, k), q(i, k + 1), q(i + 1, k + 1), q(i + 1, k), col);
  }
}

function creaBici() {
  const CUADRO = PINTADO, CAMISA = [.055, .20, .17, 2], FRANJA = [.60, .58, .52, 2], PANTALON = [.032, .036, .045, 2];
  const material = pinturaPropia([.52, .075, .025], .26), g = new THREE.Group(), malla = armador(material, g), M = { g, material, giro: 0, viaje: [0, 0], vence: 0, apoya: 1 };
  const RT = .34, trasera = [0, RT, -.5], caja = [0, .285, -.06], sillin = [0, .83, -.215], dirAlta = [0, .90, .315], dirBaja = [0, .72, .372];

  // cuadro
  const c = new Pieza(), une = (a, b, r1, r2 = r1, col = CUADRO, n = 8) => c.tubo([[...a, r1], [...b, r2]], n, col);
  une(caja, sillin, .018, .016);
  une([0, .80, -.207], [0, .865, .322], .017);
  une(caja, [0, .75, .362], .022, .021);
  une(dirBaja, dirAlta, .024, .023);
  for (const s of [-1, 1]) {
    une([s * .03, .285, -.08], [s * .062, RT, -.5], .010, .009);
    une([s * .022, .80, -.21], [s * .062, RT, -.5], .008, .008);
  }
  une([-.075, ...trasera.slice(1)], [.075, ...trasera.slice(1)], .012, .012, METAL, 6);
  une([-.045, .285, -.06], [.045, .285, -.06], .026, .026, METAL, 8);
  une(sillin, [0, .935, -.245], .0135, .0135, METAL, 6);
  c.tubo([[0, .955, -.39, .075, .022], [0, .962, -.32, .078, .026], [0, .955, -.22, .036, .024], [0, .948, -.11, .018, .016]], 8, NEGRO);
  // cadena, piñones, luz trasera y termo
  une([-.052, .376, -.06], [-.052, .372, -.5], .005, .005, NEGRO, 4);
  une([-.052, .195, -.06], [-.052, .305, -.5], .005, .005, NEGRO, 4);
  c.rueda(-.045, RT, -.5, .042, .02, 10, false);
  c.caja(0, .80, -.262, .035, .05, .02, [.34, .012, .012, 5]);
  c.tubo([[.0, .44, .085, .034], [.0, .60, .20, .034], [.0, .63, .222, .018]], 8, [.55, .56, .55, 2]);
  // guardabarros trasero
  const arco = [];
  for (let k = 0; k <= 16; k++) { const a = .50 + k * .135; arco.push([0, RT + Math.sin(a) * .375, -.5 - Math.cos(a) * .372, .023, .007]); }
  c.tubo(arco, 6, NEGRO);
  malla(c);

  // dirección: horquilla, manubrio y farola
  M.dir = new THREE.Group();
  M.dir.position.set(...dirBaja);
  g.add(M.dir);
  const h = new Pieza(), rel = (x, y, z) => [x, y - dirBaja[1], z - dirBaja[2]], EJE = rel(0, RT, .54);
  for (const s of [-1, 1]) h.tubo([[...rel(s * .02, .715, .378), .015], [...rel(s * .05, .67, .40), .014], [...rel(s * .052, .48, .475), .012], [...rel(s * .052, RT, .54), .010]], 7, CUADRO);
  h.tubo([[-.07, EJE[1], EJE[2], .011], [.07, EJE[1], EJE[2], .011]], 6, METAL);
  h.tubo([[...rel(0, .90, .315), .017], [...rel(0, .965, .30), .016], [...rel(0, 1.0, .36), .015]], 7, NEGRO);
  h.tubo([[...rel(-.31, 1.03, .27), .012], [...rel(-.14, 1.01, .35), .013], [...rel(.14, 1.01, .35), .013], [...rel(.31, 1.03, .27), .012]], 7, NEGRO);
  for (const s of [-1, 1]) {
    h.tubo([[...rel(s * .20, 1.018, .325), .017], [...rel(s * .315, 1.03, .268), .017]], 7, GOMA);
    h.tubo([[...rel(s * .19, 1.0, .345), .006], [...rel(s * .28, .995, .34), .006]], 4, METAL);
  }
  h.tubo([[...rel(0, .985, .36), .014], [...rel(0, .965, .385), .014]], 5, NEGRO);
  h.tubo([[...rel(0, .96, .375), .020], [...rel(0, .957, .425), .027]], 8, NEGRO);
  h.esfera(...rel(0, .957, .425), .025, .025, .010, 8, 4, [.75, .78, .8, 4]);
  malla(h, M.dir);

  // ruedas con rayos finos
  const rueda = () => {
    const p = new Pieza();
    aro(p, RT - .021, .021, 8, GOMA);
    aro(p, RT - .046, .011, 6, METAL);
    for (let i = 0; i < 28; i++) {
      const a = i / 28 * 6.28319, b = a + (i % 4 < 2 ? .5 : -.5), s = i % 2 ? .028 : -.028;
      p.tubo([[s, .018 * Math.sin(b), .018 * Math.cos(b), .0016], [0, (RT - .05) * Math.sin(a), (RT - .05) * Math.cos(a), .0016]], 3, METAL);
    }
    p.tubo([[-.04, 0, 0, .02], [.04, 0, 0, .02]], 8, METAL);
    return p;
  };
  const pr = rueda();
  M.r = [malla(pr, g, 60), malla(pr, M.dir, 60)];
  M.r[0].position.set(...trasera);
  M.r[1].position.set(...EJE);

  // bielas y plato
  M.biela = new THREE.Group();
  M.biela.position.set(...caja);
  g.add(M.biela);
  const k = new Pieza();
  k.rueda(-.045, 0, 0, .092, .008, 20, false);
  k.tubo([[-.06, 0, 0, .012], [-.075, 0, .17, .010]], 6, METAL);
  k.tubo([[.06, 0, 0, .012], [.075, 0, -.17, .010]], 6, METAL);
  malla(k, M.biela);
  M.pedal = [-1, 1].map(s => {
    const p = new Pieza();
    p.caja(s * .125, 0, 0, .085, .018, .075, NEGRO);
    return malla(p);
  });

  // ciclista
  M.torso = new THREE.Group();
  g.add(M.torso);
  let t = new Pieza();
  t.tubo([[0, .93, -.31, .14, .12], [0, .985, -.275, .165, .125], [0, 1.08, -.215, .152, .108]], 12, PANTALON);
  t.tubo([[0, 1.05, -.235, .155, .112], [0, 1.17, -.155, .152, .108], [0, 1.23, -.112, .162, .115]], 12, CAMISA);
  t.tubo([[0, 1.23, -.112, .163, .116], [0, 1.285, -.075, .172, .118]], 12, FRANJA);
  for (const s of [-1, 1]) t.esfera(s * .186, 1.402, .0, .060, .060, .060, 10, 7, CAMISA);
  t.tubo([[0, 1.285, -.075, .172, .117], [0, 1.385, -.01, .185, .108], [0, 1.45, .035, .135, .085], [0, 1.485, .06, .066, .06]], 12, CAMISA);
  malla(t, M.torso, 46);
  t = new Pieza();
  t.tubo([[0, 1.46, .05, .052], [0, 1.57, .10, .049]], 8, PIEL);
  t.esfera(0, 1.665, .135, .080, .112, .098, 14, 10, PIEL);
  t.esfera(0, 1.655, .232, .013, .022, .016, 6, 4, PIEL);
  for (const s of [-1, 1]) t.esfera(s * .08, 1.66, .125, .012, .028, .018, 6, 4, PIEL);
  t.esfera(0, 1.665, .118, .087, .105, .096, 12, 5, [.018, .013, .01, 2], .15, .62);
  // casco con ranuras y correas
  const casco = t => {
    t.esfera(0, 1.70, .125, .103, .103, .142, 18, 6, [.62, .62, .60, 0], 0, .52);
    for (const s of [-1, 0, 1]) t.tubo([[s * .045, 1.755, .235, .009, .006], [s * .05, 1.806 - Math.abs(s) * .012, .13, .011, .006], [s * .045, 1.765, .015, .009, .006]], 5, NEGRO);
    t.tubo([[-.085, 1.70, .13, .004], [-.05, 1.565, .17, .004]], 3, NEGRO);
    t.tubo([[.085, 1.70, .13, .004], [.05, 1.565, .17, .004]], 3, NEGRO);
    return t;
  };
  M.casco = malla(casco(t), M.torso, 46);
  M.yelmo = malla(casco(new Pieza()), g, 46); // el mismo casco, suelto: lo lleva la persona de personas.js
  M.yelmo.layers.disableAll();
  M.soloPersona = [M.yelmo];

  // extremidades: pieza a lo largo de -y, se orientan cada cuadro
  const miembro = pts => { const p = new Pieza(); p.tubo(pts, 10, pts.col); if (pts.col2) p.tubo(pts.mas, 10, pts.col2); return p; };
  const larga = (pts, col, mas, col2) => Object.assign(pts, { col, mas, col2 });
  M.pierna = [-1, 1].map(s => {
    const muslo = malla(miembro(larga([[0, .03, 0, .092, .088], [0, -.12, 0, .086, .083], [0, -.33, .004, .063, .064], [0, -.44, 0, .056, .058]], PANTALON)), g, 60);
    const canilla = malla(miembro(larga([[0, .02, 0, .054, .057], [0, -.13, -.012, .056, .060], [0, -.30, -.004, .040, .042], [0, -.36, 0, .036, .038]], PIEL, [[0, -.33, 0, .041, .043], [0, -.44, 0, .037, .04]], FRANJA)), g, 60);
    const pie = new Pieza();
    pie.tubo([[0, -.035, -.085, .034, .035], [0, -.03, -.02, .042, .045], [0, -.045, .09, .045, .032], [0, -.055, .165, .032, .02]], 8, [.45, .44, .42, 2]);
    pie.caja(0, -.082, .035, .085, .02, .25, GOMA);
    return { s, muslo, canilla, pie: malla(pie, g, 60) };
  });
  M.brazo = [-1, 1].map(s => {
    const alto = malla(miembro(larga([[0, .03, 0, .058], [0, -.10, 0, .052], [0, -.19, 0, .050]], CAMISA, [[0, -.17, 0, .041], [0, -.29, 0, .036]], PIEL)), g, 60);
    const bajo = new Pieza();
    bajo.tubo([[0, .02, 0, .036], [0, -.10, 0, .037], [0, -.25, 0, .025]], 9, PIEL);
    bajo.tubo([[0, -.235, 0, .030, .034], [0, -.30, .01, .038, .032], [0, -.335, .012, .028, .025]], 8, NEGRO);
    return { s, alto, bajo: malla(bajo, g, 60) };
  });
  M.cabeza = [M.casco, M.yelmo];
  M.figura = [M.torso, ...M.pierna.flatMap(q => [q.muslo, q.canilla, q.pie]), ...M.brazo.flatMap(q => [q.alto, q.bajo])];
  M.posa = dt => {
    const pedalea = B.gas > 0 || B.v > 1 && B.v < 5, parada = Math.abs(B.v) < .7 && !B.gas;
    M.r.forEach((r, i) => r.rotation.x += Marcha.rodar[i ? 0 : 1] * dt / RT);
    M.apoya += ((parada ? 1 : 0) - M.apoya) * Math.min(1, dt * 6);
    if (pedalea) M.giro += clamp(Math.abs(B.v) / (RT * 2.5), .9, 10) * dt;
    else if (parada) M.giro += Math.sin(M.giro - 1.57) * -Math.min(1, dt * 3); // deja abajo el pedal contrario al pie que apoya
    M.dir.rotation.y = B.volante;
    M.vaiven = (M.vaiven || 0) + ((B.gas > 0 ? 1 : .35) - (M.vaiven || 0)) * Math.min(1, dt * 5);
    // al esprintar de pie, la bicicleta se mece de un lado a otro con cada pedalazo; detenida, se recuesta hacia el pie que apoya
    M.vence = -Math.cos(M.giro - .3) * Marcha.esprinta * .10 - M.apoya * .075;
    posaCiclista(M, Math.sin(M.giro) * M.vaiven);
  };
  posaCiclista(M, 0);
  return M;
}

const _bA = new THREE.Vector3(), _bB = new THREE.Vector3(), _bC = new THREE.Vector3(), _bD = new THREE.Vector3(), _bE = new THREE.Vector3(), _bM = new THREE.Matrix4();
// orienta una pieza (a lo largo de -y) desde a hacia b, con el frente hacia f
function _bApunta(m, a, b, f) {
  _bD.subVectors(a, b).normalize();
  _bE.crossVectors(_bD, f).normalize();
  _bM.makeBasis(_bE, _bD, _bC.crossVectors(_bE, _bD));
  m.quaternion.setFromRotationMatrix(_bM);
  m.position.copy(a);
}
// articulación de dos huesos: devuelve en _bB el codo o la rodilla
function _bDobla(a, c, l1, l2, polo) {
  _bB.subVectors(c, a);
  const d = Math.min(_bB.length(), (l1 + l2) * .999), k = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - k * k));
  _bB.normalize();
  const p = polo.clone().addScaledVector(_bB, -polo.dot(_bB)).normalize();
  return _bB.multiplyScalar(k).add(a).addScaledVector(p, h);
}
function posaCiclista(M, balanceo) {
  const frente = new THREE.Vector3(0, 0, 1), arriba = new THREE.Vector3(0, .35, 1);
  M.biela.rotation.x = M.giro;
  M.torso.position.set(balanceo * .012, Math.abs(balanceo) * .004, 0);
  M.pierna.forEach((q, i) => {
    // el pedal izquierdo (x<0) sale hacia +z cuando el giro es 0
    const a = M.giro + (i ? Math.PI : 0), py = .285 - Math.sin(a) * .17, pz = -.06 + Math.cos(a) * .17;
    M.pedal[i].position.set(0, py, pz);
    const punta = .16 + .20 * Math.sin(a), pie = q.pie;
    pie.position.set(q.s * .115, py + .108, pz - .055);
    pie.rotation.x = punta;
    const cad = _bA.set(q.s * .092 + balanceo * .012, .965, -.265).clone(), tob = pie.position.clone(), rod = _bDobla(cad, tob, .44, .44, arriba).clone();
    _bApunta(q.muslo, cad, rod, frente);
    _bApunta(q.canilla, rod, tob, frente);
  });
  const sd = Math.sin(M.dir.rotation.y), cd = Math.cos(M.dir.rotation.y);
  M.brazo.forEach(q => {
    const hx = q.s * .262, hz = .295 - .372, mano = new THREE.Vector3(hx * cd + hz * sd, 1.055, .372 - hx * sd + hz * cd), hom = new THREE.Vector3(q.s * .188 + balanceo * .012, 1.405, .0), codo = _bDobla(hom, mano, .285, .30, new THREE.Vector3(q.s * .55, -.8, -.35)).clone();
    _bApunta(q.alto, hom, codo, frente);
    _bApunta(q.bajo, codo, mano, frente);
  });
}

// ---- figura humana articulada. op: { camisa, pantalon, piel, pelo, zapato, casco, chaleco, morral } (colores lineales [r,g,b])
// Devuelve { g, camina(fase, v, dt), pon(pies, manos), cabeza }. También sirve para personajes del juego.
function creaFigura(op = {}) {
  const tela = (c, d) => [...(c || d), 2], camisa = tela(op.camisa, [.16, .26, .34]), pantalon = tela(op.pantalon, [.035, .05, .10]), piel = tela(op.piel, PIEL), pelo = tela(op.pelo, [.018, .013, .01]), bota = tela(op.zapato, [.10, .062, .035]);
  const material = pinturaPropia([.72, .71, .68], .35), g = new THREE.Group(), malla = armador(material, g), F = { g, material, fase: 0 };
  const HIP = .925;
  F.torso = grupo(g, 0, HIP, 0);
  F.pelvis = grupo(g, 0, HIP, 0);

  let p = new Pieza();
  p.tubo([[0, -.135, 0, .128, .10], [0, -.06, -.006, .152, .116], [0, .02, -.004, .147, .108], [0, .065, 0, .138, .10]], 16, pantalon);
  p.tubo([[0, .036, 0, .149, .110], [0, .072, 0, .147, .108]], 16, [.05, .032, .02, 2]);
  malla(p, F.pelvis, 60);

  p = new Pieza();
  p.tubo([[0, -.01, 0, .152, .111], [0, .10, .002, .143, .104], [0, .24, .010, .160, .114], [0, .37, .004, .184, .116], [0, .43, -.004, .190, .102], [0, .472, -.010, .150, .086], [0, .505, -.012, .098, .072], [0, .53, -.010, .068, .062]], 20, camisa);
  for (const s of [-1, 1]) p.esfera(s * .183, .432, -.004, .052, .050, .054, 12, 8, camisa);
  p.tubo([[0, .50, -.010, .072, .068], [0, .538, -.004, .066, .063]], 14, camisa);
  p.tubo([[0, .49, -.006, .060], [0, .56, .002, .056], [0, .64, .012, .055]], 14, piel);
  if (op.chaleco) {
    const v = tela(op.chaleco), luz = [.58, .59, .56, 2];
    p.tubo([[0, -.03, 0, .160, .119], [0, .10, .002, .153, .114], [0, .24, .010, .169, .123], [0, .37, .004, .186, .124], [0, .445, -.006, .152, .106]], 18, v);
    p.tubo([[0, .10, .003, .1555, .1165], [0, .15, .005, .1600, .1185]], 18, luz);
    for (const s of [-1, 1]) for (const z of [-1, 1]) p.tubo([[s * .088, .15, z * .108 + .005, .018, .006], [s * .094, .30, z * .121 + .008, .018, .006], [s * .100, .43, z * .100 - .004, .018, .006]], 6, luz);
  }
  if (op.morral) {
    const m = tela(op.morral), m2 = m.map((q, i) => i < 3 ? q * .55 : q);
    p.tubo([[0, .055, -.175, .118, .050], [0, .09, -.190, .142, .078], [0, .25, -.200, .148, .086], [0, .40, -.185, .132, .072], [0, .455, -.160, .088, .040]], 14, m);
    p.tubo([[0, .10, -.265, .098, .022], [0, .13, -.278, .108, .030], [0, .24, -.280, .106, .026], [0, .265, -.268, .096, .016]], 12, m2);
    for (const s of [-1, 1]) p.tubo([[s * .10, .44, -.13, .022, .008], [s * .105, .505, -.02, .022, .008], [s * .112, .43, .108, .021, .008], [s * .118, .28, .124, .017, .007], [s * .128, .12, .07, .012, .006]], 6, m2);
  }
  malla(p, F.torso, 50);

  p = new Pieza();
  p.esfera(0, .738, .012, .078, .106, .096, 18, 14, piel);
  p.esfera(0, .682, .036, .054, .052, .062, 14, 10, piel);
  p.tubo([[0, .745, .100, .009, .007], [0, .715, .115, .015, .012], [0, .706, .105, .014, .009]], 7, piel);
  for (const s of [-1, 1]) {
    p.esfera(s * .078, .728, .004, .012, .028, .018, 8, 6, piel);
    p.esfera(s * .030, .750, .096, .012, .007, .008, 8, 5, [.55, .53, .50, 2]);
    p.esfera(s * .030, .750, .102, .0055, .006, .004, 6, 4, [.02, .012, .008, 2]);
    p.tubo([[s * .047, .770, .092, .005], [s * .016, .772, .104, .005]], 4, pelo);
  }
  p.tubo([[-.020, .680, .094, .004], [0, .678, .098, .005], [.020, .680, .094, .004]], 5, piel.map((q, i) => i < 3 ? q * .55 : q));
  // pelo corto: casquete, nuca y patillas
  p.esfera(0, .752, -.006, .084, .106, .102, 20, 10, pelo, 0, .46);
  p.esfera(0, .728, -.030, .079, .100, .082, 18, 12, pelo, .2, .86);
  for (const s of [-1, 1]) p.esfera(s * .072, .745, .022, .014, .040, .030, 8, 6, pelo);
  F.nuca = grupo(F.torso, 0, -.038, 0);
  F.cabeza = [malla(p, F.nuca, 60)];
  p = new Pieza(); // casco de obra
  p.esfera(0, .775, .002, .108, .096, .128, 22, 9, PINTADO, 0, .5);
  p.tubo([[0, .772, .006, .116, .140], [0, .782, .004, .112, .134]], 22, PINTADO);
  p.tubo([[0, .800, .118, .060, .006], [0, .772, .172, .056, .005]], 10, PINTADO);
  for (const s of [-1, 0, 1]) p.tubo([[s * .034, .838, .086, .010, .005], [s * .036, .874 - Math.abs(s) * .007, .0, .011, .005], [s * .034, .838, -.086, .010, .005]], 6, PINTADO);
  F.casco = malla(p, F.nuca, 48);
  F.casco.visible = !!op.casco;
  F.cabeza.push(F.casco);

  // piezas a lo largo de -y que se orientan en cada cuadro
  const unica = (...tubos) => { const q = new Pieza(); for (const [pts, col, n] of tubos) q.tubo(pts, n || 12, col); return q; };
  const manga = op.mangaLarga ? camisa : piel;
  F.pierna = [-1, 1].map(s => {
    const muslo = malla(unica([[[0, .05, -.004, .080, .086], [0, -.08, .002, .084, .088], [0, -.28, .006, .068, .072], [0, -.44, .002, .058, .061], [0, -.475, 0, .045, .048]], pantalon]), g, 70);
    const canilla = malla(unica([[[0, .035, .004, .047, .050], [0, -.01, .004, .058, .061], [0, -.12, -.008, .059, .063], [0, -.30, -.004, .050, .053], [0, -.405, .004, .052, .058], [0, -.41, .004, .040, .044]], pantalon]), g, 70);
    const pie = new Pieza(); // origen en el tobillo
    pie.tubo([[0, .055, -.008, .046, .050], [0, -.01, -.008, .043, .050]], 12, bota);
    pie.tubo([[0, -.026, -.078, .032, .034], [0, -.018, -.045, .041, .046], [0, -.018, .02, .044, .044], [0, -.034, .10, .046, .029], [0, -.042, .150, .038, .021], [0, -.046, .176, .020, .012]], 12, bota);
    pie.tubo([[0, -.070, -.082, .030, .010], [0, -.070, -.03, .041, .011], [0, -.070, .08, .048, .011], [0, -.068, .150, .040, .010], [0, -.066, .184, .018, .008]], 10, [.03, .026, .022, 2]);
    return { s, muslo, canilla, pie: malla(pie, g, 60) };
  });
  F.brazo = [-1, 1].map(s => {
    const alto = malla(unica([[[0, .02, 0, .050, .054], [0, -.06, 0, .054, .057], [0, -.20, 0, .050, .052], [0, -.215, 0, .040, .042]], camisa], [[[0, -.19, 0, .041], [0, -.285, 0, .036]], manga]), g, 70);
    const bajo = malla(unica([[[0, .025, 0, .034], [0, -.05, .002, .038], [0, -.16, .002, .031], [0, -.245, 0, .024, .021]], manga], [[[0, -.235, 0, .023, .019], [0, -.275, .004, .034, .018], [0, -.325, .010, .036, .017], [0, -.375, .020, .024, .013], [0, -.395, .026, .012, .008]], piel, 10], [[[-s * .026, -.262, .008, .011], [-s * .046, -.305, .024, .011], [-s * .044, -.335, .034, .007]], piel, 7]), g, 70);
    return { s, alto, bajo };
  });

  const ADELANTE = new THREE.Vector3(0, 0, 1), hombro = new THREE.Vector3(), cadera = new THREE.Vector3(), mano = new THREE.Vector3(), tobillo = new THREE.Vector3(), polo = new THREE.Vector3();
  // pies: [[y, z, inclinación, x], ...] del tobillo; manos: [[x, y, z], ...]; todo en el espacio de la figura
  F.pon = (pies, manos, polos = {}) => {
    g.updateMatrix();
    F.torso.updateMatrix();
    F.pelvis.updateMatrix();
    F.pierna.forEach((q, i) => {
      const [y, z, inc, x = q.s * .088] = pies[i];
      cadera.set(q.s * .086, -.03, 0).applyMatrix4(F.pelvis.matrix);
      tobillo.set(x, y, z);
      const rod = _bDobla(cadera, tobillo, .435, .42, polo.set(q.s * (polos.abre || .06), polos.arriba || .1, 1)).clone();
      _bApunta(q.muslo, cadera, rod, polos.frente || ADELANTE);
      _bApunta(q.canilla, rod, tobillo, ADELANTE);
      q.pie.position.copy(tobillo);
      q.pie.rotation.set(inc, q.s * .10, 0);
    });
    F.brazo.forEach((q, i) => {
      hombro.set(q.s * .198, .432, -.004).applyMatrix4(F.torso.matrix);
      mano.set(...manos[i]);
      const codo = _bDobla(hombro, mano, .285, .30, polo.set(q.s * (polos.codo ?? .25), polos.codoY ?? -.35, -1)).clone();
      _bApunta(q.alto, hombro, codo, polos.brazo || ADELANTE);
      _bApunta(q.bajo, codo, mano, polos.brazo || ADELANTE);
    });
  };
  // Paso a velocidad v: el pie apoyado retrocede justo lo que avanza el cuerpo, así no patina
  let mezclaPaso = 0, tiempo = Math.random() * 9, labor = 0;
  F.camina = (v, dt, { pendiente = 0, trabaja = false, gira = 0 } = {}) => {
    tiempo += dt;
    const andando = Math.min(1, Math.abs(v) / .7), corre = clamp((Math.abs(v) - 2.3) / 1.6, 0, 1);
    mezclaPaso += (andando - mezclaPaso) * Math.min(1, dt * 9);
    labor += ((trabaja ? 1 : 0) - labor) * Math.min(1, dt * 6);
    const m = mezclaPaso, ciclos = .72 + Math.min(Math.abs(v), 6) * (.24 - corre * .03), apoyo = .62 - corre * .24, largo = Math.min(1.12, Math.abs(v) * apoyo / ciclos);
    F.fase = (F.fase + ciclos * dt * Math.sign(v || 1) * Math.min(1, andando * 3) + 1) % 1;
    const respira = Math.sin(tiempo * 1.7) * .004, pies = [], onda = Math.sin(F.fase * 6.28319);
    [0, .5].forEach((d, i) => {
      const u = (F.fase + d) % 1;
      let y = .082, z, inc = 0;
      if (u < apoyo) {
        const k = u / apoyo;
        z = largo * (.5 - k);
        const talon = clamp((k - .62) / .38, 0, 1); // despega el talón
        inc = talon * .62 - (1 - clamp(k / .16, 0, 1)) * .24;
        y += talon * talon * .085 + (1 - clamp(k / .16, 0, 1)) * .012;
      } else {
        const k = (u - apoyo) / (1 - apoyo), e = k * k * (3 - 2 * k), sube = Math.sin(Math.PI * k);
        z = largo * (e - .5);
        y += sube * (.075 + corre * .17) + (1 - k) * (1 - k) * .085 + corre * (1 - k) * k * .35;
        inc = (1 - k) * (1 - k) * (.62 + corre * .5) - k * k * .24;
      }
      y = .082 + (y - .082) * m;
      z = z * m + (i ? .035 : -.03) * (1 - m) + labor * (i ? .16 : -.12);
      pies.push([y + z * pendiente, z, inc * m]);
    });
    const salto = corre * Math.abs(Math.cos(F.fase * 6.28319)) * .055 - m * (1 - corre) * .012 * (1 - Math.cos(F.fase * 12.566));
    const golpe = Math.sin(tiempo * 5.2);
    const baja = m * (.018 + corre * .045) + labor * (.13 + golpe * .02), y = HIP - baja + salto + respira * .5;
    F.pelvis.position.set(onda * .012 * m, y, 0);
    F.pelvis.rotation.set(.04 + corre * .10, -onda * .10 * m, onda * .03 * m);
    F.torso.position.copy(F.pelvis.position);
    F.torso.rotation.set(.03 + m * .03 + corre * .15 + labor * .42 + respira, onda * (.09 + corre * .08) * m, -gira * .10 * m);
    const manos = F.brazo.map((q, i) => {
      const k = (i ? 1 : -1) * onda * m, giro = k * (.55 + corre * .35), dobla = .12 + m * .10 + corre * 1.15;
      // brazo colgante que se balancea; al correr va más doblado
      const cy = -Math.cos(giro) * .285, cz = Math.sin(giro) * .285, a = giro + dobla;
      let hx = q.s * (.232 - corre * .05), hy = .447 + cy - Math.cos(a) * .295, hz = cz + Math.sin(a) * .295;
      hombroAMano.set(hx, hy, hz).applyMatrix4(F.torso.matrix.compose(F.torso.position, F.torso.quaternion, UNO));
      const l = labor * (i ? 1 : .92); // al trabajar, las dos manos sostienen una herramienta a la altura de la cintura
      return [hombroAMano.x + (q.s * .10 - hombroAMano.x) * l, hombroAMano.y + (.92 + golpe * .10 + (i ? .06 : -.05) - hombroAMano.y) * l, hombroAMano.z + (.46 + golpe * .05 - hombroAMano.z) * l];
    });
    F.pon(pies, manos);
    return ciclos;
  };
  F.camina(0, 0);
  return F;
}
const hombroAMano = new THREE.Vector3(), UNO = new THREE.Vector3(1, 1, 1);

// ---- a pie
function creaPeaton() {
  const F = creaFigura({ camisa: [.10, .19, .24], pantalon: [.045, .06, .10], chaleco: [.60, .20, .035], morral: [.055, .07, .055], casco: true });
  F.figura = [F.g];
  F.posa = dt => {
    if (ciudad.gentio?.camina(dt)) { F.fase = ciudad.gentio.J.ciclo; return; }
    const antes = Math.floor(F.fase * 2);
    F.camina(B.v, dt, { pendiente: Math.tan(B.cabeceo), trabaja: controlJuego.accion && B.v < .3, gira: B.dobla });
    if (B.v > .4 && Math.floor(F.fase * 2) !== antes) sonido.paso(B.v);
  };
  return F;
}

// ---- moto
function creaMoto() {
  const material = pinturaPropia([.045, .115, .20], .22), g = new THREE.Group(), cuerpo = grupo(g), malla = armador(material, cuerpo), M = { g, material, cuerpo, viaje: [0, 0], vence: 0 };
  const R = .30, zT = -.62, zD = .69, CROMO = [.55, .56, .57, 3], MOTOR = [.13, .13, .135, 3];
  let p = new Pieza();
  // chasís, basculante y amortiguadores
  p.tubo([[0, .84, .40, .030], [0, .66, .26, .028], [0, .42, .30, .024], [0, .27, .16, .022], [0, .27, -.14, .022]], 8, NEGRO);
  p.tubo([[0, .82, .38, .028], [0, .72, .05, .026], [0, .70, -.30, .024], [0, .74, -.72, .020]], 8, NEGRO);
  for (const s of [-1, 1]) {
    p.tubo([[s * .115, .70, -.40, .012], [s * .115, .52, -.47, .012]], 6, CROMO);
    for (let i = 0; i < 6; i++) p.tubo([[s * .115, .54 + i * .026, -.462 + i * .010, .026], [s * .115, .552 + i * .026, -.457 + i * .010, .026]], 9, NEGRO);
    p.tubo([[s * .10, .345, -.02, .010], [s * .23, .335, .0, .012]], 6, GOMA); // estribos
    p.tubo([[s * .09, .37, -.40, .009], [s * .20, .40, -.42, .010]], 6, GOMA);
    p.tubo([[s * .055, .755, -.70, .010], [s * .10, .82, -.80, .011], [0, .835, -.90, .011]], 6, CROMO); // agarradera
    p.esfera(s * .145, .715, -.80, .030, .022, .030, 8, 6, DIRECCIONAL);
  }
  // motor con aletas
  p.tubo([[-.12, .33, .06, .105, .13], [.12, .33, .06, .105, .13]], 14, MOTOR);
  p.tubo([[-.135, .33, .10, .082], [-.150, .33, .10, .070]], 16, CROMO);
  p.tubo([[.135, .33, .02, .082], [.150, .33, .02, .070]], 16, CROMO);
  for (let i = 0; i < 6; i++) p.caja(0, .425 + i * .030, .13 + i * .009, .185, .012, .185, MOTOR);
  p.tubo([[0, .40, .12, .062], [0, .61, .185, .062]], 10, [.07, .07, .075, 3]);
  // escape
  p.tubo([[-.03, .55, .23, .019], [-.07, .47, .33, .019], [-.10, .25, .27, .019], [-.12, .22, .05, .019], [-.135, .27, -.30, .022]], 9, CROMO);
  p.tubo([[-.135, .27, -.30, .030], [-.145, .30, -.38, .045], [-.155, .37, -.80, .048], [-.156, .375, -.83, .034]], 12, [.09, .09, .095, 3]);
  // silla
  p.tubo([[0, .800, .10, .060, .032], [0, .795, -.04, .108, .042], [0, .805, -.24, .128, .046], [0, .845, -.40, .118, .044], [0, .862, -.66, .092, .036], [0, .858, -.78, .050, .018]], 14, NEGRO);
  // tanque y tapas pintadas
  p.tubo([[0, .815, .02, .070, .060], [0, .850, .12, .118, .098], [0, .872, .25, .142, .112], [0, .862, .37, .128, .098], [0, .835, .45, .060, .050]], 18, PINTADO);
  p.tubo([[0, .972, .235, .034, .034], [0, .990, .235, .030, .030]], 12, CROMO);
  for (const s of [-1, 1]) {
    p.tubo([[s * .088, .62, .02, .028, .070], [s * .105, .63, -.16, .034, .092], [s * .095, .68, -.38, .022, .058], [s * .070, .74, -.62, .012, .030]], 10, PINTADO);
    p.tubo([[s * .100, .70, .44, .020, .050], [s * .130, .70, .28, .028, .095], [s * .115, .69, .12, .018, .060]], 10, PINTADO);
  }
  p.tubo([[0, .775, -.52, .085, .030], [0, .785, -.76, .072, .030], [0, .790, -.90, .040, .018]], 12, PINTADO);
  p.tubo([[0, .775, -.90, .058, .022], [0, .772, -.925, .050, .018]], 12, TRASERA);
  // guardabarro trasero y placa
  p.tubo([[0, .70, -.70, .070, .010], [0, .60, -.90, .066, .008], [0, .48, -.985, .060, .007]], 8, NEGRO);
  placa(p, 0, .622, -.955, .20, .15, -1, ['THC', '26F']);
  malla(p, cuerpo, 46);
  // basculante: sube y baja con la rueda de atrás
  const BASC = [0, .34, -.12];
  M.basc = grupo(cuerpo, ...BASC);
  p = new Pieza();
  for (const s of [-1, 1]) p.tubo([[s * .085, 0, 0, .022], [s * .095, R - BASC[1], zT - BASC[2], .020]], 7, GRIS);
  malla(p, M.basc, 46);

  // dirección: el eje está inclinado como la horquilla
  const pivote = [0, .84, .40], rel = (x, y, z) => [x, y - pivote[1], z - pivote[2]];
  M.dir = grupo(cuerpo, ...pivote);
  M.botella = grupo(M.dir); // la parte de abajo de la horquilla corre por las barras
  p = new Pieza();
  const q = new Pieza();
  for (const s of [-1, 1]) {
    p.tubo([[...rel(s * .092, .93, .375), .021], [...rel(s * .092, .46, .597), .020]], 9, CROMO);
    q.tubo([[...rel(s * .092, .62, .512), .027], [...rel(s * .092, R, zD), .025]], 9, GRIS);
    q.tubo([[...rel(s * .075, .35, .72), .006], [...rel(s * .075, .62, .70), .006]], 5, NEGRO);
    p.tubo([[...rel(s * .05, .955, .37), .013], [...rel(s * .13, 1.02, .355), .013], [...rel(s * .37, 1.03, .275), .012]], 8, NEGRO);
    p.tubo([[...rel(s * .25, 1.026, .315), .018], [...rel(s * .385, 1.031, .270), .018]], 10, GOMA);
    p.tubo([[...rel(s * .20, 1.02, .355), .006], [...rel(s * .36, 1.01, .335), .006]], 5, CROMO);
    p.tubo([[...rel(s * .20, 1.03, .33), .006], [...rel(s * .255, 1.20, .335), .006]], 5, NEGRO);
    p.esfera(...rel(s * .285, 1.225, .335), .060, .038, .018, 12, 8, NEGRO);
    p.esfera(...rel(s * .285, 1.225, .322), .052, .031, .010, 12, 6, [.11, .13, .15, 3]);
    p.esfera(...rel(s * .165, .865, .47), .026, .020, .028, 8, 6, DIRECCIONAL);
  }
  p.tubo([[...rel(-.115, .93, .378), .022, .016], [...rel(.115, .93, .378), .022, .016]], 8, NEGRO);
  p.tubo([[...rel(0, .86, .41), .060], [...rel(0, .865, .47), .092], [...rel(0, .868, .53), .098], [...rel(0, .868, .545), .092]], 18, PINTADO);
  p.esfera(...rel(0, .868, .540), .086, .086, .022, 16, 6, FAROLA);
  p.tubo([[...rel(0, .985, .40), .050, .030], [...rel(0, 1.0, .455), .058, .034]], 12, NEGRO); // tablero
  q.tubo([[...rel(0, .60, .955), .050, .008], [...rel(0, .655, .80), .058, .010], [...rel(0, .660, .66), .058, .010], [...rel(0, .60, .50), .050, .008]], 10, PINTADO);
  M.manillar = malla(p, M.dir, 46);
  malla(q, M.botella, 46);

  const rueda = ancho => {
    const q = new Pieza();
    aro(q, R - ancho, ancho, 9, GOMA);
    aro(q, R - ancho * 1.85, .020, 6, [.055, .055, .06, 3]);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * 6.28319;
      for (const s of [-1, 1]) q.tubo([[s * .028, .03 * Math.sin(a), .03 * Math.cos(a), .012], [s * .010, .205 * Math.sin(a + .16), .205 * Math.cos(a + .16), .010]], 5, [.07, .07, .075, 3]);
    }
    q.tubo([[-.075, 0, 0, .030], [.075, 0, 0, .030]], 12, GRIS);
    q.tubo([[.052, 0, 0, .110], [.058, 0, 0, .110]], 24, CROMO);
    return q;
  };
  M.r = [malla(rueda(.056), M.basc, 60), malla(rueda(.046), M.botella, 60)];
  M.r[0].position.set(0, R - BASC[1], zT - BASC[2]);
  M.r[1].position.set(...rel(0, R, zD));

  // motociclista con casco integral
  const F = creaFigura({ camisa: [.055, .06, .065], pantalon: [.045, .06, .10], zapato: [.03, .028, .026], mangaLarga: true });
  F.cabeza[0].visible = false;
  const casco = new Pieza();
  casco.esfera(0, .735, .010, .122, .138, .146, 22, 14, [.60, .60, .58, 0], 0, .80);
  casco.tubo([[0, .640, .030, .098, .118], [0, .665, .030, .112, .135], [0, .700, .026, .118, .142]], 20, [.60, .60, .58, 0]);
  casco.esfera(0, .752, .024, .114, .062, .139, 18, 8, [.012, .016, .02, 1], .12, .88);
  casco.tubo([[0, .872, -.09, .022, .006], [0, .880, .0, .026, .006], [0, .842, .115, .022, .006]], 8, NEGRO);
  const mCasco = new THREE.Mesh(casco.geometria(50), material);
  F.nuca.add(mCasco);
  cuerpo.add(F.g);
  M.cabeza = [mCasco, F.cabeza[0], F.torso];
  M.figura = [F.g];
  const ARRIBA = new THREE.Vector3(0, 1, .2), polos = { abre: .22, arriba: .55, frente: ARRIBA, brazo: ARRIBA, codo: .75, codoY: -.55 };
  let apoya = 1;
  M.posa = dt => {
    M.r.forEach((r, i) => r.rotation.x += Marcha.rodar[i ? 0 : 1] * dt / R);
    M.dir.quaternion.setFromAxisAngle(EJE_MOTO, B.volante);
    M.botella.position.copy(EJE_MOTO).multiplyScalar(clamp(M.viaje[0], -.08, .11) / EJE_MOTO.y);
    M.basc.rotation.x = Math.asin(clamp(M.viaje[1], -.08, .09) / (BASC[2] - zT));
    const quieta = Math.abs(B.v) < 1.1 ? 1 : 0;
    apoya += (quieta - apoya) * Math.min(1, dt * 6);
    M.vence = -.05 * apoya;                          // quieta, se recuesta en el pie que apoya
    const incl = .27 + Math.min(1, Math.abs(B.v) / 16) * .16;
    F.pelvis.position.set(0, .900, -.225);
    F.pelvis.rotation.x = .25;
    F.torso.position.set(0, .905, -.225);
    F.torso.rotation.set(incl, 0, -B.incl * .35);
    const s = Math.sin(B.volante), c = Math.cos(B.volante);
    const manos = [-1, 1].map(l => { const x = l * .325, z = .292 - pivote[2]; return [x * c + z * s, 1.045, pivote[2] - x * s + z * c]; });
    // al detenerse apoya el pie izquierdo; en marcha los dos van en los estribos
    F.pon([[.415, .005, .06, -.185], [.415 + (.085 - .415) * apoya, .005 + .07 * apoya, .06 * (1 - apoya), .185 + .13 * apoya]], manos, polos);
  };
  const EJE_MOTO = new THREE.Vector3(0, .92, -.40).normalize();
  M.posa(0);
  return M;
}

// ---- interior para la vista de primera persona. c: medidas de la cabina
function creaCabina(M, padre, c) {
  const g = grupo(padre), malla = armador(M.material, g), P = [.038, .040, .043, 2], P2 = [.024, .025, .028, 2], TELA = [.10, .10, .10, 2];
  let p = new Pieza();
  const w = c.ancho, tab = c.tablero, z0 = c.zTablero, zv = c.zVidrio, zf = c.zFondo ?? c.zAtras, yp = c.ojo[1] - c.piso - .11; // zf: hasta dónde llega por detrás; yp: alto del piso
  p.tubo([[-w, tab - .10, z0, .10, .13], [w, tab - .10, z0, .10, .13]], 16, P); // tablero
  p.caja(0, tab - .035, (z0 + zv) / 2 + .02, w * 2, .05, zv - z0 + .06, P2);
  p.caja(0, tab - .36, z0 + .06, w * 2, .46, .16, P2);
  p.tubo([[c.x, tab - .02, z0 - .05, .20, .055], [c.x, tab - .02, z0 + .10, .19, .04]], 14, P2); // visera de los relojes
  for (const s of [-1, 1]) p.tubo([[c.x + s * .075, tab - .035, z0 - .128, .046], [c.x + s * .075, tab - .035, z0 - .120, .046]], 18, [.030, .045, .048, 6]);
  p.caja(c.x > 0 ? c.x - .42 : c.x + .42, tab - .09, z0 - .125, .20, .10, .02, [.016, .026, .030, 6]);
  for (const s of [-1, 1]) {
    p.tubo([[s * w, tab - .02, zv + .02, .035, .05], [s * c.anchoTecho, c.techo, c.zTecho, .035, .045]], 8, P); // paral
    p.tubo([[s * w, tab + .01, zv, .05, .035], [s * w, tab + .01, zf, .05, .035]], 8, P);
    p.caja(s * (w + .01), (tab + yp) / 2, (zv + zf) / 2, .06, tab - yp + .04, zv - zf, P2); // la puerta baja hasta el piso
    p.tubo([[s * c.anchoTecho, c.techo, c.zTecho, .035, .03], [s * c.anchoTecho, c.techo + .02, c.zAtras, .035, .03]], 8, TELA);
  }
  p.caja(0, c.techo + .035, (c.zTecho + c.zAtras) / 2, c.anchoTecho * 2, .04, c.zTecho - c.zAtras, TELA);
  p.caja(0, c.techo, c.zTecho, c.anchoTecho * 2, .05, .05, P);
  if (c.espejo) {
    p.tubo([[0, c.techo - .01, c.zTecho + .02, .010], [0, c.techo - .075, c.zTecho + .0, .010]], 6, P);
    p.caja(0, c.techo - .10, c.zTecho, .25, .062, .022, P2);
    p.caja(0, c.techo - .10, c.zTecho - .0125, .235, .050, .003, [.11, .13, .15, 3]);
  }
  p.caja(0, yp, (zv + zf) / 2 - .04, w * 2, .04, zv - zf - .02, TELA); // piso
  p.caja(0, (tab + yp) / 2 - .04, zv - .02, w * 2, tab - yp - .08, .04, P2); // delante de los pies
  if (c.banca) {
    p.caja(0, tab - .03, zf + .16, w * 2, .04, .34, P2); // bandeja bajo el vidrio trasero
    for (const s of [-1, 1]) p.caja(s * (w - .07), (yp + .66) / 2, -1.34, .16, .66 - yp, .70, P2); // la rueda de atrás no asoma
  } else { // pared de atrás
    p.caja(0, (tab + yp) / 2, zf, w * 2, tab - yp + .04, .05, P2);
    p.caja(0, (tab + c.techo) / 2, zf, c.anchoTecho * 2, c.techo - tab + .08, .05, TELA);
  }
  for (const s of [-1, 1]) p.tubo([[s * w, tab - .02, zf, .045, .06], [s * c.anchoTecho, c.techo + .02, c.zAtras, .04, .05]], 8, P);
  cabinas.viste(p, TELA, c.ojo);                       // sillas de adelante, las mismas que se ven desde afuera
  if (c.banca) cabinas.visteBanca(p, TELA, ...c.banca);
  malla(p, g, 50);
  const eje = grupo(g, c.x, tab - c.bajaTimon, z0 - .24);
  eje.rotation.x = c.inclina;
  const timon = grupo(eje);
  p = new Pieza();
  // aro del timón: eje en z
  const q = new Pieza();
  aro(q, c.timon, .015, 8, NEGRO, 44);
  for (let i = 0; i < q.P.length; i += 3) { const x = q.P[i], z = q.P[i + 2]; q.P[i] = z; q.P[i + 2] = -x; }
  p.P.push(...q.P); p.C.push(...q.C); p.E.push(...q.E);
  for (const a of [0, 3.14159, 4.71239]) p.tubo([[Math.cos(a) * .05, Math.sin(a) * .05, .01, .020, .010], [Math.cos(a) * (c.timon - .01), Math.sin(a) * (c.timon - .01), 0, .014, .008]], 7, P);
  p.tubo([[0, 0, -.012, .062], [0, 0, .035, .052]], 16, P);
  malla(p, timon, 60);
  // manos sobre el aro
  p = new Pieza();
  for (const s of [-1, 1]) {
    p.esfera(s * c.timon * .97, .05, -.012, .034, .050, .034, 12, 8, PIEL);
    for (let i = 0; i < 4; i++) p.tubo([[s * (c.timon + .012), .018 + i * .021, -.026, .010], [s * (c.timon + .020), .018 + i * .021, .012, .010], [s * (c.timon - .004), .018 + i * .021, .024, .009]], 6, PIEL);
  }
  const manos = malla(p, timon, 60);
  const MANGA = [.10, .19, .24, 2];
  const brazos = [-1, 1].map(s => {
    const b = new Pieza();
    b.tubo([[0, .02, 0, .030, .024], [0, -.10, 0, .036, .034], [0, -.14, 0, .038, .036]], 12, PIEL);
    b.tubo([[0, -.125, 0, .046, .045], [0, -.34, 0, .058, .056], [0, -.42, 0, .06, .058]], 12, MANGA);
    return { s, m: malla(b, g, 60) };
  });
  // dónde quedan el aro y los pedales, para sentar a la persona de personas.js
  const [ox, oy, oz] = c.ojo;
  M.timon = { x: c.x, y: tab - c.bajaTimon, z: z0 - .24, r: c.timon, inclina: c.inclina, tronco: c.tronco, pies: [[ox + .10, oy - c.piso, oz + .64, .45], [ox - .14, oy - c.piso, oz + .66, .45]], gira: () => timon.rotation.z };
  M.figura = [manos, ...brazos.map(q => q.m)];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), f = new THREE.Vector3(0, 1, .3);
  g.posa = () => {
    timon.rotation.z = -B.volante * c.vueltas;
    eje.updateMatrix();
    timon.updateMatrix();
    for (const q of brazos) {
      a.set(q.s * c.timon * .97, .03, -.03).applyMatrix4(timon.matrix).applyMatrix4(eje.matrix);
      b.set(c.x + q.s * .30, tab - .42, c.ojo[2] + .10);
      _bApunta(q.m, a, b, f);
    }
  };
  g.posa();
  g.visible = false;
  return g;
}

// borde metálico del rin
// Placa amarilla con letras y números en relieve, hechos de trazos rectos: así no necesita otra textura ni otro material.
// lado: 1 si se lee desde adelante, -1 desde atrás. Los tamaños van en metros.
const TRAZOS = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', A: 'abcefg', C: 'adef', E: 'adefg', F: 'aefg', H: 'bcefg', J: 'bcde', L: 'def', P: 'abefg', T: 'am', U: 'bcdef' };
function placa(p, x, y, z, w, h, lado, filas) {
  p.caja(x, y, z, w + .014, h + .014, .010, [.02, .02, .02, 2]);
  p.caja(x, y, z + lado * .005, w, h, .008, [.72, .50, .02, 2]);
  const TINTA = [.012, .012, .012, 2], alto = h / filas.length;
  filas.forEach((texto, j) => {
    const a = alto * .62, paso = Math.min(w * .92 / texto.length, a * .78), b = paso * .66, g = a * .15, cy = y + h / 2 - alto * (j + .5), cz = z + lado * .0095;
    [...texto].forEach((letra, i) => {
      const cx = x + lado * (i - (texto.length - 1) / 2) * paso, d = lado * (b - g) / 2, v = (a - g) / 2;
      for (const t of TRAZOS[letra] || '') {
        if (t === 'm') p.caja(cx, cy, cz, g, a, .003, TINTA);
        else if (t === 'a' || t === 'g' || t === 'd') p.caja(cx, cy + (t === 'a' ? v : t === 'd' ? -v : 0), cz, b, g, .003, TINTA);
        else p.caja(cx + (t === 'b' || t === 'c' ? d : -d), cy + (t === 'b' || t === 'f' ? v / 2 : -v / 2), cz, g, v + g, .003, TINTA);
      }
    });
  });
}
function aroRin(p, x, R, r) {
  for (let i = 0; i < 36; i++) for (let k = 0; k < 5; k++) {
    const q = (a, b) => { const u = a / 36 * 6.28319, v = b / 5 * 6.28319, d = R + r * Math.cos(v); return [x + r * Math.sin(v), d * Math.sin(u), d * Math.cos(u)]; };
    p.cuad(q(i, k), q(i, k + 1), q(i + 1, k + 1), q(i + 1, k), METAL);
  }
}

// ---- carro particular
function creaCarro() {
  const material = pinturaPropia([.018, .050, .068], .16), g = new THREE.Group(), cuerpo = grupo(g), malla = armador(material, cuerpo), M = { g, material, cuerpo, viaje: [0, 0, 0, 0], ejes: [] };
  const p = Pieza.auto('sedan');
  // remates que solo se notan de cerca
  p.tubo([[-.52, .30, -2.13, .030], [-.52, .30, -2.24, .030]], 10, METAL);
  p.tubo([[.0, 1.455, -.95, .012], [0, 1.60, -1.12, .004]], 5, NEGRO);
  for (const s of [-1, 1]) p.tubo([[s * .15, .945, 1.00, .008], [s * .15 + .30, 1.01, .86, .006]], 4, NEGRO);
  p.caja(0, .97, -2.03, .34, .018, .03, METAL);
  malla(p, cuerpo, 52);
  M.r = [];
  M.frente = [];
  for (const [z, delante] of [[1.36, true], [-1.34, false]]) for (const s of [-1, 1]) {
    const eje = grupo(g, s * .762, .31, z), q = new Pieza();
    q.rueda(s * .0001, 0, 0, .31, .20, 36, false);
    q.tubo([[s * .084, 0, 0, .205], [s * .102, 0, 0, .200]], 36, [.040, .040, .043, 3]);
    for (let i = 0; i < 5; i++) for (const d of [-.17, .17]) { // rin de cinco brazos dobles
      const a = i / 5 * 6.28319;
      q.tubo([[s * .104, .035 * Math.sin(a), .035 * Math.cos(a), .020, .012], [s * .108, .195 * Math.sin(a + d), .195 * Math.cos(a + d), .015, .011]], 6, METAL);
    }
    aroRin(q, s * .100, .200, .011);
    q.tubo([[s * .096, 0, 0, .048], [s * .120, 0, 0, .036]], 14, METAL);
    M.r.push(malla(q, eje, 40));
    M.ejes.push(eje);
    if (delante) M.frente.push(eje);
  }
  M.ojo = [.36, 1.17, -.10];
  M.cabina = creaCabina(M, cuerpo, { ancho: .80, tablero: .955, zTablero: .66, zVidrio: 1.00, zTecho: .30, zAtras: -.95, techo: 1.375, anchoTecho: .575, x: .36, ojo: M.ojo, timon: .175, bajaTimon: .09, inclina: .42, tronco: -.05, piso: .94, vueltas: 3.2, espejo: true, zFondo: -1.50, banca: [-.82, 1.185, .72, 1.0, [.37, 0, -.37]] });
  M.posa = dt => {
    M.r.forEach((r, i) => r.rotation.x += Marcha.rodar[i < 2 ? 0 : 1] * dt / .31);
    M.ejes.forEach((e, i) => e.position.y = .31 + M.viaje[i]);
    M.frente.forEach(e => e.rotation.y = B.volante);
    M.cabina.posa();
  };
  return M;
}

// ---- volqueta de dos ejes
const CABINA_VOLQUETA = [[1.22, 1.08, .74, 1.62, 2.60, .98, 0, 0, 0], [1.28, 1.14, .70, 1.64, 2.72, 1.02, 0, 0, 0], [1.50, 1.14, .66, 1.64, 2.77, 1.03, 0, 0, 0], [1.58, 1.14, .66, 1.64, 2.775, 1.03, 1, 0, 0], [2.42, 1.14, .66, 1.62, 2.76, 1.03, 2, 0, 0], [2.50, 1.14, .66, 1.60, 2.755, 1.03, 1, 0, 0], [2.74, 1.14, .66, 1.56, 2.70, 1.02, 1, 1, 0], [3.03, 1.13, .68, 1.46, 1.50, 1.04, 0, 0, 1], [3.09, 1.07, .72, 1.36, 1.38, .96, 0, 0, 0]];
cabinas.anota(cabinas.VOLQUETA, CABINA_VOLQUETA);
function creaVolqueta() {
  const material = pinturaPropia([.66, .65, .62], .34), g = new THREE.Group(), cuerpo = grupo(g), malla = armador(material, cuerpo), M = { g, material, cuerpo, viaje: [0, 0, 0, 0], ejes: [] };
  const R = .50, zD = 1.98, zT = -1.72, w = 1.14, CHASIS = [.030, .031, .033, 2];
  let p = new Pieza();
  // cabina adelantada
  p.carroceria(CABINA_VOLQUETA, true);
  p.caja(0, .66, 3.06, 2.24, .30, .16, GRIS); // parachoques
  placa(p, 0, .66, 3.148, .34, .14, 1, ['TPL 482']);
  for (let i = 0; i < 4; i++) p.caja(0, .98 + i * .085, 3.095, 1.15, .040, .03, NEGRO);
  for (const s of [-1, 1]) {
    p.caja(s * .86, 1.02, 3.075, .36, .20, .06, FAROLA);
    p.caja(s * 1.06, 1.02, 3.055, .09, .18, .07, DIRECCIONAL);
    p.tubo([[s * 1.10, 2.36, 2.74, .014], [s * 1.36, 2.38, 2.80, .014], [s * 1.36, 1.72, 2.80, .014], [s * 1.12, 1.68, 2.74, .014]], 6, NEGRO);
    p.caja(s * 1.37, 2.05, 2.79, .22, .46, .08, NEGRO);
    p.caja(s * 1.37, 2.05, 2.747, .18, .41, .01, [.11, .13, .15, 3]);
    p.caja(s * 1.10, .56, 2.62, .14, .05, .46, METAL); // estribo
    p.caja(s * 1.10, .86, 2.62, .12, .04, .42, GRIS);
    p.caja(s * (w + .005), 1.20, 1.52, .012, .86, .016, NEGRO);
    p.caja(s * (w + .005), 1.20, 2.50, .012, .86, .016, NEGRO);
    p.caja(s * (w + .012), 1.42, 1.68, .024, .035, .16, NEGRO);
    p.caja(s * .40, .86, -.55, .10, .24, 4.9, CHASIS); // largueros
    p.caja(s * .92, .72, .55, .40, .50, .95, s > 0 ? METAL : GRIS); // tanque y caja de herramientas
    p.caja(s * .78, 1.03, -3.03, .22, .13, .05, TRASERA);
    p.caja(s * .56, 1.03, -3.03, .16, .13, .05, DIRECCIONAL);
    // guardabarros
    for (const [z, x, an] of [[zD, .98, .34], [zT, .88, .62]]) {
      const arco = [];
      for (let k = 0; k <= 10; k++) { const a = .18 + k / 10 * 2.78; arco.push([s * x, R + Math.sin(a) * (R + .09), z + Math.cos(a) * (R + .09), an / 2, .012]); }
      p.tubo(arco, 6, CHASIS);
    }
    p.caja(s * .88, .42, zT - .78, .56, .46, .015, GOMA); // faldón
  }
  p.caja(0, 2.60, 2.90, 1.98, .035, .26, NEGRO); // visera
  for (const z of [zD, zT]) p.tubo([[-.80, R, z, .075], [.80, R, z, .075]], 10, CHASIS);
  p.tubo([[0, R, zT + .25, .15], [0, R, zT - .25, .15]], 12, CHASIS);
  p.tubo([[0, .80, .9, .04], [0, .56, -1.5, .04]], 8, CHASIS);
  p.caja(0, 1.03, -3.0, 2.1, .16, .06, CHASIS);
  placa(p, 0, .84, -3.038, .34, .14, -1, ['TPL 482']);
  p.tubo([[-.98, .95, 1.10, .050], [-.98, 2.72, 1.10, .050], [-.98, 2.86, 1.02, .048]], 10, METAL); // escape
  malla(p, cuerpo, 40);

  // platón con bisagra atrás
  M.platon = grupo(cuerpo, 0, 1.12, -2.98);
  const mPlaton = pinturaPropia([.50, .27, .035], .55), pl = armador(mPlaton, M.platon), LAMINA = [.13, .125, .115, 3], an = 1.13, largo = 3.92, alto = .96;
  p = new Pieza();
  p.caja(0, .05, largo / 2, an * 2, .10, largo, PINTADO);
  p.caja(0, .106, largo / 2, an * 2 - .12, .012, largo - .08, LAMINA);
  for (const s of [-1, 1]) {
    p.caja(s * (an - .03), .10 + alto / 2, largo / 2, .05, alto, largo, PINTADO);
    p.caja(s * (an - .06), .10 + alto / 2, largo / 2, .010, alto - .04, largo - .08, LAMINA);
    p.caja(s * (an + .02), .10 + alto, largo / 2, .11, .09, largo + .04, PINTADO);
    for (let i = 0; i <= 6; i++) p.caja(s * (an + .025), .08 + alto / 2, .06 + i * (largo - .12) / 6, .08, alto, .10, PINTADO);
    p.caja(s * .42, -.03, largo / 2, .12, .10, largo - .1, CHASIS);
  }
  p.caja(0, .10 + alto * .62, largo - .025, an * 2, alto * 1.24, .05, PINTADO);
  p.caja(0, .10 + alto / 2, largo - .056, an * 2 - .12, alto, .012, LAMINA);
  p.caja(0, 1.72, largo + .50, an * 1.92, .05, 1.06, PINTADO); // techo protector sobre la cabina
  for (const s of [-1, 1]) p.caja(s * an * .93, 1.50, largo + .01, .08, .46, .07, PINTADO);
  pl(p, M.platon, 40);
  M.puerta = grupo(M.platon, 0, .10 + alto, .02);
  p = new Pieza();
  p.caja(0, -alto / 2, 0, an * 2 - .02, alto, .05, PINTADO);
  for (const x of [-.75, 0, .75]) p.caja(x, -alto / 2, -.045, .10, alto, .05, PINTADO);
  p.caja(0, -.04, -.04, an * 2, .08, .06, PINTADO);
  p.caja(0, -alto + .06, -.04, an * 2, .08, .06, PINTADO);
  pl(p, M.puerta, 40);

  // cargamento: montón irregular de concreto, ladrillo y polvo
  M.monton = grupo(M.platon, 0, .11, largo / 2);
  p = new Pieza();
  const nx = 12, nz = 22, X = an - .075, Z = largo / 2 - .07, tonos = [[.27, .26, .245], [.33, .32, .30], [.30, .285, .26], [.24, .15, .115], [.30, .27, .23]];
  const h = (i, j) => { const u = i / nx * 2 - 1, v = j / nz * 2 - 1; return .62 + .52 * (1 - u * u) * (1 - v * v * .8) + (rnd(i * 7.1 + j * 13.7) - .5) * .13; };
  const v = (i, j) => [(i / nx * 2 - 1) * X, h(i, j), (j / nz * 2 - 1) * Z];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const c = [...tonos[rnd(i * 3.3 + j * 5.9) * 5 | 0], 2];
    p.tri(v(i, j), v(i, j + 1), v(i + 1, j + 1), c);
    p.tri(v(i, j), v(i + 1, j + 1), v(i + 1, j), c);
  }
  for (let k = 0; k < 46; k++) { // trozos sueltos
    const a = q => rnd(k * 9.7 + q), u = a(1) * 1.7 - .85, t = a(2) * 1.8 - .9, e = .10 + a(3) * a(3) * .26, y = .62 + .52 * (1 - u * u) * (1 - t * t * .8), c = [...tonos[a(4) * 5 | 0].map(q => q * (.85 + a(5) * .5)), 2], esq = [];
    const gy = a(6) * 6.28, gx = (a(7) - .5) * 1.2, plano = a(8) < .5 ? .35 : .8;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      const px = sx * e * (.8 + a(sx + sy * 3 + sz * 9 + 20) * .4), py = sy * e * plano, pz = sz * e * (1 + a(sz + 31) * .5), y1 = py * Math.cos(gx) - pz * Math.sin(gx), z1 = py * Math.sin(gx) + pz * Math.cos(gx);
      esq.push([u * X + px * Math.cos(gy) + z1 * Math.sin(gy), y + y1, t * Z - px * Math.sin(gy) + z1 * Math.cos(gy)]);
    }
    for (const [A, B1, C1, D] of [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]) p.cuad(esq[A], esq[B1], esq[C1], esq[D], c);
  }
  const monton = pl(p, M.monton, 20);
  monton.material = pinturaPropia([1, 1, 1], .9);

  M.r = [];
  M.frente = [];
  for (const [z, delante] of [[zD, true], [zT, false]]) for (const s of [-1, 1]) {
    const eje = grupo(g, s * (delante ? .96 : .84), R, z), q = new Pieza();
    q.rueda(s * .0001, 0, 0, R, .27, 34, false);
    q.tubo([[s * .10, 0, 0, .15], [s * .15, 0, 0, .12]], 16, [.36, .36, .35, 3]);
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; q.tubo([[s * .118, Math.sin(a) * .22, Math.cos(a) * .22, .018], [s * .142, Math.sin(a) * .22, Math.cos(a) * .22, .016]], 6, METAL); }
    M.r.push(malla(q, eje, 40));
    M.ejes.push(eje);
    if (delante) M.frente.push(eje);
    else { // rueda doble
      const otra = new Pieza();
      otra.rueda(-s * .0001, 0, 0, R, .26, 26, false);
      const interior = malla(otra, eje, 40);
      interior.position.x = -s * .30;
      M.r.push(interior);
    }
  }
  M.ojo = [.52, 2.16, 2.02];
  M.cabina = creaCabina(M, cuerpo, { ancho: 1.06, tablero: 1.66, zTablero: 2.70, zVidrio: 2.98, zTecho: 2.74, zAtras: 1.36, techo: 2.63, anchoTecho: .97, x: .52, ojo: M.ojo, timon: .225, bajaTimon: .03, inclina: .90, tronco: .02, piso: 1.02, vueltas: 4.2, espejo: false });
  let carga = -1;
  M.posa = dt => {
    M.r.forEach((r, i) => r.rotation.x += Marcha.rodar[i < 2 ? 0 : 1] * dt / R);
    M.ejes.forEach((e, i) => e.position.y = R + M.viaje[i]);
    M.frente.forEach(e => e.rotation.y = B.volante);
    M.cabina.posa();
    M.platon.rotation.x = -B.vuelca * .82;
    M.puerta.rotation.x = B.vuelca * .82 + Math.min(1, B.vuelca * 3) * .35;
    // la carga sube y baja sin saltos
    carga = carga < 0 ? B.carga : carga + (B.carga - carga) * Math.min(1, dt * 5);
    M.monton.visible = carga > .015;
    M.monton.scale.y = Math.max(.02, .12 + carga * .88);
    M.monton.position.y = .11 - (1 - carga) * .05;
  };
  return M;
}

const CREA = { pie: creaPeaton, bici: creaBici, moto: creaMoto, carro: creaCarro, volqueta: creaVolqueta }, MODELOS = {};
// Modelo del modo pedido; se construye la primera vez que se usa
function modelo(modo) {
  if (!MODELOS[modo]) {
    const M = MODELOS[modo] = CREA[modo]();
    M.g.visible = false;
    M.cabeza = M.cabeza || [];
    esc3.add(M.g);
  }
  return MODELOS[modo];
}

return { creaFigura, modelo };
})();
