# SCRUM-1634 · Las cinco categorías de gasto de siempre: sin firma, y fuera del censo

**Medido contra:** `origin/main` = `eafca9fe154c26d38b05a748ca816ba098943724` · 2026-10-29T17:46:37Z

**Puesto:** S4 · **Fecha:** 29-oct-2026, ~17:45Z (cabecera `Date` de GitHub 17:46:37Z) · **Medido sobre:**
`origin/main` `eafca9fe154c26d38b05a748ca816ba098943724` · **Encargo:** orquestador del equipo de Luis (29-oct,
17:26Z): «primero MIDE: ¿hay firma y el censo no la encuentra, o no hay firma? Si no hay firma, NO las firmes:
prepara la petición y párate ahí» (regla 39).

**Skill UI:** no cargada · sólo medir; ninguna línea de `public/` cambia en este tramo.

## Veredicto: NO HAY FIRMA. Es deuda real, no un defecto del censo

Los cinco rótulos de `CATEGORY_LABELS` (`public/dashboard/js/expensesView.js:6-9` y `:13`):
«Materiales» · «Desplazamiento» · «Herramientas» · «Subcontrata» · «Otros».

| dónde se buscó la firma | qué hay |
|---|---|
| origen del literal | `73417aff9` (22-may-2026, «feat(5.4): módulo de gastos»), con `git log -S"Subcontrata"`: anterior a la regla 30 |
| `docs/YAQU_MASTER.md` (K1/N5) | 0 apariciones de los cinco como rótulo de gasto |
| `docs/microcopy/` | los literales «Materiales» y «Desplazamiento» SÍ están firmados, pero son **otros rótulos**: los del parte de trabajo (SCRUM-720, SCRUM-703, SCRUM-1491/1492). No son esta hoja |
| `docs/MICROCOPY_APROBADA_SIN_APLICAR.md:698` | «Bloque 2 · Materiales» = Partes por valorar (SCRUM-703), no Gastos |
| **SCRUM-920 c.15992** (la firma de la microcopy de Gastos, 20-sep) | **NO los firma.** Leída entera: firma los textos NUEVOS y enumera cuáles. Los cinco están en `docs/prototipos/SCRUM-920/textos-propuestos.md:132-136`, sección «Lo que se queda EXACTAMENTE como está», que no forma parte de lo firmado |
| `docs/prototipos/SCRUM-920/encargo-construccion-s2.md:52,61,68` | los marca «F = ya existe y **está firmado**» (L4 filtro, L11 píldora), **sin localizador**. Es la familia de SCRUM-1502: una afirmación de firma que no dice dónde consta |

## Por qué el censo no los ve (y por qué no es avería del censo)

El censo de SCRUM-1157 (`scripts/_censo-convenio-microcopy.mjs`) sólo mete en su población un objeto que
**lleva un comentario de convención** (cabecera o interno); lo demás no entra ni se cuenta (`:38-41`). Medido
(`evidencias/SCRUM-1634/salida.txt`, sonda `censo-gastos.mjs`; población 100 ficheros · 52 objetos · 348 hojas,
igual que la CLI):

- **hoy:** de `expensesView.js` entra **una** hoja, `CATEGORY_LABELS.alquiler.label`, **APROBADO**. Entra porque su
  objeto interno lleva `// APROBADO por Javier el 23-oct-2026 (SCRUM-1066 c.20497, opción A)` en la línea del
  `label`. Los cinco no llevan nada → sus objetos no entran → no son ni «firmados» ni «pendientes»: no existen
  para el censo.
- **control positivo, en memoria** (`control-positivo.mjs`, nada escrito en el árbol): con la misma marca de 1588
  en la línea de cada uno, el censo da **6 hojas APROBADO**; con `// [PENDIENTE microcopy oficial]`, **5
  PENDIENTE + «Alquiler de local» APROBADO**. Es decir: el censo SÍ los vería en cuanto el fichero diga algo, y
  la firma que ya hay (1588) **sigue contando como firmada** (aceptación 3 del ticket).

