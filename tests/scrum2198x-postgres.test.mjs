// tests/scrum2198x-postgres.test.mjs — SCRUM-2198x
//
// Quitar un tiempo y su rastro, a la vez o ninguno, y el envío repetido que no lo vuelve a apuntar, contra un Postgres
// DESECHABLE (`LIBRO_PG_URL`), por la aplicación REAL y con sesiones de verdad.
import './_staging-db.mjs';
import { URL_BANCO } from './_banco-libro.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113

/** Piden el banco: no las ve el meta-guard. Se corren a mano con `LIBRO_PG_URL`. */
export const MUTACIONES_CON_BASE = [
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'const quitado = await prisma.$transaction(async (prisma) => {', a: 'const quitado = await prisma.$transaction(async () => {', cae: 'CONTRA POSTGRES' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'if (await parteDelQuitado(tx, req.merchantId, claveEnvio) !== null) throw', a: 'if (false as boolean) throw', cae: 'CONTRA POSTGRES' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: "meta: { path: ['claveEnvio'], equals: claveEnvio } }", a: "meta: { path: ['claveEnvio'], not: claveEnvio } }", cae: 'CONTRA POSTGRES' },
];

const cargar = async () => ({ ...(await import('../dist/core/db/prisma.js')), ...(await import('../dist/app.js')), ...(await import('../dist/core/http/adminMounts.js')) });
after(async () => { if (URL_BANCO) await (await cargar()).prisma.$disconnect(); });

/** Una empresa, y la aplicación servida. `pedir(sesion, metodo, ruta, cuerpo)`. */
async function conEmpresa(fn) {
  const { prisma, app, getAdminMounts } = await cargar();
  const srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  const pedir = (cookie, metodo, ruta, cuerpo) => new Promise((ok, ko) => {
    const pet = http.request({ host: '127.0.0.1', port: srv.address().port, path: ruta, method: metodo, agent: false,
      headers: { 'content-type': 'application/json', accept: 'application/json', cookie } }, (res) => {
      const trozos = [];
      res.on('data', (c) => trozos.push(c));
      res.on('end', () => {
        const texto = Buffer.concat(trozos).toString('utf8');
        let json; try { json = JSON.parse(texto); } catch { /* un PDF o una página */ }
        ok({ status: res.statusCode, texto, json, cookie: String(res.headers['set-cookie'] ?? '').split(';')[0] });
      });
    });
    pet.on('error', ko);
    pet.end(cuerpo && JSON.stringify(cuerpo));
  });
  const sello = `${process.pid}-${Date.now()}`;
  try {
    await withMerchant(prisma, { name: 'QA 2198x', email: `qa-2198x-${sello}@test.local`, country: 'ES', timezone: 'Europe/Madrid', flags: { MAINTENANCE_ENABLED: true } }, async (m) => {
      const entrar = async (teamMemberId = null) => {
        const token = `qa2198x-${crypto.randomBytes(12).toString('hex')}`;
        await prisma.authSession.create({ data: { merchantId: m.id, teamMemberId, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) } });
        const { cookie } = await pedir('', 'GET', `/auth/verify?token=${token}`);
        assert.match(cookie, /^pf_session=/, 'CIEGO: no hay sesión');
        return cookie;
      };
      const miembro = (name, identityDoc, role = 'tecnico') => prisma.teamMember.create({ data: { merchantId: m.id, name, identityDoc, email: `qa-2198x-${name}-${sello}@test.local`, role, status: 'active' } });
      const parteNuevo = (mas = {}) => prisma.parteTrabajo.create({ data: { merchantId: m.id, numero: `P-${crypto.randomUUID().slice(0, 8)}`, fecha: new Date(), lineas: [{ bloque: 'mano_obra', unds: 1, descripcion: 'Revisión' }], ...mas } });
      await fn({ prisma, app, getAdminMounts, m, pedir, entrar, miembro, parteNuevo });
    });
  } finally { await new Promise((ok) => srv.close(ok)); }
}

