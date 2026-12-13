# SCRUM-2048 · Portada de YaQu (yaqu.app) nueva, con el estilo de la página de consultoría

## SCRUM-2048 a · S2 · el lavado de cara de `public/index.html` · rama `scrum-2048-portada-nueva`

**Medido contra:** `origin/main` = `46b22b525c9139b1364e08f22084e86fabd04a52` · 2026-12-13T12:53:55Z (hora de GitHub)

Versión: 2.0 «YaQu lista para vender»

**Skill UI:** cargada (`yaqu-premium-ui` e `impeccable`; DESIGN.md y la Parte AB leídos antes de tocar).

A9: sin fallo que generalice — el único rojo (SCRUM-562, el censo de decorativos) lo dio la tanda antes de comitear y se
arregló en el CSS, no en el test (ver «El rojo de la tanda»).

**Pedido** del fundador (13-dic-2026, panel): la portada «aparece full IA» y la de consultoría es «super elegante y
tecnológica»: «darle una vuelta y un lavado de cara completo». Encargo del orquestador a S2, el mismo día.

**Candados del encargo:** superficie pública → NO se empuja nada sin el sí escrito del fundador (`pr-automatico` arma el
auto-merge); textos firmados reutilizados, y todo texto nuevo o cambiado a la lista «antes → después»; nada de prometer
cobros (regla 24, lo lleva SCRUM-2047: aquí solo se marca); cero afirmaciones fiscales; vanilla; merchant 47 intocable.

### La dirección: el lenguaje de la consultoría, pero en CLARO

La consultoría es de base oscura. La portada del ERP no puede serlo: el máster (línea 444: «marca **luminosa**
(DESIGN.md, nunca oscura)») y DESIGN.md («nada de modo oscuro como base») lo prohíben. Lo avisé al orquestador antes de
escribir una línea y lo confirmó (13-dic): sigue en claro; la variante oscura se la pregunta él al fundador con una
tarjeta, y solo si dice que sí se abre el cambio de máster por separado.

De la consultoría se trae lo que la hace «elegante y tecnológica», sin sus colores:

| De la consultoría | En la portada |
|---|---|
| Titulares grandes y tensos, con una parte fina y otra que manda (`h2 .fino`) | El h1 en dos pesos: «Del presupuesto a la firma,» en 500 y `--body`; «sin salir de WhatsApp.» en 800 y `--ink`. Fuera el **texto degradado** verde→cian. Encabezados de sección a la izquierda, 2–3,25 rem, −0,035 em |
| La etiqueta corta sobre cada bloque (`.kick`) | `.eyebrow` con un nodo verde delante (antes, una raya); Inter, no monoespaciada |
| Filetes finos en vez de cajas, un solo lienzo | Secciones separadas por un filete; fuera las bandas alternas verde-suave/blanco |
| Las cifras en fila separadas por filetes | La franja de las tres garantías, en tres columnas con filete |
| El método como «cable» con nodos | «Pruébalo tú»: los tres pasos cuelgan de un cable vertical; «Cómo funciona»: tres columnas colgadas de un cable horizontal con su nodo |
| La retícula de partículas | Una retícula de puntos, muy suave y con fundido, detrás del héroe, del móvil de la demo y del cierre |
| El diagnóstico como recibo | El precio como recibo: líneas de puntos, cifra tabular y el borde de abajo cortado en dientes (el «recibo de confianza» de DESIGN.md) |
| Cabecera de cristal | `.nav` translúcida con desenfoque y filete |
| El logo «Ya**Qu**» | El logo pasa a ser la palabra con el «Qu» en verde (sin el cuadrado degradado «YQ») |

Y lo que se quita porque es seña de «hecho por IA» (skill `impeccable`, prohibiciones absolutas): el texto degradado,
la rejilla de tarjetas idénticas con icono gigante de fondo y salto de 8 px al pasar, los resplandores y degradados de
fondo del héroe, la banda final verde oscura con círculo de luz, el semáforo de colores del navegador falso.

«Todo en uno» deja de ser seis tarjetas: es una ficha técnica de seis celdas con retícula de 1 px. Las preguntas pasan a
dos columnas (cabecera fija a la izquierda, lista con filetes a la derecha), sin cajas.

**Tokens:** solo los de DESIGN.md / `tokens.css`. Dos valores DERIVADOS de `--ink` (transparencias), declarados y
comentados en `landing.css`: `--hair` (filete decorativo; no es límite de componente, los contornos de botones siguen en
`--border`) y `--dot` (el punto de la retícula). Solo Inter. Botones en pastilla (DESIGN.md), no los rectángulos de la
consultoría. Movimiento: las transiciones nuevas ≤ 200 ms (AB2) y todo con `prefers-reduced-motion`; la animación del
héroe (el bucle de 11 s presupuesto→WhatsApp→firma) no se toca.

