// SCRUM-1535e · en la ficha del trabajo, a ancho de tableta, la pregunta de la factura, el aviso de «solo para administradores» y los
// botones se leen sin correr la tabla de lado.
//
// Medido a 768: tabla de 520 px en una tarjeta de 386; a 769, en 115. Lo que manda es el ancho de la tarjeta, no el de la ventana. Aquí se
// miran las reglas; que se vea entero de 390 a 1680, medido en navegador (docs/master/SCRUM-1535.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { leerFuente } from './_guard-texto.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/css/styles.css', de: '{ container: tabla-del-trabajo / inline-size; }', a: '{ }', cae: 'SCRUM-1535e · en la ficha' },
  { fichero: 'public/dashboard/css/styles.css', de: '@container tabla-del-trabajo (max-width: 624px)', a: '@container tabla-del-trabajo (max-width: 380px)', cae: 'SCRUM-1535e · en la ficha' },
  { fichero: 'public/dashboard/css/styles.css', de: '.table-scroll > .table--cards-mobile { display: block; min-width: 0; }', a: '.table-scroll > .table--cards-mobile { display: block; }', cae: 'SCRUM-1535e · en la ficha' },
  { fichero: 'public/dashboard/css/styles.css', de: '"id id" "date date" "status status" "actions actions"', a: '"id id" "date status" "actions actions" "actions actions"', cae: 'SCRUM-1535e · en la ficha' },
  { fichero: 'public/dashboard/css/styles.css', de: '@media (min-width: 769px) and (max-width: 1000px) {\n  .detail-page--trabajo .detail-cuerpo--con-rail { grid-template-columns: minmax(0, 1fr); }', a: '@media (min-width: 900px) and (max-width: 1000px) {\n  .detail-page--trabajo .detail-cuerpo--con-rail { grid-template-columns: minmax(0, 1fr); }', cae: 'SCRUM-1535e · en la ficha' },
];

/** El cuerpo de la regla-arroba que empieza por `cabecera`, contando llaves. */
function bloque(css, cabecera) {
  const i = css.indexOf(`${cabecera} {`);
  if (i < 0) return '';
  let hondo = 0;
  for (let k = css.indexOf('{', i); k < css.length; k++) {
    if (css[k] === '{') hondo += 1;
    if (css[k] === '}' && --hondo === 0) return css.slice(i, k);
  }
  return '';
}

test('SCRUM-1535e · en la ficha del trabajo, si la tabla no cabe en su tarjeta, las filas se apilan y no hay que correrla', () => {
  const css = leerFuente(path.join(RAIZ, 'public/dashboard/css/styles.css'), { ancla: '[data-parte-emision-confirmar]' }).replace(/\s+/g, ' ');
  assert.ok(css.includes('.table-scroll .table { min-width: 520px; }'), '🔴 CIEGO: la tabla ya no tiene ancho mínimo');
  assert.ok(css.includes('.detail-page--trabajo .detail-section > .table-scroll:has(> .table--cards-mobile) { container: tabla-del-trabajo / inline-size; }'), '🔴 nadie mide la tarjeta: la regla de abajo no se aplica nunca');
  const estrecha = bloque(css, '@container tabla-del-trabajo (max-width: 624px)');
  assert.ok(estrecha, '🔴 falta el tramo: la tabla necesita unos 620 px y por debajo se corta');
  assert.ok(estrecha.includes('.table-scroll > .table--cards-mobile { display: block; min-width: 0; }'), '🔴 la tabla sigue pidiendo 520 px');
  const abierta = 'tbody tr:has([data-parte-emision-confirmar]:not([hidden]), [data-parte-cambiado])';
  assert.ok(estrecha.includes(`${abierta} { grid-template-areas: "id id" "date date" "status status" "actions actions"; }`), '🔴 la pregunta comparte renglón con la fecha');
  assert.ok(bloque(css, '@media (min-width: 769px) and (max-width: 1000px)').includes('.detail-page--trabajo .detail-cuerpo--con-rail { grid-template-columns: minmax(0, 1fr); }'), '🔴 con el menú y el rail a los lados, a 769 la tarjeta mide 115 px');
});
