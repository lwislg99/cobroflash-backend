// tests/scrum1695-albaran-de-este-parte.test.mjs — SCRUM-1695 (PILOTO-1, servidor, carril S1)
//
// «Hacer albarán con este parte»: la oficina elige UN parte y el albarán sale de ÉSE. Antes, el alta
// ignoraba `parteId` y precargaba siempre el último parte del trabajo, sin precios.
//
// PRECIOS (c.24035): todas las líneas con precio e IVA → VALORADO con los dos; falta uno → SIN_VALORAR
// sin ninguno. Sin `parteId`, SCRUM-1740 no cambia (lo miden sus tests y el control de aquí).
//
// ① SIN BANCO: la regla, los precios y el recorte por rol. ② CON BANCO: la ruta real con sesión de
// oficina, de técnico y de otro negocio.
import './_staging-db.mjs'; // SCRUM-60: fuerza la BD de staging cuando QA_DB_TEST=1 (fail-closed anti-prod)
import { URL_BANCO } from './_banco-libro.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { withMerchant } from './_merchant-fixture.mjs';

const ENABLED = process.env.QA_DB_TEST === '1' || URL_BANCO !== '';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Sin mirar si está valorado entero, un parte a medias daría un albarán distinto del decidido.
    fichero: 'src/modules/jobs/domain/albaranDeEsteParte.ts',
    de: "    if (v.ok) return { ...comun, lineas: v.lineas, modoValoracion: 'VALORADO' };\n",
    a: '\n',
    cae: 'SCRUM-1695 · ① 🔴 parte valorado entero → VALORADO con precio e IVA copiados',
  },
  {
    fichero: 'src/modules/jobs/domain/albaranDeEsteParte.ts',
    de: "  if (parte.estado !== 'firmado') return no('sin_firmar');\n",
    a: '\n',
    cae: 'SCRUM-1695 · ① 🔴 la regla: sin trabajo, sin firmar, facturado y en albarán no pueden; el limpio, sí',
  },
  {
    fichero: 'src/modules/jobs/domain/albaranDeEsteParte.ts',
    de: "  if (parte.invoiceId != null) return no('facturado');\n",
    a: '\n',
    cae: 'SCRUM-1695 · ① 🔴 la regla: sin trabajo, sin firmar, facturado y en albarán no pueden; el limpio, sí',
  },
  {
    fichero: 'src/modules/jobs/domain/albaranDeEsteParte.ts',
    de: "  if (enAlbaran) return no('en_albaran');\n",
    a: '\n',
    cae: 'SCRUM-1695 · ① 🔴 la regla: sin trabajo, sin firmar, facturado y en albarán no pueden; el limpio, sí',
  },
  {
    // Sin el gate, el técnico haría un albarán valorado y vería/fijaría precios de oficina.
    fichero: 'src/core/http/roleCapabilities.ts',
    de: "  if (body.parteId !== undefined && body.parteId !== null) return 'parteId';\n",
    a: '\n',
    cae: 'SCRUM-1695 · ① 🔴 elegir el parte es del admin, y los datos de albarán no viajan al técnico',
  },
  {
    // Sin ordenar las claves, el reintento de un alta con líneas recibe un 409 en vez de su albarán.
    fichero: 'src/modules/jobs/domain/albaranIdempotencia.ts',
    de: '    ? Object.fromEntries(Object.entries(l).sort(([a], [b]) => (a < b ? -1 : 1)))\n',
    a: '    ? l\n',
    cae: 'SCRUM-1695 · ① 🔴 el reintento con líneas es el mismo alta aunque Postgres devuelva las claves en otro orden',
  },
];

const linea = (descripcion, unds, precioUnitario, tipoIva) => ({ id: descripcion, bloque: 'materiales', unds, descripcion, precioUnitario, tipoIva });
const VALORADAS = [linea('Mano de obra', 1.5, 38, 21), linea('Latiguillo', 2, 4.75, 10)];
const VALORADAS_ESPERADAS = [
  { concepto: 'Mano de obra', cantidad: 1.5, unidad: '', precioUnitario: 38, tipoIva: 21 },
  { concepto: 'Latiguillo', cantidad: 2, unidad: '', precioUnitario: 4.75, tipoIva: 10 },
];
const SIN_PRECIO = VALORADAS_ESPERADAS.map(({ concepto, cantidad, unidad }) => ({ concepto, cantidad, unidad }));
const OK = { ok: true, motivo: null };
const dominio = () => import('../dist/modules/jobs/domain/albaranDeEsteParte.js');

