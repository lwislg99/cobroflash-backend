// tests/scrum1215n-color-de-marca-del-qr.test.mjs — SCRUM-1215
//
// Sin color de marca configurado, el servidor pinta el QR en negro (`qrPagina.service.ts`), y la pantalla ofrecía
// «Color de marca» igual: salía negro sin decirlo. La opción solo se ofrece cuando el negocio tiene color.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/settingsView.js', de: "${m.brandColor ? `<option value=\"marca\">${QR_COPY.colorMarca}</option>` : ''}", a: '<option value="marca">${QR_COPY.colorMarca}</option>', cae: 'SCRUM-1215 · 🔴 sin color de marca, el QR no lo ofrece' },
  { fichero: 'public/dashboard/js/settingsView.js', de: "${m.brandColor ? `<option value=\"marca\">${QR_COPY.colorMarca}</option>` : ''}", a: '', cae: 'SCRUM-1215 · 🔴 con color de marca, el QR lo ofrece' },
  { fichero: 'public/dashboard/js/settingsView.js', de: 'if (repintarQrConColor) repintarQrConColor(payload.brandColor);', a: '', cae: 'SCRUM-1215 · 🔴 al guardar o quitar el color en la misma pantalla, la opción cambia sin recargar' },
];

const respuesta = (cuerpo) => ({
  ok: true, status: 200, statusText: 'OK', headers: { get: () => 'application/json' },
  json: async () => cuerpo, blob: async () => ({}), text: async () => JSON.stringify(cuerpo),
});
const respiro = async () => { for (let i = 0; i < 10; i++) await new Promise((r) => setImmediate(r)); };
const PERFIL = {
  name: 'Fontanería QA', legalName: 'Fontanería QA SL', taxId: 'B00000000', address: 'C/ Mayor 1',
  whatsappPhone: '34000000027', slug: 'fontaneria-qa',
};

/** Monta Ajustes y devuelve cómo leer los colores que ofrece el QR y cómo pulsar un nodo. */
async function montar(perfil) {
  const banco = cargarDashboard(RAIZ, { red: { fetch: async (url) => respuesta(/\/admin\/merchant$/.test(String(url)) ? perfil : []) } });
  const r = await pintarVista(banco, 'renderSettingsView');
  assert.equal(r.error, null, `🔴 CIEGO: Ajustes no se monta: ${r.error && r.error.message}`);
  await respiro();
  const nodos = () => todos(banco.ctx.document.body);
  const colores = () => {
    const sel = nodos().filter((n) => n.id === 'qr-dark');
    assert.equal(sel.length, 1, `🔴 CIEGO: espero un selector de color del QR y hay ${sel.length}`);
    return todos(sel[0]).filter((n) => /^option$/i.test(String(n.tagName || ''))).map((n) => String(n.textContent).trim());
  };
  const disparar = async (n, tipo) => {
    const oyentes = (n && n._oyentes && n._oyentes[tipo]) || [];
    assert.ok(oyentes.length, `🔴 CIEGO: el nodo no escucha «${tipo}»`);
    await oyentes[0]({ currentTarget: n, target: n, preventDefault() {} });
    await respiro();
  };
  return { nodos, colores, disparar };
}

test('SCRUM-1215 · 🔴 sin color de marca, el QR no lo ofrece', async () => {
  for (const brandColor of [null, undefined, '']) assert.deepEqual((await montar({ ...PERFIL, brandColor })).colores(), ['Negro']);
});

test('SCRUM-1215 · 🔴 con color de marca, el QR lo ofrece', async () => {
  assert.deepEqual((await montar({ ...PERFIL, brandColor: '#1a56db' })).colores(), ['Negro', 'Color de marca']);
});

test('SCRUM-1215 · 🔴 al guardar o quitar el color en la misma pantalla, la opción cambia sin recargar', async () => {
  const p = await montar({ ...PERFIL, brandColor: null });
  const guardar = async () => p.disparar(p.nodos().find((n) => n._oyentes?.submit?.length), 'submit');
  const entrada = p.nodos().find((n) => n.id === 'brand-color-input');
  entrada.value = '#1a56db';
  await p.disparar(entrada, 'input');
  assert.deepEqual(p.colores(), ['Negro'], '🔴 sin guardar todavía no hay color');
  await guardar();
  assert.deepEqual(p.colores(), ['Negro', 'Color de marca']);
  await p.disparar(p.nodos().find((n) => n.id === 'brand-color-reset'), 'click');
  await guardar();
  assert.deepEqual(p.colores(), ['Negro']);
});
