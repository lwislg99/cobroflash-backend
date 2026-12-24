// tests/scrum1686b-rail-sin-facturacion-operario.test.mjs — SCRUM-1686b (fila 23 del recorrido)
//
// Sin gate: monta la ficha del albarán en el banco. Ni BD, ni red, ni navegador.
//
// Al operario el rail le decía «Facturación: …» y «Pendiente de facturar: N líneas», y él no factura.
// Desde aquí esas dos filas solo las ve quien ve la economía (`puedeVerEconomia`, lista blanca). La
// píldora de arriba se queda a propósito: dice un estado, sin importes (decisión del orquestador).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Las dos filas vuelven a salir para cualquiera: el defecto de la fila 23.
    fichero: 'public/dashboard/js/albaranDetailView.js',
    de: "const veFacturacion = typeof window.puedeVerEconomia === 'function' && window.puedeVerEconomia(window.appUserRole);",
    a: 'const veFacturacion = true;',
    cae: 'SCRUM-1686b · el operario no ve «Facturación» ni «Pendiente de facturar» en el rail',
  },
  {
    // Las dos filas se pierden también para el administrador.
    fichero: 'public/dashboard/js/albaranDetailView.js',
    de: "const veFacturacion = typeof window.puedeVerEconomia === 'function' && window.puedeVerEconomia(window.appUserRole);",
    a: 'const veFacturacion = false;',
    cae: 'SCRUM-1686b · el administrador sigue viendo las dos filas, con su dato',
  },
];

const ALBARAN = Object.freeze({
  id: 13, numero: 'AB260013', estado: 'emitido', modoValoracion: 'SIN_VALORAR', estadoFacturacion: 'parcial',
  quote: null, invoiceId: null, job: { id: 1, titulo: 'Reforma baño', direccion: 'C/ Mayor, 3' },
  customer: { name: 'Ana Ruiz' }, pendientes: [{ pendiente: 1 }], lineas: [{ concepto: 'Tubería', cantidad: 2 }],
});

function red() {
  const resp = (data) => ({
    ok: true, status: 200, statusText: '200', headers: { get: () => 'application/json' },
    json: async () => data, blob: async () => ({}), text: async () => JSON.stringify(data),
  });
  return {
    fetch: async (url) => resp(/\/admin\/albaranes\/13$/.test(String(url)) ? ALBARAN : []),
    navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } },
  };
}

const clases = (n) => (typeof n.className === 'string' ? n.className.split(' ') : []);

/** Los pares rótulo → valor que se leen en el rail, y si la píldora de facturación está arriba. */
async function railPara(rol) {
  const banco = cargarDashboard(RAIZ, { red: red(), rol });
  banco.ctx.appModoEmision = 'fiscal';
  const v = await pintarVista(banco, 'renderAlbaranDetailView', ALBARAN.id);
  assert.ok(!v.error, `🔴 SUELO (${rol}): la ficha no se pinta: ${v.error && v.error.message}`);
  const nodos = todos(v.contenedor);
  const rail = nodos.find((n) => clases(n).includes('detail-rail'));
  assert.ok(rail, `🔴 SUELO (${rol}): no encuentro el rail`);
  const rotulos = todos(rail).filter((n) => clases(n).includes('detail-total-label')).map((n) => n.textContent);
  // SUELO: el resto del rail está. Sin esto, un rail vacío daría «no las ve» para cualquiera.
  for (const fijo of ['Trabajo', 'Cliente', 'Dirección']) {
    assert.ok(rotulos.includes(fijo), `🔴 SUELO (${rol}): falta «${fijo}» en el rail; leo ${rotulos.join(' · ')}`);
  }
  const textos = todos(rail).map((n) => String(n.textContent || '').trim());
  const pildora = nodos.some((n) => clases(n).includes('status-pill') && String(n.textContent).trim() === 'Facturado en parte');
  return { rotulos, textos, pildora };
}

test('SCRUM-1686b · el operario no ve «Facturación» ni «Pendiente de facturar» en el rail', async () => {
  for (const rol of ['tecnico', 'un-rol-que-no-existe']) {
    const { rotulos } = await railPara(rol);
    assert.ok(!rotulos.includes('Facturación'), `🔴 a «${rol}» se le pinta «Facturación»`);
    assert.ok(!rotulos.includes('Pendiente de facturar'), `🔴 a «${rol}» se le pinta «Pendiente de facturar»`);
  }
});

test('SCRUM-1686b · el administrador sigue viendo las dos filas, con su dato', async () => {
  const { rotulos, textos } = await railPara('admin');
  assert.ok(rotulos.includes('Facturación'), '🔴 el administrador perdió «Facturación»');
  assert.ok(rotulos.includes('Pendiente de facturar'), '🔴 el administrador perdió «Pendiente de facturar»');
  assert.ok(textos.includes('Facturado en parte'), `🔴 falta el valor de la facturación; leo ${textos.join(' · ')}`);
  assert.ok(textos.includes('1 línea'), `🔴 falta cuántas líneas quedan; leo ${textos.join(' · ')}`);
});

test('SCRUM-1686b · la píldora de estado sigue para los dos, a propósito', async () => {
  for (const rol of ['tecnico', 'admin']) {
    assert.ok((await railPara(rol)).pildora, `🔴 a «${rol}» se le fue la píldora «Facturado en parte»`);
  }
});
