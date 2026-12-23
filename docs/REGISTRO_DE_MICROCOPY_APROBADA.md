# Registro de microcopy APROBADA — bloque F

**SCRUM-563.** Qué texto, con qué identificador, en qué fecha y por quién. **Guarda el texto
LITERAL**, no una descripción: la pregunta que tiene que contestar es *«¿este texto de hoy es
el que se aprobó?»*, y ésa se contesta con `Buffer.compare`, no leyendo.

> ⚠️ **Generado** (`node scripts/registro-de-lo-aprobado.mjs`). La fuente es
> `scripts/_registro-de-lo-aprobado.mjs`, que es lo que leen los tests. Este documento es la
> vista para leer; **no lo edites a mano** — se regenera y perderías el cambio.

> ⛔ **Esto no aprueba nada.** Registra lo ya decidido.

---

## Estado de hoy

| | |
|---|---|
| textos registrados como aprobados | **49** |
| **vigentes** (el texto de hoy es el aprobado) | **49** |
| 🔴 **caducados** (alguien reescribió la frase) | **0** |
| 🟠 sin anclaje (el identificador ya no existe) | **0** |

**Dos tandas, las dos del 20-ago-2026:**

- **41** · «los 38 del esquema» + «los 4 de F7» — que son 41 y no 42, porque uno de los cuatro
  de F7 ya está entre los 38 (`contacto-publico/h2#1` es un `<h2>`, o sea unidad del esquema).
  Los otros tres viven en atributos. **38 + 3 = 41.**
- **11** · seis textos más, tras el censo de SCRUM-561: cinco de un nodo y «Empezar gratis →»,
  que está seis veces en el marcado, una por gremio. **5 + 6 = 11.**

---

## 🔴 Lo que el documento de propuesta propone y NINGUNA aprobación cubre

Cruce con `docs/MICROCOPY_BLOQUE_F_PARA_APROBAR.md` (**51** entradas), con `===` y `Buffer.compare`:

| | |
|---|---|
| cubiertas exactamente por el registro | **28** |
| las mismas palabras, **partidas de otra manera** | **14** |
| 🔴 **sin cubrir por ninguna aprobación** | **9** |

### 🔴 Las que no cubre nadie

El 20-ago-2026 eran **siete** — rótulos, etiquetas de botón y cabeceras de columna, lo que el
esquema `h1|h2|h3|p|li` no alcanza (SCRUM-561). **Seis se aprobaron ese mismo día** y están
abajo, en el registro. Queda ésta:

| nº en el documento | texto literal |
|---|---|
| `F4-1` | «El ERP por WhatsApp para los oficios» |
| `F4-2` | «Del presupuesto al cobro, sin salir de WhatsApp.» |
| `F4-3` | «Crea el presupuesto en 30 segundos, tu cliente lo firma desde el móvil y te paga — con tarjeta, Bizum o transferencia. No hace falta que te fíes: haz tú el recorrido completo antes de dar tu correo.» |
| `F5-2` | «Tu libreta no firma, no cobra y no avisa.» |
| `F5-3` | «Seis situaciones de cualquier semana, y cómo se resuelven hoy.» |
| `F5-10` | «La factura lleva tres semanas sin pagarse y te da corte insistir.» |
| `F5-11` | «O llamas tú, o no llama nadie.» |
| `F5-12` | «El recordatorio sale solo. Tú no tienes que ser el pesado.» |
| `F6-2` | «El recorrido es el mismo. El trabajo, no.» |

**Y no está fuera por olvido, está fuera por decisión.** Un texto que falta y uno que se dejó
fuera se leen igual, así que se declara — `NO_APROBADAS` en el módulo, con su motivo:

- `heroe-f4/span#1` (F4-1) — afirma la CATEGORÍA del producto. Necesita aprobación y ancla; las dos son del fundador. Citada en docs/MICROCOPY_FUERA_DEL_ESQUEMA.md.

### Las que están, pero partidas de otra manera

**No son aprobaciones que falten.** Las palabras están aprobadas dentro de una unidad más
larga: el documento las separó y el extractor las junta (territorio de SCRUM-553). Se listan
para que nadie las cuente dos veces ni las dé por inéditas.

