// tests/scrum2102-sin-facturas-no-cobra.test.mjs — SCRUM-2102
//
// Un negocio de España con las facturas APAGADAS envía un presupuesto y su cliente lo firma: no nace
// ninguna factura, ni ningún cobro, ni nadie le pide dinero (regla 24). Entero y por HTTP, con la app
// compilada y Postgres de verdad.
//
// Lo que añade a lo que ya había (`scrum2049` recorre enviar → firmar; `scrum1027` lee las puertas por AST):
//   · el interruptor se apaga COMO SE APAGA EN PRODUCCIÓN: encendido en el servidor y apagado en el negocio
//     (`merchants.flags`). Un negocio sin nada escrito, que es lo que prueba `scrum2049`, allí factura;
//   · con todas las condiciones de cobro y con IBAN y Bizum puestos, que es cuando habría qué pedir;
//   · lo de después de firmar: trabajo terminado, parte y albarán firmados;
//   · el CONTROL: el mismo recorrido con las facturas encendidas crea la factura, el cobro y el mensaje de
//     pago. Sin él, «no hay nada» podría querer decir «no he mirado donde sale».
//
// Regla 38: sólo LEE el camino de emisión. WhatsApp en dry-run, correo a fichero, y se corta toda salida.
import './_staging-db.mjs'; // SCRUM-60: fail-closed anti-prod
import { URL_BANCO } from './_banco-libro.mjs'; // asigna DATABASE_URL antes de cualquier dist/
import { cortarSalida } from './_sin-salida.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import zlib from 'node:zlib';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113
import { telefonoPorReloj } from './_telefono-por-reloj.mjs';
import { lineasDePdf } from './_texto-del-pdf.mjs';

const ENABLED = URL_BANCO !== '';

// ── ENTORNO: todo ANTES de cargar dist/ ─────────────────────────────────────────────────────────
process.env.WHATSAPP_DRY_RUN = '1';
process.env.INVOICING_ES_ENABLED = 'true'; // como producción: encendido en el servidor
process.env.BIZUM_MANUAL_ENABLED = 'true'; // que haya una vía de cobro abierta que ofrecer
delete process.env.RESEND_API_KEY;
delete process.env.SMTP_URL;

const pedir = (url, { method = 'GET', headers = {}, body } = {}) => new Promise((ok, mal) => {
  const u = new URL(url);
  const cabeceras = { ...headers };
  const cuerpo = body === undefined ? undefined : JSON.stringify(body);
  if (cuerpo !== undefined) { cabeceras['content-type'] = 'application/json'; cabeceras['content-length'] = Buffer.byteLength(cuerpo); }
  const req = http.request({ host: u.hostname, port: u.port, path: u.pathname + u.search, method, headers: cabeceras, agent: false }, (r) => {
    const trozos = [];
    r.on('data', (t) => { trozos.push(t); });
    r.on('end', () => {
      const bytes = Buffer.concat(trozos);
      const texto = bytes.toString('utf8');
      let json = null;
      try { json = JSON.parse(texto); } catch { /* no es JSON */ }
      ok({ status: r.statusCode, cookie: [].concat(r.headers['set-cookie'] || []).join(';'), json, texto, bytes });
    });
  });
  req.on('error', mal);
  req.end(cuerpo);
});

/** Un PNG con un trazo en diagonal: el servidor rechaza la firma en blanco. */
function firmaConTrazo() {
  const w = 60; const h = 30;
  const crudo = Buffer.alloc(h * (1 + w * 4));
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    if (Math.abs(x - y * 2) <= 2) crudo[y * (1 + w * 4) + 1 + x * 4 + 3] = 255;
  }
  const trozo = (tipo, datos) => {
    const t = Buffer.concat([Buffer.from(tipo), datos]);
    const largo = Buffer.alloc(4); largo.writeUInt32BE(datos.length);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(t));
    return Buffer.concat([largo, t, crc]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const png = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), trozo('IHDR', ihdr), trozo('IDAT', zlib.deflateSync(crudo)), trozo('IEND', Buffer.alloc(0))]);
  return `data:image/png;base64,${png.toString('base64')}`;
}

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
async function esperarA(fn, que) {
  for (let i = 0; i < 250; i += 1) { const v = await fn(); if (v) return v; await dormir(20); }
  return assert.fail(`no llegó en 5 s: ${que}`);
}

