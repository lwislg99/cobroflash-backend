# SCRUM-2055 · Demo de QA autónomo: logs, escáneres y subidas, y brillo holográfico ligado al scroll

## SCRUM-2055 · tres pestañas nuevas y el irisado de /consultoria/ · rama `scrum-2055-qa-demo-mas`

**Medido contra:** `origin/main` = `d0344fce6e81a50897e4b34e6852d0d8068de440` · 2026-12-14T11:23:29Z

Versión: 5.0

Amplía SCRUM-2054 (PR #3675).

A9: sin fallo que generalice — todo lo que salió mal lo cazaron las capturas y las medidas antes del commit, y se arregló: tabla de logs que desbordaba a 390 px, tarjetas de escáneres que se salían de la ventana (rejilla sin `minmax(0, 1fr)`), franjas de luz con arista (degradado en ángulo cortado por su caja) y un choque de nombres: la hoja nueva usaba la clase `.holo` y la animación `holo-barre`, que ya eran de las cifras holográficas de /consultoria/ y quedaban pisadas sin ningún error (se renombró todo lo nuevo a `iris-*`). Lección propuesta al orquestador para A10, no escrita aquí: antes de estrenar una clase o un `@keyframes` en una hoja compartida, se busca el nombre en todas las hojas que carga la página

**Skill UI:** cargada (`yaqu-premium-ui` e `impeccable`). Mismos tokens de la página de consultoría y de la demo de SCRUM-2054; no se añaden colores nuevos al sistema (los de la maqueta de captura son el gris claro de una página de tienda dibujada).

**Orden del fundador (texto público, sí escrito):** panel, tarjeta `subida-escaparate-qa`, eventos.log
2026-12-14T11:07:06Z: «me gusta falta algo holográfico en esa parte y también cuando vas a verla … añade análisis de logs en el QA autónomo en la muestra esta. Escáneres automáticos quizás?? Subidas de versiones?»

Y su aclaración sobre el holográfico, eventos.log 2026-12-14T11:10:41Z: «tiene que ser rollo como en toda la página que vas bajando y va como avanzando y cambiando lo holográfico según bajas».

### Qué cambia

| | Qué | Fichero |
|---|---|---|
| 1 | Pestaña 07 «Logs»: errores por servicio en la hora de antes y la de después de una subida, agrupados en Nuevos, Picos, Siguen y Desaparecen; veredicto Bien, Vigilar o Peor con una frase; tabla por servicio (antes → después, ×cambio). Tres subidas para elegir | `public/consultoria/qa-autonomo/index.html`, `qa.css`, `qa.js` |
| 2 | Pestaña 08 «Escáneres»: variables sin rellenar, «undefined» y «NaN» a la vista, imagen rota, texto de relleno, scroll horizontal, texto cortado y botón de menos de 24 px; cada uno con página, dispositivo, la prueba en la que salió y «Ver captura», que abre una maqueta dibujada con CSS (no hay capturas de ninguna web). Filtros Todos, Textos, Imágenes, Móvil | ídem |
| 3 | Pestaña 09 «Subidas»: historial de subidas al entorno de pruebas, qué pruebas se lanzaron solas al detectarla y su resultado; selector «Al detectar una subida: Avisar / Lanzar pruebas / Nada» y botón «Simular una subida» que respeta lo elegido | ídem |
| 4 | Brillo holográfico ligado al scroll en las dos páginas: una franja de luz irisada que cruza la pantalla y un tono que cambia según bajas (`.iris-velo`), y un borde irisado con reflejo en la tarjeta del caso y en la ventana de la demo (`.iris-caja`) | `public/consultoria/holo.css`, `public/consultoria/holo.js`, `public/consultoria/index.html`, `consultoria.css` |
| 5 | Tarjeta del caso en /consultoria/#casos: dos puntos nuevos (logs antes y después de cada subida; escáneres de lo que ve el usuario) y el primero dice que las pruebas también se lanzan solas al detectar una subida | `public/consultoria/index.html` |

- Todo en el navegador, con datos INVENTADOS de «Tienda Demo» y servicios con nombres genéricos. Ni código, ni textos, ni capturas, ni datos de ninguna otra herramienta.
- Sin estilos ni guiones en línea (CSP `style-src 'self'` / `script-src 'self'`): las capturas se midieron sirviendo las páginas con esa CSP.
- Nada de esquema, cobros, emisión, WhatsApp ni datos de clientes. Ningún texto fiscal.

### El holográfico, cómo está hecho

- CSS con animaciones ligadas al scroll: `animation-timeline: scroll(root block)` para la capa de toda la página y una `view-timeline` (`--iris`) por caja. El scroll solo mueve `transform` y `filter: hue-rotate()` de capas pintadas una vez: sin layout por fotograma, sin lienzo.
- Respaldo para navegadores sin esas animaciones: `holo.js` escribe `--sc`, `--fase` y `--vc` en esos pocos elementos con un rAF por scroll, y las reglas de `@supports not (animation-timeline: scroll())` las leen.
- `prefers-reduced-motion`: sin franja ni reflejo, sin animación; el borde irisado se queda fijo. `holo.js` no hace nada.
- Contraste: la luz va en `screen` con alfa ≤ 0,05, calculada para que el gris más tenue (#7E8086) siga por encima de 4,5:1 debajo de la franja. En la ventana de la demo el reflejo pasa solo por la barra de título, no por los datos; la capa de la página va detrás del contenido.

### Medido (Edge sin interfaz, servidor estático con la CSP de arriba)

- Sin desborde horizontal (`scrollWidth - innerWidth = 0`) a 390 y 1440 px en /consultoria/ y en las pestañas 07, 08 y 09; y ningún elemento de los nueve paneles se sale de su panel a 390 px (con control positivo: un texto de 80 caracteres sin cortes plantado en cada panel salía como desborde).
- El scroll mueve el irisado: el tono de la capa de página pasa de 249° a 260° y el del borde del caso de 92° a 179° entre dos posiciones a 400 px; con movimiento reducido, `filter: none` y la franja sin pintar; con el respaldo JS forzado, `--sc`, `--fase` y `--vc` se escriben.
- Ningún error de página (el único 404 es `/favicon.ico` del servidor estático de prueba).

Capturas (fuera del repo): `D:/MILLONARIO/cobroFlash/panel-yaqu/archivos/qa2055-caso-390.png`, `qa2055-caso-1440.png`, `qa2055-logs-390.png`, `qa2055-logs-1440.png`, `qa2055-escaneres-390.png`, `qa2055-escaneres-1440.png`, `qa2055-subidas-390.png`, `qa2055-subidas-1440.png`.