| nº | texto del documento | vive dentro de |
|---|---|---|
| `F4-6` | «14 días gratis» | `heroe-f4/p#2` |
| `F4-7` | «Sin tarjeta» | `heroe-f4/p#2` |
| `F5-5` | «Tu método actual» | `comparativa[firma]/p#2` |
| `F5-6` | «Con YaQu» | `comparativa[firma]/p#3` |
| `F5-8` | «Tu palabra contra la suya.» | `comparativa[firma]/p#2` |
| `F5-9` | «Lo aceptó con su firma y su fecha, y la firma queda dentro del PDF.» | `comparativa[firma]/p#3` |
| `F5-14` | «Se queda en la libreta hasta que te acuerdas.» | `comparativa[presupuesto-sin-respuesta]/p#2` |
| `F5-15` | «Se le recuerda solo, y el presupuesto caduca cuando toca.» | `comparativa[presupuesto-sin-respuesta]/p#3` |
| `F5-17` | «A buscar entre hojas, si es que la guardaste.» | `comparativa[historial-cliente]/p#2` |
| `F5-18` | «Cada movimiento queda en su ficha, con su fecha.» | `comparativa[historial-cliente]/p#3` |
| `F5-20` | «Lo sabrás cuando lo diga la gestoría.» | `comparativa[margen-mes]/p#2` |
| `F5-21` | «Lo que entró menos lo que salió, mes a mes.» | `comparativa[margen-mes]/p#3` |
| `F5-23` | «Los copias hoja a hoja, y alguno sale mal.» | `comparativa[catalogo-precios]/p#2` |
| `F5-24` | «Salen de tu catálogo según escribes.» | `comparativa[catalogo-precios]/p#3` |

---

## Los tres estados

Dado un texto cualquiera de la landing, el registro contesta una de tres cosas. **La tercera
es la que no existía**, y es la que ha hecho equivocarse tres veces en un día:

- `APROBADO` — su texto literal está en el registro, byte a byte.
- `PENDIENTE` — vive dentro de una sección con marcador de pendiente. ⚠️ El marcador es de
  la **sección**, así que alcanza a todo lo que hay dentro, no sólo a las unidades del
  esquema: por eso «Tu método actual», que es un `<span>`, sale `PENDIENTE` y no «ni una cosa
  ni otra». (Su vecino «Tu oficio», también un `<span>`, sale `APROBADO`: se aprobó el 20-ago.)
- `NI_UNA_COSA_NI_OTRA` — ni registrado ni dentro de una sección marcada. **La mayor
  parte del copy PUBLICADO está aquí** (`#como`, `#todo`, `#precios`, `#probar`, `#faq`):
  nadie lo aprobó y nadie lo marcó como pendiente. No es un fallo nuevo — es que hasta hoy
  no había dónde decirlo.

```
node scripts/registro-de-lo-aprobado.mjs --estado "Así va un trabajo con YaQu"
  → NI_UNA_COSA_NI_OTRA
```

---

## Los 49 textos registrados

