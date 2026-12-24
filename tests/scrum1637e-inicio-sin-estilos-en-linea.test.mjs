// SCRUM-1637e · el Inicio (`homeView.js`) no mete estilos en línea por `innerHTML` ni un `onclick="…"`: lo que decían vive
// en styles.css con el MISMO valor. Queda UNO: el ancho de la barra de «Top servicios», que se calcula en marcha.
//
// La política CSP estricta no pinta un estilo en línea ni corre un `on*=`. Cuántos quedan lo cuenta el trinquete de
// SCRUM-1773; aquí se fija que cada regla sigue diciendo lo que decía y que nadie la pierde por el camino. La igualdad en
// pantalla la mide `docs/master/evidencias/SCRUM-1637/banco-panel-sin-estilos.mjs` (estados `inicio-*`).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { leerFuente } from './_guard-texto.mjs';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const JS = fs.readFileSync(path.join(RAIZ, 'public/dashboard/js/homeView.js'), 'utf8');
const CSS = leerFuente(path.join(RAIZ, 'public/dashboard/css/styles.css'), { ancla: '.home-titulo-bloque' });

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/css/styles.css', de: '.home-resumen-nota { font-size: 12.5px; margin-top: 2px; }', a: '.home-resumen-nota { font-size: 12.5px; margin-top: 3px; }', cae: 'SCRUM-1637e ①' },
  { fichero: 'public/dashboard/css/styles.css', de: '.qq-dropdown, #qq-customer-new, #qq-mode-tiers, #qq-alert { display: none; }', a: '.qq-dropdown, #qq-customer-new, #qq-mode-tiers { display: none; }', cae: 'SCRUM-1637e ①' },
  { fichero: 'public/dashboard/css/styles.css', de: '.home-checklist .btn-ghost.btn-sm[data-ir] {', a: '.home-checklist [data-ir] {', cae: 'SCRUM-1637e ①' },
  { fichero: 'public/dashboard/js/homeView.js', de: '<div class="home-espera-lista">', a: '<div class="home-espera-lista" style="gap:8px">', cae: 'SCRUM-1637e ②' },
  { fichero: 'public/dashboard/js/homeView.js', de: '<span class="activity-inicial">', a: '<span>', cae: 'SCRUM-1637e ③' },
  { fichero: 'public/dashboard/js/homeView.js', de: "b.addEventListener('click', () => window.renderAppView && renderAppView(b.dataset.ir))", a: 'b.dataset.ir', cae: 'SCRUM-1637e ④' },
  { fichero: 'public/dashboard/js/homeView.js', de: "tiers.style.display = mode === 'tiers' ? 'flex' : 'none';", a: "tiers.style.display = mode === 'tiers' ? '' : 'none';", cae: 'SCRUM-1637e ⑤' },
  { fichero: 'public/dashboard/js/homeView.js', de: " el.classList.remove('home-tops--rejilla');", a: '', cae: 'SCRUM-1637e ⑥' },
];

