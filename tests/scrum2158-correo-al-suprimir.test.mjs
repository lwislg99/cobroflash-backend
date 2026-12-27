// tests/scrum2158-correo-al-suprimir.test.mjs — SCRUM-2158 (RGPD-1).
//
// `Merchant.email` es `@unique`. Si la supresión escribe el MISMO texto en todas las empresas, la
// primera se anonimiza y la segunda revienta contra la primera (P2002), con la anotación ya hecha.
//
// Dos miradas distintas:
//   · CONTRA POSTGRES (desechable), que es quien sabe lo que es un índice único;
//   · contra `schema.prisma`, sin base, para que un campo único que entre MAÑANA en la lista caiga aquí
//     también en `npm test`, donde el primero se salta.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseBDSegura } from '../scripts/_db-guard.mjs';
import { withMerchant } from './_merchant-fixture.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { suprimirMerchant } = await import('../dist/modules/system/domain/supresionMerchant.service.js');
const { CAMPOS_PERSONALES, REDACTADO, redaccionesPara } =
  await import('../dist/modules/system/domain/anonimizarMerchant.js');

const URL_BANCO = process.env.LIBRO_PG_URL || '';
const SELLO = `r${process.pid}`;

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/system/domain/anonimizarMerchant.ts',
    de: "  merchant: ['email', 'slug'],\n});",
    a: "  merchant: ['slug'],\n});",
    cae: 'SCRUM-2158 · ningún campo único se redacta con un texto fijo',
  },
];

function exigirBancoDesechable(url) {
  const p = parseBDSegura(url);
  assert.ok(p, '🔴 LIBRO_PG_URL no es legible.');
  assert.ok(['127.0.0.1', 'localhost', '::1'].includes(p.host), `🔴 «${p.host}» no es loopback y esto BORRA datos.`);
  assert.ok(p.base.endsWith('_test'), `🔴 «${p.base}» no termina en «_test».`);
  return `${p.host}:${p.puerto}/${p.base}`;
}

/** Los campos `@unique` de un modelo, leídos del esquema: `{ campo, opcional }`. */
function unicosDe(esquema, clave) {
  const modelo = clave[0].toUpperCase() + clave.slice(1);
  const cuerpo = new RegExp(`^model ${modelo} \\{\\r?\\n([\\s\\S]*?)^\\}`, 'm').exec(esquema)?.[1];
  assert.ok(cuerpo, `🔴 no encuentro «model ${modelo}» en schema.prisma: no he podido mirar.`);
  return cuerpo.split(/\r?\n/)
    .map((l) => /^\s*(\w+)\s+(\S+)[^/]*\s@unique\b/.exec(l))
    .filter(Boolean)
    .map(([, campo, tipo]) => ({ campo, opcional: tipo.endsWith('?') }));
}

test('SCRUM-2158 · ningún campo único se redacta con un texto fijo', () => {
  const esquema = fs.readFileSync(path.join(RAIZ, 'prisma/schema.prisma'), 'utf8');
  const mirados = [];
  for (const [modelo, campos] of Object.entries(CAMPOS_PERSONALES)) {
    const data = redaccionesPara(modelo);
    for (const { campo, opcional } of unicosDe(esquema, modelo)) {
      if (!campos.includes(campo)) continue;
      mirados.push(`${modelo}.${campo}`);
      if (!opcional) {
        // SCRUM-2167 · único y obligatorio: no se puede vaciar, así que cada fila lleva un valor distinto.
        assert.notEqual(data[campo], null, `🔴 ${modelo}.${campo} es obligatorio: no se puede vaciar.`);
        assert.notEqual(data[campo], redaccionesPara(modelo)[campo],
          `🔴 ${modelo}.${campo} es único y dos filas llevarían el mismo valor: la segunda chocaría con la primera.`);
        continue;
      }
      assert.equal(data[campo], null,
        `🔴 ${modelo}.${campo} es único y se redacta con un valor fijo: la segunda supresión chocaría con la primera.`);
    }
  }
  // SUELO: sin esto, un lector del esquema que no ve ningún único daría el mismo verde.
  assert.deepEqual(mirados, ['merchant.email', 'merchant.slug', 'teamMember.email'], '🔴 ha cambiado qué campos personales son únicos: míralo.');
});

test('SCRUM-2158 · lo que no es único se sigue redactando con el texto de siempre', () => {
  for (const [modelo, campos] of Object.entries(CAMPOS_PERSONALES)) {
    const data = redaccionesPara(modelo);
    assert.deepEqual(Object.keys(data), [...campos], `🔴 ${modelo}: un campo personal se ha quedado sin redactar.`);
    for (const c of campos) {
      // SCRUM-2198 · `equipment.externalRef` es única por empresa (`@@unique` con `merchantId`): también se vacía.
      if (['merchant.email', 'merchant.slug', 'teamMember.email', 'equipment.externalRef'].includes(`${modelo}.${c}`)) continue;
      assert.equal(data[c], REDACTADO, `🔴 ${modelo}.${c} ya no se redacta con el texto reconocible.`);
    }
  }
});

test('SCRUM-2158 · CONTRA POSTGRES: dos empresas seguidas se anonimizan, y ninguna deja rastro de su correo',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' },
  async (t) => {
    t.diagnostic(`banco: ${exigirBancoDesechable(URL_BANCO)}`);
    const { PrismaClient } = await import('@prisma/client');
    const prisma = new PrismaClient({ datasourceUrl: URL_BANCO });
    const actor = { tipo: 'pro_propietario', teamMemberId: null };
    const alta = (n) => ({ name: `QA 2158 ${n} ${SELLO}`, email: `rgpd2158.${n}.${SELLO}@qa.invalid`, taxId: 'B12345678' });
    try {
      await withMerchant(prisma, alta('uno'), async (a) => {
        await withMerchant(prisma, alta('dos'), async (b) => {
          for (const m of [a, b]) {
            // SUELO: antes de suprimir, la marca del correo SÍ está en la fila que se va a mirar después.
            const antes = JSON.stringify(await prisma.merchant.findUnique({ where: { id: m.id } }));
            assert.ok(antes.includes('rgpd2158'), '🔴 la fila no lleva la marca: la comprobación de después no miraría nada.');
            const r = await suprimirMerchant({ merchantId: m.id, actor, db: prisma });
            assert.equal(r.ok, true, `🔴 la supresión de ${m.id} no completó: ${r.motivo}`);
          }
          const filas = await prisma.merchant.findMany({ where: { id: { in: [a.id, b.id] } } });
          assert.equal(filas.length, 2, '🔴 la fila de la empresa ha desaparecido: se anonimiza, no se borra.');
          for (const f of filas) {
            assert.equal(f.name, REDACTADO, '🔴 el nombre sigue ahí.');
            assert.equal(f.email, null, '🔴 el correo no ha quedado vacío.');
            assert.ok(!JSON.stringify(f).includes('rgpd2158'), '🔴 el correo sobrevive en otra columna de la empresa.');
          }
        });
      });
    } finally {
      await prisma.$disconnect();
    }
  });
