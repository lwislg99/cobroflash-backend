// tests/scrum1914-precarga-sin-partes-facturados.test.mjs — SCRUM-1914 (Hotfix del piloto, carril S1)
//
// 🔴 EL DEFECTO: la precarga del albarán (SCRUM-1740) mete las líneas de un parte YA FACTURADO. El alta
// leía del último parte solo `{ id, numero, estado, lineas }`: sin `invoiceId`, `precargaDelParte` no
// podía saberlo. Y «facturado» es `invoiceId` no nulo, no un estado: el parte facturado sigue
// `firmado` (B1, SCRUM-1780). Un albarán nacido así, convertido en factura, cobra dos veces lo mismo.
//
// LA CURA (decidida en el ticket):
//   ① la precarga SALTA el parte con `invoiceId` no nulo (el albarán nace vacío, como sin parte);
//   ② al nacer precargado, el albarán guarda de qué parte salió (`Albaran.parteId`, columna que existía
//      en las tres bases y NUNCA se escribía);
//   ③ control: el parte firmado SIN facturar precarga como hoy.
import './_staging-db.mjs'; // SCRUM-60: fuerza la BD de staging cuando QA_DB_TEST=1 (fail-closed anti-prod)
import { URL_BANCO } from './_banco-libro.mjs'; // SCRUM-1599f: segundo destino (LIBRO_PG_URL), inerte con el gate de staging
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { withMerchant } from './_merchant-fixture.mjs';

const ENABLED = process.env.QA_DB_TEST === '1' || URL_BANCO !== '';

// Lo que me tumba (meta-guard, SCRUM-1387). Medidas a mano el 2-dic-2026 contra el banco.
// (Quitar `invoiceId` del select no está aquí: lo caza `tsc`, porque el campo es obligatorio en `UltimoParte`.)
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Sin el salto, el parte facturado vuelve a precargar.
    fichero: 'src/modules/jobs/domain/albaranDesdeParte.ts',
    de: '  if (ultimo.invoiceId != null) return null;\n',
    a: '\n',
    cae: 'SCRUM-1914 · ① 🔴 un parte firmado YA FACTURADO no precarga; el mismo sin facturar, sí (control)',
  },
  {
    // Sin escribir `parteId`, el albarán precargado no dice de qué parte salió.
    fichero: 'src/modules/jobs/app/routes/jobs.routes.ts',
    de: '          parteId: precarga ? precarga.parteId : null,\n',
    a: '\n',
    cae: 'SCRUM-1914 · ② 🔴 el alta del albarán ESCRIBE `parteId: precarga ? precarga.parteId : null` (AST)',
  },
  {
    // ④ Sin el salto por albarán facturado, el parte vuelve a precargar.
    fichero: 'src/modules/jobs/domain/albaranDesdeParte.ts',
    de: '  if (ultimo.albaranFacturado) return null;\n',
    a: '\n',
    cae: 'SCRUM-1914 · ④ 🔴 un parte cuyo albarán ya está facturado no precarga; con su albarán sin facturar, sí (control)',
  },
  {
    // ④ Sin mirar `Albaran.invoiceId`, la recapitulativa no frena.
    fichero: 'src/modules/jobs/domain/albaranDesdeParte.ts',
    de: '  if (albaranesDelParte.some((a) => a.invoiceId != null)) return true;\n',
    a: '\n',
    cae: 'SCRUM-1914 · ④ 🔴 algunAlbaranDelParteFacturado: la recapitulativa (`Albaran.invoiceId`) y el libro, por merchant',
  },
  {
    // ④ Sin mirar el libro de lo facturado, `convertir-en-factura` no frena.
    fichero: 'src/modules/jobs/domain/albaranDesdeParte.ts',
    de: '  return enElLibro > 0;\n',
    a: '  return false;\n',
    cae: 'SCRUM-1914 · ④ 🔴 algunAlbaranDelParteFacturado: la recapitulativa (`Albaran.invoiceId`) y el libro, por merchant',
  },];

