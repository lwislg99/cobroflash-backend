// tests/scrum1233o-presupuesto-sin-tripa.test.mjs — SCRUM-1233o
//
// LA FICHA Y EL FORMULARIO DEL PRESUPUESTO ENSEÑABAN LA TRIPA DEL SISTEMA («Failed to fetch», «API 500: internal_error»)
// cuando algo fallaba sin que el servidor mandara una frase. Ahora la decide `mensajeParaPersona` (api.js), con el texto
// que cada sitio ya tenía. Ni un texto nuevo.
//
// ① la ficha, pulsando de verdad contra una red cortada. ② los sitios del formulario y los de la ficha que no se pueden
// alcanzar desde el banco, por su fuente: lo que se pinta pasa por el helper y lo que se lanza a propósito va marcado.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const JS = 'public/dashboard/js/';
const TRIPA = /API \d|internal_error|Failed to fetch|version_superada/;

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "mensajeParaPersona(err, ENVIO_NO_SE_SABE.presupuestoWhatsApp)", a: "'Error enviando por WhatsApp: ' + err.message",
    cae: 'SCRUM-1233o · 🔴 ficha: sin red, WhatsApp, correo y decisión dicen su texto, no el del navegador' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "'Error al guardar la decisión: ' + mensajeParaPersona(err, 'inténtalo de nuevo')", a: "'Error al guardar la decisión: ' + err.message",
    cae: 'SCRUM-1233o · 🔴 ficha: sin red, WhatsApp, correo y decisión dicen su texto, no el del navegador' },
  { fichero: 'public/dashboard/js/quotesView.js', de: 'throw errorParaPersona(known[body.error]', a: 'throw new Error(known[body.error]',
    cae: 'SCRUM-1233o · 🔴 formulario: lo que se lanza para una persona va marcado y lo que se pinta pasa por el helper' },
  { fichero: 'public/dashboard/js/quotesView.js', de: '"Error generando presupuesto" + (motivo ? ": " + motivo : ".")', a: '"Error generando presupuesto: " + err.message',
    cae: 'SCRUM-1233o · 🔴 formulario: lo que se lanza para una persona va marcado y lo que se pinta pasa por el helper' },
];

const respirar = () => new Promise((r) => setTimeout(r, 5));
const respuesta = (cuerpo) => ({ ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => cuerpo, text: async () => JSON.stringify(cuerpo) });

/** Abre la ficha en `estado`, pulsa el botón que contiene `rotulo` (y lo que pida después) con la red cortada, y devuelve lo que se lee. */
async function pulsarSinRed(estado, rotulo, despues) {
  const pedidas = [];
  const fetch = async (url, opts = {}) => {
    const u = String(url);
    if (String(opts.method || 'GET').toUpperCase() !== 'GET') { pedidas.push(u); throw new TypeError('Failed to fetch'); }
    return respuesta(/\/admin\/quotes\/1$/.test(u) ? {
      id: 1, number: 1, quoteNumber: 1, revision: 0, numeroConRevision: 'P1', revisiones: [], vigenteId: 1, status: estado, archivedAt: null,
      total: '100.00', currency: 'EUR', payToken: 'tok', createdAt: '2026-12-20T10:00:00.000Z', updatedAt: '2026-12-20T10:00:00.000Z',
      lines: [{ concept: 'Obra', qty: 1, price: 100, tax: 0 }], tiers: null, invoices: [], clausulasExcluidas: [],
      customer: { id: 3, name: 'Cliente de Prueba', phone: '34000000002', email: 'cliente@ejemplo.invalid', notes: null, tieneNumeroDeContacto: true },
    } : []);
  };
  const b = cargarDashboard(RAIZ, { red: { fetch } });
  b.ctx.appModoEmision = 'fiscal';
  b.ctx.renderAppView = () => {};
  b.ctx.confirmarEnvio = async () => true; // SCRUM-1907b · la pregunta tiene su propio test
  const r = await pintarVista(b, 'renderQuoteDetailView', 1);
  assert.equal(r.error, null, `🔴 SUELO: la ficha revienta: ${r.error && r.error.message}`);
  const pulsa = (texto) => {
    const n = todos(r.contenedor).find((x) => x.tagName === 'BUTTON' && String(x.textContent).includes(texto));
    assert.ok(n, `🔴 CIEGO: no encuentro «${texto}»`);
    n.click();
  };
  pulsa(rotulo); await respirar();
  if (despues) { pulsa(despues); await respirar(); }
  assert.ok(pedidas.length > 0, `🔴 CIEGO: «${rotulo}» no ha llamado al servidor`);
  return todos(r.contenedor).filter((x) => x && x._texto).map((x) => String(x._texto)).join(' | ');
}

