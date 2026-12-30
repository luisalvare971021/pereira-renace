// Render, cielo, ambiente, calidad y estado general.
'use strict';
const $ = i => document.getElementById(i), esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), num = n => n.toLocaleString('es-CO'), reducido = matchMedia('(prefers-reduced-motion:reduce)').matches;
// Pantalla táctil, en vivo. deMano: teléfono o tableta. on: los botones de juego están en pantalla. ajustes: lo que se elige en la pausa.
const tacto = (() => {
  const CLAVE = 'pereira-renace.botones', cumple = q => matchMedia(q).matches, puntos = navigator.maxTouchPoints || 0;
  const conDedos = puntos > 0 || cumple('(any-pointer:coarse)') || 'ontouchstart' in window;
  // el «sitio de escritorio», un lápiz o un ratón pueden ocultar el puntero grueso: también cuentan el tamaño de la pantalla y el sistema
  const deMano = conDedos && (cumple('(pointer:coarse)') || Math.min(screen.width || 9999, screen.height || 9999) < 600
    || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || puntos > 1 && /^Mac/.test(navigator.platform));
  const yo = { deMano, on: false, k: 1, ajustes: { botones: 'auto', giro: 'palanca', lado: 'izquierda', vibra: true } };
  try { Object.assign(yo.ajustes, JSON.parse(localStorage.getItem(CLAVE))); } catch (e) { /* sin almacenamiento */ }
  let dedo = false, tDedo = -1e4; // en un equipo mixto manda lo último que se usó
  function evalua(siempreAvisa) {
    const a = yo.ajustes, on = a.botones === 'siempre' || a.botones !== 'nunca' && (deMano || dedo), c = document.body.classList;
    c.toggle('zurdo', a.lado === 'derecha');
    c.toggle('flechas', a.giro === 'flechas');
    if (on === yo.on && !siempreAvisa) return;
    yo.on = on;
    c.toggle('tactil', on);
    dispatchEvent(new CustomEvent('mando', { detail: { on } }));
  }
  yo.ajusta = (que, valor) => {
    yo.ajustes[que] = valor;
    try { localStorage.setItem(CLAVE, JSON.stringify(yo.ajustes)); } catch (e) { /* sin almacenamiento */ }
    evalua(true);
  };
  yo.vibra = ms => { if (yo.on && yo.ajustes.vibra) try { navigator.vibrate?.(ms); } catch (e) { /* no disponible */ } };
  const toca = () => { tDedo = performance.now(); dedo = true; evalua(); };
  const deja = () => { if (dedo && performance.now() - tDedo > 800) { dedo = false; evalua(); } };
  addEventListener('touchstart', toca, { passive: true, capture: true });
  addEventListener('pointerdown', e => e.pointerType === 'mouse' ? deja() : toca(), true);
  addEventListener('keydown', e => { if (/^(Key[WASDE]|Arrow|Shift|Space)/.test(e.code) && !e.target.matches?.('input,select,textarea')) deja(); }, true);
  evalua();
  return yo;
})();
const movil = tacto.deMano || innerWidth < 700;
let ren; try { ren = new THREE.WebGLRenderer({ canvas: $('lienzo'), antialias: !movil, powerPreference: 'high-performance', logarithmicDepthBuffer: false }); } catch (e) { $('cargaTexto').textContent = 'Este navegador no puede mostrar gráficos 3D (WebGL). Active la aceleración por hardware o pruebe otro navegador.'; throw e; }
ren.debug.checkShaderErrors = location.search.includes('depurar'); // comprobar errores obliga a compilar en serie
ren.outputEncoding = THREE.LinearEncoding; ren.toneMapping = THREE.NoToneMapping; ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap;
const post = new Post(ren);
const esc3 = new THREE.Scene(), cam = new THREE.PerspectiveCamera(46, 1, 2, 70000), ciudad = new Ciudad(PEI);
// la escena y la ciudad no se mueven: sin esto, cada cuadro recalcula la posición de sus mil y tantas piezas
for (const o of [esc3, ciudad.raiz, ciudad.antes, ciudad.despues]) o.matrixAutoUpdate = false;
window.pereira = { ciudad, ren, cam, post };
esc3.add(ciudad.raiz);
// sol: cascada de tres mapas de sombra (cerca, media, lejos). Solo soles[0] ilumina.
const soles = [0, 1, 2].map(i => { const l = new THREE.DirectionalLight(0xffffff, 0); l.castShadow = true; l.shadow.autoUpdate = false; l.shadow.bias = -.0004; esc3.add(l, l.target); return l; }), sol = soles[0];

