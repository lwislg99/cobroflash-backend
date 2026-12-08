// SCRUM-1905 · BUG HEREDADO (regla 37, misma zona): el `POST /admin/customers/import` VIEJO creaba
// los clientes con `prisma.customer.create` a pelo, ESQUIVANDO la numeración por empresa de
// SCRUM-1906 (`reservarNumeroDeCliente`): salían con `numero = null` y el censo B no los veía.
// SCRUM-1905 lo arregló, y este fichero lo medía por el handler real de esa ruta.
//
// SCRUM-1955 parte 1 · esa ruta y `/import/preparar` se RETIRARON con el modal viejo: la promesa de
// hoy es que YA NO EXISTEN, así que ningún alta puede entrar por ellas sin número. Se mide por HTTP
// contra la app REAL (`dist/app.js`, con `requireAuth` y `requireRole`), con la sesión del
// PROPIETARIO (rol `admin`): si siguieran montadas, el propietario llegaría a su handler.
// Mismo patrón que `scrum1250b-pay-unpay-desmontadas.test.mjs`.
//
// 🔴 EL POSITIVO SE SIEMBRA: `/admin/customers/no-existe-1955` no ha existido nunca y es la
// referencia de «no montada»; las dos rutas viejas tienen que contestar EXACTAMENTE lo mismo. Y el
// CONTROL de que el banco llega a los handlers del mismo router: `/import/analizar` sin fichero
// contesta su 400 `sin_fichero`, que sólo escribe su handler.
//
// La numeración por empresa del importador NUEVO la prueban hoy:
//   · `tests/scrum1905-importador-motor.test.mjs` «ejecutar: crea con merchantId y número por
//     empresa; repetir el MISMO plan no duplica» (`ejecutarImportacion`, la función de /import/ejecutar);
//   · `tests/scrum1022-importa-xlsx-real.test.mjs` «CONTROL POSITIVO: un CSV normal (no .xlsx) sigue
//     exactamente igual que antes» (por el handler de /import/ejecutar: merchant de la sesión y número 1).

import test from 'node:test';
import assert from 'node:assert/strict';
import { bancoDePrisma, montarAppReal, sesionesDe } from './_banco-camino-real.mjs';

const MERCHANT = 1955;
const TECNICO = { id: 19552, name: 'Técnico 1955', role: 'tecnico', active: true, merchantId: MERCHANT };
const REFERENCIA = '/admin/customers/no-existe-1955';

test('SCRUM-1905 · bug heredado: el /import VIEJO ya no existe (SCRUM-1955) — POST /import y /import/preparar dan el 404 de «no montada»', async () => {
  const ses = sesionesDe(MERCHANT, TECNICO);
  bancoDePrisma().programar({
    authSession: ses.tabla,
    merchant: { findUnique: async () => ses.merchant },
    teamMember: { findFirst: async () => null },
  });
  const app = await montarAppReal();
  const token = ses.PROPIETARIO;

  const ref = await app.pedir(REFERENCIA, { token, metodo: 'POST', cuerpo: {} });
  assert.equal(ref.status, 404, `🔴 CIEGO: la referencia sembrada no da 404 (${ref.status}); el banco no distingue «no montada»`);

  const control = await app.pedir('/admin/customers/import/analizar', { token, metodo: 'POST', cuerpo: {} });
  assert.deepEqual([control.status, control.json?.error], [400, 'sin_fichero'],
    `🔴 CIEGO: el banco no llega a los handlers de /admin/customers (${control.status} ${control.texto})`);

  for (const ruta of ['/admin/customers/import', '/admin/customers/import/preparar']) {
    const r = await app.pedir(ruta, { token, metodo: 'POST', cuerpo: { fichero: 'eA==', mapeo: { name: 0 } } });
    assert.equal(r.status, 404, `🔴 POST ${ruta} contesta ${r.status}: la ruta vieja sigue montada (SCRUM-1955 la retiró)`);
    assert.equal(r.texto.replace(ruta, REFERENCIA), ref.texto,
      `🔴 POST ${ruta} da 404 pero no el de «no montada»: lo contesta un handler, no el final de la cadena`);
  }
});
