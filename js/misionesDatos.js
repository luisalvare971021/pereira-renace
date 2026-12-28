// Contenido del juego: capítulos, personajes y misiones. Datos puros.
// Los personajes son ficticios. Las cifras no se escriben aquí: cada misión señala una clave de COMPARATIVO.datos o un lugar de COMPARATIVO.lugares.
'use strict';
const CAPITULOS = ['Llegar y ayudar', 'Mirar el daño', 'Despejar', 'Reconstruir'];

// Aspecto: camisa en color lineal, pantalón, piel y cabello entre 0 y 1 (los interpreta la figura de movimiento.js)
// pelo: desde .5 es largo
const PERSONAJES = {
  amparo: { nombre: 'Amparo', oficio: 'líder comunitaria', camisa: [.36, .05, .045], pan: .06, piel: .30, pelo: .55, alto: .95 },
  wilson: { nombre: 'Wilson', oficio: 'tendero', camisa: [.10, .17, .30], pan: .55, piel: .55, pelo: .30, alto: 1 },
  yuliana: { nombre: 'Yuliana', oficio: 'auxiliar de enfermería', camisa: [.30, .52, .55], pan: .95, piel: .70, pelo: .70, alto: .94 },
  hernan: { nombre: 'Hernán', oficio: 'ingeniero civil', camisa: [.62, .61, .58], pan: .30, piel: .10, pelo: .14, alto: 1.03 },
  carolina: { nombre: 'Carolina', oficio: 'topógrafa', camisa: [.62, .24, .03], pan: .40, piel: .35, pelo: .60, alto: .96 },
  ofelia: { nombre: 'Ofelia', oficio: 'pasajera del cable', camisa: [.17, .10, .20], pan: .70, piel: .88, pelo: .75, alto: .92 },
  jairo: { nombre: 'Jairo', oficio: 'conductor de volqueta', camisa: [.62, .24, .03], pan: .20, piel: .60, pelo: .43, alto: 1.02 },
  luzmarina: { nombre: 'Luz Marina', oficio: 'maestra', camisa: [.42, .34, .20], pan: .12, piel: .40, pelo: .58, alto: .95 },
  ruben: { nombre: 'Rubén', oficio: 'panadero', camisa: [.62, .61, .58], pan: .95, piel: .20, pelo: .28, alto: .99 },
  nubia: { nombre: 'Nubia', oficio: 'maestra de obra', camisa: [.10, .20, .13], pan: .45, piel: .75, pelo: .69, alto: .97 },
  elias: { nombre: 'Elías', oficio: 'jardinero', camisa: [.16, .20, .12], pan: .52, piel: .50, pelo: .42, alto: .98 }
};

