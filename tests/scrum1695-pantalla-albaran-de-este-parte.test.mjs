// tests/scrum1695-pantalla-albaran-de-este-parte.test.mjs — SCRUM-1695, la PANTALLA (S2)
//
// «Hacer albarán con este parte»: N5 en el parte firmado y en «Partes por valorar», y N13 en la hoja de
// alta. Textos firmados por el fundador en SCRUM-1686 c.21471 (tanda c.21470).
//
// Lo que se fija:
//   ① N5 en el parte: la pinta `puedeHacerAlbaran.ok === true` y nada más. Sin la clave, o con `false`, no.
//      Secundaria, y lleva a la ficha del trabajo con `altaAlbaran = {parteId}`; no escribe nada.
//   ② N5 en la oficina: sale con lo que devuelve el PATCH de precios, sólo si el parte quedó valorado.
//   ③ La hoja: enseña N13, no crea al abrir, y su ÚNICO POST manda el `parteId` elegido, sin `lineas`.
//   ④ Sin parte elegido, el alta de SCRUM-1740 no cambia: su POST no lleva `parteId`.
//
// 🔴 DECLARADO: la red está SIMULADA con la forma del contrato de S1 (docs/master/SCRUM-1695.md). La ruta
// real la mide `tests/scrum1695-albaran-de-este-parte.test.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { casosEscritos } from './_casos-escritos.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const respirar = async (ms = 20) => { for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r)); await new Promise((r) => setTimeout(r, ms)); };
const texto = (n) => String(n.textContent || '').trim();

const N5 = 'Hacer albarán con este parte';
const N13 = 'Desde el parte PT-2026-013';

const SI = Object.freeze({ situacionAlbaran: 'sin_albaran', puedeHacerAlbaran: { ok: true, motivo: null } });
const EN_ALBARAN = Object.freeze({ situacionAlbaran: 'en_albaran', puedeHacerAlbaran: { ok: false, motivo: 'en_albaran' } });

const PARTE = Object.freeze({
  id: 13, jobId: 79, customerId: 5, numero: 'PT-2026-013', clienteNombre: 'Cliente de prueba',
  fecha: '2026-11-10T08:00:00.000Z', obra: '', referencia: '', entrada: '09:00', salida: '11:00',
  desplazamientos: 0, kilometros: 0, tecnicos: [], tipo: 'averia',
  lineas: [{ bloque: 'mano_obra', unds: 2, descripcion: 'Cambio de grifo' }],
  notas: '', estado: 'firmado', firmoElCliente: true, firmoElTecnico: true, firmadoPorNombre: 'Ana', firmadoTecnicoNombre: 'Israel',
  puedeEditarContenido: { ok: false, motivo: 'firmado' }, puedeEditarPrecios: { ok: true, motivo: null },
  invoiceId: null, sinValorar: true, ...SI,
});
const sinClaves = (p) => { const q = { ...p }; delete q.situacionAlbaran; delete q.puedeHacerAlbaran; return q; };

const responder = (status, cuerpo) => ({
  ok: status < 400, status, headers: { get: () => 'application/json' },
  json: async () => cuerpo, blob: async () => ({}), text: async () => JSON.stringify(cuerpo),
});
const NAVEGADOR = { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } };

// ── ① EL PARTE FIRMADO ───────────────────────────────────────────────────────────────────────────────
async function pintarParte(parte) {
  const escrituras = [];
  const fetch = async (url, opts = {}) => {
    const u = String(url);
    if (String(opts.method || 'GET').toUpperCase() !== 'GET') { escrituras.push(u); return responder(201, { ok: true }); }
    return /\/admin\/partes\/13$/.test(u) ? responder(200, parte) : responder(200, {});
  };
  const banco = cargarDashboard(RAIZ, { red: { fetch, navigator: NAVEGADOR } });
  const w = banco.ctx.window;
  w.appUserRole = 'admin';
  w.appDocumentoSuelto = 'factura';
  const navegaciones = [];
  w.renderAppView = (vista, datos) => { navegaciones.push({ vista, datos }); };
  w.showToast = () => {};
  w.appState = w.appState || {};
  const contenedor = banco.mk('div');
  banco.ctx.document.body.appendChild(contenedor);
  assert.equal(await w.renderParteDetailView(contenedor, 13), true, '🔴 CIEGO: la ficha del parte no se pintó');
  return { contenedor, escrituras, navegaciones, boton: contenedor.querySelector('[data-parte-albaran]') };
}

