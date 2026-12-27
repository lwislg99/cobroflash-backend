// SCRUM-1535c · en la hoja de ejemplo (Ajustes › Marca), el logo cabe en su caja con cualquier forma.
//
// Medido por QA: un logo de 400×400 ocupaba 110×110 en una caja de 110×40 y tapaba «Emisor». La hoja pide `height: 100%`, pero
// `.view-container img { height: auto }` pesa más. Aquí se resuelve qué regla gana. Que la caja sea la del PDF lo miran scrum1896 y scrum1921.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { leerFuente } from './_guard-texto.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/css/styles.css', de: '.logo-doc__caja > .logo-doc__img { height: 100%; }', a: '', cae: 'SCRUM-1535c ⑩' },
  { fichero: 'public/dashboard/css/styles.css', de: '.logo-doc__caja > .logo-doc__img { height: 100%; }', a: '.logo-doc__caja > .logo-doc__img { height: auto; }', cae: 'SCRUM-1535c ⑩' },
];

// Los antepasados del logo en la pantalla (settingsView.js), y él.
const ANTEPASADOS = ['view-container', 'logo-doc', 'logo-doc__marco', 'logo-doc__hoja', 'logo-doc__hoja--factura', 'logo-doc__caja'];

test('SCRUM-1535c ⑩ · el logo de la hoja mide lo que su caja: ancho y alto al 100 %, encajado sin deformar', () => {
  const css = leerFuente(path.join(RAIZ, 'public/dashboard/css/styles.css'), { ancla: '.logo-doc__img' }).replace(/\/\*[\s\S]*?\*\//g, '');
  const gana = {};
  let vistas = 0;
  [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].forEach(([, selectores, cuerpo], orden) => {
    for (const s of selectores.split(',').map((x) => x.trim())) {
      const partes = s.split(/[\s>]+/);
      const ultima = partes.pop();
      if (ultima !== 'img' && ultima !== '.logo-doc__img') continue;
      if (!partes.every((x) => ANTEPASADOS.includes(x.replace(/^\./, '')))) continue;
      vistas += 1;
      const peso = (s.match(/\./g) || []).length * 1e6 + (ultima === 'img' ? 1e5 : 0) + orden / 10;
      for (const d of cuerpo.split(';')) {
        const [k, v] = d.split(':').map((x) => x.trim());
        if (v && !(gana[k] && gana[k].peso > peso)) gana[k] = { v, peso };
      }
    }
  });
  assert.ok(vistas >= 3, `🔴 CIEGO: sólo leo ${vistas} reglas del logo`);
  assert.deepEqual(['width', 'height', 'object-fit', 'object-position'].map((k) => gana[k] && gana[k].v), ['100%', '100%', 'contain', 'left top'], '🔴 un logo cuadrado o alto se sale de su caja');
});
