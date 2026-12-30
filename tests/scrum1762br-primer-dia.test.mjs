// tests/scrum1762br-primer-dia.test.mjs — SCRUM-1762br
//
// Tres molestias del primer día: «Añade tu logo» llevaba a Empresa (el logo está en Marca), se entraba a una sección con
// el desplazamiento de la anterior, y el Inicio e Informes decían «cotización» a quien el menú le dice «Presupuestos».
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { datosDelCenso } from '../scripts/_datos-del-censo.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = 'public/dashboard/js/app.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/homeView.js', de: "action: 'settings', campo: 'logoUrl',", a: "action: 'settings',", cae: 'SCRUM-1762br ① · «Añade tu logo» abre Configuración por la pestaña donde está el logo; los demás pasos, como siempre' },
  { fichero: 'public/dashboard/js/homeView.js', de: 'if (pestana) pestana.click();', a: '', cae: 'SCRUM-1762br ① · «Añade tu logo» abre Configuración por la pestaña donde está el logo; los demás pasos, como siempre' },
  { fichero: 'public/dashboard/js/app.js', de: "if (apilable) window.scrollTo?.({ top: 0, behavior: 'instant' });", a: '', cae: 'SCRUM-1762br ② · una pantalla nueva empieza arriba; repintar la misma no mueve a nadie' },
  { fichero: 'public/dashboard/js/app.js', de: 'if (apilable) window.scrollTo', a: 'window.scrollTo', cae: 'SCRUM-1762br ② · una pantalla nueva empieza arriba; repintar la misma no mueve a nadie' },
  { fichero: 'public/dashboard/js/app.js', de: "{ top: 0, behavior: 'instant' }", a: '{ top: 0 }', cae: 'SCRUM-1762br ② · una pantalla nueva empieza arriba; repintar la misma no mueve a nadie' },
  { fichero: 'public/dashboard/js/app.js', de: '    if (!v) return;\n    if (v.id != null)', a: '    if (!v) return;\n    window.scrollTo(0, 0);\n    if (v.id != null)', cae: 'SCRUM-1762br ③ · «Atrás» no toca el desplazamiento: lo repone el navegador, como hasta ahora' },
  { fichero: 'public/dashboard/js/homeView.js', de: '<div class="activity-meta">${nombreDelPresupuesto()} #', a: '<div class="activity-meta">Cotización #', cae: 'SCRUM-1762br ④ · Inicio dice la palabra de cada país, también a quien usa el lector de pantalla' },
  { fichero: 'public/dashboard/js/homeView.js', de: 'aria-label="${nombreDelPresupuesto()} ', a: 'aria-label="Cotización ', cae: 'SCRUM-1762br ④ · Inicio dice la palabra de cada país, también a quien usa el lector de pantalla' },
  { fichero: 'public/dashboard/js/homeView.js', de: "concuerdaConElDocumento('aceptado')", a: "'aceptadas'", cae: 'SCRUM-1762br ④ · Inicio dice la palabra de cada país, también a quien usa el lector de pantalla' },
  { fichero: 'public/dashboard/js/homeView.js', de: 'aria-label="Modo de ${esc(palabraDelPresupuestoQq())}"', a: 'aria-label="Modo de cotización"', cae: 'SCRUM-1762br ④ · Inicio dice la palabra de cada país, también a quien usa el lector de pantalla' },
  { fichero: 'public/dashboard/js/reportsView.js', de: 'Del envío al cobro · ${quoteWord}', a: 'Funnel de conversión · ${quoteWord}', cae: 'SCRUM-1762br ⑤ · la tarjeta de Informes no dice «funnel» y nombra el documento como en cada país' },
  { fichero: 'public/dashboard/js/reportsView.js', de: "funnelCard.innerHTML = '<p class=\"inf-cargando\">Cargando…", a: "funnelCard.innerHTML = '<p class=\"inf-cargando\">Cargando funnel…", cae: 'SCRUM-1762br ⑤ · la tarjeta de Informes no dice «funnel» y nombra el documento como en cada país' },
  { fichero: 'public/dashboard/js/reportsView.js', de: 'Envía ${quoteWord.toLowerCase()} para', a: 'Envía cotizaciones para', cae: 'SCRUM-1762br ⑤ · la tarjeta de Informes no dice «funnel» y nombra el documento como en cada país' },
];

const ES = { quote: 'Presupuesto', quotePlural: 'Presupuestos', quoteNew: 'Nuevo presupuesto', quoteVerb: 'presupuesto', currency: 'EUR' };
const MX = { quote: 'Cotización', quotePlural: 'Cotizaciones', quoteNew: 'Nueva cotización', quoteVerb: 'cotización', currency: 'MXN' };

