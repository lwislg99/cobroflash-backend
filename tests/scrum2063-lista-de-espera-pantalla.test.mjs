// tests/scrum2063-lista-de-espera-pantalla.test.mjs — SCRUM-2063 paso ④ · la PANTALLA de la lista de espera
//
// Lo que se mide, con el código DE VERDAD:
//
//   · la página del cliente `/espera/:token`, pintada por la ruta de `dist/` con la base doblada: los textos
//     firmados (P1-P29) en su sitio, la ventana de visita en palabras, las miniaturas por posición, el botón
//     de WhatsApp solo si el negocio lo tiene, el hueco del pie SIN texto y lo que NO lleva (ni `style=`, ni
//     guion en línea, ni la llave fuera de sus rutas);
//   · su guion, ejecutado en un mini-DOM: la urgencia con su motivo y su contador, el mensaje del servidor
//     tal cual en los rechazos (P27, P28) y que lo que no es foto no llega a la red;
//   · el panel de Solicitudes (`quoteRequestsView.js`, cargado con el resto del panel en `_banco-vistas`):
//     la tarjeta (P50-P55), lo que es solo de admin, el modal «Apuntar en espera» (P30-P49), «Poner fecha» /
//     «Cambiar fecha» y el enlace (P58-P61) — que YaQu no manda: lo abre la persona en SU WhatsApp.
//
// La reducción de la foto a 1600 px JPEG necesita un lienzo de verdad: la mide en navegador
// `scripts/guard-lista-de-espera.mjs` (`npm run guard:lista-de-espera`), fuera de la tanda.
//
// Textos: firmados por el orquestador por delegación del fundador, SCRUM-1656 comentario 23793
// (`docs/microcopy/2026-12-21-SCRUM-2063-lista-de-espera.md`). Aquí van COPIADOS de la ficha: si el código
// cambia uno, este test cae.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { cargarDashboard, pintarVista, nodo, todos } from './_banco-vistas.mjs';

/**
 * Las mutaciones que tienen que tumbar a este fichero, una por defecto que vigila (SCRUM-745). Las ejecuta
 * `npm run meta:mutaciones`; las anclas son únicas en su fichero.
 */
