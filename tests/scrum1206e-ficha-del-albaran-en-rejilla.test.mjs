// tests/scrum1206e-ficha-del-albaran-en-rejilla.test.mjs — SCRUM-1206e, ENMENDADO por SCRUM-1983
//
// «Se ve fatal la pantalla de albaranes» (el fundador, 18-oct-2026). Medido en yaqu.app ese día
// (albaranes #46 y #47, cuenta QA): la ficha es SÓLO el rail, cinco filas de 78 px una debajo de
// otra, y a 1280 el rail mide 982 px de ancho para un contenido de 243 px como mucho (1622 px a 1920).
//
// LA CAUSA: `.detail-rail` está diseñada como la columna DERECHA, de 220–300 px, de
// `.detail-cuerpo--con-rail` (styles.css, SCRUM-316), con su filete izquierdo. Esta ficha la colgaba
// de la página sin cuerpo, así que se estiraba a todo el ancho.
//
// 1206e (18-oct) lo remedió repartiendo el rail en una rejilla `auto-fit` con estilo en línea.
// SCRUM-1983 (9-dic; «además se ve mal», el fundador) arregla LA CAUSA: el rail vive donde se diseñó
// para vivir, la columna derecha de `.detail-cuerpo--con-rail`, como tarjeta lateral tipo parte, y su
// forma pasa a `styles.css`. Enmienda firmada por el orquestador por delegación: SCRUM-1656 c.23281.
//
// Lo que este fichero sigue fijando: el rail NO cuelga suelto de la página (es la mitad derecha de un
// cuerpo con rail, detrás de las líneas) y no lleva estilo en línea ni él ni sus filas. Y su SUELO de
// nueve filas: con menos, lo de arriba podría pasar en vacío. El ancho real se mide en yaqu.app
// (`docs/master/evidencias/SCRUM-1983/medir-ficha-1983.mjs`).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

// Todas las filas que el rail sabe pintar, con dato para cada una.
const ALBARAN = Object.freeze({
  id: 13, numero: 'AB260013', estado: 'emitido', modoValoracion: 'SIN_VALORAR', estadoFacturacion: 'parcial',
  quote: { id: 7, number: 7 }, invoiceId: null,
  job: { id: 1, titulo: 'Reforma baño', direccion: 'C/ Mayor, 3' }, customer: { name: 'Ana Ruiz' },
  pendientes: [{ pendiente: 1 }],
  docHeaderText: 'Acceso por el patio', notas: 'Se deja la llave de paso cerrada.',
  lineas: [{ concepto: 'Tubería', cantidad: 2 }],
});

function red(alb) {
  const resp = (status, data) => ({
    ok: status < 300, status, statusText: String(status), headers: { get: () => 'application/json' },
    json: async () => data, blob: async () => ({}), text: async () => JSON.stringify(data),
  });
  return {
    fetch: async (url) => {
      const u = String(url);
      if (/\/admin\/albaranes\/13$/.test(u)) return resp(200, alb);
      if (/\/admin\/albaranes\/13\/fotos$/.test(u)) return resp(200, [{ id: 501 }]);
      return resp(200, []);
    },
    navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } },
  };
}

const clases = (n) => (typeof n.className === 'string' ? n.className.split(' ') : []);
const css = (n) => String((n.style && n.style.cssText) || '').trim();
const textoDe = (n) => todos(n).map((x) => x._texto || '').join(' ').replace(/\s+/g, ' ').trim();

async function pintarRail() {
  const banco = cargarDashboard(RAIZ, { red: red(ALBARAN) });
  banco.ctx.appModoEmision = 'fiscal';
  const v = await pintarVista(banco, 'renderAlbaranDetailView', ALBARAN.id);
  assert.ok(!v.error, `🔴 SUELO: la ficha no se pinta: ${v.error && v.error.message}`);
  await new Promise((r) => setTimeout(r, 30)); // las fotos llegan en una segunda petición
  const rail = todos(v.contenedor).find((n) => clases(n).includes('detail-rail'));
  assert.ok(rail, '🔴 SUELO: no encuentro el rail (`.detail-rail`) en la ficha');
  const filas = (rail._hijos || rail.hijos || rail.children || []).filter((n) => n.tagName);
  // SUELO: las nueve filas (4 datos + pendiente + presupuesto + cabecera sin rótulo + observaciones
  // + fotos). Con menos, «ninguna fila lleva estilo en línea» podría pasar en vacío.
  assert.equal(filas.length, 9, `🔴 SUELO: el rail pinta ${filas.length} filas y se esperaban 9: ${filas.map(textoDe).join(' | ')}`);
  return { rail, filas };
}

test('SCRUM-1206e/1983 · el rail es la columna derecha de un cuerpo con rail, no una rejilla suelta en la página', async () => {
  const { rail } = await pintarRail();
  const padre = rail._padre;
  assert.ok(padre && clases(padre).includes('detail-cuerpo--con-rail'),
    `🔴 el rail cuelga de «${padre && padre.className}» y no de \`.detail-cuerpo--con-rail\`: suelto en la página se estira a todo el ancho, que es el defecto de 1206e`);
  const hermanos = (padre._hijos || padre.hijos || []).filter((n) => n.tagName);
  assert.ok(hermanos.indexOf(rail) > hermanos.findIndex((n) => clases(n).includes('albaran-lineas')),
    '🔴 el rail va antes que las líneas: la columna principal es lo que se firma');
  assert.equal(css(rail), '', `🔴 el rail lleva estilo en línea («${css(rail)}»): su forma vive en styles.css (SCRUM-1983)`);
});

test('SCRUM-1206e/1983 · ninguna fila del rail lleva estilo en línea (ya no hay rejilla que ocupar)', async () => {
  const { filas } = await pintarRail();
  for (const f of filas) {
    assert.equal(css(f), '', `🔴 «${textoDe(f).slice(0, 40)}» lleva estilo en línea («${css(f)}»)`);
  }
});
