# Pereira Renace

Recorra Pereira (Colombia) después del terremoto del 10 de agosto de 2026 y ayude a reconstruirla, en el navegador.

**Jugar ahora:** https://luisalvare971021.github.io/pereira-renace/

![Pereira Renace](img/portada.jpg)

La ciudad está construida en 3D con datos abiertos: 129.041 edificios, vías, relieve y los daños registrados. El propósito es divulgativo: dar a conocer cómo quedó la ciudad y qué falta para levantarla.

## Qué se puede hacer

- **Reconstruir la ciudad:** 12 misiones en cuatro capítulos (llegar y ayudar, mirar el daño, despejar, reconstruir) y 247 frentes de obra que cubren las edificaciones dañadas.
- **Recorrer libremente:** a pie, en moto, en carro, en volqueta o en bicicleta. A pie se corre, se salta y se trepan muros bajos. Cada vehículo tiene su peso y puede derrapar; al bajarse queda parqueado y puede volver por él. Si hay gente en el camino, frena solo.
- **Visitar 33 lugares emblemáticos:** la Plaza de Bolívar, la Catedral, el Viaducto, el Megacable, la antigua Estación del Ferrocarril, el obelisco del Parque Olaya Herrera, la iglesia de la Valvanera, parques y esculturas, entre otros. También están las 37 estaciones del Megabús que registra el mapa. Cada ficha dice qué se sabe del lugar y qué es aproximado.
- **Ver la ciudad en movimiento:** el tráfico y los peatones reaccionan a quien pasa, y el viento mueve árboles, cables y banderas. En la Plaza de Bolívar las palomas alzan vuelo si alguien corre entre ellas, y a pie puede sentarse donde los emboladores.
- **Ver el antes y el después:** comparador de la ciudad, cuadro comparativo con cifras, fechas de corte y fuentes, y recorrido guiado.

## Cómo abrirlo en su computador

No requiere instalación ni compilación. Descargue el proyecto y, dentro de su carpeta, inicie cualquier servidor web local. Por ejemplo, con Python:

```
python -m http.server 8000
```

Luego abra http://localhost:8000 en un navegador reciente con WebGL 2. La carga tarda entre 15 y 30 segundos en un computador de escritorio; puede ser más en equipos ocupados o en teléfonos.

## Controles

| Tecla | Uso |
|---|---|
| W A S D o flechas | Moverse o conducir |
| Mayús | Correr a pie; en un vehículo, ir más rápido |
| Espacio | A pie, saltar o trepar; en un vehículo, freno de mano |
| F | Subirse a su vehículo o bajarse |
| P | Pito, o timbre en la bicicleta |
| E | Hablar o trabajar (mantener) |
| Ratón | Mirar alrededor: un clic en la imagen lo activa. También puede arrastrar |
| Clic o I | Ficha del edificio que queda en el centro |
| X (mantener) | Mirar hacia atrás |
| C | Cambiar la cámara |
| G | Mapa y viaje rápido |
| 1 a 5 | A pie, moto, carro, volqueta, bicicleta |
| M | Sonido |
| Esc | Soltar el ratón; otra vez, pausa y opciones |

También puede jugar con un control conectado al computador. La lista de sus botones aparece en Pausa cuando lo usa.

En el teléfono y la tableta los botones salen en la pantalla: palanca para caminar o girar, Acción, Correr, Saltar, Acelerar, Frenar, freno de mano, Pito, Cámara y cambio de vehículo; se mira arrastrando la imagen. En Pausa puede pasarlos al otro lado, cambiar la palanca por flechas al conducir y elegir si salen siempre, nunca o de forma automática.

## Qué es real y qué no

- **Real:** la ubicación de edificios y vías, los daños marcados y las cifras, cada una con fuente y fecha de corte. Son una fotografía de esa fecha y pueden haber cambiado. Algunas fuentes no coinciden entre sí; el cuadro comparativo lo indica.
- **Aproximado:** las fachadas y muchas alturas se generan por computador. Solo los lugares emblemáticos se modelaron uno por uno, con el mapa y las fotos disponibles. Lo que las fotos no muestran, como costados e interiores, es supuesto; del Teatro Santiago Londoño no se encontraron fotos de la fachada. Las 37 estaciones del Megabús usan un mismo modelo.
- **Simulado:** el tráfico, la gente en la calle, el clima, el viento, las luces de noche, el pasto y las flores que se ven de cerca, y la cantidad y el lugar de las palomas y de los puestos de emboladores.
- **Imaginado:** los personajes, los encargos y todo lo que se reconstruye en el juego. No representa obras ni anuncios de ninguna entidad.

Este no es un mapa oficial de daños. No debe usarse para decidir si una edificación es segura.

## Créditos

La forma de juego se inspira en [Bogotown](https://github.com/juliannunezbarrero/bogotown), de Julián Núñez y colaboradores (MIT). Pereira Renace es un proyecto independiente y no incluye su código ni sus modelos.

Las personas y sus animaciones vienen de [Microsoft Rocketbox Avatar Library](https://github.com/microsoft/Microsoft-Rocketbox), © 2020 Microsoft, licencia MIT, modificadas para este proyecto. El texto de la licencia está en [lib/LICENSE-rocketbox.txt](lib/LICENSE-rocketbox.txt). Son figuras genéricas: no representan a nadie en particular.

Los datos y las bibliotecas conservan sus licencias: vea [DATOS.md](DATOS.md). Desarrollado con ayuda de Claude Code.

## A la memoria

De quienes murieron el 10 de agosto de 2026, y con respeto por las familias damnificadas.