export const MUTACIONES_QUE_ME_TUMBAN = [
  // ── La página ──
  {
    // El enlace de privacidad del pie, sin el que la página no se publica (tarjeta rgpd-pagina-espera-21dic).
    fichero: 'src/modules/quoteRequests/app/routes/esperaPagina.ts',
    de: '<a href="/privacidad">',
    a: '<a href="/terminos">',
    cae: 'SCRUM-2063 ④ · la página pinta los textos firmados, la ventana en palabras y nada de más',
  },
  {
    // El mes una vez si coincide, dos si no (firma de P5): sin la comparación, diciembre se pierde.
    fichero: 'src/modules/quoteRequests/app/routes/esperaPagina.ts',
    de: 'const mismoMes = visita.desde.slice(0, 7) === visita.hasta.slice(0, 7);',
    a: 'const mismoMes = true;',
    cae: 'SCRUM-2063 ④ · la ventana: un día (P6), meses distintos, sin fecha (P8) y «Fecha actualizada» (P9)',
  },
  {
    // Lo que escribió el cliente (o el profesional) se pinta como TEXTO: sin `esc`, un `<b>` es marcado.
    fichero: 'src/modules/quoteRequests/app/routes/esperaPagina.ts',
    de: '<p class="espera-descripcion">${esc(vista.descripcion)}</p>',
    a: '<p class="espera-descripcion">${vista.descripcion}</p>',
    cae: 'SCRUM-2063 ④ · la página pinta los textos firmados, la ventana en palabras y nada de más',
  },
  {
    // Atendida: ni fotos nuevas ni urgencia.
    fichero: 'src/modules/quoteRequests/app/routes/esperaPagina.ts',
    de: "const urgencia = vista.cerrada ? '' : `",
    a: "const urgencia = false ? '' : `",
    cae: 'SCRUM-2063 ④ · atendida (P27): se lee, sin fotos nuevas ni urgencia; con 10 fotos, el botón dice P15',
  },
  {
    // Sin WhatsApp del negocio, no hay botón (P26).
    fichero: 'src/modules/quoteRequests/app/routes/esperaPagina.ts',
    de: "const whatsapp = vista.negocio.whatsapp ? String(vista.negocio.whatsapp).replace(/\\D/g, '') : '';",
    a: "const whatsapp = vista.negocio.whatsapp ? String(vista.negocio.whatsapp).replace(/\\D/g, '') : '0';",
    cae: 'SCRUM-2063 ④ · atendida (P27): se lee, sin fotos nuevas ni urgencia; con 10 fotos, el botón dice P15',
  },
  {
    // La página lleva la llave en la URL y datos del aviso: no se guarda en ninguna caché.
    fichero: 'src/modules/quoteRequests/app/routes/esperaPublic.routes.ts',
    de: "    res.setHeader('Cache-Control', 'no-store');\n    return res.send(paginaDeEspera(",
    a: "    res.setHeader('Cache-Control', 'public, max-age=60');\n    return res.send(paginaDeEspera(",
    cae: 'SCRUM-2063 ④ · la página pinta los textos firmados, la ventana en palabras y nada de más',
  },
  // ── El guion ──
  {
    // Sin la reducción, la foto sube tal cual sale del móvil.
    fichero: 'src/modules/quoteRequests/app/routes/esperaNavegador.ts',
    de: 'var k=Math.min(1,D.ladoMax/Math.max(w,h));',
    a: 'var k=1;',
    cae: 'SCRUM-2063 ④ · el guion reduce la foto a 1600 px en JPEG, y lo elegido con una subida en marcha espera su turno',
  },
  {
    // Sin el `min(1, …)`, una foto pequeña se AGRANDA (pesa más y no gana nada).
    fichero: 'src/modules/quoteRequests/app/routes/esperaNavegador.ts',
    de: 'var k=Math.min(1,D.ladoMax/Math.max(w,h));',
    a: 'var k=D.ladoMax/Math.max(w,h);',
    cae: 'SCRUM-2063 ④ · el guion no AGRANDA una foto pequeña',
  },
  {
    // Lo elegido con una subida en marcha se tiraba sin decir nada (medido por el guard de navegador).
    fichero: 'src/modules/quoteRequests/app/routes/esperaNavegador.ts',
    de: 'Array.prototype.push.apply(cola,elegidas||[]);\n  if(ocupado||cerrada)return;',
    a: 'if(ocupado||cerrada)return;\n  Array.prototype.push.apply(cola,elegidas||[]);',
    cae: 'SCRUM-2063 ④ · el guion reduce la foto a 1600 px en JPEG, y lo elegido con una subida en marcha espera su turno',
  },
  {
    // El mensaje del servidor se enseña TAL CUAL (P27, P28): no se cambia por el genérico.
    fichero: 'src/modules/quoteRequests/app/routes/esperaNavegador.ts',
    de: 'decir(estadoUrgencia,d.message||T.noSeGuardo,true);',
    a: 'decir(estadoUrgencia,T.noSeGuardo,true);',
    cae: 'SCRUM-2063 ④ · el guion enseña el mensaje del servidor TAL CUAL (P27, P28) y no sube lo que no es foto',
  },
  {
    // Lo que no es foto no llega a la red (P16).
    fichero: 'src/modules/quoteRequests/app/routes/esperaNavegador.ts',
    de: "if(!f||(f.type&&!/^image\\//.test(f.type))){decir(estadoFotos,T.soloFotos,true);continue;}",
    a: 'if(!f){continue;}',
    cae: 'SCRUM-2063 ④ · el guion enseña el mensaje del servidor TAL CUAL (P27, P28) y no sube lo que no es foto',
  },
  // ── El panel ──
  {
    // La fecha y el enlace son SOLO de admin (firma, punto 4).
    fichero: 'public/dashboard/js/quoteRequestsView.js',
    de: "if (window.appUserRole === 'admin' && req.status !== 'done') {",
    a: "if (req.status !== 'done') {",
    cae: 'SCRUM-2063 ④ · apuntar, la fecha y el enlace son SOLO de admin; el técnico ve la tarjeta igual',
  },
  {
    // P52 cuenta solo FOTOS: un audio del bot no es una foto.
    fichero: 'public/dashboard/js/quoteRequestsView.js',
    de: ": []).filter(function (a) { return a.kind === 'photo'; }).length;",
    a: ': []).length;',
    cae: 'SCRUM-2063 ④ · la tarjeta: urgente con su motivo, fotos, visita y días esperando (P50-P55)',
  },
  {
    // Una fecha sin la otra se para con P46.
    fichero: 'public/dashboard/js/quoteRequestsView.js',
    de: "  if (!d || !h) return { ok: false, error: 'Pon las dos fechas o marca “Aún sin fecha”.' };\n",
    a: '',
    cae: 'SCRUM-2063 ④ · «Apuntar en espera»: valida con P43-P47 y manda lo que la ruta lee',
  },
  {
    // Un móvil que la ruta rechaza se pide otra vez con P44.
    fichero: 'public/dashboard/js/quoteRequestsView.js',
    de: "    movil_no_valido: 'Escribe el móvil del cliente.',\n",
    a: '',
    cae: 'SCRUM-2063 ④ · «Apuntar en espera»: «Aún sin fecha», el cliente que ya existía (P49) y los rechazos del servidor',
  },
  {
    // «Aún sin fecha» BORRA la ventana: manda los dos `null`.
    fichero: 'public/dashboard/js/quoteRequestsView.js',
    de: 'visitaDesde: visita.sinFecha ? null : visita.desde,',
    a: 'visitaDesde: visita.desde,',
    cae: 'SCRUM-2063 ④ · «Poner fecha» / «Cambiar fecha» mandan la ventana por el PATCH',
  },
  {
    // «js» y «css» (y cualquier cosa sin forma de llave) no llegan a la base.
    fichero: 'src/modules/quoteRequests/app/routes/esperaPublic.routes.ts',
    de: '  if (!esLlaveDeEspera(llave)) return null;\n',
    a: '  if (llave == null) return null;\n',
    cae: 'SCRUM-2063 ④ · GET /espera/:token devuelve SOLO el HTML: sin datos del cliente, la llave solo en sus URLs y no-store; «js» y «css» no son una llave',
  },
  {
    // {Negocio} de P61 es el de la página del cliente (`merchantNegocio`), no el nombre comercial.
    fichero: 'public/dashboard/js/quoteRequestsView.js',
    de: 'String((me && (me.merchantNegocio || me.merchantName)) || \'\').trim();',
    a: 'String((me && me.merchantName) || \'\').trim();',
    cae: 'SCRUM-2063 ④ · el enlace: wa.me al número del cliente con P61, o «Copiar enlace» (P60); YaQu no envía',
  },
  {
    // La ventana de WhatsApp no puede tocar el panel.
    fichero: 'public/dashboard/js/quoteRequestsView.js',
    de: '      ventana.opener = null;\n',
    a: '',
    cae: 'SCRUM-2063 ④ · el enlace: wa.me al número del cliente con P61, o «Copiar enlace» (P60); YaQu no envía',
  },
  {
    // P61 va en la URL de wa.me codificado: sin codificar, el enlace de espera rompe el `text=`.
    fichero: 'public/dashboard/js/quoteRequestsView.js',
    de: "const destino = hrefWa + '?text=' + encodeURIComponent(texto);",
    a: "const destino = hrefWa + '?text=' + texto;",
    cae: 'SCRUM-2063 ④ · el enlace: wa.me al número del cliente con P61, o «Copiar enlace» (P60); YaQu no envía',
  },
];

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const LLAVE = 'd'.repeat(32);
const OTRA_LLAVE = 'e'.repeat(32);

// ── Los textos firmados, copiados de la ficha ───────────────────────────────────────────────────────
const P = {
  1: 'Tu aviso · {Negocio}',
  2: 'Tu aviso está anotado',
  3: '{Negocio} lo tiene en su lista de espera.',
  4: 'Lo que pediste',
  5: 'Visita aproximada: entre el {desde} y el {hasta}',
  6: 'Visita aproximada: el {dia}',
  7: 'Es una fecha aproximada; {Negocio} te confirmará el día.',
  8: 'Aún sin fecha. {Negocio} te avisará.',
  9: 'Fecha actualizada el {fecha}.',
  10: 'Fotos de la avería',
  11: 'Añadir fotos',
  12: 'Solo de la avería, sin personas.',
  13: 'Subiendo…',
  14: 'No se ha podido subir la foto. Inténtalo de nuevo.',
  15: 'Has llegado al máximo de 10 fotos.',
  16: 'Solo se pueden subir fotos.',
  17: 'Foto {n} de la avería',
  18: 'Es urgente',
  19: '¿Por qué?',
  20: 'Por ejemplo: sale agua',
  21: '{n}/280',
  22: 'Guardar',
  23: 'Guardando…',
  24: '✓ Guardado.',
  25: 'No se pudo guardar. Inténtalo de nuevo.',
  26: 'Escribir a {Negocio}',
  27: '{Negocio} ya ha atendido este aviso.',
  28: 'Demasiados intentos seguidos. Espera unos minutos y vuelve a intentarlo.',
  30: '+ Apuntar en espera',
  31: 'Apuntar en espera',
  32: 'Nombre del cliente',
  33: 'Móvil',
  34: 'Qué necesita',
  35: 'Zona (opcional)',
  36: 'Visita aproximada',
  37: 'Desde',
  38: 'Hasta',
  39: 'Aún sin fecha',
  40: 'Baja de WhatsApp: no enviarle más mensajes (el cliente lo pidió)',
  41: 'Apuntar',
  42: 'Cancelar',
  43: 'Escribe el nombre del cliente.',
  44: 'Escribe el móvil del cliente.',
  45: 'Escribe qué necesita.',
  46: 'Pon las dos fechas o marca “Aún sin fecha”.',
  47: 'La segunda fecha no puede ser anterior a la primera.',
  48: 'Apuntado en espera.',
  49: '{nombre} ya era cliente: la solicitud va a su ficha.',
  50: '🔴 Urgente',
  51: '“{motivo}”',
  56: 'Poner fecha',
  57: 'Cambiar fecha',
  58: 'Mandar enlace por mi WhatsApp',
  59: 'Copiar enlace',
  60: '✓ Enlace copiado.',
  61: 'Hola {nombre}, soy {Negocio}. Te he apuntado para la visita. Aquí ves la fecha aproximada y puedes mandarme fotos de la avería: {enlace}',
};
const con = (t, v) => t.replace(/\{(\w+)\}/g, (_, k) => String(v[k]));
const NEGOCIO = 'Fontanería Pérez';

