// tests/scrum1545g-total-con-fondo.test.mjs — SCRUM-1545
//
// Dos defectos del editor de presupuesto vistos por la S3 a 390:
//   ① «Total presupuesto» se queda fijo abajo SIN fondo, y lo que pasa por detrás se lee encima de la cifra.
//   ② `setAlert` solo ponía clase a «success» y «error»: el aviso de «guardada sin el plan de cobro» y el de «Borrador
//      restaurado» salían sin color. Se comprueba el camino entero: tipo que se pide → clase que se pone → regla que existe.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const RAIZ = path.resolve(import.meta.dirname, '..');
const css = fs.readFileSync(path.join(RAIZ, 'public/dashboard/css/styles.css'), 'utf8').replaceAll('\r\n', '\n');
const vista = fs.readFileSync(path.join(RAIZ, 'public/dashboard/js/quotesView.js'), 'utf8').replaceAll('\r\n', '\n');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/css/styles.css', de: '    background: var(--surface);   /* SCRUM-1545g */\n', a: '', cae: 'SCRUM-1545 · 🔴 el total fijo del móvil lleva fondo y borde, y en ordenador no cambia' },
  { fichero: 'public/dashboard/js/quotesView.js', de: "if (['success', 'error', 'warning', 'info'].includes(type))", a: "if (['success', 'error'].includes(type))", cae: 'SCRUM-1545 · 🔴 cada aviso del editor sale con un color que existe' },
  { fichero: 'public/dashboard/js/quotesView.js', de: "setAlert('warning', `Plantilla", a: "setAlert('aviso', `Plantilla", cae: 'SCRUM-1545 · 🔴 cada aviso del editor sale con un color que existe' },
];

test('SCRUM-1545 · 🔴 el total fijo del móvil lleva fondo y borde, y en ordenador no cambia', () => {
  const enMovil = [...css.matchAll(/@media \(max-width: 767px\) \{\n([\s\S]*?)\n\}/g)]
    .flatMap((m) => [...m[1].matchAll(/^ {2}\.quote-total-kpi \{([^}]*)\}/gm)]).map((m) => m[1]);
  assert.equal(enMovil.length, 1, `🔴 CIEGO: espero UNA regla del total en móvil y hay ${enMovil.length}`);
  assert.match(enMovil[0], /position: sticky/, '🔴 CIEGO: no es la regla que lo deja fijo');
  assert.match(enMovil[0], /background: var\(--surface\)/, '🔴 fijo y sin fondo: lo de detrás se lee encima de la cifra');
  assert.match(enMovil[0], /border: 1px solid var\(--border\)/, '🔴 sin borde no se distingue de la tarjeta, que también es blanca');
  const base = [...css.matchAll(/^\.quote-total-kpi \{([^}]*)\}/gm)].map((m) => m[1].trim());
  assert.deepEqual(base, ['display: block;'], '🔴 el total cambia también fuera del móvil');
});

test('SCRUM-1545 · 🔴 cada aviso del editor sale con un color que existe', () => {
  const tipos = [...new Set([...vista.matchAll(/\bsetAlert\(\s*['"](\w+)['"]/g)].map((m) => m[1]))];
  assert.ok(tipos.length >= 3, `🔴 CIEGO: solo encuentro ${tipos.length} tipos de aviso en el editor`);
  const cuerpo = vista.match(/^ {2}function setAlert\(type, msg\) \{\n([\s\S]*?)\n {2}\}/m);
  assert.ok(cuerpo, '🔴 CIEGO: no encuentro `setAlert` en el editor');
  const poner = new Function('alertBox', 'type', 'msg', cuerpo[1]);
  for (const tipo of tipos) {
    const caja = { style: {}, className: '', classList: { add(c) { caja.className += ' ' + c; } } };
    poner(caja, tipo, 'texto');
    assert.equal(caja.className, 'alert ' + tipo, `🔴 un aviso «${tipo}» se queda sin su clase: sale sin color`);
    assert.match(css, new RegExp(`^\\.alert\\.${tipo}\\b`, 'm'), `🔴 no hay regla \`.alert.${tipo}\` en styles.css`);
  }
});