| identificador | texto literal | vía | fecha | quién |
|---|---|---|---|---|
| `heroe-f4/h1#1` | «Del presupuesto a la firma, sin salir de WhatsApp.» | elemento | 2026-10-14 | fundador (SCRUM-1016 c.19607 + c.19608) |
| `heroe-f4/p#1` | «Crea el presupuesto en 30 segundos y tu cliente lo firma desde el móvil. No hace falta que te fíes: haz tú el recorrido completo antes de dar tu correo.» | elemento | 2026-12-15 | orquestador por delegación del fundador (SCRUM-2060b: quita una promesa de cobro que hoy no está construida para todos: tarjeta sin Connect) |
| `heroe-f4/p#2` | «14 días gratis Sin tarjeta» | elemento | 2026-08-20 | fundador |
| `gremios/h2#1` | «Cada oficio es distinto. Mira cómo sería el tuyo.» | elemento | 2026-12-23 | fundador (SCRUM-2149, «Sí, las 10» (panel, tarjeta webs-prueba-2149, eventos.log 770 y 771)) |
| `gremios/p#1` | «Busca el tuyo — así es un día normal con YaQu en la mano.» | elemento | 2026-08-20 | fundador |
| `gremios[fontaneria]/h3#1` | «Fontanería» | elemento | 2026-08-20 | fundador |
| `gremios[fontaneria]/p#1` | «Presupuestas un desatasco desde la furgoneta, el cliente firma en su móvil y cobras al terminar — sin volver a casa a hacer papeles.» | elemento | 2026-08-20 | fundador |
| `gremios[electricidad]/h3#1` | «Electricidad» | elemento | 2026-08-20 | fundador |
| `gremios[electricidad]/p#1` | «Cambias un cuadro y aparecen dos puntos de luz más. Añades las líneas en la misma escalera, el cliente acepta en el momento y no se quedan sin cobrar.» | elemento | 2026-08-20 | fundador |
| `gremios[reformas]/h3#1` | «Reformas» | elemento | 2026-08-20 | fundador |
| `gremios[reformas]/p#1` | «Una obra de tres semanas y cuatro pagos. Cobras por tramos según avanza y cada parte firmado queda con su fecha.» | elemento | 2026-08-20 | fundador |
| `gremios[climatizacion]/h3#1` | «Climatización» | elemento | 2026-08-20 | fundador |
| `gremios[climatizacion]/p#1` | «Revisas la caldera antes del invierno. El presupuesto sale de la sala de máquinas y la revisión del año que viene queda anotada sola.» | elemento | 2026-08-20 | fundador |
| `gremios[cerrajeria]/h3#1` | «Cerrajería» | elemento | 2026-08-20 | fundador |
| `gremios[cerrajeria]/p#1` | «Una apertura a las dos de la mañana. Presupuestas en el portal, el cliente firma en su móvil y cobras antes de recoger la herramienta.» | elemento | 2026-08-20 | fundador |
| `gremios[pintura]/h3#1` | «Pintura» | elemento | 2026-08-20 | fundador |
| `gremios[pintura]/p#1` | «Mides el piso y mandas el presupuesto antes de bajar la escalera. La señal entra antes de que compres la pintura.» | elemento | 2026-08-20 | fundador |
| `comparativa/h2#1` | «Tu libreta no firma ni avisa.» | elemento | 2026-12-15 | orquestador por delegación del fundador (SCRUM-2060b: quita «no cobra», una promesa de cobro que hoy no está construida para todos) |
| `comparativa/p#1` | «Cinco situaciones de cualquier semana, y cómo se resuelven hoy.» | elemento | 2026-12-15 | orquestador por delegación del fundador (SCRUM-2060b: se quitó la fila cobro-pendiente) |
| `comparativa[firma]/p#1` | «El cliente dice que él nunca autorizó ese trabajo.» | elemento | 2026-08-20 | fundador |
| `comparativa[firma]/p#2` | «Tu método actual Tu palabra contra la suya.» | elemento | 2026-08-20 | fundador |
| `comparativa[firma]/p#3` | «Con YaQu Lo aceptó con su firma y su fecha, y la firma queda dentro del PDF.» | elemento | 2026-08-20 | fundador |
| `comparativa[presupuesto-sin-respuesta]/p#1` | «Pasaste el presupuesto hace diez días y el cliente no ha dicho nada.» | elemento | 2026-08-20 | fundador |
| `comparativa[presupuesto-sin-respuesta]/p#2` | «Tu método actual Se queda en la libreta hasta que te acuerdas.» | elemento | 2026-08-20 | fundador |
| `comparativa[presupuesto-sin-respuesta]/p#3` | «Con YaQu Se le recuerda solo, y el presupuesto caduca cuando toca.» | elemento | 2026-08-20 | fundador |
| `comparativa[historial-cliente]/p#1` | ««¿Cuánto me cobraste por lo del año pasado?»» | elemento | 2026-08-20 | fundador |
| `comparativa[historial-cliente]/p#2` | «Tu método actual A buscar entre hojas, si es que la guardaste.» | elemento | 2026-08-20 | fundador |
| `comparativa[historial-cliente]/p#3` | «Con YaQu Cada movimiento queda en su ficha, con su fecha.» | elemento | 2026-08-20 | fundador |
| `comparativa[margen-mes]/p#1` | «Acaba el mes y no sabes si has ganado dinero.» | elemento | 2026-08-20 | fundador |
| `comparativa[margen-mes]/p#2` | «Tu método actual Lo sabrás cuando lo diga la gestoría.» | elemento | 2026-08-20 | fundador |
| `comparativa[margen-mes]/p#3` | «Con YaQu Lo que entró menos lo que salió, mes a mes.» | elemento | 2026-08-20 | fundador |
| `comparativa[catalogo-precios]/p#1` | «Vuelves a escribir a mano los precios de siempre.» | elemento | 2026-08-20 | fundador |
| `comparativa[catalogo-precios]/p#2` | «Tu método actual Los copias hoja a hoja, y alguno sale mal.» | elemento | 2026-08-20 | fundador |
| `comparativa[catalogo-precios]/p#3` | «Con YaQu Salen de tu catálogo según escribes.» | elemento | 2026-08-20 | fundador |
| `contacto-publico/h2#1` | «¿Tienes una duda antes de empezar?» | elemento | 2026-08-20 | fundador |
| `contacto-publico@data-wa-etiqueta` | «Escríbenos por WhatsApp» | atributo | 2026-08-20 | fundador |
| `contacto-publico@data-wa-texto` | «Hola, tengo una duda sobre YaQu» | atributo | 2026-08-20 | fundador |
| `contacto-publico@data-email-etiqueta` | «Escríbenos por correo» | atributo | 2026-08-20 | fundador |
| `heroe-f4/a#1` | «Probar la demo» | texto-del-elemento | 2026-08-20 | fundador |
| `heroe-f4/a#2` | «Empieza gratis» | texto-del-elemento | 2026-08-20 | fundador |
| `comparativa/span#1` | «PROPUESTA · La diferencia» | texto-del-elemento | 2026-08-20 | fundador |
| `comparativa/span#2` | «La situación» | texto-del-elemento | 2026-08-20 | fundador |
| `gremios/span#1` | «Tu oficio» | texto-del-elemento | 2026-08-20 | fundador |
| `gremios[fontaneria]/a#1` | «Empezar gratis →» | texto-del-elemento | 2026-08-20 | fundador |
| `gremios[electricidad]/a#1` | «Empezar gratis →» | texto-del-elemento | 2026-08-20 | fundador |
| `gremios[reformas]/a#1` | «Empezar gratis →» | texto-del-elemento | 2026-08-20 | fundador |
| `gremios[climatizacion]/a#1` | «Empezar gratis →» | texto-del-elemento | 2026-08-20 | fundador |
| `gremios[cerrajeria]/a#1` | «Empezar gratis →» | texto-del-elemento | 2026-08-20 | fundador |
| `gremios[pintura]/a#1` | «Empezar gratis →» | texto-del-elemento | 2026-08-20 | fundador |

