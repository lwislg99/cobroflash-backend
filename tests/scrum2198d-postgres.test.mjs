// tests/scrum2198d-postgres.test.mjs — SCRUM-2198
//
// Lo de los otros dos ficheros de SCRUM-2198d, contra un Postgres DESECHABLE (`LIBRO_PG_URL`): las rutas de equipo
// con un DNI guardado, el borrado de una instalación, la descarga completa y la supresión. Necesita banco porque
// quien omite una columna, o la escribe, es el motor: un doble sólo prueba que se le pidió.
import './_staging-db.mjs';
import { URL_BANCO } from './_banco-libro.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import util from 'node:util';
import { createRequire } from 'node:module';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113
import { reqDeSesion } from './_arnes-de-router.mjs';

const requiere = createRequire(import.meta.url);
const DNI = '00000000T'; // el DNI de ejemplo de la norma: no es de nadie
const cargar = async () => ({
  ...(await import('../dist/core/db/prisma.js')), ...(await import('../dist/modules/system/customerAdmin.js')),
  ...(await import('../dist/modules/system/domain/anonimizarMerchant.js')), ...(await import('../dist/modules/system/domain/supresionMerchant.service.js')),
  ...(await import('../dist/modules/exports/domain/portabilidadCompleta.js')),
});
after(async () => { if (URL_BANCO) await (await cargar()).prisma.$disconnect(); });

test('CONTRA POSTGRES: con el DNI guardado, las rutas de equipo no lo devuelven ni lo registran, y un técnico no entra',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, async () => {
    const { prisma } = await cargar();
    const express = requiere('express');
    const router = requiere('../dist/modules/team/app/routes/team.routes.js').default;
    const sello = `${process.pid}-${Date.now()}`;
    const salida = [];
    const mudos = ['log', 'info', 'warn', 'error'].map((k) => [k, console[k]]);
    await withMerchant(prisma, { name: 'QA 2198d DNI', email: `qa-2198d-${sello}@test.local` }, async (m) => {
      const alta = (n) => prisma.teamMember.create({
        data: { merchantId: m.id, name: `Técnico ${n}`, email: `t${n}.${sello}@qa.invalid`, status: 'active', identityDoc: DNI } });
      const [uno, otro] = [await alta(1), await alta(2)];
      const pedir = async (metodo, ruta, { rol = 'admin', cuerpo } = {}) => {
        const app = express();
        app.use(express.json());
        app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol, merchantId: m.id, teamMemberId: rol === 'tecnico' ? uno.id : null })); next(); });
        app.use('/admin/team', router);
        const srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
        try {
          // `node:http` con `agent: false`, no `fetch`: contra un servidor propio aborta el proceso al cerrar (SCRUM-560).
          return await new Promise((ok, ko) => {
            const pet = http.request({ host: '127.0.0.1', port: srv.address().port, path: ruta, method: metodo, agent: false,
              headers: { 'content-type': 'application/json' } }, (res) => {
              const trozos = [];
              res.on('data', (c) => trozos.push(c));
              res.on('end', () => ok({ status: res.statusCode, texto: Buffer.concat(trozos).toString('utf8') }));
            });
            pet.on('error', ko);
            pet.end(cuerpo && JSON.stringify(cuerpo));
          });
        } finally { await new Promise((ok) => srv.close(ok)); }
      };
      for (const [k] of mudos) console[k] = (...a) => salida.push(util.format(...a));
      let respuestas;
      try {
        respuestas = [
          await pedir('GET', '/admin/team'),
          await pedir('PUT', `/admin/team/${uno.id}`, { cuerpo: { name: 'Otro nombre', identityDoc: 'X0000000T' } }),
          await pedir('DELETE', `/admin/team/${otro.id}`),
        ];
        for (const [metodo, ruta] of [['GET', '/admin/team'], ['PUT', `/admin/team/${otro.id}`]]) {
          assert.equal((await pedir(metodo, ruta, { rol: 'tecnico', cuerpo: metodo === 'PUT' ? { name: 'x' } : undefined })).status, 403);
        }
      } finally { for (const [k, f] of mudos) console[k] = f; }

      assert.deepEqual(respuestas.map((r) => r.status), [200, 200, 200]);
      assert.ok(respuestas[1].texto.includes('Otro nombre'), 'CIEGO: la edición no ha devuelto la ficha');
      for (const texto of [...respuestas.map((r) => r.texto), JSON.stringify([uno, otro]), ...salida]) {
        assert.ok(!texto.includes(DNI) && !texto.includes('identityDoc'), `🔴 sale el DNI: ${texto}`);
      }
      // Control: el DNI está guardado, no lo ha cambiado nadie, y quien lo pide por su nombre lo tiene.
      assert.deepEqual(await prisma.teamMember.findUnique({ where: { id: uno.id }, select: { identityDoc: true } }), { identityDoc: DNI });
    });
  });

