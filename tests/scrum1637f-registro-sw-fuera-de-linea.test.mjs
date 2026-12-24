// SCRUM-1637f · el registro del service worker vive en su fichero: la política CSP estricta no ejecuta un script en línea,
// y sin registro el panel se queda sin copia para trabajar sin cobertura.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { scriptsDeLaPagina } from './_scripts-de-la-pagina.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const leer = (r) => fs.readFileSync(path.join(RAIZ, r), 'utf8');
const REGISTRO = leer('public/dashboard/js/registroServiceWorker.js');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/index.html', de: '  <script src="./js/registroServiceWorker.js"></script>\n', a: '', cae: 'SCRUM-1637f ①' },
  { fichero: 'public/dashboard/js/registroServiceWorker.js', de: "if ('serviceWorker' in navigator) {", a: 'if (true) {', cae: 'SCRUM-1637f ②' },
];

test('SCRUM-1637f ① · ningún script en línea, y el registro del service worker sigue siendo el último', () => {
  const r = scriptsDeLaPagina(leer('public/dashboard/index.html'));
  assert.equal(r.inline, 0, '🔴 script en línea en index.html: la política estricta no lo ejecuta');
  const nombres = r.clasicos.map((s) => String(s.fichero || s).split('/').pop().split('?')[0]);
  assert.deepEqual(nombres.slice(-2), ['app.js', 'registroServiceWorker.js'], '🔴 el registro ya no es lo último que corre');
});

test('SCRUM-1637f ② · registra /sw.js, calla si falla y no revienta donde no hay service worker', async () => {
  const pedidos = [];
  const correr = (navigator) => vm.runInNewContext(REGISTRO, { navigator });
  correr({ serviceWorker: { register: (u) => { pedidos.push(u); return Promise.reject(new Error('sin red')); } } });
  await new Promise((r) => setImmediate(r)); // un rechazo sin recoger tumbaría esta prueba
  assert.deepEqual(pedidos, ['/sw.js']);
  assert.doesNotThrow(() => correr({}), '🔴 sin service worker en el navegador, el panel no puede reventar');
});