let entorno = null;
async function arrancar() {
  if (entorno) return entorno;
  const corte = cortarSalida();
  await corte.controlPositivo();
  // La petición de pago crea su cobro llamándose a sí misma por HTTP (`BASE_URL/charges`): sin la
  // dirección de ESTE servidor el control no llegaría a crear cobro ni mensaje.
  const puerto = await new Promise((ok) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); });
  });
  const base = `http://127.0.0.1:${puerto}`;
  process.env.PUBLIC_BASE_URL = base;
  const { prisma } = await import('../dist/core/db/prisma.js');
  const { app } = await import('../dist/app.js');
  const { outboxDir } = await import('../dist/core/storage/dirs.js');
  const server = app.listen(puerto, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const buzon = [];
  globalThis.__waDryRunOutbox = buzon;
  entorno = { corte, prisma, server, base, outboxDir, buzon };
  return entorno;
}
after(async () => {
  if (!entorno) return;
  const ajenos = entorno.corte.ajenos();
  entorno.corte.restaurar();
  delete globalThis.__waDryRunOutbox;
  await new Promise((r) => entorno.server.close(r));
  await entorno.prisma.$disconnect();
  assert.deepEqual(ajenos, [], '🔴 el test INTENTÓ salir de esta máquina');
});

// Lo mismo en los dos negocios salvo el interruptor: con IBAN, Bizum y NIF, o sea, con qué cobrar.
const NEGOCIO = {
  country: 'ES', taxId: 'B12345678', legalName: 'Instalaciones 2102 SL', defaultCurrency: 'EUR',
  llevaLibrosPorSii: false, iban: 'ES9121000418450200051332', bizumPhone: '+34600111222',
};
const APAGADAS = { ...NEGOCIO, flags: { INVOICING_ES_ENABLED: false } };
const ENCENDIDAS = { ...NEGOCIO, flags: { INVOICING_ES_ENABLED: true } };

let turno = 0; // sólo para que no se repita el correo
async function conNegocio(datos, fn) {
  const e = await arrancar();
  const stamp = Date.now();
  turno += 1;
  const movil = telefonoPorReloj(1, stamp);
  const telPro = telefonoPorReloj(2, stamp);
  e.buzon.length = 0;
  await withMerchant(e.prisma, {
    name: 'QA 2102', email: `qa-2102-${stamp}-${turno}@test.local`, whatsappPhone: telPro,
    planExpiresAt: new Date(Date.now() + 30 * 24 * 3600 * 1000), ...datos,
  }, async (merchant) => {
    const cliente = await e.prisma.customer.create({
      data: { merchantId: merchant.id, name: 'Ana 2102', phone: movil, email: `ana-${stamp}-${turno}@test.local` },
    });
    const token = `qa2102-${crypto.randomBytes(12).toString('hex')}`;
    await e.prisma.authSession.create({ data: { merchantId: merchant.id, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) } });
    const cookie = (await pedir(`${e.base}/auth/verify?token=${token}`)).cookie.split(';')[0];
    assert.ok(cookie.startsWith('pf_session='), 'no se obtuvo sesión');
    const post = (ruta, body = {}) => pedir(`${e.base}${ruta}`, { method: 'POST', headers: { cookie }, body });
    const patch = (ruta, body) => pedir(`${e.base}${ruta}`, { method: 'PATCH', headers: { cookie }, body });
    await fn({ ...e, merchant, cliente, movil, telPro, post, patch });
  });
}

