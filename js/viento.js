// Viento: ráfagas que recorren la ciudad y mueven árboles, cables, banderas y hojas sueltas. Es simulado: no representa mediciones.
'use strict';

// Lo usan los sombreadores de vegetacion.js y mobiliario.js y las banderas de este archivo.
// uViento: hacia dónde sopla (x, z), fuerza (0 a 1) y metros que han avanzado las ráfagas
const GLSL_VIENTO = `uniform vec4 uViento;
  float racha(vec2 p){ // qué tan fuerte sopla en este punto: 0 calma, 1 ráfaga
    float a=dot(p,uViento.xy)-uViento.w, b=dot(p,vec2(-uViento.y,uViento.x));
    return smoothstep(-.35,.95,sin(a*.043+sin(b*.021)*1.7)*.52+sin(a*.017+b*.012+1.3)*.33+sin(a*.105-b*.05)*.15); }`;

{
  const RUMBO = [-.910, .414];                         // el mismo hacia el que cae inclinada la lluvia
  const paso = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  // Banderas: [franjas] de arriba abajo, cada una [r, g, b, hasta dónde llega]
  const COLOMBIA = 0, VERDE = 1, ROJA = 2;
  const EDIFICIOS = [[1786, 57]]; // Alcaldía. La Gobernación y el Palacio de Justicia quedaron con daños y no las llevan

  mezcla(class {
    // El uniforme se crea la primera vez que alguien lo pide
    viento() { return this.U.uViento || (this.U.uViento = { value: new THREE.Vector4(RUMBO[0], RUMBO[1], .32, 0) }); }
    // Lo mismo que racha() en los sombreadores
    rachaEn(x, z) {
      const V = this.viento().value, a = x * V.x + z * V.y - V.w, b = z * V.x - x * V.y;
      return paso(-.35, .95, Math.sin(a * .043 + Math.sin(b * .021) * 1.7) * .52 + Math.sin(a * .017 + b * .012 + 1.3) * .33 + Math.sin(a * .105 - b * .05) * .15);
    }
    mueveViento(dt) {
      const V = this.viento().value, t = this.reloj || 0, meta = this.U.uMojado.value > .5 ? .80 + .16 * Math.sin(t * .11) : .40 + .12 * Math.sin(t * .071) + .08 * Math.sin(t * .19 + 2);
      V.z += (meta - V.z) * Math.min(1, dt * .5);
      V.w = (V.w + (4 + 9 * V.z) * dt) % 1e5;
      if (this.sueltas && est.cal !== 'baja') this.mueveSueltas(dt);
    }
    // Las banderas y lo que arrastra el viento van con el tráfico: desde muy lejos no se dibujan
    creaViento(grupo) {
      if (est.cal === 'baja') return;
      grupo.add(this.mallaBanderas());
      this.sueltas = this.creaSueltas(11);
    }

    // ---- banderas: paños que cuelgan en la calma y se extienden y ondean con cada ráfaga
    sitiosBanderas() {
      const L = [], E = typeof PlazaBolivar !== 'undefined' ? PlazaBolivar.ESTATUA : [1719.6, 81.1], g = 186 * Math.PI / 180;
      // las astas de la plaza, que arma hitos.js detrás de la estatua
      [COLOMBIA, VERDE, ROJA, COLOMBIA].forEach((k, j) => {
        const a = (128 + (j * 2 + 1) * 13) * Math.PI / 180, x = Math.cos(a) * 12.4, z = Math.sin(a) * 12.4, X = E[0] + x * Math.cos(g) - z * Math.sin(g), Z = E[1] + x * Math.sin(g) + z * Math.cos(g);
        const y = (this.pisoPlaza ? this.pisoPlaza(...E) : this.suelo(X, Z) + .44) + 10.95;
        L.push({ a: [X, y, Z], b: [X, y - 1.8, Z], largo: 2.7, k });
      });
      // en los edificios públicos, tres mástiles inclinados sobre la fachada que da a la calle
      for (const [x, z] of EDIFICIOS) {
        const v = this.viaMasCercana(x, z, 90);
        if (!v) continue;
        const f = this.fachadaHacia(x, z);
        if (!f) continue;
        [ROJA, COLOMBIA, VERDE].forEach((k, j) => {
          const o = (j - 1) * 1.7, X = f.x - f.nz * o, Z = f.z + f.nx * o, y = this.suelo(f.x, f.z) + 5.2, p = l => [X + f.nx * l * .64, y + l * .77, Z + f.nz * l * .64];
          L.push({ a: p(3.1), b: p(1.95), largo: 1.7, k, pie: p(-.1) });
        });
      }
      return L;
    }
    // Punto de la fachada de quien está en (x, z) que mira a la calle más cercana, con su dirección hacia afuera
    fachadaHacia(x, z) {
      let m = null;
      for (let k = 0; k < 32; k++) {
        const a = k * Math.PI / 16, dx = Math.sin(a), dz = Math.cos(a);
        for (let d = 4; d < 60; d += 1) {
          if (this.edificioEn(x + dx * d, z + dz * d) >= 0) continue;
          if (this.enCalzada(x + dx * (d + 5), z + dz * (d + 5)) && (!m || d < m.d)) m = { d, dx, dz };
          break;
        }
      }
      if (!m) return null;
      // la normal sale de medir la pared a los dos lados
      const X = x + m.dx * (m.d + 3), Z = z + m.dz * (m.d + 3), l = [-1, 1].map(s => this.hastaFachada(X + m.dz * s * 1.5, Z - m.dx * s * 1.5, -m.dx, -m.dz, 9)), g = l[0] < 90 && l[1] < 90 ? Math.atan2(l[1] - l[0], 3) : 0, h = this.hastaFachada(X, Z, -m.dx, -m.dz, 9);
      if (h > 90) return null;
      const c = Math.cos(g), s = Math.sin(g);
      return { x: X - m.dx * h, z: Z - m.dz * h, nx: m.dx * c + m.dz * s, nz: m.dz * c - m.dx * s };
    }
    mallaBanderas() {
      const L = this.banderas = this.sitiosBanderas(), g = new THREE.InstancedBufferGeometry(), P = [], I = [], U = 22, W = 8;
      for (let j = 0; j <= W; j++) for (let i = 0; i <= U; i++) P.push(i / U, j / W, 0);
      for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) { const a = j * (U + 1) + i; I.push(a, a + U + 1, a + 1, a + 1, a + U + 1, a + U + 2); }
      // el mástil de los edificios: un tubo de seis caras; z = 1 lo distingue del paño
      const n0 = P.length / 3;
      for (let i = 0; i < 2; i++) for (let k = 0; k <= 6; k++) P.push(i, k / 6, 1);
      for (let k = 0; k < 6; k++) I.push(n0 + k, n0 + k + 7, n0 + k + 1, n0 + k + 1, n0 + k + 7, n0 + k + 8);
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setIndex(I);
      const A = new Float32Array(L.length * 4), B = new Float32Array(L.length * 4), C = new Float32Array(L.length * 3);
      L.forEach((q, i) => {
        A.set([...q.a, q.largo], i * 4);
        B.set([...q.b, q.k], i * 4);
        C.set(q.pie || q.a, i * 3);
      });
      g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4));
      g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4));
      g.setAttribute('iPie', new THREE.InstancedBufferAttribute(C, 3));
      g.instanceCount = L.length;
      const m = new THREE.MeshStandardMaterial({ roughness: .82, metalness: 0, side: THREE.DoubleSide }), U0 = this.U;
      m.onBeforeCompile = s => {
        Object.assign(s.uniforms, { uViento: this.viento(), uT: U0.uT, uNoche: U0.uNoche, uMapa: U0.uMapa || { value: null }, uCaja: U0.uCaja || { value: new THREE.Vector2(1, 1) } });
        s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
          attribute vec4 iA, iB; attribute vec3 iPie; uniform float uT; varying vec4 vTe; varying vec3 vMu; ${GLSL_VIENTO}
          // Un punto del paño. q.x corre desde el asta hacia la punta; q.y, de arriba abajo
          vec3 tela(vec2 q,float f){
            float fa=iA.x*1.7+iA.z*.9, l=q.x*iA.w, cae=mix(1.36,.10,f)+.10*sin(uT*.9+fa), t=uT*(3.2)+fa;
            float am=q.x*(.05+.20*f)*(1.15-.4*q.x)+(1.-f)*.10*sqrt(q.x);
            float on=sin(l*3.1-t*1.9+q.y*1.1)*am+sin(l*5.7-t*3.1-q.y*2.3+fa)*am*.32;
            vec3 d=vec3(uViento.x,0.,uViento.y), la=vec3(-uViento.y,0.,uViento.x);
            float c=cos(cae+.16*q.x*(1.-f)), n=sin(cae+.16*q.x*(1.-f));
            vec3 p=mix(iA.xyz,iB.xyz,q.y*(1.-.10*(1.-f)*q.x));
            return p+d*(l*c)-vec3(0.,1.,0.)*(l*n*(.93+.07*q.y))+la*on+vec3(0.,1.,0.)*sin(l*2.3-t*1.4)*am*.30; }`)
          .replace('#include <beginnormal_vertex>', `
          float fu=clamp(uViento.z*(.30+1.25*racha(iA.xz)),0.,1.); vec3 pw, objectNormal;
          if(position.z>.5){
            vec3 e=iA.xyz-iPie; float lo=length(e); vec3 b=normalize(cross(lo>.01?e:vec3(0.,1.,0.),vec3(.3,.1,.9))), c=cross(b,normalize(lo>.01?e:vec3(0.,1.,0.))); float a=position.y*6.28319;
            objectNormal=b*cos(a)+c*sin(a); pw=mix(iPie,iA.xyz+e*.04,position.x)+objectNormal*(lo>.01?.028:0.); vTe=vec4(0.,0.,3.,1.);
          } else {
            vec2 q=position.xy; pw=tela(q,fu); vec3 x=tela(q+vec2(.02,0.),fu)-pw, y=tela(q+vec2(0.,.03),fu)-pw;
            objectNormal=normalize(cross(y,x)); vTe=vec4(q,iB.w,fu);
          }
          vMu=pw;`)
          .replace('#include <begin_vertex>', 'vec3 transformed=pw;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTe; varying vec3 vMu; uniform float uNoche; uniform sampler2D uMapa; uniform vec2 uCaja;')
          .replace('#include <map_fragment>', `
          float k=floor(vTe.z+.5), v=vTe.y, bo=fwidth(v)*.7+.002;
          vec3 am=vec3(.72,.46,.005), az=vec3(.012,.05,.24), ro=vec3(.47,.013,.02), co;
          if(k<.5) co=mix(am,mix(az,ro,smoothstep(.75-bo,.75+bo,v)),smoothstep(.5-bo,.5+bo,v));
          else if(k<1.5) co=vec3(.03,.19,.07);
          else if(k<2.5) co=mix(ro,am,smoothstep(.333-bo,.333+bo,v)*(1.-smoothstep(.667-bo,.667+bo,v)));
          else co=vec3(.42,.43,.44);
          // costura del asta y dobladillo de la punta
          if(k<2.5) co*=1.-.35*smoothstep(.030,.018,vTe.x)-.18*smoothstep(.985,.993,vTe.x);
          diffuseColor.rgb=co;`)
          .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          #if NUM_DIR_LIGHTS > 0
            // la tela deja pasar el sol: por detrás se ve encendida
            if(k<2.5) reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*max(-dot(geometry.normal,directionalLights[0].direction),0.)*.17;
          #endif`)
          .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.80,.55)*max(texture2D(uMapa,vMu.xz/uCaja*.5+.5).r,.10)*uNoche*.9;');
      };
      m.customProgramCacheKey = () => 'banderas';
      const malla = new THREE.Mesh(g, m);
      malla.frustumCulled = false;
      malla.receiveShadow = true;
      malla.matrixAutoUpdate = false;
      return malla;
    }

    // ---- hojas y papeles sueltos: quietos casi siempre; una ráfaga los arrastra unos metros
    mueveSueltas(dt) {
      const l = this.sueltas, c = cam.position, V = this.viento().value, moja = this.U.uMojado.value > .5, R = 24;
      if (!est.bici || est.arboles === false) return;
      for (const q of l) {
        if (Math.abs(q.x - c.x) > R || Math.abs(q.z - c.z) > R || q.vida < 0) this.sueltaEn(q, c, R);
        if (q.y === null) continue;
        const f = this.rachaEn(q.x, q.z) * V.z * (moja ? .45 : 1) * q.leve, meta = f > .20 ? (f - .14) * 9 : 0;
        q.v += clamp(meta - q.v, -5 * dt, 3 * dt);
        if (q.v > .02) {
          const g = q.g + Math.sin(this.reloj * .7 + q.n) * .5, x = q.x + (V.x * Math.cos(g) - V.y * Math.sin(g)) * q.v * dt, z = q.z + (V.y * Math.cos(g) + V.x * Math.sin(g)) * q.v * dt;
          q.fase += q.v * dt * 3.1;
          if (this.edificioEn(x, z) >= 0) { q.vida = -1; continue; }
          q.x = x;
          q.z = z;
          if ((q.cuenta = (q.cuenta || 0) + 1) % 3 === 0) { const y = pisoCalle(x, z); q.y += clamp(y - q.y, -.05, .05); }
        }
        const salta = Math.min(1, q.v * .6), y = q.y + .012 + Math.abs(Math.sin(q.fase * 1.3)) * .16 * salta * q.leve, dx = q.x - c.x, dz = q.z - c.z, d = Math.hypot(dx, dz);
        const k = q.color, s = q.talla * clamp((R - d) / 4, 0, 1);
        if (s <= 0) continue;
        this.objetos.pon(q.x, y, q.z, Math.sin(q.giro + q.fase * .6), Math.cos(q.giro + q.fase * .6), 0, s, s, s, k[0], k[1], k[2], 0, 0, 0, 0);
        this.objetos.marcha(q.papel ? 6 : 5, 1, Math.sin(q.fase * 2.1) * 1.2 * salta + q.pliegue, Math.cos(q.fase * 1.7 + q.n) * 1.1 * salta);
      }
    }
    sueltaEn(q, c, R) {
      q.y = null;
      q.vida = 1;
      const a = Math.random() * 6.283, r = 5 + Math.random() * (R - 6), x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r;
      q.x = x;
      q.z = z;
      if (Math.abs(this.suelo(x, z) - c.y) > 9 || this.edificioEn(x, z) >= 0) return;
      q.y = pisoCalle(x, z);
      q.v = 0;
    }
    creaSueltas(n) {
      const SECAS = [[.30, .17, .05], [.36, .24, .07], [.20, .11, .04], [.22, .24, .06]];
      return Array.from({ length: n }, (_, k) => { const papel = k % 5 === 4; return { n: k, papel, x: 1e9, z: 0, y: null, v: 0, vida: 1, g: (Math.random() - .5) * .5, giro: Math.random() * 6.283, fase: Math.random() * 6, leve: .75 + Math.random() * .5, pliegue: (Math.random() - .5) * .3, talla: papel ? .9 + Math.random() * .4 : .7 + Math.random() * .7, color: papel ? [.62, .61, .57] : SECAS[k % 4] }; });
    }
  });
}
