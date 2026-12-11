// SCRUM-2012 — CAMBIAR LOS ASIGNADOS DE UN TRABAJO ES DEL ADMIN, POR LAS DOS VÍAS.
//
// `PATCH /admin/jobs/:id` acepta los asignados de dos formas (SCRUM-650): `assignedUserId` (uno) y
// `assignedUserIds` (la lista, que es la que manda SIEMPRE la pantalla). El gate por campo de
// SCRUM-120/164 (`adminOnlyJobField`) reservaba al admin solo la primera, así que un técnico podía
// reasignar un trabajo suyo, o meter a otros, mandando la lista. Hallazgo de S4 (SCRUM-2006 c.23349).
//
// Mientras SCRUM-2008 no construya su ruta propia (D4-A del fundador, SCRUM-2006 c.23354: el técnico
// asignado podrá PASÁRSELO a otro, por `POST /admin/jobs/:id/pasar`, NO por el PATCH), las dos formas
// son del admin. El jefe sigue pudiendo usar las dos.
//
// Dos mitades, a propósito (ficha S1: «un gate puesto al fichero apaga también las mitades que no lo
// necesitaban»): la REGLA se prueba sin base y corre siempre; la RUTA montada, con sus filas de
// `job_assignees`, necesita banco y va gateada como scrum120.
//   LIBRO_PG_URL=postgresql://…@127.0.0.1:…/…_test  (o QA_DB_TEST=1 · npm run test:staging:gated)
import './_staging-db.mjs'; // SCRUM-60: fuerza la BD de staging cuando QA_DB_TEST=1 (fail-closed anti-prod)
import { URL_BANCO } from './_banco-libro.mjs'; // SCRUM-1599i: segundo destino (LIBRO_PG_URL), fail-closed
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113: fixture + limpieza garantizada
import { adminOnlyJobField, ADMIN_ONLY_JOB_FIELDS } from '../dist/core/http/roleCapabilities.js';
import { FIELD_LEVEL_ROLE_GATES } from '../dist/core/http/adminRouteDeclarations.js';

const ENABLED = process.env.QA_DB_TEST === '1' || URL_BANCO !== '';

// `node:http` sin agente y no `fetch` (SCRUM-1218d), igual que scrum120.
const pedirSinAgente = (url, { method = 'GET', headers = {}, body } = {}) => new Promise((ok, mal) => {
  const u = new URL(url);
  const cabeceras = { ...headers };
  if (body !== undefined) cabeceras['content-length'] = Buffer.byteLength(body);
  const req = http.request({ host: u.hostname, port: u.port, path: u.pathname + u.search, method, headers: cabeceras, agent: false }, (r) => {
    let d = ''; r.setEncoding('utf8');
    r.on('data', (t) => { d += t; });
    r.on('end', () => ok({
      status: r.statusCode,
      headers: { get: (n) => { const v = r.headers[n.toLowerCase()]; return v === undefined ? null : [].concat(v).join(', '); } },
      json: async () => JSON.parse(d),
    }));
  });
  req.on('error', mal);
  req.end(body);
});

test('SCRUM-2012: la regla reserva al admin la LISTA de asignados, no solo el escalar', () => {
  assert.equal(adminOnlyJobField({ assignedUserIds: [7] }), 'assignedUserIds', 'cambiar la lista de asignados es del admin');
  assert.equal(adminOnlyJobField({ assignedUserIds: [] }), 'assignedUserIds', 'vaciarla también es reasignar');
  assert.equal(adminOnlyJobField({ assignedUserIds: null }), 'assignedUserIds', 'presente es presente: fail-closed como el escalar');
  assert.equal(
    adminOnlyJobField({ status: 'en_curso', queHayQueHacer: 'ok', assignedUserIds: [7] }), 'assignedUserIds',
    'mezclado con lo operativo del técnico: se rechaza ENTERO',
  );
  // El hermano de siempre sigue igual, y con los dos a la vez nombra el escalar (va antes).
  assert.equal(adminOnlyJobField({ assignedUserId: 7 }), 'assignedUserId');
  assert.equal(adminOnlyJobField({ assignedUserId: 7, assignedUserIds: [7] }), 'assignedUserId');
  // Lo del día a día del técnico NO cae por esto.
  assert.equal(adminOnlyJobField({ status: 'terminado' }), null);
  assert.equal(adminOnlyJobField({ queHayQueHacer: 'x' }), null);

  assert.ok((ADMIN_ONLY_JOB_FIELDS).includes('assignedUserIds'), 'la lista que aplica el código lo nombra');
  const decl = FIELD_LEVEL_ROLE_GATES.find((g) => g.method === 'PATCH' && g.path === '/admin/jobs/:id');
  assert.ok(decl && decl.campos.includes('assignedUserIds'), 'y la declaración de gates por campo también (SCRUM-164)');
});

