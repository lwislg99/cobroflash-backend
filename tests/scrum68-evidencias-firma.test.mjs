// SCRUM-68 (ALBARAN-6): evidencias probatorias de la firma.
//   Parte PURA (siempre): computeAlbaranContentHash — determinismo, sensibilidad al contenido,
//   formato hex, y que es hash del CONTENIDO (no del PDF, §1.3).
//   Parte GATEADA (QA_DB_TEST=1 WHATSAPP_DRY_RUN=1): al firmar (remoto e in situ) se sella
//   evidenciaFirma { canal, ip, ua, tokenId, firmante, contentHash } y — CLAVE — ip/ua/hash
//   NUNCA se exponen (ni en la respuesta serializada, ni en la página pública, ni en el JSON).
import './_staging-db.mjs'; // SCRUM-60: fuerza la BD de staging cuando QA_DB_TEST=1 (fail-closed anti-prod)
import { URL_BANCO } from './_banco-libro.mjs'; // SCRUM-876g: segundo destino (LIBRO_PG_URL), inerte con el gate de staging
import { cortarSalida } from './_sin-salida.mjs'; // SCRUM-876g: el hecho, no la bandera
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113
import { computeAlbaranContentHash } from '../dist/modules/jobs/domain/albaran.service.js';
import http from 'node:http';
import { telefonoPorReloj } from './_telefono-por-reloj.mjs'; // SCRUM-1923: 11 cifras siempre, rango de prueba

// `node:http` sin agente y no `fetch` (SCRUM-1218d): `fetch` contra un servidor propio puede
// abortar el proceso al salir (SCRUM-560). Devuelve lo que este fichero lee de la respuesta de `fetch`
// (status, headers.get, text, json). No sigue redirecciones: medido, las únicas 3xx son las de /auth/verify, que ya iban con `redirect: 'manual'`.
const pedirSinAgente = (url, { method = 'GET', headers = {}, body } = {}) => new Promise((ok, mal) => {
  const u = new URL(url);
  const cabeceras = { ...headers };
  if (body !== undefined) cabeceras['content-length'] = Buffer.byteLength(body);
  const req = http.request({ host: u.hostname, port: u.port, path: u.pathname + u.search, method, headers: cabeceras, agent: false }, (r) => {
    let d = ''; r.setEncoding('utf8');
    r.on('data', (t) => { d += t; });
    r.on('end', () => ok({
      status: r.statusCode,
      headers: { get: (n) => { const v = r.headers[n.toLowerCase()]; return v === undefined ? null : [].concat(v).join(', '); } },
      text: async () => d,
      json: async () => JSON.parse(d),
    }));
  });
  req.on('error', mal);
  req.end(body);
});

const SIG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const HEX64 = /^[0-9a-f]{64}$/;

// ⚠️ SCRUM-438 · EL BLOQUE CONGELADO ES OBLIGATORIO DESDE v:3, y por eso está aquí.
//
// `computeAlbaranContentHash` sella con la versión ACTUAL cuando no se le pide otra, y «actual»
// pasó a ser 3. **El defecto NO se clava a una versión vieja** —eso sellaría contenido en formato
// antiguo para siempre sin que nadie se enterara—, así que quien llama se hace explícito: o aporta
// el bloque, o pide una versión concreta con su motivo.
//
// Este banco prueba propiedades del hash (determinismo, sensibilidad, colisión null/cadena) sobre
// la versión que se sella HOY, así que aporta el bloque. Los cinco valores son los mismos que
// llevan los campos vivos de arriba: así el fixture sigue describiendo el mismo documento.
const contenidoCongelado = {
  obra: 'C/ Mayor 12',
  referenciaTrabajo: 'Reparación fuga',
  cliente: 'Ana Pérez',
  emisor: 'Fontanería Torres',
  emisorNif: 'B12345678',
};

const baseContent = {
  numero: 'ALB-2026-001',
  fecha: new Date('2026-07-13T10:00:00Z'),
  modoValoracion: 'SIN_VALORAR',
  lineas: [{ concepto: 'Mano de obra', cantidad: 2, unidad: 'h' }],
  notas: null,
  obra: 'C/ Mayor 12',
  referenciaTrabajo: 'Reparación fuga',
  cliente: 'Ana Pérez',
  emisor: 'Fontanería Torres',
  emisorNif: 'B12345678',
  contenidoCongelado,
};

