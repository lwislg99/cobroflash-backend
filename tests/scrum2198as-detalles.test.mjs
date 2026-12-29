// tests/scrum2198as-detalles.test.mjs — SCRUM-2198as · dos detalles del ensayo, solo de pantalla
//
// ① Al firmar un parte de revisión que no lleva conceptos, el recuadro decía «Sin líneas.» debajo de su lista. ② En la ficha de una
// instalación unos botones eran redondos y los de la cuota, rectos.
// Lo que NO mide: un navegador. El botón, cómo se ve, está mirado en captura.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { montarAlmacen, porQueEstariaCiego } from './_banco-almacen-local.mjs';
import { todos } from './_banco-vistas.mjs';
import { agenda, fila, instalacion, montar, plan } from './_banco-mantenimientos.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAD = 'public/dashboard/js/signaturePad.js', PARTE = 'public/dashboard/js/parteDetailView.js', CSS = 'public/dashboard/css/styles.css';
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: PAD, de: 'if (!grupos.length && !alb.soloSuLista)', a: 'if (!grupos.length)', cae: 'SCRUM-2198as D1' },
  { fichero: PAD, de: 'if (!grupos.length && !alb.soloSuLista)', a: 'if (false)', cae: 'SCRUM-2198as D1' },
  { fichero: PARTE, de: '...(lineas.length ? {} : { soloSuLista: true })', a: '...{ soloSuLista: true }', cae: 'SCRUM-2198as D2' },
  { fichero: PARTE, de: '...(lineas.length ? {} : { soloSuLista: true })', a: '...{}', cae: 'SCRUM-2198as D2' },
  { fichero: CSS, de: '.mant-bloque .btn, .mant-volver { border-radius: var(--r-sm); }', a: '.mant-bloque .btn { border-radius: var(--r-sm); }', cae: 'SCRUM-2198as D3' },
  { fichero: CSS, de: '.mant-bloque .btn, .mant-volver { border-radius: var(--r-sm); }', a: '', cae: 'SCRUM-2198as D3' },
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

test('SCRUM-2198as D3 · 🔴 todos los botones de la ficha de una instalación llevan la misma esquina', async () => {
  const ficha = { ...instalacion(11, 'Barra'), elements: [], plans: [{ ...plan(1, 11, '2027-01-01'), openVisit: null }] };
  const p = await montar((ruta) => ({ 'GET /revisiones/buscar': agenda([fila(plan(1, 11, '2027-01-01'), 'Barra')]), 'GET /instalaciones/11': ficha, 'GET /instalaciones/11/cuota': { fee: null } })[ruta]);
  await p.pulsar(p.cual('abrir'));
  const css = fs.readFileSync(path.join(RAIZ, CSS), 'utf8');
  const recta = (selector) => new RegExp(`(^|[,}\\n])\\s*${selector.replaceAll('.', '\\.')}\\s*[,{][^}]*border-radius: var\\(--r-sm\\)`).test(css);
  const reglas = [['.mant-bloque .btn', 'mant-bloque'], ['.cuota .btn', 'cuota'], ['.mant-acciones > .btn', 'mant-acciones']].filter(([s]) => recta(s)).map(([, clase]) => clase);
  const dentroDe = (n) => { for (let x = n; x; x = x._padre) if ((x.className || '').split(' ').some((c) => reglas.includes(c))) return true; return false; };
  const botones = p.nodos().filter((n) => /(^| )btn( |$)/.test(n.className || ''));
  assert.ok(botones.some((n) => n.dataset.mant === 'volver') && botones.some((n) => n.dataset.mant === 'editar-instalacion'), `🔴 CIEGO: no es la ficha: ${p.texto()}`);
  assert.deepEqual(botones.filter((n) => !dentroDe(n) && !(recta('.mant-volver') && n.className.includes('mant-volver'))).map((n) => n.textContent), [], '🔴 botones redondos');
});