// ---- cielo: se ve de fondo y además ilumina la escena (mapa de entorno)
const cu = { sunD: { value: new THREE.Vector3() }, alto: { value: new THREE.Color() }, bajo: { value: new THREE.Color() }, suelo: { value: new THREE.Color() }, nub: { value: .3 }, noche: { value: 0 }, t: { value: 0 }, luzN: { value: new THREE.Color() }, env: { value: 0 }, k: { value: 1 } };
const cielo = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms: cu,
  vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',
  fragmentShader: `varying vec3 d;uniform vec3 sunD,alto,bajo,luzN,suelo;uniform float nub,noche,t,env,k;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
  float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.;a*=.5;}return s;}
  float bil(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*abs(n(p)*2.-1.);p=mat2(1.7,1.1,-1.1,1.7)*p+3.;a*=.5;}return s;}
  float masa(vec2 q){float s=0.,a=.5;vec2 p=q;for(int i=0;i<4;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.;a*=.5;}return s;}
  void main(){
    vec3 v=normalize(d); float y=max(v.y,0.), s=max(dot(v,sunD),0.);
    vec3 c=mix(bajo,alto,1.-exp(-y*4.2));
    c+=vec3(1.,.82,.58)*pow(s,8.)*.16*(1.-noche)*(1.-nub*.7);
    if(env<.5) c+=vec3(1.,.86,.66)*(smoothstep(.99985,.99993,s)*26.+pow(s,1400.)*5.+pow(s,90.)*.35)*(1.-noche)*(1.-nub*.85);
    if(noche>.05&&v.y>0.&&env<.5){vec2 q=v.xz/(v.y+.35)*170.;float e=step(.9968,h(floor(q)))*smoothstep(.45,.0,length(fract(q)-.5));c+=e*noche*(1.-nub)*.8*h(floor(q)+3.);}
    if(v.y>.01){
      // cúmulos: una masa blanda cuyos bordes se recortan en motas; más gris donde la nube es gruesa y clara hacia el sol
      vec2 q=v.xz/(v.y+.17)*1.15+vec2(t*.003,t*.0012), g=vec2(masa(q*.7+11.),masa(q*.7+31.))-.47;
      vec2 o=q+g*.9; float m=masa(o), b=bil(o*3.1+t*.002), f=m-(b-.30)*mix(.34,.16,nub), u=.60-nub*.60;
      float a=smoothstep(u,u+mix(.085,.30,nub),f)*smoothstep(.0,.13,v.y), grueso=smoothstep(u+.02,u+.40,f);
      if(a>.003){ float lz=clamp(.62+(m-masa(o+sunD.xz*.16+.03))*3.4-grueso*.42+(b-.3)*.55,0.,1.);
      vec3 nb=luzN*mix(vec3(.50,.54,.60),vec3(1.16),lz)*(1.-.22*grueso*nub); nb+=luzN*pow(s,12.)*(1.-grueso)*.9*(1.-nub*.7);
      nb=mix(mix(nb,bajo,.45),nb,smoothstep(.02,.30,v.y)); c=mix(c,nb,a*.96); }
    }
    if(env>.5) c=mix(c,vec3(dot(c,vec3(.25,.6,.15)))*vec3(1.07,1.,.90),.62);
    if(v.y<0.) c=mix(c,suelo,env>.5?smoothstep(0.,-.12,v.y):0.);
    gl_FragColor=vec4(c*k,1.);
  }` })); cielo.frustumCulled = false; cielo.renderOrder = 900; // de último entre lo opaco: solo se calcula donde queda a la vista
 esc3.add(cielo);
