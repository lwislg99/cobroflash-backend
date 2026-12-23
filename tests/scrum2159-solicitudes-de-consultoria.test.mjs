// SCRUM-2159 · Las solicitudes de /consultoria/ se pueden leer, y SOLO las lee el dueño de la plataforma.
//
// Son datos personales de gente que escribió a YaQu, en una tabla sin comercio. La puerta es el dueño
// (correo en OWNER_EMAILS + marca en la base) y el rol admin; cualquier otro recibe 403 sin que se lea
// una sola fila. Va por HTTP contra el router de verdad, con Prisma doblado: el doble LANZA con lo que
// no representa, y solo sabe LEER.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { reqDeSesion } from './_arnes-de-router.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const require_ = createRequire(path.join(RAIZ, 'package.json'));

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/consultoria/app/routes/solicitudesAdmin.routes.ts', de: "if (!isVerifiedPlatformOwner(yo)) return res.status(403).json({ error: 'forbidden' });", a: '', cae: 'el administrador normal de una empresa' },
  { fichero: 'src/modules/consultoria/app/routes/solicitudesAdmin.routes.ts', de: "router.get('/', requireRole('admin'), async (req, res) => {", a: "router.get('/', async (req, res) => {", cae: 'un operario de la cuenta dueña' },
  { fichero: 'src/modules/consultoria/app/routes/solicitudesAdmin.routes.ts', de: "orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],", a: "orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],", cae: 'la más nueva primero' },
  { fichero: 'src/modules/consultoria/app/routes/solicitudesAdmin.routes.ts', de: 'hayMas: filas.length > TOPE_SOLICITUDES,', a: 'hayMas: false,', cae: 'con más filas que el tope' },
  { fichero: 'src/modules/consultoria/app/routes/solicitudesAdmin.routes.ts', de: "console.error('[GET /admin/plataforma/consultoria]', err?.code || err?.name || 'error desconocido');", a: "console.error('[GET /admin/plataforma/consultoria]', err);", cae: 'si la base falla' },
];

const YO = 42;
const EL_DUENO = { id: YO, email: 'duena-de-la-plataforma@example.com', isPlatformOwner: true };
const UN_MERCHANT = { id: YO, email: 'taller@example.com', isPlatformOwner: false };
const CORREO_SIN_MARCA = { ...EL_DUENO, isPlatformOwner: false };

let sesion = UN_MERCHANT;
let tabla = [];
let fallo = null;
let lecturas = 0;

const MODELOS = {
  merchant: { findUnique: async ({ where }) => (where.id === YO ? sesion : null) },
  consultoriaSolicitud: {
    findMany: async ({ orderBy, take, select }) => {
      lecturas += 1;
      if (fallo) throw fallo;
      const orden = orderBy.map((o) => Object.entries(o)[0]);
      const filas = [...tabla].sort((a, b) => {
        for (const [campo, dir] of orden) { const d = a[campo] - b[campo]; if (d) return dir === 'desc' ? -d : d; }
        return 0;
      });
      return filas.slice(0, take).map((f) => Object.fromEntries(Object.keys(select).map((k) => [k, f[k]])));
    },
  },
};
const prisma = new Proxy({}, {
  get: (_t, modelo) => {
    if (!(modelo in MODELOS)) throw new Error(`🔴 DOBLE CIEGO: prisma.${String(modelo)}`);
    return new Proxy(MODELOS[modelo], { get: (m, k) => { if (k in m) return m[k]; throw new Error(`🔴 DOBLE CIEGO: ${modelo}.${String(k)}`); } });
  },
});
const R_PRISMA = require_.resolve('./dist/core/db/prisma.js');
require_.cache[R_PRISMA] = { id: R_PRISMA, filename: R_PRISMA, loaded: true, exports: { prisma } };
const { config } = require_('./dist/core/config/env.js');
const { default: router, TOPE_SOLICITUDES } = require_('./dist/modules/consultoria/app/routes/solicitudesAdmin.routes.js');

const fila = (id, extra = {}) => ({
  id, createdAt: new Date(Date.UTC(2026, 11, 1, 0, id)), nombre: `Persona ${id}`, empresa: `Empresa ${id}`,
  contacto: `persona${id}@example.com`, personas: '6-20', texto: id % 2 ? null : 'Quiero ordenar los partes', ...extra,
});

