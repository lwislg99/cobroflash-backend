# SCRUM-2060 · Lo que quedó prometiendo cobros después de cerrar SCRUM-2060

Registro de los tramos que abrió el orquestador el 15-dic-2026: **2060b** (portada y manifest), **2060c**
(privacidad) y **2060d** (correo de fin de prueba). Cada uno va en su PR y con su cabecera. Los dos últimos se
aprobaron primero con la premisa «hoy en España ni facturamos ni cobramos», y es falsa. El fundador volvió a decidir
(tarjeta `correccion-privacidad-correo`, «recomendado», 13:51:20Z del 15-dic): **2060c ANULADA**, `privacidad.html` no se
toca · **2060d SIGUE** con un texto nuevo firmado por él.
Desde el 21-nov, INVOICING_ES_ENABLED está en ON para los comercios de España en producción, con SIF_ENABLED en OFF
(excepción del fundador al final de la regla 24; SCRUM-1779 c.22289). Hay facturas sin VeriFactu y hay «Cobrado».

## SCRUM-2060b · La portada sin promesas de cobro que hoy no están construidas para todos

**Medido contra:** `origin/main` = `ae214b02697cd1f6bd7391e2db38491f6489cdc1` · 2026-12-15T13:27:35Z (cabecera `Date:` de GitHub)
A9: comprobación → `tests/scrum2060b-portada-sin-promesa-de-cobro.test.mjs`

SCRUM-2060 se cerró y en la portada quedaron cuatro frases con **promesas de cobro que hoy no están construidas
para todos**: la tarjeta necesita Stripe Connect activo en ese comercio (reglas 18 y 23) y el recordatorio
automático de pago es un envío automático que pasa por J6 (regla 28). La decisión del fundador del 13-dic deja los
cobros en «En construcción». Quitarlas es lo conservador. Encargo del orquestador a S2 del 15-dic.

**Skill UI:** cargada (`yaqu-premium-ui`, antes de cerrar el registro). El cambio no añade estilos ni componentes:
quita texto y una fila. Las dos secciones nacen `hidden`, así que la medida visual es `guard:a11y-comparativa`,
que destapa la comparativa y la mide a 1280 y a 360 px.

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
  (`index.html` 656 y `precios.html` 22) · «sin tarjeta» de la prueba gratis · `terminos.html` 26 y 58 (dicen que en España no hay cobro
  hasta que se active la facturación; con `INVOICING_ES_ENABLED` en ON desde el 21-nov puede estar desfasado: se lo paso
  al orquestador, NO se toca aquí) · `privacidad.html` 55 («no almacena números de tarjeta») · `consultoria/*`.
- **Fuera de este PR:** `privacidad.html` 62, 65 y 71 es texto legal y iba a SCRUM-2060c, ANULADA: no se toca (ver arriba) ·
  `admin.html` 369-370 es el panel interno y se queda · `src/modules/messaging/domain/lifecycle.service.ts:270`, el correo
  de fin de prueba («…facturas ilimitadas, cobro integrado…»), va en SCRUM-2060d, con el texto nuevo firmado por el fundador (ver arriba).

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

## SCRUM-2060d · El correo del día 12 de prueba sin «cobro integrado»

El correo que sale a los 12 días de prueba («Solo 2 días de prueba en YaQu», `lifecycle.service.ts`) prometía «cobro
integrado»: una promesa de cobro que hoy no está construida para todos (la tarjeta solo con Stripe Connect en ese
comercio, reglas 18 y 23). El texto nuevo lo firmó **el fundador** (tarjeta `correccion-privacidad-correo`,
«recomendado», 13:51:20Z del 15-dic-2026). Cambia una frase y el resto del `<p>` queda igual:

| Antes | Después |
|---|---|
| «Si activas el plan Pro, sigues con cotizaciones y facturas ilimitadas, cobro integrado y soporte.» | «Si activas el plan Pro, sigues creando presupuestos y facturas sin límite, y con soporte.» |

**Trinquete fiscal SCRUM-299 (Parte M):** no salta. «facturas» va como categoría de lo que se crea, sin posesivo, sin
verbo de entrega y sin número; el propio detector lo llama MENCIÓN. Corrido por nombre: 299, 1080 y 337 en verde.