O sea: aquí el censo hace lo que declara. El hueco es que **un objeto sin ningún comentario es invisible**, y eso
es lo que el punto 1 del ticket (medir cuántos rótulos están igual en todo `public/`) tiene que contar. **Ese
recuento de población NO lo he hecho** en este tramo.

## La petición para el fundador (preparada; NO firmo nada)

Mismo patrón que «Alquiler de local» (SCRUM-1066 c.20497 → `// APROBADO por <quién> el <fecha> (SCRUM-N c.NNN)` en
la línea del `label`). Texto propuesto para el comentario en SCRUM-1634, que firma quien firme:

> **Rótulos de las categorías de gasto (los cinco de siempre).** Están en pantalla desde el 22-may-2026 y nadie
> los firmó nunca. No se propone cambiarlos: se pide que consten.
>
> | clave interna (no se ve) | rótulo en pantalla |
> |---|---|
> | `materiales` | **Materiales** |
> | `desplazamiento` | **Desplazamiento** |
> | `herramientas` | **Herramientas** |
> | `subcontrata` | **Subcontrata** |
> | `otros` | **Otros** |
>
> **Dónde los ve el profesional** (todos salen de `CATEGORY_LABELS`, `expensesView.js`): ① el filtro de
> categoría de la lista de Gastos (`:153`) · ② la píldora de cada fila (`:437`) · ③ la píldora de la ficha del
> gasto (`:573`) · ④ el KPI «Mayor categoría» (`:278`) · ⑤ el desplegable «Categoría» del alta y la edición de un
> gasto (`:802`). «Otros» es además el nombre con el que sale cualquier categoría que la pantalla no reconoce
> (`categoriaDe`, `:22-26`). Ningún texto del servidor ni del CSV los pinta (el CSV filtra por la clave).
>
> **A (recomendada):** se ratifican los cinco tal cual.
> **B:** se cambia alguno → decir cuál y con qué literal (y entonces es un cambio de texto, con su ticket).

## Lo que queda, y de quién (no lo hago: me paro aquí por el encargo)

1. **La firma** → el fundador (o quien firmó 1588: c.20497 lo firmó **Javier**; quién firma éste lo decide el
   orquestador).
2. **Escribir la marca en la línea de cada `label`** con el número del comentario de la firma → `expensesView.js`
   es **S2** (`dos-equipos.md:152`, «todo lo demás de `public/`»; el ticket dice `:150`, que es la fila del
   contenedor). Con eso el censo los cuenta como APROBADO (medido arriba) sin tocar el
   censo.
3. **Mientras no haya firma**, si se quiere que el censo los reclame YA, la vía es la marca
   `// [PENDIENTE microcopy oficial]` en su línea + declararlos en «acusadas» de
   `scripts/_censo-convenio-microcopy-declarados.json`. **No medido:** si ese marcador dispara otros guards
   (SCRUM-402 «marcador no se pinta», SCRUM-420 ④ sobre la primera pantalla). Lo decide el orquestador.
4. **Punto 1 del ticket** (cuántos rótulos de `public/` están igual: en un objeto sin ningún comentario de
   convención, invisibles al censo): sin medir.

A9: sin fallo que generalice — sólo medir; ningún código cambiado

---

## SCRUM-1634b · Las cinco llevan su firma, y el recuento de la aceptación 1 (S4, 24-dic-2026)

**Medido contra:** `origin/main` = `877968ea09667cee5640345055c64c430264f803` · 2026-12-24T02:11:42Z

**Firma:** SCRUM-1634 c.24543 (el orquestador, por la delegación de SCRUM-1656 c.21978). Los cinco se quedan
tal cual: solo se añade la marca en la línea de cada `label`. Excepción de carril: `expensesView.js` es de S2 y
estas cinco marcas las encargó el orquestador a S4.