const LINEAS_PARTE = [
  { id: 'l1', bloque: 'mano_obra', unds: 1.5, descripcion: 'Mano de obra fontanero', precioUnitario: 38, tipoIva: 21 },
  { id: 'l2', bloque: 'materiales', unds: 2, descripcion: 'Latiguillo 30 cm', precioUnitario: 4.75, tipoIva: 21 },
];
const ESPERADAS = [
  { concepto: 'Mano de obra fontanero', cantidad: 1.5, unidad: '' },
  { concepto: 'Latiguillo 30 cm', cantidad: 2, unidad: '' },
];

// ── ① SIN BANCO · la decisión ────────────────────────────────────────────────────────────────────
test('SCRUM-1914 · ① 🔴 un parte firmado YA FACTURADO no precarga; el mismo sin facturar, sí (control)', async () => {
  const { precargaDelParte } = await import('../dist/modules/jobs/domain/albaranDesdeParte.js');
  const parte = (invoiceId) => ({ id: 22, numero: 'PT-2026-014', estado: 'firmado', invoiceId, lineas: LINEAS_PARTE });
  const sinFacturar = precargaDelParte(parte(null));
  assert.deepEqual(sinFacturar?.lineas, ESPERADAS, 'control: el firmado sin facturar precarga como hoy');
  assert.equal(sinFacturar?.parteId, 22);
  assert.equal(precargaDelParte(parte(77)), null, '🔴 el parte facturado (invoiceId 77) precarga sus líneas: se cobrarían dos veces');
});

// ④ Decisión del orquestador sobre la propuesta abierta (registrada en el ticket): la regla es UNA,
// «lo ya facturado no se precarga». Un parte firmado SIN `invoiceId` cuyo ALBARÁN ya se facturó (la
// factura salió del albarán y el parte no se enteró) tampoco precarga.
test('SCRUM-1914 · ④ 🔴 un parte cuyo albarán ya está facturado no precarga; con su albarán sin facturar, sí (control)', async () => {
  const { precargaDelParte } = await import('../dist/modules/jobs/domain/albaranDesdeParte.js');
  const parte = (albaranFacturado) => ({ id: 22, numero: 'PT-2026-014', estado: 'firmado', invoiceId: null, albaranFacturado, lineas: LINEAS_PARTE });
  assert.deepEqual(precargaDelParte(parte(false))?.lineas, ESPERADAS, 'control: su albarán sin facturar no lo frena');
  assert.equal(precargaDelParte(parte(true)), null, '🔴 el parte cuyo albarán ya se facturó vuelve a precargar');
});

// ── ④ y ② SIN BANCO · la mitad determinista de lo que mide la ruta (el meta-guard no corre el gateado) ──
test('SCRUM-1914 · ④ 🔴 algunAlbaranDelParteFacturado: la recapitulativa (`Albaran.invoiceId`) y el libro, por merchant', async () => {
  const { algunAlbaranDelParteFacturado } = await import('../dist/modules/jobs/domain/albaranDesdeParte.js');
  const llamadas = [];
  const cliente = (albaranes, enLibro) => ({
    albaran: { findMany: async (a) => { llamadas.push(['albaran.findMany', a]); return albaranes; } },
    albaranLineaFacturada: { count: async (a) => { llamadas.push(['libro.count', a]); return enLibro; } },
  });
  const args = { merchantId: 3, parteId: 22 };
  assert.equal(await algunAlbaranDelParteFacturado(cliente([], 0), args), false, 'control: sin albaranes, nada facturado');
  assert.equal(await algunAlbaranDelParteFacturado(cliente([{ id: 5, invoiceId: null }], 0), args), false, 'control: albarán sin facturar');
  assert.equal(await algunAlbaranDelParteFacturado(cliente([{ id: 5, invoiceId: 77 }], 0), args), true, '🔴 la recapitulativa (`Albaran.invoiceId`) frena');
  llamadas.length = 0;
  assert.equal(await algunAlbaranDelParteFacturado(cliente([{ id: 5, invoiceId: null }, { id: 6, invoiceId: null }], 2), args), true, '🔴 el libro de lo facturado frena');
  assert.deepEqual(llamadas[0][1].where, { merchantId: 3, parteId: 22 }, '🔴 los albaranes del parte, por merchant');
  assert.deepEqual(llamadas[1][1].where, { merchantId: 3, albaranId: { in: [5, 6] } }, '🔴 el libro, por merchant y de ESOS albaranes');
});

