# SCRUM-2062 · «Recomendar a {Negocio}» después de firmar (mejora 1 de 3, MVP recortado)

**Medido contra:** `origin/main` = `2be94a0f3c038e07cad1637b15efb974cf285ceb` · 2026-12-15T11:43:02Z (cabecera `Date:` de GitHub)
A9: comprobación → `tests/scrum2062-recomendar-tras-firmar.test.mjs`

**Skill UI:** cargada (`yaqu-premium-ui`, leída desde `origin/main` antes de tocar la página del cliente y Ajustes).

*Error propio, cazado antes de entregar:* el primer test de Ajustes buscaba la palabra `innerHTML` en el
texto de la función y cayó contra mi propio comentario («sin `innerHTML`»): es la casilla 2 de A23. Se
reescribió por AST (cuenta accesos `.innerHTML`, `.outerHTML` e `insertAdjacentHTML`, y exige un mínimo de
`.textContent` como control). El test que lo prueba es el de arriba.

## Quién dice sí

- Fundador, tarjeta `mejoras-3-decidir`, 14-dic-2026 16:16:55Z (la cita SCRUM-2062), y en la ventana del
  orquestador el 15-dic («confirmpo poner a las seisoens a trabajar»). Decisiones literales:
  - «da igual que salga de normal… poder quitarlo eso sí» → botón **ENCENDIDO por defecto**, con una casilla
    en Ajustes para quitarlo. (La spec proponía «apagada por defecto»: manda la decisión.)
  - «da igual prometer cosas porque todo lo podemos hacer» → el mensaje puede llevar un **detalle que escribe
    el profesional** con sus palabras (campo opcional en Ajustes). YaQu no gestiona, cobra ni descuenta nada
    (regla 24): el detalle viaja tal cual y atribuido a él («{Negocio} dice: «…»»).
- Especificación: `panel-yaqu/archivos/specs-mejoras-14dic.md`, «Mejora 1».

## Qué hace

| dónde | antes | después |
|---|---|---|
| éxito tras firmar (`quoteDecisionNavegador.ts`, datos en `quoteDecisionLanding.routes.ts`) | botón «Compartir por WhatsApp» → `wa.me/?text=✅ He aceptado mi presupuesto con {Negocio}. ¡Gracias!` (sin forma de contactar con el profesional) | botón «Recomendar a {Negocio}» + línea pequeña debajo → `wa.me/?text=` con el contacto del profesional |
| «Ya aceptaste este presupuesto el {fecha}.» (texto N3) | solo el texto | el texto N3 **sin cambios** y, debajo, el mismo botón y la misma línea |
| Ajustes › Tu página pública | — | tarjeta «Que te recomienden»: casilla (marcada por defecto) + detalle opcional + Guardar |

**El contacto que viaja:** con `PUBLIC_PROFILE_ENABLED` encendido para ese merchant (estado efectivo, el mismo
`isFlagEnabled` que `/p/:slug`) y con dirección elegida → `{BASE_URL}/p/{slug}?src=rec`. Si no →
`https://wa.me/{teléfono en dígitos}`. Sin ninguno de los dos (ni perfil ni `whatsappPhone`) no hay contacto
que pasar: se queda el «Compartir» de antes tras firmar y nada en «Ya aceptaste».

**Con la casilla quitada:** todo exactamente como antes (el «Compartir por WhatsApp» de siempre tras firmar;
nada en «Ya aceptaste»). Lo prueba el test comparando la URL entera.

**Dónde se guarda:** `merchants.flags`, **sin esquema**, bajo UNA clave con un objeto:
`RECOMENDAR_TRAS_FIRMAR: { mostrar, detalle }`. Ausente = mostrar (decisión del fundador); solo
`mostrar: false` lo quita. Lo escribe `PUT /admin/merchant/recomendacion` (`requireRole('admin')`) con
`jsonb_set` en UNA sentencia, solo esa clave y `WHERE id = req.merchantId` (regla 2), igual que
`CLIENTES_SILENCIADOS` (SCRUM-1915). El detalle: una línea, recortado, tope 140 caracteres (zod en la ruta,
`maxLength` en el campo y `normalizarDetalle` en el dominio). `GET /admin/merchant` (solo jefe) devuelve la
preferencia ya leída (`recomendarTrasFirmar`), como `publicProfileEnabled`.