**Recuento** (`evidencias/SCRUM-1634/recuento-sin-firma.mjs`; salida en `recuento-24dic.txt`, lista en `recuento-24dic.json`):

| población: 124 ficheros `.js` de `public/` | textos |
|---|---|
| textos que se pintan, en objetos o asignados directamente | 2048 |
| con marca de firma en el código | 505 |
| sin marca, pero el literal sale en un documento de aprobación | 632 |
| **sin marca y sin firma encontrable** | **911** (796 textos distintos) |
| de ellos, en el panel (`public/dashboard/`) | 610 (529 distintos) |

**Lo que la cifra NO dice:**
- No cuenta los textos escritos dentro de plantillas de HTML: hay más, sin medir.
- «Sale en un documento» no prueba que la firma sea de esa pantalla. Antes de la marca, el recuento daba por
  firmados «Materiales» y «Desplazamiento», que solo lo estaban como rótulos del parte.
- El filtro que separa texto de código es aproximado: la lista trae datos de ejemplo (un IBAN de muestra, los
  casos ficticios de `public/consultoria/`).

Control: «Alquiler de local» sale con marca, y las cinco también después del cambio. El censo de SCRUM-1157 no se ha
tocado: que vea los textos sin comentario (punto 2 del ticket) queda sin hacer.

A9: sin fallo que generalice — solo comentarios y una medida

## SCRUM-1634c · un texto nuevo sin marca ni firma ya no entra (S5, 24-dic-2026)

**Medido contra:** `origin/main` = `ce95cda8bcc066d3bcf964fce774af06ea086070` · 2026-12-24T07:31:42Z

**Qué hace.** `tests/scrum1634c-lo-nuevo-sin-firma-tumba.test.mjs` compara los textos visibles de `public/` con los del
punto de partida de la rama (`baseDeLaRama`, el motor de SCRUM-533/723: en un PR da el main que el árbol lleva dentro).
Cae el que no tenga marca al lado ni ficha en `docs/microcopy/`, si la base no lo tenía en ningún fichero de `public/` ni
de `src/`. Mover, copiar o reindentar no cae. Lo viejo se cuenta y se imprime, sin lista ni tope. El aviso dice cómo se firma.

**Qué mira:** textos en objetos, puestos directos en la pantalla, HTML dentro de cadenas y los `.html`. La firma la decide
`aprobacionesDeMicrocopy`, que mira quién firma, por texto idéntico y no por trozo.

**Qué NO mira:** un texto guardado antes en una variable, concatenado o pasado a una función propia (la vía 4 del
contador), ni los textos nuevos de `src/`: correos, PDF y WhatsApp. En `main` compara consigo mismo y no dice nada: solo
habla en la rama. Y una marca escrita al lado libra sin comprobar que la firma exista, como en el resto de la casa;
la de «PENDIENTE microcopy oficial» también libra. Son límites aceptados por el orquestador (24-dic), no tareas.

**Medido** (`evidencias/SCRUM-1634/retro-1634c.mjs`, con las firmas que había en cada PR):

| sobre | con texto nuevo | caen |
|---|---|---|
| los últimos 20 PR | 2 | 0 |
| los últimos 250 PR | 25 | 2 |

Los dos son textos legales sin ficha: privacidad (#3916) y condiciones (#3716). Constaban en `docs/master/`, no en
`docs/microcopy/`. La primera versión acusaba además, sin razón, a #3952 y #3849: main tenía el texto en una cadena que el
censo no juzga. Por eso de la base se leen todas las cadenas.

Tarda 1,3 s. Deuda vieja hoy: 2.009 textos distintos, que no tumban.

Mutaciones: catálogo → `tests/scrum1634c-lo-nuevo-sin-firma-tumba.test.mjs`

A9: comprobación → `tests/scrum1634c-lo-nuevo-sin-firma-tumba.test.mjs`
