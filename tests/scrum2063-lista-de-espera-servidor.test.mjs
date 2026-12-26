// tests/scrum2063-lista-de-espera-servidor.test.mjs — SCRUM-2063 paso ④ · el servidor de la lista de espera
//
// Lo que se mide, con las rutas DE VERDAD (`dist/`) y la base doblada CON ESTADO:
//
//   · el panel: apuntar a mano (POST), la ventana de visita en el PATCH (solo admin), el enlace de espera
//     (solo admin) y el orden de «Pendientes»;
//   · la página del cliente, por llave y sin sesión: qué ve (solo lo suyo), sus fotos (solo imagen, tope
//     10, servidas por posición y nunca por id de adjunto), la urgencia (280 como mucho) y el límite de
//     peticiones;
//   · que una llave que no existe y una mal formada dan el MISMO 404, y que un id de otro comercio da en
//     el panel el mismo 404 que uno que no existe.
//
// ⚠️ EL BANCO. `_envio-doblado.mjs` no tiene estado (lo dice su cabecera), y aquí hace falta: lo que se
// escribe se tiene que poder leer. Así que cada método se declara con una función sobre unas tablas en
// memoria. Lo que modela, y nada más: igualdad, `null`, `{ in }`, `{ not }`, `OR`/`AND`, `select`, `omit`,
// `include.customer`, `take`, `skip` e `{ increment }`. NO modela `orderBy` (devuelve en orden de inserción): el
// orden de «Pendientes» lo decide el código en memoria (`juntarPendientes`), y eso es lo que se prueba.
// Si el código pide algo que el banco no sabe evaluar, el banco LANZA: nunca contesta sin saber.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

/**
 * Las mutaciones que tienen que tumbar a este fichero, una por defecto que vigila (SCRUM-745). Las ejecuta
 * `npm run meta:mutaciones`; las anclas son únicas en su fichero.
 */
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/quoteRequests/app/routes/esperaPublic.routes.ts', de: 'if (!esLlaveDeEspera(llave)) return null;', a: 'if (false) return null;',
    cae: 'SCRUM-2063 ④ · una llave que no existe y una mal formada dan el MISMO 404, y la mal formada ni llega a la base' },
  { fichero: 'src/modules/quoteRequests/app/routes/esperaPublic.routes.ts', de: 'return res.json(vistaDelCliente(fila, negocio, fotos));', a: 'return res.json({ ...fila, ...vistaDelCliente(fila, negocio, fotos) });',
    cae: 'SCRUM-2063 ④ · GET /espera/:token/datos enseña SOLO lo suyo' },
  { fichero: 'src/modules/quoteRequests/app/routes/esperaPublic.routes.ts', de: 'if (!esImagenDeVerdad(foto.buffer, foto.mime)) {', a: 'if (false) {',
    cae: 'SCRUM-2063 ④ · fotos: solo imagen, la repetida no cuenta, tope de 10 contando las del bot' },
  { fichero: 'src/modules/quoteRequests/app/routes/esperaPublic.routes.ts', de: 'if (yaEstan.length >= FOTOS_MAX_POR_SOLICITUD) {', a: 'if (yaEstan.length > FOTOS_MAX_POR_SOLICITUD) {',
    cae: 'SCRUM-2063 ④ · fotos: solo imagen, la repetida no cuenta, tope de 10 contando las del bot' },
  { fichero: 'src/modules/quoteRequests/app/routes/esperaPublic.routes.ts', de: "entityId: quoteRequestId, kind: 'photo' };", a: 'entityId: quoteRequestId };',
    cae: 'SCRUM-2063 ④ · las fotos se sirven POR POSICIÓN y por llave: la B no alcanza las de la A' },
  { fichero: 'src/modules/quoteRequests/app/routes/esperaPublic.routes.ts', de: "scope: 'espera_escritura', max: 20,", a: "scope: 'espera_escritura', max: 2000,",
    cae: 'SCRUM-2063 ④ · límite de peticiones en las rutas públicas: lectura y escritura' },
  { fichero: 'src/modules/quoteRequests/app/routes/quoteRequests.routes.ts', de: "router.post('/', requireRole('admin'), async", a: "router.post('/', async",
    cae: 'SCRUM-2063 ④ · apuntar y sacar el enlace son SOLO admin (requireRole en la ruta)' },
  { fichero: 'src/modules/quoteRequests/app/routes/quoteRequests.routes.ts', de: 'if (!seesAllJobs(req.userRole)) {', a: 'if (false) {',
    cae: 'SCRUM-2063 ④ · PATCH con ventana: solo admin; mueve «actualizada» solo si cambia; el técnico sigue marcando gestionada' },
  { fichero: 'src/modules/quoteRequests/app/routes/quoteRequests.routes.ts', de: 'if (ventana.cambia && !mismaVentana(existing, ventana)) {', a: 'if (ventana.cambia) {',
    cae: 'SCRUM-2063 ④ · PATCH con ventana: solo admin; mueve «actualizada» solo si cambia; el técnico sigue marcando gestionada' },
  { fichero: 'src/modules/quoteRequests/app/routes/quoteRequests.routes.ts', de: "if (!existing) return res.status(404).json({ error: 'not_found' });", a: "if (!existing && false) return res.status(404).json({ error: 'not_found' });",
    cae: 'SCRUM-2063 ④ · un id de OTRO comercio da en el panel el mismo 404 que uno que no existe' },
  { fichero: 'src/modules/quoteRequests/domain/llaveDeEspera.ts', de: 'where: { id, merchantId, esperaToken: null },', a: 'where: { id, merchantId },',
    cae: 'SCRUM-2063 ④ · el enlace: la URL de /espera con SU llave, la crea si no tenía y no la cambia después' },
  { fichero: 'src/modules/quoteRequests/app/routes/quoteRequests.routes.ts', de: "where: { merchantId: req.merchantId, status: 'pending', urgente: true },", a: "where: { status: 'pending', urgente: true },",
    cae: 'SCRUM-2063 ④ · «Pendientes» sale ordenada y sin llaves; «Todas» sigue por fecha de creación' },
  { fichero: 'src/modules/quoteRequests/domain/listaDeEspera.ts', de: 'if (fa !== fb) return fa < fb ? -1 : 1;', a: 'if (fa !== fb) return fa < fb ? 1 : -1;',
    cae: 'SCRUM-2063 ④ · orden de «Pendientes»: urgentes → fecha (sin fecha al final) → antigüedad; false cuenta como null' },
  { fichero: 'src/modules/quoteRequests/domain/listaDeEspera.ts', de: 'if (motivo.length > URGENTE_MOTIVO_MAX)', a: 'if (motivo.length > URGENTE_MOTIVO_MAX + 1)',
    cae: 'SCRUM-2063 ④ · urgencia: 280 caracteres valen, 281 no; desmarcar borra el motivo' },
  { fichero: 'src/modules/quoteRequests/domain/clienteParaEspera.ts', de: 'where: { merchantId, OR:', a: 'where: { OR:',
    cae: 'SCRUM-2063 ④ · POST crea el cliente con la casilla J3 si el móvil es nuevo, y no reutiliza el de OTRO comercio' },
];

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OTRO = MERCHANT + 1;
const LLAVE_A = 'a'.repeat(32);
const LLAVE_B = 'b'.repeat(32);
const LLAVE_C = 'c'.repeat(32); // de OTRO comercio
const PORTAL = 'f'.repeat(32);

