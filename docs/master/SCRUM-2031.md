# SCRUM-2031 · En el móvil, la ficha del trabajo enseña sus pestañas y «Abrir parte» sin bajar

## Arreglo · rama `scrum-2031-trabajo-movil-pestanas-arriba`

**Medido contra:** `origin/main` = `daf32a0e9a438a13ef5b5b35914ca8ee72110f09` · 2026-12-21T19:09:48Z

Versión: mantenimiento (SCRUM-1859)

A9: sin fallo que generalice — el temblor de 1 a 3 px de la primera sonda (medía con la animación de entrada a medias) lo cazó la comparación con el árbol de partida a 1280, y la regla de acabar las animaciones antes de medir ya la dice `guard-hojas-del-trabajo-44.mjs`.

**Skill UI:** cargada (`yaqu-premium-ui`, antes de tocar `public/`).

**Origen:** hallazgo de la S6 en yaqu.app (cuenta +qa, 390×844): al abrir un trabajo, las pestañas empezaban en y=960 y «Abrir parte» en y=1089. Para abrir el parte había que bajar más de una pantalla. El ticket propone «poner las pestañas antes del bloque del cliente (o plegar ese bloque)», y deja el diseño a la S4.

**Carril:** `jobDetailView.js` y `styles.css` son de la S2 (§11bis). El ticket lo encargó a la S4 el orquestador el 21-dic-2026 (lleva `area-s4` y `area-s6`). El cambio en `jobDetailView.js` es solo de comentario.

### Lo medido antes de decidir (PASO 0)

Ficha real (`renderJobDetailView`) en Edge, con un trabajo cuyo rail lleva sus cuatro bloques (cliente con dos teléfonos, WhatsApp y nota; dirección; presupuesto; responsable). Datos del árbol de `daf32a0e9`:

| Estado · ventana | Rail | Pestañas | «Abrir parte» |
|---|---|---|---|
| en curso · 390×844 | 423–976, **200 px de 366** | 1052–1148 | 1181–1225 |
| agendado · 390×844 | 371–924, 200 px | 1000–1096 | 1129–1173 |
| terminado · 390×844 | 371–924, 200 px | 1000–1096 | (sin «Abrir parte») |

(Son las cifras de la pasada en rojo del guard, que acaba las animaciones antes de medir. A 360×800 salen las mismas alturas.)

En ningún estado se veía una pestaña en la primera pantalla. Y había un segundo defecto que nadie había apuntado: en móvil el rail medía **200 px** en una columna de 366. La columna flex heredaba el `align-items: start` de la rejilla de escritorio, así que el rail se encogía a lo ancho y se alargaba hacia abajo.

### La decisión de diseño

Había tres caminos:

- **A · pestañas antes del rail** (lo que propone el ticket). Elegido.
- **B · plegar el rail.** Necesita un control y un rótulo nuevos («Ver cliente», o algo así), y eso es texto que firmar (regla 39) para algo que A resuelve sin una palabra nueva.
- **C · subir solo el bloque CLIENTE.** La cabecera sola ya ocupa hasta y≈430 en un trabajo en curso, y el bloque CLIENTE mide 264 px. Las pestañas seguirían cerca del pliegue y «Abrir parte» seguiría debajo.

**A contradice lo que decidió SCRUM-318**, que puso el rail ARRIBA en móvil, y SCRUM-1768 lo mantuvo. Su motivo era este: «a quién llamo y adónde voy no pueden estar al final de una lista que crece con el trabajo». **Esa lista ya no existe**: desde SCRUM-1768b la ficha va por pestañas y se ve un solo panel. Detrás del panel abierto, el rail queda a una pantalla corta (y≈660 en un trabajo en curso, a 390), no al final de una pila. El canon de la S4 lo dice así: cuando una medición tumba una decisión firmada, gana la medición, y se dice. Aquí queda dicho.

La regla genérica `.detail-rail { order: -1 }` de SCRUM-318 **no se toca**: sigue siendo la del albarán. Solo cambia la ficha del trabajo, dentro de su bloque (S2 · SCRUM-1768).

