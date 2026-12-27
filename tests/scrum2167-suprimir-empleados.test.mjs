// tests/scrum2167-suprimir-empleados.test.mjs — SCRUM-2167 (RGPD-1).
//
// La supresión de una empresa tapaba a la empresa y a sus clientes, y dejaba en claro el nombre y el
// correo de sus EMPLEADOS y su dirección web (`Merchant.slug`, que suele salir del nombre del negocio).
//
// `TeamMember.email` es único Y obligatorio: ni se puede vaciar ni puede llevar el mismo texto en dos
// filas. Se escribe un valor distinto por fila que no dice de quién era.
//
//   · CONTRA POSTGRES (desechable): quien hace cumplir el índice único es el motor;
//   · sin base: la forma del valor nuevo, y que cada empleado se escribe por su cuenta y SOLO los de la
//     empresa que se suprime. Corre siempre.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBDSegura } from '../scripts/_db-guard.mjs';
import { withMerchant } from './_merchant-fixture.mjs';

const { suprimirMerchant } = await import('../dist/modules/system/domain/supresionMerchant.service.js');
const { REDACTADO, redaccionesPara } = await import('../dist/modules/system/domain/anonimizarMerchant.js');

const URL_BANCO = process.env.LIBRO_PG_URL || '';
const SELLO = `r${process.pid}`;
const ACTOR = { tipo: 'pro_propietario', teamMemberId: null };
/** `.invalid` no resuelve nunca (RFC 2606): a esa dirección no puede llegar ningún correo. */
const CORREO_TAPADO = /^suprimido-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}@suprimido\.invalid$/;

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/system/domain/anonimizarMerchant.ts',
    de: "  teamMember: ['name', 'email', 'identityDoc'],",
    a: "  teamMember: ['name', 'identityDoc'],",
    cae: 'SCRUM-2167 · cada empleado se tapa por su cuenta, y solo los de la empresa que se suprime',
  },
  {
    fichero: 'src/modules/system/domain/supresionMerchant.service.ts',
    de: "      const where = modelo === 'merchant' ? { id: merchantId } : { merchantId };",
    a: "      const where = modelo === 'merchant' ? { id: merchantId } : {};",
    cae: 'SCRUM-2167 · cada empleado se tapa por su cuenta, y solo los de la empresa que se suprime',
  },
  {
    fichero: 'src/modules/system/domain/supresionMerchant.service.ts',
    de: '          const una = await tx[modelo].updateMany({ where: { ...where, id }, data: redaccionesPara(modelo) });',
    a: '          const una = await tx[modelo].updateMany({ where: { ...where, id }, data: { ...redaccionesPara(modelo), email: "igual@suprimido.invalid" } });',
    cae: 'SCRUM-2167 · cada empleado se tapa por su cuenta, y solo los de la empresa que se suprime',
  },
  {
    fichero: 'src/modules/system/domain/anonimizarMerchant.ts',
    de: "  merchant: ['email', 'slug'],",
    a: "  merchant: ['email'],",
    cae: 'SCRUM-2167 · la dirección web se vacía',
  },
];

function exigirBancoDesechable(url) {
  const p = parseBDSegura(url);
  assert.ok(p, '🔴 LIBRO_PG_URL no es legible.');
  assert.ok(['127.0.0.1', 'localhost', '::1'].includes(p.host), `🔴 «${p.host}» no es loopback y esto BORRA datos.`);
  assert.ok(p.base.endsWith('_test'), `🔴 «${p.base}» no termina en «_test».`);
  return `${p.host}:${p.puerto}/${p.base}`;
}

test('SCRUM-2167 · la dirección web se vacía', () => {
  const data = redaccionesPara('merchant');
  assert.ok('slug' in data, '🔴 la dirección web de la empresa no se toca al suprimirla.');
  assert.equal(data.slug, null, '🔴 la dirección web es única: con un texto fijo, la segunda supresión choca.');
});

