// Vías, cruces, andenes, puentes, pista del aeropuerto, alumbrado y agua.
// Cada vía de OpenStreetMap se parte en tramos entre cruces. Andenes, bordillos y demarcación se recortan
// en cada cruce y las esquinas se unen con una curva. La posición de postes, semáforos, cebras y andenes
// es estimada: OpenStreetMap trae el eje de la vía, no esos elementos.
'use strict';
{
  const ALZA = .25;    // calzada sobre el terreno (r.q guarda la altura sin este valor)
  const ANDEN = .40;   // cara superior del andén
  const TESELA = 1500; // tamaño de las piezas que se descartan fuera de vista
  const T = { calzada: 0, cruce: 1, anden: 2, separador: 3, sendero: 4, adoquin: 5, tierra: 6, pista: 7, rodaje: 8, concreto: 9, baranda: 10 };
  const ANCHO_ANDEN = [2.2, 2.0, 1.5];

  // Pista 08/26 y calles de rodaje de Matecaña: ejes de OpenStreetMap en metros locales.
  const PISTA = [-2305.2, -59.7, -4304.6, 586.2];
  const RODAJE = [
    [-3067.4, 86.9, -3061.8, 103.5, -3046.4, 150.7, -3043.9, 155.1, -3040.6, 159, -3036.8, 162.4, -3032.5, 165.1, -3027.9, 167.1, -3022.9, 168.3, -3017.9, 168.8, -3012.8, 168.4],
    [-2694.1, 65.1, -2701.6, 66.3, -2709.2, 65.7, -2716.5, 63.5, -2723.1, 59.6, -2728.6, 54.4, -2732.7, 48.1, -2749.8, 4.2, -2754, -1.4, -2759.1, -6.4, -2764.7, -10.6, -2771, -13.9, -2777.6, -16.3, -2784.6, -17.7, -2791.6, -18.1],
    [-3279.5, 254, -3250.7, 224.2, -3177.3, 141.9, -3163, 128.5, -3149.9, 113.8, -3143.7, 106.8, -3135.7, 99.3, -3125.5, 91.9, -3114.1, 85.6],
    [-3384.2, 287.9, -3412, 266.5, -3436.4, 247.8, -3441.9, 228.4, -3443.5, 223.1, -3451.9, 193.6],
    [-3671.6, 298.1, -3632.6, 284.8, -3586.2, 268.7, -3502.1, 241.8, -3481.3, 235.1, -3443.5, 223.1, -3368.7, 198.9, -3209.4, 146.3],
    [-2791.6, -18.1, -2998.4, 48.4, -3037.1, 60.8, -3054.7, 66.5, -3088.7, 77.4, -3114.1, 85.6, -3153.2, 98.1, -3182.3, 107.5, -3212.9, 117.1],
    [-2337.6, -50, -2300.3, -86.3, -2285.7, -93.1, -2280.5, -92.4, -2275.6, -90.4, -2271.3, -87.2, -2268, -83.1, -2265.8, -78.3, -2264.9, -73.1, -2265.4, -67.9, -2267.1, -62.9, -2270.1, -58.5, -2274, -55, -2278.7, -52.6, -2283.9, -51.4, -2305.2, -59.7],
    [-4264.3, 573.7, -4277.4, 590.8, -4288.8, 604.8, -4293.2, 610.7, -4299.5, 615.1, -4320.3, 622.5, -4326.3, 620.1, -4331.2, 615.9, -4334.5, 610.4, -4336, 604.2, -4335.4, 597.8, -4332.8, 591.9, -4328.5, 587.2, -4322.9, 584, -4316.6, 582.7, -4304.6, 586.2],
  ];
  // Viaducto César Gaviria Trujillo: eje entre las dos calzadas.
  const EJE = [2563.6, -50.5, 2713.1, -479.1];

  // Esquinas del piso de la Plaza de Bolívar (las mismas de hitos.js).
  const PLAZA = [[1746.4, 41.4], [1667.6, 32.3], [1662.6, 108.7], [1737, 118.4]];

  const suave = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const largo = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  // distancia de un punto al segmento a-b
  const lejosDe = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], f = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * f, z - a[1] - dz * f); };

  // Geometría en construcción de una tesela.
  class Lote {
    constructor() { this.P = []; this.N = []; this.A = []; this.B = []; this.I = []; this.J = []; this.n = 0; }
    v(x, y, z, nx, ny, nz, u, s, w, t, a, b, c, d) {
      this.P.push(x, y, z);
      this.N.push(nx * 127, ny * 127, nz * 127, 0);
      this.A.push(u, s, w, t);
      this.B.push(a, b, c, d);
      return this.n++;
    }
  }

  // Muestra, de una lista larga de objetos fijos, solo los que están cerca de la cámara.
  class Cercanos extends THREE.InstancedMesh {
    constructor(geo, mat, lista, radio, tope) {
      super(geo, mat, tope);
      this.radio = radio;
      this.celdas = new Map();
      for (const o of lista) {
        const k = Math.floor(o[0] / 100) * 1000 + Math.floor(o[2] / 100);
        if (!this.celdas.has(k)) this.celdas.set(k, []);
        this.celdas.get(k).push(o);
      }
      this.count = 0;
      this.frustumCulled = false;
      this.visto = null;
      this.aux = new THREE.Object3D();
      this.onBeforeRender = (r, e, cam) => this.actualiza(cam.position);
    }
    actualiza(c) {
      if (this.visto && this.visto.distanceTo(c) < this.radio * .12) return;
      this.visto = c.clone();
      const R = this.radio, cerca = [];
      for (let i = Math.floor((c.x - R) / 100); i <= Math.floor((c.x + R) / 100); i++) for (let j = Math.floor((c.z - R) / 100); j <= Math.floor((c.z + R) / 100); j++) {
        for (const o of this.celdas.get(i * 1000 + j) || []) { const d = Math.hypot(o[0] - c.x, o[1] - c.y, o[2] - c.z); if (d < R) cerca.push([d, o]); }
      }
      const tope = this.instanceMatrix.count;
      if (cerca.length > tope) { cerca.sort((a, b) => a[0] - b[0]); cerca.length = tope; }
      const a = this.aux;
      cerca.forEach(([, o], i) => {
        a.position.set(o[0], o[1], o[2]);
        a.rotation.set(0, o[3], 0);
        const e = o[4] || 1;
        a.scale.set(e, o[5] || e, o[6] || e);
        a.updateMatrix();
        this.setMatrixAt(i, a.matrix);
      });
      this.count = cerca.length;
      this.instanceMatrix.needsUpdate = true;
    }
  }

  // Une primitivas con un color por pieza; brillo marca las partes que se encienden de noche.
  function une(piezas) {
    const P = [], N = [], C = [], L = [];
    for (const [g, c, luz = 0] of piezas) {
      const q = g.index ? g.toNonIndexed() : g;
      for (const v of q.attributes.position.array) P.push(v);
      for (const v of q.attributes.normal.array) N.push(v);
      for (let i = 0; i < q.attributes.position.count; i++) { C.push(...c); L.push(luz); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.setAttribute('luz', new THREE.Float32BufferAttribute(L, 1));
    return g;
  }

  const GLSL_VIA = `
    varying vec4 vA; varying vec4 vB; varying vec3 vW; varying float vD;
    uniform float uMojado,uNoche; uniform sampler2D uRuido,uMapa; uniform vec2 uCaja;
    vec2 gBache=vec2(0.); float gRug=.93; bool gPlano=false;
    float azar(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); }
    // cobertura de una línea de medio ancho h a distancia d, con antialias que conserva la energía
    float cob(float d,float h,float a){ return clamp((h-d)/a+.5,0.,1.)*min(1.,2.*h/a); }
    float caja2(vec2 q,vec2 c,vec2 h,vec2 a){ vec2 d=abs(q-c); return cob(d.x,h.x,a.x)*cob(d.y,h.y,a.y); }
    float bit(float m,float b){ return mod(floor(m/b),2.); }
    // número de siete trazos (3 x 9 m) para la cabecera de la pista
    float cifra(vec2 q,float n,vec2 a){
      float r=0.; vec2 H=vec2(1.5,.38),V=vec2(.38,2.25);
      if(n!=1.) r=max(r,caja2(q,vec2(0.,4.1),H,a));
      if(n!=0.) r=max(r,caja2(q,vec2(0.,0.),H,a));
      r=max(r,caja2(q,vec2(0.,-4.1),H,a));
      if(n!=2.) r=max(r,caja2(q,vec2(1.12,-2.1),V,a));
      if(n!=6.) r=max(r,caja2(q,vec2(1.12,2.1),V,a));
      if(n!=2.) r=max(r,caja2(q,vec2(-1.12,2.1),V,a));
      if(n!=5.) r=max(r,caja2(q,vec2(-1.12,-2.1),V,a));
      return r; }
    vec3 superficie(){
      vec2 p=vW.xz, pasoU=max(fwidth(vA.xy),vec2(.002));
      float u=vA.x, v=vA.y, w=vA.z, tipo=floor(vA.w+.5), sem=vB.w;
      float cerca=1.-smoothstep(25.,110.,vD), medio=1.-smoothstep(120.,600.,vD);
      vec4 g0=texture2D(uRuido,p/1.7), g1=texture2D(uRuido,p/11.3), g2=texture2D(uRuido,p/83.);
      vec3 b=vec3(0.);
      if(tipo<1.5||tipo>6.5&&tipo<8.5){                                   // asfalto
        float m=floor(vB.z+.5), cl=mod(m,4.), uni=bit(m,4.), n=max(1.,mod(floor(m/32.),8.)), urb=bit(m,256.), hw=w*.5;
        float fin=tipo<.5?smoothstep(0.,5.,min(vB.x,vB.y)):0.;            // 0 en el cruce: todos los tramos se ven iguales
        float vejez=cl<.5?.12+sem*.25:cl<1.5?.22+sem*.38:.40+sem*.55;
        b=mix(vec3(.056,.057,.059),vec3(.118,.115,.108),mix(.34,vejez,fin));
        b*=(.84+.32*g2.r)*(.90+.20*g1.a);
        b*=mix(1.,.62+.76*g0.g,cerca*.8);
        float lw=w/n, x=(u+hw)/lw, f=abs(fract(x)-.5)*lw;
        if(tipo<.5){
          float uso=cl<1.5?1.:.45;
          b*=1.-.13*uso*fin*exp(-pow((f-.82)/.34,2.));
          b*=1.-.16*uso*fin*exp(-f*f/.10)*(.5+g1.r*.7);
          // parches rectangulares de reparación
          vec2 cel=vec2(floor(v/8.),floor((u+hw)/3.1)); float h=azar(cel+floor(sem*97.));
          if(h>.90&&medio>0.){ vec2 q=(vec2(fract(v/8.)*8.,fract((u+hw)/3.1)*3.1)-vec2(4.,1.5)), t=vec2(1.1+2.4*fract(h*41.),.5+.8*fract(h*97.));
            vec2 d=abs(q)-t; float e=max(d.x,d.y), dentro=1.-smoothstep(-pasoU.y,pasoU.y,e); 
            b*=mix(1.,mix(.70,1.16,step(.965,h)),dentro*fin*medio); b*=1.-.45*cob(abs(e),.03,max(pasoU.x,pasoU.y))*fin*medio; }
          // mugre junto al bordillo
          b*=1.-.26*urb*smoothstep(.7,.05,hw-abs(u))*(.6+.6*g1.r)*fin;
        }
        // grietas finas
        float gr=abs(texture2D(uRuido,p/6.1).r-.5); float ag=fwidth(gr)+.0015;
        b*=1.-.5*cob(gr,.0045,ag)*smoothstep(.42,.62,g1.a+vejez*.25)*cerca;
        float L=0.,Y=0.; float d0=vB.x,d1=vB.y;
        float gasto=.62+.38*smoothstep(.22,.5,g0.r*.5+g1.a*.5);
        if(tipo<.5&&cl<1.5&&min(d0,d1)>0.){
          float z0=bit(m,8.), z1=bit(m,16.), ini=z0>.5?5.2:.4, fi=z1>.5?5.2:.4;
          float zona=cob(0.,1.,.01)*smoothstep(-pasoU.y,pasoU.y,min(d0-ini,d1-fi));
          if(uni<.5){
            float doble=n>2.5?1.:0., cercaCruce=1.-step(22.,min(d0-ini,d1-fi));
            float raya=mix(cob(abs(fract(v/7.5)-.5)*7.5,1.5,pasoU.y),1.,max(cercaCruce,doble));
            Y=doble>.5?cob(abs(abs(u)-.13),.06,pasoU.x):cob(abs(u),.065,pasoU.x)*raya; Y*=zona;
            if(n>3.5){ float q=abs(fract(x+.5)-.5)*lw; L=cob(q,.06,pasoU.x)*cob(abs(fract(v/7.5)-.5)*7.5,1.5,pasoU.y)*step(.6,abs(u))*step(abs(u),hw-1.)*zona; }
          } else if(n>1.5){ float q=abs(fract(x+.5)-.5)*lw; L=cob(q,.06,pasoU.x)*cob(abs(fract(v/7.5)-.5)*7.5,1.5,pasoU.y)*step(abs(u),hw-1.)*zona; }
          if(cl<.5&&bit(m,u<0.?512.:1024.)<.5) L=max(L,cob(abs(abs(u)-hw+.38),.06,pasoU.x)*zona);
          // cebra y línea de pare
          float ds=z0>.5&&d0<6.?d0:z1>.5&&d1<6.?d1:99.; bool alInicio=z0>.5&&d0<6.;
          if(ds<6.&&abs(u)<hw-.25){
            float raya=cob(abs(fract(u/1.0)-.5),.25,pasoU.x);
            raya=mix(raya,.5,smoothstep(.35,.9,pasoU.x));
            L=max(L,raya*cob(abs(ds-2.),1.5,pasoU.y));
            bool entra=alInicio?(uni<.5&&u<-.2):(uni>.5||u>.2);
            if(entra) L=max(L,cob(abs(ds-4.7),.22,pasoU.y));
          }
        }
        if(tipo>6.5&&tipo<7.5){                                          // pista 08/26
          float la=vB.x+vB.y, s=min(vB.x,vB.y); vec2 q=vec2(vB.x<vB.y?u:-u,s);
          b=mix(b,vec3(.050),smoothstep(12.,0.,abs(u))*.5*smoothstep(.3,.7,g1.r*.5+.4));
          b*=1.-.35*smoothstep(9.,1.,abs(abs(u)-4.))*smoothstep(480.,260.,s)*smoothstep(80.,200.,s)*(.6+.6*g2.a);
          L=cob(abs(abs(u)-21.6),.45,pasoU.x);
          if(s>75.) L=max(L,cob(abs(u),.30,pasoU.x)*cob(abs(fract((s-75.)/50.)-.3)*50.,15.,pasoU.y));
          if(s<40.){ float k=abs(u)-1.8; L=max(L,step(0.,k)*step(k,19.2)*cob(abs(fract(k/3.2)-.5)*3.2,.9,pasoU.x)*cob(abs(s-21.),15.,pasoU.y)); }
          bool este=vB.x<vB.y; vec2 a2=pasoU;                            // la geometría empieza en la cabecera 26
          L=max(L,cifra(q-vec2(este?-3.2:-3.2,56.),este?2.:0.,a2)); L=max(L,cifra(q-vec2(3.2,56.),este?6.:8.,a2));
          L=max(L,cob(abs(abs(u)-9.),3.,pasoU.x)*cob(abs(s-322.),22.,pasoU.y));
          { float c0=s<320.?170.:470.; L=max(L,step(6.,abs(u))*step(abs(u),s<320.?14.5:11.2)*cob(abs(fract((abs(u)-6.)/2.9)-.45)*2.9,.9,pasoU.x)*cob(abs(s-c0),11.,pasoU.y)); }
          gasto=.55+.45*g1.a;
        }
        if(tipo>7.5){ b=mix(b,vec3(.115,.113,.108),.6); Y=cob(abs(u),.10,pasoU.x); }
        b=mix(b,vec3(.62,.61,.58),L*gasto); b=mix(b,vec3(.58,.36,.045),Y*gasto);
        gRug=.94-.12*max(L,Y);
        gBache=(vec2(texture2D(uRuido,(p+vec2(.03,0.))/1.7).g,texture2D(uRuido,(p+vec2(0.,.03))/1.7).g)-g0.g)*.5*cerca;
        float charco=uMojado*smoothstep(.50,.66,g1.r*.7+g2.a*.3);
        b*=1.-uMojado*(.38+.2*charco); gRug=mix(gRug,mix(.34,.04,charco),uMojado); gBache*=1.-uMojado*.8;
        return b;
      }
      if(tipo<2.5){                                                      // andén: bordillo, losetas y mugre
        gPlano=u<-.01;
        float bord=u<.17?1.:0.;
        vec2 q=vec2(u-.17,v); vec2 j=abs(fract(q/.42)-.5)*.42; float junta=max(cob(.21-j.x,.006,pasoU.x),cob(.21-j.y,.006,pasoU.y));
        vec2 j2=abs(fract(q/vec2(9.,2.52))-.5)*vec2(9.,2.52); junta=max(junta,cob(1.26-j2.y,.012,pasoU.y)*1.2);
        float h=azar(floor(q/.42)+floor(sem*31.));
        vec3 base=mix(vec3(.245,.236,.222),vec3(.275,.235,.200),step(.72,sem));
        b=base*(1.+(h-.5)*.16*(1.-smoothstep(.1,.42,pasoU.x)))*(1.-.42*junta);
        if(bord>.5){ b=vec3(.30,.295,.28)*(1.-.35*cob(abs(fract(v)-.5),.008,pasoU.y)); }
        b*=(.74+.40*g1.r)*(.86+.28*g2.a)*mix(1.,.80+.40*g0.g,cerca);
        b*=1.-.12*smoothstep(.60,.80,g1.a)*cerca;
        gRug=mix(.90,.40,uMojado); b*=1.-.32*uMojado; return b;
      }
      if(tipo<3.5){                                                      // separador con pasto
        gPlano=u<-.01; float bord=u<.18?1.:0.;
        vec3 pasto=vec3(.060,.084,.024)*(.55+.9*g1.r)*mix(1.,.55+.9*g0.r,cerca)*mix(1.,.7+.6*g0.g,cerca);
        pasto=mix(pasto,vec3(.13,.095,.06),smoothstep(.66,.82,g1.b*.6+g0.a*.4)*.6);
        b=bord>.5?vec3(.30,.295,.28)*(.8+.4*g1.r):pasto; gRug=.96; return b*(1.-.25*uMojado);
      }
      if(tipo<4.5){                                                      // sendero de concreto
        vec2 j=vec2(9.,abs(fract(v/1.5)-.5)*1.5); float junta=cob(.75-j.y,.01,pasoU.y);
        b=vec3(.245,.236,.22)*(.72+.42*g1.r)*(.86+.28*g2.a)*mix(1.,.8+.4*g0.g,cerca)*(1.-.35*junta);
        gRug=mix(.92,.45,uMojado); return b*(1.-.3*uMojado);
      }
      if(tipo<5.5){                                                      // adoquín peatonal
        vec2 e=vec2(.42,.21), q=vec2(u,v)/e; q.x+=.5*mod(floor(q.y),2.); vec2 j=(.5-abs(fract(q)-.5))*e;
        float junta=max(cob(j.x,.006,pasoU.x),cob(j.y,.006,pasoU.y)), h=azar(floor(q));
        b=mix(vec3(.185,.130,.102),vec3(.205,.172,.146),step(.5,fract(floor(v/3.36)*.5)))*(1.+(h-.5)*.3*(1.-smoothstep(.08,.3,pasoU.x)))*(1.-.4*junta);
        b*=(.78+.36*g1.r)*(.86+.28*g2.a); gRug=mix(.88,.35,uMojado); return b*(1.-.3*uMojado);
      }
      if(tipo<6.5){                                                      // camino de tierra
        b=mix(vec3(.17,.118,.076),vec3(.24,.20,.155),g1.r)*(.72+.5*g0.r)*mix(1.,.75+.5*g0.g,cerca);
        gRug=.98; return b*(1.-.35*uMojado);
      }
      gPlano=true;                                                       // concreto estructural
      b=vec3(.33,.325,.31)*(.78+.30*g1.a)*(.88+.24*g2.r); b*=1.-.30*smoothstep(.45,.75,texture2D(uRuido,vec2(v/5.,vW.y/40.)).r)*step(.5,abs(u));
      if(tipo>9.5) b=vec3(.10,.115,.12);
      gRug=.88; return b*(1.-.2*uMojado);
    }`;

  mezcla(class {
    // ---- índice de calzadas para saber qué puntos caen dentro de otra vía
    indexaCalzadas(tramos) {
      const C = 24, celdas = new Map();
      for (const t of tramos) for (let i = 1; i < t.X.length; i++) {
        const s = { t, ax: t.X[i - 1], az: t.Z[i - 1], bx: t.X[i], bz: t.Z[i], h: t.r.w / 2, i }, m = s.h + 1;
        for (let a = Math.floor((Math.min(s.ax, s.bx) - m) / C); a <= Math.floor((Math.max(s.ax, s.bx) + m) / C); a++) for (let b = Math.floor((Math.min(s.az, s.bz) - m) / C); b <= Math.floor((Math.max(s.az, s.bz) + m) / C); b++) {
          const k = a * 4096 + b;
          let l = celdas.get(k);
          if (!l) celdas.set(k, l = []);
          l.push(s);
        }
      }
      return (x, z, propio, puente, margen = 0) => {
        for (const s of celdas.get(Math.floor(x / C) * 4096 + Math.floor(z / C)) || []) {
          if (s.t === propio || (puente !== undefined && !!s.t.r.br !== puente)) continue;
          const dx = s.bx - s.ax, dz = s.bz - s.az, t = clamp(((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
          const ex = x - s.ax - dx * t, ez = z - s.az - dz * t, R = s.h + margen;
          if (ex * ex + ez * ez < R * R) return { s, t, d: Math.sqrt(ex * ex + ez * ez) };
        }
        return null;
      };
    }

    // ---- alturas de tableros
    alturasPuentes() {
      const U = this.V, N = new Map(), enTierra = new Set();
      for (const r of U) if (!r.br && r.cl < 4) for (const k of r.nodo) enTierra.add(k);
      const puentes = U.filter(r => r.br), cabo = r => [r.nodo[0], r.nodo[r.nodo.length - 1]];
      const [ax, az, bx, bz] = EJE, L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
      const eje = (x, z) => [(x - ax) * ux + (z - az) * uz, -(x - ax) * uz + (z - az) * ux]; // [a lo largo, de lado]
      const ya = this.suelo(ax - ux * 150, az - uz * 150), yb = this.suelo(bx + ux * 8, bz + uz * 8);
      const nivelEje = s => ya + (yb - ya) * clamp((s + 150) / (L + 158), 0, 1);
      for (const r of puentes) {
        r.L = 0;
        for (let i = 1; i < r.p.length; i++) r.L += largo(r.p[i - 1], r.p[i]);
        const m = r.p.map(p => eje(p[0], p[1]));
        const enEje = m.filter(([s, l]) => s > -190 && s < L + 30 && Math.abs(l) < 22).length;
        r.viaducto = r.L > 40 && (r.cl < 4 ? enEje === m.length : enEje > m.length / 4);
        const k = cabo(r);
        [r.p[0], r.p[r.p.length - 1]].forEach((q, i) => {
          if (!N.has(k[i])) { const g = this.suelo(...q); N.set(k[i], { g, h: g, v: [], fijo: enTierra.has(k[i]) }); }
        });
        r.a = N.get(k[0]);
        r.b = N.get(k[1]);
        r.a.v.push([r.b, r.L]);
        r.b.v.push([r.a, r.L]);
      }
      for (const r of puentes) if (r.viaducto) [[r.a, r.p[0]], [r.b, r.p[r.p.length - 1]]].forEach(([n, q]) => { n.h = nivelEje(eje(...q)[0]); n.fijo = true; });
      for (let it = 0; it < 300; it++) for (const q of N.values()) if (q.v.length > 1 && !q.fijo) {
        let s = 0, w = 0;
        for (const [o, l] of q.v) { s += o.h / l; w += 1 / l; }
        q.h = Math.max(q.g, s / w);
      }
      this.elevaPasarelas(U, puentes);
      this.nodosPuente = N;
      this.nivelEje = (x, z) => nivelEje(eje(x, z)[0]);
      this.ladoEje = (x, z) => eje(x, z)[1];
    }

    // Una pasarela peatonal sobre una calle sube por escaleras hasta dejar paso a los vehículos.
    // r.sube = [metros que se levanta el tramo central, fracción del largo que ocupa cada escalera]
    elevaPasarelas(U, puentes) {
      const LIBRE = 5.3, calles = U.filter(q => !q.br && q.cl < 3);
      for (const r of puentes) {
        if (r.cl < 4 || r.viaducto || r.a.v.length > 1 || r.b.v.length > 1) continue;
        const caja = p => [Math.min(...p.map(q => q[0])), Math.max(...p.map(q => q[0])), Math.min(...p.map(q => q[1])), Math.max(...p.map(q => q[1]))];
        const [x0, x1, z0, z1] = caja(r.p), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
        // el andén de un puente vehicular se queda a su nivel
        if (puentes.some(q => q.cl < 4 && q.p.some((b, i) => i && lejosDe(mx, mz, q.p[i - 1], b) < 14))) continue;
        let falta = 0, escalera = .5, s = 0;
        for (let i = 1; i < r.p.length; i++) {
          const a = r.p[i - 1], b = r.p[i], l = largo(a, b);
          for (const q of calles) for (let j = 1; j < q.p.length; j++) {
            const c = q.p[j - 1], d = q.p[j];
            if (Math.max(c[0], d[0]) < x0 || Math.min(c[0], d[0]) > x1 || Math.max(c[1], d[1]) < z0 || Math.min(c[1], d[1]) > z1) continue;
            const det = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]);
            if (!det) continue;
            const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / det, u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / det;
            if (t < 0 || t > 1 || u < 0 || u > 1) continue;
            const f = (s + l * t) / r.L, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
            falta = Math.max(falta, LIBRE - (r.a.h + (r.b.h - r.a.h) * f - this.suelo(x, z)));
            escalera = Math.min(escalera, f - (q.w / 2 + .6) / r.L, 1 - f - (q.w / 2 + .6) / r.L);
          }
          s += l;
        }
        if (falta > .3 && escalera * r.L > 6) r.sube = [falta, Math.min(escalera, 13 / r.L)];
      }
    }

    // Altura (sin ALZA) del eje de una vía a distancia s de su inicio.
    altoVia(r, s, x, z) {
      if (!r.br) return this.suelo(x, z);
      if (r.viaducto) { // los senderos que se apartan del eje bajan hasta el terreno
        const g = this.suelo(x, z), y = this.nivelEje(x, z);
        return Math.max(y + (g - y) * suave(24, 90, Math.abs(this.ladoEje(x, z))), g);
      }
      const t = clamp(s / (r.L || 1), 0, 1), solo = r.a.v.length < 2 && r.b.v.length < 2;
      const comba = r.sube ? r.sube[0] * Math.min(1, Math.min(t, 1 - t) / r.sube[1]) : solo ? Math.sin(Math.PI * t) ** 2 * Math.min(3, r.L * .03) : 0;
      return Math.max(this.suelo(x, z) + .05, r.a.h + (r.b.h - r.a.h) * t + comba);
    }

    urbano(x, z) {
      if (!this.cel) return true;
      const i = Math.floor(x / 40), j = Math.floor(z / 40);
      let n = 0;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) n += (this.cel.get((i + a) * 1000 + j + b) || []).length;
      return n > 5;
    }

    // Parte las vías en tramos entre cruces y muestrea su eje.
    trazaTramos() {
      const grado = new Map();
      for (const r of this.V) if (r.cl < 4) r.nodo.forEach((k, i) => grado.set(k, (grado.get(k) || 0) + (i > 0) + (i < r.nodo.length - 1)));
      const tramos = [], nodos = new Map();
      let semilla = 0;
      for (const r of this.V) {
        r.q = [];
        let s0 = 0, ini = 0;
        for (let i = 1; i < r.p.length; i++) {
          const corta = i === r.p.length - 1 || (r.cl < 4 && grado.get(r.nodo[i]) > 2);
          if (!corta) continue;
          const nuevo = (p, k0, k1, s0) => {
            const t = { r, p, k0, k1, s0, sem, ini: [0, 0], fin: [0, 0], X: [], Z: [], NX: [], NZ: [], S: [], Y: [] };
            this.muestrea(t);
            return t;
          };
          const p = r.p.slice(ini, i + 1), sem = rnd(++semilla), entero = nuevo(p, r.nodo[ini], r.nodo[i], s0);
          ini = i;
          if (entero.L >= .3) {
            const trozos = this.fueraDeEdificios(entero);
            for (const t of trozos ? trozos.map(q => nuevo(q.p, q.desde ? null : entero.k0, q.hasta ? null : entero.k1, s0 + q.s)) : [entero]) {
              tramos.push(t);
              if (r.cl < 4) for (const [k, e] of [[t.k0, 0], [t.k1, 1]]) {
                if (k === null) continue; // termina antes de un edificio, no en un cruce
                if (!nodos.has(k)) nodos.set(k, []);
                nodos.get(k).push({ t, e });
              }
            }
            // el recorrido completo lo usan el tráfico, que ya descarta los tramos con edificios, y los árboles
            for (let j = r.q.length ? 1 : 0; j < entero.X.length; j++) r.q.push([entero.X[j], entero.Y[j], entero.Z[j]]);
          }
          s0 += entero.L;
        }
        if (r.q.length < 2) r.q = r.p.map(p => [p[0], this.suelo(...p), p[1]]);
      }
      return { tramos, nodos };
    }

    // Calles locales cuyo eje cruza 6 m o más de un edificio: devuelve los trozos libres, que terminan 3 m
    // antes de la fachada. Los roces menores son imprecisión de las huellas y la calle sigue entera (null).
    fueraDeEdificios(t) {
      if (t.r.cl !== 2 || t.r.br || !this.cel) return null;
      const choques = [], paso = 2;
      const ocupado = s => { const q = this.enTramo(t, s, 0); return this.edificioEn(q[0], q[1]) >= 0; };
      let alguno = false;
      for (let s = 2; s <= t.L && !alguno; s += 4.5) alguno = ocupado(s);
      if (!alguno) return null;
      for (let s = 0; s <= t.L; s += paso) {
        if (!ocupado(s)) continue;
        const u = choques[choques.length - 1];
        if (u && s - u[1] <= paso * 1.5) u[1] = s; else choques.push([s, s]);
      }
      const cortes = choques.filter(c => c[1] - c[0] >= 6 - paso);
      if (!cortes.length) return null;
      const trozos = [];
      let a = 0;
      for (const [c0, c1] of [...cortes, [t.L + 3, t.L + 3]]) {
        const b = c0 - 3;
        if (b - a > (a > 0 && b < t.L ? 30 : 8)) { // un trozo cortado por ambos lados debe valer la pena
          const corta = s => this.enTramo(t, s, 0).slice(0, 2), p = [corta(a)];
          let s = 0;
          for (let i = 1; i < t.p.length; i++) { s += largo(t.p[i - 1], t.p[i]); if (s > a + .5 && s < b - .5) p.push(t.p[i]); }
          p.push(corta(b));
          trozos.push({ p, s: a, desde: a > 0, hasta: b < t.L });
        }
        a = c1 + 3 + paso / 2;
      }
      return trozos;
    }

    // Eje con normales en inglete; añade puntos solo donde el terreno se quiebra.
    muestrea(t) {
      const p = t.p, n = p.length, r = t.r, h = r.w / 2, normales = [];
      for (let i = 0; i < n; i++) {
        const a = p[Math.max(0, i - 1)], b = p[i], c = p[Math.min(n - 1, i + 1)];
        const l1 = largo(a, b) || 1e9, l2 = largo(b, c) || 1e9;
        let x = -((b[1] - a[1]) / l1 + (c[1] - b[1]) / l2), z = (b[0] - a[0]) / l1 + (c[0] - b[0]) / l2;
        const l = Math.hypot(x, z) || 1;
        x /= l; z /= l;
        const cos = i && i < n - 1 ? Math.max(.62, x * -(b[1] - a[1]) / l1 + z * (b[0] - a[0]) / l1) : 1;
        normales.push([x / cos, z / cos]);
      }
      let s = 0;
      const pon = (x, z, nx, nz, s, y) => { t.X.push(x); t.Z.push(z); t.NX.push(nx); t.NZ.push(nz); t.S.push(s); t.Y.push(y); };
      const perfil = (a, b, na, nb, l, f) => {
        const x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f, nx = na[0] + (nb[0] - na[0]) * f, nz = na[1] + (nb[1] - na[1]) * f;
        const y = this.altoVia(r, t.s0 + s + l * f, x, z);
        return { x, z, nx, nz, s: s + l * f, y, i: r.br ? y : this.suelo(x - nx * h, z - nz * h), d: r.br ? y : this.suelo(x + nx * h, z + nz * h) };
      };
      for (let i = 1; i < n; i++) {
        const a = p[i - 1], b = p[i], l = largo(a, b), m = Math.max(1, Math.ceil(l / 5)), filas = [];
        for (let j = 0; j <= m; j++) filas.push(perfil(a, b, normales[i - 1], normales[i], l, j / m));
        let u = 0;
        const usa = q => pon(q.x, q.z, q.nx, q.nz, q.s, q.y);
        if (i === 1) usa(filas[0]);
        while (u < m) {
          let v = Math.min(m, u + 1);
          for (let c = v + 1; c <= Math.min(m, u + 12); c++) {
            let bien = true;
            for (let k = u + 1; k < c && bien; k++) { const f = (k - u) / (c - u); for (const e of ['y', 'i', 'd']) if (Math.abs(filas[u][e] + (filas[c][e] - filas[u][e]) * f - filas[k][e]) > (r.cl < 3 ? .08 : .11)) bien = false; }
            if (!bien) break;
            v = c;
          }
          usa(filas[v]);
          u = v;
        }
        s += l;
      }
      t.L = s;
    }

    // Punto a distancia s y desplazado o metros a la derecha del sentido de la vía.
    enTramo(t, s, o) {
      const S = t.S;
      let a = 0, b = S.length - 1;
      while (b - a > 1) { const m = (a + b) >> 1; if (S[m] <= s) a = m; else b = m; }
      const f = clamp((s - S[a]) / (S[b] - S[a] || 1), 0, 1);
      const nx = t.NX[a] + (t.NX[b] - t.NX[a]) * f, nz = t.NZ[a] + (t.NZ[b] - t.NZ[a]) * f;
      return [t.X[a] + (t.X[b] - t.X[a]) * f + nx * o, t.Z[a] + (t.Z[b] - t.Z[a]) * f + nz * o, t.Y[a] + (t.Y[b] - t.Y[a]) * f, nx, nz];
    }

    vias() {
      this.alturasPuentes();
      const { tramos, nodos } = this.trazaTramos();
      const calles = tramos.filter(t => t.r.cl < 4);
      const dentro = this.indexaCalzadas(calles);
      const lotes = new Map();
      const loteDe = (x, z) => { const k = Math.floor(x / TESELA) + '_' + Math.floor(z / TESELA); if (!lotes.has(k)) lotes.set(k, new Lote()); return lotes.get(k); };
      const sueloN = (x, z) => { const e = 6, a = (this.suelo(x + e, z) - this.suelo(x - e, z)) / (2 * e), b = (this.suelo(x, z + e) - this.suelo(x, z - e)) / (2 * e), l = Math.hypot(a, 1, b); return [-a / l, 1 / l, -b / l]; };
      // altura de un punto al lado de una vía: en puentes el tablero, que se funde con el terreno en los extremos
      const alto = (t, s, x, z, y) => {
        if (!t.r.br) return this.suelo(x, z);
        const g = this.suelo(x, z), d = Math.min(t.r.a.h - t.r.a.g < .3 ? t.s0 + s : 99, t.r.b.h - t.r.b.g < .3 ? t.r.L - t.s0 - s : 99);
        return Math.max(d < 6 ? g + (y - g) * suave(0, 6, d) : y, g - (d < 6 ? 0 : 50));
      };

      // ---- cruces
      const principal = new Map();
      this.semaforos = [];
      for (const [k, lista] of nodos) {
        const brazos = lista.map(({ t, e }) => {
          const c = e ? this.enTramo(t, t.L, 0) : this.enTramo(t, 0, 0), q = this.enTramo(t, e ? Math.max(0, t.L - 9) : Math.min(t.L, 9), 0);
          return { t, e, ang: Math.atan2(q[1] - c[1], q[0] - c[0]), h: t.r.w / 2, x: c[0], z: c[1], y: c[2], cl: t.r.cl };
        }).sort((a, b) => a.ang - b.ang);
        const n = brazos.length, mayores = brazos.filter(b => b.cl < 2).length;
        const nombres = new Set(brazos.filter(b => b.cl < 2 && b.t.r.nm).map(b => b.t.r.nm));
        const cebra = n > 2 && mayores > 2 && !brazos.some(b => b.t.r.br);
        principal.set(k, { cebra, semaforo: cebra && nombres.size > 1 });
        const centro = brazos[0], tierra = !brazos.some(b => b.t.r.br);
        const yN = (x, z) => tierra ? this.suelo(x, z) : Math.max(centro.y, this.suelo(x, z));
        for (let i = 0; i < n; i++) {
          const a = brazos[i], b = brazos[(i + 1) % n];
          let th = b.ang - a.ang;
          if (th <= 1e-4) th += 2 * Math.PI;
          if (n === 1) break;
          const da = [Math.cos(a.ang), Math.sin(a.ang)], db = [Math.cos(b.ang), Math.sin(b.ang)];
          const na = [-da[1], da[0]], nb = [db[1], -db[0]]; // hacia la esquina entre a y b
          let P, ta = 0, tb = 0;
          const sen = Math.sin(th);
          if (Math.abs(sen) > .34) {
            ta = (b.h + a.h * Math.cos(th)) / sen;
            tb = (a.h + b.h * Math.cos(th)) / sen;
            const tope = 3.2 * Math.max(a.h, b.h) + 4;
            ta = clamp(ta, -tope, tope);
            tb = clamp(tb, -tope, tope);
            P = [a.x + da[0] * ta + na[0] * a.h, a.z + da[1] * ta + na[1] * a.h];
          }
          let radio = 0;
          if (th < 2.65) {
            radio = [6, 4, 2.6, 1.6][Math.max(Math.min(a.cl, 3), Math.min(b.cl, 3))];
            if (th < .34) { ta = tb = Math.min(22, (a.h + b.h) / Math.max(.2, th)); P = null; }
          }
          ta = clamp(ta + radio, 0, a.t.L * .47);
          tb = clamp(tb + radio, 0, b.t.L * .47);
          const lado = (q, dir) => (q.e ? -1 : 1) * dir, ea = lado(a, 1), eb = lado(b, -1);
          const pon = (q, e, t) => { (q.e ? q.t.fin : q.t.ini)[e > 0 ? 1 : 0] = t; };
          pon(a, ea, ta);
          pon(b, eb, tb);
          a.esq = { ta, tb, ea, eb, P, b };
        }
        // asfalto del cruce: abanico desde el nodo hasta el borde curvo de cada esquina
        const lt = loteDe(centro.x, centro.z), marca = Math.min(...brazos.map(b => b.cl));
        for (const a of brazos) {
          if (!a.esq) continue;
          const { ta, tb, ea, eb, P, b } = a.esq;
          const I = this.enTramo(a.t, a.e ? a.t.L - ta : ta, ea * a.h), J = this.enTramo(b.t, b.e ? b.t.L - tb : tb, eb * b.h);
          const C = P || [(I[0] + J[0]) / 2, (I[1] + J[1]) / 2], N = largo(I, J) < 1.2 ? 1 : a.cl < 2 || b.cl < 2 ? 5 : 3, curva = [];
          for (let j = 0; j <= N; j++) { const f = j / N, g = 1 - f; curva.push([I[0] * g * g + C[0] * 2 * f * g + J[0] * f * f, I[1] * g * g + C[1] * 2 * f * g + J[1] * f * f]); }
          a.esq.curva = curva;
          const punto = (x, z) => { const m = sueloN(x, z); return lt.v(x, yN(x, z) + ALZA - .004, z, ...m, 0, 0, 7, T.cruce, 0, 0, marca, .5); };
          const c0 = punto(centro.x, centro.z), ancha = largo(I, [centro.x, centro.z]) > 9, medio = ancha ? curva.map(q => punto((q[0] + centro.x) / 2, (q[1] + centro.z) / 2)) : [], fuera = curva.map(q => punto(q[0], q[1]));
          if (!ancha) for (let j = 1; j <= N; j++) lt.I.push(c0, fuera[j], fuera[j - 1]);
          else for (let j = 1; j <= N; j++) lt.I.push(c0, medio[j], medio[j - 1], medio[j - 1], medio[j], fuera[j - 1], medio[j], fuera[j], fuera[j - 1]);
        }
        principal.get(k).brazos = brazos;
        principal.get(k).yN = yN;
      }

      // cuánto sobresale el terreno entre los dos bordes: donde asoma, la calzada lleva más columnas y lo sigue
      const comba = t => {
        if (t.r.br || t.r.cl > 2) return 0;
        const h = t.r.w / 2;
        let m = 0;
        t.X.forEach((x, i) => {
          const g = e => this.suelo(x + t.NX[i] * h * e, t.Z[i] + t.NZ[i] * h * e), a = g(-1), b = g(1);
          for (const e of [-.5, 0, .5]) m = Math.max(m, g(e) - (a + (b - a) * (e + 1) / 2));
        });
        return m;
      };

      // ---- calzadas
      for (const t of tramos) {
        const r = t.r, lt = loteDe(t.X[0], t.Z[0]), h = r.w / 2, carriles = clamp(Math.round(r.w / 3.3), 1, 7);
        const c = this.enTramo(t, t.L / 2, 0);
        t.urb = r.cl < 3 && this.urbano(c[0], c[1]);
        const m0 = principal.get(t.k0), m1 = principal.get(t.k1);
        const corto = t.L - Math.max(...t.ini) - Math.max(...t.fin) < 16;
        const z0 = m0?.cebra && r.cl < 2 && !corto, z1 = m1?.cebra && r.cl < 2 && !corto;
        const limpio = (m, d) => m && m.brazos.length > 2 && m.brazos.some(b => b.t.r.cl < 3 && b.t.r !== r && b.t.r.nm !== r.nm) ? d : -8;
        t.d0 = r.cl < 4 ? limpio(m0, Math.max(...t.ini)) : 0;
        t.d1 = r.cl < 4 ? limpio(m1, Math.max(...t.fin)) : 0;
        if (z0) t.d0 = Math.max(...t.ini);
        if (z1) t.d1 = Math.max(...t.fin);
        t.z0 = z0; t.z1 = z1;
        // sin línea de borde donde el costado se funde con otra calzada
        const roza = e => r.cl > 0 ? 0 : +([.25, .5, .75].filter(f => { const q = this.enTramo(t, t.L * f, e * (h + .1)); return dentro(q[0], q[1], t, !!r.br); }).length > 0);
        const marca = Math.min(r.cl, 3) + 4 * r.uni + 8 * !!z0 + 16 * !!z1 + 32 * carriles + 256 * !!t.urb + 512 * roza(-1) + 1024 * roza(1) + 2048 * !!r.br;
        t.orden = r.cl < 4 ? (3 - r.cl) * .012 + t.sem * .012 : 0; // donde dos calzadas se solapan manda la principal
        const tipo = r.cl < 4 ? T.calzada : r.w >= 4.5 ? T.adoquin : r.w === 3 || r.w < 1.7 ? T.tierra : T.sendero;
        const alza = r.cl < 4 ? ALZA + t.orden : ALZA - .09, col = comba(t) > .12 ? [-1, -.5, 0, .5, 1] : r.w > 8 ? [-1, 0, 1] : [-1, 1];
        t.col = null;
        t.X.forEach((x, i) => {
          const f = [];
          for (const e of col) {
            const px = x + t.NX[i] * h * e, pz = t.Z[i] + t.NZ[i] * h * e;
            f.push(lt.v(px, alto(t, t.S[i], px, pz, t.Y[i]) + alza, pz, ...(r.br ? [0, 1, 0] : sueloN(px, pz)), h * e, t.S[i] + t.s0, r.w, tipo, t.S[i] - t.d0, t.L - t.S[i] - t.d1, marca, t.sem));
          }
          if (i) for (let j = 1; j < f.length; j++) lt.I.push(t.col[j - 1], f[j - 1], t.col[j], t.col[j], f[j - 1], f[j]);
          t.col = f;
        });
        if (r.br) this.bordesPuente(t, lt, dentro, alto);
      }

      // ---- andenes y separadores
      const libre = (t, e, s, w) => { // ancho que no invade otra calzada
        const h = t.r.w / 2, choca = o => { const q = this.enTramo(t, s, e * (h + o)); return dentro(q[0], q[1], t, false); };
        if (choca(.12)) return 0;
        if (!choca(w)) return w;
        let a = .12, b = w;
        for (let i = 0; i < 5; i++) { const m = (a + b) / 2; if (choca(m)) b = m; else a = m; }
        return a;
      };
      const opuesta = (t, s) => { // calzada contraria al otro lado del separador
        const h = t.r.w / 2, q = this.enTramo(t, s, -h - .2);
        for (let o = .5; o < 17; o += 1) {
          const p = this.enTramo(t, s, -h - o), c = dentro(p[0], p[1], t, false);
          if (!c) continue;
          const v = c.s, dx = v.bx - v.ax, dz = v.bz - v.az, l = Math.hypot(dx, dz) || 1, cos = (dx * -(-q[4]) + dz * -(q[3])) / l;
          if (!v.t.r.uni || v.t.r.cl > 1 || Math.abs(cos) < .8) return 0;
          return Math.max(0, Math.hypot(p[0] - q[0], p[1] - q[1]) + .2 - (v.h - c.d));
        }
        return 0;
      };
      const franja = (lt, filas, tipo, t) => { // filas: [x interior, z interior, x exterior, z exterior, y interior, y exterior, nx, nz, ancho, v]
        let ant = null;
        for (const f of filas) {
          const [x, z, X, Z, y, Y, nx, nz, w, v] = f, m = sueloN((x + X) / 2, (z + Z) / 2), d = [w, tipo, 0, 0, 0, t.sem];
          const q = [lt.v(x, y + ALZA - .05, z, -nx, 0, -nz, -.15, v, ...d), lt.v(x, y + ANDEN, z, ...m, 0, v, ...d), lt.v(X, Y + ANDEN, Z, ...m, w, v, ...d), lt.v(X, Y - .5, Z, nx, 0, nz, w, v, ...d)];
          if (ant) for (let j = 1; j < 4; j++) f.e > 0 ? lt.J.push(ant[j - 1], q[j - 1], ant[j], ant[j], q[j - 1], q[j]) : lt.J.push(ant[j - 1], ant[j], q[j - 1], ant[j], q[j], q[j - 1]);
          ant = q;
        }
      };
      // cierra el extremo de un andén para que no se vea hueco; sentido: -1 al inicio, 1 al final
      const tapa = (lt, f, sentido, tipo, t) => {
        const [x, z, X, Z, y, Y, nx, nz] = f, gx = nz * f.e * sentido, gz = -nx * f.e * sentido, d = [.1, 0, 1, tipo, 0, 0, 0, t.sem];
        const q = [[x, y + ALZA - .05, z], [x, y + ANDEN, z], [X, Y + ANDEN, Z], [X, Y - .5, Z]].map(p => lt.v(...p, gx, 0, gz, ...d));
        lt.J.push(q[0], q[1], q[2], q[0], q[2], q[3]);
      };
      for (const t of calles) {
        const r = t.r;
        t.ancho = [0, 0];
        t.puntas = {}; // andenes que llegan al extremo del tramo: se tapan si no los sigue una esquina
        if (r.br || r.cl > 2 || !t.urb) continue;
        const lt = loteDe(t.X[0], t.Z[0]), h = r.w / 2;
        for (const e of [-1, 1]) {
          const lado = e > 0 ? 1 : 0, a = t.ini[lado], b = t.L - t.fin[lado];
          if (b - a < .4) continue;
          let w = ANCHO_ANDEN[r.cl], tipo = T.anden;
          if (e < 0 && r.uni && r.cl < 2) {
            const g = [.3, .5, .7].map(f => opuesta(t, a + (b - a) * f)).filter(v => v > .3);
            if (g.length > 1) { w = Math.min(...g) / 2 + .04; tipo = w > 1 ? T.separador : T.anden; }
          }
          t.ancho[lado] = tipo === T.anden ? w : 0;
          const s = [a];
          t.S.forEach((v, i) => { if (v > a + .3 && v < b - .3) { while (v - s[s.length - 1] > 26) s.push(s[s.length - 1] + 18); s.push(v); } });
          while (b - s[s.length - 1] > 26) s.push(s[s.length - 1] + 18);
          s.push(b);
          const fila = (v, an) => {
            const q = this.enTramo(t, v, e * h), Q = this.enTramo(t, v, e * (h + an)), f = [q[0], q[1], Q[0], Q[1], this.suelo(q[0], q[1]), this.suelo(Q[0], Q[1]), q[3] * e, q[4] * e, an, v];
            f.e = e;
            return f;
          };
          let filas = [], ant = null;
          const cierra = () => {
            if (filas.length > 1) {
              franja(lt, filas, tipo, t);
              const f0 = filas[0], f1 = filas[filas.length - 1];
              if (f0[9] === a) t.puntas[lado * 2] = [lt, f0, -1, tipo];
              if (f1[9] === b) t.puntas[lado * 2 + 1] = [lt, f1, 1, tipo];
            }
            filas = [];
          };
          for (const v of s) {
            const an = libre(t, e, v, w);
            if (ant && (an > 0) !== (ant[1] > 0)) { // busca dónde empieza o termina
              let x = ant[0], y = v;
              for (let i = 0; i < 6; i++) { const m = (x + y) / 2; if ((libre(t, e, m, w) > 0) === (ant[1] > 0)) x = m; else y = m; }
              const m = an > 0 ? y : x;
              filas.push(fila(m, libre(t, e, m, w) || .12));
              if (!(an > 0)) cierra();
            }
            if (an > 0) filas.push(fila(v, an));
            ant = [v, an];
          }
          cierra();
          if (lado) t.anA = libre(t, 1, a, w), t.anB = libre(t, 1, b, w); else t.izA = libre(t, -1, a, w), t.izB = libre(t, -1, b, w);
        }
      }
      // esquinas de andén
      for (const [, nodo] of principal) for (const a of nodo.brazos) {
        const q = a.esq;
        if (!q) continue;
        const { b, ea, eb, curva, ta, tb } = q;
        if (a.cl > 2 || b.cl > 2 || !a.t.ancho[ea > 0 ? 1 : 0] || !b.t.ancho[eb > 0 ? 1 : 0]) continue;
        const wa = a.t.ancho[ea > 0 ? 1 : 0], wb = b.t.ancho[eb > 0 ? 1 : 0];
        const I = this.enTramo(a.t, a.e ? a.t.L - ta : ta, ea * (a.h + wa)), J = this.enTramo(b.t, b.e ? b.t.L - tb : tb, eb * (b.h + wb));
        const n = curva.length - 1, sigue = (q, e) => { delete q.t.puntas[(e > 0 ? 2 : 0) + q.e]; };
        if (largo(I, J) < .1 && largo(curva[0], curva[n]) < .1) { sigue(a, ea); sigue(b, eb); }
        if (largo(I, J) < .1 && largo(curva[0], curva[n]) < .1) continue;
        // punto de control exterior: cruce de los bordes exteriores
        const da = [Math.cos(a.ang), Math.sin(a.ang)], db = [Math.cos(b.ang), Math.sin(b.ang)], det = da[0] * db[1] - da[1] * db[0];
        let C = [(I[0] + J[0]) / 2, (I[1] + J[1]) / 2];
        if (Math.abs(det) > .3) { const s = ((J[0] - I[0]) * db[1] - (J[1] - I[1]) * db[0]) / det; if (Math.abs(s) < 14) C = [I[0] + da[0] * s, I[1] + da[1] * s]; }
        const lt = loteDe(curva[0][0], curva[0][1]), filas = [];
        let v = 0;
        for (let j = 0; j <= n; j++) {
          const f = j / n, g = 1 - f, X = I[0] * g * g + C[0] * 2 * f * g + J[0] * f * f, Z = I[1] * g * g + C[1] * 2 * f * g + J[1] * f * f, [x, z] = curva[j], l = Math.hypot(X - x, Z - z) || 1;
          if (j) v += largo(curva[j - 1], curva[j]);
          if (dentro(x + (X - x) * .5, z + (Z - z) * .5, null, false)) { if (filas.length > 1) franja(lt, filas, T.anden, a.t); filas.length = 0; continue; }
          const fl = [x, z, X, Z, nodo.yN(x, z), nodo.yN(X, Z), (X - x) / l, (Z - z) / l, l, v];
          fl.e = -1;
          filas.push(fl);
          if (j === 0) sigue(a, ea);
          if (j === n && n) sigue(b, eb);
        }
        if (filas.length > 1) franja(lt, filas, T.anden, a.t);
      }
      for (const t of calles) for (const p of Object.values(t.puntas)) tapa(...p, t);

      this.aeropuerto(loteDe, sueloN);
      this.plaza(loteDe, sueloN, dentro);
      this.materialVia = this.creaMaterialVia();
      for (const l of lotes.values()) if (l.n) this.capa('vias', this.mallaVia(l));
      if (this.pilas) {
        const g = une([[new THREE.CylinderGeometry(.75, .85, 1, 10).translate(0, -.5, 0), [.33, .32, .30]]]), m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 });
        const im = new THREE.InstancedMesh(g, m, this.pilas.length), o = new THREE.Object3D();
        this.pilas.forEach(([x, y, z], i) => { o.position.set(x, y, z); o.scale.set(1, y - this.suelo(x, z) + 1.5, 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
        im.castShadow = im.receiveShadow = true;
        im.frustumCulled = false;
        this.capa('vias', im);
      }
      this.indexaTableros(tramos);
      this.alumbra(calles, principal, dentro);
    }

    mallaVia(l) {
      const g = new THREE.BufferGeometry(), nAsfalto = l.I.length;
      g.setAttribute('position', new THREE.Float32BufferAttribute(l.P, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(l.N), 4, true));
      g.setAttribute('aA', new THREE.Float32BufferAttribute(l.A, 4));
      g.setAttribute('aB', new THREE.Float32BufferAttribute(l.B, 4));
      const I = new Uint32Array(l.I.length + l.J.length);
      I.set(l.I);
      I.set(l.J, l.I.length);
      g.setIndex(new THREE.BufferAttribute(I, 1));
      const o = new THREE.Mesh(g, this.materialVia);
      o.receiveShadow = true;
      g.computeBoundingSphere();
      const e = g.boundingSphere;
      // lejos solo se pinta el asfalto: el andén mide menos de un píxel
      o.onBeforeRender = (r, s, cam) => g.setDrawRange(0, cam.position.distanceTo(e.center) - e.radius > 900 ? nAsfalto : Infinity);
      return o;
    }

    creaMaterialVia() {
      const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
      m.onBeforeCompile = s => {
        for (const k of ['uMojado', 'uNoche', 'uRuido', 'uMapa', 'uCaja']) s.uniforms[k] = this.U[k];
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aA,aB; varying vec4 vA,vB; varying vec3 vW; varying float vD;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvA=aA; vB=aB; vW=position; vD=length(mvPosition.xyz);');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL_VIA)
          .replace('#include <map_fragment>', `
            float tp=floor(vA.w+.5);
            if(tp>5.5&&tp<6.5&&abs(vA.x)>vA.z*.5-texture2D(uRuido,vW.xz/3.).r*.7) discard;
            if(tp>9.5&&vA.x>.12&&vA.x<.92&&(vD>45.||fract(vA.y/.16)>.28)) discard;
            diffuseColor.rgb=superficie();`)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRug;')
          .replace('#include <normal_fragment_begin>', `
            vec3 normal=normalize(vNormal); vec3 plana=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
            if(gPlano) normal=dot(plana,vViewPosition)<0.?-plana:plana;
            vec3 geometryNormal=normal;`)
          .replace('#include <normal_fragment_maps>', 'if(!gPlano) normal=normalize(normal-(viewMatrix*vec4(gBache.x,0.,gBache.y,0.)).xyz);')
          .replace('#include <emissivemap_fragment>', `
            float luzVia=texture2D(uMapa,vW.xz/uCaja*.5+.5).r;
            if(bit(floor(vB.z+.5),2048.)>.5) luzVia=max(luzVia,.30+.14*cos(vA.y*.19635));   // tablero: una luminaria cada 32 m
            totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.55)*luzVia*uNoche*3.6;`);
      };
      return m;
    }

    // Losa, viga y baranda a cada lado del tablero, más las pilas.
    bordesPuente(t, lt, dentro, alto) {
      const r = t.r, h = r.w / 2, peatonal = r.cl > 3, d = [0, 0, 2048, t.sem];
      const fondo = peatonal ? .45 : 1.5, tipo = peatonal ? T.sendero : T.concreto;
      let ant = null;
      t.X.forEach((x, i) => {
        const z = t.Z[i], nx = t.NX[i], nz = t.NZ[i], s = t.S[i] + t.s0, fila = [];
        for (const e of [-1, 1]) {
          const q = [x + nx * h * e, z + nz * h * e], y = alto(t, t.S[i], q[0], q[1], t.Y[i]) + (peatonal ? ALZA - .09 : ALZA);
          let ala = peatonal ? .12 : .55, muro = peatonal ? 0 : .85;
          const otra = !peatonal && dentro(q[0] + nx * .5 * e, q[1] + nz * .5 * e, t, true);
          const lado = e > 0 ? 1 : 0;
          if (otra || t.S[i] < t.ini[lado] - 2 || t.L - t.S[i] < t.fin[lado] - 2) muro = 0;
          // en el viaducto la losa llega hasta el eje entre las dos calzadas
          if (r.viaducto && !peatonal) { const l = this.ladoEje(q[0], q[1]), fuera = this.ladoEje(q[0] + nx * e, q[1] + nz * e); if (Math.abs(fuera) < Math.abs(l)) { ala = clamp(Math.abs(l) + .05, .1, 9); muro = Math.min(muro, .25); } }
          const v = (o, dy, u) => lt.v(x + nx * (h + o) * e, y + dy, z + nz * (h + o) * e, nx * e, .3, nz * e, u, s, 1, tipo, ...d);
          const a = Math.min(ala, .28);
          fila.push([v(0, 0, 0), v(a * .35, muro, .5), v(a, muro, .5), v(ala, muro ? .1 : muro, 1), v(ala, -.35, 1), v(-h * .35, -fondo, 1), v(-h, -fondo, 1)]);
          if (peatonal) fila[fila.length - 1].bar = [lt.v(q[0], y, q[1], 0, 1, 0, 0, s, 1, T.baranda, ...d), lt.v(q[0], y + 1.05, q[1], 0, 1, 0, 1.05, s, 1, T.baranda, ...d)];
        }
        if (ant) fila.forEach((f, e) => {
          const g = ant[e];
          for (let j = 1; j < f.length; j++) lt.I.push(g[j - 1], f[j - 1], g[j], g[j], f[j - 1], f[j]);
          if (f.bar) lt.J.push(g.bar[0], f.bar[0], g.bar[1], g.bar[1], f.bar[0], f.bar[1]);
        });
        ant = fila;
      });
      if (peatonal && r.w < 4) { t.pila = 0; }
      const paso = 26;
      for (let s = paso * .6; s < t.L - 8; s += paso) {
        const [x, z, y, nx, nz] = this.enTramo(t, s, 0), g = this.suelo(x, z);
        if (y - g < 4.5 || this.enVano(x, z)) continue;
        const ps = peatonal ? [0] : r.w > 5 ? [-h * .55, h * .55] : [0];
        if (ps.some(o => dentro(x + nx * o, z + nz * o, null, false, 1.2))) continue;
        for (const o of ps) (this.pilas = this.pilas || []).push([x + nx * o, y - fondo + ALZA + .3, z + nz * o]);
      }
    }

    // Vano atirantado del viaducto: lo sostienen los pilones de hitos.js, sin pilas intermedias.
    enVano(x, z) {
      const [ax, az, bx, bz] = EJE, L = Math.hypot(bx - ax, bz - az), s = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L;
      return s > 20 && s < L - 20 && Math.abs(this.ladoEje(x, z)) < 26;
    }

    indexaTableros(tramos) {
      const C = 30, celdas = new Map();
      for (const t of tramos) if (t.r.br) for (let i = 1; i < t.X.length; i++) {
        const m = t.r.w / 2 + 1.5, s = [t, i];
        for (let a = Math.floor((Math.min(t.X[i - 1], t.X[i]) - m) / C); a <= Math.floor((Math.max(t.X[i - 1], t.X[i]) + m) / C); a++) for (let b = Math.floor((Math.min(t.Z[i - 1], t.Z[i]) - m) / C); b <= Math.floor((Math.max(t.Z[i - 1], t.Z[i]) + m) / C); b++) {
          const k = a * 4096 + b;
          if (!celdas.has(k)) celdas.set(k, []);
          celdas.get(k).push(s);
        }
      }
      this._tableros = { C, celdas };
    }
    // Altura de la calzada del puente en (x,z), o null si no hay puente.
    tableroEn(x, z) {
      if (!this._tableros) return null;
      const { C, celdas } = this._tableros;
      let m = null;
      const [ax, az, bx, bz] = EJE, L = Math.hypot(bx - ax, bz - az), s = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L;
      if (s > -6 && s < L && Math.abs(this.ladoEje(x, z)) < 11) return this.nivelEje(x, z) + ALZA;
      for (const [t, i] of celdas.get(Math.floor(x / C) * 4096 + Math.floor(z / C)) || []) {
        const ax = t.X[i - 1], az = t.Z[i - 1], dx = t.X[i] - ax, dz = t.Z[i] - az, f = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
        if (Math.hypot(x - ax - dx * f, z - az - dz * f) < t.r.w / 2 + 1.2) m = Math.max(m ?? -1e9, t.Y[i - 1] + (t.Y[i] - t.Y[i - 1]) * f + (t.r.cl < 4 ? ALZA : ALZA - .09));
      }
      return m;
    }

    aeropuerto(loteDe, sueloN) {
      const cinta = (pts, w, tipo, alza, cols, paso) => {
        const p = [];
        for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], m = Math.ceil(largo(a, b) / paso) || 1; for (let j = i > 1 ? 1 : 0; j <= m; j++) p.push([a[0] + (b[0] - a[0]) * j / m, a[1] + (b[1] - a[1]) * j / m]); }
        let L = 0;
        for (let i = 1; i < p.length; i++) L += largo(p[i - 1], p[i]);
        const lt = loteDe(...p[0]);
        let s = 0, ant = null;
        p.forEach((c, i) => {
          const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = largo(a, b) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
          if (i) s += largo(a, c);
          const f = [];
          for (let j = 0; j < cols; j++) { const u = (j / (cols - 1) - .5) * w, x = c[0] + nx * u, z = c[1] + nz * u; f.push(lt.v(x, this.suelo(x, z) + alza, z, ...sueloN(x, z), u, s, w, tipo, s, L - s, 32, .3)); }
          if (ant) for (let j = 1; j < cols; j++) lt.I.push(ant[j - 1], f[j - 1], ant[j], ant[j], f[j - 1], f[j]);
          ant = f;
        });
      };
      for (const c of RODAJE) { const p = []; for (let i = 0; i < c.length; i += 2) p.push([c[i], c[i + 1]]); cinta(p, 18, T.rodaje, .16, 4, 8); }
      cinta([[PISTA[0], PISTA[1]], [PISTA[2], PISTA[3]]], 45, T.pista, .24, 7, 10);
    }

    // Piso adoquinado de la Plaza de Bolívar: llena la manzana delimitada por sus cuatro calles.
    plaza(loteDe, sueloN, dentro) {
      const [cx, cz] = [1719, 81], e = 2, n = 45, ok = new Set(), cola = [[0, 0]];
      while (cola.length) {
        const [i, j] = cola.pop(), k = i * 200 + j;
        if (ok.has(k) || Math.abs(i) > n || Math.abs(j) > n || dentro(cx + i * e, cz + j * e, null, undefined, .9)) continue;
        ok.add(k);
        cola.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
      }
      if (ok.size > 3500) return; // la manzana no cierra: mejor no pintar nada
      const lt = loteDe(cx, cz), v = new Map(), g = .245, vert = (i, j) => {
        const k = i * 200 + j;
        if (!v.has(k)) { const x = cx + (i - .5) * e, z = cz + (j - .5) * e, c = Math.cos(g), s = Math.sin(g); v.set(k, lt.v(x, this.suelo(x, z) + .33, z, ...sueloN(x, z), (x - cx) * c + (z - cz) * s, (z - cz) * c - (x - cx) * s, 80, T.adoquin, 0, 0, 0, .4)); }
        return v.get(k);
      };
      for (const k of ok) { const i = Math.round(k / 200), j = k - i * 200, a = vert(i, j), b = vert(i + 1, j), c = vert(i, j + 1), d = vert(i + 1, j + 1); lt.I.push(a, c, b, b, c, d); }
    }

    // Luminarias de la Plaza de Bolívar, simuladas como el resto: por el borde interior y alrededor del monumento.
    alumbraPlaza(faroles) {
      const esquinas = PLAZA, estatua = [1719.6, 81.1];
      const cx = esquinas.reduce((s, p) => s + p[0], 0) / 4, cz = esquinas.reduce((s, p) => s + p[1], 0) / 4;
      const pon = (x, z, haciaX, haciaZ, e) => faroles.push([x, this.suelo(x, z) + .44, z, Math.atan2(z - haciaZ, haciaX - x), e]);
      const borde = esquinas.map(([x, z]) => { const l = Math.hypot(cx - x, cz - z); return [x + (cx - x) / l * 9, z + (cz - z) / l * 9]; });
      borde.forEach((a, i) => {
        const b = borde[(i + 1) % 4], n = Math.round(largo(a, b) / 24);
        for (let j = 0; j < n; j++) pon(a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n, cx, cz, .8);
      });
      for (let i = 0; i < 4; i++) {
        const g = .1 + Math.PI / 4 + i * Math.PI / 2;
        pon(estatua[0] + Math.cos(g) * 16, estatua[1] + Math.sin(g) * 16, ...estatua, .8);
      }
      // El piso lo dibuja hitos.js, que no lee el mapa de luz: aquí se suma encima solo la luz que refleja.
      const [A, B, C, D] = PLAZA, n = 34, P = [], I = [];
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
        const u = i / n, v = j / n, [x, z] = [0, 1].map(k => (A[k] * (1 - u) + B[k] * u) * (1 - v) + (D[k] * (1 - u) + C[k] * u) * v);
        P.push(x, this.suelo(x, z) + .46, z);
        if (i < n && j < n) { const k = j * (n + 1) + i; I.push(k, k + 1, k + n + 2, k, k + n + 2, k + n + 1); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setIndex(I);
      this.capa('alumbrado', new THREE.Mesh(g, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
        polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12,
        uniforms: { uNoche: this.U.uNoche, uMapa: this.U.uMapa, uCaja: this.U.uCaja },
        vertexShader: 'varying vec2 vP; void main(){ vP=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `uniform float uNoche; uniform sampler2D uMapa; uniform vec2 uCaja; varying vec2 vP;
          void main(){ gl_FragColor=vec4(vec3(.205,.135,.118)*vec3(1.,.80,.55)*texture2D(uMapa,vP/uCaja*.5+.5).r*uNoche*2.4,1.); }`,
      })));
    }

    // ---- luminarias, semáforos y mapa de luz
    alumbra(calles, principal, dentro) {
      const faroles = [];
      for (const t of calles) {
        const r = t.r;
        if (r.cl > 2 || !t.urb) continue;
        const paso = [32, 32, 36][r.cl], h = r.w / 2;
        let e = r.uni ? 1 : t.sem > .5 ? 1 : -1;
        for (let s = Math.max(5, t.ini[1] + 2); s < t.L - Math.max(3, t.fin[1]); s += paso) {
          if (r.cl === 0 && !r.uni) e = -e;
          const q = this.enTramo(t, s, e * (h + .45)), y = r.br ? q[2] + ALZA : this.suelo(q[0], q[1]) + ANDEN;
          if (dentro(q[0], q[1], t, undefined, .2) || (!r.br && this.edificioEn && this.cel && this.edificioEn(q[0], q[1]) >= 0)) continue;
          // el brazo (eje +x del modelo) apunta hacia la calzada
          faroles.push([q[0], y, q[1], Math.atan2(q[4] * e, -q[3] * e), r.cl < 2 ? 1.12 : .92]);
        }
      }
      this.alumbraPlaza(faroles);
      this.faroles = faroles;
      const cabeza = f => { const a = 1.9 * f[4]; return [f[0] + Math.cos(f[3]) * a, f[1] + 8.02 * f[4], f[2] - Math.sin(f[3]) * a]; };

      // mapa de luz visto desde arriba (R) y lecho de los ríos (G)
      const { hx, hz } = this.m, W = Math.min(3072, ren.capabilities.maxTextureSize), k = W / (2 * hx), A = Math.round(2 * hz * k);
      const lz = document.createElement('canvas');
      lz.width = W; lz.height = A;
      const c = lz.getContext('2d', { willReadFrequently: true }), sello = document.createElement('canvas');
      sello.width = sello.height = 64;
      const cs = sello.getContext('2d'), im = cs.createImageData(64, 64);
      for (let i = 0; i < 4096; i++) { const d = Math.hypot(i % 64 - 31.5, (i >> 6) - 31.5) / 31.5 * 26, v = Math.pow(1 + d * d / 64, -1.5) * suave(26, 14, d); im.data.set([255 * v * .62, 0, 0, 255], i * 4); }
      cs.putImageData(im, 0, 0);
      c.fillStyle = '#000';
      c.fillRect(0, 0, W, A);
      c.globalCompositeOperation = 'lighter';
      for (const f of faroles) {
        const q = cabeza(f);
        if (f[1] - this.suelo(f[0], f[2]) > 3) continue; // los del puente alumbran el tablero, no el valle
        const R = 26 * f[4];
        c.drawImage(sello, (q[0] + hx - R) * k, (q[2] + hz - R) * k, 2 * R * k, 2 * R * k);
      }
      c.lineJoin = c.lineCap = 'round';
      for (const [w, a] of [[30, 70], [24, 90], [17, 95]]) {
        c.strokeStyle = `rgb(0,${a},0)`;
        c.lineWidth = w * k;
        for (const r of this.rios) if (r.w > 8) { c.beginPath(); r.p.forEach((p, i) => c[i ? 'lineTo' : 'moveTo']((p[0] + hx) * k, (p[1] + hz) * k)); c.stroke(); }
      }
      const px = c.getImageData(0, 0, W, A).data, rg = new Uint8Array(W * A * 2);
      for (let i = 0; i < W * A; i++) { rg[i * 2] = px[i * 4]; rg[i * 2 + 1] = px[i * 4 + 1]; }
      const mapa = new THREE.DataTexture(rg, W, A, THREE.RGFormat);
      mapa.magFilter = THREE.LinearFilter;
      mapa.minFilter = THREE.LinearMipmapLinearFilter;
      mapa.generateMipmaps = true;
      mapa.unpackAlignment = 1;
      mapa.needsUpdate = true;
      this.U.uMapa.value = mapa;

      // poste, brazo y luminaria
      const cil = (a, b, h, n) => new THREE.CylinderGeometry(a, b, h, n), acero = [.20, .21, .21];
      const poste = une([
        [cil(.055, .095, 8, 7).translate(0, 4, 0), acero],
        [cil(.16, .18, .35, 7).translate(0, .17, 0), [.28, .27, .26]],
        [cil(.032, .045, 1.75, 5).rotateZ(-1.42).translate(.86, 8.08, 0), acero],
        [new THREE.BoxGeometry(.72, .10, .27).translate(1.95, 8.16, 0), [.24, .25, .25]],
        [new THREE.BoxGeometry(.56, .03, .21).translate(1.95, 8.09, 0), [.6, .6, .56], 1],
      ]);
      const matPoste = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .25 });
      matPoste.onBeforeCompile = s => {
        s.uniforms.uNoche = this.U.uNoche;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float luz; varying float vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=luz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vL; uniform float uNoche;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vec3(1.,.80,.55)*9.*uNoche*step(.5,vL);');
      };
      this.postes = this.capa('alumbrado', new Cercanos(poste, matPoste, faroles, 520, 1100));
      this.postes.castShadow = true;

      // destello lejano: tamaño físico con mínimo en píxeles, y energía que baja con el área
      const P = [];
      for (const f of faroles) P.push(...cabeza(f));
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      const m = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
        uniforms: { uOp: { value: 0 }, uAlto: { value: 860 } },
        vertexShader: `uniform float uAlto; varying float vE;
          void main(){ vec4 q=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*q; float d=max(-q.z,1.);
            float px=.95*projectionMatrix[1][1]*uAlto*.5/d; gl_PointSize=clamp(px,2.2,26.);
            vE=clamp(px/2.2,.16,1.)*mix(1.,.35,smoothstep(8.,26.,px)); }`,
        fragmentShader: `uniform float uOp; varying float vE;
          void main(){ float r=length(gl_PointCoord-.5)*2.; float a=pow(max(0.,1.-r),2.2); gl_FragColor=vec4(vec3(1.,.74,.46)*a*vE*uOp*4.5,1.); }`,
      });
      this.luces = new THREE.Points(g, m);
      this.luces.frustumCulled = false;
      const tam = new THREE.Vector2();
      this.luces.onBeforeRender = r => { r.getDrawingBufferSize(tam); m.uniforms.uAlto.value = tam.y; m.uniforms.uOp.value = m.opacity; };
      this.capa('alumbrado', this.luces);

      // semáforos en cruces de dos avenidas distintas (ubicación estimada)
      const sem = [];
      for (const [, n] of principal) if (n.semaforo) for (const b of n.brazos) {
        const t = b.t, entra = b.e ? true : !t.r.uni;
        if (!entra || !(b.e ? t.z1 : t.z0)) continue;
        const d = (b.e ? t.d1 : t.d0) + 4.9, s = b.e ? t.L - d : d, lado = b.e ? 1 : -1, q = this.enTramo(t, s, lado * (b.h + .4));
        if (dentro(q[0], q[1], t, undefined, .2)) continue;
        // el brazo cruza hacia la calzada y las luces miran a quien llega
        sem.push([q[0], this.suelo(q[0], q[1]) + ANDEN, q[1], Math.atan2(q[4] * lado, -q[3] * lado), 1]);
      }
      const negro = [.025, .027, .026], lente = (y, x, id) => [new THREE.CircleGeometry(.105, 10).rotateY(Math.PI).translate(x, y, -.135), [.05, .05, .05], id];
      const caja = (x, y) => [new THREE.BoxGeometry(.34, 1.05, .24).translate(x, y, 0), negro];
      const semaforo = une([
        [cil(.07, .1, 6, 7).translate(0, 3, 0), [.32, .26, .05]], [cil(.045, .065, 3.8, 6).rotateZ(-Math.PI / 2).translate(1.9, 5.85, 0), [.32, .26, .05]],
        caja(3.5, 5.75), lente(6.08, 3.5, 1), lente(5.75, 3.5, 2), lente(5.42, 3.5, 3), caja(0, 3.1), lente(3.43, 0, 1), lente(3.1, 0, 2), lente(2.77, 0, 3),
      ]);
      const matSem = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, side: THREE.DoubleSide }), reloj = { value: 0 };
      matSem.onBeforeCompile = s => {
        s.uniforms.uReloj = reloj;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float luz; varying float vL; varying float vF;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=luz; vF=abs(instanceMatrix[0].x)>.7?0.:.5;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vL; varying float vF; uniform float uReloj;')
          .replace('#include <emissivemap_fragment>', `float f=fract(uReloj/44.+vF), e=f<.43?3.:f<.49?2.:1.;
            if(vL>.5&&abs(vL-e)<.5) totalEmissiveRadiance+=(e<1.5?vec3(1.,.05,.03):e<2.5?vec3(1.,.5,.04):vec3(.05,1.,.45))*4.;`);
      };
      const ms = new Cercanos(semaforo, matSem, sem, 420, 160), act = ms.onBeforeRender;
      ms.onBeforeRender = (...a) => { reloj.value = performance.now() / 1000; act(...a); };
      ms.castShadow = true;
      this.semaforos = sem;
      this.capa('vias', ms);
    }

    // ---- ríos y quebradas
    agua() {
      const P = [], N = [], A = [], I = [], piedras = [];
      let n = 0, sem = 0;
      for (const r of this.rios) {
        const p = r.p, rio = r.w > 8, medio = rio ? 11 : 1.5, cols = rio ? 9 : 3;
        let s = 0;
        p.forEach((c, i) => {
          const a = p[Math.max(0, i - 2)], b = p[Math.min(p.length - 1, i + 2)], l = largo(a, b) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
          if (i) s += largo(p[i - 1], c);
          const cae = i ? clamp((r.y[i - 1] - r.y[i]) / (largo(p[i - 1], c) || 1), 0, .2) : 0;
          for (let j = 0; j < cols; j++) {
            const u = (j / (cols - 1) * 2 - 1) * medio, x = c[0] + nx * u, z = c[1] + nz * u, g = this.suelo(x, z), y = rio ? r.y[i] : g + .1;
            P.push(x, y, z);
            N.push(0, 1, 0);
            A.push(u / medio, s, rio ? clamp((y - g) / 1.1, 0, 1) : 1 - Math.abs(u / medio), rio ? cae : 0);
            if (i && j) { const k = n + i * cols + j; I.push(k - cols - 1, k - cols, k - 1, k - cols, k, k - 1); }
          }
          if (rio && i % 2) for (let j = 0; j < 3; j++) {
            const lado = rnd(++sem) < .5 ? -1 : 1, u = lado * (3 + rnd(++sem) * 9), x = c[0] + nx * u + rnd(++sem) * 6, z = c[1] + nz * u + rnd(++sem) * 6, e = .35 + rnd(++sem) ** 3 * 1.5;
            piedras.push([x, this.suelo(x, z) + e * .12, z, rnd(++sem) * 6.3, e, e * (.55 + rnd(++sem) * .3), e * (.7 + rnd(++sem) * .5)]);
          }
        });
        n += p.length * cols;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 4));
      g.setIndex(I);
      const m = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, roughness: .12 }), reloj = { value: 0 };
      m.onBeforeCompile = s => {
        s.uniforms.uReloj = reloj;
        s.uniforms.uRuido = this.U.uRuido;
        s.uniforms.uCaja = this.U.uCaja;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aA; varying vec4 vA; varying vec3 vW; varying float vD;').replace('#include <project_vertex>', '#include <project_vertex>\nvA=aA; vW=position; vD=length(mvPosition.xyz);');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vA; varying vec3 vW; varying float vD; uniform float uReloj; uniform sampler2D uRuido; uniform vec2 uCaja; vec2 gBache; float gRug;')
          .replace('#include <map_fragment>', `
          // dos fases desfasadas que siguen la corriente
          float f1=fract(uReloj*.22), f2=fract(uReloj*.22+.5), k=abs(f1*2.-1.);
          vec2 q=vec2(vA.x*11.,vA.y);
          vec2 a1=(q-vec2(0.,f1*7.))/vec2(7.3,13.7), a2=(q-vec2(0.,f2*7.))/vec2(7.3,13.7)+.37;
          vec4 n=mix(texture2D(uRuido,a1),texture2D(uRuido,a2),k);
          vec2 e=vec2(.06,0.);
          vec4 nx=mix(texture2D(uRuido,a1+e),texture2D(uRuido,a2+e),k), nz=mix(texture2D(uRuido,a1+e.yx),texture2D(uRuido,a2+e.yx),k);
          float lejos=1.-smoothstep(150.,900.,vD);
          float cerca=1.-smoothstep(60.,420.,vD);
          gBache=vec2(nx.r-n.r,nz.r-n.r)*(.38+vA.w*4.);
          // segunda escala, girada respecto a la primera, para que no se note la repetición
          vec2 a3=mat2(.8,.6,-.6,.8)*(q-vec2(0.,uReloj*1.1))/vec2(19.,31.); float n3=texture2D(uRuido,a3).r;
          gBache+=vec2(texture2D(uRuido,a3+vec2(.04,.03)).r-n3,texture2D(uRuido,a3+vec2(-.03,.04)).r-n3)*.45;
          // a lo lejos el oleaje no se dibuja: se vuelve rugosidad y el sol no forma escamas
          gBache*=.06+.94*cerca;
          float hondo=vA.z, orilla=smoothstep(.02,.30,hondo+(n.a-.5)*.22);
          vec3 c=mix(vec3(.125,.105,.068),vec3(.062,.062,.038),smoothstep(.2,1.,hondo));
          vec4 g=texture2D(uRuido,vW.xz/47.), h=texture2D(uRuido,(q-vec2(0.,uReloj*.9))/vec2(3.1,17.));
          float raudal=smoothstep(.52,.80,g.r*.6+g.a*.4+vA.w*5.);               // rápidos donde el cauce cae
          float esp=raudal*smoothstep(.50,.78,h.r*.55+n.r*.45+(h.g-.5)*.35)*lejos;
          esp=max(esp,.10*raudal);
          c*=.82+.36*g.a; c=mix(c,vec3(.40,.385,.34),esp*.75);
          gRug=mix(mix(.55,.21,cerca),.7,esp);
          diffuseColor.rgb=c; diffuseColor.a=orilla*mix(.86,.97,hondo);
          diffuseColor.a*=smoothstep(20.,320.,min(uCaja.x-abs(vW.x),uCaja.y-abs(vW.z))+(g.r-.5)*60.);  // el modelo del agua acaba en el borde del recuadro`)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRug;')
          .replace('#include <normal_fragment_maps>', 'normal=normalize(normal-(viewMatrix*vec4(gBache.x,0.,gBache.y,0.)).xyz);');
      };
      const o = new THREE.Mesh(g, m);
      o.receiveShadow = true;
      o.onBeforeRender = () => { reloj.value = performance.now() / 1000; };
      this.capa('agua', o);
      const roca = new THREE.IcosahedronGeometry(1, 1), v = roca.attributes.position;
      for (let i = 0; i < v.count; i++) { const f = .78 + .34 * rnd(Math.round(v.getX(i) * 50) + Math.round(v.getY(i) * 50) * 7 + Math.round(v.getZ(i) * 50) * 31); v.setXYZ(i, v.getX(i) * f, v.getY(i) * f, v.getZ(i) * f); }
      roca.computeVertexNormals();
      const rocas = new Cercanos(roca, new THREE.MeshStandardMaterial({ color: 0x8b867c, roughness: .92, flatShading: true }), piedras, 700, 900);
      rocas.castShadow = rocas.receiveShadow = true;
      this.capa('agua', rocas);
    }
  });
}