### El arreglo (`public/dashboard/css/styles.css`, bloque S2 · SCRUM-1768, móvil)

- `.detail-lateral > .detail-rail` y `.detail-lateral > [data-presupuesto-del-trabajo]` pasan a `order: 1`. Antes, el botón tenía `order: -1` y el rail se adelantaba por la regla de SCRUM-318. Así van detrás del cuerpo (cabecera, pestañas y panel), y «+ Nuevo presupuesto» sigue pegado al rail, justo después del bloque PRESUPUESTO.
- `align-items: stretch` en la columna flex: el rail vuelve a ocupar los 366 px.
- Ni tokens, ni clases, ni textos nuevos. Escritorio igual.

### La prueba: `scripts/guard-trabajo-movil-primera-pantalla.mjs` (`npm run guard:trabajo-movil-primera-pantalla`)

Guard de navegador, con el patrón de la casa (`_banco-lista.mjs`). Tres estados (agendado, en curso y terminado) por tres ventanas (390×844, 360×800 y 1280×800). Cada una de las 9 fichas se mide en el árbol de hoy y en el de partida (`merge-base` con `origin/main`).

- 🔴 A: a 390 y a 360, la tira de pestañas acaba dentro de la primera pantalla.
- 🔴 B: en agendado y en curso, también «Abrir parte».
- 🔴 C: el rail ocupa el ancho de la columna.
- 🔴 D: «+ Nuevo presupuesto» va pegado al rail.
- ✅ E: a 1280, las cinco cajas medidas están igual que en la partida.
- ✅ F, suelo: en la partida, las pestañas de un trabajo en curso a 390 NO caben. Si cupieran, el guard sale 2.

Se acaban las animaciones de entrada antes de medir. Sin eso, la misma caja salía en y=27, 28 o 30 según la pasada, y E daba hallazgos falsos.

| Árbol medido como «hoy» | Resultado |
|---|---|
| `public/` de `main` (`daf32a0e9`, sin el arreglo) | **16 hallazgos**, salida 1: A en las 6 fichas de móvil, B en las 4 con «Abrir parte» y C en las 6. A 1280, E pasa en las 3. |
| esta rama, dos pasadas | 0 hallazgos · 0 ciegos, salida 0, con cifras idénticas en las dos |

Después, a 390 y en curso: pestañas en 423–519, «Abrir parte» en 552–596 y rail en 655–1208, a 366 px.

### Mutaciones

Mutaciones: catálogo → `scripts/guard-trabajo-movil-primera-pantalla.mjs`

Se corrieron las 3 con `correr` y `aplicarUna` del meta-guard (la ruta de navegador de SCRUM-1798c), con la base en 0 primero. **Cayeron las 3**, y al acabar el árbol quedó limpio.

| Mutación | Cae |
|---|---|
| El botón vuelve a `order: -1` (el rail delante, como antes) | A · las pestañas no caben |
| Sin `align-items: stretch` | C · el rail no ocupa el ancho |
| El rail detrás, pero el botón arriba, suelto | D · el botón no va pegado al rail |

### Declaraciones del guard nuevo

`tests/_guards-de-navegador-declarados.mjs` (fuera de la tanda), `package.json` (el script y su `//`) y `scripts/_sin-fila-declarados.json` (SCRUM-2031 lleva dos etiquetas de área, `area-s4` y `area-s6`, así que no se da fila en §3.3).

### Lo que queda fuera, dicho

- **320 px**: la cabecera sola ya pasa de 568 px de alto. Es otra pantalla y otro ticket.
- Qué pestaña se abre al llegar: la elige `montarPestanasDeLaFicha` y no cambia.
- El albarán conserva su rail arriba (la regla de SCRUM-318).
- La QA en yaqu.app con la cuenta +qa (46) va después del merge, sobre el despliegue.

### Árbol

`git clone --shared` en `C:/yaqu-wt/s4-21dic-2031`, con `origin` apuntando a GitHub (el disco D: estaba lleno).

