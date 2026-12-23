// tests/scrum2188-avisos-de-inicio-si-falla-yaqu.test.mjs — SCRUM-2188
//
// Con el móvil CON red y el servidor caído, los dos avisos de Inicio (métricas y albaranes) no pueden culpar a la
// conexión del usuario. Sin red de verdad, y cuando lo que falla es guardar en el móvil, los textos de siempre.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

// El catálogo del meta-guard (`scripts/meta-guard-mutaciones.mjs`, SCRUM-1387).
export const MUTACIONES_QUE_ME_TUMBAN = [
  { // las métricas vuelven a culpar siempre a la conexión
    fichero: 'public/dashboard/js/homeView.js',
    de: '  return deYaqu ? TEXTO_METRICAS.fallaYaqu : TEXTO_METRICAS.sinRed;',
    a: '  return TEXTO_METRICAS.sinRed;',
    cae: 'SCRUM-2188 ① ·',
  },
  { // sin red de verdad se culparía a YaQu
    fichero: 'public/dashboard/js/homeView.js',
    de: '  return deYaqu ? TEXTO_METRICAS.fallaYaqu : TEXTO_METRICAS.sinRed;',
    a: '  return TEXTO_METRICAS.fallaYaqu;',
    cae: 'SCRUM-2188 ② ·',
  },
  { // el aviso de albaranes ignora quién ha fallado
    fichero: 'public/dashboard/js/estadoFirma.js',
    de: "const deYaqu = resultado && resultado.falla === 'servidor';",
    a: 'const deYaqu = false;',
    cae: 'SCRUM-2188 ③ ·',
  },
  { // se culparía al servidor también sin red
    fichero: 'public/dashboard/js/almacenLocal.js',
    de: "    const deYaqu = typeof window.fallaDeYaqu === 'function' && window.fallaDeYaqu(e);",
    a: '    const deYaqu = true;',
    cae: 'SCRUM-2188 ④ ·',
  },
  { // guardar en el móvil no es un fallo del servidor
    fichero: 'public/dashboard/js/almacenLocal.js',
    de: "return { estado: NO_SE_PUDO, n: guardados, motivo: motivo || 'no se guardaron todos' };",
    a: "return { estado: NO_SE_PUDO, n: guardados, falla: 'servidor', motivo: motivo || 'no se guardaron todos' };",
    cae: 'SCRUM-2188 ⑤ ·',
  },
];

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Los literales, copiados de su firma: SCRUM-2188 (métricas) y su comentario 24463 (albaranes). Los de hoy, tal cual.
const METRICAS_YAQU = 'No hemos podido cargar tus números. Vuelve a intentarlo en un minuto.';
const METRICAS_SIN_RED = 'No pudimos cargar tus métricas. Revisa tu conexión.';
const ALBARANES_YAQU = 'No hemos podido preparar tus albaranes para usarlos sin cobertura. Vuelve a entrar en unos minutos.';
const ALBARANES_SIN_RED = 'No hemos podido preparar tus albaranes. Vuelve a entrar con cobertura.';

const respirar = async () => { for (let i = 0; i < 12; i++) await new Promise((r) => setImmediate(r)); };
const contesta = (status, cuerpo) => ({
  ok: status >= 200 && status < 300, status, headers: { get: () => 'application/json' },
  json: async () => cuerpo, text: async () => JSON.stringify(cuerpo),
});
const corta = () => { throw new TypeError('Failed to fetch'); };

/** El dashboard con `navigator.onLine` = `onLine` y lo que contestan las métricas y la precarga. */
function banco({ rol = 'admin', onLine, responde }) {
  const pedidas = [];
  const fetch = async (url) => {
    const u = String(url);
    if (/\/admin\/(metrics\/(home|inicio)|precarga)$/.test(u)) { pedidas.push(u); return responde(); }
    if (/\/admin\/merchant/.test(u)) return contesta(200, { id: 1, name: 'Taller', defaultCurrency: 'EUR', country: 'ES' });
    return contesta(200, []);
  };
  const b = cargarDashboard(RAIZ, {
    rol, red: { navigator: { userAgent: 'banco', language: 'es-ES', onLine, serviceWorker: { register: async () => ({}) } }, fetch },
  });
  assert.equal(typeof b.ctx.fallaDeYaqu, 'function', '🔴 NO PUDE MIRAR: el banco no trae `fallaDeYaqu`.');
  b.ctx.appMerchantId = 1;
  b.ctx.appDocumentoSuelto = 'no';
  b.ctx.renderAppView = () => {};
  return { b, pedidas };
}