test('SCRUM-1695 · ① 🔴 parte valorado entero → VALORADO con precio e IVA copiados', async () => {
  const { precargaDeEsteParte } = await dominio();
  assert.deepEqual(precargaDeEsteParte({ id: 7, numero: 'PT-7', lineas: VALORADAS }),
    { parteId: 7, numero: 'PT-7', omitidas: 0, modoValoracion: 'VALORADO', lineas: VALORADAS_ESPERADAS });
  // Precio 0 e IVA 0 son valores, no huecos.
  assert.equal(precargaDeEsteParte({ id: 7, numero: 'PT-7', lineas: [linea('Cortesía', 1, 0, 0)] }).modoValoracion, 'VALORADO');
  // Una línea que no cabe en un albarán se omite y se cuenta; el precio sigue pegado a SU línea.
  const conHueco = precargaDeEsteParte({ id: 7, numero: 'PT-7', lineas: [linea('Cero', 0, 99, 21), ...VALORADAS] });
  assert.deepEqual([conHueco.lineas, conHueco.omitidas], [VALORADAS_ESPERADAS, 1]);
});

test('SCRUM-1695 · ① 🔴 si falta un precio o un IVA → SIN_VALORAR y ningún precio', async () => {
  const { precargaDeEsteParte } = await dominio();
  for (const [caso, l2] of [
    ['sin precio', linea('Latiguillo', 2, null, 10)],
    ['sin IVA', linea('Latiguillo', 2, 4.75, null)],
    ['precio que el albarán rechaza', linea('Latiguillo', 2, 5_000_000, 10)],
  ]) {
    const r = precargaDeEsteParte({ id: 7, numero: 'PT-7', lineas: [VALORADAS[0], l2] });
    assert.deepEqual([r.modoValoracion, r.lineas], ['SIN_VALORAR', SIN_PRECIO], caso);
  }
  const vacio = precargaDeEsteParte({ id: 7, numero: 'PT-7', lineas: [] });
  assert.deepEqual([vacio.modoValoracion, vacio.lineas], ['SIN_VALORAR', []], 'un parte sin líneas no nace valorado');
});

test('SCRUM-1695 · ① 🔴 la regla: sin trabajo, sin firmar, facturado y en albarán no pueden; el limpio, sí', async () => {
  const { datosDeAlbaranDelParte } = await dominio();
  const p = (extra = {}) => ({ jobId: 3, estado: 'firmado', invoiceId: null, ...extra });
  assert.deepEqual(datosDeAlbaranDelParte(p(), false), { situacionAlbaran: 'sin_albaran', puedeHacerAlbaran: OK }, 'control: el limpio puede');
  const motivo = (extra, en = false) => datosDeAlbaranDelParte(p(extra), en).puedeHacerAlbaran;
  assert.deepEqual(motivo({ jobId: null }), { ok: false, motivo: 'sin_trabajo' });
  assert.deepEqual(motivo({ estado: 'borrador' }), { ok: false, motivo: 'sin_firmar' });
  assert.deepEqual(motivo({ invoiceId: 9 }), { ok: false, motivo: 'facturado' });
  assert.deepEqual(datosDeAlbaranDelParte(p(), true),
    { situacionAlbaran: 'en_albaran', puedeHacerAlbaran: { ok: false, motivo: 'en_albaran' } });
});

test('SCRUM-1695 · ① 🔴 elegir el parte es del admin, y los datos de albarán no viajan al técnico', async () => {
  const { adminOnlyAlbaranField } = await import('../dist/core/http/roleCapabilities.js');
  assert.equal(adminOnlyAlbaranField({ parteId: 7 }), 'parteId');
  assert.equal(adminOnlyAlbaranField({ modoValoracion: 'SIN_VALORAR' }), null, 'control: el alta de siempre del técnico pasa');
  const { trabajoParaElRol } = await import('../dist/modules/jobs/domain/trabajoParaElRol.js');
  const trabajo = { partes: [{ id: 7, situacionAlbaran: 'sin_albaran', puedeHacerAlbaran: OK }] };
  assert.deepEqual(trabajoParaElRol(trabajo, 'admin').partes, trabajo.partes, 'control: al admin sí');
  assert.deepEqual(trabajoParaElRol(trabajo, 'tecnico').partes, [{ id: 7 }]);
});