// ── La base doblada de la página (solo lee) ───────────────────────────────────────────────────────────
let estado;
function sembrar(cambios = {}) {
  estado = {
    fila: {
      id: 21, merchantId: MERCHANT, description: 'Gotea el grifo <b>del baño</b>', status: 'pending',
      visitaDesde: new Date('2027-01-12T00:00:00Z'), visitaHasta: new Date('2027-01-15T00:00:00Z'),
      visitaActualizadaAt: null, urgente: null, urgenteMotivo: null, esperaToken: LLAVE,
      ...(cambios.fila || {}),
    },
    negocio: { name: NEGOCIO, legalName: null, logoUrl: null, whatsappPhone: '+34 000 222 333', timezone: 'Europe/Madrid', ...(cambios.negocio || {}) },
    fotos: cambios.fotos ?? 2,
  };
}
const proyectar = (fila, select) => (fila && select ? Object.fromEntries(Object.keys(select).filter((k) => select[k]).map((k) => [k, fila[k] ?? null])) : fila);
let consultasDeLaLlave = 0;
inyectarBase({
  'quoteRequest.findUnique': (a) => {
    consultasDeLaLlave += 1;
    return a.where.esperaToken === estado.fila.esperaToken ? proyectar(estado.fila, a.select) : null;
  },
  'merchant.findUnique': (a) => (a.where.id === MERCHANT ? proyectar(estado.negocio, a.select) : null),
  'attachment.count': () => estado.fotos,
});

const rutasEspera = moduloDeDist('../dist/modules/quoteRequests/app/routes/esperaPublic.routes.js').default;
const { documentNotFoundHtml } = moduloDeDist('../dist/core/http/publicNotFound.js');

function capa(router, verbo, ruta) {
  const c = router.stack.find((l) => l.route && l.route.path === ruta && l.route.methods[verbo]);
  assert.ok(c, `🔴 la ruta ${verbo.toUpperCase()} /espera${ruta} no existe`);
  return c;
}
async function correr(verbo, ruta, params = {}, query = {}) {
  const r = { status: 200, data: undefined, headers: {} };
  const res = {
    status(s) { r.status = s; return res; },
    json(j) { r.data = j; return res; },
    send(b) { r.data = b; return res; },
    setHeader(k, v) { r.headers[String(k).toLowerCase()] = v; return res; },
  };
  const req = { params, query, body: {}, headers: { 'x-forwarded-for': `10.1.0.${Math.floor(Math.random() * 250)}` }, socket: {} };
  for (const c of capa(rutasEspera, verbo, ruta).route.stack) {
    let siguio = false;
    await c.handle(req, res, () => { siguio = true; });
    if (!siguio) break;
  }
  return r;
}
const pagina = async (cambios) => { sembrar(cambios); return correr('get', '/:token', { token: LLAVE }); };
/**
 * Lo de dentro de un elemento, buscado por un trozo de su APERTURA que no la cierra (`<title`, `id="…"`):
 * el elemento se sigue encontrando aunque le añadan atributos (SCRUM-553). `null` si no está.
 */
function dentroDe(html, apertura, cierre) {
  const i = html.indexOf(apertura);
  if (i < 0) return null;
  const desde = html.indexOf('>', i) + 1;
  const hasta = html.indexOf(cierre, desde);
  return desde > 0 && hasta >= desde ? html.slice(desde, hasta) : null;
}
const datosDe = (html) => JSON.parse(dentroDe(html, 'id="espera-datos"', '</script>'));
const sinEtiquetas = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

// ════════════════════════════════════════════════════════════════════════════════════════════════════
// LA PÁGINA DEL CLIENTE
// ════════════════════════════════════════════════════════════════════════════════════════════════════

