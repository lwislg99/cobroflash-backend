// tests/scrum1994b-gastos-del-parte-al-abrir.test.mjs — SCRUM-1994 (resto) · S1.
//
// El rastro «N gastos en este trabajo» (S2, #3605) solo aparecía TRAS GUARDAR un gasto: al abrir el parte,
// el resumen nacía escondido porque pedir la lista rompía el contrato de UNA petición (SCRUM-1697). Ahora
// `GET /admin/partes/:id` trae `gastosDelTrabajo: { cuenta, importe, moneda }` (importe SOLO a quien ve la
// economía del negocio) y el parte lo pinta al abrir, sin otra petición. Sin texto nuevo: los rótulos son
// los firmados en SCRUM-1656 c.23294.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cargarDashboard, todos } from './_banco-vistas.mjs';
import { parseBDSegura } from '../scripts/_db-guard.mjs';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = pathToFileURL(path.join(RAIZ, 'dist')).href + '/';

// Mutaciones del catálogo (meta-guard, A3): cada una tumba al menos un test de este fichero.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/parteDetailView.js',
    // Al abrir no se mira la cuenta que trae el parte: vuelve el parte mudo hasta guardar.
    de: '    if (resumen && g && typeof g === \'object\' && typeof window.resumenDeLaCuentaDeGastos === \'function\') {',
    a: '    if (false) {',
    cae: 'PARTE · 🔴 AL ABRIR, el rastro sale de la cuenta del propio parte, sin pedir la lista (jefe: con importe)',
  },
  {
    fichero: 'public/dashboard/js/parteDetailView.js',
    // La segunda llave: si el servidor mandara el importe a un técnico, el parte lo enseñaría.
    de: 'window.resumenDeLaCuentaDeGastos(g.cuenta, veEconomia() ? g.importe : null, g.moneda || monedaDeLaCasa())',
    a: 'window.resumenDeLaCuentaDeGastos(g.cuenta, g.importe, g.moneda || monedaDeLaCasa())',
    cae: 'PARTE · el técnico ve solo la cuenta aunque le llegara un importe; sin la clave, `null` o 0 → escondido',
  },
];

const texto = (n) => String((n && n.textContent) || '').trim();
const esperar = async (veces = 14) => { for (let i = 0; i < veces; i++) await new Promise((r) => setTimeout(r, 0)); };
const attr = (n, a) => (n && typeof n.getAttribute === 'function' ? n.getAttribute(a) : null);
const resumenDe = (c) => todos(c).filter((n) => attr(n, 'data-parte-gasto-resumen') === '1')[0];

const PARTE = Object.freeze({
  id: 17, numero: 'PT-2026-009', clienteNombre: 'Cliente de pruebas', jobId: 77,
  fecha: '2026-12-03T08:00:00.000Z', obra: null, referencia: null,
  entrada: '09:10', salida: '11:40', desplazamientos: 1, kilometros: 8,
  tecnicos: [], tipo: null,
  lineas: [{ bloque: 'mano_obra', unds: 1, descripcion: 'Revisión' }],
  notas: null, estado: 'borrador', firmoElCliente: false, firmoElTecnico: false,
  puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null },
  visitaN: null, visitaM: null, fotos: [],
});

/** El parte REAL de `public/`, con el GET del parte devolviendo `extra` encima del de arriba. */
async function abrirParte({ rol, extra }) {
  const b = cargarDashboard(RAIZ);
  b.ctx.appUserRole = rol;
  b.ctx.showToast = () => {};
  const c = b.mk('div');
  const pedidas = [];
  const apiRequest = async (u, o = {}) => {
    if (u === '/admin/partes/17' && !o.method) return { ...PARTE, ...extra };
    pedidas.push(`${(o.method || 'GET').toUpperCase()} ${u}`);
    if (u === '/admin/jobs/77/gastos') return { gastos: [] };
    return {};
  };
  b.ctx.apiRequest = apiRequest;
  assert.equal(await b.ctx.renderParteDetailView(c, 17, { apiRequest }), true, '🔴 SUELO: el parte no se pintó');
  await esperar();
  return { b, c, pedidas };
}

test('PARTE · 🔴 AL ABRIR, el rastro sale de la cuenta del propio parte, sin pedir la lista (jefe: con importe)', async () => {
  const { c, pedidas } = await abrirParte({ rol: 'admin', extra: { gastosDelTrabajo: { cuenta: 2, importe: 142.1, moneda: 'EUR' } } });
  assert.deepEqual(pedidas.filter((p) => /gastos/.test(p)), [], '🔴 el parte pide los gastos al abrir (rompe «una sola petición»)');
  const r = resumenDe(c);
  assert.ok(r, 'SUELO: la ranura del resumen existe');
  assert.equal(r.hidden, false, '🔴 al abrir, el parte no enseña el rastro que ya trae');
  assert.match(texto(r), /^2 gastos en este trabajo · 142,10\s€$/);
});

