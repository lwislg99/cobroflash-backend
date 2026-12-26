// SCRUM-1762ab · un aviso flotante largo aprovecha el ancho de la pantalla.
//
// La pila iba en `left:50%`: a lo que no tiene ancho puesto, el navegador le da como mucho lo que queda a su derecha, la mitad. A 390 px un
// aviso de 106 letras medía 195 × 237. Aquí se mira la geometría que lo arregla; el tamaño, medido en navegador, en SCRUM-1762.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard } from './_banco-vistas.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/api.js', de: 'left:16px; right:16px;', a: 'left:50%; transform:translateX(-50%);', cae: 'SCRUM-1762ab ⑭' },
  { fichero: 'public/dashboard/js/api.js', de: 'max-width:min(100%,480px);', a: 'max-width:100%;', cae: 'SCRUM-1762ab ⑭' },
  { fichero: 'public/dashboard/js/api.js', de: 'align-items:center; pointer-events:none;', a: 'align-items:center;', cae: 'SCRUM-1762ab ⑭' },
];

test('SCRUM-1762ab ⑭ · la pila va de lado a lado con 16 px, sus avisos no pasan de 480 y ella no se come los clics', () => {
  const b = cargarDashboard(path.resolve(import.meta.dirname, '..'));
  b.ctx.showToast('No se pudo guardar el cambio. Comprueba la conexión y vuelve a intentarlo.', 'error');
  const pila = b.ctx.document.getElementById('yaqu-toasts');
  assert.equal(pila.children.length, 1, '🔴 CIEGO: no ha salido el aviso');
  const de = (n) => String(n.style.cssText).replace(/\s+/g, '');
  assert.match(de(pila), /;left:16px;right:16px;/, '🔴 los avisos vuelven a tener media pantalla');
  assert.doesNotMatch(de(pila), /transform|50%/);
  assert.match(de(pila), /align-items:center;pointer-events:none;/, '🔴 a lo ancho, la pila taparía lo que tiene detrás');
  assert.match(de(pila.children[0]), /max-width:min\(100%,480px\);/);
});