test('SCRUM-2063 ④ · la página pinta los textos firmados, la ventana en palabras y nada de más', async () => {
  const r = await pagina();
  assert.equal(r.status, 200);
  const html = String(r.data);
  assert.match(r.headers['content-type'] || '', /text\/html/);
  assert.equal(r.headers['cache-control'], 'no-store', 'la página lleva la llave en la URL: no se guarda');

  assert.equal(dentroDe(html, '<title', '</title>'), con(P[1], { Negocio: NEGOCIO }), 'P1');
  const texto = sinEtiquetas(html);
  for (const n of [2, 4, 10, 11, 12, 18, 19, 22]) assert.ok(texto.includes(P[n]), `P${n} «${P[n]}»`);
  assert.ok(texto.includes(con(P[3], { Negocio: NEGOCIO })), 'P3');
  assert.ok(texto.includes(con(P[5], { desde: 'martes 12', hasta: 'viernes 15 de enero' })), 'P5, el mes una vez si coincide');
  assert.ok(texto.includes(con(P[7], { Negocio: NEGOCIO })), 'P7 bajo la ventana');
  assert.ok(!texto.includes(con(P[8], { Negocio: NEGOCIO })), 'con ventana no dice «Aún sin fecha»');
  assert.ok(html.includes(`placeholder="${P[20]}"`), 'P20 dentro del campo');
  assert.ok(texto.includes(con(P[21], { n: 0 })), 'P21, el contador');
  assert.ok(html.includes('Gotea el grifo &lt;b&gt;del baño&lt;/b&gt;'), 'la descripción va ESCAPADA');

  // Las miniaturas, por POSICIÓN y con su texto alternativo (P17).
  for (const n of [1, 2]) {
    assert.ok(html.includes(`src="/espera/${LLAVE}/fotos/${n}"`), `miniatura ${n} por posición`);
    assert.ok(html.includes(`alt="${con(P[17], { n })}"`), `P17 de la miniatura ${n}`);
  }
  assert.ok(!html.includes(`/fotos/3"`), 'no pinta una tercera que no existe');

  // WhatsApp del negocio: solo dígitos, sin texto escrito (P26).
  assert.ok(html.includes('href="https://wa.me/34000222333"'), 'wa.me con los dígitos del negocio');
  assert.ok(texto.includes(con(P[26], { Negocio: NEGOCIO })), 'P26');

  // Lo que la página NO lleva.
  assert.ok(!/\sstyle=/.test(html), 'ni un style= en línea (CSP style-src self)');
  const guiones = html.match(/<script\b[^>]*>/g) || [];
  assert.ok(guiones.every((s) => /type="application\/json"/.test(s) || /\ssrc="\/espera\/js\/espera\.js\?v=[0-9a-f]+"/.test(s)), `solo datos y el guion con huella: ${guiones.join(' ')}`);
  assert.match(html, /<meta\b[^>]*\bname="referrer"[^>]*\bcontent="no-referrer"/, 'la llave no sale en el Referer al abrir WhatsApp');
  // El pie: SOLO el enlace, como en precios.html (el fundador, tarjeta rgpd-pagina-espera-21dic, 23-dic-2026).
  assert.equal(dentroDe(html, 'id="espera-pie"', '</footer>'), '<a href="/privacidad">Privacidad</a>', 'el pie lleva el enlace «Privacidad» a /privacidad, y nada más');
  assert.equal((html.match(/privacidad/gi) || []).length, 2, 'ninguna otra mención a la privacidad: su href y su palabra');

  // Los datos del guion: sus rutas son las de ESTA llave, y la foto se reduce a 1600 px.
  const d = datosDe(html);
  assert.deepEqual(d.urls, { datos: `/espera/${LLAVE}/datos`, fotos: `/espera/${LLAVE}/fotos`, urgente: `/espera/${LLAVE}/urgente`, foto: `/espera/${LLAVE}/fotos/` });
  assert.equal(d.ladoMax, 1600);
  assert.equal(d.fotos, 2);
  assert.equal(d.fotosMax, 10);
  const TEXTOS_DEL_GUION = {
    subiendo: 13,
    noSeSubio: 14,
    tope: 15,
    soloFotos: 16,
    guardando: 23,
    guardado: 24,
    noSeGuardo: 25,
    botonFotos: 11,
    guardar: 22,
    altFoto: 17,
    contador: 21,
  };
  for (const [clave, n] of Object.entries(TEXTOS_DEL_GUION)) {
    assert.equal(d.textos[clave], P[n], `textos.${clave} es P${n}`);
  }
});

test('SCRUM-2063 ④ · la ventana: un día (P6), meses distintos, sin fecha (P8) y «Fecha actualizada» (P9)', async () => {
  let t = sinEtiquetas(String((await pagina({ fila: { visitaHasta: new Date('2027-01-12T00:00:00Z') } })).data));
  assert.ok(t.includes(con(P[6], { dia: 'martes 12 de enero' })), 'P6');

  t = sinEtiquetas(String((await pagina({ fila: { visitaDesde: new Date('2026-12-29T00:00:00Z'), visitaHasta: new Date('2027-01-02T00:00:00Z') } })).data));
  assert.ok(t.includes(con(P[5], { desde: 'martes 29 de diciembre', hasta: 'sábado 2 de enero' })), 'P5, el mes dos veces si no coincide');

  t = sinEtiquetas(String((await pagina({ fila: { visitaDesde: null, visitaHasta: null } })).data));
  assert.ok(t.includes(con(P[8], { Negocio: NEGOCIO })), 'P8');
  assert.ok(!t.includes(con(P[7], { Negocio: NEGOCIO })), 'sin ventana no hay «Es una fecha aproximada»');

  // 23:30Z del 11 de enero es ya el 12 en Madrid: la fecha va en la zona del negocio.
  t = sinEtiquetas(String((await pagina({ fila: { visitaActualizadaAt: new Date('2027-01-11T23:30:00Z') } })).data));
  assert.ok(t.includes(con(P[9], { fecha: '12 de enero' })), 'P9 en la zona del negocio');
});

test('SCRUM-2063 ④ · atendida (P27): se lee, sin fotos nuevas ni urgencia; con 10 fotos, el botón dice P15', async () => {
  let html = String((await pagina({ fila: { status: 'done' } })).data);
  let t = sinEtiquetas(html);
  assert.ok(t.includes(con(P[27], { Negocio: NEGOCIO })), 'P27');
  assert.ok(!html.includes('id="espera-archivo"') && !html.includes('id="espera-anadir"'), 'sin subir fotos');
  assert.ok(!html.includes('id="espera-urgencia"'), 'sin urgencia');
  assert.ok(html.includes(`/espera/${LLAVE}/fotos/1`), 'las fotos que hay se siguen viendo');

  html = String((await pagina({ fotos: 10 })).data);
  t = sinEtiquetas(html);
  assert.match(html, /<button[^>]*id="espera-anadir"[^>]*disabled/, 'con 10, «Añadir fotos» deshabilitado');
  assert.ok(t.includes(P[15]), 'P15 dice por qué');

  html = String((await pagina({ negocio: { whatsappPhone: null } })).data);
  assert.ok(!html.includes('wa.me'), 'sin WhatsApp del negocio, no hay botón (P26)');
});

test('SCRUM-2063 ④ · un enlace que no existe y uno mal formado dan la misma página de «no disponible» (P29)', async () => {
  sembrar();
  const ajena = await correr('get', '/:token', { token: OTRA_LLAVE });
  const mal = await correr('get', '/:token', { token: 'no-es-una-llave' });
  assert.equal(ajena.status, 404);
  assert.equal(mal.status, 404);
  assert.equal(ajena.data, documentNotFoundHtml());
  assert.equal(mal.data, ajena.data);
});

