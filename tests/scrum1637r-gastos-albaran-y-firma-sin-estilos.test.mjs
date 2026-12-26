// SCRUM-1637r · El alta de un gasto, el número del albarán y el estado de una firma no meten estilos ni `on*=` en línea: lo que
// decían vive en styles.css con el MISMO valor. Lo que depende de si el gasto trae foto lo pone la vista con `el.style.display`,
// donde ya lo cambiaba, y la foto que no carga la quita un oyente en vez de `onerror=`.
//
// La igualdad en pantalla la mide `docs/master/evidencias/SCRUM-1637/banco-local-sin-estilos.mjs` (estados `gasto-*` y
// `firma-*`); aquí se fija que las reglas y las clases no se separan, y con qué se abre el modal.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { leerFuente } from './_guard-texto.mjs';
import { cargarDashboard } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const leer = (f, ancla) => leerFuente(path.join(RAIZ, 'public/dashboard', f), { ancla });
const VISTAS = {
  galta: leer('js/expensesView.js', 'function openExpenseModal'),
  albf: leer('js/albaranDetailView.js', 'renderAlbaranDetailView'),
  efirma: leer('js/estadoFirma.js', 'function pintarEstadoDeFirma'),
};
const CSS = leer('css/styles.css', '.galta-cuerpo');
const CLASES = { galta: 20, albf: 1, efirma: 1 };

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/css/styles.css', de: '.field textarea.galta-notas { height: 60px;', a: '.field textarea.galta-notas { height: 61px;', cae: 'SCRUM-1637r ①' },
  { fichero: 'public/dashboard/css/styles.css', de: '.efirma-detalle { margin: 6px 0 0; }', a: '.efirma-detalle { margin: 0; }', cae: 'SCRUM-1637r ①' },
  { fichero: 'public/dashboard/js/expensesView.js', de: 'alt="" class="galta-foto"/>', a: 'alt="" style="max-width:100%"/>', cae: 'SCRUM-1637r ②' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: '<h2 class="albf-numero">', a: '<h2>', cae: 'SCRUM-1637r ②' },
  { fichero: 'public/dashboard/js/estadoFirma.js', de: '<p class="muted efirma-detalle">', a: '<p class="muted">', cae: 'SCRUM-1637r ②' },
  { fichero: 'public/dashboard/js/expensesView.js', de: "    'exp-leer-ticket': 'none',\n", a: '', cae: 'SCRUM-1637r ③' },
  { fichero: 'public/dashboard/js/expensesView.js', de: "fotoPreview.addEventListener('error', () => { fotoPreview.style.display = 'none'; });", a: '', cae: 'SCRUM-1637r ④' },
];

// Lo que decía cada `style="…"`, leído en la SCRUM-1637q (620bbdc9e) antes de quitarlo.
const REGLAS = [
  ['.modal-overlay .modal.galta-modal', 'max-width:480px'],
  ['.galta-cuerpo', 'gap:12px'],
  ['.field label.galta-paso', 'font-weight:700'],
  ['.galta-ayuda', 'margin:2px 0 8px;font-size:12.5px;color:var(--muted)'],
  ['.field label.galta-rotulo-foto', 'font-size:13px'],
  ['.galta-elegir', 'gap:8px;flex-wrap:wrap;margin-top:6px'],
  ['.galta-fichero', 'display:none'],
  ['.galta-elegida', 'margin-top:6px'],
  ['.galta-foto', 'max-width:100%;max-height:120px;border-radius:8px;object-fit:contain;border:1px solid var(--neutral-200);margin-bottom:6px'],
  ['.galta-guardada', 'margin:0;font-size:12.5px;color:var(--body);font-weight:600'],
  ['.galta-mal-leida', 'margin:2px 0 8px;font-size:11.5px;color:var(--neutral-400)'],
  ['.galta-foto-botones', 'display:flex;gap:8px;flex-wrap:wrap'],
  ['.galta-copia', 'margin:8px 0 0;font-size:12.5px;color:var(--muted)'],
  ['.galta-basta', 'margin:0;font-size:12.5px;color:var(--green-700,#15803d);font-weight:600'],
  ['.galta-opcional', 'font-weight:400;color:var(--neutral-400)'],
  ['.galta-tres', 'display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px'],
  ['.galta-dos', 'display:grid;grid-template-columns:1fr 1fr;gap:10px'],
  ['.galta-trabajo', 'padding:11px 13px;border:1px solid var(--neutral-200);border-radius:var(--r-md);background:var(--neutral-50);font-size:14px;color:var(--ink)'],
  ['.galta-trabajo-nota', 'font-size:12px;color:var(--neutral-400);margin:2px 0 0'],
  ['.field textarea.galta-notas', 'height:60px;resize:vertical'],
  ['.detail-head h2.albf-numero', 'margin:2px 0 0'],
  ['.efirma-detalle', 'margin:6px 0 0'],
];
const normal = (d) => d.split(';').map((x) => x.trim().replace(/\s*:\s*/, ':')).filter(Boolean).join(';');
const HOJA = [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1].trim(), dice: normal(m[2]) }));

