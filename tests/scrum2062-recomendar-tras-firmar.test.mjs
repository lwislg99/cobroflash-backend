// SCRUM-2062 · «RECOMENDAR A {Negocio}» TRAS FIRMAR (mejora 1 de 3, MVP recortado).
//
// Decisión del fundador (14-dic, tarjeta mejoras-3-decidir): ENCENDIDO por defecto, con una casilla en
// Ajustes para quitarlo, y un detalle opcional que escribe el profesional. Lo que se prueba aquí, sobre la
// ruta REAL (`quoteDecisionLandingRouter`) con `prisma` sustituido y el HTML que sale de verdad:
//   1. sin tocar nada, tras firmar sale «Recomendar a {Negocio}» y no el «Compartir» de siempre;
//   2. con la casilla quitada (`mostrar: false`) vuelve el «Compartir por WhatsApp» de antes, idéntico;
//   3. el mensaje lleva el contacto del profesional: su página pública (`?src=rec`) si está activa, y si
//      no, su `wa.me`; sin ninguno de los dos, no hay botón de recomendar;
//   4. «Ya aceptaste…» enseña el botón DEBAJO de su texto N3, que no cambia;
//   5. mirar la página no escribe nada en la base, y pulsar el botón tampoco: es un enlace, el guion no
//      avisa a ningún servidor;
//   6. la escritura de la casilla toca SOLO su clave de `merchants.flags`, del merchant que pide.
import test from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../dist/core/db/prisma.js';
import { BASE_URL } from '../dist/core/config/env.js';
import { quoteDecisionLandingRouter } from '../dist/modules/system/app/routes/quoteDecisionLanding.routes.js';
import { PRESUPUESTO_FIRMA_JS } from '../dist/modules/system/app/routes/quoteDecisionNavegador.js';
// La clave guardada en `merchants.flags` es un CONTRATO con las filas que ya existen: va en literal, no
// importada, para que renombrarla en el código salga rojo aquí (y porque el módulo ya no la exporta: SCRUM-411).
const CLAVE_RECOMENDAR = 'RECOMENDAR_TRAS_FIRMAR';
import {
  DETALLE_MAX, preferenciaDeRecomendar, guardarPreferenciaDeRecomendar,
} from '../dist/modules/system/domain/recomendarTrasFirmar.js';

const TOKEN = 'abcdef0123456789abcdef0123456789';
const NEGOCIO = 'Fontanería Ruiz';
const TELEFONO = '+34 600 11 22 33';
const DIGITOS = '34600112233';
const SHARE_DE_SIEMPRE = `https://wa.me/?text=${encodeURIComponent(`✅ He aceptado mi presupuesto con ${NEGOCIO}. ¡Gracias!`)}`;
const N3_ACEPTADO = 'El profesional te informará de los siguientes pasos.';

const merchant = (o = {}) => ({
  id: 4242, email: 'taller@ejemplo.es', flags: null, name: NEGOCIO, legalName: null, logoUrl: null,
  address: null, country: 'ES', brandColor: null, brandAccentColor: null, whatsappPhone: TELEFONO,
  timezone: 'Europe/Madrid', slug: 'fontaneria-ruiz', clausulasPresupuesto: null, llevaLibrosPorSii: null, ...o,
});
const presupuesto = (m, o = {}) => ({
  id: 9, quoteNumber: 1, currency: 'EUR', total: 121, status: 'sent',
  createdAt: new Date('2026-12-10T10:00:00Z'), validUntil: null, paymentTerms: 'FULL',
  customBillingPlan: null, discountGlobalAmount: null, acceptedAt: null, rejectedAt: null,
  merchant: m, customer: { name: 'Cliente' },
  lines: [{ concept: 'Cambio de grifo', qty: 1, price: 100, tax: 0.21 }], ...o,
});

// Toda escritura posible, contada. Si la página escribe algo, aparece aquí.
const METODOS_QUE_ESCRIBEN = ['create', 'createMany', 'update', 'updateMany', 'upsert', 'delete', 'deleteMany'];
const MODELOS = ['quote', 'merchant', 'customer', 'customerEvent', 'auditLog'];