test('SCRUM-1695 · ① pantalla · el parte firmado que puede dar albarán lleva «Hacer albarán con este parte», y abre el alta con ESE parte', async () => {
  const r = await pintarParte(PARTE);
  const salida = r.contenedor.querySelector('[data-parte-salida]');
  assert.ok(salida, 'SUELO: no está el bloque de «Volver al trabajo»');
  assert.ok(r.boton, '🔴 el parte firmado no ofrece hacer el albarán');
  assert.equal(texto(r.boton), N5, '🔴 el rótulo no es el firmado (N5)');
  assert.ok(todos(salida).includes(r.boton), '🔴 N5 no está en el bloque de «Volver al trabajo»');
  assert.equal(todos(salida).filter((n) => /\bbtn-primary\b/.test(String(n.className || ''))).length, 1,
    '🔴 el bloque tiene que llevar UN primario, el de «Volver al trabajo»');
  assert.ok(/\bbtn-secondary\b/.test(r.boton.className), '🔴 N5 no es secundaria');
  r.boton.click();
  await respirar();
  assert.equal(r.escrituras.length, 0, '🔴 pulsar N5 escribe algo');
  assert.equal(JSON.stringify(r.navegaciones), JSON.stringify([{ vista: 'jobs-detail', datos: { jobId: 79, altaAlbaran: { parteId: 13 } } }]),
    '🔴 N5 no lleva a la hoja de alta con este parte');
});

const NEGATIVOS = [
  ['ya en un albarán', { ...PARTE, ...EN_ALBARAN }],
  ['sin las claves (técnico, o el servidor no pudo leerlo)', sinClaves(PARTE)],
  ['`ok` que no es `true`', { ...PARTE, puedeHacerAlbaran: { ok: 'si', motivo: null } }],
];
const negativo = casosEscritos(NEGATIVOS, ([nombre]) => `SCRUM-1695 · ① pantalla · fail-closed: ${nombre} → no hay N5`, async ([nombre, parte]) => {
  const r = await pintarParte(parte);
  assert.ok(r.contenedor.querySelector('[data-parte-volver-al-trabajo]'), 'SUELO: la ficha no lleva ni «Volver al trabajo»');
  assert.equal(r.boton, null, `🔴 ${nombre}: se ofrece hacer el albarán`);
});
test('SCRUM-1695 · ① pantalla · fail-closed: ya en un albarán → no hay N5', negativo(0));
test('SCRUM-1695 · ① pantalla · fail-closed: sin las claves (técnico, o el servidor no pudo leerlo) → no hay N5', negativo(1));
test('SCRUM-1695 · ① pantalla · fail-closed: `ok` que no es `true` → no hay N5', negativo(2));
negativo.todos();

// ── ② «PARTES POR VALORAR» ───────────────────────────────────────────────────────────────────────────
const deOficina = (precio, extra = {}) => ({
  id: 13, jobId: 79, customerId: 5, clienteNombre: 'Cliente de prueba', numero: 'PT-2026-013',
  fecha: '2026-11-10T08:00:00.000Z', obra: 'Baño', referencia: null, tipo: 'averia', tecnicos: [],
  lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 2, descripcion: 'Cambio de grifo', precioUnitario: precio, tipoIva: precio === null ? null : 21, importe: precio === null ? null : precio * 2 }],
  notas: null, estado: 'firmado', firmadoAt: '2026-11-10T11:00:00.000Z', firmadoPorNombre: 'Ana',
  sinValorar: precio === null, totalBase: precio === null ? 0 : precio * 2,
  puedeEditarContenido: { ok: false, motivo: 'firmado' }, puedeEditarPrecios: { ok: true, motivo: null },
  invoiceId: null, ...SI, ...extra,
});

