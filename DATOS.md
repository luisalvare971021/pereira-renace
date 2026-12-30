# Datos y licencias de terceros

Los archivos de `datos/` son versiones procesadas (recortadas, combinadas y simplificadas) de estas fuentes.

| Contenido | Fuente | Licencia |
|---|---|---|
| Edificios, vías, lugares, semáforos, paraderos y etiquetas de daño | © colaboradores de [OpenStreetMap](https://www.openstreetmap.org/copyright) | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) |
| Evaluación de daños | [Copernicus EMS, EMSR916](https://mapping.emergency.copernicus.eu/activations/EMSR916/), © 2026 European Union | Condiciones de Copernicus EMS |
| Color del suelo | Contains modified Copernicus Sentinel data [2018-2026] | [Aviso legal de Sentinel](https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice) |
| Contornos adicionales | [Google Open Buildings v3](https://sites.research.google/gr/open-buildings/), modificado | CC BY 4.0 |
| Alturas | Google Open Buildings 2.5D Temporal Dataset (2023), modificado. [Sirko et al. 2023](https://arxiv.org/abs/2310.11622). Contiene datos Copernicus Sentinel (2016-2023) procesados por la ESA | CC BY 4.0 |
| Relieve | [Terrain Tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md), AWS Open Data. SRTM y GMTED2010, cortesía del USGS | Atribución |
| Registro de damnificados | [Datos del Terremoto](https://datosdelterremoto.org/municipio/pereira/) | CC BY 4.0 |

Personas: Microsoft Rocketbox Avatar Library, © 2020 Microsoft, licencia MIT, modificadas. Son las mallas, texturas y animaciones de `datos/personas*.js` e `img/personas/`. El texto de la licencia está en `lib/LICENSE-rocketbox.txt`.

La base de datos geográfica derivada de OpenStreetMap se ofrece bajo la **ODbL 1.0**. Quien la reutilice debe conservar la atribución y compartir los cambios con la misma licencia.

Las cifras citadas pertenecen a los medios y entidades que se nombran junto a cada una.

Palomas de la Plaza de Bolívar: no provienen de datos ni de modelos de terceros. La malla, el plumaje, el movimiento y el sonido se generan en `js/palomas.js` y `js/sonido.js`. Que haya palomas en la plaza, en los mangos y en el Bolívar Desnudo es real; cuántas se ven, dónde se posan, qué hacen y el maíz en el piso son simulados.

Emboladores de la Plaza de Bolívar: la prensa local informa que trabajan allí (El Diario, agosto de 2026). Los puestos se modelaron en `js/emboladores.js`, sin copiar marcas ni personas reales; su lugar exacto, la cantidad, quienes aparecen, sus gestos y sus frases son simulados.

Lugares emblemáticos: no usan modelos de terceros. Los edificios, las estaciones del Megabús y los parques se arman en `js/hitos.js`, `js/grandes.js`, `js/civicos.js` y `js/parques.js`, con las huellas de OpenStreetMap y proporciones estimadas en fotografías, que no se incluyen en el proyecto. El Bolívar Desnudo (`js/bolivar.js`) y las figuras de los Fundadores, Prometeo, La Rebeca y Rafael Uribe Uribe (`js/esculturas.js`) son interpretaciones hechas a partir de fotos con los programas de `herramientas/`; no son copias medidas ni escaneos. Las obras originales pertenecen a sus autores.

Viento, pasto, flores, hojas secas, huellas de llanta, humo y polvo: se generan en `js/viento.js`, `js/pasto.js` y `js/llantas.js`. Son simulados y no representan mediciones.

Sonido: los motores, las llantas, los pitos y los golpes se sintetizan en `js/sonido.js`. No hay grabaciones.

## Biblioteca

`lib/three.min.js`: [three.js](https://threejs.org) r150, MIT, con una modificación menor señalada al inicio del archivo. El texto está en `lib/LICENSE-three.txt`.