test('CONTRA POSTGRES: lo quitado no vuelve con su envío; y si el rastro no se puede escribir, no se quita',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conEmpresa(async ({ prisma, m, pedir, entrar, miembro, parteNuevo }) => {
    const jefe = await entrar(), ana = await miembro('Ana', null, 'admin'), deAna = await entrar(ana.id), parte = await parteNuevo(), otro = await parteNuevo();
    const apuntar = (cuerpo, p = parte) => pedir(jefe, 'POST', `/admin/partes/${p.id}/tramos`, cuerpo);
    const quitar = (id, quien = jefe) => pedir(quien, 'DELETE', `/admin/partes/${parte.id}/tramos/${id}`);
    const rastro = () => prisma.auditLog.findMany({ where: { merchantId: m.id, action: 'tramo_quitado' }, orderBy: { id: 'asc' }, select: { teamMemberId: true, entityType: true, entityId: true, meta: true, ip: true } });
    const envio = { minutos: 45, claveEnvio: 'envio-que-se-quita-1' };
    const [conClave] = (await apuntar(envio)).json.tiempo.tramos;
    const sinClave = (await apuntar({ de: '00:00', a: '00:01' })).json.tiempo.tramos.find((t) => t.id !== conClave.id);

    // El rastro no entra: 500, y el tiempo sigue ahí.
    await prisma.$executeRawUnsafe(`ALTER TABLE audit_log ADD CONSTRAINT qa_2198x CHECK (merchant_id <> ${m.id} OR action <> 'tramo_quitado') NOT VALID`);
    try { assert.equal((await quitar(conClave.id)).status, 500); } finally { await prisma.$executeRawUnsafe('ALTER TABLE audit_log DROP CONSTRAINT qa_2198x'); }
    assert.deepEqual([await prisma.parteTramo.count({ where: { merchantId: m.id } }), (await rastro()).length], [2, 0], '🔴 se ha quitado sin rastro');

    // Dos toques a la vez: se quita una vez y deja un rastro.
    assert.deepEqual((await Promise.all([quitar(conClave.id, deAna), quitar(conClave.id, deAna)])).map((r) => r.status).sort(), [200, 404]);
    assert.equal((await quitar(sinClave.id)).status, 200);
    const fila = { entityType: 'parte', entityId: parte.id, ip: null };
    assert.deepEqual(await rastro(), [{ ...fila, teamMemberId: ana.id, meta: { claveEnvio: envio.claveEnvio } }, { ...fila, teamMemberId: null, meta: null }]);

    const repetidos = await Promise.all(Array.from({ length: 5 }, () => apuntar(envio)));
    assert.deepEqual(repetidos.map((r) => [r.status, r.json.tiempo?.tramos]), Array(5).fill([201, []]), '🔴 ha vuelto lo quitado');
    assert.deepEqual([(await apuntar(envio, otro)).status, (await apuntar(envio, otro)).json.error], [409, 'tramo_clave_repetida']);
    assert.equal(await prisma.parteTramo.count({ where: { merchantId: m.id } }), 0);
    assert.equal((await apuntar({ ...envio, claveEnvio: 'envio-nuevo-1' })).json.tiempo.tramos.length, 1);

    // El rastro llega cuando el envío repetido ya había mirado y espera al parte: tampoco vuelve.
    let tarde;
    const justo = { minutos: 10, claveEnvio: 'envio-justo-1' };
    await prisma.$transaction(async (tx) => {
      await tx.parteTrabajo.update({ where: { id: parte.id }, data: { obra: 'Obra' } });
      tarde = apuntar(justo);
      await new Promise((ok) => setTimeout(ok, 1000));
      await prisma.auditLog.create({ data: { merchantId: m.id, action: 'tramo_quitado', entityType: 'parte', entityId: parte.id, meta: { claveEnvio: justo.claveEnvio } } });
    }, { timeout: 10_000 });
    assert.deepEqual([(await tarde).status, (await tarde).json.tiempo?.tramos.map((t) => t.minutos)], [201, [45]], '🔴 ha vuelto lo que se estaba quitando');
  }));
