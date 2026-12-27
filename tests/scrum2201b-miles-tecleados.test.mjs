// tests/scrum2201b-miles-tecleados.test.mjs — SCRUM-2201 (b)
//
// «1.234,56» TECLEADO LETRA A LETRA ES 1234,56, en español y en inglés. El primer punto entraba como
// decimal y se guardaba 1,23456. Al llegar el otro separador ya no hay duda de que lo de antes eran miles.
//
// Se ejecuta el `api.js` de verdad contra una casilla de mentira que hace lo que se midió en Chrome: un
// separador como mucho, y en inglés la coma no entra.
//
// 🔴 LO QUE NO PRUEBA: un navegador. El cursor, deshacer y el guardado en base se midieron aparte:
// `docs/master/SCRUM-2201.md`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const API = fs.readFileSync(path.join(RAIZ, 'public/dashboard/js/api.js'), 'utf8');

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Los miles se vuelven a leer como decimal.
    fichero: 'public/dashboard/js/api.js',
    de: 'if (miles) {',
    a: 'if (false) {',
    cae: 'SCRUM-2201b · tecleado con miles, en los dos estilos y en los dos idiomas, es el mismo número',
  },
  {
    // Cualquier grupo de cifras pasa por miles.
    fichero: 'public/dashboard/js/api.js',
    de: 'if (!miles.test(escrito.texto)) return null;',
    a: '',
    cae: 'SCRUM-2201b · lo que no son miles, o no está claro, se queda como estaba',
  },
  {
    // Mover el cursor con el teclado ya no borra el apunte.
    fichero: 'public/dashboard/js/api.js',
    de: "if (e.ctrlKey || e.metaKey || /^(Arrow|Home|End|Page|Delete|Tab|Enter|Escape)/.test(e.key || '')) olvidar();",
    a: '',
    cae: 'SCRUM-2201b · si se deja de escribir seguido y por el final, no se adivina',
  },
  {
    // Ni con el ratón, ni al salir y volver.
    fichero: 'public/dashboard/js/api.js',
    de: "for (const tipo of ['pointerdown', 'focusin', 'select', 'compositionstart']) document.addEventListener(tipo, olvidar, true);",
    a: '',
    cae: 'SCRUM-2201b · si se deja de escribir seguido y por el final, no se adivina',
  },
  {
    // Se machaca lo que la pantalla haya puesto por su cuenta.
    fichero: 'public/dashboard/js/api.js',
    de: "return el.value === `${primero}.${resto.join('')}` ? primero + resto.join('') : null;",
    a: "return primero + resto.join('');",
    cae: 'SCRUM-2201b · si la casilla ya no dice lo que se tecleó, no se toca',
  },
  {
    // Borrar una cifra y seguir vuelve a dar 1,23456.
    fichero: 'public/dashboard/js/api.js',
    de: "else if (e.inputType === 'deleteContentBackward') escrito.texto = escrito.texto.slice(0, -1);",
    a: '',
    cae: 'SCRUM-2201b · corregir la última cifra y seguir no lo estropea',
  },
  {
    // Los enteros empiezan a admitir decimales por esta puerta.
    fichero: 'public/dashboard/js/api.js',
    de: "/^[.,]$/.test(e.data || '') && admiteDecimales(e.target) ?",
    a: "/^[.,]$/.test(e.data || '') ?",
    cae: 'SCRUM-2201b · las casillas de enteros siguen como estaban',
  },
];

