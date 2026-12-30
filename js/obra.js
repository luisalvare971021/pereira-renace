// Reconstrucción imaginada: retiro de escombros, edificios en obra y edificios terminados.
// Solo se ve en «Después» y con est.juego verdadero; fuera del juego la ciudad se muestra tal como está hoy.
//
// ciudad.reconstruye(ids, p, animado)  p de 0 (como hoy) a 1 (terminado). ids: número o lista. Devuelve una promesa que se cumple al acabar.
// ciudad.despejaEscombros(b, p, animado)  retira la fracción p de los escombros de un lote; b: número o lista. No reconstruye.
// ciudad.estadoObra(b)      { avance, despeje, estado: 'hoy' | 'despejado' | 'obra' | 'hecho', colapsado } o null si no tiene daño
// ciudad.avanceObra()       { hechos, total }
// ciudad.frentes()          [{ id, x, z, r, barrio, ids, graves }], orden estable
// ciudad.frenteDe(b)        el frente al que pertenece un edificio, o null
// ciudad.pasable(b)         verdadero si es un lote colapsado que todavía no se levanta
// ciudad.altoObra(b)        altura (y) de lo que hay ahora en ese sitio
// ciudad.reiniciaObra()     todo vuelve a como está hoy
// ciudad.plantaArboles([{ x, z }], animado), ciudad.quitaArboles()  están en vegetacion.js
'use strict';
{
  const { MALLA, REFLECTOR, LISO, PISO } = Ciudad.ACABADO;
  const LADO = 64;                       // la textura de avance tiene 64 x 64 casillas, una por edificio con daño
  const LIMPIO = .2, LOTE = .3;          // avance en que ya no quedan escombros y en que la placa cubre el lote
  const PLAZO = 4;                       // milisegundos por cuadro para fabricar geometría de obra
  const CONCRETO = [.41, .40, .37], TABLON = [.34, .23, .12], TUBO = [.33, .34, .34], VERDE = [.055, .235, .125], VARILLA = [.15, .075, .045];

  // Índice de una malla en el que cada edificio se muestra o se oculta sin tocar los vértices
  class Seleccion {
    constructor(base, indice, tramos, lleno) {
      this.indice = indice;
      this.tramos = tramos;
      this.geometria = new THREE.BufferGeometry();
      for (const n in base.attributes) this.geometria.setAttribute(n, base.attributes[n]);
      this.atributo = new THREE.BufferAttribute(lleno ? Uint32Array.from(indice) : new Uint32Array(indice.length), 1);
      this.geometria.setIndex(this.atributo);
      this.geometria.boundingSphere = base.boundingSphere;
      this.visible = new Map();
      this.lleno = lleno;
    }
    pon(id, si) {
      if ((this.visible.get(id) ?? this.lleno) === si) return false;
      this.visible.set(id, si);
      const [i, n] = this.tramos.get(id);
      if (si) this.atributo.array.set(this.indice.subarray(i, i + n), i);
      else this.atributo.array.fill(0, i, i + n);
      this.atributo.needsUpdate = true;
      return true;
    }
  }

  // Contorno corrido d metros hacia adentro. Las huellas dejan el exterior a la derecha de (dz, -dx).
  const encoge = (q, d) => q.map((p, i) => {
    const a = q[(i + q.length - 1) % q.length], c = q[(i + 1) % q.length];
    const l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, l2 = Math.hypot(c[0] - p[0], c[1] - p[1]) || 1;
    const n1 = [(p[1] - a[1]) / l1, -(p[0] - a[0]) / l1], n2 = [(c[1] - p[1]) / l2, -(c[0] - p[0]) / l2];
    const k = Math.max(.5, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [p[0] - (n1[0] + n2[0]) / k * d, p[1] - (n1[1] + n2[1]) / k * d];
  });

  mezcla(class {
    // La llama datosSismo() al terminar la carga
    armaObra() {
      const O = this.O = {}, ids = [];
      for (let b = 0; b < this.m.nb; b++) if (this.dm[b] & 15) ids.push(b);
      // lugares emblemáticos con daño según las fuentes, aunque el mapa no los marque
      O.hitoDe = new Map();
      for (const h of this.obraHitos.lista) {
        h.ids = h.p.map(p => this.edificioEn(...p)).filter(b => b >= 0);
        h.ids.forEach((b, i) => {
          O.hitoDe.set(b, h);
          if (!ids.includes(b)) ids.push(b);
          (h.altos = h.altos || []).push(Array.isArray(h.alto) ? h.alto[i] : h.alto);
        });
      }
      const n = ids.length;
      Object.assign(O, {
        ids, casilla: new Map(ids.map((b, i) => [b, i])), avance: new Float32Array(n), despeje: new Float32Array(n), resto: new Float32Array(n).fill(1),
        oculto: new Uint8Array(n), hecho: new Uint8Array(n), anim: new Map(), obras: new Map(), cola: [], gracia: new Map(), sucio: new Set(),
        juego: false, sombra: 0, listo: false, compila: 0, compilado: false
      });
      O.datos = new Float32Array(LADO * LADO * 4);
      O.textura = new THREE.DataTexture(O.datos, LADO, LADO, THREE.RGBAFormat, THREE.FloatType);
      O.textura.needsUpdate = true;
      ids.forEach((b, i) => { O.datos[i * 4 + 1] = this.seLevanta(b) ? 1 : 0; });
      O.uObra = { value: O.textura };
      O.mat = this.matEdificio(true, true, { obra: O.uObra, trama: O.uTrama = { value: 0 } });
      O.prof = this.profundidadObra(O.uObra);

      // el grupo vive en la capa de edificios; el vigía va primero para actualizar todo antes de que se dibuje
      const grupo = O.grupo = new THREE.Group();
      grupo.geometry = {};
      this.capa('edificios', grupo, this.despues);
      O.grupoHitos = this.capa('hitos', new THREE.Group(), this.despues);
      const vigia = new THREE.Object3D();
      vigia.isLOD = vigia.autoUpdate = true;
      vigia.update = () => this.mueveObra();
      this.despues.add(vigia);
      this.despues.children.unshift(this.despues.children.pop());

      this.zonaLote = new Map();
      for (const z of this.obraLotes.zonas) for (const b of z.lotes) this.zonaLote.set(b, z);
    }

    // Los sombreadores de obra se compilan en segundo plano cuando la ciudad ya se ve: así no alargan la carga.
    // Mientras tanto los edificios conservan su aspecto. Las muestras son triángulos sin área.
    preparaSombreadores(t) {
      const O = this.O;
      if (O.compila === 1) return; // ya está pedido y todavía no empieza
      if (O.compila === 0) {
        if (!window.pereira.listo) return;
        O.t0 = O.t0 || t;
        if (t - O.t0 < 300 || (!this.colaCerca || this.enCerca) && t - O.t0 < 90000) return; // después de los de la calle: todos a la vez detienen la página
        O.compila = 1;
        setTimeout(() => { // fuera del dibujo: compile() no admite llamarse a mitad de un cuadro
          O.muestras = this.muestrasObra();
          O.programas = [];
          const cola = O.muestras.slice(), gl = ren.getContext(), ext = gl.getExtension('KHR_parallel_shader_compile');
          const paso = () => {
            const p = O.programas[O.programas.length - 1];
            if (p && ext && !gl.getProgramParameter(p.program, ext.COMPLETION_STATUS_KHR)) return setTimeout(paso, 120);
            while (cola.length) {
              const antes = new Set(ren.info.programs);
              this.compilaSolo(cola.shift());
              const nuevos = ren.info.programs.filter(q => !antes.has(q));
              O.programas.push(...nuevos);
              if (nuevos.length) return setTimeout(paso, 120);
            }
            O.t0 = performance.now();
            O.compila = 2;
          };
          paso();
        });
      } else if (O.compila === 1) return; // aún no corre el temporizador de arriba
      else if (O.compila === 2) {
        const gl = ren.getContext(), ext = gl.getExtension('KHR_parallel_shader_compile');
        if (ext ? !O.programas.every(p => gl.getProgramParameter(p.program, ext.COMPLETION_STATUS_KHR)) && t - O.t0 < 120000 : t - O.t0 < 1500) return; // usarlos antes de que terminen detiene la imagen varios segundos
        O.muestras.pop().removeFromParent();
        O.compila = 3;
        O.turno = 0;
      } else if (O.turno < O.muestras.length * 9) { // se dibujan para dejar todo enlazado, pero de a una: juntas detenían la imagen casi medio segundo
        if (O.turno++ % 9 === 0) O.muestras[(O.turno - 1) / 9].visible = true;
      } else if (++O.compila > 5) {
        for (const m of O.muestras) m.removeFromParent();
        O.muestras = O.programas = null;
        O.compilado = true;
      }
    }
    // Materiales de los detalles cercanos, que si no se compilan de golpe al acercarse
    muestrasCerca(g, lista = this.porCompilar) {
      const gs = g.clone().setAttribute('color', new THREE.Float32BufferAttribute(9, 3)).setAttribute('tela', new THREE.Float32BufferAttribute(6, 2));
      return lista.map(([mat, repetido]) => {
        const m = repetido ? new THREE.InstancedMesh(gs, mat, 1) : new THREE.Mesh(gs, mat);
        if (repetido) { m.setMatrixAt(0, new THREE.Matrix4()); m.setColorAt(0, new THREE.Color(1, 1, 1)); }
        m.receiveShadow = true;
        return m;
      });
    }
    // Lanza la compilación de esas muestras. La escena se reduce por un momento a sus luces: de ellas depende el programa,
    // y recorrerla toda cada vez costaría un tirón
    compilaSolo(...muestras) {
      const hijos = esc3.children;
      esc3.children = [...hijos.filter(o => o.isLight), ...muestras];
      try { ren.compile(esc3, cam); } finally { esc3.children = hijos; }
    }
    lanzaCerca(lista) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(9, 3));
      this.compilaSolo(...this.muestrasCerca(g, lista));
      this.progCerca ||= new Set();
      for (const [m] of lista) for (const p of ren.properties.get(m).programs?.values() || []) this.progCerca.add(p);
    }
    // Las fachadas al nivel de la calle: se lanzan mientras se construye el resto, para que quien entra apenas carga no las espere
    precompilaCalle() {
      const c = this.matCalle;
      if (!c || this.progCerca) return;
      this.lanzaCerca([[c.sano], [c.dano]]);
    }
    // Los demás se necesitan al bajar a la calle. Se lanzan con la portada a la vista y de a uno: los trece juntos la dejaban
    // ocho segundos sin responder
    precompilaCerca() {
      const cola = this.colaCerca ||= [], F = this.fachadas?.plena || [], turno = m => F.includes(m) ? 1 : this.salas?.some(q => q.lista === m) ? 2 : 0;
      cola.push(...this.porCompilar);
      cola.sort((a, b) => turno(a[0]) - turno(b[0])); // primero lo liviano, que está al lado de quien baja; las fachadas completas tardan unos doce segundos cada una
      if (this.enCerca) return;
      const paso = () => {
        if (this.enCerca && !this.compilado(this.enCerca)) return setTimeout(paso, 90);
        const uno = cola.shift();
        this.enCerca = uno?.[0];
        if (!uno) return;
        this.lanzaCerca([uno]);
        setTimeout(paso, 90);
      };
      paso();
    }
    muestrasObra() {
      const O = this.O, M = new Ciudad.Malla(8);
      M.color(1, 1, 1);
      for (let i = 0; i < 3; i++) M.v(0, 0, 0, 0, 1, 0, 0, 0, 0, 0);
      M.t(0, 1, 2);
      const g = M.geometria(), hito = this.obraHitos.lista[0].sano[0].geometry, gh = new THREE.BufferGeometry();
      g.setAttribute('fo', new THREE.BufferAttribute(new Uint16Array(12), 4));
      for (const n in hito.attributes) gh.setAttribute(n, hito.attributes[n]);
      gh.setIndex([0, 0, 0]);
      const u = { uObraH: { value: new THREE.Vector4(0, 1, 0, 1) }, uDesde: { value: 0 } };
      const l = [new THREE.Mesh(g, O.mat), new THREE.Mesh(gh, this.obraHitos.crea(u))];
      l.push(...this.muestrasCerca(g));
      const sombra = new THREE.Mesh(g, O.prof); // la última solo existe para compilar la profundidad
      l.push(sombra);
      l[0].customDepthMaterial = O.prof;
      l[0].castShadow = true;
      for (const o of l) { o.receiveShadow = o !== sombra; o.frustumCulled = o.visible = false; O.grupo.add(o); }
      return l;
    }

    // Verdadero si hay que levantarlo desde el suelo; falso si se repara en pie
    seLevanta(b) { const h = this.O.hitoDe.get(b); return h ? !!h.alza : (this.dm[b] & 15) === 3; }

    // Mallas que solo hacen falta en el juego: se crean la primera vez que se entra
    preparaObra() {
      const O = this.O, E = this.obraEd;
      if (O.listo) return;
      O.listo = true;
      O.danados = new Seleccion(E.g2, E.t2.indice, E.t2, true);
      E.danados.geometry = O.danados.geometria;
      if (E.danados.previa) E.danados.previa.geometry = O.danados.geometria;
      O.hechos2 = new Seleccion(E.g2, E.t2.indice, E.t2, false);
      O.hechos3 = new Seleccion(E.g3, E.t3.indice, E.t3, false);
      // la fachada completa no se compila en calidad baja: usarla ahí detenía la imagen varios segundos en el teléfono
      O.matHechas = [true, false].map(leve => this.matEdificio(false, false, { nuevo: true, leve }));
      O.mallasHechas = [O.hechos2, O.hechos3].map(s => {
        const m = new THREE.Mesh(s.geometria, O.matHechas[0]);
        m.castShadow = m.receiveShadow = true;
        m.matrixAutoUpdate = m.visible = false;
        O.grupo.add(m);
        return m;
      });
      // remates cercanos de lo ya reconstruido
      const matD = this.matEdificio(false, true, { nuevo: true }), taller = new Ciudad.Malla(1 << 13);
      O.detalle = new Map();
      for (const l of E.celdas.values()) {
        let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
        for (const b of l) { x0 = Math.min(x0, E.X[b]); x1 = Math.max(x1, E.X[b]); z0 = Math.min(z0, E.Z[b]); z1 = Math.max(z1, E.Z[b]); }
        const c = new Ciudad.Cercano([x0, x1, z0, z1, this.suelo((x0 + x1) / 2, (z0 + z1) / 2)], 620, () => {
          const hechos = l.filter(b => O.hecho[O.casilla.get(b)]);
          if (!hechos.length) return [];
          taller.vacia();
          for (const b of hechos) this.remates(taller, b);
          const o = new THREE.Mesh(taller.geometria(), matD);
          o.castShadow = o.receiveShadow = true;
          return [o];
        });
        O.grupo.add(c);
        for (const b of l) O.detalle.set(b, c);
      }
      // lotes: copias de lo original para poder volver atrás
      const g = this.obraLotes.malla.geometry;
      O.lotes = { g, pos: Float32Array.from(g.attributes.position.array), nor: Float32Array.from(g.attributes.normal.array), idx: Array.from(g.index.array) };
      this.preparaHitos();
    }

    preparaHitos() {
      const O = this.O, H = this.obraHitos, mallas = new Map();
      const seleccion = m => { // las partes de una misma malla comparten índice
        if (!mallas.has(m)) {
          const s = new Seleccion(m.geometry, m.geometry.index.array, new Map(), true);
          mallas.set(m, s);
          m.geometry = s.geometria;
        }
        return mallas.get(m);
      };
      const copia = (m, [i, n]) => {
        const g = new THREE.BufferGeometry(), base = m.geometry;
        for (const a in base.attributes) g.setAttribute(a, base.attributes[a]);
        g.setIndex(new THREE.BufferAttribute(base.index.array.slice(i, i + n), 1));
        g.computeBoundingSphere = () => {};
        // esfera solo de esta parte
        const P = base.attributes.position.array, caja = new THREE.Box3(), v = new THREE.Vector3();
        for (let k = i; k < i + n; k++) { const q = base.index.array[k] * 3; caja.expandByPoint(v.set(P[q], P[q + 1], P[q + 2])); }
        g.boundingBox = caja;
        g.boundingSphere = caja.getBoundingSphere(new THREE.Sphere());
        return g;
      };
      for (const h of H.lista) if (h.sano) h.g = copia(...h.sano);
      for (const h of H.lista) {
        const [m, tramo] = h.hoy || h.extra;
        h.sel = seleccion(m);
        h.sel.tramos.set(h.nombre, tramo);
        if (!h.g) continue;
        const caja = h.g.boundingBox, base = this.suelo(...h.p[0]) - 1.5;
        h.u = { uObraH: { value: new THREE.Vector4(base, caja.max.y - base, 0, h.alza) }, uDesde: { value: h.desde } };
        h.enObra = new THREE.Mesh(h.g, H.crea(h.u));
        h.enObra.castShadow = !h.alza; // si se levanta, la sombra la dan la estructura y el andamio
        h.terminado = new THREE.Mesh(h.g, H.mat);
        h.terminado.castShadow = true;
        for (const o of [h.enObra, h.terminado]) { o.receiveShadow = true; o.visible = false; O.grupoHitos.add(o); }
      }
      // el lote del Invico se aplana al retirar los escombros
      const inv = H.lista[0], [m, [i, n]] = inv.hoy, idx = inv.sel.indice;
      let v0 = 1e9, v1 = 0;
      for (let k = i; k < i + n; k++) { v0 = Math.min(v0, idx[k]); v1 = Math.max(v1, idx[k]); }
      const pos = m.geometry.attributes.position;
      inv.lote = { pos, v0, y: Array.from({ length: v1 - v0 + 1 }, (_, k) => pos.array[(v0 + k) * 3 + 1]) };
    }

    // ------------------------------------------------------------ frentes
    frentes() {
      if (this.listaFrentes) return this.listaFrentes;
      const F = [], noEsBarrio = /^(pereira|dosquebradas|manzana|mz\.?|etapa|sector|bloque|torre)( |$)/i, barrios = this.m.places.filter(p => p[1] === 'barrio' && !noEsBarrio.test(p[0]));
      const cierra = l => {
        const x = l.reduce((s, a) => s + a[1], 0) / l.length, z = l.reduce((s, a) => s + a[2], 0) / l.length;
        let barrio = '', mejor = 1e9;
        for (const [n, , bx, bz] of barrios) { const d = Math.hypot(bx - x, bz - z); if (d < mejor) { mejor = d; barrio = n; } }
        const r = Math.max(...l.map(a => Math.hypot(a[1] - x, a[2] - z) + Math.sqrt(this.areaEd[a[0]]) * .7));
        F.push({ x, z, r, barrio, ids: l.map(a => a[0]).sort((a, b) => a - b), graves: l.filter(a => (this.dm[a[0]] & 15) === 3).length });
      };
      // se parte por el eje más largo, en el mayor vacío entre edificios
      const parte = l => {
        const mx = l.reduce((s, a) => s + a[1], 0) / l.length, mz = l.reduce((s, a) => s + a[2], 0) / l.length;
        const r = Math.max(...l.map(a => Math.hypot(a[1] - mx, a[2] - mz)));
        if (l.length <= 25 && r <= (l.length < 12 ? 170 : 110) || l.length < 4) return cierra(l);
        const ancho = j => Math.max(...l.map(a => a[j])) - Math.min(...l.map(a => a[j])), q = ancho(1) >= ancho(2) ? 1 : 2;
        const s = [...l].sort((a, b) => a[q] - b[q] || a[0] - b[0]), n = s.length, m = n < 12 ? 1 : Math.max(6, Math.floor(n * .3));
        let corte = n >> 1, mayor = -1;
        for (let i = m; i <= n - m; i++) {
          const v = (s[i][q] - s[i - 1][q]) * (1 - 1.2 * Math.abs(i / n - .5));
          if (v > mayor) { mayor = v; corte = i; }
        }
        parte(s.slice(0, corte));
        parte(s.slice(corte));
      };
      // un lugar emblemático con varios cuerpos va siempre completo en el mismo frente
      const jefe = b => this.O.hitoDe.get(b)?.ids[0] ?? b;
      parte(this.O.ids.filter(b => jefe(b) === b).map(b => [b, ...this.centro(b)]));
      for (const f of F) for (const b of [...f.ids]) for (const o of this.O.hitoDe.get(b)?.ids || []) if (o !== b) f.ids.push(o);
      F.sort((a, b) => Math.hypot(a.x - 1719, a.z - 81) - Math.hypot(b.x - 1719, b.z - 81)); // del centro hacia afuera
      F.forEach((f, i) => { f.id = i; });
      this.mapaFrentes = new Map(F.flatMap(f => f.ids.map(b => [b, f])));
      return this.listaFrentes = F;
    }
    frenteDe(b) { this.frentes(); return this.mapaFrentes.get(b) || null; }

    // ------------------------------------------------------------ consultas
    estadoObra(b) {
      const O = this.O, i = O.casilla.get(b);
      if (i === undefined) return null;
      const a = O.anim.get(i), avance = a ? a.hasta : O.avance[i], despeje = Math.max(O.despeje[i], Math.min(1, avance / LIMPIO));
      return { avance, despeje, colapsado: this.seLevanta(b), estado: avance >= 1 ? 'hecho' : avance > 0 ? 'obra' : despeje >= 1 && this.seLevanta(b) ? 'despejado' : 'hoy' };
    }
    avanceObra() {
      const O = this.O;
      let hechos = 0;
      for (let i = 0; i < O.ids.length; i++) if ((O.anim.get(i)?.hasta ?? O.avance[i]) >= 1) hechos++;
      return { hechos, total: O.ids.length };
    }
    pasable(b) {
      if (b < 0 || (this.dm[b] & 15) !== 3 || est.modo === 'antes') return false;
      return !est.juego || this.O.avance[this.O.casilla.get(b)] < LIMPIO;
    }
    altoObra(b) {
      const i = this.O.casilla.get(b);
      if (i === undefined || est.modo === 'antes') return this.alt[b];
      const suelo = this.suelo(...this.centro(b)), p = est.juego ? this.O.avance[i] : 0;
      return this.seLevanta(b) ? suelo + (this.alt[b] - suelo) * clamp((p - .14) / .42, 0, 1) : this.alt[b];
    }

    // ------------------------------------------------------------ órdenes
    reconstruye(ids, p, animado) {
      const O = this.O, l = (Array.isArray(ids) ? ids : [ids]).filter(b => O.casilla.has(b)), t = performance.now();
      p = clamp(+p || 0, 0, 1);
      let fin = 0;
      l.forEach((b, k) => {
        const i = O.casilla.get(b), de = O.avance[i], salto = Math.abs(p - de);
        if (animado && est.juego && salto > .001) {
          // los edificios arrancan escalonados para que la cuadra suba como una obra y no como un bloque
          const dura = salto < .12 ? 600 : 2000 + 1000 * salto, espera = salto < .12 ? 0 : Math.min(1000, k * 60);
          O.anim.set(i, { b, de, hasta: p, t0: 0, dura, espera });
          fin = Math.max(fin, dura + espera);
        } else {
          O.anim.delete(i);
          O.avance[i] = p;
          O.sucio.add(b);
        }
      });
      if (!fin) return Promise.resolve();
      return new Promise(listo => {
        const mira = () => {
          const quedan = l.some(b => O.anim.get(O.casilla.get(b))?.hasta === p);
          if (!quedan) return listo();
          if (performance.now() - t > fin + 4000) this.terminaAnimaciones(); // la vista está oculta: no se deja a medias
          setTimeout(mira, 120);
        };
        setTimeout(mira, fin);
      });
    }
    despejaEscombros(ids, p, animado) {
      const O = this.O;
      for (const b of Array.isArray(ids) ? ids : [ids]) {
        const i = O.casilla.get(b);
        if (i === undefined || !this.seLevanta(b)) continue;
        if (animado && est.juego) O.anim.set('d' + i, { b, de: O.despeje[i], hasta: clamp(p, 0, 1), t0: 0, dura: 900, espera: 0, limpia: true });
        else { O.anim.delete('d' + i); O.despeje[i] = clamp(p, 0, 1); O.sucio.add(b); }
      }
    }
    reiniciaObra() {
      const O = this.O;
      O.anim.clear();
      O.ids.forEach((b, i) => { if (O.avance[i] || O.despeje[i]) O.sucio.add(b); });
      O.avance.fill(0);
      O.despeje.fill(0);
      this.quitaArboles?.();
    }
    terminaAnimaciones() {
      const O = this.O;
      for (const [i, a] of O.anim) { if (a.limpia) O.despeje[O.casilla.get(a.b)] = a.hasta; else O.avance[i] = a.hasta; O.sucio.add(a.b); }
      O.anim.clear();
    }

    // ------------------------------------------------------------ cada cuadro, antes de dibujar «Después»
    mueveObra() {
      const O = this.O, t = performance.now();
      if (!O.compilado) this.preparaSombreadores(t);
      if (O.juego !== !!est.juego) {
        O.juego = !!est.juego;
        if (O.juego) this.preparaObra(); else this.terminaAnimaciones();
        O.ids.forEach((b, i) => { if (O.avance[i] || O.despeje[i]) O.sucio.add(b); });
      }
      if (!O.listo) return;
      O.uTrama.value = est.cal === 'baja' ? 1 : 0;
      const hechas = O.matHechas[est.cal !== 'baja' && this.fachadas?.activos ? 1 : 0];
      for (const m of O.mallasHechas) m.material = hechas;
      this.fabricaObras(t);
      for (const [i, a] of O.anim) {
        if (!a.limpia && !this.obraLista(a.b)) { this.pideObra(a.b); continue; } // espera a que su geometría esté lista
        if (!a.t0) a.t0 = t + a.espera;
        const k = clamp((t - a.t0) / a.dura, 0, 1), v = a.de + (a.hasta - a.de) * (k * k * (3 - 2 * k) * .6 + k * .4);
        if (a.limpia) O.despeje[O.casilla.get(a.b)] = v; else O.avance[i] = v;
        O.sucio.add(a.b);
        if (k >= 1) O.anim.delete(i);
      }
      for (const [b, limite] of O.gracia) if (t > limite) { O.gracia.delete(b); O.sucio.add(b); }
      if (O.sucio.size) {
        O.cambio = false;
        const l = [...O.sucio];
        O.sucio.clear();
        for (const b of l) this.aplicaObra(b, t);
        if (O.cambio) { O.textura.needsUpdate = true; O.sombraPendiente = true; }
        for (const m of O.mallasHechas) m.visible = O.juego;
      }
      if (Ciudad.renovado) { Ciudad.renovado = false; O.sombraPendiente = true; }
      // las sombras se rehacen por tandas mientras algo cambia
      if (O.sombraPendiente && est.cal !== 'baja' && t - O.sombra > 260) {
        O.sombraPendiente = false;
        O.sombra = t;
        for (const s of est.bici ? soles.slice(0, 2) : soles) s.shadow.needsUpdate = true;
      }
      // una obra sin actividad libera su memoria
      for (const [id, o] of O.obras) {
        if (!o.malla) continue;
        if (o.ids.some(b => { const i = O.casilla.get(b); return O.juego && O.avance[i] > 0 && O.avance[i] < 1 || O.anim.has(i) || O.gracia.has(b); })) o.quieta = t;
        else if (t - o.quieta > 1500) { O.grupo.remove(o.malla); o.malla.geometry.dispose(); O.obras.delete(id); }
      }
    }

    // Pone un edificio en el aspecto que corresponde a su avance
    aplicaObra(b, t) {
      const O = this.O, i = O.casilla.get(b), p = O.juego ? O.avance[i] : 0, h = O.hitoDe.get(b), alza = this.seLevanta(b);
      let activa = false;
      if (p > 0 && p < 1) {
        activa = this.obraLista(b);
        if (!activa) this.pideObra(b);
      }
      const hecho = p >= 1, oculto = hecho || activa;
      // al terminar, la geometría de obra acompaña un momento mientras se crean los remates
      if (hecho && !O.hecho[i] && this.obraLista(b)) O.gracia.set(b, t + 500);
      const valor = activa ? Math.max(p, .001) : hecho && O.gracia.has(b) ? .9995 : 0;
      if (O.datos[i * 4] !== valor) { O.datos[i * 4] = valor; O.cambio = true; }
      if (+oculto !== O.oculto[i]) { O.oculto[i] = +oculto; this.obraEd.detalle.get(b)?.renueva(); this.renuevaCalle?.(b); O.cambio = true; }
      if (+hecho !== O.hecho[i]) { O.hecho[i] = +hecho; O.detalle.get(b)?.renueva(); this.renuevaCalle?.(b); O.cambio = true; }
      if (h) this.aplicaHito(h);
      else {
        if (O.danados.tramos.has(b)) { O.danados.pon(b, !oculto); O.hechos2.pon(b, hecho); }
        else if (O.hechos3.tramos.has(b)) O.hechos3.pon(b, hecho);
      }
      if (!alza) return;
      const resto = O.juego ? 1 - clamp(Math.max(O.despeje[i], (oculto ? p : 0) / LIMPIO), 0, 1) : 1, conLote = !(oculto && p > LOTE);
      if (h) return this.aplanaInvico(h, resto);
      this.aplanaLote(b, resto, conLote);
      if (O.resto[i] !== resto) {
        O.resto[i] = resto;
        const z = this.zonaLote.get(b);
        for (const c of z ? [z.grandes, z.menudos] : []) for (const o of c.partes || []) this.recortaPieza(o, b);
        O.cambio = true;
      }
    }

    aplicaHito(h) {
      const O = this.O, l = h.ids.map(b => O.casilla.get(b)), p = O.juego ? l.reduce((s, i) => s + O.avance[i], 0) / l.length : 0;
      if (h.extra) return h.sel.pon(h.nombre, p < (h.alto ? .6 : 1)); // solo se retira la obra o el daño dibujado encima
      const enObra = p < 1 && l.some(i => O.datos[i * 4] > 0), hecho = p >= 1;
      h.sel.pon(h.nombre, h.alza ? !hecho && !(enObra && p > LOTE) : !hecho && !enObra);
      h.enObra.visible = enObra;
      h.terminado.visible = hecho;
      h.u.uObraH.value.z = p;
    }
    aplanaInvico(h, resto) {
      const l = h.lote;
      if (l.resto === resto || l.resto === undefined && resto === 1) return;
      l.resto = resto;
      const P = l.pos.array;
      l.y.forEach((y, k) => {
        const v = (l.v0 + k) * 3, s = this.suelo(P[v], P[v + 2]) + .12;
        P[v + 1] = resto === 1 ? y : s + (y - s) * (y > s ? resto : 1);
      });
      l.pos.needsUpdate = true;
      this.O.cambio = true;
    }
    aplanaLote(b, resto, visible) {
      const O = this.O, r = this.obraLotes.tramos.get(b);
      if (!r || (r.resto ?? 1) === resto && (r.visible ?? true) === visible) return;
      const { g, pos, nor, idx } = O.lotes, P = g.attributes.position, N = g.attributes.normal, I = g.index;
      if ((r.visible ?? true) !== visible) {
        for (let k = r.i; k < r.i + r.ni; k++) I.array[k] = visible ? idx[k] : 0;
        I.needsUpdate = true;
      }
      for (let k = r.v; k < r.v + r.nv; k++) {
        const s = this.suelo(pos[k * 3], pos[k * 3 + 2]) + .14;
        P.array[k * 3 + 1] = resto === 1 ? pos[k * 3 + 1] : s + (pos[k * 3 + 1] - s) * resto;
        for (let j = 0; j < 3; j++) N.array[k * 3 + j] = (j === 1 ? 1 : 0) * (1 - resto) + nor[k * 3 + j] * resto;
      }
      P.needsUpdate = N.needsUpdate = true;
      r.resto = resto;
      r.visible = visible;
      O.cambio = true;
    }

    // Quita piezas de escombro o tramos de cerramiento según lo que resta de cada lote. Sin b, recorre todos.
    recortaPieza(o, uno) {
      const O = this.O;
      if (!O?.listo) return;
      const tramos = o.tramosLote || o.tramosCerca, atr = o.tramosLote ? o.instanceMatrix : o.geometry.attributes.position;
      for (const [b, [ini, n]] of uno === undefined ? tramos : tramos.has(uno) ? [[uno, tramos.get(uno)]] : []) {
        const resto = O.resto[O.casilla.get(b)];
        if (uno === undefined && resto === 1) continue;
        o.original = o.original || Float32Array.from(atr.array);
        const A = atr.array, B = o.original;
        if (o.tramosLote) {
          for (let k = 0; k < n; k++) {
            const m = (ini + k) * 16;
            A.set(B.subarray(m, m + 16), m);
            if (resto === 1) continue;
            if (k >= Math.ceil(n * resto)) A.fill(0, m, m + 12);
            else { const s = this.suelo(B[m + 12], B[m + 14]) + .1; A[m + 13] = s + (B[m + 13] - s) * resto; }
          }
        } else if (resto > .35) A.set(B.subarray(ini * 3, (ini + n) * 3), ini * 3);
        else A.fill(0, ini * 3, (ini + n) * 3);
        atr.needsUpdate = true;
      }
    }
    sinDano(b) { return !!this.O?.oculto[this.O.casilla.get(b)]; }
    reconstruido(b) { return !!this.O?.hecho[this.O.casilla.get(b)]; }

    // ------------------------------------------------------------ fábrica de obras: una malla por frente
    obraLista(b) { const o = this.O.obras.get(this.frenteDe(b).id); return !!o?.malla && o.tiene.has(b); }
    pideObra(b) {
      const O = this.O, f = this.frenteDe(b), o = O.obras.get(f.id);
      if (o && o.tiene.has(b)) return;
      if (o?.malla) { O.grupo.remove(o.malla); o.malla.geometry.dispose(); for (const q of o.ids) O.sucio.add(q); }
      const ids = f.ids.filter(q => O.avance[O.casilla.get(q)] < 1 || q === b), nueva = { ids, tiene: new Set(ids), malla: null, quieta: 0, k: 0 };
      O.cola = O.cola.filter(q => q !== o);
      O.obras.set(f.id, nueva);
      O.cola.push(nueva);
    }
    fabricaObras(t) {
      const O = this.O, o = O.cola[0];
      if (!o || !O.compilado) return;
      const M = O.taller || (O.taller = new Ciudad.Malla(1 << 15));
      if (!o.k) { M.vacia(); O.tramosTaller = []; }
      while (o.k < o.ids.length) {
        this.edificioEnObra(M, o.ids[o.k++], O.tramosTaller);
        if (performance.now() - t > PLAZO) return;
      }
      if (!o.cierre) { o.cierre = true; return; } // la subida a la tarjeta va en su propio cuadro
      const g = M.geometria(), F = new Uint16Array(M.n * 4);
      for (const { casilla, capa, v0, v1, y0, y1, rem } of O.tramosTaller) for (let v = v0; v < v1; v++) {
        F[v * 4] = casilla;
        F[v * 4 + 1] = capa;
        F[v * 4 + 2] = clamp((M.P[v * 3 + 1] - y0) / (y1 - y0), 0, 1) * 8000;
        F[v * 4 + 3] = v >= rem ? 1 : 0;
      }
      g.setAttribute('fo', new THREE.BufferAttribute(F, 4));
      o.malla = new THREE.Mesh(g, O.mat);
      o.malla.customDepthMaterial = O.prof;
      o.malla.castShadow = o.malla.receiveShadow = true;
      o.quieta = t;
      O.grupo.add(o.malla);
      O.cola.shift();
      for (const b of o.ids) if (O.avance[O.casilla.get(b)] > 0) O.sucio.add(b);
    }
    edificioEnObra(M, b, tramos) {
      const O = this.O, casilla = O.casilla.get(b), h = O.hitoDe.get(b), alza = this.seLevanta(b);
      if (h && !h.alto) return; // la Catedral ya tiene su propio andamio
      const e = this.leeEdificio(b), bajo = Math.min(...e.g);
      const tramo = (capa, v0, y0, rem = 1e9) => {
        let y1 = -1e9;
        for (let v = v0; v < M.n; v++) y1 = Math.max(y1, M.P[v * 3 + 1]);
        if (M.n > v0) tramos.push({ casilla, capa, v0, v1: M.n, y0, y1, rem });
      };
      let v0 = M.n, alto = e.y1, piso = PISO;
      if (h) {
        e.g0 = this.suelo(...h.p[0]);
        alto = e.g0 + h.altos[h.ids.indexOf(b)];
        piso = (alto - e.g0) / e.L;
      } else {
        this.volumen(M, b);
        const rem = M.n;
        this.remates(M, b);
        tramo(0, v0, bajo, rem);
      }
      if (alza) {
        v0 = M.n;
        this.estructura(M, e, piso);
        tramo(1, v0, bajo - .5);
      }
      v0 = M.n;
      this.andamio(M, e, alto);
      tramo(2, v0, bajo);
    }

    // Columnas, placas y varillas de arranque
    estructura(M, e, piso) {
      const q = encoge(e.q, .34), n = q.length, S = e.semilla, V = q.map(p => new THREE.Vector2(p[0], p[1]));
      const caras = n === 4 ? [[0, 1, 2], [0, 2, 3]] : THREE.ShapeUtils.triangulateShape(V, []), placas = e.L - (e.forma === 'plana' ? 0 : 1);
      M.sup(S, LISO, 0, 0);
      M.color(...CONCRETO);
      for (let p = 0; p <= placas; p++) {
        const y = e.g0 + p * piso - (p ? .3 : -.05), gr = p ? .22 : .5;
        for (const s of [1, -1]) {
          const o = M.n;
          for (const [x, z] of q) M.v(x, s > 0 ? y : y - gr, z, 0, s, 0, x - e.cx, 1, z - e.cz, 1);
          for (const t of caras) M.t(o + t[0], o + t[1], o + t[2]);
        }
        q.forEach((a, i) => {
          const c = q[(i + 1) % n], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
          M.plano([a[0], y - gr, a[1], c[0], y - gr, c[1], c[0], y, c[1], a[0], y, a[1]], (c[1] - a[1]) / l, 0, -(c[0] - a[0]) / l, l, gr);
        });
      }
      const col = encoge(e.q, .52), techo = e.g0 + e.L * piso - .3;
      col.forEach((a, i) => {
        const c = col[(i + 1) % n], l = Math.hypot(c[0] - a[0], c[1] - a[1]), k = Math.max(1, Math.round(l / 4.6)), ux = (c[0] - a[0]) / (l || 1), uz = (c[1] - a[1]) / (l || 1);
        if (l < 1.2) return;
        for (let j = 0; j < k; j++) {
          const x = a[0] + (c[0] - a[0]) * j / k, z = a[1] + (c[1] - a[1]) * j / k;
          M.color(...CONCRETO);
          M.caja(x, z, ux, uz, .16, .16, e.g[i] - .4, techo);
          if (e.forma !== 'plana') continue;
          M.color(...VARILLA);
          for (const s of [-1, 1]) M.caja(x + ux * .1 * s, z + uz * .1 * s, ux, uz, .014, .014, techo, techo + .22);
        }
      });
    }

    // Andamio tubular con tablones y malla verde en los costados libres
    andamio(M, e, alto) {
      const { q, m, toca, semilla: S } = e, D0 = .2, D1 = .66; // angosto, para no invadir el andén
      const libre = q.map((a, i) => {
        const c = q[(i + 1) % m], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz);
        if (toca[i] || l < 1.8) return false;
        return [.15, .5, .85].every(t => { const b = this.edificioEn(a[0] + dx * t + dz / l * .85, a[1] + dz * t - dx / l * .85); return b < 0 || b === e.b; });
      });
      const tubo = (x, z, ux, uz, y0, y1) => { // prisma de tres caras: basta para un tubo de 5 cm
        const r = .032, P = [0, 1, 2].map(i => { const g = i * 2.0944 + .5; return [x + Math.cos(g) * r, z + Math.sin(g) * r]; });
        for (let i = 0; i < 3; i++) { const a = P[i], c = P[(i + 1) % 3], g = i * 2.0944 + 1.547; M.plano([a[0], y0, a[1], c[0], y0, c[1], c[0], y1, c[1], a[0], y1, a[1]], Math.cos(g), 0, Math.sin(g), 1, 1); }
      };
      q.forEach((a, i) => {
        if (!libre[i]) return;
        const c = q[(i + 1) % m], l0 = Math.hypot(c[0] - a[0], c[1] - a[1]), ux = (c[0] - a[0]) / l0, uz = (c[1] - a[1]) / l0, nx = uz, nz = -ux;
        // en esquina saliente el andamio da la vuelta
        const saliente = (j, k) => { const p = q[j], r = q[(j + 1) % m], s = q[k], t = q[(k + 1) % m]; return libre[j] && libre[k] && (r[0] - p[0]) * (t[1] - s[1]) - (r[1] - p[1]) * (t[0] - s[0]) > 0; };
        const sig = (i + 1) % m, ant = (i + m - 1) % m, u0 = saliente(ant, i) ? -D1 : 0, u1 = l0 + (saliente(i, sig) ? D1 : 0), l = u1 - u0, n = Math.max(1, Math.round(l / 2.5)), w = l / n;
        const P = (u, d) => [a[0] + ux * u + nx * d, a[1] + uz * u + nz * d], medio = P((u0 + u1) / 2, D1), y0 = Math.max(this.suelo(...P(u0, D1)), this.suelo(...P(u1, D1)), this.suelo(...medio)), tope = alto + .9;
        M.sup(S, LISO, 0, 0);
        M.color(...TUBO);
        for (let j = 0; j <= n; j++) for (const d of [D0, D1]) { const p = P(u0 + j * w, d); tubo(p[0], p[1], ux, uz, this.suelo(p[0], p[1]) - .1, tope); }
        const pisos = Math.max(1, Math.floor((tope - 1 - y0) / 2)), cm = P((u0 + u1) / 2, (D0 + D1) / 2);
        for (let k = 1; k <= pisos; k++) {
          const y = y0 + k * 2;
          M.color(...TABLON);
          M.caja(cm[0], cm[1], ux, uz, l / 2, (D1 - D0) / 2 - .03, y - .05, y, true);
          M.color(...TUBO);
          for (const v of [.5, 1]) if (y + v < tope) M.caja(medio[0], medio[1], ux, uz, l / 2, .022, y + v, y + v + .045, true);
        }
        // riostras en diagonal, alternadas
        for (let k = 0; k <= pisos; k++) for (let j = k % 2; j < n; j += 3) {
          const A = P(u0 + j * w, D1 + .03), B = P(u0 + (j + 1) * w, D1 + .03), y = y0 + k * 2, z = Math.min(y + 2, tope);
          M.plano([A[0], y + .05, A[1], B[0], z - .05, B[1], B[0], z, B[1], A[0], y + .1, A[1]], nx, 0, nz, w, .05);
        }
        // malla: algunos paños quedan sin poner y dejan ver el trabajo
        M.color(...VERDE);
        for (let j = 0; j < n; j++) {
          M.sup(S + j & 255, MALLA, 0, 0);
          const A = P(u0 + j * w, D1 + .05), B = P(u0 + (j + 1) * w, D1 + .05), entrada = i === e.fr && j === n >> 1;
          for (let k = 0; k <= pisos; k++) {
            const z0 = k ? y0 + k * 2 : Math.min(this.suelo(...A), this.suelo(...B)) + .1, z1 = k === pisos ? tope : y0 + k * 2 + 2, azar = rnd(e.b + i * 7.3 + j * 3.1 + k * 11.7);
            if (entrada && !k || azar < .34) continue;
            M.plano([A[0], z0, A[1], B[0], z0, B[1], B[0], z1, B[1], A[0], z1, A[1]], nx, 0, nz, w, z1 - z0);
          }
        }
        // reflectores de trabajo: solo alumbran de noche
        M.sup(S, REFLECTOR, 0, 0);
        M.color(1, .85, .6);
        for (let j = 1; j < n; j += 4) { const p = P(u0 + j * w, D1 - .12); M.caja(p[0], p[1], ux, uz, .13, .05, y0 + 1.72, y0 + 1.9, true); }
      });
    }
  });
}