// La superficie /espera pasa de 4 a 7 rutas (página, guion y CSS), y el orquestador lo firmó con una condición
// (SCRUM-1656 c.23793, 21-dic): que la página devuelva SOLO el HTML y que «js» y «css» no sean una llave.
test('SCRUM-2063 ④ · GET /espera/:token devuelve SOLO el HTML: sin datos del cliente, la llave solo en sus URLs y no-store; «js» y «css» no son una llave', async () => {
  sembrar({ fila: { customerId: 77, customer: { name: 'Clienta Secreta', mobile: '+34010000077', email: 'secreta@example.com' } } });
  const r = await correr('get', '/:token', { token: LLAVE });
  assert.equal(r.status, 200);
  assert.match(r.headers['content-type'] || '', /^text\/html/, 'HTML, no JSON');
  assert.equal(r.headers['cache-control'], 'no-store', 'como /datos: no se guarda');
  const html = String(r.data);
  for (const dato of ['Clienta Secreta', '010000077', 'secreta@example.com', 'customerId', '"id"', 'merchantId']) {
    assert.ok(!html.includes(dato), `la página no lleva «${dato}»`);
  }
  const veces = html.split(LLAVE).length - 1;
  assert.ok(veces > 0, '🔴 CIEGO: la llave no sale en ninguna URL de la página');
  assert.equal(html.split(`/espera/${LLAVE}`).length - 1, veces, 'la llave solo va dentro de sus URLs `/espera/<llave>…`');

  const antes = consultasDeLaLlave;
  for (const llave of ['js', 'css']) {
    const pag = await correr('get', '/:token', { token: llave });
    assert.equal(pag.status, 404, `«${llave}» como llave: no hay página`);
    assert.equal(pag.data, documentNotFoundHtml());
    const datos = await correr('get', '/:token/datos', { token: llave });
    assert.equal(datos.status, 404, `«${llave}» como llave: no hay datos`);
    assert.equal(datos.data && datos.data.negocio, undefined, 'ni un dato de la solicitud');
  }
  assert.equal(consultasDeLaLlave, antes, '«js» y «css» no tienen forma de llave: no llegan a la base');
});

test('SCRUM-2063 ④ · el guion y el CSS: constantes, con huella, sin textos visibles ni innerHTML', async () => {
  const html = String((await pagina()).data);
  const src = /\ssrc="(\/espera\/js\/espera\.js)\?v=([0-9a-f]+)"/.exec(html);
  const href = /\shref="(\/espera\/css\/espera\.css)\?v=([0-9a-f]+)"/.exec(html);
  assert.ok(src && href, 'la página enlaza su guion y su CSS con huella');

  const js = await correr('get', '/js/espera.js', {}, { v: src[2] });
  assert.match(js.headers['content-type'], /javascript/);
  assert.match(js.headers['cache-control'], /immutable/, 'con la huella buena, immutable');
  assert.equal((await correr('get', '/js/espera.js', {}, { v: 'vieja' })).headers['cache-control'], 'no-cache');
  const css = await correr('get', '/css/espera.css', {}, { v: href[2] });
  assert.match(css.headers['content-type'], /text\/css/);
  assert.match(css.headers['cache-control'], /immutable/);

  const guion = String(js.data);
  assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(guion), 'nada se pinta como HTML');
  assert.ok(!guion.includes('${'), 'sin sustituciones: es una cadena constante');
  assert.ok(!/\.style\b/.test(guion), 'nada de estilos desde el guion: clases y `hidden`');
  for (const [n, t] of Object.entries(P)) {
    const fijo = t.replace(/\{\w+\}/g, '').trim();
    if (fijo.length >= 4) assert.ok(!guion.includes(fijo), `P${n} no vive en el guion: llega en los datos`);
  }
  assert.match(guion, /toDataURL\('image\/jpeg'/, 'la foto sale del lienzo en JPEG');
  assert.match(guion, /D\.ladoMax/, 'el lado máximo llega en los datos');
});

// ── El guion, ejecutado en un mini-DOM ──────────────────────────────────────────────────────────────

async function montarGuion(cambios, respuestas, imagen = { w: 4000, h: 3000 }) {
  const r = await pagina(cambios);
  const html = String(r.data);
  const js = String((await correr('get', '/js/espera.js')).data);
  const reg = { porId: new Map(), errores: [], idsNoResueltos: [], selectoresNoSoportados: [], atrapados: [], sitiosDeCatch: [] };
  const crudo = dentroDe(html, 'id="espera-datos"', '</script>');
  const cuerpo = /<body[^>]*>([\s\S]*)<\/body>/.exec(html)[1].replace(/<script[\s\S]*?<\/script>/g, '');
  const body = nodo('body', reg);
  body.innerHTML = cuerpo;
  const peticiones = [];
  // El lienzo y la imagen, dobles: la foto «mide» `imagen.w × imagen.h`, y cada lienzo apunta su tamaño y
  // el formato que se le pide. La reducción DE VERDAD la mide `npm run guard:lista-de-espera`, en Edge.
  const lienzos = [];
  const lienzo = () => {
    const c = { width: 0, height: 0, getContext: () => ({ fillRect() {}, drawImage() {}, fillStyle: '' }),
      toDataURL: (tipo, calidad) => { c.pedido = { tipo, calidad }; return `data:${tipo};base64,AAAA`; } };
    lienzos.push(c);
    return c;
  };
  class Imagen {
    constructor() { this.naturalWidth = imagen.w; this.naturalHeight = imagen.h; }
    set src(v) { this._src = v; setImmediate(() => this.onload && this.onload()); }
    get src() { return this._src; }
  }
  const ctx = {
    Image: Imagen,
    document: {
      getElementById: (id) => (id === 'espera-datos' ? { textContent: crudo } : reg.porId.get(id) || null),
      createElement: (t) => (t === 'canvas' ? lienzo() : nodo(t, reg)),
      querySelector: (s) => body.querySelector(s),
      querySelectorAll: (s) => body.querySelectorAll(s),
    },
    fetch: async (url, o = {}) => {
      peticiones.push({ url, metodo: o.method || 'GET', cuerpo: o.body ? JSON.parse(o.body) : null });
      const [status, data] = await respuestas(url, o);
      return { ok: status >= 200 && status < 300, status, json: async () => data };
    },
    URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} },
    JSON, Promise, Math, Number, String, Array, Object, Error, setTimeout, clearTimeout,
    console: { log() {}, error() {}, warn() {} },
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(js, ctx);
  const $ = (id) => reg.porId.get(id);
  const ticks = async () => { for (let i = 0; i < 20; i++) await new Promise((res) => setImmediate(res)); };
  return { $, peticiones, ticks, body, lienzos };
}