/** Una casilla de número, vacía y con el foco, en un navegador de mentira con ese idioma. */
function casilla(idioma, inputmode = '') {
  const oyentes = {};
  let visto = '';
  let todo = false; // ¿está seleccionado el contenido entero?
  const el = {
    tagName: 'INPUT', type: 'number',
    get value() { return visto.replace(',', '.').replace(/\.$/, ''); },
    set value(v) { visto = String(v); },
    matches: (lista) => Boolean(inputmode) && lista.includes(`[inputmode="${inputmode}"]`),
    select() { todo = true; lanzar('select', {}); },
  };
  function lanzar(tipo, e) { for (const fn of oyentes[tipo] || []) fn({ target: el, ...e }); }
  function poner(texto) {
    if (todo) visto = '';
    todo = false;
    for (const x of texto) {
      if (x === ',' && idioma !== 'es-ES') continue;
      if (/[.,]/.test(x) && /[.,]/.test(visto)) continue;
      visto += x;
    }
  }
  function editar(inputType, data, hacer) {
    let cancelado = false;
    lanzar('beforeinput', { inputType, data, cancelable: true, preventDefault() { cancelado = true; } });
    if (cancelado) return;
    hacer();
    lanzar('input', { inputType, data });
  }
  const document = {
    addEventListener(tipo, fn) { (oyentes[tipo] = oyentes[tipo] || []).push(fn); },
    execCommand(orden, _ui, texto) {
      assert.equal(orden, 'insertText', 'SUELO: orden de edición que este banco no conoce');
      editar('insertText', texto, () => poner(texto));
      return true;
    },
  };
  vm.runInNewContext(API, {
    window: {}, document, console, setTimeout, clearTimeout, URLSearchParams,
    Intl: { NumberFormat: (...a) => new Intl.NumberFormat(...(a.length ? a : [idioma])) },
  });
  assert.ok(oyentes.beforeinput, 'SUELO: `api.js` no escucha lo que se escribe');
  const c = {
    el, lanzar,
    teclear(t) { for (const x of t) { lanzar('keydown', { key: x }); editar('insertText', x, () => poner(x)); } return c; },
    borrar() { lanzar('keydown', { key: 'Backspace' }); editar('deleteContentBackward', null, () => { visto = visto.slice(0, -1); }); return c; },
  };
  return c;
}
const IDIOMAS = ['en-US', 'es-ES'];
const teclear = (idioma, t, modo) => casilla(idioma, modo).teclear(t).el.value;

test('SCRUM-2201b · tecleado con miles, en los dos estilos y en los dos idiomas, es el mismo número', () => {
  for (const idioma of IDIOMAS) {
    for (const [t, sale] of [
      ['1.234,56', '1234.56'], ['1,234.56', '1234.56'], ['12.345,6', '12345.6'],
      ['1.234.567,89', '1234567.89'], ['1,234,567.89', '1234567.89'],
    ]) assert.equal(teclear(idioma, t), sale, `🔴 ${idioma}, teclear «${t}»`);
  }
});

test('SCRUM-2201b · lo que no son miles, o no está claro, se queda como estaba', () => {
  for (const idioma of IDIOMAS) {
    for (const [t, sale] of [
      ['1.234', '1.234'], ['1,234', '1.234'], ['12,50', '12.50'], ['12.50', '12.50'], ['1234,56', '1234.56'],
      ['1.234.567', '1.234567'], ['0.123,4', '0.1234'], ['1.23,4', '1.234'], ['1234.567,8', '1234.5678'],
    ]) assert.equal(teclear(idioma, t), sale, `🔴 ${idioma}, teclear «${t}»`);
  }
});

test('SCRUM-2201b · corregir la última cifra y seguir no lo estropea', () => {
  for (const idioma of IDIOMAS) assert.equal(casilla(idioma).teclear('1.235').borrar().teclear('4,56').el.value, '1234.56');
});

test('SCRUM-2201b · si se deja de escribir seguido y por el final, no se adivina', () => {
  // El cursor puede estar en cualquier sitio: la casilla se queda con lo que ya hacía.
  const gestos = [
    ['keydown', { key: 'ArrowLeft' }], ['keydown', { key: 'Home' }], ['keydown', { key: 'z', ctrlKey: true }],
    ['pointerdown', {}], ['focusin', {}], ['select', {}],
  ];
  for (const idioma of IDIOMAS) {
    for (const [tipo, e] of gestos) {
      const c = casilla(idioma).teclear('1.234');
      c.lanzar(tipo, e);
      assert.equal(c.teclear(',5').el.value, '1.2345', `🔴 ${idioma}, tras ${tipo} ${e.key || ''}`);
    }
  }
});

test('SCRUM-2201b · si la casilla ya no dice lo que se tecleó, no se toca', () => {
  for (const idioma of IDIOMAS) {
    const c = casilla(idioma).teclear('1.234');
    c.el.value = '9.5';
    assert.equal(c.teclear(',').el.value, '9.5', '🔴 se machaca lo que ha puesto la pantalla');
  }
});

test('SCRUM-2201b · las casillas de enteros siguen como estaban', () => {
  for (const idioma of IDIOMAS) assert.equal(teclear(idioma, '1.234,5', 'numeric'), '1.2345');
});
