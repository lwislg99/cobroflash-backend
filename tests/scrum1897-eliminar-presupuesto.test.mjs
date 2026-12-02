// tests/scrum1897-eliminar-presupuesto.test.mjs — SCRUM-1897 (Hotfix del piloto, carril S1)
//
// El profesional no podía ELIMINAR un presupuesto: solo archivarlo (SCRUM-1273). Un presupuesto
// NO es documento fiscal y se puede borrar. Pero sus hijos mandan:
//   (a) con factura hija → 409 `presupuesto_facturado`. La factura JAMÁS se toca (regla 29).
//   (d) los gastos imputados (`Expense.quoteId`, CON FK: sin desvincular, el DELETE reventaba) y los
//       planes de mantenimiento (`MaintenancePlan.quoteId`, sin FK) se DESVINCULAN en la misma
//       transacción. El gasto y el plan son del profesional y sobreviven.
//   (e) los asignados (`QuoteAssignee`) se van por la cascada de su FK.
//   · siempre con `{ id, merchantId }`: de otro comercio → 404 (ni se confirma que exista).
// El servidor contesta CÓDIGOS, nunca frases (regla 39): la confirmación de pantalla es de S2.
//
// Contra el banco desechable (LIBRO_PG_URL): crea una factura de verdad en la tabla.
import './_staging-db.mjs'; // SCRUM-60: fuerza staging (fail-closed anti-prod)
import { URL_BANCO } from './_banco-libro.mjs'; // el banco desechable; asigna DATABASE_URL antes de cualquier dist/
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { withMerchant } from './_merchant-fixture.mjs';

const ENABLED = URL_BANCO !== '';

// Lo que me tumba (meta-guard, SCRUM-1387). Cada mutación quita UNA pieza de la cura y nombra, literal,
// el caso que debe caer. Medidas a mano el 2-dic-2026 contra el banco: mueren las tres.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Sin el cerrojo, la factura que entra en medio no frena el DELETE (y la FK le pone quoteId NULL).
    fichero: 'src/modules/quotes/domain/borradoPresupuesto.ts',
    de: 'AND "merchantId" = ${merchantId} FOR UPDATE`',
    a: 'AND "merchantId" = ${merchantId}`',
    cae: 'SCRUM-1897 · 🔴 CARRERA: una factura que entra mientras se borra gana — 409, y la factura conserva su presupuesto',
  },
  {
    // Sin la comprobación, se borra un presupuesto facturado.
    fichero: 'src/modules/quotes/domain/borradoPresupuesto.ts',
    de: "    if (facturas > 0) return 'facturado';\n",
    a: '\n',
    cae: 'SCRUM-1897 · con factura hija: 409 `presupuesto_facturado`, y el presupuesto y la factura siguen igual (regla 29)',
  },
  {
    // Sin desvincular el plan (que no tiene FK), queda apuntando a un id que ya no existe.
    fichero: 'src/modules/quotes/domain/borradoPresupuesto.ts',
    de: '    await tx.maintenancePlan.updateMany({ where: { merchantId, quoteId: id }, data: { quoteId: null } });\n',
    a: '\n',
    cae: 'SCRUM-1897 · un borrador sin factura se ELIMINA: 204, y después 404; asignados fuera, gasto y plan desvinculados y vivos',
  },
  {
    // (b) Sin mirar el trabajo que nace de él, un presupuesto que no dice «accepted» se borra y deja el trabajo huérfano.
    fichero: 'src/modules/quotes/domain/borradoPresupuesto.ts',
    de: "q.acceptedAt != null || trabajos > 0) return 'aceptado';",
    a: "q.acceptedAt != null) return 'aceptado';",
    cae: 'SCRUM-1897 · ACEPTADO: 409 `presupuesto_aceptado` — por su estado, o porque un trabajo nace de él —, y la firma del cliente sigue',
  },
  {
    // (c) Sin mirar el cobro, se borra un presupuesto con un enlace de pago vivo.
    fichero: 'src/modules/quotes/domain/borradoPresupuesto.ts',
    de: "    if (q.chargeId != null) return 'con_cobro';\n",
    a: '\n',
    cae: 'SCRUM-1897 · CON COBRO: 409 `presupuesto_con_cobro`, y el presupuesto y su cobro siguen',
  },
];