// ── El banco con estado ──────────────────────────────────────────────────────────────────────────
let tablas;
let siguienteId;
const llamadas = [];

function casa(fila, where) {
  if (!where) return true;
  return Object.entries(where).every(([k, v]) => {
    if (k === 'OR') return v.some((w) => casa(fila, w));
    if (k === 'AND') return (Array.isArray(v) ? v : [v]).every((w) => casa(fila, w));
    const actual = fila[k] ?? null;
    if (v instanceof Date) return actual instanceof Date && actual.getTime() === v.getTime();
    if (v && typeof v === 'object') {
      if ('in' in v) return v.in.includes(actual);
      if ('not' in v) return actual !== v.not;
      throw new Error(`🔴 BANCO: no sé evaluar ${k}: ${JSON.stringify(v)}`);
    }
    return actual === v;
  });
}

function proyectar(modelo, fila, args) {
  if (!fila) return null;
  let out;
  if (args && args.select) {
    out = {};
    for (const [k, v] of Object.entries(args.select)) {
      if (!v) continue;
      // Una relación dentro del `select` (`customer: { select }`), como la resuelve Prisma.
      if (modelo === 'quoteRequest' && k === 'customer') {
        const c = tablas.customer.find((x) => x.id === fila.customerId);
        out.customer = proyectar('customer', c, v === true ? {} : v);
        continue;
      }
      out[k] = fila[k];
    }
  } else {
    out = { ...fila };
    for (const [k, v] of Object.entries((args && args.omit) || {})) if (v) delete out[k];
  }
  if (modelo === 'quoteRequest' && args && args.include && args.include.customer) {
    const c = tablas.customer.find((x) => x.id === fila.customerId);
    out.customer = proyectar('customer', c, args.include.customer === true ? {} : args.include.customer);
  }
  return out;
}

function aplicar(fila, data) {
  for (const [k, v] of Object.entries(data)) {
    if (v && typeof v === 'object' && !(v instanceof Date) && !(v instanceof Uint8Array) && 'increment' in v) fila[k] = (fila[k] || 0) + v.increment;
    else fila[k] = v;
  }
}

const POR_DEFECTO = {
  quoteRequest: () => ({ status: 'pending', zone: null, source: null, esperaToken: null, visitaDesde: null, visitaHasta: null,
    visitaActualizadaAt: null, urgente: null, urgenteMotivo: null, urgenteMarcadoAt: null, createdAt: new Date() }),
  customer: () => ({ phone: null, mobile: null, email: null, waOptOut: false, portalToken: null }),
  attachment: () => ({ createdAt: new Date(), texto: null }),
  merchant: () => ({}),
};