## Lo que NO entra (y por qué)

- **El `sendBeacon`, la ruta `POST /quote/:token/recomendacion` y el `CustomerEvent`:** guardar quién
  recomendó es tratamiento nuevo de datos del cliente final → STOP abierto. Pulsar el botón **no escribe nada**:
  es un `<a>` a WhatsApp, el guion no tiene más `fetch` que el de firmar (test).
- **El nombre de pila del cliente en el mensaje:** decisión NO. El mensaje no lleva nada del cliente final.
- **Premios o descuentos de YaQu:** ninguno. Solo el texto libre del profesional, a su nombre.
- **Fila de la Parte P (`RECOMMEND_AFTER_SIGN_ENABLED`) y frase N5:** la spec proponía cambio de máster. Aquí
  **no es un flag de la Parte P** (no está en `FLAG_DEFAULTS`, no es booleano, `isFlagEnabled` no lo lee): es
  una preferencia del merchant en `merchants.flags`, como `CLIENTES_SILENCIADOS`. El encargo prohíbe tocar
  `YAQU_MASTER.md`; si el orquestador quiere la fila P/N5, es su cambio de máster.
- **API de WhatsApp, plantillas de Meta, J6:** nada. YaQu no envía: envía el cliente desde su teléfono.

## Textos — antes → después (todos los que ve alguien)

**FIRMADOS** por el orquestador por delegación del fundador el 15-dic-2026, SCRUM-2062 comentario 23618
(uso registrado en SCRUM-1656), con dos cambios de comillas: dentro de «» van “ ” en el 4
(«{Negocio} dice: “{detalle}”») y en el 7 («Mostrar “Recomendar” a mis clientes después de firmar»). La
tabla de abajo es la PROPUESTA tal como se mandó; lo que se pinta es la ficha
`docs/microcopy/2026-12-15-SCRUM-2062-recomendar-tras-firmar.md`.

Decisiones del orquestador en el mismo comentario: (a) sin fila en la Parte P, es una preferencia en
`merchants.flags`; la frase N5 del máster la lleva él aparte · (b) la ruta `PUT /admin/merchant/recomendacion`
aprobada tal cual · (c) el detalle se recorta en el SERVIDOR a 140, va con `textContent` y codificado en la
URL; el test lleva un detalle con `<script>`, `&` y `#` · (d) el contraste de `.btn-share` va a `docs/BUGS.md`
y NO se arregla en este PR.

| # | quién lo ve | dónde | antes | después (literal propuesto) |
|---|---|---|---|---|
| 1 | cliente | botón tras firmar y en «Ya aceptaste» | «Compartir por WhatsApp» | «Recomendar a {Negocio}» |
| 2 | cliente | línea bajo el botón | — | «Pásale su contacto a un amigo o vecino por WhatsApp.» |
| 3 | amigo (lo envía el cliente, que puede editarlo) | mensaje reenviado | «✅ He aceptado mi presupuesto con {Negocio}. ¡Gracias!» | «Te paso el contacto de {Negocio}, me acaba de hacer un presupuesto. Escríbele aquí: {enlace}» (LATAM: «una cotización») |
| 4 | amigo | 2.º párrafo del mensaje, solo si el profesional escribió detalle | — | «{Negocio} dice: «{detalle}»» |
| 5 | profesional | Ajustes › Tu página pública, título de la tarjeta | — | «Que te recomienden» |
| 6 | profesional | explicación bajo el título | — | «Cuando un cliente firma tu presupuesto, ve un botón para pasarle tu contacto a un amigo por WhatsApp. Lo manda él desde su móvil: YaQu no envía nada.» |
| 7 | profesional | casilla | — | «Mostrar «Recomendar» a mis clientes después de firmar» |
| 8 | profesional | etiqueta del campo del detalle | — | «Un detalle para quien llegue recomendado (opcional)» |
| 9 | profesional | pista bajo el campo | — | «Va en el mensaje tal cual, a tu nombre. Lo cumples tú: YaQu no lo aplica ni lo cobra.» |
| 10 | profesional | botón | — | «Guardar» (y «Guardando…» mientras guarda) |
| 11 | profesional | tras guardar / si falla | — | «✓ Guardado.» / «No se pudo guardar. Inténtalo de nuevo.» (los dos ya existen en la tarjeta de la página pública) |

