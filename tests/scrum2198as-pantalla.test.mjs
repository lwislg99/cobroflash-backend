// tests/scrum2198as-pantalla.test.mjs — SCRUM-2198as · F1 en la ficha del cliente
//
// «Eliminar» un equipo dice qué se va con él. Con los mantenimientos apagados, ni una petición de más ni una letra distinta.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/customerDetailView.js', de: '    if (window.appMantenimientosEncendidos === true) {', a: '    if (true) {', cae: 'SCRUM-2198as P1' },
  { fichero: 'public/dashboard/js/customerDetailView.js', de: '    if (!que.length) return firmada;\n', a: '', cae: 'SCRUM-2198as P2' },
  { fichero: 'public/dashboard/js/customerDetailView.js', de: '      cuota && T.cuota,\n', a: '', cae: 'SCRUM-2198as P2' },
  { fichero: 'public/dashboard/js/customerDetailView.js', de: 'ficha.parentId ? null : (await', a: 'false ? null : (await', cae: 'SCRUM-2198as P2' },
  { fichero: 'public/dashboard/js/customerDetailView.js', de: '      if (suyo.visita) avisar(BORRAR_INSTALACION.TEXTOS.conVisita);\n      else if', a: '      if', cae: 'SCRUM-2198as P3' },
  { fichero: 'public/dashboard/js/customerDetailView.js', de: "      if (err && err.code === 'instalacion_con_visita') { avisar(BORRAR_INSTALACION.TEXTOS.conVisita); return; }", a: '     ', cae: 'SCRUM-2198as P3' },
  { fichero: 'public/dashboard/js/customerDetailView.js', de: '      if (!(err && err.handled)) avisar(window.mensajeParaPersona(err, T.generico));\n    });\n  }\n\n  function quitar', a: "      quitar(q, b);\n    });\n  }\n\n  function quitar", cae: 'SCRUM-2198as P4' },
];

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const espera = async () => { for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r)); };
const FIRMADA = '¿Borrar el equipo "Alarma $& bar"? Los trabajos ligados a él lo perderán de su historial. Esta acción no se puede deshacer.';
const elementos = (n) => Array.from({ length: n }, (_, i) => ({ id: 60 + i }));
const ficha = (extra = {}) => ({ id: 41, parentId: null, elements: [], plans: [], ...extra });

/** Abre «Equipos» y pulsa «Eliminar». `rutas`: qué contesta cada una. */
async function eliminar({ encendidos = true, rutas = {}, borrado = { status: 204 } } = {}) {
  const peticiones = [], preguntas = [];
  const contesta = (status, cuerpo) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => structuredClone(cuerpo), text: async () => JSON.stringify(cuerpo ?? null) });
  const fetch = async (url, o = {}) => {
    const cual = `${String(o.method || 'GET').toUpperCase()} ${new URL(String(url), 'http://banco').pathname}`;
    peticiones.push(cual);
    if (cual === 'DELETE /admin/customers/5/equipos/41') return contesta(borrado.status, borrado.cuerpo);
    if (cual === 'GET /admin/customers/5/equipos') return contesta(200, { equipos: [{ id: 41, type: 'Alarma', name: 'Alarma $& bar' }] });
    const r = rutas[cual.replace('/admin/maintenance/instalaciones', '')];
    return r ? contesta(r.status || 200, r.cuerpo || r) : contesta(200, { customer: { id: 5, name: 'Bar' }, items: [], quotes: [], invoices: [], events: [] });
  };
  const banco = cargarDashboard(RAIZ, { rol: 'admin', red: { fetch, navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } } } });
  banco.ctx.appUserRole = 'admin';
  banco.ctx.appMantenimientosEncendidos = encendidos;
  banco.ctx.confirm = (m) => { preguntas.push(m); return true; };
  const card = banco.ctx.document.createElement('section');
  banco.ctx.montarEquiposDelCliente(card, 5, () => true);
  await espera();
  const b = todos(card).find((n) => n.dataset && n.dataset.accion === 'eliminar');
  assert.ok(b, '🔴 CIEGO: no hay «Eliminar»');
  peticiones.length = 0;
  b.click();
  await espera();
  const aviso = todos(card).find((n) => n.dataset && n.dataset.rol === 'aviso-equipos');
  return { peticiones, preguntas, b, aviso: aviso.hidden ? '' : aviso.textContent, T: banco.ctx.borrarInstalacion.TEXTOS };
}
const FICHA_Y_CUOTA = ['GET /admin/maintenance/instalaciones/41', 'GET /admin/maintenance/instalaciones/41/cuota'];