test('SCRUM-2063 ④ · el guion reduce la foto a 1600 px en JPEG, y lo elegido con una subida en marcha espera su turno', async () => {
  let soltar;
  const primera = new Promise((res) => { soltar = res; });
  let subidas = 0;
  const g = await montarGuion({ fotos: 0 }, async (url, o) => {
    if (o.method === 'POST' && url === `/espera/${LLAVE}/fotos`) {
      subidas += 1;
      if (subidas === 1) await primera;
      return [201, { fotos: subidas }];
    }
    return [200, { fotos: subidas }];
  });
  const archivo = g.$('espera-archivo');
  assert.ok(archivo, '🔴 CIEGO: no hay campo de foto');
  archivo.files = [{ type: 'image/jpeg', name: 'grifo.jpg' }];
  archivo.disparar('change');
  await g.ticks();
  assert.equal(g.$('espera-anadir').textContent, P[13], 'P13 mientras sube');
  assert.equal(g.$('espera-anadir').disabled, true, 'mientras sube, no se puede elegir otra');

  // Una segunda elección con la primera aún en el aire (un navegador que dispara `change` dos veces, o
  // una elección que llega tarde): no se tira.
  archivo.files = [{ type: 'image/png', name: 'llave.png' }];
  archivo.disparar('change');
  soltar();
  await g.ticks();
  await g.ticks();
  const fotos = g.peticiones.filter((p) => p.metodo === 'POST' && p.url === `/espera/${LLAVE}/fotos`);
  assert.equal(fotos.length, 2, 'la segunda foto sube cuando acaba la primera');
  for (const f of fotos) {
    assert.equal(f.cuerpo.mime, 'image/jpeg', 'sube como JPEG');
    assert.match(f.cuerpo.data, /^data:image\/jpeg;base64,/, 'el dato es el JPEG del lienzo');
  }
  const usados = g.lienzos.filter((c) => c.pedido);
  assert.equal(usados.length, 2, 'cada foto pasa por el lienzo');
  for (const c of usados) {
    assert.deepEqual([c.width, c.height], [1600, 1200], 'una foto de 4000×3000 se reduce a 1600×1200');
    assert.equal(c.pedido.tipo, 'image/jpeg');
  }
  assert.equal(g.body.querySelectorAll('#espera-fotos img').length, 2, 'una miniatura por foto subida');
  assert.equal(g.$('espera-anadir').textContent, P[11], 'el botón vuelve a «Añadir fotos»');
  assert.equal(g.$('espera-anadir').disabled, false, 'y vuelve a estar disponible');
});

test('SCRUM-2063 ④ · el guion no AGRANDA una foto pequeña', async () => {
  const g = await montarGuion({ fotos: 0 }, () => [201, { fotos: 1 }], { w: 800, h: 600 });
  g.$('espera-archivo').files = [{ type: 'image/jpeg', name: 'pequena.jpg' }];
  g.$('espera-archivo').disparar('change');
  await g.ticks();
  const c = g.lienzos.find((x) => x.pedido);
  assert.ok(c, '🔴 CIEGO: la foto no pasó por el lienzo');
  assert.deepEqual([c.width, c.height], [800, 600]);
});

test('SCRUM-2063 ④ · el guion: la urgencia con su motivo, su contador y lo que contesta el servidor', async () => {
  const g = await montarGuion({}, (url) => (url.endsWith('/urgente') ? [200, { urgente: true, motivo: 'sale agua' }] : [200, {}]));
  const casilla = g.$('espera-urgente');
  const caja = g.$('espera-motivo-caja');
  const motivo = g.$('espera-motivo');
  assert.ok(casilla && caja && motivo, '🔴 CIEGO: la página no pinta la urgencia');
  assert.equal(caja.hidden, true, 'sin marcar, el motivo no se ve');

  casilla.checked = true;
  casilla.disparar('change');
  assert.equal(caja.hidden, false, 'al marcar «Es urgente» aparece «¿Por qué?»');
  motivo.value = 'sale agua';
  motivo.disparar('input');
  assert.equal(g.$('espera-contador').textContent, con(P[21], { n: 9 }), 'P21 cuenta lo escrito');

  g.$('espera-urgencia').disparar('submit');
  assert.equal(g.$('espera-guardar').textContent, P[23], 'P23 mientras guarda');
  await g.ticks();
  const env = g.peticiones.find((p) => p.url === `/espera/${LLAVE}/urgente`);
  assert.ok(env, 'manda a la ruta de urgencia de ESTA llave');
  assert.equal(env.metodo, 'POST');
  assert.deepEqual(env.cuerpo, { urgente: true, motivo: 'sale agua' });
  assert.equal(g.$('espera-urgencia-estado').textContent, P[24], 'P24 al guardar');
  assert.equal(g.$('espera-guardar').textContent, P[22], 'el botón vuelve a «Guardar»');
});

test('SCRUM-2063 ④ · el guion enseña el mensaje del servidor TAL CUAL (P27, P28) y no sube lo que no es foto', async () => {
  const p27 = con(P[27], { Negocio: NEGOCIO });
  let g = await montarGuion({}, () => [409, { error: 'solicitud_cerrada', message: p27 }]);
  g.$('espera-urgente').checked = true;
  g.$('espera-urgencia').disparar('submit');
  await g.ticks();
  assert.equal(g.$('espera-urgencia-estado').textContent, p27, 'P27');

  g = await montarGuion({}, () => [429, { error: 'rate_limited', message: P[28] }]);
  g.$('espera-urgencia').disparar('submit');
  await g.ticks();
  assert.equal(g.$('espera-urgencia-estado').textContent, P[28], 'P28');

  g = await montarGuion({}, () => [500, {}]);
  g.$('espera-urgencia').disparar('submit');
  await g.ticks();
  assert.equal(g.$('espera-urgencia-estado').textContent, P[25], 'sin mensaje del servidor, P25');

  g = await montarGuion({}, () => [201, { fotos: 3 }]);
  const archivo = g.$('espera-archivo');
  assert.ok(archivo, '🔴 CIEGO: no hay campo de foto');
  archivo.files = [{ type: 'application/pdf', name: 'factura.pdf' }];
  archivo.disparar('change');
  await g.ticks();
  assert.equal(g.$('espera-fotos-estado').textContent, P[16], 'P16');
  assert.equal(g.peticiones.length, 0, 'un PDF no llega a la red');
});

// ════════════════════════════════════════════════════════════════════════════════════════════════════
// EL PANEL: Solicitudes
// ════════════════════════════════════════════════════════════════════════════════════════════════════

const HOY = new Date();
const haceDias = (n) => new Date(HOY.getTime() - n * 86_400_000).toISOString();
const SOLICITUDES = [
  { id: 31, status: 'pending', description: 'Gotea el grifo', createdAt: haceDias(5), urgente: true, urgenteMotivo: 'sale agua',
    visitaDesde: '2027-01-12', visitaHasta: '2027-01-15', customer: { id: 1, name: 'Ana', phone: null, mobile: '+34010000001', email: 'ana@example.com' },
    attachments: [{ id: 1, url: '/x/1', kind: 'photo' }, { id: 2, url: '/x/2', kind: 'photo' }, { id: 3, url: '/x/3', kind: 'photo' }, { id: 4, url: '/x/a', kind: 'audio' }] },
  { id: 32, status: 'pending', description: 'Calentador', createdAt: haceDias(1), urgente: false, urgenteMotivo: null,
    visitaDesde: '2027-01-12', visitaHasta: '2027-01-12', customer: { id: 2, name: 'Bea', phone: null, mobile: null, email: 'bea@example.com' },
    attachments: [{ id: 5, url: '/x/5', kind: 'photo' }] },
  { id: 33, status: 'pending', description: 'Persiana', createdAt: HOY.toISOString(), urgente: null, urgenteMotivo: null,
    visitaDesde: null, visitaHasta: null, customer: { id: 3, name: 'Carla', phone: '+34010000003', mobile: null, email: null }, attachments: [] },
];

