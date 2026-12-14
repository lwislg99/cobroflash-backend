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