/** El correo del presupuesto, tal como quedó en el fichero, en texto legible. */
function correoDe(outboxDir, quoteId) {
  const fichero = path.join(outboxDir, `quote-${quoteId}.eml`);
  const crudo = fs.readFileSync(fichero, 'utf8');
  fs.unlinkSync(fichero);
  const html = crudo.slice(crudo.indexOf('Content-Type: text/html'));
  const parte = html.slice(html.search(/\r?\n\r?\n/)).split(/\r?\n--/)[0];
  if (/base64/i.test(html.slice(0, 200))) return Buffer.from(parte, 'base64').toString('utf8');
  const bytes = parte.replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/g, (_, x) => String.fromCharCode(parseInt(x, 16)));
  return Buffer.from(bytes, 'latin1').toString('utf8');
}

/** Crear → WhatsApp + correo → abrir el enlace → firmar. Devuelve todo lo que el CLIENTE ha visto. */
async function enviarYFirmar(c, condiciones) {
  const creado = await c.post('/quote/create', {
    merchant_id: c.merchant.id, customer_id: c.cliente.id, currency: 'EUR',
    lines: [{ concept: 'Cuadro eléctrico', qty: 1, price: 100, tax: 0.21 }], ...condiciones,
  });
  assert.equal(creado.status, 201, `crear: ${creado.status} ${creado.texto.slice(0, 200)}`);
  const id = creado.json.id;
  const antes = c.buzon.length;
  const wa = await c.post(`/admin/quotes/${id}/send-whatsapp`);
  assert.equal(wa.json?.sent, true, `WhatsApp no salió: ${wa.texto.slice(0, 200)}`);
  assert.equal(c.buzon[antes].templateName, 'quote_decision_es');
  const mail = await c.post(`/admin/quotes/${id}/send-email`);
  assert.equal(mail.status, 200, `el correo no salió: ${mail.texto.slice(0, 200)}`);
  const correo = correoDe(c.outboxDir, id);
  assert.ok(correo.includes('Ver y firmar presupuesto'), 'SUELO: no se ha sabido leer el correo');

  const { decisionToken } = await c.prisma.quote.findUnique({ where: { id }, select: { decisionToken: true } });
  const pagina = await pedir(`${c.base}/pay/quote/${decisionToken}`);
  assert.ok(pagina.texto.includes('Cuadro eléctrico'), 'SUELO: la página no enseña el presupuesto');

  const d = await pedir(`${c.base}/quote/${decisionToken}/decision`, { method: 'POST', body: { decision: 'accept', signatureData: firmaConTrazo() } });
  assert.equal(d.status, 200, `firmar: ${d.status} ${d.texto.slice(0, 300)}`);
  const fila = await c.prisma.quote.findUnique({ where: { id }, select: { status: true, signatureUrl: true, evidenciaFirma: true } });
  assert.equal(fila.status, 'accepted');
  assert.ok(fila.signatureUrl && fila.evidenciaFirma, 'queda firmado y sellado');
  await esperarA(() => c.buzon.some((m) => m.to === c.telPro), 'el aviso al profesional');

  const despues = await pedir(`${c.base}/pay/quote/${decisionToken}`);
  const pdf = await pedir(`${c.base}/pay/quote/${decisionToken}/pdf`);
  assert.equal(pdf.status, 200, `el PDF: ${pdf.status}`);
  const leido = lineasDePdf(pdf.bytes);
  assert.ok(leido.ok, `SUELO: el PDF no se ha podido leer: ${leido.motivo}`);
  const textoPdf = leido.lineas.map((l) => l.texto).join('\n');
  assert.ok(textoPdf.replace(/\s/g, '').includes('Cuadroeléctrico'), 'SUELO: no se ha sabido leer el PDF');
  return { id, decision: d.json, correo, pagina: pagina.texto, despues: despues.texto, pdf: textoPdf };
}