const pmrem = new THREE.PMREMGenerator(ren), escEnv = new THREE.Scene(); let envRT = null, envT = -1e9, luzAmbiente = 1;
escEnv.background = {}; // el cielo ya cubre todo: sin esto, three crea y borra un sombreador de fondo en cada cambio de hora, y borrarlo a medio compilar deja un error de WebGL
function entorno(forzar) { // recalcula la luz ambiental que da el cielo
  const t = performance.now(); if (!forzar && t - envT < 700) return false; envT = t;
  escEnv.add(cielo); cielo.material.depthTest = false; cu.env.value = 1; cu.k.value = luzAmbiente; const n = pmrem.fromScene(escEnv, 0, .1, 10); cu.env.value = 0; cu.k.value = 1; cielo.material.depthTest = true; esc3.add(cielo); if (envRT) envRT.dispose(); envRT = n; esc3.environment = n.texture; return true;
}
// lluvia: gotas fijas al mundo que se repiten alrededor de la cámara; caen en la tarjeta gráfica
const lluvia = (() => {
  // cada gota es una tira con grosor: una línea mide siempre un píxel y en pantallas de alta densidad no se ve
  const N = 20000, P = new Float32Array(N * 12), K = new Float32Array(N * 8), I = new Uint32Array(N * 6), g = new THREE.BufferGeometry();
  for (let i = 0; i < N; i++) {
    const p = [Math.random(), Math.random(), Math.random()], v = i * 4;
    P.set([...p, ...p, ...p, ...p], i * 12);
    K.set([0, -1, 0, 1, 1, -1, 1, 1], i * 8); // [cola, costado]
    I.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], i * 6);
  }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('punta', new THREE.BufferAttribute(K, 2));
  g.setIndex(new THREE.BufferAttribute(I, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
    uniforms: { uT: cu.t, uVel: { value: new THREE.Vector3() }, uLuz: { value: 1 }, uPant: { value: new THREE.Vector2(1280, 720) } },
    vertexShader: `attribute vec2 punta; uniform float uT; uniform vec3 uVel; uniform vec2 uPant; varying float vA, vL;
      void main(){
        vec3 caja=vec3(36.,26.,36.), cae=vec3(-1.1,-11.-3.*fract(position.x*37.),.5);
        vec3 p=fract(position+(cae*mod(uT,997.)-cameraPosition)/caja)-.5;
        float borde=max(abs(p.x),max(abs(p.y),abs(p.z)))*2.;
        vec3 w=cameraPosition+p*caja; float d=length(p*caja);
        vec4 a=projectionMatrix*viewMatrix*vec4(w,1.), b=projectionMatrix*viewMatrix*vec4(w-(cae-uVel)*.046,1.); // el trazo sigue la velocidad vista desde la cámara
        vec2 v=(b.xy/b.w-a.xy/a.w)*uPant; float ancho=uPant.y*.0052/d, px=max(ancho,1.3);
        vA=(1.-smoothstep(.75,1.,borde))*smoothstep(.8,2.6,d)*(1.-.6*punta.x)*(.45+.55*smoothstep(18.,3.,d))*sqrt(ancho/px); vL=punta.y;
        if(a.w<.2||b.w<.2){ gl_Position=vec4(2.,2.,2.,1.); return; }
        gl_Position=punta.x>.5?b:a;
        gl_Position.xy+=vec2(-v.y,v.x)/max(length(v),1e-4)*punta.y*px/uPant*gl_Position.w; }`,
    fragmentShader: 'varying float vA, vL; uniform float uLuz; void main(){ gl_FragColor=vec4(vec3(.74,.82,.90)*uLuz,vA*(1.-.7*vL*vL)*.62); }',
  });
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false;
  o.visible = false;
  esc3.add(o);
  return o;
})();
// luz propia de quien recorre la calle de noche: farolas del vehículo o linterna
const faro = new THREE.SpotLight(0xffe2b8, 0, 60, .5, .75, 1.1);
esc3.add(faro, faro.target);

