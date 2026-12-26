// SCRUM-1637q · La ficha del Trabajo, Partes por valorar, «Trabajo nuevo» y el armazón (`api.js`, `app.js`) no meten estilos en
// línea: lo que decían vive en styles.css con el MISMO valor. Queda UNO a propósito: el ancho de la barra de cobrado (`api.js`),
// que es el dato, y nadie la pinta hoy.
//
// La igualdad en pantalla la mide `docs/master/evidencias/SCRUM-1637/banco-local-sin-estilos.mjs` (estados `trabajo-*`,
// `porvalorar-*`, `nuevo-*` y `armazon-*`); aquí se fija que las reglas y las clases no se separan.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { leerFuente } from './_guard-texto.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const leer = (f, ancla) => leerFuente(path.join(RAIZ, 'public/dashboard', f), { ancla });
const VISTAS = {
  trabf: leer('js/jobDetailView.js', 'openAlbEditorSheet'),
  pov: leer('js/parteOficinaView.js', 'renderPartesOficinaView'),
  tnm: leer('js/jobNuevoModal.js', 'abrirModalTrabajoNuevo'),
  pcobro: leer('js/api.js', 'function progressBar'),
  topbar: leer('js/app.js', 'pastdue-portal'),
};
const CSS = leer('css/styles.css', '.trabf-cargando');
const CLASES = { trabf: 18, pov: 10, tnm: 2, pcobro: 4, topbar: 1 };
const SE_QUEDA = ['<div class="progress-fill${partial}" style="width:${p}%"></div>'];

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/css/styles.css', de: '.trabf-voz-generar { width: 100%;', a: '.trabf-voz-generar { width: 90%;', cae: 'SCRUM-1637q ①' },
  { fichero: 'public/dashboard/css/styles.css', de: '#pastdue-portal { border: 1px solid #fecaca;', a: '#pastdue-portal { border: 0;', cae: 'SCRUM-1637q ①' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: '<div class="trabf-tipo-icono">', a: '<div style="font-size:20px">', cae: 'SCRUM-1637q ②' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: '<h2 class="pov-titulo">', a: '<h2>', cae: 'SCRUM-1637q ②' },
  { fichero: 'public/dashboard/js/jobNuevoModal.js', de: 'class="btn-primary tnm-crear"', a: 'class="btn-primary"', cae: 'SCRUM-1637q ②' },
  { fichero: 'public/dashboard/js/app.js', de: '<span class="topbar-rol">', a: '<span>', cae: 'SCRUM-1637q ②' },
];

// Lo que decía cada `style="…"`, leído en la SCRUM-1637p (fc4a8d818) antes de quitarlo.
const REGLAS = [
  ['.trabf-cargando', 'color:var(--muted);font-size:13px;margin:0'],
  ['.trabf-tipo-icono', 'font-size:20px;line-height:1'],
  ['.trabf-tipo-titulo', 'font-weight:700;color:var(--ink);font-size:14px;margin-top:6px'],
  ['.trabf-tipo-detalle', 'color:var(--muted);font-size:12px;margin-top:2px'],
  ['.trabf-consolidar-titulo', 'margin:0 0 6px;font-size:17px;color:var(--ink)'],
  ['.trabf-consolidar-cuenta', 'margin:0 0 4px;font-size:14px;color:var(--body,#3f4a45)'],
  ['.trabf-consolidar-porque', 'margin:0 0 12px;font-size:13px;color:var(--muted)'],
  ['.trabf-consolidar-lista', 'margin:0 0 16px;padding-left:18px;font-size:14px;color:var(--ink)'],
  ['.modal-overlay .modal.trabf-voz', 'max-width:520px'],
  ['.trabf-voz-entradilla', 'font-size:13px;color:var(--muted);margin:0 0 10px'],
  ['.trabf-voz-texto', 'width:100%;resize:vertical'],
  ['.trabf-voz-generar', 'width:100%;margin-top:10px;min-height:44px'],
  ['.trabf-voz-error', 'margin-top:10px'],
  ['.trabf-voz-propuesta', 'margin-top:12px'],
  ['.trabf-voz-concepto', 'font-weight:600;color:var(--ink)'],
  ['.trabf-voz-detalle', 'color:var(--muted);font-size:13px'],
  ['.trabf-entregado-concepto', 'font-weight:600'],
  ['.trabf-entregado-cuenta', 'font-size:12px;color:var(--muted)'],
  ['.pov-pantalla', 'max-width:960px'],
  ['.pov-pantalla > .customers-card', 'margin-bottom:16px'],
  ['.pov-titulo', 'margin:0 0 4px;font-size:18px;font-weight:700;color:var(--ink)'],
  ['.pov-subtitulo', 'margin:0;font-size:13px;color:var(--muted)'],
  ['.pov-detalle', 'margin-top:16px'],
  ['.pov-fila-numero', 'display:block;font-weight:700;color:var(--ink)'],
  ['.pov-fila-obra', 'display:block;font-size:12.5px;color:var(--muted)'],
  ['.pov-fila-lineas', 'font-size:12.5px;color:var(--muted)'],
  ['.pov-parte-numero', 'font-weight:700;font-size:16px;color:var(--ink)'],
  ['.pov-parte-obra', 'font-size:12.5px;color:var(--muted)'],
  ['.pov-parte-total', 'font-weight:700;font-size:18px;color:var(--ink)'],
  ['.modal-overlay .modal.tnm-modal', 'max-width:480px'],
  ['.tnm-crear', 'width:100%;margin-top:8px'],
  ['.pcobro-rotulo', 'display:flex;justify-content:space-between;align-items:baseline;font-size:12px;margin-bottom:5px'],
  ['.pcobro-texto', 'color:var(--muted)'],
  ['.pcobro-importe', 'color:var(--ink);font-weight:700;font-variant-numeric:tabular-nums'],
  ['.pcobro-porcentaje', 'color:var(--muted);font-variant-numeric:tabular-nums'],
  ['#pastdue-portal', 'border:1px solid #fecaca;background:#fff;color:#991b1b;border-radius:999px;padding:6px 14px;font-weight:700;cursor:pointer'],
  ['.topbar-rol', 'font-size:11px;font-weight:600;padding:2px 8px;border-radius:99px;background:var(--neutral-100);color:var(--neutral-500);margin-right:8px'],
  // Los cuatro campos de «Trabajo nuevo» llevaban este ancho y esta regla ya se lo daba.
  ['.field input,\n.field textarea,\n.field select', 'width:100%;min-width:0'],
];
const normal = (d) => d.split(';').map((x) => x.trim().replace(/\s*:\s*/, ':')).filter(Boolean).join(';');
const HOJA = [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1].trim(), dice: normal(m[2]) }));

