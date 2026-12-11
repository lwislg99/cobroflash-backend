// SCRUM-1900 (obra B) · ABRIR EL PRIMER PARTE DE UN TRABAJO LO PASA A `en_curso`.
//
// Fila L firmada (SCRUM-1656, uso nº25; decisión del fundador c.23099), literal:
//   «pendiente_agendar | agendado → en_curso al abrir el primer parte; si no tenía fecha,
//    scheduledAt = alta; no hay paso Empezar; agendado no es obligatorio»
//
// Lo que se mide, por la ruta REAL (`POST /admin/partes`) contra un banco desechable:
//   ① pendiente_agendar SIN fecha → en_curso, y `scheduledAt` = la fecha del parte (el alta);
//   ② agendado CON fecha → en_curso, y la cita NO se pisa;
//   ③ el SEGUNDO parte no re-transiciona ni mueve la fecha;
//   ④ un trabajo `terminado` no vuelve atrás por abrir un parte;
//   ⑤ el PATCH de estado también acepta pendiente_agendar → en_curso (hoy 409) y pone la fecha que
//     falta: un `en_curso` sin `scheduledAt` es lo que el export da por imposible (exportData.ts).
//
// Y una mitad DETERMINISTA, sin banco, sobre la FSM y sobre `empezarTrabajoAlAbrirParte` con una
// `tx` de mentira: es donde caen las mutaciones (un test gateado no corre en el meta-guard).
import './_staging-db.mjs'; // SCRUM-60: fuerza la BD de staging cuando QA_DB_TEST=1 (fail-closed anti-prod)
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { parseBDSegura } from '../scripts/_db-guard.mjs';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Las mutaciones caen en la mitad DETERMINISTA: una mutación sobre el caso gateado deja ciego al meta-guard.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Sin la transición nueva, la FSM vuelve a exigir `agendado`.
    fichero: 'src/modules/jobs/domain/job.service.ts',
    de: "  pendiente_agendar: ['agendado', 'en_curso'],",
    a: "  pendiente_agendar: ['agendado'],",
    cae: 'SCRUM-1900 · 🔴 la FSM tiene pendiente_agendar → en_curso, explícita',
  },
  {
    // Sin la condición, abrir un parte pisaría la cita ya puesta.
    fichero: 'src/modules/jobs/domain/job.service.ts',
    de: '    where: { id: args.jobId, merchantId: args.merchantId, scheduledAt: null },',
    a: '    where: { id: args.jobId, merchantId: args.merchantId },',
    cae: 'SCRUM-1900 · 🔴 empezarTrabajoAlAbrirParte: condicional, por merchant, y la fecha solo si falta',
  },
  {
    // Sin la llamada, abrir el parte deja de empezar el trabajo.
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts',
    de: '        empezado = await empezarTrabajoAlAbrirParte(tx, { jobId, merchantId: req.merchantId!, alta: fecha });\n',
    a: '\n',
    cae: 'SCRUM-1900 · 🔴 POST /admin/partes llama a empezarTrabajoAlAbrirParte con la tx de la transacción',
  },
];

// ── Mitad determinista ───────────────────────────────────────────────────────────────────────
test('SCRUM-1900 · 🔴 POST /admin/partes llama a empezarTrabajoAlAbrirParte con la tx de la transacción', () => {
  const fichero = path.join(RAIZ, 'src/modules/jobs/app/routes/partes.routes.ts');
  const sf = ts.createSourceFile(fichero, fs.readFileSync(fichero, 'utf8'), ts.ScriptTarget.Latest, true);
  const hallazgos = [];
  const visitar = (n, dentroDeTransaccion) => {
    if (ts.isCallExpression(n)) {
      const nombre = n.expression.getText(sf);
      if (nombre === 'prisma.$transaction') dentroDeTransaccion = true;
      if (nombre === 'empezarTrabajoAlAbrirParte') {
        hallazgos.push({ dentroDeTransaccion, primerArg: n.arguments[0]?.getText(sf) });
      }
    }
    ts.forEachChild(n, (h) => visitar(h, dentroDeTransaccion));
  };
  visitar(sf, false);
  assert.equal(hallazgos.length, 1, `🔴 se esperaba UNA llamada a empezarTrabajoAlAbrirParte en partes.routes.ts (hay ${hallazgos.length})`);
  assert.equal(hallazgos[0].dentroDeTransaccion, true, '🔴 la transición va DENTRO de la transacción que crea el parte');
  assert.equal(hallazgos[0].primerArg, 'tx', '🔴 con la `tx` de esa transacción, no con el cliente global');
});

