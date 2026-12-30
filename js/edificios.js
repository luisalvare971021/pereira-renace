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
  const ROTULO = 17, REJA = 18, TELA = 19, MATA = 20, SUELO = 21; // piezas del anillo cercano
  const CIEGO = 1, FRENTE = 2;      // marcas de muro
  const PENDIENTE = 4, FIN = 8;     // muro con el andén en pendiente; vértice del extremo final
  const HOSPITAL = [1231, -356];    // Hospital Universitario San Jorge (punto de comparativo.js); qué bloques lo forman es estimado
  const ANDEN_ED = .40;             // cara del andén sobre el terreno (vias.js): ahí arranca el primer piso

  // ---------------------------------------------------------------- sombreador
  const VERT_DECL = `#include <common>
    attribute vec4 fa, fb, fc;
    varying vec4 vA, vB, vC; varying vec3 vW, vNw; varying float vD; varying vec2 vP;
    #ifdef OBRA
      attribute vec4 fo; uniform sampler2D uObra; varying vec4 vO;
    #endif`;
  // Edificio en obra: fo = (casilla, capa, altura relativa, 1 si es remate). La casilla apunta a la textura con el avance de cada edificio.
  const VERT_OBRA = `vec4 ob = texture2D(uObra, (vec2(mod(fo.x, 64.), floor(fo.x / 64.)) + .5) / 64.);
      vO = vec4(fo.z / 8000., fo.y + fo.w * .25, ob.x, ob.y);
      if (ob.x <= 0. || ob.x >= 1.) gl_Position = vec4(2., 2., 2., 1.);`;
  const VERT_CUERPO = `#include <project_vertex>
    vA = fa / ${ESCALA}.; vB = fb; vC = fc; vW = position; vNw = normal; vD = length(mvPosition.xyz);
    vP = vec2(vA.z - vA.w); // altura del andén en los dos extremos del muro
    if (fb.y < 7.5 && fb.z > 3.5) { // muro de fachada: fa = (andén al inicio, largo, altura, andén al final)
      float fin = step(7.5, fb.z); vP = vA.xw; vA.x = vA.y * fin; vA.w = vA.z - mix(vP.x, vP.y, fin); vB.z = mod(fb.z, 4.);
    }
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
    varying vec4 vA, vB, vC; varying vec3 vW, vNw; varying float vD; varying vec2 vP;
    uniform float uNoche, uMojado, uNuevo, uFino, uAnillo; uniform vec3 uSol; uniform sampler2D uRuido, uAvisos;
    float nuevo; // 1: recién reconstruido, sin humedad ni manchas
    #ifdef OBRA
      varying vec4 vO; uniform float uTrama;
      ${NIVELES_OBRA}
    #endif
    #ifdef DANO
      uniform float uTinte;
    #endif
    #if !defined(DETALLE) || defined(OBRA)
      #define VANOS
    #endif
    #if defined(VANOS) && !defined(LEVE)
      #define INTERIORES
    #endif
    // sAlt: relieve fino en metros; sVid, sF0 y sEnf: vidrio, su reflejo de frente y lo que se refleja de la acera opuesta
    vec3 sCol, sNor, sEmi; float sRug, sMet, sAlfa, sHueco, sAlt, sVid, sF0; vec4 sEnf;
    // azar con enteros: da lo mismo aquí y en JavaScript (az1, az2 y az3 de más abajo)
    uint revuelve(uint h){ h ^= h >> 15u; h *= 2246822519u; h ^= h >> 13u; h *= 3266489917u; return h ^ (h >> 16u); }
    float az1(float p){ return float(revuelve(uint(int(floor(p + .5))) * 2654435761u + 374761393u) >> 8u) / 16777216.; }
    float az2(vec2 p){ ivec2 q = ivec2(floor(p + .5)); return float(revuelve(uint(q.x) * 2654435761u ^ uint(q.y) * 2246822519u) >> 8u) / 16777216.; }
    float az3(vec3 p){ ivec3 q = ivec3(floor(p + .5)); return float(revuelve(uint(q.x) * 2654435761u ^ uint(q.y) * 2246822519u ^ uint(q.z) * 3266489917u) >> 8u) / 16777216.; }
    float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(az2(i), az2(i + vec2(1., 0.)), f.x), mix(az2(i + vec2(0., 1.)), az2(i + 1.), f.x), f.y); }
    // Cobertura exacta de una franja [a,b] repetida cada 1, vista con un filtro de ancho w: no produce muaré.
    float franja(float x, float a, float b, float w){
      w = max(w, 1e-4); float p = x - w * .5, q = x + w * .5, L = b - a;
      return clamp(((floor(q) - floor(p)) * L + clamp(fract(q) - a, 0., L) - clamp(fract(p) - a, 0., L)) / w, 0., 1.); }
    float tramo(float x, float a, float b, float w){ return clamp((min(x + w * .5, b) - max(x - w * .5, a)) / w, 0., 1.); }
    float marco(vec2 p, vec2 a, vec2 b, vec2 w){ return tramo(p.x, a.x, b.x, w.x) * tramo(p.y, a.y, b.y, w.y); }
    // Ladrillo tolete a la vista. h devuelve el relieve de la pieza sobre la junta.
    vec3 ladrillo(vec3 c, vec2 p, vec2 w, out float h){
      float fila = floor(p.y / .068); vec2 q = vec2(p.x / .255 + .5 * mod(fila, 2.), p.y / .068), g = w / vec2(.255, .068);
      float pieza = franja(q.x, .045, 1., g.x) * franja(q.y, .16, 1., g.y), ver = 1. - smoothstep(.35, 1.1, max(g.x, g.y)), z = az2(vec2(floor(q.x), fila));
      vec3 k = c * (1. + (z - .5) * .34 * ver);
      k = mix(k, c * vec3(.60, .54, .56), step(.92, z) * ver * .75);
      h = pieza * .0045 * (1. - smoothstep(.06, .24, max(g.x * .6, g.y)));
      return mix(vec3(.33, .305, .265), k, .22 + .78 * pieza); }
    vec3 ladrillo(vec3 c, vec2 p, vec2 w){ float h; return ladrillo(c, p, w, h); }
    // Ventanas encendidas: al alejarse, los vanos se agrupan para que la luz siga siendo puntual y estable.
    float grupo(vec2 c, float s, float k, float p){
      float e = exp2(k), q = max(p * pow(.62, k), .035); return step(az3(vec3(floor(c / e), s + k * 17.)), q) * min(p / q, 5.); }
    float encendida(vec2 c, float s, float w, float p){
      float k = clamp(log2(max(w * 1.6, 1.)), 0., 5.), k0 = floor(k); return mix(grupo(c, s, k0, p), grupo(c, s, k0 + 1., p), k - k0); }
    // Rótulo i del atlas; k va de 0 a 1 dentro del rótulo y d es el tamaño del píxel en esa misma medida
    vec4 rotulo(float i, vec2 k, vec2 d){
      vec2 celda = vec2(682.66, 104.), o = vec2(mod(i, 3.), floor(i / 3.)) * celda, uv = o + vec2(2. + clamp(k.x, 0., 1.) * 678., 2. + (1. - clamp(k.y, 0., 1.)) * 100.);
      vec4 c = textureGrad(uAvisos, uv / vec2(2048., 1024.), vec2(d.x * 678. / 2048., 0.), vec2(0., d.y * 100. / 1024.));
      c.rgb *= c.rgb; return c; }

    #ifdef DANO
      // grieta en cada tramo de 2.6 m: una línea quebrada que nace en un punto y se adelgaza
      float grieta(vec2 p, float S, float px){
        float c = floor(p.x / 2.6), h = az2(vec2(c, S)), y0 = 1. + floor(p.y / 5.6) * 5.6 + h * 1.2, largo = 1.4 + 2.4 * fract(h * 31.), t = (p.y - y0) / largo;
        float x = (c + .5) * 2.6 + (fract(h * 7.) - .5) * 1.1 + (t - .5) * (fract(h * 13.) - .5) * 1.7;
        x += (ruido(vec2(p.y * 1.7, h * 40.)) - .5) * .55 + (ruido(vec2(p.y * 7., h * 90.)) - .5) * .12;
        float g = .020 * (1. - t) + .004; return step(.38, h) * step(0., t) * step(t, 1.) * (1. - smoothstep(g, g + px, abs(p.x - x))) * min(1., g * 2. / px); }
    #endif

    #ifdef INTERIORES
    // ---- lo que se ve detrás de un vano
    // Pared de un local: k en metros sobre la pared. Tipos: 0 estantería, 1 mostrador con tablero, 2 ropa, 3 comedor, 4 cajas y calzado, 5 peluquería, 6 muebles
    float tipoLocal(float i){ return i < 4.5 ? 0. : i < 9.5 ? 4. : i < 11.5 ? 2. : i < 12.5 ? 5. : i < 15.5 ? 1. : i < 19.5 ? 3. : 6.; }
    vec3 estante(vec2 k, float s, float tipo, float w){
      float ver = 1. - smoothstep(.02, .09, w);
      if (tipo > 4.5) { // pared lisa: con espejos en la peluquería, con cuadros entre los muebles
        vec3 c = tipo > 5.5 ? mix(vec3(.46, .42, .34), vec3(.40, .37, .31), step(k.y, .09)) : mix(vec3(.22, .30, .31), vec3(.52, .52, .49), smoothstep(.86, .88, k.y));
        vec2 q = vec2(mod(k.x + s, 1.5) - .75, k.y - 1.42); vec2 e = tipo > 5.5 ? vec2(.30, .22) : vec2(.36, .48);
        float m = step(abs(q.x), e.x) * step(abs(q.y), e.y), b = step(abs(q.x), e.x + .035) * step(abs(q.y), e.y + .035);
        c = mix(c, vec3(.12, .085, .055), b * ver); c = mix(c, tipo > 5.5 ? mix(vec3(.20, .26, .20), vec3(.44, .36, .22), step(q.y, .02 * sin(q.x * 19.))) : vec3(.40, .45, .47) * (.75 + .5 * smoothstep(-.5, .5, q.y + q.x)), m * ver);
        return tipo > 5.5 ? c : mix(c, vec3(.30, .28, .25), step(abs(k.y - .84), .025) * ver); }
      if (tipo > .5 && tipo < 1.5 || tipo > 2.5 && tipo < 3.5) { // pared de dos tonos, con baldosín o pintura abajo
        float bald = tipo < 2. ? 1. - .22 * ver * max(step(fract(k.x / .20), .05), step(fract(k.y / .20), .05)) : 1.;
        return mix((tipo < 2. ? vec3(.50, .49, .45) : vec3(.36, .16, .09)) * bald, vec3(.54, .47, .34), smoothstep(1.02, 1.05, k.y)); }
      // el mismo producto se repite en grupos de varias unidades: botellas, latas o cajas, cada uno con su etiqueta
      bool ropa = tipo > 1.5 && tipo < 2.5, cajas = tipo > 3.5; vec2 e = ropa ? vec2(.085, .98) : cajas ? vec2(.17, .27) : vec2(.10, .37);
      float ix = floor(k.x / e.x), f = floor(k.y / e.y), lote = ropa ? ix : floor((ix + f * 3.) / 5.), z = az3(vec3(lote, f, s)), z2 = fract(z * 37.), z3 = fract(z * 113.), y = k.y - f * e.y, m = fract(k.x / e.x);
      float alto = ropa ? .55 + .32 * z2 : z3 < .35 ? .24 + .07 * z2 : z3 < .7 ? .11 + .05 * z2 : .16 + .14 * z2, base = ropa ? e.y - .08 - alto : .025, yy = (y - base) / alto;
      if (cajas) { alto = .09 + .09 * z2; lote = ix; yy = (y - base) / alto; }
      float lado = ropa ? .06 : cajas ? .07 + .14 * z3 : z3 < .35 ? mix(.14, .36, smoothstep(.62, .74, yy)) : z3 < .7 ? .10 : .03;
      float hay = step(0., yy) * step(yy, 1.) * step(f, ropa ? 1.5 : cajas ? 6.5 : 4.5) * step(lado, m) * step(m, 1. - lado) * (ropa ? 1. : step(.09, az3(vec3(ix, f, s + 9.))));
      vec3 p = z < .16 ? vec3(.30, .055, .04) : z < .30 ? vec3(.42, .29, .08) : z < .44 ? vec3(.06, .13, .25) : z < .56 ? vec3(.07, .17, .09) : z < .72 ? vec3(.47, .45, .40) : z < .84 ? vec3(.17, .095, .05) : z < .93 ? vec3(.23, .33, .38) : vec3(.045, .045, .05);
      if (cajas) p = mix(p, vec3(dot(p, vec3(.33))) + vec3(.03, .02, .0), .55) * (.8 + .5 * step(.5, yy));
      else if (!ropa) p = mix(p, fract(z * 7.) < .5 ? vec3(.50, .47, .38) : p.gbr * .9 + .05, step(.26, yy) * step(yy, .62) * .85);
      p *= (.70 + .45 * fract(z * 91.)) * (.62 + .50 * sin(m * 3.14)) * (.7 + .3 * yy);
      vec3 fondo = mix(vec3(.24, .20, .155), vec3(.42, .36, .28), step(y, .022) * step(f, ropa ? 2.5 : cajas ? 7.5 : 5.5));
      return mix(vec3(.23, .185, .14), mix(fondo, p, hay), ver); }
    // Caja de habitación con paralaje. q: punto en el plano del vano; d: avance lateral por metro de fondo; e: ancho y alto
    // local: tipo de local, -1 vivienda o -2 oficina. luz: la que recibe ese punto; de noche se nota de dónde sale
    vec3 interior(vec2 q, vec2 d, vec2 e, float s, vec3 r, float local, float w, out float luz){
      vec2 hacia = step(0., d), tt = (hacia * e - q) / (d + (hacia * 2. - 1.) * 1e-4); // el mismo lado en ambas cuentas: si no, a la altura del horizonte la distancia sale negativa y la sala deslumbra
      bool ofi = local < -1.5, casa = local < -.5 && !ofi;
      float prof = local > -.5 ? 3. + 2.4 * r.y : ofi ? 4.6 + 2.6 * r.y : 2.6 + 2.2 * r.y, th = clamp(min(tt.x, tt.y), 0., prof), ver = 1. - smoothstep(.03, .14, w), b = w * 1.6 + .006;
      vec2 h = q + d * th; vec3 c; bool alFondo = th > prof - 1e-3, alLado = !alFondo && tt.x < tt.y;
      if (local > -.5 && (alFondo || alLado)) {
        c = estante(alFondo ? h : vec2(th + 7., h.y), alFondo ? s : s + 3., local, w);
        if (alFondo && (local > .5 && local < 1.5 || local > 2.5 && local < 3.5)) { // tablero con lo que se vende, pintado en el atlas
          float k = floor(r.x * 21.), carta = k < 13.5 || k > 16.5 && k < 17.5 ? 0. : k < 14.5 ? 1. : k < 15.5 || k > 17.5 && k < 18.5 ? 2. : 3., w2 = w * (1. + th / max(vD, 1.));
          vec2 t = (h - vec2(e.x * (.32 + .36 * step(.5, r.z)), 1.72)) / vec2(1.34, .80) + .5;
          vec3 g = textureGrad(uAvisos, vec2(1396. + (carta + 1. - clamp(t.x, 0., 1.)) * 162., 1017. - clamp(t.y, 0., 1.) * 94.) / vec2(2048., 1024.), vec2(w2 * .059, 0.), vec2(0., w2 * .115)).rgb;
          c = mix(c, g * g, marco(t, vec2(0.), vec2(1.), vec2(b) / vec2(1.34, .80))); }
      } else if (alFondo) { // pared del fondo
        c = ofi ? vec3(.44, .45, .43) : r.z < .5 ? vec3(.44, .41, .34) : vec3(.33, .38, .36);
        c = mix(c, vec3(.13, .075, .04), marco(h, vec2(e.x * (.25 + .5 * r.x) - .42, -1.), vec2(e.x * (.25 + .5 * r.x) + .42, 2.05), vec2(b)) * ver); // puerta o armario
        c = mix(c, ofi ? vec3(.58) : vec3(.20, .16, .12), marco(h, vec2(e.x * (.85 - .5 * r.x) - .34, 1.31), vec2(e.x * (.85 - .5 * r.x) + .34, 1.79), vec2(b)) * ver); // cuadro o tablero
      } else if (alLado) c = ofi ? vec3(.42, .43, .41) : vec3(.38, .36, .31);
      else if (d.y > 0.) { // cielo raso: tubos en locales y oficinas, plafón en viviendas
        vec2 g = casa ? vec2(length(vec2(h.x - e.x * .5, th - prof * .45)) - .19) : ofi ? abs(vec2(mod(h.x, 1.55) - .775, mod(th, 2.1) - 1.05)) - vec2(.14, .60) : abs(vec2(h.x - e.x * .5, mod(th, 1.7) - .8)) - vec2(.55, .07);
        c = mix(vec3(.50, .49, .46), vec3(local > -.5 ? 2.5 : mix(.75, casa ? 2.8 : 2.5, uNoche)), tramo(0., g.x, 9., b) * tramo(0., g.y, 9., b)) + .22 * exp(-5. * max(max(g.x, g.y), 0.)) * uNoche; }
      else { vec2 b = floor(vec2(h.x, th) / .33); c = mix(vec3(.30, .28, .25), vec3(.24, .16, .12), mix(.5, mod(b.x + b.y, 2.), ver * (casa ? .25 : ofi ? 0. : 1.))); }
      if (local > 2.5 && local < 3.5 || local > 4.5) { // mesas con sillas, sillones o camas: siluetas en dos planos
        for (int i = 0; i < 2; i++) {
          float zm = 1. + .35 * r.y + 1.15 * float(i); vec2 m = q + d * zm; if (zm >= th || m.y > 1.2) continue;
          float pe = local < 3.5 ? 1.75 : local < 5.5 ? 1.5 : 2.3, x = mod(m.x + r.x * 5. + float(i) * .8, pe) - pe * .5, h = abs(x); vec3 k = vec3(-1.);
          if (local < 3.5) { // mesa con mantel y dos sillas
            if (h < .40 && m.y > .70 && m.y < .75) k = vec3(.46, .42, .34); else if (h < .37 && m.y > .56 && m.y < .71) k = mix(vec3(.36, .07, .05), vec3(.42, .39, .32), step(.5, r.x)); else if (h < .03 && m.y < .6) k = vec3(.08);
            else if (h > .47 && h < .82 && (m.y > .42 && m.y < .47 || h > .77 && m.y < .92 || h < .51 && m.y < .45)) k = vec3(.20, .105, .05);
          } else if (local < 5.5) { if (h < .27 && (m.y > .44 && m.y < .58 || m.y > .58 && m.y < 1.02 && h < .22)) k = vec3(.045, .042, .045); else if (h < .04 && m.y < .45 || h < .20 && m.y < .05) k = vec3(.34); }
          else if (h < .95 && (m.y > .10 && m.y < .43 || h > .80 && m.y < .62 && m.y > .1 || m.y < .84 && m.y > .4 && h < .88)) k = mix(r.z < .4 ? vec3(.22, .10, .06) : r.z < .7 ? vec3(.16, .19, .22) : vec3(.33, .29, .22), vec3(.05), step(.30, m.y) * step(m.y, .33) * .6) * (.8 + .3 * step(.43, m.y));
          if (k.x > -.5) { c = k; th = zm; break; } }
      } else if (local < -.5) { // a contraluz: escritorio con pantalla y silla, o sofá
        float zm = 1. + .8 * r.z; vec2 m = q + d * zm;
        if (zm < th && m.y < 1.25) {
          float x = mod(m.x + r.x * 3., ofi ? 1.8 : 2.6) - (ofi ? .9 : 1.3), n = abs(x);
          float sil = ofi ? max(max(tramo(n, -1., .75, b) * tramo(m.y, .70, .75, b), tramo(n, .70, .74, b) * tramo(m.y, -1., .73, b)), max(tramo(x, -.05, .49, b) * tramo(m.y, .85, 1.17, b), tramo(x, -.60, -.16, b) * tramo(m.y, .40, 1., b)))
            : max(tramo(n, -1., 1., b) * tramo(m.y, -1., .50, b), tramo(n, -1., .88, b) * tramo(m.y, -1., .82, b));
          c = mix(c, vec3(.06, .055, .05), sil * ver); }
      } else { // mostrador a media sala; donde se vende comida es una vitrina con bandejas
        float zm = 1.25 + .8 * r.y, k = floor(r.x * 21.); vec2 m = q + d * zm; float ancho = e.x * (local > .5 && local < 1.5 ? .62 : .35 + .3 * r.z), lado = step(.5, r.z) * (e.x - ancho);
        if (zm < th && m.y < 1.02 && m.x > lado && m.x < lado + ancho) {
          c = m.y > .97 ? vec3(.45, .43, .40) : local > .5 ? vec3(.24, .15, .09) : vec3(.20, .24, .27) + .04 * step(.5, fract(m.x / .9));
          if (local > .5 && local < 1.5 && m.y > .40 && m.y < .95) {
            vec2 g = vec2(m.x / .13, (m.y - .42) / .26); float z = az3(vec3(floor(g), s)), t = 1. - smoothstep(.36, .46, length((fract(g) - vec2(.5, .30)) * vec2(1., 1.5))); vec3 a = k < 13.5 ? vec3(.46, .27, .10) : k < 14.5 ? vec3(.34, .075, .055) : z < .35 ? vec3(.42, .22, .04) : z < .65 ? vec3(.16, .26, .06) : vec3(.38, .06, .04);
            c = mix(vec3(.30, .30, .28) * (.6 + .5 * fract(g.y)), a * (.7 + .5 * z), t * ver * step(.12, z)); }
          th = zm; } }
      vec3 p = vec3(q + d * th, th), k = max(min(p, vec3(e, prof) - p), 0.), l = vec3(e.x * .5, e.y - .45, prof * .45) - p;
      float cae = (casa ? 2.2 / (1. + .60 * dot(l, l)) : .66 + .38 * p.y / e.y) * (1. - .36 * clamp(exp(-4. * k.x) + exp(-4. * k.y) + exp(-4. * k.z) - 1., 0., 1.));
      luz = (1. - .55 * th / prof) * mix(1., cae, .25 + .75 * uNoche);
      return c; }
    // Reflejo de la acera de enfrente: hilera de casas de altura desigual, con sus vanos. a = cobertura
    vec4 enfrente(vec3 R, float u, float ag, vec3 n, vec3 t, float S, float pixel){
      float k = (10.5 + 6. * az1(S + 83.)) / max(dot(R, n), .06); vec2 q = vec2(u + dot(R, t) * k, ag + R.y * k);
      float m = floor(q.x / 7.2), H = 3.1 + 7.4 * az2(vec2(m, S)) * az2(vec2(m + 9., S)) + 1.4, w = pixel * (1. + k / max(vD, .5)) + .10, z = az2(vec2(m, S + 5.));
      vec3 c = mix(vec3(.34, .30, .25), vec3(.50, .46, .40), z) * mix(vec3(1.), vec3(.72, .86, .98), step(.72, z));
      vec2 v = abs(fract(vec2(q.x / 2.4, q.y / 2.8)) - vec2(.5, .56));
      c *= 1. - .62 * step(v.x, .26) * step(v.y, .23) * (1. - smoothstep(.4, 1.4, w));
      c = mix(c, vec3(.17, .17, .165), step(q.y, .12));
      return vec4(c, 1. - smoothstep(H - w, H + w, q.y)); }
    #endif

    #ifdef VANOS
    // Vano de la entrada: aquel donde el andén queda más cerca del primer piso; z desempata si sirven varios (vanoEntrada en JavaScript)
    float vanoEntrada(float nv, float z){
      float d = vP.y - vP.x, a = 0., b = nv;
      if (abs(d) > .31) { float x = -vP.x / d * nv, m = .6 * nv / abs(d); a = clamp(x - m, 0., nv); b = clamp(x + m, 0., nv); }
      return min(floor(a + (b - a) * z), nv - 1.); }
    #endif
    void muro(float S, float F, float marcas, float N){
      vec3 n = sNor, t = vec3(-n.z, 0., n.x);
      float u = vA.x, l = max(vA.y, .4), y = vA.z, ag = vA.w;
      bool ciego = mod(marcas, 2.) > .5, frente = marcas > 1.5, llano = F > 5.5 && F < 6.5, casa = F < 1.5;
      vec2 px = fwidth(vec2(u, y)) + 1e-4;
      float cerca = 1. - smoothstep(70., 240., vD * mix(2.6, 1., uFino)), medio = 1. - smoothstep(400., 1100., vD), fino = uFino * (1. - smoothstep(26., 70., vD));
      float azar = az1(S + 3.), azar2 = az1(S + 11.), viejo = 1. - nuevo, alto = N * ${PISO}, ladr = 0., hl = 0.;
      vec2 q1 = vec2(u + S * 7.3, y + S * 1.7);
      vec4 g1 = texture2D(uRuido, q1 * .107), g2 = texture2D(uRuido, q1.yx * .59), ch = mix(vec4(.5), texture2D(uRuido, vec2(u * .37 + S * .17, y * .021 + S * .11)), .35 + .65 * smoothstep(.8, 5., vD));
      vec3 pared = sCol;
      // --- acabado
      if (llano) hl = 0.;
      else if (ciego && azar > .55 && F < 4.5 && nuevo < .5) { // culata sin revocar: bloque de arcilla y estructura a la vista
        pared = mix(vec3(.31, .20, .135), vec3(.33, .315, .29), step(.76, azar)); ladr = 1.;
      } else if (F > 1.5 && F < 2.5) ladr = 1.;
      if (ladr > .5) {
        pared = ladrillo(pared, vec2(u, y), px, hl);
        float losa = franja(y / ${PISO}, 0., .085, px.y / ${PISO});
        pared = mix(pared, vec3(.44, .42, .38) * (.82 + .3 * g1.r), losa * .9); hl = mix(hl, .012, losa);
      }
      if (casa && !ciego && N > 1.5 && az1(S + 61.) < .46) { // primer piso pintado de otro tono, con cenefa
        float q = az1(S + 63.);
        vec3 otro = q < .30 ? pared * vec3(.50, .47, .45) : q < .55 ? vec3(.60, .575, .52) : q < .72 ? vec3(.33, .15, .095) : q < .86 ? vec3(.16, .23, .22) : vec3(.40, .30, .16);
        pared = mix(pared, otro, tramo(y, -30., 2.80, px.y));
        float c = tramo(y, 2.76, 2.90, px.y); pared = mix(pared, vec3(.60, .575, .53), c * .85); hl += c * .03;
      }
      if (F > 3.5 && F < 4.5 || F > 2.5 && F < 3.5 && azar < .5) { // junta de placa en torres
        float j = max(1. - franja(y / ${PISO}, .010, 1., px.y / ${PISO}), 1. - franja(u / 3., .006, 1., px.x / 3.)); pared *= 1. - .30 * j; hl -= j * .008;
      }
      if (F > 4.5 && F < 5.5) { // bodega: zócalo en mampostería y lámina arriba
        float lam = step(3.4, y) * step(.35, azar), r = 1. - smoothstep(.3, .9, px.x / .28);
        pared *= mix(1., .86 + .22 * sin(u * 22.44) * r, lam);
      }
      // --- zócalo: pintado, en tableta o en piedra
      float zh = F < 1.5 ? .50 + .65 * az1(S + 19.) : .55, zc = 0.;
      if (!ciego && (F < 1.5 || F > 6.5) && azar2 > .28) {
        zc = tramo(ag, -9., zh, px.y);
        float q = az1(S + 21.); vec3 cz = azar2 < .58 ? mix(vec3(.20, .19, .175), pared * .42, step(.4, q)) : q < .3 ? vec3(.30, .17, .11) : q < .55 ? vec3(.17, .21, .19) : q < .8 ? vec3(.38, .35, .30) : vec3(.12, .13, .15);
        if (azar2 > .58) {
          vec2 tb = azar2 < .82 ? vec2(.30, .20) : vec2(.46, .115), k = vec2(u / tb.x + (azar2 < .82 ? 0. : .37 * floor(ag / tb.y)), ag / tb.y), w = px / tb;
          float jn = franja(k.x, .03, 1., w.x) * franja(k.y, .05, 1., w.y), ver = 1. - smoothstep(.3, 1., max(w.x, w.y));
          cz *= (1. + (az2(floor(k)) - .5) * .30 * ver) * mix(1., .55 + .45 * jn, ver); hl = mix(hl, .010 + jn * .004, zc);
        } else hl += zc * .008;
        pared = mix(pared, cz, zc);
      } else if (!llano) pared = mix(pared, vec3(.27, .26, .24), tramo(y, -30., -.02, px.y) * .8);
      // --- envejecimiento: manchas suaves, chorreados bajo el remate, humedad y verdín que suben del suelo
      float sucio = mix(.35, 1.25, az1(S + 17.)) * viejo, remate = smoothstep(alto - 4.5, alto + .3, y), escurre = smoothstep(.44, .80, ch.r * .62 + ch.a * .38);
      pared *= mix(1., .82 + .34 * g1.r, .25 + .75 * viejo) * (1. + (g2.g - .5) * .20 * fino);
      pared = mix(pared, pared * vec3(.60, .60, .55), escurre * (.10 + .75 * remate) * min(sucio, 1.) * medio);
      float hum = 1. - smoothstep(-.05, .35 + 1.5 * g1.a, ag);
      pared = mix(pared, pared * vec3(.50, .50, .42), hum * min(1., .30 + .55 * sucio) * (.55 + .45 * g2.r));
      pared *= 1. - .34 * exp(-max(ag, 0.) * 7.) * step(-.5, ag);
      if (viejo > .5 && casa && !ciego && sucio > .75) { // resanes sin pintar y pintura soplada
        float s1 = smoothstep(.60, .63, g1.a * .62 + g2.a * .38) * (1. - smoothstep(.6, 2.6, ag + g1.r)) * (1. - zc); pared = mix(pared, vec3(.40, .385, .35), s1 * .55 * medio); hl -= s1 * .0025;
      }
      sAlt = (hl + (ladr > .5 ? .25 : 1.) * (g2.r * .0055 + g2.g * .0012) * (1. - zc)) * fino;
      sCol = pared; sRug = mix(.93, .42, zc * step(.58, azar2) * step(F, 7.5));
      // luz de la calle que baña los primeros pisos
      vec3 farol = vec3(1., .60, .28) * uNoche * exp(-max(ag, 0.) * .22) * (ciego ? .02 : frente ? .12 : .055);
      sEmi = pared * farol;
      #ifdef VANOS
      if (!ciego && !llano && l >= 1.5) {
      // --- vanos según la familia; vanosDe repite esta cuenta en JavaScript
      bool hotel = F > 3.5 && F < 4.5 && az1(S + 73.) < .28, locales = (F > 1.5 && F < 2.5 || F > 3.5 && F < 4.5) && az1(S + 67.) < .55, venta = false;
      float van = 2.9, an = 1.3, b0 = .95, b1 = 2.2;
      if (F < .5) { an = mix(1.05, 1.55, azar); }
      else if (F < 1.5) { van = 3.2; an = 2.; b0 = .85; b1 = 2.3; }
      else if (F < 2.5) { van = 3.3; an = 1.75; b0 = .9; b1 = 2.25; }
      else if (F < 3.5) { van = 1.55; an = 1.49; if (azar < .5) { b0 = .85; b1 = 2.45; } else { b0 = .16; b1 = 2.74; } }
      else if (F < 4.5) { van = 3.; an = 2.45; b0 = .85; b1 = 2.35; if (hotel) { van = 3.5; an = 1.9; b0 = .62; b1 = 2.25; } }
      else if (F < 5.5) { van = 5.5; an = 3.6; b0 = 1.7; b1 = 2.35; }
      else { van = 2.6; an = 1.8; b0 = 1.; b1 = 2.35; }
      float nv = max(1., floor(l / van + .5017)), a = l / nv; an = min(an, a - .06 - .3 * step(F, 2.5));
      vec2 c = vec2(clamp(floor(u / a), 0., nv - 1.), floor(y / ${PISO}));
      // Cada vano se acomoda a su propio andén: k es el piso que le queda a mano, dz lo que hay que subir o bajar el umbral y st lo que sube el aviso
      float inc = (vP.y - vP.x) / l, pv = vP.x + (vP.y - vP.x) * (c.x + .5) / nv, k = floor(pv / ${PISO} + .5003), dz = 0., st = 0., mitad = 1.;
      bool oficina = F > 2.5 && F < 3.5, torre = F > 3.5 && F < 4.5, bajo = false, entra = false, comercio = F > .5 && F < 1.5;
      if (frente && k > -3.5 && k < N - .5 && !(torre && k > .5)) {
        entra = c.x == vanoEntrada(nv, casa && !comercio ? azar : .5);
        venta = comercio || locales && !entra;
        float medio = F < .5 ? (entra ? .48 : 1.2) : venta ? a * .5 - .18 : oficina ? a * .5 : F < 4.5 ? a * .5 - .2 : F < 5.5 ? 1.9 : a * .5 - .12, cabe = .33 / max(abs(inc), .01);
        if (F > .5) medio = min(medio, cabe);
        dz = pv - k * ${PISO} + abs(inc) * medio * .5;
        if (venta && (medio < .753 || dz < -.903 || dz > (comercio ? .953 : .363))) { venta = false; dz = 0.; }
        if (venta && comercio) st = max(dz - .3, 0.);
        float z = y - k * ${PISO}, tope = entra && F < .5 ? dz + 2.25 : entra && F > 5.5 ? dz + 2.6 : F > 4.5 && F < 5.5 ? dz + 3.7 : st > 0. ? 2.83 + st : 0.;
        if (z > min(dz, 0.) - .1 && z < max(tope, ${PISO})) { c.y = k; bajo = true; }
        mitad = medio;
      }
      vec2 p = vec2(u - c.x * a, y - c.y * ${PISO});
      vec2 w = px / vec2(a, ${PISO}); float wm = max(w.x, w.y), lejos = smoothstep(.30, .85, wm);
      float r = az3(vec3(c, S)), r2 = fract(r * 17.31), r3 = fract(r * 71.7), estilo = az1(S + 71.);
      vec2 lo = vec2((a - an) * .5, b0), hi = vec2((a + an) * .5, b1);
      float valido = step(-.753, c.y * ${PISO} - pv) * step(c.y, N - 1.) * step(-3., c.y), clase = 0.; // 0 ventana, 1 puerta, 2 cortina o garaje, 3 vitrina, 4 local abierto
      bool vuela = frente && c.y > .5 && c.y * ${PISO} - pv > 2.453; // cabe un balcón sin estorbar a quien pasa
      bool balcon = F > 1.5 && F < 2.5 && mod(c.x + S, 3.) < .5 && vuela && l > 5.;
      if (balcon) { lo = vec2((a - 2.3) * .5, .08); hi = vec2((a + 2.3) * .5, 2.3); }
      if (F < .5) {
        if (vuela && l > 2.61 && azar2 < .45 && c.x == floor(az1(S + 29.) * nv)) lo.y = .08; // puerta del balcón
        else if (r < .14) valido *= lejos * .86;
      }
      if (F > 4.5 && F < 5.5 && c.y < N - 1.5) valido *= .0;
      if (!bajo) venta = false;
      else {
        vec4 v = vec4(0.); // borde izquierdo, umbral, borde derecho, dintel
        if (F < .5) {
          if (entra) { clase = 1.; v = vec4(a * .5 - .48, dz, a * .5 + .48, dz + 2.12); }
          else if (r2 < .24 && a > 2.5 && dz > -1.003 && dz < .453 && abs(inc) < .283) { clase = 2.; v = vec4(a * .5 - 1.2, dz, a * .5 + 1.2, clamp(2.3, dz + 2.1, dz + 2.65)); }
        } else if (venta) { clase = r2 < mix(.20, .46, uNoche) ? 2. : r2 < .74 ? 4. : 3.; v = vec4(a * .5 - mitad, dz + .02, a * .5 + mitad, 2.26 + st); }
        else if (oficina) { if (dz < .953 && mitad > a * .5 - .003) { clase = 3.; v = vec4(.03, dz + .02, a - .03, 2.62); } } // vestíbulo de vidrio corrido
        else if (F < 4.5) { if (entra && dz < .603) { clase = 3.; v = vec4(a * .5 - mitad, dz + .02, a * .5 + mitad, 2.5); } }
        else if (F < 5.5) { if (r2 < .55 && mitad > 1.303 && dz > -1.203 && dz < .803) { clase = 2.; v = vec4(a * .5 - mitad, dz, a * .5 + mitad, dz + 3.6); } }
        else if (entra) { clase = 3.; v = vec4(a * .5 - mitad, dz + .02, a * .5 + mitad, dz + 2.45); }
        if (clase > .5) { lo = v.xy; hi = v.zw; valido = 1.; }
      }
      lo.x = max(lo.x, .04); hi.x = min(hi.x, a - .04);
      float O = franja(u / a, lo.x / a, hi.x / a, w.x) * (clase > .5 || bajo ? tramo(p.y, lo.y, hi.y, px.y) : franja(y / ${PISO}, lo.y / ${PISO}, hi.y / ${PISO}, w.y)) * valido;
      if (hotel && c.y > .5) { // franja vertical oscura que une las ventanas de cada habitación
        float col = franja(u / a, (lo.x - .22) / a, (hi.x + .22) / a, w.x); pared = mix(pared, pared * vec3(.44, .41, .38), col); sCol = pared; sAlt -= col * .012 * fino;
      }
      #ifdef LEVE
      // versión corta, sin interiores ni relieve: la usan la carga, lo lejano y la calidad baja
      float nitido = 1. - lejos;
      if (O > 0.) {
        bool lamina = clase > 1.5 && clase < 2.5, puerta = clase > .5 && clase < 1.5; float ancho = hi.x - lo.x;
        vec3 carp = oficina ? vec3(.13, .135, .14) : az1(S + 5.) < .42 ? vec3(.56, .56, .54) : az1(S + 7.) < .5 ? vec3(.070, .065, .062) : vec3(.27, .275, .28);
        vec3 rell = clase > 2.5 ? vec3(.060, .056, .050) * (.7 + .8 * r3) : vec3(.036, .039, .040), alumbra = vec3(1.); float vid = 1., tela = 0.;
        if (lamina) { rell = (r < .42 ? vec3(.33, .34, .34) : r < .62 ? vec3(.46, .44, .39) : r < .76 ? vec3(.10, .15, .19) : vec3(.24, .085, .05)) * (1. - .26 * (.5 - .5 * sin(p.y * 73.9)) * (1. - smoothstep(.25, .8, px.y / .085))); vid = 0.; }
        else if (puerta) { rell = r < .4 ? vec3(.15, .078, .042) : r < .60 ? vec3(.40, .39, .36) : r < .80 ? vec3(.055, .095, .075) : vec3(.075, .10, .155); vid = 0.; }
        else {
          if (clase < .5 && F < 6.5 && r3 > .36) { tela = nitido * (oficina ? step(hi.y - (hi.y - lo.y) * (.15 + .7 * r2), p.y) : r3 < .56 ? .5 : r3 > .84 ? 1. : step(ancho * .22, abs(p.x - a * .5))); rell = mix(rell, vec3(.23, .22, .19), tela * .9); }
          float cercano = 1. - smoothstep(.02, .10, max(px.x, px.y));
          alumbra = vec3(mix(1., 1.30 - .75 * length((p - mix(lo, hi, vec2(.5, .8))) / (hi - lo)), cercano * (1. - tela))); // de noche la luz cae hacia los bordes
          if (venta) { // sala pintada: pared del fondo con mercancía, piso en fuga, costados en sombra y mostrador
            float h = p.y - lo.y, i = floor(r * 21.), ver = 1. - smoothstep(.02, .09, px.x), x0 = min(p.x - lo.x, hi.x - p.x), hondo = smoothstep(0., .42, x0);
            vec3 k = mix(vec3(.115, .10, .08), vec3(.15, .14, .115), smoothstep(1., 1.03, h));
            if (i < 11.5) { // mercancía en estantes o colgada
              bool ropa = i > 9.5; vec2 e = ropa ? vec2(p.x / .10, h / .95) : vec2(p.x / (i > 4.5 ? .17 : .11), h / .34), f = fract(e); float z = az2(floor(e) + S), z2 = fract(z * 7.);
              vec3 q = z < .22 ? vec3(.115, .055, .042) : z < .42 ? vec3(.13, .105, .055) : z < .60 ? vec3(.055, .072, .095) : z < .78 ? vec3(.060, .085, .058) : vec3(.15, .145, .125);
              k = mix(vec3(.085, .072, .056), q, ver * step(.14, f.x) * step(f.x, .94) * (ropa ? step(.25 + .3 * z2, f.y) * step(f.y, .93) : step(.07, f.y) * step(f.y, .42 + .36 * z2)) * step(.08, z2));
            } else if (i < 19.5) k = mix(k, vec3(.030, .034, .032), ver * step(abs(mod(p.x + S, 2.) - 1.), .62) * step(abs(h - 1.72), .27)); // tablero
            k *= .55 + .45 * smoothstep(0., 1.9, h);
            k = mix(mix(vec3(.105, .092, .078), vec3(.060, .052, .044), smoothstep(.0, .34, h)), k, smoothstep(.30, .34, h - .22 * (1. - hondo))); // piso
            float an = (hi.x - lo.x) * (.36 + .22 * r3), m = p.x - lo.x - .18 - step(.5, r3) * (hi.x - lo.x - an - .36);
            k = mix(k, h > .92 ? vec3(.17, .16, .145) : vec3(.075, .058, .045), nitido * step(0., m) * step(m, an) * step(.12, h) * step(h, .98));
            rell = k * (.50 + .50 * hondo);
            alumbra = mix(vec3(1.), rell * vec3(5.5, 7., 9.), cercano); // y la misma pintura se ve encendida
          }
          float hojas = clase > 2.5 ? 1.15 : oficina ? 9. : ancho / (ancho > 2.2 ? 3. : 2.) + .001;
          float b = nitido * (clase > 3.5 ? 0. : max(1. - marco(p, lo + .05, hi - .05, px), 1. - franja((p.x - lo.x) / hojas, .03, .97, px.x / hojas)));
          rell = mix(rell, carp, b); vid = 1. - b;
        }
        rell *= 1. - .5 * nitido * smoothstep(hi.y - .30, hi.y, p.y); // sombra del dintel
        if (F < .5 && c.y < k + .5 && clase < .5 && r3 < .7) { float reja = .85 * nitido * (1. - franja(p.x / .115, .13, 1., px.x / .115)); rell = mix(rell, vec3(.055, .052, .05), reja); vid *= 1. - reja; }
        sCol = mix(sCol, rell, O); float g = O * vid; sRug = mix(sRug, .06, g); sHueco = O; sVid = g; sF0 = oficina ? .13 : .06;
        if (clase > .5 && clase < 2.5) sEmi = mix(sEmi, rell * farol, O);
        sEmi = mix(sEmi, (r2 < .66 ? vec3(1., .60, .27) : vec3(.95, .85, .70)) * encendida(oficina ? vec2(floor(c.x / 4.), c.y) : c, S, oficina ? wm * .4 : wm, clase > 2.5 ? .9 : oficina ? .20 : .38) * mix(.55, 1.25, r3) * (1. - .38 * tela) * (.75 + .5 * smoothstep(lo.y, hi.y, p.y)) * alumbra * uNoche * .58, g);
      }
      if (clase < .5 && F < 2.5 && !balcon && valido > .5) sCol = mix(sCol, min(pared * 1.2 + .05, vec3(.62)), nitido * marco(p, vec2(lo.x - .1, lo.y - .10), vec2(hi.x + .1, lo.y), px)); // alféizar
      if (venta && r3 > .24) {
        vec2 s0 = vec2(.16, 2.33 + st), s1 = vec2(a - .16, 2.79 + st); float av = marco(p, s0, s1, px);
        if (av > 0.) { vec3 k = rotulo(floor(r * 21.), vec2(s1.x - p.x, p.y - s0.y) / (s1 - s0), px / (s1 - s0)).rgb; sCol = mix(sCol, k, av); sRug = mix(sRug, .45, av); sEmi = mix(sEmi, k * uNoche * (r2 > .45 ? 1.7 : .10), av); }
      }
      #else
      float sn = dot(uSol, n);
      if (O > 0.) { // solo los píxeles que caen en un vano pagan lo que sigue
      vec3 adentro = vec3(1.);
      // --- fondo del vano: el vidrio va remetido, con paralaje y sombra propia
      vec3 V = normalize(vW - cameraPosition);
      float fondo = clase > 3.5 ? .20 : clase > 1.5 && clase < 2.5 ? .16 : oficina ? .06 : clase > .5 ? .12 : .15;
      vec2 rayo = vec2(dot(V, t), V.y) / max(-dot(V, n), .14), pv = p + rayo * fondo * cerca;
      float dentro = mix(1., marco(pv, lo, hi, px), cerca), hueco = O * dentro, jamba = O - hueco;
      float luzVano = 1.;
      if (sn > .02) luzVano = mix(1., marco(pv + vec2(dot(uSol, t), uSol.y) * fondo / sn, lo - vec2(0., 9.), hi, px), cerca * .75);
      vec3 rell = vec3(.030, .034, .036); float vid = 1., luz = 0., f0 = .055, alt = 0.; vec3 tono = vec3(1.), propia = vec3(0.);
      vec3 carp = az1(S + 5.) < .42 ? vec3(.56, .56, .54) : az1(S + 7.) < .5 ? vec3(.070, .065, .062) : az1(S + 9.) < .5 ? vec3(.17, .10, .055) : vec3(.27, .275, .28);
      float bastidor = 0.;
      if (clase < .5 || clase > 2.5) {
        // --- marco y hojas
        float ancho = hi.x - lo.x, mx = clase > 3.5 ? .0 : .048;
        bastidor = 1. - marco(pv, lo + mx, hi - mx, px);
        if (clase < 3.5) {
          bool hierro = clase < .5 && F < 1.5 && estilo > .70 && estilo < .88; // ventana de hierro en cuadrícula
          float hojas = clase > 2.5 ? 1.15 : oficina ? 9. : hierro ? .40 : ancho / (ancho > 2.2 ? 3. : 2.) + .001, g = hierro ? .036 : .024;
          bastidor = max(bastidor, 1. - franja((pv.x - lo.x) / hojas, g, 1. - g, px.x / hojas));
          if (hierro) bastidor = max(bastidor, 1. - franja((pv.y - lo.y) / .42, .036, .964, px.y / .42));
          else if (clase < .5 && !balcon && !oficina && estilo > .42 && estilo < .70) bastidor = max(bastidor, tramo(pv.y, hi.y - .44, hi.y - .39, px.y)); // montante alto
          else if (oficina && azar >= .5) bastidor = max(bastidor, tramo(pv.y, .80, .85, px.y));
        }
        bastidor *= 1. - lejos; alt = bastidor * .020;
        // --- interior: habitación, oficina o local, con paralaje
        float w1 = max(px.x, px.y), fondoSala = .5, local = clase > 2.5 && venta ? tipoLocal(floor(r * 21.)) : oficina ? -2. : -1., umbral = clase > 2.5 ? lo.y - .02 : 0.; vec3 sala = vec3(.23, .22, .19), pano = vec3(1.), rz = vec3(r, r2, r3);
        vec2 cuarto = c, sq = vec2(0., a); // sq: dónde empieza este vano dentro de la sala y cuánto mide ella
        if (oficina) { // cada sala de oficina toma cuatro vanos: comparte muebles, luz y encendido
          cuarto.x = floor(c.x / 4.); sq = vec2(c.x - cuarto.x * 4., min(4., nv - cuarto.x * 4.)) * a; rz.x = az3(vec3(cuarto, S + 7.)); rz.yz = fract(rz.x * vec2(17.31, 71.7)); }
        if (cerca > .01) sala = mix(sala, interior(pv + vec2(sq.x, -umbral), rayo, vec2(sq.y, clase > 2.5 ? max(2.72 + st - umbral, hi.y - lo.y + .15) : ${PISO}), S + c.x * 7. + c.y * 3., rz, local, w1, fondoSala), cerca);
        rell = sala * (clase > 2.5 ? .20 : .15) * (.45 + fondoSala);
        // --- cortina, velo o persiana, un poco detrás del vidrio
        if (clase < .5 && F < 6.5) {
          vec2 pc = p + rayo * (fondo + .11) * cerca; float q = fract(r3 * 7.), abre = mix(.18, .46, q), tela = 0.; vec3 ct = q < .4 ? vec3(.50, .47, .41) : q < .6 ? vec3(.36, .27, .19) : q < .8 ? vec3(.30, .34, .37) : vec3(.44, .30, .24);
          float pliegue = sin(pc.x * 46. + sin(pc.x * 9. + S) * 2.2) * (1. - smoothstep(.02, .07, w1));
          if (oficina) { tela = step(.45, r3) * step(hi.y - (hi.y - lo.y) * (.15 + .7 * r2), pc.y); ct = vec3(.40, .40, .37) * (.78 + .22 * sin(pc.y * 125.) * (1. - smoothstep(.008, .03, w1))); }
          else if (r3 > .84) { tela = 1.; ct = vec3(.45, .43, .38) * (.72 + .28 * sin(pc.y * 90.) * (1. - smoothstep(.01, .04, w1))); }                    // persiana cerrada
          else if (r3 > .36) { tela = r3 < .56 ? .55 : max(step(pc.x, lo.x + ancho * abre), step(hi.x - ancho * abre * step(.2, q), pc.x)); ct *= .80 + mix(.24, .15, uNoche) * pliegue; } // velo completo o cortina recogida
          tela *= 1. - lejos; rell = mix(rell, ct * .52, tela * .92); luz = tela;
          pc -= vec2(a * .5, 1.95); pano = ct * (.95 + 1.15 * exp(-1.1 * dot(pc, pc))); // la tela brilla más frente a la lámpara
        }
        float tela = luz;
        float prob = clase > 2.5 ? .9 : F < 1.5 ? .40 : F < 2.5 ? .40 : oficina ? .20 : F < 4.5 ? .36 : .12;
        float hay = encendida(cuarto, S, oficina ? wm * .4 : wm, prob);
        luz = max(hay, .07 * cerca * step(fract(rz.x * 5.3), .14)) * mix(.75, (oficina ? 1.3 : 1.5) * mix(fondoSala, .60, tela) * (1. + .65 * smoothstep(25., 100., vD)), cerca) * mix(.55, 1.25, rz.z) * mix(1., .62, tela); // a unas pocas apagadas les llega luz del pasillo
        adentro = mix(vec3(1.), mix(sala * 2.4, pano, tela), cerca);
        tono = r2 < .66 ? vec3(1., .60, .27) : r2 < .9 ? vec3(1., .80, .54) : vec3(.74, .88, 1.);
        if (oficina) { tono = mix(vec3(.92, .84, .70), rz.y < .5 ? vec3(.80, .92, 1.) : vec3(.97, .86, .66), cerca); luz *= .62; carp = vec3(.13, .135, .14); f0 = .13; }
        else if (F > 3.5 && F < 4.5) f0 = .075;
        if (clase > 2.5) { // los locales tienen luz propia también de día
          luz *= 2.1; tono = mix(vec3(1., .80, .55), vec3(.88, .95, 1.), step(.55, r2)); propia = sala * mix(vec3(1., .90, .74), vec3(.92, .97, 1.), step(.55, r2)) * (.10 + .34 * fondoSala) * (1. - bastidor) * (venta ? 1. : .45);
        }
        rell = mix(rell, carp, bastidor); vid = clase > 3.5 ? 0. : 1. - bastidor;
        if (clase > 3.5) sRug = mix(sRug, .85, hueco);
        // rejas de las casas en primer piso; de cerca las reemplaza una pieza con volumen
        if (F < .5 && c.y < k + .5 && r3 < .7) {
          float reja = max(1. - franja(p.x / .115, .13, 1., px.x / .115), 1. - franja((p.y - lo.y) / .62, .03, 1., px.y / .62)); reja *= .85 * (1. - lejos) * smoothstep(uAnillo - 14., uAnillo - 4., vD);
          rell = mix(rell, az1(S + 23.) < .55 ? vec3(.055, .052, .05) : vec3(.46, .45, .43), reja); vid *= 1. - reja; }
      } else if (clase < 1.5) { // --- puerta: tableros, lámina con pliegues u hoja con vidrio
        rell = r < .4 ? vec3(.15, .078, .042) : r < .60 ? vec3(.40, .39, .36) : r < .80 ? vec3(.055, .095, .075) : r < .92 ? vec3(.075, .10, .155) : vec3(.25, .055, .04);
        vec2 z = (pv - lo) / (hi - lo), m = px / (hi - lo); float hojas = hi.x - lo.x > 1.3 ? 2. : 1.; z.x = fract(z.x * hojas); m.x *= hojas; vid = 0.;
        float tab = 0.;
        if (r2 < .45) tab = max(max(marco(z, vec2(.12, .07), vec2(.46, .40), m), marco(z, vec2(.54, .07), vec2(.88, .40), m)), max(marco(z, vec2(.12, .47), vec2(.46, .92), m), marco(z, vec2(.54, .47), vec2(.88, .92), m)));
        else if (r2 < .75) tab = franja(z.x * 7., .10, .90, m.x * 7.) * tramo(z.y, .05, .95, m.y);
        else { vid = marco(z, vec2(.20, .48), vec2(.80, .92), m); tab = marco(z, vec2(.16, .07), vec2(.84, .40), m); rell = mix(rell, vec3(.05, .055, .06), vid); }
        alt = -tab * .012; rell *= 1. - .16 * tab; bastidor = 1. - marco(pv, lo + vec2(.05, -1.), hi - .05, px); alt += bastidor * .02; rell = mix(rell, rell * .75, bastidor);
        float chapa = (1. - smoothstep(.022, .022 + px.x, length(z * (hi - lo) * vec2(1. / hojas, 1.) - vec2((hi.x - lo.x) / hojas - .11, 1.02)))) * (1. - lejos); rell = mix(rell, vec3(.55, .50, .38), chapa); alt += chapa * .03;
        sRug = mix(sRug, .5, hueco);
      } else { // --- cortina metálica enrollable, o portón de garaje en casas
        rell = r < .42 ? vec3(.33, .34, .34) : r < .62 ? vec3(.46, .44, .39) : r < .76 ? vec3(.10, .15, .19) : r < .88 ? vec3(.24, .085, .05) : vec3(.07, .15, .11); vid = 0.;
        float v = 1. - smoothstep(.25, .8, px.y / .085);
        if (F < .5) { // portón de lámina plegada, con respiradero arriba
          float h = franja((pv.x - lo.x) / .60, .02, .98, px.x / .60), k = 1. - smoothstep(.3, .9, px.x / .10); alt = h * .012 + sin(pv.x * 62.8) * .004 * k; rell *= (.72 + .28 * h) * (1. - .14 * (.5 - .5 * sin(pv.x * 62.8)) * k);
          float resp = marco(pv, vec2(lo.x + .1, hi.y - .34), vec2(hi.x - .1, hi.y - .08), px); rell = mix(rell, vec3(.02), resp * franja(pv.y / .05, .4, 1., px.y / .05));
        } else {
          float o = pv.y * 73.9; alt = (.5 + .5 * sin(o)) * .016 * v; rell *= 1. - .26 * (.5 - .5 * sin(o)) * v;
          float zoc = tramo(pv.y, -.1, lo.y + .10, px.y); rell = mix(rell, vec3(.16, .16, .155), zoc); alt = mix(alt, .02, zoc);
          float gui = 1. - marco(pv, lo + vec2(.07, -1.), hi - vec2(.07, -1.), px); rell = mix(rell, vec3(.20, .20, .195), gui); alt = mix(alt, .03, gui);
        }
        rell = mix(rell, vec3(.17, .075, .035), smoothstep(.60, .85, g1.a * .5 + ch.r * .5) * .55 * viejo * smoothstep(2.2, .2, pv.y)); // óxido
        rell *= .82 + .30 * g1.r; sRug = mix(sRug, .52, hueco); sMet = hueco * .25;
      }
      rell *= mix(.45, 1., luzVano);
      // derrame del muro: se ilumina según la cara que queda a la vista
      if (jamba > .001) {
        vec2 fuera = max(max(lo - pv, pv - hi), 0.); bool lado = fuera.x > fuera.y;
        vec3 nj = lado ? t * (pv.x < lo.x ? 1. : -1.) : vec3(0., pv.y < lo.y ? 1. : -1., 0.);
        sNor = normalize(mix(n, nj, clamp(jamba, 0., 1.) * .92)); sCol = mix(sCol, pared * (lado ? .72 : pv.y < lo.y ? .95 : .45), jamba); sAlt *= 1. - jamba;
      } else sNor = n;
      sCol = mix(sCol, rell, hueco); sAlt = mix(sAlt, alt * fino, hueco);
      float g = hueco * vid; sRug = mix(sRug, .06, g); sHueco = O; sVid = g; sF0 = f0;
      sNor = normalize(sNor + (vec3(r2, r3, r) - .5) * .022 * g * (1. - lejos));
      if (g > .02 && cerca > .01 && uFino > .5) sEnf = enfrente(reflect(V, sNor), u, ag, n, t, S, px.y) * vec4(vec3(1.), cerca);
      // de noche, cerca se distingue el interior encendido; lejos cada vano es un punto de luz
      vec3 noct = tono * luz * uNoche * (clase > 2.5 ? mix(.45, 0., cerca) : 1.05) * adentro;
      noct += vec3(1., .76, .54) * uNoche * cerca * .0045 * (.5 + r2) * (1.6 - (pv.y - lo.y) / (hi.y - lo.y)); // la calle se adivina en el vidrio
      if (clase > .5 && clase < 2.5) sEmi = mix(sEmi, sCol * farol, hueco);
      sEmi = mix(sEmi, noct, clase > 3.5 ? hueco : g) + propia * hueco * (1. + .95 * uNoche);
      } else { sNor = n; sHueco = 0.; }
      // alféizar y su sombra
      if (clase < .5 && F < 2.5 && !balcon && valido > .5) {
        float ax = tramo(p.x, lo.x - .1, hi.x + .1, px.x) * (1. - lejos);
        float al = ax * tramo(p.y, lo.y - .10, lo.y, px.y); sCol = mix(sCol, min(pared * 1.2 + .05, vec3(.62)), al); sAlt = mix(sAlt, .04 * fino, al);
        sCol *= 1. - .35 * smoothstep(uAnillo - 14., uAnillo - 4., vD) * ax * tramo(p.y, lo.y - .10 - .12 * clamp(uSol.y / max(sn, .3), 0., 2.), lo.y - .10, px.y);
        float lagrima = ax * smoothstep(lo.y - 1.1, lo.y - .1, p.y) * step(p.y, lo.y - .1) * smoothstep(.10, .0, min(abs(p.x - lo.x + .06), abs(p.x - hi.x - .06))); sCol *= 1. - .30 * lagrima * sucio * medio;
      }
      // aviso del local: fondo de color con el nombre del oficio
      if (venta && r3 > .24) {
        vec2 s0 = vec2(.16, 2.33 + st), s1 = vec2(a - .16, 2.79 + st); float av = marco(p, s0, s1, px);
        if (av > 0.) { vec3 k = rotulo(floor(r * 21.), vec2(s1.x - p.x, p.y - s0.y) / (s1 - s0), px / (s1 - s0)).rgb * (.80 + .25 * g1.r); sCol = mix(sCol, k, av); sRug = mix(sRug, .45, av); sEmi = mix(sEmi, k * uNoche * (r2 > .45 ? 1.7 : .10), av); sAlt *= 1. - av; }
      }
      #endif
      }
      #endif
    }

    #ifdef DETALLE
    // ---- piezas que solo existen cerca: rótulos, rejas, telas, matas, piso de antejardín. M = opción de cada familia
    void pieza(float S, float F, float M, float N){
      vec2 q = vA.xz, w = fwidth(q) + 1e-4; float wm = max(w.x, w.y), fino = uFino * (1. - smoothstep(26., 70., vD));
      if (F < 17.5) { // rótulo o equipo tomado del atlas: q en decenas de píxel
        vec4 c = texture2D(uAvisos, q * 10. / vec2(2048., 1024.)); sCol = c.rgb * c.rgb; sRug = .45; sAlfa = c.a;
        sCol *= .84 + .22 * texture2D(uRuido, vW.xz * .3 + vW.y * .37).r; sEmi = sCol * uNoche * (M > .5 ? 1.7 : .06);
      } else if (F < 18.5) { // reja: barrotes, travesaños y, según el estilo, un adorno
        float b = max(1. - franja(q.x / .115 + .06, .12, 1., w.x / .115), max(1. - franja(q.y / .62 + .012, .024, 1., w.y / .62), max(1. - tramo(q.y, .018, vA.w - .018, w.y), 1. - tramo(q.x, .018, vA.y - .018, w.x))));
        if (M > .5 && M < 1.5) { vec2 r = vec2(fract(q.x / .23) - .5, fract(q.y / .62) - .5) * vec2(.23, .62); float d = abs(abs(r.x) / .115 + abs(r.y) / .16 - 1.) * .09; b = max(b, 1. - smoothstep(.007, .007 + wm, d)); }
        if (M > 1.5) { vec2 r = vec2(fract(q.x / .23) - .5, fract(q.y / .62) - .5) * vec2(.23, .62); b = max(b, 1. - smoothstep(.007, .007 + wm, abs(length(r) - .085))); }
        sAlfa = b; sRug = .55; sCol *= .8 + .3 * ruido(q * 3.);
      } else if (F < 19.5) { // tela: toldo a rayas (1), ropa tendida (2)
        float o = 0.;
        if (M < 1.5) { float ra = franja(q.x / .44, 0., .5, w.x / .44); if (N > .5) sCol = mix(sCol, vec3(.60, .58, .53), ra); sCol *= .80 + .26 * texture2D(uRuido, q * .21 + S * .1).r; sEmi = sCol * uNoche * .10; sRug = .85; sAlfa = smoothstep(.9, 2.6, vD); } // con la cámara debajo se desvanece
        else { o = sin(q.x * 17. + S) * .5 + sin(q.x * 7.) * .5; sCol *= .86 + .16 * o; sRug = .95; }
      } else if (F < 20.5) { // follaje de materas: hojas recortadas; con M, flores
        vec2 k = q / .075; float h = 9., id = 0.; vec2 i0 = floor(k);
        for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec2 g = i0 + vec2(i, j); float z = az2(g + S * 3.), z2 = fract(z * 57.); vec2 d = k - g - .5 - (vec2(z, z2) - .5) * .8; float an = z * 6.28; d = vec2(d.x * cos(an) + d.y * sin(an), d.y * cos(an) - d.x * sin(an)); float e = length(d * vec2(.9, 2.)); if (e < h) { h = e; id = z; } }
        vec2 e = (q - vec2(vA.y, vA.w) * vec2(.5, .42)) / (vec2(vA.y, vA.w) * .5); float copa = dot(e, e) + (ruido(q * 9. + S) - .5) * .5;
        sAlfa = (1. - smoothstep(.62, .70, h)) * (1. - smoothstep(.72, .95, copa)); sAlfa = mix(sAlfa, step(copa, .8) * .8, smoothstep(.02, .06, wm));
        sCol *= (.45 + .9 * id) * (.6 + .5 * q.y / max(vA.w, .1)); if (M > .5 && id > .86) sCol = M < 1.5 ? vec3(.55, .05, .07) : M < 2.5 ? vec3(.62, .40, .06) : vec3(.50, .16, .32); sRug = .7;
      } else { // 21: piso entre la fachada y el andén. M: 0 concreto, 1 tableta, 2 prado, 3 adoquín
        vec4 g1 = texture2D(uRuido, vW.xz * .093), g2 = texture2D(uRuido, vW.xz * .59), g3 = texture2D(uRuido, vW.zx * .023); float h = 0.;
        if (M > 1.5 && M < 2.5) {
          vec4 g4 = texture2D(uRuido, vW.xz * 1.9);
          sCol = mix(vec3(.052, .082, .020), vec3(.105, .120, .036), g1.r) * (.55 + .5 * g2.r + .5 * g4.g * fino);
          sCol = mix(sCol, vec3(.13, .092, .058) * (.7 + .5 * g2.g), smoothstep(.62, .80, g1.b * .5 + g1.a * .5 + (g2.r - .5) * .4) * .8); h = g4.g * .03 + g2.r * .03; sRug = .97;
        } else {
          vec2 e = M < .5 ? vec2(1.6, 1.6) : M < 1.5 ? vec2(.33) : vec2(.21, .105), k = q / e; if (M > 2.5) k.x += .5 * mod(floor(k.y), 2.);
          vec2 wk = w / e; float jn = M < .5 ? .012 : M < 1.5 ? .028 : .06, ver = 1. - smoothstep(.3, .9, max(wk.x, wk.y)), pz = mix(1., franja(k.x, jn, 1., wk.x) * franja(k.y, jn, 1., wk.y), ver), z = az2(floor(k) + S);
          vec3 b = M < .5 ? vec3(.228, .220, .203) : M < 1.5 ? mix(mix(vec3(.27, .245, .21), vec3(.235, .115, .075), step(.45, az1(S + 91.))), vec3(.17, .165, .155), step(.75, az1(S + 91.)) * step(.5, fract((floor(k.x) + floor(k.y)) * .5 + .01))) : vec3(.205, .125, .095);
          sCol = b * (1. + (z - .5) * .20 * ver) * (.50 + .5 * pz); sCol *= (.72 + .44 * g1.r) * (.90 + .22 * g3.a) * (1. + (g2.g - .5) * .22 * fino);
          sCol = mix(sCol, sCol * vec3(.55, .55, .48), smoothstep(.55, .80, g1.a * .6 + g2.r * .4) * .55); h = pz * .006 + g2.r * .003; sRug = mix(.92, .38, uMojado);
        }
        float muroCerca = smoothstep(.0, .55, vA.y - 0.); sCol *= mix(.62, 1., muroCerca); // sombra de contacto y mugre contra el muro
        sAlt = h * fino; sCol *= 1. - .32 * uMojado; sEmi = sCol * vec3(1., .72, .42) * uNoche * .10;
      }
    }
    #endif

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
        float g3 = ruido(vec2(u * .085 - S, v * .085 + S * 3.));
        sCol *= .86 + .24 * base; sCol *= 1. - .26 * smoothstep(.38, .92, g3 * .62 + g1 * .38) - .10 * smoothstep(.55, 1., g2);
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
      sCol = vC.rgb * vC.rgb; sNor = normalize(vNw); sEmi = vec3(0.); sRug = .9; sMet = 0.; sAlfa = 1.; sHueco = 0.; sAlt = 0.; sVid = 0.; sF0 = .04; sEnf = vec4(0.); nuevo = uNuevo;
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
      #ifdef DETALLE
      else if (F > 16.5) pieza(S, F, M, N);
      #else
      else if (F > 16.5) sRug = .85;
      #endif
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
        float tn = uTinte * smoothstep(90., 300., vD); // el color del mapa se apaga al llegar: en la calle se ven los materiales y las grietas
        float grave = step(.5, vC.a); vec3 marca = mix(vec3(.93, .86, .16), vec3(.86, .33, .035), grave);
        if (F < 7.5) {
          vec2 p = vec2(vA.x + S, vA.z); vec2 px = fwidth(p) + 1e-4; float ver = 1. - smoothstep(180., 600., vD);
          float s1 = ruido(p * .42) + .42 * ruido(p * 1.7) + .16 * ruido(p * 6.), libre = 1. - sHueco;
          float falta = smoothstep(1.03, 1.06, s1 + .10 * grave) * libre, borde = smoothstep(.98, 1.03, s1 + .10 * grave) * libre - falta;
          falta *= 1. - .72 * tn; borde *= 1. - .6 * tn;
          sCol = mix(sCol, ladrillo(vec3(.30, .18, .115), p, px), falta); sCol *= 1. - .35 * borde;
          float g = grieta(p, S, px.x) * ver; sCol *= 1. - .80 * g * libre;
          sCol = mix(sCol, vec3(.38, .34, .28), (1. - smoothstep(.2, 3.4, vA.w + 1.4 * ruido(p * .8))) * .62);
          float lum = dot(sCol, vec3(.2126, .7152, .0722)); sCol = mix(sCol, marca * (.10 + 1.25 * lum), .46 * tn * (1. - .8 * sHueco)); sEmi *= .08;
        } else if (F > 9.5 && F < 16.5) { // la marca es del edificio: no tiñe el piso, las matas ni los avisos
          float lum = dot(sCol, vec3(.2126, .7152, .0722)), polvo = ruido(vW.xz * .4) * .5 + ruido(vW.xz * 1.6) * .5;
          sCol = mix(sCol, vec3(.31, .285, .245), smoothstep(.45, .85, polvo) * .32);
          // piezas corridas o faltantes: el borde sigue la retícula de la cubierta
          vec2 pz = F < 10.5 ? floor(vA.xz / vec2(.25, .38)) * vec2(.25, .38) : F < 12.5 ? floor(vA.xz / vec2(.92, 1.83)) * vec2(.92, 1.83) : vA.xz;
          float hoyo = step(.785, ruido(pz * .42 + S) * .72 + ruido(pz * 1.9 + S) * .28) * grave * (1. - .75 * tn) * step(F, 12.5) * (1. - smoothstep(350., 900., vD));
          sCol = mix(sCol, mix(vec3(.045, .036, .028), vec3(.17, .105, .06), franja(vA.z / .38, 0., .16, fwidth(vA.z) / .38)), hoyo * .92); sMet *= 1. - hoyo;
          sCol = mix(sCol, marca * (.30 + 1.7 * lum), .86 * tn); sMet *= 1. - tn; sRug = mix(sRug, .85, tn); sEmi = marca * .045 * uNoche * tn;
        }
      }
      #endif
    }`;

  // Relieve de juntas, marcos y pañete sin geometría: inclina la normal según cambia sAlt entre píxeles vecinos
  const RELIEVE_FINO = `normal = normalize(mat3(viewMatrix) * sNor);
    #ifndef LEVE
    {
      vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx);
      float det = dot(dx, r1);
      vec3 g = sign(det) * (dFdx(sAlt) * r1 + dFdy(sAlt) * r2) / max(abs(det), 1e-9);
      normal = normalize(normal - g / (1. + dot(g, g) * 1.3)); // los saltos bruscos (marcos, bordes) se suavizan para que no dienteen
    }
    #endif`;
  // El vidrio refleja las casas de enfrente, iluminadas por el mismo cielo y sol
  const REFLEJO_ENFRENTE = `#if NUM_DIR_LIGHTS > 0
      radiance = mix(radiance, sEnf.rgb * (irradiance * .30 + directionalLights[0].color * max(-dot(sNor, uSol), 0.) * .26 + vec3(1., .62, .30) * uNoche * .05), sEnf.a * sVid);
    #endif`;

  const intercala = (s, extra) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', VERT_DECL).replace('#include <project_vertex>', VERT_CUERPO);
    let f = s.fragmentShader.replace('#include <common>', FRAG_DECL)
      .replace('#include <color_fragment>', 'superficie(); diffuseColor = vec4(sCol, sAlfa);' + (extra ? ' if (sAlfa < mix(.45, .06, uFino)) discard;' : ''))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = sRug;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = sMet;')
      .replace('#include <normal_fragment_maps>', RELIEVE_FINO)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor = mix(material.specularColor, vec3(sF0), sVid);')
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n' + REFLEJO_ENFRENTE)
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
  // sombra de las piezas cercanas: rejas, hojas y pisos no la proyectan (se verían como planchas)
  const sombraPiezas = () => {
    const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    m.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 fb;')
        .replace('#include <project_vertex>', '#include <project_vertex>\n if (fb.y > 17.5 && fb.y < 18.5 || fb.y > 19.5) gl_Position = vec4(2., 2., 2., 1.);');
    };
    m.customProgramCacheKey = () => 'sombraPiezas';
    return m;
  };

  // ---------------------------------------------------------------- objetos que solo existen cerca de la cámara
  // three.js llama a update(camara) en los objetos isLOD antes de dibujarlos: ahí se crean o se liberan.
  let ultimaCreacion = 0;
  class Cercano extends THREE.Object3D {
    constructor(caja, radio, crear) { super(); this.matrixAutoUpdate = this.matrixWorldAutoUpdate = false; this.isLOD = true; this.autoUpdate = true; this.caja = caja; this.radio = radio; this.crear = crear; this.geometry = {}; this.partes = null; this.viejo = false; }
    renueva() { this.viejo = !!this.partes; } // vuelve a crear las partes en un cuadro próximo
    update(camara) {
      const p = camara.matrixWorld.elements, [x0, x1, z0, z1, y] = this.caja;
      const d = Math.hypot(Math.max(x0 - p[12], 0, p[12] - x1), Math.max(z0 - p[14], 0, p[14] - z1), Math.max(0, p[13] - y - 20));
      const k = typeof est !== 'undefined' ? { alta: 1.35, media: 1, baja: .34 }[est.cal] || 1 : 1;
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

  // ---------------------------------------------------------------- rótulos y equipos en una sola imagen (originales, sin marcas)
  // El orden importa: el sombreador escoge el interior por tramos (tipoLocal)
  const RUBROS = [
    ['Miscelánea', 'Víveres y abarrotes'], ['Droguería', 'Inyectología'], ['Supermercado', 'Víveres · Aseo'], ['Variedades', 'Todo para el hogar'], ['Papelería', 'Fotocopias'], // estantería
    ['Zapatería', 'Arreglo de calzado'], ['Ferretería', 'Eléctricos y pinturas'], ['Repuestos', 'Motos y bicicletas'], ['Celulares', 'Accesorios'], ['Óptica', 'Examen visual'], // cajas
    ['Ropa y calzado', 'Para toda la familia'], ['Lavandería', 'Lavado y planchado'], // ropa colgada
    ['Peluquería', 'Damas y caballeros'],
    ['Panadería', 'Pan fresco'], ['Carnicería', 'Carnes selectas'], ['Frutería', 'Frutas y verduras'], // vitrina
    ['Restaurante', 'Almuerzo del día'], ['Cafetería', 'Café y pasteles'], ['Heladería', 'Helados y jugos'], ['Asadero', 'Pollo a la brasa'], // mesas
    ['Muebles', 'Camas y comedores']];
  const BANDEROLAS = ['Café', 'Jugos', 'Minutos', 'Hotel', 'Parqueo'];
  const CARTAS = [['Hoy', 'Café con leche', 'Pandebono', 'Buñuelos'], ['Carnes', 'Res y cerdo', 'Pollo', 'Pescado'], ['Jugos', 'Lulo y mora', 'Guanábana', 'Salpicón'], ['Almuerzo', 'Sancocho', 'Frijoles', 'Pollo asado']];
  const PLACAS = ['12-34', '8-15', '20-41', '7-62', '15-08', '3-27', '18-50', '9-11'];
  function pintaAvisos() {
    const l = document.createElement('canvas');
    l.width = 2048;
    l.height = 1024;
    const g = l.getContext('2d');
    g.fillStyle = '#8f8d86';
    g.fillRect(0, 0, 2048, 1024);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const FONDOS = ['#b3261c', '#f2efe6', '#1c3f86', '#f0b51a', '#1f6b3f', '#f2efe6', '#5a1f4e', '#2b2a29', '#6b3a1c', '#c3301f', '#e9e4d6', '#d9581a'];
    const LETRAS = ['#fff6e0', '#12408a', '#ffffff', '#7d1410', '#fff8d8', '#a8201a', '#f7e7f0', '#e9c25a', '#fbe9c8', '#ffffff', '#1d5b34', '#fff4dc'];
    const FUENTES = ['800 60px Arial', 'italic 700 62px Georgia', '700 58px "Trebuchet MS"', '900 56px Verdana', '700 60px Georgia', '700 62px "Segoe UI",Arial'];
    RUBROS.forEach(([nombre, lema], i) => {
      const x = i % 3 * 682.66, y = Math.floor(i / 3) * 104, k = (i * 5 + 1) % FONDOS.length, ancho = 678;
      g.save();
      g.beginPath();
      g.rect(x + 2, y + 2, ancho, 100);
      g.clip();
      g.fillStyle = FONDOS[k];
      g.fillRect(x, y, 684, 104);
      const sombra = g.createLinearGradient(0, y, 0, y + 104);
      sombra.addColorStop(0, 'rgba(255,255,255,.16)');
      sombra.addColorStop(1, 'rgba(0,0,0,.20)');
      g.fillStyle = sombra;
      g.fillRect(x, y, 684, 104);
      const conBanda = i % 3 === 1;
      if (conBanda) { // franja lateral con un segundo color
        g.fillStyle = LETRAS[k];
        g.fillRect(x, y, 96, 104);
        g.fillStyle = FONDOS[k];
        g.beginPath();
        g.arc(x + 50, y + 52, 30, 0, 7);
        g.fill();
      } else {
        g.strokeStyle = LETRAS[k];
        g.lineWidth = 3;
        g.strokeRect(x + 10, y + 9, ancho - 16, 86);
      }
      const cx = x + (conBanda ? 390 : 341);
      g.fillStyle = LETRAS[k];
      g.font = FUENTES[i % FUENTES.length];
      g.fillText(nombre, cx, y + 42, conBanda ? 540 : 620);
      g.font = '600 23px Arial';
      g.fillText(lema, cx, y + 82, 520);
      for (let m = 0; m < 26; m++) { // mugre y decoloración
        g.fillStyle = m % 3 ? 'rgba(30,24,16,.05)' : 'rgba(255,250,235,.05)';
        g.fillRect(x + rnd(i * 31 + m) * 680, y, 3 + rnd(m + i) * 22, 104);
      }
      g.restore();
    });
    const caja = (x, y, w, h, fondo) => { g.fillStyle = fondo; g.fillRect(x, y, w, h); };
    // condensador de aire acondicionado
    caja(0, 736, 240, 180, '#c9c8c0');
    caja(6, 742, 228, 168, '#d6d5cd');
    g.fillStyle = '#23262a';
    g.beginPath();
    g.arc(88, 826, 74, 0, 7);
    g.fill();
    g.strokeStyle = '#aeb0ad';
    g.lineWidth = 3;
    for (let r = 14; r < 76; r += 10) { g.beginPath(); g.arc(88, 826, r, 0, 7); g.stroke(); }
    for (let i = 0; i < 6; i++) { const t = i * Math.PI / 6; g.beginPath(); g.moveTo(88 - Math.cos(t) * 74, 826 - Math.sin(t) * 74); g.lineTo(88 + Math.cos(t) * 74, 826 + Math.sin(t) * 74); g.stroke(); }
    for (let y = 760; y < 900; y += 12) caja(178, y, 46, 5, '#9a9b96');
    // medidor de energía, medidor de gas
    caja(244, 736, 120, 180, '#8d918f');
    caja(252, 744, 104, 164, '#a4a8a5');
    g.fillStyle = '#e6ecee';
    g.beginPath();
    g.arc(304, 800, 38, 0, 7);
    g.fill();
    caja(280, 786, 48, 16, '#15171a');
    caja(276, 860, 56, 30, '#c9a51c');
    caja(368, 736, 150, 180, '#a8a49a');
    caja(376, 744, 134, 164, '#b9b5aa');
    for (let y = 760; y < 896; y += 14) caja(392, y, 102, 6, '#6d6a62');
    caja(410, 806, 66, 34, '#d8a920');
    // nomenclatura
    PLACAS.forEach((t, i) => {
      const x = 522 + i % 4 * 110, y = 736 + (i / 4 | 0) * 60;
      caja(x, y, 108, 56, '#174a2c');
      g.strokeStyle = '#e8eee8';
      g.lineWidth = 3;
      g.strokeRect(x + 4, y + 4, 100, 48);
      g.fillStyle = '#f2f5f0';
      g.font = '700 32px Arial';
      g.fillText(t, x + 54, y + 30, 92);
    });
    // banderolas de doble cara
    BANDEROLAS.forEach((t, i) => {
      const x = 970 + i * 184, f = ['#5b2c14', '#e8a019', '#c3261c', '#173a6e', '#1d5c36'][i];
      caja(x, 736, 180, 180, f);
      g.strokeStyle = '#f4efe2';
      g.lineWidth = 5;
      g.strokeRect(x + 9, 745, 162, 162);
      g.fillStyle = '#f8f3e6';
      g.font = '800 44px Arial';
      g.fillText(t, x + 90, 800, 146);
      g.font = '700 30px Arial';
      g.fillText(['de origen', 'naturales', 'a celular', '24 horas', '→'][i], x + 90, 856, 140);
    });
    // papeles pegados
    ['Se arrienda', 'Abierto', 'Hay almuerzos', 'Se vende'].forEach((t, i) => {
      const x = i * 184, f = ['#e8c21c', '#f1eee4', '#f1eee4', '#d8431f'][i];
      caja(x, 922, 180, 96, f);
      g.fillStyle = i === 3 ? '#fff6ea' : '#1b1a18';
      g.font = '800 30px Arial';
      g.fillText(t, x + 90, 960, 164);
      caja(x + 40, 990, 100, 5, g.fillStyle);
    });
    // aviso del hospital
    caja(738, 922, 656, 96, '#b01a17');
    g.fillStyle = '#fdf8f2';
    g.font = '800 64px Arial';
    g.fillText('Urgencias', 1066, 973, 620);
    // tableros de tiza de los locales de comida (interior() escoge cuál)
    CARTAS.forEach((renglones, i) => {
      const x = 1396 + i * 162;
      caja(x, 922, 162, 96, '#4a2f1c');
      caja(x + 4, 926, 154, 88, '#1d2623');
      g.fillStyle = 'rgba(255,255,255,.05)';
      g.fillRect(x + 20, 940, 100, 50);
      renglones.forEach((r, j) => {
        g.fillStyle = j ? '#e4e2d6' : '#f0cf7a';
        g.font = `${j ? 500 : 700} ${j ? 17 : 19}px "Segoe Print","Comic Sans MS",cursive`;
        g.fillText(r, x + 81, 939 + j * 21, 142);
      });
    });
    const t = new THREE.CanvasTexture(l);
    t.flipY = false;
    t.anisotropy = 8;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  }

  // ---------------------------------------------------------------- mismo azar que el sombreador
  const revuelve = h => {
    h ^= h >>> 15;
    h = Math.imul(h, 2246822519);
    h ^= h >>> 13;
    h = Math.imul(h, 3266489917);
    return ((h ^ h >>> 16) >>> 0) >>> 8;
  };
  const az1 = p => revuelve(Math.imul(Math.round(p), 2654435761) + 374761393 | 0) / 16777216;
  const az2 = (x, y) => revuelve(Math.imul(Math.round(x), 2654435761) ^ Math.imul(Math.round(y), 2246822519)) / 16777216;
  const az3 = (x, y, z) => revuelve(Math.imul(Math.round(x), 2654435761) ^ Math.imul(Math.round(y), 2246822519) ^ Math.imul(Math.round(z), 3266489917)) / 16777216;
  const fr1 = v => v - Math.floor(v);

  // Reparto de vanos de un muro: la misma cuenta que hace muro() en el sombreador. f: familia, S: semilla, N: pisos.
  // pa y pc: altura del andén en los extremos del muro, medida desde el primer piso (corta() la deja como queda en la malla).
  // Los umbrales no son números redondos para que ambos lados no difieran en un empate.
  const corta = v => Math.trunc(v * ESCALA) / ESCALA;
  const esHotel = S => az1(S + 73) < .28;
  function vanoEntrada(pa, pc, nv, z) {
    const d = pc - pa;
    let a = 0, b = nv;
    if (Math.abs(d) > .31) {
      const x = -pa / d * nv, m = .6 * nv / Math.abs(d);
      a = clamp(x - m, 0, nv);
      b = clamp(x + m, 0, nv);
    }
    return Math.min(Math.floor(a + (b - a) * z), nv - 1);
  }
  function vanosDe(f, S, N, largo, frente, pa, pc, hasta) {
    const l = Math.max(corta(largo), .4), azar = az1(S + 3), azar2 = az1(S + 11), sal = [];
    let van = 2.9, an = 1.3, b0 = .95, b1 = 2.2;
    if (f === CASA) an = 1.05 + .5 * azar;
    else if (f === COMERCIO) [van, an, b0, b1] = [3.2, 2, .85, 2.3];
    else if (f === LADRILLO) [van, an, b0, b1] = [3.3, 1.75, .9, 2.25];
    else if (f === OFICINA) [van, an, b0, b1] = azar < .5 ? [1.55, 1.49, .85, 2.45] : [1.55, 1.49, .16, 2.74];
    else if (f === TORRE) [van, an, b0, b1] = esHotel(S) ? [3.5, 1.9, .62, 2.25] : [3, 2.45, .85, 2.35];
    else if (f === BODEGA) [van, an, b0, b1] = [5.5, 3.6, 1.7, 2.35];
    else [van, an, b0, b1] = [2.6, 1.8, 1, 2.35];
    const nv = Math.max(1, Math.floor(l / van + .5017)), a = l / nv;
    an = Math.min(an, a - .06 - (f <= LADRILLO ? .3 : 0));
    const inc = Math.abs(pc - pa) / l, entrada = vanoEntrada(pa, pc, nv, f === CASA ? azar : .5), delBalcon = azar2 < .45 ? Math.floor(az1(S + 29) * nv) : -1;
    const conLocales = f === COMERCIO || (f === LADRILLO || f === TORRE) && az1(S + 67) < .55;
    for (let cx = 0; cx < nv; cx++) {
      const pv = pa + (pc - pa) * (cx + .5) / nv, k = Math.floor(pv / PISO + .5003), u = cx * a; // k: piso que da al andén en este vano
      for (let cy = Math.max(-3, k); cy < Math.min(N, hasta); cy++) {
        const r = az3(cx, cy, S), r2 = fr1(r * 17.31), r3 = fr1(r * 71.7), vuela = frente && cy > 0 && cy * PISO - pv > 2.453;
        let x0 = (a - an) / 2, x1 = (a + an) / 2, y0 = b0, y1 = b1, clase = 0, venta = false, vale = cy * PISO - pv >= -.753, dz = 0, sube = 0;
        const balcon = vuela && (f === LADRILLO && (cx + S) % 3 === 0 && l > 5 || f === CASA && l > 2.61 && cx === delBalcon);
        if (balcon && f === LADRILLO) [x0, x1, y0, y1] = [(a - 2.3) / 2, (a + 2.3) / 2, .08, 2.3];
        else if (balcon) y0 = .08;
        else if (f === CASA && r < .14) vale = false;
        if (f === BODEGA && cy < N - 1.5) vale = false;
        if (frente && cy === k && !(f === TORRE && k > 0)) {
          const entra = cx === entrada;
          venta = conLocales && (f === COMERCIO || !entra);
          let medio = f === CASA ? (entra ? .48 : 1.2) : venta ? a / 2 - .18 : f === OFICINA ? a / 2 : f < BODEGA ? a / 2 - .2 : f === BODEGA ? 1.9 : a / 2 - .12;
          if (f !== CASA) medio = Math.min(medio, .33 / Math.max(inc, .01)); // en cuesta el vano se angosta: el umbral no queda a más de medio metro del andén
          dz = pv - k * PISO + inc * medio * .5; // umbral de este vano sobre el piso k
          if (venta && (medio < .753 || dz < -.903 || dz > (f === COMERCIO ? .953 : .363))) venta = false;
          if (venta && f === COMERCIO) sube = Math.max(dz - .3, 0);
          let v = null;
          if (f === CASA) {
            if (entra) { clase = 1; v = [a / 2 - .48, dz, a / 2 + .48, dz + 2.12]; }
            else if (r2 < .24 && a > 2.5 && dz > -1.003 && dz < .453 && inc < .283) { clase = 2; v = [a / 2 - 1.2, dz, a / 2 + 1.2, clamp(2.3, dz + 2.1, dz + 2.65)]; }
          } else if (venta) { clase = r2 < .20 ? 2 : r2 < .74 ? 4 : 3; v = [a / 2 - medio, dz + .02, a / 2 + medio, 2.26 + sube]; }
          else if (f === COMERCIO) v = null;
          else if (f === OFICINA) { if (dz < .953 && medio > a / 2 - .003) { clase = 3; v = [.03, dz + .02, a - .03, 2.62]; } }
          else if (f < BODEGA) { if (entra && dz < .603) { clase = 3; v = [a / 2 - medio, dz + .02, a / 2 + medio, 2.5]; } }
          else if (f === BODEGA) { if (r2 < .55 && medio > 1.303 && dz > -1.203 && dz < .803) { clase = 2; v = [a / 2 - medio, dz, a / 2 + medio, dz + 3.6]; } }
          else if (entra) { clase = 3; v = [a / 2 - medio, dz + .02, a / 2 + medio, dz + 2.45]; }
          if (v) { [x0, y0, x1, y1] = v; vale = true; }
        }
        if (!vale) continue;
        // bajo: da al andén; umbral y dintel del aviso, desde el primer piso del edificio
        sal.push({ cx, cy, k, clase, venta, balcon, entrada: clase > 0 && cx === entrada, r, r2, r3, a, u, pv, bajo: cy === k, umbral: cy * PISO + dz, aviso: cy * PISO + 2.31 + sube,
          x0: u + Math.max(x0, .04), x1: u + Math.min(x1, a - .04), y0: cy * PISO + y0, y1: cy * PISO + y1 });
      }
    }
    return sal;
  }
  Ciudad.vanosDe = vanosDe;

  // ---------------------------------------------------------------- anillo de detalle a nivel de calle
  // Un solo objeto lleva las celdas cercanas: cada una es una malla (dos si hay edificios dañados) con lo que sobresale
  // de las fachadas y el piso que las une con el andén. Se crean al acercarse y se liberan al alejarse.
  const CELDA_CALLE = 64, RADIO_CALLE = 96;
  class Anillo extends THREE.Object3D {
    constructor(ciudad, crear) {
      super();
      this.isLOD = this.autoUpdate = true;
      this.ciudad = ciudad;
      this.crear = crear;
      this.geometry = {};
      this.celdas = new Map(); // clave: listas de edificios por estado
      this.vivas = new Map();
      this.basura = [];        // geometrías retiradas: se liberan en el cuadro siguiente, cuando ya nadie las dibuja
      this.i = this.j = 1e9;
      // los dañados cuelgan de «antes» y «después»; en grupos aparte para no tocar listas que three.js está recorriendo
      this.antes = new THREE.Group();
      this.despues = new THREE.Group();
    }
    static clave(x, z) { return Math.floor(x / CELDA_CALLE) * 1000 + Math.floor(z / CELDA_CALLE); }
    agrega(b, x, z, grupo) {
      const k = Anillo.clave(x, z);
      let c = this.celdas.get(k);
      if (!c) this.celdas.set(k, c = [[], []]);
      c[grupo].push(b);
    }
    renueva(k) { const v = this.vivas.get(k); if (v) v.vieja = true; }
    update(camara) {
      for (const g of this.basura) g.dispose();
      this.basura.length = 0;
      const p = camara.matrixWorld.elements, x = p[12], z = p[14], ciudad = this.ciudad;
      ciudad.fachadaPlena(x, p[13], z);
      const alcance = RADIO_CALLE * ({ alta: 1.3, media: 1, baja: .28 }[typeof est !== 'undefined' ? est.cal : 'media'] || 1);
      ciudad.U.uAnillo.value = alcance;
      ciudad.U.uFino.value = typeof est !== 'undefined' && est.cal === 'baja' ? 0 : 1;
      const alto = p[13] - ciudad.suelo(x, z);
      const lejos = (k, margen) => {
        const i = Math.round(k / 1000), j = k - i * 1000, x0 = i * CELDA_CALLE, z0 = j * CELDA_CALLE;
        return Math.hypot(Math.max(x0 - x, 0, x - x0 - CELDA_CALLE), Math.max(z0 - z, 0, z - z0 - CELDA_CALLE), Math.max(0, alto - 25)) > alcance * margen;
      };
      for (const [k, v] of this.vivas) if (lejos(k, 1.3)) { this.suelta(v); this.vivas.delete(k); }
      if (alto > alcance + 25) return;
      const t = performance.now();
      if (t - ultimaCreacion < 24) return;
      // la celda que falta y está más cerca
      const n = Math.ceil(alcance / CELDA_CALLE), i0 = Math.floor(x / CELDA_CALLE), j0 = Math.floor(z / CELDA_CALLE);
      let mejor = null, m = 1e9;
      for (let i = i0 - n; i <= i0 + n; i++) for (let j = j0 - n; j <= j0 + n; j++) {
        const k = i * 1000 + j, v = this.vivas.get(k), d = (i - i0) ** 2 + (j - j0) ** 2 + (v ? 40 : 0);
        if (d < m && this.celdas.has(k) && (!v || v.vieja) && !lejos(k, 1)) { m = d; mejor = k; }
      }
      if (mejor === null) return;
      const v = this.vivas.get(mejor);
      if (v) this.suelta(v);
      this.vivas.set(mejor, this.crear(this.celdas.get(mejor)));
      ultimaCreacion = performance.now();
    }
    suelta(v) {
      for (const o of v.partes) { o.removeFromParent(); this.basura.push(o.geometry); }
      if (v.fisica) { const l = this.ciudad.capas.vias, i = l.indexOf(v.fisica); if (i >= 0) l.splice(i, 1); }
    }
  }

  // ---------------------------------------------------------------- detalle a nivel de calle
  // Todo es verosímil y repetible por edificio, no un registro de lo que hay en cada fachada.
  const HIERRO = [[.030, .029, .028], [.40, .39, .37], [.075, .045, .030], [.10, .13, .12]];
  const ROPA = [[.42, .06, .06], [.10, .19, .40], [.62, .61, .58], [.55, .42, .10], [.16, .32, .24], [.30, .14, .30]];
  const MATAS = [[.055, .115, .030], [.040, .085, .035], [.085, .135, .040]];
  const VIA_ANDEN = [2.2, 2.0, 1.5];
  const ESQUINA = 2.4;   // cuánto dobla el piso en una esquina
  const LINDE = 12;      // hasta aquí se une la fachada con el andén; más allá queda una franja propia
  const FACHADA_ANDEN = 5.2; // la misma medida que usa vias.js para llevar el andén hasta la fachada
  const PISO_CALLE = .36; // apenas por debajo del andén (.40), que lo tapa donde se juntan

  // Marco de trabajo sobre un muro: (u, y, d) = a lo largo, altura sobre el primer piso, distancia hacia la calle
  class Muro {
    constructor(M, e, i) {
      const { q, m } = e, a = q[i], c = q[(i + 1) % m], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1;
      Object.assign(this, { M, e, i, a, l, ux: dx / l, uz: dz / l, nx: dz / l, nz: -dx / l, g0: e.g0, S: e.semilla, dano: e.dano });
      this.pa = e.g[i];
      this.pc = e.g[(i + 1) % m];
    }
    x(u, d) { return this.a[0] + this.ux * u + this.nx * d; }
    z(u, d) { return this.a[1] + this.uz * u + this.nz * d; }
    piso(u) { return this.pa + (this.pc - this.pa) * clamp(u / this.l, 0, 1) - this.g0; }
    vanos(frente, hasta) { const e = this.e; return vanosDe(e.fam, e.semilla, e.L, this.l, frente, corta(this.pa - e.g0), corta(this.pc - e.g0), hasta); }
    tinta(c, k = 1) { this.M.color(c[0] * k, c[1] * k, c[2] * k, this.dano); return this; }
    sup(familia, marca = 0, op = 0) { this.M.sup(this.S, familia, marca, op); return this; }
    caja(u, y0, y1, medio, d0, d1, fondo = true) {
      const d = (d0 + d1) / 2;
      this.M.caja(this.x(u, d), this.z(u, d), this.ux, this.uz, medio, (d1 - d0) / 2, this.g0 + y0, this.g0 + y1, fondo);
      return this;
    }
    // lámina paralela al muro; q: recuadro del atlas en decenas de píxel [x, y, ancho, alto]. Visto desde la calle, u crece hacia la izquierda.
    lamina(u0, u1, y0, y1, d, q) {
      const M = this.M, g = this.g0, { nx, nz } = this, w = u1 - u0, h = y1 - y0;
      const o = q ? M.v(this.x(u0, d), g + y0, this.z(u0, d), nx, 0, nz, q[0] + q[2], 0, q[1] + q[3], 1) : M.v(this.x(u0, d), g + y0, this.z(u0, d), nx, 0, nz, 0, w, 0, h);
      if (q) {
        M.v(this.x(u1, d), g + y0, this.z(u1, d), nx, 0, nz, q[0], 0, q[1] + q[3], 1);
        M.v(this.x(u1, d), g + y1, this.z(u1, d), nx, 0, nz, q[0], 0, q[1], 1);
        M.v(this.x(u0, d), g + y1, this.z(u0, d), nx, 0, nz, q[0] + q[2], 0, q[1], 1);
      } else {
        M.v(this.x(u1, d), g + y0, this.z(u1, d), nx, 0, nz, w, w, 0, h);
        M.v(this.x(u1, d), g + y1, this.z(u1, d), nx, 0, nz, w, w, h, h);
        M.v(this.x(u0, d), g + y1, this.z(u0, d), nx, 0, nz, 0, w, h, h);
      }
      M.cuad(o);
      return this;
    }
    // lámina perpendicular al muro, vista por sus dos caras
    canto(u, y0, y1, d0, d1, q) {
      const M = this.M, g = this.g0, w = d1 - d0, h = y1 - y0;
      for (const s of [1, -1]) {
        const nx = this.ux * s, nz = this.uz * s, [p, r] = s > 0 ? [d0, d1] : [d1, d0]; // el texto se lee bien por ambas caras
        const c = (d, y, a, b) => q ? M.v(this.x(u, d), g + y, this.z(u, d), nx, 0, nz, q[0] + a * q[2], 0, q[1] + (1 - b) * q[3], 1) : M.v(this.x(u, d), g + y, this.z(u, d), nx, 0, nz, a * w, w, b * h, h);
        const o = c(p, y0, 0, 0);
        c(r, y0, 1, 0);
        c(r, y1, 1, 1);
        c(p, y1, 0, 1);
        M.cuad(o);
      }
      return this;
    }
    // cara horizontal; arriba: 1 mira al cielo, -1 al piso
    placa(u0, u1, d0, d1, y, arriba) {
      const M = this.M, h = this.g0 + y;
      M.plano([this.x(u0, d0), h, this.z(u0, d0), this.x(u1, d0), h, this.z(u1, d0), this.x(u1, d1), h, this.z(u1, d1), this.x(u0, d1), h, this.z(u0, d1)], 0, arriba, 0, u1 - u0, d1 - d0);
      return this;
    }
    // mata: dos láminas de hojas cruzadas y una inclinada hacia la calle
    mata(u, y, d, ancho, alto, flor = 0) {
      const M = this.M, g = this.g0, r = ancho / 2;
      M.sup(this.S + (u * 7 | 0) & 255, MATA, flor, 0);
      for (const [ex, ez] of [[this.ux, this.uz], [this.ux * .5 + this.nx * .86, this.uz * .5 + this.nz * .86], [this.ux * .5 - this.nx * .86, this.uz * .5 - this.nz * .86]]) {
        const x = this.x(u, d), z = this.z(u, d), w = ancho;
        for (const s of [1, -1]) {
          const nx = -ez * s * .6, nz = ex * s * .6, o = M.v(x - ex * r, g + y, z - ez * r, nx, .8, nz, 0, w, 0, alto);
          M.v(x + ex * r, g + y, z + ez * r, nx, .8, nz, w, w, 0, alto);
          M.v(x + ex * r, g + y + alto, z + ez * r, nx, .8, nz, w, w, alto, alto);
          M.v(x - ex * r, g + y + alto, z - ez * r, nx, .8, nz, 0, w, alto, alto);
          M.cuad(o);
        }
      }
      return this;
    }
    maceta(u, y, d, r, alto, flor) {
      this.tinta(this.S & 1 ? [.33, .125, .065] : [.42, .40, .37]).sup(OBJETO).caja(u, y, y + r * 1.5, r, d - r, d + r, false);
      return this.tinta(MATAS[this.S % 3]).mata(u, y + r * 1.4, d, r * 3.4, alto, flor);
    }
  }

  // ---------------------------------------------------------------- paletas (albedo lineal)
  const FACHADAS = [
    [.66, .64, .59], [.66, .64, .59], [.60, .55, .46], [.60, .55, .46], [.58, .50, .36], [.55, .43, .24], [.52, .37, .27], [.43, .47, .38],
    [.40, .48, .50], [.45, .44, .42], [.50, .45, .38], [.38, .20, .13], [.60, .58, .54], [.54, .49, .42], [.24, .32, .38], [.58, .47, .22]];
  const LADRILLOS = [[.43, .235, .145], [.39, .20, .12], [.46, .285, .185], [.41, .25, .165]];
  const TORRES = [[.62, .61, .58], [.56, .53, .47], [.50, .50, .49], [.60, .56, .48]];
  const lineal = Float32Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 2.2));
  const E = { q: [], g: [], toca: [] }; // edificio en curso, se reutiliza

  mezcla(class {
    // Verdadero si el navegador ya terminó de compilar los sombreadores de ese material
    compilado(m) {
      const gl = ren.getContext(), ext = gl.getExtension('KHR_parallel_shader_compile'), p = [...(ren.properties.get(m).programs?.values() || [])];
      return p.length > 0 && (!ext || p.every(q => gl.getProgramParameter(q.program, ext.COMPLETION_STATUS_KHR)));
    }
    // opciones: nuevo = recién reconstruido; obra = textura con el avance por edificio
    // Las fachadas tienen dos sombreadores: uno corto para la carga y lo lejano, y el completo, con interiores y relieve,
    // para lo que está a menos de unas cuadras. El completo entra cuando el navegador ya lo tiene compilado; en calidad baja no se usa.
    fachadaPlena(x, y, z) {
      const F = this.fachadas, ahora = performance.now();
      if (!F || !this.progCerca || ahora < F.desde) return;
      if (est.cal === 'baja') {
        if (F.corte) { for (const { o, i } of F.mallas) { o.material = F.leve[i]; this.tapaFachada(o, false); } F.corte = 0; }
        if (F.salas) { for (const s of this.salas) this.salasHitos(s, false); F.salas = 0; }
        return;
      }
      if (!F.pedida) { // se subió la calidad durante la visita; compilar en medio de un cuadro lo rompe, así que espera a que termine
        F.pedida = true; F.desde = ahora + 250;
        setTimeout(() => {
          const cerca = this.porCompilar, prog = this.progCerca;
          this.porCompilar = [...F.plena, this.matPrevia, ...this.salas.map(s => s.lista)].map(m => [m]); this.precompilaCerca();
          this.porCompilar = cerca; this.progCerca = new Set([...prog, ...this.progCerca]);
        });
        return;
      }
      const lista = m => this.compilado(m);
      if (!F.mallas) {
        if (!lista(F.plena[0])) { F.desde = ahora + 600; return; } // preguntar también cuesta: detiene el cuadro mientras la tarjeta responde
        F.mallas = this.capas.edificios.filter(o => F.leve.includes(o.material)).map(o => {
          if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
          return { o, i: F.leve.indexOf(o.material), c: o.geometry.boundingSphere };
        });
      }
      const corte = est.cal === 'alta' ? 600 : 150; // en media, el detalle ya se está desvaneciendo a esa distancia
      F.activos ||= 0;
      const falta = F.activos < F.plena.length, entra = falta && lista(F.plena[F.activos]);
      if (falta) F.desde = ahora + 500; // el primer uso de cada sombreador cuesta: entran de a uno, cada cual apenas está listo
      else if ((F.salas ||= 0) < this.salas.length) { if (this.salasHitos(this.salas[F.salas], true)) F.salas++; F.desde = ahora + 500; }
      if (!entra && corte === F.corte && Math.hypot(x - F.x, y - F.y, z - F.z) < 20) return;
      if (entra) F.activos++;
      Object.assign(F, { corte, x, y, z });
      for (const { o, i, c } of F.mallas) {
        const lejos = Math.hypot(c.center.x - x, c.center.y - y, c.center.z - z) - c.radius > corte;
        const plena = !lejos && i < F.activos;
        o.material = (plena ? F.plena : F.leve)[i];
        this.tapaFachada(o, plena);
      }
    }
    // El sombreador completo es caro y en una calle hay muchas fachadas, una detrás de otra. Antes de pintarlas se
    // anota solo su profundidad; así se calcula una vez cada píxel y la imagen queda igual.
    tapaFachada(o, si) {
      o.renderOrder = si ? .4 : .5;
      if (si && !o.previa) {
        o.previa = new THREE.Mesh(o.geometry, this.matPrevia);
        o.previa.matrixAutoUpdate = false;
        o.previa.renderOrder = -.5;
        o.add(o.previa);
        o.updateMatrixWorld(true);
      }
      if (o.previa) { o.previa.geometry = o.geometry; o.previa.visible = si; }
    }
    matEdificio(dano, detalle, opciones = {}) {
      const obra = opciones.obra, mat = new THREE.MeshStandardMaterial({ side: obra ? THREE.DoubleSide : THREE.FrontSide, alphaToCoverage: !!detalle });
      mat.defines = { ...mat.defines, ...(dano ? { DANO: '' } : {}), ...(detalle ? { DETALLE: '' } : {}), ...(obra ? { OBRA: '' } : {}), ...(opciones.leve ? { LEVE: '' } : {}) };
      mat.onBeforeCompile = s => { Object.assign(s.uniforms, { uNoche: this.U.uNoche, uMojado: this.U.uMojado, uSol: this.U.uSol, uTinte: this.U.uTinte, uRuido: this.U.uRuido, uAvisos: this.U.uAvisos, uFino: this.U.uFino, uAnillo: this.U.uAnillo, uNuevo: { value: opciones.nuevo ? 1 : 0 } }); if (obra) Object.assign(s.uniforms, { uObra: obra, uTrama: opciones.trama }); intercala(s, detalle); };
      mat.customProgramCacheKey = () => 'edificio' + !!dano + !!detalle + !!obra + !!opciones.leve;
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
        const hospital = area > 250 && Math.hypot(cx - HOSPITAL[0], cz - HOSPITAL[1]) < 75;
        let f = CASA;
        if (area > 450 && L <= 3) f = centro ? COMERCIO : a1 < .72 ? BODEGA : INSTITUCION;
        else if (L >= 5) f = a1 < .36 ? LADRILLO : a1 < (centro ? .62 : .42) ? OFICINA : TORRE;
        else if (L >= 3) f = a1 < .36 ? LADRILLO : a1 < (rc <= 2 || centro ? .78 : .46) ? COMERCIO : CASA;
        else f = a1 < (centro ? .55 : rc <= 1 ? .48 : rc <= 2 ? .22 : .05) ? COMERCIO : CASA;
        if (hospital) { // conjunto del Hospital San Jorge: bloques claros de uso institucional
          f = INSTITUCION;
          if (this.hospital === undefined || area > this.areaEd[this.hospital]) this.hospital = b;
        }
        this.familia[b] = f;
        const calor = tc[b * 3] - tc[b * 3 + 2], brillo = (tc[b * 3] + tc[b * 3 + 1] + tc[b * 3 + 2]) / 3;
        let t;
        if (hospital || L >= 5 || (L >= 4 && a2 < .7)) t = TERRAZA;
        else if (area > 420) t = calor > 26 && a2 < .6 ? TEJA : f === COMERCIO && a2 < .3 ? TERRAZA : NAVE;
        else if (a2 < (L === 1 ? .06 : .15) + (f === COMERCIO ? .14 : 0) + (L === 3 ? .14 : 0)) t = TERRAZA;
        else if (a3 * .45 + barrio * .55 < clamp(.30 + (calor - 12) / 34, .10, .86)) t = TEJA;
        else t = a1 * .5 + a2 * .5 < .38 + (brillo > 185 ? .25 : 0) ? ZINC : FIBROCEMENTO;
        this.tipoTecho[b] = t;
      }
    }

    // Edificios pegados a un puente: no tienen andén a nivel del terreno, así que su primer piso no se levanta.
    // Si subieran, el techo de una casa quedaría a la altura del tablero y andar.js lo tomaría como un muro.
    marcaPuentes() {
      const pegado = this.juntoPuente = new Uint8Array(this.m.nb), { co, ini, nv } = this;
      const aTramo = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z); };
      for (const r of this.V) if (r.br) for (let i = 1; i < r.p.length; i++) {
        const a = r.p[i - 1], c = r.p[i], R = r.w / 2 + 3;
        for (let u = Math.floor((Math.min(a[0], c[0]) - R) / 40); u <= Math.floor((Math.max(a[0], c[0]) + R) / 40); u++) for (let v = Math.floor((Math.min(a[1], c[1]) - R) / 40); v <= Math.floor((Math.max(a[1], c[1]) + R) / 40); v++) for (const b of this.cel.get(u * 1000 + v) || []) {
          if (pegado[b]) continue;
          const q = []; for (let k = ini[b]; k < ini[b] + nv[b]; k++) q.push([co[k * 2] / 5, co[k * 2 + 1] / 5]);
          // vértices de la huella contra el eje, y extremos del eje contra los lados de la huella
          if (q.some((p, k) => { const o = q[(k + 1) % q.length]; return aTramo(p[0], p[1], a, c) < R || aTramo(a[0], a[1], p, o) < R || aTramo(c[0], c[1], p, o) < R; })) pegado[b] = 1;
        }
      }
    }
    // Deja en E la huella, las cotas y la forma de cubierta del edificio b
    leeEdificio(b) {
      const { ini, nv, co, contacto } = this, m = nv[b], k = ini[b], e = E; e.b = b; e.m = m; e.q.length = e.g.length = e.toca.length = m;
      let cx = 0, cz = 0, mx = -1e9;
      for (let i = 0; i < m; i++) { const x = co[(k + i) * 2] / 5, z = co[(k + i) * 2 + 1] / 5; e.q[i] = [x, z]; cx += x / m; cz += z / m; const g = this.suelo(x, z) + (this.juntoPuente[b] ? 0 : ANDEN_ED); e.g[i] = g; mx = Math.max(mx, g); e.toca[i] = contacto[k + i]; }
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
      else if (t === ZINC) c = e.s2 < .10 ? [.10, .20, .15] : e.s2 < .18 ? [.155, .082, .062] : /* óxido: el rojo vivo queda solo para lo colapsado */ [gris * .66, gris * .68, gris * .70];
      else if (t === TERRAZA) c = [r * .55, g * .54, b * .53];
      else c = e.s2 < .10 ? [.13, .22, .29] : [gris * .78 + r * .05, gris * .80 + g * .03, gris * .83];
      const tope = Math.min(1, .46 / (Math.max(...c) * v)); // las cubiertas viejas nunca llegan a blanco puro
      M.color(c[0] * v * tope, c[1] * v * tope, c[2] * v * tope, e.dano);
    }
    colorMuro(M, e) {
      if (e.fam === INSTITUCION && Math.hypot(e.cx - HOSPITAL[0], e.cz - HOSPITAL[1]) < 75) { M.color(.60, .60, .565, e.dano); return; }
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
        const marca = PENDIENTE | (e.toca[i] && L < 7 ? CIEGO : 0) | (ladosFrente(i) && !e.toca[i] ? FRENTE : 0);
        const esquina = (p, y, fin) => { M.sup(S, e.fam, marca | fin, L); return M.v(p[0], y, p[1], nx, 0, nz, ga - g0, l, y - g0, gc - g0); };
        const o = esquina(a, ga - 1.4, 0);
        esquina(c, gc - 1.4, FIN);
        esquina(c, y1, FIN);
        esquina(a, y1, 0);
        M.cuad(o);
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

    // Casetas de la cubierta (escalera, ascensor, cuarto de máquinas): [u, v, medio ancho, medio fondo, base, tope], con u a lo largo
    // del frente y v hacia la calle, desde el centro. Dónde van, cuántas son y qué proporción tienen cambia con la semilla.
    casetas(e) {
      const S = e.semilla, w = new Muro(null, e, e.fr), R = Math.sqrt(e.area), z = az1(S + 81), sal = [];
      const cabe = (u, v, a, f) => [[-a, -f], [a, -f], [a, f], [-a, f], [0, 0]].every(([i, j]) => this.enPoli(e.cx + w.ux * (u + i) + w.nx * (v + j), e.cz + w.uz * (u + i) + w.nz * (v + j), e.b));
      const pon = (u, v, a, f, alto) => { // se arrima al centro hasta que quepa entera
        for (let k = 1; k > -.1; k -= .125) if (cabe(u * k, v * k, a, f)) { sal.push([u * k, v * k, a, f, 0, alto]); return true; }
        return false;
      };
      const lu = az1(S + 83) < .5 ? -1 : 1, lv = az1(S + 85) < .28 ? 1 : -1, q = az1(S + 87), a = 1.25 + R * (.05 + .07 * q), f = 1.25 + R * (.05 + .07 * (1 - q)), alto = 2.5 + 1.2 * az1(S + 89);
      if (!pon(lu * R * .46, lv * R * .46 * az1(S + 91), a, f, alto) && !pon(0, 0, 1.3, 1.3, alto)) return { lista: sal, tipo: 0, w };
      const [u, v, a0, f0] = sal[0], tipo = z < .28 ? 0 : z < .54 ? 1 : z < .80 ? 2 : 3;
      if (tipo === 1) sal.push([u - lu * a0 * .4, v, a0 * .5, f0 * .8, alto, alto + 1.2 + q]); // sobrepaso del ascensor
      if (tipo === 2) pon(-lu * R * .42, -lv * R * .34, 1.2 + R * .035, 1.2 + R * .05, 2.4 + .5 * q);
      return { lista: sal, tipo, w };
    }
    remateAlto(M, e, y) {
      if (e.area < 70) return;
      const S = e.semilla, { lista, tipo, w } = this.casetas(e), enX = (u, v) => [e.cx + w.ux * u + w.nx * v, e.cz + w.uz * u + w.nz * v];
      const caja = (u, v, a, f, y0, y1, fondo) => M.caja(...enX(u, v), w.ux, w.uz, a, f, y + y0, y + y1, fondo);
      const gris = .34 + e.s1 * .18, pintada = az1(S + 93) < .5;
      for (const [u, v, a, f, y0, y1] of lista) {
        if (pintada) this.colorMuro(M, e); else M.color(gris, gris * .97, gris * .92, e.dano);
        M.sup(S, LISO, 0, 0);
        caja(u, v, a, f, y0, y1);
        M.color(gris * .8, gris * .78, gris * .74, e.dano); // placa de la caseta, con vuelo
        caja(u, v, a + .18, f + .18, y1, y1 + .14, true);
      }
      if (tipo === 3 && lista.length) { // cubierta liviana de la zona de ropas, junto a la caseta
        const [u, v, a, f] = lista[0], s = u > 0 ? -1 : 1, largo = Math.min(1.6 + Math.sqrt(e.area) * .14, 4.2), c = u + s * (a + largo + .1), [px, pz] = enX(c + s * largo, v);
        if (this.enPoli(px, pz, e.b) && this.enPoli(...enX(c + s * largo, v + f), e.b) && this.enPoli(...enX(c + s * largo, v - f), e.b)) {
          M.color(...(S & 1 ? [.40, .41, .41] : [.27, .10, .07]), e.dano);
          M.sup(S, ZINC, 0, 0);
          const A0 = enX(c - largo, v - f), B0 = enX(c + largo, v - f), B1 = enX(c + largo, v + f), A1 = enX(c - largo, v + f), h0 = y + 2.45, h1 = y + 2.15;
          for (const n of [1, -1]) M.plano([A0[0], h0, A0[1], B0[0], h1, B0[1], B1[0], h1, B1[1], A1[0], h0, A1[1]], 0, n, 0, largo * 2, f * 2);
          M.color(.20, .20, .19, e.dano);
          M.sup(S, OBJETO, 0, 0);
          for (const k of [-1, 1]) caja(c + s * (largo - .1), v + k * (f - .1), .04, .04, 0, 2.17);
        }
      }
      // equipos y casetas sobre cubiertas extensas
      const n = Math.min(14, Math.floor(e.area / 420) - 1), R = Math.sqrt(e.area) * .62;
      for (let i = 0; i < n; i++) {
        const s = e.b * 1.7 + i * 9.1, u = (rnd(s) - .5) * 2 * R, v = (rnd(s + 1) - .5) * 2 * R, [x, z] = enX(u, v);
        if (lista.some(c => Math.abs(u - c[0]) < c[2] + 2.9 && Math.abs(v - c[1]) < c[3] + 2.9) || !this.enPoli(x + 3, z + 3, e.b) || !this.enPoli(x - 3, z - 3, e.b)) continue;
        const g = .22 + rnd(s + 2) * .22;
        M.color(g, g, g * .98, e.dano);
        M.sup(S, LISO, 0, 0);
        caja(u, v, .8 + rnd(s + 3) * 2, .7 + rnd(s + 4) * 1.2, 0, .9 + rnd(s + 5) * 1.3);
      }
    }

    losas(M, e) { // vuelos de placa en torres y balcones en edificios de apartamentos
      const { q, m, L, g0, semilla: S } = e; if (e.fam !== TORRE && e.fam !== LADRILLO || e.fam === TORRE && esHotel(e.semilla)) return;
      for (let i = 0; i < m; i++) {
        const a = q[i], c = q[(i + 1) % m], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz); if (e.toca[i] || l < 5) continue; const ux = dx / l, uz = dz / l, nx = uz, nz = -ux;
        const balcones = e.fam === LADRILLO ? new Muro(M, e, i).vanos(true, L).filter(v => v.balcon) : [];
        for (let p = 1; p < L; p++) {
          const y = g0 + p * PISO;
          if (e.fam === TORRE) { // antepecho corrido: frente, tapa y cara inferior
            this.colorMuro(M, e); M.sup(S, LISO, 0, 0); const vu = .38, X = [a[0] - ux * vu, c[0] + ux * vu], Z = [a[1] - uz * vu, c[1] + uz * vu], fx = nx * vu, fz = nz * vu, y0 = y - .22, y1 = y + .62;
            M.plano([X[0] + fx, y0, Z[0] + fz, X[1] + fx, y0, Z[1] + fz, X[1] + fx, y1, Z[1] + fz, X[0] + fx, y1, Z[0] + fz], nx, 0, nz, l, y1 - y0);
            for (const [h, s] of [[y1, 1], [y0, -1]]) M.plano([X[0] + fx, h, Z[0] + fz, X[1] + fx, h, Z[1] + fz, X[1], h, Z[1], X[0], h, Z[0]], 0, s, 0, l, vu);
          }
          else for (const { cy, u, a: w } of balcones) if (cy === p) {
            const t = u + w / 2, x = a[0] + ux * t + nx * .6, z = a[1] + uz * t + nz * .6, an = Math.min(w, 2.7) / 2;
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
        if (L > 6) this.remateTorre(M, e, y);
      } else if (e.forma === 'ele') { this.faldones(M, e, e.quad, null, false, true); this.faldones(M, e, e.quad2, null, false, true); }
      else if (e.techo === NAVE) this.naves(M, e, true);
      else this.faldones(M, e, e.quad, e.idx, e.forma === 'cuatro', true);
      // balcones con baranda de casas y edificios de ladrillo de 3 y 4 pisos, y toldos de los locales
      if (L > 4 || L < 2 && e.fam !== COMERCIO) return;
      for (let i = 0; i < m; i++) {
        if (e.toca[i] || i !== fr && (e.fam !== LADRILLO || L < 3)) continue;
        const w = new Muro(M, e, i);
        if (w.l < 2.6) continue;
        if (e.fam === CASA || e.fam === LADRILLO) for (const v of w.vanos(true, L)) if (v.balcon) this.balconLiviano(w, v);
        if (e.fam === COMERCIO) for (const v of w.vanos(true, L)) if (v.venta && v.umbral - v.cy * PISO < .15 && rnd(b * 3 + v.cx * 7.7) < .42) this.toldo(w, v, rnd(b + v.cx * 1.3), rnd(b + v.cx * 4.1) < .45);
      }
    }
    balconLiviano(w, v) {
      const M = w.M, S = w.S, u = v.u + v.a / 2, y = v.cy * PISO, an = Math.min(v.a - .1, 2.7) / 2;
      w.tinta([.50, .47, .42]).sup(LISO).caja(u, y - .14, y + .02, an, 0, .9);
      w.tinta(S & 1 ? [.05, .05, .05] : [.50, .49, .47]).sup(BARANDA);
      const g = w.g0, y0 = g + y + .02, y1 = g + y + 1.02;
      for (const s of [1, -1]) {
        M.plano([w.x(u - an, .88), y0, w.z(u - an, .88), w.x(u + an, .88), y0, w.z(u + an, .88), w.x(u + an, .88), y1, w.z(u + an, .88), w.x(u - an, .88), y1, w.z(u - an, .88)], w.nx * s, 0, w.nz * s, an * 2, 1);
        for (const d of [-an, an]) M.plano([w.x(u + d, .88), y0, w.z(u + d, .88), w.x(u + d, .02), y0, w.z(u + d, .02), w.x(u + d, .02), y1, w.z(u + d, .02), w.x(u + d, .88), y1, w.z(u + d, .88)], w.ux * s, 0, w.uz * s, .86, 1);
      }
    }
    toldo(w, v, tono, rayas) {
      const M = w.M, u0 = v.u + .12, u1 = v.u + v.a - .12, y = w.g0 + v.cy * PISO + 2.36, f = 1.15, { nx, nz } = w;
      const colores = [[.33, .06, .05], [.06, .16, .11], [.07, .12, .24], [.45, .40, .31], [.40, .25, .07], [.30, .30, .29]];
      const P = (u, d, h) => [w.x(u, d), y - h, w.z(u, d)];
      w.tinta(colores[tono * 6 | 0]).sup(TELA, 1, rayas ? 1 : 0);
      for (const s of [1, -1]) {
        M.plano([...P(u0, f, .32), ...P(u1, f, .32), ...P(u1, 0, 0), ...P(u0, 0, 0)], nx * .27 * s, .96 * s, nz * .27 * s, u1 - u0, f);
        M.plano([...P(u0, f, .50), ...P(u1, f, .50), ...P(u1, f, .32), ...P(u0, f, .32)], nx * s, 0, nz * s, u1 - u0, .18);
      }
    }

    // Cubierta de las torres: mástil, equipos de aire de las oficinas, barandas y letrero de los hoteles
    remateTorre(M, e, y) {
      const S = e.semilla, w = new Muro(M, e, e.fr), alto = y - e.g0, lista = e.area < 70 ? [] : this.casetas(e).lista, R = Math.sqrt(e.area);
      const caja = (u, v, a, f, y0, y1) => M.caja(e.cx + w.ux * u + w.nx * v, e.cz + w.uz * u + w.nz * v, w.ux, w.uz, a, f, y + y0, y + y1, true);
      const libre = (u, v) => this.enPoli(e.cx + w.ux * (u + 1) + w.nx * (v + 1), e.cz + w.uz * (u + 1) + w.nz * (v + 1), e.b) && this.enPoli(e.cx + w.ux * (u - 1) + w.nx * (v - 1), e.cz + w.uz * (u - 1) + w.nz * (v - 1), e.b) && !lista.some(c => Math.abs(u - c[0]) < c[2] + 1.1 && Math.abs(v - c[1]) < c[3] + .9);
      M.color(.34, .345, .35, e.dano);
      M.sup(S, OBJETO, 0, 0);
      const h = 3 + 6 * az1(S + 75);
      if (az1(S + 77) < .6 && lista.length) { // mástil sobre la caseta
        const [u, v, a, f, , y1] = lista[lista.length - 1], b = y1 + .14, x = u + a * .5, z = v - f * .4;
        caja(x, z, .05, .05, b, b + h);
        for (const k of [.45, .75]) caja(x, z, .35, .012, b + h * k, b + .03 + h * k);
      }
      if (e.fam === OFICINA) for (let i = 0; i < 3; i++) { // unidades de aire, con rejilla y ductos
        const u = (i - 1) * 2.4 + (az1(S + 79) - .5) * R * .4, v = R * .22;
        if (!libre(u, v)) continue;
        M.color(.46, .47, .47, e.dano);
        M.sup(S, OBJETO, 0, 0);
        caja(u, v, .95, .75, .25, 1.75);
        M.color(.10, .10, .10, e.dano);
        caja(u, v, .72, .77, .6, 1.45);
        caja(u, v, .6, .5, 1.75, 1.8);
      }
      if (e.fam === TORRE && esHotel(S) && w.l > 6) {
        const u = S & 1 ? .35 : w.l - .35;
        w.tinta([.10, .10, .10]).sup(OBJETO).caja(u, alto - 3.9, alto - 1.3, .09, 0, 2.7);
        w.sup(ROTULO, 1).canto(u + .1, alto - 3.85, alto - 1.35, .1, 2.6, [97 + 3 * 18.4, 73.6, 18, 18]);
        w.canto(u - .1, alto - 3.85, alto - 1.35, .1, 2.6, [97 + 3 * 18.4, 73.6, 18, 18]);
      }
    }

    // ¿Hay cerca un punto de misión que deba quedar despejado?
    reservado(x, z) {
      if (!this.puntosJuego) this.puntosJuego = typeof MISIONES === 'undefined' ? [] : MISIONES.flatMap(m => [m.en, ...(m.pasos || []).flatMap(p => p.puntos || [])]).filter(p => Array.isArray(p) && Number.isFinite(p[0]));
      return this.puntosJuego.some(p => Math.abs(p[0] - x) < 9 && Math.abs(p[1] - z) < 9);
    }

    // Distancia desde cada punto del muro hasta el borde exterior del andén, siguiendo la normal.
    // junto: la fachada está tan cerca del sardinel que el andén de vias.js llega hasta ella.
    lindero(w) {
      if (!this.red?.rej) return null;
      const { e, i } = w, n = clamp(Math.ceil(w.l / 3), 1, 24), sal = [], us = Array.from({ length: n + 1 }, (_, k) => w.l * k / n);
      // en las esquinas sin vecino el piso sigue un poco más, para no dejar tierra entre las dos aceras
      const libre = u => [.6, 1.6].every(d => this.edificioEn(w.x(u, d), w.z(u, d)) < 0);
      if (!e.toca[(i + e.m - 1) % e.m] && libre(-ESQUINA)) us.unshift(-ESQUINA);
      if (!e.toca[(i + 1) % e.m] && libre(w.l + ESQUINA)) us.push(w.l + ESQUINA);
      let alguno = false;
      for (const u of us) {
        const x = w.x(u, 0), z = w.z(u, 0), v = this.viaMasCercana(x, z, 1, true);
        let t = 0, junto = false;
        if (v) {
          const lado = Math.sign(v.lado) || 1, cos = -(w.nx * -v.tz + w.nz * v.tx) * lado; // cuánto se acerca a la vía al avanzar
          const borde = v.w / 2 + VIA_ANDEN[Math.min(this.red.cl[v.e], 2)];
          if (cos > .4) t = Math.max(0, (v.d - borde) / cos);
          junto = v.d - v.w / 2 <= FACHADA_ANDEN;
        }
        const lejos = t > LINDE;
        if (lejos) t = 2.2;
        const tope = t;
        for (let s = .5; s <= tope; s += .5) if (this.edificioEn(w.x(u, s), w.z(u, s)) >= 0) { t = Math.max(0, s - .7); break; }
        if (t > .04) alguno = true;
        sal.push({ u, t, lejos, junto, libre: t === tope });
      }
      return alguno ? sal : null;
    }

    // Piso entre la fachada y el andén, con su clase: concreto, tableta, prado o adoquín
    pisoFachada(w, borde, clase, Q, alza = 0) {
      const M = w.M, tinte = borde.some(p => p.junto) ? 0 : (w.e.b % 5) * .007 + w.i % 3 * .002 + alza;
      M.color(.3, .3, .3, 0);
      M.sup(w.S, SUELO, clase, 0);
      const fila = (p, k, n) => { // k de 0 (muro) a 1 (andén)
        const t = p.t > .04 ? p.t + (p.lejos ? 0 : .35) : 0, d = -.06 + (t + .06) * k / n, x = w.x(p.u, d), z = w.z(p.u, d);
        const y = this.suelo(x, z) + PISO_CALLE + tinte;
        if (Q) Q.P.push(x, y, z);
        return M.v(x, y, z, 0, 1, 0, p.u, Math.max(d, 0), d, 1);
      };
      for (let i = 1; i < borde.length; i++) {
        const a = borde[i - 1], b = borde[i], ancho = Math.max(a.t, b.t);
        if (ancho < .04) continue;
        const n = Math.max(1, Math.ceil(ancho / 3)), o = M.n, base = Q ? Q.P.length / 3 : 0;
        for (let k = 0; k <= n; k++) { fila(a, k, n); fila(b, k, n); }
        for (let k = 0; k < n; k++) {
          const j = k * 2;
          M.t(o + j, o + j + 1, o + j + 3);
          M.t(o + j, o + j + 3, o + j + 2);
          if (Q) Q.I.push(base + j, base + j + 1, base + j + 3, base + j, base + j + 3, base + j + 2);
        }
      }
    }

    // Murete, reja y matas en el borde del antejardín, con paso libre frente a la puerta
    cercaAntejardin(w, borde, pasos, Q) {
      const reja = az1(w.S + 37) < .55, color = HIERRO[az1(w.S + 23) * 4 | 0], alto = .34 + .16 * az1(w.S + 39);
      const puntos = borde.filter(p => p.libre && !p.lejos && p.t > 1.5 && p.u >= 0 && p.u <= w.l);
      if (puntos.length < 2) return;
      const linea = u => { let i = 1; while (i < borde.length - 1 && borde[i].u < u) i++; const a = borde[i - 1], b = borde[i]; return a.t + (b.t - a.t) * clamp((u - a.u) / (b.u - a.u || 1), 0, 1) - .10; };
      const cortes = pasos.map(([u, m]) => [u - m, u + m]).sort((a, b) => a[0] - b[0]), tramos = [];
      let u0 = puntos[0].u + .08;
      const fin = puntos[puntos.length - 1].u - .08;
      for (const [a, b] of cortes) { if (a - u0 > .4) tramos.push([u0, a]); u0 = Math.max(u0, b); }
      if (fin - u0 > .4) tramos.push([u0, fin]);
      const M = w.M;
      for (const [a, b] of tramos) {
        const n = Math.ceil((b - a) / 3);
        for (let k = 0; k < n; k++) {
          const p = a + (b - a) * k / n, q = a + (b - a) * (k + 1) / n, dp = linea(p), dq = linea(q);
          const x0 = w.x(p, dp), z0 = w.z(p, dp), x1 = w.x(q, dq), z1 = w.z(q, dq), L = Math.hypot(x1 - x0, z1 - z0) || 1, ux = (x1 - x0) / L, uz = (z1 - z0) / L;
          const y = Math.min(this.suelo(x0, z0), this.suelo(x1, z1)) + PISO_CALLE;
          this.colorMuro(M, w.e);
          M.sup(w.S, LISO, 0, 0);
          M.caja((x0 + x1) / 2, (z0 + z1) / 2, ux, uz, L / 2, .07, y - .3, y + alto);
          if (reja) {
            M.color(...color, w.dano);
            M.sup(w.S, REJA, az1(w.S + 25) * 3 | 0, 0);
            for (const s of [1, -1]) {
              const nx = uz * s, nz = -ux * s, o = M.v(x0, y + alto, z0, nx, 0, nz, 0, L, 0, .86);
              M.v(x1, y + alto, z1, nx, 0, nz, L, L, 0, .86);
              M.v(x1, y + alto + .86, z1, nx, 0, nz, L, L, .86, .86);
              M.v(x0, y + alto + .86, z0, nx, 0, nz, 0, L, .86, .86);
              M.cuad(o);
            }
          }
          if (Q) Q.muro(x0, z0, x1, z1, y, y + alto + (reja ? .86 : 0));
          if (rnd(w.e.b + k * 3.1 + a) < .75) {
            w.tinta(MATAS[(w.S + k) % 3]);
            const u = (p + q) / 2, d = Math.max(.4, linea(u) - .45);
            w.mata(u, y - w.g0, d, Math.min(1.3, L * .8), .55 + .5 * rnd(w.e.b + k), (w.S + k) % 4);
          }
        }
      }
    }

    // Una ventana: alféizar, reja con volumen, materas y aire acondicionado
    ventanaCercana(w, v) {
      const e = w.e, S = w.S, u = (v.x0 + v.x1) / 2, medio = (v.x1 - v.x0) / 2, casa = e.fam === CASA;
      if (e.fam <= LADRILLO && !v.balcon && v.y0 - v.cy * PISO > .3) {
        this.colorMuro(w.M, e);
        w.sup(LISO).caja(u, v.y0 - .09, v.y0 - .01, medio + .09, -.02, .075);
      }
      if (casa && v.bajo && v.r3 < .7) {
        const d = v.r2 < .55 ? .17 : .06, estilo = az1(S + 25) * 3 | 0, a = v.x0 - .05, b = v.x1 + .05, y0 = v.y0 - .02, y1 = v.y1 + .05;
        w.tinta(az1(S + 23) < .55 ? HIERRO[0] : HIERRO[1]).sup(REJA, estilo).lamina(a, b, y0, y1, d);
        if (d > .1) {
          w.sup(REJA, 0).canto(a, y0, y1, 0, d).canto(b, y0, y1, 0, d);
          w.sup(OBJETO).placa(a, b, 0, d, y0, 1).placa(a, b, 0, d, y1, 1);
          if (v.r2 < .2) for (const t of [.25, .7]) w.maceta(a + (b - a) * t, y0 + .01, .10, .065, .26, (S + v.cx) % 4);
        }
      } else if (casa && !v.bajo && v.r2 > .82 && v.y0 - v.cy * PISO > .3) {
        w.tinta([.33, .125, .065]).sup(OBJETO).caja(u, v.y0 - .02, v.y0 + .16, medio * .8, .02, .20, false);
        for (const t of [-.5, 0, .5]) w.tinta(MATAS[(S + v.cx) % 3]).mata(u + medio * t, v.y0 + .13, .12, .42, .34, (S + v.cx) % 4);
      }
      if (e.fam !== CASA && e.fam !== BODEGA && !v.bajo && !v.balcon && v.r < (e.fam === OFICINA ? .10 : .20) && v.a > 1.5) { // aire acondicionado sobre ménsulas
        const x = Math.min(v.x1 + .05, w.l - .45), y = v.y0 - .72;
        w.tinta([.56, .555, .53]).sup(OBJETO).caja(x, y, y + .56, .39, .06, .36);
        w.sup(ROTULO).lamina(x - .39, x + .39, y, y + .56, .365, [0, 73.6, 24, 18]);
        w.tinta([.10, .10, .10]).sup(OBJETO).caja(x - .27, y - .05, y, .02, 0, .38).caja(x + .27, y - .05, y, .02, 0, .38);
        w.tinta([.45, .44, .42]).caja(x - .43, v.y0 - .4 - 2.2 * v.r2, y + .3, .018, .01, .05, false);
      }
      if (v.balcon && casa) { if (S % 4 < 3) this.vidaBalcon(w, u, v.cy * PISO + .02, .88, Math.min(v.a - .1, 2.7) / 2 - .1, az2(e.b, v.cy)); }
      else if (v.balcon && v.r3 < .55) this.vidaBalcon(w, u, v.cy * PISO + .03, e.L > 4 ? 1.12 : .88, Math.min(medio, 1.1), v.r2);
    }

    // Ropa tendida o matas en un balcón que sale d metros
    vidaBalcon(w, u, y, d, medio, r) {
      if (r < .5) {
        w.tinta([.30, .30, .30]).sup(OBJETO).caja(u, y + 1.52, y + 1.53, medio, d - .30, d - .29);
        let x = u - medio + .15;
        for (let k = 0; x < u + medio - .3 && k < 6; k++) {
          const a = .26 + .3 * rnd(w.e.b + k * 1.7 + u), h = .35 + .4 * rnd(w.e.b + k * 2.9 + u);
          w.tinta(ROPA[(w.S + k * 5 + (u * 3 | 0)) % 6], .9).sup(TELA, 2);
          w.lamina(x, x + a, y + 1.52 - h, y + 1.52, d - .28);
          w.placa(x, x + a, d - .30, d - .27, y + 1.52, 1);
          x += a + .06 + .2 * rnd(k + w.S);
        }
      } else for (let k = 0; k < 3; k++) w.maceta(u - medio * .8 + medio * .8 * k, y, d - .22, .10, .5 + .3 * rnd(w.S + k), (w.S + k) % 4);
    }

    // Metros desde el muro hasta el sardinel, a la altura de u
    acera(w, u) {
      const v = this.red?.rej ? this.viaMasCercana(w.x(u, 0), w.z(u, 0), 1, true) : null;
      return v ? v.d - v.w / 2 : 9;
    }
    // Lo que falta entre el umbral y un andén en pendiente: rampa de concreto para los portones, peldaños para lo demás.
    // Sale solo lo que deje 1,2 m de paso. Q: pisos que consulta quien camina.
    salvaDesnivel(w, x0, x1, umbral, rampa, Q) {
      const falta = umbral - Math.min(w.piso(x0), w.piso(x1)), M = w.M, u = (x0 + x1) / 2, medio = (x1 - x0) / 2;
      if (falta < .05) return;
      const acera = this.acera(w, u), libre = Math.min(Math.max(acera - 1.2, .22), 1.1, Math.max(acera - .05, .05)), base = Math.min(w.piso(x0), w.piso(x1)) - .5;
      const pisable = (u0, u1, d0, d1, y0, y1) => {
        if (!Q) return;
        const k = Q.P.length / 3;
        for (const [a, d, y] of [[u0, d0, y0], [u1, d0, y0], [u1, d1, y1], [u0, d1, y1]]) Q.P.push(w.x(a, d), w.g0 + y, w.z(a, d));
        Q.I.push(k, k + 1, k + 2, k, k + 2, k + 3);
      };
      w.tinta([.36, .35, .325]).sup(LISO);
      if (rampa) {
        const largo = Math.min(libre, clamp(falta * 3, .35, .95)), alAnden = a => Math.min(this.suelo(w.x(a, largo), w.z(a, largo)) + ANDEN_ED - w.g0 - .015, umbral), e0 = alAnden(x0), e1 = alAnden(x1), g = w.g0, y = umbral - .004;
        const P = (a, d, h) => [w.x(a, d), g + h, w.z(a, d)], caida = (y - (e0 + e1) / 2) / largo, n = 1 / Math.hypot(1, caida);
        M.plano([...P(x0, -.02, y), ...P(x1, -.02, y), ...P(x1, largo, e1), ...P(x0, largo, e0)], w.nx * caida * n, n, w.nz * caida * n, x1 - x0, largo);
        for (const [a, e, s] of [[x0, e0, -1], [x1, e1, 1]]) if (y - e > .02) M.plano([...P(a, -.02, base), ...P(a, largo, Math.min(base, e)), ...P(a, largo, e), ...P(a, -.02, y)], w.ux * s, 0, w.uz * s, largo, y - base);
        M.plano([...P(x0, largo, base), ...P(x1, largo, base), ...P(x1, largo, Math.max(base, e1)), ...P(x0, largo, Math.max(base, e0))], w.nx, 0, w.nz, x1 - x0, .5);
        pisable(x0, x1, 0, largo, y, Math.max(e0, e1));
        return;
      }
      let n = clamp(Math.floor((falta - .03) / .18), 0, 3);
      const huella = n ? clamp(libre / n, .2, .29) : 0, alza = falta / (n + 1);
      n = Math.min(n, Math.max(1, Math.floor(libre / .2)));
      w.caja(u, base, umbral, medio + .03, -.02, .045, false);
      for (let j = 1; j <= n; j++) {
        w.caja(u, base, umbral - alza * j, medio + .06, -.02, huella * j, false);
        pisable(x0, x1, huella * (j - 1), huella * j, umbral - alza * j, umbral - alza * j);
      }
    }

    // Puerta de casa: marco, umbral, alero, nomenclatura y contadores
    puertaCercana(w, v, Q) {
      const S = w.S, u = (v.x0 + v.x1) / 2, medio = (v.x1 - v.x0) / 2, y0 = v.umbral, pie = Math.min(y0, w.piso(v.x0), w.piso(v.x1)) - .05;
      const marco = az1(S + 5) < .42 ? [.52, .51, .48] : [.16, .095, .055];
      w.tinta(marco).sup(OBJETO).caja(v.x0 - .035, pie, v.y1 + .07, .035, -.02, .035).caja(v.x1 + .035, pie, v.y1 + .07, .035, -.02, .035).caja(u, v.y1, v.y1 + .07, medio, -.02, .035);
      this.salvaDesnivel(w, v.x0 - .07, v.x1 + .07, y0, false, Q);
      const cabe = (v.cy + 1) * PISO - .2 > v.y1 + .42; // entre el dintel y el piso de arriba, donde puede ir un balcón
      if (cabe && az1(S + 43) < .5) { // alero de placa o de zinc
        const y = v.y1 + .30, z = az1(S + 45) < .5;
        w.tinta(z ? [.40, .41, .41] : [.46, .44, .40]).sup(z ? OBJETO : LISO).caja(u, y, y + (z ? .03 : .10), medio + .32, -.02, .62);
        if (z) w.tinta(HIERRO[0]).sup(OBJETO).caja(u - medio - .2, y - .25, y, .012, 0, .03).caja(u + medio + .2, y - .25, y, .012, 0, .03);
      }
      const p = w.e.b % 8, x = v.x1 + .42 < w.l - .2 ? v.x1 + .27 : v.x0 - .27;
      w.sup(ROTULO).lamina(x - .13, x + .13, y0 + 1.92, y0 + 2.06, .02, [52.2 + p % 4 * 11, 73.6 + (p / 4 | 0) * 6, 10.8, 5.6]);
      this.contadores(w, x > u ? v.x1 + .55 : v.x0 - .55);
      if (w.e.fam === CASA && az1(S + 47) < .30) w.maceta(x > u ? v.x0 - .32 : v.x1 + .32, w.piso(u) + .02, .24, .13, .75, S % 4);
    }

    contadores(w, u) {
      if (u < .3 || u > w.l - .3) return;
      const y = w.piso(u);
      w.tinta([.36, .37, .36]).sup(OBJETO).caja(u, y + 1.15, y + 1.55, .14, -.02, .12);
      w.sup(ROTULO).lamina(u - .14, u + .14, y + 1.15, y + 1.55, .123, [24.4, 73.6, 12, 18]);
      w.tinta([.40, .40, .39]).sup(OBJETO).caja(u, y + 1.55, y + 2.75, .013, .01, .035, false);
      if (w.S % 3) {
        w.tinta([.44, .42, .38]).sup(OBJETO).caja(u + .03, y + .30, y + .66, .17, -.02, .13);
        w.sup(ROTULO).lamina(u - .14, u + .20, y + .30, y + .66, .133, [36.8, 73.6, 15, 18]);
        w.tinta([.42, .30, .05]).sup(OBJETO).caja(u + .12, y - .05, y + .30, .012, .02, .045, false);
      }
    }

    // Local comercial: aviso con cuerpo, banderola, cajón de la cortina y papeles pegados
    localCercano(w, v, despejado, Q) {
      const u = v.u + v.a / 2, b = w.e.b, y = v.aviso;
      w.tinta([.22, .22, .215]).sup(OBJETO);
      for (const x of [v.x0 - .03, v.x1 + .03]) w.caja(x, Math.min(v.umbral, w.piso(x)) - .05, y - .01, .03, -.02, .05);
      this.salvaDesnivel(w, v.x0, v.x1, v.umbral, false, Q);
      if (v.r3 > .24) {
        const k = Math.floor(v.r * 21), a = v.u + .12, c = v.u + v.a - .12, caja = v.r2 > .45, e = w.e;
        // con placa o balcón encima, el aviso cuelga de su borde y no queda tapado
        const placa = v.cy + 1 >= e.L ? 0 : e.fam === TORRE && !esHotel(e.semilla) ? .38 : e.fam === LADRILLO && (v.cx + e.semilla) % 3 === 0 && w.l > 5 && (v.cy + 1) * PISO - v.pv > 2.453 ? (e.L > 4 ? 1.2 : .9) : 0;
        const d = placa + .10 + .06 * v.r2;
        w.tinta(caja ? [.34, .34, .33] : [.12, .12, .12]).sup(OBJETO).caja(u, y, y + .52, (c - a) / 2, placa && placa + .01, d);
        if (placa) w.tinta([.40, .39, .36]).sup(LISO).caja(u, y - .01, y + .30, (c - a) / 2 + .02, 0, placa + .02); // cielo raso bajo la placa
        w.sup(ROTULO, caja ? 1 : 0).lamina(a + .015, c - .015, y + .015, y + .505, d + .004, [k % 3 * 68.266 + .2, Math.floor(k / 3) * 10.4 + .2, 67.8, 10]);
      }
      if (despejado && az2(b, v.cx + 7) < .20) {
        const k = b % 5, x = v.u + .1;
        w.tinta(HIERRO[0]).sup(OBJETO).caja(x, y + 1.31, y + 1.34, .012, 0, .85).caja(x, y + .71, y + .74, .012, 0, .85);
        w.sup(ROTULO, b & 1).canto(x, y + .75, y + 1.30, .22, .82, [97 + k * 18.4, 73.6, 18, 18]);
      }
      if (v.clase === 2) w.sup(ROTULO).lamina(v.x0 + .3, v.x0 + .66, v.umbral + 1.35, v.umbral + 1.55, -.145, [(b % 4) * 18.4, 92.2, 18, 9.6]);
      if (az2(b, v.cx + 3) < .16) this.contadores(w, v.u + .02 < .3 ? v.u + v.a - .02 : v.u + .02);
    }

    // Explanada alrededor de un lugar emblemático (su fachada la hace hitos.js): cubre el lote hasta el andén.
    // Cuando el lugar tiene varios cuerpos, el de menor índice hace el piso de todos.
    atrio(M, b, Q) {
      const LADO = 2, RADIO = 13;
      const juntos = this.plantasPropias ||= [...this.propios].filter(k => !this.sinAtrio.has(k)).map(k => { const e = this.leeEdificio(k); return { ...e, q: e.q.slice() }; }), yo = juntos.find(e => e.b === b);
      const cuerpos = juntos.filter(e => Math.hypot(e.cx - yo.cx, e.cz - yo.cz) < 60);
      if (Math.min(...cuerpos.map(e => e.b)) !== b) return;
      const xs = cuerpos.flatMap(e => e.q.map(p => p[0])), zs = cuerpos.flatMap(e => e.q.map(p => p[1]));
      const x0 = Math.min(...xs) - RADIO, z0 = Math.min(...zs) - RADIO, nx = Math.ceil((Math.max(...xs) + RADIO - x0) / LADO), nz = Math.ceil((Math.max(...zs) + RADIO - z0) / LADO);
      if (nx * nz > 3600) return;
      const distancia = (x, z) => { // hasta la huella más cercana
        let m = 1e9, px = x, pz = z;
        for (const { q } of cuerpos) for (let i = 0; i < q.length; i++) {
          const a = q[i], c = q[(i + 1) % q.length], dx = c[0] - a[0], dz = c[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
          const d = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z);
          if (d < m) { m = d; px = a[0] + dx * t; pz = a[1] + dz * t; }
        }
        return [m, px, pz];
      };
      // los nudos del borde se corren: hacia adentro si pasan del radio, y hasta quedar bajo el andén si caen en la vía
      const nudos = [];
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
        let x = x0 + i * LADO, z = z0 + j * LADO;
        const [d, px, pz] = distancia(x, z);
        let fuera = d > RADIO + 2.9 && this.edificioEn(x, z) < 0;
        if (d > RADIO && !fuera) { x = px + (x - px) * RADIO / d; z = pz + (z - pz) * RADIO / d; }
        const v = this.viaMasCercana(x, z, 1, true);
        if (v) {
          const borde = v.w / 2 + VIA_ANDEN[Math.min(this.red.cl[v.e], 2)] - .3;
          if (v.d < borde) {
            const k = Math.sign(v.lado) || 1, falta = Math.min(borde - v.d, 2.9);
            fuera ||= borde - v.d > 2.9;
            x += -v.tz * k * falta;
            z += v.tx * k * falta;
          }
        }
        nudos.push({ x, z, fuera });
      }
      const e = yo, a = e.q[e.fr], c = e.q[(e.fr + 1) % e.m], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, ux = (c[0] - a[0]) / l, uz = (c[1] - a[1]) / l;
      M.color(.3, .3, .3, 0);
      M.sup(e.semilla, SUELO, 0, 0);
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const k = j * (nx + 1) + i, P = [nudos[k], nudos[k + nx + 1], nudos[k + nx + 2], nudos[k + 1]], x = (P[0].x + P[2].x) / 2, z = (P[0].z + P[2].z) / 2;
        if (P.some(p => p.fuera)) continue;
        const otro = this.edificioEn(x, z);
        if (otro >= 0 && !this.propios.has(otro)) continue;
        const o = M.n, base = Q ? Q.P.length / 3 : 0;
        for (const p of P) {
          const y = this.suelo(p.x, p.z) + PISO_CALLE - .02, rx = p.x - e.cx, rz = p.z - e.cz;
          M.v(p.x, y, p.z, 0, 1, 0, rx * ux + rz * uz, 3, rx * uz - rz * ux, 1);
          if (Q) Q.P.push(p.x, y, p.z);
        }
        M.cuad(o);
        if (Q) Q.I.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }

    // Acceso de urgencias del hospital: marquesina en voladizo con tensores, aviso al frente y luz debajo. La puerta de vidrio la dibuja el muro.
    urgencias(w, v) {
      const u = (v.x0 + v.x1) / 2, a = Math.min(4.2, u - .4, w.l - u - .4), y = v.umbral + 2.72, D = clamp(this.acera(w, u) - .45, 1.1, 3), M = w.M;
      w.tinta([.55, .55, .53]).sup(LISO).caja(u, y, y + .20, a, -.02, D);
      for (const s of [-.5, .5]) w.tinta([.7, .7, .68]).sup(OBJETO).caja(u + a * s, y - .05, y, .5, D * .45, D * .45 + .16);
      w.tinta([.16, .16, .165]).sup(OBJETO);
      for (const s of [-1, 1]) { // tensores
        const x = u + s * (a - .15), P = (d, h) => [w.x(x, d), w.g0 + h, w.z(x, d)];
        for (const n of [1, -1]) M.plano([...P(D - .25, y + .19), ...P(D - .20, y + .19), ...P(.05, y + 1.75), ...P(0, y + 1.75)], w.ux * n, 0, w.uz * n, 1, 1);
      }
      w.tinta([.30, .03, .03]).caja(u, y - .06, y + .66, a * .62, D, D + .14);
      w.sup(ROTULO, 1).lamina(u - a * .62 + .02, u + a * .62 - .02, y - .04, y + .64, D + .15, [73.8, 92.3, 65, 9.4]);
    }

    // Todo lo que sobresale de las fachadas del edificio b y el piso que las une con el andén
    frenteCalle(M, b, Q, conFachada = true) {
      if (this.propios.has(b)) return this.sinAtrio.has(b) ? null : this.atrio(M, b, Q);
      const e = this.leeEdificio(b), S = e.semilla, casa = e.fam === CASA;
      for (let i = 0; i < e.m; i++) {
        if (e.toca[i]) continue;
        const w = new Muro(M, e, i);
        if (w.l < 1.8) continue;
        const frente = i === e.fr || !casa && e.L > 2, borde = this.lindero(w);
        if (!frente && !borde) continue;
        const vanos = w.vanos(frente, casa ? 3 : 5), mx = w.x(w.l / 2, 1), mz = w.z(w.l / 2, 1), libre = !this.reservado(mx, mz);
        if (borde) {
          const hondo = Math.max(...borde.map(p => p.t)), puerta = vanos.filter(v => v.entrada), garaje = vanos.filter(v => v.clase === 2 && !v.venta);
          const az = az1(S + 33), jardin = hondo > 1.7 && !borde.some(p => p.junto) && (casa ? az < .62 : e.L > 4 && az < .7), clase = jardin ? 2 : e.fam === COMERCIO ? (az < .6 ? 1 : 0) : az < .45 ? 0 : az < .85 ? 1 : 3;
          this.pisoFachada(w, borde, clase, Q);
          if (jardin) {
            const pasos = puerta.length ? puerta.concat(garaje).map(v => [(v.x0 + v.x1) / 2, (v.x1 - v.x0) / 2 + .12]) : [[w.l / 2, 1.4]];
            for (const [u, medio] of pasos) this.pisoFachada(w, this.recorteBorde(borde, u - medio, u + medio), az < .3 ? 1 : 0, null, .025);
            if (casa && conFachada && libre && e.dano < 2) this.cercaAntejardin(w, borde, pasos.map(([u, m]) => [u, m + .08]), Q);
            else if (libre) for (let u = 1; u < w.l - 1; u += 2.1) { // setos de los edificios altos
              const p = this.recorteBorde(borde, u, u + .1)[0];
              if (p.t > 1.6 && pasos.every(([c, m]) => Math.abs(c - u) > m + .7)) w.tinta(MATAS[(S + u | 0) % 3]).mata(u, this.suelo(w.x(u, .6), w.z(u, .6)) + PISO_CALLE - e.g0, .62, 1.5, .9, (S + u | 0) % 5);
            }
          }
        }
        if (!conFachada) continue;
        const acceso = b === this.hospital && i === e.fr && vanos.find(v => v.entrada);
        if (acceso) this.urgencias(w, acceso);
        for (const v of vanos) {
          if (v.clase === 0) this.ventanaCercana(w, v);
          else if (v.clase === 1) this.puertaCercana(w, v, Q);
          else if (v.venta) this.localCercano(w, v, libre, Q);
          else if (v.clase === 2) {
            w.tinta([.18, .18, .175]).sup(OBJETO).caja((v.x0 + v.x1) / 2, v.y1, v.y1 + .08, (v.x1 - v.x0) / 2 + .06, -.02, .05);
            this.salvaDesnivel(w, v.x0, v.x1, v.umbral, true, Q);
          } else if (v.entrada) this.salvaDesnivel(w, v.x0, v.x1, v.umbral, false, Q);
        }
        if (e.L <= 5 && az1(S + 31) < .6) { // bajante de aguas lluvias
          const u = S & 2 ? .10 : w.l - .10, y = w.piso(u);
          w.tinta(az1(S + 35) < .5 ? [.50, .49, .47] : [.24, .23, .21]).sup(OBJETO).caja(u, y - .1, e.y1 - e.g0 - .05, .042, .02, .105, false);
          for (let h = .8; h < e.y1 - e.g0; h += 2.4) w.caja(u, y + h, y + h + .05, .06, 0, .115);
        }
        if (e.L <= 5 && e.fam !== INSTITUCION && frente && w.l > 3 && az1(S + 49) < .55 && Math.max(w.pa, w.pc) - e.g0 < .7) { // acometida: cables negros grapados al muro
          w.tinta([.018, .018, .018]).sup(OBJETO).caja(w.l / 2, 2.905, 2.925, w.l / 2, .005, .028).caja(w.l / 2, 2.95, 2.963, w.l / 2, .005, .02);
          const u = w.l * (.2 + .6 * az1(S + 51));
          w.caja(u, 2.93, 3.6 + az1(S + 53) * 1.2, .008, .005, .022, false);
        }
        if (e.L > 1 && e.L <= 4 && frente && az1(S + 55) < .28) this.antena(w, w.l * (.15 + .7 * az1(S + 57)), (e.L - 1) * PISO + 2.45);
      }
    }
    // tramo [a, b] de un lindero, con sus extremos interpolados
    recorteBorde(borde, a, b) {
      const en = u => {
        let i = 1;
        while (i < borde.length - 1 && borde[i].u < u) i++;
        const p = borde[i - 1], q = borde[i], k = clamp((u - p.u) / (q.u - p.u || 1), 0, 1);
        return { u, t: p.t + (q.t - p.t) * k, lejos: p.lejos && q.lejos, libre: true };
      };
      return [en(a), en(b)];
    }
    antena(w, u, y) { // plato de televisión satelital
      const M = w.M, g = w.g0 + y, r = .30, x = w.x(u, .36), z = w.z(u, .36), nx = w.nx * .8, nz = w.nz * .8, ny = .6;
      w.tinta([.20, .20, .20]).sup(OBJETO).caja(u, y - .28, y - .25, .015, 0, .36).caja(u, y - .28, y, .015, .33, .36);
      w.tinta([.52, .52, .50]).sup(OBJETO);
      for (const s of [1, -1]) {
        const o = M.v(x - nx * .07, g - ny * .07, z - nz * .07, nx * s, ny * s, nz * s, 0, 1, 0, 1);
        for (let k = 0; k <= 10; k++) {
          const t = k * .6283, c = Math.cos(t) * r, h = Math.sin(t) * r;
          M.v(x + w.ux * c - w.nx * .6 * h, g + h * .8, z + w.uz * c - w.nz * .6 * h, nx * s, ny * s, nz * s, 0, 1, 0, 1);
          if (k) M.t(o, o + k, o + k + 1);
        }
      }
    }

    // Mallas de una celda del anillo: [sanos, dañados]. Los dañados se dibujan según su estado de hoy.
    celdaCalle([sanos, danados]) {
      const M = this.tallerCalle, mats = this.matCalle, v = { partes: [], fisica: null, vieja: false }, P = [], I = [];
      const Q = { P, I, muro: (x0, z0, x1, z1, y0, y1) => { const k = P.length / 3; P.push(x0, y0, z0, x1, y0, z1, x1, y1, z1, x0, y1, z0); I.push(k, k + 1, k + 2, k, k + 2, k + 3); } };
      const cierra = (mat, padre) => {
        if (!M.n) return;
        const o = new THREE.Mesh(M.geometria(), mat);
        o.castShadow = o.receiveShadow = true;
        o.customDepthMaterial = this.sombraCalle;
        padre.add(o);
        v.partes.push(o);
      };
      M.vacia();
      for (const b of sanos) this.frenteCalle(M, b, Q);
      cierra(mats.sano, this.anillo);
      if (danados.length) {
        M.vacia();
        for (const b of danados) this.frenteCalle(M, b, null);
        cierra(mats.sano, this.anillo.antes);
        M.vacia();
        // en obra o demolidos: solo el piso; recién reconstruidos: fachada nueva
        for (const b of danados) if ((this.dm[b] & 15) < 3 && !this.sinDano?.(b)) this.frenteCalle(M, b, Q);
        cierra(mats.dano, this.anillo.despues);
        M.vacia();
        for (const b of danados) if (this.reconstruido?.(b)) this.frenteCalle(M, b, Q);
        cierra(mats.nuevo, this.anillo.despues);
      }
      if (P.length) { // malla que no se dibuja: solo la consulta quien camina (andar.js lee capas.vias)
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(P), 3));
        g.setIndex(new THREE.BufferAttribute(Uint32Array.from(I), 1));
        v.fisica = new THREE.Mesh(g);
        this.capas.vias.push(v.fisica);
      }
      return v;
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
      const n = e.L > 4 ? 2 : 1, lista = e.L > 4 && e.area >= 70 ? this.casetas(e).lista : [];
      for (let i = 0; i < n; i++) {
        const u = R * (e.L > 4 ? 1.25 - i * .5 : -.1), v = -R * (e.L > 4 ? 1 : .9), p = cerca(u, v);
        const c = lista.find(k => Math.abs(u - k[0]) < k[2] + .7 && Math.abs(-v - k[1]) < k[3] + .7); // en vez de chocar con la caseta, va encima
        if (c && (c[2] < .9 || i)) continue;
        if (c) p.splice(0, 2, ...cerca(c[0] - c[2] + .8, -c[1]));
        if (cabe(p, .8)) this.tanque(M, p[0], p[1], y + (c ? c[5] + .14 : 0), S + i, e.dano);
      }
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
      this.marcaPuentes();
      this.propios = new Set((typeof HUELLAS_HITOS === 'undefined' ? [] : HUELLAS_HITOS).map(p => this.edificioEn(...p))); this.propios.delete(-1);
      this.sinAtrio = new Set((typeof HUELLAS_HITOS === 'undefined' ? [] : HUELLAS_HITOS).filter(p => p[2] === 0).map(p => this.edificioEn(p[0], p[1]))); // están en un parque o en la vía: no llevan explanada
      av(.06); await pausa(); this.clasifica(); av(.22); await pausa();
      for (const b of this.propios) this.alt[b] = this.leeEdificio(b).y1;
      this.quitaInexistentes();
      const junta = (mapa, c, b) => { const l = mapa.get(c); if (l) l.push(b); else mapa.set(c, [b]); }, celda = (b, lado) => ((X[b] + hx) / lado | 0) * 100 + ((Z[b] + hz) / lado | 0);
      const zonas = new Map(), cerca = [new Map(), new Map(), new Map()], d3 = [], d2 = [];
      for (let b = 0; b < nb; b++) {
        if (this.propios.has(b)) continue; const d = this.dm[b] & 15, c = celda(b, ZONA_DETALLE);
        if (d === 3) { d3.push(b); junta(cerca[1], c, b); } else if (d) { d2.push(b); junta(cerca[1], c, b); junta(cerca[2], c, b); } else { junta(zonas, celda(b, ZONA), b); junta(cerca[0], c, b); }
      }
      Object.assign(this.U, { uAvisos: { value: pintaAvisos() }, uFino: { value: 1 }, uAnillo: { value: RADIO_CALLE } });
      // La ciudad arranca con una versión corta del sombreador; la completa se prepara en segundo plano y la reemplaza (fachadaPlena)
      const mat = this.matEdificio(false, false, { leve: true }), matT = this.matEdificio(true, false, { leve: true }), plena = [this.matEdificio(false), this.matEdificio(true)];
      const malla = (g, mt, p) => { const o = new THREE.Mesh(g, mt); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; o.renderOrder = .5; return this.capa('edificios', o, p); }; // después de lo que está más cerca: solo se pinta lo que queda a la vista
      let i = 0; for (const l of zonas.values()) { malla(this.geoEdificios(l), mat); if (++i % 6 === 0) { av(.22 + .74 * i / zonas.size); await pausa(); } }
      const t2 = new Map(), t3 = new Map(), g2 = this.geoEdificios(d2, t2), g3 = this.geoEdificios(d3, t3); malla(g3, mat, this.antes); malla(g2, mat, this.antes);
      this.obraEd = { g2, g3, t2, t3, danados: malla(g2, matT, this.despues), celdas: cerca[1], detalle: new Map(), X, Z }; Ciudad.malla = null;
      // remates por demanda
      const matD = this.matEdificio(false, true), matDT = this.matEdificio(true, true), taller = new Malla(1 << 15);
      this.matPrevia = new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 }); // solo profundidad (tapaFachada)
      this.fachadas = { plena, leve: [mat, matT], desde: 0 };
      if (est.cal !== 'baja') this.fachadas.pedida = true;
      this.porCompilar = [...(this.fachadas.pedida ? [...plena, this.matPrevia].map(m => [m]) : []), [matD], [matDT]]; // materiales que aparecen al acercarse; obra.js los compila en segundo plano
      cerca.forEach((mapa, n) => { for (const l of mapa.values()) {
        let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const b of l) { x0 = Math.min(x0, X[b]); x1 = Math.max(x1, X[b]); z0 = Math.min(z0, Z[b]); z1 = Math.max(z1, Z[b]); }
        const cercano = this.capa('edificios', new Cercano([x0, x1, z0, z1, this.suelo((x0 + x1) / 2, (z0 + z1) / 2)], 620, () => { taller.vacia(); for (const b of l) if (n < 2 || !this.sinDano?.(b)) this.remates(taller, b); const o = new THREE.Mesh(taller.geometria(), n === 2 ? matDT : matD); o.castShadow = o.receiveShadow = true; return [o]; }), n ? n === 1 ? this.antes : this.despues : null);
        if (n === 2) for (const b of l) this.obraEd.detalle.set(b, cercano);
      } });
      // lo que sobresale de las fachadas y el piso hasta el andén, solo alrededor de quien camina
      this.matCalle = { sano: matD, dano: matDT, nuevo: this.matEdificio(false, true, { nuevo: true }) };
      this.tallerCalle = new Malla(1 << 14);
      this.sombraCalle = sombraPiezas();
      this.anillo = this.capa('edificios', new Anillo(this, l => this.celdaCalle(l)));
      this.antes.add(this.anillo.antes);
      this.despues.add(this.anillo.despues);
      for (let b = 0; b < nb; b++) this.anillo.agrega(b, X[b], Z[b], this.dm[b] & 15 && !this.propios.has(b) ? 1 : 0);
      this.renuevaCalle = b => this.anillo.renueva(Anillo.clave(X[b], Z[b]));
      this.d3 = d3; this.escombros(d3); av(1);
    }
  });
}