async function pagina(m, o = {}) {
  const escrituras = [];
  const restaurar = [];
  const sustituir = (obj, clave, fn) => {
    if (!obj) return;
    const antes = obj[clave];
    obj[clave] = fn;
    restaurar.push(() => { obj[clave] = antes; });
  };
  sustituir(prisma.quote, 'findUnique', async () => presupuesto(m, o));
  sustituir(prisma.quote, 'count', async () => 0); // SCRUM-1302p · ninguna versión más reciente
  for (const modelo of MODELOS) {
    for (const metodo of METODOS_QUE_ESCRIBEN) {
      if (prisma[modelo]) sustituir(prisma[modelo], metodo, async () => { escrituras.push(`${modelo}.${metodo}`); return {}; });
    }
  }
  for (const crudo of ['$executeRaw', '$executeRawUnsafe']) {
    sustituir(prisma, crudo, async () => { escrituras.push(crudo); return 0; });
  }
  const capa = quoteDecisionLandingRouter.stack.find((l) => l.route?.path?.includes?.('/quote/:token'));
  assert.ok(capa, 'no encuentro la ruta GET /quote/:token');
  let status = 200;
  let html = '';
  const res = {
    setHeader() { return res; },
    status(c) { status = c; return res; },
    send(b) { html = String(b); return res; },
    redirect() { return res; },
  };
  try {
    await capa.route.stack[0].handle({ params: { token: TOKEN }, query: {}, headers: {} }, res);
  } finally {
    restaurar.reverse().forEach((f) => f());
  }
  return { status, html, escrituras };
}

/** El bloque de datos que lee el guion de la firma (lo que pinta el éxito tras aceptar). */
function datos(html) {
  const m = html.match(/<script type="application\/json" id="presupuesto-firma-datos"[^>]*>([\s\S]*?)<\/script>/);
  assert.ok(m, 'sin el bloque de datos no hay pantalla de éxito que mirar');
  return JSON.parse(m[1]);
}
const mensajeDe = (url) => decodeURIComponent(url.replace('https://wa.me/?text=', ''));

test('SCRUM-2062 · SUELO: la página de firma se monta con sus datos', async () => {
  const { status, html } = await pagina(merchant());
  assert.equal(status, 200);
  const d = datos(html);
  assert.ok(d.decisionUrl && d.textos && d.compartirUrl, 'control: la página trae su bloque de datos');
});

test('SCRUM-2062 · por DEFECTO (flags vacíos), tras firmar sale «Recomendar a {Negocio}»', async () => {
  for (const flags of [null, {}, { OTRA_COSA: true }]) {
    const d = datos((await pagina(merchant({ flags }))).html);
    assert.equal(d.textos.compartir, `Recomendar a ${NEGOCIO}`, `con flags=${JSON.stringify(flags)}`);
    assert.equal(d.textos.compartirSub, 'Pásale su contacto a un amigo o vecino por WhatsApp.');
    assert.notEqual(d.compartirUrl, SHARE_DE_SIEMPRE, 'el «Compartir» de siempre no debe salir por defecto');
    assert.ok(d.compartirUrl.startsWith('https://wa.me/?text='), 'abre el WhatsApp del CLIENTE con el mensaje');
  }
});

test('SCRUM-2062 · la casilla QUITADA devuelve el «Compartir por WhatsApp» de antes, idéntico', async () => {
  const d = datos((await pagina(merchant({ flags: { [CLAVE_RECOMENDAR]: { mostrar: false, detalle: 'algo' } } }))).html);
  assert.equal(d.compartirUrl, SHARE_DE_SIEMPRE);
  assert.equal(d.textos.compartir, 'Compartir por WhatsApp');
  assert.equal(d.textos.compartirSub, null);
});

test('SCRUM-2062 · perfil público APAGADO: el mensaje lleva el wa.me del profesional (solo dígitos)', async () => {
  const d = datos((await pagina(merchant())).html);
  const msg = mensajeDe(d.compartirUrl);
  assert.equal(msg, `Te paso el contacto de ${NEGOCIO}, me acaba de hacer un presupuesto. Escríbele aquí: https://wa.me/${DIGITOS}`);
  assert.ok(!msg.includes('/p/'), 'con el perfil apagado no se manda a una página que da 404');
});

