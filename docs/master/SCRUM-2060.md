# SCRUM-2060 · Lo que quedó prometiendo cobros después de cerrar SCRUM-2060

Registro de los tramos que abrió el orquestador el 15-dic-2026: **2060b** (portada y manifest), **2060c**
(privacidad) y **2060d** (correo de fin de prueba). Cada uno va en su PR y con su cabecera.

## SCRUM-2060b · La portada sin promesas de cobro (regla 24)

**Medido contra:** `origin/main` = `ae214b02697cd1f6bd7391e2db38491f6489cdc1` · 2026-12-15T13:27:35Z (cabecera `Date:` de GitHub)
A9: comprobación → `tests/scrum2060b-portada-sin-promesa-de-cobro.test.mjs`

SCRUM-2060 se cerró y en la portada quedaron cuatro frases que prometen cobros que YaQu no hace. La regla 24
lo prohíbe: con `INVOICING_ES_ENABLED` en OFF, en España ni documento ni cobro por YaQu. La decisión del
fundador del 13-dic deja los cobros en «En construcción». Encargo del orquestador a S2 del 15-dic.

### Dónde estaban: en el código fuente, no en pantalla

Las tres frases de `public/index.html` estaban en secciones que nacen `hidden`: `#heroe-f4` (`data-microcopy="PENDIENTE_FUNDADOR"`)
y `#comparativa` (`data-propuesta="microcopy-sin-aprobar"`). Ningún script les quita el `hidden` (`git grep heroe-f4 -- public`
solo da el marcado). Se servían en los bytes del HTML y no se veían. Se retiran igual, por los buscadores, por los lectores
y por el día que alguien quite el `hidden`. La cuarta está en `public/manifest.json`, la descripción de la app instalable.

### Textos — antes → después

Firmados por el orquestador por delegación del fundador (17-nov) el 15-dic-2026. Él registra el uso en SCRUM-1656.

| dónde | antes | después |
|---|---|---|
| `index.html` `#heroe-f4` p.sub (`heroe-f4/p#1`) | «Crea el presupuesto en 30 segundos, tu cliente lo firma desde el móvil y te paga — con tarjeta, Bizum o transferencia. No hace falta que te fíes: haz tú el recorrido completo antes de dar tu correo.» | «Crea el presupuesto en 30 segundos y tu cliente lo firma desde el móvil. No hace falta que te fíes: haz tú el recorrido completo antes de dar tu correo.» |
| `manifest.json` `description` | «Cotizaciones profesionales en 30 segundos, cobro integrado» | «Presupuestos profesionales en 30 segundos, firmados por tu cliente desde el móvil.» (`name` y `short_name` son «YaQu»: no se tocan) |
| `index.html` `#comparativa` h2 (`comparativa/h2#1`) | «Tu libreta no firma, no cobra y no avisa.» | «Tu libreta no firma ni avisa.» |
| `index.html` `#comparativa` p (`comparativa/p#1`) | «Seis situaciones de cualquier semana, y cómo se resuelven hoy.» | «Cinco situaciones de cualquier semana, y cómo se resuelven hoy.» |
| `index.html` `#comparativa`, fila `cobro-pendiente` | «La factura lleva tres semanas sin pagarse y te da corte insistir.» · «O llamas tú, o no llama nadie.» · «El recordatorio sale solo. Tú no tienes que ser el pesado.» | **fila retirada**, sin sustituto. Quedan 5: `firma`, `presupuesto-sin-respuesta`, `historial-cliente`, `margen-mes`, `catalogo-precios` |

### Barrida de `public/` (en `origin/main` ae214b026, antes de tocar)

132 ficheros `.html`/`.js`/`.json` buscando `tarjeta|bizum|te paga|cobra|cobrar|cobro|pagar con`: 1.215 coincidencias. Casi
todas están en `dashboard/js`, donde el profesional APUNTA lo que ya cobró, y no son promesa al visitante. Las páginas
públicas se leyeron línea a línea. Lo que se decidió:

- **Retiradas aquí:** las cinco filas de la tabla de arriba.
- **Bien como están:** `index.html` «Cobros · En construcción» (312 y 583) · «Cobro con tarjeta (próximamente): 0,9 %»
  (`index.html` 656 y `precios.html` 22) · «sin tarjeta» de la prueba gratis · `terminos.html` 26 y 58 (ya dicen que no
  hay cobro en España hasta la facturación) · `privacidad.html` 55 («no almacena números de tarjeta») · `consultoria/*`.