async function textoDeInicio(opciones) {
  const { b, pedidas } = banco(opciones);
  // Aquí el camino de error ES lo que se mide: el banco lo devuelve en `v.error` y lo que vale es lo pintado.
  const v = await pintarVista(b, 'renderHomeView');
  assert.ok(v.contenedor, `🔴 NO PUDE MIRAR: el Inicio no pintó nada (${(v.error && v.error.message) || v.noMedida}).`);
  await respirar();
  assert.equal(pedidas.length, 1, `🔴 NO PUDE MIRAR: se pidieron ${JSON.stringify(pedidas)}.`);
  return todos(v.contenedor).map((n) => String(n.textContent || '')).join(' ').replace(/\s+/g, ' ');
}

async function avisoDeAlbaranes(opciones) {
  const { b, pedidas } = banco(opciones);
  const r = await b.ctx.precargarAlbaranes();
  assert.equal(pedidas.length, 1, `🔴 NO PUDE MIRAR: se pidieron ${JSON.stringify(pedidas)}.`);
  assert.equal(r.estado, b.ctx.NO_SE_PUDO, `🔴 el escenario NO OCURRIÓ: ${JSON.stringify(r)}.`);
  const html = b.ctx.pintarPrecarga(r);
  assert.match(html, /class="alert warning" role="alert"/, `🔴 el aviso ha perdido su color o su rol: ${html}`);
  return html;
}

const cae502 = () => contesta(502, { error: 'bad_gateway' });

test('SCRUM-2188 ① · métricas: con red y YaQu caído no se culpa a la conexión, en los dos roles', async () => {
  for (const rol of ['admin', 'tecnico']) {
    for (const responde of [cae502, corta]) {
      const t = await textoDeInicio({ rol, onLine: true, responde });
      assert.ok(t.includes(METRICAS_YAQU), `🔴 (${rol}) no sale el texto firmado: «${t}».`);
      assert.ok(!t.includes('Revisa tu conexión'), `🔴 (${rol}) se culpa a la conexión con el servidor caído: «${t}».`);
    }
  }
});

test('SCRUM-2188 ② · métricas: sin red de verdad, el texto de siempre', async () => {
  const t = await textoDeInicio({ onLine: false, responde: corta });
  assert.ok(t.includes(METRICAS_SIN_RED), `🔴 sin red ha cambiado el texto: «${t}».`);
  assert.ok(!t.includes(METRICAS_YAQU), `🔴 sin red se culpa a YaQu: «${t}».`);
});

test('SCRUM-2188 ③ · albaranes: con red y YaQu caído, el texto firmado', async () => {
  for (const responde of [cae502, corta, () => contesta(200, { estado: 'NO_SE_PUDO', motivo: 'base caída' })]) {
    const html = await avisoDeAlbaranes({ onLine: true, responde });
    assert.ok(html.includes(ALBARANES_YAQU), `🔴 no sale el texto firmado: ${html}`);
    assert.ok(!html.includes('Vuelve a entrar con cobertura'), `🔴 se culpa a la cobertura con el servidor caído: ${html}`);
  }
});

test('SCRUM-2188 ④ · albaranes: sin red de verdad, el texto de siempre', async () => {
  const html = await avisoDeAlbaranes({ onLine: false, responde: corta });
  assert.ok(html.includes(ALBARANES_SIN_RED), `🔴 sin red ha cambiado el texto: ${html}`);
});

test('SCRUM-2188 ⑤ · albaranes: si lo que falla es guardar en el móvil, el texto de siempre', async () => {
  // El banco no trae IndexedDB: el servidor entrega el albarán y el móvil no lo puede guardar.
  const html = await avisoDeAlbaranes({ onLine: true, responde: () => contesta(200, { estado: 'LISTA', albaranes: [{ id: 77 }] }) });
  assert.ok(html.includes(ALBARANES_SIN_RED), `🔴 un fallo al guardar en el móvil se le achaca a YaQu: ${html}`);
});
