// tests/scrum2198n-postgres.test.mjs — SCRUM-2198n
//
// EL DNI DE UN TÉCNICO NO SALE POR NINGUNA OTRA RUTA. La aplicación REAL, con sesiones de verdad, contra un Postgres
// DESECHABLE (`LIBRO_PG_URL`): se piden TODAS las lecturas de `/admin` que tiene montadas, como técnico y como
// administrador, con dos técnicos con DNI en el mismo trabajo. Y la ficha de la empresa por su ruta.
//
// ⚠️ Mira texto y JSON. Lo que va comprimido (PDF, ZIP) no se lee: la descarga completa de la empresa SÍ lleva el DNI
// (2198d, sólo el administrador), y el PDF del parte es de otra pieza.
import './_staging-db.mjs';
import { URL_BANCO } from './_banco-libro.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import util from 'node:util';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113

/** Piden el banco: no las ve el meta-guard. Se corren a mano con `LIBRO_PG_URL`. */
export const MUTACIONES_CON_BASE = [
  { fichero: 'src/core/db/prisma.ts', de: '    omit: OMITIDO_POR_DEFECTO,\n', a: '', cae: 'CONTRA POSTGRES: el DNI' },
  { fichero: 'src/app.ts', de: '    quitarAutorizacionDeLaFicha(merchant); // SCRUM-2198n\n', a: '', cae: 'CONTRA POSTGRES: el nº de autorización' },
  { fichero: 'src/app.ts', de: "requireRole('admin'), quitarAutorizacionSiApagado, async", a: "requireRole('admin'), async", cae: 'CONTRA POSTGRES: el nº de autorización' },
];

const cargar = async () => ({ ...(await import('../dist/core/db/prisma.js')), ...(await import('../dist/app.js')), ...(await import('../dist/core/http/adminMounts.js')) });
after(async () => { if (URL_BANCO) await (await cargar()).prisma.$disconnect(); });
const DNI_ANA = '12345678Z', DNI_LUIS = '87654321X'; // relleno con su letra: no son de nadie

async function conLaApp(fn) {
  const { prisma, app, getAdminMounts } = await cargar();
  const srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  const pedir = (cookie, metodo, ruta, cuerpo) => new Promise((ok, ko) => {
    const pet = http.request({ host: '127.0.0.1', port: srv.address().port, path: ruta, method: metodo, agent: false,
      headers: { 'content-type': 'application/json', accept: 'application/json', cookie } }, (res) => {
      const trozos = [];
      res.on('data', (c) => trozos.push(c));
      res.on('end', () => ok({ status: res.statusCode, texto: Buffer.concat(trozos).toString('utf8'), cookie: String(res.headers['set-cookie'] ?? '').split(';')[0] }));
    });
    pet.on('error', ko);
    pet.end(cuerpo && JSON.stringify(cuerpo));
  });
  const entrar = async (merchantId, teamMemberId = null) => {
    const token = `qa2198n-${crypto.randomBytes(12).toString('hex')}`;
    await prisma.authSession.create({ data: { merchantId, teamMemberId, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) } });
    const { cookie } = await pedir('', 'GET', `/auth/verify?token=${token}`);
    assert.match(cookie, /^pf_session=/, 'CIEGO: no hay sesión');
    return cookie;
  };
  try { await fn({ prisma, app, getAdminMounts, pedir, entrar }); } finally { await new Promise((ok) => srv.close(ok)); }
}

/** Todas las lecturas de `/admin` que la aplicación tiene montadas: las de los routers y las sueltas. */
function lecturasDeAdmin(app, montajes) {
  const rutas = app.router.stack.filter((c) => c.route?.methods.get).flatMap((c) => [c.route.path].flat()).filter((p) => String(p).startsWith('/admin'));
  for (const { prefix, router } of montajes) {
    for (const c of router.stack) if (c.route?.methods.get) for (const p of [c.route.path].flat()) rutas.push(prefix + (p === '/' ? '' : p));
  }
  return [...new Set(rutas)].sort();
}

