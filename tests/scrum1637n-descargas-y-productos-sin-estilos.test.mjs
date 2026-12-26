// SCRUM-1637n · «Descargar datos» (`exportView.js`) y Productos (`productsView.js`) no meten estilos en línea: lo que decían
// vive en styles.css con el MISMO valor.
//
// La igualdad en pantalla la mide `docs/master/evidencias/SCRUM-1637/banco-local-sin-estilos.mjs` (estados `descargas-*` y
// `productos-*`); aquí se fija que las reglas y las clases no se separan.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { leerFuente } from './_guard-texto.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const leer = (f, ancla) => leerFuente(path.join(RAIZ, 'public/dashboard', f), { ancla });
const VISTAS = { desc: leer('js/exportView.js', 'EXPORT_DATASETS'), prod: leer('js/productsView.js', 'function pedirOficio') };
const CSS = leer('css/styles.css', '.desc-titulo');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/css/styles.css', de: '.desc-texto.desc-texto--con-boton { margin-bottom: 12px; }', a: '.desc-texto.desc-texto--con-boton { margin-bottom: 10px; }', cae: 'SCRUM-1637n ①' },
  { fichero: 'public/dashboard/css/styles.css', de: '.table th.prod-col-nombre { min-width: 220px; }', a: '.table th.prod-col-nombre { width: 220px; }', cae: 'SCRUM-1637n ①' },
  { fichero: 'public/dashboard/js/exportView.js', de: '<div id="export-datasets" class="desc-datos">', a: '<div id="export-datasets">', cae: 'SCRUM-1637n ②' },
  { fichero: 'public/dashboard/js/productsView.js', de: '<div class="prod-nombre">', a: '<div style="font-weight:600">', cae: 'SCRUM-1637n ②' },
];

// Lo que decía cada `style="…"`, leído en la SCRUM-1637m (f364e4c25) antes de quitarlo.
const REGLAS = [
  ['.descargas', 'max-width:860px'],
  ['.descargas > .desc-tarjeta-arriba', 'margin-bottom:16px'],
  ['.descargas > .desc-tarjeta-abajo', 'margin-top:16px'],
  ['.desc-titulo', 'margin:0 0 4px;font-size:18px;font-weight:700;color:var(--ink)'],
  ['.desc-titulo.desc-titulo--menor', 'font-size:16px'],
  ['.desc-texto', 'margin:0;font-size:13px;color:var(--muted)'],
  ['.desc-texto.desc-texto--con-boton', 'margin-bottom:12px'],
  ['.desc-rotulo', 'font-size:12px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--muted);margin-bottom:10px'],
  ['.desc-datos', 'display:grid;grid-template-columns:repeat(auto-fit, minmax(240px, 1fr));gap:10px'],
  ['.desc-datos .export-ds', 'margin-top:3px;flex:none'],
  ['.desc-dato', 'font-weight:600'],
  ['.desc-dato-nota', 'color:var(--neutral-400);font-size:12px'],
  ['.desc-ayuda', 'margin:12px 0 0;font-size:12px;color:var(--neutral-400)'],
  ['.desc-info', 'margin:12px 0 0;font-size:12px;color:var(--muted)'],
  ['.desc-periodo', 'display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end'],
  ['.desc-periodo .desc-etiqueta', 'display:block;font-size:12px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--muted);margin-bottom:4px'],
  ['.desc-periodo .input', 'width:auto'],
  ['.modal-overlay .modal.prod-modal', 'max-width:560px'],
  ['.prod-modal > .modal-body', 'gap:12px'],
  ['.prod-botones', 'display:flex;gap:8px;justify-content:flex-end;margin-top:10px'],
  ['.table th.prod-col-id', 'width:60px'],
  ['.table th.prod-col-nombre', 'min-width:220px'],
  ['.table th.prod-col-proveedor', 'width:160px'],
  ['.table th.prod-col-importe', 'width:140px;text-align:right'],
  ['.table th.prod-col-iva', 'width:90px'],
  ['.table th.prod-col-activo', 'width:110px'],
  ['.table th.prod-col-acciones', 'width:210px'],
  ['.table td.prod-importe', 'text-align:right'],
  ['.prod-nombre', 'font-weight:600'],
  ['.prod-descripcion', 'font-size:12px;color:var(--muted)'],
  ['.prod-vacio-botones', 'display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:14px'],
  ['.prod-vacio-nota', 'font-size:12px;color:var(--muted);margin-top:8px'],
  ['.prod-oficio-etiqueta', 'font-size:13px;font-weight:600;display:block;margin-bottom:6px'],
  ['#products-trade-select', 'width:100%;padding:11px 13px;border:1px solid var(--line, #cdd2cb);border-radius:9px;font-size:14px;background:#fff'],
  ['.prod-oficio-nota', 'font-size:12px;color:var(--muted);margin:10px 0 12px;line-height:1.45'],
  ['#products-trade-ok', 'width:100%'],
];
const normal = (d) => d.split(';').map((x) => x.trim().replace(/\s*:\s*/, ':')).filter(Boolean).join(';');
const HOJA = [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1].trim(), dice: normal(m[2]) }));

test('SCRUM-1637n ① · cada estilo que iba en línea está en styles.css con el mismo valor', () => {
  for (const [selector, declaraciones] of REGLAS) {
    const dicen = HOJA.filter((r) => r.selector === selector).map((r) => r.dice);
    assert.ok(dicen.includes(declaraciones), `🔴 ${selector} no dice lo que decía su style en línea: ${JSON.stringify(dicen)}`);
  }
});

test('SCRUM-1637n ② · ninguna de las dos vistas lleva un style en línea y las dos pintan sus clases', () => {
  for (const [prefijo, js] of Object.entries(VISTAS)) {
    // El único `style="` que queda es una cita en un comentario HTML («style="min-height:44px"», SCRUM-384).
    assert.deepEqual(js.split('\n').filter((l) => /[^«]style="/.test(l)).map((l) => l.trim()), [], '🔴 la política estricta no lo pinta');
    const clases = new Set(REGLAS.flatMap(([s]) => [...s.matchAll(new RegExp(`\\.(${prefijo}-[\\w-]+)`, 'g'))].map((m) => m[1])));
    assert.ok(clases.size >= 12, `🔴 CIEGO: solo ${clases.size} clases ${prefijo}- que buscar`);
    assert.deepEqual([...clases].filter((c) => !new RegExp(`["'\\s]${c}["'\\s]`).test(js)), [], '🔴 la hoja viste clases que la vista ya no pone');
  }
});