/** Nada que cobrar en la base, y ningún mensaje al cliente que no sea `esperados`. */
async function nadaQueCobrar(c, esperados) {
  await dormir(400); // la petición de pago sale sin que la ruta la espere: se le da margen para aparecer
  const where = { merchantId: c.merchant.id };
  assert.equal(await c.prisma.invoice.count({ where }), 0, '🔴 se ha creado una factura con las facturas apagadas');
  assert.equal(await c.prisma.charge.count({ where }), 0, '🔴 se ha creado un cobro con las facturas apagadas');
  const alCliente = c.buzon.filter((m) => m.to === c.movil).map((m) => m.templateName ?? m.kind);
  assert.deepEqual(alCliente, esperados, '🔴 al cliente le ha llegado un mensaje de más');
  assert.ok(!JSON.stringify(c.buzon).includes('/pay/invoice/'), '🔴 ha salido un enlace de pago');
}

/** Ni enlace de pago ni datos para pagar. `iban` y `bizum` son los de ESTE negocio. */
function sinDondePagar(texto, donde) {
  const junto = texto.replace(/\s/g, '');
  for (const pista of ['/pay/invoice/', '/pay/card/', '/pay/bank/', '/pay/bizum/', NEGOCIO.iban, '600111222']) {
    assert.ok(!junto.includes(pista), `🔴 ${donde}: aparece «${pista}» con las facturas apagadas`);
  }
}

const CONDICIONES = [
  ['sin condiciones', {}],
  ['todo al aceptar', { paymentTerms: 'FULL_UPFRONT' }],
  ['mitad y mitad', { paymentTerms: 'FIFTY_FIFTY' }],
  ['señal 30/70', { customBillingPlan: [{ percentage: 0.3, label: 'Señal' }, { percentage: 0.7, label: 'Final' }] }],
];

test('SCRUM-2102 · facturas apagadas: el presupuesto se envía y se firma, y no nace factura, ni cobro, ni petición de dinero', { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable) · receta en docs/RUNBOOKS.md' }, async () => {
  for (const [nombre, condiciones] of CONDICIONES) {
    await conNegocio(APAGADAS, async (c) => {
      const v = await enviarYFirmar(c, condiciones);
      assert.equal(v.decision.invoice, null, `${nombre}: la respuesta trae factura`);
      assert.ok(!('facturaPendiente' in v.decision) && !('avisoFactura' in v.decision), `🔴 ${nombre}: le dice al cliente que su factura está en proceso`);
      await nadaQueCobrar(c, ['quote_decision_es']);
      for (const donde of ['correo', 'pagina', 'despues', 'pdf']) sinDondePagar(v[donde], `${nombre}, ${donde}`);
    });
  }
});

/** Del presupuesto firmado, su trabajo con un albarán con precios enviado a firmar; y la página que abre el cliente. */
async function albaranEnviado(c) {
  const job = await esperarA(() => c.prisma.job.findFirst({ where: { merchantId: c.merchant.id } }), 'el trabajo del presupuesto firmado');
  const alb = await c.post(`/admin/jobs/${job.id}/albaranes`, { modoValoracion: 'VALORADO', lineas: [{ concepto: 'Cuadro eléctrico', cantidad: 1, unidad: 'ud', precioUnitario: 100, tipoIva: 21 }] });
  assert.equal(alb.status, 201, `albarán: ${alb.status} ${alb.texto.slice(0, 300)}`);
  const albId = alb.json.id ?? alb.json.albaran?.id;
  const emi = await c.post(`/admin/albaranes/${albId}/emitir`);
  assert.equal(emi.status, 200, `emitir albarán: ${emi.status} ${emi.texto.slice(0, 300)}`);
  const env = await c.post(`/admin/albaranes/${albId}/enviar-para-firmar`);
  assert.equal(env.json?.sent, true, `enviar albarán: ${env.status} ${env.texto.slice(0, 300)}`);
  const fila = await c.prisma.albaran.findUnique({ where: { id: albId }, select: { firmaToken: true, version: true } });
  const pagina = await pedir(`${c.base}/albaran/${fila.firmaToken}`);
  assert.ok(pagina.texto.includes('Cuadro eléctrico'), 'SUELO: la página del albarán no enseña sus líneas');
  return { job, albId, fila, pagina };
}

