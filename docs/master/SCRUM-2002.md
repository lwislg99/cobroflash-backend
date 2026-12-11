# SCRUM-2002 · Consultoría v2 al 100%: cortinilla negra, escena 3D a pantalla completa y el método como pila
**Medido contra:** `origin/main` = `b0cb7aecb0406dccf0b0b409675b6de5db4ccbf4` · 2026-12-10T17:06:15Z
**Skill UI:** cargada (yaqu-premium-ui + impeccable, registro brand y referencia «animate»)
A9: aviso → cicatriz S2 «El número verde de 13 px de una tarjeta con imagen bajaba a 2,72 sobre un brillo de la escena, con el título y el párrafo en AA: el texto sobre imagen se mide por el PEOR píxel bajo la línea, no por el color medio» — no se pudo comprobar: la sonda vive fuera del repo y el vigilante de esta página es de S3 (SCRUM-2004)

- **Versión:** Consultorías IA 1.9 (ficha SCRUM-1957). Sobre la v1 pública de SCRUM-1959.
- **Qué pidió el fundador (9-dic, literal):** «toda la pantalla en negro y luego se quita la cortinilla y aparece eso molaba · https://pro.reactbits.dev/docs/components/scroll-stack · usa playwright […] para navegar por ella y copiarle el estilo». Referencia de nivel: annorak.com.
- **Estado:** commits LOCALES en `scrum-2002-consultoria-v2`, **sin empujar**: empujar abre el PR, el robot lo mergea y merge = despliegue en yaqu.app. Espera el GO nominal del fundador sobre la vista previa privada.

## Lo medido en las referencias (10-dic, Edge headless + Playwright)
- **reactbits scroll-stack** (el demo vive en un iframe `srcdoc`; se recorrió su scroller en 41 pasos y se leyó el `style` de cada capa): sección de `500vh` para 5 tarjetas, interior pegado de `100vh` con `perspective: 1400px`; tarjeta de 880 px de ancho máximo y `68vh` de alto, radio 22 px, sombra `0 24px 60px -24px rgb(0 0 0/.45)`, velo `from-black/85 via-black/35 to-black/10`. La tarjeta que entra sube desde `translate3d(0,126.53%,0)` a 0 en un tramo de pantalla, lineal con el scroll. Por cada nivel que una tarjeta queda debajo: escala −0,07, `translateY` −26 px, `blur` +4 px, `brightness` −0,28 (medido: a 1 nivel 0,9352 / −24 px / 3,7 px / 0,741; a 2 niveles 0,8652 / −50 px / 7,7 px / 0,461). A 3 niveles, `visibility: hidden`.
- **annorak.com**: cargador negro con cuatro escuadras a 30 px de los bordes y barra de 200 × 1 px; fondo `#121212`; rótulo de sección 500 12 px, `letter-spacing` 1,8 px, mayúsculas; título 500 28 px / 1,4; tarjetas con borde de 1 px casi invisible y radio ~8 px; cada sección enmarcada por una línea fina con dos muescas en los extremos; transiciones `ease` de 0,25 a 0,5 s.

## Lo construido (public/consultoria/)
1. **Cortinilla** (`#telon`): negro a pantalla completa con las escuadras y la barra de Annorak y la marca de la v1; la barra sigue la descarga real del GLB; se levanta (`translateY(-100.5%)`, 1,15 s, `cubic-bezier(.16,1,.3,1)`) cuando la escena ha pintado su primer cuadro. Salidas: a los 6 s por JS pase lo que pase, y a los 7 s por CSS aunque el JS no cargue. Movimiento reducido: se funde en 0,3 s.
2. **Escena 3D a pantalla completa** (`#escena`, `escena.glb` servido como fichero, 774 KB): Three 0.147 + GLTFLoader + UnrealBloomPass, la misma luz del avance v4. El héroe mide 190svh con el interior pegado: al bajar, la cámara se acerca y gira y la escena enciende caos → IA → orden mientras el titular sigue delante («Tu empresa, convertida en sistema.»); el titular se va entre el 60 % y el 90 % del recorrido. La escena se aparta del texto (`setViewOffset`: a la derecha en escritorio, abajo en el móvil). El bucle solo corre con el héroe en pantalla.
3. **El método como pila**: las 5 fases de la v1 en tarjetas con los números de reactbits de arriba (una pantalla por tarjeta, 8 % de pausa a cada lado). Cada tarjeta lleva una vista de la propia escena GLB renderizada con su zona encendida (`fases/fase-0N.webp`, 46–69 KB): ningún material de terceros. Sin JS o con movimiento reducido, es una lista de cinco tarjetas.
4. **Resto de secciones**: marco de línea con muescas de Annorak que se traza al entrar, títulos más grandes (`clamp(32px, 4.4vw, 60px)`), servicios en dos paneles, cifras separadas por líneas finas, diagnóstico y contacto a dos columnas en escritorio. **La maqueta de zonas (Dirección, Oficina, Compras, Calle) se queda en «El problema»**: la escena nueva cuenta caos → IA → orden y no tiene departamentos donde colgar esos textos; meterlos ahí obligaba a inventar zonas.
5. De paso (carril S2): con movimiento reducido, la maqueta de la v1 no repintaba al elegir un departamento; ahora sí. Y deja de girar cuando sale de pantalla.

## Copy
**Cero palabras nuevas.** `copy-check.mjs` sobre el árbol: 0 trozos de texto nuevos, 0 perdidos, 0 literales nuevos en el JS. La única repetición es la marca «YaQu Consultoría» dentro de la cortinilla (`aria-hidden`), que ya es texto de la v1. Las imágenes de las tarjetas llevan `alt=""` (decorativas).

## Medido con navegador (banco `qa-v2.mjs`, fuera del repo; fotos en `D:/MILLONARIO/cobroFlash/consultoria-v2-fotos/`)
- 1440 × 900, 390 × 844 y 390 con `prefers-reduced-motion: reduce`: 20 + 20 + 13 posiciones de scroll; **0 desbordes horizontales** en las tres; la cortinilla se levanta con la escena ya pintada (1440: 3,6 s; 390: 1,1 s; reducido: 0,8 s, en local).
- Errores de consola: 0, salvo el `404 /favicon.ico` del servidor de banco (la v1 tampoco declara icono).
- Contraste del texto de las tarjetas sobre su imagen (`contraste-cartas.mjs`: peor píxel bajo cada línea, imagen + velo reales): primera medida, el número verde de 13 px bajaba a 2,72 → se oscureció el velo en la franja del texto; ahora el peor caso es 9,75 (número), 12,54 (título) y 10,19 (párrafo).

## Queda fuera, y por qué
- **three.js sigue en CDN** (cdnjs + jsdelivr), como en la v1. Con la CSP en `-Report-Only` no rompe nada hoy; el día que se aplique, la página necesita three.js autoalojado. Autoalojarlo es dependencia nueva → decisión del fundador (propuesta en el informe).
- **El formulario**: sigue el aviso de la v1. La ruta de servidor la hace S1 (SCRUM-2003); cuando llegue su contrato se cablea aquí, y los mensajes nuevos de enviado/error esperan firma del fundador.
- **Vigilantes del repo** de esta página: S3, SCRUM-2004.

---

## Apéndice · v3, fase A (auditar y proponer) · 10-dic-2026
**Medido contra:** `origin/main` = `d7ea7927d0af10289d5bce8bf8d56b5db055d63b` · 2026-12-10T18:30:41Z (reloj de la máquina)
A9: sin fallo que generalice — fase de propuesta, todo fuera del repo; lo que falló por el camino (tablas que desbordaban a 390 y una foto de página entera que no cargaba las imágenes `lazy`) se cazó con el banco y se corrigió antes de entregar

- **Motivo:** el fundador rechaza la v2 (panel, 10-dic 17:34Z): pide una página «más revolucionaria», un faldón en movimiento, «no metas claude ni ias», dejar claro qué es la IA propia, rehacer el 3D de Blender y conservar las cifras.
- **Entrega (fuera del repo):** `D:/MILLONARIO/cobroFlash/consultoria-v3-propuesta/index.html`. Lleva las fichas de las 10 referencias de motionsites (efecto, técnica, peso estimado, encaje y veredicto), el catálogo de reactbits pro (≈250 componentes en 6 familias y 12 demos comentadas), las 3 direcciones con maqueta estática (A Constelación · B Hilos · C Taller), la lista del faldón para firmar, 3 maneras de contar «tu IA propia», la técnica y los pesos, y los avisos.
- **Medido con el banco** (`consultoria-v3-propuesta/banco/foto-maqueta.mjs`; puppeteer-core + Edge, un navegador cada vez): las maquetas A, B y C y el índice dan 0 errores de consola y `scrollWidth` 390 = ancho a 390 (0 desbordes de página). En el índice, 0 imágenes referenciadas que falten en disco: se comprobaron los `src` estáticos y los fotogramas que monta la plantilla.
- **Sin firmar:** todo texto nuevo va subrayado en naranja en las maquetas (regla 39). Faldón: solo servicios construidos, oficios con «Pensado para» e integraciones del código, sin logos, clientes, proveedores de IA, cobro ni términos fiscales.
- **Avisos al fundador** (en la página, §8): la frase de la v2 «ya corre cada día en empresas de servicios» está en plural y hoy hay un piloto; la frase «equipos de agentes de IA» choca con «no metas ias»; antes de afirmar «tus datos no salen» o «modelo local», tiene que confirmarlo.
- **No se ha tocado:** `src/`, la rama de S1 ni ninguna dependencia. La fase B empieza cuando el fundador elija dirección.

## Apéndice · v3, fase B (construir) · 10-dic-2026

**Skill UI:** cargada (yaqu-premium-ui; impeccable no se cargó: la dirección ya venía cerrada y aprobada en la fase A)

**Firma de la dirección:** panel local del fundador, `consultoria-v3-entendido` = `vale-construye`, 2026-12-10T18:46:10.216Z (transcrita en c.23358). Los TEXTOS nuevos siguen SIN FIRMAR (regla 39): en la página llevan la clase `sf` (subrayado naranja en la vista previa; `?limpio` los oculta solo para fotos).

**Rama:** se sigue en `scrum-2002-consultoria-v2` (mismo ticket, mismos ficheros; `origin/main` fusionado dentro, sin rebase). No se empuja: superficie pública, GO nominal.