async function guardarPrecios(patch) {
  const escrituras = [];
  const fetch = async (url, o = {}) => {
    const u = String(url);
    const metodo = String(o.method || 'GET').toUpperCase();
    if (metodo !== 'GET') { escrituras.push([metodo, u]); return responder(200, patch); }
    if (/\/oficina\/pendientes$/.test(u)) return responder(200, { pendientes: [{ id: 13, numero: 'PT-2026-013', lineas: [{}] }], firmadosLeidos: 1 });
    if (/\/admin\/partes\/13\/oficina$/.test(u)) return responder(200, deOficina(null));
    return responder(200, {});
  };
  const banco = cargarDashboard(RAIZ, { red: { fetch, navigator: NAVEGADOR } });
  banco.ctx.appUserRole = 'admin';
  banco.ctx.appDocumentoSuelto = 'factura';
  banco.ctx.congelarMientrasGuarda = (_zona, guardar) => Promise.resolve(guardar());
  const v = await pintarVista(banco, 'renderPartesOficinaView', { parteId: 13 });
  assert.equal(v.error, null, `🔴 la pantalla revienta: ${v.error && v.error.message}`);
  await respirar();
  const navegaciones = [];
  banco.ctx.window.renderAppView = (vista, datos) => { navegaciones.push({ vista, datos }); };
  const q = (sel) => v.contenedor.querySelector(sel);
  const antes = q('[data-parte-albaran]');
  const guardar = todos(v.contenedor).find((n) => n.tagName === 'BUTTON' && texto(n) === 'Guardar precios');
  assert.ok(guardar, 'SUELO: el parte abierto no lleva «Guardar precios»');
  guardar.onclick();
  await respirar();
  assert.equal(JSON.stringify(escrituras), JSON.stringify([['PATCH', '/admin/partes/13']]), 'SUELO: guardar no mandó el PATCH');
  return { antes, boton: q('[data-parte-albaran]'), navegaciones, escrituras };
}

test('SCRUM-1695 · ② pantalla · en «Partes por valorar», N5 sale al quedar guardados los precios, y no antes', async () => {
  const r = await guardarPrecios(deOficina(30));
  assert.equal(r.antes, null, '🔴 N5 sale antes de poner los precios («tras valorar», N5)');
  assert.ok(r.boton, '🔴 tras guardar los precios no sale N5');
  assert.equal(texto(r.boton), N5);
  assert.ok(/\bbtn-secondary\b/.test(r.boton.className), '🔴 dos primarios: el de esta tarjeta es «Guardar precios»');
  r.boton.click();
  await respirar();
  assert.equal(r.escrituras.length, 1, '🔴 pulsar N5 escribe algo');
  assert.equal(JSON.stringify(r.navegaciones), JSON.stringify([{ vista: 'jobs-detail', datos: { jobId: 79, altaAlbaran: { parteId: 13 } } }]));
});

test('SCRUM-1695 · ② pantalla · N5 la decide lo que devuelve el PATCH: a medio valorar, en albarán o sin claves, no sale', async () => {
  assert.equal((await guardarPrecios(deOficina(null))).boton, null, '🔴 sale con el parte aún sin valorar');
  assert.equal((await guardarPrecios(deOficina(30, EN_ALBARAN))).boton, null, '🔴 sale con el parte ya en un albarán');
  assert.equal((await guardarPrecios(sinClaves(deOficina(30)))).boton, null, '🔴 sale sin las claves del servidor');
});

// ── ③ y ④ LA HOJA DE ALTA ────────────────────────────────────────────────────────────────────────────
// El 13 es el elegido y NO es el último: el último firmado (el 20) es el que cogería SCRUM-1740.
const ELEGIDO = { id: 13, numero: 'PT-2026-013', fecha: '2026-11-10', estado: 'firmado', ...SI };
const ULTIMO = { id: 20, numero: 'PT-2026-020', fecha: '2026-11-16', estado: 'firmado', ...SI };
const CREADO = {
  id: 53, numero: 'AB260008', estado: 'borrador', modoValoracion: 'VALORADO', version: 1,
  lineas: [{ concepto: 'Cambio de grifo', cantidad: 2, unidad: '', precioUnitario: 30, tipoIva: 21 }],
  notas: null, docHeaderText: null, ocultarPreciosEnDocumento: false, lugarEntrega: null, fechaEntrega: null,
};
const JOB = {
  id: 79, status: 'en_curso', createdAt: '2026-09-01T09:00:00Z', titulo: 'Reforma baño',
  customer: { id: 5, name: 'Cliente de la obra', phone: '600000000', mobile: null },
  asignados: [], operario: null, albaranes: [], gastos: [], notes: '', invoices: [],
  quote: { id: 77, number: 3, total: 1210, currency: 'EUR', status: 'accepted' },
  direccion: null, totalAceptado: 1210, totalCobrado: 0, partes: [ELEGIDO, ULTIMO],
};

