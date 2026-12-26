// SCRUM-1582 · EL TÉCNICO NO ABRE EL ADJUNTO DE UN COMPAÑERO.
//
// Una puerta que miraba el comercio y no la persona (medida en SCRUM-1390d, c.20457):
//   · `GET /admin/attachments/:id`: el número va seguido, así que bastaba con cambiarlo en la dirección.
// La otra que se midió, el mensaje de WhatsApp con IA, se retiró entera: SCRUM-1182.
//
// Alcance decidido en c.24017: albarán, parte, trabajo y presupuesto, sólo los suyos; el documento de
// CLIENTE se queda como está (su ruta propia ya se lo deja ver) y las fotos de solicitudes, fuera.
// No hay criterio nuevo: `esSuyoElTrabajo` y `puedeVerElPresupuesto`. Ni texto nuevo: los 404 de siempre.
//
// POR HTTP, CON LA APP REAL Y CONTRA PRISMA DE VERDAD, como SCRUM-1390e: banco DESECHABLE
// (`LIBRO_PG_URL`: loopback y base «*_test»). Los casos AST, abajo del todo, corren siempre.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import ts from 'typescript';
import { parseBDSegura } from '../scripts/_db-guard.mjs';
import { withMerchant } from './_merchant-fixture.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

const URL_BANCO = process.env.LIBRO_PG_URL || '';
if (URL_BANCO) {
  const p = parseBDSegura(URL_BANCO);
  if (!p || !['127.0.0.1', 'localhost', '::1'].includes(p.host) || !p.base.endsWith('_test')) {
    throw new Error('🔴 LIBRO_PG_URL no es un banco desechable (loopback y base «*_test»). No se toca nada.');
  }
  process.env.DATABASE_URL = URL_BANCO;
}
const CON_BASE = URL_BANCO !== '';

after(async () => {
  if (!CON_BASE) return;
  const { prisma } = await import('../dist/core/db/prisma.js');
  await prisma.$disconnect();
});

/** Las que tumba la mitad SIN base. Cada campo, literal (SCRUM-757). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/quoteRequests/app/routes/attachments.routes.ts',
    de: "    if (!(await puedeVerElAdjunto(req, att))) return res.status(404).json({ error: 'not_found' });\n",
    a: '',
    cae: 'la ruta del adjunto pregunta ANTES de servir los bytes',
  },
  {
    fichero: 'src/modules/quoteRequests/app/routes/attachments.routes.ts',
    de: '  return esSuyoElTrabajo(job, req.teamMemberId);\n',
    a: '  return job !== null;\n',
    cae: 'la pregunta usa las puertas de la casa',
  },
];

async function montar(app) {
  const server = http.createServer(app).listen(0);
  await new Promise((r) => server.once('listening', r));
  return { port: server.address().port, cerrar: () => new Promise((r) => server.close(r)) };
}

async function sesionDe(prisma, merchantId, teamMemberId) {
  const token = crypto.randomBytes(32).toString('hex');
  await prisma.authSession.create({
    data: { merchantId, teamMemberId, token, type: 'session', expiresAt: new Date(Date.now() + 3600e3) },
  });
  return token;
}

// `node:http` sin agente y no `fetch` (SCRUM-1218c); aquí además `fetch` está doblado: es el de la IA.
const pedir = (port, token, method, ruta, cuerpo) => new Promise((ok, mal) => {
  const datos = cuerpo === undefined ? null : Buffer.from(JSON.stringify(cuerpo));
  const headers = { cookie: `pf_session=${token}` };
  if (datos) { headers['content-type'] = 'application/json'; headers['content-length'] = datos.length; }
  const req = http.request({ host: '127.0.0.1', port, path: ruta, method, headers, agent: false }, (r) => {
    const t = [];
    r.on('data', (x) => t.push(x));
    r.on('end', () => {
      const bytes = Buffer.concat(t);
      let json = null;
      try { json = JSON.parse(bytes.toString('utf8')); } catch { json = null; }
      ok({ status: r.statusCode, bytes, json });
    });
  });
  req.on('error', mal);
  req.end(datos ?? undefined);
});

/** Dos Técnicos, una administradora, y un adjunto de cada tipo colgado de lo de cada uno. */
async function negocioDe(prisma, merchant) {
  const merchantId = merchant.id;
  const miembro = (name, role) => prisma.teamMember.create({
    data: { merchantId, name, email: `qa1582-${name.toLowerCase()}-${Date.now()}@test.local`, role, status: 'active' },
  });
  const ana = await miembro('Ana', 'tecnico');
  const blas = await miembro('Blas', 'tecnico');
  const jefa = await miembro('Jefa', 'admin');
  const cliente = await prisma.customer.create({ data: { merchantId, name: 'ClienteReservado1582' } });

  let n = 0;
  const adjunto = async (entityType, entityId, kind = 'photo') => {
    const data = Buffer.from(`bytes-1582-${++n}`);
    const fila = await prisma.attachment.create({
      data: { merchantId, entityType, entityId, kind, url: '', mime: kind === 'photo' ? 'image/jpeg' : 'application/pdf', data },
    });
    return { id: fila.id, data, entityType };
  };
  const trabajo = (extra) => prisma.job.create({ data: { merchantId, customerId: cliente.id, ...extra } });
  const presupuesto = (autorId) => prisma.quote.create({
    data: {
      merchantId, customerId: cliente.id, total: '100', currency: 'EUR', quoteNumber: ++n, status: 'sent',
      teamMemberId: autorId, lines: [{ concept: 'ConceptoReservado1582', qty: 1, price: 100, tax: 0.21 }],
    },
  });
  const albaran = (jobId) => prisma.albaran.create({ data: { merchantId, jobId, numero: `A-1582-${++n}`, lineas: [] } });
  const parte = (jobId) => prisma.parteTrabajo.create({ data: { merchantId, jobId, numero: `PT-1582-${++n}`, fecha: new Date(), lineas: [] } });

  /** Los cuatro tipos con recorte, colgados del trabajo y del presupuesto que se le pasan. */
  const cuatroDe = async (jobId, quoteId) => [
    await adjunto('job', jobId),
    await adjunto('albaran', (await albaran(jobId)).id),
    await adjunto('parte', (await parte(jobId)).id),
    await adjunto('quote', quoteId),
  ];

  const pAna = await presupuesto(ana.id);
  const pBlas = await presupuesto(blas.id);
  const jAna = await trabajo({ operarioId: ana.id });
  const jBlas = await trabajo({ operarioId: blas.id });
  const jAsignado = await trabajo({ operarioId: blas.id });
  await prisma.jobAssignee.create({ data: { jobId: jAsignado.id, teamMemberId: ana.id } });

  return {
    ana, jefa, pAna, pBlas,
    deAna: await cuatroDe(jAna.id, pAna.id),
    deBlas: await cuatroDe(jBlas.id, pBlas.id),
    asignadoAAna: await adjunto('albaran', (await albaran(jAsignado.id)).id),
    parteSuelto: await adjunto('parte', (await parte(null)).id),
    deCliente: await adjunto('customer', cliente.id, 'document'),
    deSolicitud: await adjunto('quote_request', 1),
  };
}

