// SCRUM-1637k · en el móvil, las tablas que se apilan (Clientes, Proveedores) enseñan líneas grises mientras cargan.
//
// La celda apilada no tenía ancho y el hueco va en %: medía 0 y se veía una tarjeta vacía. Lo que se ve lo mide en navegador
// docs/master/evidencias/SCRUM-1637/banco-local-sin-estilos.mjs (estados `cargando-*`); aquí se fija lo que lo sostiene.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { leerFuente } from './_guard-texto.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const CSS = leerFuente(path.join(RAIZ, 'public/dashboard/css/styles.css'), { ancla: '.table--stack-mobile tr.skeleton-row' });
const API = leerFuente(path.join(RAIZ, 'public/dashboard/js/api.js'), { ancla: 'function uiSkeletonRows' });

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/css/styles.css', de: '  .table--stack-mobile tr.skeleton-row > td { width: 100%; }\n', a: '', cae: 'SCRUM-1637k ①' },
  { fichero: 'public/dashboard/css/styles.css', de: 'tr.skeleton-row > td:nth-child(n + 4) { display: none; }', a: 'tr.skeleton-row > td:nth-child(n + 1) { display: none; }', cae: 'SCRUM-1637k ①' },
  { fichero: 'public/dashboard/js/api.js', de: '<tr class="skeleton-row" aria-hidden="true">', a: '<tr aria-hidden="true">', cae: 'SCRUM-1637k ②' },
];

const reglas = (selector) => [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].trim() === selector).map((m) => m[2].trim());

test('SCRUM-1637k ① · la celda de carga ocupa el renglón y se ven tres', () => {
  assert.deepEqual(reglas('.table--stack-mobile tr.skeleton-row > td'), ['width: 100%;'], '🔴 sin ancho en la celda, el hueco gris mide 0 y la tarjeta sale vacía');
  assert.deepEqual(reglas('.table--stack-mobile tr.skeleton-row > td:nth-child(n + 4)'), ['display: none;'], '🔴 se esconden de más o de menos');
});

test('SCRUM-1637k ② · la fila de carga sigue llevando la clase que la hoja viste', () => {
  assert.ok(API.includes('<tr class="skeleton-row" aria-hidden="true">'), '🔴 la hoja viste una fila que `uiSkeletonRows` ya no pone');
});