async function montarPanel({ rol = 'admin', respuestas = () => ({}) } = {}) {
  const llamadas = [];
  const banco = cargarDashboard(RAIZ);
  assert.deepEqual(banco.fallos, [], '🔴 SUELO: el panel no carga entero');
  banco.ctx.appUserRole = rol;
  banco.ctx.apiRequest = async (u, opts = {}) => {
    const url = String(u);
    const metodo = (opts && opts.method) || 'GET';
    const cuerpo = opts && opts.body ? JSON.parse(opts.body) : null;
    llamadas.push({ url, metodo, cuerpo });
    const propia = respuestas(url, metodo, cuerpo);
    if (propia instanceof Error) throw propia;
    if (propia !== undefined && !(metodo === 'GET' && /^\/admin\/quote-requests\?/.test(url))) return propia;
    if (metodo === 'GET' && /^\/admin\/quote-requests\?/.test(url)) return SOLICITUDES;
    // El {Negocio} de P61 es el de la página del cliente (`merchantNegocio`), no el nombre comercial.
    if (metodo === 'GET' && url === '/admin/me') return { merchantName: 'Nombre comercial', merchantNegocio: NEGOCIO };
    return {};
  };
  const abiertas = [];
  banco.ctx.open = () => { const v = { closed: false, opener: {}, location: { href: '' }, close() { v.closed = true; } }; abiertas.push(v); return v; };
  const copiados = [];
  banco.ctx.navigator.clipboard = { writeText: async (t) => { copiados.push(t); } };
  const r = await pintarVista(banco, 'renderQuoteRequestsView');
  assert.equal(r.error, null, `🔴 SUELO: Solicitudes no monta (${r.error && r.error.message})`);
  const doc = banco.ctx.document;
  const ticks = async () => { for (let i = 0; i < 30; i++) await new Promise((res) => setImmediate(res)); };
  await ticks();
  const textos = () => todos(doc.body).map((n) => String(n.textContent || '').trim()).filter(Boolean);
  const boton = (t, dentro = doc.body) => [...dentro.querySelectorAll('button')].find((b) => String(b.textContent).trim() === t) || null;
  const tarjeta = (id) => doc.body.querySelector(`[data-solicitud="${id}"]`);
  return { banco, doc, llamadas, abiertas, copiados, ticks, textos, boton, tarjeta, contenedor: r.contenedor };
}
const errorDeApi = (status, data) => Object.assign(new Error(`API ${status}`), { status, data });

test('SCRUM-2063 ④ · la tarjeta: urgente con su motivo, fotos, visita y días esperando (P50-P55)', async () => {
  const p = await montarPanel();
  const t1 = p.tarjeta(31);
  assert.ok(t1, '🔴 CIEGO: la tarjeta no lleva `data-solicitud`');
  const de = (t) => todos(t).map((n) => String(n.textContent || '').trim());
  assert.ok(de(t1).includes(P[50]), 'P50');
  assert.ok(de(t1).includes(con(P[51], { motivo: 'sale agua' })), 'P51');
  assert.ok(de(t1).includes('📷 3 fotos'), 'P52 cuenta solo las fotos (el audio no)');
  assert.ok(de(t1).includes('Visita: 12–15 ene'), 'P53, ventana');
  assert.ok(de(t1).includes('Esperando 5 días'), 'P55');

  const t2 = p.tarjeta(32);
  assert.ok(!de(t2).includes(P[50]), 'urgente = false no lleva la marca');
  assert.ok(de(t2).includes('📷 1 foto'), 'P52 en singular');
  assert.ok(de(t2).includes('Visita: 12 ene'), 'P53, un día');
  assert.ok(de(t2).includes('Esperando 1 día'), 'P55 en singular');

  const t3 = p.tarjeta(33);
  assert.ok(de(t3).includes('Sin fecha'), 'P54');
  assert.ok(de(t3).includes('Esperando desde hoy'), 'P55 con 0');
  assert.ok(!de(t3).some((x) => x.startsWith('📷')), 'sin fotos no hay línea de fotos');
});

test('SCRUM-2063 ④ · apuntar, la fecha y el enlace son SOLO de admin; el técnico ve la tarjeta igual', async () => {
  const admin = await montarPanel();
  assert.ok(admin.boton(P[30]), 'P30 para el admin');
  assert.ok(admin.boton(P[57], admin.tarjeta(31)), 'P57 con fecha');
  assert.ok(admin.boton(P[56], admin.tarjeta(33)), 'P56 sin fecha');
  assert.ok(admin.boton(P[58], admin.tarjeta(31)), 'P58 con móvil');
  assert.ok(admin.boton(P[58], admin.tarjeta(33)), 'P58 sin móvil pero con teléfono: WhatsApp va al teléfono, como en Clientes');
  assert.ok(admin.boton(P[59], admin.tarjeta(32)) && !admin.boton(P[58], admin.tarjeta(32)), 'P59 sin ningún número');

  const tec = await montarPanel({ rol: 'tecnico' });
  for (const n of [30, 56, 57, 58, 59]) assert.ok(!tec.boton(P[n]), `P${n} no es para el técnico`);
  assert.ok(tec.textos().includes(P[50]), 'el técnico ve la marca de urgente');
});

