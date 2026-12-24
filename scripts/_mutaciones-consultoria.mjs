// scripts/_mutaciones-consultoria.mjs — SCRUM-2004 · las mutaciones de los cuatro guards de /consultoria
//
// EXCEPCIÓN a SCRUM-1387, decidida por el orquestador el 24-dic-2026: no van en el catálogo del meta-guard
// porque las correría en TODOS los PR (unas 22 pasadas de navegador de más de un minuto). Las corre el workflow
// `consultoria.yml` cuando cambia la web de consultoría o lo que la vigila.
//
// LISTA CERRADA: sólo estos cuatro. Ningún otro guard sale del catálogo común por aquí; lo exige
// `tests/scrum2004-vigilantes-de-consultoria.test.mjs`, que también cuenta las mutaciones y lee el workflow.
// Cada una tiene que hacer salir 1 a su guard con una línea que diga `cae`.
export const MUTACIONES_DE_CONSULTORIA = Object.freeze({
  'texto': [
    {
      // una palabra cambiada en un titular
      fichero: 'public/consultoria/index.html',
      de: '<h2>Cinco pasos, de mirar',
      a: '<h2>Seis pasos, de mirar',
      cae: 'sin firma: «Seis pasos, de mirar',
    },
    {
      // un «No» borrado dentro de un nodo
      fichero: 'public/consultoria/index.html',
      de: '<p class="p">No empezamos por la tecnología:',
      a: '<p class="p">Empezamos por la tecnología:',
      cae: 'sin firma: «Empezamos por la tecnología',
    },
    {
      // lo que pinta el JS al elegir «Compras»
      fichero: 'public/consultoria/consultoria.js',
      de: 'antes: \'tickets perdidos ·',
      a: 'antes: \'tickets extraviados ·',
      cae: 'sin firma: «tickets extraviados',
    },
    {
      // el botón de una demo después de pulsarlo
      fichero: 'public/consultoria/casos.js',
      de: 'b.textContent = \'Leer otra vez\'',
      a: 'b.textContent = \'Releer ahora\'',
      cae: 'sin firma: «Releer ahora»',
    },
    {
      // un aria-label
      fichero: 'public/consultoria/index.html',
      de: '<nav aria-label="Secciones">',
      a: '<nav aria-label="Apartados">',
      cae: 'sin firma: «Apartados»',
    },
    {
      // aviso del formulario: datos no válidos
      fichero: 'public/consultoria/consultoria.js',
      de: 'Revisa el formulario: falta algún dato',
      a: 'Repasa el formulario: falta algún dato',
      cae: 'sin firma: «Repasa el formulario',
    },
    {
      // aviso del formulario: recibido
      fichero: 'public/consultoria/consultoria.js',
      de: '\'Recibido. Te escribimos o te llamamos',
      a: '\'Recibido. Te contestamos hoy mismo o te llamamos',
      cae: 'sin firma: «Recibido. Te contestamos hoy',
    },
    {
      // aviso del formulario: no entregado (500)
      fichero: 'public/consultoria/consultoria.js',
      de: '\'No hemos podido recibir tu caso ahora mismo.',
      a: '\'No hemos sabido recibir tu caso ahora mismo.',
      cae: 'sin firma: «No hemos sabido recibir',
    },
  ],
  'pantalla': [
    {
      // (a) la frase del héroe, con 600 px de ancho mínimo
      fichero: 'public/consultoria/consultoria.css',
      de: '.frase { font-size:',
      a: '.frase { min-width: 600px; font-size:',
      cae: '🔴 SE SALE',
    },
    {
      // (b) los botones de los departamentos, a 30 px
      fichero: 'public/consultoria/consultoria.css',
      de: '.ofi-deps button { min-height: 44px;',
      a: '.ofi-deps button { min-height: 30px !important; height: 30px; padding-block: 0 !important;',
      cae: ' cortos',
    },
    {
      // (c) el texto de apoyo de las secciones, casi del color del fondo
      fichero: 'public/consultoria/consultoria.css',
      de: 'line-height: 1.65; color: var(--mut); max-width: 58ch;',
      a: 'line-height: 1.65; color: #3A3A40 !important; max-width: 58ch;',
      cae: ' por debajo',
    },
  ],
  'sin-movimiento': [
    {
      // (a) un bucle de pintado que no mira si se pidió menos movimiento
      fichero: 'public/consultoria/consultoria.js',
      de: 'var pendiente = false;',
      a: 'var pendiente = false; (function b2004() { requestAnimationFrame(b2004); })();',
      cae: '🔴 SE MUEVE',
    },
    {
      // (a) una animación CSS fuera del @media de movimiento
      fichero: 'public/consultoria/consultoria.css',
      de: '.kick { font:',
      a: '@keyframes g2004m { to { opacity: .6; } } .kick { animation: g2004m 1s infinite alternate !important; font:',
      cae: 'animación: g2004m',
    },
    {
      // (b) los textos de apoyo, casi invisibles sólo sin movimiento
      fichero: 'public/consultoria/consultoria.css',
      de: '.frase { font-size:',
      a: '@media (prefers-reduced-motion: reduce) { .p { opacity: .2 !important; } } .frase { font-size:',
      cae: 'no se ve: «',
    },
    {
      // (b) un lienzo no decorativo que se queda vacío
      fichero: 'public/consultoria/index.html',
      de: '<ul class="cifras"',
      a: '<canvas id="g2004-vacio" width="300" height="150"></canvas><ul class="cifras"',
      cae: 'lienzo #g2004-vacio: 🔴 VACÍO',
    },
  ],
  'peso': [
    {
      // la imagen del cerebro, pedida dos veces
      fichero: 'public/consultoria/index.html',
      de: '<script src="/consultoria/consultoria.js"></script>',
      a: '<script src="/consultoria/consultoria.js"></script><img src="/consultoria/cerebro-1120.webp?v=2004" alt="">',
      cae: 'pasa de su techo',
    },
    {
      // una imagen de 228 KB que no es de la escena
      fichero: 'public/consultoria/index.html',
      de: '<script src="/consultoria/consultoria.js"></script>',
      a: '<script src="/consultoria/consultoria.js"></script><img src="/img/og.png" alt="">',
      cae: '🔴 el total (',
    },
    {
      // un script de un tercero NO declarado
      fichero: 'public/consultoria/index.html',
      de: '<script src="/consultoria/consultoria.js"></script>',
      a: '<script src="/consultoria/consultoria.js"></script><script src="https://unpkg.com/nada-2004@1.0.0/nada.js"></script>',
      cae: 'pide a terceros NO declarados',
    },
  ],
});
