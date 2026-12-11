# SCRUM-1977 · Firma v2: que el cliente VEA el parte antes de firmar, dentro de la propia modal de firma

**Medido contra:** `origin/main` = `847cf4c5cfc914ef72ca9a3bf243cc0f09590688` · 2026-12-09T10:38:30Z (cabecera `Date` de GitHub)

Versión: 1.10 (SCRUM-1973)

**Skill UI:** cargada (yaqu-premium-ui). Sin componentes nuevos: el bloque va DENTRO del resumen que el pad
ya pintaba (`.firma-albaran`, SCRUM-466), como una lista rótulo · dato (`.firma-albaran-datos`, rejilla de dos
columnas, `--muted` / `--ink`, cifras tabulares). Sin `style=` en línea nuevo.

## Tramo 1 (S2, 9-dic-2026)

**Medido antes de tocar.** SCRUM-1952 (la segunda mitad: firma visible + «Descargar PDF») ya está en `main`
(#3582, `caf0f4c06`): no se duplica. La modal de firma del parte (`openSignaturePad`, `signaturePad.js`) YA
enseñaba un resumen: cliente · fecha · obra y las líneas con su cantidad y bloque. Lo que faltaba: el sello
del parte (`contenidoCanonicoParte`, v:2, `parteTrabajo.ts`) cubre además **referencia, tipo, técnicos,
entrada, salida, desplazamientos, km y notas**, y el PDF (`partePdf.service.ts`) los imprime. El cliente
firmaba menos de lo que se sellaba, contra la regla del propio pad («no se enseña menos de lo que se sella»).

**Decisión (midiendo qué hay):** un resumen FIEL y no el render del PDF. El PDF solo existe con el parte
firmado (en borrador el servidor da 409), así que antes de firmar no hay PDF que enseñar; y un visor de PDF
dentro de una modal de 520 px en un móvil es peor que la misma información en texto desplazable.

- ① `public/dashboard/js/signaturePad.js`: acepta `albaran.datos = [{ rotulo, valor }]` y los pinta (`<dl
  data-firma-datos>`) entre la cabecera y las líneas, escapados y sin los vacíos. **Aquí no se escribe
  texto**: rótulos y valores los trae quien abre el pad. Sin `datos` (el albarán) el pad es el de siempre.
- ① `public/dashboard/js/parteDetailView.js`: `datosDelParteParaFirmar(parte)` — los ocho campos en el orden
  del PDF, con los rótulos que **ya pinta esta pantalla** (`TEXTOS.referencia`, `tituloTipo`, `tecnicos`,
  `entrada`, `salida`, `desplazamiento`, `kilometros`, `notas`; el tipo por `ETIQUETA_TIPO`, los km con
  `TEXTOS.km`). **Cero texto nuevo → sin firma que pedir.** Sin importes: el parte no tiene ninguno.
- ② Tras firmar: al cerrarse el pad CON firma (`onClose({ confirmada: true })`, contrato de SCRUM-1420), y
  después de lo que ya hacía (`alCerrarElPad`), el foco y el scroll van a «Descargar PDF» (botón de 1952).
  Cancelado, no se mueve. **Límite:** no abre el PDF solo — un `window.open` tras una espera async lo
  bloquea el navegador como ventana emergente; se lleva al botón, a un toque.
- `public/dashboard/css/styles.css`: `.firma-albaran-datos` (+ `dt`, `dd` con `pre-wrap` para las notas).
- Test: `tests/scrum1977-ver-el-parte-antes-de-firmar.test.mjs` (3; pad real para ①, ficha real con el pad
  fingido para ② y ③). Local: 3/3. Vecinos (33 ficheros que tocan el pad, la firma del parte, el PDF o las
  clases desnudas de 666): 306 tests, 305 pasan, 0 fallan, 1 saltado. `guards:entrada` por código de salida.
- Mutaciones: catálogo → tests/scrum1977-ver-el-parte-antes-de-firmar.test.mjs
  (3 declaradas; corridas a mano con la BASE sin mutar en verde: las 3 MUEREN — el pad no pinta los datos,
  la ficha no se los pasa, y el foco no va al PDF.)
- Lo que NO se ha medido: un navegador de verdad (el alto del pad con más contenido lo vigila
  `scripts/guard-pad-de-firma-cabe.mjs` en el CI: el bloque vive en el cuerpo, que es lo único que se
  desplaza, así que el recuadro y «Confirmar firma» siguen en el pie).

A9: sin fallo que generalice — un tropiezo del banco: `deepEqual` entre un array nacido en el vm y uno del test da «same structure but not reference-equal» (otro realm); se compara el valor por JSON. Ya lo recoge la memoria del banco vm (`delete ctx.X` y familia).