test('SCRUM-2167 · cada empleado se tapa por su cuenta, y solo los de la empresa que se suprime', async () => {
  const equipo = [
    { id: 1, merchantId: 7, name: 'Ana Ruiz', email: 'ana@ruiz.test' },
    { id: 2, merchantId: 7, name: 'Luis Ruiz', email: 'luis@ruiz.test' },
    { id: 3, merchantId: 8, name: 'Eva Otra', email: 'eva@otra.test' },
  ];
  const casa = (where = {}) => (f) => Object.entries(where).every(([k, v]) => f[k] === v);
  const db = new Proxy({}, {
    get: (_t, modelo) => (modelo === '$transaction' ? async (f) => f(db) : {
      findMany: async ({ where } = {}) => (modelo === 'teamMember' ? equipo.filter(casa(where)).map(({ id }) => ({ id })) : []),
      updateMany: async ({ where, data }) => {
        const filas = modelo === 'teamMember' ? equipo.filter(casa(where)) : [];
        for (const f of filas) Object.assign(f, data);
        return { count: filas.length };
      },
    }),
  });

  const r = await suprimirMerchant({ merchantId: 7, actor: ACTOR, db, auditar: async () => {} });
  assert.equal(r.ok, true, `🔴 la supresión no completó: ${r.motivo}`);
  const [ana, luis, eva] = equipo;
  for (const f of [ana, luis]) {
    assert.equal(f.name, REDACTADO, '🔴 el nombre de un empleado sigue en claro.');
    assert.match(f.email, CORREO_TAPADO, '🔴 el correo de un empleado sigue en claro, o el valor nuevo no es el esperado.');
  }
  assert.notEqual(ana.email, luis.email, '🔴 dos empleados con el mismo valor: el índice único tumbaría la supresión.');
  assert.deepEqual(eva, { id: 3, merchantId: 8, name: 'Eva Otra', email: 'eva@otra.test' },
    '🔴 se ha tocado a un empleado de OTRA empresa.');
  assert.deepEqual(r.redactados.find((x) => x.modelo === 'teamMember'), { modelo: 'teamMember', filas: 2 },
    '🔴 el resultado no dice cuántos empleados se han tapado.');
});

test('SCRUM-2167 · CONTRA POSTGRES: dos empresas con empleados se tapan enteras, y la tercera queda intacta',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' },
  async (t) => {
    t.diagnostic(`banco: ${exigirBancoDesechable(URL_BANCO)}`);
    const { PrismaClient } = await import('@prisma/client');
    const prisma = new PrismaClient({ datasourceUrl: URL_BANCO });
    const MARCA = 'rgpd2167';
    const alta = (n) => ({
      name: `QA 2167 ${n} ${SELLO}`, email: `${MARCA}.${n}.${SELLO}@qa.invalid`, taxId: 'B12345678', slug: `${MARCA}-${n}-${SELLO}`,
    });
    const contratar = async (m, n) => {
      for (const [i, status] of ['active', 'invited', 'suspended'].entries()) {
        await prisma.teamMember.create({
          data: { merchantId: m.id, name: `${MARCA} empleado ${i}`, email: `${MARCA}.${n}.${i}.${SELLO}@qa.invalid`, status },
        });
      }
    };
    const foto = async (m) => JSON.stringify([
      await prisma.merchant.findUnique({ where: { id: m.id } }),
      await prisma.teamMember.findMany({ where: { merchantId: m.id }, orderBy: { id: 'asc' } }),
    ]);
    try {
      await withMerchant(prisma, alta('uno'), async (a) => {
        await withMerchant(prisma, alta('dos'), async (b) => {
          await withMerchant(prisma, alta('tres'), async (ajena) => {
            for (const [m, n] of [[a, 'uno'], [b, 'dos'], [ajena, 'tres']]) await contratar(m, n);
            const ajenaAntes = await foto(ajena);
            for (const m of [a, b]) {
              // SUELO: la marca SÍ está antes, en la empresa y en sus tres empleados.
              assert.ok((await foto(m)).split(MARCA).length > 7, '🔴 las filas no llevan la marca: después no se miraría nada.');
              const r = await suprimirMerchant({ merchantId: m.id, actor: ACTOR, db: prisma });
              assert.equal(r.ok, true, `🔴 la supresión de ${m.id} no completó: ${r.motivo}`);
              assert.ok(!(await foto(m)).includes(MARCA), '🔴 queda en claro algo de la empresa o de sus empleados.');
              const equipo = await prisma.teamMember.findMany({ where: { merchantId: m.id }, orderBy: { id: 'asc' } });
              assert.deepEqual(equipo.map((e) => e.status), ['active', 'invited', 'suspended'],
                '🔴 las filas de los empleados se conservan, con su estado: se tapan, no se borran.');
              for (const e of equipo) assert.match(e.email, CORREO_TAPADO);
              assert.equal((await prisma.merchant.findUnique({ where: { id: m.id } })).slug, null, '🔴 la dirección web sigue ahí.');
            }
            // Repetirla no falla: una supresión que se quedó a medias tiene que poder relanzarse.
            const otra = await suprimirMerchant({ merchantId: a.id, actor: ACTOR, db: prisma });
            assert.equal(otra.ok, true, `🔴 suprimir dos veces la misma empresa falla: ${otra.motivo}`);
            assert.equal(await foto(ajena), ajenaAntes, '🔴 se ha tocado a OTRA empresa o a sus empleados.');
          });
        });
      });
    } finally {
      await prisma.$disconnect();
    }
  });