test('SCRUM-2062 · perfil público ENCENDIDO: el mensaje lleva su página con ?src=rec', async () => {
  const d = datos((await pagina(merchant({ flags: { PUBLIC_PROFILE_ENABLED: true } }))).html);
  const msg = mensajeDe(d.compartirUrl);
  const perfil = `${BASE_URL.replace(/\/+$/, '')}/p/fontaneria-ruiz?src=rec`;
  assert.ok(msg.endsWith(`Escríbele aquí: ${perfil}`), msg);
  // Encendido pero sin dirección elegida → no hay página que pasar: va el wa.me.
  const sinSlug = mensajeDe(datos((await pagina(merchant({ slug: null, flags: { PUBLIC_PROFILE_ENABLED: true } }))).html).compartirUrl);
  assert.ok(sinSlug.endsWith(`https://wa.me/${DIGITOS}`), sinSlug);
});

test('SCRUM-2062 · sin perfil y sin teléfono no hay contacto que pasar: se queda el «Compartir» de antes', async () => {
  const d = datos((await pagina(merchant({ whatsappPhone: null }))).html);
  assert.equal(d.compartirUrl, SHARE_DE_SIEMPRE);
  assert.equal(d.textos.compartir, 'Compartir por WhatsApp');
});

test('SCRUM-2062 · el DETALLE del profesional va en el mensaje, a su nombre y tal cual', async () => {
  const detalle = 'Si vienes de parte de un cliente, el desplazamiento no se cobra.';
  const d = datos((await pagina(merchant({ flags: { [CLAVE_RECOMENDAR]: { mostrar: true, detalle } } }))).html);
  const msg = mensajeDe(d.compartirUrl);
  assert.ok(msg.endsWith(`\n\n${NEGOCIO} dice: “${detalle}”`), msg);
  // Y el nombre del CLIENTE no viaja (decisión: no).
  assert.ok(!msg.includes('Cliente'), 'el mensaje no lleva el nombre del cliente final');
});

test('SCRUM-2062 · un detalle con <script>, & y # va CODIFICADO en la URL y no rompe ni el enlace ni la página', async () => {
  const detalle = '<script>alert(1)</script> & 10 % #descuento?x=1';
  for (const o of [{}, { status: 'accepted', acceptedAt: new Date() }]) {
    const { html } = await pagina(merchant({ flags: { [CLAVE_RECOMENDAR]: { detalle } } }), o);
    assert.doesNotMatch(html, /<script[^>]*>alert\(1\)/, 'el detalle no entra crudo en la página');
    // La URL: ni «#» ni «&» ni «<» sin codificar después de `?text=` (un # cortaría el mensaje).
    const url = o.status
      ? html.slice(html.indexOf('class="btn-share btn-recomendar"')).match(/href="([^"]+)"/)[1].replace(/&amp;/g, '&')
      : datos(html).compartirUrl;
    const texto = url.slice('https://wa.me/?text='.length);
    for (const c of ['#', '&', '<', ' ']) assert.ok(!texto.includes(c), `«${c}» sin codificar en ${url}`);
    assert.ok(mensajeDe(url).endsWith(`${NEGOCIO} dice: “${detalle}”`), 'y decodificado, el detalle llega entero');
  }
});

test('SCRUM-2062 · cotización (LATAM): «una cotización», no «un cotización»', async () => {
  const d = datos((await pagina(merchant({ country: 'MX' }))).html);
  assert.ok(mensajeDe(d.compartirUrl).includes('me acaba de hacer una cotización.'));
});

