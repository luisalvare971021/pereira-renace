// Posproceso: escena en HDR -> oclusión ambiental -> resplandor -> bruma, tono y color final.
'use strict';
class Post {
  constructor(ren) {
    this.ren = ren;
    this.ao = true; this.brillo = true; this.muestras = 4;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.tri = new THREE.Mesh(new THREE.BufferGeometry()); this.tri.frustumCulled = false;
    this.tri.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.esc = new THREE.Scene(); this.esc.add(this.tri);
    // valores que ajusta ambiente()
    this.bruma = { color: new THREE.Color(), sol: new THREE.Color(), dir: new THREE.Vector3(0, 1, 0), densidad: 3.5e-5, altura: 420 };
    this.exposicion = 1; this.fuerzaBrillo = .06; this.fuerzaAO = 1; this.saturacion = 1.1; this.calidez = 0; this.mojado = 0;
    const comun = `precision highp float; varying vec2 uv; uniform sampler2D tProf; uniform vec4 uProy; uniform vec2 uCam;
      float lin(float z){ return uCam.x*uCam.y/(uCam.y-z*(uCam.y-uCam.x)); }              // distancia positiva al plano de cámara
      vec3 pos(vec2 u){ float d=lin(texture2D(tProf,u).x); return vec3((u*2.-1.)*uProy.xy*d,-d); }`;
    const mat = (fs, un) => new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, toneMapped: false, uniforms: un,
      vertexShader: 'varying vec2 uv; void main(){ uv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }'.replace(/\buv\b/g, 'vU'),
      fragmentShader: (comun + fs).replace(/\buv\b/g, 'vU'),
    });
    const u = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));
    this.uP = u({ tProf: null, uProy: new THREE.Vector4(), uCam: new THREE.Vector2() });
    this.mAO = mat(`uniform vec2 uPx;
      float az(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
      void main(){
        float z=texture2D(tProf,uv).x; if(z>=.99999){ gl_FragColor=vec4(1.); return; }
        vec3 p=pos(uv);
        vec3 a=pos(uv+vec2(uPx.x,0.))-p, b=p-pos(uv-vec2(uPx.x,0.)), c=pos(uv+vec2(0.,uPx.y))-p, d=p-pos(uv-vec2(0.,uPx.y));
        vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b, abs(c.z)<abs(d.z)?c:d));
        float R=clamp(-p.z*.03,.7,14.), giro=az(gl_FragCoord.xy)*6.2831, s=0.;
        for(int i=0;i<12;i++){
          float f=(float(i)+.5)/12., g=giro+float(i)*2.39996; float q=mod(float(i),3.)<.5?max(.30,-p.z*.010):R; // una de cada tres muestras busca el contacto: pies, llantas, zócalos
          vec2 o=vec2(cos(g),sin(g))*sqrt(f)*q/(-p.z)/uProy.xy*.5;
          o=clamp(o,-.12,.12); vec3 v=pos(uv+o)-p; float l=length(v)+1e-4;
          s+=max(0.,dot(v/l,n)-.06)*(1.-smoothstep(q*.6,q*1.6,l))*(q<R?1.35:1.);
        }
        gl_FragColor=vec4(clamp(1.-s/12.*2.1,0.,1.),0.,0.,1.);
      }`, { ...this.uP, ...u({ uPx: new THREE.Vector2() }) });
    this.mBorra = mat(`uniform sampler2D tAO; uniform vec2 uPx;
      void main(){ float c=lin(texture2D(tProf,uv).x), s=0., w=0.;
        for(int i=-3;i<=3;i++){ vec2 u2=uv+uPx*float(i); float d=lin(texture2D(tProf,u2).x), k=exp(-abs(d-c)/(c*.012+.15))*(1.-abs(float(i))*.16); s+=texture2D(tAO,u2).x*k; w+=k; }
        gl_FragColor=vec4(s/w,0.,0.,1.); }`, { ...this.uP, ...u({ tAO: null, uPx: new THREE.Vector2() }) });
    this.mBaja = mat(`uniform sampler2D tA; uniform vec2 uPx; uniform float uUmbral;
      vec3 q(vec2 o){ vec3 t=texture2D(tA,uv+o*uPx).rgb; return t.r+t.g+t.b<2e4?min(t,vec3(40.)):vec3(0.); } // un píxel sin valor válido se agrandaba en una estrella
      void main(){ vec3 c=(q(vec2(-1.,-1.))+q(vec2(1.,-1.))+q(vec2(-1.,1.))+q(vec2(1.,1.)))*.125+q(vec2(0.))*.5;
        if(uUmbral>0.){ float m=max(c.r,max(c.g,c.b)); c*=smoothstep(uUmbral,uUmbral*2.2,m); } gl_FragColor=vec4(c,1.); }`, u({ tA: null, uPx: new THREE.Vector2(), uUmbral: 0 }));
    this.mSube = mat(`uniform sampler2D tA,tB; uniform vec2 uPx;
      void main(){ vec3 c=vec3(0.); for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++) c+=texture2D(tA,uv+vec2(float(i),float(j))*uPx).rgb*(i==0?2.:1.)*(j==0?2.:1.);
        gl_FragColor=vec4(c/16.+texture2D(tB,uv).rgb,1.); }`, u({ tA: null, tB: null, uPx: new THREE.Vector2() }));
    this.mFin = mat(`uniform sampler2D tCol,tAO,tBri; uniform float uAO,uBri,uExp,uSat,uCal,uDen,uAlt,uCy,uSuelo,uMoj; uniform vec3 uBru,uBruSol,uSol; uniform mat4 uInv;
      vec3 aces(vec3 x){ // ajuste de Stephen Hill (dominio público)
        x=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*x;
        x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081);
        return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*x,0.,1.); }
      #ifdef MOJADO
      float az(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
      float mota(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(az(i),az(i+vec2(1.,0.)),f.x),mix(az(i+vec2(0.,1.)),az(i+1.),f.x),f.y); }
      // Piso mojado: refleja lo que hay en pantalla (fachadas, avisos y luces) con más fuerza en los charcos
      vec3 espejo(vec3 c, vec3 p, float d){
        vec3 n=normalize(cross(dFdx(p),dFdy(p))), alto=vec3(uInv[0][1],uInv[1][1],uInv[2][1]); float plano=smoothstep(.90,.985,dot(n,alto));
        float mz=max(c.r,c.b); plano*=(1.-smoothstep(.0,.12,(c.g-mz*1.03)/(mz+.0004)))*(1.-smoothstep(90.,160.,d)); // el prado no refleja, tampoco con poca luz
        plano*=smoothstep(.9965,.9995,texture2D(tCol,uv).a); if(plano<.01) return c; // los pisos que no reflejan anotan .99 en el alfa; menos no, porque lo usa el vidrio de los vehículos (personas.js)
        vec3 w=(uInv*vec4(p,1.)).xyz, v=p/d; float charco=smoothstep(.50,.66,mota(w.xz*.33)*.6+mota(w.xz*1.1+7.)*.4), rugoso=mix(.038,.006,charco), g=az(gl_FragCoord.xy);
        vec2 onda=vec2(mota(w.xz*7.),mota(w.xz*7.+31.))*2.-1.; // ondulación continua del agua, que se aquieta a lo lejos: al azar por píxel, el reflejo salía punteado
        vec3 nn=normalize(alto+rugoso*.34*(1.-smoothstep(8.,34.,d))*vec3(onda.x,0.,onda.y)), r=reflect(v,nn);
        float t=.25+.04*g, paso=.30; vec3 hay=vec3(0.); float si=0.;
        for(int i=0;i<20;i++){
          vec3 q=p+r*t; if(q.z>-.3) break; vec2 u=q.xy/(-q.z)/uProy.xy*.5+.5; if(u.x<0.||u.x>1.||u.y>1.||u.y<0.) break;
          float zq=texture2D(tProf,u).x, falta=-q.z-lin(zq);
          if(falta>0.&&falta<paso*1.6+.25&&zq<.99999){
            float cerca=max(0.,t-paso/1.24), lejos=t; // se afina el punto de choque: así el reflejo no queda punteado
            for(int k=0;k<5;k++){ float m=(cerca+lejos)*.5; vec3 qm=p+r*m; vec2 um=qm.xy/(-qm.z)/uProy.xy*.5+.5; if(-qm.z>lin(texture2D(tProf,um).x)) lejos=m; else cerca=m; }
            t=lejos; q=p+r*t; u=q.xy/(-q.z)/uProy.xy*.5+.5;
            vec2 e=vec2(.35,1.)*rugoso*.55*t/(-q.z)/uProy.xy; // la mancha se alarga hacia abajo y crece con la distancia: varias muestras en vez de puntos sueltos
            for(int j=0;j<7;j++) hay+=min(texture2D(tCol,clamp(u+e*(float(j)-3.5+g)*.5,.001,.999)).rgb,vec3(4.))/7.;
            vec2 k=smoothstep(vec2(0.),vec2(.10),min(u,1.-u)); si=k.x*k.y; break; }
          paso*=1.24; t+=paso; }
        float fr=.03+.97*pow(1.-max(dot(-v,nn),0.),5.); return mix(c,hay,si*plano*uMoj*clamp(fr*mix(.75,1.,charco)+.05*charco,0.,.85)); }
      #endif
      void main(){
        vec3 c=texture2D(tCol,uv).rgb; float z=texture2D(tProf,uv).x;
        if(!(c.r+c.g+c.b<2e4)){ vec2 e=fwidth(uv)*2.; c=texture2D(tCol,uv+e).rgb; if(!(c.r+c.g+c.b<2e4)) c=texture2D(tCol,uv-e*2.).rgb; if(!(c.r+c.g+c.b<2e4)) c=vec3(0.); }
        if(z<.99999){
          vec3 p=pos(uv); float d=length(p);
          #ifdef MOJADO
          c=espejo(c,p,d);
          #endif
          vec3 r=normalize((uInv*vec4(p,0.)).xyz);
          float a=mix(1.,texture2D(tAO,uv).x,uAO*(1.-smoothstep(1500.,6000.,d)));
          c*=mix(vec3(a),vec3(1.),c*.35*step(a,1.));
          // bruma: decae con la altura; se integra a lo largo del rayo
          float h0=(uCy-uSuelo)/uAlt, k=r.y*d/uAlt, m=abs(k)<1e-3?1.:(1.-exp(-k))/k;
          float f=1.-exp(-d*uDen*exp(-clamp(h0,-1.,12.))*m);
          float g=pow(max(dot(r,uSol),0.),6.); c=mix(c,mix(uBru,uBruSol,g),clamp(f,0.,1.));
        }
        c+=texture2D(tBri,uv).rgb*uBri; c*=uExp;
        c*=vec3(1.+uCal*.06,1.,1.-uCal*.07);
        c=aces(c*1.55); float l=dot(c,vec3(.2126,.7152,.0722)); c=clamp(mix(vec3(l),c,uSat),0.,1.);
        vec2 q=uv-.5; c*=1.-dot(q,q)*.26;
        c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
        c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)-.5)/255.;
        gl_FragColor=vec4(c,1.);
      }`, { ...this.uP, ...u({ tCol: null, tAO: null, tBri: null, uAO: 1, uBri: 0, uExp: 1, uSat: 1, uCal: 0, uDen: 0, uAlt: 400, uCy: 0, uSuelo: 0, uMoj: 0, uBru: new THREE.Color(), uBruSol: new THREE.Color(), uSol: new THREE.Vector3(), uInv: new THREE.Matrix4() }) });
    // El reflejo del piso mojado va en un sombreador aparte: dentro de un «if» Direct3D lo cobra aunque no llueva
    this.mFinMojado = this.mFin.clone();
    Object.assign(this.mFinMojado, { uniforms: this.mFin.uniforms, defines: { MOJADO: 1 } });
    const px = (v, f) => { const t = new THREE.DataTexture(new Uint8Array(v), 1, 1); t.needsUpdate = true; return t; };
    this.blanco = px([255, 255, 255, 255]); this.negro = px([0, 0, 0, 255]);
  }
  medir(w, h) {
    this.libera(); const rt = (a, b, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, a | 0), Math.max(1, b | 0), { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
    this.w = w; this.h = h;
    this.col = rt(w, h, { depthBuffer: true, samples: this.muestras }); this.col.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.col.depthTexture.minFilter = this.col.depthTexture.magFilter = THREE.NearestFilter;
    if (this.ao) { this.a1 = rt(w / 2, h / 2, { type: THREE.UnsignedByteType }); this.a2 = rt(w / 2, h / 2, { type: THREE.UnsignedByteType }); }
    if (this.brillo) { this.niv = []; this.sub = []; for (let i = 1; i <= 5; i++) { this.niv.push(rt(w >> i, h >> i)); if (i < 5) this.sub.push(rt(w >> i, h >> i)); } }
  }
  libera() { for (const t of [this.col, this.a1, this.a2, ...(this.niv || []), ...(this.sub || [])]) if (t) { t.depthTexture?.dispose(); t.dispose(); } this.a1 = this.a2 = null; this.niv = this.sub = null; }
  paso(m, dst) { this.tri.material = m; this.ren.setRenderTarget(dst); this.ren.render(this.esc, this.cam); }
  // dibuja: función que pinta la escena en el destino HDR
  aplicar(cam, suelo, dibuja) {
    const r = this.ren, P = this.uP; r.setRenderTarget(this.col); dibuja(); r.setScissorTest(false);
    P.tProf.value = this.col.depthTexture; const e = cam.projectionMatrixInverse.elements; P.uProy.value.set(e[0], e[5], 0, 0); P.uCam.value.set(cam.near, cam.far);
    let ao = this.blanco, br = this.negro;
    if (this.ao) { const X = 1 / this.a1.width, Y = 1 / this.a1.height; this.mAO.uniforms.uPx.value.set(1 / this.w, 1 / this.h); this.paso(this.mAO, this.a1);
      const b = this.mBorra.uniforms; b.tAO.value = this.a1.texture; b.uPx.value.set(X, 0); this.paso(this.mBorra, this.a2); b.tAO.value = this.a2.texture; b.uPx.value.set(0, Y); this.paso(this.mBorra, this.a1); ao = this.a1.texture; }
    if (this.brillo) { let s = this.col; const b = this.mBaja.uniforms;
      for (let i = 0; i < 5; i++) { b.tA.value = s.texture; b.uPx.value.set(1 / s.width, 1 / s.height); b.uUmbral.value = i ? 0 : 1.1 / this.exposicion; this.paso(this.mBaja, this.niv[i]); s = this.niv[i]; }
      const q = this.mSube.uniforms; for (let i = 3; i >= 0; i--) { q.tA.value = s.texture; q.tB.value = this.niv[i].texture; q.uPx.value.set(1 / s.width, 1 / s.height); this.paso(this.mSube, this.sub[i]); s = this.sub[i]; } br = s.texture; }
    const f = this.mFin.uniforms, B = this.bruma; f.tCol.value = this.col.texture; f.tAO.value = ao; f.tBri.value = br; f.uAO.value = this.ao ? this.fuerzaAO : 0; f.uBri.value = this.fuerzaBrillo; f.uExp.value = this.exposicion; f.uSat.value = this.saturacion; f.uCal.value = this.calidez;
    f.uDen.value = B.densidad; f.uAlt.value = B.altura; f.uCy.value = cam.position.y; f.uSuelo.value = suelo; f.uMoj.value = this.ao ? this.mojado : 0; f.uBru.value.copy(B.color); f.uBruSol.value.copy(B.sol); f.uSol.value.copy(B.dir); f.uInv.value.copy(cam.matrixWorld);
    this.paso(f.uMoj.value > .01 ? this.mFinMojado : this.mFin, null);
  }
}