test('SCRUM-2102 · facturas apagadas: con el trabajo terminado y el parte y el albarán firmados, tampoco se cobra ni se factura', { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable) · receta en docs/RUNBOOKS.md' }, async () => {
  await conNegocio(APAGADAS, async (c) => {
    const { id } = await enviarYFirmar(c, { paymentTerms: 'FIFTY_FIFTY' });
    const { job, albId, fila, pagina } = await albaranEnviado(c);
    sinDondePagar(pagina.texto, 'página del albarán');
    assert.deepEqual(palabrasDeDinero(pagina.texto), [], '🔴 la página del albarán habla de pagar o de factura');
    const f = await pedir(`${c.base}/albaran/${fila.firmaToken}/firmar`, { method: 'POST', body: { version: fila.version, signatureData: firmaConTrazo(), firmadoPorNombre: 'Ana 2102' } });
    assert.equal(f.status, 200, `firmar albarán: ${f.status} ${f.texto.slice(0, 300)}`);

    const parte = await c.prisma.parteTrabajo.create({ data: {
      merchantId: c.merchant.id, jobId: job.id, customerId: c.cliente.id, numero: 'P-2102', fecha: new Date(), estado: 'firmado',
      lineas: [{ concepto: 'Mano de obra', cantidad: 1, unidad: 'ud', precioUnitario: 50, tipoIva: 21 }],
    } });
    for (const status of ['en_curso', 'terminado']) {
      const actual = (await c.prisma.job.findUnique({ where: { id: job.id } })).status;
      if (actual === status) continue;
      const r = await c.patch(`/admin/jobs/${job.id}`, { status });
      assert.equal(r.status, 200, `trabajo a ${status}: ${r.status} ${r.texto.slice(0, 200)}`);
    }

    // Terminar no le manda nada al cliente. Y cobrar o facturar a mano, por cualquier puerta, se niega.
    await nadaQueCobrar(c, ['quote_decision_es', 'albaran_para_firmar_es', 'albaran_firmado_es']);
    for (const ruta of [
      `/admin/quotes/${id}/invoice`, `/admin/quotes/${id}/invoice-manual`, `/admin/jobs/${job.id}/collect-rest`,
      `/admin/albaranes/${albId}/convertir-en-factura`, `/admin/partes/${parte.id}/facturar`,
    ]) {
      const r = await c.post(ruta);
      assert.equal(r.status, 409, `🔴 ${ruta}: ${r.status} ${r.texto.slice(0, 200)}`);
      assert.equal(r.json.error, 'facturacion_no_disponible', ruta);
    }
    await nadaQueCobrar(c, ['quote_decision_es', 'albaran_para_firmar_es', 'albaran_firmado_es']);
  });
});

test('SCRUM-2102 · CONTROL: con las facturas encendidas, el mismo recorrido sí crea la factura, el cobro y el mensaje de pago', { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable) · receta en docs/RUNBOOKS.md' }, async () => {
  await conNegocio(ENCENDIDAS, async (c) => {
    const { id, decision } = await enviarYFirmar(c, { paymentTerms: 'FULL_UPFRONT' });
    const facturas = await c.prisma.invoice.findMany({ where: { merchantId: c.merchant.id } });
    assert.equal(facturas.length, 1, 'encendidas: firmar emite su factura');
    assert.equal(facturas[0].quoteId, id);
    assert.equal(decision.invoice?.id, facturas[0].id);
    await esperarA(() => c.buzon.some((m) => m.templateName === 'payment_request_es' && m.to === c.movil), 'la petición de pago al cliente');
    assert.equal(await c.prisma.charge.count({ where: { merchantId: c.merchant.id } }), 1, 'y su cobro');
  });
});