test('SCRUM-2062 · «Ya aceptaste…»: el botón va DEBAJO del texto N3, que no cambia', async () => {
  const aceptado = { status: 'accepted', acceptedAt: new Date('2026-12-12T10:00:00Z') };
  const { html } = await pagina(merchant(), aceptado);
  assert.ok(html.includes('Ya aceptaste este presupuesto el 12 de diciembre de 2026.'), 'control: texto N3 de aceptado');
  assert.ok(html.includes(N3_ACEPTADO), 'el texto N3 firmado sigue entero');
  const iTexto = html.indexOf(N3_ACEPTADO);
  const iBoton = html.indexOf('class="btn-share btn-recomendar"');
  assert.ok(iBoton > iTexto, 'el botón va debajo del texto firmado');
  assert.ok(html.includes(`>Recomendar a ${NEGOCIO}</a>`));
  assert.match(html, /<p class="recomendar-sub"[^>]*>Pásale su contacto a un amigo o vecino por WhatsApp\.<\/p>/);
  const href = html.slice(iBoton).match(/href="([^"]+)"/)[1].replace(/&amp;/g, '&');
  assert.ok(mensajeDe(href).endsWith(`https://wa.me/${DIGITOS}`));
  // Con la casilla quitada, la pantalla queda como antes: sin botón.
  const quitado = await pagina(merchant({ flags: { [CLAVE_RECOMENDAR]: { mostrar: false } } }), aceptado);
  assert.ok(quitado.html.includes(N3_ACEPTADO), 'control: la pantalla se monta');
  assert.ok(!quitado.html.includes('btn-recomendar'), 'con la casilla quitada no hay botón');
});

test('SCRUM-2062 · el nombre del negocio se ESCAPA en «Ya aceptaste…» (lo escribe el merchant)', async () => {
  const { html } = await pagina(merchant({ name: 'Taller <b>X</b>' }), { status: 'accepted', acceptedAt: new Date() });
  assert.doesNotMatch(html, /<b[^>]*>X<\/b>/, 'un nombre con HTML no entra crudo en la página');
  assert.ok(html.includes('Recomendar a Taller &lt;b&gt;X&lt;/b&gt;'));
});

test('SCRUM-2062 · mirar la página NO escribe nada en la base (firmar pendiente y ya aceptado)', async () => {
  for (const o of [{}, { status: 'accepted', acceptedAt: new Date() }]) {
    const { escrituras, html } = await pagina(merchant({ flags: { PUBLIC_PROFILE_ENABLED: true } }), o);
    assert.ok(html.includes('Recomendar a'), 'control: el botón está en la página medida');
    assert.deepEqual(escrituras, [], `la página escribió: ${escrituras.join(', ')}`);
  }
});

