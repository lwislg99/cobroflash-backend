// tests/scrum1721d-borrador-111-115.test.mjs — SCRUM-1721, pieza ⑧ (S2)
//
// LA TARJETA DEL BORRADOR 111/115 EN INFORMES. Se pinta Informes entero en el banco del dashboard y se
// lee lo que queda en la tarjeta. Las cifras del doble NO cuadran entre sí a propósito (el resultado no
// es la resta): si la pantalla calculara algo en vez de enseñar lo que manda la ruta, se vería.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { construirBorradorRetenciones } from '../dist/modules/fiscal/retenciones/retencionesPracticadas.js';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TITULO = 'Retenciones que has hecho · modelos 111 y 115';
const MARCA = 'Borrador para tu asesor';
const VACIO = 'Ningún gasto de este trimestre tiene una retención anotada para este modelo.'; // SCRUM-1721, texto en docs/microcopy/2026-12-24-SCRUM-1721-borrador-111-115.md

const cas = (casilla, valor) => ({ casilla, valor });
const borrador = (x = {}) => ({
  año: 2026, trimestre: 4, moneda: 'EUR', miradas: 3, sinRetencion: 0, sinDatoDeRetencion: 0,
  modelo111: {
    actividadesEconomicasDinerarias: { perceptores: cas('07', 2), importe: cas('08', 1000), retenciones: cas('09', 150) },
    sumaRetenciones: cas('28', 151), aDeducir: cas('29', 7), resultado: cas('30', 152),
  },
  modelo115: { perceptores: cas('1', 1), base: cas('2', 600), retenciones: cas('3', 114), aDeducir: cas('4', 9), resultado: cas('5', 115), vacioPorque: null },
  sinClasificar: [], motivosParaNoFiarse: [], avisoObligatorio: MARCA, hayRetencionAnotadaEnElAño: true, ...x,
});

async function informes(respuesta) {
  const pedidas = [];
  const banco = cargarDashboard(RAIZ, {
    rol: 'admin',
    datos: (url) => {
      const u = decodeURIComponent(String(url));
      if (/\/admin\/retenciones/.test(u)) { pedidas.push(u); return typeof respuesta === 'function' ? respuesta(u) : respuesta; }
      if (/\/reports\/pl/.test(u)) return { months: [], totals: {}, prevYear: {}, currency: 'EUR', byEmployee: [] };
      return {};
    },
  });
  const r = await pintarVista(banco, 'renderReportsView');
  const esperar = async () => { for (let i = 0; i < 10; i++) await new Promise((s) => setImmediate(s)); };
  await esperar();
  const tarjeta = () => {
    const c = todos(r.contenedor).filter((n) => n.getAttribute && n.getAttribute('data-rol') === 'borrador-retenciones');
    assert.equal(c.length, 1, '🔴 Informes no monta la tarjeta del borrador 111/115');
    return c[0];
  };
  const de = (clase) => todos(tarjeta()).filter((n) => String(n.className || '').split(' ').includes(clase));
  return { pedidas, tarjeta, de, esperar };
}

test('SCRUM-1721d · cada casilla enseña el valor que manda la ruta, con el rótulo del impreso', async () => {
  const v = await informes(borrador());
  assert.equal(v.tarjeta().hidden, false);
  assert.deepEqual(v.de('borrador-ret-titulo').map((n) => n.textContent), [TITULO]);
  assert.deepEqual(v.de('borrador-ret-marca').map((n) => n.textContent), [MARCA]);
  assert.deepEqual(v.de('borrador-ret-nombre').map((n) => n.textContent), ['Modelo 111', 'Modelo 115']);
  const filas = v.de('borrador-ret-tabla').map((t) => todos(t).filter((n) => n.tagName === 'TR').slice(1)
    .map((tr) => tr.children.map((c) => String(c.textContent).replace(/\s/g, ' '))));
  assert.deepEqual(filas, [[
    ['07', 'N.º de perceptores', '2'],
    ['08', 'Importe de las percepciones', '1.000,00 €'],
    ['09', 'Importe de las retenciones', '150,00 €'],
    ['28', 'Suma de retenciones e ingresos a cuenta', '151,00 €'],
    ['30', 'Resultado a ingresar', '152,00 €'],
  ], [
    ['1', 'N.º de perceptores', '1'],
    ['2', 'Base de las retenciones e ingresos a cuenta', '600,00 €'],
    ['3', 'Retenciones e ingresos a cuenta', '114,00 €'],
    ['5', 'Resultado a ingresar', '115,00 €'],
  ]]);
  assert.deepEqual(v.de('borrador-ret-aviso'), []);
});

