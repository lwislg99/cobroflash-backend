// SCRUM-1762u · cuatro detalles vistos en yaqu.app: la pastilla de Plantillas partida, los nombres largos de plantilla que se
// salían, las tarjetas vacías de Informes y el texto técnico de «Revisar pago».
//
// La geometría se midió en navegador (`docs/master/SCRUM-1762.md`). Aquí se corre el producto y se fija lo que la sostiene en `styles.css`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const leer = (f) => fs.readFileSync(path.join(RAIZ, 'public', 'dashboard', f), 'utf8');
const CSS = leer('css/styles.css');
const espera = (ms = 40) => new Promise((r) => setTimeout(r, ms));

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/templatesView.js', de: 'table--stack-mobile table--plantillas', a: 'table--stack-mobile', cae: 'SCRUM-1762u ①' },
  { fichero: 'public/dashboard/css/styles.css', de: '.table--plantillas td:not(.cell-title):not([colspan]) { white-space: nowrap; }', a: '', cae: 'SCRUM-1762u ①' },
  { fichero: 'public/dashboard/css/styles.css', de: '.table--plantillas td.cell-title { white-space: normal;', a: '.table--plantillas td.cell-title { white-space: nowrap;', cae: 'SCRUM-1762u ①' },
  { fichero: 'public/dashboard/css/styles.css', de: '.table--plantillas td.cell-actions > div { flex-direction: column; }', a: '', cae: 'SCRUM-1762u ①' },
  { fichero: 'public/dashboard/js/quotesView.js', de: "btn.className = 'btn-secondary pq-plantilla';", a: "btn.className = 'btn-secondary';", cae: 'SCRUM-1762u ②' },
  { fichero: 'public/dashboard/css/styles.css', de: '.btn-secondary.pq-plantilla { gap: 12px; white-space: normal;', a: '.btn-secondary.pq-plantilla { gap: 12px;', cae: 'SCRUM-1762u ②' },
  { fichero: 'public/dashboard/css/styles.css', de: '.pq-plantilla > :first-child { min-width: 0; overflow-wrap: anywhere; }', a: '.pq-plantilla > :first-child { min-width: 0; }', cae: 'SCRUM-1762u ②' },
  { fichero: 'public/dashboard/js/reportsView.js', de: 'servicesCard.hidden = true;', a: '', cae: 'SCRUM-1762u ③' },
  { fichero: 'public/dashboard/js/reportsView.js', de: 'servicesCard.hidden = false;', a: '', cae: 'SCRUM-1762u ③' },
  { fichero: 'public/dashboard/js/reportsView.js', de: 'summaryCard.hidden = true;', a: '', cae: 'SCRUM-1762u ③' },
  { fichero: 'public/dashboard/js/reportsView.js', de: 'summaryCard.hidden = false;', a: '', cae: 'SCRUM-1762u ③' },
  { fichero: 'public/dashboard/js/app.js', de: "showToast(mensajeParaPersona(e, TEXTO_ERROR_GENERICO), 'error');", a: "showToast('No se pudo abrir el portal: ' + e.message, 'error');", cae: 'SCRUM-1762u ④' },
];

/** Lo que declara `selector` en la hoja, en todas sus reglas. Los comentarios no estorban: se mira lo que va tras el último. */
const declara = (selector) => {
  const r = [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].split('*/').at(-1).trim() === selector).map((m) => m[2].trim());
  assert.ok(r.length, `🔴 no está la regla de \`${selector}\``);
  return r.join(' ');
};
const plantilla = (id, name) => ({ id, name, currency: 'EUR', updatedAt: '2026-12-20T04:00:00Z', lines: [{ concept: 'Grifo', qty: 1, price: 60, tax: 0.1 }], tiers: null, paymentTerms: null });
const conPlantillas = () => {
  const b = cargarDashboard(RAIZ, { datos: [] });
  const antes = b.ctx.apiRequest;
  b.ctx.apiRequest = async (r, o) => (r === '/admin/templates' ? [1, 2, 3, 4].map((i) => plantilla(i, `Plantilla ${i}`)) : antes(r, o));
  return b;
};

test('SCRUM-1762u ① · 🔴 en Plantillas parte el nombre, y no la pastilla ni los botones', async () => {
  const r = await pintarVista(conPlantillas(), 'renderTemplatesView');
  assert.equal(r.error, null, String(r.error && r.error.message));
  const tabla = todos(r.contenedor).find((n) => n.tagName === 'TABLE');
  assert.ok(tabla.classList.contains('table--plantillas'), '🔴 la tabla no lleva la clase que gobierna sus reglas');
  assert.match(declara('.table--plantillas td.cell-title'), /white-space: normal; overflow-wrap: anywhere;/, '🔴 un nombre largo se sale de la tarjeta a 390 y se lleva los botones a 768');
  assert.match(declara('.table--plantillas td:not(.cell-title):not([colspan])'), /white-space: nowrap/, '🔴 «1 LÍNEA» se parte en tres');
  assert.match(declara('.table--plantillas td.cell-actions > div'), /flex-direction: column/, '🔴 a 820 px los botones se salen de la tarjeta');
});