**SCRUM-337 (aviso atado al bloqueo):** cayó por diseño. Guarda una huella del texto de cada aviso y obliga a revisar la
atadura cuando el texto cambia. day12 **sigue ATADO** al censo de montajes: lo que caduca («Si no, dejarás de poder
crear presupuestos nuevos y de enviar…» = los 4 montajes de `requireActivePlan`) no se ha movido. Cambia solo lo que da
el plan Pro. La huella pasa a mano de `c4b11c8cfefc3175` a `d0842ae9ed8497c4`, con un comentario, como pide el guard.
El orquestador está de acuerdo.

**Test nuevo:** `tests/scrum2060d-correo-fin-prueba-sin-cobro-integrado.test.mjs` lee `lifecycle.service.ts` entero
(comentarios incluidos), sin mayúsculas y con los espacios plegados. Cae si vuelve «cobro integrado» y exige que siga
la frase firmada; si no encuentra el correo del día 12 o su asunto, dice NO SUPE MIRAR. Probado en rojo con el fichero
de `origin/main` («HA VUELTO «cobro integrado»…»), restaurado con el mismo hash y verde.

No mira otros correos ni otras formas de prometer lo mismo: eso es de `tests/_copy-cobro-profesional.mjs` (SCRUM-1080).

## SCRUM-2060e · Los términos, al día con la facturación en ON para España (SCRUM-2074)

`public/terminos.html` decía en dos sitios (:26 y :58) que en España YaQu no cobra y «no emite facturas ni ningún otro
documento de cobro» hasta que se active la facturación. Eso dejó de ser verdad el 21-nov: `INVOICING_ES_ENABLED` está en ON
para los comercios de España, con SIF en OFF (excepción del fundador al final de la regla 24; SCRUM-1779 c.22289). Los dos
párrafos nuevos los firmó **el fundador** (tarjeta `terminos-2074`, «si», 13:57:28Z del 15-dic-2026). No se toca nada más del
texto legal. La fecha de «Última actualización» pasa del 22 de octubre al 15 de diciembre de 2026, como pide la propia
página («Publicaremos cualquier cambio en esta página indicando la fecha de actualización»).

| Línea | Antes | Después |
|---|---|---|
| :26 | «…crear cotizaciones, enviarlas por WhatsApp y recoger firmas digitales. En España, el cobro a tus clientes a través de YaQu se activará a la vez que la facturación; hasta entonces YaQu no cobra por ti y no emite facturas ni ningún otro documento de cobro. …» | «…crear presupuestos, enviarlos por WhatsApp, recoger firmas digitales y emitir facturas. En España, el cobro con tarjeta a tus clientes a través de YaQu todavía no está disponible. …» |
| :58 | «YaQu te ayuda a generar documentos de cotización. En España, hasta que se active la facturación, YaQu no emite facturas ni ningún otro documento de cobro. La responsabilidad…» | «YaQu te ayuda a generar presupuestos y facturas. La responsabilidad…» |

**Trinquetes fiscales:** ninguno cae. Corridos por nombre: SCRUM-299 (promesa de factura en copy público), 537 (afirmación
falsa), 400 (conformidad de la landing), 1128 y 333. También los que leen las páginas legales: 329, 1756d y 1296. Ningún
censo ni test anclaba las frases viejas (`git grep` vacío).

**Test nuevo:** `tests/scrum2060e-terminos-presupuestos-y-facturas.test.mjs` exige los dos párrafos firmados LITERALES, que no
vuelva ninguna de las dos frases retiradas (con los espacios plegados y sin mayúsculas) y que la fecha no sea anterior al
cambio. Probado en rojo con el `terminos.html` de `origin/main`, restaurado con el mismo hash y verde.

**Skill UI:** no cargada · el cambio es solo texto legal en dos `<p>` ya existentes y una fecha; no añade estilos, clases ni
componentes.

**Medido en local** (norma SCRUM-2075: la suite completa la corre el CI): build 0 · 17 ficheros vecinos 135/135 ·
`guards:entrada` y `pre-push` en verde. `guards:visuales` quedó CORTADO por el arnés por falta de memoria en la máquina: 10 de
10 en verde hasta `guard:vias-de-cobro`. El resto lo cubre el check obligatorio «guards de navegador» del CI (decisión del
orquestador, 15-dic).