// Sombras en cascada: tres luces con la misma dirección; solo la primera ilumina, las otras aportan su mapa de sombra.
{
  const k = 'lights_fragment_begin', c = THREE.ShaderChunk[k];
  const viejo = /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap\[ i \][^;]*;/;
  if (!viejo.test(c)) console.error('No se pudo instalar la cascada de sombras');
  const uno = n => `getShadow( directionalShadowMap[ ${n} ], directionalLightShadows[ ${n} ].shadowMapSize, directionalLightShadows[ ${n} ].shadowBias, directionalLightShadows[ ${n} ].shadowRadius, vDirectionalShadowCoord[ ${n} ] )`;
  THREE.ShaderChunk[k] = c.replace(viejo, `
    #if UNROLLED_LOOP_INDEX == 0
      if ( directLight.visible && receiveShadow ) {
      #if NUM_DIR_LIGHT_SHADOWS > 2
        vec2 q0 = abs( vDirectionalShadowCoord[ 0 ].xy - .5 ), q1 = abs( vDirectionalShadowCoord[ 1 ].xy - .5 ), q2 = abs( vDirectionalShadowCoord[ 2 ].xy - .5 );
        float b0 = smoothstep( .43, .49, max( q0.x, q0.y ) ), b1 = smoothstep( .43, .49, max( q1.x, q1.y ) ), b2 = smoothstep( .40, .49, max( q2.x, q2.y ) );
        float sh = 1.;
        if ( b2 < 1. && b1 > 0. ) sh = mix( ${uno(2)}, 1., b2 );
        if ( b1 < 1. && b0 > 0. ) sh = mix( ${uno(1)}, sh, b1 );
        if ( b0 < 1. ) sh = mix( ${uno(0)}, sh, b0 );
        directLight.color *= sh;
      #else
        directLight.color *= ${uno(0)};
      #endif
      }
    #endif`);
}