// Pasos. t: 'ir', 'recoge', 'entrega', 'mira', 'carga', 'descarga', 'construye', 'siembra'.
// puntos: [x, z, nombre?]; lugar: nombre en COMPARATIVO.lugares; zona: rectángulo [x0, z0, x1, z1] donde se eligen n edificios con daño.
// en: 'acera' (por defecto) lleva el punto al andén más cercano, 'calzada' al borde de la vía y 'libre' lo deja donde está.
const MISIONES = [
  {
    id: 'centro', cap: 0, titulo: 'Volver al centro', persona: 'amparo', en: [1690, 84, 'libre'], modo: 'pie',
    resumen: 'Recorra a pie los alrededores de la Plaza de Bolívar.',
    dice: ['Buenos días. Soy Amparo. Vivo aquí cerca y llevo semanas sin caminar el centro completo.',
      'Uno cree que ya vio todo en las noticias, pero otra cosa es pararse al frente. ¿Me ayuda a mirar cómo están tres lugares de la plaza?'],
    pasos: [
      { t: 'mira', texto: 'Mire de cerca los lugares marcados', libre: true, puntos: [
        { x: 1655, z: 55, en: 'libre', lugar: 'Catedral de Nuestra Señora de la Pobreza', nombre: 'Catedral' },
        { ed: [1766, 72], nombre: 'Costado oriental de la plaza' },
        { ed: [1657, -123], nombre: 'Clínica Los Nevados', lugar: 'Clínica Los Nevados' }
      ] },
      { t: 'ir', texto: 'Vuelva a la plaza con Amparo', puntos: [[1690, 86, 'Amparo']], en: 'libre', r: 5 }
    ],
    cierra: 'Gracias por acompañarme. Mirar también es una manera de empezar.',
    dato: { lugar: 'Centro de la ciudad' }
  },
  {
    id: 'mercados', cap: 0, titulo: 'Mercados puerta a puerta', persona: 'wilson', en: [1648, 172], modo: 'moto',
    resumen: 'Lleve cuatro mercados en moto a familias del occidente del centro.',
    dice: ['Buenas. Soy Wilson. Entre varios vecinos armamos cuatro mercados.',
      'Son para familias que siguen cerca de sus casas porque no quieren dejarlas solas. En moto se llega más fácil. ¿Los lleva?'],
    pasos: [
      { t: 'recoge', texto: 'Recoja los mercados', objeto: 'mercado', puntos: [[1640, 192, 'Mercados']] },
      { t: 'entrega', texto: 'Entregue los mercados', modo: 'moto', objeto: 'mercado', libre: true, zona: [640, -290, 960, -160], n: 4, d: [2], nombre: 'Familia que espera' }
    ],
    cierra: 'Llegaron los cuatro. Mañana armamos más. Gracias.',
    dato: { clave: 'damnificados_rud' }
  },
  {
    id: 'medicinas', cap: 0, titulo: 'Medicinas para el hospital', persona: 'yuliana', en: [2004, 372], modo: 'carro',
    resumen: 'Lleve en carro dos cajas de medicinas al Hospital San Jorge.',
    dice: ['Hola, soy Yuliana. Estas cajas tienen suero, gasas y medicamentos para la presión.',
      'Van para el San Jorge. No es una carrera: maneje con calma, que todavía hay cuadras cerradas y gente caminando por la calle.'],
    pasos: [
      { t: 'recoge', texto: 'Recoja las cajas de medicinas', objeto: 'botiquin', puntos: [[2008, 386, 'Medicinas']] },
      { t: 'entrega', texto: 'Lleve las medicinas al Hospital San Jorge', modo: 'carro', objeto: 'botiquin', en: 'calzada', r: 9, puntos: [[1231, -356, 'Hospital San Jorge']] }
    ],
    cierra: 'Ya están adentro. Con esto alcanza para varios turnos.',
    dato: { clave: 'salud_afectada', lugar: 'Hospital Universitario San Jorge' }
  },
  {
    id: 'casas', cap: 1, titulo: 'Casa por casa', persona: 'hernan', en: [3006, 470],
    resumen: 'Revise seis edificaciones marcadas entre las calles 3 y 5.',
    dice: ['Soy Hernán, ingeniero. Este barrio tiene muchas marcas de daño y pocas visitas.',
      'Vamos a pasar por seis fachadas para ver qué dicen los registros de cada una. Ojo: un registro no reemplaza una revisión en terreno.'],
    pasos: [
      { t: 'mira', texto: 'Revise las edificaciones marcadas', libre: true, zona: [3015, 380, 3215, 600], n: 6, d: [2, 3] }
    ],
    cierra: 'Seis casas, seis historias. En la ciudad son miles.',
    dato: { clave: 'viviendas_afectadas' }
  },
  {
    id: 'puentes', cap: 1, titulo: 'Los puentes', persona: 'carolina', en: [2249, 694], modo: 'carro',
    resumen: 'Pase por tres puentes, incluido el Viaducto.',
    dice: ['Buenos días, soy Carolina. Estoy anotando qué se sabe de los puentes.',
      'El balance oficial habla de catorce con alguna afectación, pero no dice cuáles. Recorramos tres y miremos qué está documentado y qué no.'],
    pasos: [
      { t: 'ir', texto: 'Cruce el puente de la calle 13', en: 'puente', r: 14, puntos: [[2253, 589, 'Puente de la calle 13']] },
      { t: 'ir', texto: 'Cruce el puente La Máquina', en: 'puente', r: 14, puntos: [[3338, 136, 'Puente La Máquina']] },
      { t: 'ir', texto: 'Suba al Viaducto desde Dosquebradas', en: 'puente', r: 16, puntos: [[2690, -430, 'Viaducto César Gaviria']], alLlegar: 'Viaducto César Gaviria Trujillo' }
    ],
    cierra: 'Tres puentes recorridos. Lo que no se sabe también hay que anotarlo.',
    dato: { clave: 'puentes', lugar: 'Viaducto César Gaviria Trujillo' }
  },
  {
    id: 'cable', cap: 1, titulo: 'La línea del cable', persona: 'ofelia', en: [1530, 716], modo: 'moto',
    resumen: 'Siga las estaciones del Megacable hasta Las Brisas.',
    dice: ['Soy Ofelia. Yo subo en el cable todos los días hasta Villa Santana.',
      'Cuando se detuvo, el barrio quedó lejos de todo. Vaya mirando las estaciones una por una, hasta arriba. La vista vale la pena.'],
    pasos: [
      { t: 'ir', texto: 'Pase por la estación Terminal', r: 16, en: 'calzada', puntos: [[1850, 1335, 'Estación Terminal']] },
      { t: 'ir', texto: 'Pase por la estación UTP', r: 16, en: 'calzada', puntos: [[2607, 1683, 'Estación UTP']] },
      { t: 'ir', texto: 'Suba hasta la estación Las Brisas', r: 16, en: 'calzada', puntos: [[4266.8, 2447.1, 'Estación Las Brisas']] }
    ],
    cierra: 'Desde aquí se ve toda la ciudad. A mí me gusta mirarla antes de bajar.',
    dato: { lugar: 'Megacable' }
  },
  {
    id: 'carga', cap: 2, titulo: 'Primera carga', persona: 'jairo', en: [1672, -48], modo: 'volqueta',
    resumen: 'Aprenda a manejar la volqueta y despeje una esquina junto a la plaza.',
    dice: ['Buenas, soy Jairo. Llevo treinta años manejando volqueta y nunca había cargado algo que doliera tanto.',
      'Lo que sale de aquí fue casa, negocio, oficina. Se carga con respeto y se maneja despacio. ¿Hacemos dos viajes?'],
    pasos: [
      { t: 'carga', texto: 'Cargue la volqueta', modo: 'volqueta', ed: [1640, -10], p: .5 },
      { t: 'descarga', texto: 'Lleve la carga al punto de acopio', modo: 'volqueta' },
      { t: 'carga', texto: 'Cargue lo que falta', modo: 'volqueta', ed: [1640, -10], p: 1 },
      { t: 'descarga', texto: 'Lleve la última carga al punto de acopio', modo: 'volqueta' }
    ],
    despeja: [1590, -40, 1668, 30],
    cierra: 'Esa esquina ya respira. Ahora puede trabajar en cualquier frente de obra de la ciudad: están en el mapa.',
    dato: { clave: 'escombros' }
  },
  {
    id: 'circunvalar', cap: 2, titulo: 'La Circunvalar', persona: 'jairo', en: [2150, 676], modo: 'volqueta',
    resumen: 'Despeje tres lotes de la avenida, incluido el del edificio Invico.',
    dice: ['Aquí estaba el Invico. Todo el que pasaba por la Circunvalar lo tenía de referencia.',
      'Quedan tres lotes por despejar en estas cuadras. Vamos uno por uno.'],
    pasos: [
      { t: 'carga', texto: 'Cargue en el lote del Invico', modo: 'volqueta', ed: [2183, 726], p: 1 },
      { t: 'descarga', texto: 'Lleve la carga al punto de acopio', modo: 'volqueta' },
      { t: 'carga', texto: 'Cargue en el segundo lote', modo: 'volqueta', ed: [2132, 655], p: 1 },
      { t: 'descarga', texto: 'Lleve la carga al punto de acopio', modo: 'volqueta' },
      { t: 'carga', texto: 'Cargue en el último lote', modo: 'volqueta', ed: [2093, 690], p: 1 },
      { t: 'descarga', texto: 'Lleve la última carga', modo: 'volqueta' }
    ],
    cierra: 'La avenida se ve distinta. Falta mucho, pero hoy falta menos.',
    dato: { clave: 'demoliciones_ejecutadas' }
  },
  {
    id: 'clase', cap: 3, titulo: 'Volver a clase', persona: 'luzmarina', en: [640, -196],
    resumen: 'Levante de nuevo un colegio de la carrera 7.',
    dice: ['Soy Luz Marina, maestra. Durante meses mis estudiantes han tenido clase por turnos y por celular.',
      'En el mapa de voluntarios, el colegio de esta cuadra aparece como colapsado o demolido. ¿Me ayuda a imaginarlo otra vez de pie?'],
    pasos: [
      { t: 'recoge', texto: 'Recoja los planos', objeto: 'planos', puntos: [[628, -204, 'Planos']] },
      { t: 'construye', texto: 'Trabaje en los puestos de obra', modo: 'pie', eds: [[591, -151]], n: 5 }
    ],
    cierra: 'Mire los salones. Ojalá pronto no haya que imaginarlos.',
    dato: { clave: 'educacion_afectada', mas: 'estudiantes_presencial' }
  },
  {
    id: 'local', cap: 3, titulo: 'Abrir el local', persona: 'ruben', en: [1812, -62],
    resumen: 'Repare un local del centro para que vuelva a abrir.',
    dice: ['Soy Rubén, panadero. Yo no pido mucho: una pared firme, luz y una puerta que abra.',
      'Si un negocio prende la vitrina, el de al lado se anima. ¿Me da una mano?'],
    pasos: [
      { t: 'recoge', texto: 'Recoja los materiales', objeto: 'materiales', puntos: [[1836, -58, 'Materiales']] },
      { t: 'construye', texto: 'Repare el local y los vecinos', modo: 'pie', zona: [1758, -56, 1860, -12], tope: 9, n: 4 }
    ],
    cierra: 'Mañana a las cinco prendo el horno. Queda invitado.',
    dato: { clave: 'comercio_sin_operar' }
  },
  {
    id: 'cuadra', cap: 3, titulo: 'Una cuadra entera', persona: 'nubia', en: [3100, 566],
    resumen: 'Reconstruya una cuadra de viviendas en el oriente del centro.',
    dice: ['Soy Nubia, maestra de obra. Una casa sola no hace barrio, por eso quiero la cuadra completa.',
      'Usted va por los puestos y yo coordino la cuadrilla. Primero la estructura, después los muros, al final el color.'],
    pasos: [
      { t: 'recoge', texto: 'Recoja los materiales', objeto: 'materiales', puntos: [[3090, 572, 'Materiales']] },
      { t: 'construye', texto: 'Trabaje en los puestos de obra', modo: 'pie', zona: [3015, 470, 3108, 562], tope: 40, n: 5 },
      { t: 'entrega', texto: 'Entregue la cuadra a sus vecinos', objeto: 'llaves', puntos: [[3060, 566, 'Vecinos de la cuadra']] }
    ],
    cierra: 'Así se ve una cuadra viva. Imagínese todas.',
    dato: { clave: 'viviendas_severo_estructural', mas: 'viviendas_afectadas' }
  },
  {
    id: 'bosque', cap: 3, titulo: 'Un bosque para recordar', persona: 'elias', en: [2186, 508, 'libre'], modo: 'pie', silencio: true,
    resumen: 'Siembre 99 árboles en el Parque de la Paz.',
    dice: ['Soy Elías. Traje 99 árboles pequeños.',
      'No hay prisa. Yo voy abriendo la tierra y usted siembra.'],
    pasos: [
      { t: 'siembra', texto: 'Siembre los árboles', modo: 'pie', en: 'libre', libre: true, centro: [2213, 541], n: 9, cada: 11 }
    ],
    cierra: 'Van a tardar en crecer. Aquí los vamos a cuidar.',
    dato: { clave: 'fallecidos_pmu' }
  }
];

// Puntos de acopio ficticios: solo sirven para descargar la volqueta en el juego
const ACOPIOS = [[1905, 905], [2520, 330], [330, 120], [820, 1330], [2650, 1290], [3330, 420], [-1090, 160], [-3560, 1560], [3420, -1500], [4560, 860], [1040, -640], [4700, -2500], [-4700, 700], [2160, 2050]];