test('SCRUM-2063 ④ · «Apuntar en espera»: valida con P43-P47 y manda lo que la ruta lee', async () => {
  let creada = null;
  const p = await montarPanel({
    respuestas: (url, metodo, cuerpo) => {
      if (metodo === 'POST' && url === '/admin/quote-requests') { creada = cuerpo; return { id: 99, customer: { name: cuerpo.nombre }, clienteReutilizado: false }; }
      return undefined;
    },
  });
  p.boton(P[30]).click();
  await p.ticks();
  const modal = [...p.doc.querySelectorAll('.modal-overlay')].pop();
  assert.ok(modal, '🔴 CIEGO: no abre el modal');
  const de = () => todos(modal).map((n) => String(n.textContent || '').trim());
  for (const n of [31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42]) assert.ok(de().includes(P[n]), `P${n} en el modal`);

  const campo = (id) => modal.querySelector('#' + id);
  const apuntar = p.boton(P[41], modal);
  const aviso = () => String(campo('qr-espera-aviso').textContent);
  apuntar.click(); await p.ticks();
  assert.equal(aviso(), P[43]);
  campo('qr-espera-nombre').value = 'Dani';
  apuntar.click(); await p.ticks();
  assert.equal(aviso(), P[44]);
  campo('qr-espera-movil').value = '+34 010 000 004';
  apuntar.click(); await p.ticks();
  assert.equal(aviso(), P[45]);
  campo('qr-espera-que').value = 'Cambiar el termo';
  apuntar.click(); await p.ticks();
  assert.equal(aviso(), P[46], 'sin fechas ni «Aún sin fecha»');
  campo('qr-espera-desde').value = '2027-01-15';
  apuntar.click(); await p.ticks();
  assert.equal(aviso(), P[46], 'una fecha sin la otra');
  campo('qr-espera-hasta').value = '2027-01-12';
  apuntar.click(); await p.ticks();
  assert.equal(aviso(), P[47]);
  assert.equal(creada, null, 'nada sale mientras falte algo');

  campo('qr-espera-hasta').value = '2027-01-16';
  campo('qr-espera-zona').value = 'Chamberí';
  campo('qr-espera-baja').checked = true;
  apuntar.click(); await p.ticks();
  assert.deepEqual(creada, { nombre: 'Dani', movil: '+34 010 000 004', descripcion: 'Cambiar el termo', zona: 'Chamberí', waOptOut: true, visitaDesde: '2027-01-15', visitaHasta: '2027-01-16' });
  assert.ok(p.textos().includes(P[48]), 'P48');
});

test('SCRUM-2063 ④ · «Apuntar en espera»: «Aún sin fecha», el cliente que ya existía (P49) y los rechazos del servidor', async () => {
  let creada = null;
  let respuesta = { id: 99, customer: { name: 'Ana' }, clienteReutilizado: true };
  const p = await montarPanel({ respuestas: (url, metodo, cuerpo) => (metodo === 'POST' && url === '/admin/quote-requests' ? (creada = cuerpo, respuesta) : undefined) });
  p.boton(P[30]).click(); await p.ticks();
  let modal = [...p.doc.querySelectorAll('.modal-overlay')].pop();
  let campo = (id) => modal.querySelector('#' + id);
  campo('qr-espera-nombre').value = 'Ana';
  campo('qr-espera-movil').value = '010000001';
  campo('qr-espera-que').value = 'Otra cosa';
  campo('qr-espera-sin-fecha').checked = true;
  campo('qr-espera-sin-fecha').disparar('change');
  p.boton(P[41], modal).click(); await p.ticks();
  assert.deepEqual(creada, { nombre: 'Ana', movil: '010000001', descripcion: 'Otra cosa', waOptOut: false });
  assert.ok(p.textos().includes(con(P[49], { nombre: 'Ana' })), 'P49 con el nombre de la ficha');

  respuesta = errorDeApi(400, { error: 'movil_no_valido' });
  p.boton(P[30]).click(); await p.ticks();
  modal = [...p.doc.querySelectorAll('.modal-overlay')].pop();
  campo = (id) => modal.querySelector('#' + id);
  campo('qr-espera-nombre').value = 'Eva';
  campo('qr-espera-movil').value = '12';
  campo('qr-espera-que').value = 'x';
  campo('qr-espera-sin-fecha').checked = true;
  p.boton(P[41], modal).click(); await p.ticks();
  assert.equal(String(campo('qr-espera-aviso').textContent), P[44], 'un móvil que no vale se pide otra vez con P44');
});

test('SCRUM-2063 ④ · «Poner fecha» / «Cambiar fecha» mandan la ventana por el PATCH', async () => {
  const patches = [];
  const p = await montarPanel({ respuestas: (url, metodo, cuerpo) => (metodo === 'PATCH' ? (patches.push({ url, cuerpo }), {}) : undefined) });
  p.boton(P[56], p.tarjeta(33)).click(); await p.ticks();
  let modal = [...p.doc.querySelectorAll('.modal-overlay')].pop();
  assert.ok(modal, '🔴 CIEGO: «Poner fecha» no abre nada');
  let campo = (id) => modal.querySelector('#' + id);
  campo('qr-fecha-desde').value = '2027-02-01';
  p.boton(P[56], modal).click(); await p.ticks();
  assert.equal(String(campo('qr-fecha-aviso').textContent), P[46]);
  campo('qr-fecha-hasta').value = '2027-02-03';
  p.boton(P[56], modal).click(); await p.ticks();
  assert.deepEqual(patches.pop(), { url: '/admin/quote-requests/33', cuerpo: { visitaDesde: '2027-02-01', visitaHasta: '2027-02-03' } });

  p.boton(P[57], p.tarjeta(31)).click(); await p.ticks();
  modal = [...p.doc.querySelectorAll('.modal-overlay')].pop();
  campo = (id) => modal.querySelector('#' + id);
  assert.equal(campo('qr-fecha-desde').value, '2027-01-12', 'trae la fecha que tenía');
  campo('qr-fecha-sin-fecha').checked = true;
  campo('qr-fecha-sin-fecha').disparar('change');
  p.boton(P[57], modal).click(); await p.ticks();
  assert.deepEqual(patches.pop(), { url: '/admin/quote-requests/31', cuerpo: { visitaDesde: null, visitaHasta: null } }, '«Aún sin fecha» la borra');
});

test('SCRUM-2063 ④ · el enlace: wa.me al número del cliente con P61, o «Copiar enlace» (P60); YaQu no envía', async () => {
  const URL_ESPERA = `https://yaqu.app/espera/${LLAVE}`;
  const p = await montarPanel({ respuestas: (url, metodo) => (metodo === 'POST' && /\/enlace-espera$/.test(url) ? { url: URL_ESPERA } : undefined) });
  p.boton(P[58], p.tarjeta(31)).click(); await p.ticks();
  const pedido = p.llamadas.find((l) => l.url === '/admin/quote-requests/31/enlace-espera');
  assert.ok(pedido && pedido.metodo === 'POST', 'pide el enlace de ESA solicitud');
  assert.equal(p.abiertas.length, 1, 'abre UNA ventana, en el mismo toque');
  const texto = con(P[61], { nombre: 'Ana', Negocio: NEGOCIO, enlace: URL_ESPERA });
  assert.equal(p.abiertas[0].location.href, `https://wa.me/34010000001?text=${encodeURIComponent(texto)}`, 'wa.me con P61 ya escrito');
  assert.equal(p.abiertas[0].opener, null, 'la ventana no puede tocar el panel');
  assert.ok(!p.llamadas.some((l) => /whatsapp|send|enviar/i.test(l.url)), 'YaQu no envía nada');

  p.boton(P[59], p.tarjeta(32)).click(); await p.ticks();
  assert.deepEqual(p.copiados, [URL_ESPERA], 'copia el enlace');
  assert.ok(p.textos().includes(P[60]), 'P60');
});
