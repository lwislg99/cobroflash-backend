# SCRUM-2056 · Oficina automatizada: un caso por departamento, figura de fondo en los casos y en la demo, y el mismo cursor

## SCRUM-2056 · departamentos con su demo, holograma de fondo y cursor compartido · rama `scrum-2056-oficina-automatizada`

**Medido contra:** `origin/main` = `1756908a9cd5784bb58d11ff9d8e90d1acb275fc` · 2026-12-14T12:59:54Z

Versión: 5.0

Amplía SCRUM-2054 (PR #3675) y SCRUM-2055 (PR #3677).

A9: sin fallo que generalice — lo que salió mal lo cazaron las capturas y las medidas antes del commit, y se arregló en el código: los nueve paneles se veían a la vez (la regla `.caso { display: grid }` pisaba el `[hidden]` del navegador; ahora `.cs-panel[hidden] { display: none }`), la figura de fondo de los casos no se veía (la sección llevaba un velo propio al 82 % de SCRUM-2054, ya innecesario porque cada panel lleva su fondo) y a 360 px el nombre de una consulta se salía al lado de la etiqueta más larga (la etiqueta pasa debajo). El detector de desbordes por caja no cazaba un texto que se sale de su caja sin moverla; se le añadió `scrollWidth` y control positivo

**Skill UI:** cargada (`yaqu-premium-ui` e `impeccable`). Mismos tokens de /consultoria/ y de la demo; el único color nuevo es el rojo de «Falla» del mini QA (`--cs-mal`, el mismo tono que ya usa la demo de QA autónomo).

**Decisión del fundador sobre los departamentos:** panel, eventos.log 2026-12-14T11:12:36Z: «vale dale».

**Orden del fundador (texto público, sí escrito):** panel, tarjeta `subida-qa-2055`, eventos.log 2026-12-14T12:25:48Z:
«mola pero falta crear un holograma de fondo para esa seccion rollo la de todas las demas que ya tienen y añadir el resto de pestañas con lsod emas departamentos no? solo tenemos caldiad y tambien en la pagina de la demo añadir algo de fondo tambien rollo holograma o no se peinsalo y el cursor tiene que tener le mismo efecto»

### Qué cambia

| | Qué | Fichero |
|---|---|---|
| 1 | «Lo que ya hemos automatizado» lleva su figura de puntos de fondo, como las demás secciones: la forma de la oficina (pose `casos`), a la derecha del título, firme y sin las etiquetas de la sección de la oficina. Gira con el ratón y deja su estela, como en el resto de la página | `public/consultoria/consultoria.js`, `consultoria.css`, `index.html` |
| 2 | Nueve pestañas por departamento: Calidad, Ventas, Atención al cliente, Finanzas, Operaciones, Marketing, RRHH, IT y YaQu ERP. Cada una con su tarjeta, sus puntos y una mini demo que se toca (pruebas que se lanzan, consultas que se ordenan por prioridad, respuesta propuesta que se aprueba sin enviar nada, ticket que se lee, trabajos que se reparten, publicaciones de la semana, alta de una persona, informe nocturno filtrable y el ERP módulo a módulo). Teclado: flechas, Inicio y Fin; `?caso=<id>` abre una directamente | `public/consultoria/casos.js` (nuevo), `index.html`, `consultoria.css` |
| 3 | Sellos: «Te lo montamos a medida» en todas; «En uso» solo en QA autónomo, el revisor nocturno (IT) y YaQu ERP | `index.html` |
| 4 | El título de la pestaña activa, en puntos que el puntero empuja, y su icono en puntos (el mismo código que la sección de la oficina, expuesto como `window.ConsultoriaPuntos`) | `consultoria.js`, `casos.js` |
| 5 | La demo de QA autónomo lleva de fondo la figura de puntos del panel del ERP: empieza a la derecha de la cabecera y, al bajar, se va detrás de la ventana, más tenue | `public/consultoria/qa-autonomo/fondo.js` (nuevo), `index.html`, `qa.css` |
| 6 | El cursor de puntitos pasa a su propio fichero, sin cambios, y lo cargan las dos páginas | `public/consultoria/cursor.js` (nuevo), `consultoria.js`, `qa-autonomo/index.html` |

- Datos INVENTADOS en todas las mini demos (tienda, consultas, tickets, trabajos, personas). Ningún cliente real, ninguna cuenta de YaQu. Ni código, ni textos, ni datos de ninguna otra herramienta.
- Ningún texto fiscal ni de cobro: el ticket de gastos solo lee proveedor, fecha, importe, categoría y trabajo; la respuesta de atención al cliente dice que en la demo no se envía nada.
- Sin estilos ni guiones en línea (CSP `style-src 'self'` / `script-src 'self'`); las medidas se tomaron sirviendo las páginas con esa CSP. Las barras del ERP se dibujan con `el.style.width` (CSSOM, permitido).
- Nada de esquema, cobros, emisión, WhatsApp ni datos de clientes.

### Accesibilidad y movimiento

- Pestañas con `role="tablist"`/`tab`/`tabpanel`, `aria-selected`, `aria-controls` y foco itinerante; el estado de cada mini demo se anuncia en un `role="status"`. El título y el icono de puntos van `aria-hidden` (el texto está en la pestaña y en el `h3`).
- `prefers-reduced-motion`: la figura se pinta quieta (solo se repinta al hacer scroll), las mini demos saltan al resultado sin animación y no hay cursor de puntos. Táctil: sin cursor ni empuje del puntero; la figura solo responde al scroll.
- Sin WebGL, o si el contexto se pierde, el lienzo de fondo de la demo se quita y la página queda como antes.
- Contraste: la figura va a la derecha del texto en escritorio. En el peor caso (390 px, la figura detrás del título) el 99 % de los píxeles detrás del texto dan ≥ 5:1 con el título y ≥ 7,7:1 con el párrafo; solo puntos aislados (menos del 0,4 % del área) bajan de ahí, igual que en las demás secciones de la página.

### Medido (Edge sin interfaz, servidor estático con la CSP de arriba)

- Desbordes: 0 en los nueve paneles, después de pulsar sus botones, a 360, 390 y 1440 px (por caja y por `scrollWidth`); control positivo: un texto de 80 caracteres sin cortes plantado en cada panel se caza 9 de 9 veces a cada ancho. `scrollWidth - innerWidth = 0` en las dos páginas.
- Un solo panel visible por pestaña (9 de 9).
- CLS al cargar, igual que en `origin/main` (tres cargas cada una): /consultoria/ 0,0243 a 360 y 0,0115 a 1440; /consultoria/qa-autonomo/ 0,0034 a 360 y 0,0132 a 1440. Diferencia 0: viene de las fuentes del héroe y de la demo, no de este cambio.
- Cursor: dibuja con ratón en las dos páginas; con movimiento reducido y en táctil el lienzo se quita.
- Ningún error de página (el único 404 es `/favicon.ico` del servidor estático de prueba).

Capturas (fuera del repo): `D:/MILLONARIO/cobroFlash/panel-yaqu/archivos/oficina2056-casos-390.png`, `oficina2056-casos-1440.png`, `oficina2056-yaqu-1440.png`, `oficina2056-demo-fondo-1440.png`.

## SCRUM-2056b · cada departamento, como una aplicación de verdad · rama `scrum-2056b-casos-como-app`

**Medido contra:** `origin/main` = `5d87759a128ac32edc02c0df61638e3f56ce0dbe` · 2026-12-14T15:25:11Z

A9: sin fallo que generalice — lo que salió mal lo cazaron las capturas y el recorrido de las 31 vistas antes del commit, y se arregló en el código: el menú de cada aplicación heredaba la regla global `nav { align-items: center }` de la cabecera de /consultoria/ y salía centrado (ahora `.cs-a-nav` fija su alineación), la tabla de Ventas se salía 13 px a 360 (la columna de prioridad pasa a ser opcional en móvil y la puntuación va bajo el nombre), las etiquetas se partían por la mitad de la palabra en móvil (`overflow-wrap: normal` en la etiqueta) y tres tablas repetían en el subtítulo lo que ya decía otra columna (el subtítulo solo se ve en móvil, donde esa columna se oculta)

**Skill UI:** cargada (`yaqu-premium-ui`, checklist AB6). Mismos tokens de /consultoria/ (fondos, líneas, verde, ámbar y el rojo de «Falla» de la primera vuelta); los fondos de la ventana son grises de esa misma escala. Movimiento ≤ 200 ms y nada con `prefers-reduced-motion`; todos los controles de las aplicaciones, ≥ 44 px.

**Orden del fundador (texto público, sí escrito):** panel, tarjeta `subida-oficina-2056`, eventos.log 2026-12-14T14:52:02Z:
«me gsuta pero molaria que la pantalla se vea asi o mejro que se entienda que es una app real sabes?mproque ahroa parece muy algo dentor de la pagina e igual que te dije con lo de la erp nos eentiende que eso prodrai ser una miniaplciacion apra la empresa o algo asi o dentro de la empres??»

### Qué cambia

| | Qué | Fichero |
|---|---|---|
| 1 | Cada departamento es ahora la ventana de una aplicación: barra con el nombre de la aplicación y «Tu empresa», campana con dos avisos que se abre, menú lateral con dos o tres vistas (siete en YaQu ERP) y su contador, barra de herramientas con buscador que filtra de verdad y la acción principal, tablas con estados, notificación al terminar cada acción y pie con «Sincronizado» y «Datos inventados» | `public/consultoria/casos.js`, `consultoria.css` |
| 2 | Las vistas, por aplicación: QA autónomo (Ejecuciones, Fallos, Versiones), Consultas (Bandeja, Seguimientos, Resumen), Atención al cliente (Entrada, Respondidas, Respuestas guardadas), Gastos (Nuevo gasto, Gastos del mes, Por trabajo), Planificador (Mañana, Equipo, Zonas), Publicaciones (Semana, Ideas, Resultados), Personas (Altas, Equipo, Vacaciones), Revisor nocturno (Informe de hoy, Historial, Ajustes) y YaQu ERP (Inicio, Trabajos, Presupuestos, Clientes, Gastos, Equipo, Informes). Lo que se hace en una vista se ve en las otras: el gasto guardado aparece en el mes y en «Por trabajo», la respuesta aprobada pasa a «Respondidas», el alta terminada cambia el estado en «Equipo» | `casos.js` |
| 3 | La tarjeta del caso: título, texto y puntos arriba, en dos columnas; la aplicación debajo, a todo el ancho. En móvil el menú de la aplicación pasa arriba, en fila, y las columnas secundarias de las tablas se ocultan | `consultoria.css` |
| 4 | Hallazgo de una revisión externa, pasado por el orquestador: en «Lo que te ponemos desde el primer día: YaQu ERP», la ficha «Gastos con foto del ticket» se leía como algo que ya funciona, y la portada lo marca «Próximamente». Ahora lleva también la etiqueta «Próximamente», con el mismo texto de siempre. Nada nuevo prometido | `public/consultoria/index.html`, `consultoria.css` |

- «Te lo montamos a medida» y «En uso» no cambian. Del HTML solo cambia la etiqueta del punto 4.
- Datos INVENTADOS, con «Datos inventados» en el pie de cada aplicación. Ningún cliente real ni dato de ninguna cuenta. Nada copiado de ninguna otra herramienta.
- Ningún texto fiscal ni de cobro: en Gastos, solo proveedor, fecha, importe, categoría y trabajo; en Atención al cliente y en Publicaciones, la notificación dice que en la demo no se envía ni se publica nada.
- CSP `'self'` intacta: sin estilos ni guiones en línea; las barras de progreso se dibujan con `el.style.width` (CSSOM). Solo se anima `transform` (la notificación y los interruptores, ≤ 200 ms); con movimiento reducido, nada.
- Accesibilidad: el menú es un `nav` con `aria-current="page"` en la vista abierta; la campana lleva `aria-expanded` y cierra con Escape; la notificación es un `role="status"`; los interruptores son `role="switch"` con `aria-checked`; las tablas, `th scope="col"`. Contraste medido de los colores nuevos sobre sus fondos: el gris tenue (#7E8086) da entre 4,70:1 y 4,92:1 sobre los cuatro fondos de la aplicación; el resto, por encima de 7:1.

### Medido (Edge sin interfaz, servidor estático con la CSP, `prefers-reduced-motion: reduce`)

- Las 9 aplicaciones, sus 31 vistas, pulsando las acciones de cada una y abriendo la campana, a 360, 390 y 1440 px: 0 desbordes (por caja y por `scrollWidth`), `scrollWidth - innerWidth = 0`, 0 errores de página. Control positivo: un texto de 200 caracteres sin cortes plantado en cada vista se caza 31 de 31 veces a cada ancho.
- Tamaño de los controles: los 190 botones y campos visibles de las 31 vistas miden ≥ 44 × 44 px a 390 y a 1440 (el interruptor, con su zona de toque ampliada).
- CLS al cargar en /consultoria/#casos, cinco cargas por ancho: 0,024 a 360 y 0,004 a 390, igual que en `origin/main` y que antes de SCRUM-2056 (viene de las fuentes del héroe).
- Sin movimiento reducido y en táctil, la página carga sin errores (el único 404 es `/favicon.ico` del servidor de prueba).

Capturas (fuera del repo): `D:/MILLONARIO/cobroFlash/panel-yaqu/archivos/oficina2056b-1440.png`, `oficina2056b-390.png` y `oficina2056b-otra-vista-1440.png` (YaQu ERP en Presupuestos, con los avisos abiertos).
