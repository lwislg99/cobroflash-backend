# SCRUM-2054 · Consultoría: «Lo que ya hemos automatizado» y la demo de QA autónomo

## SCRUM-2054 · sección de casos en /consultoria/ y demo navegable · rama `scrum-2054-escaparate-qa`

**Medido contra:** `origin/main` = `05fad6784761ed5e29a8225256f6e0723605ce77` · 2026-12-14T10:10:30Z

Versión: 5.0

A9: sin fallo que generalice — cambio de una página pública estática; lo que salió mal (lista de resultados demasiado larga, gráfica ilegible a 390 px) lo enseñaron las capturas y se arregló antes del commit.

**Skill UI:** cargada (`yaqu-premium-ui`). La página de consultoría tiene su propia hoja de tokens (base oscura, SCRUM-2002) y la demo usa esos mismos tokens. Añade tres colores solo para la demo (`--bad`, `--cian`, `--lila`, en `qa.css`): el rojo de «Falla» y dos líneas de la gráfica.

**Orden del fundador (texto público, sí escrito):** panel, tarjeta `escaparate-automatizaciones`, eventos.log
2026-12-14T09:52:22.841Z: «...miralo, montalo con la estetica nuestra y metelo en la pagina ya mismo».

### Qué cambia

| | Qué | Fichero |
|---|---|---|
| 1 | Sección nueva «Lo que ya hemos automatizado» (`#casos`), entre YaQu ERP y «Con qué trabajamos», con el caso «Calidad · QA autónomo» y el enlace «Abrir la demo». Enlace «Casos» en el menú | `public/consultoria/index.html`, `public/consultoria/consultoria.css` |
| 2 | Demo navegable en `/consultoria/qa-autonomo/`, seis pestañas: Inicio, Lanzar pruebas, Versiones, ¿Se puede subir?, Hallazgos y Probar tickets. Todo en el navegador, sin llamadas a ningún servidor, con datos INVENTADOS de una tienda de ejemplo («Tienda Demo») | `public/consultoria/qa-autonomo/index.html`, `qa.css`, `qa.js` |

- Aviso visible en la demo: «Demo con datos inventados. La herramienta real funciona sobre el entorno de cada cliente.», y una marca «datos inventados» en la barra de la ventana.
- La demo RECREA las funciones de una herramienta de QA: ni código, ni textos, ni capturas, ni datos copiados. Los servicios llevan nombres genéricos (catalogo, carrito, pagos, usuarios, buscador, envios, notificaciones).
- Sin estilos ni guiones en línea (CSP `style-src 'self'` / `script-src 'self'`); el texto se pinta con `textContent`.
- Nada de esquema, cobros, emisión, WhatsApp ni datos de clientes.

### Accesibilidad

Pestañas con `role="tablist"`, flechas, Inicio y Fin; foco visible en verde; objetivos de 44 px; estados con color Y palabra
(Pasa / Falla / Revisar, OK / Falla / No verificable); la gráfica lleva `<title>` y un pie con las cifras en texto; con
`prefers-reduced-motion` la consola se llena de golpe y no hay transiciones. Medido sin desborde horizontal a 390 y 1440 px
(Edge, `scrollWidth - innerWidth = 0` en las dos páginas).

Capturas (fuera del repo): `D:/MILLONARIO/cobroFlash/panel-yaqu/escaparate-2054-390.png`, `escaparate-2054-1440.png`,
`demo-2054-390.png`, `demo-2054-1440.png`.
