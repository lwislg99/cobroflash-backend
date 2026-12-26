// SCRUM-1637m · Informes (`reportsView.js`), lo que quedaba: «Cómo te pagan», WhatsApp, plataforma, embudo, servicios y
// desglose por empleado llevan clases de styles.css con el MISMO valor que tenían en `style="…"`. El ancho de cada barra y
// los colores que salen del dato se ponen desde el código.
//
// La igualdad en pantalla la mide `docs/master/evidencias/SCRUM-1637/banco-local-sin-estilos.mjs` (estados `informes-*`).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { leerFuente } from './_guard-texto.mjs';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const JS = fs.readFileSync(path.join(RAIZ, 'public/dashboard/js/reportsView.js'), 'utf8');
const CSS = leerFuente(path.join(RAIZ, 'public/dashboard/css/styles.css'), { ancla: '.inf-metodo' });

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/css/styles.css', de: '#view-container .inf-alerta {', a: '.alert.inf-alerta {', cae: 'SCRUM-1637m ①' },
  { fichero: 'public/dashboard/css/styles.css', de: '.inf-compacta td { padding: 6px 8px; }', a: '.inf-compacta td { padding: 7px 8px; }', cae: 'SCRUM-1637m ①' },
  { fichero: 'public/dashboard/js/reportsView.js', de: '<div class="inf-antiguedades">', a: '<div style="display:grid">', cae: 'SCRUM-1637m ②' },
  { fichero: 'public/dashboard/js/reportsView.js', de: '  ponBarras(card);\n', a: '', cae: 'SCRUM-1637m ③' },
  { fichero: 'public/dashboard/js/reportsView.js', de: '    n.style.width = n.dataset.ancho;\n', a: '', cae: 'SCRUM-1637m ③' },
  { fichero: 'public/dashboard/js/reportsView.js', de: '    if (n.dataset.fondo) n.style.background = n.dataset.fondo;\n', a: '', cae: 'SCRUM-1637m ③' },
];

// Lo que decía cada `style="…"`, leído en la SCRUM-1637l (b938c0e7a) antes de quitarlo.
const REGLAS = [
  ['.table .inf-gris', 'color:var(--neutral-500)'],
  ['.table .inf-tu', 'color:var(--neutral-400);font-weight:400'],
  ['.table .badge.inf-marca', 'margin-left:6px'],
  ['.table td.inf-sin-nadie', 'text-align:center;color:var(--neutral-400);padding:22px 0;font-size:13px'],
  ['.inf-desglose-nota', 'margin:0 0 14px;font-size:12.5px;color:var(--neutral-500)'],
  ['.inf-pie', 'margin:10px 0 0;font-size:12.5px;color:var(--muted)'],
  ['.inf-metodo', 'display:flex;align-items:center;gap:10px;margin-bottom:6px'],
  ['.inf-metodo-nombre', 'width:150px;flex:none;font-size:13px;color:var(--body)'],
  ['.inf-metodo-barra', 'flex:1;background:var(--neutral-100);border-radius:6px;height:10px;overflow:hidden'],
  ['.inf-metodo-importe', 'width:130px;flex:none;text-align:right;font-size:13px;font-variant-numeric:tabular-nums'],
  ['.inf-metodo-veces', 'color:var(--muted)'],
  ['.inf-relleno', 'height:100%;background:var(--green-600);border-radius:6px'],
  ['.inf-relleno--embudo', 'transition:width .4s'],
  ['.inf-cobro-nota', 'margin:0 0 14px;font-size:12.5px;color:var(--muted)'],
  ['.inf-cobro-nota.inf-cobro-nota--pendiente', 'margin-bottom:12px'],
  ['.inf-cobro-vacio', 'font-size:13px;color:var(--muted)'],
  ['.inf-recordatorio', 'margin-top:12px;background:var(--brand-tint);border:1px solid #bbf7d0;border-radius:10px;padding:10px 14px;font-size:13px;color:var(--ink)'],
  ['.inf-seccion.inf-seccion--pendiente', 'margin-top:20px'],
  ['.inf-antiguedades', 'display:grid;grid-template-columns:repeat(auto-fit, minmax(140px, 1fr));gap:12px'],
  ['.kpi-card.inf-antiguedad', 'text-align:center'],
  ['.inf-antiguedad > .kpi-value', 'font-size:17px'],
  ['.inf-antiguedad > .kpi-value.inf-vencido', 'color:var(--red-600)'],
  ['.inf-antiguedad-cobros', 'font-size:11.5px;color:var(--muted)'],
  ['#view-container .inf-alerta', 'display:block;margin:0 0 14px'],
  ['.inf-seccion-nota.inf-seccion-nota--suelta', 'margin-bottom:16px'],
  ['.inf-seccion-nota.inf-seccion-nota--tabla', 'margin-bottom:14px'],
  ['.inf-cifras', 'display:flex;gap:18px;flex-wrap:wrap;margin-bottom:16px'],
  ['.inf-cifra', 'font-size:22px;font-weight:800;color:var(--ink);font-variant-numeric:tabular-nums'],
  ['.inf-cifra-nombre', 'font-size:12px;color:var(--muted)'],
  ['.inf-compacta', 'width:100%;border-collapse:collapse;font-size:12.5px'],
  ['.inf-compacta > thead > tr', 'text-align:left;color:var(--neutral-500)'],
  ['.inf-compacta > tbody > tr', 'border-top:1px solid var(--border)'],
  ['.inf-compacta th', 'padding:4px 8px'],
  ['.inf-compacta td', 'padding:6px 8px'],
  ['.inf-compacta :is(th, td):first-child', 'padding-left:0'],
  ['.inf-compacta td:first-child', 'color:var(--ink)'],
  ['.inf-compacta .inf-num', 'text-align:right'],
  ['.inf-compacta .inf-fuerte', 'font-weight:600'],
  ['.inf-compacta .inf-negrita', 'font-weight:700'],
  ['.inf-compacta .inf-verde', 'color:var(--green-700)'],
  ['.inf-compacta .inf-apagado', 'color:var(--muted)'],
  ['.inf-tramo', 'display:flex;justify-content:space-between;font-size:13px;margin-bottom:3px'],
  ['.inf-tramo-nombre', 'color:var(--neutral-600);font-weight:600'],
  ['.inf-tramo-valor', 'color:var(--neutral-700)'],
  ['.inf-tramo-cambio', 'font-size:11px'],
  ['.inf-tramo-barra', 'background:var(--neutral-100);border-radius:6px;height:14px;overflow:hidden'],
  ['.inf-fuentes', 'font-size:12px;font-weight:700;color:var(--neutral-600);text-transform:uppercase;letter-spacing:.04em;margin-bottom:6px'],
  ['.kpi-card > .kpi-value.inf-kpi-embudo', 'font-size:20px'],
  ['.kpi-value.inf-kpi-embudo--bien', 'color:var(--green-600)'],
  ['.kpi-value.inf-kpi-embudo--espera', 'color:var(--neutral-500)'],
  ['.inf-rechazos', 'margin:0 0 8px;font-size:12px;font-weight:700;color:var(--neutral-500);text-transform:uppercase'],
  ['.inf-rechazo-veces', 'font-weight:600'],
  ['.inf-sin-servicios', 'color:var(--neutral-400);font-size:13px'],
];
const normal = (d) => d.split(';').map((x) => x.trim().replace(/\s*:\s*/, ':')).filter(Boolean).join(';');
const HOJA = [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1].trim(), dice: normal(m[2]) }));

