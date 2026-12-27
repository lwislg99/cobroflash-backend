// SCRUM-1762ac · la foto recién elegida de un gasto no dice que ya está guardada.
//
// Al elegirla decía «Foto guardada» sin haberse guardado nada. La que ya está en el gasto lo sigue diciendo.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/expensesView.js', de: 'hayFotoDeEntrada ? TEXTO_FOTO_GUARDADA : TEXTO_FOTO_ELEGIDA', a: 'TEXTO_FOTO_GUARDADA', cae: 'SCRUM-1762ac ①' },
  { fichero: 'public/dashboard/js/expensesView.js', de: 'hayFotoDeEntrada ? TEXTO_FOTO_GUARDADA : TEXTO_FOTO_ELEGIDA', a: 'TEXTO_FOTO_ELEGIDA', cae: 'SCRUM-1762ac ②' },
  { fichero: 'public/dashboard/js/expensesView.js', de: '    if (fotoDice) fotoDice.textContent = TEXTO_FOTO_ELEGIDA;\n', a: '', cae: 'SCRUM-1762ac ②' },
  { fichero: 'public/dashboard/js/expensesView.js', de: '      if (fotoDice) fotoDice.textContent = TEXTO_FOTO_GUARDADA;\n', a: '', cae: 'SCRUM-1762ac ②' },
];

const espera = (ms = 15) => new Promise((r) => setTimeout(r, ms));
/** El gasto abierto, con lo que dice su foto. `elige(false)` es cancelar el selector de ficheros. */
function gasto(datos) {
  const cuerpo = { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => [], text: async () => '[]' };
  const b = cargarDashboard(RAIZ, { red: { fetch: async () => cuerpo } });
  b.ctx.FileReader = class { readAsDataURL() { this.result = 'data:image/jpeg;base64,/9j/4AAQ'; queueMicrotask(() => this.onload()); } };
  b.ctx.openExpenseModal(datos);
  const el = (id) => b.ctx.document.getElementById(id);
  return {
    dice: () => (el('exp-foto-elegida').style.display === 'none' ? null : el('exp-foto-dice').textContent),
    escrito: () => el('exp-foto-dice').textContent,
    elige: async (hay) => { el('exp-receipt').files = hay ? [{ name: 't.jpg' }] : []; el('exp-receipt').disparar('change'); await espera(5); },
    quita: () => el('exp-foto-quitar').disparar('click'),
  };
}

test('SCRUM-1762ac ① · en un gasto nuevo, la foto recién elegida dice «Foto elegida»', async () => {
  const g = gasto(null);
  assert.deepEqual([g.dice(), g.escrito()], [null, 'Foto elegida']);
  await g.elige(true);
  assert.equal(g.dice(), 'Foto elegida');
});

test('SCRUM-1762ac ② · al editar, la que ya está dice «Foto guardada», y la que se elige en su lugar, «Foto elegida»', async () => {
  const g = gasto({ id: 52, tieneFoto: true, date: '2026-10-01T09:00:00.000Z' });
  assert.equal(g.dice(), 'Foto guardada');
  await g.elige(true);
  assert.equal(g.dice(), 'Foto elegida');
  await g.elige(false);
  assert.equal(g.dice(), 'Foto guardada', '🔴 sin fichero se conserva la que había');
  g.quita();
  assert.equal(g.dice(), null);
  await g.elige(true);
  assert.equal(g.dice(), 'Foto elegida');
});