test('SCRUM-2012: PATCH /admin/jobs/:id — un técnico no cambia los asignados con assignedUserIds; el jefe sí, por las dos vías', { skip: !ENABLED && 'sin QA_DB_TEST=1 ni LIBRO_PG_URL · npm run test:staging:gated' }, async () => {
  const { prisma } = await import('../dist/core/db/prisma.js');
  const { app } = await import('../dist/app.js');

  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const stamp = Date.now();

  try {
    await withMerchant(
      prisma,
      { name: 'QA S2012', email: `qa-s2012-${stamp}@test.local` },
      async (merchant) => {
        const tecA = await prisma.teamMember.create({
          data: { merchantId: merchant.id, name: 'QA Tec A S2012', email: `qa-s2012-a-${stamp}@test.local`, role: 'tecnico', status: 'active' },
        });
        const tecB = await prisma.teamMember.create({
          data: { merchantId: merchant.id, name: 'QA Tec B S2012', email: `qa-s2012-b-${stamp}@test.local`, role: 'tecnico', status: 'active' },
        });
        const customer = await prisma.customer.create({ data: { merchantId: merchant.id, name: 'Cliente S2012' } });
        // El trabajo es de A por los dos sitios que guardan la asignación (columna + tabla, SCRUM-650).
        const job = await prisma.job.create({
          data: { merchantId: merchant.id, customerId: customer.id, status: 'en_curso', titulo: 'Trabajo S2012', operarioId: tecA.id, assignedUserId: tecA.id },
        });
        await prisma.jobAssignee.create({ data: { jobId: job.id, teamMemberId: tecA.id } });

        const mkCookie = async (teamMemberId = null) => {
          const token = 'qa2012-' + crypto.randomBytes(12).toString('hex');
          await prisma.authSession.create({
            data: { merchantId: merchant.id, teamMemberId, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) },
          });
          const res = await pedirSinAgente(`${base}/auth/verify?token=${token}`);
          const cookie = (res.headers.get('set-cookie') || '').split(';')[0];
          assert.ok(cookie.startsWith('pf_session='), 'no se obtuvo cookie de sesión');
          return cookie;
        };
        const patch = (cookie, body) => pedirSinAgente(`${base}/admin/jobs/${job.id}`, {
          method: 'PATCH', headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
        });
        const asignados = async () => (await prisma.jobAssignee.findMany({ where: { jobId: job.id }, select: { teamMemberId: true } }))
          .map((r) => r.teamMemberId).sort((a, b) => a - b);
        const fila = () => prisma.job.findUnique({ where: { id: job.id } });

        const cookieTec = await mkCookie(tecA.id);
        const cookieJefe = await mkCookie(null); // owner = admin implícito

        // ── TÉCNICO: pasárselo a otro con la LISTA → 403 con el campo, y nada cambia ──────────
        const rPasar = await patch(cookieTec, { assignedUserIds: [tecB.id] });
        assert.equal(rPasar.status, 403, 'un técnico reasignando con assignedUserIds debe dar 403 (hasta SCRUM-2008)');
        assert.equal((await rPasar.json()).field, 'assignedUserIds', 'el 403 nombra el campo');
        assert.deepEqual(await asignados(), [tecA.id], 'job_assignees NO debe haber cambiado');
        assert.equal((await fila()).assignedUserId, tecA.id, 'la columna del principal NO debe haber cambiado');

        // Añadir a otro sin quitarse tampoco.
        const rAnadir = await patch(cookieTec, { assignedUserIds: [tecA.id, tecB.id] });
        assert.equal(rAnadir.status, 403, 'un técnico añadiendo asignados debe dar 403');
        assert.deepEqual(await asignados(), [tecA.id]);

        // FAIL-CLOSED: mezclado con lo suyo, se rechaza ENTERO.
        const rMezcla = await patch(cookieTec, { queHayQueHacer: 'MEZCLA-NO-DEBE-GUARDARSE', assignedUserIds: [tecB.id] });
        assert.equal(rMezcla.status, 403, 'mezcla con la lista de asignados debe rechazarse entera');
        assert.notEqual((await fila()).queHayQueHacer, 'MEZCLA-NO-DEBE-GUARDARSE', 'FAIL-CLOSED ROTO: se aplicó la parte legítima');
        assert.deepEqual(await asignados(), [tecA.id]);

        // El escalar, como siempre (SCRUM-120).
        assert.equal((await patch(cookieTec, { assignedUserId: tecB.id })).status, 403);

        // CONTROL: el técnico NO se ha quedado sin su día a día.
        assert.equal((await patch(cookieTec, { queHayQueHacer: 'tarea-del-operario' })).status, 200, 'lo operativo del técnico sigue yendo');

        // ── JEFE: las dos formas siguen funcionando ────────────────────────────────────────
        const rJefeLista = await patch(cookieJefe, { assignedUserIds: [tecA.id, tecB.id] });
        assert.equal(rJefeLista.status, 200, 'el jefe SÍ reasigna con la lista');
        assert.deepEqual(await asignados(), [tecA.id, tecB.id].sort((a, b) => a - b));
        const rJefeUno = await patch(cookieJefe, { assignedUserId: tecB.id });
        assert.equal(rJefeUno.status, 200, 'el jefe SÍ reasigna con el escalar');
        assert.deepEqual(await asignados(), [tecB.id]);
        assert.equal((await fila()).assignedUserId, tecB.id);
      },
    );
  } finally {
    server.close();
    await prisma.$disconnect();
  }
});

// Sin base: la mitad de la regla. La corre el meta-guard de mutaciones.
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/core/http/roleCapabilities.ts', de: "if (body.assignedUserIds !== undefined) return 'assignedUserIds';", a: '',
    cae: 'SCRUM-2012: la regla reserva al admin la LISTA de asignados' },
];

// Con base: la ruta montada. La corre `docs/master/evidencias/SCRUM-1599/mutar-1599i.mjs` con el banco.
export const MUTACIONES_CON_BASE = [
  { fichero: 'src/core/http/roleCapabilities.ts', de: "if (body.assignedUserIds !== undefined) return 'assignedUserIds';", a: '',
    cae: 'SCRUM-2012: PATCH /admin/jobs/:id — un técnico no cambia los asignados' },
];
