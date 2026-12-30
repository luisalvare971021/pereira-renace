// Rastros de los vehículos propios: marcas de llanta en el piso y partículas (humo, polvo, agua y chispas).
// Dos mallas en total, creadas una sola vez al cargar; sin nada que mostrar quedan invisibles y no cuestan.
'use strict';
const llantas = (() => {
  const HUMO = 0, POLVO = 1, AGUA = 2, CHISPA = 3;
  const reloj = { value: 0 };
  let T = 0;

  // ---- marcas: anillo de tramos de cuatro vértices. Oscurecen lo que hay debajo, así sirven de día, de noche y bajo la sombra
  const TRAMOS = 1400, DURA = 42, POR = 6; // por vértice: x, y, z, fuerza, cuándo nació, lado
  const MD = new Float32Array(TRAMOS * 4 * POR), mBuf = new THREE.InterleavedBuffer(MD, POR).setUsage(THREE.DynamicDrawUsage), mG = new THREE.BufferGeometry();
  const mI = new Uint16Array(TRAMOS * 6);
  for (let i = 0; i < TRAMOS; i++) mI.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2], i * 6);
  mG.setAttribute('position', new THREE.InterleavedBufferAttribute(mBuf, 3, 0));
  mG.setAttribute('dato', new THREE.InterleavedBufferAttribute(mBuf, 3, 3));
  mG.setIndex(new THREE.BufferAttribute(mI, 1));
  const marcas = new THREE.Mesh(mG, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6,
    blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, // el alfa del destino lo usan los reflejos
    uniforms: { uT: reloj },
    vertexShader: `attribute vec3 dato; uniform float uT; varying float vF, vL; varying vec2 vP;
      void main(){
        float edad=uT-dato.y; vF=dato.x*(1.-smoothstep(${DURA * .45},${DURA}.,edad)); vL=dato.z; vP=position.xz;
        gl_Position=vF<=0.&&edad>${DURA}.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying float vF, vL; varying vec2 vP;
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){
        float w=max(fwidth(vL),.04), borde=1.-smoothstep(1.-w*1.5,1.,abs(vL));
        // surcos del dibujo de la llanta, que se funden con la distancia
        float surco=mix(.86,.72+.28*smoothstep(.25,.6,abs(sin(vL*7.))),clamp(1.-w*3.,0.,1.));
        gl_FragColor=vec4(0.,0.,0.,vF*borde*surco*(.80+.20*h(floor(vP*14.)))); }`,
  }));
  marcas.frustumCulled = false;
  marcas.visible = false;
  marcas.renderOrder = 1.5;
  esc3.add(marcas);

  let puesto = 0, desde = -1, hasta = -1, lleno = false, ultima = -1e9;
  const rueda = () => ({ x: 0, y: 0, z: 0, ax: 0, az: 0, bx: 0, bz: 0, f: 0, hay: false }), RUEDAS = [rueda(), rueda(), rueda(), rueda()];
  function vertice(i, x, y, z, f, lado) {
    const k = i * POR;
    MD[k] = x;
    MD[k + 1] = y;
    MD[k + 2] = z;
    MD[k + 3] = f;
    MD[k + 4] = T;
    MD[k + 5] = lado;
  }
  // Deja o continúa la marca de una rueda. ancho: medio ancho; f: fuerza de 0 a 1
  function marca(R, x, y, z, ancho, f, topeTramos) {
    if (f < .03 && R.f < .03) { R.hay = false; return; }
    const dx = x - R.x, dz = z - R.z, d = Math.hypot(dx, dz);
    if (!R.hay || d > 3) {
      R.x = x; R.y = y; R.z = z;
      R.f = 0;
      R.hay = true;
      R.ax = NaN;
      return;
    }
    if (d < .22) return;
    const px = dz / d * ancho, pz = -dx / d * ancho, i = puesto * 4;
    if (R.ax !== R.ax) { R.ax = R.x + px; R.az = R.z + pz; R.bx = R.x - px; R.bz = R.z - pz; }
    vertice(i, R.ax, R.y, R.az, R.f, 1);
    vertice(i + 1, R.bx, R.y, R.bz, R.f, -1);
    R.x = x; R.y = y; R.z = z;
    R.ax = x + px; R.az = z + pz;
    R.bx = x - px; R.bz = z - pz;
    R.f = f;
    vertice(i + 2, R.ax, y, R.az, f, 1);
    vertice(i + 3, R.bx, y, R.bz, f, -1);
    if (desde < 0) desde = puesto;
    if (puesto < desde) lleno = true; // dio la vuelta en este cuadro: sube todo
    hasta = puesto;
    puesto = (puesto + 1) % topeTramos;
    ultima = T;
  }
  function subeMarcas() {
    if (desde < 0) return;
    if (lleno) mBuf.updateRange.count = -1;
    else { mBuf.updateRange.offset = desde * 4 * POR; mBuf.updateRange.count = (hasta - desde + 1) * 4 * POR; }
    mBuf.needsUpdate = true;
    desde = -1;
    lleno = false;
  }

  // ---- partículas: cada una nace con su posición y velocidad y el resto lo calcula la tarjeta gráfica
  const TOPE = 260, PA = new Float32Array(TOPE * 4), PV = new Float32Array(TOPE * 4), PD = new Float32Array(TOPE * 4), pG = new THREE.InstancedBufferGeometry();
  pG.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3));
  pG.setIndex([0, 1, 2, 1, 3, 2]);
  const pA = new THREE.InstancedBufferAttribute(PA, 4), pV = new THREE.InstancedBufferAttribute(PV, 4), pD = new THREE.InstancedBufferAttribute(PD, 4), BUFERES = [pA, pV, pD];
  for (const a of BUFERES) a.setUsage(THREE.DynamicDrawUsage);
  pG.setAttribute('nace', pA);   // x, y, z, cuándo
  pG.setAttribute('sale', pV);   // velocidad y cuánto vive
  pG.setAttribute('dato', pD);   // tipo, tamaño, semilla, fuerza
  pG.instanceCount = 0;
  const pU = { uT: reloj, uLuz: { value: new THREE.Color() } };
  const nube = new THREE.Mesh(pG, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    // color ya multiplicado por su alfa: con alfa cero, la chispa suma luz; con alfa, el humo tapa
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: pU,
    vertexShader: `attribute vec4 nace, sale, dato; uniform float uT; varying vec2 vU; varying vec4 vD; varying float vEdad;
      void main(){
        float t=uT-nace.w, k=t/sale.w, tipo=dato.x, tam=dato.y, s=dato.z;
        vU=position.xy; vEdad=k; vD=dato;
        if(k<0.||k>=1.||sale.w<=0.){ gl_Position=vec4(2.,2.,2.,1.); return; }
        vec3 p=nace.xyz;
        if(tipo<1.5){ // humo y polvo: se frenan en el aire, crecen y suben
          float f=(1.-exp(-2.6*t))/2.6; p+=sale.xyz*f; p.y+=(tipo<.5?.42:.16)*t;
          p.x+=.35*t*t*(.4+s); tam*=mix(.4,2.7,sqrt(k)); p.y=max(p.y,nace.y+tam*.74);
        } else if(tipo<2.5){ float f=(1.-exp(-1.7*t))/1.7; p+=sale.xyz*f; p.y+=-2.6*t*t; tam*=1.+2.4*k; p.y=max(p.y,nace.y+tam*.5); }
        else { p+=sale.xyz*t; p.y+=-4.9*t*t; float g=nace.y-.42; if(p.y<g) p.y=g+(g-p.y)*.35; }
        vec4 v=viewMatrix*vec4(p,1.);
        if(tipo>2.5){ // la chispa se estira hacia donde va
          vec3 q=(viewMatrix*vec4(sale.xyz+vec3(0.,-9.8*t,0.),0.)).xyz; vec2 d=normalize(q.xy+vec2(1e-4)); float w=max(tam,-v.z*.0011);
          v.xy+=d*position.y*(w+length(q.xy)*.011)+vec2(-d.y,d.x)*position.x*w;
        } else { float a=s*6.28+t*(s-.5)*.9, c=cos(a), n=sin(a); v.xy+=mat2(c,n,-n,c)*position.xy*tam; }
        gl_Position=projectionMatrix*v; }`,
    fragmentShader: `uniform vec3 uLuz; varying vec2 vU; varying vec4 vD; varying float vEdad;
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      float r(vec2 p){ vec2 i=floor(p), f=p-i; f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y); }
      void main(){
        float d=dot(vU,vU); if(d>1.) discard;
        if(vD.x>2.5){ float a=(1.-d)*(1.-vEdad*vEdad)*vD.w; gl_FragColor=vec4(mix(vec3(2.6,.62,.10),vec3(5.,3.2,1.5),1.-vEdad)*a,0.); return; }
        vec2 q=vU*1.7+vD.z*43.; float n=r(q)*.62+r(q*2.3+7.)*.38, borde=smoothstep(1.,.10,d+(n-.5)*1.1);
        float nace=smoothstep(0.,.10,vEdad), a, z=sqrt(max(0.,1.-d));
        vec3 c;
        if(vD.x<.5){ a=borde*nace*pow(1.-vEdad,1.7)*.36*vD.w; c=vec3(.80,.81,.83); }
        else if(vD.x<1.5){ a=borde*nace*pow(1.-vEdad,1.4)*.50*vD.w; c=vec3(.62,.48,.33); }
        else { // agua: neblina rala con gotas más densas
          float g=r(vU*7.+vD.z*91.); a=smoothstep(1.,.0,d)*nace*(1.-vEdad)*(.45*n+.55*smoothstep(.45,.85,g))*.34*vD.w; c=vec3(.80,.85,.90); }
        c*=uLuz*(.74+.34*n+.22*z); // la parte gruesa recibe más luz
        gl_FragColor=vec4(c*a,a); }`,
  }));
  nube.frustumCulled = false;
  nube.visible = false;
  nube.renderOrder = 4;
  esc3.add(nube);

  let cual = 0, muere = -1, sucias = false;
  function suelta(tipo, x, y, z, vx, vy, vz, vida, tam, fuerza) {
    const i = cual * 4;
    PA[i] = x; PA[i + 1] = y; PA[i + 2] = z; PA[i + 3] = T;
    PV[i] = vx; PV[i + 1] = vy; PV[i + 2] = vz; PV[i + 3] = vida;
    PD[i] = tipo; PD[i + 1] = tam; PD[i + 2] = Math.random(); PD[i + 3] = fuerza;
    if (cual >= pG.instanceCount) pG.instanceCount = cual + 1;
    cual = (cual + 1) % (est.cal === 'baja' ? 60 : TOPE);
    muere = Math.max(muere, T + vida);
    sucias = true;
  }
  const azar = a => (Math.random() * 2 - 1) * a;

  // Chispas de un roce o un golpe: salen hacia afuera del obstáculo y siguen la marcha
  function chispa(x, y, z, nx, nz, vx, vz, n) {
    if (est.cal === 'baja') n *= .4;
    for (let i = 0; i < n; i++) {
      const k = .25 + Math.random() * .6, f = 1 + Math.random() * 2.6;
      suelta(CHISPA, x + azar(.12), y + azar(.12), z + azar(.12), vx * k + nx * f + azar(1.2), .6 + Math.random() * 3, vz * k + nz * f + azar(1.2), .25 + Math.random() * .45, .011, .6 + Math.random() * .6);
    }
  }

  const ANCHO = { carro: .10, volqueta: .24, moto: .055, bici: .02 };
  const debe = new Float32Array(5); // partículas pendientes de cada rueda y, al final, chispas
  function pide(i, cuantas) { // cuántas tocan en este cuadro
    debe[i] = Math.min(debe[i] + cuantas, 4);
    const n = debe[i] | 0;
    debe[i] -= n;
    return n;
  }
  function rastros(dt) {
    const S = FISICA, F = Marcha.P.F, g = B.g * rad, s = Math.sin(g), c = Math.cos(g), n = F.n, baja = est.cal === 'baja', moja = ciudad.U.uMojado.value, tierra = Marcha.tierra, vel = Math.hypot(S.u, S.w);
    const vx = S.u * s + S.w * c, vz = S.u * c - S.w * s, medio = ANCHO[est.andar], grande = est.andar === 'volqueta' ? 1.5 : est.andar === 'carro' ? 1 : est.andar === 'moto' ? .7 : .4;
    for (let i = 0; i < n; i++) {
      const [e, o] = F.ruedas[i], atras = o < 0, x = B.x + s * o + c * e, z = B.z + c * o - s * e, y = S.hv[i], pisa = !S.aire && S.carga[i] > .1, d = pisa ? atras ? S.deslizaT : S.deslizaD : 0;
      const quema = clamp((d - .22) / .55, 0, 1);
      // en seco, caucho; en pasto o tierra, el surco que deja la llanta aunque no resbale; en mojado casi nada
      const f = !pisa || vel < .4 && !S.patina ? 0 : tierra ? clamp(.20 + quema * .4, 0, .6) * clamp(vel / 2, 0, 1) : quema * .62 * (1 - .7 * moja);
      const cruza = Math.min(1, Math.abs(Math.sin(S.beta))) * .07;
      marca(RUEDAS[i], x, y + .012, z, medio + (atras || n > 2 ? cruza : 0), f, baja ? 300 : TRAMOS);
      if (!pisa || baja && i % 2) continue;
      const poco = baja ? .4 : n > 2 ? 1 : 1.5, sx = -vx * .12, sz = -vz * .12;
      if (tierra && !moja) {
        const polvo = clamp((vel - 2.5) / 9, 0, 1) * (atras ? 1 : .35) + quema * .8;
        for (let k = pide(i, polvo * 13 * poco * dt); k > 0; k--) suelta(POLVO, x + azar(.15), y + .1, z + azar(.15), sx + vx * .35 + azar(.6), .4 + Math.random() * .7, sz + vz * .35 + azar(.6), 1 + Math.random() * .8, (.26 + Math.random() * .16) * grande, .45 + .5 * polvo);
      } else if (moja) {
        const agua = clamp((vel - 5) / 14, 0, 1) * (atras ? 1 : .6);
        for (let k = pide(i, agua * 26 * poco * dt); k > 0; k--) suelta(AGUA, x + azar(.1), y + .1, z + azar(.1), vx * .55 + azar(.7), .9 + Math.random() * 1.5 * (.5 + agua), vz * .55 + azar(.7), .4 + Math.random() * .35, (.15 + Math.random() * .1) * grande, .45 + .55 * agua);
      } else if (quema > .25 && F.masa > 100) {
        const q = quema * quema;
        for (let k = pide(i, q * 17 * poco * dt); k > 0; k--) suelta(HUMO, x + azar(.12), y + .08, z + azar(.12), sx + vx * .22 + azar(.5), .25 + Math.random() * .5, sz + vz * .22 + azar(.5), 0.8 + Math.random() * .8, (.28 + Math.random() * .16) * grande, .35 + .6 * q);
      }
    }
    // roce contra un muro o la lata de otro vehículo
    const R = Marcha.roce;
    if (R.k > .12 && F.masa > 500) for (let k = pide(4, R.k * 60 * (baja ? .3 : 1) * dt); k > 0; k--) chispa(R.x, R.y - .1 + azar(.15), R.z, 0, 0, vx, vz, 1);
  }

  const yo = { chispa, marcas, nube };
  // Una vez por cuadro. Con el reloj quieto (pausa) no avanza
  yo.cuadro = dt => {
    if (dt > 0) {
      T += dt;
      if (T > 3000 && T > muere && T - ultima > DURA) { yo.limpia(); T = 0; } // el reloj vuelve a cero cuando no queda nada: la tarjeta pierde precisión con números grandes
      reloj.value = T;
      if (est.andar && est.andar !== 'pie' && Marcha.P && Marcha.P.F) rastros(dt);
      else for (const R of RUEDAS) R.hay = false;
    }
    subeMarcas();
    if (sucias) {
      for (const a of BUFERES) a.needsUpdate = true;
      sucias = false;
    }
    marcas.visible = T - ultima < DURA && ultima >= 0;
    nube.visible = T < muere;
    if (!nube.visible) { pG.instanceCount = 0; cual = 0; }
    if (nube.visible) {
      const noche = ciudad.U.uNoche.value;
      pU.uLuz.value.copy(cu.luzN.value).multiplyScalar(.62).addScalar(.035 * noche);
    }
  };
  yo.limpia = () => { // al cambiar de sitio o salir
    muere = -1;
    ultima = -1e9;
    puesto = 0;
    MD.fill(0);
    mBuf.updateRange.count = -1;
    mBuf.needsUpdate = true;
    for (const R of RUEDAS) R.hay = false;
  };
  return yo;
})();