Sin cambios: el texto N3 «Ya aceptaste este presupuesto el {fecha}. El profesional te informará de los
siguientes pasos.», el título de éxito y «{Negocio} ya tiene tu confirmación.».

## Tests

`tests/scrum2062-recomendar-tras-firmar.test.mjs` — la ruta REAL de la página con `prisma` sustituido:
por defecto sale el botón · la casilla quitada devuelve el «Compartir» de antes (URL idéntica) · el mensaje
lleva el `wa.me` del profesional con el perfil apagado y `/p/{slug}?src=rec` con el perfil encendido · sin
contacto, el de antes · el detalle va a nombre del negocio · «una cotización» en LATAM · «Ya aceptaste»: el
botón va debajo del texto N3, que sigue entero · el nombre del negocio se escapa · **mirar la página no
escribe nada** (todas las escrituras de cinco modelos y `$executeRaw` contadas: 0) · **pulsar no avisa a
ningún servidor** (un solo `fetch`, el de firmar; sin `sendBeacon`; el enlace sin manejador) · la
preferencia por defecto y el recorte del detalle · la escritura: una sentencia, solo su clave, del merchant
que pide · Ajustes: la tarjeta pinta por `textContent` (AST) y guarda por su ruta de jefe.

## En navegador (banco, no yaqu.app)

`docs/master/evidencias/SCRUM-2062/capturar-recomendar.mjs` monta la página del cliente REAL (router de
`dist/`, `prisma` sustituido por datos FALSOS del merchant demo) y el panel REAL (`public/`, `/admin/*`
contestado por el banco). Nada toca ninguna base ni sale de la máquina. Seis casos, 0 mal:

| caso | 390 | 1440 |
|---|---|---|
| tras firmar («Acepto sin firmar» → «Firmar y aceptar»): botón pintado, alto | «Recomendar a Fontanería Demo», 48 px | igual, 48 px |
| pulsar «Recomendar»: pestaña que abre / peticiones a `/pay`, `/quote`, `/admin` | `api.whatsapp.com/send/?text=Te+paso+el+contacto…wa.me%2F34600000000` / 0 | igual / 0 (sale un `GET /sw.js`, que es el service worker del panel abierto antes en el mismo navegador) |
| «Ya aceptaste…»: botón debajo del texto N3, alto | sí, 48 px | sí, 48 px |
| Ajustes: casilla marcada al entrar → desmarcar + detalle + Guardar → lo que pide | `{"mostrar":false,"detalle":"Si vienes de parte de un cliente, el desplazamiento no se cobra."}`, «✓ Guardado.», casilla 44 px, Guardar 44 px | igual |
| desborde horizontal | no (390 = 390) | no |
| contraste, con control (un gris sembrado a 2,3:1 sale rojo) | 1 rojo: el blanco de `.btn-share` sobre `#25D366`, **1,98:1** | igual |

El rojo de contraste es del botón que ya existía (`.btn-share`), no de esta entrega: va a `docs/BUGS.md`
(decisión (d)). Capturas: `panel-yaqu/archivos/recomendar-2062-{tras-firmar,ya-aceptaste,ajustes}-{390,1440}.png`.