/** Todo lo que lee o le leen a la persona: el texto, y los `aria-label`. */
const loQueDice = (raiz) => todos(raiz).flatMap((n) => [n._texto || '', (n.getAttribute && n.getAttribute('aria-label')) || '', typeof n.innerHTML === 'string' ? n.innerHTML : ''])
  .join('\n').replace(/<!--[\s\S]*?-->/g, '');

function panel(locale, cambiar = (u, d) => d) {
  const dc = datosDelCenso();
  const banco = cargarDashboard(RAIZ, { rol: 'admin', datos: (url, opts) => cambiar(String(url), dc.datos(url, opts)) });
  banco.ctx.appLocale = locale;
  banco.ctx.appModoEmision = 'receipt';
  return banco;
}

// ═══ ① EL LOGO ═══════════════════════════════════════════════════════════════════════════════
test('SCRUM-1762br ① · «Añade tu logo» abre Configuración por la pestaña donde está el logo; los demás pasos, como siempre', async () => {
  /** Pulsa «Ir →» del paso y dice qué pestaña queda abierta en la Configuración de verdad. */
  const pestanaTrasPulsar = async (rotulo) => {
    const banco = panel(ES);
    const doc = banco.ctx.document;
    const hueco = doc.createElement('div');
    hueco.innerHTML = '<div class="kpi-grid"></div>';
    doc.body.appendChild(hueco);
    const idas = [];
    const pantalla = doc.createElement('div');
    doc.body.appendChild(pantalla);
    banco.ctx.renderAppView = (v) => { idas.push(v); if (v === 'settings') banco.ctx.renderSettingsView(pantalla); };
    banco.ctx.renderSetupChecklist({ viasDeCobro: {} }, { recentActivity: [], onboarding: {} });
    const paso = todos(doc.body).find((n) => /(^|\s)home-checklist-paso(\s|$)/.test(n.className || '') && loQueDice(n).includes(rotulo));
    assert.ok(paso, `🔴 CIEGO: no está el paso «${rotulo}»`);
    const ir = todos(paso).find((n) => n.tagName === 'BUTTON');
    assert.ok(ir && ir.click() >= 1, `🔴 CIEGO: «Ir →» de «${rotulo}» no lo escucha nadie`);
    const abiertas = todos(pantalla).filter((n) => n.tagName === 'BUTTON' && n.getAttribute('aria-selected') === 'true').map((n) => n.textContent);
    return { idas, abiertas };
  };
  assert.deepEqual(await pestanaTrasPulsar('Añade tu logo'), { idas: ['settings'], abiertas: ['Marca'] },
    '🔴 «Añade tu logo» no abre Marca, que es donde se sube');
  assert.deepEqual(await pestanaTrasPulsar('Completa NIF y dirección'), { idas: ['settings'], abiertas: ['Empresa'] });
  assert.deepEqual(await pestanaTrasPulsar('Carga tus precios'), { idas: ['products'], abiertas: [] });
});

// ═══ ② y ③ EL DESPLAZAMIENTO ═════════════════════════════════════════════════════════════════
/** El envoltorio y el oyente REALES de `app.js`, con un navegador que apunta en orden lo que se le pide. */
function router(hash) {
  const src = fs.readFileSync(path.join(RAIZ, APP), 'utf8').replace(/\r\n/g, '\n');
  const desde = src.indexOf('  const HASH_VIEWS = [');
  const fin = "    _origRender(v.view);\n  });";
  const hasta = src.indexOf(fin, desde);
  assert.ok(desde > 0 && hasta > desde, '🔴 CIEGO: no encuentro el router de app.js, de HASH_VIEWS al oyente del hash');
  const pasos = [];
  const oyentes = {};
  const window = {
    location: { hash }, appState: {},
    addEventListener: (t, f) => { oyentes[t] = f; },
    scrollTo: (...a) => pasos.push(['sube', ...a]),
  };
  const mueve = (como) => (_a, _b, h) => { window.location.hash = h; pasos.push([como, h]); };
  // eslint-disable-next-line no-new-func
  new Function('window', 'history', 'renderView', 'apiRequest', src.slice(desde, hasta + fin.length))(
    window, { pushState: mueve('apila'), replaceState: mueve('cambia') }, (v) => pasos.push(['pinta', v]), async () => ({}));
  return { pasos, ir: window.renderAppView, atras: async (h) => { window.location.hash = h; oyentes.hashchange(); await new Promise((r) => setImmediate(r)); } };
}
const ARRIBA = ['sube', { top: 0, behavior: 'instant' }]; // sin animación: la hoja lleva `scroll-behavior: smooth`

