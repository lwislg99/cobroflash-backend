// SCRUM-2121 · `POST /admin/products/import` (el importador CSV VIEJO del tarifario) YA NO EXISTE.
//
// Desde SCRUM-2050d la pantalla de productos importa por `/import/analizar` y `/import/ejecutar`
// (`public/dashboard/js/importadorCatalogo.js`), y la ruta vieja se quedó sin nadie que la llamara
// (S2, SCRUM-2050 c.23748; declarada «PENDIENTE DE RETIRAR» en `scripts/_sin-consumir-declarados.json`).
// Una ruta de escritura en bloque sin pantalla es una puerta más al tarifario que nadie mira.
//
// Se mide por HTTP contra la app REAL (`dist/app.js`, con `requireAuth` y `requireRole`), con la sesión
// del PROPIETARIO (rol `admin`): si siguiera montada, el propietario llegaría a su handler. Mismo patrón
// que `scrum1905-import-viejo-con-numero` (SCRUM-1955) y `scrum1250b-pay-unpay-desmontadas`.
//
// 🔴 EL POSITIVO SE SIEMBRA: `/admin/products/no-existe-2121` no ha existido nunca y es la referencia de
// «no montada»; la ruta vieja tiene que contestar EXACTAMENTE lo mismo. Y el CONTROL de que el banco llega
// a los handlers del mismo router: `/import/analizar` sin fichero contesta su 400 `sin_fichero`, que sólo
// escribe su handler.
//
// La función de dominio `importProductsCsv` se queda (la siguen probando `scrum339`); se declara sin
// llamador en `scripts/_sin-consumir-declarados.json` y en `tests/_huerfanos-declarados.mjs`.

import test from 'node:test';
import assert from 'node:assert/strict';
import { bancoDePrisma, montarAppReal, sesionesDe } from './_banco-camino-real.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // La ruta vieja vuelve a estar montada (con su gate de admin, como estaba): el propietario llega a
    // un handler y contesta 200 → ROJO.
    fichero: 'src/modules/products/app/routes/products.routes.ts',
    de: "router.post('/import/analizar', requireRole('admin'), async (req, res) => {",
    a: "router.post('/import', requireRole('admin'), (_req, res) => res.json({ ok: true })); router.post('/import/analizar', requireRole('admin'), async (req, res) => {",
    cae: 'SCRUM-2121 · POST /admin/products/import (el CSV viejo) da el 404 de «no montada»',
  },
];

const MERCHANT = 2121;
const TECNICO = { id: 21212, name: 'Técnico 2121', role: 'tecnico', active: true, merchantId: MERCHANT };
const REFERENCIA = '/admin/products/no-existe-2121';
const VIEJA = '/admin/products/import';

test('SCRUM-2121 · POST /admin/products/import (el CSV viejo) da el 404 de «no montada»', async () => {
  const ses = sesionesDe(MERCHANT, TECNICO);
  bancoDePrisma().programar({
    authSession: ses.tabla,
    merchant: { findUnique: async () => ses.merchant },
    teamMember: { findFirst: async () => null },
    // Si la ruta siguiera montada, su handler no tocaría la base con un CSV sin filas de datos: se
    // contesta igual. Estos dobles sólo evitan que un acceso inesperado se lea como un 404.
    product: { findFirst: async () => null, create: async ({ data }) => ({ id: 1, ...data }) },
  });
  const app = await montarAppReal();
  const token = ses.PROPIETARIO;

  const ref = await app.pedir(REFERENCIA, { token, metodo: 'POST', cuerpo: {} });
  assert.equal(ref.status, 404, `🔴 CIEGO: la referencia sembrada no da 404 (${ref.status}); el banco no distingue «no montada»`);

  const control = await app.pedir('/admin/products/import/analizar', { token, metodo: 'POST', cuerpo: {} });
  assert.deepEqual([control.status, control.json?.error], [400, 'sin_fichero'],
    `🔴 CIEGO: el banco no llega a los handlers de /admin/products (${control.status} ${control.texto})`);

  const r = await app.pedir(VIEJA, { token, metodo: 'POST', cuerpo: { csv: 'name;price\n' } });
  assert.equal(r.status, 404, `🔴 POST ${VIEJA} contesta ${r.status}: la ruta vieja sigue montada (SCRUM-2121 la retira)`);
  assert.equal(r.texto.replace(VIEJA, REFERENCIA), ref.texto,
    `🔴 POST ${VIEJA} da 404 pero no el de «no montada»: lo contesta un handler, no el final de la cadena`);
});