test('SCRUM-2198as P1 · con los mantenimientos apagados, la pregunta firmada y ninguna petición de más', async () => {
  const r = await eliminar({ encendidos: false });
  assert.deepEqual([r.preguntas, r.peticiones], [[FIRMADA], ['DELETE /admin/customers/5/equipos/41', 'GET /admin/customers/5/equipos']]);
});

test('SCRUM-2198as P2 · dice lo que se va con ella, y solo lo que hay', async () => {
  const con = async (f, fee) => (await eliminar({ rutas: { 'GET /41': ficha(f), 'GET /41/cuota': { fee } } }));
  const suelta = await con({}, null);
  assert.deepEqual([suelta.preguntas, suelta.peticiones.slice(0, 2)], [[FIRMADA], FICHA_Y_CUOTA], '🔴 una caldera sin nada pregunta otra cosa');
  const dice = (que) => FIRMADA.replace('bar"? ', () => `bar"? También se borra: ${que}. `);
  assert.deepEqual((await con({ elements: elementos(3), plans: [{ id: 1, openVisit: null }] }, { id: 9 })).preguntas, [dice('3 detectores, su revisión y su cuota')]);
  assert.deepEqual((await con({ elements: elementos(1), plans: [{ id: 1 }, { id: 2 }] }, null)).preguntas, [dice('1 detector y sus revisiones')]);
  assert.deepEqual((await con({}, { id: 9 })).preguntas, [dice('su cuota')]);
  const detector = await eliminar({ rutas: { 'GET /41': ficha({ parentId: 40 }), 'GET /41/cuota': { status: 400, cuerpo: { error: 'no_es_instalacion' } } } });
  assert.deepEqual([detector.preguntas, detector.peticiones.includes(FICHA_Y_CUOTA[1])], [[FIRMADA], false], 'un detector no tiene cuota');
});

test('SCRUM-2198as P3 · con una visita sin hacer ni pregunta ni borra; si se crea entre medias, lo dice igual', async () => {
  const antes = await eliminar({ rutas: { 'GET /41': ficha({ plans: [{ id: 1, openVisit: { jobId: 3 } }] }), 'GET /41/cuota': { fee: null } } });
  assert.deepEqual([antes.preguntas, antes.peticiones, antes.aviso, antes.b.disabled], [[], FICHA_Y_CUOTA, antes.T.conVisita, false]);
  const despues = await eliminar({ rutas: { 'GET /41': ficha(), 'GET /41/cuota': { fee: null } }, borrado: { status: 409, cuerpo: { error: 'instalacion_con_visita' } } });
  assert.deepEqual([despues.preguntas.length, despues.aviso, despues.b.disabled], [1, despues.T.conVisita, false]);
});

test('SCRUM-2198as P4 · si no se puede mirar qué se pierde, no se borra', async () => {
  const r = await eliminar({ rutas: { 'GET /41': { status: 500, cuerpo: { error: 'internal_error' } } } });
  assert.deepEqual([r.preguntas, r.peticiones, r.b.disabled], [[], [FICHA_Y_CUOTA[0]], false]);
  assert.equal(r.aviso, 'No se ha podido completar la acción. Vuelve a intentarlo.');
});