async function ficha(altaAlbaran, { alta } = {}) {
  const banco = cargarDashboard(RAIZ);
  const peticiones = [];
  banco.ctx.apiRequest = async (u, opts = {}) => {
    const url = String(u);
    const metodo = (opts && opts.method) || 'GET';
    const cuerpo = opts && opts.body ? JSON.parse(opts.body) : null;
    peticiones.push({ url, metodo, cuerpo });
    if (/\/admin\/team/.test(url) || /gastos/.test(url)) return [];
    if (/\/admin\/partes/.test(url)) return { partes: [] };
    if (/\/admin\/merchant/.test(url)) return { name: 'Epipe' };
    if (/\/admin\/albaranes\/serie$/.test(url)) return { siguiente: 'AB260008' };
    if (/\/admin\/albaranes\/\d+\/fotos$/.test(url)) return [];
    if (/\/admin\/quotes\/77$/.test(url)) return { ...JOB.quote, lines: [{ concept: 'Partida del presupuesto', qty: 1, price: 50 }] };
    if (metodo === 'POST' && /\/admin\/jobs\/79\/albaranes$/.test(url)) {
      if (alta) return alta(cuerpo);
      const id = cuerpo.parteId || 20;
      return { ...CREADO, precargaDelParte: 'lineas' in cuerpo ? null : { parteId: id, numero: `PT-2026-0${id}`, lineas: 1, omitidas: 0 } };
    }
    return JOB;
  };
  banco.ctx.appUserRole = 'admin';
  const r = await pintarVista(banco, 'renderJobDetailView', 79, altaAlbaran);
  assert.equal(r.error, null, `SUELO: la ficha no monta (${r.error && r.error.message})`);
  await respirar();
  const doc = banco.ctx.document;
  const hojas = () => [...doc.querySelectorAll('.modal-overlay')];
  const altas = () => peticiones.filter((p) => p.metodo === 'POST' && /\/albaranes$/.test(p.url));
  const boton = (raiz, rotulo) => todos(raiz).find((n) => n.tagName === 'BUTTON' && texto(n) === rotulo);
  return { doc, peticiones, hojas, altas, boton };
}
const pulsar = async (b) => {
  for (const fn of (b._oyentes && b._oyentes.click) || []) await fn.call(b, { type: 'click', target: b, preventDefault() {}, stopPropagation() {} });
  await respirar();
};

test('SCRUM-1695 · ③ pantalla · la hoja se abre «Desde el parte PT-…», no crea nada al abrir, y su POST manda ESE `parteId` sin `lineas`', async () => {
  const f = await ficha({ parteId: 13 });
  assert.equal(f.hojas().length, 1, '🔴 la hoja de alta no se abre');
  const hoja = f.hojas()[0];
  const origen = hoja.querySelector('[data-alb-origen-parte]');
  assert.ok(origen, '🔴 la hoja no dice de qué parte sale el albarán (N13)');
  assert.equal(texto(origen), N13, '🔴 el rótulo no es el firmado (N13), o nombra otro parte');
  assert.equal(f.altas().length, 0, '🔴 SCRUM-303: abrir la hoja ya creó un albarán');
  await pulsar(f.boton(hoja, 'Crear albarán'));
  assert.equal(f.altas().length, 1, '🔴 el alta sale una vez, y sólo una');
  const { cuerpo } = f.altas()[0];
  assert.equal(cuerpo.parteId, 13, '🔴 el alta no manda el parte elegido: el servidor cogería el ÚLTIMO');
  assert.ok(!('lineas' in cuerpo), '🔴 con `lineas` el servidor no copia las del parte');
  assert.ok(cuerpo.claveIdempotencia, '🔴 el alta sale sin su clave de idempotencia (SCRUM-1267)');
  assert.ok(f.hojas().some((h) => h.getAttribute('aria-label') === 'Editar albarán AB260008'), '🔴 no aterriza en el borrador precargado');
});

