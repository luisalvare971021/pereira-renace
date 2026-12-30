// Vías, cruces, andenes, puentes, pista del aeropuerto, alumbrado y agua.
// Cada vía de OpenStreetMap se parte en tramos entre cruces. Andenes, bordillos y demarcación se recortan
// en cada cruce y las esquinas se unen con una curva. Los cruces peatonales, semáforos y reductores salen de
// OpenStreetMap (datos/senales.js); el ancho de andenes, los postes y la demarcación entre cruces son estimados.
'use strict';
{
  const ALZA = .25;    // calzada sobre el terreno (r.q guarda la altura sin este valor)
  const ANDEN = .40;   // cara superior del andén
  const TESELA = 1500; // tamaño de las piezas que se descartan fuera de vista
  const T = { calzada: 0, cruce: 1, anden: 2, separador: 3, sendero: 4, adoquin: 5, tierra: 6, pista: 7, rodaje: 8, concreto: 9, baranda: 10, reductor: 11 };
  const ANCHO_ANDEN = [2.2, 2.0, 1.5];
  const FACHADA = 5.2;  // si hay una fachada a menos de esto del sardinel, el andén llega hasta ella
  // Demarcación de cada tramo, empacada en un número (vB.z). z0 y z1: 0 nada, 1 cebra y pare, 2 pare, 3 media cebra
  // (cruce a mitad de cuadra). f0 y f1: giros permitidos al llegar a cada extremo (1 izquierda, 2 derecho, 4 derecha).
  const M = { uni: 4, z0: 8, z1: 32, carriles: 128, urb: 1024, rozaIzq: 2048, rozaDer: 4096, br: 8192, f0: 16384, f1: 131072, mega: 1048576, pinta: 2097152 };
  const clavePunto = (x, z) => (Math.round(x * 5) + 32768) * 65536 + Math.round(z * 5) + 32768;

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
  const PLAZA = PlazaBolivar.ESQUINAS;

  const suave = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const largo = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  // distancia de un punto al segmento a-b
  const lejosDe = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], f = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * f, z - a[1] - dz * f); };

  // Geometría en construcción de una tesela.
  class Lote {
    constructor() { this.n = this.cabe = 0; this.P = this.N = this.A = this.B = null; this.I = []; this.J = []; this.crece(); }
    // arreglos planos que se duplican al llenarse: con listas corrientes, la carga se iba en recoger basura
    crece() {
      const n = this.cabe = this.cabe * 2 || 1024, mas = (T, k, v) => { const a = new T(n * k); if (v) a.set(v); return a; };
      this.P = mas(Float32Array, 3, this.P);
      this.N = mas(Int8Array, 4, this.N);
      this.A = mas(Float32Array, 4, this.A);
      this.B = mas(Float32Array, 4, this.B);
    }
    v(x, y, z, nx, ny, nz, u, s, w, t, a, b, c, d) {
      if (this.n === this.cabe) this.crece();
      const { P, N, A, B } = this, i = this.n * 3, j = this.n * 4;
      P[i] = x; P[i + 1] = y; P[i + 2] = z;
      N[j] = nx * 127; N[j + 1] = ny * 127; N[j + 2] = nz * 127;
      A[j] = u; A[j + 1] = s; A[j + 2] = w; A[j + 3] = t;
      B[j] = a; B[j + 1] = b; B[j + 2] = c; B[j + 3] = d;
      return this.n++;
    }
  }

  // Muestra, de una lista larga de objetos fijos, solo los que están cerca de la cámara.
  class Cercanos extends THREE.InstancedMesh {
    // datos: cada elemento trae además cuatro números propios (posiciones 7 a 10), que el material lee en iD
    constructor(geo, mat, lista, radio, tope, datos = false) {
      super(geo, mat, tope);
      if (datos) geo.setAttribute('iD', this.iD = new THREE.InstancedBufferAttribute(new Float32Array(tope * 4), 4));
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
      this.antes?.(cerca);
      cerca.forEach(([, o], i) => {
        a.position.set(o[0], o[1], o[2]);
        a.rotation.set(0, o[3], 0);
        const e = o[4] || 1;
        a.scale.set(e, o[5] || e, o[6] || e);
        a.updateMatrix();
        this.setMatrixAt(i, a.matrix);
        if (this.iD) for (let k = 0; k < 4; k++) this.iD.array[i * 4 + k] = o[7 + k] || 0;
      });
      if (this.iD) this.iD.needsUpdate = true;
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
    varying vec4 vA; varying vec4 vB; varying vec3 vW; varying float vD; varying vec2 vMm; float vM; // vM: bits de marca, iguales en todo el triángulo
    uniform float uMojado,uNoche,uFino; uniform sampler2D uRuido,uMapa,uMarcas; uniform vec2 uCaja;
    vec2 gBache=vec2(0.); float gRug=.93, gMet=0.; bool gPlano=false;
    // Las texturas se leen con derivadas explícitas: así cada píxel solo paga la rama de su propio acabado
    vec2 gX, gY, gVx, gVy; vec4 gF; vec2 gFa;
    vec4 grano(vec2 q,float s){ return texture2DGradEXT(uRuido,q/s,gX/s,gY/s); }
    vec4 granoV(vec2 q,vec2 s){ return texture2DGradEXT(uRuido,q/s,gVx/s,gVy/s); }
    float azar(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); }
    // cobertura de una línea de medio ancho h a distancia d, con antialias que conserva la energía
    float cob(float d,float h,float a){ return clamp((h-d)/a+.5,0.,1.)*min(1.,2.*h/a); }
    float caja2(vec2 q,vec2 c,vec2 h,vec2 a){ vec2 d=abs(q-c); return cob(d.x,h.x,a.x)*cob(d.y,h.y,a.y); }
    float bit(float m,float b){ return mod(floor(m/b),2.); }
    // calco del atlas de demarcación: celda c, posición q (0..1 desde la punta) y su paso entre píxeles
    float calco(vec2 c,vec2 celda,vec2 q,vec2 paso){
      if(q.x<.01||q.x>.99||q.y<.01||q.y>.99) return 0.;
      vec2 t=(c+q)*celda; return texture2DGradEXT(uMarcas,vec2(t.x,1.-t.y),vec2(paso.x*celda.x,0.),vec2(0.,paso.y*celda.y)).r; }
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
    // Lo que se pinta al llegar a un cruce. ds: distancia al borde del cruce; der: metros a la derecha del eje en el
    // sentido de llegada; llega: 1 si por ahí circulan los que llegan; g: giros permitidos.
    float llegada(float z,float ds,float der,float llega,float g,float n,float lw,float hw,float uni,vec2 paso){
      float r=0., au=abs(der);
      if(z>.5&&au<hw-.22){
        float barra=mix(cob(abs(fract(der)-.5),.25,paso.x),.5,smoothstep(.35,.9,paso.x));
        if(z<1.5) r=barra*cob(abs(ds-2.),1.5,paso.y);
        else if(z>2.5) r=barra*cob(abs(ds),1.75,paso.y);
        float linea=z<1.5?4.7:z<2.5?1.1:3.5;
        if(llega>.5) r=max(r,cob(abs(ds-linea),.21,paso.y));
      }
      if(uFino<.5||llega<.5||vD>90.) return r;
      if(z>1.5&&z<2.5&&ds>1.9&&ds<4.9){ // PARE sobre la calzada
        float x=uni>.5?der:der-hw*.5; r=max(r,calco(vec2(2.,1.),vec2(.25,.5),vec2(x/2.4+.5,(ds-1.9)/3.),vec2(paso.x/2.4,paso.y/3.)));
      }
      if(g>.5&&(ds>7.6&&ds<12.8||ds>27.6&&ds<32.8)){ // flecha de giro de cada carril
        float x=uni>.5?(der+hw)/lw:der/lw, nl=uni>.5?n:n*.5, i=floor(x), t=g;
        if(nl>1.5){ float iz=bit(g,1.), re=bit(g,2.), de=bit(g,4.);
          t=i<.5?iz+2.*re:i>nl-1.5?2.*re+4.*de:2.*re;
          if(t<.5) t=re>.5?2.:i<nl*.5?(iz>.5?1.:4.):(de>.5?4.:1.); }
        float y=(ds<20.?ds-7.6:ds-27.6)/5.2;
        r=max(r,calco(vec2(t,0.),vec2(.125,.5),vec2((x-i-.5)*lw/1.9+.5,y),vec2(paso.x/1.9,paso.y/5.2)));
      }
      return r; }
    vec3 asfalto(vec2 p,float u,float v,float w,float tipo,float sem,vec2 pasoU,vec4 g0,vec4 g1,vec4 g2,float cerca,float medio){
      float m=vM, cl=mod(m,4.), uni=bit(m,${M.uni}.), n=max(1.,mod(floor(m/${M.carriles}.),8.)), urb=bit(m,${M.urb}.), mega=bit(m,${M.mega}.), pinta=cl<1.5?1.:bit(m,${M.pinta}.), hw=w*.5;
      float d0=vB.x, d1=vB.y, dc=min(d0,d1), ar=max(pasoU.x,pasoU.y);
      float fin=tipo<.5?smoothstep(0.,17.,dc+(g2.r-.5)*9.):0.;             // 0 en el cruce: todos los tramos llegan al mismo tono
      // tono: manchas grandes fijas al mundo, iguales a lado y lado de cada unión, más el carácter de la calle
      float tono=.34+(g2.a-.5)*.34+(g2.r-.5)*.22+fin*((cl<.5?-.10:cl<1.5?-.03:.10)+(sem-.5)*.24);
      vec3 b=mix(vec3(.049,.050,.052),vec3(.128,.124,.115),clamp(tono,0.,1.));
      b*=(.92+.16*g1.a)*mix(1.,.60+.80*g0.g,cerca*.8);
      float muy=uFino*(1.-smoothstep(5.,26.,vD)), arido=0.;
      if(muy>0.){ vec4 g9=grano(p,.47); arido=g9.g; b*=mix(1.,.62+.76*g9.g,muy*.75); b=mix(b,vec3(.21,.20,.185),smoothstep(.78,.92,g9.r*.5+g9.g*.5)*muy*.35); }
      float lw=w/n, x=(u+hw)/lw, f=abs(fract(x)-.5)*lw, vejez=clamp(.22+cl*.16+sem*.34,0.,1.);
      if(mega>.5){ // carril del bus: losas de concreto
        b=vec3(.205,.200,.186)*(.80+.30*g1.r)*(.86+.28*g2.a)*mix(1.,.76+.48*g0.g,cerca);
        b*=1.-.55*cob(2.25-abs(fract(v/4.5)-.5)*4.5,.012,pasoU.y)*medio;
        b*=1.-.22*exp(-pow((abs(u)-.92)/.30,2.))-.16*exp(-u*u/.14)*(.5+g1.r*.7);
      } else if(tipo<.5){
        float uso=cl<1.5?1.:.55;
        b*=1.-.15*uso*fin*exp(-pow((f-.80)/.30,2.))*(.6+.8*g1.a);
        b*=1.-.20*uso*exp(-f*f/.09)*(.35+g1.r*.9)*(.35+.65*smoothstep(26.,5.,dc));   // aceite, más donde se espera
        if(uFino>.5&&medio>0.){
          // parches de reparación cortados a mano
          vec2 cel=vec2(floor(v/9.),floor((u+hw)/3.3)); float h=azar(cel+floor(sem*97.));
          if(h>.88){ vec2 q=(vec2(fract(v/9.),fract((u+hw)/3.3))-.5)*vec2(9.,3.3)+(vec2(g1.r,g1.a)-.5)*.62+(vec2(g0.r,g0.a)-.5)*.13, t=vec2(.7+2.3*fract(h*41.),.40+.80*fract(h*97.)), d=abs(q)-t;
            float e=max(d.x,d.y), den=(1.-smoothstep(-.03-ar,.03+ar,e))*fin*medio;
            b=mix(b,mix(vec3(.058,.058,.060),vec3(.112,.108,.101),fract(h*613.))*(.86+.28*g0.r)*mix(1.,.62+.76*g0.g,cerca),den*.78);
            b*=1.-.32*cob(abs(e),.016,ar)*step(.42,g0.a)*fin*cerca; }
          // zanja de acueducto, a lo largo
          float zj=fract(sem*57.31);
          if(zj>.58){ float e=abs(u-(fract(sem*91.7)-.5)*max(.5,w-2.4)+(g1.r-.5)*.25)-.30, hay=smoothstep(.44,.50,textureLod(uRuido,vec2(v/190.,sem),0.).r)*fin*medio;
            b=mix(b,b*mix(.76,1.20,fract(zj*31.)),(1.-smoothstep(-.02-ar,.02+ar,e))*hay); b*=1.-.25*cob(abs(e),.012,ar)*hay*cerca; }
          // cuneta de concreto en calles de barrio
          if(cl>1.5&&urb>.5&&fract(sem*23.7)>.5){ float e=hw-abs(u)-.34; b=mix(b,vec3(.19,.184,.17)*(.72+.45*g1.r)*mix(1.,.78+.44*g0.g,cerca)*(1.-.4*cob(1.5-abs(fract(v/3.)-.5)*3.,.01,pasoU.y)),(1.-smoothstep(-ar,ar,e))*.85*fin); b*=1.-.4*cob(abs(e),.01,ar)*fin*cerca; }
          // tapas de alcantarilla
          float ct=floor(v/29.), ht=azar(vec2(ct,floor(sem*211.)));
          if(ht>.42&&dc>7.&&bit(vM,${M.br}.)<.5){ vec2 q=vec2(u-(fract(ht*17.)-.5)*(w-2.6)*.8,(fract(v/29.)-.5)*29.-(fract(ht*71.)-.5)*15.); float r=length(q), cu=max(abs(q.x),abs(q.y));
            if(cu<1.){ b=mix(b,vec3(.155,.150,.139)*(.66+.6*g0.r),(1.-smoothstep(.56-ar,.56+ar,cu+(g0.a-.5)*.05))*.80);
              float disco=1.-smoothstep(.325-ar,.325+ar,r); vec2 t2=abs(fract(q/.085)-.5); float rel=step(.30,max(t2.x,t2.y))*(1.-smoothstep(5.,14.,vD));
              b=mix(b,vec3(.062,.058,.054)*(.80+.75*rel)*(.75+.5*g0.r),disco); b*=1.-.75*cob(abs(r-.34),.014,ar)-.4*cob(abs(r-.255),.008,ar)*cerca; gMet=disco*.5; gRug=mix(gRug,.55,disco); } }
          // sumideros junto al sardinel
          if(urb>.5){ float so=min(abs(dc-7.1),abs(fract(v/47.+sem)-.5)*47.), lu=hw-abs(u)-.27;
            if(so<.6&&abs(lu)<.35){ float re=max(abs(lu)-.20,so-.44); b=mix(b,vec3(.17,.165,.155)*(.7+.5*g0.r),1.-smoothstep(.055-ar,.055+ar,re));
              float ranura=cob(abs(fract(so/.088)-.5)*.088,.020,pasoU.y); b=mix(b,mix(vec3(.075,.070,.064),vec3(.004),ranura),1.-smoothstep(-ar,ar,re)); } }
        }
        b*=1.-.30*urb*smoothstep(.75,.03,hw-abs(u))*(.5+.8*g1.r)*fin;      // mugre junto al sardinel
      }
      // grietas finas, más en calles viejas
      float gr=abs(gF.r-.5), ag=gFa.x+.0015;
      if(mega<.5) b*=1.-.55*cob(gr,.0045,ag)*smoothstep(.42,.62,g1.a+vejez*.28)*cerca;
      // ---- demarcación
      float L=0., Y=0., gasto=mix(.50,.72,step(cl,1.5))+.36*smoothstep(.20,.52,g0.r*.5+g1.a*.5);
      gasto*=1.-.35*smoothstep(.50,.72,g1.r)*fin;                          // pintura comida por tramos
      gasto*=1.-.30*exp(-pow((f-.80)/.30,2.));                             // y por el paso de las llantas
      if(tipo<.5&&dc>-2.2){
        float z0=mod(floor(m/${M.z0}.),4.), z1=mod(floor(m/${M.z1}.),4.), ini=z0<.5?.4:z0<1.5?5.1:z0<2.5?1.5:3.9, fi=z1<.5?.4:z1<1.5?5.1:z1<2.5?1.5:3.9;
        float zona=smoothstep(-pasoU.y,pasoU.y,min(d0-ini,d1-fi)), corr=min(z0>.5?d0-ini:99.,z1>.5?d1-fi:99.);
        if(mega>.5){
          Y=cob(abs(hw-.16-abs(u)),.07,pasoU.x)*zona;
          Y=max(Y,cob(abs(abs(u)-hw+.16),.10,pasoU.x)*cob(abs(fract(v)-.5),.17,pasoU.y)*zona);
          if(uFino>.5&&vD<90.){ float t=mod(v,52.), q=u/2.5+.5; vec2 ps=pasoU/vec2(2.5,3.2);
            if(t>12.&&t<15.2) L=calco(vec2(0.,1.),vec2(.25,.5),vec2(q,1.-(t-12.)/3.2),ps);
            if(t>16.4&&t<19.6) L=calco(vec2(1.,1.),vec2(.25,.5),vec2(q,1.-(t-16.4)/3.2),ps);
            L*=zona; }
        } else if(pinta>.5){
          float raya=mix(cob(abs(fract(v/8.)-.5)*8.,1.5,pasoU.y),1.,step(corr,20.)*step(-.5,corr));
          if(uni<.5){
            float doble=n>2.5?1.:0.;
            Y=doble>.5?cob(abs(abs(u)-.13),.06,pasoU.x):cob(abs(u),.06,pasoU.x)*(cl<1.5?raya:raya*.8); Y*=zona;
            if(n>3.5){ float q=abs(fract(x+.5)-.5)*lw; L=cob(q,.06,pasoU.x)*raya*step(.6,abs(u))*step(abs(u),hw-1.)*zona; }
          } else if(n>1.5){ float q=abs(fract(x+.5)-.5)*lw; L=cob(q,.06,pasoU.x)*raya*step(abs(u),hw-1.)*zona; }
          if(cl<.5&&bit(m,u<0.?${M.rozaIzq}.:${M.rozaDer}.)<.5) L=max(L,cob(abs(abs(u)-hw+.38),.06,pasoU.x)*zona);
        }
        if(z0>.5||mod(floor(m/${M.f0}.),8.)>.5) L=max(L,llegada(z0,d0,-u,uni>.5?0.:step(.15,-u),uni>.5?0.:mod(floor(m/${M.f0}.),8.),n,lw,hw,uni,pasoU));
        if(z1>.5||mod(floor(m/${M.f1}.),8.)>.5) L=max(L,llegada(z1,d1,u,uni>.5?1.:step(.15,u),mod(floor(m/${M.f1}.),8.),n,lw,hw,uni,pasoU));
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
      gasto*=mix(1.,.72+.42*arido,muy);                                // el árido asoma entre la pintura
      b=mix(b,vec3(.60,.59,.56),L*gasto); b=mix(b,vec3(.58,.36,.045),Y*gasto);
      gRug=mix(gRug,.80,max(L,Y));
      if(cerca>0.&&uFino>.5) gBache=(vec2(grano(p+vec2(.03,0.),1.7).g,grano(p+vec2(0.,.03),1.7).g)-g0.g)*.5*cerca;
      if(muy>0.) gBache+=(vec2(grano(p+vec2(.008,0.),.47).g,grano(p+vec2(0.,.008),.47).g)-arido)*.45*muy;
      float charco=uMojado*smoothstep(.50,.66,g1.r*.7+g2.a*.3);
      b*=1.-uMojado*(.38+.2*charco); gRug=mix(gRug,mix(.34,.04,charco),uMojado); gBache*=1.-uMojado*.8;
      return b; }
    // Andén. vM: 1 franja táctil, 2 acabado del centro, 4 sardinel amarillo junto al cruce. vB: rampa, distancia a la esquina.
    vec3 anden(vec2 p,float u,float v,float w,float sem,vec2 pasoU,vec4 g0,vec4 g1,vec4 g2,float cerca){
      if(u<-.01||u>w-.004){ // cara del sardinel y canto exterior: concreto, con la textura en vertical
        gPlano=true; vec4 q=granoV(vec2(v,vW.y),vec2(2.3,1.7)); vec3 c=(u<0.?vec3(.285,.278,.262):vec3(.21,.202,.185))*(.70+.42*q.g)*(.8+.4*g1.r);
        c*=1.-.4*cob(abs(fract(v)-.5),.007,pasoU.y)*step(u,0.); if(u<0.&&bit(vM,4.)>.5&&vB.y<9.) c=mix(c,vec3(.56,.36,.05),smoothstep(.30,.50,q.r*.45+g1.a*.55)*.8);
        gRug=mix(.9,.5,uMojado); return c*(1.-.35*uMojado); }
      float ar=max(pasoU.x,pasoU.y), centro=bit(vM,2.), tac=bit(vM,1.), fina=1.-smoothstep(.10,.45,ar), junta=0., tam=.40, h;
      // en los barrios cada casa hace su propio pedazo de andén
      float corr=v+sem*37., casa=floor(corr/7.3), hl=centro>.5?.1:azar(vec2(casa,floor(sem*53.)));
      vec2 q=vec2(u-.17,v); vec3 base;
      if(hl<.40){ base=centro>.5?(u<.86?vec3(.170,.164,.155):vec3(.262,.252,.234)):vec3(.235,.228,.212); }
      else if(hl<.70){ tam=1.22; base=vec3(.268,.260,.242); }
      else if(hl<.88){ tam=.30; base=vec3(.255,.142,.094); }
      else { tam=.20; base=vec3(.215,.196,.172); q.x+=.1*mod(floor(q.y/.20),2.); }
      vec2 j=(.5-abs(fract(q/tam)-.5))*tam; junta=max(cob(j.x,.0045,pasoU.x),cob(j.y,.0045,pasoU.y))*(tam>1.?1.:.75);
      h=azar(floor(q/tam)+floor(sem*31.));
      vec3 b=base*(1.+(h-.5)*(tam>1.?.10:.20)*(1.-smoothstep(.1,.42,ar)));
      b=mix(b,b*vec3(1.05,1.,.92)*mix(.80,1.12,azar(vec2(casa,7.))),1.-centro);
      if(centro<.5) junta=max(junta,cob(abs(fract(corr/7.3)-.5)*-7.3+3.65,.012,pasoU.y));
      b*=1.-.46*junta*step(.17,u);
      if(u<.17){ b=vec3(.300,.294,.278)*(1.-.40*cob(abs(fract(v)-.5),.007,pasoU.y));
        if(bit(vM,4.)>.5&&vB.y<9.) b=mix(b,vec3(.56,.36,.05),smoothstep(.30,.50,g0.r*.45+g1.a*.55)*.85*smoothstep(9.,8.9,vB.y)); }
      // franja táctil: guía con barras y, en las rampas, alerta con botones
      if(tac>.5&&vB.x<.02){ float e=abs(u-1.27)-.20; if(e<.05){ float bar=cob(abs(fract((u-1.07)/.10)-.5)*.10,.017,pasoU.x);
          vec3 ama=vec3(.47,.31,.055)*(.80+.34*g1.a)*(1.-.30*cob(.20-abs(fract(v/.40)-.5)*.40,.005,pasoU.y))*(1.+.26*(bar-.34)*fina);
          b=mix(b,ama,(1.-smoothstep(-ar*.5,ar*.5,e))*(.72+.28*smoothstep(.25,.55,g1.r))); } }
      if(vB.x>.02&&u>.17){ b=mix(b,vec3(.262,.254,.238),.8); float e=abs(u-.62)-.40; vec2 t=fract(vec2(u,v)/.066)-.5; float bo=1.-smoothstep(.22,.34,length(t));
          b=mix(b,vec3(.47,.31,.055)*(.78+.36*g1.a)*(1.+.30*(bo-.4)*(1.-smoothstep(.02,.06,ar))),(1.-smoothstep(-ar*.5,ar*.5,e))*smoothstep(.55,.62,vB.x)); }
      b*=(.72+.44*g1.r)*(.86+.28*g2.a)*mix(1.,.78+.44*g0.g,cerca);
      b*=1.-.20*smoothstep(.58,.80,g1.a)*cerca;                            // manchas
      b=mix(b,vec3(.050,.060,.030),smoothstep(.55,.85,g1.r*.6+g0.a*.4)*smoothstep(w-.75,w-.25,u)*.45);  // verdín contra la fachada
      if(uFino>.5&&vD<30.){ float gr=abs(gF.a-.5); b*=1.-.45*cob(gr,.004,gFa.y+.0015)*smoothstep(.50,.66,g1.r)*(1.-smoothstep(12.,30.,vD));
        gBache=(vec2(grano(p+vec2(.02,0.),.9).g,grano(p+vec2(0.,.02),.9).g)-grano(p,.9).g)*.22*(1.-smoothstep(8.,30.,vD)); }
      gRug=mix(.88,.40,uMojado); return b*(1.-.32*uMojado); }
    vec3 superficie(){
      vec2 p=vW.xz, pasoU=max(fwidth(vA.xy),vec2(.002));
      float u=vA.x, v=vA.y, w=vA.z, tipo=floor(vA.w+.5), sem=vB.w;
      float cerca=1.-smoothstep(25.,110.,vD), medio=1.-smoothstep(120.,420.,vD);
      vec4 g0=texture2D(uRuido,p/1.7), g1=texture2D(uRuido,p/11.3), g2=texture2D(uRuido,mat2(.8,.6,-.6,.8)*p/83.);
      gF=texture2D(uRuido,p/6.1); gFa=fwidth(gF.ra);
      vec3 b=vec3(0.);
      if(tipo<1.5||tipo>6.5&&tipo<8.5) return asfalto(p,u,v,w,tipo,sem,pasoU,g0,g1,g2,cerca,medio);
      if(tipo<2.5) return anden(p,u,v,w,sem,pasoU,g0,g1,g2,cerca);
      if(tipo>10.5){                                                     // reductor de velocidad
        float r=fract((abs(u)+v*.9)/1.1); b=mix(vec3(.052,.052,.054),vec3(.58,.37,.05)*(.62+.5*g1.a),smoothstep(-.02,.02,r-.5)*smoothstep(1.,.98,r))*(.78+.4*g0.g); gRug=.8; return b*(1.-.4*uMojado); }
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
      b=vec3(.33,.325,.31)*(.78+.30*g1.a)*(.88+.24*g2.r); b*=1.-.30*smoothstep(.45,.75,granoV(vec2(v,vW.y),vec2(5.,40.)).r)*step(.5,abs(u));
      if(tipo>9.5) b=vec3(.10,.115,.12);
      gRug=.88; return b*(1.-.2*uMojado);
    }`;

  // herramientas que también usa mobiliario.js
  Ciudad.Cercanos = Cercanos;
  Ciudad.une = une;
  Ciudad.clavePunto = clavePunto;
  Ciudad.ALTO_VIA = { ALZA, ANDEN };

  mezcla(class {
    // ---- índice de calzadas para saber qué puntos caen dentro de otra vía
    indexaCalzadas(tramos) {
      // cada pedazo guarda aquí x, z, avance en x y en z, largo al cuadrado y medio ancho: como campos sueltos pesaban decenas de MB
      const C = 24, celdas = new Map(), K = new Float64Array(tramos.reduce((n, t) => n + t.X.length - 1, 0) * 6);
      let k6 = 0;
      for (const t of tramos) for (let i = 1; i < t.X.length; i++, k6 += 6) {
        const ax = t.X[i - 1], az = t.Z[i - 1], bx = t.X[i], bz = t.Z[i], dx = bx - ax, dz = bz - az, h = t.r.w / 2, s = { t, i, k: k6, br: !!t.r.br }, m = h + 1;
        K[k6] = ax; K[k6 + 1] = az; K[k6 + 2] = dx; K[k6 + 3] = dz; K[k6 + 4] = dx * dx + dz * dz || 1; K[k6 + 5] = h;
        for (let a = Math.floor((Math.min(ax, bx) - m) / C); a <= Math.floor((Math.max(ax, bx) + m) / C); a++) for (let b = Math.floor((Math.min(az, bz) - m) / C); b <= Math.floor((Math.max(az, bz) + m) / C); b++) {
          const k = a * 4096 + b;
          let l = celdas.get(k);
          if (!l) celdas.set(k, l = []);
          l.push(s);
        }
      }
      for (const [k, l] of celdas) celdas.set(k, l.slice()); // sin los puestos de reserva
      return (x, z, propio, puente, margen = 0, solo = null) => {
        const l = celdas.get(Math.floor(x / C) * 4096 + Math.floor(z / C));
        if (l) for (let i = 0; i < l.length; i++) {
          const s = l[i];
          if (s.t === propio || (puente !== undefined && s.br !== puente) || solo && !solo(s.t)) continue;
          const k = s.k, X = x - K[k], Z = z - K[k + 1], t = clamp((X * K[k + 2] + Z * K[k + 3]) / K[k + 4], 0, 1), ex = X - K[k + 2] * t, ez = Z - K[k + 3] * t, R = K[k + 5] + margen, d = ex * ex + ez * ez;
          if (d < R * R) return { s, t, d: Math.sqrt(d) };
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
      for (const [x, z, h] of Ciudad.nivelesPuente || []) for (const r of puentes) [[r.a, r.p[0]], [r.b, r.p[r.p.length - 1]]].forEach(([n, q]) => { if (Math.hypot(q[0] - x, q[1] - z) < 1.5) { n.h = h; n.fijo = true; } }); // vías altas de grandes.js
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
      const LIBRE = 5.3, caja = p => [Math.min(...p.map(q => q[0])), Math.max(...p.map(q => q[0])), Math.min(...p.map(q => q[1])), Math.max(...p.map(q => q[1]))];
      const todas = U.filter(q => !q.br && q.cl < 3).map(q => [q, ...caja(q.p)]);
      for (const r of puentes) {
        if (r.cl < 4 || r.viaducto || r.a.v.length > 1 || r.b.v.length > 1) continue;
        const [x0, x1, z0, z1] = caja(r.p), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
        // el andén de un puente vehicular se queda a su nivel
        if (puentes.some(q => q.cl < 4 && q.p.some((b, i) => i && lejosDe(mx, mz, q.p[i - 1], b) < 14))) continue;
        const calles = todas.filter(q => q[2] >= x0 && q[1] <= x1 && q[4] >= z0 && q[3] <= z1).map(q => q[0]);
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

    // Cruces peatonales, semáforos y pares de OpenStreetMap, llevados al vértice de la vía que les corresponde.
    // this.marcas: vértice -> { c: 2 cruce con semáforo, 1 marcado, 0 sin marcar, -1 ninguno; s: semáforo; p: pare }
    leeSenales() {
      const S = this.d.senales || {}, marcas = this.marcas = new Map(), grado = new Map(), vertices = new Set();
      for (const r of this.V) {
        r.mega = r.cl === 3 && this.m.names[r.nm] === 'Megabus';
        if (r.cl > 3) continue;
        const calle = r.cl < 3 || r.mega;
        r.nodo.forEach((k, i) => { vertices.add(k); if (calle) grado.set(k, (grado.get(k) || 0) + (i > 0) + (i < r.nodo.length - 1)); });
      }
      const pon = (x, z, q) => {
        let mejor = null, d = 9;
        const X = Math.round(x * 5) + 32768, Z = Math.round(z * 5) + 32768;
        for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (a * a + b * b < d && vertices.has((X + a) * 65536 + Z + b)) { d = a * a + b * b; mejor = (X + a) * 65536 + Z + b; }
        if (mejor === null) return;
        const m = marcas.get(mejor) || { c: -1, s: false, p: 0 };
        marcas.set(mejor, Object.assign(m, q, { c: Math.max(m.c, q.c ?? -1) }));
      };
      for (const [x, z, c] of S.cruce || []) pon(x, z, { c });
      for (const [x, z] of S.semaforo || []) pon(x, z, { s: true });
      for (const [x, z, d] of S.pare || []) pon(x, z, { p: d || 2 });
      // cruces a mitad de cuadra: lejos de cualquier esquina; ahí también se parte la vía
      const rejilla = new Map(), clave = (x, z) => Math.floor(x / 30) * 4096 + Math.floor(z / 30);
      const sitio = k => { const Z = k % 65536; return [((k - Z) / 65536 - 32768) / 5, (Z - 32768) / 5]; };
      for (const [k, g] of grado) if (g > 2) { const [x, z] = sitio(k), c = clave(x, z); if (rejilla.has(c)) rejilla.get(c).push([x, z]); else rejilla.set(c, [[x, z]]); }
      this.medios = new Set();
      for (const [k, m] of marcas) {
        if (m.c < 1 || grado.get(k) !== 2) continue;
        const [x, z] = sitio(k);
        let cerca = false;
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of rejilla.get(clave(x + a * 30, z + b * 30)) || []) if (Math.hypot(q[0] - x, q[1] - z) < 26) cerca = true;
        if (!cerca) this.medios.add(k);
      }
      // ¿hay cruces dibujados en el mapa a menos de 70 m? Si los hay y no dicen semáforo, no se inventa uno
      const datos = [...(S.cruce || []), ...(S.semaforo || [])];
      this.hayDatos = (x, z) => datos.some(q => Math.abs(q[0] - x) < 70 && Math.abs(q[1] - z) < 70);
    }

    // Parte las vías en tramos entre cruces y muestrea su eje.
    trazaTramos() {
      const grado = new Map();
      for (const r of this.V) if (r.cl < 4) r.nodo.forEach((k, i) => grado.set(k, (grado.get(k) || 0) + (i > 0) + (i < r.nodo.length - 1)));
      // donde solo se juntan dos trozos, casi en línea, comparten la normal: así no queda una cuña abierta por fuera de la curva
      const junta = new Map(), une = (k, q) => { const l = junta.get(k); if (l) l.push(q); else junta.set(k, [q]); };
      for (const r of this.V) if (r.cl < 4) r.nodo.forEach((k, i) => {
        if (grado.get(k) !== 2) return;
        if (i) une(k, r.p[i - 1]);
        if (i < r.nodo.length - 1) une(k, r.p[i + 1]);
      });
      const sigue = (k, c, propio) => { // el punto que sigue al otro lado del nodo, si el quiebre es suave
        const o = junta.get(k)?.find(q => largo(q, propio) > .02);
        if (!o) return null;
        const a = largo(propio, c) || 1, b = largo(c, o) || 1;
        return ((c[0] - propio[0]) * (o[0] - c[0]) + (c[1] - propio[1]) * (o[1] - c[1])) / (a * b) > .89 ? o : null;
      };
      const tramos = [], nodos = new Map();
      let semilla = 0;
      for (const r of this.V) {
        r.q = [];
        let s0 = 0, ini = 0;
        for (let i = 1; i < r.p.length; i++) {
          const corta = i === r.p.length - 1 || (r.cl < 4 && (grado.get(r.nodo[i]) > 2 || this.medios.has(r.nodo[i])));
          if (!corta) continue;
          const nuevo = (p, k0, k1, s0) => {
            const t = { r, p, k0, k1, s0, sem, ini: [0, 0], fin: [0, 0], X: [], Z: [], NX: [], NZ: [], S: [], Y: [], os: null, z0: 0, z1: 0, f0: 0, f1: 0, d0: -8, d1: -8, b0: null, b1: null, urb: false, pinta: false, orden: 0, ancho: null, borde: null, puntas: null, hay: null, separa: null, postes: null };
            this.muestrea(t, r.cl < 4 && k0 !== null ? sigue(k0, p[0], p[1]) : null, r.cl < 4 && k1 !== null ? sigue(k1, p[p.length - 1], p[p.length - 2]) : null);
            return t;
          };
          const p = r.p.slice(ini, i + 1), sem = rnd(++semilla), entero = nuevo(p, r.nodo[ini], r.nodo[i], s0);
          const os = [];
          if (r.cl < 4) for (let j = ini, s = 0; j <= i; j++) {
            if (j > ini) s += largo(r.p[j - 1], r.p[j]);
            const m = this.marcas.get(r.nodo[j]);
            if (m) os.push([s, m]);
          }
          ini = i;
          if (entero.L >= .3) {
            const trozos = this.fueraDeEdificios(entero);
            for (const t of trozos ? trozos.map(q => nuevo(q.p, q.desde ? null : entero.k0, q.hasta ? null : entero.k1, s0 + q.s)) : [entero]) {
              if (os.length) t.os = os.map(([s, m]) => [s + s0 - t.s0, m]).filter(q => q[0] > -.5 && q[0] < t.L + .5);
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
    // antes y luego: puntos vecinos fuera del tramo, cuando la calle sigue de largo en ese extremo
    muestrea(t, antes, luego) {
      const p = t.p, n = p.length, r = t.r, h = r.w / 2, normales = [];
      for (let i = 0; i < n; i++) {
        const a = i ? p[i - 1] : antes || p[0], b = p[i], c = i < n - 1 ? p[i + 1] : luego || p[n - 1];
        const l1 = largo(a, b) || 1e9, l2 = largo(b, c) || 1e9;
        let x = -((b[1] - a[1]) / l1 + (c[1] - b[1]) / l2), z = (b[0] - a[0]) / l1 + (c[0] - b[0]) / l2;
        const l = Math.hypot(x, z) || 1;
        x /= l; z /= l;
        const cos = (i || antes) && (i < n - 1 || luego) ? Math.max(.62, x * -(b[1] - a[1]) / l1 + z * (b[0] - a[0]) / l1) : 1;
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

    // ¿Hay andén en el tramo t, a s metros de su inicio, del lado dado? (1: del lado de la normal, -1: del otro)
    hayAnden(t, s, lado, separador = false) {
      const l = (separador ? t.separa : t.hay)?.[lado > 0 ? 1 : 0];
      if (l) for (let i = 0; i < l.length; i += 2) if (s > l[i] - .3 && s < l[i + 1] + .3) return true;
      return false;
    }

    // Decide, para cada llegada a un cruce, cebra, línea de pare, semáforo, señal de PARE y flechas de giro.
    // En cada brazo: zona tipo de demarcación, d dónde empieza, alto distancia del nodo a la línea de pare.
    marcaCruces(principal, calles) {
      const CENTRO = q => Math.hypot(q.x - 1750, q.z - 100) < 1000, esCalle = b => b.cl < 3 || b.t.r.mega, rango = b => b.t.r.mega ? 1 : b.cl;
      for (const [k, n] of principal) {
        const calle = n.brazos.filter(esCalle), marca = this.marcas.get(k);
        n.k = k;
        n.medio = this.medios.has(k);
        n.real = calle.length > 2;
        for (const b of n.brazos) {
          const t = b.t;
          b.corte = Math.max(...(b.e ? t.fin : t.ini));
          b.entra = b.e === 1 || !t.r.uni;
          b.sale = b.e === 0 || !t.r.uni;
          b.zona = 0;
          b.d = b.corte;
          b.cruce = b.sem = b.pare = null;
          if (t.os && esCalle(b)) for (const [s, m] of t.os) {
            const d = b.e ? t.L - s : s;
            if (d < .5 || d > 32 || d > t.L / 2 + 1) continue;
            if (m.c > 0 && (!b.cruce || d < b.cruce.d)) b.cruce = { d, c: m.c };
            if (m.s) b.sem = d;
            if (m.p) b.pare = d;
          }
        }
        n.semaforo = false;
        if (n.medio) {
          n.semaforo = marca.c === 2 || marca.s;
          for (const b of calle) { b.zona = 3; b.d = 0; b.alto = 4; }
          continue;
        }
        if (!n.real) continue;
        n.semaforo = !!marca && (marca.s || marca.c === 2) || calle.some(b => b.sem !== null || b.cruce?.c === 2);
        n.simulado = !n.semaforo && n.estimado && !this.hayDatos(n.x, n.z); // sin datos cerca: se supone en cruces de avenidas
        n.semaforo ||= n.simulado;
      }
      // un cruce pegado a otro con semáforo (la calzada del bus junto a la mixta) funciona con las mismas luces
      for (const n of [...principal.values()].filter(n => n.semaforo && n.real && !n.medio)) for (const b of n.brazos) {
        const m = esCalle(b) && !b.t.r.br && b.t.L < 14 ? principal.get(b.e ? b.t.k0 : b.t.k1) : null;
        if (m?.real && !m.semaforo && !m.medio) { m.semaforo = true; m.simulado = n.simulado; }
      }
      for (const n of principal.values()) {
        if (!n.real || n.medio) continue;
        const calle = n.brazos.filter(esCalle), marca = this.marcas.get(n.k), menor = Math.min(...calle.map(rango)), parejas = menor === 2 && calle.length > 3 && calle.some(b => /^Carrera/.test(this.m.names[b.t.r.nm]));
        for (const b of calle) {
          const t = b.t;
          if (t.r.br || !t.urb) continue;
          b.senal = !n.semaforo && b.entra && (b.pare !== null || rango(b) > menor || parejas && /^Calle/.test(this.m.names[t.r.nm]));
          if (b.cruce || n.semaforo || marca?.c === 1) b.zona = 1;
          else if (b.senal && b.cl < 3) b.zona = 2;
          if (b.zona === 1 && b.cruce) b.d = Math.max(b.corte, b.cruce.d - 2);
          b.alto = b.d + (b.zona === 1 ? 5.1 : b.zona === 2 ? 1.5 : 0);
        }
      }
      for (const [, n] of principal) for (const b of n.brazos) b.t['b' + b.e] = b, b.n = n;
      for (const t of calles) {
        const a = t.b0, b = t.b1, quita = q => { q.zona = 0; q.d = q.corte; q.alto = undefined; };
        if (a?.zona === 1 && b?.zona === 1 && t.L - a.d - b.d < 13) quita(!a.cruce && b.cruce ? a : !b.cruce && a.cruce ? b : a.n.semaforo ? b : a);
        for (const [q, o] of [[a, b], [b, a]]) if (q && (q.zona === 1 || q.zona === 2) && t.L - q.d - (o ? o.corte : 0) < (q.zona === 1 ? 5.6 : 3)) quita(q);
        t.pinta = t.r.cl === 2 && t.urb && (CENTRO({ x: t.X[0], z: t.Z[0] }) || a?.n.semaforo || b?.n.semaforo || t.r.w >= 7);
        for (const q of [a, b]) {
          if (!q) continue;
          const n = q.n, otra = n.brazos.length > 2 && n.brazos.some(o => o.cl < 3 && o.t.r !== t.r && o.t.r.nm !== t.r.nm);
          t['z' + q.e] = q.zona;
          t['d' + q.e] = q.zona || otra ? q.d : -8;
          if (!n.real || !q.entra || t.r.cl > 2 || t.r.cl === 2 && !t.pinta || t.L < 34 || !(n.semaforo || t.r.w > 6.3)) continue;
          // giros posibles desde este brazo: el rumbo de llegada es el contrario al del brazo
          const hx = -Math.cos(q.ang), hz = -Math.sin(q.ang);
          let g = 0;
          for (const o of n.brazos) if (o !== q && o.sale && o.cl < 3) {
            const c = Math.cos(o.ang), s = Math.sin(o.ang), der = -c * hz + s * hx;
            g |= der > .55 ? 4 : der < -.55 ? 1 : c * hx + s * hz > 0 ? 2 : 0;
          }
          t['f' + q.e] = g;
        }
      }
    }

    // Distancia desde (x,z) en la dirección (dx,dz) hasta la primera fachada, o 99 si no hay antes del tope
    hastaFachada(x, z, dx, dz, tope) {
      const { nv, ini, co, cel } = this, X = x + dx * tope, Z = z + dz * tope;
      const K = this.recuadro || this.recuadros();
      const a0 = (Math.min(x, X) - .7) * 5, a1 = (Math.max(x, X) + .7) * 5, c0 = (Math.min(z, Z) - .7) * 5, c1 = (Math.max(z, Z) + .7) * 5;
      let m = 99;
      for (let i = Math.floor(Math.min(x, X) / 40); i <= Math.floor(Math.max(x, X) / 40); i++) for (let j = Math.floor(Math.min(z, Z) / 40); j <= Math.floor(Math.max(z, Z) / 40); j++) {
        const lista = cel.get(i * 1000 + j);
        if (lista) for (const b of lista) {
          if (K[b * 4 + 1] < a0 || K[b * 4] > a1 || K[b * 4 + 3] < c0 || K[b * 4 + 2] > c1) continue;
          const k = ini[b], n = nv[b];
          let ax = co[(k + n - 1) * 2] / 5 - x, az = co[(k + n - 1) * 2 + 1] / 5 - z;
          for (let q = 0; q < n; q++) {
            const bx = co[(k + q) * 2] / 5 - x, bz = co[(k + q) * 2 + 1] / 5 - z, a = ax * dz - az * dx, c = bx * dz - bz * dx;
            if (a > 0 !== c > 0) { // la arista cruza la recta: distancia a lo largo del rayo
              const f = a / (a - c), d = (ax + (bx - ax) * f) * dx + (az + (bz - az) * f) * dz;
              if (d > -.6 && d < m) m = d;
            }
            ax = bx; az = bz;
          }
        }
      }
      return m <= tope ? Math.max(0, m) : 99;
    }

    vias() {
      this.alturasPuentes();
      this.leeSenales();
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
      const principal = this.nodosVia = new Map();
      for (const t of calles) { const c = this.enTramo(t, t.L / 2, 0); t.urb = this.urbano(c[0], c[1]); }
      for (const [k, lista] of nodos) {
        const brazos = lista.map(({ t, e }) => {
          const c = e ? this.enTramo(t, t.L, 0) : this.enTramo(t, 0, 0), q = this.enTramo(t, e ? Math.max(0, t.L - 9) : Math.min(t.L, 9), 0);
          return {
            t, e, ang: Math.atan2(q[1] - c[1], q[0] - c[0]), h: t.r.w / 2, x: c[0], z: c[1], y: c[2], cl: t.r.cl,
            n: null, corte: 0, entra: false, sale: false, zona: 0, d: 0, alto: undefined, cruce: null, sem: null, pare: null, senal: false,   // marcaCruces
            red: null, grupo: undefined, interno: false, pasan: -9, tapa: -9, llega: 99, cuadro: -9, abre: 0, cierra: 0, pide: 0, visto: 0,            // mobiliario.js y movimiento.js
          };
        }).sort((a, b) => a.ang - b.ang);
        const n = brazos.length, mayores = brazos.filter(b => b.cl < 2).length;
        const nombres = new Set(brazos.filter(b => b.cl < 2 && b.t.r.nm).map(b => b.t.r.nm));
        const centro = brazos[0], tierra = !brazos.some(b => b.t.r.br);
        principal.set(k, { brazos, x: centro.x, z: centro.z, estimado: tierra && mayores > 3 && nombres.size > 1 });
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
            radio = Math.hypot(a.x - 1750, a.z - 100) < 1100 ? 2.6 : [6, 4, 2.6, 1.6][Math.max(Math.min(a.cl, 3), Math.min(b.cl, 3))]; // el centro tiene esquinas cerradas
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
        principal.get(k).yN = yN;
      }

      this.marcaCruces(principal, calles);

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
        const r = t.r, lt = loteDe(t.X[0], t.Z[0]), h = r.w / 2, carriles = clamp(r.uni ? Math.floor(r.w / 3.2) : 2 * Math.max(1, Math.floor(r.w / 6.4)), 1, 7);
        // sin línea de borde donde el costado se funde con otra calzada
        const roza = e => r.cl > 0 ? 0 : +([.25, .5, .75].filter(f => { const q = this.enTramo(t, t.L * f, e * (h + .1)); return dentro(q[0], q[1], t, !!r.br); }).length > 0);
        const marca = Math.min(r.cl, 3) + M.uni * r.uni + M.z0 * t.z0 + M.z1 * t.z1 + M.carriles * carriles + M.urb * (t.urb && r.cl < 3) + M.rozaIzq * roza(-1) + M.rozaDer * roza(1) + M.br * !!r.br + M.f0 * t.f0 + M.f1 * t.f1 + M.mega * !!r.mega + M.pinta * !!t.pinta;
        t.orden = r.cl < 4 ? (r.mega ? 4 : 3 - r.cl) * .012 + t.sem * .012 : 0; // donde dos calzadas se solapan manda la principal
        const tipo = r.cl < 4 ? T.calzada : r.w >= 4.5 ? T.adoquin : r.w === 3 || r.w < 1.7 ? T.tierra : T.sendero;
        const alza = r.cl < 4 ? ALZA + t.orden : ALZA - .09, col = comba(t) > .12 ? [-1, -.5, 0, .5, 1] : r.w > 8 ? [-1, 0, 1] : [-1, 1];
        t.col = null;
        t.columnas = col;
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
      const libre = (t, e, s, w) => {
        const h = t.r.w / 2, choca = o => { const q = this.enTramo(t, s, e * (h + o)); return dentro(q[0], q[1], t, false); };
        if (choca(.12)) return 0;
        if (!choca(w) && (w < 2.6 || !choca(w * .5))) return w;
        let a = .12, b = w;
        for (let i = 0; i < 5; i++) { const m = (a + b) / 2; if (choca(m)) b = m; else a = m; }
        return t.r.mega && a < 1 ? 0 : a; // entre el carril del bus y la calzada mixta no cabe un andén
      };
      const opuesta = (t, s) => { // calzada contraria al otro lado del separador
        const h = t.r.w / 2, q = this.enTramo(t, s, -h - .2);
        for (let o = .5; o < 17; o += 1) {
          const p = this.enTramo(t, s, -h - o), c = dentro(p[0], p[1], t, false);
          if (!c) continue;
          const v = c.s, dx = v.t.X[v.i] - v.t.X[v.i - 1], dz = v.t.Z[v.i] - v.t.Z[v.i - 1], l = Math.hypot(dx, dz) || 1, cos = (dx * -(-q[4]) + dz * -(q[3])) / l;
          if (!v.t.r.uni || v.t.r.cl > 1 || Math.abs(cos) < .8) return 0;
          return Math.max(0, Math.hypot(p[0] - q[0], p[1] - q[1]) + .2 - (v.t.r.w / 2 - c.d));
        }
        return 0;
      };
      // filas: [x interior, z interior, x exterior, z exterior, y interior, y exterior, nx, nz, ancho, v]; f.r: rampa 0..1, f.c: metros a la esquina
      const franja = (lt, filas, tipo, t, marca = 0) => {
        const medio = filas.some(f => f[8] > 3.1);
        let ant = null;
        for (const f of filas) {
          const [x, z, X, Z, y, Y, nx, nz, w, v] = f, m = sueloN((x + X) / 2, (z + Z) / 2), ra = f.r || 0, d = [w, tipo, ra, f.c ?? 99, marca, t.sem], alto = ANDEN - ra * (ANDEN - ALZA - .035);
          const q = [lt.v(x, y + ALZA - .05, z, -nx, 0, -nz, -.15, v, ...d), lt.v(x, y + alto, z, ...m, 0, v, ...d)];
          if (medio) { // un andén ancho sigue el terreno también por el medio
            const g = Math.min(.5, 1.7 / w), px = x + (X - x) * g, pz = z + (Z - z) * g;
            q.push(lt.v(px, Math.max(this.suelo(px, pz), y + (Y - y) * g - .1) + ANDEN - ra * .03, pz, ...m, w * g, v, ...d));
          }
          q.push(lt.v(X, Y + ANDEN, Z, ...m, w, v, ...d), lt.v(X, Y - .5, Z, nx, 0, nz, w, v, ...d));
          if (ant) for (let j = 1; j < q.length; j++) f.e > 0 ? lt.J.push(ant[j - 1], q[j - 1], ant[j], ant[j], q[j - 1], q[j]) : lt.J.push(ant[j - 1], ant[j], q[j - 1], ant[j], q[j], q[j - 1]);
          ant = q;
        }
      };
      // cierra el extremo de un andén para que no se vea hueco; sentido: -1 al inicio, 1 al final
      const tapa = (lt, f, sentido, tipo, t) => {
        const [x, z, X, Z, y, Y, nx, nz] = f, gx = nz * f.e * sentido, gz = -nx * f.e * sentido, d = [.1, 0, 1, tipo, 0, 99, 0, t.sem];
        const q = [[x, y + ALZA - .05, z], [x, y + ANDEN, z], [X, Y + ANDEN, Z], [X, Y - .5, Z]].map(p => lt.v(...p, gx, 0, gz, ...d));
        lt.J.push(q[0], q[1], q[2], q[0], q[2], q[3]);
      };
      for (const t of calles) {
        const r = t.r;
        t.ancho = [0, 0];
        t.borde = [[0, 0], [0, 0]]; // ancho del andén en cada extremo, por lado
        t.puntas = {}; // andenes que llegan al extremo del tramo: se tapan si no los sigue una esquina
        if (r.br || r.cl > 2 && !r.mega || !t.urb) continue;
        const lt = loteDe(t.X[0], t.Z[0]), h = r.w / 2, clase = r.mega ? 1 : r.cl; // el carril del bus pegado a la acera también lleva andén
        for (const e of [-1, 1]) {
          const lado = e > 0 ? 1 : 0, a = t.ini[lado], b = t.L - t.fin[lado];
          if (b - a < .4) continue;
          let w = ANCHO_ANDEN[clase], tipo = T.anden;
          if (e < 0 && r.uni && r.cl < 2) {
            const g = [.3, .5, .7].map(f => opuesta(t, a + (b - a) * f)).filter(v => v > .3);
            if (g.length > 1) { w = Math.min(...g) / 2 + .04; tipo = w > 1 ? T.separador : T.anden; }
          }
          t.ancho[lado] = tipo === T.anden ? w : 0;
          const s = [a];
          t.S.forEach((v, i) => { if (v > a + .3 && v < b - .3) { while (v - s[s.length - 1] > 26) s.push(s[s.length - 1] + 18); s.push(v); } });
          while (b - s[s.length - 1] > 26) s.push(s[s.length - 1] + 18);
          s.push(b);
          // rampa del sardinel frente a cada cebra
          const rampas = [];
          if (tipo === T.anden) for (const q of [t.b0, t.b1]) if (q && (q.zona === 1 || q.zona === 3)) {
            const c = q.zona === 3 ? 0 : q.d + 2, m = q.e ? t.L - c : c;
            rampas.push(m);
            for (const o of [-1.35, -.8, .8, 1.35]) if (m + o > a + .05 && m + o < b - .05) s.push(m + o);
          }
          if (rampas.length) s.sort((p, q) => p - q);
          const rampa = v => { let r = 0; for (const m of rampas) r = Math.max(r, clamp((1.35 - Math.abs(v - m)) / .55, 0, 1)); return r; };
          // el andén llega hasta la fachada: cada fila toma la fachada más lejana de los dos pedazos que toca
          const anchos = s.map(() => w);
          if (tipo === T.anden) for (let i = 1; i < s.length; i++) {
            const l = s[i] - s[i - 1], n = Math.max(1, Math.ceil(l / 3.2));
            let m = 0;
            for (let j = 0; j < n; j++) {
              const q = this.enTramo(t, s[i - 1] + l * (j + .5) / n, e * h), d = this.hastaFachada(q[0], q[1], q[3] * e, q[4] * e, FACHADA);
              if (d < 99) m = Math.max(m, d + .3);
            }
            anchos[i - 1] = Math.max(anchos[i - 1], m);
            anchos[i] = Math.max(anchos[i], m);
          }
          const nm = this.m.names[r.nm] || '', centro = Math.hypot(t.X[0] - 1750, t.Z[0] - 100) < 1000, marca = (w > 1.9 || centro && clase < 2 ? 1 : 0) + (centro || r.cl < 1 ? 2 : 0) + (clase < 2 ? 4 : 0);
          const fila = (v, an) => {
            const q = this.enTramo(t, v, e * h), Q = this.enTramo(t, v, e * (h + an)), f = [q[0], q[1], Q[0], Q[1], this.suelo(q[0], q[1]), this.suelo(Q[0], Q[1]), q[3] * e, q[4] * e, an, v];
            f.e = e;
            f.r = rampa(v);
            f.c = Math.min(t.b0?.n.real ? v - a : 99, t.b1?.n.real ? b - v : 99);
            return f;
          };
          let filas = [], ant = null;
          const cierra = () => {
            const f0 = filas[0], f1 = filas[filas.length - 1];
            // un retazo suelto entre dos calzadas no es un andén
            if (filas.length > 1 && (f1[9] - f0[9] > 3.4 || f0[9] === a && f1[9] === b)) {
              franja(lt, filas, tipo, t, marca);
              ((tipo === T.anden ? t.hay ||= [[], []] : t.separa ||= [[], []])[lado]).push(f0[9], f1[9]);
              if (f0[9] === a) { t.puntas[lado * 2] = [lt, f0, -1, tipo]; t.borde[lado][0] = f0[8]; }
              if (f1[9] === b) { t.puntas[lado * 2 + 1] = [lt, f1, 1, tipo]; t.borde[lado][1] = f1[8]; }
            }
            filas = [];
          };
          for (let i = 0; i < s.length; i++) {
            const v = s[i], W = anchos[i], an = libre(t, e, v, W);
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
        }
      }
      // esquinas de andén
      for (const [, nodo] of principal) for (const a of nodo.brazos) {
        const q = a.esq;
        if (!q) continue;
        const { b, ea, eb, curva, ta, tb } = q;
        if (a.cl > 2 && !a.t.r.mega || b.cl > 2 && !b.t.r.mega || !a.t.ancho[ea > 0 ? 1 : 0] || !b.t.ancho[eb > 0 ? 1 : 0]) continue;
        const wa = a.t.borde[ea > 0 ? 1 : 0][a.e] || a.t.ancho[ea > 0 ? 1 : 0], wb = b.t.borde[eb > 0 ? 1 : 0][b.e] || b.t.ancho[eb > 0 ? 1 : 0];
        const marca = (wa > 1.9 && wb > 1.9 ? 1 : 0) + (Math.hypot(a.x - 1750, a.z - 100) < 1000 || Math.min(a.cl, b.cl) < 1 ? 2 : 0) + (Math.min(a.cl, b.cl) < 2 ? 4 : 0);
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
          if (dentro(x + (X - x) * .5, z + (Z - z) * .5, null, false)) { if (filas.length > 1) franja(lt, filas, T.anden, a.t, marca); filas.length = 0; continue; }
          const fl = [x, z, X, Z, nodo.yN(x, z), nodo.yN(X, Z), (X - x) / l, (Z - z) / l, l, v];
          fl.e = -1;
          fl.c = 0;
          filas.push(fl);
          if (j === 0) sigue(a, ea);
          if (j === n && n) sigue(b, eb);
        }
        if (filas.length > 1) franja(lt, filas, T.anden, a.t, marca);
        if (a.t.urb && this.cel) this.rellenaEsquina(lt, a, b, q, wa, wb, C, marca, dentro, sueloN);
      }
      for (const t of calles) for (const p of Object.values(t.puntas)) tapa(...p, t);

      this.aeropuerto(loteDe, sueloN);
      this.plaza(loteDe, sueloN, dentro);
      this.reductores(loteDe, dentro);
      this.materialVia = this.creaMaterialVia();
      for (const l of lotes.values()) if (l.n) this.capa('vias', this.mallaVia(l));
      for (const l of lotes.values()) l.P = l.N = l.A = l.B = l.I = l.J = null; // libera los arreglos de construcción
      lotes.clear();
      for (const n of principal.values()) n.yN = null; // cada una de estas funciones retenía todo lo de la construcción
      if (this.pilas) {
        const g = une([[new THREE.CylinderGeometry(.75, .85, 1, 10).translate(0, -.5, 0), [.33, .32, .30]]]), m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 });
        const im = new THREE.InstancedMesh(g, m, this.pilas.length), o = new THREE.Object3D();
        this.pilas.forEach(([x, y, z], i) => { o.position.set(x, y, z); o.scale.set(1, y - this.suelo(x, z) + 1.5, 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
        im.castShadow = im.receiveShadow = true;
        im.frustumCulled = false;
        this.capa('vias', im);
      }
      this.indexaTableros(tramos);
      this.tramos = calles; // los usa el mobiliario
      this.enCalzada = dentro;
      this.alumbra(calles, principal, dentro);
      // de aquí en adelante solo hacen falta el eje, los andenes y las señales de cada tramo
      for (const t of tramos) {
        t.col = t.columnas = t.puntas = t.borde = null;
        for (const k of ['X', 'Z', 'NX', 'NZ', 'S', 'Y']) t[k] = t[k].slice(); // una lista que creció de a uno reserva 17 puestos aunque use dos
      }
      for (const r of this.V) r.q = r.q.slice();
      for (const n of principal.values()) for (const b of n.brazos) b.esq = null;
    }

    // Piso entre la curva exterior de una esquina y la punta del edificio que tiene detrás. Sin él se ve el terreno,
    // 40 cm más abajo. Queda 1 cm por debajo del piso de fachada de edificios.js, que lo tapa donde se juntan.
    rellenaEsquina(lt, a, b, q, wa, wb, C, marca, dentro, sueloN) {
      const da = [Math.cos(a.ang), Math.sin(a.ang)], db = [Math.cos(b.ang), Math.sin(b.ang)], sen = da[0] * db[1] - da[1] * db[0];
      if (sen < .34) return; // calles casi en línea: el piso de fachada pasa de largo
      const { nv, ini, co, cel } = this, fueraA = (x, z) => (x - a.x) * -da[1] + (z - a.z) * da[0] - a.h, fueraB = (x, z) => (x - b.x) * db[1] - (z - b.z) * db[0] - b.h;
      let Q = null, m = 14;
      for (let i = Math.floor((C[0] - m) / 40); i <= Math.floor((C[0] + m) / 40); i++) for (let j = Math.floor((C[1] - m) / 40); j <= Math.floor((C[1] + m) / 40); j++) {
        for (const e of cel.get(i * 1000 + j) || []) for (let k = ini[e], n = 0; n < nv[e]; n++, k++) {
          const x = co[k * 2] / 5, z = co[k * 2 + 1] / 5, d = Math.hypot(x - C[0], z - C[1]);
          if (d < m && fueraA(x, z) > .4 && fueraB(x, z) > .4) { m = d; Q = [x, z]; }
        }
      }
      if (!Q || m < .35) return;
      const borde = [], n = q.curva.length - 1, detras = Math.max(4.5, m * 1.1);
      const I = this.enTramo(a.t, a.e ? a.t.L - q.ta : q.ta, q.ea * (a.h + wa)), J = this.enTramo(b.t, b.e ? b.t.L - q.tb : q.tb, q.eb * (b.h + wb));
      borde.push(this.enTramo(a.t, a.e ? Math.max(0, a.t.L - q.ta - detras) : Math.min(a.t.L, q.ta + detras), q.ea * (a.h + a.t.ancho[q.ea > 0 ? 1 : 0] - .1)));
      for (let j = 0; j <= n; j++) { const f = j / n, g = 1 - f; borde.push([I[0] * g * g + C[0] * 2 * f * g + J[0] * f * f, I[1] * g * g + C[1] * 2 * f * g + J[1] * f * f]); }
      borde.push(this.enTramo(b.t, b.e ? Math.max(0, b.t.L - q.tb - detras) : Math.min(b.t.L, q.tb + detras), q.eb * (b.h + b.t.ancho[q.eb > 0 ? 1 : 0] - .1)));
      const pon = ([x, z]) => lt.v(x, this.suelo(x, z) + ANDEN - .05, z, ...sueloN(x, z), Math.max(1.6, fueraA(x, z)), (x - a.x) * da[0] + (z - a.z) * da[1], 999, T.anden, 0, 99, marca & 2, a.t.sem);
      let punta = -1;
      const v = borde.map(() => -1), idx = i => v[i] < 0 ? v[i] = pon(borde[i]) : v[i];
      const anillo = borde.map(() => -1), medio = i => anillo[i] < 0 ? anillo[i] = pon([(borde[i][0] + Q[0]) / 2, (borde[i][1] + Q[1]) / 2]) : anillo[i];
      for (let i = 1; i < borde.length; i++) {
        const p = borde[i - 1], r = borde[i];
        if (Math.abs((p[0] - Q[0]) * (r[1] - Q[1]) - (p[1] - Q[1]) * (r[0] - Q[0])) < .12) continue;
        const x = (p[0] + r[0] + Q[0]) / 3, z = (p[1] + r[1] + Q[1]) / 3;
        if (this.edificioEn(x, z) >= 0 || dentro(x, z, null, false)) continue;
        if (punta < 0) punta = pon(Q);
        if (m < 5) lt.J.push(punta, idx(i - 1), idx(i));
        else lt.J.push(punta, medio(i - 1), medio(i), medio(i - 1), idx(i - 1), medio(i), medio(i), idx(i - 1), idx(i));
      }
      if (punta >= 0) this.esquinasRellenas = (this.esquinasRellenas || 0) + 1;
    }

    mallaVia(l) {
      const g = new THREE.BufferGeometry(), nAsfalto = l.I.length;
      g.setAttribute('position', new THREE.BufferAttribute(l.P.slice(0, l.n * 3), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(l.N.slice(0, l.n * 4), 4, true));
      g.setAttribute('aA', new THREE.BufferAttribute(l.A.slice(0, l.n * 4), 4));
      g.setAttribute('aB', new THREE.BufferAttribute(l.B.slice(0, l.n * 4), 4));
      // subidos a la tarjeta, estos tres no se vuelven a leer; la posición y el orden sí, para caminar (andar.js)
      for (const k of ['normal', 'aA', 'aB']) g.attributes[k].onUpload(function () { this.array = null; });
      const I = new Uint32Array(l.I.length + l.J.length);
      I.set(l.I);
      I.set(l.J, l.I.length);
      g.setIndex(new THREE.BufferAttribute(I, 1));
      const o = new THREE.Mesh(g, this.materialVia);
      o.receiveShadow = true;
      g.computeBoundingSphere();
      const e = g.boundingSphere;
      // lejos solo se pinta el asfalto: el andén mide menos de un píxel
      o.renderOrder = .45;
      o.onBeforeRender = (r, s, cam) => g.setDrawRange(0, cam.position.distanceTo(e.center) - e.radius > 900 ? nAsfalto : Infinity);
      return o;
    }

    // Atlas de lo que se pinta con plantilla: flechas de giro (celda = 1 izquierda + 2 derecho + 4 derecha) y letreros
    atlasMarcas() {
      const lz = document.createElement('canvas');
      lz.width = 1024;
      lz.height = 512;
      const c = lz.getContext('2d');
      c.fillStyle = '#000';
      c.fillRect(0, 0, 1024, 512);
      c.fillStyle = c.strokeStyle = '#fff';
      for (let g = 1; g < 8; g++) {
        c.save();
        c.translate(g * 128, 0);
        c.scale(128 / 1.9, 256 / 5.2); // en metros; arriba queda la punta
        // astil, punta recta y ramas a los lados, separadas para que se lean desde el carro
        const figura = p => { c.beginPath(); p.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.fill(); }, solo = !(g & 2);
        c.fillRect(.875, g & 2 ? 1.2 : solo ? 2.0 : 3, .15, 5.1 - (g & 2 ? 1.2 : 2.0));
        if (g & 2) figura([[.95, .08], [.66, 1.3], [1.24, 1.3]]);
        const y0 = solo ? 1.1 : 2.35;
        for (const [bit, l] of [[1, -1], [4, 1]]) if (g & bit) {
          figura([[.95 - l * .07, y0 + 1.55], [.95 + l * .10, y0 + 1.55], [.95 + l * .50, y0 + .72], [.95 + l * .50, y0 + .38], [.95 + l * .38, y0 + .38], [.95 - l * .07, y0 + 1.12]]);
          figura([[.95 + l * .92, y0 + .55], [.95 + l * .48, y0], [.95 + l * .48, y0 + 1.1]]);
        }
        c.restore();
      }
      c.textAlign = 'center';
      c.textBaseline = 'alphabetic';
      ['SOLO', 'BUS', 'PARE', '30'].forEach((t, i) => {
        c.save();
        c.font = 'bold 100px Arial, Helvetica, sans-serif';
        c.translate(i * 256 + 128, 502);
        c.scale(228 / c.measureText(t).width, 3.2);
        c.fillText(t, 0, 0);
        c.restore();
      });
      const t = new THREE.CanvasTexture(lz);
      t.anisotropy = 8;
      return t;
    }

    // Reductores de velocidad que están en el mapa: lomo de asfalto a todo lo ancho
    reductores(loteDe, dentro) {
      for (const [x, z] of this.d.senales?.reductor || []) {
        const q = dentro(x, z, null, false);
        if (!q || q.s.t.r.cl > 2) continue;
        const t = q.s.t, r = t.r, lt = loteDe(t.X[0], t.Z[0]), h = r.w / 2 - .1, n = 6;
        // no se monta sobre la cebra ni sobre la línea de pare
        const libra = b => (b?.zona ? b.d + 5.8 : 0) + 1.8, desde = libra(t.b0), hasta = t.L - libra(t.b1);
        if (hasta < desde) continue;
        const s0 = clamp(t.S[q.s.i - 1] + (t.S[q.s.i] - t.S[q.s.i - 1]) * q.t, desde, hasta);
        // altura de la calzada ya dibujada: se interpola entre sus filas y columnas para que el lomo no se hunda en ella
        const fila0 = (i, e) => {
          const c = t.columnas, j = Math.max(1, c.findIndex(q => q >= e)), y = [c[j - 1], c[j]].map(q => this.suelo(t.X[i] + t.NX[i] * r.w / 2 * q, t.Z[i] + t.NZ[i] * r.w / 2 * q));
          return y[0] + (y[1] - y[0]) * (e - c[j - 1]) / (c[j] - c[j - 1]);
        };
        const piso = (s, e) => { let a = 0; while (a < t.S.length - 2 && t.S[a + 1] <= s) a++; const u = clamp((s - t.S[a]) / (t.S[a + 1] - t.S[a] || 1), 0, 1); return fila0(a, e) * (1 - u) + fila0(a + 1, e) * u; };
        if (this.lomos?.some(l => l[0] === t && Math.abs(l[1] - s0) < 6)) continue; // el mapa a veces trae un punto por sentido
        let ant = null;
        for (let i = 0; i <= n; i++) {
          const f = i / n * 2 - 1, s = clamp(s0 + f * 1.7, 0, t.L), y = .075 * Math.cos(f * Math.PI / 2) ** 2 + .025, fila = [];
          for (const e of [-1, -.5, 0, .5, 1]) {
            const p = this.enTramo(t, s, h * e);
            fila.push(lt.v(p[0], piso(s, e) + ALZA + t.orden + y, p[1], 0, 1, 0, h * e, f * 1.7, r.w, T.reductor, 9, 9, 0, t.sem));
          }
          if (ant) for (let j = 1; j < 5; j++) lt.I.push(ant[j - 1], fila[j - 1], ant[j], ant[j], fila[j - 1], fila[j]);
          ant = fila;
        }
        (this.lomos ||= []).push([t, s0]);
      }
    }

    creaMaterialVia() {
      this.U.uMarcas = { value: this.atlasMarcas() };
      (this.U.uFino ||= { value: 1 }).value = est.cal === 'baja' ? 0 : 1; // 0 apaga el detalle de cerca; es el mismo que ya usan las fachadas
      const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
      m.onBeforeCompile = s => {
        for (const k of ['uMojado', 'uNoche', 'uRuido', 'uMapa', 'uCaja', 'uMarcas', 'uFino']) s.uniforms[k] = this.U[k];
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aA,aB; varying vec4 vA,vB; varying vec3 vW; varying float vD; varying vec2 vMm;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvA=aA; vB=aB; vMm=vec2(mod(floor(aB.z+.5),2048.),floor((aB.z+.5)/2048.)); vW=position; vD=length(mvPosition.xyz);');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL_VIA)
          .replace('#include <map_fragment>', `
            float tp=floor(vA.w+.5); vM=floor(vMm.x+.5)+2048.*floor(vMm.y+.5); gX=dFdx(vW.xz); gY=dFdy(vW.xz); gVx=dFdx(vec2(vA.y,vW.y)); gVy=dFdy(vec2(vA.y,vW.y));
            if(tp>5.5&&tp<6.5&&abs(vA.x)>vA.z*.5-grano(vW.xz,3.).r*.7) discard;
            if(tp>9.5&&tp<10.5&&vA.x>.12&&vA.x<.92&&(vD>45.||fract(vA.y/.16)>.28)) discard;
            diffuseColor.rgb=superficie();`)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRug;')
          .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gMet;')
          .replace('#include <normal_fragment_begin>', `
            vec3 normal=normalize(vNormal); vec3 plana=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
            if(gPlano) normal=dot(plana,vViewPosition)<0.?-plana:plana;
            vec3 geometryNormal=normal;`)
          .replace('#include <normal_fragment_maps>', 'if(!gPlano) normal=normalize(normal-(viewMatrix*vec4(gBache.x,0.,gBache.y,0.)).xyz);')
          .replace('#include <emissivemap_fragment>', `
            float luzVia=texture2D(uMapa,vW.xz/uCaja*.5+.5).r;
            if(tp<1.5&&bit(vM,${M.br}.)>.5||tp>8.5&&tp<10.5) luzVia=max(luzVia,.30+.14*cos(vA.y*.19635));   // tablero: una luminaria cada 32 m
            totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.55)*luzVia*uNoche*3.6;`)
          .replace('#include <output_fragment>', '#include <output_fragment>\ngl_FragColor.a=gRug>.95?.99:1.;'); // pasto y tierra no reflejan cuando llueve (post.js)
      };
      return m;
    }

    // Losa, viga y baranda a cada lado del tablero, más las pilas.
    bordesPuente(t, lt, dentro, alto) {
      const r = t.r, h = r.w / 2, peatonal = r.cl > 3, d = [0, 0, M.br, t.sem];
      const fondo = peatonal ? .45 : 1.5, tipo = peatonal ? T.sendero : T.concreto;
      // secciones a lo largo; donde empieza o termina el vano atirantado van dos en el mismo sitio, para que el muro del acceso
      // termine a plomo y no en una rampa por la que se trepe un carro
      const vano = (x, z) => !!r.viaducto && this.enVano(x, z, -2, 14), cortes = [], campos = ['X', 'Z', 'NX', 'NZ', 'S', 'Y'];
      const corte = (i, f, at) => cortes.push([...campos.map(k => f ? t[k][i - 1] + (t[k][i] - t[k][i - 1]) * f : t[k][i]), at]);
      t.X.forEach((x, i) => {
        const at = vano(x, t.Z[i]);
        if (i && cortes[cortes.length - 1][6] !== at) {
          let a = 0, b = 1;
          for (let k = 0; k < 12; k++) { const m = (a + b) / 2; if (vano(t.X[i - 1] + (x - t.X[i - 1]) * m, t.Z[i - 1] + (t.Z[i] - t.Z[i - 1]) * m) === at) b = m; else a = m; }
          corte(i, b, !at);
          corte(i, b, at);
        }
        corte(i, 0, at);
      });
      let ant = null, antes = null;
      cortes.forEach(([x, z, nx, nz, S, Y, atirantado]) => {
        const s = S + t.s0, fila = [], tapa = antes !== null && antes !== atirantado, hondo = atirantado ? .55 : fondo; // allí las vigas, defensas y barandas son de grandes.js
        antes = atirantado;
        for (const e of [-1, 1]) {
          const q = [x + nx * h * e, z + nz * h * e], y = alto(t, S, q[0], q[1], Y) + (peatonal ? ALZA - .09 : ALZA);
          let ala = peatonal ? .12 : .55, muro = peatonal ? 0 : .85;
          const otra = !peatonal && dentro(q[0] + nx * .5 * e, q[1] + nz * .5 * e, t, true);
          const lado = e > 0 ? 1 : 0;
          if (otra || S < t.ini[lado] - 2 || t.L - S < t.fin[lado] - 2) muro = 0;
          // en el viaducto la losa llega hasta el eje entre las dos calzadas
          if (r.viaducto && !peatonal) { const l = this.ladoEje(q[0], q[1]), fuera = this.ladoEje(q[0] + nx * e, q[1] + nz * e); if (Math.abs(fuera) < Math.abs(l)) { ala = clamp(Math.abs(l) + .05, .1, 9); muro = Math.min(muro, atirantado ? 0 : .62); } }
          if (atirantado) muro = Math.min(muro, .22);
          const v = (o, dy, u) => lt.v(x + nx * (h + o) * e, y + dy, z + nz * (h + o) * e, nx * e, .3, nz * e, u, s, 1, tipo, ...d);
          const a = Math.min(ala, .28);
          fila.push([v(0, 0, 0), v(a * .35, muro, .5), v(a, muro, .5), v(ala, muro ? .1 : muro, 1), v(ala, -.35, 1), v(-h * .35, -hondo, 1), v(-h, -hondo, 1)]);
          if (peatonal && !atirantado) fila[fila.length - 1].bar = [lt.v(q[0], y, q[1], 0, 1, 0, 0, s, 1, T.baranda, ...d), lt.v(q[0], y + 1.05, q[1], 0, 1, 0, 1.05, s, 1, T.baranda, ...d)];
        }
        if (ant) fila.forEach((f, e) => {
          const g = ant[e];
          if (tapa) { // cabeza del muro
            const m = atirantado ? g : f;
            for (const k of [[0, 1, 2], [0, 2, 3]]) lt.I.push(m[k[0]], m[k[1]], m[k[2]], m[k[0]], m[k[2]], m[k[1]]);
            return;
          }
          for (let j = 1; j < f.length; j++) lt.I.push(g[j - 1], f[j - 1], g[j], g[j], f[j - 1], f[j]);
          if (f.bar && g.bar) lt.J.push(g.bar[0], f.bar[0], g.bar[1], g.bar[1], f.bar[0], f.bar[1]);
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
    enVano(x, z, ini = 20, fin = 20) {
      const [ax, az, bx, bz] = EJE, L = Math.hypot(bx - ax, bz - az), s = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L;
      return s > ini && s < L - fin && Math.abs(this.ladoEje(x, z)) < 26;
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
      const tapado = (i, j) => PlazaBolivar.margen(cx + (i - .5) * e, cz + (j - .5) * e) > .4; // ahí el piso lo pone hitos.js
      for (const k of ok) { const i = Math.round(k / 200), j = k - i * 200; if (tapado(i, j) && tapado(i + 1, j) && tapado(i, j + 1) && tapado(i + 1, j + 1)) continue; const a = vert(i, j), b = vert(i + 1, j), c = vert(i, j + 1), d = vert(i + 1, j + 1); lt.I.push(a, c, b, b, c, d); }
    }

    // Luminarias dobles de la Plaza de Bolívar, simuladas como el resto. El poste lo modela hitos.js con la plaza; aquí van su luz y su sitio.
    alumbraPlaza(faroles) {
      for (const [x, z, haciaX, haciaZ] of PlazaBolivar.faroles()) faroles.push([x, PlazaBolivar.altura(x, z), z, Math.atan2(z - haciaZ, haciaX - x), .8, 'doble']);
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
          const q = this.enTramo(t, s, e * (h + (r.viaducto ? 1.05 : .45))), y = r.br ? q[2] + ALZA : this.suelo(q[0], q[1]) + ANDEN;
          if (dentro(q[0], q[1], t, undefined, .2) || (!r.br && this.edificioEn && this.cel && this.edificioEn(q[0], q[1]) >= 0)) continue;
          if (!r.br && !this.hayAnden(t, s, e)) continue;
          if ([t.b0, t.b1].some(b => b?.zona === 1 && Math.abs((b.e ? t.L - s : s) - b.d - 2) < 2)) { s += 4 - paso; continue; } // frente a la cebra no
          // el brazo (eje +x del modelo) apunta hacia la calzada
          faroles.push([q[0], y, q[1], Math.atan2(q[4] * e, -q[3] * e), r.cl < 2 ? 1.12 : .92]);
          if (r.cl === 2) (t.postes ||= []).push(faroles[faroles.length - 1]); // concreto, con redes aéreas: los dibuja mobiliario.js
        }
      }
      this.alumbraPlaza(faroles);
      this.faroles = faroles;
      const cabeza = (f, lado = 1) => { const a = 1.9 * f[4] * lado; return [f[0] + Math.cos(f[3]) * a, f[1] + (f[5] ? 6.12 : 8.02 * f[4]), f[2] - Math.sin(f[3]) * a]; };

      // mapa de luz visto desde arriba (R) y lecho de los ríos (G)
      const { hx, hz } = this.m, W = Math.min(typeof tacto === 'object' && tacto.deMano ? 2048 : 3072, ren.capabilities.maxTextureSize), k = W / (2 * hx), A = Math.round(2 * hz * k);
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
      for (const [u, v, R] of [[12, 0, 34], [32, 4, 30]]) { // reflectores de las astas, que alumbran la estatua y la explanada
        const p = PlazaBolivar.mundo(u, v);
        c.drawImage(sello, (p[0] + hx - R) * k, (p[1] + hz - R) * k, 2 * R * k, 2 * R * k);
      }
      c.lineJoin = c.lineCap = 'round';
      for (const [w, a] of [[30, 70], [24, 90], [17, 95]]) {
        c.strokeStyle = `rgb(0,${a},0)`;
        c.lineWidth = w * k;
        for (const r of this.rios) if (r.w > 8) { c.beginPath(); r.p.forEach((p, i) => c[i ? 'lineTo' : 'moveTo']((p[0] + hx) * k, (p[1] + hz) * k)); c.stroke(); }
      }
      for (const [x, z, R] of [...Ciudad.parques.luces(), ...Ciudad.grandes.luces]) c.drawImage(sello, (x + hx - R) * k, (z + hz - R) * k, 2 * R * k, 2 * R * k); // faroles de los parques (js/parques.js)
      const px = c.getImageData(0, 0, W, A).data, rg = new Uint8Array(W * A * 2);
      for (let i = 0; i < W * A; i++) { rg[i * 2] = px[i * 4]; rg[i * 2 + 1] = px[i * 4 + 1]; }
      const mapa = new THREE.DataTexture(rg, W, A, THREE.RGFormat);
      mapa.magFilter = THREE.LinearFilter;
      mapa.minFilter = THREE.LinearMipmapLinearFilter;
      mapa.generateMipmaps = true;
      mapa.unpackAlignment = 1;
      mapa.needsUpdate = true;
      mapa.onUpdate = () => { mapa.image.data = null; mapa.onUpdate = null; }; // ya está en la tarjeta: no se guarda otra copia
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
      const concreto = new Set();
      for (const t of calles) for (const f of t.postes || []) concreto.add(f);
      this.postes = this.capa('alumbrado', new THREE.Group());
      const metal = new Cercanos(poste, matPoste, faroles.filter(f => !concreto.has(f) && !f[5]), 520, 900);
      metal.castShadow = true;
      this.postes.add(metal);
      this.matPoste = matPoste;

      // destello lejano: tamaño físico con mínimo en píxeles, y energía que baja con el área
      const P = [];
      for (const f of faroles) P.push(...cabeza(f), ...(f[5] ? cabeza(f, -1) : []));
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

      this.semaforos = []; // los llena mobiliario.js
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
