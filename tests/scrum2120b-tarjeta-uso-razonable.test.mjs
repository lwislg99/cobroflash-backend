// tests/scrum2120b-tarjeta-uso-razonable.test.mjs — SCRUM-2120 (la parte de pantalla)
//
// La tarjeta «WhatsApp este mes» de Configuración llevaba el tope 300 escrito a mano y contaba
// `month.total`. El servidor ya entrega `fairUse: { used, limit }`, o `null` si no pudo contar, y aquí
// se fija lo que la tarjeta PINTA con cada respuesta.
//
// Cómo mide: `renderWaFairUseCard` REAL, montada en el banco de vistas, pidiendo por el `apiRequest` real.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // El defecto del ticket: el tope vuelve a ser un número suelto y no el del plan.
    fichero: 'public/dashboard/js/settingsView.js',
    de: 'const { used, limit } = data.fairUse;',
    a: 'const { used } = data.fairUse; const limit = 300;',
    cae: 'el tope es el que manda el servidor',
  },
  {
    // «No se pudo contar» vuelve a pintarse como una cifra.
    fichero: 'public/dashboard/js/settingsView.js',
    de: 'if (!data?.fairUse) return;',
    a: 'if (!data?.fairUse) data = { ...data, fairUse: { used: 0, limit: 300 } };',
    cae: 'si no se pudo contar',
  },
  {
    // Pasado el tope vuelve a decir «estás cerca».
    fichero: 'public/dashboard/js/settingsView.js',
    de: 'const overLimit = used > limit;',
    a: 'const overLimit = false;',
    cae: 'pasado el tope',
  },
];

// Firmado: SCRUM-1656 c.23896 (docs/microcopy/2026-12-21-SCRUM-2120-uso-razonable-pasado.md).
const PASADO = 'Este mes has pasado el uso razonable de tu plan. No se corta nada: si tu volumen crece, hablamos.';
const CERCA = 'Estás cerca del uso razonable de tu plan. No se corta nada — si tu volumen crece, hablamos.';

/** Pinta la tarjeta con esa respuesta. `month.total` va SIEMPRE con otra cifra: no debe leerse. */
async function tarjeta(fairUse) {
  const pedidas = [];
  const { ctx } = cargarDashboard(RAIZ, {
    datos: (url) => {
      pedidas.push(String(url));
      return { month: { total: 777 }, byTemplate: [], alert: { active: false }, channel: { windowMonth: 3 }, fairUse };
    },
  });
  const caja = ctx.document.createElement('div');
  await ctx.renderWaFairUseCard(caja);
  assert.ok(pedidas.some((u) => u.includes('/admin/metrics/whatsapp')), 'CIEGO: la tarjeta no ha pedido sus datos');
  const nodos = todos(caja);
  const avisos = nodos.filter((n) => /\balert\b/.test(String(n.className || ''))).map((n) => String(n.textContent).trim());
  const barra = nodos.find((n) => n.getAttribute && n.getAttribute('data-j3-ancho') !== null && n.getAttribute('data-j3-ancho') !== undefined);
  // El banco no agrega `textContent` (su límite 4): el texto sale del marcado que la tarjeta escribe.
  const texto = caja.hijos.map((h) => String(h.innerHTML)).join(' ').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
  return { hay: caja.hijos.length > 0, texto, avisos, ancho: barra && barra.style.width };
}

test('SCRUM-2120b · el tope es el que manda el servidor: un Equipo ve 1000, y con 240 no se le avisa', async () => {
  const equipo = await tarjeta({ used: 240, limit: 1000 });
  assert.match(equipo.texto, /240 de 1000 plantillas/);
  assert.match(equipo.texto, /Tu plan incluye 1000 plantillas\/mes/);
  assert.equal(equipo.ancho, '24%');
  assert.deepEqual(equipo.avisos, []);
  assert.doesNotMatch(equipo.texto, /300|777/);

  const pro = await tarjeta({ used: 240, limit: 300 });
  assert.match(pro.texto, /240 de 300 plantillas/);
  assert.deepEqual(pro.avisos, [CERCA], 'control: las mismas 240 en un plan de 300 sí están cerca');
});

test('SCRUM-2120b · 🔴 si no se pudo contar, ninguna cifra: ni «0 de 300» ni la tarjeta', async () => {
  for (const vacio of [null, undefined]) {
    const t = await tarjeta(vacio);
    assert.equal(t.hay, false, `con fairUse=${vacio} pinta: ${t.texto}`);
  }
  const cero = await tarjeta({ used: 0, limit: 300 });
  assert.match(cero.texto, /0 de 300 plantillas/, 'control: un cero contado de verdad sí se enseña');
});

test('SCRUM-2120b · pasado el tope sale el texto firmado, y sólo ése; justo en el tope sigue «cerca»', async () => {
  const pasado = await tarjeta({ used: 412, limit: 300 });
  assert.deepEqual(pasado.avisos, [PASADO]);
  assert.match(pasado.texto, /412 de 300 plantillas/, 'la cifra no se recorta al tope');
  assert.equal(pasado.ancho, '100%', 'la barra no se sale de su caja');

  assert.deepEqual((await tarjeta({ used: 300, limit: 300 })).avisos, [CERCA]);
  assert.deepEqual((await tarjeta({ used: 301, limit: 300 })).avisos, [PASADO]);
  assert.deepEqual((await tarjeta({ used: 239, limit: 300 })).avisos, []);
});