test('SCRUM-1721d · sin ninguna retención anotada en el año, la tarjeta no se ve', async () => {
  const v = await informes(borrador({ hayRetencionAnotadaEnElAño: false }));
  assert.equal(v.pedidas.length, 1, 'suelo: la ha pedido');
  assert.equal(v.tarjeta().hidden, true);
});

test('SCRUM-1721d · los dos avisos, y el primero en singular con un solo gasto', async () => {
  const g = (motivo, tipo) => ({ id: 1, tipo, base: 1, cuota: 1, motivo });
  const dos = await informes(borrador({ sinClasificar: [g('tipo_sin_modelo', 19), g('sin_cuota', 15)] }));
  assert.deepEqual(dos.de('borrador-ret-aviso').map((n) => n.textContent), [
    'Hay 2 gastos con retención que no podemos colocar en ningún modelo. Revísalos.',
    'Tienes gastos al 19 % que no están marcados como «Alquiler de local».',
  ]);
  // Un alquiler al 19 % sin importe también queda fuera, pero SÍ está marcado como alquiler.
  const uno = await informes(borrador({ sinClasificar: [g('sin_cuota', 19)] }));
  assert.deepEqual(uno.de('borrador-ret-aviso').map((n) => n.textContent),
    ['Hay 1 gasto con retención que no podemos colocar en ningún modelo. Revísalo.']);
});

test('SCRUM-1721d · un trimestre sin gastos: la frase firmada en cada modelo, sin ceros, con la marca y el selector', async () => {
  const v = await informes({ ...construirBorradorRetenciones({ gastos: [], merchantId: 71, año: 2026, trimestre: 4 }), hayRetencionAnotadaEnElAño: true });
  assert.deepEqual(v.de('borrador-ret-modelo').map((m) => m.children.map((n) => n.textContent)), [['Modelo 111', VACIO], ['Modelo 115', VACIO]]);
  assert.deepEqual(todos(v.tarjeta()).filter((n) => n.tagName === 'P').map((n) => n.textContent), [MARCA, VACIO, VACIO]);
  assert.deepEqual(v.de('borrador-ret-tabla'), []);
  assert.deepEqual(v.de('btn-sm').map((n) => n.textContent), ['1T', '2T', '3T', '4T']);
});

test('SCRUM-1721d · si la petición falla se dice: no se esconde como si no hubiera retenciones', async () => {
  const v = await informes(() => { throw new Error('API 500: internal_error'); });
  assert.equal(v.tarjeta().hidden, false);
  assert.deepEqual(v.de('borrador-ret-fallo').map((n) => n.textContent),
    ['No se ha podido cargar el borrador. Vuelve a intentarlo.']);
  assert.deepEqual(v.de('btn-sm'), [], 'sin borrador no hay trimestre que elegir');
  assert.deepEqual(v.de('borrador-ret-marca').map((n) => n.textContent), [MARCA]);
});

test('SCRUM-1721d · el selector pide el trimestre pulsado', async () => {
  const v = await informes(borrador());
  v.de('btn-sm')[1].disparar('click');
  await v.esperar();
  assert.equal(v.pedidas.length, 2);
  assert.match(v.pedidas[1], /^\/admin\/retenciones\?año=\d{4}&trimestre=2$/);
});