// ---- estado
const INI = { x: 1950, z: 250, d: 1500, g: 24, i: 30 }, rad = Math.PI / 180;
const V = { ...INI, y: 0 }, est = { modo: 'comparar', corte: .5, hora: 630, clima: 'sol', cal: movil ? 'baja' : 'media', pasa: false, bici: false, andar: null, juego: false, vuelo: false };
const CL = { sol: [.22, 1, .000035], nubes: [.48, .92, .00005], nublado: [.85, .5, .00009], lluvia: [.97, .32, .00026], niebla: [.9, .38, .0011] };
let sucia = true, sombraP = null, envSucio = true, T = 0, vuelo = null;
const C = (r, g, b) => new THREE.Color(r, g, b), mz = (a, b, t) => a.clone().lerp(b, clamp(t, 0, 1));
function ambiente() {
  const h = est.hora / 60, a = (h - 6) / 12 * Math.PI, y = Math.sin(a), [nub, luz, nie] = CL[est.clima];
  const dir = new THREE.Vector3(Math.cos(a), y, .28).normalize(); const dia = clamp((y + .06) / .3, 0, 1), noche = 1 - clamp((y + .16) / .26, 0, 1), dorado = clamp(1 - Math.abs(y - .06) / .3, 0, 1) * (1 - nub * .75);
  cu.sunD.value.copy(dir); cu.noche.value = noche; cu.nub.value = nub;
  const gris = C(.60, .66, .72), f = clamp(nub * 1.25 - .35, 0, 1);
  let alto = mz(C(.004, .009, .03), C(.10, .225, .55), dia), bajo = mz(C(.02, .032, .07), C(.52, .69, .90), dia);
  alto = mz(alto, gris.clone().multiplyScalar(.05 + .85 * dia), f); bajo = mz(bajo, gris.clone().multiplyScalar(.05 + 1.05 * dia), f); bajo = mz(bajo, C(1.05, .50, .22), dorado * .75);
  cu.alto.value = alto; cu.bajo.value = bajo; cu.luzN.value = mz(mz(C(.02, .025, .04), C(1.25, 1.24, 1.22), dia), C(1.2, .66, .42), dorado * .65).multiplyScalar(1 - f * .38);
  cu.suelo.value = mz(C(.012, .012, .016), C(.27, .26, .22), dia).multiplyScalar(1 - f * .3);
  const sd = noche > .6 ? new THREE.Vector3(-.4, .8, .3).normalize() : dir.clone().setY(Math.max(dir.y, .09)).normalize(); est.dir = sd;
  sol.color = noche > .6 ? C(.50, .64, 1) : mz(C(1, .955, .87), C(1, .53, .24), dorado); sol.intensity = noche > .6 ? .10 * (1 - f) : 3.1 * luz * clamp(y * 4 + .12, 0, 1); if (nub > .8) sol.intensity *= .3;
  const B = post.bruma; B.color.copy(mz(bajo, alto, .18)); B.sol.copy(mz(B.color, C(1.25, .92, .62), (1 - noche) * (1 - f) * .55)); B.dir.copy(dir); B.densidad = nie;
  post.exposicion = noche * 1.25 + (1 - noche) * (.60 + dorado * .16); post.saturacion = 1.1 + dorado * .07; post.fuerzaBrillo = .05 + noche * .16; post.calidez = dorado * .5 + (est.clima === 'sol' ? .15 : -.1);
  ciudad.U.uNoche.value = noche; ciudad.U.uGris.value = clamp((nub - .5) * 3, 0, 1); ciudad.U.uMojado.value = est.clima === 'lluvia' ? 1 : 0; post.mojado = ciudad.U.uMojado.value; ciudad.U.uSol.value.copy(sd); lluvia.visible = est.clima === 'lluvia'; lluvia.material.uniforms.uLuz.value = .26 + .62 * dia; lluvia.geometry.setDrawRange(0, { baja: 10000, media: 14000 }[est.cal] * 6 || Infinity);
  if (ciudad.luces) ciudad.luces.material.opacity = noche * .95; envSucio = true;
  // la calle recibe también luz rebotada en fachadas y pavimento, que el mapa de entorno no conoce
  luzAmbiente = 1 + dia * (1.25 + dorado * .9);
  $('horaT').textContent = String(h | 0).padStart(2, '0') + ':' + String(est.hora % 60 | 0).padStart(2, '0'); sombraP = null; sucia = true;
}
// p: densidad de píxeles, mapa de sombra, muestras de antialias, oclusión, resplandor
const CAL = { alta: [2, 4096, 4, 1, 1], media: [1.25, 2048, 4, 1, 1], baja: [1, 1024, 0, 0, 0] };
function calidad() {
  const [px, sm, ms, ao, br] = CAL[est.cal]; ren.setPixelRatio(Math.min(devicePixelRatio, px));
  for (const l of soles) { if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; } l.shadow.mapSize.set(sm, sm); }
  post.muestras = ms; post.ao = !!ao; post.brillo = !!br; sombraP = null; tam();
}
function tam() { ren.setSize(innerWidth, innerHeight, false); const v = ren.getDrawingBufferSize(new THREE.Vector2()); post.medir(v.x, v.y); sucia = true; }
function modo(m) { est.modo = m; document.querySelectorAll('#modo button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === m)); $('cortina').hidden = m !== 'comparar'; sombraP = null; sucia = true; }
function corte(x) { est.corte = clamp(x, .03, .97); $('cortina').style.setProperty('--x', est.corte * 100 + '%'); $('tirador').setAttribute('aria-valuenow', Math.round(est.corte * 100)); sucia = true; }

// ---- compilación de sombreadores: se lanza mientras se construye la ciudad y termina en paralelo
function precompila() {
  ren.compile(esc3, cam);
  ciudad.precompilaCalle();
}
function precompilaPost() {
  const anterior = post.tri.material;
  for (const m of [post.mAO, post.mBorra, post.mBaja, post.mSube, post.mFin]) { post.tri.material = m; ren.compile(post.esc, post.cam); }
  post.tri.material = anterior;
}
async function esperaProgramas(avisa) {
  const gl = ren.getContext(), ext = gl.getExtension('KHR_parallel_shader_compile');
  if (!ext) return;
  const total = ren.info.programs.length, limite = performance.now() + 25000;
  for (;;) {
    const faltan = ren.info.programs.filter(p => !ciudad.progCerca?.has(p) && !gl.getProgramParameter(p.program, ext.COMPLETION_STATUS_KHR)).length;
    avisa(1 - faltan / total);
    if (!faltan || performance.now() > limite) return;
    await new Promise(r => setTimeout(r, 60));
  }
}