// ── Hash del CONTENIDO canónico (puro) ───────────────────────────────────────
test('computeAlbaranContentHash: SHA-256 hex de 64 chars', () => {
  const h = computeAlbaranContentHash(baseContent);
  assert.match(h, HEX64);
});

test('computeAlbaranContentHash: determinista — mismo contenido, mismo hash', () => {
  const a = computeAlbaranContentHash(baseContent);
  const b = computeAlbaranContentHash({ ...baseContent, fecha: new Date('2026-07-13T10:00:00Z') });
  assert.equal(a, b);
});

test('computeAlbaranContentHash: cualquier cambio de contenido cambia el hash', () => {
  const base = computeAlbaranContentHash(baseContent);
  // Cambia una línea
  assert.notEqual(base, computeAlbaranContentHash({ ...baseContent, lineas: [{ concepto: 'Mano de obra', cantidad: 3, unidad: 'h' }] }));
  // Cambia notas
  assert.notEqual(base, computeAlbaranContentHash({ ...baseContent, notas: 'con recargo' }));
  // Cambia número
  assert.notEqual(base, computeAlbaranContentHash({ ...baseContent, numero: 'ALB-2026-002' }));
  // Cambia el precio (modo valorado)
  const valorado = { ...baseContent, modoValoracion: 'VALORADO', lineas: [{ concepto: 'X', cantidad: 1, unidad: 'ud', precioUnitario: 10, tipoIva: 21 }] };
  assert.notEqual(
    computeAlbaranContentHash(valorado),
    computeAlbaranContentHash({ ...valorado, lineas: [{ concepto: 'X', cantidad: 1, unidad: 'ud', precioUnitario: 11, tipoIva: 21 }] }),
  );
});

test('computeAlbaranContentHash: null vs cadena no colisionan (serialización canónica)', () => {
  const conNull = computeAlbaranContentHash({ ...baseContent, notas: null });
  const conVacio = computeAlbaranContentHash({ ...baseContent, notas: '' });
  assert.notEqual(conNull, conVacio);
});

// ── Sellado real + PRIVACIDAD (gateado) ──────────────────────────────────────
const CON_BANCO = URL_BANCO !== '';
const ENABLED = process.env.QA_DB_TEST === '1' || CON_BANCO;
// SCRUM-876g · la firma remota lanza el auto-envío de la copia firmada (SCRUM-49). Con el banco como
// destino va en seco; contra staging no cambia nada: lo pone quien lanza, como dice la cabecera.
if (CON_BANCO) process.env.WHATSAPP_DRY_RUN = '1';
const FWD_IP = '203.0.113.9';   // x-forwarded-for determinista para la aserción de ip
const UA = 'QA-UA-SCRUM68/1.0';
// SCRUM-300: DISTINTO del nombre del cliente ('Cliente 68') a propósito — es lo que permite
// distinguir «lo declaró alguien» de «se lo pusimos nosotros».
const FIRMANTE_DECLARADO = 'Encargado de obra Paco';