## Superadas (no se borran: se marcan y se fechan)

| identificador | texto literal | aprobado | superada | por |
|---|---|---|---|---|
| `gremios/h2#1` | «El recorrido es el mismo. El trabajo, no.» | 2026-08-20 · fundador | 2026-12-23 | SCRUM-2149, «Sí, las 10» (panel, tarjeta webs-prueba-2149, eventos.log 770 y 771) |
| `heroe-f4/h1#1` | «Del presupuesto al cobro, sin salir de WhatsApp.» | 2026-08-20 · fundador | 2026-10-14 | SCRUM-1016 c.19607 («Ok firmamos») + c.19608 («te confirmo que resuelvas tú») |
| `heroe-f4/p#1` | «Crea el presupuesto en 30 segundos, tu cliente lo firma desde el móvil y te paga — con tarjeta, Bizum o transferencia. No hace falta que te fíes: haz tú el recorrido completo antes de dar tu correo.» | 2026-08-20 · fundador | 2026-12-15 | SCRUM-2060b, firma del orquestador por delegación del fundador (15-dic-2026): se quita una promesa de cobro que hoy no está construida para todos (tarjeta sin Connect, reglas 18 y 23) |
| `comparativa/h2#1` | «Tu libreta no firma, no cobra y no avisa.» | 2026-08-20 · fundador | 2026-12-15 | SCRUM-2060b, firma del orquestador por delegación del fundador (15-dic-2026): se quita una promesa de cobro que hoy no está construida para todos (tarjeta sin Connect, reglas 18 y 23) |
| `comparativa/p#1` | «Seis situaciones de cualquier semana, y cómo se resuelven hoy.» | 2026-08-20 · fundador | 2026-12-15 | SCRUM-2060b, firma del orquestador por delegación del fundador (15-dic-2026): quedan cinco filas |
| `comparativa[cobro-pendiente]/p#1` | «La factura lleva tres semanas sin pagarse y te da corte insistir.» | 2026-08-20 · fundador | 2026-12-15 | SCRUM-2060b (15-dic-2026): fila RETIRADA sin sustituto; prometía el recordatorio automático de pago de una factura, que hoy no está construido para todos (envío automático: J6) |
| `comparativa[cobro-pendiente]/p#2` | «Tu método actual O llamas tú, o no llama nadie.» | 2026-08-20 · fundador | 2026-12-15 | SCRUM-2060b (15-dic-2026): fila RETIRADA sin sustituto; prometía el recordatorio automático de pago de una factura, que hoy no está construido para todos (envío automático: J6) |
| `comparativa[cobro-pendiente]/p#3` | «Con YaQu El recordatorio sale solo. Tú no tienes que ser el pesado.» | 2026-08-20 · fundador | 2026-12-15 | SCRUM-2060b (15-dic-2026): fila RETIRADA sin sustituto; prometía el recordatorio automático de pago de una factura, que hoy no está construido para todos (envío automático: J6) |