test('PARTE · el técnico ve solo la cuenta aunque le llegara un importe; sin la clave, `null` o 0 → escondido', async () => {
  const tec = await abrirParte({ rol: 'tecnico', extra: { gastosDelTrabajo: { cuenta: 1, importe: 12.1, moneda: 'EUR' } } });
  assert.equal(resumenDe(tec.c).hidden, false);
  assert.equal(texto(resumenDe(tec.c)), '1 gasto en este trabajo', '🔴 el técnico ve el importe del coste');
  // Control positivo de la llave: el mismo dato, al jefe, sí lleva importe.
  const jefe = await abrirParte({ rol: 'admin', extra: { gastosDelTrabajo: { cuenta: 1, importe: 12.1, moneda: 'EUR' } } });
  assert.match(texto(resumenDe(jefe.c)), /^1 gasto en este trabajo · 12,10\s€$/);
  for (const extra of [{}, { gastosDelTrabajo: null }, { gastosDelTrabajo: { cuenta: 0, importe: null, moneda: null } }]) {
    const { c } = await abrirParte({ rol: 'admin', extra });
    assert.equal(resumenDe(c).hidden, true, `🔴 ${JSON.stringify(extra)} se pinta (no pude mirar / 0 no es rastro)`);
    assert.equal(texto(resumenDe(c)), '');
  }
});

test('RESUMEN DE LA CUENTA · mismos rótulos que la lista; sin importe o sin moneda, solo la cuenta', () => {
  const b = cargarDashboard(RAIZ);
  const r = b.ctx.resumenDeLaCuentaDeGastos;
  assert.equal(r(3, null, 'EUR'), '3 gastos en este trabajo');
  assert.match(r(3, 142.1, 'EUR'), /^3 gastos en este trabajo · 142,10\s€$/);
  assert.equal(r(3, 142.1, null), '3 gastos en este trabajo');
  assert.equal(r(3, NaN, 'EUR'), '3 gastos en este trabajo');
  assert.equal(r(0, 5, 'EUR'), '');
  assert.equal(r(1.5, 5, 'EUR'), '');
  assert.equal(r(undefined, 5, 'EUR'), '');
  // La lista (la de tras guardar) y la cuenta dicen lo mismo con los mismos datos.
  const G = (amount) => ({ amount, currency: 'EUR' });
  assert.equal(b.ctx.resumenDeGastosEnElParte([G(12.1), G(130)], true, 'EUR'), r(2, 142.1, 'EUR'));
});

// ═══ RUTA CONTRA POSTGRES (banco desechable) ══════════════════════════════════════════════════
const URL_BANCO = process.env.LIBRO_PG_URL || '';
if (URL_BANCO) {
  const p = parseBDSegura(URL_BANCO);
  if (!p || !['127.0.0.1', 'localhost', '::1'].includes(p.host) || !p.base.endsWith('_test')) {
    throw new Error('🔴 LIBRO_PG_URL no es un banco desechable (loopback y base «*_test»). No se toca nada.');
  }
  process.env.DATABASE_URL = URL_BANCO;
}

const pedirSinAgente = (url, { method = 'GET', headers = {} } = {}) => new Promise((ok, mal) => {
  const u = new URL(url);
  const req = http.request({ host: u.hostname, port: u.port, path: u.pathname + u.search, method, headers, agent: false }, (r) => {
    let d = ''; r.setEncoding('utf8');
    r.on('data', (t) => { d += t; });
    r.on('end', () => ok({
      status: r.statusCode,
      headers: { get: (n) => { const v = r.headers[n.toLowerCase()]; return v === undefined ? null : [].concat(v).join(', '); } },
      json: async () => JSON.parse(d),
    }));
  });
  req.on('error', mal);
  req.end();
});