test('SCRUM-1637m ① · cada estilo que iba en línea está en styles.css con el mismo valor', () => {
  for (const [selector, declaraciones] of REGLAS) {
    const dicen = HOJA.filter((r) => r.selector === selector).map((r) => r.dice);
    assert.ok(dicen.includes(declaraciones), `🔴 ${selector} no dice lo que decía su style en línea: ${JSON.stringify(dicen)}`);
  }
});

test('SCRUM-1637m ② · Informes no lleva ningún style en línea y pinta todas las clases nuevas', () => {
  const codigo = JS.split('\n').filter((l) => !l.trim().startsWith('//') && l.includes('style="')).map((l) => l.trim());
  assert.deepEqual(codigo, [], '🔴 la política estricta no lo pinta');
  const clases = new Set(REGLAS.flatMap(([s]) => [...s.matchAll(/\.(inf-[\w-]+)/g)].map((m) => m[1])));
  assert.ok(clases.size >= 40, `🔴 CIEGO: solo ${clases.size} clases que buscar`);
  assert.deepEqual([...clases].filter((c) => !new RegExp(`["'\\s]${c}["'\\s]`).test(JS)), [], '🔴 la hoja viste clases que Informes ya no pone');
});

test('SCRUM-1637m ③ · las barras llevan el ancho y el color de su dato', async () => {
  const mes = (sent, accepted) => ({ sent, accepted, invoiced: 1, collected: 0, awaiting: 0, avgResponseHours: 5 });
  const RESPUESTAS = {
    '/admin/metrics/funnel': { current: mes(4, 2), previous: mes(1, 3), rejectionReasons: [], acceptanceRate: 50 },
    '/admin/reports/x2': { year: 2026, byMethod: [{ method: 'transfer', eur: 200, count: 1 }, { method: 'mp', eur: 50, count: 1 }], marcadosAMano: { count: 0, eur: 0 }, reminderEur: 0, aging: [], pendingTotal: 0 },
  };
  const banco = cargarDashboard(RAIZ, { rol: 'admin', datos: (u) => Object.entries(RESPUESTAS).find(([r]) => String(u).includes(r))?.[1] || {} });
  const r = await pintarVista(banco, 'renderReportsView');
  for (let n = 0; n < 8; n++) await new Promise((res) => setImmediate(res));
  const barras = todos(r.contenedor).filter((n) => n.dataset && n.dataset.ancho);
  const metodos = barras.filter((n) => !n.dataset.fondo).map((n) => n.style.width);
  assert.deepEqual(metodos.filter((a) => a === '100%' || a === '25%'), ['100%', '25%'], `🔴 «Cómo te pagan» sin sus anchos: ${JSON.stringify(metodos)}`);
  const embudo = barras.filter((n) => n.dataset.fondo).map((n) => `${n.style.width} ${n.style.background}`);
  assert.deepEqual(embudo, ['100% #22c55e', '50% #16a34a', '25% #2563eb', '0% #1d4ed8'], '🔴 el embudo no pinta sus tramos');
});