test('SCRUM-1900 · 🔴 la FSM tiene pendiente_agendar → en_curso, explícita', async () => {
  const { canTransition } = await import('../dist/modules/jobs/domain/job.service.js');
  assert.equal(canTransition('pendiente_agendar', 'en_curso'), true, '🔴 pendiente_agendar → en_curso (fila L nº25)');
  assert.equal(canTransition('agendado', 'en_curso'), true, 'agendado → en_curso sigue');
  assert.equal(canTransition('en_curso', 'agendado'), false, 'en_curso no vuelve atrás');
  // SCRUM-2010 B2 · CAMBIO DE EXIGENCIA DECLARADO: desde el GO del fundador (`go-2010-reabrir`, eventos.log,
  // 2026-12-11T07:16:35.528Z) `terminado` SÍ vuelve a `en_curso` («Volver a en curso»). Lo fija entero
  // `scrum2010-volver-a-en-curso-b2` ①. Lo que sigue sin vuelta atrás es `cerrado`.
  assert.equal(canTransition('terminado', 'en_curso'), true, 'terminado vuelve a en curso (SCRUM-2010 B2)');
  assert.equal(canTransition('cerrado', 'en_curso'), false, 'cerrado no vuelve atrás');
});

test('SCRUM-1900 · 🔴 empezarTrabajoAlAbrirParte: condicional, por merchant, y la fecha solo si falta', async () => {
  const { empezarTrabajoAlAbrirParte } = await import('../dist/modules/jobs/domain/job.service.js');
  const alta = new Date('2026-12-03T09:30:00Z');
  const llamadas = [];
  const tx = (cuentas) => ({
    job: { updateMany: async (args) => { llamadas.push(args); return { count: cuentas.shift() ?? 0 }; } },
  });

  // Empieza: dos escrituras, las dos con merchant; la primera solo desde los estados que empiezan.
  llamadas.length = 0;
  assert.equal(await empezarTrabajoAlAbrirParte(tx([1, 1]), { jobId: 7, merchantId: 3, alta }), true);
  assert.equal(llamadas.length, 2, '🔴 al empezar: estado y luego fecha');
  assert.deepEqual(llamadas[0].where, { id: 7, merchantId: 3, status: { in: ['pendiente_agendar', 'agendado'] } });
  assert.deepEqual(llamadas[0].data, { status: 'en_curso' });
  assert.deepEqual(llamadas[1].where, { id: 7, merchantId: 3, scheduledAt: null }, '🔴 la fecha solo si NO la tenía');
  assert.equal(llamadas[1].data.scheduledAt, alta, '🔴 scheduledAt = alta (la fecha del parte)');

  // No empieza (ya en_curso, terminado, o ajeno): una sola escritura, que no toca nada, y ninguna fecha.
  llamadas.length = 0;
  assert.equal(await empezarTrabajoAlAbrirParte(tx([0]), { jobId: 7, merchantId: 3, alta }), false);
  assert.equal(llamadas.length, 1, '🔴 si no transiciona, no se escribe la fecha');
});

// ── Mitad con banco ──────────────────────────────────────────────────────────────────────────
// `node:http` sin agente y no `fetch` (SCRUM-1218d): `fetch` contra un servidor propio puede abortar
// el proceso al salir (SCRUM-560).
const pedir = (url, { method = 'GET', headers = {}, body } = {}) => new Promise((ok, mal) => {
  const u = new URL(url);
  const cabeceras = { ...headers };
  if (body !== undefined) cabeceras['content-length'] = Buffer.byteLength(body);
  const req = http.request({ host: u.hostname, port: u.port, path: u.pathname + u.search, method, headers: cabeceras, agent: false }, (r) => {
    let d = ''; r.setEncoding('utf8');
    r.on('data', (t) => { d += t; });
    r.on('end', () => ok({ status: r.statusCode, headers: r.headers, text: d }));
  });
  req.on('error', mal);
  if (body !== undefined) req.write(body);
  req.end();
});

const URL_BANCO = process.env.QA_DB_TEST === '1' ? '' : (process.env.LIBRO_PG_URL || '');
if (URL_BANCO) {
  const p = parseBDSegura(URL_BANCO);
  if (!p || !['127.0.0.1', 'localhost', '::1'].includes(p.host) || !p.base.endsWith('_test')) {
    throw new Error('🔴 LIBRO_PG_URL no es un banco desechable (loopback y base «*_test»). No se toca nada.');
  }
  process.env.DATABASE_URL = URL_BANCO;
}
const ENABLED = process.env.QA_DB_TEST === '1' || URL_BANCO !== '';