const NO_ESTA = { error: 'not_found' };

test('SCRUM-1582 · 🔴 el Técnico NO abre el adjunto de un trabajo, albarán, parte o presupuesto de un compañero, y SÍ los suyos', { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, async () => {
  const { prisma } = await import('../dist/core/db/prisma.js');
  const { app } = await import('../dist/app.js');

  await withMerchant(prisma, { name: 'QA SCRUM-1582 adjuntos', email: `qa-1582-adj-${Date.now()}@test.local` }, async (merchant) => {
    const e = await negocioDe(prisma, merchant);
    const { port, cerrar } = await montar(app);
    try {
      const ana = await sesionDe(prisma, merchant.id, e.ana.id);
      const abre = (id) => pedir(port, ana, 'GET', `/admin/attachments/${id}`);

      // CONTROL: lo suyo llega entero. Sin él, un 404 para todo pasaría por arreglo.
      for (const a of [...e.deAna, e.asignadoAAna]) {
        const r = await abre(a.id);
        assert.equal(r.status, 200, `🔴 la Técnica ya no abre su adjunto de ${a.entityType} (status ${r.status})`);
        assert.deepEqual(r.bytes, a.data, `los bytes de su adjunto de ${a.entityType} no son los de la fila`);
      }

      const seAbren = [];
      for (const a of [...e.deBlas, { ...e.parteSuelto, entityType: 'parte sin trabajo' }]) {
        const r = await abre(a.id);
        if (r.status !== 404) seAbren.push(a.entityType);
        else assert.deepEqual(r.json, NO_ESTA, '🔴 el rechazo no es el de siempre (texto nuevo, o una pista)');
      }
      assert.deepEqual(seAbren, [], '🔴 la Técnica abre adjuntos que no son suyos');

      const noExiste = await abre(2147480000);
      assert.deepEqual([noExiste.status, noExiste.json], [404, NO_ESTA]);
    } finally {
      await cerrar();
    }
  });
});

test('SCRUM-1582 · ✅ sin cambios: el Técnico sigue abriendo el documento de un cliente y la foto de una solicitud, y la administradora y la dueña lo abren todo', { skip: !CON_BASE && 'sin LIBRO_PG_URL (banco desechable): corre en el check obligatorio del CI' }, async () => {
  const { prisma } = await import('../dist/core/db/prisma.js');
  const { app } = await import('../dist/app.js');

  await withMerchant(prisma, { name: 'QA SCRUM-1582 admin', email: `qa-1582-adm-${Date.now()}@test.local` }, async (merchant) => {
    const e = await negocioDe(prisma, merchant);
    const { port, cerrar } = await montar(app);
    try {
      const ana = await sesionDe(prisma, merchant.id, e.ana.id);
      const jefa = await sesionDe(prisma, merchant.id, e.jefa.id);
      const duena = await sesionDe(prisma, merchant.id, null);
      const todos = [...e.deAna, ...e.deBlas, e.asignadoAAna, e.parteSuelto, e.deCliente, e.deSolicitud];
      for (const [quien, token, lista] of [['Técnica', ana, [e.deCliente, e.deSolicitud]], ['administradora', jefa, todos], ['dueña', duena, todos]]) {
        for (const a of lista) {
          const r = await pedir(port, token, 'GET', `/admin/attachments/${a.id}`);
          assert.equal(r.status, 200, `🔴 la ${quien} ya no abre un adjunto de ${a.entityType}`);
          assert.deepEqual(r.bytes, a.data);
        }
      }
    } finally {
      await cerrar();
    }
  });
});

// ═════════════════════════════════════════════════════════════════════════════════════════════
// SIN BASE · corre siempre.
// ═════════════════════════════════════════════════════════════════════════════════════════════

const RUTA_ADJUNTOS = 'src/modules/quoteRequests/app/routes/attachments.routes.ts';
const arbol = (ruta) => ts.createSourceFile(ruta, fs.readFileSync(path.join(RAIZ, ruta), 'utf8'), ts.ScriptTarget.Latest, true);

function buscar(nodo, casa) {
  const out = [];
  const visita = (n) => { if (casa(n)) out.push(n); ts.forEachChild(n, visita); };
  visita(nodo);
  return out;
}
/** Las llamadas a `nombre`, escrito como en el código (`f` o `a.b.f`). Un comentario no es una llamada. */
const llamadasA = (nodo, nombre) => buscar(nodo, (n) => ts.isCallExpression(n) && n.expression.getText() === nombre);
function manejador(sf, metodo, ruta) {
  const [r] = buscar(sf, (n) => ts.isCallExpression(n) && n.expression.getText() === `router.${metodo}`
    && ts.isStringLiteral(n.arguments[0]) && n.arguments[0].text === ruta);
  assert.ok(r, `🔴 CIEGO: no encuentro router.${metodo}('${ruta}') en ${sf.fileName}`);
  return r.arguments[r.arguments.length - 1];
}

test('SCRUM-1582 · la ruta del adjunto pregunta ANTES de servir los bytes', () => {
  const h = manejador(arbol(RUTA_ADJUNTOS), 'get', '/:id');
  const pregunta = llamadasA(h, 'puedeVerElAdjunto');
  const sirve = llamadasA(h, 'res.send');
  assert.equal(sirve.length, 1, '🔴 CIEGO: la ruta ya no sirve los bytes con res.send');
  assert.equal(pregunta.length, 1, '🔴 la ruta del adjunto no pregunta de quién es');
  assert.ok(pregunta[0].getStart() < sirve[0].getStart(), '🔴 sirve los bytes antes de preguntar');
});

test('SCRUM-1582 · la pregunta usa las puertas de la casa, sin ejes propios', () => {
  const [fn] = buscar(arbol(RUTA_ADJUNTOS), (n) => ts.isFunctionDeclaration(n) && n.name?.text === 'puedeVerElAdjunto');
  assert.ok(fn, '🔴 CIEGO: no encuentro la función puedeVerElAdjunto');
  assert.equal(llamadasA(fn, 'esSuyoElTrabajo').length, 1, '🔴 no pregunta a esSuyoElTrabajo');
  assert.equal(llamadasA(fn, 'puedeVerElPresupuesto').length, 1, '🔴 no pregunta a puedeVerElPresupuesto');
  const ejes = buscar(fn, (n) => ts.isPropertyAssignment(n)
    && ['teamMemberId', 'operarioId', 'assignedUserId', 'assignees', 'asignados'].includes(n.name.getText()));
  assert.deepEqual(ejes.map((n) => n.getText()), [], '🔴 escribe sus propios ejes de «suyo»: es el segundo criterio');
});