function metodos(modelo) {
  const t = () => tablas[modelo];
  const anota = (m, a) => { llamadas.push([`${modelo}.${m}`, a]); };
  return {
    [`${modelo}.findMany`]: (a = {}) => { anota('findMany', a); const r = t().filter((f) => casa(f, a.where)).slice(a.skip || 0); return (a.take ? r.slice(0, a.take) : r).map((f) => proyectar(modelo, f, a)); },
    [`${modelo}.findFirst`]: (a = {}) => { anota('findFirst', a); return proyectar(modelo, t().filter((f) => casa(f, a.where))[a.skip || 0], a); },
    [`${modelo}.findUnique`]: (a = {}) => { anota('findUnique', a); return proyectar(modelo, t().find((f) => casa(f, a.where)), a); },
    [`${modelo}.count`]: (a = {}) => { anota('count', a); return t().filter((f) => casa(f, a.where)).length; },
    [`${modelo}.create`]: (a) => { anota('create', a); const fila = { id: ++siguienteId, ...POR_DEFECTO[modelo](), ...a.data }; t().push(fila); return proyectar(modelo, fila, a); },
    [`${modelo}.update`]: (a) => {
      anota('update', a);
      const fila = t().find((f) => casa(f, a.where));
      if (!fila) throw new Error(`🔴 BANCO: update de ${modelo} sin fila (${JSON.stringify(a.where)})`);
      aplicar(fila, a.data);
      return proyectar(modelo, fila, a);
    },
    [`${modelo}.updateMany`]: (a) => { anota('updateMany', a); const filas = t().filter((f) => casa(f, a.where)); for (const f of filas) aplicar(f, a.data); return { count: filas.length }; },
  };
}

inyectarBase({ ...metodos('quoteRequest'), ...metodos('customer'), ...metodos('attachment'), ...metodos('merchant') });

const JPEG = (relleno = 1) => Buffer.from([0xff, 0xd8, 0xff, 0xe0, relleno, 2, 3, 4, 5, 6]);

function sembrar() {
  siguienteId = 100;
  llamadas.length = 0;
  const hace = (dias) => new Date(Date.UTC(2026, 11, 20) - dias * 86_400_000);
  tablas = {
    merchant: [
      { id: MERCHANT, name: 'Fontanería Pérez', legalName: null, logoUrl: null, whatsappPhone: '+34 000 222 333', nextCustomerNumber: 5 },
      { id: OTRO, name: 'Otro', legalName: null, logoUrl: null, whatsappPhone: null, nextCustomerNumber: 1 },
    ],
    customer: [
      { id: 1, merchantId: MERCHANT, name: 'Ana', phone: null, mobile: '+34010000001', email: null, waOptOut: false, portalToken: PORTAL },
      { id: 2, merchantId: OTRO, name: 'Bea', phone: '+34010000002', mobile: null, email: null, waOptOut: false, portalToken: null },
    ],
    quoteRequest: [
      { id: 11, merchantId: MERCHANT, customerId: 1, description: 'Gotea el grifo', ...POR_DEFECTO.quoteRequest(), esperaToken: LLAVE_A, createdAt: hace(5) },
      { id: 12, merchantId: MERCHANT, customerId: 1, description: 'El calentador no enciende', ...POR_DEFECTO.quoteRequest(), esperaToken: LLAVE_B, createdAt: hace(4) },
      { id: 13, merchantId: OTRO, customerId: 2, description: 'De otro comercio', ...POR_DEFECTO.quoteRequest(), esperaToken: LLAVE_C, createdAt: hace(3) },
      { id: 14, merchantId: MERCHANT, customerId: 1, description: 'Llegó por el bot', ...POR_DEFECTO.quoteRequest(), source: 'whatsapp_bot', createdAt: hace(2) },
    ],
    attachment: [],
  };
}

const rutasPanel = moduloDeDist('../dist/modules/quoteRequests/app/routes/quoteRequests.routes.js').default;
const esperaMod = moduloDeDist('../dist/modules/quoteRequests/app/routes/esperaPublic.routes.js');
const rutasEspera = esperaMod.default;
const espera = moduloDeDist('../dist/modules/quoteRequests/domain/listaDeEspera.js');

function capa(router, verbo, ruta) {
  const c = router.stack.find((l) => l.route && l.route.path === ruta && l.route.methods[verbo]);
  assert.ok(c, `🔴 CIEGO: no encuentro ${verbo.toUpperCase()} ${ruta}`);
  return c;
}

/** Corre la ruta ENTERA (sus middlewares, limitador y rol incluidos), no solo el último manejador. */
async function correr(router, verbo, ruta, req) {
  const r = { status: 200, data: undefined, headers: {} };
  const res = {
    status(s) { r.status = s; return res; },
    json(j) { r.data = j; return res; },
    send(b) { r.data = b; return res; },
    setHeader(k, v) { r.headers[String(k).toLowerCase()] = v; return res; },
  };
  for (const capaDeRuta of capa(router, verbo, ruta).route.stack) {
    let siguio = false;
    await capaDeRuta.handle(req, res, () => { siguio = true; });
    if (!siguio) break;
  }
  return r;
}

const panel = (verbo, ruta, { rol = 'admin', merchantId = MERCHANT, params = {}, body = {}, query = {} } = {}) =>
  correr(rutasPanel, verbo, ruta, reqDeSesion({ rol, merchantId, params, body, query, teamMemberId: null }));

let ipN = 0;
/** Cada prueba pública con su IP, para que el limitador de una no decida en otra. */
const nuevaIp = () => `10.0.0.${++ipN}`;
const publica = (verbo, ruta, { params = {}, body = {}, ip = nuevaIp() } = {}) =>
  correr(rutasEspera, verbo, ruta, { params, body, query: {}, headers: { 'x-forwarded-for': ip }, socket: {} });

const fila = (id) => tablas.quoteRequest.find((f) => f.id === id);

// ═══ Las reglas puras ═════════════════════════════════════════════════════════════════════════════

