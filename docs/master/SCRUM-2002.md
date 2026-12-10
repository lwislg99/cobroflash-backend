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