test('CONTRA POSTGRES: el DNI de un técnico no sale por ninguna otra ruta, ni en los registros, ni en la auditoría',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conLaApp(async ({ prisma, app, getAdminMounts, pedir, entrar }) => {
    const sello = `${process.pid}-${Date.now()}`;
    await withMerchant(prisma, { name: 'QA 2198n', email: `qa-2198n-${sello}@test.local`, country: 'ES', flags: { MAINTENANCE_ENABLED: true } }, async (m) => {
      const suyo = { merchantId: m.id };
      const alta = (name) => prisma.teamMember.create({ data: { ...suyo, name, email: `qa-2198n-${name}-${sello}@test.local`, role: 'tecnico', status: 'active' } });
      const [ana, luis] = [await alta('Ana'), await alta('Luis')];
      const jefe = await entrar(m.id), tecnica = await entrar(m.id, ana.id);
      const salida = [], mudos = ['log', 'info', 'warn', 'error'].map((k) => [k, console[k]]);
      const vistas = [];
      let guardados, propias, leidas;
      for (const [k] of mudos) console[k] = (...a) => salida.push(util.format(...a));
      try {
        // Los DNI entran por la ruta, que es quien los apunta en la auditoría.
        guardados = [await pedir(jefe, 'PUT', `/admin/team/${ana.id}/dni`, { identityDoc: '12345678-z' }), await pedir(jefe, 'PUT', `/admin/team/${luis.id}/dni`, { identityDoc: DNI_LUIS })];
        propias = [ana, luis].map((t) => ['GET', 'PUT'].map((metodo) => pedir(tecnica, metodo, `/admin/team/${t.id}/dni`, metodo === 'PUT' ? { identityDoc: null } : undefined))).flat();
        propias = await Promise.all(propias);
        leidas = await pedir(jefe, 'GET', `/admin/team/${luis.id}/dni`);

        const cli = await prisma.customer.create({ data: { ...suyo, name: 'Cliente' } });
        const inst = await prisma.equipment.create({ data: { ...suyo, customerId: cli.id, type: 'alarma', name: 'Central' } });
        const quote = await prisma.quote.create({ data: { ...suyo, customerId: cli.id, teamMemberId: ana.id, lines: [], currency: 'EUR', total: 10, status: 'sent' } });
        const job = await prisma.job.create({ data: { ...suyo, customerId: cli.id, status: 'en_curso', titulo: 'Trabajo', operarioId: ana.id, assignedUserId: ana.id, scheduledAt: new Date(),
          assignees: { create: [{ teamMemberId: ana.id }, { teamMemberId: luis.id }] } } });
        const parte = await prisma.parteTrabajo.create({ data: { ...suyo, jobId: job.id, customerId: cli.id, numero: 'P-1', fecha: new Date(), lineas: [], tecnicos: ['Ana', 'Luis'] } });
        const gasto = await prisma.expense.create({ data: { ...suyo, jobId: job.id, teamMemberId: ana.id, amount: 5, concept: 'Cable', category: 'material', date: new Date() } });
        const ids = { jobs: job.id, customers: cli.id, quotes: quote.id, partes: parte.id, expenses: gasto.id, team: luis.id, maintenance: inst.id };

        // Primero lo que se escribe y devuelve fichas; luego, todas las lecturas.
        for (const [quien, metodo, ruta, cuerpo] of [
          [jefe, 'PATCH', `/admin/jobs/${job.id}`, { assignedUserIds: [ana.id, luis.id] }],
          [tecnica, 'PATCH', `/admin/jobs/${job.id}`, { queHayQueHacer: 'mirar la central' }],
          [jefe, 'PATCH', `/admin/quotes/${quote.id}/asignados`, { assignedUserIds: [ana.id, luis.id] }],
          [jefe, 'PUT', `/admin/team/${luis.id}`, { name: 'Luis', identityDoc: 'X1234567L' }],
        ]) vistas.push({ quien: quien === jefe ? 'jefe' : 'técnica', ruta: `${metodo} ${ruta}`, ...(await pedir(quien, metodo, ruta, cuerpo)) });
        for (const patron of lecturasDeAdmin(app, getAdminMounts())) {
          if (patron === '/admin/team/:id/dni') continue;
          const ruta = patron.replace(/:[A-Za-z]+/g, String(ids[patron.split('/')[2]] ?? 999999));
          for (const [quien, cookie] of [['jefe', jefe], ['técnica', tecnica]]) vistas.push({ quien, ruta: `GET ${ruta}`, ...(await pedir(cookie, 'GET', ruta)) });
        }
        vistas.push({ quien: 'jefe', ruta: 'DELETE equipo', ...(await pedir(jefe, 'DELETE', `/admin/team/${luis.id}`)) });
      } finally { for (const [k, f] of mudos) console[k] = f; }

      assert.deepEqual(guardados.map((r) => [r.status, r.texto]), [[200, `{"identityDoc":"${DNI_ANA}"}`], [200, `{"identityDoc":"${DNI_LUIS}"}`]]);
      assert.deepEqual(propias.map((r) => r.status), [403, 403, 403, 403], 'un técnico no lee ni cambia ninguno, tampoco el suyo');
      assert.equal(leidas.texto, `{"identityDoc":"${DNI_LUIS}"}`, 'CONTROL: el administrador sí');

      // Que el recorrido ha visto algo: rutas que contestan, y técnicos por su nombre, con los dos roles.
      for (const quien of ['jefe', 'técnica']) {
        const suyas = vistas.filter((v) => v.quien === quien && v.status === 200);
        assert.ok(suyas.length >= 20, `CIEGO: ${quien} sólo ha recibido ${suyas.length} respuestas buenas`);
        const conLuis = suyas.filter((v) => v.texto.includes('Luis')).map((v) => v.ruta);
        assert.ok(conLuis.includes(`GET /admin/jobs/${vistas[0].ruta.split('/').pop()}`), `CIEGO: ${quien} no ve a Luis en el trabajo: ${conLuis}`);
      }
      const sale = (texto) => [DNI_ANA, DNI_LUIS, '12345678', '87654321', 'identityDoc', 'identity_doc'].some((x) => texto.includes(x));
      assert.deepEqual(vistas.filter((v) => sale(v.texto)).map((v) => `${v.quien} · ${v.ruta}`), [], '🔴 sale el DNI');
      assert.deepEqual(salida.filter(sale), [], '🔴 el DNI está en los registros del servidor');

      const rastro = await prisma.auditLog.findMany({ where: suyo });
      assert.deepEqual(rastro.filter((f) => f.action === 'dni_tecnico_cambiado').map((f) => [f.entityId, f.meta]), [[ana.id, { habia: false, hay: true }], [luis.id, { habia: false, hay: true }]]);
      assert.ok(!sale(JSON.stringify(rastro)), '🔴 el DNI está en la auditoría');
      assert.deepEqual(await prisma.teamMember.findUnique({ where: { id: luis.id }, select: { identityDoc: true } }), { identityDoc: DNI_LUIS }, 'la edición del equipo no lo toca');
      console.log(`recorrido: ${vistas.length} respuestas, ${vistas.filter((v) => v.status === 200).length} buenas, ${vistas.filter((v) => v.status >= 500).map((v) => v.ruta)} con fallo`);
    });
  }));