// ── LAS PALABRAS ────────────────────────────────────────────────────────────────────────────────
// SCRUM-2102b · las frases que nombran el pago o la factura y SE QUEDAN A PROPÓSITO con las facturas apagadas,
// cada una con su motivo. Fuera de aquí no puede entrar ninguna más.
const SE_QUEDAN = [
  // Las condiciones de cobro son lo que cliente y profesional PACTAN al firmar: el profesional cobra por su cuenta.
  /Pago completo al aceptar: 121,00\s€/g,
  /La señal no es reembolsable\./g,
  /Señal: 36,30\s€ · Final: 84,70\s€/g, // el nombre del tramo lo escribe el profesional
  // La que dice quién se ocupa del pago, sin pedirlo (SCRUM-2102b).
  /El profesional te dirá cómo pagar\./g,
  // Texto legal del albarán con precios.
  /el IVA y la factura se emitirán conforme a la normativa vigente\./g,
  // Deslindes legales (albarán y PDF del presupuesto): dicen que NO es una factura y no piden nada.
  /Documento no fiscal — no constituye factura\./g,
  /No es una factura\./g,
];
const PALABRAS = /(?<!\p{L})(pag(?:o|os|a|ar|ado|ue|as)|cobr\p{L}*|factur\p{L}*|señal|anticipo|transferencia|bizum|iban|tarjeta)(?!\p{L})/giu;

function palabrasDeDinero(html) {
  let texto = html
    .replace(/<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
  for (const frase of SE_QUEDAN) texto = texto.replace(frase, ' ');
  return [...texto.matchAll(PALABRAS)].map((m) => texto.slice(Math.max(0, m.index - 40), m.index + 40).trim());
}

test('SCRUM-2102 · facturas apagadas: lo que lee el cliente no nombra el pago ni la factura fuera de las que se quedan a propósito', { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable) · receta en docs/RUNBOOKS.md' }, async () => {
  assert.equal(palabrasDeDinero('<p>Paga la señal por Bizum</p>').length, 3, 'SUELO: el buscador de palabras no ve nada');
  for (const [nombre, condiciones] of CONDICIONES) {
    await conNegocio(APAGADAS, async (c) => {
      const v = await enviarYFirmar(c, condiciones);
      for (const donde of ['correo', 'pagina', 'despues', 'pdf']) {
        assert.deepEqual(palabrasDeDinero(v[donde]), [], `🔴 ${nombre}, ${donde}: habla de pagar o de factura`);
      }
    });
  }
});

// SCRUM-2102b · las cuatro frases firmadas, en los dos modos. Encendidas, las de siempre, letra por letra.
const legible = (html) => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
const FRASES_POR_MODO = [
  ['pagina', 'El profesional te dirá cómo pagar.', null],
  ['correo', 'Todos tus presupuestos con Instalaciones 2102 SL están en tu portal de cliente.', 'Todos tus presupuestos y pagos con Instalaciones 2102 SL están en tu portal de cliente.'],
  ['correo', 'YaQu — presupuestos y firma por WhatsApp', 'YaQu — presupuestos, firma y cobro por WhatsApp'],
  ['albaran', 'para gestionar este parte de trabajo. También', 'para gestionar este parte de trabajo y su cobro. También'],
  ['albaran', 'Ahí tienes tus presupuestos con Instalaciones 2102 SL.', 'Ahí tienes tus presupuestos y pagos con Instalaciones 2102 SL.'],
];

test('SCRUM-2102b · las frases del cliente cambian sólo con las facturas apagadas; encendidas, las de siempre', { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable) · receta en docs/RUNBOOKS.md' }, async () => {
  for (const apagadas of [true, false]) {
    await conNegocio(apagadas ? APAGADAS : ENCENDIDAS, async (c) => {
      const v = await enviarYFirmar(c, { paymentTerms: 'FIFTY_FIFTY' });
      v.albaran = (await albaranEnviado(c)).pagina.texto;
      for (const [donde, sinFacturas, conFacturas] of FRASES_POR_MODO) {
        const texto = legible(v[donde]);
        const [va, noVa] = apagadas ? [sinFacturas, conFacturas] : [conFacturas, sinFacturas];
        if (va) assert.ok(texto.includes(va), `🔴 ${donde}, ${apagadas ? 'apagadas' : 'encendidas'}: falta «${va}»`);
        if (noVa) assert.ok(!texto.includes(noVa), `🔴 ${donde}, ${apagadas ? 'apagadas' : 'encendidas'}: sigue «${noVa}»`);
      }
    });
  }
});