test('SCRUM-1233o · 🔴 ficha: sin red, WhatsApp, correo y decisión dicen su texto, no el del navegador', async () => {
  for (const [estado, rotulo, despues, esperado] of [
    ['draft', 'Enviar por WhatsApp', null, 'No sabemos si el WhatsApp ha salido. Pregúntale a tu cliente antes de volver a enviarlo.'],
    ['draft', 'Enviar por correo', null, 'No sabemos si el email ha salido. Pregúntale a tu cliente antes de volver a enviarlo.'],
    ['sent', 'Aceptar presupuesto', 'Confirmar', 'Error al guardar la decisión: inténtalo de nuevo'],
  ]) {
    const texto = await pulsarSinRed(estado, rotulo, despues);
    assert.ok(texto.includes(esperado), `🔴 «${rotulo}»: no se lee «${esperado}». Se lee: ${texto}`);
    assert.doesNotMatch(texto, TRIPA, `🔴 «${rotulo}» enseña la tripa del sistema`);
  }
});

test('SCRUM-1233o · la regla: la frase del servidor se lee; lo demás cae en el texto del sitio', () => {
  const { ctx } = cargarDashboard(RAIZ);
  const conFrase = Object.assign(new Error('API 409: x'), { data: { message: 'El plan no suma 100 %.' } });
  assert.equal(ctx.mensajeParaPersona(conFrase, 'No se pudo guardar el plan'), 'El plan no suma 100 %.');
  const superada = Object.assign(new Error('version_superada'), { code: 'version_superada', data: { error: 'version_superada' } });
  assert.equal(ctx.mensajeParaPersona(superada, 'No se pudo guardar el plan'), 'No se pudo guardar el plan');
  assert.equal(ctx.mensajeParaPersona(ctx.errorParaPersona('No se pudo enviar el email.'), 'Error enviando el email.'), 'No se pudo enviar el email.');
});

test('SCRUM-1233o · 🔴 formulario: lo que se lanza para una persona va marcado y lo que se pinta pasa por el helper', () => {
  const vista = fs.readFileSync(path.join(RAIZ, JS + 'quotesView.js'), 'utf8');
  const ficha = fs.readFileSync(path.join(RAIZ, JS + 'quotesDetailView.js'), 'utf8');
  const usos = (t) => (t.match(/mensajeParaPersona\(/g) || []).length;
  assert.ok(usos(vista) >= 4 && usos(ficha) >= 8, `🔴 CIEGO: usos del helper ${usos(vista)} y ${usos(ficha)}`);
  assert.equal((vista.match(/throw errorParaPersona\(/g) || []).length, 3, '🔴 un texto para una persona se lanza sin marcar: caería al respaldo y se perdería');
  for (const [nombre, t] of [['quotesView.js', vista], ['quotesDetailView.js', ficha]]) {
    const crudos = t.split('\n').map((l, i) => [i + 1, l]).filter(([, l]) => /\b(err|e)\.message\b/.test(l) && !/^\s*\/\//.test(l) && !/console\./.test(l));
    assert.deepEqual(crudos, [], `🔴 ${nombre} vuelve a leer \`err.message\` para pintarlo`);
  }
});