test('CONTRA POSTGRES: la instalación se borra con sus detectores; la descarga lleva el DNI; tapar alcanza lo guardado',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, async () => {
    const { prisma, borrarEquipo, construirPaquete, datasetACsv, camposDe, suprimirMerchant, REDACTADO } = await cargar();
    const sello = `${process.pid}-${Date.now()}`;
    await withMerchant(prisma, { name: 'QA 2198d', email: `qa-2198d-b-${sello}@test.local` }, async (m) => {
      const merchantId = m.id;
      const cli = await prisma.customer.create({ data: { merchantId, name: 'Cliente' } });
      const alta = (data) => prisma.equipment.create({ data: { merchantId, customerId: cli.id, type: 'Alarma', name: 'x', ...data } });
      const montar = async (n) => {
        const inst = await alta({ externalRef: `REF-${n}`, contractRef: `CT-${n}`, details: { grado: 2 } });
        const det = await alta({ parentId: inst.id, location: 'Dormitorio principal' });
        return { inst, det };
      };
      const [una, otra, tercera] = [await montar(1), await montar(2), await montar(3)];
      await prisma.merchant.update({ where: { id: merchantId }, data: { licenseNumber: 'AUT-2198' } });
      const lista = await prisma.maintenanceChecklist.create({ data: { merchantId, name: 'Anual', intervalMonths: 12, items: [{ id: 'a' }] } });
      const plan = await prisma.maintenancePlan.create({
        data: { merchantId, customerId: cli.id, title: 'Anual', intervalMonths: 12, nextDueAt: new Date(), equipmentId: una.inst.id, checklistId: lista.id, proposeQuote: false } });
      const job = await prisma.job.create({ data: { merchantId, customerId: cli.id, equipmentId: una.det.id, maintenancePlanId: plan.id } });
      const tec = await prisma.teamMember.create({ data: { merchantId, name: 'Técnico', email: `t.${sello}@qa.invalid`, identityDoc: DNI } });

      assert.equal(await borrarEquipo(merchantId, cli.id, una.inst.id), true);
      assert.deepEqual((await prisma.equipment.findMany({ where: { merchantId }, orderBy: { id: 'asc' } })).map((e) => e.id), [otra.inst.id, otra.det.id, tercera.inst.id, tercera.det.id]);
      assert.equal((await prisma.job.findUnique({ where: { id: job.id } })).equipmentId, null);

      const paquete = await construirPaquete(prisma, merchantId);
      const csv = (modelo) => datasetACsv(paquete.find((d) => d.modelo === modelo), camposDe(modelo));
      assert.ok(csv('TeamMember').includes(DNI), 'la columna del DNI sale con su dato, no vacía');
      assert.ok(csv('MaintenanceChecklist').includes('Anual') && csv('Equipment').includes('CT-2'));

      const r = await suprimirMerchant({ merchantId, actor: { tipo: 'pro_propietario', teamMemberId: null }, db: prisma });
      assert.equal(r.ok, true, r.motivo);
      assert.equal((await prisma.teamMember.findUnique({ where: { id: tec.id }, select: { identityDoc: true } })).identityDoc, REDACTADO);
      const det = await prisma.equipment.findUnique({ where: { id: otra.det.id } });
      const inst = await prisma.equipment.findUnique({ where: { id: otra.inst.id } });
      assert.deepEqual([det.location, inst.contractRef, det.parentId], [REDACTADO, REDACTADO, otra.inst.id]);
      // Dos instalaciones con referencia: si llevaran el mismo texto, el índice único tumbaría la supresión entera.
      const refs = await prisma.equipment.findMany({ where: { id: { in: [otra.inst.id, tercera.inst.id] } }, select: { externalRef: true } });
      assert.deepEqual(refs, [{ externalRef: null }, { externalRef: null }]);
      assert.equal((await prisma.merchant.findUnique({ where: { id: merchantId } })).licenseNumber, REDACTADO);
    });
  });