test('SCRUM-1762br ② · una pantalla nueva empieza arriba; repintar la misma no mueve a nadie', () => {
  // El orden importa: apilar primero, o el navegador guardaría un 0 como sitio al que volver; y subir antes de pintar.
  const r = router('#jobs');
  r.ir('customers');
  assert.deepEqual(r.pasos, [['apila', '#customers'], ARRIBA, ['pinta', 'customers']]);
  const f = router('#quotes-list');
  f.ir('quotes-detail', { quoteId: 7 });
  f.ir('quotes-detail', { quoteId: 9 });
  assert.deepEqual(f.pasos.filter(([q]) => q === 'sube'), [ARRIBA, ARRIBA], '🔴 una ficha, o pasar de una a otra, también es pantalla nueva');
  const m = router('#jobs-detail/7');
  m.ir('jobs-detail', { jobId: 7 });
  assert.deepEqual(m.pasos, [['cambia', '#jobs-detail/7'], ['pinta', 'jobs-detail']], '🔴 repintar la pantalla en la que ya estás te manda arriba');
});

test('SCRUM-1762br ③ · «Atrás» no toca el desplazamiento: lo repone el navegador, como hasta ahora', async () => {
  const r = router('#customers');
  await r.atras('#jobs');
  await r.atras('#jobs-detail/7');
  assert.deepEqual(r.pasos, [['pinta', 'jobs'], ['pinta', 'jobs-detail']]);
});

// ═══ ④ y ⑤ LAS PALABRAS ══════════════════════════════════════════════════════════════════════
test('SCRUM-1762br ④ · Inicio dice la palabra de cada país, también a quien usa el lector de pantalla', async () => {
  const inicio = async (locale) => {
    const banco = panel(locale, (u, d) => (u.startsWith('/admin/metrics/home') ? { ...d, topServices: [] } : d));
    const r = await pintarVista(banco, 'renderHomeView');
    assert.equal(r.error, null, `🔴 el Inicio revienta: ${r.error && r.error.message}`);
    const pantalla = loQueDice(banco.ctx.document.body);
    banco.ctx.openQuickQuoteModal();
    return { pantalla, conRapido: loQueDice(banco.ctx.document.body) };
  };
  const es = await inicio(ES);
  for (const t of ['Presupuesto #P-2026-0011 ·', 'Presupuesto P-2026-0011 de ', 'Sin presupuestos aceptados aún']) assert.ok(es.pantalla.includes(t), `🔴 en España el Inicio no dice «${t}»`);
  assert.ok(es.conRapido.includes('Modo de presupuesto'), '🔴 en España el rápido no dice «Modo de presupuesto»');
  assert.deepEqual(es.conRapido.match(/.*cotizaci.*/gi) ?? [], [], '🔴 en España el Inicio sigue diciendo «cotización»');
  const mx = await inicio(MX);
  for (const t of ['Cotización #P-2026-0011 ·', 'Cotización P-2026-0011 de ', 'Sin cotizaciones aceptadas aún']) assert.ok(mx.pantalla.includes(t), `🔴 en México se ha perdido «${t}»`);
  assert.ok(mx.conRapido.includes('Modo de cotización'), '🔴 en México se ha perdido «Modo de cotización»');
});

test('SCRUM-1762br ⑤ · la tarjeta de Informes no dice «funnel» y nombra el documento como en cada país', async () => {
  const informes = async (locale) => {
    const antes = [];
    const banco = panel(locale, (u, d) => {
      if (!u.startsWith('/admin/metrics/services')) return d;
      antes.push(loQueDice(banco.montada)); // lo que se ve mientras carga
      return { services: [] };
    });
    const r = await pintarVista(banco, 'renderReportsView');
    assert.equal(r.error, null, `🔴 Informes revienta: ${r.error && r.error.message}`);
    assert.equal(antes.length, 1, '🔴 CIEGO: no se ha visto la carga');
    return { cargando: antes[0], pintado: loQueDice(r.contenedor) };
  };
  const es = await informes(ES);
  assert.ok(es.pintado.includes('Del envío al cobro · Presupuestos'));
  assert.ok(es.pintado.includes('Envía presupuestos para ver estadísticas por servicio.'));
  assert.ok(es.cargando.includes('Cargando…'));
  assert.deepEqual((es.cargando + es.pintado.replace(/Funnel de plataforma[^<\n]*/g, '')).match(/.*(funnel|cotizaci).*/gi) ?? [], [], '🔴 en España Informes sigue diciendo «funnel» o «cotización»');
  const mx = await informes(MX);
  assert.ok(mx.pintado.includes('Del envío al cobro · Cotizaciones'));
  assert.ok(mx.pintado.includes('Envía cotizaciones para ver estadísticas por servicio.'));
});