test('SCRUM-1637r ① · cada estilo que iba en línea está en styles.css con el mismo valor', () => {
  for (const [selector, declaraciones] of REGLAS) {
    const dicen = HOJA.filter((r) => r.selector === selector).map((r) => r.dice);
    assert.ok(dicen.includes(declaraciones), `🔴 ${selector} no dice lo que decía su style en línea: ${JSON.stringify(dicen)}`);
  }
});

test('SCRUM-1637r ② · sin estilos ni on*= en línea, y las tres piezas pintan sus clases', () => {
  for (const [prefijo, js] of Object.entries(VISTAS)) {
    const enLinea = js.split('\n').filter((l) => /style=\\?"|\son[a-z]{3,}="/.test(l)).map((l) => l.trim());
    assert.deepEqual(enLinea, [], '🔴 con la política estricta, ni se pinta ni corre');
    const clases = new Set(REGLAS.flatMap(([s]) => [...s.matchAll(new RegExp(`\\.(${prefijo}-[\\w-]+)`, 'g'))].map((m) => m[1])));
    assert.equal(clases.size, CLASES[prefijo], `🔴 CIEGO: ${clases.size} clases ${prefijo}- que buscar`);
    assert.deepEqual([...clases].filter((c) => !new RegExp(`["'\\s]${c}["'\\s]`).test(js)), [], '🔴 la hoja viste clases que la vista ya no pone');
  }
});

const PIEZAS = ['exp-foto-elegir', 'exp-foto-elegida', 'exp-foto-preview', 'exp-foto-ver', 'exp-leer-ticket', 'exp-error'];
function abrir(gasto) {
  const cuerpo = { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => [], text: async () => '[]' };
  const { ctx } = cargarDashboard(RAIZ, { red: { fetch: async () => cuerpo } });
  ctx.openExpenseModal(gasto);
  return ctx.document;
}
const aLaVista = (doc) => PIEZAS.map((id) => doc.getElementById(id).style.display);

test('SCRUM-1637r ③ · el modal se abre enseñando lo mismo que decían sus display en línea', () => {
  assert.deepEqual(aLaVista(abrir(null)), ['flex', 'none', 'none', 'none', 'none', 'none'], '🔴 sin foto');
  assert.deepEqual(aLaVista(abrir({ id: 52, tieneFoto: true, date: '2026-10-01T09:00:00.000Z' })),
    ['none', 'block', 'block', 'inline-block', 'none', 'none'], '🔴 con foto guardada');
});

test('SCRUM-1637r ④ · la foto guardada que no carga se quita, como hacía su onerror', () => {
  const foto = abrir({ id: 51, tieneFoto: true, date: '2026-10-01T09:00:00.000Z' }).getElementById('exp-foto-preview');
  assert.equal(foto.style.display, 'block', '🔴 CIEGO: la foto no estaba a la vista');
  foto.disparar('error');
  assert.equal(foto.style.display, 'none');
});
