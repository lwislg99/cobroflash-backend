// tests/scrum2198d-dni-del-tecnico.test.mjs — SCRUM-2198
//
// EL DNI DEL TÉCNICO (`TeamMember.identityDoc`) NO SALE EN NINGUNA RESPUESTA NI EN LOS REGISTROS.
//
// Las rutas de equipo devuelven la fila ENTERA de `TeamMember`: con la columna nueva, el DNI saldría solo. Se omite
// en el cliente de Prisma (`src/core/db/prisma.ts`), que es por donde pasan todas.
//
// Sin base: el cliente REAL con el motor sustituido; se lee la consulta que habría salido. Corre siempre.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { destinoDesechable } from '../scripts/_db-guard.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/core/db/prisma.ts',
    de: '    omit: OMITIDO_POR_DEFECTO,\n',
    a: '',
    cae: 'ninguna consulta que devuelva la fila entera de un técnico pide su DNI',
  },
];

// Una URL que no lleva a ningún sitio: aquí no se abre ninguna conexión.
process.env.DATABASE_URL = 'postgresql://nadie@127.0.0.1:1/nada_test';
// Y se comprueba antes de cargar la aplicación (SCRUM-1575b): si alguien cambia la URL, no pasa de aquí.
assert.ok(destinoDesechable(process.env.DATABASE_URL).ok, 'el destino de esta prueba no es desechable');
const { prisma } = await import('../dist/core/db/prisma.js');
const equipo = await import('../dist/modules/team/domain/team.service.js');
after(() => prisma.$disconnect());

/** Todas las selecciones de `TeamMember` que lleva una consulta: la suya y las que cuelgan de otro modelo. */
function seleccionesDelTecnico(consulta) {
  const vistas = consulta.modelName === 'TeamMember' && consulta.query.selection.$scalars ? [consulta.query.selection] : [];
  const bajar = (sel) => {
    for (const [k, v] of Object.entries(sel ?? {})) {
      if (v && typeof v === 'object' && v.selection) {
        if (/^teamMembers?$/i.test(k)) vistas.push(v.selection);
        bajar(v.selection);
      }
    }
  };
  bajar(consulta.query.selection);
  return vistas;
}

test('ninguna consulta que devuelva la fila entera de un técnico pide su DNI', async () => {
  const motor = prisma._engine;
  const buenos = { request: motor.request, requestBatch: motor.requestBatch };
  const salieron = [];
  const fila = { id: 5, merchantId: 7, name: 'Ana', email: 'ana@qa.invalid', role: 'tecnico', status: 'active' };
  const contestar = (q) => { salieron.push(q); return { data: { [q.action]: /Many$/.test(q.action) && !/^find/.test(q.action) ? { count: 0 } : fila } }; };
  motor.request = async (q) => contestar(q);
  motor.requestBatch = async (qs) => qs.map(contestar);
  try {
    await equipo.updateTeamMember({ id: 5, merchantId: 7, name: 'Ana' });
    await equipo.suspendTeamMember(5, 7);
    await prisma.teamMember.create({ data: { merchantId: 7, name: 'Ana', email: 'ana@qa.invalid' } });
    await prisma.authSession.findFirst({ where: { id: 1 }, include: { teamMember: true } });
  } finally { Object.assign(motor, buenos); }

  const vistas = salieron.flatMap(seleccionesDelTecnico);
  assert.ok(vistas.length >= 6, `CIEGO: sólo se han visto ${vistas.length} selecciones de técnico en ${salieron.length} consultas`);
  for (const s of vistas) assert.equal(s.identityDoc, false, `🔴 se pide el DNI del técnico: ${JSON.stringify(s)}`);
});
