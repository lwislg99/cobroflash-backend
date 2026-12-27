// tests/scrum2201e-select-tardio.test.mjs — SCRUM-2201 (e)
//
// EL AVISO DE SELECCIÓN DE CHROME LLEGA TARDE. Se selecciona un valor, se empieza a teclear «1.234,56» en
// el acto, y el `select` llega después de la primera cifra: borraba el apunte y salía 1,23456. El aviso trae
// la hora de cuando se seleccionó, y con eso se sabe si va con lo que se está escribiendo o es de antes.
//
// Se ejecuta el `api.js` de verdad con un documento de mentira y un reloj a mano.
//
// 🔴 LO QUE NO PRUEBA: un navegador. Se midió aparte: `docs/master/SCRUM-2201.md`.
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
    // El aviso de antes vuelve a borrar lo que se acaba de teclear.
    fichero: 'public/dashboard/js/api.js',
    de: "if (e && e.type === 'select' && e.timeStamp < escrito.desde) return;",
    a: '',
    cae: 'SCRUM-2201e · la selección de antes, aunque avise tarde, no estropea los miles',
  },
  {
    // Ninguna selección borra ya el apunte.
    fichero: 'public/dashboard/js/api.js',
    de: "if (e && e.type === 'select' && e.timeStamp < escrito.desde) return;",
    a: "if (e && e.type === 'select') return;",
    cae: 'SCRUM-2201e · seleccionar a mitad de escribir sigue sin adivinar',
  },
  {
    // Una selección que aún no ha avisado se toma por escribir por el final.
    fichero: 'public/dashboard/js/api.js',
    de: "if (typeof document.getSelection === 'function' && String(document.getSelection())) return null;",
    a: '',
    cae: 'SCRUM-2201e · con algo seleccionado que todavía no ha avisado, tampoco se adivina',
  },
];

/** Una casilla de número en un Chrome de mentira: la selección es inmediata y su aviso se entrega cuando diga la prueba. */
function casilla(idioma, valor = '') {
  const oyentes = {};
  let reloj = 0;
  let visto = valor;
  let seleccionado = false;
  const el = {
    tagName: 'INPUT', type: 'number',
    get value() { return visto.replace(',', '.').replace(/\.$/, ''); },
    matches: () => false,
    select() { seleccionado = true; },
  };
  const lanzar = (type, e = {}) => {
    const ev = { type, target: el, timeStamp: ++reloj, ...e };
    for (const fn of oyentes[type] || []) fn(ev);
  };
  function entra(data) {
    let cancelado = false;
    lanzar('beforeinput', { inputType: 'insertText', data, cancelable: true, preventDefault() { cancelado = true; } });
    if (cancelado) return true;
    if (seleccionado) visto = '';
    seleccionado = false;
    for (const x of data) {
      if (x === ',' && idioma !== 'es-ES') continue;
      if (/[.,]/.test(x) && /[.,]/.test(visto)) continue;
      visto += x;
    }
    lanzar('input', { inputType: 'insertText', data });
    return true;
  }
  vm.runInNewContext(API, {
    window: {}, console, setTimeout, clearTimeout, URLSearchParams,
    document: {
      addEventListener(tipo, fn) { (oyentes[tipo] = oyentes[tipo] || []).push(fn); },
      getSelection: () => ({ toString: () => (seleccionado ? visto : '') }),
      execCommand: (_orden, _ui, texto) => entra(texto),
    },
    Intl: { NumberFormat: (...a) => new Intl.NumberFormat(...(a.length ? a : [idioma])) },
  });
  assert.ok(oyentes.select, 'SUELO: `api.js` ya no escucha la selección');
  return {
    el,
    /** Selecciona todo y devuelve cómo entregar su aviso, con la hora de AHORA. */
    seleccionar() { el.select(); const timeStamp = ++reloj; return () => lanzar('select', { timeStamp }); },
    soltar() { seleccionado = false; },
    teclear(t) { for (const x of t) { lanzar('keydown', { key: x }); entra(x); } },
  };
}
const IDIOMAS = ['en-US', 'es-ES'];

test('SCRUM-2201e · la selección de antes, aunque avise tarde, no estropea los miles', () => {
  for (const idioma of IDIOMAS) {
    // El aviso puede caer entre dos teclas cualesquiera.
    for (let k = 0; k <= '1.234'.length; k++) {
      const c = casilla(idioma, '99');
      const avisar = c.seleccionar();
      c.teclear('1.234'.slice(0, k));
      avisar();
      c.teclear('1.234,56'.slice(k));
      assert.equal(c.el.value, '1234.56', `🔴 ${idioma}, el aviso llega tras ${k} teclas`);
    }
  }
});

test('SCRUM-2201e · seleccionar a mitad de escribir sigue sin adivinar', () => {
  for (const idioma of IDIOMAS) {
    // Se selecciona y se suelta: el cursor puede haber quedado en cualquier sitio.
    const c = casilla(idioma);
    c.teclear('1.234');
    const avisar = c.seleccionar();
    avisar();
    c.soltar();
    c.teclear(',5');
    assert.equal(c.el.value, '1.2345', `🔴 ${idioma}: adivina después de una selección`);
  }
});

test('SCRUM-2201e · con algo seleccionado que todavía no ha avisado, tampoco se adivina', () => {
  for (const idioma of IDIOMAS) {
    const c = casilla(idioma);
    c.teclear('1.234');
    c.seleccionar();
    c.teclear(',5');
    assert.equal(c.el.value, '.5', `🔴 ${idioma}: lo seleccionado se sustituye, no son miles`);
  }
});