test('SCRUM-1762u ② · 🔴 en «Usar plantilla» el nombre parte dentro de su botón y «Usar →» no se tapa', async () => {
  const b = conPlantillas();
  const r = await pintarVista(b, 'renderQuotesView', null, false);
  assert.equal(r.error, null, String(r.error && r.error.message));
  await espera(80);
  const usar = todos(r.contenedor).find((n) => n.tagName === 'BUTTON' && /📋 (Usar plantilla|Ver las)/.test(`${n._html || ''}${n.textContent || ''}`));
  assert.ok(usar, '🔴 CIEGO: no veo «Usar plantilla»');
  usar.click();
  await espera(80);
  const botones = todos(b.ctx.document.getElementById('tpl-list')).filter((n) => n.tagName === 'BUTTON');
  assert.equal(botones.length, 4, '🔴 CIEGO: no veo la lista');
  for (const n of botones) assert.equal(n.className, 'btn-secondary pq-plantilla');
  assert.match(declara('.btn-secondary.pq-plantilla'), /white-space: normal/, '🔴 `.btn-secondary` es `nowrap`: el nombre se sale del botón');
  assert.match(declara('.pq-plantilla > :first-child'), /min-width: 0; overflow-wrap: anywhere/, '🔴 una sola palabra larga se sale del botón');
  assert.match(declara('.pq-plantilla > .pq-plantilla-usar'), /flex-shrink: 0; white-space: nowrap/);
});

const PL = '/admin/reports/pl';
const EMBUDO = '/admin/metrics/funnel';
const SERVICIOS = '/admin/metrics/services';
const DATOS = {
  [PL]: { months: Array.from({ length: 12 }, (_, i) => ({ label: `M${i}`, revenue: 1, expenses: 1, profit: 0 })), totals: { revenue: 12, expenses: 12, profit: 0, maintenance: 0 }, prevYear: { revenue: 0, expenses: 0, profit: 0 }, currency: 'EUR', byEmployee: [] },
  [EMBUDO]: { current: { sent: 7 }, previous: {} },
  [SERVICIOS]: { services: [] },
};
/** Informes con esas rutas caídas. `vacias`: tarjetas a la vista sin nada dentro. */
async function informes(caidas) {
  const b = cargarDashboard(RAIZ);
  b.ctx.apiRequest = async (r) => {
    const ruta = r.split('?')[0];
    if (caidas.includes(ruta) || !DATOS[ruta]) throw new Error('sin red');
    return DATOS[ruta];
  };
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  b.ctx.renderReportsView(c);
  await espera();
  const texto = (n) => todos(n).map((x) => `${x._html || ''}${x.textContent || ''}`).join('');
  // El borrador 111/115 es de `borradorRetenciones.js` y se cuida solo.
  const tarjetas = todos(c).filter((n) => /customers-card/.test(n.className) && !n.hidden && n.style.display !== 'none' && n.getAttribute('data-rol') !== 'borrador-retenciones');
  return { vacias: tarjetas.filter((n) => !texto(n).trim()).length, ve: tarjetas.map(texto).join(' ') };
}

test('SCRUM-1762u ③ · 🔴 en Informes no queda una tarjeta vacía, y el error se sigue viendo', async () => {
  for (const ruta of [EMBUDO, SERVICIOS]) {
    const r = await informes([ruta]);
    assert.equal(r.vacias, 0, `🔴 falla ${ruta} y queda una tarjeta blanca`);
    assert.match(r.ve, /Error al cargar analytics\./, '🔴 se ha escondido el error');
  }
  const sinPl = await informes([PL]);
  assert.equal(sinPl.vacias, 0, '🔴 falla la cuenta del año y queda una tarjeta blanca');
  assert.match(sinPl.ve, /Error al cargar los datos\./, '🔴 se ha escondido el error');
  const bien = await informes([]);
  assert.equal(bien.vacias, 0);
  assert.match(bien.ve, /Rentabilidad por servicio/, '🔴 con datos, la tarjeta de servicios no sale');
  assert.match(bien.ve, /Resumen mensual/, '🔴 con datos, el resumen mensual no sale');
});

/** El tramo de `initApp` que pinta el aviso de impago, tal cual está en `app.js`. */
function tramoDeImpago() {
  const sf = ts.createSourceFile('app.js', leer('js/app.js'), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  let tramo = null;
  const ver = (n) => { if (ts.isIfStatement(n) && /past_due/.test(n.expression.getText(sf))) tramo = n.getText(sf); ts.forEachChild(n, ver); };
  ver(sf);
  assert.ok(tramo, '🔴 CIEGO: no encuentro el aviso de impago en app.js');
  return tramo;
}

test('SCRUM-1762u ④ · 🔴 si «Revisar pago» falla, se lee una frase y no el error del servidor; la petición es la misma', async () => {
  const b = cargarDashboard(RAIZ, {});
  const avisos = []; const pedidas = [];
  b.ctx.showToast = (m, tipo) => avisos.push([m, tipo]);
  b.ctx.apiRequest = async (r, o) => { pedidas.push([r, o.method]); throw Object.assign(new Error('API 500: stripe_error'), { status: 500, data: { error: 'stripe_error' } }); };
  vm.runInContext(`(function (me) { ${tramoDeImpago()} })({ subscriptionStatus: 'past_due' })`, b.ctx);
  b.ctx.document.getElementById('pastdue-portal').click();
  await espera();
  assert.deepEqual(pedidas, [['/admin/billing/portal', 'POST']]);
  assert.deepEqual(avisos, [['No se ha podido completar la acción. Vuelve a intentarlo.', 'error']]);
});