test('SCRUM-1914 · ② 🔴 el alta del albarán ESCRIBE `parteId: precarga ? precarga.parteId : null` (AST)', async () => {
  const fs = await import('node:fs');
  const ts = (await import('typescript')).default;
  const ruta = new URL('../src/modules/jobs/app/routes/jobs.routes.ts', import.meta.url);
  const sf = ts.createSourceFile('jobs.routes.ts', fs.readFileSync(ruta, 'utf8'), ts.ScriptTarget.Latest, true);
  const hallados = [];
  const visitar = (n) => {
    if (ts.isPropertyAssignment(n) && n.name.getText(sf) === 'parteId' && ts.isConditionalExpression(n.initializer)) {
      hallados.push(n.initializer.getText(sf).replace(/\s+/g, ' '));
    }
    ts.forEachChild(n, visitar);
  };
  visitar(sf);
  assert.ok(hallados.includes('precarga ? precarga.parteId : null'),
    `🔴 el albarán precargado tiene que guardar de qué parte salió (hallados: ${JSON.stringify(hallados)})`);
});

// ── ② CON BANCO · por la ruta real ──────────────────────────────────────────────────────────────
const pedir = (url, { method = 'GET', headers = {}, body } = {}) => new Promise((ok, mal) => {
  const u = new URL(url);
  const cabeceras = { ...headers };
  if (body !== undefined) cabeceras['content-length'] = Buffer.byteLength(body);
  const req = http.request({ host: u.hostname, port: u.port, path: u.pathname + u.search, method, headers: cabeceras, agent: false }, (r) => {
    let d = ''; r.setEncoding('utf8');
    r.on('data', (t) => { d += t; });
    r.on('end', () => ok({ status: r.statusCode, headers: r.headers, text: d }));
  });
  req.on('error', mal);
  if (body !== undefined) req.write(body);
  req.end();
});

