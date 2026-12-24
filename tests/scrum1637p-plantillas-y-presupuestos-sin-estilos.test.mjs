// SCRUM-1637p · Plantillas, el editor de presupuestos, «Sugerir con IA» y Revisiones no meten estilos ni `on*=` en línea: lo que
// decían vive en styles.css con el MISMO valor, y «+ Nuevo presupuesto» navega con un oyente.
//
// La igualdad en pantalla la mide `docs/master/evidencias/SCRUM-1637/banco-local-sin-estilos.mjs` (estados `plantillas-*`,
// `editor-*`, `ia-*` y `revisiones-*`); aquí se fija que las reglas y las clases no se separan.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { leerFuente } from './_guard-texto.mjs';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const leer = (f, ancla) => leerFuente(path.join(RAIZ, 'public/dashboard', f), { ancla });
const VISTAS = {
  plant: leer('js/templatesView.js', 'loadTemplates'),
  pq: leer('js/quotesView.js', 'useTemplateBtn'),
  ia: leer('js/aiQuoteAssistant.js', 'openAiSuggestModal'),
  revi: leer('js/quoteRevisiones.js', 'filaDeRevision'),
};
const CSS = leer('css/styles.css', '.plant-titulo');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/css/styles.css', de: '.plant-conceptos { font-size: 11.5px;', a: '.plant-conceptos { font-size: 12px;', cae: 'SCRUM-1637p ①' },
  { fichero: 'public/dashboard/css/styles.css', de: '.field textarea.ia-descripcion { width: 100%;', a: 'textarea.ia-descripcion { width: 100%;', cae: 'SCRUM-1637p ①' },
  { fichero: 'public/dashboard/js/quotesView.js', de: '<strong class="pq-plantilla-nombre">', a: '<strong style="color:red">', cae: 'SCRUM-1637p ②' },
  { fichero: 'public/dashboard/js/aiQuoteAssistant.js', de: '<div class="ia-detalle">', a: '<div>', cae: 'SCRUM-1637p ②' },
  { fichero: 'public/dashboard/js/quoteRevisiones.js', de: "(esLaAbierta ? ' revi-numero--abierta' : '')", a: "(esLaAbierta ? '' : ' revi-numero--abierta')", cae: 'SCRUM-1637p ③' },
  { fichero: 'public/dashboard/js/templatesView.js', de: "    if (window.renderAppView) renderAppView('quotes-new');\n", a: '', cae: 'SCRUM-1637p ④' },
];

// Lo que decía cada `style="…"`, leído en la SCRUM-1637o (091c1b0ce) antes de quitarlo.
const REGLAS = [
  ['.plant-titulo', 'margin:0 0 4px;font-size:17px;font-weight:700;color:var(--neutral-900)'],
  ['.plant-subtitulo', 'margin:0;font-size:13px;color:var(--neutral-400)'],
  ['.table th.plant-col-acciones', 'width:160px'],
  ['.table td.plant-error', 'text-align:center;color:var(--neutral-400);padding:32px'],
  ['.plant-conceptos', 'font-size:11.5px;color:var(--neutral-400);margin-top:2px;font-weight:400'],
  ['.table td.plant-moneda', 'color:var(--neutral-500)'],
  ['.table td.plant-fecha', 'color:var(--neutral-400);font-size:12.5px'],
  ['.modal-overlay .modal.plant-modal', 'max-width:380px'],
  ['.plant-guardar', 'width:100%;margin-top:4px'],
  ['.pq-tramos-titulo', 'font-size:13px;font-weight:700;color:var(--ink)'],
  ['.pq-buscador-nota', 'padding:10px;font-size:13px;color:#6b756f'],
  ['.modal-overlay .modal.pq-modal-usar', 'max-width:480px'],
  ['.modal-overlay .modal.pq-modal-guardar', 'max-width:400px'],
  ['.pq-entradilla', 'font-size:13px;color:var(--neutral-500);margin:0 0 12px'],
  ['.pq-plantillas', 'display:flex;flex-direction:column;gap:8px'],
  ['.pq-plantilla-nombre', 'color:var(--neutral-900)'],
  ['.pq-plantilla-detalle', 'display:block;font-size:12px;color:var(--neutral-400);margin-top:2px'],
  ['.pq-plantilla-usar', 'font-size:12px;color:var(--green-600);font-weight:600'],
  ['.pq-cuenta', 'font-size:12px;color:var(--neutral-400);margin:4px 0 0'],
  ['.pq-guardar', 'width:100%;margin-top:4px'],
  ['.modal-overlay .modal.ia-modal', 'max-width:500px'],
  ['.ia-entradilla', 'font-size:13px;color:var(--neutral-500);margin:0 0 12px'],
  ['.field textarea.ia-descripcion', 'width:100%;resize:vertical;font-size:14px;padding:8px 10px;border:1px solid var(--neutral-200);border-radius:8px;font-family:inherit'],
  ['.ia-generar', 'width:100%;margin-top:8px'],
  ['.ia-resultados', 'margin-top:16px'],
  ['.ia-sugerencias', 'font-size:13px;font-weight:600;color:var(--neutral-700);margin:0 0 8px'],
  ['.ia-casilla', 'margin-top:2px;flex-shrink:0'],
  ['.ia-concepto', 'font-weight:600;color:var(--neutral-900)'],
  ['.ia-detalle', 'color:var(--neutral-500)'],
  ['.ia-supuesto', 'color:var(--warn,#b45309);font-weight:600;margin-top:2px'],
  ['.revi-fila', 'display:flex;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line)'],
  ['.revi-numero', 'flex:1;font-weight:400'],
  ['.revi-numero--abierta', 'font-weight:700'],
  ['.revi-vigente', 'font-size:12px;color:var(--ok)'],
  ['.revi-firmada', 'font-size:12px;color:var(--muted)'],
  ['.revi-ver', 'font-size:13px'],
  ['.revi-nota', 'font-size:13px;color:var(--muted)'],
  ['.revi-titulo', 'margin:12px 0 4px;font-size:13px;color:var(--muted)'],
  ['.revi-lista', 'list-style:none;margin:0;padding:0'],
  ['.revi-crear', 'margin-top:8px;font-size:13px'],
];
const normal = (d) => d.split(';').map((x) => x.trim().replace(/\s*:\s*/, ':')).filter(Boolean).join(';');
const HOJA = [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1].replace(/\/\*[\s\S]*?\*\//g, '').trim(), dice: normal(m[2]) }));

test('SCRUM-1637p ① · cada estilo que iba en línea está en styles.css con el mismo valor', () => {
  for (const [selector, declaraciones] of REGLAS) {
    const dicen = HOJA.filter((r) => r.selector === selector).map((r) => r.dice);
    assert.ok(dicen.includes(declaraciones), `🔴 ${selector} no dice lo que decía su style en línea: ${JSON.stringify(dicen)}`);
  }
});

test('SCRUM-1637p ② · ni style ni on*= en línea, y las cuatro piezas pintan sus clases', () => {
  for (const [prefijo, js] of Object.entries(VISTAS)) {
    assert.deepEqual(js.split('\n').filter((l) => /style=\\?"|\son[a-z]{3,}="/.test(l)).map((l) => l.trim()), [], '🔴 con la política estricta, ni se pinta ni corre');
    const clases = new Set(REGLAS.flatMap(([s]) => [...s.matchAll(new RegExp(`\\.(${prefijo}-[\\w-]+)`, 'g'))].map((m) => m[1])));
    assert.ok(clases.size >= 9, `🔴 CIEGO: solo ${clases.size} clases ${prefijo}- que buscar`);
    assert.deepEqual([...clases].filter((c) => !new RegExp(`["'\\s]${c}["'\\s]`).test(js)), [], '🔴 la hoja viste clases que la vista ya no pone');
  }
});

test('SCRUM-1637p ③ · en Revisiones, la versión abierta (y solo ésa) sale en negrita', () => {
  const banco = cargarDashboard(RAIZ, { datos: {} });
  const caja = { innerHTML: '' };
  const fila = (id, numero, vigente) => ({ id, numero, vigente, firmado: false, status: 'draft' });
  banco.ctx.window.pintarRevisiones(caja, { revisiones: [fila(1, 'P7', false), fila(9, 'P7.1', true)] }, 1);
  const numeros = [...caja.innerHTML.matchAll(/class="(revi-numero[^"]*)"[^P]*(P7[.\d]*)/g)].map((m) => [m[2], m[1]]);
  assert.deepEqual(numeros, [['P7', 'revi-numero revi-numero--abierta'], ['P7.1', 'revi-numero']]);
});

test('SCRUM-1637p ④ · «+ Nuevo presupuesto» de Plantillas abre el editor y no sigue el enlace', async () => {
  const banco = cargarDashboard(RAIZ, { datos: [] });
  const idas = [];
  banco.ctx.renderAppView = (v) => { idas.push(v); };
  const r = await pintarVista(banco, 'renderTemplatesView');
  assert.equal(r.error, null, String(r.error && r.error.message));
  const enlace = todos(r.contenedor).find((n) => n.tagName === 'A' && /Nuevo presupuesto/.test(n.textContent));
  assert.ok(enlace, '🔴 CIEGO: no está el enlace');
  let parado = false;
  enlace.addEventListener('click', (e) => { parado = e.defaultPrevented; });
  enlace.click();
  assert.deepEqual([idas, parado], [['quotes-new'], true]);
});
