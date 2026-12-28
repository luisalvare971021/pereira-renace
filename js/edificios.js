// Edificios: clasificación, geometría por zonas y material de fachadas y cubiertas.
// Medidas en metros. Familia, tipo de cubierta, vanos y remates son inferidos (ver nota en `clasifica`).
'use strict';
{
  const PISO = 2.8;                 // altura de entrepiso
  const ZONA = 1000;                // lado de las zonas de la malla principal
  const ZONA_DETALLE = 400;         // lado de las zonas con remates cercanos
  const ESCALA = 50;                // los datos de vértice van en pasos de 2 cm (Int16)

  // Familias de muro y tipos de superficie. El sombreador usa los mismos números.
  const CASA = 0, COMERCIO = 1, LADRILLO = 2, OFICINA = 3, TORRE = 4, BODEGA = 5, LISO = 6, INSTITUCION = 7, OBJETO = 8, BARANDA = 9;
  const TEJA = 10, FIBROCEMENTO = 11, ZINC = 12, TERRAZA = 13, NAVE = 14;
  const CIEGO = 1, FRENTE = 2;      // marcas de muro

  // ---------------------------------------------------------------- sombreador
  const VERT_DECL = `#include <common>
    attribute vec4 fa, fb, fc;
    varying vec4 vA, vB, vC; varying vec3 vW, vNw; varying float vD;
    #ifdef OBRA
      attribute vec4 fo; uniform sampler2D uObra; varying vec4 vO;
    #endif`;
  // Edificio en obra: fo = (casilla, capa, altura relativa, 1 si es remate). La casilla apunta a la textura con el avance de cada edificio.
  const VERT_OBRA = `vec4 ob = texture2D(uObra, (vec2(mod(fo.x, 64.), floor(fo.x / 64.)) + .5) / 64.);
      vO = vec4(fo.z / 8000., fo.y + fo.w * .25, ob.x, ob.y);
      if (ob.x <= 0. || ob.x >= 1.) gl_Position = vec4(2., 2., 2., 1.);`;
  const VERT_CUERPO = `#include <project_vertex>
    vA = fa / ${ESCALA}.; vB = fb; vC = fc; vW = position; vNw = normal; vD = length(mvPosition.xyz);
    #ifdef OBRA
      ${VERT_OBRA}
    #endif`;

  // Niveles de avance según la altura relativa. vO = (altura, capa, avance, 1 si se levanta de nuevo).
  // Capas: 0 edificio, 1 estructura, 2 andamio. Devuelve verdadero si el fragmento todavía no existe.
  const NIVELES_OBRA = `float tr(float a, float b){ return clamp((vO.z - a) / (b - a), 0., 1.); }
      bool porHacer(out float acabado){
        bool alza = vO.w > .5;
        acabado = alza ? tr(.58, .93) * 1.02 : tr(.18, .93) * 1.02;
        float andamio = min(alza ? tr(.10, .50) : tr(0., .18), 1. - tr(.93, 1.)) * 1.02 - .001;
        if (vO.y > 1.5) return vO.x > andamio;
        if (!alza) return vO.y > .5;
        if (vO.y > .1 && vO.y < .5) return vO.x > acabado; // toldos, aleros y balcones llegan con el acabado
        return vO.x > (vO.y > .5 ? tr(.14, .56) : tr(.34, .80)) * 1.02 - .001;
      }`;
  const FRAG_DECL = `#include <common>
    varying vec4 vA, vB, vC; varying vec3 vW, vNw; varying float vD;
    uniform float uNoche, uMojado, uNuevo; uniform vec3 uSol;
    float nuevo; // 1: recién reconstruido, sin humedad ni manchas
    #ifdef OBRA
      varying vec4 vO; uniform float uTrama;
      ${NIVELES_OBRA}
    #endif
    #ifdef DANO
      uniform float uTinte;
    #endif
    vec3 sCol, sNor, sEmi; float sRug, sMet, sAlfa, sHueco;
    float az1(float p){ return fract(sin(p * 91.345) * 47453.5453); }
    float az2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    float az3(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
    float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(az2(i), az2(i + vec2(1., 0.)), f.x), mix(az2(i + vec2(0., 1.)), az2(i + 1.), f.x), f.y); }
    // Cobertura exacta de una franja [a,b] repetida cada 1, vista con un filtro de ancho w: no produce muaré.
    float franja(float x, float a, float b, float w){
      w = max(w, 1e-4); float p = x - w * .5, q = x + w * .5, L = b - a;
      return clamp(((floor(q) - floor(p)) * L + clamp(fract(q) - a, 0., L) - clamp(fract(p) - a, 0., L)) / w, 0., 1.); }
    float tramo(float x, float a, float b, float w){ return clamp((min(x + w * .5, b) - max(x - w * .5, a)) / w, 0., 1.); }
    float marco(vec2 p, vec2 a, vec2 b, vec2 w){ return tramo(p.x, a.x, b.x, w.x) * tramo(p.y, a.y, b.y, w.y); }
    vec3 ladrillo(vec3 c, vec2 p, vec2 w){
      float fila = floor(p.y / .09); vec2 q = vec2(p.x / .26 + .5 * mod(fila, 2.), p.y / .09), g = w / vec2(.26, .09);
      float pieza = franja(q.x, .05, 1., g.x) * franja(q.y, .13, 1., g.y), ver = 1. - smoothstep(.4, 1.2, max(g.x, g.y));
      c *= 1. + (az2(vec2(floor(q.x), fila)) - .5) * .42 * ver;
      return mix(vec3(.36, .34, .30), c, .35 + .65 * pieza); }
    // Ventanas encendidas: al alejarse, los vanos se agrupan para que la luz siga siendo puntual y estable.
    float grupo(vec2 c, float s, float k, float p){
      float e = exp2(k), q = max(p * pow(.62, k), .035); return step(az3(vec3(floor(c / e), s + k * 17.)), q) * min(p / q, 5.); }
    float encendida(vec2 c, float s, float w, float p){
      float k = clamp(log2(max(w * 1.6, 1.)), 0., 5.), k0 = floor(k); return mix(grupo(c, s, k0, p), grupo(c, s, k0 + 1., p), k - k0); }

    #ifdef DANO
      // grieta en cada tramo de 2.6 m: una línea quebrada que nace en un punto y se adelgaza
      float grieta(vec2 p, float S, float px){
        float c = floor(p.x / 2.6), h = az2(vec2(c, S)), y0 = 1. + floor(p.y / 5.6) * 5.6 + h * 1.2, largo = 1.4 + 2.4 * fract(h * 31.), t = (p.y - y0) / largo;
        float x = (c + .5) * 2.6 + (fract(h * 7.) - .5) * 1.1 + (t - .5) * (fract(h * 13.) - .5) * 1.7;
        x += (ruido(vec2(p.y * 1.7, h * 40.)) - .5) * .55 + (ruido(vec2(p.y * 7., h * 90.)) - .5) * .12;
        float g = .020 * (1. - t) + .004; return step(.38, h) * step(0., t) * step(t, 1.) * (1. - smoothstep(g, g + px, abs(p.x - x))) * min(1., g * 2. / px); }
    #endif
    void muro(float S, float F, float marcas, float N){
      vec3 n = sNor, t = vec3(-n.z, 0., n.x);
      float u = vA.x, l = max(vA.y, .4), y = vA.z, ag = vA.w, piso = y - ag;
      bool ciego = mod(marcas, 2.) > .5, frente = marcas > 1.5;
      vec2 px = fwidth(vec2(u, y)) + 1e-4;
      float cerca = 1. - smoothstep(70., 240., vD), medio = 1. - smoothstep(400., 1100., vD);
      float azar = az1(S + 3.), azar2 = az1(S + 11.);
      vec3 pared = sCol;
      float alto = N * ${PISO}, ladr = 0.;
      // --- acabado
      if (F > 5.5 && F < 6.5) { ladr = 0.; }
      else if (ciego && azar > .55 && F < 4.5 && nuevo < .5) { // culata sin revocar: bloque de arcilla y estructura a la vista
        pared = mix(vec3(.31, .20, .135), vec3(.33, .315, .29), step(.76, azar)); ladr = 1.;
      } else if (F > 1.5 && F < 2.5) ladr = 1.;
      if (ladr > .5) {
        pared = ladrillo(pared, vec2(u, y), px);
        float losa = franja(y / ${PISO}, 0., .085, px.y / ${PISO}); pared = mix(pared, vec3(.46, .44, .40), losa * .85);
      }
      if (F > 4.5 && F < 5.5) { // bodega: zócalo en mampostería y lámina arriba
        float lam = step(3.4, y) * step(.35, azar), r = 1. - smoothstep(.3, .9, px.x / .28);
        pared *= mix(1., .86 + .22 * sin(u * 22.44) * r, lam);
      }
      // --- envejecimiento: humedad en la base, chorreados bajo el remate, manchas suaves
      float mancha = ruido(vec2(u * .45 + S, y * .4)), chorro = ruido(vec2(u * 3.7 + S * 3., y * .16)) * .7 + ruido(vec2(u * .8 + S, 2.)) * .3;
      pared *= mix(.91 + .16 * mancha, 1., nuevo * .85);
      pared *= 1. - .22 * smoothstep(.45, .95, chorro) * smoothstep(alto - 3.5, alto + .3, y) * medio * (1. - nuevo);
      pared = mix(pared * vec3(.60, .57, .52), pared, max(smoothstep(-.1, 1.3, ag + mancha * .5), nuevo * .85));
      float zocalo = (F < 1.5 || F > 6.5) && azar2 > .35 ? tramo(ag, -9., .55, px.y) : tramo(y, -30., -.05, px.y);
      pared = mix(pared, mix(vec3(.25, .24, .22), pared * .5, azar2 * .6), zocalo * .85);
      sCol = pared; sRug = .93;
      // luz de la calle que baña los primeros pisos
      sEmi = pared * vec3(1., .60, .28) * uNoche * exp(-max(ag, 0.) * .22) * (ciego ? .02 : frente ? .12 : .055);
      if (!ciego && !(F > 5.5 && F < 6.5) && l >= 1.5) {
      // --- vanos según la familia
      float van = 2.9, an = 1.3, b0 = .95, b1 = 2.2;
      if (F < .5) { an = mix(1.05, 1.55, azar); }
      else if (F < 1.5) { van = 3.2; an = 2.; b0 = .85; b1 = 2.3; }
      else if (F < 2.5) { van = 3.3; an = 1.75; b0 = .9; b1 = 2.25; }
      else if (F < 3.5) { van = 1.55; an = 1.49; if (azar < .5) { b0 = .85; b1 = 2.45; } else { b0 = .16; b1 = 2.74; } }
      else if (F < 4.5) { van = 3.; an = 2.45; b0 = .85; b1 = 2.35; }
      else if (F < 5.5) { van = 5.5; an = 3.6; b0 = 1.7; b1 = 2.35; }
      else { van = 2.6; an = 1.8; b0 = 1.; b1 = 2.35; }
      float nv = max(1., floor(l / van + .5017)), a = l / nv; an = min(an, a - .06 - .3 * step(F, 2.5));
      vec2 c = vec2(clamp(floor(u / a), 0., nv - 1.), floor(y / ${PISO})), p = vec2(u - c.x * a, y - c.y * ${PISO});
      vec2 w = px / vec2(a, ${PISO}); float wm = max(w.x, w.y), lejos = smoothstep(.30, .85, wm);
      float r = az3(vec3(c, S)), r2 = fract(r * 17.31), r3 = fract(r * 71.7);
      vec2 lo = vec2((a - an) * .5, b0), hi = vec2((a + an) * .5, b1);
      float valido = step(-.75, c.y * ${PISO} - piso) * step(c.y, N - 1.) * step(-3., c.y), clase = 0.;
      bool balcon = F > 1.5 && F < 2.5 && mod(c.x + S, 3.) < .5 && c.y > .5 && l > 5.;
      if (balcon) { lo = vec2((a - 2.3) * .5, .08); hi = vec2((a + 2.3) * .5, 2.3); }
      if (F < .5) {
        if (r < .14) valido *= lejos * .86;
        if (frente && c.y > .5 && azar2 < .45 && c.x == floor(az1(S + 29.) * nv)) { lo.y = .08; clase = 0.; }
      }
      if (F > 4.5 && F < 5.5 && c.y < N - 1.5) valido *= .0;
      bool bajo = frente && c.y > -.5 && c.y < .5 && abs(piso) < 1.3;
      if (bajo) {
        if (F < .5) {
          if (c.x == floor(azar * nv)) { clase = 1.; lo = vec2(a * .5 - .48, 0.); hi = vec2(a * .5 + .48, 2.12); valido = 1.; }
          else if (r2 < .24 && a > 2.5) { clase = 2.; lo = vec2(a * .5 - 1.2, 0.); hi = vec2(a * .5 + 1.2, 2.3); valido = 1.; }
        } else if (F < 1.5) { clase = r2 < mix(.22, .5, uNoche) ? 2. : 3.; lo = vec2(.16, .02); hi = vec2(a - .16, 2.28); valido = 1.; }
        else if (F < 4.5) { clase = c.x == floor(nv * .5) ? 3. : 0.; if (clase > 2.5) { lo = vec2(.2, .02); hi = vec2(a - .2, 2.5); valido = 1.; } }
        else if (F < 5.5) { if (r2 < .55) { clase = 2.; lo = vec2(a * .5 - 1.9, 0.); hi = vec2(a * .5 + 1.9, 3.9); valido = 1.; } }
        else if (c.x == floor(nv * .5)) { clase = 1.; lo = vec2(a * .5 - .85, 0.); hi = vec2(a * .5 + .85, 2.4); valido = 1.; }
      }
      lo.x = max(lo.x, .04); hi.x = min(hi.x, a - .04);
      float O = franja(u / a, lo.x / a, hi.x / a, w.x) * franja(y / ${PISO}, lo.y / ${PISO}, min(hi.y, 2.79) / ${PISO}, w.y) * valido;
      // --- fondo del vano: el vidrio va remetido, con paralaje y sombra propia
      vec3 V = normalize(vW - cameraPosition); float fondo = clase > 1.5 ? .22 : F > 2.5 && F < 3.5 ? .05 : .13;
      vec2 rayo = vec2(dot(V, t), V.y) / max(-dot(V, n), .14), pv = p + rayo * fondo * cerca;
      float dentro = mix(1., marco(pv, lo, hi, px), cerca), hueco = O * dentro, jamba = O - hueco;
      float sn = dot(uSol, n), luzVano = 1.;
      if (sn > .02) luzVano = mix(1., marco(pv + vec2(dot(uSol, t), uSol.y) * fondo / sn, lo - vec2(0., 9.), hi, px), cerca * .75);
      vec3 rell = vec3(.15, .18, .20); float vid = 1., luz = 0.; vec3 tono = vec3(1.);
      vec3 carp = az1(S + 5.) < .5 ? vec3(.60, .60, .58) : az1(S + 7.) < .5 ? vec3(.10, .095, .09) : vec3(.20, .12, .07);
      float bastidor = 0.;
      if (clase < .5 || clase > 2.5) {
        vec2 m = vec2(.055); bastidor = 1. - marco(pv, lo + m, hi - m, px);
        float hojas = clase > 2.5 ? 1.15 : F > 2.5 && F < 3.5 ? 9. : (hi.x - lo.x) / 2. + .001;
        bastidor = max(bastidor, 1. - franja((pv.x - lo.x) / hojas, .025, .975, px.x / hojas));
        bastidor *= 1. - lejos;
        float tela = clase < .5 && F < 6.5 ? step(.42, r3) * step(abs(pv.x - (r2 < .5 ? lo.x : hi.x)), (hi.x - lo.x) * mix(.25, .75, r3)) * (1. - lejos) : 0.;
        rell = mix(rell, vec3(.27, .255, .23), tela * .75);
        // interior visible de cerca: caja de habitación de fondo variable
        float hab = 0.;
        if (cerca > .01) {
          vec3 d = vec3(rayo, 1.); vec2 e = vec2(a, ${PISO});
          vec2 tt = (step(0., d.xy) * e - pv) / (d.xy + sign(d.xy + 1e-5) * 1e-4);
          float prof = 2.6 + 2.4 * r2, th = min(min(tt.x, tt.y), prof);
          vec2 toque = pv + d.xy * th; float mueble = az2(floor(toque * vec2(1.7, 2.1)) + S + c * 7.) * (clase > 2.5 ? 1. : .3) * step(toque.y, 1.9);
          hab = .66;
          if (th >= prof) hab = mix(.80, .22, mueble);
          if (tt.y <= th + 1e-3) hab = d.y > 0. ? 1.05 : .32;
          hab *= (1. - .45 * th / prof) * mix(1., .62, 1. - smoothstep(8., 45., vD));
        }
        float prob = clase > 2.5 ? .9 : F < 1.5 ? .40 : F < 2.5 ? .40 : F < 3.5 ? .20 : F < 4.5 ? .36 : .12;
        vec2 sala = F > 2.5 && F < 3.5 ? vec2(floor(c.x / 4.), c.y) : c; // las oficinas encienden por salas
        luz = encendida(sala, S, F > 2.5 && F < 3.5 ? wm * .4 : wm, prob) * mix(.75, hab, cerca) * mix(.55, 1.25, r3) * mix(1., .62, tela);
        tono = r2 < .66 ? vec3(1., .60, .27) : r2 < .9 ? vec3(1., .80, .54) : vec3(.74, .88, 1.);
        if (F > 2.5 && F < 3.5) { tono = vec3(.92, .84, .70); luz *= .62; carp = vec3(.13, .135, .14); }
        if (clase > 2.5) { luz *= 2.1; tono = mix(vec3(1., .80, .55), vec3(.88, .95, 1.), step(.55, r2)); rell = mix(rell, vec3(.26, .22, .19) * (.6 + hab), .5); }
        rell = mix(rell, carp, bastidor); vid = 1. - bastidor;
        // rejas de las casas en primer piso
        if (F < .5 && c.y < .5 && r3 < .7) { float reja = 1. - franja(p.x / .13, .10, 1., px.x / .13); rell = mix(rell, vec3(.42, .41, .39), reja * .8 * (1. - lejos)); }
      } else if (clase < 1.5) {
        rell = r < .4 ? vec3(.15, .08, .045) : r < .65 ? vec3(.44, .43, .40) : r < .85 ? vec3(.07, .11, .09) : vec3(.09, .12, .17);
        rell *= .72 + .28 * marco(pv, lo + vec2(.12, .18), hi - vec2(.12, .16), px); vid = 0.; sRug = .6;
      } else {
        rell = r < .5 ? vec3(.36, .37, .37) : r < .72 ? vec3(.50, .48, .43) : r < .88 ? vec3(.13, .18, .21) : vec3(.27, .11, .07);
        float v = 1. - smoothstep(.25, .8, px.y / .10); rell *= 1. - .28 * (.5 + .5 * sin(pv.y * 62.8)) * v; vid = 0.;
      }
      rell *= mix(.45, 1., luzVano);
      sCol = mix(sCol, pared * .55, jamba); sCol = mix(sCol, rell, hueco);
      float g = hueco * vid; sRug = mix(sRug, .07, g); sMet = g * .82; sHueco = O;
      sNor = normalize(n + (vec3(r2, r3, r) - .5) * .035 * g * (1. - lejos));
      // alféizar y su sombra
      if (clase < .5 && F < 2.5 && !balcon && valido > .5) {
        float ax = tramo(p.x, lo.x - .1, hi.x + .1, px.x) * (1. - lejos);
        sCol = mix(sCol, min(pared * 1.25 + .05, vec3(.66)), ax * tramo(p.y, lo.y - .10, lo.y, px.y));
        sCol *= 1. - .35 * ax * tramo(p.y, lo.y - .10 - .12 * clamp(uSol.y / max(sn, .3), 0., 2.), lo.y - .10, px.y);
      }
      sEmi = mix(sEmi, tono * luz * uNoche * 1.15, g);
      // aviso comercial: color y trazos abstractos, sin texto
      if (bajo && F > .5 && F < 1.5) {
        float av = tramo(p.x, .2, a - .2, px.x) * tramo(p.y, 2.34, 2.76, px.y) * step(.3, r3);
        vec3 k = r < .2 ? vec3(.42, .05, .04) : r < .4 ? vec3(.05, .12, .28) : r < .55 ? vec3(.52, .34, .05) : r < .7 ? vec3(.06, .20, .11) : vec3(.55, .54, .50);
        float letra = step(.35, az2(vec2(floor(p.x / .16), S))) * tramo(abs(p.x - a * .5), -1., a * .28, px.x) * tramo(p.y, 2.45, 2.65, px.y) * franja(p.x / .16, .12, .88, px.x / .16);
        k = mix(k, r < .7 ? vec3(.62) : vec3(.10, .10, .12), letra * (1. - lejos));
        sCol = mix(sCol, k, av); sEmi = mix(sEmi, k * uNoche * step(.45, r2) * 2., av);
      }
      }
    }

    void cubierta(float S, float F){
      float u = vA.x, v = vA.z; vec2 px = fwidth(vec2(u, v)) + 1e-4;
      vec3 e = length(sNor.xz) > .02 ? normalize(vec3(-sNor.z, 0., sNor.x)) : vec3(0.);
      float g1 = ruido(vec2(u * .33 + S, v * .33)), g2 = ruido(vec2(u * 1.3 - S, v * .55 + S)), base = g1 * .6 + g2 * .4;
      float medio = 1. - smoothstep(300., 900., vD), viejo = 1. - .85 * nuevo; sRug = .9;
      if (F < 10.5) { // teja de barro: canales, hiladas y piezas desiguales
        vec2 q = vec2(u / .25, v / .38), w = px / vec2(.25, .38); float kx = 1. - smoothstep(.25, .75, w.x), ky = 1. - smoothstep(.25, .75, w.y);
        float o = q.x * 6.2832; sNor = normalize(sNor + e * cos(o) * .55 * kx);
        sCol *= 1. - (.5 - .5 * sin(o)) * .34 * kx; sCol *= 1. - .30 * (1. - franja(q.y, .16, 1., w.y)) * ky;
        sCol *= 1. + (az2(floor(q)) - .5) * .50 * min(kx, ky);
        sCol = mix(sCol, vec3(.085, .072, .055), smoothstep(.48, .86, base) * .62 * viejo);
        sCol = mix(sCol, sCol * vec3(1.18, 1.02, .9), smoothstep(.6, .2, g1) * .5);
        sCol *= 1. - .18 * tramo(v, -1., .16, px.y) * medio;
      } else if (F < 12.5) { // fibrocemento o zinc: ondas y traslapos de lámina
        float zn = step(11.5, F), an = mix(.92, .80, zn), lg = mix(1.83, 3., zn), on = mix(.177, .076, zn);
        vec2 h = floor(vec2(u / an, v / lg)), w = px / vec2(an, lg); float k = 1. - smoothstep(.25, .8, px.x / on), kh = 1. - smoothstep(.3, .9, max(w.x, w.y));
        float o = u / on * 6.2832; sNor = normalize(sNor + e * cos(o) * .42 * k); sCol *= 1. - (.5 - .5 * sin(o)) * .20 * k;
        sCol *= 1. + (az3(vec3(h, S)) - .5) * mix(.30, .20, zn) * kh;
        sCol *= 1. - .38 * (1. - franja(v / lg, .03, 1., w.y)) * mix(.4, 1., kh) - .12 * (1. - franja(u / an, .04, 1., w.x));
        sCol = mix(sCol, vec3(.075, .073, .066), smoothstep(.45, .9, base) * mix(.60, .22, zn) * viejo);
        float oxido = viejo * zn * step(.45, az1(S + 2.)) * smoothstep(.50, .74, ruido(vec2(u * .7 + S, v * .22)) * .7 + g2 * .3);
        sCol = mix(sCol, vec3(.175, .080, .040), oxido * .75); sRug = mix(.88, mix(.48, .85, oxido), zn); sMet = zn * .35 * (1. - oxido);
      } else if (F < 13.5) { // placa de concreto: juntas, charcos secos, impermeabilizante
        vec2 w = px / 3.1; float k = 1. - smoothstep(.2, .7, max(w.x, w.y));
        sCol *= .82 + .32 * base; sCol = mix(sCol, sCol * .52, smoothstep(.60, .80, g1) * .55);
        sCol *= 1. - .30 * (1. - franja(u / 3.1, .012, 1., w.x) * franja(v / 3.1, .012, 1., w.y)) * k;
        if (az1(S + 13.) < .22 && vA.y < 200.) sCol = mix(sCol, vec3(.26, .075, .045), .62); else if (az1(S + 13.) < .40) sCol = mix(sCol, vec3(.50, .51, .50), .55);
      } else { // nave: bandeja metálica con franjas translúcidas
        float k = 1. - smoothstep(.2, .7, px.x / .5); sCol *= 1. - .30 * (1. - franja(u / .5, .10, 1., px.x / .5)) * mix(.5, 1., k);
        vec2 h = floor(vec2(u / 6., v / 9.)); sCol *= 1. + (az3(vec3(h, S)) - .5) * .12;
        sCol = mix(sCol, sCol * vec3(.58, .54, .48), smoothstep(.45, .95, ruido(vec2(u * 1.1 + S, v * .09)) * .75 + g1 * .25) * .75 * viejo);
        sRug = .5; sMet = .25;
        if (az1(S + 21.) < .62) {
          float t = franja(u / 6., .40, .57, px.x / 6.) * tramo(v, 1.6, vA.y - 1.4, px.y);
          sCol = mix(sCol, vec3(.47, .52, .51), t * .85); sRug = mix(sRug, .3, t); sEmi = vec3(.75, .88, 1.) * t * uNoche * .22 * step(.6, az1(S + 8.));
        }
      }
      sRug = mix(sRug, sRug * .45, uMojado); sCol *= 1. - .28 * uMojado;
    }

    void superficie(){
      float S = floor(vB.x + .5), F = floor(vB.y + .5), M = floor(vB.z + .5), N = floor(vB.w + .5);
      sCol = vC.rgb * vC.rgb; sNor = normalize(vNw); sEmi = vec3(0.); sRug = .9; sMet = 0.; sAlfa = 1.; sHueco = 0.; nuevo = uNuevo;
      #ifdef OBRA
        float acabado; if (porHacer(acabado)) discard;
        bool alza = vO.w > .5, gris = alza && vO.x > acabado && vO.y < .5;
        nuevo = step(vO.x, acabado); if (vO.y > .5) nuevo = 0.;
      #endif
      if (nuevo > .5 && F < 7.5 && !(F > 1.5 && F < 2.5)) { // pintura renovada: tonos claros y cálidos sobre el color de base
        float q = az1(S + 41.);
        vec3 tono = q < .30 ? vec3(1.08, 1.02, .90) : q < .48 ? vec3(1.14, .95, .76) : q < .64 ? vec3(.90, 1.03, .92) : q < .78 ? vec3(.88, .99, 1.10) : vec3(1.04);
        sCol = min(sCol * tono * 1.14, vec3(.74));
      }
      if (F < 7.5) muro(S, F, M, N);
      #ifdef OBRA
      else if (F > 15.5) sEmi = vec3(1., .72, .40) * (.15 + 5. * uNoche); // reflector de obra
      else if (F > 14.5) { // malla de obra: tejido abierto, con ondas y dobleces
        vec2 q = vA.xz / .11, w = fwidth(q); float hilo = max(1. - franja(q.x, .2, 1., w.x), 1. - franja(q.y, .2, 1., w.y));
        float onda = sin(vA.x * 2.1 + S + sin(vA.z * .8) * .9);
        sCol *= .82 + .22 * onda + .25 * (ruido(vA.xz * .7 + S) - .5); sNor = normalize(sNor + vec3(-sNor.z, 0., sNor.x) * onda * .22);
        sAlfa = mix(.50 + .5 * hilo, .66, smoothstep(.3, .9, max(w.x, w.y))); sEmi = sCol * vec3(1., .72, .42) * uNoche * .10; // claridad de los reflectores
        if (uTrama > .5 && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.) < .5) discard; // calidad baja: sin MSAA no hay transparencia
      }
      #endif
      else if (F < 8.5) { sRug = .45; }
      else if (F < 9.5) { sRug = .4;
        #ifdef DETALLE
          float w = fwidth(vA.x) / .13; sAlfa = max(1. - franja(vA.x / .13, .22, 1., w), tramo(vA.z, .94, 1.2, fwidth(vA.z) + 1e-4));
        #endif
      } else cubierta(S, F);
      #ifdef OBRA
        if (gris && F < 7.5) { // obra gris: bloque a la vista, estructura marcada, vanos abiertos y pañete fresco
          if (sHueco > .5) discard;
          vec2 pg = vec2(vA.x, vA.z), wg = fwidth(pg) + 1e-4;
          vec3 bloque = ladrillo(vec3(.40, .215, .13), pg, wg), concreto = vec3(.40, .39, .365) * (.9 + .2 * ruido(pg * 1.3 + S));
          float viga = max(franja(pg.y / ${PISO}, 0., .10, wg.y / ${PISO}), franja(pg.x / 3.4, 0., .085, wg.x / 3.4));
          sCol = mix(mix(bloque, concreto, viga), vec3(.46, .45, .425) * (.88 + .2 * ruido(pg * .8 + S)), step(vO.x, acabado + .12) * step(.001, acabado));
          sEmi = vec3(0.); sRug = .95; sMet = 0.;
        }
        if (!gl_FrontFacing) { sNor = -sNor; sEmi = vec3(0.); sMet = 0.; if (F < 7.5) { sCol = vec3(.33, .30, .265) * (.85 + .3 * ruido(vW.xz + vW.y)); sRug = .95; } }
      #endif
      #ifdef DANO
      #ifdef OBRA
      if (!alza && nuevo < .5 && vO.y < .5) {
      #else
      {
      #endif
        float grave = step(.5, vC.a); vec3 marca = mix(vec3(.93, .86, .16), vec3(.86, .33, .035), grave);
        if (F < 7.5) {
          vec2 p = vec2(vA.x + S, vA.z); vec2 px = fwidth(p) + 1e-4; float ver = 1. - smoothstep(180., 600., vD);
          float s1 = ruido(p * .42) + .42 * ruido(p * 1.7) + .16 * ruido(p * 6.), libre = 1. - sHueco;
          float falta = smoothstep(1.03, 1.06, s1 + .10 * grave) * libre, borde = smoothstep(.98, 1.03, s1 + .10 * grave) * libre - falta;
          falta *= 1. - .72 * uTinte; borde *= 1. - .6 * uTinte;
          sCol = mix(sCol, ladrillo(vec3(.30, .18, .115), p, px), falta); sCol *= 1. - .35 * borde;
          float g = grieta(p, S, px.x) * ver; sCol *= 1. - .80 * g * libre;
          sCol = mix(sCol, vec3(.38, .34, .28), (1. - smoothstep(.2, 3.4, vA.w + 1.4 * ruido(p * .8))) * .62);
          float lum = dot(sCol, vec3(.2126, .7152, .0722)); sCol = mix(sCol, marca * (.10 + 1.25 * lum), .46 * uTinte * (1. - .8 * sHueco)); sEmi *= .08;
        } else if (F > 9.5) {
          float lum = dot(sCol, vec3(.2126, .7152, .0722)), polvo = ruido(vW.xz * .4) * .5 + ruido(vW.xz * 1.6) * .5;
          sCol = mix(sCol, vec3(.31, .285, .245), smoothstep(.45, .85, polvo) * .32);
          // piezas corridas o faltantes: el borde sigue la retícula de la cubierta
          vec2 pz = F < 10.5 ? floor(vA.xz / vec2(.25, .38)) * vec2(.25, .38) : F < 12.5 ? floor(vA.xz / vec2(.92, 1.83)) * vec2(.92, 1.83) : vA.xz;
          float hoyo = step(.785, ruido(pz * .42 + S) * .72 + ruido(pz * 1.9 + S) * .28) * grave * (1. - .75 * uTinte) * step(F, 12.5) * (1. - smoothstep(350., 900., vD));
          sCol = mix(sCol, mix(vec3(.045, .036, .028), vec3(.17, .105, .06), franja(vA.z / .38, 0., .16, fwidth(vA.z) / .38)), hoyo * .92); sMet *= 1. - hoyo;
          sCol = mix(sCol, marca * (.30 + 1.7 * lum), .86 * uTinte); sMet *= 1. - uTinte; sRug = mix(sRug, .85, uTinte); sEmi = marca * .045 * uNoche * uTinte;
        }
      }
      #endif
    }`;

  const intercala = (s, extra) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', VERT_DECL).replace('#include <project_vertex>', VERT_CUERPO);
    let f = s.fragmentShader.replace('#include <common>', FRAG_DECL)
      .replace('#include <color_fragment>', 'superficie(); diffuseColor = vec4(sCol, sAlfa);' + (extra ? ' if (sAlfa < .06) discard;' : ''))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = sRug;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = sMet;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(mat3(viewMatrix) * sNor);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += sEmi;');
    if (extra) f = f.replace('#include <output_fragment>', '#include <output_fragment>\n gl_FragColor.a = sAlfa;');
    s.fragmentShader = f;
  };

  // ---------------------------------------------------------------- constructor de mallas con arreglos tipados
  class Malla {
    constructor(cap = 1 << 16) { this.reserva(cap); this.reservaCaras(cap * 2); this.vacia(); }
    vacia() { this.n = 0; this.ni = 0; this.b = 0; this.c = 0; return this; }
    reserva(cap) {
      const crece = (viejo, T, k) => { const a = new T(cap * k); if (viejo) a.set(viejo); return a; };
      this.P = crece(this.P, Float32Array, 3); this.N = crece(this.N, Int8Array, 4); this.A = crece(this.A, Int16Array, 4);
      this.B = crece(this.B, Uint32Array, 1); this.C = crece(this.C, Uint32Array, 1); this.cap = cap;
    }
    reservaCaras(cap) { const a = new Uint32Array(cap); if (this.I) a.set(this.I); this.I = a; this.capI = cap; }
    // superficie de los vértices que siguen
    sup(semilla, familia, marcas, pisos) { this.b = (semilla | familia << 8 | marcas << 16 | pisos << 24) >>> 0; }
    color(r, g, b, dano = 0) { const q = v => clamp(Math.sqrt(Math.max(v, 0)) * 255 + .5, 0, 255) | 0; this.c = (q(r) | q(g) << 8 | q(b) << 16 | dano * 100 << 24) >>> 0; }
    v(x, y, z, nx, ny, nz, a, b, c, d) {
      if (this.n >= this.cap) this.reserva(this.cap * 2);
      const n = this.n++, i = n * 3, j = n * 4, P = this.P, N = this.N, A = this.A;
      P[i] = x; P[i + 1] = y; P[i + 2] = z;
      N[j] = nx * 127; N[j + 1] = ny * 127; N[j + 2] = nz * 127;
      A[j] = clamp(a * ESCALA, -32000, 32000); A[j + 1] = clamp(b * ESCALA, -32000, 32000); A[j + 2] = clamp(c * ESCALA, -32000, 32000); A[j + 3] = clamp(d * ESCALA, -32000, 32000);
      this.B[n] = this.b; this.C[n] = this.c; return n;
    }
    // triángulo orientado hacia la normal de su primer vértice
    t(a, b, c) {
      if (this.ni + 3 > this.capI) this.reservaCaras(this.capI * 2);
      const P = this.P, N = this.N, i = a * 3, j = b * 3, k = c * 3;
      const ux = P[j] - P[i], uy = P[j + 1] - P[i + 1], uz = P[j + 2] - P[i + 2], vx = P[k] - P[i], vy = P[k + 1] - P[i + 1], vz = P[k + 2] - P[i + 2];
      const s = (uy * vz - uz * vy) * N[a * 4] + (uz * vx - ux * vz) * N[a * 4 + 1] + (ux * vy - uy * vx) * N[a * 4 + 2];
      const I = this.I, q = this.ni; I[q] = a; I[q + 1] = s >= 0 ? b : c; I[q + 2] = s >= 0 ? c : b; this.ni += 3;
    }
    cuad(o) { this.t(o, o + 1, o + 2); this.t(o, o + 2, o + 3); }
    // cuadrilátero simple con una sola normal; u y v en metros
    plano(p, nx, ny, nz, lu = 1, lv = 1) {
      const o = this.v(p[0], p[1], p[2], nx, ny, nz, 0, lu, 0, 1); this.v(p[3], p[4], p[5], nx, ny, nz, lu, lu, 0, 1);
      this.v(p[6], p[7], p[8], nx, ny, nz, lu, lu, lv, 1); this.v(p[9], p[10], p[11], nx, ny, nz, 0, lu, lv, 1); this.cuad(o);
    }
    // caja orientada: centro en planta, medio ancho sobre (dx,dz), medio fondo perpendicular
    caja(x, z, dx, dz, a, f, y0, y1, fondo) {
      const ex = dx * a, ez = dz * a, fx = -dz * f, fz = dx * f;
      const X = [x - ex - fx, x + ex - fx, x + ex + fx, x - ex + fx], Z = [z - ez - fz, z + ez - fz, z + ez + fz, z - ez + fz];
      const nx = [dz, dx, -dz, -dx], nz = [-dx, dz, dx, -dz];
      for (let i = 0; i < 4; i++) { const j = (i + 1) & 3, L = i & 1 ? f * 2 : a * 2; this.plano([X[i], y0, Z[i], X[j], y0, Z[j], X[j], y1, Z[j], X[i], y1, Z[i]], nx[i], 0, nz[i], L, y1 - y0); }
      this.plano([X[0], y1, Z[0], X[1], y1, Z[1], X[2], y1, Z[2], X[3], y1, Z[3]], 0, 1, 0, a * 2, f * 2);
      if (fondo) this.plano([X[0], y0, Z[0], X[1], y0, Z[1], X[2], y0, Z[2], X[3], y0, Z[3]], 0, -1, 0, a * 2, f * 2);
    }
    geometria() {
      const n = this.n, g = new THREE.BufferGeometry(), at = (nom, T, arr, k, norm) => {
        const a = new THREE.BufferAttribute(new T(arr.buffer.slice(0, n * k * T.BYTES_PER_ELEMENT)), k, norm); a.onUpload(suelta); g.setAttribute(nom, a);
      };
      at('position', Float32Array, this.P, 3, false); at('normal', Int8Array, this.N, 4, true); at('fa', Int16Array, this.A, 4, false); at('fb', Uint8Array, this.B, 4, false); at('fc', Uint8Array, this.C, 4, true);
      const I = new THREE.BufferAttribute(n > 65535 ? this.I.slice(0, this.ni) : Uint16Array.from(this.I.subarray(0, this.ni)), 1); I.onUpload(suelta); g.setIndex(I);
      // la esfera se calcula aquí porque los arreglos se liberan al subirlos a la tarjeta
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; const P = this.P;
      for (let i = 0; i < n * 3; i += 3) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); y0 = Math.min(y0, P[i + 1]); y1 = Math.max(y1, P[i + 1]); z0 = Math.min(z0, P[i + 2]); z1 = Math.max(z1, P[i + 2]); }
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), n ? Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 : 0);
      return g;
    }
  }
  const suelta = function () { this.array = null; };

  // ---------------------------------------------------------------- objetos que solo existen cerca de la cámara
  // three.js llama a update(camara) en los objetos isLOD antes de dibujarlos: ahí se crean o se liberan.
  let ultimaCreacion = 0;
  class Cercano extends THREE.Object3D {
    constructor(caja, radio, crear) { super(); this.isLOD = true; this.autoUpdate = true; this.caja = caja; this.radio = radio; this.crear = crear; this.geometry = {}; this.partes = null; this.viejo = false; }
    renueva() { this.viejo = !!this.partes; } // vuelve a crear las partes en un cuadro próximo
    update(camara) {
      const p = camara.matrixWorld.elements, [x0, x1, z0, z1, y] = this.caja;
      const d = Math.hypot(Math.max(x0 - p[12], 0, p[12] - x1), Math.max(z0 - p[14], 0, p[14] - z1), Math.max(0, p[13] - y - 20));
      const k = typeof est !== 'undefined' ? { alta: 1.35, media: 1, baja: .45 }[est.cal] || 1 : 1;
      if ((!this.partes || this.viejo) && d < this.radio * k) {
        const t = performance.now(); if (t - ultimaCreacion < 24) return;
        if (this.viejo) Ciudad.renovado = true; // obra.js rehace las sombras
        this.suelta(); this.viejo = false; this.partes = this.crear(); for (const o of this.partes) this.add(o); this.updateMatrixWorld(true); ultimaCreacion = performance.now();
      } else if (this.partes && d > this.radio * k * 1.5) {
        this.suelta();
      }
    }
    suelta() { for (const o of this.partes || []) { this.remove(o); o.geometry.dispose(); if (o.dispose) o.dispose(); } this.partes = null; }
  }
  Ciudad.Cercano = Cercano;
  Ciudad.Malla = Malla;
  Ciudad.ACABADO = { LISO, OBJETO, MALLA: 15, REFLECTOR: 16, PISO };

  // ---------------------------------------------------------------- paletas (albedo lineal)
  const FACHADAS = [
    [.66, .64, .59], [.66, .64, .59], [.60, .55, .46], [.60, .55, .46], [.58, .50, .36], [.55, .43, .24], [.52, .37, .27], [.43, .47, .38],
    [.40, .48, .50], [.45, .44, .42], [.50, .45, .38], [.38, .20, .13], [.60, .58, .54], [.54, .49, .42], [.24, .32, .38], [.58, .47, .22]];
  const LADRILLOS = [[.43, .235, .145], [.39, .20, .12], [.46, .285, .185], [.41, .25, .165]];
  const TORRES = [[.62, .61, .58], [.56, .53, .47], [.50, .50, .49], [.60, .56, .48]];
  const lineal = Float32Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 2.2));
  const E = { q: [], g: [], toca: [] }; // edificio en curso, se reutiliza

  mezcla(class {
    // opciones: nuevo = recién reconstruido; obra = textura con el avance por edificio
    matEdificio(dano, detalle, opciones = {}) {
      const obra = opciones.obra, mat = new THREE.MeshStandardMaterial({ side: obra ? THREE.DoubleSide : THREE.FrontSide, alphaToCoverage: !!detalle });
      mat.defines = { ...mat.defines, ...(dano ? { DANO: '' } : {}), ...(detalle ? { DETALLE: '' } : {}), ...(obra ? { OBRA: '' } : {}) };
      mat.onBeforeCompile = s => { Object.assign(s.uniforms, { uNoche: this.U.uNoche, uMojado: this.U.uMojado, uSol: this.U.uSol, uTinte: this.U.uTinte, uNuevo: { value: opciones.nuevo ? 1 : 0 } }); if (obra) Object.assign(s.uniforms, { uObra: obra, uTrama: opciones.trama }); intercala(s, detalle); };
      mat.customProgramCacheKey = () => 'edificio' + !!dano + !!detalle + !!obra;
      return mat;
    }
    // Sombra del edificio en obra: solo proyecta lo que ya existe
    profundidadObra(obra) {
      const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
      m.onBeforeCompile = s => {
        s.uniforms.uObra = obra;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 fo; uniform sampler2D uObra; varying vec4 vO;').replace('#include <project_vertex>', '#include <project_vertex>\n' + VERT_OBRA);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vO;\n' + NIVELES_OBRA).replace('#include <map_fragment>', 'float acabado; if (porHacer(acabado)) discard;');
      };
      m.customProgramCacheKey = () => 'profundidadObra';
      return m;
    }

    // Vecinos, frente a la calle, familia y cubierta. El color de cubierta es medido (Sentinel-2, 10 m); la familia,
    // el material y los vanos se infieren de pisos, área, color, vía cercana y una semilla: son verosímiles, no registros.
    clasifica() {
      const nb = this.m.nb, { nv, ini, co } = this, tc = this.tc, tot = co.length / 2;
      this.contacto = new Uint8Array(tot); this.frente = new Uint8Array(nb); this.familia = new Uint8Array(nb); this.tipoTecho = new Uint8Array(nb); this.areaEd = new Float32Array(nb);
      // calles en una rejilla de listas enlazadas
      const G = 30, { hx, hz } = this.m, nx = Math.ceil(2 * hx / G) + 1, nz = Math.ceil(2 * hz / G) + 1, cab = new Int32Array(nx * nz).fill(-1), sig = [], RX = [], RZ = [], RC = [];
      const vc = dec(this.d.vias.co, Int16Array); let k = 0;
      for (const [cl, , , , , n] of this.m.roads) {
        for (let i = 1; i < n; i++) {
          const ax = vc[(k + i - 1) * 2] / 5, az = vc[(k + i - 1) * 2 + 1] / 5, bx = vc[(k + i) * 2] / 5, bz = vc[(k + i) * 2 + 1] / 5, m = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 6));
          for (let j = 0; j < m; j++) { const x = ax + (bx - ax) * j / m, z = az + (bz - az) * j / m, a = (x + hx) / G | 0, b = (z + hz) / G | 0; if (a < 0 || b < 0 || a >= nx || b >= nz) continue; const c = b * nx + a; sig.push(cab[c]); cab[c] = RX.length; RX.push(x); RZ.push(z); RC.push(cl); }
        }
        k += n;
      }
      for (let b = 0; b < nb; b++) {
        const m = nv[b], k0 = ini[b]; let cx = 0, cz = 0, area = 0;
        for (let i = 0; i < m; i++) { const j = (i + 1) % m, ax = co[(k0 + i) * 2] / 5, az = co[(k0 + i) * 2 + 1] / 5, bx = co[(k0 + j) * 2] / 5, bz = co[(k0 + j) * 2 + 1] / 5; cx += ax / m; cz += az / m; area += (ax * bz - bx * az) / 2; }
        area = Math.abs(area); this.areaEd[b] = area;
        let rx = 0, rz = 0, rc = 5, mejor = 70 * 70; const ga = (cx + hx) / G | 0, gb = (cz + hz) / G | 0;
        for (let a = Math.max(0, ga - 2); a <= Math.min(nx - 1, ga + 2); a++) for (let c = Math.max(0, gb - 2); c <= Math.min(nz - 1, gb + 2); c++) for (let r = cab[c * nx + a]; r >= 0; r = sig[r]) { const d = (RX[r] - cx) ** 2 + (RZ[r] - cz) ** 2; if (d < mejor) { mejor = d; rx = RX[r]; rz = RZ[r]; rc = RC[r]; } }
        let fr = 0, pf = -1e9;
        for (let i = 0; i < m; i++) {
          const j = (i + 1) % m, ax = co[(k0 + i) * 2] / 5, az = co[(k0 + i) * 2 + 1] / 5, bx = co[(k0 + j) * 2] / 5, bz = co[(k0 + j) * 2 + 1] / 5, l = Math.hypot(bx - ax, bz - az) || 1, ox = (bz - az) / l, oz = -(bx - ax) / l, mx = (ax + bx) / 2, mz = (az + bz) / 2;
          const px = mx + ox * .5, pz = mz + oz * .5; let t = 0;
          for (const o of this.cel.get(Math.floor(px / 40) * 1000 + Math.floor(pz / 40)) || []) if (o !== b && this.enPoli(px, pz, o)) { t = 1; break; }
          this.contacto[k0 + i] = t;
          const dx = rx - mx, dz = rz - mz, d = Math.hypot(dx, dz) || 1, p = (mejor < 4900 ? (dx * ox + dz * oz) / d : 0) - t * 1.2 + Math.min(l, 12) * .03; if (p > pf) { pf = p; fr = i; }
        }
        this.frente[b] = fr;
        const L = this.lv[b] & 127, a1 = rnd(b + .13), a2 = rnd(b + .37), a3 = rnd(b + .71), barrio = rnd(Math.floor(cx / 70) * 53 + Math.floor(cz / 70) * 917), centro = Math.hypot(cx - 1700, cz - 100) < 850;
        let f = CASA;
        if (area > 450 && L <= 3) f = centro ? COMERCIO : a1 < .72 ? BODEGA : INSTITUCION;
        else if (L >= 5) f = a1 < .36 ? LADRILLO : a1 < (centro ? .62 : .42) ? OFICINA : TORRE;
        else if (L >= 3) f = a1 < .36 ? LADRILLO : a1 < (rc <= 2 || centro ? .78 : .46) ? COMERCIO : CASA;
        else f = a1 < (centro ? .55 : rc <= 1 ? .48 : rc <= 2 ? .22 : .05) ? COMERCIO : CASA;
        this.familia[b] = f;
        const calor = tc[b * 3] - tc[b * 3 + 2], brillo = (tc[b * 3] + tc[b * 3 + 1] + tc[b * 3 + 2]) / 3;
        let t;
        if (L >= 5 || (L >= 4 && a2 < .7)) t = TERRAZA;
        else if (area > 420) t = calor > 26 && a2 < .6 ? TEJA : f === COMERCIO && a2 < .3 ? TERRAZA : NAVE;
        else if (a2 < (L === 1 ? .06 : .15) + (f === COMERCIO ? .14 : 0) + (L === 3 ? .14 : 0)) t = TERRAZA;
        else if (a3 * .45 + barrio * .55 < clamp(.30 + (calor - 12) / 34, .10, .86)) t = TEJA;
        else t = a1 * .5 + a2 * .5 < .38 + (brillo > 185 ? .25 : 0) ? ZINC : FIBROCEMENTO;
        this.tipoTecho[b] = t;
      }
    }

    // Deja en E la huella, las cotas y la forma de cubierta del edificio b
    leeEdificio(b) {
      const { ini, nv, co, contacto } = this, m = nv[b], k = ini[b], e = E; e.b = b; e.m = m; e.q.length = e.g.length = e.toca.length = m;
      let cx = 0, cz = 0, mx = -1e9;
      for (let i = 0; i < m; i++) { const x = co[(k + i) * 2] / 5, z = co[(k + i) * 2 + 1] / 5; e.q[i] = [x, z]; cx += x / m; cz += z / m; const g = this.suelo(x, z); e.g[i] = g; mx = Math.max(mx, g); e.toca[i] = contacto[k + i]; }
      const L = this.lv[b] & 127, f = this.frente[b], g = (e.g[f] + e.g[(f + 1) % m]) / 2, area = this.areaEd[b];
      e.cx = cx; e.cz = cz; e.L = L; e.fr = f; e.area = area; e.fam = this.familia[b]; e.techo = this.tipoTecho[b]; e.semilla = rnd(b) * 256 | 0; e.s1 = rnd(b + .5); e.s2 = rnd(b + .25);
      e.g0 = Math.max(g, mx - Math.min(2.2, L * 1.1)); // nunca se entierra más de una parte del primer piso
      const plano = e.techo === TERRAZA; e.antepecho = plano ? (L > 4 ? 1.1 : .55 + e.s1 * .5) : 0;
      e.y1 = e.g0 + L * PISO + (plano ? e.antepecho : .12) + e.s2 * .35; if (e.fam === BODEGA) e.y1 += 1.6;
      e.forma = 'plana'; e.quad = null; e.quad2 = null; e.idx = null;
      if (!plano) this.formaTecho(e);
      e.dano = this.dm[b] & 15;
      return e;
    }

    formaTecho(e) {
      const { m, q, toca, fr } = e, giro = i => { const n = [], x = []; for (let j = 0; j < 4; j++) { n.push(q[(i + j) % 4]); x.push((i + j) % 4); } e.quad = n; e.idx = x; };
      const lado = i => Math.hypot(q[(i + 1) % m][0] - q[i][0], q[(i + 1) % m][1] - q[i][1]);
      if (m === 4) {
        const largo = lado(0) + lado(2) >= lado(1) + lado(3) ? 0 : 1, adosada = toca[(fr + 1) % 4] + toca[(fr + 3) % 4] > 0;
        // casas adosadas: caballete paralelo a la calle, para que la hilera comparta un mismo faldón
        giro(adosada && e.area < 420 ? fr % 2 : largo); e.forma = !adosada && e.area < 420 && e.s1 < .38 && toca.every(t => !t) ? 'cuatro' : 'dos'; return;
      }
      if (m === 6 && e.area < 420) { // planta en L: dos cuerpos
        let r = -1, n = 0; for (let i = 0; i < 6; i++) { const a = q[(i + 5) % 6], c = q[i], d = q[(i + 1) % 6]; if ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0]) < 0) { r = i; n++; } }
        if (n === 1) {
          const p = j => q[(r + j) % 6], a = p(5), c = p(0), s = p(2), t = p(3), dx = c[0] - a[0], dz = c[1] - a[1], ex = t[0] - s[0], ez = t[1] - s[1], D = dx * ez - dz * ex, k = ((s[0] - c[0]) * dz - (s[1] - c[1]) * dx) / D;
          if (Math.abs(D) > 1e-3 && k > .02 && k < .98) { const X = [s[0] + ex * k, s[1] + ez * k]; e.quad = [c, p(1), s, X]; e.quad2 = [X, t, p(4), a]; e.forma = 'ele'; return; }
        }
      }
      // casi rectangular: se cubre con el rectángulo orientado al lado más largo
      let im = 0; for (let i = 1; i < m; i++) if (lado(i) > lado(im)) im = i;
      const l = lado(im) || 1, ux = (q[(im + 1) % m][0] - q[im][0]) / l, uz = (q[(im + 1) % m][1] - q[im][1]) / l; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
      for (const [x, z] of q) { const a = x * ux + z * uz, c = -x * uz + z * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, c); b1 = Math.max(b1, c); }
      if (e.area / ((a1 - a0) * (b1 - b0)) > .84) {
        const P = (a, c) => [a * ux - c * uz, a * uz + c * ux]; e.quad = [P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b1)]; if (b1 - b0 > a1 - a0) e.quad.push(e.quad.shift()); e.forma = 'dos';
      }
    }

    colorTecho(M, e) {
      const k = e.b * 3, tc = this.tc, r = lineal[tc[k]], g = lineal[tc[k + 1]], b = lineal[tc[k + 2]], v = .82 + e.s1 * .36, gris = (r + g + b) / 3, t = e.techo; let c;
      if (t === TEJA) { const w = e.s2; c = [r * (.46 + .12 * w), g * (.27 + .06 * w), b * (.195 + .05 * w)]; }
      else if (t === FIBROCEMENTO) c = [(r + gris * 2) * .158, (g + gris * 2) * .155, (b + gris * 2) * .149];
      else if (t === ZINC) c = e.s2 < .10 ? [.10, .20, .15] : e.s2 < .18 ? [.30, .09, .06] : [gris * .66, gris * .68, gris * .70];
      else if (t === TERRAZA) c = [r * .55, g * .54, b * .53];
      else c = e.s2 < .10 ? [.13, .22, .29] : [gris * .78 + r * .05, gris * .80 + g * .03, gris * .83];
      const tope = Math.min(1, .46 / (Math.max(...c) * v)); // las cubiertas viejas nunca llegan a blanco puro
      M.color(c[0] * v * tope, c[1] * v * tope, c[2] * v * tope, e.dano);
    }
    colorMuro(M, e) {
      const v = .88 + e.s1 * .2, l = e.fam === LADRILLO ? LADRILLOS : e.fam === TORRE || e.fam === OFICINA || e.fam === BODEGA || e.fam === INSTITUCION ? TORRES : FACHADAS, c = l[rnd(e.b + .91) * l.length | 0];
      M.color(c[0] * v, c[1] * v, c[2] * v, e.dano);
    }

    // Faldones de una planta de cuatro lados con alero. detalle = canto y cara inferior.
    faldones(M, e, r, idx, cuatro, detalle) {
      const y1 = e.y1, nave = e.techo === NAVE, dx = r[1][0] - r[0][0] + r[2][0] - r[3][0], dz = r[1][1] - r[0][1] + r[2][1] - r[3][1], ld = Math.hypot(dx, dz) || 1, ux = dx / ld, uz = dz / ld, ox = uz, oz = -ux;
      const largo = ld / 2, luz = Math.abs((r[3][0] - r[0][0] + r[2][0] - r[1][0]) * ox + (r[3][1] - r[0][1] + r[2][1] - r[1][1]) * oz) / 2, medio = luz / 2;
      const libre = i => !idx || !e.toca[idx[i]], al = nave ? .25 : e.techo === TEJA ? .55 : .42, v0 = libre(0) ? al : 0, v2 = libre(2) ? al : 0, h1 = libre(1) ? al * .6 : 0, h3 = libre(3) ? al * .6 : 0;
      const pend = nave ? .13 : e.techo === TEJA ? .34 : .22, alto = Math.min(pend * medio, nave ? 3.2 : 2.6), pd = alto / (medio || 1), yr = y1 + alto + .05, ya = y1 - pd * v0 + .05, yb = y1 - pd * v2 + .05;
      const P0 = [r[0][0] + ox * v0 - ux * h3, r[0][1] + oz * v0 - uz * h3], P1 = [r[1][0] + ox * v0 + ux * h1, r[1][1] + oz * v0 + uz * h1], P2 = [r[2][0] - ox * v2 + ux * h1, r[2][1] - oz * v2 + uz * h1], P3 = [r[3][0] - ox * v2 - ux * h3, r[3][1] - oz * v2 - uz * h3];
      const ins = cuatro ? Math.min(medio * .95, largo * .42) : 0, A = [(r[3][0] + r[0][0]) / 2 + ux * (ins - (cuatro ? 0 : h3)), (r[3][1] + r[0][1]) / 2 + uz * (ins - (cuatro ? 0 : h3))], B = [(r[1][0] + r[2][0]) / 2 - ux * (ins - (cuatro ? 0 : h1)), (r[1][1] + r[2][1]) / 2 - uz * (ins - (cuatro ? 0 : h1))];
      const ny = 1 / Math.hypot(1, pd), nh = pd * ny, S = e.semilla, lp = Math.hypot(medio + al, alto), U = p => (p[0] - r[0][0]) * ux + (p[1] - r[0][1]) * uz;
      const pano = (a, b, c, d, ye, nx, nz) => { const o = M.v(a[0], ye, a[1], nx * nh, ny, nz * nh, U(a), lp, lp, 0); M.v(b[0], ye, b[1], nx * nh, ny, nz * nh, U(b), lp, lp, 0); M.v(c[0], yr, c[1], nx * nh, ny, nz * nh, U(c), lp, 0, 0); M.v(d[0], yr, d[1], nx * nh, ny, nz * nh, U(d), lp, 0, 0); M.cuad(o); };
      this.colorTecho(M, e); M.sup(S, e.techo, 0, 0);
      const pk = alto / (ins || 1), my = 1 / Math.hypot(1, pk), mh = pk * my;
      if (!detalle) {
        pano(P0, P1, B, A, ya, ox, oz); pano(P2, P3, A, B, yb, -ox, -oz);
        if (cuatro) for (const [a, b, c, s] of [[P1, P2, B, 1], [P3, P0, A, -1]]) { const o = M.v(a[0], ya, a[1], ux * s * mh, my, uz * s * mh, 0, lp, lp, 0); M.v(b[0], yb, b[1], ux * s * mh, my, uz * s * mh, luz, lp, lp, 0); M.v(c[0], yr, c[1], ux * s * mh, my, uz * s * mh, luz / 2, lp, 0, 0); M.t(o, o + 1, o + 2); }
        else { // hastiales
          this.colorMuro(M, e);
          for (const [i, a, b, s] of [[1, r[1], r[2], 1], [3, r[3], r[0], -1]]) {
            const l = Math.hypot(b[0] - a[0], b[1] - a[1]), ciego = !libre(i); M.sup(S, e.fam, ciego ? CIEGO : 0, e.L); const g = e.g0;
            const o = M.v(a[0], y1 - .1, a[1], ux * s, 0, uz * s, 0, l, y1 - g - .1, 9); M.v(b[0], y1 - .1, b[1], ux * s, 0, uz * s, l, l, y1 - g - .1, 9); M.v((a[0] + b[0]) / 2, yr - .04, (a[1] + b[1]) / 2, ux * s, 0, uz * s, l / 2, l, yr - g, 9); M.t(o, o + 1, o + 2);
          }
        }
        return;
      }
      const gr = nave ? .10 : .14, borde = (a, ay, b, by, nx, nz) => { const o = M.v(a[0], ay, a[1], nx, 0, nz, 0, 1, 1, 1); M.v(b[0], by, b[1], nx, 0, nz, 1, 1, 1, 1); M.v(b[0], by - gr, b[1], nx, 0, nz, 1, 1, 0, 1); M.v(a[0], ay - gr, a[1], nx, 0, nz, 0, 1, 0, 1); M.cuad(o); };
      // canto y cielo del alero en madera o lámina pintada
      if (e.techo === TEJA) M.color(.13, .075, .045, e.dano); else M.color(.36, .35, .33, e.dano); M.sup(S, OBJETO, 0, 0);
      if (v0) borde(P0, ya, P1, ya, ox, oz); if (v2) borde(P2, yb, P3, yb, -ox, -oz);
      if (cuatro) { borde(P1, ya, P2, yb, ux, uz); borde(P3, yb, P0, ya, -ux, -uz); }
      else { if (h1) { borde(P1, ya, B, yr, ux, uz); borde(B, yr, P2, yb, ux, uz); } if (h3) { borde(P3, yb, A, yr, -ux, -uz); borde(A, yr, P0, ya, -ux, -uz); } }
      const bajo = (a, b, c, d, y) => { const o = M.v(a[0], y - gr, a[1], 0, -1, 0, 0, 1, 0, 0); M.v(b[0], y - gr, b[1], 0, -1, 0, 1, 1, 0, 0); M.v(c[0], yr - gr, c[1], 0, -1, 0, 1, 1, 0, 0); M.v(d[0], yr - gr, d[1], 0, -1, 0, 0, 1, 0, 0); M.cuad(o); };
      bajo(P0, P1, B, A, ya); bajo(P2, P3, A, B, yb);
      if (e.techo === TEJA && !cuatro) { this.colorTecho(M, e); M.sup(S, OBJETO, 0, 0); M.caja((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, ux, uz, Math.hypot(B[0] - A[0], B[1] - A[1]) / 2, .13, yr - .08, yr + .09); }
    }

    // varias naves paralelas cuando la luz es grande
    naves(M, e, detalle) {
      const [a, b, c, d] = e.quad, w = (Math.hypot(d[0] - a[0], d[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1])) / 2, n = clamp(Math.round(w / 24), 1, 6);
      if (n === 1) return this.faldones(M, e, e.quad, e.idx, false, detalle);
      const p = (u, v, t) => [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t];
      for (let i = 0; i < n; i++) this.faldones(M, e, [p(a, d, i / n), p(b, c, i / n), p(b, c, (i + 1) / n), p(a, d, (i + 1) / n)], null, false, detalle);
    }

    tapa(M, e, y) { // cubierta horizontal; coordenadas alineadas con el frente
      const { q, m, fr } = e, a = q[fr], b = q[(fr + 1) % m], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, o = M.n;
      for (const [x, z] of q) { const dx = x - a[0], dz = z - a[1]; M.v(x, y, z, 0, 1, 0, dx * ux + dz * uz, e.area < 260 ? 100 : 400, -dx * uz + dz * ux, 0); }
      if (m === 4) { M.t(o, o + 1, o + 2); M.t(o, o + 2, o + 3); } else for (const t of THREE.ShapeUtils.triangulateShape(q.map(p => new THREE.Vector2(p[0], p[1])), [])) M.t(o + t[0], o + t[1], o + t[2]);
    }

    // Cuánto sube la cubierta inclinada del edificio b sobre sus muros en (x,z); la cámara lo usa para no quedar detrás de un techo
    cumbre(b, x, z) {
      const guarda = this.cumbres || (this.cumbres = new Map());
      let l = guarda.get(b);
      if (!l) {
        guarda.set(b, l = []);
        const e = this.propios.has(b) ? null : this.leeEdificio(b), nave = e?.techo === NAVE;
        if (e && e.forma !== 'plana') for (const r of [e.quad, e.quad2]) if (r) {
          const dx = r[1][0] - r[0][0] + r[2][0] - r[3][0], dz = r[1][1] - r[0][1] + r[2][1] - r[3][1], ld = Math.hypot(dx, dz) || 1, ox = dz / ld, oz = -dx / ld;
          const medio = Math.abs((r[3][0] - r[0][0] + r[2][0] - r[1][0]) * ox + (r[3][1] - r[0][1] + r[2][1] - r[1][1]) * oz) / 4, alto = Math.min((nave ? .13 : e.techo === TEJA ? .34 : .22) * medio, nave ? 3.2 : 2.6);
          l.push([(r[0][0] + r[1][0] + r[2][0] + r[3][0]) / 4, (r[0][1] + r[1][1] + r[2][1] + r[3][1]) / 4, ox, oz, medio || 1, alto]);
        }
      }
      let h = 0;
      for (const [cx, cz, ox, oz, medio, alto] of l) h = Math.max(h, alto * (1 - Math.abs((x - cx) * ox + (z - cz) * oz) / medio));
      return h;
    }

    // Volumen visible a cualquier distancia
    volumen(M, b) {
      const e = this.leeEdificio(b), { m, q, g, g0, y1, semilla: S, L } = e; this.alt[b] = y1;
      const ladosFrente = i => i === e.fr || (e.fam !== CASA && !e.toca[i] && L > 2);
      this.colorMuro(M, e);
      for (let i = 0; i < m; i++) {
        const j = (i + 1) % m, a = q[i], c = q[j], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = dz / l, nz = -dx / l, ga = g[i], gc = g[j];
        M.sup(S, e.fam, (e.toca[i] && L < 7 ? CIEGO : 0) | (ladosFrente(i) ? FRENTE : 0), L);
        const o = M.v(a[0], ga - 1.4, a[1], nx, 0, nz, 0, l, ga - 1.4 - g0, -1.4); M.v(c[0], gc - 1.4, c[1], nx, 0, nz, l, l, gc - 1.4 - g0, -1.4);
        M.v(c[0], y1, c[1], nx, 0, nz, l, l, y1 - g0, y1 - gc); M.v(a[0], y1, a[1], nx, 0, nz, 0, l, y1 - g0, y1 - ga); M.cuad(o);
      }
      if (e.forma === 'plana') {
        const y = y1 - e.antepecho;
        if (e.antepecho) { // cara interior del antepecho
          M.sup(S, LISO, 0, 0);
          for (let i = 0; i < m; i++) { const a = q[i], c = q[(i + 1) % m], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1; M.plano([a[0], y, a[1], c[0], y, c[1], c[0], y1, c[1], a[0], y1, a[1]], -dz / l, 0, dx / l, l, e.antepecho); }
        }
        this.colorTecho(M, e); M.sup(S, e.techo, 0, 0); this.tapa(M, e, y);
        if (L > 4) this.remateAlto(M, e, y);
      } else if (e.forma === 'ele') { this.faldones(M, e, e.quad, null, false, false); this.faldones(M, e, e.quad2, null, false, false); }
      else if (e.techo === NAVE) this.naves(M, e, false);
      else this.faldones(M, e, e.quad, e.idx, e.forma === 'cuatro', false);
      if (L > 4) this.losas(M, e);
    }

    remateAlto(M, e, y) { // punto fijo, cuarto de máquinas y tanque
      if (e.area < 70 || !this.enPoli(e.cx, e.cz, e.b)) return;
      const { q, m, fr } = e, a = q[fr], b = q[(fr + 1) % m], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, r = clamp(Math.sqrt(e.area) * .17, 1.7, 5);
      const v = .40 + e.s1 * .16; M.color(v, v * .97, v * .92, e.dano); M.sup(e.semilla, LISO, 0, 0); M.caja(e.cx, e.cz, ux, uz, r * 1.35, r, y, y + 3.1);
      M.caja(e.cx + ux * r * .35, e.cz + uz * r * .35, ux, uz, r * .7, r * .72, y + 3.1, y + 4.9);
      // equipos y casetas sobre cubiertas extensas
      const n = Math.min(14, Math.floor(e.area / 420) - 1), R = Math.sqrt(e.area) * .62;
      for (let i = 0; i < n; i++) {
        const s = e.b * 1.7 + i * 9.1, u = (rnd(s) - .5) * 2 * R, w = (rnd(s + 1) - .5) * 2 * R, x = e.cx + ux * u - uz * w, z = e.cz + uz * u + ux * w; if (Math.abs(u) < r * 2 && Math.abs(w) < r * 1.6 || !this.enPoli(x + 3, z + 3, e.b) || !this.enPoli(x - 3, z - 3, e.b)) continue;
        const g = .22 + rnd(s + 2) * .22; M.color(g, g, g * .98, e.dano); M.caja(x, z, ux, uz, .8 + rnd(s + 3) * 2, .7 + rnd(s + 4) * 1.2, y, y + .9 + rnd(s + 5) * 1.3);
      }
    }

    losas(M, e) { // vuelos de placa en torres y balcones en edificios de apartamentos
      const { q, m, L, g0, semilla: S } = e; if (e.fam !== TORRE && e.fam !== LADRILLO) return;
      for (let i = 0; i < m; i++) {
        const a = q[i], c = q[(i + 1) % m], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz); if (e.toca[i] || l < 5) continue; const ux = dx / l, uz = dz / l, nx = uz, nz = -ux;
        const n = Math.max(1, Math.floor(l / 3.3 + .5)), w = l / n;
        for (let p = 1; p < L; p++) {
          const y = g0 + p * PISO;
          if (e.fam === TORRE) { // antepecho corrido: frente, tapa y cara inferior
            this.colorMuro(M, e); M.sup(S, LISO, 0, 0); const vu = .38, X = [a[0] - ux * vu, c[0] + ux * vu], Z = [a[1] - uz * vu, c[1] + uz * vu], fx = nx * vu, fz = nz * vu, y0 = y - .22, y1 = y + .62;
            M.plano([X[0] + fx, y0, Z[0] + fz, X[1] + fx, y0, Z[1] + fz, X[1] + fx, y1, Z[1] + fz, X[0] + fx, y1, Z[0] + fz], nx, 0, nz, l, y1 - y0);
            for (const [h, s] of [[y1, 1], [y0, -1]]) M.plano([X[0] + fx, h, Z[0] + fz, X[1] + fx, h, Z[1] + fz, X[1], h, Z[1], X[0], h, Z[0]], 0, s, 0, l, vu);
          }
          else for (let j = 0; j < n; j++) if ((j + S) % 3 === 0) {
            const t = (j + .5) * w, x = a[0] + ux * t + nx * .6, z = a[1] + uz * t + nz * .6, an = Math.min(w, 2.7) / 2;
            const fx = nx * .6, fz = nz * .6, X = [x - ux * an, x + ux * an], Z = [z - uz * an, z + uz * an], ya = y - .16, yb = y + .03, yc = y + 1.02;
            const piso = (h, s) => M.plano([X[0] - fx, h, Z[0] - fz, X[1] - fx, h, Z[1] - fz, X[1] + fx, h, Z[1] + fz, X[0] + fx, h, Z[0] + fz], 0, s, 0, an * 2, 1.2);
            M.color(.47, .45, .41, e.dano); M.sup(S, LISO, 0, 0); piso(yb, 1); piso(ya, -1);
            if (S & 4) { M.sup(S, OBJETO, 0, 0); M.color(.13, .16, .17, e.dano); } else this.colorMuro(M, e);
            for (const s of [1, -1]) M.plano([X[0] + fx, ya, Z[0] + fz, X[1] + fx, ya, Z[1] + fz, X[1] + fx, yc, Z[1] + fz, X[0] + fx, yc, Z[0] + fz], nx * s, 0, nz * s, an * 2, 1.2);
            for (const d of [0, 1]) M.plano([X[d] - fx, ya, Z[d] - fz, X[d] + fx, ya, Z[d] + fz, X[d] + fx, yc, Z[d] + fz, X[d] - fx, yc, Z[d] - fz], ux * (d * 2 - 1), 0, uz * (d * 2 - 1), 1.2, 1.2);
          }
        }
      }
    }

    // Remates que solo se dibujan cerca: aleros, albardillas, tanques, balcones, toldos
    remates(M, b) {
      const e = this.leeEdificio(b), { m, q, y1, semilla: S, L, fr, g0 } = e;
      if (e.forma === 'plana') {
        const y = y1 - e.antepecho;
        if (e.antepecho) {
          M.color(.50, .48, .44, e.dano); M.sup(S, LISO, 0, 0);
          for (let i = 0; i < m; i++) { const a = q[i], c = q[(i + 1) % m], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1; M.caja((a[0] + c[0]) / 2 - dz / l * .05, (a[1] + c[1]) / 2 + dx / l * .05, dx / l, dz / l, l / 2, .11, y1 - .04, y1 + .07); }
        }
        this.azotea(M, e, y);
      } else if (e.forma === 'ele') { this.faldones(M, e, e.quad, null, false, true); this.faldones(M, e, e.quad2, null, false, true); }
      else if (e.techo === NAVE) this.naves(M, e, true);
      else this.faldones(M, e, e.quad, e.idx, e.forma === 'cuatro', true);
      // frente
      const a = q[fr], c = q[(fr + 1) % m], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz); if (l < 2.6 || e.toca[fr] || L > 4) return; const ux = dx / l, uz = dz / l, nx = uz, nz = -ux;
      const az = n => { const s = Math.sin((S + n) * 91.345) * 47453.5453; return s - Math.floor(s); }; // mismo azar que el sombreador
      if (e.fam === CASA && L > 1 && az(11) < .45) {
        const n = Math.max(1, Math.floor(l / 2.9 + .5)), w = l / n, j = Math.floor(az(29) * n), t = (j + .5) * w, an = Math.min(w - .1, 2.7) / 2;
        for (let p = 1; p < L; p++) {
          const y = g0 + p * PISO, x = a[0] + ux * t + nx * .45, z = a[1] + uz * t + nz * .45; M.color(.50, .47, .42, e.dano); M.sup(S, LISO, 0, 0); M.caja(x, z, ux, uz, an, .45, y - .14, y + .02, true);
          M.color(...(S & 1 ? [.05, .05, .05] : [.50, .49, .47]), e.dano); M.sup(S, BARANDA, 0, 0);
          const X = s => x + ux * an * s, Z = s => z + uz * an * s, bx = nx * .43, bz = nz * .43, yb = y + .02, yt = y + 1.02;
          for (const s of [1, -1]) { M.plano([X(-1) + bx, yb, Z(-1) + bz, X(1) + bx, yb, Z(1) + bz, X(1) + bx, yt, Z(1) + bz, X(-1) + bx, yt, Z(-1) + bz], nx * s, 0, nz * s, an * 2, 1); for (const d of [-1, 1]) M.plano([X(d) + bx, yb, Z(d) + bz, X(d) - bx, yb, Z(d) - bz, X(d) - bx, yt, Z(d) - bz, X(d) + bx, yt, Z(d) + bz], ux * s, 0, uz * s, .86, 1); }
        }
      } else if (e.fam === COMERCIO && Math.abs(e.g[fr] - g0) < 1.3 && Math.abs(e.g[(fr + 1) % m] - g0) < 1.3) {
        const n = Math.max(1, Math.floor(l / 3.2 + .5)), w = l / n, TO = [[.33, .06, .05], [.06, .16, .11], [.07, .12, .24], [.45, .40, .31], [.40, .25, .07], [.30, .30, .29]];
        for (let j = 0; j < n; j++) {
          if (rnd(b * 3 + j * 7.7) > .42) continue; const u0 = j * w + .12, u1 = (j + 1) * w - .12, y = g0 + 2.36, k = TO[rnd(b + j * 1.3) * 6 | 0], f = 1.15;
          const x0 = a[0] + ux * u0, z0 = a[1] + uz * u0, x1 = a[0] + ux * u1, z1 = a[1] + uz * u1, X0 = x0 + nx * f, Z0 = z0 + nz * f, X1 = x1 + nx * f, Z1 = z1 + nz * f;
          M.color(...k, e.dano); M.sup(S, LISO, 0, 0);
          for (const s of [1, -1]) { M.plano([X0, y - .4, Z0, X1, y - .4, Z1, x1, y, z1, x0, y, z0], nx * .33 * s, .94 * s, nz * .33 * s, 1, 1); M.plano([X0, y - .62, Z0, X1, y - .62, Z1, X1, y - .4, Z1, X0, y - .4, Z0], nx * s, 0, nz * s, 1, 1); }
        }
      }
    }

    azotea(M, e, y) { // tanque de agua, caseta de escalera y cubierta liviana de ropas
      const { q, m, fr, semilla: S } = e; if (e.area < 24 || !this.enPoli(e.cx, e.cz, e.b)) return;
      const a = q[fr], b = q[(fr + 1) % m], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, R = Math.sqrt(e.area) * .28, cerca = (u, v) => [e.cx + ux * u - uz * v, e.cz + uz * u + ux * v];
      const cabe = (p, r) => [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([i, j]) => this.enPoli(p[0] + i * r, p[1] + j * r, e.b));
      if (e.L <= 4) {
        const p = cerca(-R, R); if (cabe(p, 1.5)) { this.colorMuro(M, e); M.sup(S, LISO, 0, 0); M.caja(p[0], p[1], ux, uz, 1.05, 1.35, y, y + 2.35); this.colorTecho(M, e); M.caja(p[0], p[1], ux, uz, 1.2, 1.5, y + 2.35, y + 2.45, true); }
        const c = cerca(R * .8, R * .7); if (e.s1 < .5 && cabe(c, 1.9)) { // cubierta de zinc sobre parales
          M.color(.40, .41, .41, e.dano); M.sup(S, ZINC, 0, 0); const w = 1.7, f = 1.9, Q = (i, j) => [c[0] + ux * w * i - uz * f * j, c[1] + uz * w * i + ux * f * j], A = Q(-1, -1), B = Q(1, -1), C = Q(1, 1), D = Q(-1, 1), nx = uz * .1, nz = -ux * .1;
          for (const s of [1, -1]) M.plano([A[0], y + 2.1, A[1], B[0], y + 2.1, B[1], C[0], y + 2.5, C[1], D[0], y + 2.5, D[1]], nx * s, .99 * s, nz * s, w * 2, f * 2);
          M.color(.20, .20, .19, e.dano); M.sup(S, OBJETO, 0, 0); [A, B, C, D].forEach((v, i) => M.caja(v[0] * .96 + c[0] * .04, v[1] * .96 + c[1] * .04, ux, uz, .035, .035, y, y + (i < 2 ? 2.1 : 2.5)));
        }
      }
      const n = e.L > 4 ? 2 : 1; for (let i = 0; i < n; i++) { const p = cerca(R * (e.L > 4 ? 1.25 - i * .5 : -.1), -R * (e.L > 4 ? 1 : .9)); if (cabe(p, .8)) this.tanque(M, p[0], p[1], y, S + i, e.dano); }
    }
    tanque(M, x, z, y, S, dano) {
      M.color(.42, .40, .37, dano); M.sup(S & 255, LISO, 0, 0); M.caja(x, z, 1, 0, .62, .62, y, y + .3);
      const c = S % 5 < 3 ? [.045, .05, .055] : S % 5 < 4 ? [.06, .15, .26] : [.40, .38, .34], r = .56, h = y + 1.35, K = 10; M.color(...c, dano); M.sup(S & 255, OBJETO, 0, 0);
      const o = M.n; for (let i = 0; i <= K; i++) { const t = i / K * 6.2832, cs = Math.cos(t), sn = Math.sin(t); M.v(x + cs * r, y + .3, z + sn * r, cs, 0, sn, 0, 1, 0, 1); M.v(x + cs * r * .93, h, z + sn * r * .93, cs * .9, .35, sn * .9, 0, 1, 1, 1); M.v(x + cs * .2, h + .2, z + sn * .2, cs * .25, .96, sn * .25, 0, 1, 1, 1); }
      for (let i = 0; i < K; i++) for (const j of [0, 1]) { const p = o + i * 3 + j; M.t(p, p + 3, p + 4); M.t(p, p + 4, p + 1); }
      const p = M.n; M.v(x, h + .24, z, 0, 1, 0, 0, 1, 1, 1); for (let i = 0; i < K; i++) M.t(p, o + i * 3 + 2, o + i * 3 + 5);
    }

    // tramos (opcional) recibe por edificio [inicio, cantidad] dentro del índice, para mostrarlo u ocultarlo en el juego
    geoEdificios(lista, tramos) {
      const M = Ciudad.malla || (Ciudad.malla = new Malla(1 << 17)); M.vacia();
      for (const b of lista) { const i = M.ni; this.volumen(M, b); if (tramos) tramos.set(b, [i, M.ni - i]); }
      if (tramos) tramos.indice = M.I.slice(0, M.ni);
      return M.geometria();
    }

    async edificios(av) {
      const e = this.d.edificios, nb = this.m.nb, { hx, hz } = this.m;
      this.nv = dec(e.nv, Uint8Array); this.lv = dec(e.lv, Uint8Array); this.dm = dec(e.dm, Uint8Array); this.co = dec(e.co, Int16Array); this.tc = dec(e.tc, Uint8Array);
      this.ini = new Uint32Array(nb); this.alt = new Float32Array(nb); this.cel = new Map(); const X = new Float32Array(nb), Z = new Float32Array(nb); let k = 0;
      for (let b = 0; b < nb; b++) {
        this.ini[b] = k; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
        for (let i = 0; i < this.nv[b]; i++, k++) { const x = this.co[k * 2] / 5, z = this.co[k * 2 + 1] / 5; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
        X[b] = (x0 + x1) / 2; Z[b] = (z0 + z1) / 2;
        for (let i = Math.floor(x0 / 40); i <= Math.floor(x1 / 40); i++) for (let j = Math.floor(z0 / 40); j <= Math.floor(z1 / 40); j++) { const c = i * 1000 + j, l = this.cel.get(c); if (l) l.push(b); else this.cel.set(c, [b]); }
      }
      this.propios = new Set((typeof HUELLAS_HITOS === 'undefined' ? [] : HUELLAS_HITOS).map(p => this.edificioEn(...p))); this.propios.delete(-1);
      av(.06); await pausa(); this.clasifica(); av(.22); await pausa();
      for (const b of this.propios) this.alt[b] = this.leeEdificio(b).y1;
      const junta = (mapa, c, b) => { const l = mapa.get(c); if (l) l.push(b); else mapa.set(c, [b]); }, celda = (b, lado) => ((X[b] + hx) / lado | 0) * 100 + ((Z[b] + hz) / lado | 0);
      const zonas = new Map(), cerca = [new Map(), new Map(), new Map()], d3 = [], d2 = [];
      for (let b = 0; b < nb; b++) {
        if (this.propios.has(b)) continue; const d = this.dm[b] & 15, c = celda(b, ZONA_DETALLE);
        if (d === 3) { d3.push(b); junta(cerca[1], c, b); } else if (d) { d2.push(b); junta(cerca[1], c, b); junta(cerca[2], c, b); } else { junta(zonas, celda(b, ZONA), b); junta(cerca[0], c, b); }
      }
      const mat = this.matEdificio(false), matT = this.matEdificio(true);
      const malla = (g, mt, p) => { const o = new THREE.Mesh(g, mt); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; return this.capa('edificios', o, p); };
      let i = 0; for (const l of zonas.values()) { malla(this.geoEdificios(l), mat); if (++i % 6 === 0) { av(.22 + .74 * i / zonas.size); await pausa(); } }
      const t2 = new Map(), t3 = new Map(), g2 = this.geoEdificios(d2, t2), g3 = this.geoEdificios(d3, t3); malla(g3, mat, this.antes); malla(g2, mat, this.antes);
      this.obraEd = { g2, g3, t2, t3, danados: malla(g2, matT, this.despues), celdas: cerca[1], detalle: new Map(), X, Z }; Ciudad.malla = null;
      // remates por demanda
      const matD = this.matEdificio(false, true), matDT = this.matEdificio(true, true), taller = new Malla(1 << 15);
      this.porCompilar = [[matD], [matDT]]; // materiales que aparecen al acercarse; obra.js los compila en segundo plano
      cerca.forEach((mapa, n) => { for (const l of mapa.values()) {
        let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const b of l) { x0 = Math.min(x0, X[b]); x1 = Math.max(x1, X[b]); z0 = Math.min(z0, Z[b]); z1 = Math.max(z1, Z[b]); }
        const cercano = this.capa('edificios', new Cercano([x0, x1, z0, z1, this.suelo((x0 + x1) / 2, (z0 + z1) / 2)], 620, () => { taller.vacia(); for (const b of l) if (n < 2 || !this.sinDano?.(b)) this.remates(taller, b); const o = new THREE.Mesh(taller.geometria(), n === 2 ? matDT : matD); o.castShadow = o.receiveShadow = true; return [o]; }), n ? n === 1 ? this.antes : this.despues : null);
        if (n === 2) for (const b of l) this.obraEd.detalle.set(b, cercano);
      } });
      this.d3 = d3; this.escombros(d3); av(1);
    }
  });
}