test('SCRUM-2062 · pulsar «Recomendar» no avisa a ningún servidor: el guion solo hace el POST de firmar', () => {
  const fetches = PRESUPUESTO_FIRMA_JS.match(/\bfetch\(/g) || [];
  assert.equal(fetches.length, 1, 'el único fetch del guion es el de firmar');
  assert.ok(/fetch\(D\.decisionUrl/.test(PRESUPUESTO_FIRMA_JS), 'control: ese fetch es el de la decisión');
  for (const via of ['sendBeacon', 'XMLHttpRequest', 'navigator.', 'new Image']) {
    assert.ok(!PRESUPUESTO_FIRMA_JS.includes(via), `el guion no debe usar ${via}`);
  }
  // Y el botón es un enlace sin manejador: se asigna su href y nada más.
  assert.ok(/a\.href=D\.compartirUrl/.test(PRESUPUESTO_FIRMA_JS));
  assert.ok(!/\ba\.addEventListener\(/.test(PRESUPUESTO_FIRMA_JS), 'el enlace de recomendar no lleva manejador');
});

test('SCRUM-2062 · la preferencia: ausente = mostrar; solo `mostrar:false` la quita; el detalle se recorta', () => {
  assert.deepEqual(preferenciaDeRecomendar(null), { mostrar: true, detalle: null });
  assert.deepEqual(preferenciaDeRecomendar({ [CLAVE_RECOMENDAR]: 'raro' }), { mostrar: true, detalle: null });
  assert.deepEqual(preferenciaDeRecomendar({ [CLAVE_RECOMENDAR]: { mostrar: false } }), { mostrar: false, detalle: null });
  assert.deepEqual(preferenciaDeRecomendar({ [CLAVE_RECOMENDAR]: { mostrar: 0 } }), { mostrar: true, detalle: null });
  // El tope lo pone el SERVIDOR, y es 140 (firmado por el orquestador, c.23618).
  assert.equal(DETALLE_MAX, 140);
  const largo = 'x'.repeat(190);
  assert.equal(preferenciaDeRecomendar({ [CLAVE_RECOMENDAR]: { detalle: largo } }).detalle.length, 140);
  assert.equal(preferenciaDeRecomendar({ [CLAVE_RECOMENDAR]: { detalle: '  dos\n líneas  ' } }).detalle, 'dos líneas');
});

test('SCRUM-2062 · Ajustes: la tarjeta pinta con textContent (nunca innerHTML) y guarda por su ruta', async () => {
  const { readFileSync } = await import('node:fs');
  const ts = (await import('typescript')).default;
  const fuente = readFileSync(new URL('../public/dashboard/js/settingsView.js', import.meta.url), 'utf8');
  const sf = ts.createSourceFile('settingsView.js', fuente, ts.ScriptTarget.Latest, true);
  let funcion = null;
  const recorrer = (n) => {
    if (ts.isFunctionDeclaration(n) && n.name?.text === 'renderRecomendarCard') funcion = n;
    n.forEachChild(recorrer);
  };
  recorrer(sf);
  assert.ok(funcion, 'no encuentro renderRecomendarCard en settingsView.js');
  const cuerpo = funcion.body.getText(sf);
  // Por AST, no por texto: un comentario que diga «sin innerHTML» no es un uso (A23 nº 2).
  const accesos = { textContent: 0, innerHTML: 0, outerHTML: 0, insertAdjacentHTML: 0 };
  const contar = (n) => {
    if (ts.isPropertyAccessExpression(n) && n.name.text in accesos) accesos[n.name.text]++;
    n.forEachChild(contar);
  };
  contar(funcion.body);
  assert.ok(accesos.textContent >= 5, `control: la tarjeta pinta texto con textContent (${accesos.textContent})`);
  for (const via of ['innerHTML', 'outerHTML', 'insertAdjacentHTML']) {
    assert.equal(accesos[via], 0, `el detalle lo escribe el profesional: nada por ${via}`);
  }
  assert.ok(cuerpo.includes("'/admin/merchant/recomendacion'") && cuerpo.includes("method: 'PUT'"), 'guarda por su ruta');
  assert.ok(/casilla\.checked = pref\.mostrar !== false/.test(cuerpo), 'la casilla nace marcada salvo `mostrar:false`');
  // La ruta existe en el servidor, solo para el jefe.
  const app = readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8');
  assert.ok(app.includes("app.put('/admin/merchant/recomendacion', requireRole('admin'),"), 'la ruta de la casilla es solo del jefe');
});

test('SCRUM-2062 · guardar la casilla toca SOLO su clave, del merchant que pide, en una sentencia', async () => {
  const llamadas = [];
  const db = { $executeRaw: async (trozos, ...valores) => { llamadas.push({ sql: trozos.join('?'), valores }); return 1; } };
  const g = await guardarPreferenciaDeRecomendar(db, 77, { mostrar: false, detalle: '  10 % en mano de obra  ' });
  assert.deepEqual(g, { mostrar: false, detalle: '10 % en mano de obra' });
  assert.equal(llamadas.length, 1, 'una sola sentencia');
  const { sql, valores } = llamadas[0];
  assert.match(sql, /UPDATE merchants/);
  assert.match(sql, /jsonb_set\(/);
  assert.match(sql, /WHERE id = \?::int\s*$/);
  assert.deepEqual(valores[0], [CLAVE_RECOMENDAR], 'la ruta de jsonb_set es SOLO la clave de recomendar');
  assert.deepEqual(JSON.parse(valores[1]), { mostrar: false, detalle: '10 % en mano de obra' });
  assert.equal(valores[2], 77, 'filtra por el merchant que pide (regla 2)');
});
