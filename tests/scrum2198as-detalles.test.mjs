// tests/scrum2198as-detalles.test.mjs — SCRUM-2198as · al firmar una revisión sin conceptos
//
// El recuadro de firma decía «Sin líneas.» debajo de la lista de la revisión. Solo cambia la pantalla: ni lo que se manda ni lo que se sella.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { montarAlmacen, porQueEstariaCiego } from './_banco-almacen-local.mjs';
import { todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/signaturePad.js', de: 'if (!grupos.length && !alb.soloSuLista)', a: 'if (!grupos.length)', cae: 'SCRUM-2198as D1' },
  { fichero: 'public/dashboard/js/signaturePad.js', de: 'if (!grupos.length && !alb.soloSuLista)', a: 'if (false)', cae: 'SCRUM-2198as D1' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '...(lineas.length ? {} : { soloSuLista: true })', a: '...{ soloSuLista: true }', cae: 'SCRUM-2198as D2' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '...(lineas.length ? {} : { soloSuLista: true })', a: '...{}', cae: 'SCRUM-2198as D2' },
];

const respuesta = (data) => ({ ok: true, status: 200, statusText: '200', headers: { get: () => 'application/json' }, json: async () => data, blob: async () => ({}), text: async () => JSON.stringify(data) });
const red = (parte) => ({ fetch: async (url) => respuesta(/\/admin\/partes\/\d+$/.test(String(url)) ? parte : {}), navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } } });
const LISTA = {
  id: 3, nombre: 'Revisión anual', version: 1, norma: null, fechaNorma: null, items: [{ id: 'red', seccion: 'Alimentación', texto: 'Llega corriente', ambito: 'instalacion' }],
  instalacion: { id: 10, nombre: 'Alarma', ubicacion: null }, elementos: [], casillas: [{ puntoId: 'red', elementoId: null }], respuestas: [{ puntoId: 'red', elementoId: null, resultado: 'bien', nota: null, fotos: [] }], piezas: [],
};
const LINEA = { bloque: 'materiales', unds: 1, descripcion: 'Batería' };
const PARTE_7 = {
  id: 7, numero: 'PT-7', clienteNombre: 'Bar Sol', fecha: '2026-12-29T08:00:00.000Z', obra: '', referencia: '', entrada: '08:30', salida: '09:00', desplazamientos: null, kilometros: null,
  tecnicos: [], tipo: 'mantenimiento', notas: 'Todo bien', lineas: [], estado: 'borrador', firmoElCliente: false, firmoElTecnico: false, firmadoTecnicoNombre: null,
  puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null },
};

test('SCRUM-2198as D1 · 🔴 el recuadro de firma no dice «Sin líneas.» si lo que se firma es la lista; en lo demás, como siempre', () => {
  const b = montarAlmacen(RAIZ, { dashboard: { red: red(PARTE_7) } });
  const doc = b.ctx.document, crear = doc.createElement.bind(doc);
  doc.createElement = (tag) => { const n = crear(tag); if (String(tag).toLowerCase() === 'canvas') n.getContext = () => new Proxy({}, { get: () => () => {}, set: () => true }); return n; };
  const dice = (albaran) => {
    const antes = new Set(doc.body.hijos);
    b.ctx.openSignaturePad({ onConfirm: async () => {}, albaran });
    const resumen = todos(doc.body.hijos.find((h) => !antes.has(h))).find((n) => n.getAttribute && n.getAttribute('data-firma-albaran'));
    return todos(resumen).filter((n) => n.tagName === 'TABLE').map((n) => n.innerHTML).join();
  };
  assert.equal(dice({ cliente: 'X', lineas: [], datos: [{ rotulo: 'Lista', valor: '1 bien' }], soloSuLista: true }), '', '🔴 sigue la tabla vacía');
  assert.match(dice({ cliente: 'X', lineas: [] }), /Sin líneas\./, 'un albarán o un parte normal vacíos lo siguen diciendo');
  assert.match(dice({ cliente: 'X', lineas: [{ concepto: 'Tubo', cantidad: 1 }], soloSuLista: true }), /Tubo/, 'lo que haya, se enseña');
});

test('SCRUM-2198as D2 · 🔴 solo lo pide el parte con lista y sin conceptos; lo que se manda a firmar no cambia', async () => {
  const loQueRecibe = async (extra) => {
    const b = montarAlmacen(RAIZ, { dashboard: { red: red({ ...PARTE_7, ...extra }) } });
    assert.equal(porQueEstariaCiego(b, RAIZ), null, '🔴 BANCO CIEGO');
    let opts = null;
    const cont = b.mk('div');
    await b.ctx.renderParteDetailView(cont, 7, { abrirPad: (o) => { opts = o; return { close() {} }; } });
    cont.querySelector('[data-parte-firmar]').click();
    for (let i = 0; i < 40 && !opts; i++) await new Promise((r) => setTimeout(r, 5));
    assert.ok(opts, '🔴 CIEGO: el recuadro no se abre');
    return opts.albaran;
  };
  const revision = await loQueRecibe({ checklist: LISTA });
  assert.equal(revision.soloSuLista, true);
  assert.equal(revision.lineas.length, 0);
  assert.equal('soloSuLista' in await loQueRecibe({ checklist: LISTA, lineas: [LINEA] }), false, 'con conceptos se enseñan');
  assert.equal('soloSuLista' in await loQueRecibe({ lineas: [LINEA] }), false, '🔴 cambia un parte que no es de revisión');
  await assert.rejects(loQueRecibe({}), /el recuadro no se abre/, 'sin conceptos ni lista no se llega a firmar');
});
