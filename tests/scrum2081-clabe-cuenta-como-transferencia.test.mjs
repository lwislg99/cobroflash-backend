// tests/scrum2081-clabe-cuenta-como-transferencia.test.mjs — SCRUM-2081, punto 1
//
// UN NEGOCIO MEXICANO CON CLABE Y SIN IBAN PUEDE COBRAR POR TRANSFERENCIA, Y EL PANEL LO SABE.
//
// `viasDeCobro` miraba sólo el IBAN; la página de pago (`/pay/bank`) y el selector del cliente
// llevan desde SCRUM-910 la regla de `transferenciaDisponible`: CLABE para México, IBAN para
// cualquiera. Desde SCRUM-2025 el editor de presupuestos DESACTIVA la casilla de Transferencia
// cuando `viasDeCobro.transferencia` es false, así que ese negocio la perdía.
//
// ① la regla, sobre el dominio compilado · ② el dato llega por la ruta: `GET /admin/merchant` de la
// app REAL de `dist/` (`_banco-camino-real.mjs`), con un doble que devuelve sólo lo del `select`.
//
// NO mide el punto 2 del ticket (la tarjeta del negocio de demostración): espera una decisión.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { montarAppReal, bancoDePrisma, sesionesDe } from './_banco-camino-real.mjs';

const require_ = createRequire(path.join(path.resolve(import.meta.dirname, '..'), 'package.json'));

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // El defecto: vuelve a mirar sólo el IBAN.
    fichero: 'src/modules/billing/domain/viasDeCobro.ts',
    de: '  const transferencia = transferenciaDisponible(entrada);\n',
    a: "  const transferencia = typeof entrada.iban === 'string' && entrada.iban.trim().length > 0;\n",
    cae: '2081 ① · viasDeCobro.transferencia: CLABE en México, IBAN en cualquiera, sin ninguno no',
  },
  { // La ruta deja de pasar la CLABE.
    fichero: 'src/app.ts',
    de: '      clabe: merchant.clabe,\n',
    a: '      clabe: null,\n',
    cae: '2081 ② · GET /admin/merchant: la CLABE y el país llegan a viasDeCobro',
  },
  { // La ruta deja de pasar el país: la CLABE no vale sin México.
    fichero: 'src/app.ts',
    de: '      country: merchant.country,\n      iban: merchant.iban,\n',
    a: "      country: 'ES',\n      iban: merchant.iban,\n",
    cae: '2081 ② · GET /admin/merchant: la CLABE y el país llegan a viasDeCobro',
  },
];

const IBAN = 'ES9121000418450200051332';
const CLABE = '002010077777777771';

/** [país, iban, clabe, ¿hay transferencia?] */
const CASOS = [
  ['MX', null, CLABE, true],   // 🔴 el del ticket
  ['MX', IBAN, null, true], ['MX', IBAN, CLABE, true], ['MX', null, null, false], ['MX', '  ', '  ', false],
  // España, lo mismo que antes: manda el IBAN, y una CLABE suelta no cuenta (`/pay/bank` no la pinta).
  ['ES', IBAN, null, true], ['ES', IBAN, CLABE, true], ['ES', null, null, false], ['ES', null, CLABE, false],
];
const nombre = ([pais, iban, clabe]) => `${pais} iban=${JSON.stringify(iban)} clabe=${JSON.stringify(clabe)}`;

const APP = await montarAppReal();
test.after(() => APP.cerrar());
const { viasDeCobro } = require_('./dist/modules/billing/domain/viasDeCobro.js');

test('2081 ① · viasDeCobro.transferencia: CLABE en México, IBAN en cualquiera, sin ninguno no', () => {
  for (const caso of CASOS) {
    const [country, iban, clabe, esperado] = caso;
    const v = viasDeCobro({ country, iban, clabe, bizumPhone: null, whatsappPhone: null, connectStatus: 'none', flagBizum: false });
    assert.deepEqual([v.transferencia, v.cobroManual], [esperado, esperado], nombre(caso));
  }
});

test('2081 ② · GET /admin/merchant: la CLABE y el país llegan a viasDeCobro', async () => {
  const sesiones = sesionesDe(2, { id: 9, name: 'T', role: 'tecnico', status: 'active' });
  for (const caso of CASOS) {
    const [country, iban, clabe, esperado] = caso;
    const fila = { id: 2, name: 'QA 2081', email: 'qa2081@test.local', country, iban, clabe, flags: null, connectStatus: 'none', bizumPhone: null, whatsappPhone: null };
    bancoDePrisma().programar({
      authSession: sesiones.tabla,
      merchant: { findUnique: async ({ select }) => Object.fromEntries(Object.keys(select).filter((k) => select[k]).map((k) => [k, fila[k]])) },
    });
    const r = await APP.pedir('/admin/merchant', { token: sesiones.PROPIETARIO });
    assert.equal(r.status, 200, `🔴 CIEGO: contestó ${r.status}: ${r.texto.slice(0, 200)}`);
    assert.equal(r.json.viasDeCobro.transferencia, esperado, nombre(caso));
  }
});