test('SCRUM-2063 ④ · ventana: ausente no toca, null/null es «sin fecha», una sola o al revés se rechaza', () => {
  const v = espera.ventanaDelCuerpo;
  assert.deepEqual(v({}), { ok: true, cambia: false });
  assert.deepEqual(v({ visitaDesde: null, visitaHasta: null }), { ok: true, cambia: true, desde: null, hasta: null });
  assert.equal(v({ visitaDesde: '2027-01-12' }).error, 'visita_incompleta');
  assert.equal(v({ visitaDesde: '2027-01-12', visitaHasta: null }).error, 'visita_incompleta');
  assert.equal(v({ visitaDesde: '2027-02-30', visitaHasta: '2027-03-01' }).error, 'visita_no_valida');
  assert.equal(v({ visitaDesde: '12/01/2027', visitaHasta: '16/01/2027' }).error, 'visita_no_valida');
  assert.equal(v({ visitaDesde: 20270112, visitaHasta: 20270116 }).error, 'visita_no_valida');
  assert.equal(v({ visitaDesde: '2027-01-16', visitaHasta: '2027-01-12' }).error, 'visita_al_reves');
  const un = v({ visitaDesde: '2027-01-12', visitaHasta: '2027-01-12' });
  assert.equal(un.ok, true, 'un solo día vale');
  assert.equal(espera.diaISO(un.desde), '2027-01-12');
  assert.equal(espera.diaISO(un.hasta), '2027-01-12');
});

test('SCRUM-2063 ④ · urgencia: 280 caracteres valen, 281 no; desmarcar borra el motivo', () => {
  const u = espera.urgenciaDelCuerpo;
  assert.deepEqual(u({ urgente: true, motivo: '  sale agua  ' }), { ok: true, urgente: true, motivo: 'sale agua' });
  assert.equal(u({ urgente: true, motivo: 'x'.repeat(280) }).ok, true);
  assert.equal(u({ urgente: true, motivo: 'x'.repeat(281) }).error, 'motivo_demasiado_largo');
  assert.equal(u({ urgente: 'sí' }).error, 'urgente_no_valido');
  assert.equal(u({ urgente: true, motivo: 3 }).error, 'urgente_no_valido');
  assert.deepEqual(u({ urgente: false, motivo: 'ya no' }), { ok: true, urgente: false, motivo: null });
  assert.equal(espera.URGENTE_MOTIVO_MAX, 280, 'es el VARCHAR(280) de la columna');
});

test('SCRUM-2063 ④ · solo imagen: manda el contenido, no el mime declarado', () => {
  const ok = espera.esImagenDeVerdad;
  assert.equal(ok(JPEG(), 'image/jpeg'), true);
  assert.equal(ok(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]), 'image/png'), true);
  assert.equal(ok(Buffer.from('RIFF\x00\x00\x00\x00WEBPVP8 ', 'latin1'), 'image/webp'), true);
  assert.equal(ok(Buffer.from('<script>alert(1)</script>'), 'image/jpeg'), false, 'un texto que dice ser JPEG');
  assert.equal(ok(JPEG(), 'image/png'), false, 'un JPEG que dice ser PNG');
  assert.equal(ok(Buffer.from('GIF89a......'), 'image/gif'), false);
});

test('SCRUM-2063 ④ · orden de «Pendientes»: urgentes → fecha (sin fecha al final) → antigüedad; false cuenta como null', () => {
  const d = (s) => new Date(`${s}T00:00:00.000Z`);
  const filas = [
    { id: 1, urgente: null, visitaDesde: null, createdAt: d('2026-12-01') },
    { id: 2, urgente: false, visitaDesde: d('2027-01-20'), createdAt: d('2026-12-02') },
    { id: 3, urgente: true, visitaDesde: null, createdAt: d('2026-12-03') },
    { id: 4, urgente: null, visitaDesde: d('2027-01-10'), createdAt: d('2026-12-04') },
    { id: 5, urgente: true, visitaDesde: d('2027-01-15'), createdAt: d('2026-12-05') },
    { id: 6, urgente: false, visitaDesde: null, createdAt: d('2026-11-30') },
  ];
  assert.deepEqual([...filas].sort(espera.ordenDeEspera).map((f) => f.id), [5, 3, 4, 2, 6, 1]);
  // La misma fila en las dos consultas (el cliente cambió la urgencia entre una y otra) sale UNA vez.
  const juntas = espera.juntarPendientes([filas[2], filas[4]], [filas[0], filas[2]], 50);
  assert.deepEqual(juntas.map((f) => f.id), [5, 3, 1]);
  assert.equal(espera.juntarPendientes(filas, [], 2).length, 2, 'respeta el tope');
});

test('SCRUM-2063 ④ · el texto firmado del tope dice el mismo número que el tope', () => {
  assert.equal(espera.FOTOS_MAX_POR_SOLICITUD, 10, 'firmado en SCRUM-1656 c.23793 (P15)');
  assert.equal(esperaMod.MENSAJES_DE_ESPERA.tope, `Has llegado al máximo de ${espera.FOTOS_MAX_POR_SOLICITUD} fotos.`);
});

// ═══ El panel ═════════════════════════════════════════════════════════════════════════════════════

