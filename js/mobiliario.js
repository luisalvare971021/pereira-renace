// Semáforos, señales, nomenclatura, redes aéreas, paraderos y demás mobiliario de la calle.
// Los cruces con semáforo, paraderos, reductores, colegios, canecas, bancas y teléfonos salen de OpenStreetMap
// (datos/senales.js). Los tiempos del semáforo y el lugar exacto de postes, señales y redes son simulados.
//
//   ciudad.cruceSemaforo(x, z)         cruce con semáforo más cercano: { nodo, x, z, d, simulado, brazos: [{ brazo, x, z, tx, tz, nombre, luz }] }
//   ciudad.luzSemaforo(nodo, brazo)    'verde' | 'amarillo' | 'rojo', o null si por ahí no hay semáforo
//   ciudad.pasoPeatonal(nodo, brazo)   'siga' | 'termine' | 'espere', o null
'use strict';
{
  const { Cercanos, ALTO_VIA: { ANDEN } } = Ciudad;
  const LUZ = ['verde', 'amarillo', 'rojo'], PASO = ['espere', 'siga', 'termine'];
  const AMARILLO = 3, TODO_ROJO = 2;
  // Códigos de material (cuarto número del color): 1 vidrio, 2 mate, 3 metal, 9 lámina del atlas, 10 revés de lámina,
  // 11 lente vehicular (rojo del color = 0 rojo, 1 amarillo, 2 verde), 12 lente peatonal (0 alto, 1 siga), 13 placa con nombre, 14 luminaria
  const GRIS = [.24, .245, .25, 3], NEGRO = [.018, .018, .02, 2], CONCRETO = [.30, .29, .27, 2], VERDE = [.035, .10, .065, 2];
  const SENAL = { pare: 0, ceda: 1, v30: 2, v50: 3, noParquear: 4, flecha: 5, escolar: 6, peatones: 7, reductor: 8, paradero: 9, semaforo: 10, alto: 11, siga: 12, curva: 13 };

  // rectángulo con coordenadas de atlas: centro, medio ancho, medio alto, mirando a +z (o a -z)
  const lamina = (p, x, y, z, a, h, cod, extra = [0, 0], revers = false) => {
    const s = revers ? -1 : 1, v = [[-a * s, -h, 0, 0], [a * s, -h, 1, 0], [a * s, h, 1, 1], [-a * s, h, 0, 1]];
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const q = v[k];
      p.P.push(x + q[0], y + q[1], z);
      p.C.push(extra[2] ?? .5, .5, .5, cod);
      p.E.push(revers && cod === 10 ? 1 - q[2] : q[2], q[3], extra[0], extra[1]);
    }
  };

  mezcla(class {
    // ------------------------------------------------------------ semáforos: grupos, fases y luz
    armaSemaforos() {
      const G = this.red, N = G.ini.length, toca = G.sal.map(() => []);
      G.brazo = new Array(N * 2).fill(null);           // tramo y extremo de la red -> brazo de vias.js
      G.sem = new Int16Array(N * 2).fill(-1);          // tramo y extremo de llegada -> grupo de luz
      G.corre = new Float32Array(N);                   // corrimiento del tráfico donde hay carros parqueados
      G.quita = new Uint8Array(N);                     // carriles de la izquierda que ocupa la calzada del bus
      G.pintados = Uint8Array.from(G.carr);
      this.despejaCarrilBus();
      for (let e = 0; e < N; e++) { toca[G.a[e]].push([e, 0]); toca[G.b[e]].push([e, 1]); }
      const conLuz = new Map();
      for (const n of this.nodosVia.values()) {
        const id = G.llave.get(Math.round(n.x * 5) + '_' + Math.round(n.z * 5));
        if (id === undefined) continue;
        n.id = id;
        const libres = n.brazos.filter(b => b.cl < 3 || b.t.r.mega);
        for (const [e, f] of toca[id]) {
          const k = G.ini[e] + (f ? G.n[e] - 1 : 0), s = f ? -1 : 1;
          let mejor = null, m = .8;
          for (const b of libres) { const c = (Math.cos(b.ang) * G.tx[k] + Math.sin(b.ang) * G.tz[k]) * s; if (c > m && !b.red && b.t.r.nm === G.nm[e]) { m = c; mejor = b; } }
          if (!mejor) continue;
          mejor.red = [e, f];
          G.brazo[e * 2 + f] = mejor;
          if (mejor.alto) G.pare[e * 2 + f] = Math.min(Math.max(mejor.alto, n.medio ? 0 : G.pare[e * 2 + f]), G.L[e] * .8);
        }
        if (n.semaforo) conLuz.set(id, n);
      }
      // una calle puede venir partida justo antes del cruce: el trozo corto también hace parte de él
      const porId = new Map([...this.nodosVia.values()].map(n => [n.id, n]));
      for (const n of [...conLuz.values()]) if (!n.medio) for (const b of n.brazos) if (b.red && G.L[b.red[0]] < 14) {
        const id = b.red[1] ? G.a[b.red[0]] : G.b[b.red[0]], m = porId.get(id);
        if (m && !conLuz.has(id) && G.grado[id] === 2 && !m.medio) conLuz.set(id, m);
      }
      // un cruce de avenidas partidas son varios nodos: se manejan juntos
      const jefe = new Map([...conLuz.keys()].map(k => [k, k])), raiz = k => { while (jefe.get(k) !== k) k = jefe.get(k); return k; };
      for (let e = 0; e < N; e++) if (G.L[e] < 32 && conLuz.has(G.a[e]) && conLuz.has(G.b[e])) jefe.set(raiz(G.a[e]), raiz(G.b[e]));
      // las calzadas de una misma avenida que se cruzan a pie a media cuadra cambian a la vez
      const medios = [...conLuz].filter(q => q[1].medio);
      for (const [i, n] of medios) for (const [j, m] of medios) if (i < j && Math.hypot(n.x - m.x, n.z - m.z) < 18) jefe.set(raiz(i), raiz(j));
      const juntas = new Map();
      for (const [k, n] of conLuz) { const j = raiz(k); if (!juntas.has(j)) juntas.set(j, []); juntas.get(j).push(n); }
      const S = this.sem = { cruces: [], grupos: [], reloj: 0, nodos: conLuz };
      const rango = b => b.t.r.mega ? .5 : b.cl;
      for (const nodos of juntas.values()) {
        const c = { nodos, grupos: [], ciclo: 0, desfase: 0 }, dentro = new Set(nodos.map(n => n.id)), brazos = [];
        for (const n of nodos) for (const b of n.brazos) if (b.red) {
          const [e, f] = b.red;
          b.interno = dentro.has(f ? G.a[e] : G.b[e]);
          if (b.interno && G.L[e] < 14) continue; // muy corto para detenerse adentro
          brazos.push(b);
        }
        brazos.sort((a, b) => a.interno - b.interno || rango(a) - rango(b) || b.t.r.w - a.t.r.w);
        // primero las llegadas, que son las que forman los grupos; después se acomodan las salidas y los tramos internos
        const manda = b => b.entra && !b.interno;
        for (const b of [...brazos.filter(manda), ...brazos.filter(b => !manda(b))]) {
          const eje = ((b.ang % Math.PI) + Math.PI) % Math.PI, lejos = g => { const d = Math.abs(g.eje - eje); return Math.min(d, Math.PI - d); };
          let g = c.grupos.length ? c.grupos.reduce((p, q) => lejos(q) < lejos(p) ? q : p) : null;
          if (!g || lejos(g) > .62 && c.grupos.length < 3 && manda(b)) {
            g = { eje, cl: rango(b), i: S.grupos.length, brazos: [] };
            c.grupos.push(g);
            S.grupos.push(g);
          }
          g.brazos.push(b);
          b.grupo = g.i;
          if (b.entra) G.sem[b.red[0] * 2 + b.red[1]] = g.i;
        }
        if (!c.grupos.length) continue;
        // el verde se reparte según los carriles que llegan por cada eje, con un mínimo para alcanzar a cruzar a pie
        const m = c.grupos.length, peso = c.grupos.map(g => .1 + g.brazos.reduce((s, b) => s + (b.entra && !b.interno ? G.carr[b.red[0]] : 0), 0)), suma = peso.reduce((s, p) => s + p, 0), minimo = m > 2 ? 11 : 15;
        const verde = m === 1 ? [34] : peso.map(p => minimo + ((m > 2 ? 52 : 48) - minimo * m) * p / suma);
        let t = 0;
        c.grupos.forEach((g, i) => { g.desde = t; g.verde = verde[i]; t += verde[i] + AMARILLO + TODO_ROJO; });
        c.ciclo = c.grupos.length === 1 ? 56 : t; // con una sola vía queda un tiempo solo para quienes cruzan a pie
        c.x = nodos.reduce((s, n) => s + n.x, 0) / nodos.length;
        c.z = nodos.reduce((s, n) => s + n.z, 0) / nodos.length;
        // onda verde: cada cruce se corre según lo que se tarda en llegar a él a 40 km/h por la vía principal
        const b = c.grupos[0].brazos.find(b => b.entra) || c.grupos[0].brazos[0];
        c.desfase = -(c.x * -Math.cos(b.ang) + c.z * -Math.sin(b.ang)) / 11;
        S.cruces.push(c);
      }
      const n = S.grupos.length;
      S.luz = new Uint8Array(n);        // 0 verde, 1 amarillo, 2 rojo
      S.lleva = new Float32Array(n);    // segundos que lleva en ese color
      S.falta = new Float32Array(n);    // segundos que le quedan
      S.pie = new Uint8Array(n);        // cruce a pie frente a ese grupo: 0 espere, 1 siga, 2 termine
      S.alto = Math.max(1, Math.ceil(n / 64));
      S.textura = new THREE.DataTexture(new Uint8Array(64 * S.alto * 4), 64, S.alto, THREE.RGBAFormat);
      S.textura.needsUpdate = true;
      this.U.uFases = { value: S.textura };
      this.avanzaSemaforos(0);
    }
    // Donde la calzada del bus monta sobre la mixta, el tráfico usa solo los carriles que quedan libres
    despejaCarrilBus() {
      const G = this.red, q = { x: 0, y: 0, z: 0, tx: 0, tz: 1, p: 0 }, bus = t => !!t.r.mega;
      for (let e = 0; e < G.ini.length; e++) {
        const n = G.carr[e], w = G.w[e], L = G.L[e];
        if (!G.uni[e] || G.mega[e] || n < 2) continue;
        const tapado = [];
        for (let k = 0; k < n; k++) {
          let c = 0;
          for (const f of [.2, .4, .6, .8]) { this.punto(e, 1, L * f, (k + .5) / n * w - w / 2, q); if (this.enCalzada(q.x, q.z, null, !!G.br[e], .55, bus)) c++; }
          tapado.push(c > 1);
        }
        let a = 0, b = n;
        while (a < n && tapado[a]) a++;
        while (b > a && tapado[b - 1]) b--;
        if (a === b) continue; // todo tapado: es la misma vía dibujada dos veces, se deja igual
        G.quita[e] = a;
        G.carr[e] = b - a;
      }
    }
    avanzaSemaforos(dt) {
      const S = this.sem;
      if (this.calMueble !== est.cal) this.ajustaMuebles();
      if (!S) return;
      S.reloj += dt;
      let cambia = false;
      const D = S.textura.image.data;
      for (const c of S.cruces) {
        const T = ((S.reloj + c.desfase) % c.ciclo + c.ciclo) % c.ciclo;
        if (T < c.T && c.grupos.length > 1) this.reparteVerde(c);
        c.T = T;
        for (const g of c.grupos) {
          const t = (T - g.desde + c.ciclo) % c.ciclo, i = g.i, fin = g.verde + AMARILLO, luz = t < g.verde ? 0 : t < fin ? 1 : 2;
          S.lleva[i] = luz === 2 ? t - fin : luz ? t - g.verde : t;
          S.falta[i] = luz === 2 ? c.ciclo - t : luz ? fin - t : g.verde - t;
          // el paso a pie va al comienzo del rojo; el resto queda para los vehículos que giran
          const pie = luz < 2 || S.lleva[i] < 1.2 || S.lleva[i] > 15 || S.falta[i] < 2 ? 0 : S.lleva[i] > 9 ? 2 : 1;
          if (luz !== S.luz[i] || pie !== S.pie[i] || !dt) { S.luz[i] = D[i * 4] = luz; S.pie[i] = D[i * 4 + 1] = pie; cambia = true; }
        }
      }
      if (cambia) S.textura.needsUpdate = true;
    }
    // Al empezar cada ciclo, el verde se reparte según la fila más larga por carril de cada eje. El ciclo no cambia,
    // así que la onda verde se conserva.
    reparteVerde(c) {
      const G = this.red, O = this.ocupa, n = c.grupos.length;
      if (!O) return;
      let suma = 0, total = 0;
      for (const g of c.grupos) {
        let q = 0;
        for (const b of g.brazos) if (b.entra && !b.interno) { const e = b.red[0]; q = Math.max(q, Math.min(1, O[e * 2 + b.red[1]] / (G.carr[e] * Math.min(G.L[e], 70)))); }
        g.fila = (g.fila ?? .3) * .4 + q * .6;
        suma += g.fila + .12;
        total += g.verde;
      }
      const minimo = n > 2 ? 11 : 14;
      let t = 0;
      for (const g of c.grupos) { g.desde = t; g.verde = minimo + (total - minimo * n) * (g.fila + .12) / suma; t += g.verde + AMARILLO + TODO_ROJO; }
    }
    grupoDe(nodo, brazo) {
      const G = this.red, id = typeof nodo === 'object' && nodo ? nodo.nodo ?? nodo.id : nodo, e = typeof brazo === 'object' && brazo ? brazo.brazo ?? brazo.red?.[0] : brazo;
      if (!this.sem || !(e >= 0)) return -1;
      return G.b[e] === id ? G.sem[e * 2 + 1] : G.a[e] === id ? G.sem[e * 2] : -1;
    }
    luzSemaforo(nodo, brazo) { const g = this.grupoDe(nodo, brazo); return g < 0 ? null : LUZ[this.sem.luz[g]]; }
    pasoPeatonal(nodo, brazo) { const g = this.grupoDe(nodo, brazo); return g < 0 ? null : PASO[this.sem.pie[g]]; }
    cruceSemaforo(x, z, alcance = 400) {
      let mejor = null, m = alcance;
      for (const n of this.sem?.nodos.values() || []) { const d = Math.hypot(n.x - x, n.z - z); if (d < m) { m = d; mejor = n; } }
      if (!mejor) return null;
      const brazos = mejor.brazos.filter(b => b.red && b.entra && this.red.sem[b.red[0] * 2 + b.red[1]] >= 0).map(b => {
        const q = this.puntoBrazo(b, b.alto || 4.5, 0);
        return { brazo: b.red[0], x: q[0], z: q[1], tx: -Math.cos(b.ang), tz: -Math.sin(b.ang), nombre: this.m.names[b.t.r.nm] || '', luz: this.luzSemaforo(mejor.id, b.red[0]) };
      });
      return { nodo: mejor.id, x: mejor.x, z: mejor.z, d: m, simulado: !!mejor.simulado, brazos };
    }
    // Punto a D metros del cruce por el brazo b, corrido lat metros a la derecha de quien llega
    puntoBrazo(b, D, lat) { return this.enTramo(b.t, b.e ? b.t.L - D : D, b.e ? lat : -lat); }

    // Avisa una sola vez, con sobriedad, si quien conduce pasa en rojo. No hay castigo.
    miraRojo() {
      if (this.avisoRojo || !est.bici || est.andar === 'pie' || Math.abs(B.v) < 2) { this.antesRojo = null; return; }
      const v = this.viaMasCercana(B.x, B.z, 1, true), G = this.red;
      if (!v || v.d > v.w / 2 + 1) { this.antesRojo = null; return; }
      const g = B.g * Math.PI / 180, d = (Math.sin(g) * v.tx + Math.cos(g) * v.tz) * Math.sign(B.v) > 0 ? 1 : 0, i = v.e * 2 + d, s = this.sem.luz[G.sem[i]], q = this.antesRojo;
      const k = G.ini[v.e] + (d ? G.n[v.e] - 1 : 0), falta = Math.hypot(G.x[k] - v.x, G.z[k] - v.z) - G.pare[i];
      if (q && q.i === i && q.falta > 0 && falta <= 0 && s === 2 && this.sem.lleva[G.sem[i]] > 1) {
        this.avisoRojo = true;
        if (typeof avisa === 'function') avisa('El semáforo está en rojo. Aquí nadie lo multa, pero hay gente cruzando.', 5200);
      }
      this.antesRojo = G.sem[i] >= 0 ? { i, falta } : null;
    }

    // ------------------------------------------------------------ atlas y material
    atlasSenales() {
      const lz = document.createElement('canvas');
      lz.width = 1024;
      lz.height = 512;
      const c = lz.getContext('2d'), rojo = '#b3141b', amarillo = '#f2b90c', negro = '#141414';
      const en = (i, f) => { c.save(); c.translate(i % 8 * 128 + 64, (i >> 3) * 128 + 64); f(); c.restore(); };
      const poli = (n, r, giro, color) => { c.beginPath(); for (let k = 0; k < n; k++) c.lineTo(Math.cos(giro + k / n * 2 * Math.PI) * r, Math.sin(giro + k / n * 2 * Math.PI) * r); c.closePath(); c.fillStyle = color; c.fill(); };
      const disco = (r, color) => { c.beginPath(); c.arc(0, 0, r, 0, 7); c.fillStyle = color; c.fill(); };
      const texto = (t, tam, y, color = '#fff', w = 110) => { c.font = `bold ${tam}px Arial, Helvetica, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = color; c.fillText(t, 0, y, w); };
      const caja = (x, y, w, h, r, color) => { c.fillStyle = color; c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); c.fill(); };
      const rombo = f => { poli(4, 62, 0, '#1a1a1a'); poli(4, 58, 0, amarillo); poli(4, 53, 0, '#1a1a1a'); poli(4, 50, 0, amarillo); f(); };
      const persona = (x, y, s, color, anda) => {
        c.save(); c.translate(x, y); c.scale(s, s); c.strokeStyle = c.fillStyle = color; c.lineWidth = 9; c.lineCap = 'round'; c.lineJoin = 'round';
        c.beginPath(); c.arc(0, -36, 9, 0, 7); c.fill();
        const l = (...p) => { c.beginPath(); p.forEach(([a, b], i) => c[i ? 'lineTo' : 'moveTo'](a, b)); c.stroke(); };
        c.lineWidth = 15; l([0, -18], [0, 6]); c.lineWidth = 9;
        if (anda) { l([0, 6], [-13, 24], [-17, 44]); l([0, 6], [12, 22], [13, 44]); l([0, -19], [-16, -4], [-19, 8]); l([0, -19], [15, -7], [22, 3]); }
        else { l([-5, 6], [-5, 44]); l([5, 6], [5, 44]); l([-7, -19], [-13, 10]); l([7, -19], [13, 10]); }
        c.restore();
      };
      en(SENAL.pare, () => { poli(8, 62, Math.PI / 8, '#fff'); poli(8, 57, Math.PI / 8, rojo); texto('PARE', 40, 2); });
      en(SENAL.ceda, () => { poli(3, 62, Math.PI / 2, rojo); poli(3, 40, Math.PI / 2, '#fff'); c.translate(0, -14); texto('CEDA', 17, -5, negro); texto('EL PASO', 13, 10, negro); });
      for (const [i, v] of [[SENAL.v30, '30'], [SENAL.v50, '50']]) en(i, () => { disco(62, rojo); disco(48, '#f4f4f0'); texto(v, 54, -4, negro); texto('km/h', 17, 29, negro); });
      en(SENAL.noParquear, () => { disco(62, rojo); disco(48, '#f4f4f0'); texto('E', 74, 5, negro); c.rotate(Math.PI / 4); c.fillStyle = rojo; c.fillRect(-52, -6, 104, 12); });
      en(SENAL.flecha, () => { caja(-62, -24, 124, 48, 5, '#f4f4f0'); caja(-59, -21, 118, 42, 4, '#101010'); c.fillStyle = '#f4f4f0'; c.fillRect(-46, -5, 66, 10); c.beginPath(); c.moveTo(48, 0); c.lineTo(16, -17); c.lineTo(16, 17); c.fill(); });
      en(SENAL.escolar, () => rombo(() => { persona(-13, 4, .62, negro, true); persona(15, 9, .5, negro, true); }));
      en(SENAL.peatones, () => rombo(() => { persona(0, 0, .74, negro, true); }));
      en(SENAL.reductor, () => rombo(() => { c.fillStyle = negro; c.beginPath(); c.moveTo(-34, 14); c.bezierCurveTo(-16, 14, -16, -14, 0, -14); c.bezierCurveTo(16, -14, 16, 14, 34, 14); c.fill(); c.fillRect(-34, 13, 68, 6); }));
      en(SENAL.semaforo, () => rombo(() => { caja(-13, -33, 26, 66, 6, negro); [['#d22', -21], [amarillo, 0], ['#2b6', 21]].forEach(([k, y]) => { c.fillStyle = k; c.beginPath(); c.arc(0, y, 8, 0, 7); c.fill(); }); }));
      en(SENAL.curva, () => rombo(() => { c.strokeStyle = negro; c.lineWidth = 10; c.beginPath(); c.moveTo(-6, 30); c.lineTo(-6, 6); c.quadraticCurveTo(-6, -8, 12, -12); c.stroke(); c.fillStyle = negro; c.beginPath(); c.moveTo(30, -17); c.lineTo(8, -27); c.lineTo(12, 1); c.fill(); }));
      en(SENAL.paradero, () => { // bus de frente
        caja(-60, -60, 120, 120, 10, '#f4f4f0'); caja(-56, -56, 112, 112, 8, '#0d4f9e'); caja(-32, -40, 64, 68, 9, '#f4f4f0'); caja(-26, -28, 52, 26, 3, '#0d4f9e'); c.fillStyle = '#f4f4f0'; c.fillRect(-27, 26, 13, 12); c.fillRect(14, 26, 13, 12);
        c.fillStyle = '#0d4f9e'; for (const x of [-20, 20]) { c.beginPath(); c.arc(x, 13, 5, 0, 7); c.fill(); } texto('PARADERO', 17, 48);
      });
      en(SENAL.alto, () => persona(0, -4, 1.15, '#fff', false));
      en(SENAL.siga, () => persona(0, -4, 1.15, '#fff', true));
      // placas de vehículos (ficticias): última fila, dos por celda; y el aviso de los taxis en la celda 23
      for (let k = 0; k < 16; k++) {
        const x = (k >> 1) * 128, y = 384 + (k % 2) * 64, taxi = k > 12;
        c.fillStyle = '#111'; c.fillRect(x, y, 128, 64);
        c.fillStyle = taxi ? '#eceae2' : '#efc11a'; c.fillRect(x + 3, y + 3, 122, 58);
        c.fillStyle = '#161616'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 37px Arial, Helvetica, sans-serif';
        c.fillText(['RNC', 'PRA', 'OTN', 'QBD'][k % 4] + ' 0' + String(17 + k * 5).slice(-2), x + 64, y + 26, 114);
        c.font = 'bold 13px Arial, Helvetica, sans-serif'; c.fillText('PEREIRA', x + 64, y + 52);
      }
      c.fillStyle = '#f7efd8'; c.fillRect(896, 256, 128, 64); c.fillStyle = '#161616'; c.font = 'bold 50px Arial, Helvetica, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('TAXI', 960, 290, 112);
      const t = new THREE.CanvasTexture(lz);
      t.encoding = THREE.sRGBEncoding;
      t.anisotropy = 8;
      return t;
    }

    materialMueble() {
      const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 });
      m.onBeforeCompile = s => {
        for (const k of ['uNoche', 'uMojado', 'uMapa', 'uCaja', 'uFases', 'uSenales', 'uNombres', 'uT']) s.uniforms[k] = this.U[k];
        s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
          attribute vec4 aC, aE, iD; varying vec4 vC; varying vec2 vQ; varying vec3 vMu, vNm, vF; uniform sampler2D uFases;`)
          .replace('#include <beginnormal_vertex>', `vec3 objectNormal=normal; vC=aC; vQ=aE.xy; vec3 pq=position;
            // aE.zw: celda fija (z>.5: w) o la del elemento; la segunda placa de una esquina gira lo que diga iD.z
            float celda=aE.z>2.5?iD.y:aE.z>.5&&aE.z<1.5?aE.w:iD.x;
            if(aE.z>1.5){ float g=aE.z>2.5?iD.z:0., c=cos(g), n=sin(g); pq=vec3(pq.x*c+pq.z*n,pq.y,pq.z*c-pq.x*n); objectNormal=vec3(objectNormal.x*c+objectNormal.z*n,objectNormal.y,objectNormal.z*c-objectNormal.x*n); }
            vec4 fase=texelFetch(uFases,ivec2(int(mod(iD.w,64.)+.5),int(iD.w/64.)),0)*255.; vF=vec3(celda,fase.xy);`)
          .replace('#include <begin_vertex>', 'vec3 transformed=pq; if(aC.a>12.5&&aC.a<13.5&&celda<-.5) transformed=vec3(0.,2.,0.);')
          .replace('#include <project_vertex>', '#include <project_vertex>\nmat4 aMu=modelMatrix*instanceMatrix; vMu=(aMu*vec4(transformed,1.)).xyz; vNm=mat3(aMu)*objectNormal;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          varying vec4 vC; varying vec2 vQ; varying vec3 vMu, vNm, vF; uniform float uNoche, uMojado, uT; uniform sampler2D uMapa, uSenales, uNombres; uniform vec2 uCaja;
          vec2 qx, qy; vec4 dibujo(float k){ k=floor(k+.5); vec2 q=(vec2(mod(k,8.),floor(k/8.))+vec2(vQ.x,1.-vQ.y))*vec2(.125,.25); return texture2DGradEXT(uSenales,vec2(q.x,1.-q.y),qx*vec2(.125,.25),qy*vec2(.125,.25)); }`)
          .replace('#include <map_fragment>', `float cod=vC.a, rug=.75, met=0.; vec3 emi=vec3(0.); diffuseColor.rgb=vC.rgb; qx=dFdx(vQ); qy=dFdy(vQ);
            if(cod<1.5){ rug=.06; }
            else if(cod<2.5){}
            else if(cod<3.5){ rug=.45; met=.55; }
            else if(cod<9.5){ vec4 d=dibujo(vF.x); if(d.a<.5) discard; diffuseColor.rgb=d.rgb*.82; rug=.42; }
            else if(cod<10.5){ vec4 d=dibujo(vF.x); if(d.a<.5) discard; if(abs(vF.x-5.)<.5){ diffuseColor.rgb=d.rgb*.82; rug=.42; } else { diffuseColor.rgb=vec3(.26,.265,.27); rug=.5; met=.5; } } // la flecha de sentido vial se lee por ambas caras
            else if(cod<11.5){ // lente vehicular: rejilla de puntos led
              float r=length(vQ-.5)*2., on=vC.r<.5?step(1.5,vF.y):vC.r<1.5?step(.5,vF.y)*step(vF.y,1.5):step(vF.y,.5);
              vec3 k=vC.r<.5?vec3(1.,.030,.012):vC.r<1.5?vec3(1.,.42,.012):vec3(.015,1.,.36); vec2 q=fract(vQ*11.)-.5;
              float led=mix(mix(.35,1.3,1.-smoothstep(.10,.42,length(q))),.86,smoothstep(.02,.09,abs(qx.x)+abs(qy.x)));
              diffuseColor.rgb=k*.035+.012; rug=.18; emi=k*on*led*(1.-smoothstep(.86,1.,r))*mix(5.2,3.4,uNoche); }
            else if(cod<12.5){ float siga=vC.r, on=siga>.5?(vF.z>1.5?step(.5,fract(uT*1.6)):step(.5,vF.z)):step(vF.z,.5);
              vec3 k=siga>.5?vec3(.05,1.,.42):vec3(1.,.045,.015); float d=dibujo(siga>.5?12.:11.).a; diffuseColor.rgb=vec3(.02)+k*.03*d; rug=.2; emi=k*d*on*mix(4.4,2.8,uNoche); }
            else if(cod<13.5){ float k=floor(vF.x+.5); vec2 q=(vec2(mod(k,4.),floor(k/4.))+vec2(vQ.x,1.-vQ.y))*vec2(.25,.0625); diffuseColor.rgb=texture2DGradEXT(uNombres,vec2(q.x,1.-q.y),qx*vec2(.25,.0625),qy*vec2(.25,.0625)).rgb*.85; rug=.4; emi=diffuseColor.rgb*uNoche*.10; }
            else { diffuseColor.rgb=vec3(.6,.6,.56); emi=vec3(1.,.80,.55)*9.*uNoche; }
            diffuseColor.rgb*=1.-uMojado*.22*step(cod,3.5);`)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(rug,rug*.55,uMojado);')
          .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=met;')
          .replace('#include <emissivemap_fragment>', `float lz=max(texture2D(uMapa,vMu.xz/uCaja*.5+.5).r,.06)*(.5+.5*normalize(vNm).y);
            totalEmissiveRadiance+=emi+diffuseColor.rgb*vec3(1.,.80,.55)*lz*uNoche*2.6;`);
      };
      m.customProgramCacheKey = () => 'mueble';
      return m;
    }

    // ------------------------------------------------------------ piezas (metros; el frente mira a +z)
    piezasCalle() {
      const nueva = f => { const p = new Pieza(); f(p); const g = p.geometria(42); if (!g.attributes.aE) g.setAttribute('aE', new THREE.Float32BufferAttribute(p.E, 4)); return g; };
      const base = (p, r = .13) => p.tubo([[0, -.12, 0, r], [0, .05, 0, r], [0, .07, 0, r * .55]], 8, CONCRETO);
      // cabeza vehicular de tres luces con placa de contraste y viseras. Centro en el origen
      const cabeza = nueva(p => {
        p.caja(0, 0, -.13, .34, 1.02, .20, NEGRO);
        p.caja(0, 0, -.045, .60, 1.26, .012, NEGRO);
        for (const [x, y, a, h] of [[0, .615, .60, .022], [0, -.615, .60, .022], [.289, 0, .022, 1.21], [-.289, 0, .022, 1.21]]) p.caja(x, y, -.037, a, h, .006, [.62, .44, .05, 2]);
        [.315, 0, -.315].forEach((y, i) => {
          lamina(p, 0, y, -.022, .138, .138, 11, [0, 0, i]);
          // visera: media caña que sobresale
          const n = 9, R = .150, L = .15, v = (k, z) => { const a = (.06 + .88 * k / n) * Math.PI; return [Math.cos(a) * R, y + Math.sin(a) * R, z]; };
          for (let k = 0; k < n; k++) {
            const f = q => L * (.45 + .55 * Math.max(0, Math.sin((.06 + .88 * q / n) * Math.PI)));
            p.cuad(v(k, -.03), v(k, f(k)), v(k + 1, f(k + 1)), v(k + 1, -.03), NEGRO);
            p.cuad(v(k, f(k)), v(k, -.03), v(k + 1, -.03), v(k + 1, f(k + 1)), NEGRO);
          }
        });
      });
      const cabezaPie = nueva(p => {
        p.caja(0, 0, -.10, .30, .60, .17, NEGRO);
        lamina(p, 0, .14, -.012, .115, .115, 12, [0, 0, 0]);
        lamina(p, 0, -.14, -.012, .115, .115, 12, [0, 0, 1]);
        for (const y of [.27, -.005]) p.caja(0, y, .04, .29, .014, .11, NEGRO);
        for (const s of [-1, 1]) for (const y of [.14, -.14]) p.caja(s * .142, y, .025, .012, .25, .08, NEGRO);
      });
      const poste = nueva(p => {
        base(p, .17);
        p.tubo([[0, .05, 0, .057], [0, 3.55, 0, .052], [0, 3.6, 0, .02]], 10, GRIS);
        for (const [y0, y1, c] of [[.10, .45, [.55, .37, .03, 2]], [.45, .80, NEGRO], [.80, 1.15, [.55, .37, .03, 2]]]) p.tubo([[0, y0, 0, .061], [0, y1, 0, .061]], 10, c);
      });
      const mensula = nueva(p => { // el brazo sale hacia -x
        p.caja(0, .06, 0, .42, .16, .42, CONCRETO);
        p.tubo([[0, .1, 0, .105], [0, 4.6, 0, .085], [-.12, 5.35, 0, .078], [-.55, 5.75, 0, .070], [-1.3, 5.92, 0, .062], [-3.75, 6.0, 0, .045]], 10, GRIS);
        for (const [y0, y1, c] of [[.14, .55, [.55, .37, .03, 2]], [.55, .96, NEGRO], [.96, 1.37, [.55, .37, .03, 2]]]) p.tubo([[0, y0, 0, .110], [0, y1, 0, .109]], 10, c);
        p.caja(.02, 1.75, -.16, .30, .46, .18, GRIS);
        p.caja(-3.45, 5.93, -.02, .06, .40, .05, GRIS);
      });
      const senal = nueva(p => {
        p.tubo([[0, -.12, 0, .026], [0, 2.62, 0, .026]], 7, GRIS);
        lamina(p, 0, 2.25, .034, .34, .34, 9, [2, 0]);
        lamina(p, 0, 2.25, .028, .34, .34, 10, [2, 0], true);
      });
      // esquina: dos placas con nombre y, si la vía es de un sentido, la flecha debajo
      const esquina = nueva(p => {
        p.tubo([[0, -.12, 0, .03], [0, 2.86, 0, .03], [0, 2.90, 0, .012]], 8, GRIS);
        for (const [y, m] of [[2.70, 2], [2.44, 3]]) for (const r of [false, true]) lamina(p, .46, y, r ? -.012 : .012, .45, .1125, 13, [m, 0], r);
      });
      const paradero = nueva(p => {
        const w = 1.55;
        for (const x of [-w, w]) for (const z of [-.50, .42]) p.tubo([[x, -.05, z, .04], [x, 2.42, z, .04]], 8, GRIS);
        p.caja(0, 2.47, .02, w * 2 + .5, .07, 1.62, [.42, .43, .43, 3]);
        p.caja(0, 2.42, .80, w * 2 + .5, .17, .05, [.03, .17, .12, 2]);
        for (const x of [-w / 2, w / 2]) p.caja(x, 1.35, -.50, w - .12, 1.55, .014, [.10, .13, .14, 1]);
        for (const y of [.55, 2.14]) p.caja(0, y, -.50, w * 2, .045, .05, GRIS);
        p.caja(0, .46, -.24, 2.3, .05, .34, [.22, .13, .07, 2]);
        for (const x of [-.9, .9]) p.caja(x, .22, -.24, .06, .46, .28, GRIS);
      });
      const caneca = nueva(p => {
        p.tubo([[0, -.05, -.20, .025], [0, 1.02, -.20, .025]], 6, GRIS);
        p.tubo([[0, .30, 0, .15], [0, .34, 0, .175], [0, .82, 0, .205], [0, .84, 0, .19]], 12, VERDE);
        p.tubo([[0, .84, 0, .20], [0, .90, 0, .21], [0, .955, 0, .12]], 12, NEGRO);
        p.caja(0, .87, .17, .20, .07, .10, [.004, .004, .004, 2]);
      });
      const bolardo = nueva(p => {
        p.tubo([[0, -.05, 0, .10], [0, .62, 0, .092], [0, .70, 0, .07], [0, .725, 0, .03]], 10, CONCRETO);
        p.tubo([[0, .50, 0, .0965], [0, .57, 0, .0955]], 10, [.55, .37, .03, 2]);
      });
      const banca = nueva(p => {
        for (const x of [-.72, .72]) { p.caja(x, .21, 0, .12, .44, .44, CONCRETO); p.caja(x, .60, -.21, .10, .50, .08, CONCRETO); }
        for (const z of [-.14, 0, .14]) p.caja(0, .455, z, 1.72, .04, .115, [.20, .115, .06, 2]);
        for (const y of [.63, .77]) p.caja(0, y, -.17, 1.72, .10, .035, [.20, .115, .06, 2]);
      });
      const alcorque = nueva(p => { // cuadro de tierra al pie del árbol
        for (const [x, z, a, l] of [[0, .53, 1.18, .12], [0, -.53, 1.18, .12], [.53, 0, .12, .94], [-.53, 0, .12, .94]]) p.caja(x, .03, z, a, .16, l, CONCRETO);
        p.cuad([-.48, .055, .48], [.48, .055, .48], [.48, .055, -.48], [-.48, .055, -.48], [.052, .038, .025, 2]);
        for (let k = 0; k < 14; k++) { const a = rnd(k + 3) * 6.28, r = .16 + rnd(k + 41) * .28, x = Math.cos(a) * r, z = Math.sin(a) * r, h = .10 + rnd(k + 77) * .14; p.tri([x - .05, .05, z], [x + .05, .05, z + .02], [x + .02, .05 + h, z], [.045, .085, .022, 2]); p.tri([x + .05, .05, z + .02], [x - .05, .05, z], [x + .02, .05 + h, z], [.045, .085, .022, 2]); }
      });
      const gabinete = nueva(p => {
        p.caja(0, .05, 0, .86, .16, .46, CONCRETO);
        p.caja(0, .70, 0, .78, 1.16, .38, [.30, .32, .31, 2]);
        p.caja(0, 1.30, 0, .84, .05, .44, [.26, .28, .27, 2]);
        p.caja(0, .70, .192, .008, 1.06, .004, NEGRO);
        for (const x of [-.2, .2]) for (let k = 0; k < 5; k++) p.caja(x, .32 + k * .045, .193, .24, .016, .006, NEGRO);
      });
      const telefono = nueva(p => {
        p.tubo([[0, -.05, 0, .045], [0, 1.9, 0, .045]], 8, GRIS);
        p.esfera(0, 1.72, .12, .40, .46, .34, 12, 6, [.05, .20, .30, 2], 0, .52);
        p.caja(0, 1.42, .10, .26, .40, .14, [.06, .065, .07, 2]);
        p.caja(-.07, 1.46, .20, .05, .22, .05, NEGRO);
      });
      // poste de concreto de la red eléctrica, con cruceta, aisladores y la luminaria hacia +x
      const concreto = nueva(p => {
        p.tubo([[0, -.2, 0, .165], [0, 5, 0, .135], [0, 9.6, 0, .098]], 9, [.33, .32, .295, 2]);
        p.caja(0, 9.15, .10, 1.9, .10, .09, [.16, .15, .14, 3]);
        for (const x of [-.85, -.30, .85]) p.tubo([[x, 9.18, .10, .018], [x, 9.28, .10, .05], [x, 9.33, .10, .032], [x, 9.38, .10, .048], [x, 9.42, .10, .02]], 7, [.17, .10, .07, 1]);
        for (const y of [6.45, 6.75, 7.05]) p.caja(.16, y, 0, .06, .10, .10, [.17, .10, .07, 2]);
        p.tubo([[.10, 7.75, 0, .026], [.9, 7.98, 0, .024], [1.75, 8.10, 0, .022]], 6, GRIS);
        p.caja(1.95, 8.16, 0, .72, .10, .27, [.24, .25, .25, 3]);
        p.cuad([1.68, 8.105, -.1], [2.22, 8.105, -.1], [2.22, 8.105, .1], [1.68, 8.105, .1], [.6, .6, .56, 14]);
        p.caja(-.14, 1.55, 0, .05, .30, .20, [.02, .14, .30, 2]);
      });
      const transformador = nueva(p => {
        p.tubo([[-.42, 7.35, 0, .27], [-.42, 7.40, 0, .29], [-.42, 8.22, 0, .29], [-.42, 8.30, 0, .27], [-.42, 8.34, 0, .12]], 14, [.25, .27, .27, 2]);
        for (let k = 0; k < 7; k++) { const a = 1.9 + k * .42; p.caja(-.42 + Math.cos(a) * .315, 7.78, Math.sin(a) * .315, .045, .62, .045, [.22, .24, .24, 2]); }
        for (const z of [-.12, .12]) p.tubo([[-.42, 8.3, z, .045], [-.42, 8.42, z, .03], [-.42, 8.52, z, .045], [-.42, 8.58, z, .015]], 7, [.17, .10, .07, 1]);
        for (const y of [7.5, 8.1]) p.caja(-.12, y, 0, .20, .07, .24, GRIS);
      });
      const valla = nueva(p => { // baranda de obra
        for (const y of [.92, .56]) for (let i = 0; i < 6; i++) p.caja(-.75 + i * .30, y, 0, .30, .20, .03, i % 2 ? [.62, .61, .58, 2] : [.66, .19, .03, 2]);
        for (const s of [-.72, .72]) for (const z of [-1, 1]) p.tubo([[s, 1.05, 0, .018], [s, 0, z * .26, .018]], 5, GRIS);
      });
      return { cabeza, cabezaPie, poste, mensula, senal, esquina, paradero, caneca, bolardo, banca, alcorque, gabinete, telefono, concreto, transformador, valla };
    }

    // ------------------------------------------------------------ dónde va cada cosa
    amuebla() {
      const G = this.red, D = this.d.senales || {}, U = this.U, L = {}, choca = this.semaforos;
      this.armaSemaforos();
      U.uSenales = { value: this.atlasSenales() };
      this.nombres = this.atlasNombres();
      U.uNombres = { value: this.nombres.textura };
      for (const k of ['cabeza', 'cabezaPie', 'poste', 'mensula', 'senal', 'esquina', 'paradero', 'caneca', 'bolardo', 'banca', 'alcorque', 'gabinete', 'telefono', 'concreto', 'transformador', 'valla']) L[k] = [];

      // rejilla de lo ya puesto, para que nada quede encima de otra cosa
      const ocupado = new Map(), casilla = (x, z) => Math.floor(x / 4) * 8192 + Math.floor(z / 4);
      const anota = (x, z, r) => { const k = casilla(x, z), l = ocupado.get(k); if (l) l.push(x, z, r); else ocupado.set(k, [x, z, r]); };
      const libre = (x, z, r) => {
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = ocupado.get(casilla(x + i * 4, z + j * 4)); if (l) for (let q = 0; q < l.length; q += 3) if (Math.hypot(l[q] - x, l[q + 1] - z) < l[q + 2] + r) return false; }
        return true;
      };
      for (const f of this.faroles) anota(f[0], f[2], .15);
      const A = this.arbol;
      if (A) for (let i = 0; i < A.n; i++) anota(A.x[i], A.z[i], .35);
      // la rampa de cada paso peatonal queda despejada
      for (const n of this.nodosVia.values()) for (const b of n.brazos) if (b.zona === 1 || b.zona === 3) for (const lado of [-1, 1]) {
        const q = this.puntoBrazo(b, b.zona === 3 ? 0 : b.d + 2, lado * (b.t.r.w / 2 + .46));
        anota(q[0], q[1], 1.35);
      }
      const cabe = (x, z, r) => libre(x, z, r) && this.edificioEn(x, z) < 0 && !this.enCalzada(x, z, null, undefined, .12);
      // lo mismo, exigiendo que ahí haya andén: por brazo de un cruce o por tramo
      const enBrazo = (b, D, lat, r) => { const q = this.puntoBrazo(b, D, lat); return this.hayAnden(b.t, b.e ? b.t.L - D : D, b.e ? lat : -lat) && cabe(q[0], q[1], r) ? q : null; };
      const enCosta = (t, s, lat, r) => { const q = this.enTramo(t, s, lat); return this.hayAnden(t, s, lat) && cabe(q[0], q[1], r) ? q : null; };
      const sobreAnden = (x, z) => { const q = this.enCalzada(x, z, null, false, 1.3); if (!q) return false; const t = q.s.t, s = t.S[q.s.i - 1] + (t.S[q.s.i] - t.S[q.s.i - 1]) * q.t, e = this.enTramo(t, s, 0); return this.hayAnden(t, s, (x - e[0]) * e[3] + (z - e[1]) * e[4]); };
      const poste = (x, y, z) => choca.push([x, y, z]); // andar.js frena al jugador contra estos puntos
      const pon = (tipo, x, z, giro, r, datos = [0, 0, 0, 0], esc = 1, solido = true) => {
        const y = this.suelo(x, z) + ANDEN;
        L[tipo].push([x, y, z, giro, esc, esc, esc, ...datos]);
        anota(x, z, r);
        if (solido) poste(x, y, z);
        return y;
      };
      // Hacia dónde queda quien se acerca en el sentido d del tramo t a un punto a s metros de su inicio. Se mide donde va
      // la señal, no en el cruce: si la calle dobla, no es el mismo rumbo. Es el promedio entre el rumbo de la vía en ese
      // punto y el que lleva hasta 15 m antes, para que en una curva se lea de lejos y de cerca.
      const quienLlega = (t, s, d) => {
        const a = this.enTramo(t, s, 0), b = this.enTramo(t, clamp(s - d * 15, 0, t.L), 0), n = Math.hypot(a[3], a[4]), l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const tx = -a[4] * d / n, tz = a[3] * d / n;
        if (l < 4) return [tx, tz];
        const x = tx + (b[0] - a[0]) / l, z = tz + (b[1] - a[1]) / l, m = Math.hypot(x, z) || 1;
        return [x / m, z / m];
      };
      const llegaBrazo = (b, D) => quienLlega(b.t, b.e ? b.t.L - D : D, b.e ? 1 : -1);
      const haciaVia = (q, lado) => { const l = Math.hypot(q[3], q[4]) * -lado; return [q[3] / l, q[4] / l]; }; // del andén a la calzada
      const mira = (x, z) => Math.atan2(x, z), centro = q => Math.hypot(q.x - 1750, q.z - 100);

      // cerca de un edificio con daño puede haber una obra o una misión: ahí no van paraderos ni carros parqueados
      const danos = new Set(), cuadro = (x, z) => Math.floor(x / 20) * 8192 + Math.floor(z / 20);
      for (let b = 0; b < this.m.nb; b++) if (this.dm[b] & 15) danos.add(cuadro(...this.centro(b)));
      const cercaDeDano = (x, z) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (danos.has(cuadro(x + i * 20, z + j * 20))) return true; return false; };

      // ---- semáforos
      const CERCA = .46, llegadas = [], lineaDe = b => b.alto || G.pare[b.red[0] * 2 + b.red[1]];
      for (const n of this.sem.nodos.values()) for (const b of n.brazos) {
        if (!b.red || b.t.r.br) continue;
        const g = G.sem[b.red[0] * 2 + b.red[1]], h = b.t.r.w / 2, ux = Math.cos(b.ang), uz = Math.sin(b.ang);
        if (b.grupo === undefined) continue;
        if (g >= 0) llegadas.push([n, b, g]);
        // a la derecha de quien llega: el vector derecha es (uz, -ux)
        const cruzan = b.zona === 1 || b.zona === 3, dc = b.zona === 3 ? 0 : b.d + 2, der = b.e ? 1 : -1;
        let derecha = false;
        if (g >= 0) {
          const D0 = lineaDe(b) - .2, q = enBrazo(b, D0, h + CERCA, .28), [cx, cz] = llegaBrazo(b, D0), giro = mira(cx, cz);
          if (q) {
            const y = pon('poste', q[0], q[1], giro, .2);
            L.cabeza.push([q[0] + cx * .19, y + 2.95, q[1] + cz * .19, giro, 1, 1, 1, 0, 0, 0, g]);
            if (cruzan) { const a = this.puntoBrazo(b, D0 - .13, h + CERCA); L.cabezaPie.push([a[0], y + 2.02, a[1], mira(...haciaVia(q, der)), 1, 1, 1, 0, 0, 0, b.grupo]); derecha = true; }
          }
          // del otro lado del cruce, sobre la calzada por la que se sigue derecho
          let c = b, m = n, o = null;
          for (let v = 0; v < 3; v++) {
            o = null;
            let t = .8;
            for (const w of m.brazos) if (w !== c && w.red) { const d = -(Math.cos(w.ang) * ux + Math.sin(w.ang) * uz); if (d > t) { t = d; o = w; } }
            if (!o || !o.interno) break;
            const otro = o.red[1] ? G.a[o.red[0]] : G.b[o.red[0]], sig = this.sem.nodos.get(otro);
            const e = sig && G.brazo[o.red[0] * 2 + 1 - o.red[1]];
            if (!e) break;
            m = sig; c = e; o = null;
          }
          // si la rampa u otro poste ocupa la esquina, se corre un poco por la misma cuadra
          const lejos = Math.max(...m.brazos.map(w => w.t.r.w / 2)) + CERCA, esquina = o ? [.35, 0, .7, -.4, 3.8].map(D => this.puntoBrazo(o, o.corte + D, -(o.t.r.w / 2 + CERCA))) : [[m.x - ux * lejos, m.z - uz * lejos]];
          const P = esquina.find(p => cabe(p[0], p[1], .28) && sobreAnden(p[0], p[1]));
          if (P) {
            const grande = b.cl < 2 && b.t.r.w > 5, tipo = o && grande ? 'mensula' : 'poste', y = pon(tipo, P[0], P[1], mira(ux, uz), .25);
            if (tipo === 'mensula') { // el brazo va hacia la izquierda de quien llega, sobre la calzada
              const X = -uz, Z = ux, a = Math.min(3.45, o.t.r.w * .5 + .4) / 3.45, u = L.mensula[L.mensula.length - 1];
              u[4] = a; u[5] = 1; u[6] = 1;
              L.cabeza.push([P[0] + X * 3.45 * a + cx * .14, y + 5.36, P[1] + Z * 3.45 * a + cz * .14, giro, 1, 1, 1, 0, 0, 0, g]);
            }
            L.cabeza.push([P[0] + cx * .20, y + (tipo === 'mensula' ? 3.1 : 2.95), P[1] + cz * .20, giro, 1, 1, 1, 0, 0, 0, g]);
          }
        }
        if (cruzan) for (const lado of derecha ? [-1] : [1, -1]) {
          const q = enBrazo(b, dc + 1.85, lado * (h + CERCA), .28);
          if (!q) continue;
          const y = pon('poste', q[0], q[1], 0, .2);
          L.poste[L.poste.length - 1][5] = .72;
          const [vx, vz] = haciaVia(q, lado * der); // mira a quien espera en el andén del frente
          L.cabezaPie.push([q[0] + vx * .10, y + 2.12, q[1] + vz * .10, mira(vx, vz), 1, 1, 1, 0, 0, 0, b.grupo]);
        }
      }

      // toda llegada debe ver al menos una luz de su grupo; si la esquina no tenía espacio se busca otro sitio
      const laVe = (n, b, g) => {
        const [ux, uz] = llegaBrazo(b, lineaDe(b)), p = this.puntoBrazo(b, lineaDe(b) + 8, 0);
        return L.cabeza.some(c => {
          if (c[10] !== g || Math.hypot(c[0] - n.x, c[2] - n.z) > 45 || Math.sin(c[3]) * ux + Math.cos(c[3]) * uz < .85) return false;
          const dx = c[0] - p[0], dz = c[2] - p[1], ad = -(dx * ux + dz * uz);
          return ad > 3 && Math.abs(dx * uz - dz * ux) < ad * .7 && -(dx * Math.sin(c[3]) + dz * Math.cos(c[3])) > Math.hypot(dx, dz) * .78;
        });
      };
      const enSeparador = (x, z) => { const q = this.enCalzada(x, z, null, false, 2.5, t => t.separa); if (!q) return false; const t = q.s.t, s = t.S[q.s.i - 1] + (t.S[q.s.i] - t.S[q.s.i - 1]) * q.t, e = this.enTramo(t, s, 0); return this.hayAnden(t, s, (x - e[0]) * e[3] + (z - e[1]) * e[4], true); };
      const plantaCabeza = (n, b, g) => {
        const h = b.t.r.w / 2, ux = Math.cos(b.ang), uz = Math.sin(b.ang), linea = lineaDe(b), [cx, cz] = llegaBrazo(b, linea), giro = mira(cx, cz);
        const cerca = [-.2, .6, 1.5, -1.2, 2.4, -2.2, 3.4, 4.6, -3.4].map(d => linea + d).filter(d => d > .4), lejos = [3, 4.5, 6, 7.5, 9, 11, 13, 15, 18];
        const sitios = [[1, true], [1, false], [-1, true], [-1, false]]; // [lado, antes del cruce o al otro lado]
        const punto = (aca, D, lat) => { if (aca) return this.puntoBrazo(b, D, lat); return [n.x - ux * D + uz * lat, n.z - uz * D - ux * lat]; }; // la derecha de quien llega es (uz, -ux)
        for (const alcance of [0, 5.6]) for (const [lado, aca] of sitios) for (const fuera of alcance ? [.46, .9, 1.5, 2.2, 3, 3.8] : [.46, .3, .8, 1.3, 1.9]) for (const D of aca ? cerca : lejos) {
          const q = punto(aca, D, lado * (h + fuera));
          if (!cabe(q[0], q[1], .28)) continue;
          const firme = sobreAnden(q[0], q[1]) || enSeparador(q[0], q[1]), y = this.suelo(q[0], q[1]) + (firme ? ANDEN : .03), tipo = alcance ? 'mensula' : 'poste';
          let c = [q[0] + cx * .19, y + 2.95, q[1] + cz * .19, giro, 1, 1, 1, 0, 0, 0, g];
          const u = [q[0], y, q[1], mira(ux, uz), 1, 1, 1, 0, 0, 0, 0];
          if (alcance) {
            const a = Math.min(alcance, fuera + h * .5) / 3.45, X = -uz * lado, Z = ux * lado;
            u[4] = a;
            if (lado < 0) u[3] = mira(-ux, -uz);
            c = [q[0] + X * 3.45 * a + cx * .14, y + 5.36, q[1] + Z * 3.45 * a + cz * .14, giro, 1, 1, 1, 0, 0, 0, g];
          }
          L.cabeza.push(c);
          if (!laVe(n, b, g)) { L.cabeza.pop(); continue; }
          L[tipo].push(u);
          anota(q[0], q[1], .2);
          poste(q[0], y, q[1]);
          return true;
        }
        return false;
      };
      for (const [n, b, g] of llegadas) if (!laVe(n, b, g) && !plantaCabeza(n, b, g)) { G.sem[b.red[0] * 2 + b.red[1]] = -1; b.sinLuz = true; } // sin luz a la vista nadie obedece una que no existe

      // ---- señales de tránsito
      const LAMINA = .36; // medio ancho de la lámina, con holgura
      // Señal para quien avanza en el sentido d del tramo t, a s metros de su inicio y del lado dado (d: su derecha).
      // Si ahí no cabe entera se prueba en los corrimientos de atras, en metros antes de ese punto. No va donde otra
      // calzada le quede tan cerca como la suya, ni en un separador angosto donde la del otro lado la vería por detrás, ni en
      // plena curva, ni donde una casa la tape a 15 o a 8 metros, ni donde deje menos de 60 cm de paso hasta la fachada.
      const porDetras = (t, q, lado, x, z) => {
        const ya = new Set([t]), afuera = lado / Math.hypot(q[3], q[4]), X = q[0] + q[3] * afuera, Z = q[1] + q[4] * afuera;
        for (let c; (c = this.enCalzada(X, Z, null, !!t.r.br, 1, o => !ya.has(o) && o.r !== t.r && o.r.cl < 3)); ya.add(c.s.t)) {
          const o = c.s.t, i = c.s.i, dx = o.X[i] - o.X[i - 1], dz = o.Z[i] - o.Z[i - 1], derecha = (Z - o.Z[i]) * dx - (X - o.X[i]) * dz > 0;
          if ((dx * x + dz * z) * (o.r.uni || derecha ? 1 : -1) > Math.hypot(dx, dz) * .35) return true;
        }
        return false;
      };
      const tapada = (t, s, d, q, x, z) => [15, 8].some(D => {
        const v = clamp(s - d * D, 0, t.L), e = this.enTramo(t, v, d * t.r.w / 4), falta = D - Math.abs(s - v); // si la cuadra es más corta, sigue derecho
        return [-.25, .25].some(a => {
          const ax = q[0] + z * a, az = q[1] - x * a, dx = e[0] + x * falta - ax, dz = e[1] + z * falta - az, l = Math.hypot(dx, dz);
          return this.hastaFachada(ax + dx / l * .6, az + dz / l * .6, dx / l, dz / l, l - .6) < 99;
        });
      });
      const senal = (t, s0, d, celda, atras = [0, 3, 6, 10, 15], lado = d) => {
        const desde = t.b0?.corte || 0, hasta = t.L - (t.b1?.corte || 0), lat = lado * (t.r.w / 2 + CERCA);
        for (const c of atras) {
          const s = s0 - d * c;
          if (s < desde || s > hasta) continue;
          const q = enCosta(t, s, lat, LAMINA);
          if (!q || this.enCalzada(q[0], q[1], null, undefined, CERCA + .5, o => o.r !== t.r && o.r.cl < 3)) continue;
          const [x, z] = quienLlega(t, s, d);
          const dobla = [-4, 0, 4].some(o => { const e = this.enTramo(t, clamp(s + o, 0, t.L), 0); return (e[3] * z - e[4] * x) * d < Math.hypot(e[3], e[4]) * .8; });
          if (dobla || this.hastaFachada(q[0], q[1], q[3] * lado, q[4] * lado, 1) < .6) continue;
          if ([-LAMINA, LAMINA].some(a => this.edificioEn(q[0] + z * a, q[1] - x * a) >= 0 || this.enCalzada(q[0] + z * a, q[1] - x * a))) continue;
          if (porDetras(t, q, lado, x, z) || tapada(t, s, d, q, x, z)) continue;
          pon('senal', q[0], q[1], mira(x, z), LAMINA, [celda, 0, 0, 0]);
          return true;
        }
        return false;
      };
      for (const n of this.nodosVia.values()) for (const b of n.brazos) {
        if (!b.senal || b.t.r.br || !b.t.urb) continue;
        const linea = (b.alto || b.corte + 1.5) + .6, s = b.e ? b.t.L - linea : linea, d = b.e ? 1 : -1, atras = [0, .8, 1.6, 2.6, 3.8, 5];
        b.conPare = senal(b.t, s, d, SENAL.pare, atras) || !!b.t.r.uni && senal(b.t, s, d, SENAL.pare, atras, -d); // en un solo sentido también sirve la izquierda
      }
      for (const [x, z] of D.ceda || []) { // en doble sentido la lee quien va hacia el cruce más cercano
        const q = this.enCalzada(x, z, null, false, 1);
        if (!q) continue;
        const t = q.s.t, s = t.S[q.s.i - 1] + (t.S[q.s.i] - t.S[q.s.i - 1]) * q.t;
        senal(t, s, t.r.uni || s > t.L / 2 ? 1 : -1, SENAL.ceda);
      }
      const avance = new Map();
      this.tramos.forEach((t, i) => {
        const r = t.r;
        if (r.cl > 2 || r.br || !t.urb || t.L < 45) return;
        const deCentro = centro({ x: t.X[0], z: t.Z[0] }) < 900;
        for (const d of r.uni ? [1] : [1, -1]) {
          const k = r.nm + '_' + d, lleva = (avance.get(k) || 500 * rnd(r.nm + 3)) + t.L;
          if (r.cl < 2 && lleva > 520) { avance.set(k, 0); senal(t, t.L * .42, d, r.cl < 1 || !deCentro ? SENAL.v50 : SENAL.v30); }
          else avance.set(k, lleva);
          if (r.cl === 2 && rnd(i * 3.7 + d) < .05) senal(t, t.L * .3, d, SENAL.v30);
          if (r.cl < 2 && r.uni && t.L > 60 && rnd(i * 1.9) < (deCentro ? .55 : .15)) senal(t, t.L * .62, d, SENAL.noParquear);
          if (rnd(i * 5.1 + d) < .1 && (d > 0 ? t.b1 : t.b0)?.n.semaforo && t.L > 70) senal(t, d > 0 ? t.L - 48 : 48, d, SENAL.semaforo);
        }
      });
      for (const [t, s] of this.lomos || []) for (const d of t.r.uni ? [1] : [1, -1]) if (s - d * 14 > 2 && s - d * 14 < t.L - 2) senal(t, s - d * 14, d, SENAL.reductor);
      // zona escolar: antes de llegar, por la calle más cercana a cada colegio
      const yaEscolar = new Set();
      for (const [x, z] of D.colegio || []) {
        const v = this.viaMasCercana(x, z, 2);
        const q = v && v.d < 75 && this.enCalzada(v.x, v.z, null, false, .5);
        if (!q || yaEscolar.has(q.s.t) || q.s.t.r.cl > 2) continue;
        const t = q.s.t, s = t.S[q.s.i - 1] + (t.S[q.s.i] - t.S[q.s.i - 1]) * q.t;
        yaEscolar.add(t);
        for (const d of t.r.uni ? [1] : [1, -1]) {
          senal(t, clamp(s - d * 22, 4, t.L - 4), d, SENAL.escolar);
          senal(t, clamp(s - d * 14, 7, t.L - 7), d, SENAL.v30);
        }
      }

      // ---- nomenclatura: una por esquina con dos nombres distintos
      // giro que lleva el eje x del modelo por la cuadra que arranca a D metros del cruce, hacia afuera
      const aLoLargo = (b, D) => {
        const p = this.puntoBrazo(b, D, 0), q = this.puntoBrazo(b, D + 8, 0), k = b.e ? 1 : -1, x = q[0] - p[0], z = q[1] - p[1];
        return Math.hypot(x, z) > 2 ? Math.atan2(-z, x) : Math.atan2(-p[3] * k, -p[4] * k);
      };
      for (const n of this.nodosVia.values()) {
        if (!n.real || n.brazos.length < 3) continue;
        let puestas = 0;
        const m = n.brazos.length;
        for (let i = 0; i < m && puestas < (centro(n) < 900 ? 2 : 1); i++) {
          const j = (i + (Math.round(n.x) & 3)) % m, a = n.brazos[j], b = n.brazos[(j + 1) % m];
          if (a.t.r.br || b.t.r.br || !a.t.urb || a.cl > 2 || b.cl > 2 || a.t.r.nm === b.t.r.nm) continue;
          const na = this.m.names[a.t.r.nm], nb = this.m.names[b.t.r.nm];
          if (!na || !nb || puestas && Math.hypot(n.ex - a.x, n.ez - a.z) > 99) continue;
          let da = b.ang - a.ang;
          if (da <= 0) da += 2 * Math.PI;
          if (da > 2.7 || da < .5) continue;
          // la esquina queda del lado del brazo siguiente; a la izquierda de quien llega por a
          // (cada costado de la vía tiene su propio corte: el del otro lado puede quedar a 30 m si ahí se abre otra calle)
          const ca = (a.e ? a.t.fin : a.t.ini)[a.e ? 0 : 1], cb = (b.e ? b.t.fin : b.t.ini)[b.e ? 1 : 0];
          const D0 = Math.max(ca - .15, 1), h = a.t.r.w / 2 + CERCA, ga = aLoLargo(a, D0), gb = aLoLargo(b, cb);
          // cada placa se extiende a lo largo de su vía (eje x del modelo hacia afuera del cruce) y no se mete en la fachada
          const libres = q => [ga, gb].every(g => [.46, .92].every(o => this.edificioEn(q[0] + Math.cos(g) * o, q[1] - Math.sin(g) * o) < 0));
          let q = enBrazo(a, D0, -(h + .1), .3);
          if (!q || !libres(q)) { // no hay campo donde arranca la cuadra: en la punta del andén, si las dos calles lo tienen
            const D = ca - 1.6;
            q = this.puntoBrazo(a, D, -(h + .4));
            if (D < 2 || !this.hayAnden(a.t, a.e ? a.t.L - D0 : D0, a.e ? -1 : 1) || !this.hayAnden(b.t, b.e ? b.t.L - cb : cb, b.e ? 1 : -1) || !cabe(q[0], q[1], .3) || !libres(q)) continue;
          }
          const o = [0, 0, 0, 0];
          pon('esquina', q[0], q[1], ga, .12, o);
          const u = L.esquina[L.esquina.length - 1];
          u[9] = gb - ga;
          u.nombres = [na, nb];
          u.cl = [a.cl, b.cl];
          puestas++;
          // sentido único: la flecha señala hacia donde se circula. Va solo donde alguien que llega por otra calle la tiene de frente
          if (a.t.r.uni && centro(n) < 1500 && a.sale !== a.entra && n.brazos.some(o => o.entra && o.cl < 3 && Math.abs(Math.sin(o.ang - a.ang)) > .7)) {
            const f = [q[0], u[1] - .22, q[1], ga + (a.sale ? 0 : Math.PI), .8, 1, .8, SENAL.flecha, 0, 0, 0];
            f.brazo = a;
            L.senal.push(f);
          }
        }
      }

      // ---- bolardos junto a las rampas del centro
      for (const n of this.nodosVia.values()) if (n.real && centro(n) < 750) for (const b of n.brazos) if (b.zona === 1 && b.cl < 3) for (const lado of [-1, 1]) for (const o of [.35, 3.65]) {
        const q = enBrazo(b, b.d + o, lado * (b.t.r.w / 2 + .36), .16);
        if (q) pon('bolardo', q[0], q[1], 0, .12);
      }

      // ---- paraderos
      for (const [x, z, techo, nombre] of D.parada || []) {
        const v = this.enCalzada(x, z, null, false, 7);
        const w = this.viaMasCercana(x, z, 1);
        if (!w || w.d > 25) continue;
        const c = v && !v.s.t.r.br ? v : this.enCalzada(w.x, w.z, null, false, .5);
        if (!c || c.s.t.r.cl > 2 || c.s.t.r.br) continue;
        const t = c.s.t, s = clamp(t.S[c.s.i - 1] + (t.S[c.s.i] - t.S[c.s.i - 1]) * c.t, 8, Math.max(8, t.L - 8)), e0 = this.enTramo(t, s, 0), lado = (x - e0[0]) * e0[3] + (z - e0[1]) * e0[4] >= 0 ? 1 : -1;
        const h = t.r.w / 2, hondo = this.hastaFachada(...(q => [q[0], q[1], q[3] * lado, q[4] * lado])(this.enTramo(t, s, lado * h)), 6), giro = mira(-e0[3] * lado, -e0[4] * lado);
        const q = this.enTramo(t, s, lado * (h + 1.55));
        if (hondo > 3 && !cercaDeDano(q[0], q[1]) && [-1.6, 0, 1.6].every(o => { const p = this.enTramo(t, s + o, lado * (h + 1.55)); return cabe(p[0], p[1], .7); })) {
          const y = pon('paradero', q[0], q[1], giro, 1.7, [0, 0, 0, 0], 1, false);
          for (const o of [-1.55, 1.55]) for (const f of [1.13, 2.05]) { const p = this.enTramo(t, s + o, lado * (h + f)); poste(p[0], y, p[1]); }
          for (const o of [-.8, 0, .8]) { const p = this.enTramo(t, s + o, lado * (h + 1.95)); poste(p[0], y, p[1]); }
        }
        const va = t.r.uni ? 1 : lado; // sentido en que se circula junto a ese andén
        senal(t, s + 2.3 * va, va, SENAL.paradero, [0, -.8, -1.6, 4.6, 5.4], lado);
      }

      // ---- canecas, bancas, teléfonos y gabinetes
      const alAnden = (x, z, hasta) => {
        const q = this.enCalzada(x, z, null, false, hasta);
        if (!q || q.s.t.r.cl > 2) return null;
        const t = q.s.t, s = t.S[q.s.i - 1] + (t.S[q.s.i] - t.S[q.s.i - 1]) * q.t, e0 = this.enTramo(t, s, 0), lado = (x - e0[0]) * e0[3] + (z - e0[1]) * e0[4] >= 0 ? 1 : -1;
        return { p: enCosta(t, s, lado * (t.r.w / 2 + CERCA), .22), nx: e0[3] * lado, nz: e0[4] * lado };
      };
      for (const [tipo, lista, r] of [['caneca', D.caneca, .22], ['telefono', D.telefono, .3]]) for (const [x, z] of lista || []) {
        const a = alAnden(x, z, 9);
        if (a?.p) pon(tipo, a.p[0], a.p[1], mira(a.nx, a.nz), r);
      }
      for (const [x, z] of D.banca || []) if (Math.hypot(x - 1700, z - 90) > 90 && cabe(x, z, .8)) {
        const v = this.viaMasCercana(x, z, 1), y = this.suelo(x, z), a = v && v.d < v.w / 2 + 4 ? ANDEN : .03;
        L.banca.push([x, y + a, z, v ? mira(v.x - x, v.z - z) : 0, 1, 1, 1, 0, 0, 0, 0]);
        anota(x, z, .9);
      }
      this.tramos.forEach((t, i) => {
        const r = t.r, c = centro({ x: t.X[0], z: t.Z[0] });
        if (r.cl > 2 || r.br || !t.urb || t.L < 40) return;
        for (const lado of [-1, 1]) {
          if (c < 800 && rnd(i * 2.3 + lado) < .62) { // una caneca por cuadra y costado en el centro
            const q = enCosta(t, t.L * (.35 + .3 * rnd(i + lado * 9)), lado * (r.w / 2 + CERCA), .22);
            if (q) pon('caneca', q[0], q[1], mira(q[3] * lado, q[4] * lado), .22);
          }
          if (rnd(i * 7.7 + lado * 3) < (r.cl < 2 ? .22 : .05)) {
            const q = enCosta(t, t.L * (.2 + .5 * rnd(i * 5 + lado)), lado * (r.w / 2 + .52), .45);
            if (q) pon('gabinete', q[0], q[1], mira(q[3] * lado, q[4] * lado), .45);
          }
        }
      });
      if (A) for (let i = 0; i < A.n; i++) { // cuadro de tierra de los árboles que nacen en el andén
        const x = A.x[i], z = A.z[i];
        const c = Math.abs(x) < 5200 && this.enCalzada(x, z, null, false, 2, t => t.ancho?.some(a => a > 0));
        if (!c || this.enCalzada(x, z, null, undefined, .55)) continue;
        const t = c.s.t, s = t.S[c.s.i - 1] + (t.S[c.s.i] - t.S[c.s.i - 1]) * c.t, e = this.enTramo(t, s, 0), lat = (x - e[0]) * e[3] + (z - e[1]) * e[4];
        if (!this.hayAnden(t, s, lat) || Math.abs(lat) > t.r.w / 2 + t.ancho[lat > 0 ? 1 : 0] - .2) continue; // debe caer sobre el andén
        const v = this.viaMasCercana(x, z, 1);
        if (v && this.urbano(x, z)) L.alcorque.push([x, this.suelo(x, z) + ANDEN, z, Math.atan2(v.tx, v.tz), 1, 1, 1, 0, 0, 0, 0]);
      }

      // ---- postes de concreto y redes aéreas en las calles de barrio
      this.cuelgaRedes(L);

      // ---- una valla frente a cada edificio colapsado (solo se ve después del terremoto y mientras no se recupere)
      for (let b = 0; b < this.m.nb; b++) if ((this.dm[b] & 15) === 3) {
        const [x, z] = this.centro(b), q = this.enCalzada(x, z, null, false, 1) ? null : this.viaMasCercana(x, z, 1);
        if (!q || q.d > 30 || q.br) continue;
        const ux = (x - q.x) / (q.d || 1), uz = (z - q.z) / (q.d || 1);
        for (let o = q.w / 2 + 1.5; o < Math.min(q.d, q.w / 2 + 6); o += .4) {
          const X = q.x + ux * o, Z = q.z + uz * o;
          if (this.edificioEn(X, Z) !== b) continue;
          if (o < q.w / 2 + 2.6) break; // andén angosto: se deja libre el paso
          const c = [q.x + ux * (o - .5), q.z + uz * (o - .5)];
          for (const k of [-1, 1]) { const vx = c[0] + q.tx * k * 1.0, vz = c[1] + q.tz * k * 1.0; if (libre(vx, vz, .5) && this.edificioEn(vx, vz) < 0) { const u = [vx, this.suelo(vx, vz) + ANDEN, vz, mira(ux, uz) + (rnd(b + k) - .5) * .3, 1, 1, 1, 0, 0, 0, 0]; u.b = b; L.valla.push(u); anota(vx, vz, .7); } }
          break;
        }
      }
      this.parquea(cercaDeDano);
      this.dibujaMuebles(L);
      this.muebles = L;
    }

    cuelgaRedes(L) {
      const cables = this.cables = [], enPoste = (p, x, y) => { const c = Math.cos(p[3]) * p[4], s = Math.sin(p[3]) * p[4]; return [p[0] + c * x, p[1] + y * p[4], p[2] - s * x]; };
      const tiende = (a, b) => {
        const d = Math.hypot(a[0] - b[0], a[2] - b[2]);
        if (d < 6 || d > 58) return;
        const voltea = Math.cos(a[3] - b[3]) < 0 ? -1 : 1; // la calle cambió de costado o de sentido
        for (const x of [-.85, -.30, .85]) cables.push([...enPoste(a, x, 9.42), ...enPoste(b, x * voltea, 9.42), .012 * d + .12, .011]);
        for (const [y, g, c] of [[7.05, .012, .016], [6.75, .022, .014], [6.45, .030, .020]]) cables.push([...enPoste(a, .20, y), ...enPoste(b, .20 * voltea, y), c * d + .1, g]);
      };
      const cabos = new Map();
      let k = 0;
      for (const t of this.tramos) if (t.postes?.length) {
        const l = t.postes;
        for (let i = 1; i < l.length; i++) tiende(l[i - 1], l[i]);
        for (const [b, p] of [[t.b0, l[0]], [t.b1, l[l.length - 1]]]) if (b) { if (!cabos.has(b.n)) cabos.set(b.n, []); cabos.get(b.n).push([b, p]); }
        for (const p of l) {
          L.concreto.push([p[0], p[1], p[2], p[3], p[4], p[4], p[4], 0, 0, 0, 0]);
          if (rnd(++k * 1.7) < .16) L.transformador.push(L.concreto[L.concreto.length - 1]);
          (this.sinAcometida ||= []).push([p, k]);
        }
      }
      for (const l of cabos.values()) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (Math.cos(l[i][0].ang - l[j][0].ang) < -.8) tiende(l[i][1], l[j][1]);
    }

    // Acometidas: del poste a las fachadas de su costado y, a veces, a la de enfrente. Se calculan al llegar cerca
    acometidas(p, k) {
      const c0 = Math.cos(p[3]), s0 = Math.sin(p[3]), ax = -c0, az = s0, r = [], y = p[1] + 6.6 * p[4];
      for (const [g, s] of [[-.55, 1], [.12, 1], [.62, 1], [.2, -1]]) {
        if (rnd(k * 3.1 + g) > (s > 0 ? .75 : .35)) continue;
        const c = Math.cos(g), n = Math.sin(g), dx = (ax * c - az * n) * s, dz = (ax * n + az * c) * s, d = this.hastaFachada(p[0], p[2], dx, dz, s > 0 ? 9 : 16);
        if (d > 90 || d < .8) continue;
        const x = p[0] + dx * d, z = p[2] + dz * d, b = this.edificioEn(x + dx * .3, z + dz * .3), alto = b < 0 ? 0 : this.alt[b] - this.suelo(x, z);
        if (alto >= 3) r.push([p[0], y, p[2], x, this.suelo(x, z) + Math.min(alto - .4, 5.2 + rnd(k + g) * .8), z, .035 * d, .008]);
      }
      return r;
    }

    // Cables: cada instancia es una catenaria que la tarjeta gráfica orienta hacia la cámara
    mallaCables() {
      const N = 8, g = new THREE.InstancedBufferGeometry(), P = [], I = [], tope = 1700;
      for (let i = 0; i <= N; i++) P.push(i / N, -1, 0, i / N, 1, 0);
      for (let i = 0; i < N; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setIndex(I);
      const a = ['iA', 'iB', 'iS'].map((n, i) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(tope * (i < 2 ? 3 : 2)), i < 2 ? 3 : 2); g.setAttribute(n, b); return b; });
      const m = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uNoche: this.U.uNoche, uAlto: { value: 860 }, uT: this.U.uT, uViento: this.viento() },
        vertexShader: `attribute vec3 iA, iB; attribute vec2 iS; uniform float uAlto, uT; varying float vO, vZ; ${GLSL_VIENTO}
          vec2 mece; // cuánto lo ladea el viento a mitad del vano y cuánto lo alza
          vec3 en(float t){ float c=4.*t*(1.-t); vec3 p=mix(iA,iB,t); p.y-=(iS.x-mece.y)*c; p.xz+=uViento.xy*mece.x*c; return p; }
          void main(){ float t=position.x, fa=iA.x*.7+iA.z*.4+iS.x*17., f=uViento.z*(.25+1.1*racha(iA.xz)), l=(iS.x+.05)*f;
            mece=vec2(l*(.42+.30*sin(uT*1.55+fa)+.12*sin(uT*2.6+fa*1.7)),l*.10*sin(uT*3.1+fa)); vec4 a=viewMatrix*vec4(en(t),1.), b=viewMatrix*vec4(en(t+.02),1.);
            vec2 d=normalize(b.xy/max(-b.z,.1)-a.xy/max(-a.z,.1)+1e-7); float lejos=max(-a.z,.1), pixel=lejos/(projectionMatrix[1][1]*uAlto*.5), an=max(iS.y,pixel*.55);
            vO=min(1.,iS.y/(pixel*.55))*(1.-smoothstep(120.,175.,lejos)); vZ=-a.z; a.xy+=vec2(-d.y,d.x)*position.y*an; gl_Position=projectionMatrix*a; }`,
        // un cable pegado a la cámara (la de la volqueta va a esa altura) se vería como una banda negra: se desvanece
        fragmentShader: 'varying float vO, vZ; void main(){ gl_FragColor=vec4(vec3(.012),vO*.92*smoothstep(.8,2.6,vZ)); }',
      });
      const malla = new THREE.Mesh(g, m), celdas = new Map(), v = new THREE.Vector3(1e9, 0, 0), tam = new THREE.Vector2();
      malla.frustumCulled = false;
      for (const c of this.cables) { const k = Math.floor((c[0] + c[3]) / 160) * 4096 + Math.floor((c[2] + c[5]) / 160), l = celdas.get(k); if (l) l.push(c); else celdas.set(k, [c]); }
      for (const q of this.sinAcometida || []) { const k = Math.floor(q[0][0] / 80) * 4096 + Math.floor(q[0][2] / 80); let l = celdas.get(k); if (!l) celdas.set(k, l = []); (l.postes ||= []).push(q); }
      g.instanceCount = 0;
      malla.onBeforeRender = (r, e, cam) => {
        m.uniforms.uAlto.value = r.getDrawingBufferSize(tam).y;
        const p = cam.position;
        if (v.distanceTo(p) < 18) return;
        v.copy(p);
        let n = 0;
        if (p.y - this.suelo(p.x, p.z) < 170) for (let i = Math.floor((p.x - 190) / 80); i <= Math.floor((p.x + 190) / 80); i++) for (let j = Math.floor((p.z - 190) / 80); j <= Math.floor((p.z + 190) / 80); j++) {
          const l = celdas.get(i * 4096 + j);
          if (l?.postes) { for (const [q, k] of l.postes) l.push(...this.acometidas(q, k)); l.postes = null; }
          for (const c of l || []) {
            if (n >= tope) break;
            a[0].setXYZ(n, c[0], c[1], c[2]);
            a[1].setXYZ(n, c[3], c[4], c[5]);
            a[2].setXY(n++, c[6], c[7]);
          }
        }
        g.instanceCount = n;
        for (const b of a) b.needsUpdate = true;
      };
      return malla;
    }

    // Atlas de nombres: 64 placas que se pintan a medida que hacen falta
    atlasNombres() {
      const lz = document.createElement('canvas');
      lz.width = lz.height = 1024;
      const c = lz.getContext('2d'), textura = new THREE.CanvasTexture(lz), celda = new Map();
      textura.encoding = THREE.sRGBEncoding;
      textura.anisotropy = 4;
      let turno = 0;
      const pinta = (i, nombre, cl) => {
        const x = i % 4 * 256, y = (i >> 2) * 64;
        c.fillStyle = '#e9ebe6';
        c.fillRect(x, y, 256, 64);
        c.fillStyle = cl < 1 ? '#123f7a' : '#0c4a33';
        c.fillRect(x + 4, y + 4, 248, 56);
        c.fillStyle = '#f3f4ef';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = 'bold 36px Arial, Helvetica, sans-serif';
        c.fillText(nombre, x + 128, y + 34, 236);
      };
      return {
        textura, celda,
        // lista: esquinas ordenadas por cercanía; devuelve la celda de cada nombre
        prepara(lista) {
          turno++;
          const pide = [];
          for (const o of lista) o.nombres.forEach((n, k) => {
            const q = celda.get(n);
            if (q) q.t = turno; else if (pide.length < 64 && !pide.some(p => p[0] === n)) pide.push([n, o.cl[k]]);
          });
          let nuevo = false;
          for (const [n, cl] of pide) {
            let i = celda.size;
            if (i >= 64) {
              const viejo = [...celda].filter(q => q[1].t < turno).sort((a, b) => a[1].t - b[1].t)[0];
              if (!viejo) break;
              i = viejo[1].i;
              celda.delete(viejo[0]);
            }
            celda.set(n, { i, t: turno });
            pinta(i, n, cl);
            nuevo = true;
          }
          if (nuevo) textura.needsUpdate = true;
          for (const o of lista) { o[7] = celda.get(o.nombres[0])?.i ?? -1; o[8] = celda.get(o.nombres[1])?.i ?? -1; }
        },
      };
    }

    // La calidad puede cambiar sin recargar: en baja se ve menos lejos, sin sombras, sin cables, transformadores ni alcorques
    ajustaMuebles() {
      const baja = est.cal === 'baja';
      this.calMueble = est.cal;
      if (this.U.uFino) this.U.uFino.value = baja ? 0 : 1; // detalle de cerca de la calzada
      for (const n in this.mallasMueble) {
        const c = this.mallasMueble[n];
        c.radio = c.lejos * (baja ? .45 : 1);
        c.castShadow = c.sombra && !baja;
        c.visto = null;
        if (n === 'alcorque' || n === 'transformador') c.visible = !baja; // lo que tiene choque nunca se esconde
      }
      if (this.redesAire) this.redesAire.visible = !baja;
    }
    dibujaMuebles(L) {
      const F = this.piezasCalle(), m = this.materialMueble(), g = this.capa('mobiliario', new THREE.Group());
      // [radio en que se ve, cuántos caben, da sombra]
      const R = { cabeza: [420, 170, 0], cabezaPie: [130, 110, 0], poste: [260, 170, 1], mensula: [420, 60, 1], senal: [190, 200, 1], esquina: [150, 90, 1], paradero: [380, 12, 1], caneca: [120, 60, 0], bolardo: [100, 150, 0], banca: [120, 24, 0], alcorque: [120, 160, 0], gabinete: [150, 40, 0], telefono: [120, 10, 0], concreto: [420, 330, 1], transformador: [260, 36, 0], valla: [190, 60, 0] };
      this.mallasMueble = {};
      for (const n in R) {
        if (!L[n].length) continue;
        const c = new Cercanos(F[n], m, L[n], R[n][0], R[n][1], true);
        c.lejos = R[n][0];
        c.sombra = !!R[n][2];
        c.receiveShadow = true;
        this.mallasMueble[n] = c;
        if (n === 'concreto') this.postes.add(c); // hace parte del alumbrado
        else if (n === 'valla') { this.capa('bloqueos', c, this.despues); }
        else g.add(c);
      }
      if (this.mallasMueble.esquina) this.mallasMueble.esquina.antes = cerca => {
        cerca.sort((a, b) => a[0] - b[0]);
        this.nombres.prepara(cerca.map(q => q[1]));
      };
      // el edificio que ya se recuperó no necesita valla
      if (this.mallasMueble.valla) this.mallasMueble.valla.antes = cerca => {
        if (est.juego) for (let i = cerca.length - 1; i >= 0; i--) { const s = this.estadoObra?.(cerca[i][1].b); if (s && s.estado !== 'hoy') cerca.splice(i, 1); }
      };
      if (this.cables.length) g.add(this.redesAire = this.mallaCables());
      this.ajustaMuebles();
    }

    // ------------------------------------------------------------ carros y motos parqueados
    parquea(cercaDeDano) {
      const G = this.red, P = this.parqueados = [], TIPOS = [0, 0, 0, 1, 1, 2, 2, 3, 8], LARGO = [3.6, 4.4, 4.4, 5.1, 4.7, 0, 0, 2, 3.6], lejosDe = [];
      if (typeof MISIONES !== 'undefined') for (const m of MISIONES) { // sin estorbar los puntos de las misiones
        if (m.en) lejosDe.push(m.en);
        for (const p of m.pasos || []) for (const q of p.puntos || []) { const a = Array.isArray(q) ? q : q.ed || [q.x, q.z]; if (typeof a[0] === 'number') lejosDe.push(a); }
      }
      if (typeof ACOPIOS !== 'undefined') lejosDe.push(...ACOPIOS);
      const q = { x: 0, y: 0, z: 0, tx: 0, tz: 1, p: 0 };
      for (let e = 0; e < G.ini.length; e++) {
        const w = G.w[e], L = G.L[e];
        if (G.cl[e] !== 2 || !G.uni[e] || G.br[e] || w < 5.8 || w > 9 || G.carr[e] > 1 || L < 45) continue;
        const k = G.ini[e] + (G.n[e] >> 1);
        if (!this.urbano(G.x[k], G.z[k]) || rnd(e * 1.31) < .25 || !this.tramoLibre(e)) continue;
        const lado = rnd(e * 2.17) < .5 ? -1 : 1, a = G.brazo[e * 2], b = G.brazo[e * 2 + 1], fin = L - Math.max(b?.alto || 0, 7) - 7;
        let s = Math.max(a?.alto || 0, 7) + 5, n = 0;
        while (s < fin) {
          const r = rnd(e * 7.3 + s), motos = r < .13;
          const cabe = (c, d) => { this.punto(e, 1, c, lado * (w / 2 - d), q); return !cercaDeDano(q.x, q.z) && !lejosDe.some(p => Math.hypot(p[0] - q.x, p[1] - q.z) < 15) && this.enCalzada(q.x, q.z, null, false, 0)?.d < w / 2; };
          if (motos) {
            const cuantas = 3 + (r * 40 | 0) % 4;
            for (let i = 0; i < cuantas && s < fin; i++, s += .78) if (cabe(s, 1.02)) {
              const c = .62 * lado, x = q.tx, z = q.tz; // en diagonal, con la llanta contra el sardinel
              P.push([q.x, q.y, q.z, x * Math.cos(c) - z * Math.sin(c), x * Math.sin(c) + z * Math.cos(c), 0, 10, rnd(e + s), n++]);
            }
            s += .8;
          } else if (r < .62) {
            const t = TIPOS[rnd(e * 3.3 + s * 1.9) * TIPOS.length | 0], l = LARGO[t];
            if (cabe(s + l / 2, .98)) { P.push([q.x, q.y, q.z, q.tx, q.tz, q.p, t, rnd(e * 1.7 + s), n++]); }
            s += l + .9 + rnd(s) * .8;
          } else s += 4.5;
        }
        if (n) G.corre[e] = -lado * Math.min(.62, w / 2 - .95 - 1.35);
      }
      this.celdasParqueo = new Map();
      for (const p of P) { const k = Math.floor(p[0] / 60) * 8192 + Math.floor(p[2] / 60), l = this.celdasParqueo.get(k); if (l) l.push(p); else this.celdasParqueo.set(k, [p]); }
    }
    // Parqueados a menos de R metros: fn(parqueado)
    parqueadosCerca(x, z, R, fn) {
      if (!this.celdasParqueo) return;
      for (let i = Math.floor((x - R) / 60); i <= Math.floor((x + R) / 60); i++) for (let j = Math.floor((z - R) / 60); j <= Math.floor((z + R) / 60); j++) for (const p of this.celdasParqueo.get(i * 8192 + j) || []) if (!p.fuera && Math.abs(p[0] - x) < R && Math.abs(p[2] - z) < R) fn(p);
    }
  });
}