test('SCRUM-1637q ① · cada estilo que iba en línea está en styles.css con el mismo valor', () => {
  for (const [selector, declaraciones] of REGLAS) {
    const dicen = HOJA.filter((r) => r.selector === selector).map((r) => r.dice);
    assert.ok(dicen.includes(declaraciones), `🔴 ${selector} no dice lo que decía su style en línea: ${JSON.stringify(dicen)}`);
  }
});

test('SCRUM-1637q ② · sin estilos en línea (salvo el ancho de la barra), y las cinco piezas pintan sus clases', () => {
  for (const [prefijo, js] of Object.entries(VISTAS)) {
    const enLinea = js.split('\n').filter((l) => /style=\\?"|\son[a-z]{3,}="/.test(l)).map((l) => l.trim());
    assert.deepEqual(enLinea, prefijo === 'pcobro' ? SE_QUEDA : [], '🔴 con la política estricta, ni se pinta ni corre');
    const clases = new Set(REGLAS.flatMap(([s]) => [...s.matchAll(new RegExp(`\\.(${prefijo}-[\\w-]+)`, 'g'))].map((m) => m[1])));
    assert.equal(clases.size, CLASES[prefijo], `🔴 CIEGO: ${clases.size} clases ${prefijo}- que buscar`);
    assert.deepEqual([...clases].filter((c) => !new RegExp(`["'\\s]${c}["'\\s]`).test(js)), [], '🔴 la hoja viste clases que la vista ya no pone');
  }
});
