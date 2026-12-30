// Personas del juego: quien juega, personajes de las misiones, peatones, motociclistas y conductores.
// Mallas y animaciones: Microsoft Rocketbox Avatar Library, © 2020 Microsoft, licencia MIT, modificadas (lib/LICENSE-rocketbox.txt).
// Llegan en segundo plano, después de la portada. Mientras tanto, o si algo falla, siguen las figuras de movimiento.js y bici.js.
//
// Todo el mundo se dibuja con cuatro mallas instanciadas (cerca, medio, lejos y sombra) y una más para quien va tras un vidrio.
// Los vértices, los triángulos y las poses están en texturas: así una sola llamada pinta personas distintas en poses distintas.
'use strict';
const gentio = (() => {
  const CLAVE = 'pereira-renace.persona', JUGADORES = { sara: 'Sara', andres: 'Andrés', laura: 'Laura', mateo: 'Mateo' };
  const VIVA = 8000;                                  // desde esta fila, la pose está en la textura que se escribe cada cuadro
  const CAPAS = 23, ANCHOV = 1024, ALTOV = 416, ANCHOI = 1024, ALTOI = 1760, ALTOP = 1800, VIVAS = 18; // caben los cuatro jugadores con todos sus trajes
  const TOPE = [18, 110, 900], TRI = [6380, 1900, 520], TOPE_SOMBRA = 60, TOPE_VIDRIO = 60;
  const poco = tacto.deMano;                          // teléfono o tableta: menos personas y textura a la mitad
  const yo = { listo: false, falla: null, elegida: null, tipos: {}, tiempos: {} };
  let gl = null, tex = null, mallas = [], sombra = null, vidrio = null, abierto = false, sinFigura = false;
  const hay = k => typeof PERSONAS !== 'undefined' && !!PERSONAS.lista[k];
  const espera = ms => new Promise(r => setTimeout(r, ms));
  let entrando = false;                               // alguien espera para entrar: se carga sin pausas
  const respira = () => new Promise(r => (entrando ? setTimeout(r, 2) : window.requestIdleCallback ? requestIdleCallback(r, { timeout: 90 }) : setTimeout(r, 24)));

  // ================================================================ sombreadores
  const GLSL_PERSONA = `
    uniform highp usampler2D tVer, tInd; uniform highp sampler2D tPose, tViva; uniform float uAcc;
    attribute vec4 iP, iR, iA, iT, iC; attribute float aV;
    #ifdef TRAS_VIDRIO
    attribute vec4 iV; varying vec3 vLo; flat varying vec4 vSe; uniform vec3 uSol; // sitio dentro del vehículo; sol en el marco del vehículo y tipo
    #endif
    varying vec4 vPu; varying vec3 vTi, vMu, vNm; varying float vAl, vVe;
    vec4 hilo(int b,int k,int f){ return f>=${VIVA}?texelFetch(tViva,ivec2(b*3+k,f-${VIVA}),0):texelFetch(tPose,ivec2((f&1)*72+b*3+k,f>>1),0); }
    vec3 bytes(uint q){ return vec3(float(q&255u),float((q>>8)&255u),float((q>>16)&255u))-128.; }
    void persona(out vec3 P, out vec3 N){
      int v=int(aV+.5); P=iP.xyz; N=vec3(0.,1.,0.); vPu=vec4(0.); vTi=iC.rgb; vAl=0.; vVe=iA.w;
      if(v>=int(iT.z+.5)) return;                       // esta persona tiene menos triángulos: los que sobran quedan en un punto
      int i=int(iT.y+.5)+v, q=int(iT.x+.5)+int(texelFetch(tInd,ivec2(i%${ANCHOI},i/${ANCHOI}),0).r), nivel=int(iT.w+.5)&3, x=(q%${ANCHOV / 2})*2, y=q/${ANCHOV / 2};
      uvec4 A=texelFetch(tVer,ivec2(x,y),0), D=texelFetch(tVer,ivec2(x+1,y),0);
      vec3 p=(vec3(float(A.r&65535u),float(A.r>>16),float(A.g&65535u))-32768.)/16384., n=normalize(bytes(nivel==0?D.g:nivel==1?D.b:D.a));
      float acc=float((A.g>>20)&1u);
      vPu=vec4(float(A.b&65535u)/65535.,float(A.b>>16)/65535.*(acc>.5?.5:1.),acc>.5?uAcc:floor((iT.w+.5)*.25),float((A.g>>16)&15u));
      int banderas=int(floor(iC.w+.5)); float mirada=(iC.w-float(banderas))*2.6; // la fracción lleva cuánto voltea la cabeza, a la izquierda
      ivec4 B=ivec4(int(A.a&255u),int((A.a>>8)&255u),int((A.a>>16)&255u),int(A.a>>24));
      vec4 W=vec4(float(D.r&255u),float((D.r>>8)&255u),float((D.r>>16)&255u),float(D.r>>24))/255.;
      if((banderas&1)==1){                              // vista de primera persona: la cabeza y el cuello de la ropa se recogen en el pecho
        float c=0.; for(int j=0;j<4;j++) if(B[j]==5||B[j]==4) c+=W[j];
        if(c>.3||p.y>1.27&&abs(p.x)<.165){ p=vec3(p.x*.25,1.27,-.04); B=ivec4(3); W=vec4(1.,0.,0.,0.); }
      }
      int f0=int(iA.x+.5), f1=int(iA.y+.5); float mz=iA.z; int m=4;
      if(nivel==2){ if(mz>.5) f0=f1; mz=0.; m=2; W.xy/=max(W.x+W.y,.01); }
      vec4 X=vec4(0.), Y=X, Z=X;
      for(int j=0;j<m;j++){ if(W[j]<.004) continue;
        X+=hilo(B[j],0,f0)*W[j]*(1.-mz); Y+=hilo(B[j],1,f0)*W[j]*(1.-mz); Z+=hilo(B[j],2,f0)*W[j]*(1.-mz);
        if(mz>.004){ X+=hilo(B[j],0,f1)*W[j]*mz; Y+=hilo(B[j],1,f1)*W[j]*mz; Z+=hilo(B[j],2,f1)*W[j]*mz; } }
      P=vec3(dot(X,vec4(p,1.)),dot(Y,vec4(p,1.)),dot(Z,vec4(p,1.)))*iP.w; N=vec3(dot(X.xyz,n),dot(Y.xyz,n),dot(Z.xyz,n));
      if(nivel<2&&abs(mirada)>.02){                     // el cuello acompaña y la cabeza completa el giro
        float k=0.; for(int j=0;j<4;j++) k+=B[j]==5?W[j]:B[j]==4?W[j]*.4:0.;
        if(k>.01){
          vec4 q=vec4(0.,1.47,-.02,1.); vec2 o=vec2(dot(hilo(4,0,f0),q),dot(hilo(4,2,f0),q));
          if(mz>.004) o=mix(o,vec2(dot(hilo(4,0,f1),q),dot(hilo(4,2,f1),q)),mz);
          o*=iP.w; float c=cos(mirada*k), s=sin(mirada*k); vec2 a=P.xz-o;
          P.xz=o+vec2(a.x*c+a.y*s,a.y*c-a.x*s); N.xz=vec2(N.x*c+N.z*s,N.z*c-N.x*s);
        }
      }
      vAl=P.y;
      #ifdef TRAS_VIDRIO
      { float c=cos(iR.z), s=sin(iR.z), z=uSol.x*iR.x+uSol.z*iR.y; vLo=P+iV.xyz; vSe=vec4(uSol.x*iR.y-uSol.z*iR.x,uSol.y*c+z*s,z*c-uSol.y*s,iV.w); }
      #endif
      if((banderas&2)==2){                              // en un vehículo gira con él: ladeo y cabeceo
        float c=cos(iR.w), s=sin(iR.w); P=vec3(P.x*c-P.y*s,P.x*s+P.y*c,P.z); N=vec3(N.x*c-N.y*s,N.x*s+N.y*c,N.z);
        c=cos(iR.z); s=sin(iR.z); P=vec3(P.x,P.y*c-P.z*s,P.y*s+P.z*c); N=vec3(N.x,N.y*c-N.z*s,N.y*s+N.z*c); vAl=1.;
      } else if((banderas&4)==0) P.y+=(P.z*iR.z+P.x*iR.w)*(1.-clamp(P.y/.95,0.,1.));  // cada pie se apoya en la pendiente
      P=iP.xyz+vec3(P.x*iR.y+P.z*iR.x,P.y,-P.x*iR.x+P.z*iR.y); N=normalize(vec3(N.x*iR.y+N.z*iR.x,N.y,-N.x*iR.x+N.z*iR.y));
    }`;
  const CON_SOL = () => THREE.ShaderChunk.lights_fragment_begin.replace('directLight.color *= sh;', 'directLight.color *= sh; gSol = sh;');
  let unif = null;
  function uniformes() {
    const U = ciudad.U;
    return unif || (unif = {
      tVer: { value: tex.ver }, tInd: { value: tex.ind }, tPose: { value: tex.pose }, tViva: { value: tex.viva }, tPiel: { value: tex.piel }, uAcc: { value: CAPAS - 1 }, uCorte: { value: .06 },
      uNoche: U.uNoche, uMojado: U.uMojado, uMapa: U.uMapa || { value: null }, uCaja: U.uCaja || { value: new THREE.Vector2(1, 1) }, uSol: U.uSol, uPant: { value: new THREE.Vector2(1, 1) }, uFuerza: { value: 0 }, uCab: { value: Array.from({ length: 24 }, () => new THREE.Vector4()) },
    });
  }
  // Interior de los vehículos (cabinas.js): se resuelve aparte y corto, sin las luces completas. Va antes de lo que es solo de personas
  const GLSL_INTERIOR = `
    varying vec3 vLo; flat varying vec4 vSe; uniform vec3 uSol; uniform vec4 uCab[24];
    // ¿Entra el sol hasta aquí? Se sigue el rayo: lo tapan el techo y, de la cintura para abajo, las puertas
    float rayoSol(vec3 p){
      if(vSe.y<.02) return 0.;
      int k=int(vSe.w+.5)*2; vec4 T=uCab[k], V=uCab[k+1]; vec2 r=vSe.xz/vSe.y, a=p.xz+r*max(T.w-p.y,0.), b=p.xz+r*max(V.w-p.y,0.);
      float techo=smoothstep(-.02,.05,min(T.x-abs(a.x),min(a.y-T.y,T.z-a.y))), vano=smoothstep(-.02,.05,min(V.x-abs(b.x),min(b.y-V.y,V.z-b.y)));
      return (1.-techo)*vano; }
    float sombraSol(){
      float s=1.;
      #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 1
      vec3 q=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w, p=vDirectionalShadowCoord[1].xyz/vDirectionalShadowCoord[1].w;
      if(max(abs(q.x-.5),abs(q.y-.5))<.47) s=texture2DCompare(directionalShadowMap[0],q.xy,q.z-.0004);
      else if(max(abs(p.x-.5),abs(p.y-.5))<.47) s=texture2DCompare(directionalShadowMap[1],p.xy,p.z-.0004);
      #endif
      return s; }
    bool enBus(){ float t=floor(vSe.w+.5); return t==5.||t==6.||t==9.; }
    vec3 lampara(){ return enBus()?vec3(.80,.92,1.)*.34*uNoche:vec3(0.); } // los buses llevan la luz de adentro prendida
    float onda(float x){ float i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(fract(sin(i*91.7)*437.5),fract(sin((i+1.)*91.7)*437.5),f); }
    vec3 interior(float tp){
      vec3 n=normalize(vNm), v=normalize(vMu-cameraPosition), cielo=vec3(.5), claro=cielo, sol=vec3(0.), a, sale;
      #ifdef ENVMAP_TYPE_CUBE_UV
      cielo=textureCubeUV(envMap,vec3(0.,1.,0.),1.).rgb*envMapIntensity;
      #endif
      #if NUM_DIR_LIGHTS > 0
      sol=directionalLights[0].color;
      #endif
      vec3 calle=vec3(1.,.80,.55)*max(texture2D(uMapa,vMu.xz/uCaja*.5+.5).r,.07)*uNoche;
      if(abs(tp-13.)<.5){                             // lo que se alcanza a ver por la ventana del otro lado: calzada, fachadas y cielo, sin detalle
        #ifdef ENVMAP_TYPE_CUBE_UV
        claro=textureCubeUV(envMap,normalize(v+vec3(0.,.06,0.)),.2).rgb*envMapIntensity;
        #endif
        float az=atan(v.x,v.z)*3.+dot(vMu.xz,vec2(.021,.017)), alto=.10+.34*onda(az), sh=.35+.65*sombraSol();
        vec3 tono=mix(vec3(.42,.39,.35),vec3(.26,.17,.12),smoothstep(.55,.72,onda(az*2.1+4.))); // fachada clara, ladrillo o follaje
        tono=mix(tono,vec3(.115,.135,.085),smoothstep(.60,.78,onda(az*3.1+31.))*smoothstep(alto+.02,alto-.10,v.y));
        float pisos=abs(fract(v.y/max(length(v.xz),.2)*8.)-.5), vanos=abs(fract(az*3.7)-.5);
        tono*=1.-.42*smoothstep(.14,.26,pisos)*smoothstep(.12,.24,vanos);
        vec3 muro=(cielo+sol*.22*sh)*tono*(.8+.4*onda(az*4.3+9.)), piso=(cielo+sol*max(uSol.y,0.)*sh)*vec3(.115,.115,.12);
        a=mix(piso+calle*.10,mix(muro+calle*.14,claro,smoothstep(alto-.03,alto+.03,v.y)),smoothstep(-.09,.0,v.y));
        sale=a*.58*smoothstep(.0,.07,min(vPu.y,1.-vPu.y)); // el marco queda oscuro
      } else {
      float h=vLo.y-uCab[int(vSe.w+.5)*2+1].w, claridad=mix(.09,.42,smoothstep(-.55,.25,h));
      if(tp<10.5){ // tela o cuero, con el panel del centro más claro y sus costuras
        float u=abs(vPu.x-.5), c=smoothstep(.012,.0,abs(u-.30));
        a=vTi*(u<.30?1.12+.10*sin(vPu.y*44.):.92)*(1.-.5*c);
      } else if(tp<11.5) a=vec3(.030,.031,.034);
      else if(tp<12.5) a=vec3(.30,.29,.27);
      else if(tp<14.5) a=vec3(.62);
      else a=enBus()?vec3(.46,.31,.03):vec3(.20);
      vec3 luz=cielo*claridad*(.72+.28*n.y)+sol*max(dot(n,uSol),0.)*rayoSol(vLo)*sombraSol()*.55+calle*claridad*1.6+lampara()*(.75+.25*n.y);
      sale=a*luz+(abs(tp-14.)<.5?vec3(.85,.95,1.)*uNoche*1.1:vec3(0.));
      }
      return sale;
    }
    void main() {`;
  function interior(s) {
    s.fragmentShader = s.fragmentShader.replace('void main() {', GLSL_INTERIOR).replace('#include <map_fragment>', `
          if(vPu.w>9.5){
            if(vVe>.01&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<vVe) discard;
            gl_FragColor=vec4(interior(floor(vPu.w+.5))*.46,1.); return; }
          #include <map_fragment>`);
  }
  function creaMaterial(trasVidrio) {
    const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, side: trasVidrio ? THREE.FrontSide : THREE.DoubleSide });
    if (trasVidrio) {
      // el vidrio de los vehículos deja en el destino cuánto tapa (movimiento.js); aquí se completa con quien va detrás de él
      Object.assign(m, { transparent: true, depthWrite: false, depthFunc: THREE.GreaterDepth, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneMinusDstAlphaFactor, blendDst: THREE.DstAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.ZeroFactor });
      m.defines.TRAS_VIDRIO = 1;
    } else m.alphaToCoverage = true;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, uniformes());
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + GLSL_PERSONA)
        .replace('#include <beginnormal_vertex>', 'vec3 pPos, objectNormal; persona(pPos,objectNormal); vMu=pPos; vNm=objectNormal;')
        .replace('#include <begin_vertex>', 'vec3 transformed=pPos;');
      if (trasVidrio) interior(s);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec4 vPu; varying vec3 vTi, vMu, vNm; varying float vAl, vVe; uniform highp sampler2DArray tPiel; uniform sampler2D uMapa; uniform vec2 uCaja; uniform float uNoche, uMojado, uCorte;
        float gSol=1., gPiel=0., gPelo=0.;`)
        .replace('#include <map_fragment>', `
          if(vVe>.01&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<vVe) discard; // aparece por puntos
          vec4 tx=texture(tPiel,vPu.xyz); float tp=floor(vPu.w+.5), rug=.88;
          if(abs(tp-5.)<.5) tx=vec4(vec3(.018),1.);     // el timón
          if(tp>5.5) tx.rgb*=mix(vec3(1.),tp<6.5?vec3(.93,.93,.90):tp<7.5?vec3(.045,.045,.05):tp<8.5?vec3(.50,.035,.03):vec3(.21,.22,.235),smoothstep(.7,.95,tx.a)); // casco de moto: el alfa marca lo pintado
          gPiel=tp<.5?smoothstep(.25,.75,tx.a):0.; gPelo=abs(tp-1.)<.5&&vPu.z<${CAPAS - 1}.-.5?1.:0.;
          if(abs(tp-1.)<.5){ float a=(tx.a-.4)/max(fwidth(tx.a),.22)+.5; if(a<uCorte) discard; diffuseColor.a=clamp(a,0.,1.); }
          if(abs(tp-4.)<.5&&tx.a<.35) discard;
          diffuseColor.rgb=tp<.5?tx.rgb*mix(vTi,vec3(1.),gPiel):tx.rgb;
          rug=mix(rug,.56,gPiel); if(gPelo>.5) rug=.9; if(abs(tp-2.)<.5) rug=.14; if(tp>2.5) rug=.36; if(tp>5.5) rug=mix(.16,mix(.7,.27,smoothstep(.7,.95,tx.a)),smoothstep(.2,.4,tx.a));
          float moja=uMojado*(1.-gPiel)*smoothstep(-.25,.65,vNm.y); diffuseColor.rgb*=1.-.34*moja; rug=mix(rug,.42,moja*.7);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rug;')
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif(gPelo>.5) normal=normalize(vNormal);')
        .replace('#include <lights_fragment_begin>', trasVidrio ? CON_SOL().replace('directLight.color *= sh; gSol', 'sh *= rayoSol(vLo) * .75; directLight.color *= sh; gSol') : CON_SOL())
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          // piel: la luz entra un poco y suaviza el borde de la sombra; abajo y entre la ropa llega menos cielo
          #if NUM_DIR_LIGHTS > 0
          { float nl=dot(geometry.normal,directionalLights[0].direction), w=clamp((nl+.4)/1.4,0.,1.)-clamp(nl,0.,1.);
            reflectedLight.directDiffuse+=gPiel*gSol*w*directionalLights[0].color*diffuseColor.rgb*vec3(.23,.085,.05); }
          #endif
          { float ao=mix(.58,1.,smoothstep(-.05,1.05,vAl))*mix(.74,1.,smoothstep(-.9,.35,vNm.y)); reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=ao*ao*(gPelo>.5?.3:.8); }
          reflectedLight.directSpecular*=gPelo>.5?.12:tp<1.5?mix(mix(.25,1.,moja),.6,gPiel):1.; // a contraluz, la tela y las láminas del pelo se veían como placas grises`)
        .replace('#include <emissivemap_fragment>', `
          float lz=max(texture2D(uMapa,vMu.xz/uCaja*.5+.5).r,.07)*(.46+.54*normalize(vNm).y);
          totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.55)*max(lz,.03)*uNoche*2.6;`)
        .replace('#include <output_fragment>', trasVidrio ? 'gl_FragColor=vec4((outgoingLight+diffuseColor.rgb*lampara())*.46,1.);' : 'gl_FragColor=vec4(outgoingLight,diffuseColor.a);');
      if (trasVidrio) s.fragmentShader = s.fragmentShader.replace('fwidth(tx.a)', '.22').replace('a<uCorte', 'a<.5').replace('uNoche*2.6', 'uNoche*1.2').replace('reflectedLight.indirectDiffuse*=ao;', 'ao*=.62; reflectedLight.indirectDiffuse*=ao;');
    };
    m.customProgramCacheKey = () => 'persona' + !!trasVidrio;
    return m;
  }
  // La silueta, aplastada sobre el piso en la dirección del sol. Todos los triángulos de una persona dan la misma profundidad: nada se oscurece dos veces.
  function creaMaterialSombra() {
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthFunc: THREE.LessDepth });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, uniformes());
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uSol; flat varying vec4 vPlano; varying float vLargo;\n' + GLSL_PERSONA)
        .replace('#include <beginnormal_vertex>', `vec3 pPos, objectNormal; persona(pPos,objectNormal);
          vec3 o=iP.xyz+vec3(0.,.018,0.), nP=normalize(vec3(-(iR.x*iR.z+iR.y*iR.w),1.,-(iR.y*iR.z-iR.x*iR.w))), sl=normalize(vec3(uSol.x,max(uSol.y,.24),uSol.z));
          pPos-=sl*max(dot(nP,pPos-o),0.)/dot(nP,sl); vLargo=length(pPos-o); objectNormal=nP; vMu=pPos; vNm=nP;
          vec3 nV=mat3(viewMatrix)*nP; vPlano=vec4(nV,dot(nV,(viewMatrix*vec4(o,1.)).xyz));`)
        .replace('#include <begin_vertex>', 'vec3 transformed=pPos;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform mat4 projectionMatrix; uniform vec2 uPant; uniform float uFuerza; flat varying vec4 vPlano; varying float vLargo; float gSol=1.;')
        .replace('#include <lights_fragment_begin>', CON_SOL())
        .replace('#include <output_fragment>', `
          vec3 r=vec3((gl_FragCoord.xy/uPant*2.-1.)/vec2(projectionMatrix[0][0],projectionMatrix[1][1]),-1.); float t=vPlano.w/dot(vPlano.xyz,r)*.9985;
          gl_FragDepth=clamp((projectionMatrix[3][2]-projectionMatrix[2][2]*t)/t*.5+.5,0.,1.);
          gl_FragColor=vec4(0.,0.,0.,uFuerza*gSol*(1.-.45*smoothstep(.4,3.,vLargo)));`);
    };
    m.customProgramCacheKey = () => 'personaSombra';
    return m;
  }

  // ================================================================ texturas propias
  // three no sabe escribir por partes una textura de enteros ni una de capas: se crean aquí y se le entregan hechas
  function presta(t, clase) {
    const T = new clase(), p = ren.properties.get(T);
    p.__webglTexture = t;
    p.__webglInit = true;
    return T;
  }
  function creaTexturas() {
    gl = ren.getContext();
    for (let i = 0; i < 9 && gl.getError(); i++); // un error anterior de otra parte no es de estas texturas: dejaba la ciudad sin gente
    const suelta = (tipo, w, h, formato, capas, niveles = 1) => {
      const t = gl.createTexture();
      ren.state.activeTexture(gl.TEXTURE0);
      ren.state.bindTexture(tipo, t);
      if (capas) gl.texStorage3D(tipo, niveles, formato, w, h, capas); else gl.texStorage2D(tipo, 1, formato, w, h);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(tipo, k, gl.CLAMP_TO_EDGE);
      gl.texParameteri(tipo, gl.TEXTURE_MIN_FILTER, capas ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST);
      gl.texParameteri(tipo, gl.TEXTURE_MAG_FILTER, capas ? gl.LINEAR : gl.NEAREST);
      return t;
    };
    const T2 = gl.TEXTURE_2D, L = poco ? 256 : 512, n = { ver: suelta(T2, ANCHOV, ALTOV + cabinas.FILAS_V, gl.RGBA32UI), ind: suelta(T2, ANCHOI, ALTOI + cabinas.FILAS_I, gl.R16UI), pose: suelta(T2, 144, ALTOP, gl.RGBA32F), piel: suelta(gl.TEXTURE_2D_ARRAY, L, L * 2, gl.SRGB8_ALPHA8, CAPAS, Math.log2(L * 2) + 1) };
    const an = gl.getExtension('EXT_texture_filter_anisotropic');
    if (an) gl.texParameterf(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(poco ? 2 : 4, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    const e = gl.getError();
    if (e) throw new Error('texturas de personas: ' + e);
    const viva = new THREE.DataTexture(new Float32Array(72 * (VIVAS + FIJAS) * 4), 72, VIVAS + FIJAS, THREE.RGBAFormat, THREE.FloatType);
    viva.needsUpdate = true;
    tex = { n, L, viva, ver: presta(n.ver, THREE.Texture), ind: presta(n.ind, THREE.Texture), pose: presta(n.pose, THREE.Texture), piel: presta(n.piel, THREE.DataArrayTexture), filaV: 0, filaI: 0, capa: 0 };
  }
  function escribe(tipo, t, alinea, f) {
    ren.state.activeTexture(gl.TEXTURE0);
    ren.state.bindTexture(tipo, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, alinea);
    f();
  }
  // Niveles reducidos de una sola capa. generateMipmap sobre la matriz rehace las de todas las personas y trababa la imagen con cada una que llegaba
  let taller = null;
  function reduce(c) {
    const T2 = gl.TEXTURE_2D, L = tex.L, n = Math.log2(L * 2);
    if (!taller) {
      taller = { t: gl.createTexture(), a: gl.createFramebuffer(), b: gl.createFramebuffer() };
      ren.state.activeTexture(gl.TEXTURE0);
      ren.state.bindTexture(T2, taller.t);
      gl.texStorage2D(T2, n + 1, gl.SRGB8_ALPHA8, L, L * 2);
      gl.texParameteri(T2, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST);
    }
    const antes = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
    ren.state.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, taller.a);
    gl.framebufferTextureLayer(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex.n.piel, 0, c);
    ren.state.bindTexture(T2, taller.t);
    gl.copyTexSubImage2D(T2, 0, 0, 0, 0, 0, L, L * 2);
    gl.generateMipmap(T2);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, taller.b);
    ren.state.bindTexture(gl.TEXTURE_2D_ARRAY, tex.n.piel);
    for (let k = 1; k <= n; k++) {
      gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, T2, taller.t, k);
      gl.copyTexSubImage3D(gl.TEXTURE_2D_ARRAY, k, 0, 0, c, 0, 0, Math.max(1, L >> k), Math.max(1, L * 2 >> k));
    }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, antes);
  }
  // Reserva renglones completos y devuelve el número del primer vértice o índice
  function guardaIndices(I) {
    const h = Math.ceil(I.length / ANCHOI), fila = tex.filaI;
    if (fila + h > ALTOI) return null;
    const d = new Uint16Array(h * ANCHOI);
    d.set(I);
    escribe(gl.TEXTURE_2D, tex.n.ind, 2, () => gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, fila, ANCHOI, h, gl.RED_INTEGER, gl.UNSIGNED_SHORT, d));
    tex.filaI += h;
    return { o: fila * ANCHOI, n: I.length };
  }

  // ================================================================ personas en memoria
  const guion = src => new Promise((si, no) => { const s = document.createElement('script'); s.src = src; s.onload = si; s.onerror = () => no(new Error('no llegó ' + src)); document.head.append(s); });
  const pedidos = {}, listas = {}, capas = {};
  // Malla (una vez) y textura (una vez) de una clave
  async function trae(clave) {
    if (!PERSONAS.recibidas[clave]) await guion(`datos/personas-${clave}.js`);
    await respira();
    return listas[clave] || (listas[clave] = PERSONAS.malla(PERSONAS.recibidas[clave]));
  }
  async function traeCapa(clave) {
    if (capas[clave] !== undefined) return capas[clave];
    const img = new Image();
    img.src = `img/personas/${clave}${tex.L === 256 ? '_256' : ''}.webp`;
    await img.decode();
    await respira();
    const acc = clave === 'accesorios', c = acc ? CAPAS - 1 : tex.capa++, L = tex.L, w = img.naturalWidth, h = img.naturalHeight;
    if (c >= CAPAS - 1 && !acc) throw new Error('sin capas');
    let fuente = img;
    if (w !== L) { const l = document.createElement('canvas'); l.width = L; l.height = L * h / w; l.getContext('2d').drawImage(img, 0, 0, l.width, l.height); fuente = l; }
    escribe(gl.TEXTURE_2D_ARRAY, tex.n.piel, 4, () => {
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, c, L, L * h / w, 1, gl.RGBA, gl.UNSIGNED_BYTE, fuente);
    });
    await respira();
    reduce(c);
    return capas[clave] = c;
  }
  // Acoples: qué lleva puesto cada quien. obra: casco y chaleco; moto: casco integral
  const PIEZAS = { obra: (k, s) => ['casco_' + s, 'chaleco_' + k], chaleco: k => ['chaleco_' + k], moto: (k, s) => ['moto_' + s], motochaleco: (k, s) => ['moto_' + s, 'chaleco_' + k], bici: k => ['chaleco_' + k], puno: () => [] };
  const COLOR_CASCO = { sara: 0, andres: 1, laura: 2, mateo: 3, mensajero: 1 }; // blanco, negro, rojo, gris
  const CUPO = { obra: 'obra', moto: 'moto', motochaleco: 'moto', bici: 'obra' };
  // Pide una persona: 'sara', 'sara+obra'. Devuelve su ficha cuando ya está en la tarjeta gráfica
  function pide(nombre, conVidrio) {
    const p = pedidos[nombre] || (pedidos[nombre] = arma(nombre).catch(e => { console.warn('Persona no disponible:', nombre, e.message); return null; }));
    return conVidrio ? p.then(t => { if (t && !t.vidrio) ordena(t); return t; }) : p;
  }
  // El timón viaja con quien maneja: cuelga del hueso 19, la punta del pie izquierdo, que dentro del vehículo no se ve
  const TIMON = 19, RADIO = .175;
  const aro = (() => {
    const pos = [], nor = [], I = [], pon = (x, y, z, a, b, c) => { pos.push(Math.round(x * 16384), Math.round(y * 16384), Math.round(z * 16384), 0); nor.push(Math.round(a * 127), Math.round(b * 127), Math.round(c * 127), 5); return pos.length / 4 - 1; };
    for (let i = 0; i < 18; i++) for (let j = 0; j < 5; j++) {
      const a = i / 18 * 6.28319, b = j / 5 * 6.28319, c = Math.cos(b), r = RADIO + .015 * c, q = i * 5 + j, w = ((i + 1) % 18) * 5 + j, e = (j + 1) % 5 - j;
      pon(Math.cos(a) * r, Math.sin(a) * r, .015 * Math.sin(b), Math.cos(a) * c, Math.sin(a) * c, Math.sin(b));
      I.push(q, w, w + e, q, w + e, q + e);
    }
    for (const [w, h, d] of [[RADIO, .016, .008], [.055, .042, .02]]) for (const [n, u, v] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (const l of [1, -1]) {
      const k = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const p = [0, 0, 0], N = [0, 0, 0]; p[n] = N[n] = l; p[u] = a; p[v] = b; return pon(p[0] * w, p[1] * h, p[2] * d, ...N); });
      I.push(...(l > 0 ? [k[0], k[1], k[2], k[0], k[2], k[3]] : [k[0], k[2], k[1], k[0], k[3], k[2]]));
    }
    const n = pos.length / 4, hueso = new Uint8Array(n * 4).fill(TIMON), peso = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) peso[i * 4] = 255;
    return { n, pos, nor, uv: new Uint16Array(n * 2), hueso, peso, I };
  })();
  function ponTimon(S, o, x, y, z, k, inclina, giro) {
    const c = Math.cos(inclina), s = Math.sin(inclina), a = Math.cos(giro) * k, b = Math.sin(giro) * k;
    S.set([a, -b, 0, x, b * c, a * c, -s * k, y, b * s, a * s, c * k, z], o + TIMON * 12);
  }
  // Talón, bola y punta de cada zapato, en el espacio de su hueso (el pie para el talón, los dedos para lo demás)
  const suelas = (m, e) => m.suelas || (m.suelas = [18, 22].map(h => {
    const I = PERSONAS.esq[e].inv, l = [], en = (b, p) => [0, 4, 8].map(r => I[b * 12 + r] * p[0] + I[b * 12 + r + 1] * p[1] + I[b * 12 + r + 2] * p[2] + I[b * 12 + r + 3]);
    for (let i = 0; i < m.n; i++) {
      let w = 0;
      for (let j = 0; j < 4; j++) { const b = m.hueso[i * 4 + j]; if (b === h || b === h + 1) w += m.peso[i * 4 + j]; }
      if (w > 200 && m.pos[i * 4 + 1] < 330) l.push([m.pos[i * 4] / 16384, 0, m.pos[i * 4 + 2] / 16384]);
    }
    l.sort((a, b) => a[2] - b[2]);
    const a = l[0] || [h === 18 ? .12 : -.12, 0, -.09], b = l[l.length - 1] || [a[0], 0, .13];
    return [en(h, a), en(h + 1, [(a[0] + b[0]) / 2, 0, a[2] + (b[2] - a[2]) * .7]), en(h + 1, b)];
  }));
  // ---- puño. Los cuatro dedos cuelgan de un solo hueso y la malla los trae casi rectos: para rodear un tubo se doblan aquí, una vez por persona,
  // en dos articulaciones más; el pulgar, que va pegado a la mano, pasa por debajo y cierra. Todo en el marco de la mano: x hacia los dedos, y hacia la palma, z a lo largo del tubo.
  // TUBO: por dónde pasa el eje de lo que se agarra y cuánto gira el nudillo
  const TUBO = { f: { x: .084, y: .0325, c: .7 }, m: { x: .082, y: .0365, c: .7 } }, GRUESO = .0175;
  TUBO.n = TUBO.f;
  // Ejes de los dedos dentro de la mano, con el nudillo ya cerrado
  function ejesDedos(e, b) {
    const I = PERSONAS.esq[e].inv, c = Math.cos(TUBO[e].c), s = Math.sin(TUBO[e].c), en = k => [0, 1, 2].map(i => [0, 1, 2].reduce((v, j) => v + I[b * 12 + i * 4 + j] * I[b * 12 + 12 + k * 4 + j], 0));
    return [0, 1].map(en).map(([x, y, z]) => [x * c - y * s, x * s + y * c, z]);
  }
  async function empuna(m, e) {
    if (m.puno) return m.puno;
    const I = PERSONAS.esq[e].inv, L = PERSONAS.esq[e].loc, T = TUBO[e], pos = m.pos.slice(), nor = m.nor.slice(), toca = [];
    let pulgar = null;
    const entra = (b, v, w) => [0, 4, 8].map(r => I[b * 12 + r] * v[0] + I[b * 12 + r + 1] * v[1] + I[b * 12 + r + 2] * v[2] + (w ? I[b * 12 + r + 3] : 0));
    const sale = (b, v, w) => { const q = w ? v.map((a, c) => a - I[b * 12 + c * 4 + 3]) : v; return [0, 1, 2].map(c => I[b * 12 + c] * q[0] + I[b * 12 + 4 + c] * q[1] + I[b * 12 + 8 + c] * q[2]); };
    const rota = (v, a, p) => { const c = Math.cos(a), s = Math.sin(a), x = v[0] - p[0], y = v[1] - p[1]; return [p[0] + x * c - y * s, p[1] + x * s + y * c, v[2]]; }, CERO = [0, 0], CERO3 = [0, 0, 0], TOPE2 = (GRUESO + .0006) ** 2;
    const lejos = v => Math.hypot(v[0] - T.x, v[1] - T.y);
    for (const b of [9, 14]) {
      const g = b === 9 ? 1 : -1, V = [], K = [0, 1, 2].map(c => L[(b + 1) * 3 + c]);
      for (let i = 0; i < m.n; i++) {
        let h = 0, d = 0;
        for (let j = 0; j < 4; j++) { if (m.hueso[i * 4 + j] === b) h += m.peso[i * 4 + j]; if (m.hueso[i * 4 + j] === b + 1) d += m.peso[i * 4 + j]; }
        if (h + d < 200) continue;
        const p = [0, 1, 2].map(c => m.pos[i * 4 + c] / 16384);
        V.push({ i, d: d / 255, q: entra(b, p, 1), f: entra(b + 1, p, 1), k: `${m.pos[i * 4]},${m.pos[i * 4 + 1]},${m.pos[i * 4 + 2]}` });
      }
      // la malla de la mano como red, con las costuras de la textura unidas
      const de = new Map(), nudos = [], red = [];
      for (const v of V) { if (!de.has(v.k)) { de.set(v.k, nudos.length); nudos.push(v); red.push([]); } v.u = de.get(v.k); }
      const por = new Map(V.map(v => [v.i, v])), N = m.indice[0];
      for (let t = 0; t < N.length; t += 3) for (let c = 0; c < 3; c++) { const p = por.get(N[t + c]), q = por.get(N[t + (c + 1) % 3]); if (p && q) { red[p.u].push(q.u); red[q.u].push(p.u); } }
      // dedos: pasada la palma son trozos sueltos de esa red; lo que queda antes va con el dedo más cercano
      const fuera = nudos.map(v => v.d > .5 && v.f[0] > .024), dedo = nudos.map(() => -1), dedos = [];
      nudos.forEach((v, n) => {
        if (!fuera[n] || dedo[n] >= 0) return;
        const l = [n];
        dedo[n] = dedos.length;
        for (let k = 0; k < l.length; k++) for (const q of red[l[k]]) if (fuera[q] && dedo[q] < 0) { dedo[q] = dedo[n]; l.push(q); }
        dedos.push(l.reduce((s, q) => s + nudos[q].f[2], 0) / l.length);
      });
      nudos.forEach((v, n) => { if (v.d > .5 && dedo[n] < 0) dedo[n] = dedos.reduce((a, z, k) => Math.abs(z - v.f[2]) < Math.abs(dedos[a] - v.f[2]) ? k : a, 0); });
      const R0 = rota(entra(b, sale(b + 1, CERO3, 1), 1), T.c, K), Rx = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(u => rota(entra(b, sale(b + 1, u)), T.c, CERO));
      const roza = f => { const x = R0[0] + Rx[0][0] * f[0] + Rx[1][0] * f[1] + Rx[2][0] * f[2] - T.x, y = R0[1] + Rx[0][1] * f[0] + Rx[1][1] * f[1] + Rx[2][1] * f[2] - T.y; return x * x + y * y < TOPE2; };
      for (let n = 0; n < dedos.length; n++) {
        const F = V.filter(v => v.d > .5 && dedo[v.u] === n);
        if (F.length < 5) continue;
        const l = Math.max(...F.map(v => v.f[0])), J = [l * .44, l * .73], M = J.map(j => { const c = F.filter(v => Math.abs(v.f[0] - j) < .012); return [j, c.reduce((s, v) => s + v.f[1], 0) / (c.length || 1)]; }), A = [0, 0, 0];
        J.unshift(.006); M.unshift(CERO);
        const dobla = f => { let a = 0; for (let q = 2; q >= 0; q--) { const k = A[q] * suaveza(J[q] - .007, J[q] + .007, f[0]); f = rota(f, k, M[q]); a += k; } return [f, a]; };
        for (let q = 0; q < 3; q++) { // cada falange cierra hasta tocar
          const tramo = F.filter(v => v.f[0] > J[q] + .004 && (q > 1 || v.f[0] < J[q + 1] + .004));
          A[q] = [-.7, 0, 0][q];
          for (let a = A[q] + .05; a <= [.5, 1.8, 1.4][q]; a += .05) { const de = A[q]; A[q] = a; if (tramo.some(v => roza(dobla(v.f)[0]))) { A[q] = de; break; } }
        }
        for (const v of F) { const [f, a] = dobla(v.f); v.n = [b + 1, f, a]; }
      }
      // pulgar: lo que queda a menos de 6 cm de su punta, caminando por la malla
      const punta = nudos.reduce((a, v, n) => v.d < .1 && v.q[2] * g < -.028 && v.q[1] > .022 && (a < 0 || v.q[0] > nudos[a].q[0]) ? n : a, -1);
      if (punta < 0) continue;
      const D = nudos.map(() => 1), pila = [punta], mide = .055 / (nudos[punta].q[0] - .048); // cada pulgar con su largo
      D[punta] = 0;
      while (pila.length) { const a = pila.shift(); for (const q of red[a]) { const d = D[a] + largo(resta(nudos[a].q, nudos[q].q)) * mide; if (d < D[q] - 1e-6 && d < .075) { D[q] = d; pila.push(q); } } }
      const P = V.filter(v => v.d < .5 && D[v.u] < .066), medio = (a, z) => { const c = P.filter(v => D[v.u] >= a && D[v.u] <= z), n = c.length || 1; return [0, 1].map(k => c.reduce((s, v) => s + v.q[k], 0) / n); }, M = [medio(.044, .058), medio(.022, .032)], A = [0, 0];
      const dobla = v => { const d = D[v.u], k = [A[0] * (1 - suaveza(.040, .062, d)), A[1] * (1 - suaveza(.020, .034, d))]; return [rota(rota(v.q, k[1], M[1]), k[0], M[0]), k[0] + k[1]]; };
      const C = nudos.map((v, n) => n).filter(n => D[n] < .046), filo = C.flatMap(a => red[a].filter(b => b > a && D[b] < .056).map(b => [nudos[a], nudos[b]])), hondo = v => Math.max(0, GRUESO + .0006 - lejos(v));
      let mejor = -9;
      if (!pulgar) for (A[0] = .3; A[0] < 1.6; A[0] += .15) for (A[1] = -1.35; A[1] <= 0; A[1] += .15) { // el que más lo rodea sin meterse en el tubo
        const p = dobla(nudos[punta])[0], hacia = Math.atan2(p[1] - T.y, T.x - p[0]);
        let choque = hacia < 0 ? 1 : 0;
        const ya = new Map(C.map(n => [nudos[n], dobla(nudos[n])[0]]));
        for (const v of ya.values()) choque = Math.max(choque, hondo(v));
        for (const [a, b] of filo) { const p = ya.get(a), q = ya.get(b) || dobla(b)[0]; choque = Math.max(choque, hondo([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2])); }
        const n = hacia - choque * 900 - Math.abs(lejos(p) - GRUESO - .008) * 40 - (A[0] - A[1]) * .05;
        if (n > mejor) { mejor = n; pulgar = [...A]; }
      }
      A[0] = pulgar[0]; A[1] = pulgar[1]; // las dos manos son iguales
      for (const v of P) { const [q, a] = dobla(v); if (a) v.n = [b, q, a]; }
      for (const v of V) if (v.n) {
        const [h, q, a] = v.n, i = v.i * 4, p = sale(h, q, 1), n = sale(h, rota(entra(h, [nor[i], nor[i + 1], nor[i + 2]]), a, CERO));
        if (!a) continue;
        for (let c = 0; c < 3; c++) { pos[i + c] = Math.round(p[c] * 16384); nor[i + c] = Math.max(-127, Math.min(127, Math.round(n[c]))); }
        toca.push(v.i);
      }
      await respira();
    }
    return m.puno = { ...m, pos, nor, toca: toca.sort((a, b) => a - b), puno: null };
  }
  // ---- pelo: son láminas planas y cada una tomaba la luz por su cuenta. Aquí miran hacia afuera de la cabeza, como un volumen
  function peina(m, e, N) {
    const I = PERSONAS.esq[e].inv, C = [0, 1, 2].map(c => -(I[60 + c] * I[63] + I[64 + c] * I[67] + I[68 + c] * I[71])), S = N.slice();
    C[1] += .092; C[2] += .022;
    for (let i = 0; i < N.length; i += 4) {
      if ((m.nor[i + 3] & 15) !== 1) continue;
      const y = m.pos[i + 1] / 16384, d = unidad([m.pos[i] / 16384 - C[0], y - Math.min(C[1], y), m.pos[i + 2] / 16384 - C[2]]), g = N[i] * d[0] + N[i + 1] * d[1] + N[i + 2] * d[2] < 0 ? -1 : 1;
      const n = unidad([0, 1, 2].map(c => N[i + c] / 127 * g * .28 + d[c] * .72));
      for (let c = 0; c < 3; c++) S[i + c] = Math.round(n[c] * 127);
    }
    return S;
  }
  // La ropa que queda bajo el chaleco se mueve con él: así no asoma al sentarse
  function bajoChaleco(m, v) {
    const hueso = m.hueso.slice(), peso = m.peso.slice(), pos = m.pos.slice(), n = v.n;
    let bajo = 1e9;
    for (let j = 0; j < n; j++) bajo = Math.min(bajo, v.pos[j * 4 + 1]);
    for (let i = 0; i < m.n; i++) {
      const k = i * 4, x = m.pos[k], y = m.pos[k + 1], z = m.pos[k + 2];
      if (y < bajo - 450 || m.nor[k + 3] & 15) continue;
      let w = 0, d = 1100 ** 2, c = -1; // hasta unos 7 cm
      for (let j = 0; j < 4; j++) if ([7, 8, 9, 10, 12, 13, 14, 15].includes(m.hueso[k + j])) w += m.peso[k + j];
      if (w > 70) continue;
      for (let j = 0; j < n * 4; j += 4) { const a = v.pos[j] - x, b = v.pos[j + 1] - y, e = v.pos[j + 2] - z, l = a * a + b * b + e * e; if (l < d && a * v.nor[j] + b * v.nor[j + 1] + e * v.nor[j + 2] > 0) { d = l; c = j; } }
      if (c < 0) continue;
      for (let j = 0; j < 4; j++) { hueso[k + j] = v.hueso[c + j]; peso[k + j] = v.peso[c + j]; }
      const h = 150 * suaveza(bajo + 5200, bajo + 3600, y); // de la cintura para abajo, además, un centímetro más adentro
      for (let j = 0; j < 3; j++) pos[k + j] -= Math.round(v.nor[c + j] / 127 * h);
    }
    return { hueso, peso, pos };
  }
  let cola = Promise.resolve();
  const enCola = f => (cola = cola.then(f, f));
  const arma = nombre => enCola(async () => {
    const [clave, acople] = nombre.split('+'), L = PERSONAS.lista[clave], s = L.esq === 'f' ? 'f' : 'm';
    const m = await trae(clave);
    // en moto y en bici las manos siempre van cerradas; quien maneja además camina, y lleva unas segundas manos para el timón
    const agarrado = /moto|bici|puno/.test(acople || ''), maneja = acople === 'chaleco' || !acople && TIMONEROS.includes(clave), cerrada = agarrado || maneja ? await empuna(m, L.esq) : null, base = agarrado ? cerrada : m;
    let partes = [base];
    if (acople) {
      if (!PERSONAS.recibidas.accesorios) await guion('datos/personas-accesorios.js');
      const A = PERSONAS.recibidas.accesorios, piezas = PIEZAS[acople](clave, s).filter(q => A.piezas[q]);
      let cupo = CUPO[acople] && A.cupo[s][CUPO[acople]];
      if (acople === 'bici') cupo = { ...cupo, r: [cupo.r[0], .0985, cupo.r[2], cupo.r[3]] }; // este casco es más bajo que el de obra: el pelo asomaba por arriba
      partes = [cupo ? { ...base, puno: null, pos: PERSONAS.bajoCasco(base, cupo) } : base, ...piezas.map(q => listas[q] || (listas[q] = PERSONAS.malla(A.piezas[q])))];
      const chaleco = listas['chaleco_' + clave];
      if (chaleco && piezas.includes('chaleco_' + clave)) partes[0] = { ...partes[0], puno: null, ...bajoChaleco(partes[0], chaleco) };
      if (/moto/.test(acople)) { const q = partes[1], nor = q.nor.slice(), c = 6 + (COLOR_CASCO[clave] || 0); for (let i = 3; i < nor.length; i += 4) nor[i] = c; partes[1] = { ...q, nor }; }
      await traeCapa('accesorios');
      await respira();
    }
    const capa = await traeCapa(clave);
    await respira();
    const manos = maneja ? cerrada.toca : [], total = partes.reduce((n, q) => n + q.n, aro.n + manos.length), h = Math.ceil(total / (ANCHOV / 2)), fila = tex.filaV, V = new Uint32Array(h * ANCHOV * 4), I = [[], [], []];
    if (fila + h > ALTOV) throw new Error('sin espacio');
    let o = 0;
    const vierte = (q, a, de, l) => { // de: primer renglón; l: solo estos vértices
      const nn = [q.nor, PERSONAS.normales(q, 1), PERSONAS.normales(q, 2)].map(N => a ? N : peina(q, L.esq, N)), b = v => (v + 128) & 255;
      for (let n = 0; n < (l ? l.length : q.n); n++) {
        const i = l ? l[n] : n, j = (de + n) * 8, k = i * 4, tres = N => (k < N.length ? b(N[k]) | b(N[k + 1]) << 8 | b(N[k + 2]) << 16 : 0) >>> 0;
        V[j] = ((q.pos[k] + 32768) | (q.pos[k + 1] + 32768) << 16) >>> 0;
        V[j + 1] = ((q.pos[k + 2] + 32768) | (q.nor[k + 3] & 15) << 16 | (a ? 1 : 0) << 20) >>> 0;
        V[j + 2] = (q.uv[i * 2] | q.uv[i * 2 + 1] << 16) >>> 0;
        V[j + 3] = (q.hueso[k] | q.hueso[k + 1] << 8 | q.hueso[k + 2] << 16 | q.hueso[k + 3] << 24) >>> 0;
        V[j + 4] = (q.peso[k] | q.peso[k + 1] << 8 | q.peso[k + 2] << 16 | q.peso[k + 3] << 24) >>> 0;
        V[j + 5] = tres(nn[0]); V[j + 6] = tres(nn[1]); V[j + 7] = tres(nn[2]);
      }
    };
    partes.forEach((q, a) => {
      vierte(q, a, o);
      for (let n = 0; n < 3; n++) for (const i of q.indice[n]) I[n].push(i + o);
      o += q.n;
    });
    for (let i = 0; i < aro.n; i++) {
      const j = (o + i) * 8, k = i * 4, n = ((aro.nor[k] + 128) & 255 | ((aro.nor[k + 1] + 128) & 255) << 8 | ((aro.nor[k + 2] + 128) & 255) << 16) >>> 0;
      V.set([((aro.pos[k] + 32768) | (aro.pos[k + 1] + 32768) << 16) >>> 0, ((aro.pos[k + 2] + 32768) | 5 << 16) >>> 0, 0, TIMON, 255, n, n, n], j);
    }
    if (maneja) vierte(cerrada, 0, o + aro.n, manos);
    escribe(gl.TEXTURE_2D, tex.n.ver, 4, () => gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, fila, ANCHOV, h, gl.RGBA_INTEGER, gl.UNSIGNED_INT, V));
    tex.filaV += h;
    const ind = I.map(q => guardaIndices(Uint16Array.from(q)));
    if (ind.includes(null)) throw new Error('sin espacio para triángulos');
    await respira();
    const t = yo.tipos[nombre] = { nombre, clave, e: L.esq, s, capa, base: fila * ANCHOV / 2, ind, malla: partes, timon: o, vidrio: null, suela: suelas(m, L.esq), manos: maneja ? { m: cerrada, en: new Map(manos.map((i, k) => [i, o + aro.n + k])) } : null };
    return t;
  });
  // Tras el vidrio no hay prueba de profundidad entre partes del cuerpo: se dibuja de adelante hacia atrás según desde dónde se mira
  function ordena(t) {
    const S = new Float32Array(288), E = PERSONAS.esq[t.e], G = poseSentada(t.e, SEDAN), tri = [];
    for (let b = 0; b < 24; b++) PERSONAS._x(G, b * 12, E.inv, b * 12, S, b * 12);
    ponTimon(S, 0, 0, SEDAN.aro.y, SEDAN.aro.z, 1, SEDAN.aro.inclina, 0);
    const H = t.manos, cual = i => H?.en.get(i) ?? i; // las manos cerradas reemplazan a las del cuerpo, que es la primera parte
    let o = 0;
    for (const q of [...t.malla, { n: aro.n, vl: [0, aro.n], pos: aro.pos, hueso: aro.hueso, peso: aro.peso, indice: [0, aro.I] }]) {
      const p = [];
      for (let i = 0; i < q.vl[1]; i++) {
        const k = i * 4, v = [0, 0, 0], pos = !o && H ? H.m.pos : q.pos;
        for (let j = 0; j < 4; j++) { const w = q.peso[k + j] / 255 / 16384, b = q.hueso[k + j] * 12; if (w) for (let c = 0; c < 3; c++) v[c] += w * (S[b + c * 4] * pos[k] + S[b + c * 4 + 1] * pos[k + 1] + S[b + c * 4 + 2] * pos[k + 2] + S[b + c * 4 + 3] * 16384); }
        p.push(v);
      }
      const I = q.indice[1];
      const encima = o && o < t.timon ? .16 : 0, pie = i => o < t.timon && [0, 1, 2, 3].some(j => q.hueso[i * 4 + j] === TIMON && q.peso[i * 4 + j] > 2); // el chaleco va por fuera de la ropa
      for (let i = 0; i < I.length; i += 3) if (!pie(I[i]) && !pie(I[i + 1]) && !pie(I[i + 2])) tri.push([...(o ? [I[i] + o, I[i + 1] + o, I[i + 2] + o] : [cual(I[i]), cual(I[i + 1]), cual(I[i + 2])]), [0, 1, 2].map(c => p[I[i]][c] + p[I[i + 1]][c] + p[I[i + 2]][c]), 0, encima]);
      o += q.n;
    }
    if (H && t.nombre.includes('+')) { // quien juega también se ve las manos en primera persona, con todo el detalle
      const I = [];
      let o = 0;
      for (const q of t.malla) { for (const i of q.indice[0]) I.push(o ? i + o : cual(i)); o += q.n; }
      t.timonel = guardaIndices(Uint16Array.from(I));
    }
    const l = [];
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * 6.28319, x = Math.sin(a), z = Math.cos(a);
      for (const q of tri) q[4] = q[3][0] * x + q[3][1] * .22 + q[3][2] * z + q[5];
      tri.sort((p, q) => q[4] - p[4]);
      const g = guardaIndices(Uint16Array.from(tri.flatMap(q => q.slice(0, 3))));
      if (!g) { t.vidrio = [0, 0, 0, 0, 0, 0, 0, 0].map(() => t.ind[1]); console.warn('Sin espacio para ordenar a', t.nombre); return; } // se ve igual, con algún triángulo de atrás encima
      l.push(g);
    }
    t.vidrio = l;
  }

  // ================================================================ poses en el procesador
  // Huesos y ramas (el propio y los que cuelgan de él)
  const RAMA = [], TRONCO = [];
  const pose = () => ({ q: new Float32Array(96), t: new Float32Array(3) });
  const _G = new Float32Array(288);
  function muestra(P, s, clip, u) {
    const [i0, n] = PERSONAS.clips[s][clip], A = PERSONAS.poses(s), f = (u - Math.floor(u)) * n, a = Math.floor(f) % n, b = (a + 1) % n, k = f - Math.floor(f);
    return interpola(P, A.q, (i0 + a) * 96, A.t, (i0 + a) * 3, A.q, (i0 + b) * 96, A.t, (i0 + b) * 3, k);
  }
  function interpola(P, q0, a, t0, ta, q1, b, t1, tb, k) {
    for (let h = 0; h < 96; h += 4) {
      let d = 0, l = 0;
      for (let c = 0; c < 4; c++) d += q0[a + h + c] * q1[b + h + c];
      const w = d < 0 ? -k : k;
      for (let c = 0; c < 4; c++) { const v = q0[a + h + c] * (1 - k) + q1[b + h + c] * w; P.q[h + c] = v; l += v * v; }
      l = 1 / Math.sqrt(l || 1);
      for (let c = 0; c < 4; c++) P.q[h + c] *= l;
    }
    for (let c = 0; c < 3; c++) P.t[c] = t0[ta + c] * (1 - k) + t1[tb + c] * k;
    return P;
  }
  const junta = (A, B, k) => k < .003 ? A : interpola(A, A.q, 0, A.t, 0, B.q, 0, B.t, 0, k);
  const lugar = (G, b) => [G[b * 12 + 3], G[b * 12 + 7], G[b * 12 + 11]];
  const resta = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], suma = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], largo = a => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]), unidad = a => { const l = largo(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  function eje(u, a) { // matriz de giro alrededor de u
    const c = Math.cos(a), s = Math.sin(a), t = 1 - c, x = u[0], y = u[1], z = u[2];
    return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c];
  }
  function lleva(a, b) { // giro mínimo que lleva la dirección a hasta b
    const u = unidad(a), v = unidad(b), n = cruz(u, v), s = largo(n), c = punto(u, v);
    return s < 1e-6 ? [1, 0, 0, 0, 1, 0, 0, 0, 1] : eje([n[0] / s, n[1] / s, n[2] / s], Math.atan2(s, c));
  }
  function gira(G, ramas, R, c) {
    for (const b of ramas) {
      const o = b * 12;
      for (let k = 0; k < 4; k++) {
        const x = G[o + k] - (k === 3 ? c[0] : 0), y = G[o + 4 + k] - (k === 3 ? c[1] : 0), z = G[o + 8 + k] - (k === 3 ? c[2] : 0);
        G[o + k] = R[0] * x + R[1] * y + R[2] * z + (k === 3 ? c[0] : 0);
        G[o + 4 + k] = R[3] * x + R[4] * y + R[5] * z + (k === 3 ? c[1] : 0);
        G[o + 8 + k] = R[6] * x + R[7] * y + R[8] * z + (k === 3 ? c[2] : 0);
      }
    }
  }
  const mueve = (G, ramas, x, y, z) => { for (const b of ramas) { G[b * 12 + 3] += x; G[b * 12 + 7] += y; G[b * 12 + 11] += z; } };
  const TODO = [...Array(24).keys()];
  // Articulación de dos huesos: lleva el extremo c a T; polo dice hacia dónde sale el codo o la rodilla (o null: como venía)
  function dobla(G, a, b, c, T, polo) {
    const A = lugar(G, a), K = lugar(G, b), C = lugar(G, c), l1 = largo(resta(K, A)), l2 = largo(resta(C, K)), D = resta(T, A), d = clamp(largo(D), Math.abs(l1 - l2) + .02, (l1 + l2) * .9992), u = unidad(D);
    let p = polo || resta(K, suma(A, unidad(resta(C, A)), punto(resta(K, A), unidad(resta(C, A)))));
    if (!polo && largo(p) < .004) p = [0, 0, 1];
    p = unidad(suma(p, u, -punto(p, u)));
    const k = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - k * k)), K2 = suma(suma(A, u, k), p, h);
    gira(G, RAMA[a], lleva(resta(K, A), resta(K2, A)), A);
    gira(G, RAMA[b], lleva(resta(lugar(G, c), K2), resta(suma(A, u, d), K2)), K2);
  }
  // Orienta un hueso (y lo que cuelga de él) con los ejes x, y dados
  function orienta(G, b, x, y) {
    x = unidad(x);
    y = unidad(suma(y, x, -punto(x, y)));
    const z = cruz(x, y), o = b * 12, M = [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]], R = [];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) R.push(M[i * 3] * G[o + j * 4] + M[i * 3 + 1] * G[o + j * 4 + 1] + M[i * 3 + 2] * G[o + j * 4 + 2]);
    gira(G, RAMA[b], R, lugar(G, b));
  }
  const ejesDe = (G, b) => [[G[b * 12], G[b * 12 + 4], G[b * 12 + 8]], [G[b * 12 + 1], G[b * 12 + 5], G[b * 12 + 9]], [G[b * 12 + 2], G[b * 12 + 6], G[b * 12 + 10]]];
  // Centro de los ojos en la pose G
  const OJOS = { f: [0, 1.622, .055], m: [0, 1.694, .118], n: [0, 1.338, .093] };
  function ojos(G, e) {
    const E = PERSONAS.esq[e], S = new Float32Array(12), o = OJOS[e];
    PERSONAS._x(G, 60, E.inv, 60, S, 0);
    return [0, 1, 2].map(c => S[c * 4] * o[0] + S[c * 4 + 1] * o[1] + S[c * 4 + 2] * o[2] + S[c * 4 + 3]);
  }
  // Voltea la mirada: gi hacia la izquierda, ca hacia abajo. Reparte entre la espalda, el cuello y la cabeza
  function mira(G, gi, ca) {
    const v = [0, 1, 0], h = [Math.cos(gi), 0, -Math.sin(gi)];
    if (gi) {
      gira(G, TRONCO[2], eje(v, gi * .18), lugar(G, 2));
      gira(G, [4, 5], eje(v, gi * .32), lugar(G, 4));
      gira(G, [5], eje(v, gi * .5), lugar(G, 5));
    }
    if (ca) {
      gira(G, [4, 5], eje(h, ca * .4), lugar(G, 4));
      gira(G, [5], eje(h, ca * .6), lugar(G, 5));
    }
  }
  // Dónde va la mano para cerrar el puño alrededor de un tubo: P el centro del agarre, z el eje del tubo (del pulgar al meñique en la izquierda, al revés en la derecha) y x hacia dónde salen los dedos
  const DEDOS = {};
  function marcoMano(lado, e, P, z, x) {
    const C = TUBO[e];
    z = unidad(z);
    x = unidad(suma(x, z, -punto(x, z)));
    const y = cruz(z, x);
    return { x, y, z, T: suma(suma(suma(P, x, -C.x), y, -C.y), z, -.009 * lado) };
  }
  const alcance = (G, b, T) => largo(resta(T, lugar(G, b))) - largo(resta(lugar(G, b + 1), lugar(G, b))) - largo(resta(lugar(G, b + 2), lugar(G, b + 1)));
  function agarra(G, lado, e, { x, y, z, T }, polo) {
    const b = lado > 0 ? 7 : 12, A = lugar(G, b), falta = largo(resta(T, A)) - .955 * (largo(resta(lugar(G, b + 1), A)) + largo(resta(lugar(G, b + 2), lugar(G, b + 1))));
    if (falta > 0) { // si la mano no alcanza, se adelanta el hombro
      const C = lugar(G, b - 1), r = resta(A, C), l = largo(r), n = unidad(suma(unidad(r), unidad(resta(T, A)), Math.min(.75, falta / l * 1.25)));
      gira(G, RAMA[b - 1], lleva(r, n), C);
    }
    dobla(G, b, b + 1, b + 2, T, polo);
    orienta(G, b + 2, x, y);
    const D = DEDOS[e + b] || (DEDOS[e + b] = ejesDedos(e, b + 2)), en = v => suma(suma(suma([0, 0, 0], x, v[0]), y, v[1]), z, v[2]);
    orienta(G, b + 3, en(D[0]), en(D[1]));
  }
  // Persona sentada. o: { cadera | ojo, tronco (inclinación hacia adelante), pies [izq, der] [x,y,z,inclinación], abre, manos [izq, der], agarre, mira, ca, ladea }
  // manos: por cada una, el centro del agarre y el eje del tubo
  const SEDAN = { ojo: [0, 0, 0], tronco: -.05, pies: [[.10, -.94, .66, .5], [-.13, -.94, .68, .5]], abre: .16, aro: { x: 0, y: -.27, z: .50, r: RADIO, inclina: .42 } };
  // Dos manos en un timón, un poco por encima de las nueve y las tres: [centro del agarre, eje del aro ahí]. El aro gira y ellas lo siguen; pasada media vuelta, cruzan
  const enAro = (T, g = 0) => [1, -1].map(l => {
    const a = clamp(g, -.95, .95) + (l > 0 ? .12 : Math.PI - .12), x = Math.cos(a), y = Math.sin(a), c = Math.cos(T.inclina), s = Math.sin(T.inclina);
    return [[T.x + x * T.r, T.y + y * T.r * c, T.z + y * T.r * s], [y, -x * c, -x * s]];
  });
  const QUIETO = {};
  function poseSentada(e, o, G = new Float32Array(288)) {
    const s = PERSONAS.esq[e].clips;
    QUIETO[s] = QUIETO[s] || muestra(pose(), s, 'quieto', 0);
    PERSONAS.globales(QUIETO[s].q, 0, QUIETO[s].t, 0, e, G);
    // tronco: la pelvis acompaña y la espalda completa la inclinación
    const x = [1, 0, 0];
    gira(G, TODO, eje(x, o.tronco * .7), lugar(G, 0));
    gira(G, TRONCO[1], eje(x, o.tronco * .15 + (o.curva || 0) * .5), lugar(G, 1));
    gira(G, TRONCO[3], eje(x, o.tronco * .15 + (o.curva || 0) * .5), lugar(G, 3));
    if (o.ladea) gira(G, TRONCO[1], eje([0, 0, 1], o.ladea), lugar(G, 1));
    // la cabeza queda al frente
    const c = ejesDe(G, 5)[0], falta = Math.atan2(-c[2], c[1]) + .18; // +x del hueso apunta a la coronilla
    gira(G, [4, 5], eje(x, falta * .45 + (o.ca || 0) * .4), lugar(G, 4));
    gira(G, [5], eje(x, falta * .55 + (o.ca || 0) * .6), lugar(G, 5));
    if (o.mira) mira(G, o.mira, 0);
    const d = o.ojo ? resta(o.ojo, ojos(G, e)) : resta(o.cadera, lugar(G, 0));
    mueve(G, TODO, ...d);
    const manos = (o.manos || enAro(o.aro, o.giro)).map(([P, tubo, sale], i) => { const l = i ? -1 : 1; return [P, tubo, sale || o.aro && [-l * .34, -Math.sin(o.aro.inclina), Math.cos(o.aro.inclina)] || (o.aro ? [-l * .34, -Math.sin(o.aro.inclina), Math.cos(o.aro.inclina)] : [-l * .10, -.34, 1])]; }); // en el timón, los dedos rodean el aro por delante
    // si los brazos no alcanzan, el cuerpo ayuda: se voltea hacia el lado que falta y se inclina hacia adelante
    for (let k = 0; k < 3; k++) {
      const [a, b] = manos.map((m, i) => alcance(G, i ? 12 : 7, marcoMano(i ? -1 : 1, e, ...m).T) + .012);
      if (a <= 0 && b <= 0) break;
      const v = clamp((Math.max(a, -.10) - Math.max(b, -.10)) * 1.5, -.22, .22), f = clamp((Math.max(a, 0) + Math.max(b, 0)) * 1.1, 0, .16);
      gira(G, TRONCO[1], eje([0, 1, 0], -v), lugar(G, 1));
      gira(G, TRONCO[1], eje(x, f), lugar(G, 1));
      gira(G, [4, 5], eje([0, 1, 0], v), lugar(G, 4));
      gira(G, [4, 5], eje(x, -f), lugar(G, 4));
    }
    [1, -1].forEach((l, i) => {
      const [px, py, pz, inc] = o.pies[i], a = i ? 20 : 16;
      dobla(G, a, a + 1, a + 2, [px, py, pz], [l * (o.abres ? o.abres[i] : o.abre || .1), o.sube ?? .6, 1]);
      const ci = Math.cos(inc), si = Math.sin(inc); // inc: punta hacia arriba
      orienta(G, a + 2, [0, -ci, si], [l * .16, si, ci]);
      const [P, tubo, sale] = manos[i], polo = o.aro ? [l, -.6, -.3] : [l * (o.codo ?? .7), -.6, -.9], b = i ? 12 : 7;
      agarra(G, l, e, marcoMano(l, e, P, tubo, sale), polo);
      agarra(G, l, e, marcoMano(l, e, P, tubo, suma(unidad(sale), unidad(resta(lugar(G, b + 2), lugar(G, b + 1))), 1.4)), polo); // la mano gira alrededor del tubo para no quebrar la muñeca
    });
    return G;
  }
  // Dónde queda cada zapato en cada fila de poses: centro [x, z], hacia dónde apunta [seno, coseno] y cuánto se despega del piso
  const PISADA = new Float32Array((VIVA + VIVAS) * 10), PLANTA = {};
  function pisada(fila, G, e) {
    const P = PLANTA[e] || (PLANTA[e] = [18, 19].map(h => { const I = PERSONAS.esq[e].inv, o = h * 12; return -(I[o + 1] * I[o + 3] + I[o + 5] * I[o + 7] + I[o + 9] * I[o + 11]); })); // alto del tobillo y de la punta en reposo
    for (let i = 0; i < 2; i++) {
      const a = (i ? 22 : 18) * 12, b = a + 12, x = G[b + 3] - G[a + 3], z = G[b + 11] - G[a + 11], l = Math.hypot(x, z) || 1;
      PISADA.set([G[a + 3] + x * .62, G[a + 11] + z * .62, x / l, z / l, Math.max(0, Math.min(G[a + 7] - P[0], G[b + 7] - P[1]))], fila * 10 + i * 5);
    }
  }
  function guardaViva(k, G, e) {
    const E = PERSONAS.esq[e], S = tex.viva.image.data;
    pisada(VIVA + k, G, e);
    for (let b = 0; b < 24; b++) PERSONAS._x(G, b * 12, E.inv, b * 12, S, k * 288 + b * 12);
    tex.viva.needsUpdate = true;
    return VIVA + k;
  }

  // ---- lo que la gente lleva en la mano derecha: 1 mira el celular, 2 habla por él, 3 carga una bolsa, 4 sostiene el paraguas.
  // Se hornea sobre el paso de cada esqueleto, con dos filas más para quien está quieto
  const PASO_CON = { f: 'camina', m: 'camina2' }, CON = {}, MANO = new Float32Array(VIVA * 3); // MANO: dónde queda lo que se agarra, por fila
  const CELULAR = 1, LLAMADA = 2, BOLSA = 3, PARAGUAS = 4;
  function poseCon(e, v, j, G, fila) {
    const s = PERSONAS.esq[e].clips, clip = PASO_CON[e], n = PERSONAS.clips[s][clip][1], P = pose();
    if (j < n) muestra(P, s, clip, j / n); else muestra(P, s, 'quieto', (j - n) * .5);
    PERSONAS.globales(P.q, 0, P.t, 0, e, G);
    const pecho = lugar(G, 3), hombro = lugar(G, 12), m = lugar(G, 14);
    if (v === CELULAR) mira(G, -.06, .52);
    if (v === LLAMADA) mira(G, 0, .10);
    const oido = lugar(G, 5);
    const [T, tubo, sale, polo] = v === CELULAR ? [suma(pecho, [-.055, -.01, .295]), [0, .70, .70], [1, .10, 0], [-.55, -1, -.30]]
      : v === LLAMADA ? [suma(oido, [-.112, .035, .050]), [.10, .90, -.36], [0, .45, .90], [-.80, -1, .30]]
        : v === BOLSA ? [[hombro[0] - .055, hombro[1] - .585, hombro[2] + .03 + (m[2] - hombro[2]) * .35], [0, .05, 1], [0, -1, 0], [-.35, -.2, -1]]
          : [suma(pecho, [-.17, -.085, .235]), [.10, .97, -.20], [.6, 0, .8], [-.60, -1, -.40]];
    agarra(G, -1, e, marcoMano(-1, e, T, tubo, sale), polo);
    MANO.set(T, fila * 3);
    return G;
  }
  // ---- poses de todos los clips, horneadas una vez. Tres poses más por esqueleto: en moto, en moto con el pie abajo y al timón
  const BASE = {}, EXTRA = {};
  async function horneaPoses(e) {
    const E = PERSONAS.esq[e], A = PERSONAS.poses(E.clips), con = e === 'n' ? 0 : PERSONAS.clips[E.clips][PASO_CON[e]][1] + 2, extra = e === 'n' ? 0 : 3 + con * 4, N = A.n + extra, G = new Float32Array(288);
    BASE[e] = Object.values(BASE).length ? yo.filas : 0;
    EXTRA[e] = BASE[e] + A.n;
    yo.filas = BASE[e] + N + N % 2;
    for (let f = 0; f < N; f += 120) {
      const h = Math.min(120, N - f), S = new Float32Array((h + h % 2) * 288);
      for (let i = 0; i < h; i++) {
        if (f + i < A.n) PERSONAS.globales(A.q, (f + i) * 96, A.t, (f + i) * 3, e, G);
        else if (f + i < A.n + 3) poseSentada(e, [MOTO_TRAFICO(0), MOTO_TRAFICO(1), SEDAN][f + i - A.n], G);
        else { const q = f + i - A.n - 3; poseCon(e, 1 + Math.floor(q / con), q % con, G, BASE[e] + f + i); }
        for (let b = 0; b < 24; b++) PERSONAS._x(G, b * 12, E.inv, b * 12, S, i * 288 + b * 12);
        pisada(BASE[e] + f + i, G, e);
        if (f + i === A.n + 2) ponTimon(S, i * 288, 0, SEDAN.aro.y, SEDAN.aro.z, 1, SEDAN.aro.inclina, 0);
      }
      escribe(gl.TEXTURE_2D, tex.n.pose, 4, () => gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, (BASE[e] + f) >> 1, 144, (h + h % 2) >> 1, gl.RGBA, gl.FLOAT, S));
      await respira();
    }
    if (con) CON[e] = [null, ...[0, 1, 2, 3].map(v => ({ i0: EXTRA[e] + 3 + v * con, n: con - 2 }))];
  }
  // Sentados en una banca cuyo asiento queda a alto metros del piso: dos posturas para descansar y dos para mirar el celular
  const ASIENTO = { f: ALTOP * 2 - 8, m: ALTOP * 2 - 4 };
  function horneaAsientos(alto) {
    const S = new Float32Array(8 * 288), G = new Float32Array(288), y = alto / .955 + .085;
    ['f', 'm'].forEach((e, k) => {
      for (let v = 0; v < 4; v++) {
        const o = k * 4 + v, fila = ASIENTO[e] + v, cel = v > 1, mano = l => [[l * .13, y + .072 - (v & 1) * .008, .235 + (v & 1) * .075 + (l > 0 ? .02 : 0)], [1, 0, l * -.25], [-l * .10, -.20, 1]];
        poseSentada(e, { cadera: [0, y, -.03], tronco: cel ? .10 + (v & 1) * .05 : .02 + (v & 1) * .13, curva: cel ? .18 : .10, pies: [[.11, .10, .40 + (v & 1) * .05, 0], [-.12, .10, .36, 0]], abre: .16, manos: [mano(1), cel ? [[-.05, y + .37 + (v & 1) * .015, .285], [0, .62, .78], [1, .10, 0]] : mano(-1)], codo: .5, ca: cel ? .50 : .02 }, G);
        for (let b = 0; b < 24; b++) PERSONAS._x(G, b * 12, PERSONAS.esq[e].inv, b * 12, S, o * 288 + b * 12);
        pisada(fila, G, e);
        if (cel) MANO.set([-.05, y + .37 + (v & 1) * .015, .285], fila * 3);
      }
    });
    escribe(gl.TEXTURE_2D, tex.n.pose, 4, () => gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, ASIENTO.f >> 1, 144, 4, gl.RGBA, gl.FLOAT, S));
  }
  const MOTO_TRAFICO = para => ({ cadera: [0, .86, -.24], tronco: .20, curva: .10, pies: [para ? [.33, .10, .06, .02] : [.185, .43, .06, .05], [-.185, .43, .06, .05]], abre: .30, manos: [1, -1].map(l => [[l * .305, 1.012, .320], [.28, l * .04, l * -.10]]), codo: .75 }); // el manubrio es el de FORMAS[MOTO], en movimiento.js
  // Fila de la textura para un clip en la fase u (0 a 1), con el cuadro siguiente y la fracción en _f
  const _f = [0, 0, 0];
  function cuadro(e, clip, u) {
    const [i0, n] = PERSONAS.clips[PERSONAS.esq[e].clips][clip], f = (u - Math.floor(u)) * n, a = Math.min(n - 1, Math.floor(f));
    _f[0] = BASE[e] + i0 + a;
    _f[1] = BASE[e] + i0 + (a + 1) % n;
    _f[2] = f - a;
    return _f;
  }
  // Lo mismo para quien lleva algo en la mano; a: una entrada de CON
  const cuadroCon = (a, u) => {
    const f = (u - Math.floor(u)) * a.n, k = Math.min(a.n - 1, Math.floor(f));
    _f[0] = a.i0 + k;
    _f[1] = a.i0 + (k + 1) % a.n;
    _f[2] = f - k;
    return _f;
  };
  const cuadroConQuieto = (a, t) => { _f[0] = a.i0 + a.n; _f[1] = _f[0] + 1; _f[2] = .5 - .5 * Math.cos(t * 1.1); return _f; };
  const unaFila = f => (f[2] > .5 ? f[1] : f[0]);
  const dura = (e, clip) => { const C = PERSONAS.clips[PERSONAS.esq[e].clips][clip]; return C[1] / C[2]; };

  // ================================================================ lotes
  class Lote {
    constructor(material, tri, tope, extra) {
      const g = new THREE.InstancedBufferGeometry(), v = new Float32Array(tri * 3); // con enteros, ANGLE recompila el sombreador en el primer dibujo y traba la imagen
      for (let i = 0; i < v.length; i++) v[i] = i;
      const a = new THREE.BufferAttribute(v, 1);
      g.setAttribute('aV', a);
      g.setAttribute('position', a);
      const p = this.paso = extra ? 24 : 20;
      this.b = new THREE.InstancedInterleavedBuffer(new Float32Array(tope * p), p, 1);
      this.b.setUsage(THREE.DynamicDrawUsage);
      ['iP', 'iR', 'iA', 'iT', 'iC', ...extra ? [extra] : []].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(this.b, 4, i * 4)));
      g.instanceCount = 0;
      this.m = new THREE.Mesh(g, material);
      Object.assign(this.m, { frustumCulled: false, receiveShadow: true, castShadow: false, visible: false, matrixAutoUpdate: false });
      this.g = g;
      this.tope = tope;
      this.n = 0;
      esc3.add(this.m);
    }
    pon(t, nivel, ind, x, y, z, s, c, pz, px, esc, f0, f1, mz, r, g, b, banderas, vela = 0, sitio, tipo) {
      if (this.n >= this.tope) return false;
      const A = this.b.array, o = this.n++ * this.paso;
      A[o] = x; A[o + 1] = y; A[o + 2] = z; A[o + 3] = esc;
      A[o + 4] = s; A[o + 5] = c; A[o + 6] = pz; A[o + 7] = px;
      A[o + 8] = f0; A[o + 9] = f1; A[o + 10] = mz; A[o + 11] = vela;
      A[o + 12] = t.base; A[o + 13] = ind.o; A[o + 14] = ind.n; A[o + 15] = t.capa * 4 + nivel;
      A[o + 16] = r; A[o + 17] = g; A[o + 18] = b; A[o + 19] = banderas;
      if (sitio) { A[o + 20] = sitio[0]; A[o + 21] = sitio[1]; A[o + 22] = sitio[2]; A[o + 23] = tipo; }
      return true;
    }
    cierra(ve) {
      const n = ve ? this.n : 0;
      this.m.visible = n > 0;
      this.g.instanceCount = n;
      if (n) { this.b.updateRange.count = n * this.paso; this.b.needsUpdate = true; }
      this.n = 0;
    }
  }
  const vista = { x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: 0, abre: 0, k: 1, lim: [9, 28], sombra: 0 };
  function abre() {
    if (abierto) return;
    abierto = true;
    cam.updateMatrixWorld();
    const c = cam.position, m = cam.matrixWorld.elements, V = vista, baja = est.cal === 'baja';
    Object.assign(V, { x: c.x, y: c.y, z: c.z, fx: -m[8], fy: -m[9], fz: -m[10] });
    V.abre = Math.cos(Math.min(1.5, Math.atan(Math.tan(cam.fov * Math.PI / 360) * Math.hypot(1, cam.aspect)) + .05));
    V.k = Math.tan(cam.fov * Math.PI / 360) / .577;
    V.lim = baja ? [poco ? 3.2 : 4.5, 13] : est.cal === 'alta' ? [12, 36] : [9, 27];
    V.lejos = baja ? 92 : 1e9;
    V.sombra = baja || ciudad.U.uNoche.value > .6 ? 0 : est.cal === 'alta' ? 34 : 24;
    V.dt = clamp((performance.now() - (V.t || 0)) / 1000, 0, .06);
    V.t = performance.now();
    cubre = velo?.classList.contains('on') ? cubre || V.t : 0;
    const f = clamp(sol.intensity / 2.6, 0, 1);
    uniformes().uFuerza.value = .62 * f * (1 - ciudad.U.uNoche.value);
    unif.uPant.value.set(post.w, post.h);
    unif.uCorte.value = post.muestras ? .06 : .5;
  }
  // Bajo el velo de entrada o de viaje se puede cambiar a cualquiera: nadie lo ve
  const velo = document.getElementById('velo');
  let cubre = 0;
  const tapado = () => cubre > 0 && performance.now() - cubre > 250;
  const seVe = (x, y, z) => {
    const V = vista, a = x - V.x, b = y + .9 - V.y, c = z - V.z, d = Math.sqrt(a * a + b * b + c * c);
    return d < 6 || a * V.fx + b * V.fy + c * V.fz > d * V.abre ? d : -1;
  };
  // Dibuja a una persona. p: { x, y, z, s, c, pz, px, esc, f: [fila0, fila1, mezcla], tinte, banderas, piso }
  const BLANCO = [1, 1, 1];
  function dibuja(t, d, p, f, tinte = BLANCO, banderas = 0) {
    if (p.gi) banderas += clamp(p.gi / 2.6, -.48, .48);
    const k = d * vista.k;
    let n = k < vista.lim[0] ? 0 : k < vista.lim[1] ? 1 : 2;
    while (n < 3 && !mallas[n].pon(t, n, !n && p.ind || t.ind[n], p.x, p.y, p.z, p.s, p.c, p.pz || 0, p.px || 0, p.esc || 1, f[0], f[1], f[2], tinte[0], tinte[1], tinte[2], banderas, p.vela)) n++;
    if (p.piso === undefined) return;
    // contacto con el piso y, si hay sol, la silueta completa
    const cerca = vista.sombra && d < vista.sombra && !(banderas & 2);
    if (cerca) sombra.pon(t, 1, t.ind[1], p.x, p.y, p.z, p.s, p.c, p.pz || 0, p.px || 0, p.esc || 1, f[0], f[1], f[2], 1, 1, 1, banderas);
    if (d < 260) ciudad.manchas?.pon(p.x, p.piso, p.z, p.s, p.c, p.pz || 0, 1, 1, 1, .17, .13, cerca ? .12 : 1.7, 0, 0, 0, 0);
    if (d < (poco ? 12 : 26) && ciudad.manchas) zapatos(d, p, f);
  }
  // Núcleo oscuro bajo cada suela. De noche se alarga en sentido contrario a las luminarias cercanas
  function zapatos(d, p, f) {
    const esc = p.esc || 1, noche = ciudad.U.uNoche.value, L = noche > .05 ? farolas(p.x, p.z) : NADA, a = f[0] * 10, b = f[1] * 10, m = f[2], pz = p.pz || 0, px = p.px || 0, tenue = clamp((26 - d) / 8, 0, 1);
    for (let i = 0; i < 10; i += 5) {
      const v = k => PISADA[a + i + k] * (1 - m) + PISADA[b + i + k] * m, x = v(0) * esc, z = v(1) * esc, s = v(2), c = v(3), l = Math.hypot(s, c) || 1, sube = v(4), k = (.62 + .20 * noche) * tenue * (1 - clamp(sube / .13, 0, 1));
      if (k > .03) ciudad.manchas.pon(p.x + x * p.c + z * p.s, p.piso + .004 + z * pz + x * px, p.z - x * p.s + z * p.c, (s * p.c + c * p.s) / l, (c * p.c - s * p.s) / l, pz, 1, 1, 1, .052, .135, 0, k, L[0], L[1], 0);
    }
  }
  const NADA = [0, 0], _L = [0, 0], FAROLAS = { n: -1, m: new Map() };
  function farolas(x, z) {
    const F = ciudad.faroles || [], K = FAROLAS, C = 24, X = Math.floor(x / C), Z = Math.floor(z / C);
    if (K.n !== F.length) {
      K.n = F.length;
      K.m.clear();
      for (const q of F) { const k = Math.floor(q[0] / C) * 4096 + Math.floor(q[2] / C); if (!K.m.has(k)) K.m.set(k, []); K.m.get(k).push(q); }
    }
    let sx = 0, sz = 0, w = .004;
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of K.m.get((X + i) * 4096 + Z + j) || []) {
      const dx = x - q[0], dz = z - q[2], d = Math.hypot(dx, dz), u = 1 / (1 + (d * d / 40) ** 2); // muy cerca del poste cae a plomo y no se alarga
      sx += dx / Math.max(d, 4) * u; sz += dz / Math.max(d, 4) * u; w += u;
    }
    _L[0] = sx / w * .42;
    _L[1] = sz / w * .42;
    return _L;
  }
  // ---- vehículos por dentro. Cada uno se anota y se pintan al cierre, del más cercano al más lejano: en cada punto gana lo primero que llega
  const TAPICES = [[.045, .045, .048], [.080, .080, .085], [.10, .10, .10], [.20, .165, .12], [.055, .055, .065], [.125, .115, .105], [.045, .045, .048], [.15, .15, .155]], TAPIZ_BUS = [[.045, .075, .16], [.05, .10, .13], [.13, .13, .14]];
  const FIJAS = 5, TOPE_ADENTRO = poco ? TOPE_VIDRIO : 170; // FIJAS: filas de pose que siguen a las vivas y nunca cambian, la quieta de los interiores y las de los pasajeros
  const QUIETA = VIVA + VIVAS, PASAJERO = { f: QUIETA + 1, m: QUIETA + 3 }, TRI_VIDRIO = TRI[1] + aro.I.length / 3;
  const adentro = { n: 0, l: [], orden: [], filaV: 0, filaI: 0, listas: new Map() };
  // Filas que no cambian: la identidad, para los interiores, y dos maneras de ir sentado con las manos en las piernas
  function filasQuietas() {
    const S = tex.viva.image.data, G = new Float32Array(288);
    S.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], VIVAS * 288);
    for (const e of ['f', 'm']) for (let v = 0; v < 2; v++) {
      const k = PASAJERO[e] + v - VIVA, E = PERSONAS.esq[e];
      poseSentada(e, { cadera: [0, 0, 0], tronco: -.03, curva: v * .10, pies: [[.11, -.37, .44, .04], [-.12, -.37, .41 + v * .05, .04]], abre: .12, manos: [1, -1].map(l => [[l * .115, .125, .25 + (l > 0 ? .03 : 0)], [1, 0, l * -.25]]), codo: .45, mira: v ? .62 : -.08, ca: v ? .10 : 0 }, G);
      for (let b = 0; b < 24; b++) PERSONAS._x(G, b * 12, E.inv, b * 12, S, k * 288 + b * 12);
      ponTimon(S, k * 288, 0, 0, 0, 0, 0, 0);                          // sin timón: queda en un punto
    }
    tex.viva.needsUpdate = true;
  }
  // Sube los vértices de un interior la primera vez, en renglones aparte de los de las personas
  function preparaInterior(k) {
    const t = cabinas.tipo(k);
    if (!t || t.base !== undefined) return t;
    const h = Math.ceil(t.n / (ANCHOV / 2)), W = new Uint32Array(h * ANCHOV * 4), u16 = v => Math.round(clamp(v, 0, 1) * 65535), b = v => Math.round(v * 127) + 128;
    if (adentro.filaV + h > cabinas.FILAS_V) return cabinas.olvida(k);
    let j = 0;
    for (const p of t.piezas) for (let i = 0; i < p.P.length; i++, j += 8) {
      const [x, y, z] = p.P[i].map(v => Math.round(v / t.esc * 16384) + 32768), n = (b(p.N[i][0]) | b(p.N[i][1]) << 8 | b(p.N[i][2]) << 16) >>> 0;
      W.set([(x | y << 16) >>> 0, (z | p.m << 16) >>> 0, (u16(p.U[i][0]) | u16(p.U[i][1]) << 16) >>> 0, 0, 255, n, n, n], j);
    }
    const fila = ALTOV + adentro.filaV;
    escribe(gl.TEXTURE_2D, tex.n.ver, 4, () => gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, fila, ANCHOV, h, gl.RGBA_INTEGER, gl.UNSIGNED_INT, W));
    adentro.filaV += h;
    t.capa = 0;
    uniformes().uCab.value[k * 2].fromArray(t.sol, 0);
    unif.uCab.value[k * 2 + 1].fromArray(t.sol, 4);
    t.base = fila * ANCHOV / 2;
    return t;
  }
  // Triángulos de adelante hacia atrás para este ojo, en el marco del vehículo. Hay pocas órdenes distintas por tipo: cada una se arma una vez
  function listaInterior(t, x, y, z) {
    const clave = cabinas.clave(t, x, y, z);
    let L = adentro.listas.get(clave);
    if (L) return L;
    const I = [], cortes = [], pon = p => { for (let i = 0; i < p.I.length; i++) I.push(p.I[i] + p.base); };
    for (const q of cabinas.recorre(t, x, y, z)) {
      if (q.sitio === undefined) { pon(q); continue; }
      const de = I.length;
      if (q.si) pon(q.si);                                             // sin conductor, el timón va solo
      cortes.push([q.sitio, de, I.length]);
    }
    const h = Math.ceil(I.length / ANCHOI);
    if (adentro.filaI + h > cabinas.FILAS_I) return null;
    const d = new Uint16Array(h * ANCHOI), fila = ALTOI + adentro.filaI;
    d.set(I);
    escribe(gl.TEXTURE_2D, tex.n.ind, 2, () => gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, fila, ANCHOI, h, gl.RED_INTEGER, gl.UNSIGNED_SHORT, d));
    adentro.filaI += h;
    adentro.listas.set(clave, L = { o: fila * ANCHOI, n: I.length, cortes });
    return L;
  }
  function anotaVehiculo(tipo, azar, x, y, z, s, c, cab, lad, d, vela) {
    const l = adentro.l, q = l[adentro.n] || (l[adentro.n] = { quien: [], fila: [], velas: [] });
    adentro.n++;
    q.quien.length = 0;
    q.tipo = tipo === 8 ? 0 : tipo; q.azar = azar; q.x = x; q.y = y; q.z = z; q.s = s; q.c = c; q.cab = cab; q.lad = lad; q.d = d; q.vela = vela; q.propio = false;
    return q;
  }
  function sienta(q, i, t, fila, vela = 0) { q.quien[i] = t; q.fila[i] = fila; q.velas[i] = Math.max(q.vela, vela); }
  const pieza = { o: 0, n: 0 }, ORIGEN = [0, 0, 0];
  function pintaVehiculo(q) {
    const t = preparaInterior(q.tipo), cc = Math.cos(q.cab), ss = Math.sin(q.cab), dx = vista.x - q.x, dy = vista.y - q.y, dz = vista.z - q.z, lz = dx * q.s + dz * q.c;
    const L = t && listaInterior(t, dx * q.c - dz * q.s, dy * cc + lz * ss, lz * cc - dy * ss);
    if (!L) return;
    const tapiz = q.propio ? TAPICES[2] : t.bus ? TAPIZ_BUS[Math.floor(q.azar * 41) % TAPIZ_BUS.length] : TAPICES[Math.floor(q.azar * 53) % TAPICES.length];
    const trozo = (a, b) => {
      for (; a < b; a += pieza.n) {
        pieza.o = L.o + a;
        pieza.n = Math.min(b - a, TRI_VIDRIO * 3);
        vidrio.pon(t, 1, pieza, q.x, q.y, q.z, q.s, q.c, q.cab, q.lad, t.esc, QUIETA, QUIETA, 0, tapiz[0], tapiz[1], tapiz[2], 2, q.vela, ORIGEN, q.tipo);
      }
    };
    let a = 0;
    for (const [i, de, hasta] of L.cortes) {
      const p = q.quien[i];
      if (!p) continue;
      trozo(a, de);
      a = hasta;
      const g = t.gente[i], S = q.propio ? ORIGEN : (SITIO[0] = g.x, SITIO[1] = g.y, SITIO[2] = g.z, SITIO), oy = S[1] * cc - S[2] * ss, oz = S[1] * ss + S[2] * cc, x = q.x + S[0] * q.c + oz * q.s, z = q.z - S[0] * q.s + oz * q.c;
      // de qué lado se mira, en el espacio de la persona
      const e = vista.x - x, f = vista.z - z, k = Math.round(Math.atan2(e * q.c - f * q.s, e * q.s + f * q.c) / .785398 + 8) & 7, T = i && !q.propio ? TINTES[Math.floor(q.azar * 97 + i * 3) % TINTES.length] : BLANCO;
      vidrio.pon(p, 1, p.vidrio ? p.vidrio[k] : p.ind[1], x, q.y + oy, z, q.s, q.c, q.cab, q.lad, 1, q.fila[i], q.fila[i], 0, T[0], T[1], T[2], 2, q.velas[i], S, q.tipo);
    }
    trozo(a, L.n);
  }
  const SITIO = [0, 0, 0];
  function pintaVehiculos() {
    const A = adentro;
    if (!A.n) return;
    if (A.filaI > cabinas.FILAS_I * .7) { A.filaI = 0; A.listas.clear(); } // se llenó de órdenes que ya no se usan
    A.orden.length = 0;
    for (let i = 0; i < A.n; i++) {
      // cuenta el punto más cercano de la cabina, no su centro: junto a un bus largo, un carro del otro lado no puede ir primero
      const q = A.l[i], V = cabinas.tipo(q.tipo)?.sol, dx = vista.x - q.x, dz = vista.z - q.z, lx = dx * q.c - dz * q.s, lz = dx * q.s + dz * q.c;
      q.cerca = V ? Math.hypot(Math.max(Math.abs(lx) - V[4], 0), Math.max(V[5] - lz, lz - V[6], 0)) : q.d;
      A.orden.push(q);
    }
    A.orden.sort((a, b) => a.cerca - b.cerca);
    for (const q of A.orden) pintaVehiculo(q);
    A.n = 0;
  }
  // Un error aquí no puede detener la imagen: se vuelve a las figuras de siempre
  function cae(e) {
    yo.falla = e;
    yo.listo = false;
    yo.sinSelector?.();
    for (const l of [...mallas, sombra, vidrio]) l?.cierra(false);
    for (const M of cambiados) cambiaFigura(M, false);
    J.tipo = null;
    adentro.n = 0;
    controlJuego.solidos = [];
    console.warn('Vuelven las figuras de siempre:', e.message, e.stack);
    return false;
  }
  yo.cierra = () => {
    nCuadro++;
    if (yo.listo) try { cierra(); } catch (e) { cae(e); }
  };
  yo.camina = dt => { try { return camina(dt); } catch (e) { return cae(e); } };
  yo.peaton = (i, r, Y, d, dt) => { try { return peaton(i, r, Y, d, dt); } catch (e) { return cae(e); } };
  yo.personaje = (q, clave, dt, habla, mirar) => { try { return personaje(q, clave, dt, habla, mirar); } catch (e) { return cae(e); } };
  yo.monta = (azar, x, y, z, s, c, p, d, v, inclina) => { try { return monta(azar, x, y, z, s, c, p, d, v, inclina); } catch (e) { return cae(e); } };
  yo.maneja = (azar, tipo, x, y, z, s, c, p, d, cab, lad) => { try { maneja(azar, tipo, x, y, z, s, c, p, d, cab, lad); } catch (e) { cae(e); } };
  yo.interior = (azar, tipo, x, y, z, s, c, p, d, conGente) => { try { interiorSolo(azar, tipo, x, y, z, s, c, p, d, conGente); } catch (e) { cae(e); } };
  function cierra() {
    const como = `${!!est.juego}${!!est.andar}`;
    if (como !== visto) { visto = como; J.pide = ''; reparte(); }
    abre();
    Propios.pinta(vacio);
    cuadroJugador();
    renueva();
    cuadroQuietos();
    pintaVehiculos();
    for (const l of [...mallas, sombra, vidrio]) l.cierra(true);
    vivas = 1;
    abierto = false;
  }
  let vivas = 1; // la fila viva 0 es de quien juega

  // ================================================================ quien juega
  yo.jugadores = JUGADORES;
  const elegibles = Object.keys(JUGADORES);
  yo.elegida = (() => {
    let k = null;
    try { k = localStorage.getItem(CLAVE); } catch (e) { /* sin almacenamiento */ }
    return elegibles.includes(k) ? k : elegibles[Math.random() * elegibles.length | 0];
  })();
  // Si nadie elige, sale al azar entre los cuatro y desde la primera salida queda siempre la misma persona
  let recordada = false;
  function recuerda() {
    recordada = true;
    try { localStorage.setItem(CLAVE, yo.elegida); } catch (e) { /* sin almacenamiento */ }
  }
  yo.elige = k => {
    if (!elegibles.includes(k)) return;
    yo.elegida = k;
    recuerda();
    dispatchEvent(new CustomEvent('persona', { detail: k }));
    if (yo.listo) { traeJugador(); reparte(); }
  };
  // Cómo va vestida según el modo
  const traje = (k, modo) => `${k}+${modo === 'pie' ? (est.juego ? 'obra' : 'chaleco') : modo === 'moto' ? 'motochaleco' : modo === 'bici' ? 'bici' : 'chaleco'}`;
  const traeJugador = () => { const c = est.andar && est.andar !== 'pie' && est.andar !== 'moto' && est.andar !== 'bici'; return pide(traje(yo.elegida, est.andar || 'pie'), c); };
  const J = { P: null, W: null, R: null, G: new Float32Array(288), ciclo: Math.random(), anda: 0, corre: 0, labor: 0, giro: 0, t: Math.random() * 40, gi: 0, ca: 0, alza: 0, apoya: 1, modo: '', tipo: null };
  // Paso a paso a pie. Lo llama el modelo de bici.js; devuelve falso si todavía va la figura anterior
  const camina = dt => {
    if (!yo.listo || !J.tipo) return false;
    const v = Math.abs(B.v), s = J.tipo.s, C = PERSONAS.clips[s], a = s === 'f' ? 'camina' : 'camina2', k = clamp((v - 2.25) / .9, 0, 1), va = (x, y, r) => x + (y - x) * (1 - Math.exp(-dt * r)), enPiso = Marcha.pie.fase === 'suelo' || Marcha.pie.fase === 'toma';
    J.anda = va(J.anda, clamp(v / .55, 0, 1), v > .1 ? 9 : 10);
    J.corre = va(J.corre, k * k * (3 - 2 * k), 7);
    J.labor = va(J.labor, controlJuego.accion && v < .3 ? 1 : 0, 6);
    J.giro = va(J.giro, clamp(B.dobla || 0, -1.4, 1.4), 7);
    // al apurar el paso crecen por igual la zancada y la cadencia
    J.kA = clamp(Math.sqrt(v / TRANCO[s][a]), .7, 1.26);
    J.kC = clamp(Math.sqrt(v / TRANCO[s].corre), .85, 1.46);
    const zancada = talla(J.tipo) * ((TRANCO[s][a] * C[a][1] / C[a][2] * J.kA) * (1 - J.corre) + (TRANCO[s].corre * C.corre[1] / C.corre[2] * J.kC) * J.corre), antes = Math.floor(J.ciclo * 2 + .5);
    if (v < .06) J.parte = true;
    else if (J.parte) { // arranca con el pie que va en el aire o el que quedó atrás; el otro ya está apoyado
      J.parte = false;
      const [i, d] = PIES;
      J.ciclo = i.paso || !d.paso && i.atras < d.atras - .02 ? .64 : .14;
    }
    const l = Math.hypot(B.x - J.bx, B.z - J.bz);
    J.bx = B.x;
    J.bz = B.z;
    if (enPiso) {
      let r = 1;
      const e = clamp((v - 3.7) / 2, 0, 1) * J.corre;
      if (e > .01) { pisa(J.tipo, 'corre', J.ciclo + PASO[s].corre, _p2); r = 1 / (1 + .95 * e * (1 - Math.max(..._p2))); } // esprintando se alarga el vuelo entre un pie y otro, no el paso apoyado: la cadencia queda humana
      J.ciclo += (l < 1 ? l : v * dt) / zancada * r;
    }
    J.t += dt;
    if (enPiso && v > .4 && Math.floor(J.ciclo * 2 + .5) !== antes) sonido.paso(B.v);
    return true;
  };
  // velocidad de cada paso medida en la suela apoyada (m/s, a tamaño original)
  const TRANCO = { f: { camina: 1.235, corre: 2.95 }, m: { camina2: 1.338, corre: 2.915 } };
  // cuadro en el que el pie izquierdo va más adelante, para que caminar y correr coincidan
  const PASO = { f: { camina: 7 / 36, corre: 5 / 23 }, m: { camina2: 6 / 32, corre: 17 / 22 } };
  // Pendiente del piso donde alguien está de pie: se mide una vez. Un escalón no cuenta
  function ladera(q) {
    const h = (x, z) => pisoCalle(q.x + x, q.z + z), d = v => Math.abs(v) < .13 ? v / .5 : 0;
    q.gx = d(h(.25, 0) - h(-.25, 0));
    q.gz = d(h(0, .25) - h(0, -.25));
  }
  const vira = d => ((d + 540) % 360 + 360) % 360 - 180;
  function posaAPie(t, dt) {
    const s = t.s, G = J.G, a = s === 'f' ? 'camina' : 'camina2', va = (x, y, r) => x + (y - x) * (1 - Math.exp(-dt * r));
    J.P = J.P || pose(); J.W = J.W || pose(); J.R = J.R || pose();
    if (Cuerpo.cuadro(J, t, dt)) { // en el aire, rodando o trepando, la pose es de cuerpo.js
      Cuerpo.posa();
      J.giro = 0;
      const [gi, ca] = Cuerpo.mirada(0, 0);
      J.gi = va(J.gi, gi * .5, 5);
      J.ca = va(J.ca, ca * .5, 5);
      if (Marcha.pie.fase !== 'rueda') mira(G, J.gi * rad, J.ca * rad);
      Cuerpo.funde();
      return G;
    }
    const siembra = est.juego && juego.actual && juego.actual.m.pasos[juego.actual.i]?.t === 'siembra';
    muestra(J.P, s, 'quieto', J.t / dura(t.e, 'quieto'));
    J.oye = va(J.oye || 0, Marcha.enfoca ? 1 : 0, 3);
    if (J.oye > .01) junta(J.P, muestra(J.R, s, 'escucha', J.t / dura(t.e, 'escucha')), J.oye);
    if (J.anda > .003) {
      muestra(J.W, s, a, J.ciclo + PASO[s][a]);
      if (J.corre > .003) junta(J.W, muestra(J.R, s, 'corre', J.ciclo + PASO[s].corre), J.corre);
      junta(J.P, J.W, J.anda);
    }
    if (J.labor > .003) junta(J.P, muestra(J.R, s, siembra ? 'agachado' : 'trabaja', J.t / dura(t.e, siembra ? 'agachado' : 'trabaja')), J.labor);
    PERSONAS.globales(J.P.q, 0, J.P.t, 0, t.e, G);
    Cuerpo.marcha();
    // zancada más larga y pies sobre la pendiente
    const k = 1 + ((J.kA * (1 - J.corre) + J.kC * J.corre || 1) - 1) * J.anda, p = Math.tan(B.cabeceo || 0), baja = Math.max(0, k - 1) * .09 * J.anda + Math.min(.1, Math.abs(p) * .13) * J.anda;
    planta(t, G, k, p, baja, dt, Cuerpo.suma);
    // la mirada: hacia donde apunta la cámara, o a la persona con quien se habla
    const F = Marcha.enfoca && Marcha.foco;
    let gi = F ? vira(Math.atan2(F.x - B.x, F.z - B.z) / rad - B.g) : vira(Marcha.cg - B.g), ca = F ? 0 : clamp((Marcha.ci - 12) * .35, -14, 16);
    if (Math.abs(gi) > 115) gi = 0;
    if (!F) [gi, ca] = Cuerpo.mirada(gi, ca);
    J.gi = va(J.gi, clamp(gi, -66, 66) * (1 - J.labor), 5);
    J.ca = va(J.ca, ca * (1 - J.labor), 5);
    Cuerpo.encima();
    mira(G, J.gi * rad, J.ca * rad);
    Cuerpo.funde();
    return G;
  }
  // ---- pies plantados: mientras una suela toca el piso no se mueve de su sitio, y la diferencia con la animación se deshace en el aire.
  // Quieto, si un pie quedó lejos de donde descansa, da un paso corto. Cada pie se apoya en el piso que de verdad tiene debajo.
  // x, z, a: corrimiento y giro respecto a la animación (mundo). q: dónde quedaron talón, bola y punta. paso: avance del paso corto (0, ninguno)
  const PIES = [16, 20].map(h => ({ h, x: 0, z: 0, a: 0, q: [[0, 0], [0, 0], [0, 0]], g: 0, paso: 0, dura: .3, de: [0, 0, 0], sube: 0, piso: 0, alto: 0, atras: 0, toca: 0 }));
  const suaveza = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const pto = (M, b, q) => [0, 4, 8].map(r => M[b * 12 + r] * q[0] + M[b * 12 + r + 1] * q[1] + M[b * 12 + r + 2] * q[2] + M[b * 12 + r + 3]), suela = (M, U, i) => U[i].map((q, j) => pto(M, 18 + i * 4 + (j ? 1 : 0), q));
  // Qué parte de cada suela pisa a lo largo de un paso: está abajo y va hacia atrás a la velocidad de la marcha. 48 momentos x 2 pies x 3 puntos
  function pisa(t, clip, u, r) {
    const U = t.suela, K = U.pisa || (U.pisa = {});
    if (!K[clip]) {
      const l = K[clip] = new Float32Array(288), C = PERSONAS.clips[t.s][clip], V = TRANCO[t.s][clip], P = pose(), M = [0, 1].map(() => new Float32Array(288)), h = .25 / C[1];
      for (let k = 0; k < 48; k++) {
        [-h, h].forEach((d, n) => { muestra(P, t.s, clip, k / 48 + d); PERSONAS.globales(P.q, 0, P.t, 0, t.e, M[n]); });
        for (let i = 0; i < 2; i++) {
          const a = suela(M[0], U, i), b = suela(M[1], U, i);
          for (let j = 0; j < 3; j++) l[k * 6 + i * 3 + j] = (1 - suaveza(.010, .024, (a[j][1] + b[j][1]) / 2)) * (1 - suaveza(.38, .62, Math.abs((a[j][2] - b[j][2]) / (2 * h * C[1] / C[2]) / V - 1)));
        }
      }
    }
    const f = (u - Math.floor(u)) * 48, a = Math.floor(f) % 48, b = (a + 1) % 48, m = f - Math.floor(f);
    for (let j = 0; j < 6; j++) r[j] = K[clip][a * 6 + j] * (1 - m) + K[clip][b * 6 + j] * m;
    return r;
  }
  const _p1 = [0, 0, 0, 0, 0, 0], _p2 = [0, 0, 0, 0, 0, 0];
  function planta(t, G, k, p, baja, dt, cuerpo) {
    const C0 = Marcha.M.g.position, e = talla(t), g = B.g * rad, s = Math.sin(g), c = Math.cos(g), z0 = G[11] * .5, E = Marcha.entorno, U = t.suela;
    const nuevo = nCuadro - (J.nPies || -9) > 2 || Math.hypot(C0.x - J.px, C0.z - J.pz) > 1.2 || J.suela !== U, quieto = Math.abs(B.v) < .15 && J.anda < .6;
    J.nPies = nCuadro; J.px = C0.x; J.pz = C0.z; J.suela = U;
    const enW = J.anda > .003 && J.anda < .995; // a medio camino entre estar quieto y andar, la altura de la suela sale del paso y no de la mezcla
    if (enW) PERSONAS.globales(J.W.q, 0, J.W.t, 0, t.e, _G);
    const marcha = Math.abs(B.v) > .15 ? suaveza(0, .2, J.anda) : 0, a = t.s === 'f' ? 'camina' : 'camina2';
    if (marcha) {
      pisa(t, a, J.ciclo + PASO[t.s][a], _p1);
      if (J.corre > .01) { pisa(t, 'corre', J.ciclo + PASO[t.s].corre, _p2); for (let j = 0; j < 6; j++) _p1[j] += (_p2[j] - _p1[j]) * J.corre; }
    }
    const L = PIES.map((S, i) => {
      const h = S.h, o = lugar(G, h + 2), [x, y] = ejesDe(G, h + 2), P = suela(G, U, i), dz = (k - 1) * (o[2] - z0), bajo = Math.min(P[0][1], P[1][1], P[2][1]);
      const alto = enW ? Math.max(0, Math.min(...suela(_G, U, i).map(q => q[1]))) * J.anda : Math.max(0, bajo);
      let dy = alto - bajo;
      o[2] += dz;
      const W = P.map(q => [(q[0] * c + (q[2] + dz) * s) * e + C0.x, (-q[0] * s + (q[2] + dz) * c) * e + C0.z]), ax = (o[0] * c + o[2] * s) * e + C0.x, az = (-o[0] * s + o[2] * c) * e + C0.z, psi = Math.atan2(W[2][0] - W[0][0], W[2][1] - W[0][1]);
      const w = P.map((q, j) => (1 - suaveza(.007, .018, q[1] + dy)) * (1 - marcha) + _p1[i * 3 + j] * marcha), n = w[0] + w[1] + w[2] || 1, C = nuevo || S.paso ? 0 : suaveza(.10 * marcha, 1 - .48 * marcha, Math.max(...w)), afloja = Math.exp(-dt * 11);
      const vuela = Math.max(alto, .013 * marcha) * (1 - C); // el pie apoyado queda a ras; el que pasa no roza
      dy = vuela - bajo;
      let sube = 0;
      if (nuevo) S.x = S.z = S.a = S.paso = 0;
      if (S.paso) {
        S.paso = Math.min(1, S.paso + dt / S.dura);
        const q = 1 - suaveza(0, 1, S.paso);
        [S.x, S.z, S.a] = S.de.map(v => v * q);
        sube = Math.sin(Math.PI * S.paso) * S.sube;
        if (S.paso >= 1) S.paso = 0;
      } else S.a = S.a * (C + (1 - C) * afloja) * (1 - C) + clamp(vira((S.g - psi) / rad) * rad, -.9, .9) * C;
      const ca = Math.cos(S.a), sa = Math.sin(S.a), R = W.map(([u, v]) => [ax + (u - ax) * ca + (v - az) * sa, az - (u - ax) * sa + (v - az) * ca]);
      if (!S.paso && !sube) {
        let ox = 0, oz = 0;
        if (C > 0) for (let j = 0; j < 3; j++) { ox += w[j] / n * (S.q[j][0] - R[j][0]); oz += w[j] / n * (S.q[j][1] - R[j][1]); }
        S.x = ox * C + S.x * afloja * (1 - C);
        S.z = oz * C + S.z * afloja * (1 - C);
        const l = Math.hypot(S.x, S.z), tope = .5 - .24 * marcha;
        if (l > tope) { S.x *= tope / l; S.z *= tope / l; }
      }
      R.forEach((q, j) => { S.q[j][0] = q[0] + S.x; S.q[j][1] = q[1] + S.z; });
      S.g = psi + S.a;
      S.alto = vuela + sube;
      S.toca = C;
      S.atras = ((S.q[1][0] - C0.x) * s + (S.q[1][1] - C0.z) * c);
      // el piso bajo este pie: un sardinel, una rampa o la pendiente
      const plano = C0.y + ((S.q[1][0] + S.q[0][0]) / 2 - C0.x) * s * p + ((S.q[1][1] + S.q[0][1]) / 2 - C0.z) * c * p, real = E?.piso ? E.piso((S.q[1][0] + S.q[0][0]) / 2, (S.q[1][1] + S.q[0][1]) / 2, plano, .4) : plano, meta = clamp(real - plano, -.22, .22);
      S.piso = nuevo ? meta : S.piso + (meta - S.piso) * (1 - Math.exp(-dt * (C > .5 ? 40 : 18))); // cuánto se aparta de la pendiente general
      const zf = ((ax + S.x - C0.x) * s + (az + S.z - C0.z) * c) / e;
      const T = [((ax + S.x - C0.x) * c - (az + S.z - C0.z) * s) / e, o[1] + dy + sube + zf * p + S.piso / e + (o[1] - bajo) * (Math.sqrt(1 + p * p) - 1), zf];
      return [T, x, y, ca, sa];
    });
    // el cuerpo se inclina o se recuesta en una pierna con los pies ya puestos en su sitio
    if (cuerpo) {
      baja += cuerpo.baja;
      if (Math.abs(cuerpo.pitch) > .002) gira(G, TODO, eje([1, 0, 0], cuerpo.pitch), [0, 0, 0]);
      if (Math.abs(cuerpo.roll) > .002) gira(G, TODO, eje([0, 0, 1], -cuerpo.roll), [0, 0, 0]);
      if (cuerpo.dx) mueve(G, TODO, cuerpo.dx, 0, 0);
    }
    // cuánto debe bajar la cadera para que las piernas alcancen
    let falta = 0;
    PIES.forEach(({ h }, i) => {
      const T = L[i][0], H = lugar(G, h), K = lugar(G, h + 1), l = (largo(resta(K, H)) + largo(resta(lugar(G, h + 2), K))) * .997, d2 = (T[0] - H[0]) ** 2 + (T[2] - H[2]) ** 2;
      falta = Math.max(falta, (H[1] - T[1] - Math.sqrt(Math.max(.05, l * l - d2))) * (1 - marcha * (1 - PIES[i].toca))); // el pie que va en el aire no jala la cadera
    });
    const meta = Math.max(baja, Math.min(falta, .26 - .10 * marcha));
    J.baja = nuevo || meta > J.baja ? meta : J.baja + (meta - J.baja) * (1 - Math.exp(-dt * 9));
    if (J.baja > .001) mueve(G, TODO, 0, -J.baja, 0);
    const R = eje([1, 0, 0], -Math.atan(p));
    PIES.forEach((S, i) => {
      const [T, x, y, ca, sa] = L[i], por = q => { const v = [q[0] * ca + q[2] * sa, q[1], -q[0] * sa + q[2] * ca]; return [v[0], R[4] * v[1] + R[5] * v[2], R[7] * v[1] + R[8] * v[2]]; };
      dobla(G, S.h, S.h + 1, S.h + 2, T, null);
      orienta(G, S.h + 2, por(x), por(y));
    });
    if (quieto && !nuevo) { // ¿alguno quedó lejos? primero el que más; el otro sale cuando este ya va bajando
      const [a, b] = PIES, malo = S => S.paso ? 0 : Math.hypot(S.x, S.z) + Math.abs(S.a) * .13, S = malo(a) > malo(b) ? a : b, otro = S === a ? b : a, m = malo(S);
      if (m > .045 && (otro.paso ? otro.paso > .7 : otro.toca > .6)) { S.paso = 1e-3; S.dura = .22 + Math.min(.16, m * .4); S.sube = .022 + Math.min(.05, m * .14); S.de = [S.x, S.z, S.a]; }
    }
  }
  const va3 = (a, b, k) => a + (b - a) * k;
  const APOYO = { moto: 1, agacha: 0, cuelga: 0, frena: 0 }, EJE_MOTO = unidad([0, .92, -.40]);
  function posaVehiculo(t, dt, M, primera, modo = est.andar) {
    const G = J.G, va = (x, y, r) => x + (y - x) * (1 - Math.exp(-dt * r));
    const F = primera ? 0 : clamp(vira(Marcha.cg + (Marcha.mx || 0) - B.g), -70, 70) * .55 + (B.volante || 0) * 38;
    J.gi = va(J.gi, F, 4);
    if (modo === 'moto') {
      APOYO.moto = va(APOYO.moto, Math.abs(B.v) < 1.1 ? 1 : 0, 6);
      // de prisa se agacha tras el manubrio; al frenar se incorpora; en la curva el cuerpo entra y la rodilla de adentro se abre
      const v = Math.abs(B.v), veloz = Math.min(1, v / 16), dentro = -B.incl * clamp((v - 5) / 7, 0, 1);
      APOYO.agacha = va(APOYO.agacha, clamp((v - 15) / 10, 0, 1) * (B.gas ? 1 : .55), 2.6);
      APOYO.cuelga = va(APOYO.cuelga, dentro, 7);
      APOYO.frena = va(APOYO.frena, clamp(-(Marcha.aLon || 0) / 9, 0, 1), 7);
      const a = APOYO.moto, w = APOYO.cuelga, k = clamp((Math.abs(w) - .22) / .35, 0, 1), rodilla = l => .26 + (l * w > 0 ? k * .85 : 0);
      const R = eje(EJE_MOTO, B.volante), por = q => [R[0] * q[0] + R[1] * q[1] + R[2] * q[2], R[3] * q[0] + R[4] * q[1] + R[5] * q[2], R[6] * q[0] + R[7] * q[1] + R[8] * q[2]];
      const mano = l => [suma([0, .84, .40], por([l * .3175, .1885, -.1075])), por([.135, l * .005, l * -.045])]; // la mitad del caucho de cada puño y hacia dónde va (creaMoto, en bici.js)
      return poseSentada(t.e, { cadera: [w * .11, .915 + APOYO.agacha * .005, -.225 - APOYO.agacha * .05], tronco: .10 + veloz * .10 + APOYO.agacha * .34 - APOYO.frena * .07, curva: .08 + APOYO.agacha * .16, ladea: (B.incl + w) * -.25 - w * .16, pies: [[.185 + .15 * a, .43 + (.115 - .43) * a, .02 + .06 * a, .04 * (1 - a)], [-.185, .43, .02, .04]], abres: [rodilla(1), rodilla(-1)], manos: [mano(1), mano(-1)], codo: .8 + APOYO.agacha * .3, mira: J.gi * rad }, G);
    }
    if (modo === 'bici') {
      const s = Math.sin(M.dir.rotation.y), c = Math.cos(M.dir.rotation.y), q = Math.sin(M.giro) * (M.vaiven || 0);
      const por = ([x, y, z]) => [x * c + z * s, y, -x * s + z * c], mano = l => [suma([0, 0, .372], por([l * .2575, 1.024, -.0755])), por([.115, l * .012, l * -.057])]; // creaBici, en bici.js
      const e = Marcha.esprinta || 0, p = M.apoya || 0; // e: de pie sobre los pedales; p: detenida, con el pie izquierdo en el piso
      const pie = (l, i) => {
        const a = M.giro + (i ? Math.PI : 0), y = .285 - Math.sin(a) * .17, z = -.06 + Math.cos(a) * .17, punta = .10 + .22 * Math.sin(a), n = l > 0 ? p : 0;
        return [l * (.115 + .135 * n), va3(y + .098, .115, n), va3(z - .085, -.02, n), -punta * (1 - n)];
      };
      return poseSentada(t.e, { cadera: [q * .012 + (.9 + e * .2) * M.vence * e + p * .03, .985 + e * .125 + Math.abs(Math.cos(M.giro)) * e * .02 - p * .02, -.255 + e * .19 + p * .05], tronco: .27 + e * .20, curva: .16, ladea: q * -.02 - M.vence * e * .9 + p * .05, pies: [pie(1, 1), pie(-1, 0)], abre: .05, sube: .5, manos: [mano(1), mano(-1)], codo: .55, mira: J.gi * rad, ca: -.05 }, G);
    }
    const T = M.timon;                                 // carro y volqueta: { x, y, z, r, inclina, giro, pies }
    const mece = primera ? 0 : 1;                      // el cuerpo cede hacia afuera en la curva y hacia adelante al frenar
    const lado = clamp(Marcha.aLat || 0, -9, 9) * .009 * mece, adelante = clamp(-(Marcha.aLon || 0), -5, 9) * .007 * mece;
    return poseSentada(t.e, { ojo: [M.ojo[0] - lado * .55, M.ojo[1] - .012, M.ojo[2] + adelante * .5 - (primera ? .035 : 0)], ladea: lado, tronco: T.tronco + adelante, pies: T.pies, abre: .16, aro: T, giro: T.gira(), mira: J.gi * rad }, G);
  }
  // El andén con volumen de edificios.js llega por celdas, a veces con el jugador ya quieto en el sitio: se renueva el piso de andar.js para que los pies no queden hundidos
  const suelo = { n: 0, t: 0 };
  function renuevaPiso() {
    const E = Marcha.entorno, n = ciudad.capas.vias?.length || 0, t = performance.now();
    if (n === suelo.n || !E?.junta || E.obra || t - suelo.t < 350) return;
    suelo.n = n;
    suelo.t = t;
    E.obra = E.junta(B.x, B.z, Marcha.piso);
  }
  // Interior de un vehículo propio, con o sin quien lo maneja. t: persona; fila: su pose
  function vacio(tipo, x, y, z, s, c, cab, lad, t, fila) {
    const d = seVe(x, y, z), lim = lejosAdentro(tipo);
    if (d < 0 || d > lim) return;
    const q = anotaVehiculo(tipo, 0, x, y, z, s, c, cab, lad, d, clamp((d / lim - .82) / .18, 0, 1));
    q.propio = true;
    if (t?.vidrio) sienta(q, 0, t, fila);
  }
  // Quien sube a su vehículo o baja de él: la pose va en el marco del vehículo (propios.js)
  function cuadroSubida(V, t, dt) {
    const v = V.p, G = Cuerpo.monta(J, t, dt, V), f = [guardaViva(0, G, t.e), VIVA, 0], d = seVe(v.x, v.y, v.z), c0 = lugar(G, 0), x = c0[0] * V.esc, z = c0[2] * V.esc;
    if (v.dentro) vacio(v.tipo, v.x, v.y, v.z, v.s, v.c, v.rx, V.rz, t, f[0]);
    if (v.modo === 'bici') {
      v.M.yelmo.visible = V.k > V.traje;
      if (V.k > V.traje) yelmo(v.M, G, t);
    }
    if (Marcha.vista === 2) return;
    dibuja(t, Math.min(d < 0 ? 3 : d, vista.lim[0] * .9 / vista.k), { x: v.x, y: v.y, z: v.z, s: v.s, c: v.c, pz: v.rx, px: V.rz, esc: V.esc, vela: 0 }, f, BLANCO, 4);
    ciudad.manchas?.pon(v.x + x * v.c + z * v.s, v.y + V.u + .02, v.z - x * v.s + z * v.c, v.s, v.c, 0, 1, 1, 1, .17, .13, .12 + 1.2 * V.k, 0, 0, 0, 0);
  }
  function cuadroJugador() {
    if (est.bici && B.o) renuevaPiso();
    const M = Marcha.M;
    if (!est.bici || !M || !est.andar) { J.tipo = null; return; }
    if (!recordada) recuerda();
    const V = Propios.escena, nombre = traje(yo.elegida, V && V.k > V.traje ? V.p.modo : est.andar), dentro = est.andar === 'carro' || est.andar === 'volqueta' || !!V && V.k > V.traje && !!V.p.dentro, clave = nombre + (dentro ? '|vidrio' : '');
    let t = yo.tipos[nombre];
    if (!t || dentro && !t.vidrio) {
      if (J.pide !== clave) { J.pide = clave; traeJugador(); } // a pie y en carro el traje es el mismo, pero en el carro falta ordenarlo para verlo tras el vidrio
      // mientras llega, sirve otro traje de la misma persona o, si apenas se eligió, quien venía jugando: el vehículo nunca va vacío
      const l = Object.values(yo.tipos).filter(q => q.clave === yo.elegida);
      t = t || l.find(q => dentro ? q.vidrio : est.andar === 'pie' || q.nombre.includes(est.andar)) || l[0] || J.ultimo || null;
    }
    // la figura anterior se queda hasta que la nueva termina de aparecer
    if (t && !M.conPersona && M.g.visible && nCuadro - (J.vieja || -9) < 3 && !tapado() && !dentro) { if (!(J.vela > 0)) J.vela = 1; }
    J.vela = t && J.vela > 0 && !tapado() ? J.vela - vista.dt / .4 : 0;
    if (!t && M.g.visible) J.vieja = nCuadro;
    if (J.vela > 0) J.vieja = nCuadro; else cambiaFigura(M, !!t);
    const antes = J.tipo;
    J.tipo = t;
    if (t) J.ultimo = t;
    if (!t || !M.g.visible) return;
    if (ciudad.emboladores?.ocupado) return;           // está sentada en un puesto y la dibuja emboladores.js
    if (!antes) yo.camina(0);
    abre();
    if (V) return cuadroSubida(V, t, vista.dt);
    const primera = Marcha.vista === 2, pie = est.andar === 'pie', dt = vista.dt, R = M.g.rotation, Q = M.g.position;
    if (primera && pie) return;
    const G = pie ? posaAPie(t, dt) : posaVehiculo(t, dt, M, primera);
    if (!pie) Cuerpo.fundeVehiculo(J, t, dt);
    const f = [guardaViva(0, G, t.e), VIVA, 0], g = B.g * rad, d = seVe(Q.x, Q.y, Q.z);
    if (pie) for (let i = 0; i < 2; i++) PISADA[VIVA * 10 + i * 5 + 4] = PIES[i].alto;
    if (pie) return dibuja(t, Math.min(d < 0 ? 3 : d, vista.lim[0] * .9 / vista.k), { x: Q.x, y: Q.y, z: Q.z, s: Math.sin(g), c: Math.cos(g), pz: Math.tan(B.cabeceo || 0), esc: talla(t), piso: Q.y - Marcha.aire + .02, vela: J.vela }, f, BLANCO, 4);
    const K = dentro ? M.cuerpo.rotation : { x: 0, z: 0 }, cab = R.x + K.x, lad = R.z + K.z, alza = dentro ? M.cuerpo.position.y : 0; // la persona sube y baja con la cabina
    if (est.andar === 'bici') yelmo(M, G, t);
    if (dentro && !primera) { const T = M.timon; ponTimon(tex.viva.image.data, 0, T.x, T.y, T.z, T.r / RADIO, T.inclina, T.gira()); }
    if (dentro && !primera) {
      const q = anotaVehiculo(est.andar === 'carro' ? cabinas.SEDAN : cabinas.VOLQUETA, 0, Q.x, Q.y + alza, Q.z, Math.sin(g), Math.cos(g), cab, lad, Math.max(d, 0), 0);
      q.propio = true;
      return sienta(q, 0, t, f[0]);
    }
    dibuja(t, 1, { x: Q.x, y: Q.y + alza, z: Q.z, s: Math.sin(g), c: Math.cos(g), pz: cab, px: lad, vela: J.vela, ind: dentro ? t.timonel : null }, f, BLANCO, 2 + (primera ? 1 : 0));
  }
  const talla = t => t.s === 'f' ? .95 : t.e === 'n' ? 1 : .965;
  // Muestra la persona o la figura de siempre: se apagan por capas, sin tocar la visibilidad que maneja andar.js
  const cambiados = new Set();
  function cambiaFigura(M, nueva) {
    if (M.conPersona === nueva) return;
    M.conPersona = nueva;
    cambiados.add(M);
    for (const o of M.figura || []) o.traverse(q => { if (nueva) q.layers.disableAll(); else q.layers.set(0); });
    for (const o of M.soloPersona || []) o.traverse(q => { if (nueva) q.layers.set(0); else q.layers.disableAll(); });
  }
  // El casco de la bicicleta va pegado a la cabeza
  const _mY = new THREE.Matrix4();
  function yelmo(M, G, t) {
    const E = PERSONAS.esq[t.e], S = new Float32Array(12), c = t.s === 'f' ? [0, 1.6251 + .028, -.0301] : [0, 1.6975 + .026, .0379 - .01], k = t.s === 'f' ? .97 : 1;
    if (!M.yelmo) return;
    PERSONAS._x(G, 60, E.inv, 60, S, 0);
    M.yelmo.matrixAutoUpdate = false;
    M.yelmo.matrix.set(S[0], S[1], S[2], S[3], S[4], S[5], S[6], S[7], S[8], S[9], S[10], S[11], 0, 0, 0, 1).multiply(_mY.set(k, 0, 0, c[0], 0, k, 0, c[1] - 1.722 * k, 0, 0, k, c[2] - .125 * k, 0, 0, 0, 1));
    M.yelmo.matrixWorldNeedsUpdate = true;
  }

  // ================================================================ personajes de las misiones y obreros
  // q: { x, y, z, g, alto }. habla: 1 habla, -1 escucha, 0 nada. Devuelve falso si todavía no ha llegado
  const personaje = (q, clave, dt, habla = 0, mirar = null) => {
    if (!yo.listo || !hay(clave.split('+')[0])) return false;
    const nombre = clave === 'carolina' ? 'carolina+obra' : clave;
    if (!yo.tipos[nombre]) {
      pide(nombre);
      abre();
      if (seVe(q.x, q.y, q.z) > 0) { q.vieja = nCuadro; if (Math.hypot(q.x - vista.x, q.z - vista.z) < 60) yo.falta = nCuadro; }
      return false;
    }
    const t = yo.tipos[nombre], A = q.anima || (q.anima = { t: Math.random() * 60, h: 0, e: 0, pasos: 0, g: q.g, gi: 0, P: null, u: Math.random() });
    abre();
    const E = Marcha.entorno;
    if (q.asentada && E && A.piso !== E.t && Math.hypot(q.x - E.x, q.z - E.z) < 25) { A.piso = E.t; q.y = pisoCalle(q.x, q.z); } // el andén pudo llegar después que la persona
    A.t += dt;
    const d = seVe(q.x, q.y, q.z), va = (x, y, r) => x + (y - x) * (1 - Math.exp(-dt * r));
    const vel = Math.abs(vira(q.g - A.g)) / Math.max(dt, .004);
    A.g = q.g;
    A.h = va(A.h, habla > 0 ? 1 : 0, 3.5);
    A.e = va(A.e, habla < 0 ? 1 : 0, 3.5);
    A.pasos = va(A.pasos, clamp(vel / 70, 0, 1), 8);
    A.u += dt * A.pasos / dura(t.e, 'camina2');
    // llegó tarde y a la vista: aparece por puntos sobre la figura anterior, que se queda hasta el final
    if (q.vieja !== undefined) { A.vela = nCuadro - q.vieja < 3 && d > 0 && d < 60 && !tapado() ? 1 : 0; q.vieja = undefined; }
    A.vela = A.vela > 0 && !tapado() ? A.vela - dt / .4 : 0;
    if (d < 0) return true;
    if (d < 24 && A.gx === undefined) { A.x = q.x; A.z = q.z; ladera(A); }
    const g = q.g * rad, s = Math.sin(g), c = Math.cos(g), gx = A.gx || 0, gz = A.gz || 0, p = { x: q.x, y: q.y, z: q.z, s, c, pz: gx * s + gz * c, px: gx * c - gz * s, esc: (t.s === 'f' ? .94 : .96) + ((q.alto || .98) - .98) * .35, piso: q.y + .02, vela: A.vela };
    const reposo = q.labor ? 'trabaja' : 'quieto', D = dura(t.e, reposo);
    if (d < 16 && vivas < VIVAS) {
      const P = A.P || (A.P = [pose(), pose(), new Float32Array(288)]), s = t.s;
      muestra(P[0], s, reposo, A.t / D);
      if (A.e > .01) junta(P[0], muestra(P[1], s, 'escucha', A.t / dura(t.e, 'escucha')), A.e);
      if (A.h > .01) junta(P[0], muestra(P[1], s, 'habla', A.t / dura(t.e, 'habla')), A.h);
      if (A.pasos > .01) junta(P[0], muestra(P[1], s, 'camina2', A.u), A.pasos * .75); // al voltearse da pasos, no gira como un trompo
      PERSONAS.globales(P[0].q, 0, P[0].t, 0, t.e, P[2]);
      let gi = 0;
      if (mirar && d < 14) { gi = vira(Math.atan2(mirar.x - q.x, mirar.z - q.z) / rad - q.g); if (Math.abs(gi) > 105) gi = 0; }
      A.gi = va(A.gi, clamp(gi, -58, 58), 4);
      mira(P[2], A.gi * rad, 0);
      const k = vivas++;
      dibuja(t, d, p, [guardaViva(k, P[2], t.e), VIVA + k, 0]);
    } else dibuja(t, d, p, cuadro(t.e, A.h > .5 ? 'habla' : reposo, A.t / D));
    return !(A.vela > 0);
  };

  // ================================================================ peatones
  // Quiénes caminan. Quien juega no aparece repetido por la calle; en el juego, un personaje con nombre tampoco sale cerca de donde está él mismo
  const CALLE = ['paola', 'gilberto', 'mensajero', 'laura', 'mateo', 'escolar', 'sara', 'andres', 'ofelia', 'ruben', 'elias', 'medico', 'amparo', 'wilson', 'carolina', 'yuliana', 'obrero', 'gloria', 'luzmarina'];
  const presentes = new Set();
  let revisado = -1e9;
  function miraPresentes() {
    if (vista.t - revisado < 900) return;
    revisado = vista.t;
    presentes.clear();
    if (est.juego && typeof MISIONES !== 'undefined') for (const m of MISIONES) if (Math.hypot(m.en[0] - B.x, m.en[1] - B.z) < 270) presentes.add(m.persona);
  }
  const TINTES = [[1, 1, 1], [.72, .84, 1.06], [1.05, .80, .72], [.80, .98, .78], [1.02, .95, .74], [.62, .62, .66], [.90, .74, .98], [1.12, 1.08, 1.0], [.58, .74, .80], [.98, .62, .60]];
  // Una blusa clara de manga larga con tono cálido se confunde con la piel y la persona parece sin camisa: esas llevan tonos fríos
  const FRIOS = [[.62, .80, 1.08], [.70, .96, .80], [.55, .56, .62], [.80, .62, .98], [.50, .70, .80], [.95, .42, .46]];
  // Ropa de oficio: tonos cercanos al propio, para que dos iguales no parezcan calcados
  const SOBRIO = { carolina: FRIOS, luzmarina: [[1, 1, 1], ...FRIOS], medico: [[1, 1, 1], [.98, .93, .82], [.76, .88, 1], [.70, .90, .82]], yuliana: [[1, 1, 1], [.80, .92, 1.04], [.98, .86, .92]], obrero: [[1, 1, 1], [.90, .93, 1.04], [1.02, .92, .84]], escolar: [[1, 1, 1], [.92, .94, 1.04], [1.04, .97, .88]] };
  // De uniforme se notan más cuando se repiten: salen un tercio de lo que sale el resto
  const PESO = { medico: .33, yuliana: .33, obrero: .33, escolar: .4 };
  const tinteDe = k => { const l = SOBRIO[k] || TINTES; return l[Math.random() * l.length | 0]; };
  const sirve = k => !!yo.tipos[k] && !presentes.has(k) && !((est.juego || est.andar) && k === yo.elegida);
  // Qué tan mal quedaría cada persona en este lugar: cuenta a sus dobles de ahora y de los próximos segundos, según hacia dónde camina cada uno
  const costo = {}, uso = {};
  function mideDobles(i, x, z, hx, hz, v, solo) {
    const G = ciudad.gen;
    let total = 1;
    for (const k of CALLE) costo[k] = uso[k] = 0;
    for (let j = 0; j < Q.t.length; j++) {
      const t = Q.t[j];
      if (!t || j === i || G.e[j] < 0) continue;
      uso[t.nombre]++;
      total++;
      if (solo && t !== solo) continue;
      const dx = G.x[j] - x, dz = G.z[j] - z;
      if (dx > 34 || dx < -34 || dz > 34 || dz < -34) continue;
      const vx = G.hx[j] * G.v[j] - hx * v, vz = G.hz[j] * G.v[j] - hz * v, q = vx * vx + vz * vz, s = q > .01 ? clamp(-(dx * vx + dz * vz) / q, 0, 14) : 0, d = Math.hypot(dx, dz), cerca = Math.hypot(dx + vx * s, dz + vz * s);
      if (d < 13) costo[t.nombre] += 1.5 - d / 13;
      if (cerca < 9) costo[t.nombre] += (1 - cerca / 9) * (1 - s / 20);
    }
    for (const q of [...quietos || [], ...ciudad.emboladores?.gente || []]) if (q.k && costo[q.k] !== undefined) { const d = Math.hypot(q.x - x, q.z - z); if (d < 13) costo[q.k] += 1.5 - d / 13; }
    return total;
  }
  function saca(i, x, z, hx, hz, v) {
    const l = CALLE.filter(sirve);
    if (!l.length) return null;
    const total = mideDobles(i, x, z, hx, hz, v), suma = l.reduce((n, k) => n + (PESO[k] || 1), 0);
    let mejor = null, m = 1e9;
    for (const k of l) {
      const c = costo[k] * 3 + uso[k] / (total * (PESO[k] || 1) / suma) * .5 + Math.random() * .35;
      if (c < m) { m = c; mejor = k; }
    }
    return mejor;
  }
  let Q = null;
  const F32 = n => new Float32Array(n);
  function asigna(i, r) {
    const k = saca(i, r.x, r.z, r.tx, r.tz, ciudad.gen.v[i]);
    if (!k) return false;
    const t = yo.tipos[k], C = PERSONAS.clips[t.s], n = Math.random();
    Q.t[i] = t;
    Q.clip[i] = t.s === 'f' ? (n < .55 ? 'camina' : 'camina2') : k === 'gilberto' || n < .4 ? 'camina' : 'camina2';
    Q.esc[i] = t.e === 'n' ? .92 + Math.random() * .12 : t.s === 'f' ? .92 + Math.random() * .06 : .93 + Math.random() * .055;
    Q.tinte[i] = tinteDe(k);
    Q.u[i] = Math.random();
    Q.r[i] = Math.random() * 40;
    reparteCosas(i, t, k);
    ciudad.gen.v[i] = C[Q.clip[i]][3] * (t.e === 'n' ? .79 : 1) * Q.esc[i] * (.84 + Math.random() * .34) * (Q.cosa[i] === CELULAR ? .86 : 1);
    return true;
  }
  // Unos llevan bolsa, otros miran el celular o hablan por él, y más de la mitad tiene paraguas para cuando llueva
  function reparteCosas(i, t, k) {
    const h = Math.random();
    Q.cosa[i] = Q.dueno[i] = Q.con[i] = 0;
    Q.ab[i] = Q.gi[i] = 0;
    Q.gt[i] = Math.random() * 4;
    Q.te[i] = Math.random() * 9;
    if (t.e === 'n' || k === 'gilberto') return;
    Q.cosa[i] = h < .10 ? CELULAR : h < .16 ? LLAMADA : h < .32 ? BOLSA : 0;
    Q.dueno[i] = Q.cosa[i] !== BOLSA && Math.random() < .68 ? 1 : 0;
    if (Q.cosa[i] || Q.dueno[i]) Q.clip[i] = PASO_CON[t.s];
    Q.con[i] = llevaAhora(i);
    Q.ab[i] = Q.con[i] ? 1 : 0;
  }
  // Qué debería tener en la mano en este momento. El celular se saca y se guarda; el paraguas se abre a los pocos segundos de empezar a llover
  let agua = 0;
  function llevaAhora(i) {
    if (est.cal === 'baja') return 0;
    if (Q.dueno[i] && agua > .4 + 6.5 * (Q.te[i] % 1)) return PARAGUAS;
    const c = Q.cosa[i];
    return c === BOLSA || c && (Q.r[i] + Q.te[i]) % 34 < 21 ? c : 0;
  }
  // Lo que hizo voltear a la gente: un vehículo que pita o que pasa rápido
  const llama = { x: 0, z: 0, t: -1e9 };
  yo.atiende = (x, z) => { llama.x = x; llama.z = z; llama.t = vista.t; };
  // Hacia dónde voltea la cabeza quien está en (x, z) con rumbo (s, c); null si nada le llama la atención
  function atrae(x, z, s, c, curioso) {
    let dx = llama.x - x, dz = llama.z - z;
    if (vista.t - llama.t > 1500 || dx * dx + dz * dz > 330) {
      if (!curioso || !est.bici) return null;
      dx = B.x - x;
      dz = B.z - z;
      const r = Math.abs(B.v) > 4 ? 13 : 4.4, q = dx * dx + dz * dz;
      if (q > r * r || q < .09) return null;
    }
    const g = Math.atan2(dx * c - dz * s, dx * s + dz * c);
    return Math.abs(g) < 1.95 ? clamp(g, -1.2, 1.2) : null;
  }
  function voltea(i, r, d, dt) {
    const G = ciudad.gen;
    let meta = 0;
    if (d < 26 && est.cal !== 'baja') {
      const ocupado = Q.con[i] === CELULAR && Q.ab[i] > .5, a = atrae(r.x, r.z, Q.s[i], Q.c[i], !ocupado && Q.te[i] % 1 < .7);
      if (a !== null) meta = a;
      else if (G.esp[i] < 0) meta = ocupado ? 0 : clamp(Math.sin(Q.r[i] * 1.25) * 2.6, -1, 1) * 1.05; // antes de cruzar mira a los dos lados
      else if ((Q.gt[i] -= dt) < 0) { const ve = Math.random() < .45; Q.gt[i] = ve ? .9 + Math.random() * 1.6 : 1.5 + Math.random() * 5; Q.gm[i] = ve ? (Math.random() < .5 ? -1 : 1) * (.3 + Math.random() * .7) : 0; meta = Q.gm[i]; }
      else meta = ocupado ? 0 : Q.gm[i];
    }
    Q.gi[i] += clamp((meta - Q.gi[i]) * Math.min(1, dt * 6), -3.4 * dt, 3.4 * dt);
    return Math.abs(Q.gi[i]) < .02 ? 0 : Q.gi[i];
  }
  const TELAS = [[.018, .018, .022], [.018, .018, .022], [.02, .04, .13], [.30, .018, .022], [.03, .13, .07], [.16, .02, .07], [.02, .16, .22], [.42, .30, .04]], BOLSAS = [[.50, .34, .18], [.62, .62, .60], [.62, .62, .60], [.10, .28, .16], [.55, .13, .08], [.30, .26, .20]];
  // Pone en la mano, en la pose f, lo que lleva la persona p. echa: qué tanto se inclina el paraguas; n: azar de 0 a 1; abre: qué tanto está abierto el paraguas; u: fase del paso
  function ponCosa(v, f, p, n, abre, u, echa = -.20) {
    const O = ciudad.objetos, b = f[1] * 3, a = MANO[f[0] * 3 + 1] ? f[0] * 3 : b, m = f[2], en = h => (MANO[a + h] * (1 - m) + MANO[b + h] * m) * p.esc, x = en(0), y = en(1), z = en(2), k = v === PARAGUAS ? TELAS[n * TELAS.length | 0] : BOLSAS[n * BOLSAS.length | 0];
    if (!O) return;
    O.pon(p.x + x * p.c + z * p.s, p.y + y, p.z - x * p.s + z * p.c, p.s, p.c, 0, 1, 1, 1, k[0], k[1], k[2], 0, 0, 0, 0);
    if (v === PARAGUAS) O.marcha(1, abre, echa, -.10);
    else if (v === BOLSA) O.marcha(2, 1, Math.sin(u * 6.283) * .13, .05);
    else O.marcha(v === CELULAR ? 3 : 4, 1, v === CELULAR ? .785 : -.38, v === CELULAR ? 0 : -.10);
  }
  // La persona i acaba de aparecer en otro lugar
  yo.nace = i => {
    if (!yo.listo) return;
    if (!Q) armaPeatones();
    Q.t[i] = null;                                     // se decide en cuanto se sepa dónde quedó (renueva)
    Q.x[i] = 1e9;
    Q.vela[i] = 0;
    Q.nueva[i] = 1;
  };
  // Unos cuantos por cuadro: a quien nadie está mirando se le puede cambiar la persona si tiene cerca a su doble o si ya no debe salir
  let turno = 0;
  const RN = { x: 0, z: 0, tx: 0, tz: 0 };
  function renueva() {
    miraPresentes();
    const llueve = ciudad.U.uMojado.value > .5;
    agua = tapado() || nCuadro < corte ? llueve ? 8 : 0 : clamp(agua + (llueve ? vista.dt : -vista.dt), 0, 8);
    if (!Q || yo.enCalle < 5) return;
    const G = ciudad.gen, M = Q.t.length, cien = tapado(), n = cien ? 90 : 14;
    for (let q = 0; q < n; q++) {
      const i = turno = (turno + 1) % M;
      if (G.e[i] < 0 || !(G.hx[i] || G.hz[i])) continue;
      const d = Math.hypot(G.x[i] - vista.x, G.z[i] - vista.z), oculta = cien || vista.t - Q.tv[i] > 1300;
      if (!Q.t[i]) { if (!(oculta || Q.nueva[i] && Q.tv[i] === 0)) continue; }
      else {
        if (!oculta && d < 48) continue;
        const k = Q.t[i].nombre;
        if (sirve(k)) { if (d > 130) continue; mideDobles(i, G.x[i], G.z[i], G.hx[i], G.hz[i], G.v[i], Q.t[i]); if (costo[k] < (oculta ? .3 : .75)) continue; }
      }
      RN.x = G.x[i]; RN.z = G.z[i]; RN.tx = G.hx[i]; RN.tz = G.hz[i];
      if (asigna(i, RN)) Q.nueva[i] = 0;
    }
  }
  function armaPeatones() {
    const M = ciudad.nGente;
    Q = { t: Array(M).fill(null), clip: Array(M).fill(''), tinte: Array(M).fill(BLANCO), esc: F32(M), u: F32(M), r: F32(M), x: F32(M).fill(1e9), z: F32(M), s: F32(M), c: F32(M), m: F32(M), vela: F32(M), nueva: new Uint8Array(M), tv: new Float64Array(M), cosa: new Uint8Array(M), dueno: new Uint8Array(M), con: new Uint8Array(M), ab: F32(M), gi: F32(M), gm: F32(M), gt: F32(M), te: F32(M), vx: F32(M), vz: F32(M), co: F32(M), uc: F32(M) }; // lo que lleva en la mano, hacia dónde mira, velocidad real y carrera
  }
  // Cambió quién juega o si se está en el juego: se vuelve a repartir a quienes ya no deben salir
  let visto = '';
  function reparte() {
    revisado = -1e9;
    miraPresentes();
    corte = nCuadro + 6;                               // cambia la escena entera: no hay nada que disimular
    if (Q) for (let i = 0; i < Q.t.length; i++) if (Q.t[i] && !sirve(Q.t[i].nombre)) { RN.x = ciudad.gen.x[i]; RN.z = ciudad.gen.z[i]; RN.tx = ciudad.gen.hx[i]; RN.tz = ciudad.gen.hz[i]; asigna(i, RN) || (Q.t[i] = null); }
    for (const q of quietos || []) if (!sirve(q.k)) q.k = null;
  }
  // Dibuja al peatón i en la pose r de movimiento.js. Devuelve falso si a esta persona le toca seguir con la figura anterior
  let nCuadro = 0, corte = 0;
  // Cuánto se desvanece quien queda entre la cámara y el jugador, para que no lo tape
  const estorba = (x, z, y) => {
    if (!est.andar || Marcha.vista === 2 || vista.y - y > 3.2) return 0;
    const ax = B.x - vista.x, az = B.z - vista.z, l = Math.max(.6, Math.hypot(ax, az)), dx = x - vista.x, dz = z - vista.z;
    const a = (dx * ax + dz * az) / l, lado = Math.abs(dx * az - dz * ax) / l;
    if (a < -.4 || a > l - .3) return 0;
    return .8 * clamp((.95 - lado) / .45, 0, 1) * clamp((l - .3 - a) / .5, 0, 1);
  };
  // Mientras se descargan las personas no se dibuja a nadie en su lugar; la figura sencilla solo queda si la descarga falla
  const llegando = () => !!yo.promesa && !yo.falla && !(yo.calleLista && yo.enCalle < 5);
  const peaton = (i, r, Y, d, dt) => {
    if (!yo.listo || !ciudad.gen) return llegando();
    if (!Q) armaPeatones();
    abre();
    if (d > vista.lejos) return true;                  // en el teléfono, a esa distancia mide unos 3 mm en la pantalla
    const vuelve = vista.t - Q.tv[i] > 500;
    Q.tv[i] = vista.t;
    if (!Q.t[i]) {
      if (yo.enCalle < 5) return llegando();
      const tarde = d < 40 && !tapado() && nCuadro > corte; // si le toca aparecer a la vista, lo hace poco a poco
      if (!asigna(i, r)) return llegando();
      Q.nueva[i] = 0;
      Q.vela[i] = tarde ? 1 : 0;
    }
    if (Q.vela[i] > 0) Q.vela[i] = Math.max(0, Q.vela[i] - dt / .4);
    const t = Q.t[i], C = PERSONAS.clips[t.s][Q.clip[i]], esc = Q.esc[i];
    let dx = r.x - Q.x[i], dz = r.z - Q.z[i], l = Math.hypot(dx, dz);
    const nuevo = l > 2.5;
    Q.x[i] = r.x;
    Q.z[i] = r.z;
    let vel = 0, sentido = 1;
    if (nuevo) { l = 0; Q.s[i] = r.tx; Q.c[i] = r.tz; Q.m[i] = 1; Q.vx[i] = r.tx * ciudad.gen.vr[i]; Q.vz[i] = r.tz * ciudad.gen.vr[i]; Q.co[i] = 0; }
    else {
      if (dt > 0) {
        const q = Math.min(1, dt * 8);
        Q.vx[i] += (dx / dt - Q.vx[i]) * q;
        Q.vz[i] += (dz / dt - Q.vz[i]) * q;
      }
      vel = Math.hypot(Q.vx[i], Q.vz[i]);
      // el cuerpo mira hacia donde de verdad camina; solo un paso corto se da de lado o hacia atrás
      let tx = r.tx, tz = r.tz;
      if (vel > .35 && (vel > 1.5 || Q.vx[i] * tx + Q.vz[i] * tz > .3 * vel)) { tx = Q.vx[i] / vel; tz = Q.vz[i] / vel; }
      // gira con el cuerpo, sin dar media vuelta de golpe
      const cr = Q.c[i] * tx - Q.s[i] * tz, co = Q.s[i] * tx + Q.c[i] * tz, a = Math.atan2(cr, co), rapido = vel > 1.9 ? 8 : 4.2, w = clamp(a, -rapido * dt, rapido * dt) * Math.min(1, .25 + Math.abs(a) * 3), s = Math.sin(w), c = Math.cos(w), ns = Q.s[i] * c + Q.c[i] * s;
      if (dx * Q.s[i] + dz * Q.c[i] < -.35 * l) sentido = -1;
      Q.c[i] = Q.c[i] * c - Q.s[i] * s;
      Q.s[i] = ns;
    }
    const av = dt > 0 ? l / dt : 0, meta = av > .18 ? 1 : 0;
    Q.m[i] += clamp(meta - Q.m[i], -dt * 3.6, dt * 4.5);
    const talla = (t.e === 'n' ? .79 : 1) * esc, R = PERSONAS.clips[t.s].corre;
    Q.u[i] += sentido * l / (C[3] * C[1] / C[2] * talla);
    Q.uc[i] += l / (R[3] * R[1] / R[2] * talla);
    Q.r[i] += dt;
    // lo que lleva: se saca y se guarda en medio segundo
    const quiere = llevaAhora(i);
    if (vuelve) { Q.con[i] = quiere; Q.ab[i] = quiere ? 1 : 0; } // no se le estaba viendo
    if (quiere !== Q.con[i]) { if ((Q.ab[i] -= dt * 2.4) <= 0) { Q.ab[i] = 0; Q.con[i] = quiere; } } else if (quiere && Q.ab[i] < 1) Q.ab[i] = Math.min(1, Q.ab[i] + dt * 2);
    ciudad.gen.pr[i] = agua > 1 ? Q.con[i] === PARAGUAS ? 1.06 : 1.24 : 1; // sin paraguas, el paso se apura
    ciudad.gen.an[i] = Q.con[i] === PARAGUAS ? .56 : .43;
    const m = Q.m[i], ab = Q.ab[i], A = Q.con[i] ? CON[t.e][Q.con[i]] : null, quieta = () => cuadro(t.e, i % 3 ? 'quieto' : 'quieto2', Q.r[i] / dura(t.e, i % 3 ? 'quieto' : 'quieto2'));
    Q.co[i] += clamp((A ? 0 : clamp((vel - 1.9) / .8, 0, 1)) - Q.co[i], -dt * 3, dt * 7);
    let f;
    if (Q.co[i] > .02) { // corre: algo se le viene encima
      const a = unaFila(cuadro(t.e, Q.clip[i], Q.u[i]));
      f = cuadro(t.e, 'corre', Q.uc[i]);
      if (Q.co[i] < .98) { f[1] = unaFila(f); f[0] = a; f[2] = Q.co[i]; }
    } else if (A && ab > .02 && ab < .98) {
      const a = unaFila(m > .5 ? cuadro(t.e, Q.clip[i], Q.u[i]) : quieta());
      f = m > .5 ? cuadroCon(A, Q.u[i]) : cuadroConQuieto(A, Q.r[i]);
      f[1] = unaFila(f);
      f[0] = a;
      f[2] = ab * ab * (3 - 2 * ab);
    } else {
      const lleva = A && ab > .5, anda = () => lleva ? cuadroCon(A, Q.u[i]) : cuadro(t.e, Q.clip[i], Q.u[i]);
      if (m > .98) f = anda();
      else {
        const q = lleva ? cuadroConQuieto(A, Q.r[i]) : quieta();
        if (m > .02) { const a = unaFila(q); f = anda(); f[1] = unaFila(f); f[0] = a; f[2] = m; } else f = q;
      }
    }
    PT.x = r.x; PT.y = Y; PT.z = r.z; PT.s = Q.s[i]; PT.c = Q.c[i]; PT.pz = r.p || 0; PT.px = 0; PT.esc = esc; PT.piso = Y + .02; PT.vela = Math.max(Q.vela[i], (d - vista.lejos + 14) / 14, d < 14 ? estorba(r.x, r.z, Y) : 0);
    PT.gi = voltea(i, r, d, dt);
    dibuja(t, d, PT, f, Q.tinte[i]);
    if (A && PT.vela < .35 && d < (Q.con[i] === PARAGUAS ? 150 : 45) && (Q.con[i] === PARAGUAS || ab > .5)) ponCosa(Q.con[i], f, PT, Q.te[i] * 7.3 % 1, clamp(ab * 2 - 1, 0, 1), Q.u[i]);
    return true;
  };
  const PT = {};

  // ================================================================ gente quieta: conversa en parques y plazas
  // Lugares reales; las personas son simuladas. [x, z, desde, hasta, parejas, solas]: la plaza de Bolívar y el anillo peatonal del parque El Lago, que rodea el estanque
  const LUGARES = [[1703, 75, 0, 34, 7, 5], [1236, 23, 29.3, 32.8, 5, 4]];
  // El anillo de El Lago es plano y va a la altura que le da hitos.js (parqueLago)
  function nivelLago() {
    const [x, z] = LUGARES[1];
    let y = -1e9;
    for (let i = 0; i < 24; i++) for (const r of [8, 18, 29]) y = Math.max(y, ciudad.suelo(x + Math.cos(i * .2618) * r, z + Math.sin(i * .2618) * r));
    return y + .28;
  }
  let quietos = null;
  function armaQuietos() {
    quietos = [];
    const lejosDeMision = (x, z) => typeof MISIONES === 'undefined' || MISIONES.every(m => Math.hypot(m.en[0] - x, m.en[1] - z) > 5 && m.pasos.every(s => (s.puntos || []).every(p => { const [a, b] = Array.isArray(p) ? p : [p.x ?? p.ed?.[0], p.z ?? p.ed?.[1]]; return !(Math.hypot(a - x, b - z) < 4.5); })));
    const libre = (x, z) => { const v = ciudad.viaMasCercana(x, z, 30); return ciudad.edificioEn(x, z) < 0 && !(v && v.d < v.w / 2 + 2.2) && lejosDeMision(x, z) && !(ciudad.pilas || []).some(p => Math.hypot(p[0] - x, p[2] - z) < 2) && quietos.every(q => Math.hypot(q.x - x, q.z - z) > 3.2) && !(ciudad.emboladores?.puestos || []).some(p => Math.hypot(p.x - x, p.z - z) < 4) && Math.hypot(1697 - x, 92 - z) > 5; };
    for (const L of LUGARES) for (let [cx, cz, r0, R, pares, solas] = L, plano = r0 ? nivelLago() : null, i = 0; i < pares + solas; i++) for (let k = 0; k < 20; k++) {
      const a = Math.random() * 6.283, r = Math.sqrt(r0 * r0 + Math.random() * (R * R - r0 * r0)), x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r, g = Math.random() * 6.283;
      if (!libre(x, z)) continue;
      const uno = (l, otro) => { const q = { x: x + Math.sin(g) * .46 * l, z: z + Math.cos(g) * .46 * l, h: g + (l > 0 ? Math.PI : 0) + (l ? (Math.random() - .5) * .5 : 0), k: null, t: Math.random() * 60, m: 0, par: otro, esc: 1, tinte: BLANCO, y: plano, plano, L }; quietos.push(q); return q; };
      if (i < pares) { const p = uno(1), q = uno(-1, p); p.par = q; p.habla = true; p.cambia = 4 + Math.random() * 8; } else uno(0);
      break;
    }
  }
  // Quienes descansan en las bancas de la plaza. El sitio y la altura del asiento los leyó js/palomas.js de la malla
  let sentados = false;
  function sientaGente() {
    const D = ciudad.palomas?.depura, l = ciudad.palomas?.listo ? D.sitios.filter(q => q.clase === 'banca') : [];
    if (!l.length) { sentados = !!ciudad.palomas?.falla; return; }
    sentados = true;
    const altos = l.map(q => q.y - D.piso(q.x, q.z)).sort((a, b) => a - b), alto = altos[altos.length >> 1], cx = LUGARES[0][0], cz = LUGARES[0][1];
    horneaAsientos(alto);
    for (const cara of [1, -1]) {
      const m = l.filter(q => Math.cos(q.g) * cara > 0).sort((a, b) => a.x - b.x), p = m[0], u = m[m.length - 1], largo = Math.hypot(u?.x - p?.x, u?.z - p?.z);
      if (!(largo > 5)) continue;
      const ax = (u.x - p.x) / largo, az = (u.z - p.z) / largo, s = Math.sign(az * (cx - p.x) - ax * (cz - p.z)), h = Math.atan2(az * s, -ax * s); // de frente a la plaza
      m.sort(() => Math.random() - .5);
      for (let i = 0, n = 0; i < m.length && n < (poco ? 2 : 4); i++) {
        const q = m[i], dos = Math.random() < .45;
        if (Math.abs(q.y - D.piso(q.x, q.z) - alto) > .08 || (ciudad.emboladores?.puestos || []).some(o => Math.hypot(o.x - q.x, o.z - q.z) < 3.4)) continue;
        n++;
        const pon = (lado, gm) => { const x = q.x + ax * lado, z = q.z + az * lado, o = { x, z, h, k: null, t: Math.random() * 60, m: 0, esc: 1, tinte: BLANCO, y: q.y - alto, plano: q.y - alto, L: LUGARES[0], asentada: true, asiento: true, cel: gm === undefined && Math.random() < .45 ? 2 : 0, gm: gm || 0, fijo: gm }; quietos.push(o); return o; };
        if (!dos) { pon((Math.random() < .5 ? -1 : 1) * (.45 + Math.random() * .4)); continue; }
        const a = pon(-.36, -.75 * s), b = pon(.36, .75 * s); // conversan: cada uno voltea hacia el otro
        a.vecino = b;
        b.vecino = a;
      }
    }
  }
  function cuadroQuietos() {
    if (est.peatones === false || !ciudad.capas.peatones?.[0].visible) return;
    if (!quietos) { if (yo.enCalle < 5) return; armaQuietos(); }
    if (!sentados) sientaGente();
    const solidos = [], dt = vista.dt;
    for (const q of quietos) {
      const d0 = Math.hypot(q.x - vista.x, q.z - vista.z);
      if (d0 > 170 || q.fuera) continue;
      // llegan, cambian o se acomodan cuando no se les ve: fuera del cuadro, de lejos, bajo el velo o al cambiar de escena
      const oculto = tapado() || nCuadro < corte || d0 > 42 || seVe(q.x, q.y ?? vista.y, q.z) < 0 || !!q.par && !!q.k && !q.par.k;
      if (q.asiento && agua > 1) { // con lluvia nadie se queda sentado: se van cuando no se les ve
        if (oculto) q.k = null;
        if (!q.k) continue;
      }
      if (!q.k || !yo.tipos[q.k] || oculto && !sirve(q.k)) {
        if (!oculto) continue;
        // otra que no esté ya a menos de 14 m
        const l = CALLE.filter(k => sirve(k) && k !== q.par?.k && k !== q.vecino?.k && !(q.asiento && k === 'escolar')), lejos = k => { let m = 60; for (const o of [...quietos, ...ciudad.emboladores?.gente || []]) if (o !== q && o.k === k) m = Math.min(m, Math.hypot(o.x - q.x, o.z - q.z)); return m; };
        let k = null, mejor = -1;
        for (const c of l) { const m = lejos(c) * (.7 + .3 * (PESO[c] || 1)) + Math.random() * 12; if (m > mejor) { mejor = m; k = c; } }
        if (!k) continue;
        const t = yo.tipos[k];
        q.k = k;
        q.esc = t.e === 'n' ? 1 : t.s === 'f' ? .93 + Math.random() * .05 : .94 + Math.random() * .045;
        q.tinte = tinteDe(k);
      }
      if (q.y === null || d0 < 25 && !q.asentada) {
        if (est.andar && d0 < 25 && Math.hypot(q.x - B.x, q.z - B.z) < 24) {
          const grupo = q.par ? [q, q.par] : [q];
          let k = 0, dx = 0, dz = 0;
          for (; k < 24; k++) { // si estorba una banca o un árbol, la pareja se corre junta al sitio libre más cercano
            dx = Math.sin(k * 2.4) * k * .11;
            dz = Math.cos(k * 2.4) * k * .11;
            if (grupo.every(o => {
              const x = o.x + dx, z = o.z + dz, r = Math.hypot(x - o.L[0], z - o.L[1]);
              return r > o.L[2] - .5 && r < o.L[3] + .5 && Marcha.entorno.empuja(x, z, .3, o.plano ?? pisoCalle(x, z), true) < .02;
            })) break;
          }
          for (const o of grupo) {
            const y0 = o.y;
            o.asentada = true;
            if (k === 24) { o.fuera = oculto; continue; }
            o.x += dx;
            o.z += dz;
            if (o.plano === null) { o.y = pisoCalle(o.x, o.z); ladera(o); }
            if (!oculto) o.viene = [-dx, y0 === null ? 0 : y0 - o.y, -dz]; // a la vista no salta: se acomoda despacio
          }
        } else if (q.y === null) q.y = mapaJuego.alturaEn(q.x, q.z);
      }
      q.t += dt;
      if (q.cambia !== undefined && (q.cambia -= dt) < 0) { q.cambia = 5 + Math.random() * 9; q.habla = !q.habla; q.par.habla = !q.habla; }
      q.m = clamp(q.m + (q.habla ? dt : -dt) * 1.6, 0, 1);
      if (est.andar && Math.hypot(q.x - B.x, q.z - B.z) < 30) solidos.push({ x: q.x, z: q.z, r: .26 });
      const d = seVe(q.x, q.y, q.z);
      if (d < 0) continue;
      const t = yo.tipos[q.k], reposo = q.par ? 'escucha' : 'quieto2', a = cuadro(t.e, reposo, q.t / dura(t.e, reposo));
      let f = a;
      if (q.m > .02) {
        const r = q.m < .98 ? (a[2] > .5 ? a[1] : a[0]) : 0;
        f = cuadro(t.e, 'habla', q.t / dura(t.e, 'habla'));
        if (q.m < .98) { f[1] = f[2] > .5 ? f[1] : f[0]; f[0] = r; f[2] = q.m; }
      }
      if (q.asiento) { // casi quieto: cada tanto cambia de postura
        const v = clamp(Math.sin(q.t * .23) * 6, -1, 1) * .5 + .5;
        f[0] = ASIENTO[t.e] + q.cel;
        f[1] = f[0] + 1;
        f[2] = v * v * (3 - 2 * v);
      }
      const quiere = !q.asiento && CON[t.e] && est.cal !== 'baja' && agua > .5 + q.esc * 977 % 1 * 5 ? 1 : 0;
      q.ab = oculto ? quiere : clamp((q.ab || 0) + clamp(quiere - (q.ab || 0), -2 * dt, 2 * dt), 0, 1);
      if (q.ab > .02) {
        const antes = unaFila(f);
        f = cuadroConQuieto(CON[t.e][PARAGUAS], q.t);
        if (q.ab < .98) { f[1] = unaFila(f); f[0] = antes; f[2] = q.ab; }
      }
      const W = q.viene;
      if (W) { const l = Math.hypot(...W), k = Math.max(0, 1 - .45 * dt / (l || 1)); if (l < .004) q.viene = null; for (let i = 0; i < 3; i++) W[i] *= k; }
      PT.x = q.x + (W ? W[0] : 0); PT.y = q.y + (W ? W[1] : 0); PT.z = q.z + (W ? W[2] : 0); PT.s = Math.sin(q.h); PT.c = Math.cos(q.h); PT.pz = (q.gx || 0) * PT.s + (q.gz || 0) * PT.c; PT.px = (q.gx || 0) * PT.c - (q.gz || 0) * PT.s; PT.esc = q.esc; PT.piso = q.y + .02; PT.vela = 0; PT.gi = 0;
      if (d < 26 && est.cal !== 'baja') { // voltea a mirar a quien pasa; si no, a quien le habla o a la plaza
        if ((q.gt = (q.gt || 0) - dt) < 0) { q.gt = 1.5 + Math.random() * 5; q.gm = q.fijo && Math.random() < .7 ? q.fijo : Math.random() < .5 || q.par ? 0 : (Math.random() - .5) * 1.7; }
        const a = q.cel ? null : atrae(q.x, q.z, PT.s, PT.c, !(q.par && q.habla)), meta = q.cel ? 0 : a ?? q.gm ?? 0;
        q.gi = (q.gi || 0) + clamp((meta - (q.gi || 0)) * Math.min(1, dt * 5), -3 * dt, 3 * dt);
        PT.gi = Math.abs(q.gi) < .02 ? 0 : q.gi;
      }
      dibuja(t, d, PT, f, q.tinte);
      if (q.cel && d < 45) ponCosa(CELULAR, f, PT, 0, 1, 0);
      if (q.ab > .02) ponCosa(PARAGUAS, f, PT, q.esc * 97 % 1, clamp(q.ab * 2 - 1, 0, 1), 0, q.par ? -.40 : -.20); // quienes conversan lo echan hacia atrás
    }
    // no se atraviesan. En el juego, misiones.js rehace la lista en cada cuadro y aquí se completa
    if (est.juego) controlJuego.solidos.push(...solidos); else controlJuego.solidos = solidos.concat(ciudad.emboladores?.solidos || []);
  }

  // ================================================================ motociclistas y conductores del tráfico
  const PILOTOS = ['mensajero+moto', 'laura+moto', 'mateo+moto', 'sara+moto', 'andres+moto'], TIMONEROS = ['gilberto', 'paola', 'mateo', 'laura', 'mensajero', 'andres', 'sara'];
  const OJO = cabinas.OJO;                             // ojos de quien maneja, por tipo de vehículo
  const elegido = (lista, n, extra) => { let c = 0; for (const k of lista) if (yo.tipos[k] && (!extra || yo.tipos[k].vidrio) && k.split('+')[0] !== yo.elegida) c++; if (!c) return null; let q = Math.floor(n * c) % c; for (const k of lista) if (yo.tipos[k] && (!extra || yo.tipos[k].vidrio) && k.split('+')[0] !== yo.elegida && q-- === 0) return yo.tipos[k]; return null; };
  // Mientras se le ve, sigue siendo la misma persona aunque entretanto terminen de llegar otras figuras
  const mismos = new Map();
  const elMismo = (lista, n, extra) => {
    const k = (extra ? 2 : 0) + n, v = mismos.get(k);
    if (v && nCuadro - v.c < 45 && yo.tipos[v.t.nombre] === v.t && v.p === yo.elegida) { v.c = nCuadro; return v.t; }
    const t = elegido(lista, n, extra);
    if (!t) return null;
    if (mismos.size > 1500) mismos.clear();
    mismos.set(k, { t, c: nCuadro, p: yo.elegida });
    return t;
  };
  // Verdadero si puede poner a alguien sobre la moto (y entonces la moto se dibuja sola)
  const monta = (azar, x, y, z, s, c, p, d, v, inclina = 0) => {
    if (!yo.listo || d > (est.cal === 'baja' ? 32 : 85)) return false;
    const t = elMismo(PILOTOS, azar);
    if (!t) return false;
    abre();
    const f = EXTRA[t.e] + (v < .3 ? 1 : 0);
    dibuja(t, Math.max(d, 3), { x, y, z, s, c, pz: -Math.atan(p), px: inclina }, [f, f, 0], TINTES[Math.floor(azar * 97) % TINTES.length], 2);
    return true;
  };
  // Hasta dónde se ve el interior de un vehículo; al final del tramo se desvanece por puntos. La distancia es al centro: a los buses se les cuenta su largo
  const LARGOS = [cabinas.BUS, cabinas.ARTICULADO, cabinas.REMOLQUE], lejosAdentro = tipo => est.cal === 'baja' ? LARGOS.includes(tipo) ? 26 : 22 : 45;
  const maneja = (azar, tipo, x, y, z, s, c, p, d, cab = 0, lad = 0) => {
    const lim = lejosAdentro(tipo);
    if (!yo.listo || !OJO[tipo] || d > lim) return;
    const t = elMismo(TIMONEROS, azar, true);
    if (!t) return;
    const largo = tipo === cabinas.ARTICULADO ? 3.8 : 0;              // el módulo de adelante no está en el centro del bus
    const q = anotaVehiculo(tipo, azar, x + s * largo, y + p * largo, z + c * largo, s, c, (largo ? 0 : cab) - Math.atan(p), lad, d, clamp((d / lim - .82) / .18, 0, 1));
    sienta(q, 0, t, EXTRA[t.e] + 2);
    pasajeros(q, tipo, 1);
  };
  // Sin nadie al timón: los parqueados y, con gente, el segundo módulo del articulado
  const interiorSolo = (azar, tipo, x, y, z, s, c, p, d, conGente) => {
    const lim = lejosAdentro(tipo);
    if (!yo.listo || d > lim) return;
    const q = anotaVehiculo(tipo, azar, x, y, z, s, c, -Math.atan(p), 0, d, clamp((d / lim - .82) / .18, 0, 1));
    if (conGente) pasajeros(q, tipo, 0);
  };
  // Quién más va: en los buses, hasta nueve personas (cuatro en teléfonos); en los demás, a veces un acompañante o quien pidió el taxi
  const fraccion = v => v - Math.floor(v);
  function pasajeros(q, tipo, desde) {
    const T = cabinas.tipo(q.tipo), lim = est.cal === 'baja' ? T?.bus ? 16 : 11 : 28, vela = clamp((q.d / lim - .78) / .22, 0, 1);
    if (!T || !(q.d < lim)) return;
    const cabe = T.bus ? .52 : tipo === 8 ? .30 : tipo === 4 ? .30 : .18;
    for (let i = desde, n = 0; i < T.gente.length && n < (T.bus ? poco ? 4 : 9 : poco ? 1 : 3); i++) {
      const h = fraccion(q.azar * 811.3 + i * .618034);
      if (h > cabe) continue;
      const t = elMismo(TIMONEROS, fraccion(q.azar * 37.7 + n * (poco ? .5 : .618034)), true); // salteados: en un teléfono solo hay dos personas distintas y se turnan
      if (!t) return;
      sienta(q, i, t, PASAJERO[t.e] + (fraccion(h * 91.3) > .6 ? 1 : 0), vela);
      n++;
    }
  }

  // ================================================================ elija su personaje: en la portada y en la pausa
  function armaSelector() {
    const estilo = document.createElement('style');
    estilo.textContent = `
      .personas { border: 0; margin: 0; padding: 0; }
      .personas legend { font-size: 14px; font-weight: 600; padding: 0; margin: 0 0 8px; }
      .personas > div { display: flex; gap: 10px; margin-left: -4px; }
      .personas label { position: relative; display: grid; justify-items: center; gap: 4px; width: 68px; font-size: 14px; line-height: 18px; font-weight: 500; cursor: pointer; }
      .personas input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
      .personas img { display: block; width: 60px; height: 60px; border-radius: 50%; background: #8fa9b1; box-shadow: 0 0 0 1px #ffffff59; }
      .personas input:checked ~ img { box-shadow: 0 0 0 2px var(--aro, #14232b), 0 0 0 5px var(--marca, #fff); }
      .personas input:checked ~ span { font-weight: 700; }
      .personas input:focus-visible ~ img { outline: 3px solid var(--marca, #fff); outline-offset: 7px; }
      @media (hover: hover) { .personas label:hover img { filter: brightness(1.08); } }
      #inicio .personas { margin: 0 0 22px; }
      #pausa .personas { margin: 16px 0 0; --aro: var(--sup); --marca: var(--acento); }
      #pausa .personas legend { color: var(--suave); }
      #pausa .personas input:not(:checked) ~ img { box-shadow: 0 0 0 1px var(--linea); }
      @media (max-width: 640px) { #inicio .personas { margin-bottom: 14px; } #inicio .personas img { width: 54px; height: 54px; } }
      @media (max-height: 560px) and (min-width: 641px) {
        #inicio .personas { margin-bottom: 12px; display: flex; align-items: center; gap: 16px; }
        #inicio .personas legend { float: left; margin: 0; }
        #inicio .personas label { display: flex; width: auto; gap: 11px; min-height: 44px; align-items: center; padding-right: 6px; }
        #inicio .personas img { width: 40px; height: 40px; }
      }`;
    document.head.append(estilo);
    const crea = (grupo, titulo) => {
      const f = document.createElement('fieldset');
      f.className = 'personas';
      f.innerHTML = `<legend>${titulo}</legend><div>${elegibles.map(k => `<label><input type="radio" name="${grupo}" value="${k}"><img src="img/personas/cara_${k}.webp" width="60" height="60" alt=""><span>${JUGADORES[k]}</span></label>`).join('')}</div>`;
      f.onchange = e => yo.elige(e.target.value);
      return f;
    };
    const portada = document.getElementById('iOpciones'), pausa = document.getElementById('pControlesT'), grupos = [];
    if (portada) { grupos.push(crea('personaP', 'Elija su personaje')); portada.before(grupos[0]); }
    if (pausa) { const f = crea('personaU', 'Su personaje'); grupos.push(f); pausa.before(f); }
    const marca = () => { for (const f of grupos) for (const i of f.querySelectorAll('input')) i.checked = i.value === yo.elegida; };
    marca();
    addEventListener('persona', marca);
    yo.sinSelector = () => { for (const f of grupos) f.remove(); };
  }
  armaSelector();

  // Para quien necesita poses propias (js/emboladores.js): el esqueleto, la cinemática inversa y el dibujo de una persona
  yo.oficio = {
    pide, sirve, tapado, abre, seVe, dibuja, guardaViva, muestra, junta, pose, dura, TODO, PIES, poseSentada, agarra, marcoMano, cuadro, gira, dobla, orienta, eje, lleva, mueve, mira, lugar, ejesDe, ojos, empuna, talla, RAMA, TRONCO, VIVA, pocas: poco,
    sentada: (M, modo, G) => { const antes = J.G.slice(), gi = J.gi; G.set(posaVehiculo(J.tipo, 1, M, false, modo)); J.G.set(antes); J.gi = gi; return G; }, // la pose de manejar, sin tocar la que se ve
    trae: (modo, dentro) => pide(traje(yo.elegida, modo), dentro),
    fila: () => vivas < VIVAS ? vivas++ : -1, respira,
    reabre() { const dt = vista.dt, iba = abierto; abierto = false; abre(); if (iba) vista.dt = dt; }, // otra cámara en este mismo cuadro
  };

  // ================================================================ arranque
  yo.enCalle = 0;
  async function arranca() {
    if (!ren.capabilities.isWebGL2) throw new Error('sin WebGL 2');
    const t0 = performance.now(), marca = k => { yo.tiempos[k] = Math.round(performance.now() - t0); };
    await guion('datos/personas.js');
    for (let b = 0; b < 24; b++) RAMA[b] = [b];
    for (let b = 23; b > 0; b--) RAMA[PERSONAS.padre[b]].push(...RAMA[b]);
    for (let b = 0; b < 24; b++) TRONCO[b] = RAMA[b].filter(q => q < 16);
    marca('esqueleto');
    creaTexturas();
    await respira();
    const m = creaMaterial();
    mallas = TRI.map((n, i) => new Lote(m, n, TOPE[i]));
    sombra = new Lote(creaMaterialSombra(), TRI[1], TOPE_SOMBRA);
    sombra.m.renderOrder = 1;
    vidrio = new Lote(creaMaterial(true), TRI_VIDRIO, TOPE_ADENTRO, 'iV');
    vidrio.m.renderOrder = -1;
    // los sombreadores se compilan de a uno y en paralelo, sin detener la imagen, mientras llegan las poses y las mallas
    const programas = (async () => {
      const ext = gl.getExtension('KHR_parallel_shader_compile');
      for (const q of [mallas[0].m, sombra.m, vidrio.m]) {
        esc3.traverse = f => f(q);                     // solo lo nuestro: el resto de la ciudad ya está compilado
        try { ren.compile(esc3, cam); } finally { delete esc3.traverse; }
        const suyos = [...(ren.properties.get(q.material).programs?.values() || [])];
        for (let i = 0; i < 1500 && !(ext && suyos.every(p => gl.getProgramParameter(p.program, ext.COMPLETION_STATUS_KHR))); i++) { await espera(ext ? 40 : 300); if (!ext) break; }
        await respira();
      }
      marca('sombreadores');
    })();
    programas.catch(() => {});
    for (const e of ['f', 'm']) await horneaPoses(e);
    marca('poses');
    await traeCapa('accesorios');
    const primero = await pide(yo.elegida + '+obra');  // como sale al reconstruir la ciudad
    if (!primero) throw new Error('no llegó la persona elegida');
    filasQuietas();
    preparaInterior(cabinas.SEDAN);
    marca('jugador');
    await programas;
    yo.listo = true;
    marca('listo');
    // el resto llega de a uno
    const lista = poco ? CALLE.slice(0, 8) : CALLE;
    for (const k of lista) {
      if (k === 'escolar') await horneaPoses('n');
      if (await pide(k)) yo.enCalle++;
    }
    yo.calleLista = true;
    marca('calle');
    await pide(yo.elegida + '+chaleco', !poco);
    for (const k of poco ? PILOTOS.slice(0, 2) : PILOTOS) await pide(k);
    for (const k of cabinas.TIPOS) { preparaInterior(k); await respira(); } // antes que quienes manejan: así nadie va en el aire
    for (const k of poco ? TIMONEROS.slice(0, 2) : TIMONEROS) { await pide(k, true); await respira(); }
    marca('todo');
    // sin afán: quienes faltan de las misiones y los demás trajes de quien juega, para que ningún cambio se note
    if (!poco) for (const k of ['nubia', 'hernan', 'jairo', 'carolina+obra', yo.elegida + '+motochaleco', yo.elegida + '+bici']) { await espera(350); await pide(k); }
    marca('misiones');
  }
  // Quien entra por la portada antes de que lleguen las personas espera bajo el velo: así nadie cambia de figura a la vista
  async function entraPor(b) {
    entrando = true;
    const t0 = performance.now(), lleva = () => performance.now() - t0, on = v => velo.classList.toggle('on', v), nota = document.createElement('p');
    nota.setAttribute('role', 'status');
    nota.style.cssText = 'position:fixed;inset:0;z-index:61;display:grid;place-items:center;margin:0;padding:24px;text-align:center;color:#e3ecee;font-size:17px;line-height:24px;pointer-events:none';
    try {
      velo.style.zIndex = 60;                          // también tapa la portada
      on(true);
      yo.arranca();
      // los sombreadores de lo cercano también se esperan bajo el velo: sin ellos, el primer cuadro en la calle se detiene hasta dos segundos
      if (!ciudad.colaCerca) ciudad.precompilaCerca();
      let cerca = false, tCerca = 0;
      const sinCerca = () => {
        if (!cerca && performance.now() - tCerca > 250) { tCerca = performance.now(); cerca = [ciudad.matCalle.sano, ciudad.matCalle.dano].every(m => ciudad.compilado(m)); }
        return !cerca;
      };
      const juega = b.id === 'iJuego', modo = juega ? 'pie' : b.dataset.modo, ropa = () => juega ? yo.elegida + '+obra' : traje(yo.elegida, modo);
      const falta = () => !yo.falla && !(yo.listo && yo.enCalle >= (poco ? 6 : 12) && yo.tipos[ropa()] && (modo !== 'carro' || yo.tipos[ropa()].vidrio));
      let pedido = false;
      while (lleva() < 290 || (falta() || sinCerca()) && lleva() < 9000) {
        if (yo.listo && !pedido) { pedido = true; pide(ropa(), modo === 'carro'); }
        if (lleva() > 700 && !nota.isConnected) { document.body.append(nota); nota.textContent = 'Un momento: está llegando la gente de la ciudad'; }
        await espera(50);
      }
      b.click();                                       // este clic no viene de la persona: pasa derecho
      // y unos cuadros más, hasta que estén quien juega y los personajes cercanos
      const n0 = nCuadro, t1 = performance.now();
      yo.falta = nCuadro;
      while (!yo.falla && performance.now() - t1 < 2600 && (nCuadro - n0 < 14 || performance.now() - t1 < 350 || nCuadro - yo.falta < 4 || !J.tipo)) await espera(40);
    } finally {
      nota.remove();
      on(false);
      setTimeout(() => { if (!entrando) velo.style.zIndex = ''; }, 300);
      entrando = false;
    }
  }
  document.addEventListener('click', e => {
    const b = e.isTrusted && velo && e.target.closest?.('#iJuego, #iModos button');
    if (!b || document.getElementById('inicio').hidden || yo.falla) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!entrando) entraPor(b);
  }, true);
  yo.arranca = () => yo.promesa || (yo.promesa = arranca().catch(e => { yo.falla = e; yo.listo = false; yo.sinSelector(); console.warn('Siguen las figuras de siempre:', e.message); }));
  // Los archivos se piden mientras la ciudad se arma: a esa hora la red está libre y el procesador no
  addEventListener('load', () => {
    if (navigator.connection?.saveData) return;
    const l = ['datos/personas.js', 'datos/personas-accesorios.js'], c = poco ? '_256' : '';
    for (const k of ['accesorios', yo.elegida, ...(poco ? CALLE.slice(0, 8) : CALLE)]) { if (k !== 'accesorios') l.push(`datos/personas-${k}.js`); l.push(`img/personas/${k}${c}.webp`); }
    for (const h of new Set(l)) { const q = document.createElement('link'); q.rel = 'prefetch'; q.href = h; document.head.append(q); }
  });
  const mirador = () => {
    if (!window.pereira?.listo) return setTimeout(mirador, 250);
    setTimeout(yo.arranca, 350); // primero, la portada
  };
  setTimeout(mirador, 500);
  ciudad.gentio = yo;
  Object.assign(yo, { J, vista, depura: { pide, tex: () => tex, poseSentada, OJO, quietos: () => quietos, Q: () => Q, adentro, PISADA } });
  return yo;
})();
