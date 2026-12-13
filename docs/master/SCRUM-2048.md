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

## SCRUM-2048 b · S2 · Ronda 2: portada oscura, con puntos, y planes · misma rama

**Por qué hay ronda 2.** El fundador rechazó la primera (13-dic, 13:06Z): «muy poco tecnologia y mucha ia […] si jugamos
con los puntos quizas aqui tambien? […] un lavado de cara completo al maximo».

**Dirección: OSCURA.** La ronda 1 fue en claro porque DESIGN.md («nada de modo oscuro como base») y el máster (línea 444,
«nunca oscura») lo prohíben. El encargo de la ronda 2 pide la base oscura de la consultoría (#0A0A0C, tinta #F7F8F8, verde
#46FFA6). **Es un choque vivo con esos dos documentos:** si el fundador firma esta portada, hay que escribir allí la
excepción para las páginas públicas. No los he tocado. El panel no cambia: los tokens de noche viven en `landing.css`.

**Qué hay.** Un lienzo WebGL propio (`public/portada.js`, sin librerías) dibuja con puntos las cosas de YaQu: el móvil
con el presupuesto que se firma solo, la hoja, el mensaje, las fichas, la caja, las barras. En «Cómo funciona» y en «Seis
herramientas» la figura cambia con el renglón que se lee. Menos puntos si el aparato va justo, pausa fuera de la vista,
respaldo 2D sin WebGL y quieto con `prefers-reduced-motion`. Fuera los rótulos en mayúsculas, la parte resaltada del
titular, las rejillas de tarjetas y las maquetas.

### Planes (precios aprobados por el fundador el 13-dic, 13:26:53Z; los TEXTOS siguen por firmar)

Autónomo 19,90 · Equipo 39 · Empresa 79 €/mes · A tu medida «desde 149 €/mes, hablamos». Al año 199 / 390 / 790. Aparte:
soporte 9 / 19 / 39 €/mes y puesta en marcha con 1 mes de seguimiento 99 / 249 / 490 €. Prueba de 14 días sin tarjeta.

🔴 **BLOQUEOS antes de publicar:**
1. Equipo y Empresa **no se pueden comprar**. En `stripePrices.ts` el único anual es el de 199 €, hay un Equipo de 59 €/mes
   «NO listado» y Empresa no existe. Es de S1 (dinero).
2. El reparto por planes **no está en el código**: hoy quien paga YaQu Pro tiene partes, informes e historial. Publicar la
   tabla dice que Autónomo no los tiene. `entitlements.ts` solo distingue plazas (1 o 5) y no conoce el 15.
3. Falta decir si los precios van con IVA y a qué plan se aplica la oferta de 9,90 €.

**Quitado de la tabla o de los textos por no poder sostenerlo:** el bot de WhatsApp (`BOT_INBOUND_ENABLED` es `false` por
defecto; producción no la he mirado) · «Ayuda por WhatsApp» en el soporte (no hay número publicado; queda «por correo») ·
«recordatorios», en plural (el código manda uno, a las 24 h) · «se lo dictas» a la IA (la voz está apagada; por texto sí) ·
«Márgenes por trabajo» (el margen está en la ficha del presupuesto) · el historial de proveedores (solo hay el de clientes).

### Textos: antes → después (sustituye a la lista de la ronda 1; para la firma del fundador)

| dónde | antes (yaqu.app hoy) | después |
|---|---|---|
| logo | cuadrado «YQ» + «YaQu» | la palabra «YaQu», con «Qu» en verde |
| titular | mismo texto, con «sin salir de WhatsApp.» resaltado | mismo texto, de un solo peso |
| bajo los botones | 14 días gratis · Sin tarjeta · Listo en 5 minutos | 14 días gratis · Sin tarjeta · Sin permanencia |
| animación del héroe | maqueta con cliente inventado («José Luis Martín», «Fontanería López») | el móvil de puntos: «Presupuesto», «Total 961,95 €», «Firmado» |
| descripción para buscadores | «…albaranes y bot — todo en un sitio.» | «Clientes, gastos y albaranes, todo en un sitio.» |
| rótulos de sección | Pruébalo tú · Cómo funciona · Todo en uno · Precios · Preguntas | quitados (siguen en el menú) |
| cómo funciona | Tres pasos. Cero fricción. | Así va un trabajo con YaQu |
| paso 1 | …O se lo dictas a la IA. | …O le cuentas el trabajo a la IA y te propone las líneas. |
| herramientas | Cobros: «Tarjeta, Bizum o transferencia. Cobra trabajos completos o por adelantado, con recordatorios que persiguen solos.» | Cobros · En construcción: «Tarjeta y Bizum, dentro de YaQu.» |
| herramientas | (no estaba) | Trabajos y albaranes: «Cada trabajo, con su cita y su técnico. El parte se hace en el móvil, con fotos y firma.» |
| herramientas | WhatsApp y bot: «Envía, recuerda y deja que el bot atienda a tus clientes y recoja solicitudes de presupuesto solo.» | WhatsApp: «El presupuesto sale por WhatsApp y, si tu cliente no contesta, YaQu se lo recuerda.» |
| herramientas | Márgenes por trabajo, gastos y resumen semanal… | Margen de cada presupuesto, gastos y resumen semanal… |
| precios, titular | Un solo plan. Todo incluido. | Un plan para cada tamaño de equipo |
| precios, al año | o 16,58 €/mes pagando el año (199 € · 2 meses gratis) | Pagando el año, 2 meses gratis. · o 199 / 390 / 790 €/año |
| precios, tabla | YaQu Pro, 19,90 €/mes, seis líneas | tres planes: personas que lo usan (1 / hasta 5 / hasta 15) · equipo con roles (jefe y técnicos) · trabajos con cita y asignación a técnicos · partes de trabajo y albaranes con fotos y firma · historial de cada trabajo: quién cambió qué y cuándo · informes y márgenes |
| precios, en todos | «Presupuestos y clientes ilimitados», «Envío por WhatsApp + firma digital», «Recordatorios automáticos de firma», «Bot de WhatsApp y solicitudes entrantes»… | Presupuestos ilimitados, enviados por WhatsApp y firmados desde el móvil · Recordatorio automático si el cliente no firma · Catálogo con tus precios de siempre · Clientes con su historial, y proveedores · Gastos con la foto del ticket · Tus datos son tuyos: exportar en CSV cuando quieras |
| precios, aparte | (no estaba) | Aparte del plan, solo si lo quieres · Soporte: ayuda por correo, una revisión al mes y ajustes pequeños · Puesta en marcha con 1 mes de seguimiento (pago único) |
| precios, a medida | (no estaba) | A tu medida, desde 149 €/mes, hablamos. «Para más de 15 personas, o necesidades propias. YaQu adaptado a tu empresa, con nosotros al lado.» Botón: «Cuéntanos qué necesitas» |
| preguntas | Las que nos hacen de verdad. | quitado (aún no hay clientes que las hagan) |
| cierre | Tu próxima cotización, lista en 30 segundos | Tu próximo presupuesto, listo en 30 segundos |
| cierre | Únete a los profesionales que cierran más trabajos sin perseguir presupuestos. | Crea el primero hoy y mándaselo a tu cliente por WhatsApp. |
| garantías y pie | Hecho en Madrid para los oficios, con bandera | igual, sin el emoji |

**SCRUM-2047 (promesas de cobro).** La portada nueva lo resuelve en lo que se ve, pendiente de la firma. Decisión del
fundador (13-dic, 13:13Z): «lo de la tarjeta y bizum pues habrá que ponerlo en construcción». Quedan frases de cobro en
tres secciones OCULTAS (`#heroe-f4`, `#gremios`, `#comparativa`): no se pintan y no las he tocado.

### Expectativas de tests que cambian (commit aparte, con el sí del orquestador)

Solo valen si el fundador firma: si no, ese commit se tira. Ningún literal pasa a patrón ni ninguna igualdad a «al menos».

| test o guard | valor viejo | valor nuevo | por qué |
|---|---|---|---|
| `scrum1756d` y `scrum1756f` (SCRUM-1756) | «Un solo plan. Todo incluido.» | «Un plan para cada tamaño de equipo» | titular de precios |
| `scrum1756f` (SCRUM-1756) | 3 guiones | los 3 y `/portada.js` | el motor de puntos, del mismo origen |
| `scrum562` (SCRUM-562) | 5 decorativos | 3 | desaparecen `.beat-label .pulse` y `.phone`, de la maqueta vieja |
| `guard-a11y-landing` | 3 titulares y «tarjetaListo» | los 3 nuevos y «tarjetaSin» | «Seis herramientas» no cambia |
| `_texto-fuera-del-censo` (SCRUM-555) | «Tres pasos…» = 3 · «Un solo plan…» = 1 `.price-card` | pasos numerados = 3 · tabla = 3 `.plan-n` | las cifras siguen contándose |
| `scrum564` (SCRUM-564) | 19 afirmaciones, 14 con ancla | 20 y 15 | entran partes y albaranes; las falsas siguen siendo 2 |
| `scrum564b` y `scrum568` (SCRUM-564 y 568) | `todo/p#3` | `todo/p#8` | es la pieza de Cobros; sigue atada a los dos flags |
| `_hueco-condicion` (SCRUM-564) | medidas del 21-ago | las de Cobros y `faq/div#3`, remedidas | en navegador, con su instrumento |
| `guard-contraste` (SCRUM-368) | 4 excepciones | 1 (la de `admin.html`) | amparaban maquetas de la portada vieja; **si se revierte la portada, vuelven con ella** |

`docs/AFIRMACIONES_DEL_COPY_PUBLICADO.md` y `docs/DONDE_CABE_LA_CONDICION.md` salen de su generador.

**Fallo mío, cazado al medir:** había puesto `scroll-behavior: smooth`, que `main` no tiene. El medidor de huecos daba
«no se ve» en sitios a la vista, porque preguntaba antes de que la página llegara. Se quitó de la página, no del medidor.

### Verificación de la ronda 2

- **Pruebas que tocan la portada** (149 ficheros): 1.316 pruebas, 1.305 bien, 10 saltadas y 1 roja (`scrum564b`, el
  recuento de 60 sitios). Arreglada después, y repetidos `scrum564b` y `scrum568`: 25 de 25.
- **Tanda completa: SIN TERMINAR.** El sistema la cortó por falta de memoria, con 6.607 resultados: 6.606 bien (101 de
  ellos saltados) y 1 rojo, `scrum1244c`. A solas pasa 3 de 3 veces (6 de 6 pruebas): su fallo es «no cupo» en un tope de
  3 s, y a la vez había navegadores haciendo fotos. **No sé qué darían los ficheros que faltaban**: hay que repetirla
  entera antes de empujar.
- **Guards de navegador**, uno a uno sobre esta misma página: `a11y-landing`, `objetivo-tactil`, `contraste`,
  `a11y-comparativa` y `marcadores-en-pantalla`, los cinco con salida 0. La repetición que iba detrás de la tanda no llegó
  a correr.
- **En el banco**: 390 y 1440 px sin desborde y 0 errores de página, también con el respaldo 2D y con movimiento reducido.
- **Sin comprobar**: un teléfono de verdad (fluidez y batería), Safari, y yaqu.app (no está desplegado).
- La captura larga del móvil deja quieta la figura, que en la mano es pegajosa: al coser los trozos cortaba titulares.

| aceptación (literal) | dónde se ve |
|---|---|
| Capturas a 390 y 1440. | `D:/MILLONARIO/cobroFlash/panel-yaqu/archivos/portada-2048-r2-{390,1440}-{pliegue,entera}.png` |
| Lista de textos cambiados, con «antes» y «después», para la firma. | este apéndice, «Textos: antes → después» |
| Rama local sin empujar. | `scrum-2048-portada-nueva` en `D:/yaqu-wt/s2-13dic-2048`, sin `push` |
