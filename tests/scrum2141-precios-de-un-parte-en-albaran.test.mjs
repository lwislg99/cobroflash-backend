// tests/scrum2141-precios-de-un-parte-en-albaran.test.mjs — SCRUM-2141
//
// Un parte que YA está en un albarán no deja cambiar sus precios: el albarán copió las líneas al nacer, así
// que un precio cambiado después en el parte no llega a ningún documento.
//
//   ① la regla (`puedeEditarPrecios`) y su motivo `en_albaran`; facturado sigue mandando sobre él;
//   ② lo que sale por el cable: el parte, su vista de oficina, la lista y el trabajo;
//   ③ el PATCH directo de precios → 409 y sin escribir; el resto de campos no pregunta por el albarán;
//   ④ la pantalla: sin «Guardar precios», con las casillas cerradas y SIN decir que está facturado;
//   ⑤ lo que NO cambia: «Hacer presupuesto» sigue saliendo del parte, y sin albarán se valora como siempre.
//
// La base es un doble; la pila de cada ruta es la real, con sus middlewares.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = pathToFileURL(path.join(RAIZ, 'dist')).href + '/';
const { prisma } = await import(DIST + 'core/db/prisma.js');
const { puedeEditarPrecios } = await import(DIST + 'modules/jobs/domain/parteTrabajo.js');
const modRutas = await import(DIST + 'modules/jobs/app/routes/partes.routes.js');
const router = modRutas.default?.stack ? modRutas.default : modRutas.default?.default;

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/domain/parteTrabajo.ts', de: "  if (enAlbaran) return { ok: false, motivo: 'en_albaran' };\n", a: '', cae: 'SCRUM-2141 · ① 🔴 un parte en un albarán no deja editar precios, y dice por qué' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: '      if (!precios.ok) {', a: '      if (false) {', cae: 'SCRUM-2141 · ③ 🔴 PATCH de precios sobre un parte en un albarán → 409, sin escribir' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'return partes.map((p) => ({ ...p, enAlbaran: conAlbaran.has(p.id) }));', a: 'return partes;', cae: 'SCRUM-2141 · ② 🔴 el parte, su vista de oficina y la lista lo dicen cerrado por `en_albaran`; «Partes por valorar» no lo enseña' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: 'if (!editable && !enAlbaran) {', a: 'if (!editable) {', cae: 'SCRUM-2141 · ④ 🔴 pantalla · en un albarán: sin «Guardar precios», casillas cerradas y sin decir que está facturado' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (!(firmadoYSinFacturar(parte) || firmadoEnAlbaran(parte)) || !tieneTrabajo(parte)) return null;', a: 'if (!firmadoYSinFacturar(parte) || !tieneTrabajo(parte)) return null;', cae: 'SCRUM-2141 · ⑤ control · el parte en un albarán sigue dando para un presupuesto; el facturado, no' },
];

const MERCHANT = 7;
const EN_ALBARAN = { ok: false, motivo: 'en_albaran' };
const parte = (id, extra = {}) => ({
  id, merchantId: MERCHANT, jobId: 5, customerId: null, numero: `PT-${id}`, fecha: new Date('2026-12-20T09:00:00Z'),
  obra: 'C/ Mayor 3', referencia: null, tipo: null, tecnicos: [], notas: null, estado: 'firmado', invoiceId: null,
  lineas: [{ id: 'l1', bloque: 'mano_obra', descripcion: 'Revisión caldera', unds: 1, precioUnitario: null, tipoIva: null }],
  firmadoAt: new Date('2026-12-20T10:00:00Z'), firmadoPorNombre: 'Cliente', firmadoPorCalidad: null,
  firmadoTecnicoAt: null, firmadoTecnicoNombre: null, contenidoHash: 'h', contenidoVersion: 1,
  entrada: null, salida: null, desplazamientos: null, kilometros: null,
  createdAt: new Date('2026-12-20T09:00:00Z'), updatedAt: new Date('2026-12-20T10:00:00Z'), ...extra,
});

/** `conAlbaran`: ids de los partes con albarán, del merchant 7. `rompe`: la lectura de albaranes falla. */
function pedir(ruta, p, { rol = 'admin', lista = [p], conAlbaran = [], rompe = false, metodo = 'get', body } = {}) {
  const nada = { findFirst: async () => null, findMany: async () => [], findUnique: async () => null, count: async () => 0 };
  const apunte = { escrito: null, preguntas: [] };
  Object.assign(prisma, {
    parteTrabajo: {
      ...nada,
      findFirst: async (a) => (a?.where?.id === p.id && a?.where?.merchantId === MERCHANT ? p : null),
      findMany: async (a) => (a?.where?.merchantId === MERCHANT ? lista : []),
      update: async (a) => { apunte.escrito = a.data; return { ...p, ...a.data }; },
    },
    job: { ...nada, findMany: async () => [{ id: 5 }], findFirst: async () => ({ id: 5, operarioId: 9 }) },
    customer: nada, invoice: nada,
    albaran: {
      ...nada,
      findMany: async (a) => {
        apunte.preguntas.push(a.where);
        if (rompe) throw new Error('la base no contesta');
        const ids = a?.where?.merchantId === MERCHANT ? a?.where?.parteId?.in ?? [] : [];
        return conAlbaran.filter((x) => ids.includes(x)).map((parteId) => ({ parteId }));
      },
    },
  });
  const capa = router.stack.find((l) => l.route?.path === ruta && l.route?.methods?.[metodo]);
  assert.ok(capa, `🔴 CIEGO: no encuentro ${metodo.toUpperCase()} ${ruta}`);
  return new Promise((resolve, reject) => {
    const res = {
      statusCode: 200,
      status(c) { this.statusCode = c; return this; }, set() { return this; }, setHeader() { return this; },
      json(b) { resolve({ status: this.statusCode, body: JSON.parse(JSON.stringify(b)), ...apunte }); return this; },
    };
    const req = reqDeSesion({ rol, merchantId: MERCHANT, params: { id: String(p.id) }, query: {}, headers: {}, body });
    const pila = capa.route.stack.map((l) => l.handle);
    const siguiente = (i) => (err) => {
      if (err) return reject(err);
      if (i >= pila.length) return reject(new Error('la pila terminó sin responder'));
      Promise.resolve(pila[i](req, res, siguiente(i + 1))).catch(reject);
    };
    siguiente(0)();
  });
}

// ── ① LA REGLA ───────────────────────────────────────────────────────────────────────────────────────
test('SCRUM-2141 · ① 🔴 un parte en un albarán no deja editar precios, y dice por qué', () => {
  assert.deepEqual(puedeEditarPrecios('firmado', null, true), EN_ALBARAN, '🔴 el parte ya está en un albarán y sus precios siguen abiertos');
});

test('SCRUM-2141 · ① control · sin albarán decide como siempre, y facturado sigue mandando', () => {
  for (const v of [undefined, false]) assert.equal(puedeEditarPrecios('firmado', null, v).ok, true, '🔴 un parte sin albarán ya no se valora');
  assert.equal(puedeEditarPrecios('firmado', 77, true).motivo, puedeEditarPrecios('facturado').motivo, '🔴 un parte facturado da otro motivo');
});

// ── ② LO QUE SALE POR EL CABLE ───────────────────────────────────────────────────────────────────────
// SCRUM-2143 · «Partes por valorar» ya no enseña el parte que está en un albarán (decisión del orquestador en su ticket).
// La última cifra son las lecturas de albaranes de la petición: fijas, sean cuantos sean los partes. Ésa hace dos, la
// que marca cada parte (SCRUM-2141) y la que lo quita de la lista (SCRUM-2143).
const LISTAS = [
  ['/', 'partes', [[12, false], [13, true], [14, true]], 1],
  ['/oficina/pendientes', 'pendientes', [[13, true], [14, true]], 2],
];

test('SCRUM-2141 · ② 🔴 el parte, su vista de oficina y la lista lo dicen cerrado por `en_albaran`; «Partes por valorar» no lo enseña', async () => {
  for (const ruta of ['/:id', '/:id/oficina']) {
    const { status, body } = await pedir(ruta, parte(12), { conAlbaran: [12] });
    assert.equal(status, 200, `🔴 CIEGO: GET ${ruta} → ${status}`);
    assert.equal(body.situacionAlbaran, 'en_albaran', '🔴 CIEGO: el doble no lo da en un albarán');
    assert.deepEqual(body.puedeEditarPrecios, EN_ALBARAN, `🔴 GET ${ruta} dice que un parte en un albarán deja editar precios`);
  }
  for (const [ruta, clave, esperado, lecturas] of LISTAS) {
    const r = await pedir(ruta, parte(12), { lista: [parte(12), parte(13), parte(14)], conAlbaran: [12] });
    assert.deepEqual(r.body[clave]?.map((x) => [x.id, x.puedeEditarPrecios.ok]), esperado, `🔴 GET ${ruta}`);
    assert.equal(r.preguntas.length, lecturas, `🔴 GET ${ruta} pregunta por los albaranes parte a parte`);
    assert.ok(r.preguntas.every((q) => q.merchantId === MERCHANT), '🔴 regla 2: la pregunta no lleva el merchant');
  }
});

test('SCRUM-2141 · ② control · sin albarán, abierto; y si los albaranes no se leen, el parte se abre igual', async () => {
  for (const ruta of ['/:id', '/:id/oficina']) {
    assert.equal((await pedir(ruta, parte(13), { conAlbaran: [12] })).body.puedeEditarPrecios.ok, true, `🔴 GET ${ruta}: ya no se valora`);
    const r = await pedir(ruta, parte(12), { rompe: true });
    assert.equal(r.status, 200, '🔴 el parte no se abre si falla la lectura de albaranes');
    assert.equal('situacionAlbaran' in r.body, false, '🔴 sin poder leerlo, dice si está o no en un albarán');
  }
});

// ── ③ EL PATCH ───────────────────────────────────────────────────────────────────────────────────────
const PRECIO = { precios: [{ indice: 0, precioUnitario: 95, tipoIva: 21 }] };

test('SCRUM-2141 · ③ 🔴 PATCH de precios sobre un parte en un albarán → 409, sin escribir', async () => {
  const r = await pedir('/:id', parte(12), { metodo: 'patch', body: PRECIO, conAlbaran: [12] });
  assert.equal(r.status, 409, `🔴 la API acepta precios en un parte que ya está en un albarán (${r.status})`);
  assert.equal(r.escrito, null, '🔴 el PATCH rechazado ha llegado a escribir');
  assert.deepEqual([r.body.error, r.body.campo, r.body.grupo, r.body.message], ['parte_locked', 'precios', 'precios', 'en_albaran']);
});

test('SCRUM-2141 · ③ 🔴 si no se puede saber si está en un albarán, los precios no se escriben', async () => {
  const r = await pedir('/:id', parte(12), { metodo: 'patch', body: PRECIO, rompe: true });
  assert.equal(r.status, 500);
  assert.equal(r.escrito, null, '🔴 «no pude mirar» se ha leído como «no hay albarán»');
});

test('SCRUM-2141 · ③ control · sin albarán el precio se guarda, y el contenido de un borrador en albarán también', async () => {
  const r = await pedir('/:id', parte(13), { metodo: 'patch', body: PRECIO, conAlbaran: [12] });
  assert.deepEqual([r.status, r.escrito?.lineas?.[0]?.precioUnitario], [200, 95], '🔴 un parte firmado sin albarán ya no se valora');
  const b = await pedir('/:id', parte(12, { estado: 'borrador' }), { metodo: 'patch', body: { notas: 'x' }, conAlbaran: [12] });
  assert.deepEqual([b.status, b.escrito], [200, { notas: 'x' }], '🔴 el albarán ha cerrado el contenido');
});

// ── ④ LA PANTALLA ────────────────────────────────────────────────────────────────────────────────────
const FACTURADO = puedeEditarPrecios('facturado');
async function oficina(candado, extra = {}) {
  const doc = {
    id: 12, jobId: 77, customerId: 5, clienteNombre: 'Cliente de prueba', numero: 'PT-2026-012', obra: 'Baño', estado: 'firmado',
    lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 2, descripcion: 'Cambio de grifo', precioUnitario: 30, tipoIva: 21, importe: 60 }],
    sinValorar: false, invoiceId: null, puedeEditarContenido: { ok: false, motivo: 'firmado' }, puedeEditarPrecios: candado, ...extra,
  };
  const fetch = async (url) => {
    const cuerpo = /\/12\/oficina$/.test(String(url)) ? doc : /pendientes$/.test(String(url)) ? { pendientes: [], firmadosLeidos: 1 } : {};
    return { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => cuerpo, text: async () => JSON.stringify(cuerpo) };
  };
  const banco = cargarDashboard(RAIZ, { red: { fetch, navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } } } });
  banco.ctx.appUserRole = 'admin';
  banco.ctx.appDocumentoSuelto = 'factura';
  const v = await pintarVista(banco, 'renderPartesOficinaView', { parteId: 12 });
  assert.equal(v.error, null, `🔴 la pantalla revienta: ${v.error && v.error.message}`);
  for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r));
  const nodos = todos(v.contenedor);
  const casillas = nodos.filter((n) => n.tagName === 'INPUT' && n.className === 'po-col-precio');
  assert.equal(casillas.length, 1, '🔴 CIEGO: el parte no se ha pintado');
  return {
    guardar: nodos.filter((n) => n.tagName === 'BUTTON' && String(n.textContent).trim() === 'Guardar precios').length,
    cerradas: casillas.every((n) => n.disabled === true),
    avisos: nodos.filter((n) => n.className === 'alert').map((n) => String(n.textContent)),
  };
}