test('SCRUM-68: sella evidencias (remoto + in situ) y NUNCA expone ip/ua/hash', { skip: !ENABLED && 'sin QA_DB_TEST=1 ni LIBRO_PG_URL · npm run test:staging:gated' }, async (t) => {
  // SCRUM-876g · con el banco como destino este fichero corre en la tanda de CI. La bandera se
  // asierta (el sender la lee en cada envío: `scrum876f-el-seco-se-decide-al-enviar`), pero lo que
  // decide no es la bandera: se corta toda conexión que no sea de esta máquina, con su control
  // positivo ANTES de la primera petición, y al acabar lo apuntado tiene que ser nada.
  if (CON_BANCO) assert.equal(process.env.WHATSAPP_DRY_RUN, '1', 'este test exige WHATSAPP_DRY_RUN=1');
  const corte = CON_BANCO ? cortarSalida() : null;
  if (corte) {
    await corte.controlPositivo();
    t.after(() => {
      const ajenos = corte.ajenos();
      corte.restaurar();
      assert.equal(corte.controlado, true, '🔴 CIEGO: el corte de salida no pasó su control');
      assert.deepEqual(ajenos, [], '🔴 el test INTENTÓ salir de esta máquina con WHATSAPP_DRY_RUN=1 y el banco como destino');
    });
  }
  const { prisma } = await import('../dist/core/db/prisma.js');
  const { app } = await import('../dist/app.js');
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;

  const stamp = Date.now();

  // SCRUM-113: el merchant y TODO su montaje dentro de withMerchant; antes nacían fuera del
  // try. `legalName`/`taxId` se conservan (el PDF del albarán los usa).
  //
  // SCRUM-123: `planExpiresAt` SÍ sobraba — confirmado y retirado. Este test usa
  // /albaran/:token/firmar (pública, sin requireActivePlan), no ninguna de las cuatro rutas
  // gateadas (ver el docstring de withMerchant). Decisión ya tomada: no default en el
  // helper, así que no hay motivo para conservarlo "por si acaso".
  try {
    await withMerchant(prisma, {
      name: 'QA S68', legalName: 'QA S68 SL', taxId: 'B68000000',
      email: `qa-s68-${stamp}@test.local`,
    }, async (merchant) => {
  const customer = await prisma.customer.create({ data: { merchantId: merchant.id, name: 'Cliente 68', phone: telefonoPorReloj(2, stamp), email: `cli-s68-${stamp}@test.local` } });
  const job = await prisma.job.create({ data: { merchantId: merchant.id, customerId: customer.id, status: 'terminado', titulo: 'C/ Sol 3', direccion: 'C/ Sol 3' } });

  // SCRUM-1632c: hex puro, la única forma que existe en producción (el único escritor,
  // albaranWhatsApp.service.ts, hace randomBytes(16).toString('hex')). El prefijo 'tok68-' que
  // llevaba era una forma imposible: parseToken lo limpia y la ruta buscaba otro token.
  const firmaToken = crypto.randomBytes(16).toString('hex');
  const albRemoto = await prisma.albaran.create({
    data: { merchantId: merchant.id, jobId: job.id, numero: `ALB-QA68R-${stamp}`, lineas: [{ concepto: 'Mano de obra', cantidad: 2, unidad: 'h' }], estado: 'emitido', firmaToken },
  });
  const albInSitu = await prisma.albaran.create({
    data: { merchantId: merchant.id, jobId: job.id, numero: `ALB-QA68S-${stamp}`, lineas: [{ concepto: 'Material', cantidad: 1, unidad: 'ud' }], estado: 'emitido' },
  });

  const mkCookie = async () => {
    const token = 'qa68-' + crypto.randomBytes(12).toString('hex');
    await prisma.authSession.create({ data: { merchantId: merchant.id, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) } });
    const res = await pedirSinAgente(`${base}/auth/verify?token=${token}`, { redirect: 'manual' });
    return (res.headers.get('set-cookie') || '').split(';')[0];
  };

    // ── (A) FIRMA REMOTA (pública) ───────────────────────────────────────────
    const rFirmar = await pedirSinAgente(`${base}/albaran/${firmaToken}/firmar`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': FWD_IP, 'user-agent': UA },
      // SCRUM-300: se declara un nombre DISTINTO del cliente a propósito. Antes el sobre ponía
      // el nombre del cliente pasara lo que pasara, así que los dos valores eran
      // indistinguibles y el test no podía ver la diferencia. Ahora sí.
      body: JSON.stringify({ signatureData: SIG, firmadoPorNombre: FIRMANTE_DECLARADO, version: albRemoto.version }),
    });
    assert.equal(rFirmar.status, 200, `firmar remoto → 200 (fue ${rFirmar.status})`);
    const firmarBody = await rFirmar.text();

    const evRemoto = (await prisma.albaran.findUnique({ where: { id: albRemoto.id }, select: { evidenciaFirma: true } })).evidenciaFirma;
    assert.ok(evRemoto, 'evidenciaFirma sellada en firma remota');
    assert.equal(evRemoto.canal, 'remoto');
    assert.equal(evRemoto.tokenId, firmaToken, 'tokenId = firmaToken usado');
    assert.equal(evRemoto.ip, FWD_IP, 'ip capturada del x-forwarded-for');
    assert.equal(evRemoto.ua, UA, 'ua capturada');
    assert.equal(evRemoto.hashAlg, 'sha256');
    assert.match(evRemoto.contentHash, HEX64, 'contentHash es SHA-256 hex');
    // SCRUM-300: el firmante es QUIEN DECLARÓ firmar, no el titular del trabajo. Se comprueban
    // las dos caras: que es el declarado Y que NO es el del cliente (si volviera el
    // relleno automático, esta segunda línea lo caza).
    assert.equal(evRemoto.firmante, FIRMANTE_DECLARADO, 'firmante = nombre DECLARADO al firmar');
    assert.notEqual(evRemoto.firmante, 'Cliente 68', 'el firmante NO se rellena solo con el cliente');

    // PRIVACIDAD: la respuesta pública del POST NO filtra ip/ua/hash
    assert.ok(!firmarBody.includes(FWD_IP) && !firmarBody.includes(UA) && !firmarBody.includes(evRemoto.contentHash),
      'la respuesta pública de firmar NO expone ip/ua/hash');

    // PRIVACIDAD: la página pública "ya firmado" tampoco los filtra
    const pageHtml = await (await pedirSinAgente(`${base}/albaran/${firmaToken}`, { headers: { 'user-agent': UA } })).text();
    assert.ok(!pageHtml.includes(FWD_IP) && !pageHtml.includes(evRemoto.contentHash),
      'la página pública NO expone ip ni hash');

    // ── (B) FIRMA IN SITU (admin) ────────────────────────────────────────────
    const cookie = await mkCookie();
    const rInSitu = await pedirSinAgente(`${base}/admin/albaranes/${albInSitu.id}/firmar`, {
      method: 'POST',
      headers: { cookie, 'content-type': 'application/json', 'x-forwarded-for': FWD_IP, 'user-agent': UA },
      body: JSON.stringify({ signatureData: SIG, firmadoPorNombre: FIRMANTE_DECLARADO }),
    });
    assert.equal(rInSitu.status, 200, `firmar in situ → 200 (fue ${rInSitu.status})`);
    const inSituText = await rInSitu.text();
    const inSituBody = JSON.parse(inSituText);

    const evInSitu = (await prisma.albaran.findUnique({ where: { id: albInSitu.id }, select: { evidenciaFirma: true } })).evidenciaFirma;
    assert.ok(evInSitu, 'evidenciaFirma sellada en firma in situ');
    assert.equal(evInSitu.canal, 'in_situ');
    assert.equal(evInSitu.tokenId, null, 'in situ no lleva token');
    assert.equal(evInSitu.ip, FWD_IP);
    assert.match(evInSitu.contentHash, HEX64);

    // PRIVACIDAD (CLAVE): serializeAlbaran NO incluye evidenciaFirma/ip/ua/signatureUrl/contentHash
    for (const k of ['evidenciaFirma', 'ip', 'ua', 'signatureUrl', 'contentHash', 'firmaToken']) {
      assert.ok(!(k in inSituBody), `la respuesta serializada NO debe incluir '${k}'`);
    }
    assert.ok(!inSituText.includes(FWD_IP) && !inSituText.includes(UA) && !inSituText.includes(evInSitu.contentHash),
      'la respuesta serializada NO expone ip/ua/hash en ningún campo');

    // El PDF se regenera con el certificado (200 + application/pdf) tras firmar
    const rPdf = await pedirSinAgente(`${base}/admin/albaranes/${albInSitu.id}/pdf`, { headers: { cookie } });
    assert.equal(rPdf.status, 200);
    assert.match(rPdf.headers.get('content-type') || '', /application\/pdf/);

    console.log('✔ SCRUM-68: evidencias selladas (remoto tokenId + in situ) · ip/ua/hash NUNCA expuestos · PDF con certificado.');
    });
  } finally {
    // Solo lo que NO es del merchant: el borrado de datos lo garantiza withMerchant.
    server.close();
    await prisma.$disconnect();
  }
});
