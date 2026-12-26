// SCRUM-1637o · Solicitudes (`quoteRequestsView.js`) y el buscador de arriba (`globalSearch.js`) no meten estilos ni `on*=` en
// línea: lo que decían vive en styles.css con el MISMO valor, y el fondo al pasar el ratón lo ponen dos oyentes.
//
// La igualdad en pantalla la mide `docs/master/evidencias/SCRUM-1637/banco-local-sin-estilos.mjs` (estados `solicitudes-*` y
// `buscador-*`); aquí se fija que las reglas y las clases no se separan.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { leerFuente } from './_guard-texto.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const leer = (f, ancla) => leerFuente(path.join(RAIZ, 'public/dashboard', f), { ancla });
const VISTAS = { sol: leer('js/quoteRequestsView.js', 'loadRequests'), gs: leer('js/globalSearch.js', 'renderDropdown') };
const CSS = leer('css/styles.css', '.sol-titulo');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/css/styles.css', de: '.sol-cliente { font-weight: 700; font-size: 15px;', a: '.sol-cliente { font-weight: 700; font-size: 14px;', cae: 'SCRUM-1637o ①' },
  { fichero: 'public/dashboard/css/styles.css', de: '.gs-item { padding: 9px 14px;', a: '.gs-item { padding: 8px 14px;', cae: 'SCRUM-1637o ①' },
  { fichero: 'public/dashboard/js/quoteRequestsView.js', de: '<div class="sol-cabecera">', a: '<div style="display:flex">', cae: 'SCRUM-1637o ②' },
  { fichero: 'public/dashboard/js/globalSearch.js', de: '<div class="gs-derecha">', a: '<div>', cae: 'SCRUM-1637o ②' },
  { fichero: 'public/dashboard/js/globalSearch.js', de: "        el.addEventListener('mouseenter', () => { el.style.background = 'var(--neutral-50)'; });\n", a: '', cae: 'SCRUM-1637o ③' },
  { fichero: 'public/dashboard/js/globalSearch.js', de: "        el.addEventListener('mouseleave', () => { el.style.background = ''; });\n", a: '', cae: 'SCRUM-1637o ③' },
];

// Lo que decía cada `style="…"`, leído en la SCRUM-1637n (395c03aed) antes de quitarlo.
const REGLAS = [
  ['.sol-titulo', 'margin:0 0 4px;font-size:17px;font-weight:700;color:var(--neutral-900)'],
  ['.sol-subtitulo', 'margin:0;font-size:13px;color:var(--neutral-400)'],
  ['.sol-error', 'color:var(--red-600);font-size:13px'],
  ['.customers-card.empty-state.sol-vacio', 'padding:40px'],
  ['.sol-cabecera', 'display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:10px'],
  ['.sol-cliente', 'font-weight:700;font-size:15px;color:var(--neutral-900)'],
  ['.sol-contacto', 'font-size:12px;color:var(--neutral-400);margin-top:2px'],
  ['.sol-estado', 'display:flex;align-items:center;gap:8px;flex-wrap:wrap'],
  ['.sol-fecha', 'font-size:12px;color:var(--neutral-400)'],
  ['.sol-texto', 'background:var(--neutral-50);border-radius:8px;padding:12px;font-size:13.5px;color:var(--neutral-700);border:1px solid var(--neutral-100);white-space:pre-wrap;word-break:break-word;margin-bottom:12px'],
  ['.sol-fotos', 'margin-bottom:12px'],
  ['.sol-fotos-rotulo', 'font-size:11.5px;color:var(--neutral-400);font-weight:600;text-transform:uppercase;letter-spacing:.04em;margin-bottom:6px'],
  ['.sol-fotos-tira', 'display:flex;gap:8px;flex-wrap:wrap'],
  ['.sol-foto', 'display:block;width:74px;height:74px;border-radius:8px;overflow:hidden;border:1px solid var(--neutral-200);background:var(--neutral-50)'],
  ['.sol-foto > img', 'width:100%;height:100%;object-fit:cover;display:block'],
  ['.solicitud-acciones', 'display:flex;gap:8px;flex-wrap:wrap'],
  ['.gs-marca', 'background:#fef9c3;border-radius:2px;padding:0 1px'],
  ['.gs-vacio', 'padding:20px;text-align:center;color:var(--neutral-400);font-size:13.5px'],
  ['.gs-seccion', 'padding:8px 12px 4px;font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--neutral-400)'],
  ['.gs-item', 'padding:9px 14px;cursor:pointer;transition:background .08s;border-radius:4px;margin:0 4px'],
  ['.gs-documento', 'display:flex;justify-content:space-between;align-items:center;gap:8px'],
  ['.gs-principal', 'font-size:13.5px;font-weight:600;color:var(--neutral-900)'],
  ['.gs-secundario', 'font-size:12.5px;color:var(--neutral-500);margin-left:6px'],
  ['.gs-derecha', 'display:flex;align-items:center;gap:8px;flex-shrink:0'],
  ['.gs-dinero', 'font-size:12.5px;font-weight:600'],
  ['.gs-cliente', 'display:flex;align-items:center;gap:10px'],
  ['.gs-iniciales', 'width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg, var(--green-500), #22d3ee);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:10px;color:var(--green-900);flex-shrink:0'],
  ['.gs-contacto', 'font-size:12px;color:var(--neutral-400)'],
  ['.gs-ayuda', 'padding:8px 14px;border-top:1px solid var(--neutral-100);font-size:11.5px;color:var(--neutral-400);text-align:center'],
];
const normal = (d) => d.split(';').map((x) => x.trim().replace(/\s*:\s*/, ':')).filter(Boolean).join(';');
const HOJA = [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1].trim(), dice: normal(m[2]) }));

test('SCRUM-1637o ① · cada estilo que iba en línea está en styles.css con el mismo valor', () => {
  for (const [selector, declaraciones] of REGLAS) {
    const dicen = HOJA.filter((r) => r.selector === selector).map((r) => r.dice);
    assert.ok(dicen.includes(declaraciones), `🔴 ${selector} no dice lo que decía su style en línea: ${JSON.stringify(dicen)}`);
  }
});

test('SCRUM-1637o ② · ni style ni on*= en línea, y las dos vistas pintan sus clases', () => {
  for (const [prefijo, js] of Object.entries(VISTAS)) {
    assert.deepEqual(js.split('\n').filter((l) => /style="|\son[a-z]{3,}="/.test(l)).map((l) => l.trim()), [], '🔴 con la política estricta, ni se pinta ni corre');
    const clases = new Set(REGLAS.flatMap(([s]) => [...s.matchAll(new RegExp(`\\.(${prefijo}-[\\w-]+)`, 'g'))].map((m) => m[1])));
    assert.ok(clases.size >= 12, `🔴 CIEGO: solo ${clases.size} clases ${prefijo}- que buscar`);
    assert.deepEqual([...clases].filter((c) => !new RegExp(`["'\\s]${c}["'\\s]`).test(js)), [], '🔴 la hoja viste clases que la vista ya no pone');
  }
});

test('SCRUM-1637o ③ · la fila del buscador se marca al pasar el ratón y se desmarca al salir', () => {
  const oyente = (evento) => new RegExp(`el\\.addEventListener\\('${evento}', \\(\\) => \\{ el\\.style\\.background = '([^']*)'; \\}\\);`).exec(VISTAS.gs)?.[1];
  assert.equal(oyente('mouseenter'), 'var(--neutral-50)', '🔴 pasar por encima ya no marca la fila');
  assert.equal(oyente('mouseleave'), '', '🔴 la fila se queda marcada al salir');
});