### Lo construido (`public/consultoria/`)
- **Sin three.js ni modelos.** Motor de partículas propio en WebGL 1 (`particulas.js`, ~10 KB): las formas se calculan (cerebro, seis cúmulos, campo, nube, esfera). Fuera `escena.glb` (774 KB), las cinco `fases/*.webp` y los ocho `<script>` de cdnjs/jsdelivr: la página ya no pide nada a terceros.
- ① **Intro**: negro, el cerebro de luz se completa de atrás hacia delante (2,9 s), botón «Saltar» y Escape; salida de emergencia a los 4,2 s. Sin intro con movimiento reducido o si la URL trae ancla.
- ② **Héroe** tipo Annorak: «YaQu» en grande, «Consultoría de IA y automatización», la frase firmada de la v1 y cuatro cifras: 5 fases · 1 informe al mes · 0 € el diagnóstico · un hueco «CIFRA PENDIENTE DE FIRMA». Ninguna cifra inventada.
- Un **solo fondo de partículas** fijo que cambia de forma con el scroll: cerebro (héroe) → departamentos (enfoque) → campo tenue (resto).
- **Enfoque**: cada departamento, automatizar, mejorar desde cero, proyectos con IA a medida.
- ③ **Método como cable** (SVG que se enciende con el scroll; en escritorio baja por el margen y vuelve hasta el enchufe de la oficina).
- ④ **Oficina que se toca**: plano isométrico en canvas 2D con seis departamentos conectados a un núcleo, paquetes de datos en movimiento; botones con teclado (flechas) y lector «Antes / Con el sistema». Las cuatro lecturas «antes» de Dirección, Oficina, Compras y Calle son las firmadas de la v1.
- ⑤ **Tu IA propia**: la esfera de partículas que se condensa al llegar, con dos anillos y tres etiquetas.
- **Lo que te ponemos desde el primer día** (YaQu ERP, discreto): la lista firmada de la v1.
- **Faldón de herramientas** en cinta, solo nombres, sin logos ni sellos, marcado «lista propuesta · pendiente de firma». Verificadas en el repo: Node.js, TypeScript, Express, PostgreSQL y Prisma (`package.json`, `prisma/schema.prisma`), Railway (`src/core/storage/dirs.ts`), Cloudflare (`docs/CACHE_POLICY.md`), GitHub Actions (`.github/workflows/`), Stripe y WhatsApp Business API (`src/integrations/`), Resend (`src/integrations/enviarCorreo.ts`), Puppeteer y Playwright (bancos), Blender (escena de la v2) y Jira. Ninguna IA de terceros.
- **Nosotros**: estructura con huecos «PENDIENTE DEL FUNDADOR»; solo «ES · Madrid», que ya estaba firmado en el pie de la v1. Ningún dato personal.
- ⑥ **El recibo**: el diagnóstico sale de una impresora térmica al llegar; el contenido es la lista firmada de la v1.
- **Formulario**: el de la v1, con su aviso. La ruta de SCRUM-2003 no está en `main` (medido: `git grep public/consultoria origin/main -- src` vacío); el hueco queda señalado en el HTML y en el JS.
- **Se quitan**: «Una parte ya corre cada día en empresas de servicios» y «equipos de agentes de IA» (con ellas, las secciones Servicios y La prueba de la v1; El problema pasa a la oficina).

### Medido (10-dic, Edge headless, una sola instancia cada vez)
- Guards de S3 (rama `scrum-2004-guards-consultoria`) contra este árbol: **pantalla** 0 hallazgos · 0 ciegos (390: 16 objetivos ≥44 px, 164 textos AA; 1440: 20 objetivos ≥36 px, 174 textos AA; sin desborde) · **sin-movimiento** 0 · 0 (0 rAF, 0 mutaciones y 0 animaciones en 1,5 s; 136/138 textos se ven; `#ofi` pintado) · **peso** 0 · 0: **69,4 KB** viajan en total (gzip -9), sin escena 3D aparte que pesar (techos 400/250 KB, c.23341) · **texto** 75 hallazgos = los textos nuevos, que es lo esperado hasta la firma.
- Banco propio `qa-v3.mjs` (fuera del repo, `D:/MILLONARIO/cobroFlash/consultoria-v3-propuesta/faseB/banco/`): 0 errores de consola a 390 y en reducido; a 1440 solo el 404 de `/favicon.ico`, que es del banco, no de la página. Fotos en `faseB/capturas/`.
- No corrido aún: la tanda dirigida (`tests-que-cubren`: 890 de 1935). Va antes del push, por tramos.

## Apéndice · v3, fase C (las mejoras del fundador sobre la fase B) · 10-dic-2026

**Skill UI:** cargada (yaqu-premium-ui; la dirección y la paleta oscura de la fase B ya estaban aprobadas; el logo usa el degradado de marca de `public/tokens.css`, `--brand-bright` → `--logo-cyan`)

**Encargo:** el chat del panel del fundador (10-dic, ~19:20Z), transcrito por el orquestador, con sus decisiones para que no se parara (rótulo, cifras solo con medida, logo con variantes, faldón de 8, techos 400/250 KB). Los textos nuevos siguen SIN FIRMAR (clase `sf`). Sin empujar: superficie pública, GO nominal.

### Lo construido (`public/consultoria/`)
- **Una figura que se convierte en lo de cada sección.** `particulas.js` pasa a seis formas calculadas (cerebro · cable · oficina · esfera · ERP · recibo); la nube de la que nace todo se calcula en el sombreador. Cada sección lleva `data-pose`; cerca del borde entre dos secciones la figura se funde de una a la otra (banda de ±30 % de la pantalla). Las formas planas (ERP, recibo) no heredan el giro acumulado: miran siempre de frente. Con movimiento reducido no hay fundido: cada sección, su figura quieta.
- **Cerebro**: dos tercios de la corteza son puntos sobre las líneas de surco (un laberinto de trazos), con más tamaño y brillo que el relleno; la cara de atrás se atenúa para que se lea el volumen. Lóbulo temporal, occipital más estrecho, cerebelo laminado, tronco y conexiones por dentro.
- **El ratón difumina y rehace** (referencia particle-self de la fase A): una estela de 4 puntos que se apaga en ~1 s; las partículas cercanas se apartan, se agrandan y se difuminan, y vuelven a su sitio al apagarse. Solo con ratón fino; nada en táctil ni en reducido.
- **Cursor de puntitos** en toda la página (`#cursor`, canvas 2D fijo): puntos que nacen al paso del ratón y se unen entre sí y con el puntero con líneas de puntos. Mismo filtro: ratón fino y sin movimiento reducido. Medido con un banco: 15 eventos → 969 píxeles pintados.
- **Logo, tres variantes** (`?logo=1|2|3`, por defecto 1; selector en la barra de la vista previa): ① sello: el disco con degradado y «YQ» de la marca + órbita de puntos; ② la Q de «YaQu» hecha de puntos con su cola; ③ monograma: una Q encendida en una matriz de 5 × 5 puntos. Las tres con el wordmark «YaQu» y «Consultoría» en mono. Fotos: `faseC/capturas/logo-{1,2,3}.png`.
- **Rótulo**: «Consultoría de automatización con IA» (decisión del orquestador, SIN FIRMAR).
- **Cifras**: vuelven las de la v1 (firmadas el 4-dic con su texto), **re-medidas el 10-dic** sobre `origin/main` = `f4c3a8c07ea57385fc6abfe77007644e6d6cfe16` (2026-12-10T19:28:14Z):
  - **1937** ficheros de pruebas automáticas = `git ls-tree -r --name-only origin/main tests` que acaban en `.test.mjs` (la v1 decía 1896; el 4-dic a las 07:39Z eran 1888).
  - **42** vigilantes = `scripts/guard-*` de `origin/main` (46) que nombra `package.json` o algún `.github/workflows/*` (42). La v1 decía 48 con una definición que no está escrita en el repo; por eso la cifra va SIN FIRMAR.
  - **100** % de cambios que pasan la batería = ruleset `protect-main` (id 18770370) leído por la API de GitHub: `enforcement: active`, `bypass_actors: []`, regla `pull_request` y `required_status_checks` = «build + tests (con banco desechable)» + «guards de navegador (fuera de la tanda)».
  - La cuarta, **«examen de la IA propia»**, queda como hueco «CIFRA PENDIENTE DE FIRMA»: la única medida de la IA propia que hay en el repo es `importador.mapeo_columnas` = 0,045 frente a un umbral de 0,98 (SCRUM-1949 c.23196; `src/core/cerebro/cerebro.ts`), es decir, una tarea que NO aprueba su examen y por eso no se sirve (SCRUM-1950). No es una cifra para anunciar; inventar otra estaría prohibido.
- **Método**: dos columnas; la cabecera se queda fija a la izquierda con la doble hélice de puntos, cuyos cinco nudos se encienden a la vez que las fases; a la derecha, cada fase en su fila: número, título a 21-26 px, «cómo lo hacemos» a 16-18 px y «Te llevas» en su propia pastilla. Las palabras son las firmadas de la v1 (solo se separa «Te llevas» en su línea).
- **Oficina, rehecha**: fuera el plano isométrico 2D. La escena se queda fija mientras se recorre (pista de 210vh en escritorio) y la figura forma seis salas de puntos (contorno, suelo en trama, mesas con pantalla y una persona) en anillo alrededor de **YaQu IA**, unidas por hilos con paquetes que viajan. Las etiquetas siguen a la figura con su proyección (`motor.proyecta`); al elegir un departamento (pestañas con flechas, o la etiqueta con el ratón) su sala se enciende y las demás bajan. En móvil, sin fijar: la figura asoma en un hueco entre el texto y las pestañas.
- **Tu IA propia**: la esfera ahora es la propia figura (con dos órbitas), a la izquierda; fuera el canvas aparte y los anillos de CSS.
- **Desde el primer día: YaQu ERP**, con enlace a `https://yaqu.app/` (comprobado el 10-dic: 200, «YaQu — Del presupuesto a la firma, sin salir de WhatsApp»), seis tarjetas con icono de línea propio (SVG en el HTML) y «Conoce YaQu ERP». La figura forma un panel de ERP en puntos a la derecha. Sin claims fiscales ni de cobro: los seis puntos son los firmados de la v1.
- **Faldón**: las 8 de la lista recomendada (Node.js, TypeScript, PostgreSQL, Railway, Cloudflare, GitHub, WhatsApp Business API, Resend), marcadas «lista propuesta».
- **Madrid → hueco**: «Dónde estamos» y el pie pasan a «PENDIENTE DEL FUNDADOR».
- **De paso, medido**: `nav a` a 44 px de alto (hallazgo ③ de S3 en SCRUM-2004).

### Medido (10-dic, Edge headless, una sola instancia cada vez)
- Banco `qa-v3c.mjs` (fuera del repo, `D:/MILLONARIO/cobroFlash/consultoria-v3-propuesta/faseC/banco/`): a 1440, a 390 y a 390 con movimiento reducido, **0 desbordes**; errores de consola: solo el 404 de `/favicon.ico` del propio banco (0 en reducido). En reducido no hay intro y cada sección muestra su figura quieta. Fotos: `faseC/capturas/{r3,final}/`.
- Guards de S3 contra este árbol: **pantalla** 0 hallazgos · 0 ciegos (antes de arreglarlo daba 7: el enlace «YaQu ERP» a 40 px y el selector 1/2/3 a 29 px) · **peso** 0 · 0: **74,7-74,8 KB** viajan en total (gzip), sin escena 3D aparte (techos 400/250 KB) · **sin-movimiento** 0 · 0 · **texto** 70 hallazgos = los textos nuevos SIN FIRMAR (incluido el `aria-label` «Cifras medidas sobre nuestro propio código»), lo esperado hasta la firma.
- Parte del trabajo de medir lo hizo un subagente (sonnet), por orden del fundador transmitida por el orquestador (19:40Z): el banco a 390 y en reducido, la revisión de sus fotos y los cuatro guards de S3.
- **No corrido**: la tanda dirigida (`tests-que-cubren`). Va antes del push, por tramos.

