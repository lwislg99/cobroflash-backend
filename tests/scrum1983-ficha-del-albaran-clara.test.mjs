// tests/scrum1983-ficha-del-albaran-clara.test.mjs — SCRUM-1983
//
// Literal del fundador (8-dic, AB260001): «no entiendo lo de emitir un albarán, por qué lo ponemos ahí,
// hay que dejar más claro un albarán y eso… además se ve mal».
//
// Lo que fija este fichero (la forma se mide en yaqu.app con el banco de
// `docs/master/evidencias/SCRUM-1983/medir-ficha-1983.mjs`; aquí, lo que la ficha DECLARA):
//   ① L1 —qué es el documento— en los TRES estados, literal (SCRUM-1656 c.23279);
//   ② L2 —el porqué de «Emitir»— SÓLO en borrador, literal, y atado al botón por `aria-describedby`;
//      CONTROL: fuera del borrador no sale;
//   ③④ las líneas y el rail viven en el MISMO cuerpo `.detail-cuerpo--con-rail`, las líneas primero
//      (columna principal) y el rail después (lateral), y ninguno de los dos lleva estilo en línea.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const L1 = 'Este albarán recoge lo que se ha entregado o hecho en la obra. Cuando el cliente lo firma, queda constancia de la entrega.';
const L2 = 'Al emitirlo se fijan los datos del cliente y queda listo para firmar. Si el cliente está delante, «Firmar aquí mismo» hace las dos cosas de una vez.';

const albaran = (estado) => ({
  id: 23, numero: 'AB260023', estado, modoValoracion: 'VALORADO', ocultarPreciosEnDocumento: false,
  estadoFacturacion: 'sin_facturar', quote: null, invoiceId: null,
  job: { id: 1, titulo: 'Reforma baño', direccion: 'C/ Mayor, 3' }, customer: { name: 'Ana Ruiz' }, pendientes: [],
  lineas: [{ concepto: 'Tubería', cantidad: 2, unidad: 'ml', precioUnitario: 10 }], totales: { base: 20, total: 24.2 },
  enviadoParaFirma: false, entregaParaFirmar: { estado: 'nunca_enviado', fallo: null, at: null }, firmaToken: null,
});

async function pintar(estado) {
  const alb = albaran(estado);
  const resp = (status, data) => ({
    ok: status < 300, status, statusText: String(status), headers: { get: () => 'application/json' },
    json: async () => data, blob: async () => ({}), text: async () => JSON.stringify(data),
  });
  const banco = cargarDashboard(RAIZ, {
    red: {
      fetch: async (url) => (/\/admin\/albaranes\/23$/.test(String(url)) ? resp(200, alb) : resp(200, [])),
      navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } },
    },
  });
  banco.ctx.appModoEmision = 'fiscal';
  const v = await pintarVista(banco, 'renderAlbaranDetailView', alb.id);
  assert.ok(!v.error, `🔴 SUELO: la ficha (${estado}) no se pinta: ${v.error && v.error.message}`);
  await new Promise((r) => setTimeout(r, 20));
  return todos(v.contenedor);
}

const clases = (n) => (typeof n.className === 'string' ? n.className.split(/\s+/) : []);
const conClase = (nodos, c) => nodos.filter((n) => clases(n).includes(c));
const porDato = (nodos, k) => nodos.filter((n) => n.dataset && n.dataset[k] === '1');
const css = (n) => String((n.style && n.style.cssText) || '').trim();

async function l1Literal(estado) {
  const nodos = await pintar(estado);
  const l1 = porDato(nodos, 'albaranContexto');
  assert.equal(l1.length, 1, `🔴 la línea de contexto no sale (o sale ${l1.length} veces) en ${estado}`);
  assert.equal(l1[0]._texto, L1, '🔴 L1 no es, letra por letra, lo firmado en SCRUM-1656 c.23279');
}
test('SCRUM-1983 ① · L1 sale, literal, en «borrador»', () => l1Literal('borrador'));
test('SCRUM-1983 ① · L1 sale, literal, en «emitido»', () => l1Literal('emitido'));
test('SCRUM-1983 ① · L1 sale, literal, en «firmado»', () => l1Literal('firmado'));

test('SCRUM-1983 ② · en borrador, L2 sale literal y «Emitir» la nombra con `aria-describedby`', async () => {
  const nodos = await pintar('borrador');
  const l2 = porDato(nodos, 'albaranPorqueEmitir');
  assert.equal(l2.length, 1, '🔴 el porqué de «Emitir» no sale en el borrador');
  assert.equal(l2[0]._texto, L2, '🔴 L2 no es, letra por letra, lo firmado en SCRUM-1656 c.23279');
  const emitir = nodos.find((n) => n.dataset && n.dataset.accion === 'btnEmitir');
  assert.ok(emitir, '🔴 SUELO: no hay «Emitir» en el borrador');
  assert.ok(l2[0].id, '🔴 L2 no tiene id: nada puede apuntarle');
  assert.equal(emitir.getAttribute('aria-describedby'), l2[0].id, '🔴 «Emitir» no apunta a su porqué: un lector de pantalla no lo oye');
  // L2 nombra «Firmar aquí mismo»: el botón tiene que estar a la vista para que la frase sea cierta.
  assert.ok(nodos.some((n) => n.dataset && n.dataset.accion === 'btnFirmarAqui'), '🔴 L2 nombra «Firmar aquí mismo» y el botón no está');
});

async function sinL2(estado) {
  const nodos = await pintar(estado);
  assert.equal(porDato(nodos, 'albaranPorqueEmitir').length, 0, `🔴 L2 sale en ${estado}, donde no hay nada que emitir`);
}
test('SCRUM-1983 ② · CONTROL: en «emitido» no hay porqué de «Emitir» (no hay «Emitir»)', () => sinL2('emitido'));
test('SCRUM-1983 ② · CONTROL: en «firmado» no hay porqué de «Emitir» (no hay «Emitir»)', () => sinL2('firmado'));

test('SCRUM-1983 ③④ · líneas y rail en el mismo cuerpo con rail, las líneas primero, sin estilos en línea', async () => {
  const nodos = await pintar('emitido');
  const [cuerpo] = conClase(nodos, 'albaran-cuerpo');
  assert.ok(cuerpo, '🔴 no hay `.albaran-cuerpo`');
  assert.ok(clases(cuerpo).includes('detail-cuerpo--con-rail'), '🔴 el cuerpo no es la rejilla con rail de SCRUM-316');
  const hijos = (cuerpo._hijos || cuerpo.hijos || []).filter((n) => n.tagName);
  const iLineas = hijos.findIndex((n) => clases(n).includes('albaran-lineas'));
  const iRail = hijos.findIndex((n) => clases(n).includes('detail-rail'));
  assert.ok(iLineas >= 0, '🔴 las líneas no son hijas directas del cuerpo');
  assert.ok(iRail >= 0, '🔴 el rail no es hijo directo del cuerpo: vuelve a colgar de la página («una fila perdida»)');
  assert.ok(iLineas < iRail, '🔴 el rail va antes que las líneas: la columna principal es lo que se firma');
  for (const n of [cuerpo, hijos[iLineas], hijos[iRail]]) {
    assert.equal(css(n), '', `🔴 «${clases(n).join('.')}» lleva estilo en línea («${css(n)}»): la forma vive en styles.css`);
  }
  // La hoja deja de ser tarjeta (sus bloques lo son), como la ficha del Trabajo.
  assert.equal(conClase(nodos, 'detail-page--albaran').length, 1, '🔴 la hoja no lleva `detail-page--albaran`');
});