// Lo que decía el `style="…"` de cada sitio, medido en origin/main c3b199299 antes de quitarlo. Donde el color literal
// tiene un token con ese mismo valor, la regla lleva el token.
const REGLAS = [
  ['.home-greeting', 'display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap'],
  ['.home-titulo-bloque', 'font-size:13px;font-weight:600;color:var(--neutral-500);text-transform:uppercase;letter-spacing:.04em'],
  ['[data-home-block="activity"] > .home-titulo-bloque', 'margin:8px 0'],
  ['.home-sin-datos', 'color:var(--neutral-500);font-size:13px'],
  ['#kpi-grid .kpi-label.skeleton', 'height:14px;width:60%'],
  ['.home-esqueleto-fila', 'display:flex;align-items:center;gap:10px;width:100%'],
  ['.home-esqueleto-fila > .skeleton:first-child', 'width:32px;height:32px;border-radius:50%'],
  ['.home-esqueleto-fila > .skeleton:last-child', 'height:12px;width:40%'],
  ['.activity-item:last-child > .home-esqueleto-fila > .skeleton:last-child', 'width:55%'],
  ['.home-espera-titulo', 'font-weight:700;font-size:14px;color:#92400e;margin-bottom:8px'],
  ['.home-espera-lista', 'display:flex;flex-direction:column;gap:8px'],
  ['.home-espera-fila', 'display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:13.5px;color:var(--ink)'],
  ['.home-espera-quien', 'flex:1;min-width:0'],
  ['.home-espera-cuando', 'color:var(--muted)'],
  ['#bot-handoffs-card .btn-primary', 'text-decoration:none;flex-shrink:0'],
  ['.home-espera-nota', 'font-size:12px;color:#92400e;margin-top:8px'],
  ['#home-resumen-trimestre > .alert', 'display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:16px'],
  ['.home-resumen-nota', 'font-size:12.5px;margin-top:2px'],
  ['.home-resumen-botones', 'display:flex;gap:8px;align-items:center;flex-shrink:0'],
  ['.home-checklist-cabecera', 'display:flex;justify-content:space-between;align-items:center;margin-bottom:12px'],
  ['.home-checklist-titulo', 'font-weight:700;font-size:14px;color:var(--ok-ink)'],
  ['.home-checklist-restan', 'font-size:12px;color:#4d7c0f;margin-top:2px'],
  ['.home-checklist-cuenta', 'background:var(--green-100);border-radius:999px;padding:3px 10px;font-size:11px;font-weight:700;color:var(--ok-ink)'],
  ['.home-checklist-pasos', 'display:flex;flex-direction:column;gap:6px'],
  ['.home-checklist-paso', 'display:flex;align-items:center;gap:10px;font-size:13px'],
  ['.home-checklist-paso.is-hecho', 'opacity:.5'],
  ['.home-checklist-marca', 'width:18px;height:18px;border-radius:50%;border:2px solid #86efac;background:transparent;display:flex;align-items:center;justify-content:center;flex-shrink:0'],
  ['.home-checklist-paso.is-hecho > .home-checklist-marca', 'border-color:var(--green-600);background:var(--green-600)'],
  ['.home-checklist-marca > span', 'color:#fff;font-size:10px'],
  ['.home-checklist-texto', 'flex:1;color:var(--neutral-700)'],
  ['.home-checklist-paso.is-hecho > .home-checklist-texto', 'color:var(--ok-ink);text-decoration:line-through'],
  ['.home-checklist-nota', 'color:var(--neutral-400);font-size:11.5px'],
  ['.home-checklist .btn-ghost.btn-sm[data-ir]', 'font-size:11.5px;padding:3px 8px;border:1px solid #86efac;color:var(--ok-ink)'],
  ['.home-chip-beneficio', 'display:inline-block;font-size:10.5px;font-weight:700;color:var(--green-700);background:rgba(22,163,74,.10);border-radius:var(--radius-full);padding:1px 7px;margin-right:6px'],
  ['.home-chip-beneficio.is-perdida', 'color:#b91c1c;background:rgba(220,38,38,.10)'],
  ['.home-tendencia', 'font-size:11px;color:var(--neutral-500)'],
  ['.home-tendencia.is-sube', 'color:var(--green-600);font-weight:600'],
  ['.home-tendencia.is-baja', 'color:var(--red-600);font-weight:600'],
  ['.week-summary-spark > svg', 'display:block'],
  ['.activity-item[data-quote-id]', 'cursor:pointer'],
  ['.activity-quien', 'display:flex;align-items:center;gap:10px'],
  ['.activity-inicial', 'width:32px;height:32px;border-radius:50%;background:#6b756f1a;color:var(--neutral-500);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;flex-shrink:0'],
  ['.activity-importe', 'text-align:right'],
  ['.activity-estado', 'font-size:12px;color:var(--neutral-500);font-weight:600'],
  ['.activity-item.is-aceptado .activity-inicial', 'background:#16a34a1a;color:var(--green-600)'],
  ['.activity-item.is-aceptado .activity-estado', 'color:var(--green-600)'],
  ['.activity-item.is-rechazado .activity-inicial', 'background:#dc26261a;color:var(--red-600)'],
  ['.activity-item.is-rechazado .activity-estado', 'color:var(--red-600)'],
  ['.activity-item.is-enviado .activity-inicial', 'background:#2563eb1a;color:var(--blue-600)'],
  ['.activity-item.is-enviado .activity-estado', 'color:var(--blue-600)'],
  ['#top-grids', 'grid-template-columns:repeat(auto-fit, minmax(280px, 1fr));gap:14px;margin-top:24px'],
  ['#top-grids.home-tops--rejilla', 'display:grid'],
  ['#top-grids .empty-state', 'padding:20px'],
  ['.top-row-puesto', 'color:var(--neutral-500);font-weight:700;font-size:12px;margin-right:6px'],
  ['.top-row-nombre', 'font-weight:600;color:var(--neutral-800)'],
  ['.top-row-veces', 'color:var(--neutral-500);font-size:11px;margin-left:5px'],
  ['.top-row-total', 'font-weight:700;color:var(--neutral-900)'],
  ['#top-services > .top-row', 'flex-direction:column;align-items:stretch;gap:5px'],
  ['.top-servicio-linea', 'display:flex;justify-content:space-between'],
  ['.top-servicio-veces', 'color:var(--neutral-500);font-size:12px'],
  ['.top-servicio-barra', 'background:var(--neutral-100);border-radius:var(--radius-full);height:4px;overflow:hidden'],
  ['.top-servicio-barra > div', 'background:var(--green-500);height:100%;border-radius:var(--radius-full);transition:width .4s'],
  ['.home-equipo-cabecera', 'display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin-bottom:8px;flex-wrap:wrap'],
  ['.table-scroll .table.home-equipo-tabla', 'min-width:420px'],
  ['.home-equipo-tabla > tfoot', 'border-top:2px solid var(--neutral-200)'],
  ['.home-equipo-mejor', 'background:#fef9c3;color:#a16207;font-size:11px;font-weight:700;padding:1px 7px;border-radius:999px;margin-left:6px'],
  ['.home-equipo-rol', 'font-size:11px;color:var(--neutral-500);font-weight:400'],
  ['.table th.home-equipo-num, .table td.home-equipo-num', 'text-align:right'],
  ['.table td.home-equipo-nombre', 'font-weight:600'],
  ['.table td.home-equipo-nombre.is-sin-asignar', 'color:var(--neutral-600)'],
  ['.table td.home-equipo-total', 'font-weight:700;color:var(--neutral-900)'],
  ['.table td.home-equipo-num.is-alta', 'color:var(--green-600);font-weight:600'],
  ['.table td.home-equipo-num.is-media', 'color:var(--neutral-600);font-weight:600'],
  ['.table td.home-equipo-num.is-baja', 'color:var(--red-600);font-weight:600'],
  ['.table td.home-equipo-num.is-cobrado', 'color:var(--green-700);font-weight:600'],
  ['.table td.home-equipo-num.is-no-aplica', 'color:var(--neutral-400)'],
  ['.home-equipo-aviso', 'padding:0 16px 14px'],
  ['.home-equipo-parado', 'margin-top:12px;background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;padding:10px 14px;font-size:13px;color:#9a3412'],
  ['.qq-dropdown, #qq-customer-new, #qq-mode-tiers, #qq-alert', 'display:none'],
  ['#qq-customer-new', 'margin-top:6px'],
  ['#qq-customer-new > .field, .qq-line-row > .field, .qq-line-row > .qq-autocomplete-wrapper > .field, .qq-tier-row-fields > .field', 'margin:0'],
  ['.qq-lines-head > span:nth-child(2)', 'text-align:center'],
  ['#qq-add-line', 'color:var(--green-600)'],
  ['.qq-nota-condiciones', 'font-size:12px;color:var(--neutral-500);margin:6px 0 0'],
  ['.qq-modal > .modal-footer', 'flex-direction:column;gap:8px'],
  ['.qq-botones', 'display:flex;gap:8px;width:100%;justify-content:flex-end'],
  ['#qq-send', 'min-width:160px'],
  ['.qq-dropdown-item[data-new]', 'color:var(--green-600);border-top:1px solid var(--border)'],
  ['.home-prefs', 'background:#fff;border-radius:16px;padding:22px 20px;width:100%;max-width:380px;box-shadow:0 20px 60px rgba(0,0,0,.2)'],
  ['.home-prefs > h2', 'margin:0 0 4px;font-size:16px;color:var(--ink)'],
  ['.home-prefs > p', 'margin:0 0 14px;font-size:13px;color:var(--muted)'],
  ['.home-prefs-lista', 'display:flex;flex-direction:column;gap:8px'],
  ['.home-prefs-lista > label', 'display:flex;align-items:center;gap:10px;cursor:pointer;border:1px solid var(--border,#e7e9e5);border-radius:10px;padding:9px 12px;font-size:14px;color:var(--ink)'],
  ['.home-prefs-lista input', 'width:17px;height:17px;accent-color:var(--green-600);flex-shrink:0'],
  ['.home-prefs-botones', 'display:flex;gap:8px;margin-top:16px'],
  ['#hp-cancel', 'flex:1'],
  ['#hp-save', 'flex:2'],
];
const normal = (d) => d.split(';').map((x) => x.trim().replace(/\s*:\s*/, ':')).filter(Boolean).join(';');
const HOJA = [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1].trim(), dice: normal(m[2]) }));

