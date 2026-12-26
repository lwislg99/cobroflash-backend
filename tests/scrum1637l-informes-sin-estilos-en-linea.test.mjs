// SCRUM-1637l · Informes (`reportsView.js`): lo que la rentabilidad, el IVA y el resumen del trimestre llevaban en
// `style="…"` vive en styles.css con el MISMO valor, y el color que depende del dato se pone desde el código.
//
// La igualdad en pantalla la mide `docs/master/evidencias/SCRUM-1637/banco-local-sin-estilos.mjs` (estados `informes-*`);
// cuántos quedan lo cuenta SCRUM-1773. Aquí se fija que las reglas y las clases no se separan.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { leerFuente } from './_guard-texto.mjs';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const JS = fs.readFileSync(path.join(RAIZ, 'public/dashboard/js/reportsView.js'), 'utf8');
const CSS = leerFuente(path.join(RAIZ, 'public/dashboard/css/styles.css'), { ancla: '.inf-seccion' });

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/css/styles.css', de: '.inf-seccion.inf-seccion--tabla { margin-bottom: 14px; }', a: '.inf-seccion.inf-seccion--tabla { margin-bottom: 12px; }', cae: 'SCRUM-1637l ①' },
  { fichero: 'public/dashboard/js/reportsView.js', de: '<div class="inf-cabecera inf-cabecera--resumen">', a: '<div>', cae: 'SCRUM-1637l ②' },
  { fichero: 'public/dashboard/js/reportsView.js', de: '      ponColores(tr);\n', a: '', cae: 'SCRUM-1637l ③' },
  { fichero: 'public/dashboard/js/reportsView.js', de: '    ponColores(trTotal);\n', a: '', cae: 'SCRUM-1637l ③' },
  { fichero: 'public/dashboard/js/reportsView.js', de: 'n.style.color = n.dataset.color;', a: 'n.dataset.color;', cae: 'SCRUM-1637l ③' },
];

// Lo que decía cada `style="…"`, leído en origin/main 2deb0a932 antes de quitarlo. El color literal que tiene un token con
// ese mismo valor lleva el token.
const REGLAS = [
  ['.inf-titulo', 'margin:0 0 4px;font-size:18px;font-weight:700;color:var(--ink)'],
  ['.inf-titulo-nota', 'margin:0;font-size:13px;color:var(--neutral-400)'],
  ['.inf-cargando', 'color:var(--neutral-400);font-size:13px;padding:8px 0'],
  ['.inf-error', 'color:var(--red-600);font-size:13px'],
  ['.inf-seccion', 'margin:0 0 4px;font-size:13px;font-weight:700;color:var(--neutral-600);text-transform:uppercase;letter-spacing:.04em'],
  ['.inf-seccion.inf-seccion--tabla', 'margin-bottom:14px'],
  ['.inf-seccion-nota', 'margin:0;font-size:12px;color:var(--neutral-400)'],
  ['.inf-cabecera', 'display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:14px'],
  ['.inf-cabecera.inf-cabecera--resumen', 'margin-bottom:6px'],
  ['.inf-trimestres', 'display:flex;gap:4px'],
  ['.kpi-card > .kpi-value.inf-kpi', 'font-size:22px'],
  ['.resumen-trimestre-kpis > .kpi-card > .kpi-value', 'font-size:20px'],
  ['.inf-moneda', 'font-size:12px;font-weight:400;color:var(--neutral-400)'],
  ['.inf-punto', 'display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:4px'],
  ['.inf-punto--ingresos', 'background:var(--green-500)'],
  ['.inf-punto--gastos', 'background:var(--red-500)'],
  ['.inf-punto--beneficio', 'background:var(--blue-600)'],
  ['.table .inf-num', 'text-align:right'],
  ['.table .inf-fuerte', 'font-weight:600'],
  ['.table .inf-verde', 'color:var(--green-700)'],
  ['.table .inf-rojo', 'color:var(--red-600)'],
  ['.table .inf-vacio', 'color:var(--neutral-300)'],
];
const normal = (d) => d.split(';').map((x) => x.trim().replace(/\s*:\s*/, ':')).filter(Boolean).join(';');
const HOJA = [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1].trim(), dice: normal(m[2]) }));

test('SCRUM-1637l ① · cada estilo que iba en línea está en styles.css con el mismo valor', () => {
  for (const [selector, declaraciones] of REGLAS) {
    const dicen = HOJA.filter((r) => r.selector === selector).map((r) => r.dice);
    assert.ok(dicen.includes(declaraciones), `🔴 ${selector} no dice lo que decía su style en línea: ${JSON.stringify(dicen)}`);
  }
});

test('SCRUM-1637l ② · cada clase nueva de la hoja la pinta la vista', () => {
  const clases = new Set(REGLAS.flatMap(([s]) => [...s.matchAll(/\.(inf-[\w-]+)/g)].map((m) => m[1])));
  assert.ok(clases.size >= 18, `🔴 CIEGO: solo ${clases.size} clases que buscar`);
  assert.deepEqual([...clases].filter((c) => !new RegExp(`["'\\s]${c}["'\\s]`).test(JS)), [], '🔴 la hoja viste clases que Informes ya no pone');
});

test('SCRUM-1637l ③ · el color que depende del dato llega a la celda y a la cifra grande', async () => {
  const totals = { revenue: 1000, expenses: 3000, profit: -2000 };
  const banco = cargarDashboard(RAIZ, { rol: 'admin', datos: (u) => (String(u).includes('/reports/pl')
    ? { year: 2026, currency: 'EUR', months: [{ month: 1, label: 'ene', maintenance: 0, ...totals }], totals: { maintenance: 0, ...totals }, prevYear: { revenue: 0, expenses: 0, profit: 0 }, byEmployee: [] } : {}) });
  const r = await pintarVista(banco, 'renderReportsView');
  for (let n = 0; n < 8; n++) await new Promise((res) => setImmediate(res));
  const pintados = todos(r.contenedor).filter((n) => n.dataset && n.dataset.color);
  assert.ok(pintados.length >= 6, `🔴 CIEGO: solo ${pintados.length} sitios con color del dato`);
  assert.deepEqual(pintados.filter((n) => n.style.color !== n.dataset.color).map((n) => n.dataset.color), [], '🔴 el color se decide y no se pone');
  assert.equal(pintados.filter((n) => n.dataset.color === 'var(--danger-ink)').length, 2, '🔴 el margen negativo del mes y el del año');
});