## SCRUM-2031b · el guard se quedaba ciego en cuanto el arreglo entraba en `main` (S3, 21-dic-2026)

**Medido contra:** `origin/main` = `e7a71c1789201fbfdef36f2187be8a276b689776` · 2026-12-21T22:01:08Z (cabecera `Date:` de GitHub)
A9: comprobación → `tests/scrum757-la-declaracion-que-nadie-lee.test.mjs`

*Error propio:* una mutación declaraba su fichero con una constante y no con un literal; lo paró `npm run pre-push` antes de subir.

**El rojo.** El run de `main` 50895349115 cayó en «guards de navegador» (43 verdes, 1 ciego) y en «meta-guard · parte 1 de 5» (3 mutaciones ciegas), y el PR #3777 en «guards de navegador». Los dos por `guard:trabajo-movil-primera-pantalla`.

**Causa.** La comprobación F («el instrumento VE el defecto») miraba el árbol de partida, el `merge-base` con `origin/main`. Al mergear 2031, la partida ya lleva el arreglo, el defecto no se ve y el guard sale 2 en `main` y en todo PR posterior. Es lo que ya describió SCRUM-843: un control que caduca con el éxito del trabajo.

**Arreglo.** F mira un commit FIJO, `949429fb2b9fb7241bfef1f9ea4884a51f2d5f02` (el primer padre del merge b08ea4dd6), con `arbolDelCommit` en `scripts/_banco-lista.mjs`. Exige lo mismo que antes: que a 390, en curso, las pestañas NO quepan. E («a 1280 nada cambia») sigue contra el `merge-base`. Si el commit no está en el clon, el guard sale 2 y lo dice; no cae a otro árbol. Los dos jobs que lo corren (`guards-visuales` y `meta-mutaciones`) ya hacen checkout con `fetch-depth: 0`, y el commit es ancestro de `main`.

| Caso | Resultado |
|---|---|
| guard sin tocar, sobre `main` | salida 2, ciego (el rojo del CI, reproducido) |
| guard arreglado, sobre `main` | salida 0 · 9 de 9 fichas · con el defecto, pestañas en 1052–1148 de 844 |
| guard arreglado, midiendo como «hoy» el `public/` de 949429fb2 (sin el arreglo de 2031) | salida 1 · 16 hallazgos, los mismos que midió 2031 |
| el commit fijo no existe en el clon | salida 2, con el commit en el mensaje |
| el commit fijo ya lleva el arreglo | salida 2, «no distingue arreglado de no miro» |

Mutaciones: catálogo → `scripts/guard-trabajo-movil-primera-pantalla.mjs`
Mutaciones: catálogo → `tests/scrum2031b-la-partida-fija-no-caduca.test.mjs`

**Segundo rojo, propio (run 50911636252, «tanda · trozo 1 de 2»).** La primera versión sacó el cuerpo de `arbolDePartida` a otra función. Al devolver una llamada, el censo de suelos (SCRUM-775) dejó de saber leer 8 guiones de capturas. Arreglado en el código: `arbolDePartida` conserva su cuerpo y recibe la base como parámetro opcional, y `arbolDelCommit` devuelve un objeto escrito. No se declara ningún suelo nuevo.

**Guards con el mismo patrón** (llaman a `arbolDePartida`; buscado en `scripts/` y `tests/`). Solo hay otro, y no se queda ciego:

- `scripts/guard-lista-trabajos.mjs` (⑥, las pantallas hermanas): solo compara contra la partida, y su control positivo dejó de depender de ella en SCRUM-843.
- Los otros nueve usos son guiones de capturas (`scripts/capturas-*.mjs`), que no corren en el CI. Tras el merge, su foto del «antes» sale igual que la del «después».

**Lo que queda.** `tests/scrum843-el-ancla-que-no-caduca.test.mjs` vigila esta regla solo en `guard-lista-trabajos.mjs`. Un guard nuevo que vuelva a atar su control a la partida no lo ve nadie hasta que se mergea.