test('SCRUM-1695 · ③ pantalla · si el profesional escribe sus líneas, viajan con el `parteId`', async () => {
  const f = await ficha({ parteId: 13 });
  const hoja = f.hojas()[0];
  const de = (ph) => [...hoja.querySelectorAll('input')].find((i) => i.placeholder === ph);
  de('Concepto').value = 'Escrita a mano';
  de('Cant.').value = '3';
  de('Unidad (ud, m, h…)').value = 'ud';
  await pulsar(f.boton(hoja, 'Crear albarán'));
  const { cuerpo } = f.altas()[0];
  assert.equal(JSON.stringify(cuerpo.lineas.map((l) => l.concepto)), JSON.stringify(['Escrita a mano']));
  assert.equal(cuerpo.parteId, 13, '🔴 el albarán no queda atado a su parte: el parte seguiría ofreciendo otro');
});

test('SCRUM-1695 · ③ pantalla · un 409 del servidor se ve DENTRO de la hoja, con el aviso de siempre y sin el código', async () => {
  const f = await ficha({ parteId: 13 }, { alta: () => { const e = new Error('parte_ya_en_albaran'); e.status = 409; e.data = { error: 'parte_ya_en_albaran' }; throw e; } });
  const hoja = f.hojas()[0];
  await pulsar(f.boton(hoja, 'Crear albarán'));
  const aviso = hoja.querySelector('.alert.error');
  assert.equal(aviso.style.display, 'block', '🔴 el rechazo no se ve');
  assert.equal(texto(aviso), 'No se pudo guardar el albarán.', '🔴 no es el aviso que la hoja ya enseñaba');
  assert.equal(f.hojas().length, 1, '🔴 la hoja se cierra con el alta rechazada');
});

test('SCRUM-1695 · ③ pantalla · un `parteId` que no está en el trabajo no abre el alta de OTRO parte', async () => {
  const f = await ficha({ parteId: 999 });
  assert.equal(f.hojas().length, 0, '🔴 se abre una hoja que crearía el albarán de otro parte');
});

test('SCRUM-1695 · ④ pantalla · CONTROL · sin parte elegido, el alta de SCRUM-1740 no manda `parteId` y dice de qué parte sale', async () => {
  const f = await ficha({ quoteId: 77 });
  const hoja = f.hojas()[0];
  assert.ok(hoja, 'SUELO: SCRUM-606 ya no abre la hoja');
  assert.equal(texto(hoja.querySelector('[data-alb-origen-parte]')), 'Desde el parte PT-2026-020');
  await pulsar(f.boton(hoja, 'Crear albarán'));
  assert.ok(!('parteId' in f.altas()[0].cuerpo), '🔴 el camino de SCRUM-1740 ha cambiado: manda `parteId`');
});

// ── Catálogo del meta-guard (SCRUM-1387) ─────────────────────────────────────────────────────────────
const PARTE_JS = 'public/dashboard/js/parteDetailView.js';
const OFICINA_JS = 'public/dashboard/js/parteOficinaView.js';
const TRABAJO_JS = 'public/dashboard/js/jobDetailView.js';
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: PARTE_JS, de: 'parte.puedeHacerAlbaran.ok === true', a: 'parte.puedeHacerAlbaran.ok', cae: 'SCRUM-1695 · ① pantalla · fail-closed: `ok` que no es `true` → no hay N5' },
  { fichero: PARTE_JS, de: 'altaAlbaran: { parteId: parte.id }', a: 'altaAlbaran: {}', cae: 'SCRUM-1695 · ① pantalla · el parte firmado que puede dar albarán lleva «Hacer albarán con este parte», y abre el alta con ESE parte' },
  { fichero: OFICINA_JS, de: 'parte.sinValorar === false && ', a: '', cae: 'SCRUM-1695 · ② pantalla · en «Partes por valorar», N5 sale al quedar guardados los precios, y no antes' },
  { fichero: TRABAJO_JS, de: 'if (!parteElegido) return;', a: '', cae: 'SCRUM-1695 · ③ pantalla · un `parteId` que no está en el trabajo no abre el alta de OTRO parte' },
  { fichero: TRABAJO_JS, de: 'if (decision.parteId) cuerpo.parteId = decision.parteId;', a: '', cae: 'SCRUM-1695 · ③ pantalla · la hoja se abre «Desde el parte PT-…», no crea nada al abrir, y su POST manda ESE `parteId` sin `lineas`' },
];
