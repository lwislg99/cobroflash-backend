// tests/scrum1762bt-la-palabra-que-faltaba.test.mjs — SCRUM-1762bt
//
// Lo que quedó de SCRUM-1762br: otros dos pasos del Inicio que abrían Empresa sin estar ahí su campo, y las frases sueltas que
// decían «cotización» a quien el menú le dice «Presupuestos».
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { datosDelCenso } from '../scripts/_datos-del-censo.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/homeView.js', de: "action: 'settings', campo: 'iban',", a: "action: 'settings',", cae: 'SCRUM-1762bt ① · «Configura cómo cobras» abre Cobros y «Enlace de reseñas de Google», Avisos' },
  { fichero: 'public/dashboard/js/homeView.js', de: "action: 'settings', campo: 'googleReviewUrl',", a: "action: 'settings',", cae: 'SCRUM-1762bt ① · «Configura cómo cobras» abre Cobros y «Enlace de reseñas de Google», Avisos' },
  { fichero: 'public/dashboard/js/api.js', de: "window.appLocale.quote === 'Presupuesto' ? conPresupuesto : conCotizacion", a: "window.appLocale.quote === 'Presupuesto' ? conPresupuesto : conPresupuesto", cae: 'SCRUM-1762bt ② · en Informes, la tabla de servicios dice la palabra del país' },
  { fichero: 'public/dashboard/js/reportsView.js', de: "${fraseDelPais('Veces presupuestado', 'Veces cotizado')}", a: 'Veces cotizado', cae: 'SCRUM-1762bt ② · en Informes, la tabla de servicios dice la palabra del país' },
  { fichero: 'public/dashboard/js/reportsView.js', de: "${fraseDelPais('Qué servicios presupuestas más y cuáles cierras mejor.', 'Qué servicios cotizas más y cuáles cierras mejor.')}", a: 'Qué servicios cotizas más y cuáles cierras mejor.', cae: 'SCRUM-1762bt ② · en Informes, la tabla de servicios dice la palabra del país' },
  { fichero: 'public/dashboard/js/homeView.js', de: "${fraseDelPais('¿Cómo quieres hacer el presupuesto?', '¿Cómo quieres cotizar?')}", a: '¿Cómo quieres cotizar?', cae: 'SCRUM-1762bt ③ · el presupuesto rápido, el catálogo vacío y la ficha sin gastos dicen la palabra del país' },
  { fichero: 'public/dashboard/js/productsView.js', de: "fraseDelPais('Con tus servicios y precios guardados, montar un presupuesto", a: "((_a, b) => b)('Con tus servicios y precios guardados, montar un presupuesto", cae: 'SCRUM-1762bt ③ · el presupuesto rápido, el catálogo vacío y la ficha sin gastos dicen la palabra del país' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "${fraseDelPais('Sin gastos asignados a este presupuesto.', 'Sin gastos asignados a esta cotización.')}", a: 'Sin gastos asignados a esta cotización.', cae: 'SCRUM-1762bt ③ · el presupuesto rápido, el catálogo vacío y la ficha sin gastos dicen la palabra del país' },
  { fichero: 'public/dashboard/js/quotesListView.js', de: "fraseDelPais('No se pudo aprobar el presupuesto.', 'No se pudo aprobar la cotización.')", a: "'No se pudo aprobar la cotización.'", cae: 'SCRUM-1762bt ④ · si falla «✓ Aprobar», el aviso dice la palabra del país' },
  { fichero: 'public/dashboard/js/app.js', de: "${fraseDelPais('Sin presupuesto seleccionado', 'Sin cotización seleccionada')}", a: 'Sin cotización seleccionada', cae: 'SCRUM-1762bt ⑤ · la ficha abierta sin documento dice la palabra del país' },
];

const PAISES = {
  ES: { quote: 'Presupuesto', quotePlural: 'Presupuestos', quoteNew: 'Nuevo presupuesto', quoteVerb: 'presupuesto', currency: 'EUR' },
  MX: { quote: 'Cotización', quotePlural: 'Cotizaciones', quoteNew: 'Nueva cotización', quoteVerb: 'cotización', currency: 'MXN' },
};
const loQueDice = (raiz) => todos(raiz).flatMap((n) => [n._texto || '', typeof n.innerHTML === 'string' ? n.innerHTML : '']).join('\n').replace(/<!--[\s\S]*?-->/g, '');
const espera = async () => { for (let i = 0; i < 10; i++) await new Promise((r) => setImmediate(r)); };

/** El panel en ese país. `cambiar` retoca lo que contesta el servidor. */
function panel(pais, cambiar = (_u, d) => d) {
  const dc = datosDelCenso();
  const banco = cargarDashboard(RAIZ, { rol: 'admin', datos: (url, opts) => cambiar(String(url), dc.datos(url, opts), opts) });
  banco.ctx.appLocale = PAISES[pais];
  return banco;
}
async function pintar(banco, vista, ...mas) {
  const r = await pintarVista(banco, vista, ...mas);
  assert.equal(r.error, null, `🔴 ${vista} revienta: ${r.error && r.error.message}`);
  await espera();
  return loQueDice(banco.ctx.document.body);
}
/** Cada frase sale en su país y en el otro no: así ninguna de las dos puede ser la única. */
async function cadaUnoLaSuya(frases, mirar) {
  const dice = { ES: await mirar('ES'), MX: await mirar('MX') };
  for (const [es, mx] of frases) {
    assert.deepEqual({ ES: dice.ES.includes(es), MX: dice.MX.includes(es) }, { ES: true, MX: false }, `🔴 «${es}»`);
    assert.deepEqual({ ES: dice.ES.includes(mx), MX: dice.MX.includes(mx) }, { ES: false, MX: true }, `🔴 «${mx}»`);
  }
}