test('SCRUM-2063 ④ · POST /admin/quote-requests reutiliza al cliente por su móvil y NO devuelve la llave', async () => {
  sembrar();
  const antes = tablas.customer.length;
  const r = await panel('post', '/', { body: { nombre: 'Ana López', movil: '010 00 00 01', descripcion: 'Cambiar la cisterna', zona: 'Chamberí' } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  assert.equal(tablas.customer.length, antes, 'no crea un cliente: ya existía con ese móvil');
  assert.equal(r.data.customerId, 1);
  assert.equal(r.data.clienteReutilizado, true);
  const creada = tablas.quoteRequest.find((f) => f.id === r.data.id);
  assert.equal(creada.merchantId, MERCHANT);
  assert.equal(creada.status, 'pending');
  assert.equal(creada.zone, 'Chamberí');
  assert.match(creada.esperaToken, /^[0-9a-f]{32}$/, 'nace con su llave');
  assert.ok(!('esperaToken' in r.data), 'la llave no sale en la respuesta');
  assert.ok(!JSON.stringify(r.data).includes(creada.esperaToken));
  assert.equal(creada.visitaActualizadaAt, null, 'al apuntar no hay «fecha actualizada»: no ha cambiado nada');
});

test('SCRUM-2063 ④ · POST crea el cliente con la casilla J3 si el móvil es nuevo, y no reutiliza el de OTRO comercio', async () => {
  sembrar();
  const r = await panel('post', '/', { body: {
    nombre: 'Bea Ruiz', movil: '+34 010 000 002', waOptOut: true, descripcion: 'Atasco',
    visitaDesde: '2027-01-12', visitaHasta: '2027-01-16',
  } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  assert.equal(r.data.clienteReutilizado, false, 'el 010000002 es de un cliente de OTRO comercio');
  const nuevo = tablas.customer.find((c) => c.id === r.data.customerId);
  assert.equal(nuevo.merchantId, MERCHANT);
  assert.equal(nuevo.name, 'Bea Ruiz');
  assert.equal(nuevo.waOptOut, true, 'la casilla J3 del alta llega al cliente');
  assert.ok(nuevo.mobile, 'el número va al móvil, que es el que recibe por WhatsApp');
  const creada = fila(r.data.id);
  assert.equal(espera.diaISO(creada.visitaDesde), '2027-01-12');
  assert.equal(espera.diaISO(creada.visitaHasta), '2027-01-16');
  const busqueda = llamadas.find(([m]) => m === 'customer.findMany');
  assert.ok(busqueda, 'control: buscó el cliente');
  assert.equal(busqueda[1].where.merchantId, MERCHANT, 'multi-tenant: busca solo en su comercio');
});

test('SCRUM-2063 ④ · POST rechaza lo incompleto con su código y no escribe nada', async () => {
  const casos = [
    [{ movil: '010000009', descripcion: 'x' }, 'nombre_requerido'],
    [{ nombre: 'Eva', descripcion: 'x' }, 'movil_requerido'],
    [{ nombre: 'Eva', movil: '12', descripcion: 'x' }, 'movil_no_valido'],
    [{ nombre: 'Eva', movil: '010000009', descripcion: '   ' }, 'descripcion_requerida'],
    [{ nombre: 'Eva', movil: '010000009', descripcion: 'x'.repeat(2001) }, 'descripcion_demasiado_larga'],
    [{ nombre: 'Eva', movil: '010000009', descripcion: 'x', visitaDesde: '2027-01-12' }, 'visita_incompleta'],
  ];
  for (const [body, codigo] of casos) {
    sembrar();
    const r = await panel('post', '/', { body });
    assert.equal(r.status, 400, `${codigo}: ${JSON.stringify(r.data)}`);
    assert.equal(r.data.error, codigo);
    assert.equal(tablas.customer.length, 2, `${codigo}: no crea cliente`);
    assert.equal(tablas.quoteRequest.length, 4, `${codigo}: no crea solicitud`);
  }
});

test('SCRUM-2063 ④ · apuntar y sacar el enlace son SOLO admin (requireRole en la ruta)', async () => {
  for (const [verbo, ruta] of [['post', '/'], ['post', '/:id/enlace-espera']]) {
    const gate = capa(rutasPanel, verbo, ruta).route.stack.find((l) => l.handle.__requiredRole);
    assert.equal(gate && gate.handle.__requiredRole, 'admin', `${verbo} ${ruta} declara requireRole('admin')`);
  }
  sembrar();
  const r = await panel('post', '/', { rol: 'tecnico', body: { nombre: 'Eva', movil: '010000009', descripcion: 'x' } });
  assert.equal(r.status, 403);
  assert.equal(tablas.quoteRequest.length, 4);
});

test('SCRUM-2063 ④ · PATCH con ventana: solo admin; mueve «actualizada» solo si cambia; el técnico sigue marcando gestionada', async () => {
  sembrar();
  const tec = await panel('patch', '/:id', { rol: 'tecnico', params: { id: '11' }, body: { visitaDesde: '2027-01-12', visitaHasta: '2027-01-16' } });
  assert.equal(tec.status, 403);
  assert.equal(fila(11).visitaDesde, null, 'el técnico no pone fecha');

  const r = await panel('patch', '/:id', { params: { id: '11' }, body: { visitaDesde: '2027-01-12', visitaHasta: '2027-01-16' } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.ok(!('esperaToken' in r.data), 'el PATCH sigue sin enseñar la llave');
  assert.equal(espera.diaISO(fila(11).visitaDesde), '2027-01-12');
  const primera = fila(11).visitaActualizadaAt;
  assert.ok(primera instanceof Date, 'cambiar la fecha la anota');

  fila(11).visitaActualizadaAt = new Date(0);
  await panel('patch', '/:id', { params: { id: '11' }, body: { visitaDesde: '2027-01-12', visitaHasta: '2027-01-16' } });
  assert.equal(fila(11).visitaActualizadaAt.getTime(), 0, 'la MISMA ventana no mueve «Fecha actualizada»');

  await panel('patch', '/:id', { params: { id: '11' }, body: { visitaDesde: null, visitaHasta: null } });
  assert.equal(fila(11).visitaDesde, null, '«Aún sin fecha» borra la ventana');
  assert.notEqual(fila(11).visitaActualizadaAt.getTime(), 0);

  const mal = await panel('patch', '/:id', { params: { id: '11' }, body: { visitaDesde: '2027-01-16', visitaHasta: '2027-01-12' } });
  assert.equal(mal.status, 400);
  assert.equal(mal.data.error, 'visita_al_reves');

  const gestionada = await panel('patch', '/:id', { rol: 'tecnico', params: { id: '12' }, body: { status: 'done' } });
  assert.equal(gestionada.status, 200, 'como hoy');
  assert.equal(fila(12).status, 'done');

  const nada = await panel('patch', '/:id', { params: { id: '12' }, body: {} });
  assert.equal(nada.status, 400);
  assert.equal(nada.data.error, 'invalid_status', 'sin nada que cambiar, el mismo 400 de siempre');
});

test('SCRUM-2063 ④ · un id de OTRO comercio da en el panel el mismo 404 que uno que no existe', async () => {
  for (const [verbo, ruta, body] of [
    ['patch', '/:id', { visitaDesde: '2027-01-12', visitaHasta: '2027-01-16' }],
    ['post', '/:id/enlace-espera', {}],
  ]) {
    sembrar();
    const ajena = await panel(verbo, ruta, { params: { id: '13' }, body });
    const inexistente = await panel(verbo, ruta, { params: { id: '999' }, body });
    assert.equal(ajena.status, 404, `${verbo} ${ruta}`);
    assert.deepEqual(ajena, inexistente, `${verbo} ${ruta}: ajena e inexistente no se distinguen`);
    assert.equal(fila(13).visitaDesde, null, 'la de otro comercio no se toca');
  }
});

test('SCRUM-2063 ④ · el enlace: la URL de /espera con SU llave, la crea si no tenía y no la cambia después', async () => {
  sembrar();
  const r = await panel('post', '/:id/enlace-espera', { params: { id: '11' } });
  assert.equal(r.status, 200);
  assert.deepEqual(Object.keys(r.data), ['url'], 'sale SOLO el enlace');
  assert.ok(r.data.url.endsWith(`/espera/${LLAVE_A}`), r.data.url);

  assert.equal(fila(14).esperaToken, null, 'control: la del bot no tenía llave');
  const bot = await panel('post', '/:id/enlace-espera', { params: { id: '14' } });
  assert.match(fila(14).esperaToken, /^[0-9a-f]{32}$/);
  assert.ok(bot.data.url.endsWith(`/espera/${fila(14).esperaToken}`));
  const otra = await panel('post', '/:id/enlace-espera', { params: { id: '14' } });
  assert.equal(otra.data.url, bot.data.url, 'pedirlo otra vez no cambia la llave: el enlace ya mandado sigue valiendo');
  const escritura = llamadas.find(([m]) => m === 'quoteRequest.updateMany');
  assert.deepEqual(escritura[1].where, { id: 14, merchantId: MERCHANT, esperaToken: null }, 'escribe solo si no había llave (sin carrera)');
});

test('SCRUM-2063 ④ · «Pendientes» sale ordenada y sin llaves; «Todas» sigue por fecha de creación', async () => {
  sembrar();
  fila(12).urgente = true;
  fila(11).visitaDesde = new Date('2027-01-20T00:00:00.000Z');
  fila(14).urgente = false;
  fila(14).visitaDesde = new Date('2027-01-10T00:00:00.000Z');
  const r = await panel('get', '/', { query: { status: 'pending' } });
  assert.equal(r.status, 200);
  assert.deepEqual(r.data.map((f) => f.id), [12, 14, 11], 'urgente → fecha más cercana → la siguiente');
  assert.ok(r.data.every((f) => !('esperaToken' in f)));
  for (const [m, a] of llamadas.filter(([m]) => m === 'quoteRequest.findMany')) {
    assert.equal(a.where.merchantId, MERCHANT, `${m}: multi-tenant`);
  }

  llamadas.length = 0;
  await panel('get', '/', { query: { status: 'all' } });
  const todas = llamadas.filter(([m]) => m === 'quoteRequest.findMany');
  assert.equal(todas.length, 1);
  assert.deepEqual(todas[0][1].orderBy, { createdAt: 'desc' }, '«Todas» se queda como hoy');
});

// ═══ La página del cliente ═══════════════════════════════════════════════════════════════════════

test('SCRUM-2063 ④ · GET /espera/:token/datos enseña SOLO lo suyo', async () => {
  sembrar();
  fila(11).visitaDesde = new Date('2027-01-12T00:00:00.000Z');
  fila(11).visitaHasta = new Date('2027-01-16T00:00:00.000Z');
  const r = await publica('get', '/:token/datos', { params: { token: LLAVE_A } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.deepEqual(Object.keys(r.data).sort(), ['cerrada', 'descripcion', 'fotos', 'fotosMax', 'motivo', 'negocio', 'urgente', 'visita', 'visitaActualizadaAt'].sort());
  assert.deepEqual(Object.keys(r.data.negocio).sort(), ['logoUrl', 'nombre', 'whatsapp']);
  assert.equal(r.data.descripcion, 'Gotea el grifo');
  assert.deepEqual(r.data.visita, { desde: '2027-01-12', hasta: '2027-01-16' });
  assert.equal(r.data.negocio.nombre, 'Fontanería Pérez');
  assert.equal(r.data.negocio.whatsapp, '34000222333');
  const texto = JSON.stringify(r.data);
  for (const prohibido of [LLAVE_A, LLAVE_B, PORTAL, 'Ana', '010000001', 'El calentador', '"id"', 'customerId', 'merchantId']) {
    assert.ok(!texto.includes(prohibido), `no sale ${prohibido}`);
  }
  assert.equal(r.headers['cache-control'], 'no-store');
});

test('SCRUM-2063 ④ · una llave que no existe y una mal formada dan el MISMO 404, y la mal formada ni llega a la base', async () => {
  sembrar();
  const noExiste = await publica('get', '/:token/datos', { params: { token: 'd'.repeat(32) } });
  assert.equal(noExiste.status, 404);
  llamadas.length = 0;
  const malFormada = await publica('get', '/:token/datos', { params: { token: 'xyz' } });
  assert.deepEqual(malFormada, noExiste);
  assert.equal(llamadas.length, 0, 'una llave sin forma no consulta nada');
  assert.equal(typeof noExiste.data.message, 'string', 'lleva texto humano (SCRUM-275)');
  for (const [verbo, ruta, body] of [['post', '/:token/urgente', { urgente: true }], ['post', '/:token/fotos', { mime: 'image/jpeg', data: JPEG().toString('base64') }], ['get', '/:token/fotos/:n', {}]]) {
    const r = await publica(verbo, ruta, { params: { token: 'd'.repeat(32), n: '1' }, body });
    assert.equal(r.status, 404, `${verbo} ${ruta}`);
  }
});

test('SCRUM-2063 ④ · urgente: la llave A marca SOLO la A, con su motivo; 281 caracteres no se guardan', async () => {
  sembrar();
  const r = await publica('post', '/:token/urgente', { params: { token: LLAVE_A }, body: { urgente: true, motivo: 'sale agua' } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.deepEqual(r.data, { urgente: true, motivo: 'sale agua' });
  assert.equal(fila(11).urgente, true);
  assert.equal(fila(11).urgenteMotivo, 'sale agua');
  assert.ok(fila(11).urgenteMarcadoAt instanceof Date);
  assert.equal(fila(12).urgente, null, 'la B no se toca');

  const largo = await publica('post', '/:token/urgente', { params: { token: LLAVE_B }, body: { urgente: true, motivo: 'x'.repeat(281) } });
  assert.equal(largo.status, 400);
  assert.equal(largo.data.error, 'motivo_demasiado_largo');
  assert.equal(fila(12).urgente, null, 'no se guarda nada');

  await publica('post', '/:token/urgente', { params: { token: LLAVE_A }, body: { urgente: false, motivo: 'ya no' } });
  assert.equal(fila(11).urgente, false);
  assert.equal(fila(11).urgenteMotivo, null);
});

test('SCRUM-2063 ④ · fotos: solo imagen, la repetida no cuenta, tope de 10 contando las del bot', async () => {
  sembrar();
  const subir = (bytes, mime = 'image/jpeg', token = LLAVE_A) =>
    publica('post', '/:token/fotos', { params: { token }, body: { mime, data: bytes.toString('base64') } });

  const r = await subir(JPEG(1));
  assert.equal(r.status, 201, JSON.stringify(r.data));
  const guardada = tablas.attachment[0];
  assert.equal(guardada.merchantId, MERCHANT);
  assert.equal(guardada.entityType, 'quote_request');
  assert.equal(guardada.entityId, 11);
  assert.equal(guardada.kind, 'photo');

  const repetida = await subir(JPEG(1));
  assert.equal(repetida.status, 200);
  assert.equal(tablas.attachment.length, 1, 'la misma foto no se guarda dos veces');

  const disfrazada = await subir(Buffer.from('<svg onload=alert(1)>'), 'image/jpeg');
  assert.equal(disfrazada.status, 415);
  assert.equal(disfrazada.data.error, 'no_es_imagen');
  const gif = await subir(Buffer.from('GIF89a......'), 'image/gif');
  assert.equal(gif.status, 415);
  assert.equal(tablas.attachment.length, 1);

  // Las del bot cuentan: 8 más, por el camino del bot (sin la ruta), hasta 9; la 10.ª entra, la 11.ª no.
  for (let i = 0; i < 8; i++) {
    tablas.attachment.push({ id: 500 + i, merchantId: MERCHANT, entityType: 'quote_request', entityId: 11, kind: 'photo', data: JPEG(50 + i), mime: 'image/jpeg', createdAt: new Date() });
  }
  assert.equal((await subir(JPEG(90))).status, 201, 'la 10.ª entra');
  const once = await subir(JPEG(91));
  assert.equal(once.status, 409);
  assert.equal(once.data.error, 'tope_de_fotos');
  assert.equal(once.data.message, esperaMod.MENSAJES_DE_ESPERA.tope);
  assert.equal(tablas.attachment.length, 10);

  fila(12).status = 'done';
  const cerrada = await subir(JPEG(2), 'image/jpeg', LLAVE_B);
  assert.equal(cerrada.status, 409);
  assert.equal(cerrada.data.error, 'solicitud_cerrada');
  assert.equal(cerrada.data.message, 'Fontanería Pérez ya ha atendido este aviso.');
});

test('SCRUM-2063 ④ · las fotos se sirven POR POSICIÓN y por llave: la B no alcanza las de la A', async () => {
  sembrar();
  tablas.attachment.push(
    { id: 700, merchantId: MERCHANT, entityType: 'quote_request', entityId: 11, kind: 'photo', data: JPEG(7), mime: 'image/jpeg', createdAt: new Date() },
    { id: 701, merchantId: MERCHANT, entityType: 'quote_request', entityId: 11, kind: 'audio', data: Buffer.from('ogg'), mime: 'audio/ogg', createdAt: new Date() },
  );
  const r = await publica('get', '/:token/fotos/:n', { params: { token: LLAVE_A, n: '1' } });
  assert.equal(r.status, 200);
  assert.equal(r.headers['content-type'], 'image/jpeg');
  assert.equal(r.headers['x-content-type-options'], 'nosniff');
  assert.ok(Buffer.from(r.data).equals(JPEG(7)));
  assert.equal((await publica('get', '/:token/fotos/:n', { params: { token: LLAVE_A, n: '2' } })).status, 404, 'el audio no es una foto');
  assert.equal((await publica('get', '/:token/fotos/:n', { params: { token: LLAVE_A, n: '0' } })).status, 404);
  assert.equal((await publica('get', '/:token/fotos/:n', { params: { token: LLAVE_A, n: '700' } })).status, 404, 'el id del adjunto no sirve de nada');
  assert.equal((await publica('get', '/:token/fotos/:n', { params: { token: LLAVE_B, n: '1' } })).status, 404, 'la B no tiene fotos');
  const datos = await publica('get', '/:token/datos', { params: { token: LLAVE_A } });
  assert.equal(datos.data.fotos, 1, 'cuenta solo las fotos');
});

test('SCRUM-2063 ④ · límite de peticiones en las rutas públicas: lectura y escritura', async () => {
  sembrar();
  const ip = '10.9.9.9';
  let ultima;
  for (let i = 0; i < 61; i++) ultima = await publica('get', '/:token/datos', { params: { token: LLAVE_A }, ip });
  assert.equal(ultima.status, 429, 'la 61.ª lectura en un minuto');
  const ip2 = '10.9.9.10';
  for (let i = 0; i < 21; i++) ultima = await publica('post', '/:token/urgente', { params: { token: LLAVE_A }, body: { urgente: true }, ip: ip2 });
  assert.equal(ultima.status, 429, 'la 21.ª escritura en un minuto');
  for (const [verbo, ruta] of [['get', '/:token/datos'], ['get', '/:token/fotos/:n'], ['post', '/:token/fotos'], ['post', '/:token/urgente']]) {
    assert.ok(capa(rutasEspera, verbo, ruta).route.stack.length >= 2, `${verbo} ${ruta} lleva limitador delante`);
  }
});

test('SCRUM-2063 ④ · ninguna ruta nueva manda nada (YaQu no envía en el MVP)', () => {
  assert.equal((globalThis.__waDryRunOutbox || []).length, 0);
  for (const f of ['src/modules/quoteRequests/app/routes/esperaPublic.routes.ts', 'src/modules/quoteRequests/domain/listaDeEspera.ts', 'src/modules/quoteRequests/domain/clienteParaEspera.ts', 'src/modules/quoteRequests/domain/llaveDeEspera.ts']) {
    const src = fs.readFileSync(path.join(RAIZ, f), 'utf8');
    assert.ok(!/sendWhatsApp|sendTemplate|sendMail|mailer/.test(src), `${f} no envía`);
  }
});

test('SCRUM-2063 ④ · /espera está montado y declarado como superficie pública', () => {
  const app = fs.readFileSync(path.join(RAIZ, 'src', 'app.ts'), 'utf8');
  assert.match(app, /app\.use\('\/espera',[^;]*esperaPublicRouter\)/);
  const decl = moduloDeDist('../dist/core/http/publicAccessDeclarations.js');
  assert.ok(decl.PUBLIC_PREFIXES.includes('/espera'));
  const declaradas = decl.PUBLIC_ACCESS_DECLARED.filter((d) => d.path.startsWith('/espera/')).map((d) => `${d.method} ${d.path} ${d.kind}`);
  assert.deepEqual(declaradas.sort(), [
    'GET /espera/:token/datos token', 'GET /espera/:token/fotos/:n token',
    'POST /espera/:token/fotos token', 'POST /espera/:token/urgente token',
    // ④ pantalla: la página firmada y sus dos recursos (de 4 a 7, la lista sigue exacta; OK del orquestador, firma SCRUM-1656 c.23793).
    'GET /espera/:token token',
    'GET /espera/js/espera.js no-sensitive-resource',
    'GET /espera/css/espera.css no-sensitive-resource',
  ].sort());
});