test('SCRUM-1900 · 🔴 abrir el primer parte EMPIEZA el trabajo; el segundo no re-transiciona',
  { skip: !ENABLED && 'sin QA_DB_TEST=1 ni LIBRO_PG_URL · npm run test:staging:gated' }, async () => {
    const { prisma } = await import('../dist/core/db/prisma.js');
    const { app } = await import('../dist/app.js');
    const server = app.listen(0);
    await new Promise((r) => server.once('listening', r));
    const base = `http://127.0.0.1:${server.address().port}`;
    const stamp = Date.now();
    try {
      await withMerchant(prisma, { name: 'QA 1900', email: `qa-1900-${stamp}@test.local` }, async (m) => {
        const cliente = await prisma.customer.create({ data: { merchantId: m.id, name: 'Cliente 1900' } });
        const job = (extra) => prisma.job.create({
          data: { merchantId: m.id, customerId: cliente.id, titulo: 'Trabajo 1900', ...extra },
        });
        const CITA = new Date('2027-01-15T08:00:00Z');
        const sinFecha = await job({ status: 'pendiente_agendar' });
        const conCita = await job({ status: 'agendado', scheduledAt: CITA });
        const terminado = await job({ status: 'terminado', scheduledAt: CITA });
        const paraPatch = await job({ status: 'pendiente_agendar' });

        const token = 'qa1900-' + crypto.randomBytes(12).toString('hex');
        await prisma.authSession.create({
          data: { merchantId: m.id, teamMemberId: null, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) },
        });
        const v = await pedir(`${base}/auth/verify?token=${token}`);
        const cookie = String([].concat(v.headers['set-cookie'] || [])[0] || '').split(';')[0];
        assert.ok(cookie.startsWith('pf_session='), 'control: no se obtuvo cookie de sesión');

        const abrir = async (jobId) => {
          const r = await pedir(`${base}/admin/partes`, {
            method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify({ jobId }),
          });
          assert.equal(r.status, 201, `control: el propietario abre el parte (${r.status} ${r.text})`);
          const parte = await prisma.parteTrabajo.findUnique({ where: { id: JSON.parse(r.text).id } });
          const trabajo = await prisma.job.findUnique({ where: { id: jobId } });
          return { parte, trabajo };
        };

        const fallos = [];
        const blando = (fn) => { try { fn(); } catch (e) { fallos.push(String(e.message).split('\n')[0]); } };

        // ① pendiente_agendar sin fecha → en_curso con scheduledAt = alta del parte.
        const a = await abrir(sinFecha.id);
        blando(() => assert.equal(a.trabajo.status, 'en_curso', '🔴 ① pendiente_agendar + primer parte → en_curso'));
        blando(() => assert.equal(a.trabajo.scheduledAt?.toISOString(), a.parte.fecha.toISOString(),
          '🔴 ① sin fecha: scheduledAt = el alta del parte'));

        // ② agendado con cita → en_curso, la cita intacta.
        const b = await abrir(conCita.id);
        blando(() => assert.equal(b.trabajo.status, 'en_curso', '🔴 ② agendado + primer parte → en_curso'));
        blando(() => assert.equal(b.trabajo.scheduledAt?.toISOString(), CITA.toISOString(), '🔴 ② la cita no se pisa'));

        // ③ segundo parte del ①: ni estado ni fecha se mueven.
        const a2 = await abrir(sinFecha.id);
        blando(() => assert.equal(a2.trabajo.status, 'en_curso', '🔴 ③ el segundo parte no re-transiciona'));
        blando(() => assert.equal(a2.trabajo.scheduledAt?.toISOString(), a.trabajo.scheduledAt?.toISOString(),
          '🔴 ③ el segundo parte no mueve la fecha'));

        // ④ terminado no vuelve atrás.
        const c = await abrir(terminado.id);
        blando(() => assert.equal(c.trabajo.status, 'terminado', '🔴 ④ un parte sobre un trabajo terminado no lo reabre'));

        // ⑤ PATCH pendiente_agendar → en_curso: aceptado y con fecha.
        const p = await pedir(`${base}/admin/jobs/${paraPatch.id}`, {
          method: 'PATCH', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify({ status: 'en_curso' }),
        });
        blando(() => assert.equal(p.status, 200, `🔴 ⑤ PATCH pendiente_agendar → en_curso (${p.status} ${p.text.slice(0, 120)})`));
        const tras = await prisma.job.findUnique({ where: { id: paraPatch.id } });
        blando(() => assert.equal(tras.status, 'en_curso', '🔴 ⑤ el PATCH deja el trabajo en_curso'));
        blando(() => assert.ok(tras.scheduledAt instanceof Date, '🔴 ⑤ un en_curso nunca queda sin scheduledAt'));

        assert.deepEqual(fallos, [], `🔴 ${fallos.length} fallo(s):\n  ${fallos.join('\n  ')}`);
      });
    } finally {
      server.closeAllConnections?.();
      await new Promise((r) => server.close(r));
      await prisma.$disconnect();
    }
  });