test('CONTRA POSTGRES: el nº de autorización, por la ruta de la ficha: encendido va y vuelve; apagado no existe',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conLaApp(async ({ prisma, pedir, entrar }) => {
    const sello = `${process.pid}-${Date.now()}`;
    for (const encendido of [true, false]) {
      await withMerchant(prisma, { name: 'QA 2198n', email: `qa-2198n-l${encendido}-${sello}@test.local`, country: 'ES', ...(encendido ? { flags: { MAINTENANCE_ENABLED: true } } : {}) }, async (m) => {
        const tec = await prisma.teamMember.create({ data: { merchantId: m.id, name: 'Ana', email: `qa-2198n-l${encendido}-t-${sello}@test.local`, status: 'active' } });
        const jefe = await entrar(m.id), tecnica = await entrar(m.id, tec.id);
        const poner = async (licenseNumber, quien = jefe) => (await pedir(quien, 'PUT', '/admin/merchant', { name: 'QA', licenseNumber })).status;
        const ficha = async (quien) => JSON.parse((await pedir(quien, 'GET', '/admin/merchant')).texto);
        const guardado = async () => (await prisma.merchant.findUnique({ where: { id: m.id } })).licenseNumber;

        assert.equal(await poner('AUT 1', tecnica), 403);
        assert.equal(await poner('AUT 1'), 200);
        assert.equal(await poner('x'.repeat(80)), encendido ? 400 : 200, 'apagado, un campo que no existe no tumba el guardado');
        assert.equal(await guardado(), encendido ? 'AUT 1' : null);
        assert.ok(!('licenseNumber' in await ficha(tecnica)), 'el técnico recibe la ficha reducida de siempre');
        assert.equal((await ficha(jefe)).licenseNumber, encendido ? 'AUT 1' : undefined);
      });
    }
  }));