**Ficheros:** `public/landing.css` (reescrito, conservando cada regla medida de SCRUM-368/543/544/542/541/1570c con su
comentario) · `public/index.html` (una línea: el logo) · el banco de capturas.

### Textos: antes → después (para la firma del fundador)

**Un solo cambio de texto visible:**

| # | Dónde | Antes | Después |
|---|---|---|---|
| 1 | Logo de la cabecera | cuadrado degradado con «YQ» + «YaQu» | «YaQu», con «Qu» en verde (el de la consultoría) |

Ninguna otra palabra cambia: titulares, subtítulos, botones, FAQ, precio, pie y la barra de oferta son los firmados de
hoy, letra a letra (el diff de `index.html` es esa línea).

**Frases que prometen cobro (regla 24) — NO se tocan aquí, las lleva SCRUM-2047:**

| Dónde | Literal | ¿Se ve hoy? |
|---|---|---|
| «Todo en uno» → «Cobros» | «Tarjeta, Bizum o transferencia. Cobra trabajos completos o por adelantado, con recordatorios que persiguen solos.» | **Sí** |
| `#heroe-f4` (propuesta) | «…tu cliente lo firma desde el móvil y te paga — con tarjeta, Bizum o transferencia…» | No (`hidden`) |
| `#gremios` (propuesta) | «cobras al terminar» · «no se quedan sin cobrar» · «Cobras por tramos» · «cobras antes de recoger la herramienta» · «La señal entra antes…» | No (`hidden`) |
| `#comparativa` (propuesta) | «Tu libreta no firma, no cobra y no avisa.» · «La factura lleva tres semanas sin pagarse…» | No (`hidden`) |

**Otras dos frases publicadas que el fundador debería mirar (no son de cobro; no las toco):**

- Héroe: «Listo en 5 minutos» — nadie lo ha medido (SCRUM-331 lo dejó declarado en `scripts/_cifras-heroe.mjs`).
- Cierre: «Únete a los profesionales que cierran más trabajos sin perseguir presupuestos.» — da a entender que ya hay
  profesionales usándolo; con cero clientes pagando, es de la misma familia que un testimonio inventado.

### El rojo de la tanda

`tests/scrum562-arbitro-de-toque.test.mjs` censa los pseudo-elementos decorativos que podrían comerse un toque, y exige
exactamente los cinco medidos. La primera versión del CSS lo movió: **añadía** dos (el cable de «Pruébalo tú» y los nodos
de «Cómo funciona») y **quitaba** uno (`.hero`, porque le había puesto `pointer-events:none`). Arreglado en el CSS, sin
tocar el test: los dos nuevos llevan `pointer-events:none` (no son candidatos), y `.hero::before` vuelve a como estaba
(está en `z-index:-1` dentro de un `isolation:isolate`: no puede quedar encima de nada).

### Verificación

- **Base, sin tocar nada:** los 46 ficheros de `tests/` que leen la portada, su hoja o su guion → 409 ok · 0 fallos · 0 saltados.
- **Con el cambio:** los mismos 46 → 409 ok · 0 fallos · 0 saltados.
- **Guards de navegador** (sobre el árbol): `guard:a11y-landing` (0 hallazgos · 0 ciegos; las 7 regiones con nombre, nada
  pegado, táctiles ≥ 44 en móvil) · `guard:objetivo-tactil` (0 · 0, landing a 1280 y 360) · `guard:contraste`
  (0 pares nuevos por debajo de AA; 4/4 conocidos) · `guard:a11y-comparativa` (0 · 0).
- **Sin desbordes:** `scrollWidth` = 390 a 390 y 1440 a 1440.
- **No hecho:** la tanda completa (`npm test`) ni `npm run pre-push`: no se empuja (candado del encargo). Y nada en
  yaqu.app: no está desplegado.

### Capturas

Banco: `node docs/master/evidencias/SCRUM-2048/capturar-portada.mjs <salida> <prefijo>` (con `TRAMOS=1`, además, la
página en tramos de 1600 px). Sirve `public/` del árbol y responde `/public/founding-status` con el valor medido en
yaqu.app el 13-dic (`seatsLeft 20, taken 0`: oferta a la vista, sin escasez). Las fotos no se suben (pesan); se rehacen
con el banco.

| aceptación (literal) | dónde se ve |
|---|---|
| Capturas a 390 y 1440. | `qa-capturas/2048/{antes,despues}-{390,1440}-{pliegue,entera}.png` en el árbol `D:/yaqu-wt/s2-13dic-2048` (rehacibles con el banco de arriba) |
| Lista de textos cambiados, con «antes» y «después», para la firma. | este registro, «Textos: antes → después» |
| Rama local sin empujar. | `scrum-2048-portada-nueva` en `D:/yaqu-wt/s2-13dic-2048`, sin `push` |