- **Fuera de este PR:** `privacidad.html` 62, 65 y 71 es texto legal y va en SCRUM-2060c, con el sí del fundador ·
  `admin.html` 369-370 es el panel interno y se queda · `src/modules/messaging/domain/lifecycle.service.ts:270`, el correo
  de fin de prueba («…facturas ilimitadas, cobro integrado…»), lo sube el orquestador al fundador.

### Censos que cuentan estos textos: se ajustan a lo firmado, no se aflojan

Cada uno pide, en su propio mensaje, bajar la cifra y decir por qué cuando un texto desaparece. El porqué va en un
comentario junto a cada número:

| fichero | antes → después |
|---|---|
| `scripts/_registro-de-lo-aprobado.mjs` | `REGISTRO` 52 → 49: las tres de la fila salen, y tres se reescriben con su texto nuevo. Los seis textos viejos pasan a `SUPERADAS`, con fecha y motivo (no se borran) |
| `scripts/censo-anclas-bloque-f.mjs` | `heroe-f4/p#1` deja de ser `SIN_ANCLA` con `promete` (tarjeta y Bizum): lo que queda afirma la firma desde el móvil, anclada en `quotes.routes.ts::signatureData`, como `comparativa[firma]` |
| `scripts/_texto-fuera-del-censo.mjs` | `CIFRAS_ACOPLADAS` «Seis situaciones» 6 → «Cinco situaciones» 5 · `COBERTURA_DEL_DETECTOR` 15/10/5/0 → 14/10/4/0. El escape que se fue es «sale solo», con su fila; el detector no se tocó. Medido en los dos árboles: `ae214b026` da 15/10/5/0 |
| `tests/scrum551` | `SIN_ANCLA_HOY` sin `heroe-f4/p#1`; el trinquete unido baja de 4 a 3 |
| `tests/scrum557` | las promesas sin ancla, sin `heroe-f4/p#1` (dos sitios) |
| `tests/scrum561` | `#comparativa` 36/32/4 → 31/27/4 (la fila tenía 5 nodos, todos cubiertos) |
| `tests/scrum563` | `REGISTRADOS` 52 → 49 · `SIN_CUBRIR` suma F4-3, F5-2, F5-3 y F5-10..12, porque la propuesta del 20-ago sigue diciendo el texto viejo, como ya pasaba con F4-2 |
| `tests/scrum332` | sale el ancla de `cobro-pendiente` (`cron.ts::sendInvoicePaymentReminders`) con su fila |
| `tests/scrum541` | suelo de ceguera de 6 filas y 12 celdas → 5 y 10 |
| `docs/REGISTRO_DE_MICROCOPY_APROBADA.md`, `docs/MICROCOPY_FUERA_DEL_ESQUEMA.md` | regenerados con sus scripts, no a mano |

### El test

`tests/scrum2060b-portada-sin-promesa-de-cobro.test.mjs` recorre del disco todos los `.html`, `.js`, `.json`, `.css`,
`.txt`, `.xml` y `.webmanifest` de `public/`, comentarios y secciones `hidden` incluidos. Compara sin mayúsculas y con
los espacios plegados. Cae si vuelve cualquiera de las cuatro frases: «te paga — con tarjeta, Bizum o transferencia»,
«cobro integrado», «no cobra y no avisa» y «El recordatorio sale solo». Lleva un control (las cuatro, una partida por un
salto de línea) y un suelo: si no ve `index.html` y `manifest.json`, o ve 50 ficheros o menos, dice NO SUPE MIRAR.

**En rojo, sobre ficheros reales (regla 41):**
- A mitad de trabajo, con la fila aún puesta, cayó por `public\index.html: «El recordatorio sale solo»`.
- Después se pusieron un momento el `index.html` y el `manifest.json` de `origin/main` y cayó con las cuatro:
  `index.html` «te paga — con tarjeta…», «no cobra y no avisa» y «El recordatorio sale solo», y `manifest.json` «cobro
  integrado». Se restauraron los ficheros, con el mismo hash, y volvió a verde.

No mira lo que está fuera de `public/` (correos de `src/`, plantillas, el bot) ni otras formas de decir lo mismo.