// `node:http` sin agente (SCRUM-1218g / SCRUM-560), como `scrum1871-caminos-11-en-banco`.
const pedir = (url, { method = 'GET', headers = {} } = {}) => new Promise((ok, mal) => {
  const u = new URL(url);
  const req = http.request({ host: u.hostname, port: u.port, path: u.pathname + u.search, method, headers, agent: false }, (r) => {
    const trozos = [];
    r.on('data', (t) => { trozos.push(t); });
    r.on('end', () => {
      const texto = Buffer.concat(trozos).toString('utf8');
      let json = null;
      try { json = JSON.parse(texto); } catch { /* no es JSON */ }
      ok({ status: r.statusCode, cookie: [].concat(r.headers['set-cookie'] || []).join(';'), json, texto });
    });
  });
  req.on('error', mal);
  req.end();
});

let entorno = null;
async function arrancar() {
  if (entorno) return entorno;
  const { prisma } = await import('../dist/core/db/prisma.js');
  const { app } = await import('../dist/app.js');
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  entorno = { prisma, server, base: `http://127.0.0.1:${server.address().port}` };
  return entorno;
}
after(async () => { if (entorno) await new Promise((r) => entorno.server.close(r)); });

const sello = () => `${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;

async function sesion(e, merchantId, teamMemberId = null) {
  const token = 'qa1897-' + crypto.randomBytes(12).toString('hex');
  await e.prisma.authSession.create({ data: { merchantId, teamMemberId, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) } });
  const r = await pedir(`${e.base}/auth/verify?token=${token}`);
  const cookie = r.cookie.split(';').find((c) => c.trim().startsWith('pf_session=')) || '';
  assert.ok(cookie, `no se obtuvo cookie de sesión (verify → ${r.status})`);
  return cookie.trim();
}
const tecnico = (e, merchantId) => e.prisma.teamMember.create({
  data: { merchantId, name: 'QA Técnico 1897', email: `qa-tec1897-${sello()}@test.local`, role: 'tecnico', status: 'active' },
});
const borrar = (e, id, cookie) => pedir(`${e.base}/admin/quotes/${id}`, { method: 'DELETE', headers: cookie ? { cookie } : {} });
const LINEAS = [{ concept: 'Cambio de bajante', qty: 1, price: 100, tax: 0.21 }];

function conComercio(nombre, fn) {
  return async () => {
    const e = await arrancar();
    await withMerchant(e.prisma, { name: nombre, email: `qa1897-${sello()}@test.local` }, async (m) => {
      await withMerchant(e.prisma, { name: `${nombre} (otro)`, email: `qa1897-otro-${sello()}@test.local` }, async (otro) => {
        const cliente = await e.prisma.customer.create({ data: { merchantId: m.id, name: 'Cliente 1897' } });
        const presupuesto = (extra = {}) => e.prisma.quote.create({
          data: { merchantId: m.id, customerId: cliente.id, status: 'draft', currency: 'EUR', total: '121.00', lines: LINEAS, ...extra },
        });
        await fn({ e, m, otro, cliente, presupuesto });
      });
    });
  };
}

test('SCRUM-1897 · un borrador sin factura se ELIMINA: 204, y después 404; asignados fuera, gasto y plan desvinculados y vivos',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): crea una factura de verdad · receta en docs/RUNBOOKS.md' },
  conComercio('QA 1897 borrar', async ({ e, m, cliente, presupuesto }) => {
    const q = await presupuesto();
    const tec = await tecnico(e, m.id);
    await e.prisma.quoteAssignee.create({ data: { quoteId: q.id, teamMemberId: tec.id } });
    const gasto = await e.prisma.expense.create({ data: { merchantId: m.id, concept: 'Material 1897', amount: '30.00', quoteId: q.id } });
    const plan = await e.prisma.maintenancePlan.create({
      data: { merchantId: m.id, customerId: cliente.id, title: 'Revisión 1897', intervalMonths: 12, nextDueAt: new Date(Date.now() + 864e5), quoteId: q.id },
    });
    const cookie = await sesion(e, m.id);

    const r = await borrar(e, q.id, cookie);
    assert.equal(r.status, 204, `🔴 el DELETE no elimina el presupuesto: ${r.status} ${r.texto}`);
    assert.equal(await e.prisma.quote.count({ where: { id: q.id } }), 0, '🔴 la fila sigue en la tabla');
    const despues = await pedir(`${e.base}/admin/quotes/${q.id}`, { headers: { cookie } });
    assert.equal(despues.status, 404, `🔴 tras eliminarlo, el detalle contesta ${despues.status}`);
    const otraVez = await borrar(e, q.id, cookie);
    assert.equal(otraVez.status, 404, `🔴 eliminar dos veces contesta ${otraVez.status}`);

    assert.equal(await e.prisma.quoteAssignee.count({ where: { quoteId: q.id } }), 0, '🔴 quedan asignados apuntando al vacío');
    const g = await e.prisma.expense.findUnique({ where: { id: gasto.id }, select: { id: true, quoteId: true } });
    assert.deepEqual(g, { id: gasto.id, quoteId: null }, '🔴 el gasto imputado se perdió o sigue apuntando al presupuesto borrado');
    const p = await e.prisma.maintenancePlan.findUnique({ where: { id: plan.id }, select: { id: true, quoteId: true } });
    assert.deepEqual(p, { id: plan.id, quoteId: null }, '🔴 el plan de mantenimiento se perdió o sigue apuntando al presupuesto borrado');
  }));

test('SCRUM-1897 · con factura hija: 409 `presupuesto_facturado`, y el presupuesto y la factura siguen igual (regla 29)',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): crea una factura de verdad · receta en docs/RUNBOOKS.md' },
  conComercio('QA 1897 facturado', async ({ e, m, cliente, presupuesto }) => {
    const q = await presupuesto();
    const fac = await e.prisma.invoice.create({
      data: { merchantId: m.id, customerId: cliente.id, quoteId: q.id, number: `QA1897-${sello()}`, total: '121.00', currency: 'EUR', pdfUrl: 'PENDING', qrData: 'QA1897' },
    });
    const cookie = await sesion(e, m.id);

    const r = await borrar(e, q.id, cookie);
    assert.equal(r.status, 409, `🔴 un presupuesto facturado no se bloquea: ${r.status} ${r.texto}`);
    assert.equal(r.json?.error, 'presupuesto_facturado', `código: ${r.texto}`);
    assert.equal(await e.prisma.quote.count({ where: { id: q.id } }), 1, '🔴 se borró un presupuesto con factura');
    const f = await e.prisma.invoice.findUnique({ where: { id: fac.id }, select: { id: true, quoteId: true, number: true } });
    assert.deepEqual(f, { id: fac.id, quoteId: q.id, number: fac.number }, '🔴 la factura se tocó');
  }));

// La FK de `invoices.quoteId` es ON DELETE SET NULL: sin el cerrojo, una factura que entra mientras se
// borra NO frena el DELETE y la base le quita el `quoteId` en silencio (editar una emitida, regla 29).
// Aquí la factura se inserta en una transacción ABIERTA, el DELETE sale mientras tanto, y se confirma.
test('SCRUM-1897 · 🔴 CARRERA: una factura que entra mientras se borra gana — 409, y la factura conserva su presupuesto',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): crea una factura de verdad · receta en docs/RUNBOOKS.md' },
  conComercio('QA 1897 carrera', async ({ e, m, cliente, presupuesto }) => {
    const q = await presupuesto();
    const cookie = await sesion(e, m.id);
    let enVuelo = null;
    let fac = null;
    await e.prisma.$transaction(async (tx) => {
      fac = await tx.invoice.create({
        data: { merchantId: m.id, customerId: cliente.id, quoteId: q.id, number: `QA1897C-${sello()}`, total: '121.00', currency: 'EUR', pdfUrl: 'PENDING', qrData: 'QA1897' },
      });
      enVuelo = borrar(e, q.id, cookie);
      await new Promise((r) => setTimeout(r, 400)); // el DELETE llega a la base y espera
    }, { timeout: 10000 });
    const r = await enVuelo;
    assert.equal(r.status, 409, `🔴 el DELETE ganó a la factura que entraba: ${r.status} ${r.texto}`);
    assert.equal(r.json?.error, 'presupuesto_facturado');
    const f = await e.prisma.invoice.findUnique({ where: { id: fac.id }, select: { quoteId: true } });
    assert.deepEqual(f, { quoteId: q.id }, '🔴 la base le quitó el presupuesto a una factura emitida (SET NULL)');
    assert.equal(await e.prisma.quote.count({ where: { id: q.id } }), 1);
  }));

// (b) y (c), firmados por el fundador («1 vale», SCRUM-1897 c.23101): ACEPTADO o CON COBRO no se borra.
// La salida para esos es archivar. La firma del cliente se conserva.
test('SCRUM-1897 · ACEPTADO: 409 `presupuesto_aceptado` — por su estado, o porque un trabajo nace de él —, y la firma del cliente sigue',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): crea una factura de verdad · receta en docs/RUNBOOKS.md' },
  conComercio('QA 1897 aceptado', async ({ e, m, cliente, presupuesto }) => {
    const firma = { nombre: 'Cliente 1897', ip: '127.0.0.1', at: '2026-12-02T10:00:00.000Z' };
    const aceptado = await presupuesto({ status: 'accepted', acceptedAt: new Date(), evidenciaFirma: firma });
    // Un trabajo que apunta a un presupuesto que NO dice «accepted»: el trabajo manda igual (sin FK, quedaría huérfano).
    const conTrabajo = await presupuesto({ status: 'sent' });
    await e.prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, titulo: 'Trabajo 1897', quoteId: conTrabajo.id } });
    const cookie = await sesion(e, m.id);

    for (const [q, caso] of [[aceptado, 'aceptado'], [conTrabajo, 'con trabajo']]) {
      const r = await borrar(e, q.id, cookie);
      assert.equal(r.status, 409, `🔴 ${caso}: se deja borrar (${r.status} ${r.texto})`);
      assert.equal(r.json?.error, 'presupuesto_aceptado', `${caso}: ${r.texto}`);
      assert.equal(await e.prisma.quote.count({ where: { id: q.id } }), 1, `🔴 ${caso}: la fila desapareció`);
    }
    const f = await e.prisma.quote.findUnique({ where: { id: aceptado.id }, select: { evidenciaFirma: true } });
    assert.deepEqual(f.evidenciaFirma, firma, '🔴 la firma del cliente no se conserva');
  }));

test('SCRUM-1897 · CON COBRO: 409 `presupuesto_con_cobro`, y el presupuesto y su cobro siguen',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): crea una factura de verdad · receta en docs/RUNBOOKS.md' },
  conComercio('QA 1897 cobro', async ({ e, m, cliente, presupuesto }) => {
    const cobro = await e.prisma.charge.create({
      data: { merchantId: m.id, customerId: cliente.id, concept: 'Señal 1897', amount: '30.00', currency: 'EUR', method: 'card', status: 'pending' },
    });
    const q = await presupuesto({ chargeId: cobro.id });
    const r = await borrar(e, q.id, await sesion(e, m.id));
    assert.equal(r.status, 409, `🔴 con un cobro vivo se deja borrar (${r.status} ${r.texto})`);
    assert.equal(r.json?.error, 'presupuesto_con_cobro', r.texto);
    const fila = await e.prisma.quote.findUnique({ where: { id: q.id }, select: { chargeId: true } });
    assert.deepEqual(fila, { chargeId: cobro.id }, '🔴 el presupuesto o su enlace al cobro se perdió');
  }));

test('SCRUM-1897 · de otro comercio → 404; el técnico → 403; un id que no es entero → 400. En los tres, el presupuesto sigue',
  { skip: !ENABLED && 'sin LIBRO_PG_URL (banco desechable): crea una factura de verdad · receta en docs/RUNBOOKS.md' },
  conComercio('QA 1897 puertas', async ({ e, m, otro, presupuesto }) => {
    const q = await presupuesto();
    const ajeno = await borrar(e, q.id, await sesion(e, otro.id));
    assert.equal(ajeno.status, 404, `🔴 otro comercio no recibe 404: ${ajeno.status} ${ajeno.texto}`);
    assert.equal(ajeno.json?.error, 'quote_not_found');

    const tec = await tecnico(e, m.id);
    const delTecnico = await borrar(e, q.id, await sesion(e, m.id, tec.id));
    assert.equal(delTecnico.status, 403, `🔴 el técnico no recibe 403: ${delTecnico.status} ${delTecnico.texto}`);

    const raro = await borrar(e, '1.5', await sesion(e, m.id));
    assert.equal(raro.status, 400, `🔴 un id no entero no recibe 400: ${raro.status} ${raro.texto}`);
    assert.equal(raro.json?.error, 'invalid_id');

    assert.equal(await e.prisma.quote.count({ where: { id: q.id } }), 1, '🔴 el presupuesto desapareció por una puerta que debía estar cerrada');
  }));