test('SCRUM-1637e ① · cada estilo que iba en línea está en styles.css con el mismo valor', () => {
  for (const [selector, declaraciones] of REGLAS) {
    const dicen = HOJA.filter((r) => r.selector === selector).map((r) => r.dice);
    assert.ok(dicen.includes(declaraciones), `🔴 ${selector} no dice lo que decía su style en línea: ${JSON.stringify(dicen)}`);
  }
});

test('SCRUM-1637e ② · el único style en línea es el ancho de la barra, y no hay ningún on*=', () => {
  const enLinea = JS.split('\n').filter((l) => l.includes('style="')).map((l) => l.trim());
  assert.deepEqual(enLinea, ['<div style="width:${Math.round(s.count/max*100)}%"></div>'], '🔴 estilo en línea nuevo en el Inicio: la política estricta no lo pinta');
  assert.deepEqual(JS.match(/\son[a-z]{3,}\s*=\s*\\?["']/g) || [], [], '🔴 un on*= en línea no corre con la política estricta');
});

test('SCRUM-1637e ③ · cada clase nueva de la hoja la pinta la vista', () => {
  const clases = new Set(REGLAS.flatMap(([s]) => [...s.matchAll(/\.((?:home|activity|top|qq)-[\w-]+|is-[\w-]+)/g)].map((m) => m[1])));
  assert.ok(clases.size > 40, `🔴 CIEGO: solo ${clases.size} clases que buscar`);
  const huerfanas = [...clases].filter((c) => !new RegExp(`[\\s"'\`]${c}[\\s"'\`$]`).test(JS));
  assert.deepEqual(huerfanas, [], '🔴 la hoja viste clases que el Inicio ya no pone: ese trozo sale sin su estilo');
});

test('SCRUM-1637e ④ · «Ir →» sigue llevando a su pantalla, ahora con addEventListener', async () => {
  const banco = cargarDashboard(RAIZ, { datos: (u) => (String(u).includes('/admin/merchant') ? { id: 1, name: 'Negocio de muestra' } : []), rol: 'admin' });
  const r = await pintarVista(banco, 'renderHomeView');
  for (let n = 0; n < 6; n++) await new Promise((res) => setImmediate(res));
  assert.equal(r.error, null, `🔴 NO PUDE MIRAR: Inicio no se monta: ${r.error && r.error.message}`);
  const botones = todos(r.contenedor).filter((n) => n.dataset && n.dataset.ir);
  assert.ok(botones.length >= 5, `🔴 CIEGO: solo ${botones.length} «Ir →» con el negocio sin configurar`);
  const idas = [];
  banco.ctx.window.renderAppView = banco.ctx.renderAppView = (v) => { idas.push(v); };
  for (const b of botones) await b.click();
  assert.deepEqual(idas, botones.map((b) => b.dataset.ir), '🔴 pulsar «Ir →» no lleva a su pantalla');
});

test('SCRUM-1637e ⑤ · «3 opciones» nace oculto por la hoja, así que abrirlo pide un display de verdad', () => {
  assert.ok(JS.includes("tiers.style.display = mode === 'tiers' ? 'flex' : 'none';"), "🔴 con '' vuelve a mandar el display:none de la hoja y «3 opciones» no se abre");
});

test('SCRUM-1637e ⑥ · los Top dejan la rejilla al aplicar las preferencias, como antes', () => {
  assert.ok(JS.includes('<div class="home-tops--rejilla" id="top-grids"'), '🔴 mientras carga, los Top iban en rejilla');
  assert.ok(JS.includes("el.classList.remove('home-tops--rejilla')"), '🔴 los Top se quedarían en rejilla: es un cambio de diseño, no una limpieza');
});
