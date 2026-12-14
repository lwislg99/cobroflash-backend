# SCRUM-2061 · Web pública: erratas e incoherencias del auditor web (14-dic-2026)

## SCRUM-2061 · S2 · puntos 1 a 6 · rama `scrum-2061-erratas-web`

**Medido contra:** `origin/main` = `0c866ceb6573804f1836e9e6dd265e371eda5be0` · 2026-12-14T16:02:42Z (hora del commit)

**Skill UI:** cargada (`yaqu-premium-ui`); solo texto y visibilidad, ningún cambio de aspecto.

A9: comprobación → `tests/scrum2061-erratas-web.test.mjs`

Lección (A9): el auditor lee el texto del HTML CON lo oculto; un relleno de marcado («–», «…») es texto publicado para todo lo
que no ejecuta JavaScript, y por eso ahora nace oculto y vacío donde se puede. Lo vigila ① del guard.

Mutaciones: catálogo → `tests/scrum2061-erratas-web.test.mjs`

### La petición (cita literal)

Fundador, panel, 14-dic 16:04:33Z, tarjeta auditor-web: «corrgige las que tengan sentido perop als que proponemos cosas y no
las tenemos eso no me preocupa porque al final vamos a vender ams por lalamdas en frio por la apgina es para dar cache entonce
no me improta». Encargo del orquestador: solo erratas e incoherencias (puntos 1 a 6 del informe
`robots-api/informes/auditor-web-2026-12-14.md`); NO se tocan las funciones que se anuncian y aún no están, ni las frases de
cobro (SCRUM-2060 espera decisión), ni /terminos ni /privacidad. El punto 7 (/consultoria/qa-autonomo/) es de otro puesto.

### Antes → después

| # | dónde | antes | después |
|---|---|---|---|
| 1 | `/` barra y banner · `/precios` | `quedan <b>–</b> plazas` visible en el HTML; `<span id="founding-seats">…</span>` | Medido en yaqu.app con navegador: el «–» y el «…» **nunca se veían** (el endpoint da `taken: 0` y SCRUM-330 oculta la escasez sin ventas); el auditor lee el texto oculto. Ahora la escasez nace `hidden` en el marcado, el «…» desaparece (línea vacía y oculta) y los guiones la enseñan solo DESPUÉS de escribir el número de `/public/founding-status`. Con 0 ventas o con el endpoint caído no se enseña nada; nunca un número inventado. El «–» de la portada se queda dentro del elemento oculto porque SCRUM-330 exige ese literal |
| 2 | `/` barra | «Oferta de lanzamiento: … mientras mantengas la suscripción activa para los primeros profesionales» | «Oferta fundadores: … mientras mantengas la suscripción activa, para los primeros profesionales» — el nombre de /precios, del banner de la portada y del panel (`plansView.js`); el máster la llama «founding» |
| 3 | `/precios` | `(<span class="iva">IVA&nbsp;incluido</span>)` → al sacar el texto, «( IVA incluido )» | `(IVA&nbsp;incluido)`, como en la portada |
| 4 | `/` FAQ | «Exacto — por eso esto ES WhatsApp.» | «Exacto — por eso esto es WhatsApp.» |
| 5 | `/` (Todo · tabla) · `/precios` · panel (Planes) | «(admin / técnico)» y «(jefe y técnicos)» | «(admin y operarios)» en los cuatro sitios: el panel llama a los roles «Admin» y «Operario» (`teamRoleLabel`, teamView.js; A20.3) |
| 6 | `/register.html` | «🎁 Te ha invitado un amigo — ¡bienvenido!» en el texto público | Medido en yaqu.app con navegador: **ya** salía solo con `?ref=` (sin él, oculto; con `?ref=ABC123`, visible). El auditor lee el texto oculto. Sin cambio de código: se blinda con el guard ⑥ |

**Fuera de este ticket, visto al medir:** el título del modal «Alcance de la oferta Founding» del panel (`plansView.js`) es
del camino de pago y se deja como está (SCRUM-2060).

### El guard

`tests/scrum2061-erratas-web.test.mjs`: ① ejecuta `landing.js` y `precios.js` de verdad en un `vm` con el endpoint simulado
(sin ventas, con 3 ventas, caído) y exige: escasez oculta sin ventas y con el endpoint caído; con ventas, el número escrito y
entonces visible; y en el marcado, los tres contenedores nacen `hidden` y el de /precios sin relleno · ② un solo nombre de la
oferta en las páginas públicas, y la coma · ③ ningún paréntesis separado del «IVA incluido» · ④ sin «ES» · ⑤ los roles como en
`teamRoleLabel`, en los cuatro sitios · ⑥ `#ref-badge` nace oculto, ninguna regla de `auth.css` le da `display`, y el guion
del alta lo toca en UN sitio, dentro de `if (refCode)`.

**En rojo, comprobado:** quitar `hidden` de `#ann-plazas` → ①; `plazas.hidden = false` en precios.js → ①; volver a «Oferta de
lanzamiento» → ②; enseñar el aviso sin el `if (refCode)` → ⑥. Las tres primeras son las mutaciones declaradas.

**Expectativas ajenas que se mueven, con su motivo:** la huella y los bytes de `/landing.js` y `/precios.js` en SCRUM-1756f
(cambian los guiones; comentario al lado) y el texto declarado de `todo/p#7`, `faq` y `precios/th#2` en el censo de SCRUM-564
(cambia el texto publicado).

### Cifras (en este árbol sobre `0c866ceb6`)

- Tanda dirigida: 977 ficheros · 7972 tests · 7823 pass · 1 fail → el único rojo era SCRUM-553 (dos patrones de mi guard con
  el `>` pegado); arreglados en el guard nuevo y 553 + 2061 en verde (22 de 22).
- `guards:entrada`: 17 en verde; los 5 de árbol entero (195, 414, 694, 710b, 737): 38 pass, 0 fail.
- `guards:visuales`: 42 verdes · 0 ciegos · 0 rojos.
- `tests/scrum2061`: 6 de 6; en rojo por mutación, las cuatro de arriba más volver a `(<span class="iva">` en /precios → ③.
- Medido en yaqu.app con navegador (antes del cambio): `/register.html` → aviso oculto; `?ref=ABC123` → visible; `/` →
  `#ann-plazas` y `#founding-plazas` ocultos; `/precios.html` → `#founding-seats` oculto; `/public/founding-status` →
  `{"price":9.9,"seatsTotal":20,"seatsLeft":20,"taken":0}`.