test('SCRUM-1914 · ② 🔴 POST /admin/jobs/:id/albaranes: con el parte facturado nace VACÍO; sin facturar, con sus líneas y con `parteId`',
  { skip: !ENABLED && 'sin QA_DB_TEST=1 ni LIBRO_PG_URL · npm run test:staging:gated' }, async () => {
    const { prisma } = await import('../dist/core/db/prisma.js');
    const { app } = await import('../dist/app.js');
    const server = app.listen(0);
    await new Promise((r) => server.once('listening', r));
    const base = `http://127.0.0.1:${server.address().port}`;
    const stamp = `${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    try {
      await withMerchant(prisma, { name: 'QA 1914', email: `qa-1914-${stamp}@test.local` }, async (m) => {
        const cliente = await prisma.customer.create({ data: { merchantId: m.id, name: 'Cliente 1914' } });
        let n = 0;
        const parte = (jobId, extra = {}) => prisma.parteTrabajo.create({
          data: {
            merchantId: m.id, customerId: cliente.id, jobId, numero: `PT-1914-${++n}-${stamp}`,
            fecha: new Date('2026-12-01T08:00:00Z'), lineas: LINEAS_PARTE, estado: 'firmado',
            firmadoAt: new Date(), firmadoPorNombre: 'Cliente 1914', ...extra,
          },
        });
        const factura = await prisma.invoice.create({
          data: { merchantId: m.id, customerId: cliente.id, number: `QA1914-${stamp}`, total: '79.40', currency: 'EUR', pdfUrl: 'PENDING', qrData: 'QA1914' },
        });
        const jFacturado = await prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, titulo: 'Parte firmado y facturado' } });
        await parte(jFacturado.id, { invoiceId: factura.id });
        const jLibre = await prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, titulo: 'Parte firmado sin facturar' } });
        const pLibre = await parte(jLibre.id);

        const token = 'qa1914-' + crypto.randomBytes(12).toString('hex');
        await prisma.authSession.create({ data: { merchantId: m.id, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) } });
        const v = await pedir(`${base}/auth/verify?token=${token}`);
        const cookie = String([].concat(v.headers['set-cookie'] || [])[0] || '').split(';')[0];
        assert.ok(cookie.startsWith('pf_session='), 'control: no se obtuvo la cookie de sesión');
        const crear = async (job, cuerpo = {}) => {
          const r = await pedir(`${base}/admin/jobs/${job.id}/albaranes`, {
            method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify(cuerpo),
          });
          assert.equal(r.status, 201, `control: el alta crea el albarán (${r.status} ${r.text.slice(0, 200)})`);
          return JSON.parse(r.text);
        };
        const fila = (id) => prisma.albaran.findUnique({ where: { id }, select: { lineas: true, parteId: true } });

        // ① el parte facturado NO entra.
        const aF = await crear(jFacturado);
        assert.deepEqual(await fila(aF.id), { lineas: [], parteId: null }, '🔴 ① el albarán nace con las líneas de un parte YA FACTURADO');
        assert.equal(aF.precargaDelParte, null, '🔴 ① la respuesta dice que precargó un parte facturado');

        // ③ control + ②: el firmado sin facturar precarga como hoy, y el albarán dice de qué parte salió.
        const aL = await crear(jLibre);
        assert.deepEqual(await fila(aL.id), { lineas: ESPERADAS, parteId: pLibre.id }, '🔴 ②③ sin sus líneas, o sin `parteId`');
        assert.deepEqual(aL.precargaDelParte, { parteId: pLibre.id, numero: pLibre.numero, lineas: 2, omitidas: 0 });

        // Quien manda sus líneas no nace de ningún parte: `parteId` vacío.
        const aM = await crear(jLibre, { lineas: [{ concepto: 'Mía', cantidad: 1, unidad: 'ud' }] });
        assert.deepEqual(await fila(aM.id), { lineas: [{ concepto: 'Mía', cantidad: 1, unidad: 'ud' }], parteId: null },
          '🔴 un albarán con líneas propias dice venir de un parte');

        // ④ El albarán que salió del parte se FACTURA, por las dos vías que hay: el libro de lo facturado
        //    (`convertir-en-factura`, también parcial) y `Albaran.invoiceId` (la recapitulativa). El parte
        //    no se entera (sigue sin `invoiceId`), y aun así no vuelve a precargar.
        const jLibro = await prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, titulo: 'Albarán facturado por el libro' } });
        await parte(jLibro.id);
        const aLibro = await crear(jLibro);
        assert.equal(aLibro.lineas.length, 2, 'control: el primer albarán sí precarga');
        await prisma.albaranLineaFacturada.create({ data: { merchantId: m.id, albaranId: aLibro.id, lineaIndex: 0, invoiceId: factura.id, cantidad: '1.5' } });
        const aLibro2 = await crear(jLibro);
        assert.deepEqual((await fila(aLibro2.id)).lineas, [], '🔴 ④ el parte cuyo albarán ya está en el libro de lo facturado precarga otra vez');

        const jRecap = await prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, titulo: 'Albarán en una recapitulativa' } });
        await parte(jRecap.id);
        const aRecap = await crear(jRecap);
        await prisma.albaran.update({ where: { id: aRecap.id }, data: { invoiceId: factura.id } });
        const aRecap2 = await crear(jRecap);
        assert.deepEqual((await fila(aRecap2.id)).lineas, [], '🔴 ④ el parte cuyo albarán ya está en una factura recapitulativa precarga otra vez');

        // Control de ④: un albarán del parte SIN facturar no lo frena (el segundo nace igual que hoy).
        const aL2 = await crear(jLibre);
        assert.deepEqual((await fila(aL2.id)).lineas, ESPERADAS, 'control ④: con su albarán sin facturar, precarga como hoy');
      });
    } finally {
      await new Promise((r) => server.close(r));
    }
  });