**Destino (yaqu.app), después del merge `bca6539c7` (PR #3703, 2026-12-15T13:24:09Z):**
- **El fundador lo probó con +qa** a las 13:31Z del 15-dic-2026. Fuente: tarjeta `subida-recomendar-2062`, respuesta «funciona»,
  con sus palabras: «si me ha funcionado lo de recomendar». Lo transmite el orquestador. No es una prueba mía: es la suya,
  citada.
- **Mi comprobación con curl** (13:41:39Z por la cabecera `Date:`, solo GET más un PUT sin sesión, sin datos):
  `/dashboard/js/settingsView.js` → 200, con `renderRecomendarCard` 3 veces, `/admin/merchant/recomendacion` 2 y «Que te
  recomienden» 1 (control: `renderPublicProfileCard` 4) · `/dashboard/css/styles.css` → 200, con `.recomendar-card`. O sea:
  el despliegue sirve el código nuevo. El `PUT /admin/merchant/recomendacion` sin sesión da 401 `not_authenticated`, **pero
  una ruta inventada también da 401** (control): la autenticación va antes que el enrutado, así que eso NO prueba que la ruta
  exista. Lo que la prueba es el uso del fundador.

Mutación a mano, sin guion en git (así que NO cuenta como evidencia repetible, A3): con el defecto invertido (ausente = APAGADO) en `recomendarTrasFirmar.ts`, el fichero
cae 8 de 15 (cuando tenía 15 tests; base sin mutar: 15 de 15; `git diff --numstat` de la mutación: `2 2`; restaurado con
`git restore --source=HEAD`).

## La tanda entera (15-dic-2026, punta 3b71c9662)

`node scripts/tanda-entera-por-tramos.mjs`, 17 tramos de uno en uno y su `--resumen 17`: **17 de 17 vistos ·
2.001 ficheros · 16.017 tests · 15.759 pass · 1 fail**. Los 257 restantes no salen ni pass ni fail: **sin clasificar localmente, verde en el CI** (PR #3703,
«build + tests (con banco desechable)» SUCCESS). La herramienta de tramos no guarda sus motivos y aquí no se dan por verdes.

Cinco guards cayeron en las pasadas anteriores, y los cinco eran míos. Se arregló el código, no el guard
(regla 41):

| guard | lo que vio | arreglo |
|---|---|---|
| `scrum1185` | la ruta pasaba el cuerpo entero a otra función: el censo no podía cruzar las claves con lo que manda Ajustes | la ruta lee `mostrar` y `detalle` a la vista y rechaza con 400 cualquier clave de más |
| `scrum1756h` | el aviso se llamaba `msg`, como dos ajenos con clase `j3e-` | renombrado a `avisoRecomendar` |
| `scrum411` | `CLAVE_RECOMENDAR` y `normalizarDetalle` exportados solo para el test | sin `export`; el test lleva la clave en LITERAL, porque es el contrato con las filas guardadas |
| `scrum553` | cuatro etiquetas del test con el `>` pegado | `[^>]*>`; las dos negativas pasan a `doesNotMatch`, que caza también con atributos |
| `scrum713c` | seis estilos en línea escritos desde JS en la tarjeta (regla 4) | clases `.recomendar-*` al final de `styles.css`, fuera del bloque sellado; el banco vuelve a medir 44 px en casilla y Guardar |

**El único rojo que queda es de la MÁQUINA, no del diff:** `scrum351` (topología de `node_modules`) encuentra
30 árboles de otras sesiones (`.claude/worktrees/s1-*`, `s2-*`, `s3-*` y `C:\yaqu-wt\s5-11dic-h6-punta`) cuyo
`node_modules` es una unión que apunta a `.claude/worktrees/s1-zona\node_modules`, que ya no existe. Medido en
`s1-1490`: `Junction -> …\s1-zona\node_modules`, destino inexistente. Este árbol tiene un `node_modules`
propio (no es unión), y el diff no toca `node_modules`, `package*.json` ni el test. En el CI esos árboles no
existen. No se tocan árboles ajenos: queda para el orquestador.

`npm run guards:visuales`: **42 guards · 42 verdes · 0 CIEGOS · 0 rojos** (665 s en serie).