test('SCRUM-2141 · ④ 🔴 pantalla · en un albarán: sin «Guardar precios», casillas cerradas y sin decir que está facturado', async () => {
  assert.deepEqual(await oficina(EN_ALBARAN, { situacionAlbaran: 'en_albaran' }), { guardar: 0, cerradas: true, avisos: [] });
});

test('SCRUM-2141 · ④ control · sin albarán ofrece «Guardar precios»; facturado conserva su aviso', async () => {
  assert.deepEqual(await oficina({ ok: true, motivo: null }), { guardar: 1, cerradas: false, avisos: [] });
  const f = await oficina(FACTURADO, { invoiceId: 77 });
  assert.deepEqual([f.guardar, f.cerradas, f.avisos.length], [0, true, 1]);
  assert.match(f.avisos[0], /ya está facturado/);
});

// ── ⑤ LO QUE NO CAMBIA EN EL PARTE ───────────────────────────────────────────────────────────────────
test('SCRUM-2141 · ⑤ control · el parte en un albarán sigue dando para un presupuesto; el facturado, no', () => {
  const w = cargarDashboard(RAIZ).ctx.window;
  w.appUserRole = 'admin';
  w.appDocumentoSuelto = 'factura';
  const p = (candado, extra = {}) => ({
    id: 12, jobId: 77, customerId: 5, invoiceId: null, sinValorar: false, lineas: [{ bloque: 'mano_obra', unds: 2, descripcion: 'Cambio de grifo' }],
    puedeEditarContenido: { ok: false, motivo: 'firmado' }, puedeEditarPrecios: candado, ...extra,
  });
  const da = (x) => w.partePlantillaDelPresupuesto(x) !== null;
  assert.deepEqual([da(p({ ok: true, motivo: null })), da(p(EN_ALBARAN)), da(p(FACTURADO, { invoiceId: 77 }))], [true, true, false]);
  // Un borrador precargado en un albarán (SCRUM-1740) no está firmado: sigue sin dar presupuesto.
  assert.equal(da(p(EN_ALBARAN, { puedeEditarContenido: { ok: true, motivo: null } })), false);
  // Y «+ Nueva factura» no vuelve por el candado, aunque falte `situacionAlbaran` (la lista de partes no lo manda).
  assert.equal(w.partePuedeFacturarse(p({ ok: true, motivo: null })), true, 'SUELO: sin albarán sí se factura');
  assert.equal(w.partePuedeFacturarse(p(EN_ALBARAN)), false);
});
