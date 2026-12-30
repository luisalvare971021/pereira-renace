// Pasto, maleza, flores, hojas secas y piedras en 3D alrededor de quien camina o conduce.
// Una sola malla instanciada: tres rejillas que se reciclan en anillo, con sitios que dependen solo del lugar.
'use strict';

{
  // lado de cada rejilla en metros. Cada una tiene 8 × 8 casillas de 32 matas: 6.144 en total, 24.576 triángulos
  const LADOS = [12, 28, 64], N = 8, POR = 32, POR_NIVEL = N * N * POR, TOTAL = POR_NIVEL * LADOS.length;
  const PRESUPUESTO = .22;                 // milisegundos por cuadro para mover matas de sitio
  const CESPED = 0, MATA = 1, ESPIGA = 2, HIERBA = 3, SILVESTRE = 4, JARDIN = 5, HOJAS = 6, PIEDRA = 7;
  const NATURAL = 0, CUIDADO = 1, FLORES = 2; // de dónde sale el color del suelo

  // ---------------------------------------------------------------- dibujo de las matas
  // R: claridad; G: pétalo; B: qué tan seco. Con el color premultiplicado, los bordes no se oscurecen al alejarse
  function dibujaMatas() {
    const C = 256, l = document.createElement('canvas');
    l.width = C * 4;
    l.height = C * 2;
    const g = l.getContext('2d');
    let semilla = 7;
    const az = (a = 0, b = 1) => a + (b - a) * rnd(semilla++ * 1.37);
    const tinta = (claro, petalo = 0, seco = 0) => `rgb(${clamp(claro, 0, 1) * 255 | 0},${petalo * 255 | 0},${seco * 255 | 0})`;
    const celda = (i, fn) => {
      g.save();
      g.beginPath();
      g.rect(i % 4 * C + 2, (i / 4 | 0) * C + 2, C - 4, C - 4);
      g.clip();
      g.translate((i % 4 + .5) * C, ((i / 4 | 0) + 1) * C);
      g.scale(C, -C);
      fn();
      g.restore();
    };
    // hoja de pasto: nace en x, llega a la altura h y se dobla hacia un lado
    const brizna = (x, h, dobla, ancho, luz, seco = 0, y0 = 0) => {
      const px = x + dobla, d = g.createLinearGradient(0, y0, 0, h);
      d.addColorStop(0, tinta(luz * .72, 0, seco));
      d.addColorStop(.45, tinta(luz * .86, 0, seco));
      d.addColorStop(1, tinta(luz, 0, seco));
      g.fillStyle = d;
      g.beginPath();
      g.moveTo(x, y0 - .02);
      g.quadraticCurveTo(x + dobla * .12 - ancho * 1.1, y0 + (h - y0) * .5, px, h);
      g.quadraticCurveTo(x + dobla * .12 + ancho * 1.1, y0 + (h - y0) * .46, x, y0 - .02);
      g.fill();
    };
    const manojo = (n, x, abre, h0, h1, a0, a1, seco = .12) => {
      for (let i = 0; i < n; i++) {
        const p = az(-x, x), h = az(h0, h1);
        // las de los lados nacen más arriba: así el pie de la lámina no se lee como una línea
        brizna(p, h, clamp(p * abre + az(-.12, .12), -.46 - p, .46 - p), az(a0, a1), az(.66, 1), az() < seco ? az(.5, 1) : az(0, .25), az(0, .16) + Math.pow(Math.abs(p) * 2.1, 2) * .22);
      }
    };
    const hoja = (x, y, giro, largo, ancho, luz, seco = 0, vena = true) => {
      g.save();
      g.translate(x, y);
      g.rotate(giro);
      const d = g.createLinearGradient(0, 0, 0, largo);
      d.addColorStop(0, tinta(luz * .62, 0, seco));
      d.addColorStop(1, tinta(luz, 0, seco));
      g.fillStyle = d;
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(-ancho, largo * .25, -ancho * .8, largo * .8, 0, largo);
      g.bezierCurveTo(ancho * .8, largo * .8, ancho, largo * .25, 0, 0);
      g.fill();
      if (vena) {
        g.strokeStyle = tinta(luz * 1.25, 0, seco);
        g.lineWidth = .006;
        g.beginPath();
        g.moveTo(0, .01);
        g.lineTo(0, largo * .9);
        g.stroke();
      }
      g.restore();
    };
    const flor = (x, y, r, n, luz) => {
      for (let i = 0; i < n; i++) {
        const a = i / n * 6.283 + x * 9;
        g.fillStyle = tinta(luz * az(.8, 1), 1);
        g.beginPath();
        g.ellipse(x + Math.cos(a) * r * .55, y + Math.sin(a) * r * .5, r * .52, r * .34, a, 0, 6.283);
        g.fill();
      }
      g.fillStyle = tinta(.9, .45, .9);
      g.beginPath();
      g.arc(x, y, r * .26, 0, 6.283);
      g.fill();
    };

    celda(CESPED, () => { manojo(30, .42, .25, .42, .80, .020, .032, .16); manojo(9, .36, .4, .72, .96, .016, .026, .1); });
    celda(MATA, () => { manojo(16, .26, .7, .45, .8, .022, .036, .2); manojo(14, .16, 1.3, .72, .97, .018, .030, .14); });
    celda(ESPIGA, () => {
      manojo(14, .20, .9, .30, .62, .018, .030, .3);
      for (let i = 0; i < 9; i++) {
        const x = az(-.12, .12), h = az(.72, .97), d = x * 1.4 + az(-.1, .1);
        brizna(x, h, d, .011, .85, .7);
        for (let k = 0; k < 9; k++) hoja(x + d * (1 - k * .032), h - k * .021, (k % 2 ? 1 : -1) * .5 - d * .8, .036, .009, az(.8, 1.05), 1, false);
      }
    });
    celda(HIERBA, () => {
      for (let i = 0; i < 15; i++) { const a = az(-1.25, 1.25); hoja(az(-.08, .08), az(0, .12), -a, az(.30, .52) * (1.15 - Math.abs(a) * .28), az(.055, .085), az(.60, 1), az(0, .2)); }
      for (let i = 0; i < 3; i++) { const x = az(-.12, .12); brizna(x, az(.6, .85), x, .014, .8, .3); hoja(x * 2, az(.55, .72), az(-.8, .8), .16, .04, .9, .1); }
    });
    celda(SILVESTRE, () => {
      manojo(12, .30, .5, .25, .55, .018, .028, .1);
      for (let i = 0; i < 7; i++) {
        const x = az(-.32, .32), h = az(.45, .90), d = clamp(x * .3 + az(-.06, .06), -.42 - x, .42 - x);
        brizna(x, h, d, .012, .8, .1);
        flor(x + d, h, az(.045, .065), 7, 1);
      }
    });
    celda(JARDIN, () => {
      for (let i = 0; i < 52; i++) hoja(az(-.40, .40), az(0, .62), az(-1, 1), az(.14, .26), az(.030, .050), az(.45, .95), az(0, .15));
      for (let i = 0; i < 11; i++) flor(az(-.41, .41), az(.45, .90), az(.042, .064), 6, az(.75, 1));
    });
    celda(HOJAS, () => { for (const [x, y] of [[-.33, .16], [-.05, .30], [.24, .12], [.35, .52], [-.24, .62], [.06, .74], [-.38, .86], [.30, .88]]) hoja(x + az(-.06, .06), y + az(-.05, .05), az(0, 6.28), az(.10, .17), az(.028, .048), az(.55, 1), az(.5, 1)); });
    celda(PIEDRA, () => {
      g.fillStyle = tinta(.8);
      g.fillRect(-.5, 0, 1, 1);
      for (let i = 0; i < 260; i++) {
        g.fillStyle = tinta(az(.5, 1), 0, az());
        g.globalAlpha = .35;
        g.beginPath();
        g.ellipse(az(-.5, .5), az(), az(.01, .07), az(.01, .05), az(0, 3), 0, 6.283);
        g.fill();
      }
    });
    const t = new THREE.CanvasTexture(l);
    t.premultiplyAlpha = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.anisotropy = 4;
    return t;
  }

  // Dos láminas cruzadas; en las piedras los mismos ocho vértices forman una pirámide achatada
  function geometria() {
    const g = new THREE.InstancedBufferGeometry(), P = [], I = [];
    for (let q = 0; q < 2; q++) {
      P.push(-.5, 0, q, .5, 0, q, .5, 1, q, -.5, 1, q);
      I.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); // x a lo ancho, y hacia arriba, z: cuál lámina
    g.setIndex(I);
    for (const n of ['iA', 'iB', 'iC']) {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(TOTAL * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(n, a);
    }
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    return g;
  }

  // El color sale de la foto del suelo con las mismas cuentas del relieve (relieve.js)
  const VERTICE = viento => `
    attribute vec4 iA, iB, iC; // sitio y tamaño; tipo + giro, nacimiento, azar, color de la flor; pendiente x z, origen del color, sombra
    uniform sampler2D uSuelo, uRuido, uMapa; uniform vec2 uCaja; uniform vec4 uCentro, uPisa; uniform float uT;
    varying vec4 vCol; varying vec3 vPet; varying vec2 vAt; varying float vLuzF, vTipo;
    ${viento}
    float verdor(vec3 c){ return smoothstep(.02,.30,(c.g-max(c.r,c.b))/(c.r+c.g+c.b+.004)*2.2); }
    vec3 natural(vec3 c,float v){
      vec3 h=c*vec3(.72,.56,.40); h=mix(vec3(dot(h,vec3(.3,.6,.1))),h,.86);
      vec3 d=mix(vec3(dot(c,vec3(.3,.6,.1)))*vec3(1.07,1.,.90),c,.45)*.62; d/=1.+1.1*max(0.,dot(d,vec3(.3,.6,.1))-.12);
      return mix(d,h,v); }
    float maleza(vec3 c,float g,float m,float n){ return smoothstep(.43,.57,m*.42+n*.34+g*.24)*(1.-smoothstep(.17,.30,dot(c,vec3(.3,.6,.1)))); }
    vec3 yerba(vec3 c){ return (dot(c,vec3(.3,.6,.1))*.55+.028)*vec3(.83,1.02,.40); }
    vec3 pastoPos, pastoN;
    void planta(vec3 q){
      float tipo=floor(iB.x), giro=fract(iB.x)*6.2831853, az=iB.z, az2=fract(az*17.31), az3=fract(az*43.7), origen=iC.z;
      int nivel=gl_InstanceID/${POR_NIVEL}; float R=nivel==0?${(LADOS[0] * .4375).toFixed(2)}:nivel==1?${(LADOS[1] * .4375).toFixed(2)}:${(LADOS[2] * .4375).toFixed(2)};
      vec2 p=iA.xz; float d=distance(p,uCentro.xy);
      float ve=(1.-smoothstep(R*(.50+.30*az2),R*(.70+.30*az2),d))*smoothstep(0.,.45,uT-iB.y);
      vec4 nA=textureLod(uRuido,p/2.7,2.)*.55+textureLod(uRuido,mat2(.6,-.8,.8,.6)*p/8.3,2.)*.45; nA=clamp((nA-.5)*1.35+.5,0.,1.);
      vec4 nB=textureLod(uRuido,mat2(.8,.6,-.6,.8)*p/29.,1.);
      vec3 base; float mv=1.;
      if(origen<.5){
        vec3 c=textureLod(uSuelo,p/uCaja*.5+.5,0.).rgb; float v=verdor(c); c=natural(c,v);
        float mz=maleza(c,nA.r,nB.r,textureLod(uRuido,p/310.,0.).g)*(1.-v); c=mix(c,yerba(c),mz); v=max(v,mz*.72);
        mv=smoothstep(.25,.65,v+(nA.r-.5)*.5);
        base=c*mix(vec3(.80,.82,.78),vec3(1.20,1.18,1.12),nB.r); base=mix(base,vec3(dot(base,vec3(.35,.5,.15)))*vec3(.84,1.14,.44),.55);
      } else { base=vec3(.0685,.0844,.0252)*mix(vec3(.84,.88,.80),vec3(1.16,1.12,1.05),nB.r)*(.80+.40*nA.r); mv=origen<1.5?1.-.6*smoothstep(.62,.80,nB.b*.5+nA.a*.5):1.; }
      float lecho=smoothstep(.25,.5,textureLod(uMapa,p/uCaja*.5+.5,0.).g), suelta=step(5.5,tipo);
      // en el suelo duro solo quedan una que otra mata seca y las piedras
      float terca=step(.93,az3)*.62, s=iA.w*ve*mix(max(mv,terca),mix(1.,step(.68,az3),1.-mv),suelta)*(1.-lecho*(1.-suelta));
      vec2 ej=vec2(cos(giro),sin(giro)); if(q.z>.5) ej=vec2(-ej.y,ej.x); vec2 fu=vec2(-ej.y,ej.x);
      vec2 tam=tipo<.5?vec2(.34,.105):tipo<1.5?vec2(.36,.24):tipo<2.5?vec2(.46,.52):tipo<3.5?vec2(.30,.17):tipo<4.5?vec2(.34,.22):tipo<5.5?vec2(.38,.25):tipo<6.5?vec2(.42,.42):vec2(.052,.034);
      float lejos=float(nivel); if(suelta<.5) tam*=vec2(1.+lejos*.55,1.+lejos*.14);
      vec2 cas=vec2(mod(tipo,4.),1.-floor(tipo/4.)); vAt=(cas+vec2(q.x+.5,q.y)*.984+.008)/vec2(4.,2.);
      vec3 nS=normalize(vec3(-iC.x,1.,-iC.y)); vec3 o; float raiz=1.; pastoN=nS;
      if(tipo>6.5){ // piedra
        float a=giro+(q.z*2.+(q.x<0.?(q.y>.5?3.:0.):(q.y<.5?1.:9.)))*1.5707963; float pico=step(.4,q.x)*step(.5,q.y);
        vec2 rd=vec2(cos(a),sin(a))*(1.-pico)*tam.x*(.75+.5*fract(az*91.+a)); o=vec3(rd.x,pico*tam.y*(.7+.8*az2)-.012,rd.y)*s*(1.+.9*az3*az3*az3);
        pastoN=normalize(nS+vec3(cos(a),0.,sin(a))*(1.-pico)*1.1);
        base=mix(vec3(.20,.185,.165),vec3(.115,.108,.098),az2)*(.8+.4*nA.r); raiz=mix(.62,1.,pico);
      } else if(tipo>5.5){ // hojas caídas: dos manchones tendidos, apenas levantados
        vec2 r=(ej*q.x+fu*(q.y-.5))*tam.x+ej*(q.z-.5)*tam.x*.8; o=vec3(r.x,.012+.016*fract(az*7.+q.x*q.y+q.z*.5),r.y)*s;
        base=mix(vec3(.150,.078,.034),vec3(.205,.135,.050),az2)*(.6+.5*az3);
      } else {
        float h=q.y*tam.y*(.72+.56*az2); vec2 r=ej*q.x*tam.x+fu*(q.z-.5)*tam.x*.22+fu*q.y*tam.y*(q.z-.5)*.62;
        // el paso de quien camina aplasta la mata hacia afuera
        vec2 e=p-uPisa.xy; float de=length(e), pisa=(1.-smoothstep(.16,.62,de))*uPisa.w; h*=1.-.62*pisa; r+=e/max(de,.05)*pisa*q.y*tam.y*.75;
        ${viento ? 'vec2 rumbo=uViento.xy; float fuerza=(.10+.55*racha(p))*uViento.z*1.5;' : 'vec2 rumbo=vec2(-.91,.41); float fuerza=.16+.13*sin(uT*.61+p.x*.09+p.y*.13);'}
        float flexible=q.y*q.y*tam.y*(1.-pisa*.7); r+=rumbo*flexible*fuerza*(.62+.38*sin(uT*2.3+p.x*1.3+p.y*.9))+vec2(sin(uT*5.1+az*40.),cos(uT*4.3+az*31.))*flexible*fuerza*.16;
        o=vec3(r.x,h-.015,r.y)*s; raiz=mix(.84,1.06,q.y); pastoN=normalize(nS+vec3(ej.x*q.x+fu.x*(q.z-.5),0.,ej.y*q.x+fu.y*(q.z-.5))*.26);
        float viejo=smoothstep(.50,.95,az3)*.5+terca*(1.-mv)*.6; base=mix(base,dot(base,vec3(.35,.5,.15))*vec3(1.30,1.09,.60),viejo*step(origen,1.5));
        base*=.86+.34*iC.w;
      }
      o.y+=dot(o.xz,iC.xy); pastoPos=iA.xyz+o; vCol=vec4(base*raiz,ve); vTipo=tipo;
      float k=floor(iB.w*4.); vPet=(k<1.?vec3(.50,.050,.045):k<2.?vec3(.56,.13,.27):k<3.?vec3(.62,.32,.03):vec3(.60,.55,.47))*(.8+.35*az2); // las flores vienen en manchas de un mismo color
      if(tipo<4.5) vPet=k<1.?vec3(.40,.22,.54):k<3.?vec3(.64,.42,.04):vec3(.64,.62,.55);
      vLuzF=textureLod(uMapa,p/uCaja*.5+.5,0.).r;
      if(s<=.001) pastoPos=vec3(0.,-9e3,0.);
    }`;

  function material(U, suelo, conViento) {
    const mat = new THREE.MeshStandardMaterial({ roughness: .93, metalness: 0, envMapIntensity: .8, side: THREE.DoubleSide });
    mat.alphaToCoverage = true;
    const propios = {
      uHojas: { value: dibujaMatas() }, uSuelo: { value: suelo }, uRuido: U.uRuido, uMapa: U.uMapa, uCaja: U.uCaja, uT: U.uT, uNoche: U.uNoche, uMojado: U.uMojado,
      uCentro: { value: new THREE.Vector4() }, uPisa: { value: new THREE.Vector4() }
    };
    if (conViento) propios.uViento = conViento;
    mat.userData.propios = propios;
    mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, propios);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERTICE(conViento ? GLSL_VIENTO : ''))
        .replace('#include <beginnormal_vertex>', 'planta(position); vec3 objectNormal=pastoN;')
        .replace('#include <begin_vertex>', 'vec3 transformed=pastoPos;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform sampler2D uHojas; uniform float uNoche, uMojado; varying vec4 vCol; varying vec3 vPet; varying vec2 vAt; varying float vLuzF, vTipo; float aFin;`)
        .replace('#include <map_fragment>', `
          vec4 tx=texture2D(uHojas,vAt); vec2 px=vAt*vec2(${256 * 4}.,${256 * 2}.); float lo=max(0.,.5*log2(max(dot(dFdx(px),dFdx(px)),dot(dFdy(px),dFdy(px)))));
          float al=tx.a*(1.+min(lo,5.)*.20); aFin=vTipo>6.5?1.:clamp((al-.5)/max(fwidth(al),.08)+.5,0.,1.); if(aFin<.04) discard;
          tx.rgb/=max(tx.a,.04); float luz=.26+.90*tx.r;
          vec3 col=vCol.rgb*mix(vec3(1.),vec3(1.40,1.06,.62),tx.b*step(vTipo,5.5)*.8)*luz; col=mix(col,vPet*tx.r,tx.g*step(3.5,vTipo)*step(vTipo,5.5));
          diffuseColor.rgb=col*(1.-uMojado*.20);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.95,.62,uMojado);')
        .replace('#include <normal_fragment_begin>', `
          float faceDirection=1.; vec3 normal=normalize(vNormal);
          #if NUM_DIR_LIGHTS > 0
            vec3 ls=directionalLights[0].direction; float contra=pow(max(dot(-normalize(vViewPosition),ls),0.),3.)*step(vTipo,5.5);
            normal=normalize(normal+ls*.22*step(vTipo,5.5)); diffuseColor.rgb*=1.+contra*vec3(.9,.85,.25);
          #endif
          vec3 geometryNormal=normal;`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.55)*vLuzF*uNoche*3.6;') // la misma luz de luminaria del suelo
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularF90=mix(.12,.5,uMojado);')
        .replace('#include <output_fragment>', '#include <output_fragment>\ngl_FragColor.a=aFin;');
    };
    mat.customProgramCacheKey = () => 'pasto';
    return mat;
  }

  // three.js llama a update(camara) en los objetos isLOD antes de dibujarlos: ahí se mueven las matas
  class Pasto extends THREE.Object3D {
    constructor(ciudad) {
      super();
      this.matrixAutoUpdate = false;
      this.isLOD = this.autoUpdate = true;
      this.ciudad = ciudad;
      this.pintados = 0;
      if (est.cal !== 'baja') this.prepara();
    }
    prepara() {
      const c = this.ciudad;
      this.mat = material(c.U, c.texturaSuelo, typeof GLSL_VIENTO !== 'undefined' && c.viento ? (c.viento(), c.U.uViento) : null);
      this.geo = geometria();
      this.malla = new THREE.Mesh(this.geo, this.mat);
      this.malla.frustumCulled = false;
      this.malla.receiveShadow = true;
      this.malla.matrixAutoUpdate = false;
      this.geo.instanceCount = 1; // los primeros cuadros dibuja una mata vacía, para dejar listo el sombreador
      this.add(this.malla);
      this.niveles = LADOS.map((lado, i) => ({ lado, paso: lado / N, base: i * POR_NIVEL, clave: new Float64Array(N * N).fill(NaN), i0: NaN, j0: NaN, faltan: 0 }));
      // casillas de la más cercana al centro a la más lejana
      this.orden = Array.from({ length: N * N }, (_, k) => [k % N - N / 2, (k / N | 0) - N / 2]).sort((a, b) => Math.hypot(a[0] + .5, a[1] + .5) - Math.hypot(b[0] + .5, b[1] + .5));
      this.jardines = [];
      this.desde = [1e9, 1e9];
      this.prisa = 0;
    }
    update(camara) {
      if (est.cal === 'baja') { if (this.malla) this.malla.visible = false; return; }
      if (!this.malla) this.prepara();
      const u = this.mat.userData.propios, c = camara.position, a = !!est.andar && est.arboles !== false && c.y - B.y < 12 && Math.hypot(c.x - B.x, c.z - B.z) < 14;
      if (!a) {
        this.malla.visible = this.pintados++ < 6;
        this.geo.instanceCount = 1;
        return;
      }
      this.malla.visible = true;
      this.geo.instanceCount = TOTAL;
      const x = (c.x + B.x) / 2, z = (c.z + B.z) / 2;
      u.uCentro.value.set(x, z, 0, 0);
      u.uPisa.value.set(B.x, B.z, 0, B.y - this.ciudad.suelo(B.x, B.z) < 1.2 ? 1 : 0);
      this.recicla(x, z);
    }
    // Lleva a su nuevo sitio las casillas que quedaron atrás; unas pocas por cuadro
    recicla(x, z) {
      const salto = Math.hypot(x - this.desde[0], z - this.desde[1]);
      if (salto > 12) {
        if (salto > 40) this.prisa = 40; // llegó de otro lugar: se siembra todo en pocos cuadros
        this.desde = [x, z];
        this.jardines = Ciudad.parques.PRADOS.filter(p => Math.hypot(p.x - x, p.z - z) < p.r + 62);
        this.lago = Math.hypot(Ciudad.parques.LAGO.C[0] - x, Ciudad.parques.LAGO.C[1] - z) < 130;
      }
      const t0 = performance.now(), E = Marcha.entorno, alcance = E.RADIO - 1.5, tope = this.prisa-- > 0 ? 2.5 : PRESUPUESTO;
      for (const L of this.niveles) {
        const T = L.paso, i0 = Math.round(x / T), j0 = Math.round(z / T);
        if (i0 === L.i0 && j0 === L.j0 && !L.faltan) continue;
        L.i0 = i0;
        L.j0 = j0;
        L.faltan = 0;
        let k0 = N * N, k1 = -1;
        for (const [a, b] of this.orden) {
          const i = i0 + a, j = j0 + b, k = (j & N - 1) * N + (i & N - 1), clave = i * 1048576 + j;
          if (L.clave[k] === clave) continue;
          const tx = (i + .5) * T, tz = (j + .5) * T;
          if (Math.abs(tx - E.x) + T / 2 > alcance || Math.abs(tz - E.z) + T / 2 > alcance) {
            if (Math.hypot(tx - x, tz - z) < L.lado * .4375 + T) L.faltan++; // el entorno (andar.js) todavía no llega hasta allá
            continue;
          }
          if (performance.now() - t0 > tope) { L.faltan++; break; }
          this.casilla(L, k, i, j, Math.hypot(tx - x, tz - z) > L.lado * .4375 || this.prisa > 0);
          L.clave[k] = clave;
          k0 = Math.min(k0, k);
          k1 = Math.max(k1, k);
        }
        if (k1 < 0) continue;
        for (const n of ['iA', 'iB', 'iC']) {
          const at = this.geo.attributes[n];
          at.updateRange.offset = (L.base + k0 * POR) * 4;
          at.updateRange.count = (k1 - k0 + 1) * POR * 4;
          at.needsUpdate = true;
        }
        break; // un solo tramo por cuadro
      }
    }
    // Altura y clase de suelo en un punto, o null si ahí no crece nada
    suelo(x, z) {
      const c = this.ciudad;
      if (this.lago) {
        const y = Ciudad.parques.LAGO.prado(x, z, (a, b) => c.suelo(a, b));
        if (y !== null) return [y, CUIDADO];
      }
      for (const p of this.jardines) if (Math.abs(x - p.x) < p.r && Math.abs(z - p.z) < p.r) {
        const y = p.alto(x, z);
        if (y !== null) return [y, p.tipo === 'flores' ? FLORES : CUIDADO];
      }
      if (c.edificioEn(x, z) >= 0) return null;
      const y = c.suelo(x, z);
      return Marcha.entorno.piso(x, z, y, 1.4) > y + .004 ? null : [y, NATURAL];
    }
    casilla(L, k, i, j, lejos) {
      const { iA, iB, iC } = this.geo.attributes, T = L.paso, s = rnd(i * 1.13 + j * 7.77 + L.lado), s2 = rnd(j * 2.31 + i * 5.19 + L.lado), nace = lejos ? -9 : this.ciudad.U.uT.value;
      for (let m = 0; m < POR; m++) {
        const o = (L.base + k * POR + m) * 4, a = rnd(s * 311 + m * 1.7), b = rnd(s2 * 173 + m * 2.9), e = rnd(s * 71 + m * 4.3);
        const x = (i + (m * .7548777 + s) % 1) * T, z = (j + (m * .5698403 + s2) % 1) * T, q = this.suelo(x, z);
        if (!q) { iA.array[o + 3] = 0; continue; }
        const [y, clase] = q, mancha = Math.sin(x * .31 + Math.sin(z * .23) * 1.7) * Math.sin(z * .37 + Math.sin(x * .19) * 1.3); // corros de maleza
        let tipo = CESPED, talla = .85 + e * .4;
        if (clase === FLORES) tipo = a < .62 ? JARDIN : a < .84 ? HIERBA : CESPED;
        else if (clase === CUIDADO) tipo = a < .90 ? CESPED : a < .945 ? SILVESTRE : a < .985 ? HOJAS : HIERBA;
        else {
          const alta = clamp(.5 + mancha * .9, 0, 1);
          tipo = a < .035 ? PIEDRA : a < .065 ? HOJAS : a < .065 + .50 * (1 - alta) ? CESPED : a < .70 ? MATA : a < .70 + .16 * alta ? ESPIGA : a < .90 ? HIERBA : a < .94 ? SILVESTRE : MATA;
          if (tipo === CESPED) talla *= 1.25;
        }
        if (clase === CUIDADO && tipo === SILVESTRE) talla *= .55;
        if (tipo === ESPIGA && [-.3, .3].some(d => !this.suelo(x + d, z) || !this.suelo(x, z + d))) tipo = MATA; // la alta no se mete en los senderos
        if (L.lado > 40 && tipo >= HOJAS) { tipo = clase === CUIDADO ? CESPED : MATA; } // de lejos no se distinguen
        const h = .35, dx = (this.ciudad.suelo(x + h, z) - this.ciudad.suelo(x - h, z)) / (2 * h), dz = (this.ciudad.suelo(x, z + h) - this.ciudad.suelo(x, z - h)) / (2 * h);
        iA.array[o] = x; iA.array[o + 1] = y; iA.array[o + 2] = z; iA.array[o + 3] = talla;
        iB.array[o] = tipo + b * .998; iB.array[o + 1] = nace; iB.array[o + 2] = e; iB.array[o + 3] = clamp(.5 + .5 * Math.sin(x * 1.3 + Math.sin(z * .9) * 2.1) * Math.sin(z * 1.7 + Math.sin(x * 1.1) * 1.4) * 1.25, 0, .999);
        iC.array[o] = dx; iC.array[o + 1] = dz; iC.array[o + 2] = clase; iC.array[o + 3] = a;
      }
    }
  }

  mezcla(class {
    // Se llama al sembrar los árboles: el sombreador se compila con los demás de la carga
    creaPasto() { this.pasto = this.capa('pasto', new Pasto(this)); }
  });
}