test('RUTA · GET /admin/partes/:id trae la cuenta del TRABAJO: importe solo al admin, tenencia y la misma población que la pestaña',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable) · receta en docs/RUNBOOKS.md' }, async () => {
    const { prisma } = await import(DIST + 'core/db/prisma.js');
    const { app } = await import(DIST + 'app.js');
    const server = app.listen(0);
    await new Promise((r) => server.once('listening', r));
    const base = `http://127.0.0.1:${server.address().port}`;
    const stamp = Date.now();
    try {
      await withMerchant(prisma, { name: 'QA 1994b', email: `qa-1994b-${stamp}@test.local` }, async (m) => {
        await withMerchant(prisma, { name: 'QA 1994b otro', email: `qa-1994b-o-${stamp}@test.local` }, async (otro) => {
          const tec = await prisma.teamMember.create({ data: { merchantId: m.id, name: 'Técnico', email: `tec-1994b-${stamp}@test.local`, role: 'tecnico', status: 'active' } });
          const cliente = await prisma.customer.create({ data: { merchantId: m.id, name: 'Cliente 1994b' } });
          const job = await prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, status: 'en_curso', titulo: 'Con gastos', operarioId: tec.id } });
          const vacio = await prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, status: 'en_curso', titulo: 'Sin gastos', operarioId: tec.id } });
          let n = 0;
          const parte = (jobId) => prisma.parteTrabajo.create({
            data: { merchantId: m.id, jobId, customerId: cliente.id, numero: `T1994b-${++n}`, fecha: new Date(Date.now() + n * 1000),
              lineas: [{ bloque: 'mano_obra', unds: 1, descripcion: 'Grifo' }], tecnicos: [], estado: 'borrador' },
          });
          const pConGastos = await parte(job.id);
          const pSinGastos = await parte(vacio.id);
          const pSinTrabajo = await parte(null);
          // Dos del trabajo (12,10 + 130,00), uno de OTRO trabajo y uno de OTRO merchant con el mismo jobId: no cuentan.
          await prisma.expense.create({ data: { merchantId: m.id, jobId: job.id, concept: 'cinta', amount: '12.10' } });
          await prisma.expense.create({ data: { merchantId: m.id, jobId: job.id, concept: 'tubo', amount: '130.00' } });
          await prisma.expense.create({ data: { merchantId: m.id, jobId: vacio.id + 100000, concept: 'ajeno', amount: '999.00' } });
          await prisma.expense.create({ data: { merchantId: otro.id, jobId: job.id, concept: 'de otro', amount: '777.00' } });

          const mkCookie = async (merchantId, teamMemberId) => {
            const token = 'qa1994b-' + crypto.randomBytes(12).toString('hex');
            await prisma.authSession.create({ data: { merchantId, teamMemberId, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) } });
            const res = await pedirSinAgente(`${base}/auth/verify?token=${token}`);
            const cookie = (res.headers.get('set-cookie') || '').split(';')[0];
            assert.ok(cookie.startsWith('pf_session='), 'no se obtuvo cookie de sesión');
            return cookie;
          };
          const cAdmin = await mkCookie(m.id, null);
          const cTec = await mkCookie(m.id, tec.id);
          const ver = async (cookie, id) => {
            const r = await pedirSinAgente(`${base}/admin/partes/${id}`, { headers: { cookie } });
            return { status: r.status, body: await r.json().catch(() => null) };
          };

          const admin = await ver(cAdmin, pConGastos.id);
          assert.equal(admin.status, 200, `control: el admin abre el parte (${JSON.stringify(admin.body)})`);
          assert.deepEqual(admin.body.gastosDelTrabajo, { cuenta: 2, importe: 142.1, moneda: 'EUR' }, '🔴 la cuenta del admin');
          // La MISMA población que la pestaña «Gastos» del trabajo.
          const pestana = await pedirSinAgente(`${base}/admin/jobs/${job.id}/gastos`, { headers: { cookie: cAdmin } });
          assert.equal((await pestana.json()).gastos.length, admin.body.gastosDelTrabajo.cuenta, '🔴 el parte y la pestaña cuentan distinto');

          const tecnico = await ver(cTec, pConGastos.id);
          assert.equal(tecnico.status, 200, `control: el técnico abre SU parte (${JSON.stringify(tecnico.body)})`);
          assert.deepEqual(tecnico.body.gastosDelTrabajo, { cuenta: 2, importe: null, moneda: 'EUR' }, '🔴 al técnico le llega el importe del coste');

          assert.deepEqual((await ver(cAdmin, pSinGastos.id)).body.gastosDelTrabajo, { cuenta: 0, importe: null, moneda: null });
          assert.equal((await ver(cAdmin, pSinTrabajo.id)).body.gastosDelTrabajo, null, 'sin trabajo no hay cuenta');
          await prisma.expense.deleteMany({ where: { merchantId: { in: [m.id, otro.id] } } });
        });
      });
    } finally {
      server.closeAllConnections?.();
      server.close();
      await prisma.$disconnect().catch(() => {});
    }
  });
