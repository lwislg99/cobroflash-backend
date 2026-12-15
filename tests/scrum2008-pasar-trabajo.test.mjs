// tests/scrum2008-pasar-trabajo.test.mjs — SCRUM-2008 · EL TÉCNICO ASIGNADO PASA EL TRABAJO A UN COMPAÑERO (S4)
//
// Petición del PILOTO-1 (SCRUM-2006). Decidido: D4-B del fundador (c.23359, interruptor ENCENDIDO de fábrica),
// diseño de S4 (c.23351), corrección del orquestador (c.23684: con parte en borrador SÍ; con SU fichaje, 409) y
// firmas de c.23685 (la opción no se pinta cuando no se puede).
//
// Lo que este test fija:
//   ① LA RUTA pasa el trabajo: el asignado sale, entra el compañero, el resto se queda, y queda `trabajo_pasado`
//     con `{ de, a }` y quién;
//   ② 🔴 CADA «NO» y su código: interruptor apagado 403 · no asignado 403 · terminado/cerrado 409 · SU fichaje
//     409 `fichaje_en_marcha` (el de OTRO no le para) · compañero inválido (de otro negocio, inactivo, él mismo) 400
//     · trabajo ajeno 404. Y ninguno escribe nada;
//   ③ con un parte en BORRADOR sí se pasa (T7);
//   ④ el PATCH sigue cerrado a `assignedUserIds` para el técnico (SCRUM-2012): la ruta estrecha no lo reabre;
//   ⑤ la lista de compañeros: activos, de este negocio, sin él, solo id y nombre;
//   ⑥ el Historial del jefe resuelve los nombres de `trabajo_pasado` y la pantalla lo dice con T8;
//   ⑦ la pantalla ofrece la opción SOLO cuando se puede (la misma pregunta en lista y ficha), y al técnico ya no
//     le ofrece «Técnicos» ni le pide `/admin/team` (SCRUM-1738).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const requiere = createRequire(path.join(RAIZ, 'package.json'));
const TRABAJOS = '../dist/modules/jobs/app/routes/jobs.routes.js';
const leer = (r) => fs.readFileSync(path.join(RAIZ, r), 'utf8');