/** GET por HTTP con la sesión dada: status, cuerpo, lo que se escribió en el log y cuántas lecturas hubo. */
async function pedir({ rol = 'admin', como = EL_DUENO } = {}) {
  const app = require_('express')();
  app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol, merchantId: YO })); next(); });
  app.use('/admin/plataforma/consultoria', router);
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const consola = { ...console };
  const lineas = [];
  for (const k of ['log', 'info', 'warn', 'error']) {
    console[k] = (...a) => lineas.push(a.map((x) => (x instanceof Error ? `${x.message} ${x.stack}` : String(x))).join(' '));
  }
  sesion = como;
  lecturas = 0;
  try {
    const r = await new Promise((resolve, reject) => {
      http.get({ host: '127.0.0.1', port: server.address().port, path: '/admin/plataforma/consultoria', agent: false }, (res) => {
        let d = '';
        res.setEncoding('utf8');
        res.on('data', (t) => { d += t; });
        res.on('end', () => resolve({ status: res.statusCode, texto: d }));
      }).on('error', reject);
    });
    return { ...r, cuerpo: JSON.parse(r.texto), log: lineas.join('\n'), lecturas };
  } finally {
    Object.assign(console, consola);
    await new Promise((r) => server.close(r));
  }
}

const OWNER_ANTES = config.OWNER_EMAILS;
test.before(() => { config.OWNER_EMAILS = [EL_DUENO.email]; });
test.after(() => { config.OWNER_EMAILS = OWNER_ANTES; });
test.beforeEach(() => { tabla = [fila(1), fila(2), fila(3)]; fallo = null; });

function cerrada(r) {
  assert.equal(r.status, 403, `🔴 lee las solicitudes: ${r.status}`);
  assert.equal(r.lecturas, 0, '🔴 el 403 llega DESPUÉS de leer la tabla');
  assert.deepEqual([r.cuerpo.error, r.cuerpo.solicitudes], ['forbidden', undefined], '🔴 el 403 lleva las solicitudes dentro');
}

test('SCRUM-2159 · 🔴 el administrador normal de una empresa recibe 403 y no se lee nada', async () => {
  cerrada(await pedir({ como: UN_MERCHANT }));
});

test('SCRUM-2159 · 🔴 el correo del dueño SIN la marca en la base tampoco pasa', async () => {
  cerrada(await pedir({ como: CORREO_SIN_MARCA }));
});

test('SCRUM-2159 · 🔴 un operario de la cuenta dueña tampoco pasa', async () => {
  cerrada(await pedir({ rol: 'tecnico' }));
});

test('SCRUM-2159 · el dueño las ve, la más nueva primero, con esos seis campos y ninguno más', async () => {
  const r = await pedir();
  assert.equal(r.status, 200);
  assert.deepEqual(r.cuerpo, {
    solicitudes: [3, 2, 1].map((id) => {
      const { id: _id, createdAt, ...resto } = fila(id);
      return { fecha: createdAt.toISOString(), ...resto };
    }),
    hayMas: false,
  });
  assert.equal(r.log, '', '🔴 leer las solicitudes escribe en el log');
});

test('SCRUM-2159 · sin solicitudes contesta una lista vacía, no un error', async () => {
  tabla = [];
  const r = await pedir();
  assert.equal(r.status, 200);
  assert.deepEqual(r.cuerpo, { solicitudes: [], hayMas: false });
});

test('SCRUM-2159 · con más filas que el tope entrega las más nuevas y DICE que hay más', async () => {
  tabla = Array.from({ length: TOPE_SOLICITUDES + 1 }, (_, i) => fila(i + 1));
  const r = await pedir();
  assert.equal(r.cuerpo.solicitudes.length, TOPE_SOLICITUDES);
  assert.equal(r.cuerpo.solicitudes[0].nombre, `Persona ${TOPE_SOLICITUDES + 1}`);
  assert.equal(r.cuerpo.hayMas, true, '🔴 se deja a alguien fuera sin decirlo');
  tabla = tabla.slice(1);
  assert.equal((await pedir()).cuerpo.hayMas, false, 'justo en el tope no hay más');
});

test('SCRUM-2159 · si la base falla: 500, y ni la respuesta ni el log llevan datos personales', async () => {
  fallo = Object.assign(new Error('fallo con Persona 3 persona3@example.com dentro'), { code: 'P1001' });
  const r = await pedir();
  assert.equal(r.status, 500);
  assert.deepEqual(r.cuerpo, { error: 'internal_error' });
  assert.match(r.log, /P1001/, 'el log tiene que decir QUÉ falló');
  assert.doesNotMatch(r.log, /Persona 3|persona3/, '🔴 datos personales en el log');
});