test('SCRUM-1695 · ① 🔴 el reintento con líneas es el mismo alta aunque Postgres devuelva las claves en otro orden', async () => {
  const { compararAlta } = await import('../dist/modules/jobs/domain/albaranIdempotencia.js');
  const alta = (lineas) => ({ jobId: 3, modoValoracion: 'SIN_VALORAR', notas: null, lineas });
  const enviada = alta([{ concepto: 'Grifo', cantidad: 1, unidad: 'ud' }]);
  assert.deepEqual(compararAlta(alta([{ unidad: 'ud', cantidad: 1, concepto: 'Grifo' }]), enviada), { mismo: true });
  assert.deepEqual(compararAlta(alta([{ unidad: 'ud', cantidad: 2, concepto: 'Grifo' }]), enviada),
    { mismo: false, diferencias: ['las líneas'] }, 'control: una cantidad distinta sigue siendo otra alta');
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

test('SCRUM-1695 · ② 🔴 POST /admin/jobs/:id/albaranes con `parteId`, y lo que dicen el parte, la oficina y el trabajo',
  { skip: !ENABLED && 'sin QA_DB_TEST=1 ni LIBRO_PG_URL · npm run test:staging:gated' }, async () => {
    const { prisma } = await import('../dist/core/db/prisma.js');
    const { app } = await import('../dist/app.js');
    const server = app.listen(0);
    await new Promise((r) => server.once('listening', r));
    const base = `http://127.0.0.1:${server.address().port}`;
    const stamp = `${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    try {
      await withMerchant(prisma, { name: 'QA 1695 ajeno', email: `qa-1695-ajeno-${stamp}@test.local` }, async (otro) => {
        await withMerchant(prisma, { name: 'QA 1695', email: `qa-1695-${stamp}@test.local` }, async (m) => {
          const miembro = (name, role) => prisma.teamMember.create({
            data: { merchantId: m.id, name, email: `qa-1695-${role}-${stamp}@test.local`, role, status: 'active' },
          });
          const jefa = await miembro('Jefa', 'admin');
          const tecnico = await miembro('Operario', 'tecnico');
          const cliente = await prisma.customer.create({ data: { merchantId: m.id, name: 'Cliente 1695' } });
          const trabajo = async () => {
            const j = await prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, titulo: 'Obra 1695' } });
            await prisma.jobAssignee.create({ data: { jobId: j.id, teamMemberId: tecnico.id } });
            return j;
          };
          let n = 0;
          const parte = (jobId, extra = {}) => prisma.parteTrabajo.create({
            data: {
              merchantId: m.id, customerId: cliente.id, jobId, numero: `PT-1695-${++n}-${stamp}`,
              fecha: new Date('2026-12-01T08:00:00Z'), lineas: VALORADAS, estado: 'firmado',
              firmadoAt: new Date(), firmadoPorNombre: 'Cliente 1695', ...extra,
            },
          });
          const sesion = async (teamMemberId) => {
            const token = 'qa1695-' + crypto.randomBytes(12).toString('hex');
            await prisma.authSession.create({
              data: { merchantId: m.id, teamMemberId, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) },
            });
            const v = await pedir(`${base}/auth/verify?token=${token}`);
            const c = String([].concat(v.headers['set-cookie'] || [])[0] || '').split(';')[0];
            assert.ok(c.startsWith('pf_session='), 'control: no se obtuvo la cookie de sesión');
            return c;
          };
          const cJefa = await sesion(jefa.id);
          const cTec = await sesion(tecnico.id);
          const json = (r) => ({ status: r.status, ...JSON.parse(r.text) });
          const crear = async (cookie, job, cuerpo) => json(await pedir(`${base}/admin/jobs/${job.id}/albaranes`, {
            method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify(cuerpo),
          }));
          const leer = async (cookie, ruta) => json(await pedir(`${base}${ruta}`, { headers: { cookie } }));
          const fila = (id) => prisma.albaran.findUnique({ where: { id }, select: { lineas: true, parteId: true, modoValoracion: true } });
          const error = (r) => [r.status, r.error];

          const obra = await trabajo();
          const p1 = await parte(obra.id); // el elegido: valorado entero
          const pMedias = await parte(obra.id, { lineas: [VALORADAS[0], linea('Latiguillo', 2, null, null)] });
          const pGemelo = await parte(obra.id); // las MISMAS líneas que p1, y es otro parte
          await parte(obra.id, { lineas: [linea('Del último', 1, 1, 21)] });

          // Lo que dicen las lecturas ANTES, a la oficina y al técnico.
          const datos = (p) => ({ situacionAlbaran: p.situacionAlbaran, puedeHacerAlbaran: p.puedeHacerAlbaran });
          const lecturas = async (id) => [
            datos(await leer(cJefa, `/admin/partes/${id}`)),
            datos(await leer(cJefa, `/admin/partes/${id}/oficina`)),
            datos((await leer(cJefa, `/admin/jobs/${obra.id}`)).partes.find((p) => p.id === id)),
          ];
          const libre = { situacionAlbaran: 'sin_albaran', puedeHacerAlbaran: OK };
          assert.deepEqual(await lecturas(p1.id), [libre, libre, libre], '🔴 las tres respuestas dicen que se puede');
          const delTecnico = [await leer(cTec, `/admin/partes/${p1.id}`), (await leer(cTec, `/admin/jobs/${obra.id}`)).partes.find((p) => p.id === p1.id)];
          assert.deepEqual(delTecnico.map((p) => p.id), [p1.id, p1.id], 'control: el técnico sí lee el parte');
          for (const p of delTecnico) assert.ok(!('situacionAlbaran' in p) && !('puedeHacerAlbaran' in p), '🔴 al técnico no le viajan');

          // El técnico no elige parte.
          const rTec = await crear(cTec, obra, { parteId: p1.id });
          assert.deepEqual([rTec.status, rTec.error, rTec.field], [403, 'forbidden', 'parteId']);

          // La oficina: sale de ÉSE y no del último, valorado y con su enlace. Con la clave, el reintento
          // devuelve EL MISMO albarán y no un 409 por el que él creó.
          const pedido = { parteId: p1.id, modoValoracion: 'SIN_VALORAR', claveIdempotencia: crypto.randomUUID() };
          const a1 = await crear(cJefa, obra, pedido);
          assert.equal(a1.status, 201, JSON.stringify(a1));
          assert.deepEqual(await fila(a1.id), { lineas: VALORADAS_ESPERADAS, parteId: p1.id, modoValoracion: 'VALORADO' }, '🔴 el albarán no salió del parte elegido');
          assert.deepEqual(a1.precargaDelParte, { parteId: p1.id, numero: p1.numero, lineas: 2, omitidas: 0 });
          const otraVez = await crear(cJefa, obra, pedido);
          assert.deepEqual([otraVez.status, otraVez.id, otraVez.idempotencia], [200, a1.id, 'repetida'], '🔴 el reintento no recibe su albarán');
          // La misma clave con OTRO parte no devuelve el albarán del primero.
          assert.deepEqual(error(await crear(cJefa, obra, { ...pedido, parteId: pGemelo.id })), [409, 'clave_idempotencia_reutilizada']);

          // Ya en albarán: no hay segundo, y las tres respuestas lo dicen.
          assert.deepEqual(error(await crear(cJefa, obra, { parteId: p1.id })), [409, 'parte_ya_en_albaran']);
          const enAlbaran = { situacionAlbaran: 'en_albaran', puedeHacerAlbaran: { ok: false, motivo: 'en_albaran' } };
          assert.deepEqual(await lecturas(p1.id), [enAlbaran, enAlbaran, enAlbaran]);

          // Valorado a medias: nace sin ningún precio.
          const a2 = await crear(cJefa, obra, { parteId: pMedias.id });
          assert.deepEqual(await fila(a2.id), { lineas: SIN_PRECIO, parteId: pMedias.id, modoValoracion: 'SIN_VALORAR' });

          // Guardar precios devuelve también si se puede (la pantalla «Partes por valorar» repinta con eso).
          const pPorValorar = await parte(obra.id, { lineas: [linea('Grifo', 1, null, null)] });
          const guardado = json(await pedir(`${base}/admin/partes/${pPorValorar.id}`, {
            method: 'PATCH', headers: { cookie: cJefa, 'content-type': 'application/json' },
            body: JSON.stringify({ precios: [{ indice: 0, precioUnitario: 10, tipoIva: 21 }] }),
          }));
          assert.deepEqual([guardado.sinValorar, datos(guardado)], [false, libre]);

          // Con líneas editadas por la oficina, mandan las suyas y se guarda el parte.
          const mias = [{ concepto: 'Solo esto', cantidad: 1, unidad: 'ud' }];
          const a3 = await crear(cJefa, obra, { parteId: pPorValorar.id, lineas: mias });
          assert.deepEqual(await fila(a3.id), { lineas: mias, parteId: pPorValorar.id, modoValoracion: 'SIN_VALORAR' });

          // Los que no pueden, cada uno con su código y sin crear nada.
          const cliAjeno = await prisma.customer.create({ data: { merchantId: otro.id, name: 'Ajeno' } });
          const jobAjeno = await prisma.job.create({ data: { merchantId: otro.id, customerId: cliAjeno.id, titulo: 'Ajeno' } });
          const pAjeno = await parte(jobAjeno.id, { merchantId: otro.id, customerId: cliAjeno.id });
          const factura = await prisma.invoice.create({
            data: { merchantId: m.id, customerId: cliente.id, number: `QA1695-${stamp}`, total: '10.00', currency: 'EUR', pdfUrl: 'PENDING', qrData: 'QA1695' },
          });
          const antes = await prisma.albaran.count({ where: { merchantId: m.id } });
          const otraObra = await trabajo();
          for (const [p, esperado] of [
            [pAjeno, [404, 'parte_not_found']],
            [await parte(otraObra.id), [409, 'parte_de_otro_trabajo']],
            [await parte(null), [409, 'parte_de_otro_trabajo']],
            [await parte(obra.id, { estado: 'borrador' }), [409, 'parte_no_firmado']],
            [await parte(obra.id, { invoiceId: factura.id }), [409, 'parte_ya_facturado']],
            [{ id: 'x' }, [400, 'invalid_id']],
          ]) assert.deepEqual(error(await crear(cJefa, obra, { parteId: p.id })), esperado);
          assert.equal(await prisma.albaran.count({ where: { merchantId: m.id } }), antes, '🔴 un rechazo creó un albarán');

          // Dos altas a la vez del mismo parte: una entra y la otra se entera.
          const pCarrera = await parte(otraObra.id);
          const dos = await Promise.all([1, 2].map(() => crear(cJefa, otraObra, { parteId: pCarrera.id })));
          assert.deepEqual(dos.map((r) => r.status).sort(), [201, 409], '🔴 dos albaranes del mismo parte');

          // Una factura reclama el parte y aún no ha confirmado: el alta espera y se entera.
          const pFacturandose = await parte(otraObra.id);
          let alta;
          await prisma.$transaction(async (tx) => {
            await tx.parteTrabajo.update({ where: { id: pFacturandose.id }, data: { invoiceId: factura.id } });
            alta = crear(cJefa, otraObra, { parteId: pFacturandose.id });
            const pronto = await Promise.race([alta.then(() => 'contestó'), new Promise((r) => setTimeout(() => r('espera'), 1500))]);
            assert.equal(pronto, 'espera', '🔴 el alta no espera a la factura que está reclamando el parte');
          });
          assert.deepEqual(error(await alta), [409, 'parte_ya_facturado'], '🔴 albarán y factura del mismo parte a la vez');

          // Hacer el albarán no cambia nada del parte.
          assert.deepEqual(await prisma.parteTrabajo.findUnique({ where: { id: p1.id } }), p1, '🔴 el parte cambió');

          // CONTROL de SCRUM-1740: sin `parteId`, el último parte y sin precios, como siempre.
          const ultimo = await trabajo();
          await parte(ultimo.id, { lineas: [linea('Primero', 1, 1, 21)] });
          const pFinal = await parte(ultimo.id);
          const a4 = await crear(cTec, ultimo, {});
          assert.deepEqual(await fila(a4.id), { lineas: SIN_PRECIO, parteId: pFinal.id, modoValoracion: 'SIN_VALORAR' }, 'control: 1740 no cambia');
        });
      });
    } finally {
      await new Promise((r) => server.close(r));
    }
  });