// Va aparte de `MUTACIONES_QUE_ME_TUMBAN` a propósito: el meta-guard corre SIN base, y allí estos casos
// salen saltados. Se corren a mano con el banco (docs/master/SCRUM-2102.md).
export const MUTACIONES_CON_BASE = [
  { fichero: 'src/modules/quotes/app/routes/quotes.routes.ts', de: "if (stage && getEmissionMode(quote.merchant) !== 'receipt') {", a: 'if (stage) {', cae: 'SCRUM-2102 · facturas apagadas: el presupuesto se envía y se firma, y no nace factura, ni cobro, ni petición de dinero' },
  { fichero: 'src/core/flags.ts', de: "if (typeof merchantOverride === 'boolean') return merchantOverride;", a: '', cae: 'SCRUM-2102 · facturas apagadas: el presupuesto se envía y se firma, y no nace factura, ni cobro, ni petición de dinero' },
  { fichero: 'src/modules/invoicing/domain/facturaDesdeParte.ts', de: "if (getEmissionMode(merchant) === 'receipt') return { ok: false, status: 409, error: 'facturacion_no_disponible' };", a: '', cae: 'SCRUM-2102 · facturas apagadas: con el trabajo terminado y el parte y el albarán firmados, tampoco se cobra ni se factura' },
  { fichero: 'src/modules/messaging/domain/email.service.ts', de: "heading: 'Tu presupuesto está listo',", a: "heading: 'Tu presupuesto está listo para pagar',", cae: 'SCRUM-2102 · facturas apagadas: lo que lee el cliente no nombra el pago ni la factura fuera de las que se quedan a propósito' },
  { fichero: 'src/modules/quotes/app/routes/quotes.routes.ts', de: "if (paymentTerms === 'FULL_UPFRONT' && createdInvoice) {", a: 'if (false) {', cae: 'SCRUM-2102 · CONTROL: con las facturas encendidas, el mismo recorrido sí crea la factura, el cobro y el mensaje de pago' },
  { fichero: 'src/modules/messaging/domain/email.service.ts', de: "const sinCobro = !!quote.merchant && getEmissionMode(quote.merchant) === 'receipt';", a: 'const sinCobro = false;', cae: 'SCRUM-2102b · las frases del cliente cambian sólo con las facturas apagadas; encendidas, las de siempre' },
  { fichero: 'src/modules/messaging/domain/email.service.ts', de: "const sinCobro = !!quote.merchant && getEmissionMode(quote.merchant) === 'receipt';", a: 'const sinCobro = true;', cae: 'SCRUM-2102b · las frases del cliente cambian sólo con las facturas apagadas; encendidas, las de siempre' },
  { fichero: 'src/modules/jobs/app/routes/albaranPublic.routes.ts', de: "const sinCobro = merchant !== null && getEmissionMode(merchant) === 'receipt';", a: 'const sinCobro = false;', cae: 'SCRUM-2102b · las frases del cliente cambian sólo con las facturas apagadas; encendidas, las de siempre' },
  { fichero: 'src/modules/jobs/app/routes/albaranPublic.routes.ts', de: "const sinCobro = merchant !== null && getEmissionMode(merchant) === 'receipt';", a: 'const sinCobro = true;', cae: 'SCRUM-2102b · las frases del cliente cambian sólo con las facturas apagadas; encendidas, las de siempre' },
  { fichero: 'src/modules/messaging/domain/emailLayout.ts', de: "opts.sinCobro ? 'presupuestos y firma por WhatsApp'", a: "false ? 'presupuestos y firma por WhatsApp'", cae: 'SCRUM-2102b · las frases del cliente cambian sólo con las facturas apagadas; encendidas, las de siempre' },
  { fichero: 'src/modules/system/app/routes/quoteDecisionLanding.routes.ts', de: "'El profesional te dirá cómo pagar.'", a: "'Paga aquí.'", cae: 'SCRUM-2102b · las frases del cliente cambian sólo con las facturas apagadas; encendidas, las de siempre' },
];
