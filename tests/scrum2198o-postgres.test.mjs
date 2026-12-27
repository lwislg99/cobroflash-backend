// tests/scrum2198o-postgres.test.mjs — SCRUM-2198o
//
// El buscador de revisiones contra un Postgres DESECHABLE (`LIBRO_PG_URL`): dice lo mismo que la agenda de antes, ve a
// quién va cada visita y no ve nada de otra empresa. Los filtros, uno a uno, en `scrum2198o-filtros-en-el-servidor`.
import './_staging-db.mjs';
import { URL_BANCO } from './_banco-libro.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113

const cargar = () => import('../dist/core/db/prisma.js');
after(async () => { if (URL_BANCO) await (await cargar()).prisma.$disconnect(); });

test('CONTRA POSTGRES: el buscador coincide con la agenda, trae técnico y población, y no ve lo de otra empresa',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, async () => {
    const { prisma } = await cargar();
    const { buscarRevisiones, listaDeInstalaciones } = await import('../dist/modules/maintenance/domain/filtrosDeMantenimiento.js');
    const { agendaDeRevisiones } = await import('../dist/modules/maintenance/domain/agendaRevisiones.js');
    const sello = `${process.pid}-${Date.now()}`;
    const alta = (n) => ({ name: `QA 2198o ${n}`, email: `qa-2198o-${n}-${sello}@test.local`, country: 'ES' });
    const AHORA = new Date('2027-03-10T09:00:00Z');
    const buscar = (id, mas = {}) => buscarRevisiones(id, AHORA, { orden: 'vence', pagina: 1, ...mas });
    await withMerchant(prisma, alta('a'), (a) => withMerchant(prisma, alta('b'), async (b) => {
      const montar = async (m, ciudad) => {
        const merchantId = m.id;
        const cli = await prisma.customer.create({ data: { merchantId, name: `Peluquería ${ciudad}`, billingCity: ciudad } });
        const sitio = await prisma.customerSite.create({ data: { merchantId, customerId: cli.id, name: 'Local', city: ciudad, address: 'Calle Mayor 1' } });
        const lista = await prisma.maintenanceChecklist.create({ data: { merchantId, name: 'Anual', intervalMonths: 12, items: [] } });
        const inst = await prisma.equipment.create({ data: { merchantId, customerId: cli.id, customerSiteId: sitio.id, type: 'alarma', name: 'Central' } });
        await prisma.equipment.create({ data: { merchantId, customerId: cli.id, parentId: inst.id, type: 'detector', name: 'Pasillo' } });
        const planes = [];
        for (const [dia, mas] of [['2027-01-05', { lastDoneOn: new Date('2025-01-05'), maxIntervalMonths: 14 }], ['2027-03-20', {}], ['2027-09-01', {}], ['2027-01-01', { active: false }]]) {
          planes.push(await prisma.maintenancePlan.create({ data: { merchantId, customerId: cli.id, equipmentId: inst.id, checklistId: lista.id, title: 'Anual', intervalMonths: 12, nextDueAt: new Date(`${dia}T11:00:00Z`), proposeQuote: false, ...mas } }));
        }
        return { cli, planes };
      };
      const [deA] = [await montar(a, 'Alcalá'), await montar(b, 'Getafe')];
      const ana = await prisma.teamMember.create({ data: { merchantId: a.id, name: 'Ana', email: `qa-2198o-ana-${sello}@test.local`, status: 'active' } });
      const job = await prisma.job.create({ data: { merchantId: a.id, customerId: deA.cli.id, maintenancePlanId: deA.planes[1].id, status: 'agendado', assignedUserId: ana.id } });
      await prisma.jobAssignee.create({ data: { jobId: job.id, teamMemberId: ana.id } });

      const r = await buscar(a.id);
      const agenda = await agendaDeRevisiones(a.id, AHORA, 1);
      const deLaAgenda = ['vencidas', 'esteMes', 'proximas'].flatMap((k) => agenda[k].revisiones);
      assert.deepEqual(r.revisiones.map(({ estado, city, address, technicians, ...x }) => x), deLaAgenda, '🔴 la misma revisión sale distinta en las dos rutas');
      assert.deepEqual(r.revisiones.map((x) => [x.estado, x.city, x.address, x.technicians]), [
        ['pasa_del_maximo', 'Alcalá', 'Calle Mayor 1', []], ['a_punto', 'Alcalá', 'Calle Mayor 1', [{ id: ana.id, name: 'Ana' }]], ['mas_adelante', 'Alcalá', 'Calle Mayor 1', []],
      ]);
      assert.deepEqual(r.opciones.poblaciones, [{ valor: 'Alcalá', nombre: 'Alcalá', n: 3 }], '🔴 sale la población de otra empresa');
      assert.deepEqual((await buscar(a.id, { poblacionTexto: 'alcala', tecnicoTexto: 'ana', desde: '2027-03-20', hasta: '2027-03-20' })).revisiones.map((x) => x.id), [deA.planes[1].id]);
      const inst = await listaDeInstalaciones(a.id, { pagina: 1, clienteTexto: 'peluqueria' });
      assert.deepEqual(inst.instalaciones.map((i) => [i.name, i.city, i.elementCount]), [['Central', 'Alcalá', 1]]);
    }));
  });