### Antes del push (pendiente, no de esta fase)
- La barra «Vista previa · SIN FIRMAR» y el selector de logo son de la vista previa: salen cuando el fundador firme los textos y elija logo.
- SCRUM-2003 ya está en `main` (#3619): el formulario se puede cablear con sus textos firmados en una pieza aparte.

### Fase C, 2.ª vuelta · los «cambios» del fundador sobre la tarjeta `consultoria-v3-fasec` (10-dic)

**Encargo:** respuesta «cambios» del fundador en su panel, con 4 fotos (`D:/MILLONARIO/cobroFlash/panel-yaqu/fotos/foto-mxhz*.png`), transcrita por el orquestador. Los puntos se leyeron EN LAS FOTOS: el 1 es el Enfoque (no el héroe) y el 5 es el recibo de puntos que caía sobre el botón (no la columna de texto).

- **Logo** — el fundador delega («dejemos el que creas mejor tú»): la **Q de puntos** (antigua variante 2), con «Ya» y «u» del mismo color (le parecía «muy IA» el bicolor). Fuera las otras dos y el selector. En el título grande, «Ya» liso y **«Qu» hecho de puntos**: el texto se dibuja de verdad, se muestrea en rejilla y cada muestra es un punto que vuela a su sitio; el ratón lo aparta y vuelve. El texto «Qu» sigue en el DOM (transparente) para lectores de pantalla y para medir dónde cae cada letra (con `Range`, que respeta el tracking).
- **① Enfoque como guía de lectura**: un raíl de puntos encima de los cuatro pilares; un punto lo recorre con el scroll y enciende cada pilar al llegar (los que faltan, atenuados). Sin JS o con movimiento reducido, todos encendidos.
- **② Oficina guiada por el scroll**: la pista fija pasa a 300vh y se divide en seis tramos; cada tramo enciende un departamento (su sala, su etiqueta, su pestaña y su lectura) y su nombre **se forma con puntos** encima de las pestañas. Pulsar una pestaña baja a su tramo. En móvil, sin fijar: se elige con las pestañas y el nombre se rehace igual.
- **③ YaQu ERP, tarjetas técnicas**: filete discontinuo, esquinas en escuadra que crecen al pasar el ratón, rejilla de puntos de fondo, número en mono (01-06) e icono en marco de puntos.
- **④ Con qué trabajamos**: los 8 iconos, difuminados; al pasar el ratón se **forman con puntos** y se encienden (en táctil, nítidos). Iconos: **Simple Icons 16.40.0**, licencia **CC0 1.0** (`https://cdn.jsdelivr.net/npm/simple-icons@16.40.0/icons/<slug>.svg`; slugs nodedotjs, typescript, postgresql, railway, cloudflare, github, whatsapp, resend). 🔴 **Aviso**: CC0 cubre el dibujo, NO la marca. Su DISCLAIMER: «We ask that our users seek the correct permissions to use the icons relevant to their project». Siete tienen guía de marca propia (Node.js, TypeScript, PostgreSQL, Cloudflare, GitHub, WhatsApp/Meta, Resend; Railway no tiene registrada) y varias prohíben ALTERAR el logo, que es lo que hace el dibujo en puntos. **Antes de publicar** hay que revisarlas o cambiar a pictogramas genéricos: decisión del fundador.
- **⑤ Diagnóstico**: el recibo de puntos sube y se coloca en el hueco entre el texto y la impresora (ya no tapa el botón).
- Medido por S2 a 1440 (banco `qa-v3c.mjs`, fotos `faseC/capturas/r5/`): 0 desbordes; consola, solo el 404 del favicon del banco; **84,3 KB** en total (gzip), +9,5 KB por los iconos. 390, reducido y los guards de S3, abajo.
- **Textos sin firmar**: todos (fases B y C) en un solo fichero numerado, `D:/MILLONARIO/cobroFlash/consultoria-v3-propuesta/faseC/TEXTOS-SIN-FIRMAR.md`, sacado de la página RENDERIZADA (incluye lo que pinta el JS), para una tarjeta de firma única.
- Medido por un subagente (sonnet) a 390 y en reducido (fotos `faseC/capturas/final2/`): **0 desbordes**, consola sin errores de la página (solo el favicon del banco), 84,3 KB. Guards de S3: **pantalla 0 · sin-movimiento 0 · peso 0**; **texto 75** = los textos sin firmar. Logo de la cabecera pintado y sin huecos (6,7 KB, no negro). **72** textos sin firmar en el fichero único. Defecto menor visto en móvil: en el tramo 4 de la oficina, las salas de puntos pasan por detrás del nombre de puntos (se lee).

### Fase C, 3.ª vuelta · «cambios» del fundador sobre `consultoria-v3-ronda2` (10-dic)

**Encargo:** seis puntos del fundador con 4 fotos (`D:/MILLONARIO/cobroFlash/panel-yaqu/fotos/foto-mxi0*.png`), transcritos por el orquestador, con dos decisiones suyas (registradas por él en SCRUM-1656): iconos = **pictogramas genéricos nuestros**, ningún logo de marca; carrusel solo con herramientas que usamos de verdad, en bucle, sin inventar ninguna.

- **① Enfoque** (foto 1: el punto llegaba al final con la sección ya saliéndose): el recorrido del punto termina cuando los pilares están a media pantalla, no al irse.
- **② Método**: escena fija (230vh de pista, escritorio con movimiento); la columna de las fases, compacta: **las cinco caben a la vez** y el avance se ve bajar. El ADN de puntos baja bajo el párrafo (ya no lo pisa). En móvil o con movimiento reducido, sin fijar, como antes.
- **③ Lo que se llena, en puntos**: el cable del método es una fila de puntos que se carga con una cabeza luminosa; la barra de la intro y las barras de la IA, igual.
- **④ Tu IA propia** (fuera los recuadros): escena fija (240vh). Tres pasos (01 Tus datos · 02 Tus reglas · 03 Su examen) que se cargan en puntos uno tras otro; mientras se carga cada uno, sus «datos» vuelan en puntos hacia la esfera, que **crece y se densifica** con el scroll (escala 0,6→1 y de pocos puntos a todos). Al completar el examen, el paso 03 se enciende. Texto nuevo bajo la esfera, SIN FIRMAR: «Cada caso que le das la hace más grande. Se enciende solo si aprueba su examen.» **Ninguna cifra** sobre nuestra IA.
- **⑤ Con qué trabajamos, en carrusel**: bucle continuo (36 s, se para al pasar el ratón) con las **8 herramientas reales**, repetidas para que no tenga costura (la copia, oculta a lectores de pantalla). **Pictogramas genéricos dibujados por nosotros** (servidor, código, base de datos, despliegue, red, versiones, mensajes, correo) con el nombre escrito; al pasar el ratón se forman con puntos. Se retiran los iconos de Simple Icons y su aviso de marcas deja de aplicar. Con movimiento reducido: rejilla quieta.
- **⑥ «El ticket ya no sale solo»** (foto 4: el recibo de puntos aparecía AL LADO del de papel, dos tickets): el recibo de puntos ahora **sigue a la impresora** y se coloca justo detrás del papel; la impresora lo tapa al sacarlo, así que queda uno solo. Además se imprime **cada vez que llegas** (con el 60 % a la vista) y se recoge al irte.
- Medido por S2 a 1440 (fotos `faseC/capturas/r7/`): 0 desbordes; consola, solo el favicon del banco; **80,9 KB** gzip (baja 3,4 KB al quitar los iconos de marca).
- Medido por un subagente (sonnet) a 390 y en reducido (fotos `faseC/capturas/r7/`): **0 desbordes**, consola sin errores de la página, 80,9 KB. Guards de S3: **pantalla 0 · sin-movimiento 0 · peso 0**; **texto 76** = los textos sin firmar. Diagnóstico: un solo recibo (390 y reducido). `TEXTOS-SIN-FIRMAR.md` regenerado: **73** textos. Menores vistos: en reducido, el aro de la esfera cruza la frase bajo ella (se lee); «WhatsApp Business API» parte en 3 líneas en la rejilla quieta.

### El formulario conectado a `POST /public/consultoria` (SCRUM-2003, #3619) · 10-dic

**Encargo:** orquestador (10-dic, tras la ronda 3): conectar el formulario de la v3 a la ruta de SCRUM-2003 con los 4 textos YA firmados, sin inventar ninguno; probar solo en banco local o staging, NUNCA un envío real a producción.

- **Rama al día:** `origin/main` fusionado en `scrum-2002-consultoria-v2` (merge, sin conflictos); `prisma generate` en el `node_modules` PROPIO del árbol (no es enlace) y `_prisma-client-guard` ✔.
- **Los 4 textos, literales**, firmados por el fundador: panel local, item `textos-formulario-consultoria`, respuesta «firmo-las-4», **2026-12-10T17:56:25Z** (transcrita en 2003 c.23348). El 1 (dato que falta o no vale) y el 2 (no se pudo guardar; también si la red cae) los manda además la ruta en `message`, y si llega, manda el suyo. El 3 («Recibido…») sale al entregarse; el 4 va bajo el botón y enlaza a `/privacidad`, cuyo párrafo de consultoría (c.23360) llegó con la fusión. **Ninguno lleva `sf`: están firmados.** Fuera el aviso de la v1 («Formulario en marcha…»).
- **Qué hace:** `novalidate` + las MISMAS reglas que la ruta en el navegador (marca el campo con `aria-invalid` y lo enfoca); `fetch` JSON sin credenciales; botón bloqueado mientras envía (sin doble envío); campo trampa `web` fuera de pantalla y oculto a lectores; estado en `role="status"`. Si la ruta devuelve `campo`, marca ese.
- **Declaración:** `ruta · POST /public/consultoria` pasa de `declaradas` a `retiradas` en `scripts/_sin-consumir-declarados.json`, como pedía su declaración.
- **Banco** (`faseC/banco/form-banco.mjs`, fotos `faseC/capturas/formulario/`): **la ruta REAL** (`dist/app.js` en un puerto efímero, SIN base) para lo que no escribe —vacío → texto 1 y foco; contacto malo → 400 `campo=contacto` con el texto 1; campo trampa → 200 y «Recibido» sin entregar nada; el tope de la casa → 429 con su mensaje— y un **doble del contrato** para 200 «Recibido» (el formulario se vacía), 503 y red caída (texto 2). Ningún envío válido llegó a la app. **27 ✔ · 0 ✘**, 0 desbordes a 1440 y 390, consola sin errores (los 4xx/5xx que provoca el banco se miran por URL).
- **Tests:** `scrum2003-formulario-consultoria` (19), `scrum2003b-borrado-consultoria` y `scrum1185-trinquete-sin-consumir`: verdes.
- **Guards de S3:** pantalla **0 · 0** (el enlace a la privacidad cortaba a 40 px en 390: ahora 44); sin-movimiento 0; peso 0; **texto 78**: los 76 sin firmar de siempre + los textos 1 y 4 del formulario, que el guard no sabe firmados porque su hoja de firmas no los recoge (no se toca el guard, regla 41: la firma está arriba con su localizador).
- **El e2e de producción** (un envío real que deja fila) es de QA después del GO.

### Ronda 4 visual (S7, que la hereda de S2) · 11-dic

**Encargo:** orquestador a sesion-7 (11-dic), heredado de S2. **Firma:** fundador, `eventos.log` del panel, tarjeta `consultoria-v3-firma`, **2026-12-11T07:16:08.536Z** («firmo los textos y todo esta super bien…» + 6 mejoras y la de la explosión). Los 73 textos de `TEXTOS-SIN-FIRMAR` quedan firmados por esa cita; **la clase `sf` NO se quita en este commit** (va en uno aparte, como pide el encargo).
**Skill UI:** cargada (yaqu-premium-ui; DESIGN.md manda: ningún color nuevo — las monedas son el Verde Vivo #22c55e, «momentos de celebración»).
**Criba entera, con lo que NO entra y por qué:** `D:/MILLONARIO/cobroFlash/consultoria-v3-propuesta/ronda4/CRIBA.md`.

- **① Diagnóstico (medido antes de tocar):** el recibo de puntos estaba ENTERO detrás del papel (diseño de la ronda 3): en la sección no se veía ni un punto holográfico. Lo que asomaba arriba a la izquierda en la foto del fundador era la **estela del cursor**, no la figura (reproducido). Ahora el holograma sale de detrás: en escritorio asoma por la izquierda del papel, girado; en móvil, más grande, lo enmarca.
- **② Cifras:** cuentan de 0 a su valor como un holograma que se enfoca (verde, desdoble de color, líneas de barrido) y se asientan en blanco. Solo animación: el valor final es el de `data-fin`. Las tres salen de datos reales (re-medidas el 10-dic, más arriba); hoy `origin/main` tiene 1945 `.test.mjs` y 46 `guard-*`, pero la página dice «medidas el 10 de diciembre», así que no se cambian.
- **③ Cerebro:** base de anillos, cerebelo con láminas en abanico, tronco hasta la base, cisura lateral, borde que brilla (normal girada en el sombreador) y cara de atrás apagada. **Defecto de la ronda 3 corregido de paso:** el pliegue se medía ANTES de llevar el punto a su hemisferio, y cada lado mezclaba dos laberintos (ruido en vez de surcos); además, 40 intentos de muestreo dejaban sueltos ~1 de cada 4 puntos de surco y la deriva (6 px) emborronaba surcos de 2 px.
- **④ Oficina (F4, en parte):** cerebro sobre su base de anillos en el centro, salas como cajas de cristal (aristas y techo), algo más de luz (1 → 1,18) y, junto al cuadrado del departamento, su **pictograma holográfico** de puntos (sin texto). No entran el mobiliario fotorrealista ni rótulos nuevos.
- **⑤ Carrusel:** tantas copias como cubran el ancho y se desplaza exactamente una tanda (~40 px/s). **Antes:** hueco en 5/201 instantes a 1280 (30 px) y 79/201 a 1920 (538 px). **Ahora: 0/201 a 1280, 1920 y 390; costura 0,02 px.** Herramientas añadidas, con su fuente en la criba: Visual Studio Code, Prisma, Express, Playwright, Jira. Fuera Stripe (sugiere cobro: regla 24) y toda IA ajena.
- **⑥ Tu IA propia — decisión de S7: cerebro, por capas.** Se construye al ritmo de las tres tarjetas: base y tronco + pictograma de datos (01), corteza de abajo arriba + reguladores (02), cierre + visto bueno, y al aprobar se encienden anillos y borde (03). Pictogramas SIN texto; la esfera desaparece.
- **⑦ Explosión:** clic sobre la figura (fuera de textos y mandos) → sale disparada desde el clic, una de cada cinco partículas como moneda que gira, cae y se rehace en ~2,8 s. Puntero de mano sobre la figura. Con movimiento reducido no hay explosión (comprobado).

**Textos nuevos (para la firma por delegación del orquestador):** 1 «Visual Studio Code» · 2 «Prisma» · 3 «Express» · 4 «Playwright» · 5 «Jira». Ninguno más: el guard de texto de S3 da 83 = los 78 de la ronda anterior + estos 5.

**Fuera la marca `sf` (commit aparte, 11-dic; encargo del orquestador).** Las dos firmas, con su localizador:
- **Los 73 textos de `faseC/TEXTOS-SIN-FIRMAR.md`** — el fundador: panel local, `eventos.log`, tarjeta `consultoria-v3-firma`, **2026-12-11T07:16:08.536Z**, literal: «firmo los textos y todo esta super bien». Transcrita en SCRUM-2002 c.23381.
- **Los 5 nombres nuevos del carrusel** — el orquestador por delegación del fundador: SCRUM-1656 c.23399.

**Qué conserva la marca, y por qué.** La firma cubre TEXTOS. Siete de los 73 no son texto sino huecos o andamio de la vista previa: si se les quitara la marca, el hueco pasaría por copia firmada. Seis siguen con `sf`: n.º 11 «—» y n.º 12 «…CIFRA PENDIENTE DE FIRMA» (la cuarta cifra), n.º 50 «PENDIENTE DEL FUNDADOR · quiénes somos…», n.º 52 «PENDIENTE DEL FUNDADOR» (4 veces, en Nosotros), n.º 61 «ubicación · PENDIENTE DEL FUNDADOR» y n.º 62, el aviso de vista previa. El n.º 47, «lista propuesta · pendiente de firma», **se retira**: la lista ya está firmada y el rótulo mentía. Los 66 restantes y los 5 nombres, sin `sf` (HTML y las cuatro que ponía el JS en los departamentos y la etiqueta «YaQu IA»).
**⚠️ Antes de publicar:** esos huecos se VEN en la página sin `?limpio`. Hasta que el fundador escriba Nosotros, la ubicación y la cuarta cifra (o se decida ocultarlos), la página no está para el GO.

**Los tres huecos, fuera de la página real (11-dic; decisión del orquestador por delegación, SCRUM-1656 c.23400).** Ocultar, no borrar: el marcado de cada hueco vive dentro de un `<template data-hueco="…">` en su mismo sitio (cuarta cifra · sección Nosotros y su enlace del menú · ubicación del pie). Se eligió `<template>` y no `hidden`: el guard de texto lee también lo oculto (a propósito: un aviso que sale después ya está en el DOM), y un `<template>` el navegador ni lo pinta ni lo recorre. Cómo vuelven, en el comentario de cabecera de `index.html`. El aviso de vista previa sale ahora solo si queda algún `sf` a la vista (`consultoria.js`). **Costura arreglada:** con tres cifras, a ≤ 560 px iban 2 + 1 y la tercera quedaba sola; ahora van en una fila (medido a 390 y 360: 3 × 109 px y 3 × 99 px, sin desbordes). El menú pierde «Nosotros» y no queda ningún enlace `#…` sin destino (medido). Fotos antes/después de las tres zonas a 1280 y 390: `consultoria-v3-propuesta/ronda4/capturas/huecos/`.
- Guards de S3: **peso 0 · 0 (89,2 KB)** · **sin-movimiento 0 · 0** · **pantalla 0 hallazgos**, con un **ciego intermitente** a 1440: el control de «toque» no se denunció en 2 de las 10 pasadas con este árbol (las dos primeras; las 7 siguientes, bien) y en 0 de 6 con el commit anterior. Causa NO establecida; MI LECTURA, sin probar: carga de la máquina (las dos fallidas siguieron a cerrar mi navegador). Si vuelve, es de S3 mirarlo con el árbol delante.

**Las fichas de `docs/microcopy/` (11-dic; encargo del orquestador, SCRUM-1656 c.23400).** Tres, con ranura `consultoria…`:
- `2026-12-11-SCRUM-2002-consultoria-v3-textos.md` — **Aprobado por el fundador**, SCRUM-2002 c.23381 (tarjeta `consultoria-v3-firma`, 07:16:08.536Z).
- `2026-12-11-SCRUM-2002-consultoria-v3-carrusel.md` — **Aprobado por el orquestador por delegación del fundador**, SCRUM-1656 c.23399 (los 5 nombres).
- `2026-12-10-SCRUM-2003-consultoria-formulario.md` — **Aprobado por el fundador**, SCRUM-2003 c.23348 (los 4 textos del formulario, firmados el 10-dic y aplicados sin ficha). **No la pedía el encargo**: sin ella el guard no llega a verde, y registra una aprobación que ya existía con su localizador.
- Las citas van como están en el CÓDIGO y partidas como las parte la página (un enlace o un `<span>` es su propio trozo): `scrum514` exige que cada cita se encuentre literal en el código. Para que lo pintado coincida con lo escrito, **dos cambios que no alteran lo que se ve**: «COSTE» se escribe «Coste» con `text-transform` (como el resto de rótulos), y el rótulo de puntos de la oficina guarda el nombre tal cual («Compras») con las mayúsculas en CSS; `geometria()` dibuja en el lienzo lo que se ve (comprobado: «COMPRAS» en puntos, igual que antes).
- **Guard de texto (desde este árbol, que es donde están las fichas): 1 hallazgo · 0 ciegos — «Node.js».** Está firmado, pero una cita que acaba en `.js` la toma por nombre de fichero el control negativo de `scrum514` (`/\.(js|ts|md)$/`), que es de la tanda obligatoria: citarla pondría el CI en rojo. Lo resuelve el dueño de ese test (que distinga un nombre de producto), no esta ficha. `scrum514` y `scrum709`: 45/45.
- **De paso, medido y NO mío:** con este árbol fallan `scrum985` (declara el fragmento `<li>Migración desde tus Excel<span>` de la v1; la v3 de S2 ya no lo tenía en `c4217534f`, y fallará al fusionarse si nadie lo re-declara), `scrum1215i` y `scrum1956c` (no tocan la consultoría; 1956c pasa por `dist/`, que en este árbol es del 10-dic, anterior a la fusión de `main` — MI LECTURA, sin probar). Los tres fallan igual sin mis fichas.
- Pantalla 0 · 0 · sin-movimiento 0 · 0 tras estos cambios.

**Tres arreglos más, cada uno en su commit (11-dic; decisiones del orquestador):**
- **«Node.js» → «Node»** (firma delegada, SCRUM-1656 c.23404, en la ficha del carrusel). Citar «Node.js» chocaba con el control negativo de `scrum514`, que no se toca. Con esto, **guard de texto de la consultoría: 0 hallazgos**.
- **`scrum1215i`**: el censo daba como «nuevas» las tres líneas de `FIRMADOS`, porque S2 las metió sin marca en `c4217534f`. Ahora cada una cita «APROBADO por el fundador el 10-dic-2026 (SCRUM-2003 comentario 23348)».
- **`scrum985`, DECLARADO aquí con el OK del orquestador (11-dic):** su lista fijaba el fragmento `<li>Migración desde tus Excel<span>` de la v1 (5c3acbfd6, SCRUM-1959). En la v3 la frase es idéntica, pero va dentro de un `<div>` tras un icono, así que el fragmento pasa a `<div>Migración desde tus Excel<span>`, conservando el comentario de SCRUM-1959. **Por qué no es bajar un guard (regla 41):** el test sigue exigiendo la misma frase literal en el mismo fichero y no admite más casos que antes; solo sigue a la etiqueta que la envuelve. Si alguien cambia la frase o la quita, sigue en rojo.
- `dist/` recompilado en este árbol: `scrum1956c` pasa. Era el `dist/` del 10-dic, como se leyó.

**Guard de texto de S3 tras quitar la marca: 82** (los 83 menos «lista propuesta»). No baja más porque el guard no lee la clase: solo da por firmado lo que esté en una ficha de `docs/microcopy/` con ranura `consultoria…` (`tests/_microcopy-aprobada.mjs`). Falta esa ficha: una con «Aprobado por el fundador» para los 66 y otra con la firma delegada en la misma línea que «SCRUM-1656 comentario 23399» para los 5. No la escribo sin encargo: es un registro de aprobación a nombre de otro. Pantalla: 0 · 0.

**Medido (11-dic, un solo navegador):**
- Guards de S3 (`C:/yaqu-wt/s3-10dic-2004`, con `CONSULTORIA_PUBLIC` = este árbol): **peso 0 · 0 — 88,6 KB viajan** (ronda 3: 80,9); **pantalla 0 · 0** (sin desbordes, toques ≥ 44 px a 390, 174/178 textos AA); **sin-movimiento 0 · 0**; **texto 83** (arriba).
- Mi banco (Playwright, fotos en `consultoria-v3-propuesta/ronda4/capturas/{antes,despues}/`): 0 desbordes y 0 errores de consola a 1280, 390 y 390 reducido (la sonda caza su control positivo); contraste calculado: cifra contando 15,18:1, asentada 18,59:1.
- Rendimiento, ronda 3 contra ronda 4 en el MISMO banco (390×844, DPR 2,5, CPU ×4; la ronda 3 servida interceptando sus ficheros de `c4217534f`): 60 fps en héroe, oficina, IA y carrusel en las dos — **ojo: la GPU es la del escritorio, así que es una cota optimista**. Coste de calcular las formas al cargar (CPU ×4): ronda 3 75-141 ms, ronda 4 108-143 ms (en móvil se queda en 7.000 puntos; 16.000 en escritorio).
## Ronda 5 — el cerebro, rehecho desde una malla anatómica (S7, 11-dic-2026)

**Encargo:** brief del fundador del 11-dic (tarjeta `mira-consultoria-r4`: «el cerebro sigue siendo un desastre… cuando clicas y explota creo que explota demasiado»; texto en `consultoria-v3-propuesta/ronda5/BRIEF-del-fundador-11dic.txt`), con los límites del orquestador (licencia verificada, sin dependencias, peso declarado, explosión contenida, rendimiento, textos).

**La malla — procedencia y licencia (verificadas en su página de origen):**
- **«Brain, Male», v1.3**, Human Reference Atlas (HRA), publicada en NIH 3D como **3DPX-020960** (https://3d.nih.gov/entries/3DPX-020960). Su página dice: «In version v1.3, an update in licensing occurred; this brain model is now licensed under Creative Commons Attribution 4.0 International (CC BY 4.0).», y el distintivo enlaza a https://creativecommons.org/licenses/by/4.0/. Creada a partir del **Allen Human Reference Atlas – 3D, 2020** (Ding et al. 2016), cuyo README declara CC BY 4.0 desde el 1-sep-2022 (https://download.alleninstitute.org/informatics-archive/allen_human_reference_atlas_3d_2020/version_1/README.pdf).
- Fichero: `3d-vh-m-allen-brain.glb`, de la CDN del propio HRA: https://cdn.humanatlas.io/digital-objects/ref-organ/brain-male/v1.3/assets/3d-vh-m-allen-brain.glb — 11.977.312 B, SHA-256 `2B9AD5B53E40E9F0936DA74F7BE38D2EED15604E26358C3870A0EA13499B9A35`. 283 mallas (141 estructuras × 2 hemisferios), 656.268 triángulos, sin Draco ni extensiones.
- **No encontrado:** la página del objeto digital del HRA (`lod.humanatlas.io` y `purl.humanatlas.io` dan 404) ni un texto de cita propio del HRA. La licencia está verificada en NIH 3D y en el README de Allen, no en humanatlas.io.
- **CC BY obliga a una atribución VISIBLE.** Propuesta de texto (va al orquestador con `sf`; **NO está en la página**): «Modelo del cerebro: "Brain, Male" v1.3, Human Reference Atlas (NIH 3D 3DPX-020960), a partir del Allen Human Reference Atlas – 3D, 2020 · CC BY 4.0 · modificado». **Sin esa línea firmada y puesta, esta ronda NO se puede publicar.**
- **Cambios sobre el original** (CC BY pide indicarlos): se quitan las estructuras interiores (núcleos, ventrículos, tálamo, sustancia blanca, cuerpo calloso…), se muestrea la superficie **por área de triángulo**, se descartan las caras que no se ven desde fuera, se cuantiza y se le añade una médula y una base de anillos dibujadas por el motor.
- **Validada en sólido antes de poner puntos** (perfil y tres cuartos, sin efectos): se reconoce, con circunvoluciones, cerebelo y tronco diferenciados. Fotos en `consultoria-v3-propuesta/ronda5/validacion-solida/` (banco `herramientas/valida.html`, fuera del repo).

**Cómo se generan los binarios (fuera de la página y del repo):** `consultoria-v3-propuesta/ronda5/herramientas/genera-cerebro.mjs` (Node, sin dependencias, lee el GLB como datos). **Hallazgo medido:** cada estructura del atlas es un sólido CERRADO, así que el 46 % del área muestreada caía en caras interiores (la base de cada circunvolución, el contacto entre vecinas), y eso era el ruido de la primera prueba. Ahora se toman candidatos por área y solo quedan los visibles desde fuera: z-buffer por software desde 80 direcciones, y vale el punto que esté en la capa más cercana en al menos 2. Son visibles el 27,4 % de los candidatos, y el coseno medio de la normal con la del vecino más cercano sube de 0,45 a 0,82. Luego se mide la curvatura de cada punto (cresta o surco) y se eligen 48.000 de 96.000 visibles, con el triple de peso en el fondo de los surcos, que es la línea que dibuja cada circunvolución.
- Formato `YQC1` (gzip): códigos Morton de 10 bits por eje en diferencias varint, normal octaédrica 6+6 bits, región (corteza, cerebelo o tronco) y curvatura de 6 bits. El navegador lo descomprime con `DecompressionStream`; si no puede, se usa el respaldo.
- `public/consultoria/cerebro-a.bin`: 24.000 puntos, 104.330 B. `cerebro-b.bin`: 24.000 puntos, 104.224 B. El móvil carga solo `a`; el escritorio, `a` + `b`.

**Motor (`particulas.js`, sin librerías: sigue siendo el WebGL 1 propio):**
- La normal real viaja en el mismo atributo `aG`, que pasa a `vec4`, para no pasar de 8 atributos. La curvatura va en el largo de esa normal.
- Primero se pinta una superficie oscura (discos color sombra `#10392F` apagado) que escribe profundidad, y después los puntos, con prueba de profundidad y sin escribirla. Así lo de detrás ya no se suma a lo de delante.
- Fresnel en las paredes de los surcos y fondo de surco encendido. De frente la corteza queda tenue y de canto, encendida.
- Pulsos selectivos: dos frentes finos que recorren la corteza y encienden uno de cada dos puntos.
- Mezcla «encima» en el cerebro y aditiva en las demás formas.
- Puntos de 0,8 a 1,8 px CSS, con realces de hasta unos 3 px y un halo tenue que hace de resplandor.
- Colores del brief: `#47E6AA`, `#82FFD1` y `#10392F`. Las monedas siguen en el Verde Vivo de DESIGN.md.
- Tres anillos finos y un foco donde la médula toca la base.
- Con menos puntos (móvil), cada uno brilla un poco más (`uDen`).

**Página (`consultoria.js`):**
- **Postura:** de perfil, con el frente a la izquierda como ref-obj4. Ya no gira de forma continua: oscila ±8° en 13 s (pasa por el perfil puro hacia los 3 s) y flota un 1,5 %. La cámara va apenas por encima.
- **Tamaño:** el cerebro no pasa de unos 860 px CSS de alto; más grande, con 48.000 puntos, se ve ralo (medido a 1920×1080).
- **Hero e intro:** en el hero el cerebro va detrás del título con brillo 0,62 (antes 1), porque compitió con el texto. En la intro va con brillo entero. Al cerrarse la intro, la superficie oscura se desvanece mientras el lienzo sigue encima de la página, para no tapar el título.
- **Explosión contenida:** se abre a un tercio de lo que se abría antes, la caída es menor, salen menos monedas y dura 1,7 s en vez de 2,8. Con movimiento reducido sigue sin haberla.
- **Carga:** la malla se pide después del primer pintado (medido: primer pintado a 40 ms y la petición a 140 ms). El motor nace sin puntos y calcula las formas cuando llega la malla. Si a los 1,6 s no ha llegado, o el navegador no sabe descomprimir, arranca con el cerebro calculado de la ronda 4 y su densidad (7.000 / 16.000). Probado cortando los `.bin`: arranca sin errores propios.
- **DPR:** como máximo 2 en escritorio y 1,5 en móvil.
- **Pausa:** el lienzo es fijo, así que nunca sale de pantalla. Con la pestaña oculta no se pinta (`document.hidden` y rAF).
- **Movimiento reducido:** el cerebro queda quieto, sin oscilar, flotar, pulsar ni explotar.
- **Sin WebGL:** no hay respaldo estático (no lo había antes); queda pendiente.

**Medido (11-dic, un solo navegador, Playwright sobre la GPU de esta máquina, así que es una cota optimista):**
- 60 fps a 1920×1080, en la intro y en el hero. 60 fps a 390×844, también con la CPU ×4.
- Decodificar: 17 ms los 48k y 21 ms los 24k con CPU ×4.
- Calcular las seis formas: 95 ms con 48k y 149 ms con 24k a CPU ×4 (ronda 4: 108-143 ms con 7k).
- **Guards de S3** (con `CONSULTORIA_PUBLIC` apuntando a este árbol):
  - **peso 0 · 0**: viajan 196,7 KB a 390 px (escena 3D 101,9 KB) y 298,4 KB a 1440 px (escena 3D 203,7 KB). Techos: 400 KB en total y 250 KB de escena.
  - **pantalla 0 · 0**.
  - **sin-movimiento 0 · 0**.
  - **texto 0 · 0** («ni una palabra fuera de la copia firmada»: esta ronda no añade texto visible).
- **Tests:** los 10 ficheros que tocan la consultoría o los ficheros públicos dan 99/101, con 2 saltados que son de Postgres con turno. Además, `scrum514`, `scrum709`, `scrum1215i` y `scrum1956c` dan 57/57.
- **Consola:** limpia a los cinco tamaños. Los únicos errores salen de la prueba de respaldo, que corta los `.bin` a propósito.

**Capturas** (mismas condiciones antes y después: Playwright, DPR 1, intro a los 3 s, hero a los 5,6 s, IA centrada a los +3,5 s):
- Carpetas: `consultoria-v3-propuesta/ronda5/capturas/{antes,despues}/{intro,hero,ia}-{1440x900,1920x1080,768x1024,390x844,320x568}.png`.
- Además: `despues/explosion-{pico,vuelta}-1440x900.png`, `despues/respaldo-sin-malla-intro-1440x900.png`, `despues/reducido-hero-1440x900.png` y `ronda5/capturas/lado-a-lado-ref-obj4.png`.

**Lo que falta para llegar a ref-obj4 (MI LECTURA del lado a lado):**
- La anatomía se reconoce: perfil, surcos, cerebelo, tronco y anillos.
- Falta el resplandor: la referencia tiene un bloom fuerte. Hacerlo de verdad pide una pasada a textura y un desenfoque; se puede hacer en WebGL 1, sin librerías, en una ronda aparte.
- Falta densidad en pantallas grandes: más puntos es más peso, y caben unos 55-60k bajo el techo de 250 KB de escena.
- **`.gitattributes`** (no es mi carril): no declara `*.bin` como binario. Git lo detecta solo (el gzip lleva bytes nulos), pero conviene declararlo; lo apunto para quien lo lleve.

## Ronda 6 — el cerebro es la imagen del fundador (S7, 11-dic-2026)

**Cambio de rumbo:** decisión del fundador a las 09:56Z en la tarjeta `mira-cerebro-r5` («no me acaba de gustar… las fotos las he generado yo con ChatGPT, son mías… que quede más real, eso queda cutre»), que el orquestador transmite. **Queda anulado** lo de la ronda 5 en adelante: la malla NIH/HRA y la ronda de bloom que se encargó después.
- `cerebro-a.bin` y `cerebro-b.bin` salen del repo. El trabajo de bloom no llegó a commit: está guardado en `git stash` («S7 ronda 6 bloom ANULADA») y como parche en `consultoria-v3-propuesta/ronda5/anulado-ronda6-bloom/`.
- **Atribución CC BY:** ya no hace falta. Nunca llegó a la página (en la ronda 5 quedó como propuesta), así que no hay que quitar nada. El registro de la ronda 5, arriba, sigue siendo historia.
- Los binarios de la malla siguen en el historial de esta rama (el commit 959f84017, sin empujar), unos 208 KB. Si se quiere que no viajen, hay que aplastar ese commit antes de empujar; no lo he hecho por mi cuenta.

**La imagen.** Base: `ref-obj4.png` del fundador (1672×941). Es suya, así que no lleva licencia de terceros.
- Recorte al cerebro de 1120×860 px (desde x 340, y 40).
- El negro de la imagen, que es (0,1,2), se lleva a 0.
- Una superelipse de exponente 4 funde a negro solo el borde del recorte (entera hasta 0,9). La primera prueba, con una elipse, oscurecía el lóbulo frontal.
- Se codifica como WebP en el propio navegador (`canvas.toBlob`), sin dependencias nuevas:
  - `public/consultoria/cerebro-1120.webp`: 157.544 B, para escritorio.
  - `public/consultoria/cerebro-640.webp`: 50.360 B, para móvil y tableta vertical.

**Cómo se ve.**
- **Reposo:** la imagen tal cual, en una pasada de WebGL. Se compone como luz (alfa = su canal más brillante), así que no se ve el recorte. Encima lleva tres cosas:
  - respiración del brillo, ±8 % en 5 s;
  - chispas: dos frentes finos que encienden los puntos de los surcos más brillantes, cada uno sobre su píxel;
  - deriva lateral de unos 20 px en 13 s y parallax con el ratón.
  
  De frente, sin giro que deforme la foto.
- **Partículas:** salen de los píxeles de la imagen, más donde hay más luz. Son 45.000 en escritorio y 20.000 en móvil, y cada una lleva la luz y la blancura de su píxel. Su profundidad combina una cúpula sobre la silueta del cerebro con el relieve que da la luz. Cada punto se corrige para que, sin giro, caiga exactamente sobre su píxel.
- **Intro:** los puntos se juntan y la imagen aparece cuando ya están en su sitio. Al cerrarse la intro, la imagen cede a sus puntos durante 0,9 s, para no tapar el título mientras el lienzo sigue encima.
- **Clic:** la imagen se funde hacia sus puntos en 0,1 s. Los puntos estallan con la fuerza de la ronda 5 (un tercio, 1,7 s) y la nube gira hasta 0,45 rad: es 3D de verdad. La imagen vuelve en los últimos 0,37 s. La zona de clic es ahora una elipse del tamaño de la imagen; el círculo anterior no alcanzaba sus lados.
- **Encuadre:** la imagen mide 2,2 unidades de alto. En la intro a 1920×1080 el cerebro ocupa ~70 % del alto. En vertical (móvil, 768) manda el ancho: la imagen cabe entera.
- **Movimiento reducido:** imagen quieta (dos fotos con 1,5 s de diferencia salen idénticas), sin intro ni explosión.
- **Sin WebGL:** la propia imagen, fija y decorativa (`alt=""`, `aria-hidden`), detrás del título. Se compone con `mix-blend-mode: screen`, y el hero lleva el fondo de la página para que no se vea el recorte.
- **Respaldo:** si la imagen no ha llegado a los 1,6 s, arranca el cerebro calculado de la ronda 4, y cambia a la imagen cuando llega.
- **Otras secciones:** el núcleo de la oficina y la IA propia vuelven al cerebro calculado (en la ronda 5 usaban la malla). Siguen girando en 3D, que es lo suyo.

**Medido (11-dic, un solo navegador, Playwright con DPR 1 y la GPU de esta máquina, así que es una cota optimista):**
- 61 fps en el hero a 1920, 1440, 768, 390 y 320. 61 fps también a 390 con la CPU ×4. 62 fps durante la explosión.
- La imagen se pide después del primer pintado: entre 99 y 235 ms desde el inicio de la carga, según el tamaño.
- **Guards de S3** (con `CONSULTORIA_PUBLIC` apuntando a este árbol):
  - **peso 0 · 0**: viajan 144,9 KB a 390 px (imagen 49,2) y 249,6 KB a 1440 px (imagen 153,9). Los `.webp` cuentan como «imágenes», no como escena 3D.
  - **pantalla 0 · 0**.
  - **sin-movimiento 0 · 0**.
  - **texto 0 · 0**.
- **Tests:** 15 ficheros (los de consultoría y ficheros públicos, más `scrum514`, `scrum709`, `scrum1215i`, `scrum1956c`, `scrum480` y `scrum1866`) dan 156/158. Los 2 saltados son de Postgres con turno.
- **Consola:** limpia en los 5 tamaños, con movimiento reducido y sin WebGL.

**Capturas** en `consultoria-v3-propuesta/ronda6-imagen/capturas/`:
- `intro-*` y `hero-*` a 1920×1080, 1440×900, 768×1024, 390×844 y 320×568.
- `lado-a-lado-ref-obj4-*` en los mismos 5 tamaños.
- `reducido-hero-1440x900.png` y `sin-webgl-hero-1440x900.png`.
- **MI LECTURA del lado a lado:** en reposo es la misma imagen. La diferencia es el encuadre: le faltan las estelas de la esquina de la referencia, que quedan fuera del recorte.

## Ronda 7 — el cerebro vuelve a ser de puntos, con la forma de ref-obj4 (S7, 11-dic-2026)

**Encargo:** orquestador, sesion-7, ronda 7, con la cita del fundador (`eventos.log`, tarjeta `mira-cerebro-r6`, 2026-12-11T10:15:35Z): «me gusta pero no, quiero la forma pero hecha como estaba antes sabes en verde con puntitos que se deshaga al pasar el ratón […] no esto que se nota una imagen plana no un modelo 3d como antes».

**Qué cambia** (`particulas.js` y `consultoria.js`; ningún texto, ninguna dependencia, ningún `.bin`):
- **Reposo = solo puntos.** La imagen ya no se pinta con movimiento. Sigue siendo la fuente de los puntos y el respaldo sin WebGL y con movimiento reducido (en los dos casos se ve como en la ronda 6).
- **Volumen.** Cada parte de ref-obj4 es un sólido sencillo medido sobre el recorte de 1120×860:
  - corteza y cerebelo: cúpulas sobre su silueta;
  - tronco: un cilindro inclinado;
  - base: un disco horizontal (lo de abajo en la imagen va delante).
  
  Encima, un relieve por la luz, y uno de cada tres puntos de corteza y cerebelo tiene su reflejo en la cara de atrás, al 34 % de brillo. Sin giro, cada punto sigue cayendo sobre su píxel.
- **Densidad y color.** La densidad va con luz^1,5 y los anillos pesan ×2,5. El tono sale de la luz del píxel: #10392F en sombra, #47E6AA en cuerpo, #82FFD1 en crestas. Los puntos del cuerpo son más gordos (2,3 px) y tenues; los de las crestas, finos (1,2 px) y vivos.
- **Cantidad:** 75.000 puntos en escritorio y 28.000 en móvil.
- **Giro:** ±12° en 12 s, con un cabeceo de ±2,5° en 16 s; el ratón añade hasta ±4°. Con movimiento reducido, quieto y de frente.
- **Bloom:** recuperado del stash anulado de la ronda 6 (sin la malla y sin la profundidad), a 0,35 en reposo y 0,65 en la intro. Sin bloom con movimiento reducido.
- **Ratón:** el cursor es una quinta entrada de la estela. Mientras está encima, el cerebro se abre a su alrededor; al irse, los puntos vuelven en unos 0,25 s. La estela de siempre sigue igual. Clic y toque en táctil: la explosión de la ronda 5 (un tercio, 1,7 s).
- **Defecto de paso, corregido en el momento:** el núcleo de los puntos de la imagen medía 0,2 de radio. En un punto de 1-2 px apenas pintaba, y no se notaba porque la imagen iba debajo. Ahora mide 0,36.

**Medido** (11-dic, un navegador, Playwright, DPR 1 y la GPU de esta máquina: cota optimista):
- **fps:** 60 en el hero a 1920×1080 y 62 durante la explosión. A 390×844, 61, y 60 con la CPU ×4.
- **Guards de S3** (`C:/yaqu-wt/s3-10dic-2004`, con `CONSULTORIA_PUBLIC` = este árbol):
  - **peso 0 · 0:** a 1440 viajan 253,3 KB (imagen 153,9 · js 36,5 · fuente 47,1 · css 10,5 · html 5,3), +3,7 KB sobre la ronda 6.
  - **pantalla 0 · 0** y **sin-movimiento 0 · 0**.
  - **texto 67**, IGUAL que la punta 9597bf946 medida con el mismo guard. La salida es idéntica salvo la ruta medida, así que esta ronda no añade ningún texto. El 0 de la ronda 6 no se reproduce hoy: el guard lee las fichas de firma del árbol de S3, no de esta rama. Es de S3 mirarlo; el guard no se toca (regla 41).
- **Tests:** 24 ficheros (consultoría, ficheros públicos, microcopy, `scrum480`, `scrum1866`, `scrum1956c` y `scrum985`) dan 166/168 y 0 fallos. Los 2 saltados son de Postgres con turno.
- **Consola:** sin errores con movimiento reducido ni sin WebGL. Con movimiento, solo el 404 del favicon del banco.
- **Movimiento reducido:** dos fotos tomadas con 1,5 s de diferencia salen idénticas. **Sin WebGL:** la imagen fija (`.cerebro-fijo`).

**Capturas** en `consultoria-v3-propuesta/ronda7-puntos/capturas/`:
- `lado-a-lado-ref-obj4-1920x1080.png` y `-390x844.png`;
- `volumen-giro-1920x1080.png` (−12° · 0° · +12°);
- `raton-fuera-vs-encima.png` y `clic-1920x1080.png`;
- `intro-*`, `hero-*` y `giro-*` a los dos tamaños;
- `reducido-hero-1440x900.png` y `sin-webgl-hero-1440x900.png`.

**MI LECTURA del lado a lado:**
- La forma es la de ref-obj4: lóbulos, cisura, cerebelo, tronco y base de anillos.
- Al girar se lee un sólido.
- Queda por debajo de la referencia en brillo y en nitidez: las crestas se ven como franjas de puntos, no como líneas finas encendidas.
- Las láminas en abanico del cerebelo apenas se leen.
- El destello del frente de chispas a veces se ve como una mancha blanca.

## Ronda 8 — cerebro ligero, con red de seguridad (S7, 11-dic-2026)

**Encargo:** orquestador, sesion-7, ronda 8. El fundador, 2026-12-11T11:40:10Z: «¿le va a pasar a la gente? ¿no habría que hacerlo menos pesado?»; botón «hazlo» en la tarjeta `cerebro-ligero` a las 11:42:02Z.

**Lo que pasaba** (medido por el orquestador): en el Chrome del fundador (Chrome 158, Windows 10, RTX 2060) no se pintaba ningún holograma de la página, solo los anillos muy tenues. En headless, con el mismo `chrome.exe`, sí pintaba. MI LECTURA, sin verificar: la carga de la ronda 7 (75.000 puntos con bloom desde el primer fotograma) tumbaba el contexto o el proceso de GPU, y la página se quedaba en negro porque nada vigilaba esa caída.

**Qué cambia** (`particulas.js` y `consultoria.js`; ningún texto visible, ninguna dependencia):
- **Calidad adaptativa.**
  - Arranca en 25.000 puntos y sin bloom.
  - Cada 2 s mide los fps. Sube un escalón (40.000 → 60.000 → bloom) solo si va sobrado: ≥ 57 fps y como mucho 2 fotogramas de más de 25 ms. Baja uno si cae de 50, y desde ahí ya no vuelve a subir. El suelo es 15.000.
  - Móvil (< 900 px al cargar): 20.000 como tope, 12.000 de suelo y nunca bloom.
  - Las formas se calculan una vez para el tope y se pinta un prefijo. Los puntos de la imagen van repartidos (paso 7919), así que subir de escalón solo AÑADE puntos, en una rampa de ~0,5 s; el bloom entra y sale igual.
  - El bloom se prepara la primera vez que se pide, y sus texturas se sueltan al apagarlo.
  - Un solo contexto WebGL en toda la página, el de `#fondo`; tras restaurarse, sigue siendo el mismo.
- **Red de seguridad.** El cerebro pasa a su imagen fija (`cerebro-1120.webp` / `cerebro-640.webp`) y los demás hologramas a su estado estático (el mismo de sin WebGL: sin lienzo y sin etiquetas de la oficina). Si la intro estaba en marcha, se cierra. Pasa en estos casos:
  - `getContext` devuelve null;
  - un sombreador no compila o un programa no enlaza;
  - `webglcontextlost`: se intenta restaurar en `webglcontextrestored`, como mucho 2 veces, un escalón por debajo del que se perdió;
  - en 3 s de pestaña visible desde que hay puntos no llega un fotograma que deje luz (se lee el lienzo, como mucho cada 250 ms y solo hasta el primer sí);
  - una excepción en el bucle.
- **Diagnóstico con `?diag`:** una caja abajo a la izquierda con el contexto (ok, perdido, restaurado, sin WebGL), el renderer (`WEBGL_debug_renderer_info` si existe), los puntos pintados y calculados con su nivel y su techo, el bloom, los fps, el primer fotograma, el tamaño del lienzo y el motivo del respaldo. Sin `?diag` no existe, así que no añade texto a la página.
- **Defecto de paso, corregido en el momento:** el commit de la ronda 7 dejó un CRLF al final de este registro; lo cazó `scrum480`. Ahora va en LF.

**Medido** (11-dic, un navegador, Playwright en esta máquina: ANGLE D3D11 con la RTX 2060, DPR 1):
- **fps:** 60 a 1920×1080 (sube hasta 58.498 puntos con bloom) y 60 con la CPU ×4. A 390×844, 60 con 19.583 puntos y sin bloom, y 60 con la CPU ×4.
- **Bajada forzada** (cada pintado de puntos frenado 22 ms desde los 4 s): 40.000 → 25.000 → 15.000 y se queda ahí (techo 1). Ni sube ni cae a la imagen.
- **Cada fallo, forzado** (fotos con `?diag`):
  - `getContext` null;
  - `COMPILE_STATUS` falso;
  - `LINK_STATUS` falso;
  - `drawArrays` vacío (primer fotograma, a 1920 y a 390);
  - `WEBGL_lose_context` en reposo y en la intro;
  - `uniform1fv` que lanza.
  
  En todos aparece la imagen, sin intro encima y con 0 errores de página. Tras `restoreContext()` vuelven los puntos: 40.000 si se perdió en el nivel 4 y 15.000 si se perdió en la intro. Contextos WebGL contados: 1 en todos los casos.
- **Guards de S3** (`C:/yaqu-wt/s3-10dic-2004`, con `CONSULTORIA_PUBLIC` = este árbol):
  - **peso 0 · 0:** a 1440 viajan 258,2 KB y a 390, 153,5 KB. El js pesa 41,4 KB, +4,9 KB sobre la ronda 7.
  - **pantalla 0 · 0** y **sin-movimiento 0 · 0**.
  - **texto 67**, la misma cifra que la ronda 7.
- **Tests:** 33 ficheros (consultoría, ficheros públicos, microcopy, `scrum480`, `scrum514`, `scrum709`, `scrum1215i`, `scrum1866`, `scrum1956c`, `scrum985`, `scrum337`, `scrum2019`): 241 pruebas, 239 en verde y 0 fallos. Los 2 saltados son de Postgres con turno. Antes de corregir el CRLF: 1 fallo, el de `scrum480`.

**Capturas** en `consultoria-v3-propuesta/ronda8-ligero/capturas/`:
- `respaldo-*`: un fallo por foto;
- `restaurado-tras-*`;
- `normal-*` a 1920 y a 390, con y sin CPU ×4.

**Para el fundador:** `http://127.0.0.1:4778/consultoria/?diag`. Si sigue en negro con la caja diciendo «contexto: ok» y fps, el fallo no está en la carga; MI LECTURA, sin verificar: estaría en cómo compone su Chrome un lienzo que suma luz con alfa 0. Eso es otra ronda.

## Ronda 9 — el cerebro no se veía en el Chrome real del fundador (S7, 11-dic-2026)

**Encargo:** orquestador, sesion-7, ronda 9. Foto del fundador (`consultoria-v3-propuesta/ronda8-ligero/capturas/FUNDADOR-chrome-real-negro.png`): su caja `?diag` dice contexto ok · RTX 2060 · 58.498 de 58.498 · nivel 5/5 · bloom sí · 60 fps · primer fotograma con luz · respaldo no. Pero en pantalla no hay cerebro, solo una estela de puntos en diagonal desde la esquina superior izquierda.

**Qué era (medido, no deducido):**
- **La estela de la foto no es el cerebro.** Es el lienzo del cursor (`#cursor`, sección ⑦ de `consultoria.js`): puntitos unidos por líneas de puntos, que dejó el ratón al entrar por arriba a la izquierda. El lienzo WebGL no enseñaba NADA.
- **La causa:** el sombreador de los puntos escribía `vec4(c * a, 0.0)`, es decir, luz con alfa 0. En un lienzo con alfa premultiplicado eso es un píxel inválido (rgb > alfa).
  - Puppeteer y Playwright lanzan Chrome con `--force-color-profile=srgb`. Con esa bandera el compositor suma esa luz y se ve, que es lo que veían todos los bancos hasta hoy.
  - El Chrome normal del fundador usa el perfil de color de su monitor. Al convertir el lienzo, el compositor TIRA la luz con alfa 0.
  - El vigía de la ronda 8 miraba solo el rgb con `readPixels`, así que decía «con luz».
- **Reproducido** en esta máquina (la misma del fundador) con Chrome CON VENTANA, GPU real (ANGLE D3D11, RTX 2060), quitando solo esa bandera (`ignoreDefaultArgs: ['--force-color-profile=srgb']`). Con el código de c5b8fbb33 no hay cerebro, ni a nivel 2 ni a nivel 3, y la caja dice contexto ok, 60 fps, con luz y respaldo no. Es el cuadro de su foto.
- Con la bandera puesta, el mismo código se ve bien hasta el nivel 5 con bloom. Probado también: 60 s en ventana real y subida natural de nivel. Las sospechas (a)-(e) del encargo no hacen falta: no cambian nada con la bandera y no arreglan nada sin ella.

**Qué cambia** (`particulas.js` y `consultoria.js`; ningún texto visible, ninguna dependencia):
- **El arreglo:**
  - Los puntos escriben alfa = su canal más brillante (`max(c.r, c.g, c.b) * a`), que es premultiplicado válido.
  - Su mezcla de color pasa a ser aditiva explícita, `blendFuncSeparate(ONE, ONE, ONE, ONE)`. Antes ya era aditiva, pero solo porque el alfa era 0. El color que queda en el lienzo es el mismo de antes.
  - La imagen (solo con movimiento reducido) cambia a su mezcla «encima» y vuelve.
  - La composición del bloom deja alfa ≥ cada canal.
- **El vigía del primer fotograma** solo cuenta la luz CON alfa. Si alguien vuelve a escribir alfa 0, la página cae a la imagen a los 3 s.
- **La sonda de forma** (`fondo.forma(caja)` y `pruebaForma` en la página):
  - Cuándo mide: con el cerebro solo en pantalla (hero, sin intro, sin explosión), una vez por nivel de calidad ya asentado, como mucho 8 veces.
  - Qué mide en la CPU: ~2.000 puntos del cerebro proyectados con los últimos uniformes. Cuenta los NaN y cuántos caen en la caja esperada, que es la figura proyectada con un 12 % de margen.
  - Qué mide en la GPU: el fotograma leído en rejilla de 2 px. Cuenta los píxeles con luz, cuántos tienen alfa válido y cuántos de esos caen en la caja.
  - Cae a la imagen si hay algún NaN, si quedan menos del 50 % de los puntos en la caja, si hay menos de 50 px de luz, si menos del 50 % de la luz tiene alfa o si menos del 50 % de la luz cae en la caja.
  - En `?diag` sale como una línea nueva, `forma:`.
  - Límite: la página no puede leer lo que enseña el compositor. La sonda vigila lo que la página escribe (alfa, sitio y NaN), que es lo que causó este fallo.

**Medido** (11-dic, Chrome 1920×905 con ventana, GPU real, DPR 1; capturas en `consultoria-v3-propuesta/ronda9-alfa/capturas/`; banco en `ronda9-alfa/repro-ronda9.mjs`):
- **ANTES**, con perfil real y c5b8fbb33: `ANTES-perfil-real-c5b8fbb33-nivel2.png` y `…-nivel3.png`. Sin cerebro; la caja, todo en verde.
- **DESPUÉS**, con perfil real: `DESPUES-perfil-real-nivel3.png` y `DESPUES-perfil-real-nivel5-bloom.png`. Cerebro visible. Forma: 100 % de 2.018 puntos en la caja · NaN 0 · 49.761 px de luz, con alfa el 100 %, en la caja el 100 % (nivel 5).
- **Sin cambio de aspecto con sRGB forzado:** `antes-srgb-forzado-c5b8fbb33-nivel5.png` frente a `despues-srgb-forzado-nivel5.png`.
- **La red, con cada fallo inyectado** (interceptando el js servido; sin tocar ficheros): cae a la imagen en los tres casos, con 0 errores de página. Capturas `respaldo-inyectado-*`.
  - alfa 0 de nuevo → «el primer fotograma no llegó en 3 s»;
  - luz desplazada a la esquina superior izquierda en el sombreador → «la forma salió mal: la luz cae fuera de la caja del cerebro (… en la caja 0 %)»;
  - 1 de cada 50 posiciones en NaN → «la forma salió mal: posiciones con NaN (NaN 40)».
- **Guards de S3** (`C:/yaqu-wt/s3-10dic-2004`, con `CONSULTORIA_PUBLIC` = este árbol): peso 0 · 0 (el js viaja con 43,5 KB, +2,1 KB) · pantalla 0 · 0 · sin-movimiento 0 · 0 · **texto 67**, la misma cifra que la ronda 8.
- **Tests:** los mismos 33 ficheros de la ronda 8: 241 pruebas, 239 en verde y 0 fallos. Los 2 saltados son los de Postgres con turno (`# SKIP` leído en el TAP). No se corrió el `npm test` entero.

**Para el fundador:** recargar `http://127.0.0.1:4778/consultoria/?diag` (Ctrl+F5). Debe verse el cerebro y la caja debe traer la línea `forma:`.

## Ronda 10 — las ocho mejoras del fundador (S7, 11-dic-2026)

**Encargo:** orquestador, sesion-7, ronda 10, sobre 9715a03f4. Lista literal del fundador y sus 5 fotos en `panel-yaqu/fotos/` (foto-mxizui19 … foto-mxizx5ts). Todo se mide con el banco de perfil REAL: Chrome con ventana, GPU real y SIN `--force-color-profile=srgb`, a nivel 5/5 con bloom (58.498 puntos), que es lo que tiene él. Banco: `consultoria-v3-propuesta/ronda10/banco.mjs`. Capturas: `ronda10/capturas/antes/` y `ronda10/capturas/despues/`, con el mismo encuadre.

**Por qué salían quemadas las secciones (medido):** no fue el arreglo de alfa de la ronda 9. Las formas de método, oficina, IA y recibo se pensaron para unos 16.000 puntos, y a nivel 5 se pintan 58.498 con bloom. En luz aditiva eso es 3,6 veces más luz en el mismo sitio. En el recibo, además, las 8 filas medían una celda de trama de alto y apilaban unos 175 puntos por celda.

**Qué cambia** (solo `public/consultoria/`: `particulas.js`, `consultoria.js` y `consultoria.css`; ningún texto visible, ninguna dependencia, ningún binario):
1. **La intro crece poco a poco.** Dura 5,2 s en vez de unos 3,5. El umbral de aparición va de abajo arriba (tronco → lóbulos), con una curva más lenta, y cada punto destella al llegar (`uLlega`, solo durante la intro). ANTES estaba casi entero a 1–1,5 s. DESPUÉS a 2,5 s hay un tercio, a 3,5 s la silueta y a 4,5 s el cerebro entero.
2. **Las cifras suben despacio y en puntos.** Tardan 4,2 s, con curva `1-(1-p)^3` y 0,28 s de retraso. ANTES llegaban a su valor en ~1,5 s. DESPUÉS: t=1 s 1245·22·40 · t=2 s 1734·35·78 · t=3 s 1911·41·95 · t=4 s 1937·42·100. Mientras cuentan se dibujan como matriz de puntos en un lienzo `.cifra-cv` (el mismo lenguaje que los puntos del cerebro): filas que laten y un temblor que se asienta. Al llegar vuelve el número de texto y los puntos se apagan en 0,7 s. El valor final es `data-fin`, sin cambio.
3. **El cerebro principal estalla con un clic, también encima del nombre.** El clic pasa por el hueco del título y por la «Qu». **MI LECTURA de «solo la QU»:** de las letras, solo estalla la «Qu» de puntos, junto con el cerebro; «Ya», el subtítulo, las cifras y los botones no. **«Si el modelo es muy grande»:** si la figura ocupa más de media pantalla de alto, solo estalla la zona del clic (peso `exp(-d²/R²)`, R = 0,4). Si no, estalla el modelo entero, como antes.
4. **El riel del enfoque.** Era un `--p` de CSS que iba de 0 a 1 en 420 px de scroll. Ahora es un lienzo `.riel-cv`:
   - el objetivo se reparte en el 62 % de la pantalla, y lo dibujado avanza como mucho un 28 % del riel por segundo;
   - los puntos sin encender respiran, la cabeza lleva halo y una estela, y cada nodo enciende un anillo al llegar;
   - los pilares entran escalonados (número → título → texto, con desenfoque que se aclara) y un conector de puntos baja del nodo;
   - con movimiento reducido se queda el camino CSS de antes.
5. **Menos saturación** en método, oficina, IA y recibo: lo no-imagen se multiplica por `otra = min(1, (16000/dibujados)^0,8)` (9.000 en móvil), y el bloom de las secciones baja a un 25 % del del hero.
6. **El centro de la oficina usa el cerebro NUEVO de puntos** (el de la imagen, escala 0,46, mirando siempre a cámara con su propio giro suave).
7. **La IA propia usa el cerebro NUEVO** para el 88 % de sus puntos (escala 0,82), con la misma orientación a cámara; el 12 % restante son los pictogramas.
8. **El recibo holográfico** deja de esconderse detrás del papel. A ≥ 900 px va a la derecha del papel, entero, si cabe; si no, se queda donde estaba. Va más tenue: filas de 2 celdas de alto con temblor dentro de la celda, y alfa 0,5 en vez de 0,85.

**Medido** (11-dic, 1920×905, DPR 1, RTX 2060 ANGLE D3D11, perfil de color real):
- Nivel 5/5 con bloom a 60 fps en el hero y en todas las secciones. **1 contexto WebGL** en escritorio y en móvil.
- Móvil a 390 (DPR 2): nivel 2/2, 60 fps, `scrollWidth` 390 (sin desborde).
- Movimiento reducido: dos fotos con 1,5 s de diferencia, idénticas. Las cifras, en su valor final (1937 · 42 · 100).
- Luz en la sección, % de píxeles por encima de 250 en el recorte central (es la métrica del banco; la de rondas anteriores medía siempre lo alto del documento y se corrigió): método 0,82 %, oficina 0,04 %, IA 0,12 %. En el diagnóstico la métrica incluye el papel blanco y no sirve; se juzga por la captura.
- **Guards de S3** (`C:/yaqu-wt/s3-10dic-2004`, con `CONSULTORIA_PUBLIC` = este árbol): peso 0 · 0 (el js viaja con 49,7 KB, +6,2 KB sobre la ronda 9; techo 400 KB) · pantalla 0 · 0 · sin-movimiento 0 · 0 · **texto 67**, la misma cifra que las rondas 8 y 9 (ningún texto visible cambia).
- **Tests:** 34 ficheros (consultoría, `public*`, microcopy, `scrum480`, `scrum514`, `scrum709`, `scrum1215i`, `scrum1866`, `scrum1956c`, `scrum985`, `scrum337`, `scrum2019`): 244 pruebas, 242 en verde y 0 fallos. Los 2 saltados son los de Postgres de SCRUM-2003 (`# SKIP` leído en el TAP). La lista de la ronda 9 era de 33 y no se pudo reconstruir exacta; esta la contiene con un fichero más o menos. No se corrió el `npm test` entero.
- Lo que no se ha medido: el Chrome del fundador en su monitor. Se mide en la misma máquina sin la bandera sRGB, que es lo más cercano.
- **Pendiente visto en el banco:** en móvil, el cerebro de la IA propia se ve pequeño en el encuadre medido. Puede ser que la foto pille la transición. No lo pidió el fundador, así que no se tocó.

## Apéndice · pre-publicación: los cuatro rojos que trae la web (S7, 11-dic-2026)

**Encargo:** orquestador, sesion-7, 11-dic, sobre el merge local de `origin/main` en esta rama (`433cd0a78`). El fundador dio el GO para publicar en la ventana del orquestador (literal «si publcia la web», hacia las 14:2xZ; dato del orquestador, no recontado). `npm test` sobre el merge daba 5 rojos. El de SCRUM-351 es del entorno, y los otros 4 eran de la web. Se arregla el código y ningún guard, tope ni lista de excepciones.

1. **SCRUM-378 (cubo ③, `addEventListener` sin dueño).** `consultoria.js` llamaba a `addEventListener(...)` a pelo 19 veces. Pasan a `window.addEventListener(...)`, que es el mismo objeto: el global de un script clásico es `window`.
2. **SCRUM-624 (dos formas de redondear en un fichero).** El texto del vigía (`forma.txt`, solo en `?diag`) hacía `Math.round(p * 100)` en tres porcentajes, y el resto del fichero pasa los números a texto con `toFixed`. Los tres pasan a `(p * 100).toFixed(0)`. Para p ≥ 0 da el mismo entero: en un empate, la especificación de `toFixed` elige el n mayor, igual que `Math.round`. En este fichero no hay dinero. El tope (13) no se toca.
3. **SCRUM-1511h (par no leído).** Leí en Jira SCRUM-2003 con todos sus comentarios (5 de 5). El comentario 23348 existe, es de SCRUM-2003 y transcribe la firma nominal del fundador de los textos 1-3 que cita `consultoria.js:1150-1152`. Añadí su fila en `tests/_pares-leidos-en-jira.mjs` con `leido: '2026-12-11'`. Control positivo: con la fila quitada, `scrum921c` vuelve a rojo con esas tres líneas; repuesta byte a byte, verde.
4. **SCRUM-547 (documento «para aprobar» sin enlazar).** La ficha `docs/microcopy/2026-12-11-SCRUM-2002-consultoria-v3-textos.md` ya decía «Aprobado». La señal del guard es la etiqueta citada «PENDIENTE DEL FUNDADOR» de los huecos en `<template>`. Esos huecos sí esperan al fundador: la cuarta cifra, el enlace y la sección «Nosotros», y la ubicación del pie (comentario de `index.html`). Por eso hice dos cosas: la ficha deja constancia del GO de publicación, y `docs/PENDIENTES_FUNDADOR.md` la enlaza con qué falta y cómo contestar.

**Medido** (11-dic, Playwright, una sola instancia, servidor estático de `public/`, es decir, sin la app):
- **Antes y después, con movimiento reducido.** A 390, el texto, la altura (9.947), los nodos (390) y las cajas de todos los elementos dan la misma huella. A 1280, la huella de cajas de la versión vieja servida aparte (HEAD, en otro puerto) es idéntica a la nueva, 1310705716, y la altura es 9.280 en las dos. La primera medida de «antes» salió de la primera carga de un navegador recién abierto y no sirve de comparación.
- **Sin movimiento reducido, con scroll a 1500, 3500 y 5500.** Los estilos que escriben los manejadores, normalizados, son iguales en las dos versiones. Hay 6 elementos `.on`/`.hecha` en cada una, 0 errores y los mismos 3 avisos de Canvas2D, que ya existían.
- **Capturas** (fuera del repositorio): `cobroflash-backend/.playwright-mcp/s7-2002-{antes,despues}-{390,1280}.png`.
- **Tests:** `scrum378`, `scrum624`, `scrum547`, `scrum921c`, `scrum1502h`, `scrum812` y `scrum710b`: 56 de 56 en verde.