/** Lo que este test tiene que tumbar (SCRUM-1387). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/domain/pasarTrabajo.ts',
    de: "  if (!c.interruptor) return no('pasar_desactivado');\n", a: '',
    cae: 'SCRUM-2008 · ② 🔴 cada «no» con su código, y ninguno escribe nada' },
  { fichero: 'src/modules/jobs/domain/pasarTrabajo.ts',
    de: "  if (c.fichajeMioEnMarcha) return no('fichaje_en_marcha');\n", a: '',
    cae: 'SCRUM-2008 · ② 🔴 cada «no» con su código, y ninguno escribe nada' },
  { fichero: 'src/modules/jobs/domain/pasarTrabajo.ts',
    de: "export const ESTADOS_QUE_SE_PUEDEN_PASAR = ['pendiente_agendar', 'agendado', 'en_curso'] as const;",
    a: "export const ESTADOS_QUE_SE_PUEDEN_PASAR = ['pendiente_agendar', 'agendado', 'en_curso', 'terminado'] as const;",
    cae: 'SCRUM-2008 · ② 🔴 cada «no» con su código, y ninguno escribe nada' },
  { fichero: 'src/modules/jobs/domain/pasarTrabajo.ts',
    de: "  const despues = [...new Set([...c.asignados.filter((id) => id !== yo), c.a])];",
    a: "  const despues = [...new Set([c.a])];",
    cae: 'SCRUM-2008 · ① el asignado sale, entra el compañero, el resto se queda, y queda el rastro' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts',
    de: "where: { merchantId, parteId: { in: partes.map((p) => p.id) }, creadoPor: yo, fin: null, inicio: { not: null } },",
    a: "where: { merchantId, parteId: { in: partes.map((p) => p.id) }, fin: null, inicio: { not: null } },",
    cae: 'SCRUM-2008 · ② 🔴 cada «no» con su código, y ninguno escribe nada' },
];

const OTRO = 9999;
const ANA = 11;      // el técnico asignado que pasa el trabajo
const LUIS = 12;     // el compañero que lo recibe
const EVA = 13;      // otra asignada, que se queda
const BAJA = 14;     // compañero suspendido
const FUERA = 77;    // de otro negocio

function cumple(fila, where) {
  for (const [k, v] of Object.entries(where)) {
    if (v && typeof v === 'object' && !(v instanceof Date)) {
      if ('in' in v) { if (!v.in.includes(fila[k])) return false; continue; }
      if ('not' in v) { if ((fila[k] ?? null) === v.not) return false; continue; }
      throw new Error(`el doble no entiende ${k}: ${JSON.stringify(v)}`);
    }
    if ((fila[k] ?? null) !== v) return false;
  }
  return true;
}
const proyectar = (f, select) => (select
  ? Object.fromEntries(Object.keys(select).map((k) => [k, structuredClone(f[k] ?? null)]))
  : structuredClone(f));

function banco({ job = {}, asignados = [ANA, EVA], interruptor = true, partes = [], tramos = [], auditoria = [] } = {}) {
  const M = (x) => ({ merchantId: MERCHANT, ...x });
  const T = {
    job: [M({ id: 7, status: 'en_curso', scheduledAt: null, quoteId: null, operarioId: null, assignedUserId: asignados[0] ?? null, customerId: 3, titulo: 't', ...job })],
    asignado: asignados.map((teamMemberId) => ({ jobId: 7, teamMemberId })),
    parte: partes.map((p) => M({ jobId: 7, ...p })),
    tramo: tramos.map((t) => M({ inicio: null, fin: null, minutos: null, origen: 'fichaje', creadoPor: null, createdAt: new Date(), ...t })),
    audit: auditoria.map((a) => M({ teamMemberId: null, entityType: 'job', meta: null, ...a })),
    equipo: [
      { id: ANA, merchantId: MERCHANT, name: 'Ana', status: 'active' },
      { id: LUIS, merchantId: MERCHANT, name: 'Luis', status: 'active' },
      { id: EVA, merchantId: MERCHANT, name: 'Eva', status: 'active' },
      { id: BAJA, merchantId: MERCHANT, name: 'De baja', status: 'suspended' },
      { id: FUERA, merchantId: OTRO, name: 'De otro negocio', status: 'active' },
    ],
  };
  const escritas = [];
  const lista = (t) => ({ where, select }) => T[t].filter((x) => cumple(x, where)).map((x) => proyectar(x, select));
  inyectarBase({
    'job.findFirst': ({ where, select }) => { const j = T.job.find((x) => cumple(x, where)); return j ? proyectar(j, select) : null; },
    'job.update': ({ where, data }) => { const j = T.job.find((x) => cumple(x, where)); Object.assign(j, data); return structuredClone(j); },
    'jobAssignee.findMany': ({ where, select }) => T.asignado.filter((a) => a.jobId === where.jobId)
      .map((a) => (select?.teamMemberId ? { teamMemberId: a.teamMemberId } : { teamMember: { id: a.teamMemberId, name: T.equipo.find((e) => e.id === a.teamMemberId)?.name } })),
    'jobAssignee.deleteMany': ({ where }) => { T.asignado = T.asignado.filter((a) => a.jobId !== where.jobId); return { count: 1 }; },
    'jobAssignee.createMany': ({ data }) => { T.asignado.push(...data); return { count: data.length }; },
    'teamMember.findFirst': ({ where, select }) => { const e = T.equipo.find((x) => cumple(x, where)); return e ? proyectar(e, select) : null; },
    'teamMember.findMany': lista('equipo'),
    'merchant.findUnique': ({ select }) => proyectar({ id: MERCHANT, name: 'Reformas Sol', legalName: null, timezone: 'Europe/Madrid', tecnicosPuedenPasarTrabajos: interruptor }, select),
    'parteTrabajo.findMany': lista('parte'),
    'parteTramo.findFirst': ({ where, select }) => { const t = T.tramo.find((x) => cumple(x, where)); return t ? proyectar(t, select) : null; },
    'parteTramo.findMany': lista('tramo'),
    'expense.findMany': () => [],
    'quote.findMany': () => [],
    'auditLog.findMany': lista('audit'),
    'auditLog.create': ({ data }) => { escritas.push(data); return { id: escritas.length }; },
  });
  const doble = requiere.resolve('./dist/core/db/prisma.js');
  for (const k of Object.keys(requiere.cache)) {
    if (k !== doble && k.includes(`${path.sep}dist${path.sep}`)) delete requiere.cache[k];
  }
  const llamar = async (metodo, ruta, { rol = 'tecnico', tm = ANA, params = {}, body } = {}) => {
    const capa = moduloDeDist(TRABAJOS).default.stack.find((l) => l.route && l.route.path === ruta && l.route.methods[metodo]);
    assert.ok(capa, `🔴 no hay ${metodo.toUpperCase()} ${ruta} en jobs.routes`);
    const r = { status: 200, data: undefined };
    const res = {
      status(s) { r.status = s; return res; },
      json(j) { r.data = JSON.parse(JSON.stringify(j)); r.fin = true; return res; },
      setHeader() {}, end() { r.fin = true; return res; },
    };
    const req = reqDeSesion({ rol, merchantId: MERCHANT, teamMemberId: tm, params, query: {}, body });
    for (const c of capa.route.stack) {
      let siguio = false;
      await c.handle(req, res, () => { siguio = true; });
      if (!siguio || r.fin) break;
    }
    return r;
  };
  // El apunte es fire-safe (no se espera): se le da una vuelta al bucle antes de leerlo.
  const apuntado = async () => { await new Promise((ok) => setImmediate(ok)); return escritas.splice(0); };
  return {
    T, apuntado,
    asignados: () => T.asignado.filter((a) => a.jobId === 7).map((a) => a.teamMemberId).sort((x, y) => x - y),
    pasar: (a, quien = {}) => llamar('post', '/:id/pasar', { params: { id: '7' }, body: { a }, ...quien }),
    patch: (body, quien = {}) => llamar('patch', '/:id', { params: { id: '7' }, body, ...quien }),
    companeros: (quien = {}) => llamar('get', '/companeros', quien),
    historial: () => llamar('get', '/:id/historial', { params: { id: '7' }, rol: 'admin', tm: null }),
  };
}

// ── ① ─────────────────────────────────────────────────────────────────────────────────────────────
test('SCRUM-2008 · ① el asignado sale, entra el compañero, el resto se queda, y queda el rastro', async () => {
  const b = banco();
  const r = await b.pasar(LUIS);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.deepEqual(b.asignados(), [LUIS, EVA].sort((x, y) => x - y), 'Ana sale, Luis entra, Eva se queda');
  assert.equal(b.T.job[0].assignedUserId, EVA, 'la columna guarda el PRINCIPAL de la lista nueva: el primero que se queda');
  assert.equal(r.data.sigueViendolo, false, 'no es la autora: deja de verlo');
  const filas = await b.apuntado();
  assert.equal(filas.length, 1);
  const f = filas[0];
  assert.deepEqual([f.action, f.teamMemberId, f.entityType, f.entityId, f.merchantId], ['trabajo_pasado', ANA, 'job', 7, MERCHANT]);
  assert.deepEqual(JSON.parse(JSON.stringify(f.meta)), { de: ANA, a: LUIS });
  // Si ya estaba el compañero, pasarlo es quitarse: no se duplica.
  const b2 = banco({ asignados: [ANA, LUIS] });
  assert.equal((await b2.pasar(LUIS)).status, 200);
  assert.deepEqual(b2.asignados(), [LUIS]);
  // La AUTORA lo sigue viendo, y se dice (c.23351).
  const b3 = banco({ job: { operarioId: ANA } });
  assert.equal((await b3.pasar(LUIS)).data.sigueViendolo, true);
});

// ── ② ─────────────────────────────────────────────────────────────────────────────────────────────
test('SCRUM-2008 · ② 🔴 cada «no» con su código, y ninguno escribe nada', async () => {
  const casos = [
    ['interruptor apagado', { interruptor: false }, LUIS, {}, 403, 'pasar_desactivado'],
    ['no es asignado (Luis intenta pasar el de Ana)', {}, EVA, { tm: LUIS }, 404, 'not_found'],
    ['asignada pero quiere pasar alguien que no lo tiene: Eva sí está, Luis no lo ve', {}, ANA, { tm: LUIS }, 404, 'not_found'],
    ['terminado', { job: { status: 'terminado' } }, LUIS, {}, 409, 'estado_no_permite_pasar'],
    ['cerrado', { job: { status: 'cerrado' } }, LUIS, {}, 409, 'estado_no_permite_pasar'],
    ['SU fichaje corriendo', { partes: [{ id: 50 }], tramos: [{ id: 1, parteId: 50, inicio: new Date(), creadoPor: ANA }] }, LUIS, {}, 409, 'fichaje_en_marcha'],
    ['compañero de otro negocio', {}, FUERA, {}, 400, 'companero_invalido'],
    ['compañero suspendido', {}, BAJA, {}, 400, 'companero_invalido'],
    ['a sí misma', {}, ANA, {}, 400, 'companero_invalido'],
    ['sin «a»', {}, undefined, {}, 400, 'companero_invalido'],
    ['«a» que no es un entero', {}, '12a', {}, 400, 'companero_invalido'],
  ];
  for (const [nombre, montaje, a, quien, status, error] of casos) {
    const b = banco(montaje);
    const antes = b.asignados();
    const r = await b.pasar(a, quien);
    assert.deepEqual([r.status, r.data && r.data.error], [status, error], nombre);
    assert.deepEqual(b.asignados(), antes, `${nombre}: no toca la lista`);
    assert.deepEqual(await b.apuntado(), [], `${nombre}: no deja rastro`);
  }
  // El asignado que NO es autor pero sí está en la lista ve la ruta; un técnico sin el trabajo, 404. El de no
  // asignado con el trabajo VISIBLE (autor, fuera de la lista) es 403: lo ve, pero no es suyo pasarlo.
  const autorFuera = banco({ job: { operarioId: LUIS } });
  const r = await autorFuera.pasar(EVA, { tm: LUIS });
  assert.deepEqual([r.status, r.data.error], [403, 'no_eres_asignado']);
  // CONTROL: el fichaje de OTRO en el mismo trabajo no le para.
  const otro = banco({ partes: [{ id: 50 }], tramos: [{ id: 1, parteId: 50, inicio: new Date(), creadoPor: EVA }] });
  assert.equal((await otro.pasar(LUIS)).status, 200, 'el fichaje de Eva no es el de Ana');
  // CONTROL: un fichaje suyo ya PARADO tampoco.
  const parado = banco({ partes: [{ id: 50 }], tramos: [{ id: 1, parteId: 50, inicio: new Date(), fin: new Date(), creadoPor: ANA }] });
  assert.equal((await parado.pasar(LUIS)).status, 200);
  // Los tres estados en que SÍ se puede.
  for (const status of ['pendiente_agendar', 'agendado', 'en_curso']) {
    assert.equal((await banco({ job: { status } }).pasar(LUIS)).status, 200, status);
  }
});

// ── ③ ─────────────────────────────────────────────────────────────────────────────────────────────
test('SCRUM-2008 · ③ con un parte en borrador sí se pasa, y el parte se queda en el trabajo (T7)', async () => {
  const b = banco({ partes: [{ id: 50, estado: 'borrador' }], tramos: [{ id: 1, parteId: 50, minutos: 30, origen: 'manual', creadoPor: ANA }] });
  assert.equal((await b.pasar(LUIS)).status, 200);
  assert.deepEqual(b.T.parte.map((p) => [p.id, p.jobId]), [[50, 7]], 'el parte no se mueve ni se borra');
});

// ── ④ ─────────────────────────────────────────────────────────────────────────────────────────────
test('SCRUM-2008 · ④ el PATCH sigue cerrado a assignedUserIds para el técnico (SCRUM-2012)', async () => {
  const b = banco();
  const r = await b.patch({ assignedUserIds: [LUIS] });
  assert.deepEqual([r.status, r.data.field], [403, 'assignedUserIds']);
  assert.deepEqual(b.asignados(), [ANA, EVA]);
  // CONTROL: el jefe reasigna como siempre.
  assert.equal((await b.patch({ assignedUserIds: [LUIS] }, { rol: 'admin', tm: null })).status, 200);
  assert.deepEqual(b.asignados(), [LUIS]);
});

// ── ⑤ ─────────────────────────────────────────────────────────────────────────────────────────────
test('SCRUM-2008 · ⑤ los compañeros: activos, de este negocio, sin él, solo id y nombre', async () => {
  const r = await banco().companeros();
  assert.equal(r.status, 200);
  assert.deepEqual(r.data.companeros.map((c) => c.id).sort((x, y) => x - y), [LUIS, EVA].sort((x, y) => x - y));
  for (const c of r.data.companeros) assert.deepEqual(Object.keys(c).sort(), ['id', 'nombre']);
});

// ── ⑥ ─────────────────────────────────────────────────────────────────────────────────────────────
test('SCRUM-2008 · ⑥ el Historial del jefe dice «Pasado de Ana a Luis el …» (T8)', async () => {
  const b = banco({ auditoria: [{ id: 1, entityId: 7, action: 'trabajo_pasado', teamMemberId: ANA, meta: { de: ANA, a: LUIS }, createdAt: new Date('2026-12-15T10:00:00Z') }] });
  const r = await b.historial();
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const m = r.data.movimientos.find((x) => x.accion === 'trabajo_pasado');
  assert.ok(m, 'el movimiento sale');
  assert.deepEqual([m.antes, m.despues], [[{ id: ANA, nombre: 'Ana' }], [{ id: LUIS, nombre: 'Luis' }]]);

  // La pantalla, en un contexto aislado con lo mínimo que lee.
  const ctx = { window: {}, document: undefined, jobStatusMeta: () => ({ label: '' }), JOBS_ESTADOS_DE_LA_LISTA: [] };
  vm.createContext(ctx);
  vm.runInContext(`${leer('public/dashboard/js/jobHistorial.js')}\nthis.frases = frasesDelMovimiento;`, ctx);
  const frases = (x, f) => JSON.parse(JSON.stringify(ctx.frases(x, f))); // el array nace en OTRO contexto
  assert.deepEqual(frases({ ...m, tipo: 'cambio' }, () => '15/12/2026 11:00'), ['Pasado de Ana a Luis el 15/12/2026 11:00.']);
  // Sin uno de los nombres no hay frase entera: no se pinta.
  assert.deepEqual(frases({ ...m, tipo: 'cambio', despues: [{ id: LUIS, nombre: null }] }, () => 'x'), []);
});

// ── ⑦ ─────────────────────────────────────────────────────────────────────────────────────────────
test('SCRUM-2008 · ⑦ la pantalla ofrece «Pasar a otro técnico» solo cuando se puede, y al técnico no le ofrece «Técnicos»', () => {
  const base = { appUserRole: 'tecnico', appTecnicosPuedenPasar: true, appTeamMemberId: ANA };
  const pregunta = (ventana, j, companeros = [{ id: LUIS, nombre: 'Luis' }]) => {
    const ctx = { window: { ...ventana }, apiRequest: () => Promise.resolve({}) };
    vm.createContext(ctx);
    vm.runInContext(leer('public/dashboard/js/pasarTrabajo.js'), ctx);
    return ctx.window.puedeOfrecerPasar(j, companeros);
  };
  const job = { id: 7, status: 'en_curso', asignados: [{ id: ANA, name: 'Ana' }] };
  assert.equal(pregunta(base, job), true, 'CONTROL POSITIVO: técnico asignado, en curso, con compañeros');
  assert.equal(pregunta(base, { ...job, status: 'agendado' }), true);
  assert.equal(pregunta(base, { ...job, asignados: [], assignedUserId: ANA }), true, 'un trabajo viejo, solo por la columna');
  assert.equal(pregunta({ ...base, appUserRole: 'admin' }, job), false, 'el jefe reasigna por «Técnicos»');
  assert.equal(pregunta({ ...base, appTecnicosPuedenPasar: false }, job), false, 'interruptor apagado');
  assert.equal(pregunta(base, { ...job, status: 'terminado' }), false);
  assert.equal(pregunta(base, { ...job, status: 'cerrado' }), false);
  assert.equal(pregunta(base, { ...job, asignados: [{ id: EVA, name: 'Eva' }] }), false, 'no es suyo');
  assert.equal(pregunta(base, job, []), false, 'sin compañeros');

  // La lista: «Técnicos» solo para quien no es técnico, y `/admin/team` solo lo pide el jefe (SCRUM-1738).
  const lista = leer('public/dashboard/js/jobsView.js');
  assert.match(lista, /if \(!isTecnico\) \{\n\s+opcion\('Técnicos', \(\) => abrirAsignar\(j, refresh\)\);\n\s+\} else if \(typeof puedeOfrecerPasar === 'function' && puedeOfrecerPasar\(j, companerosParaPasarEnLaLista\)\) \{/);
  assert.equal((lista.match(/opcion\('Técnicos'/g) || []).length, 1, 'una sola entrada «Técnicos», la del jefe');
  assert.match(lista, /if \(window\.appUserRole === 'admin'\) try \{\n\s+const r = await apiRequest\('\/admin\/team'\);/);
  // La hoja y el script, cargados antes de sus dos consumidores.
  const html = leer('public/dashboard/index.html');
  const pos = (s) => html.indexOf(s);
  assert.ok(pos('./js/pasarTrabajo.js') > 0 && pos('./js/pasarTrabajo.js') < pos('./js/jobsView.js') && pos('./js/pasarTrabajo.js') < pos('./js/jobDetailView.js'));
});