test('SCRUM-1721d · un modelo sin nada anotado lo dice, sin ceros; y se calla si un gasto sin colocar podría ser suyo', async () => {
  const g = (x) => ({
    id: 1, merchantId: 71, date: '2026-12-01', providerId: 5, category: 'otros', baseAmount: '100',
    retencionPracticadaTipo: null, retencionPracticadaCuota: null, retencionPracticadaDeclarada: null, ...x,
  });
  const con = (tipo, x) => g({ retencionPracticadaTipo: tipo, retencionPracticadaCuota: '10', ...x });
  const alquiler = { category: 'alquiler' };
  // Las respuestas las calcula el borrador de verdad. [caso, gastos, ¿vacío el 111?, ¿vacío el 115?]
  const CASOS = [
    ['gastos sin retención', [g()], true, true],
    ['solo un profesional', [con(15)], false, true],
    ['solo un alquiler', [con(19, alquiler)], true, false],
    ['un alquiler sin retención', [g(alquiler)], true, true],
    ['un profesional sin proveedor', [con(15, { providerId: null })], false, true],
    ['un alquiler sin proveedor', [con(19, { ...alquiler, providerId: null })], true, false],
    ['un 19 % sin marcar como alquiler', [con(19)], true, false],
    ['una cuota sin tipo', [con(null)], false, false],
    ['un 15 % sin proveedor, con un alquiler en el trimestre', [con(15, { providerId: null }), g(alquiler)], false, false],
  ];
  for (const [caso, gastos, vacio111, vacio115] of CASOS) {
    const real = construirBorradorRetenciones({ gastos, merchantId: 71, año: 2026, trimestre: 4 });
    const v = await informes({ ...real, hayRetencionAnotadaEnElAño: true });
    const pintado = v.de('borrador-ret-modelo').map((m) => ({
      nombre: m.children[0].textContent,
      tablas: todos(m).filter((n) => n.tagName === 'TABLE').length,
      frase: todos(m).filter((n) => n.tagName === 'P').map((n) => n.textContent),
    }));
    const esperado = (nombre, vacio) => ({ nombre, tablas: vacio ? 0 : 1, frase: vacio ? [VACIO] : [] });
    assert.deepEqual(pintado, [esperado('Modelo 111', vacio111), esperado('Modelo 115', vacio115)], caso);
  }
});

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Vuelve la tabla llena de ceros.
    fichero: 'public/dashboard/js/borradorRetenciones.js',
    de: 'if (vacio) {',
    a: 'if (false) {',
    cae: 'SCRUM-1721d · un modelo sin nada anotado lo dice, sin ceros; y se calla si un gasto sin colocar podría ser suyo',
  },
  {
    // «Ningún gasto…» con un gasto del 111 anotado y sin colocar: mentira.
    fichero: 'public/dashboard/js/borradorRetenciones.js',
    de: ' && !fuera.some((g) => g.tipo !== 19);',
    a: ';',
    cae: 'SCRUM-1721d · un modelo sin nada anotado lo dice, sin ceros; y se calla si un gasto sin colocar podría ser suyo',
  },
  {
    fichero: 'public/dashboard/js/borradorRetenciones.js',
    de: ' || !d.modelo115.vacioPorque);',
    a: ');',
    cae: 'SCRUM-1721d · un modelo sin nada anotado lo dice, sin ceros; y se calla si un gasto sin colocar podría ser suyo',
  },
  {
    // El resultado calculado en la pantalla en vez de leído de la ruta.
    fichero: 'public/dashboard/js/borradorRetenciones.js',
    de: "[d.modelo111.resultado, 'Resultado a ingresar', true],",
    a: "[{ casilla: '30', valor: d.modelo111.sumaRetenciones.valor - d.modelo111.aDeducir.valor }, 'Resultado a ingresar', true],",
    cae: 'SCRUM-1721d · cada casilla enseña el valor que manda la ruta, con el rótulo del impreso',
  },
  {
    fichero: 'public/dashboard/js/borradorRetenciones.js',
    de: 'if (d && d.hayRetencionAnotadaEnElAño === false) { card.hidden = true; return; }',
    a: '',
    cae: 'SCRUM-1721d · sin ninguna retención anotada en el año, la tarjeta no se ve',
  },
  {
    // «No pude mirar» escondido como «no hay retenciones».
    fichero: 'public/dashboard/js/borradorRetenciones.js',
    de: 'if (d && d.hayRetencionAnotadaEnElAño === false)',
    a: 'if (!d || d.hayRetencionAnotadaEnElAño === false)',
    cae: 'SCRUM-1721d · si la petición falla se dice: no se esconde como si no hubiera retenciones',
  },
  {
    fichero: 'public/dashboard/js/borradorRetenciones.js',
    de: "g.tipo === 19 && g.motivo === 'tipo_sin_modelo'",
    a: 'g.tipo === 19',
    cae: 'SCRUM-1721d · los dos avisos, y el primero en singular con un solo gasto',
  },
  {
    fichero: 'public/dashboard/js/borradorRetenciones.js',
    de: 'trimestre = q; return cargar(year);',
    a: 'return cargar(year);',
    cae: 'SCRUM-1721d · el selector pide el trimestre pulsado',
  },
];