test('SCRUM-1762bt ① · «Configura cómo cobras» abre Cobros y «Enlace de reseñas de Google», Avisos', () => {
  for (const [rotulo, pestana] of [['Configura cómo cobras', 'Cobros'], ['Enlace de reseñas de Google', 'Avisos'], ['Conecta tu WhatsApp', 'Empresa']]) {
    const banco = panel('ES');
    banco.ctx.appModoEmision = 'fiscal';
    const doc = banco.ctx.document;
    const hueco = doc.createElement('div');
    hueco.innerHTML = '<div class="kpi-grid"></div>';
    doc.body.appendChild(hueco);
    const pantalla = doc.createElement('div');
    doc.body.appendChild(pantalla);
    banco.ctx.renderAppView = (v) => { assert.equal(v, 'settings'); banco.ctx.renderSettingsView(pantalla); };
    banco.ctx.renderSetupChecklist({ viasDeCobro: {} }, { recentActivity: [], onboarding: {} });
    const paso = todos(doc.body).find((n) => /(^|\s)home-checklist-paso(\s|$)/.test(n.className || '') && loQueDice(n).includes(rotulo));
    assert.ok(paso, `🔴 CIEGO: no está el paso «${rotulo}»`);
    assert.ok(todos(paso).find((n) => n.tagName === 'BUTTON').click() >= 1);
    const abiertas = todos(pantalla).filter((n) => n.tagName === 'BUTTON' && n.getAttribute('aria-selected') === 'true').map((n) => n.textContent);
    assert.deepEqual(abiertas, [pestana], `🔴 «${rotulo}» no abre ${pestana}`);
  }
});

test('SCRUM-1762bt ② · en Informes, la tabla de servicios dice la palabra del país', async () => {
  await cadaUnoLaSuya([
    ['Veces presupuestado', 'Veces cotizado'],
    ['Qué servicios presupuestas más y cuáles cierras mejor.', 'Qué servicios cotizas más y cuáles cierras mejor.'],
  ], (pais) => pintar(panel(pais), 'renderReportsView'));
});

test('SCRUM-1762bt ③ · el presupuesto rápido, el catálogo vacío y la ficha sin gastos dicen la palabra del país', async () => {
  await cadaUnoLaSuya([['¿Cómo quieres hacer el presupuesto?', '¿Cómo quieres cotizar?']], async (pais) => {
    const banco = panel(pais);
    banco.ctx.openQuickQuoteModal();
    return loQueDice(banco.ctx.document.body);
  });
  await cadaUnoLaSuya([['montar un presupuesto es cuestión de segundos', 'montar una cotización es cuestión de segundos']],
    (pais) => pintar(panel(pais, (u, d) => (/^\/admin\/products(\?|$)/.test(u) ? { ...d, items: [] } : d)), 'renderProductsView'));
  await cadaUnoLaSuya([['Sin gastos asignados a este presupuesto.', 'Sin gastos asignados a esta cotización.']],
    (pais) => pintar(panel(pais, (u, d) => (u.startsWith('/admin/expenses/margin/') ? { ...d, expenses: [] } : d)), 'renderQuoteDetailView', 11));
});

test('SCRUM-1762bt ④ · si falla «✓ Aprobar», el aviso dice la palabra del país', async () => {
  await cadaUnoLaSuya([['No se pudo aprobar el presupuesto.', 'No se pudo aprobar la cotización.']], async (pais) => {
    const banco = panel(pais, (u, d, opts) => {
      if (/\/approve$/.test(u)) throw new Error('500');
      return /^\/admin\/quotes(\?|$)/.test(u) && !(opts && opts.method) ? d.map((q) => ({ ...q, status: 'pending_approval' })) : d;
    });
    await pintar(banco, 'renderQuotesListView');
    const aprobar = todos(banco.montada).find((n) => n.tagName === 'BUTTON' && n.textContent === '✓ Aprobar');
    assert.ok(aprobar && aprobar.click() >= 1, '🔴 CIEGO: no hay «✓ Aprobar»');
    await espera();
    return loQueDice(banco.ctx.document.body);
  });
});

test('SCRUM-1762bt ⑤ · la ficha abierta sin documento dice la palabra del país', async () => {
  // El trozo de `app.js` que la pinta, corrido con la función de verdad del panel.
  const linea = fs.readFileSync(path.join(RAIZ, 'public/dashboard/js/app.js'), 'utf8').split(/\r?\n/).filter((l) => l.includes(' seleccionad') && l.includes('📋'));
  assert.equal(linea.length, 1, '🔴 CIEGO: no encuentro en app.js la ficha sin documento');
  await cadaUnoLaSuya([['Sin presupuesto seleccionado', 'Sin cotización seleccionada']], (pais) => {
    const viewContainer = {};
    // eslint-disable-next-line no-new-func
    new Function('viewContainer', 'fraseDelPais', linea[0].replace(/^\s*else /, ''))(viewContainer, panel(pais).ctx.fraseDelPais);
    return viewContainer.innerHTML;
  });
});
