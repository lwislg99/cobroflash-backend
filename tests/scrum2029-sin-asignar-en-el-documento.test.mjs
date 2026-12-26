// SCRUM-2029 b) · SIN NADIE MARCADO, EL SELECTOR DE RESPONSABLE LO DICE.
//
// S6 leyó «RESPONSABLE · Operario QA» en un presupuesto que nadie había asignado: era una casilla SIN
// marcar, y nada en pantalla decía que la respuesta era «nadie». Firmado (SCRUM-2029 c.24152): «Sin
// asignar» encima de la lista mientras no haya ninguna casilla marcada.
//
// Se EJECUTA la pieza con un DOM de juguete, por el cableado de verdad (`cablearAsignadosDeDocumento`).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { cablearAsignadosDeDocumento } = createRequire(import.meta.url)('../public/dashboard/js/documentoAsignados.js');

/** Las mutaciones que tumban este test (contrato de `scripts/meta-guard-mutaciones.mjs`). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/documentoAsignados.js',
    de: "    nadie.hidden = casillas.some(function (c) { return c.checked === true; });\n",
    a: '    nadie.hidden = false;\n',
    cae: 'con alguien marcado no lo dice, y al marcar o desmarcar cambia en el momento',
  },
  {
    fichero: 'public/dashboard/js/documentoAsignados.js',
    de: 'return c === casilla ? !c.checked : c.checked;',
    a: 'return c.checked;',
    cae: 'si no se guarda, la casilla y el texto vuelven a lo que había',
  },
];

function nodo(tag) {
  return {
    tag, hijos: [], oyentes: {}, className: '', textContent: '', hidden: false, checked: false,
    appendChild(h) { this.hijos.push(h); return h; },
    setAttribute() {},
    addEventListener(t, f) { (this.oyentes[t] ||= []).push(f); },
    async disparar(t) { for (const f of this.oyentes[t] || []) await f(); },
  };
}
const EQUIPO = [{ id: null, name: 'Dueño' }, { id: 1, name: 'Operario QA', status: 'active' }, { id: 2, name: 'Israel', status: 'active' }];

async function montar({ asignados = [], falla = false } = {}) {
  const contenedor = nodo('div');
  const avisos = [];
  const cuerpos = [];
  const sel = await cablearAsignadosDeDocumento({ createElement: nodo }, {
    doc: 'quote', documentoId: 18, contenedor, asignados, puedeEditar: true,
    avisar: (tipo) => avisos.push(tipo),
    pedir: async (ruta, opts) => {
      if (!opts) return EQUIPO;
      if (falla) throw new Error('500');
      cuerpos.push(JSON.parse(opts.body));
      return {};
    },
  });
  assert.ok(sel && sel.casillas.length === 2, 'SUELO: el selector no se ha pintado');
  const caja = contenedor.hijos[0];
  const lectura = () => caja.hijos.filter((h) => h.className === 'doc-asignados-lectura' && !h.hidden).map((h) => h.textContent);
  return { sel, caja, lectura, avisos, cuerpos };
}

test('SCRUM-2029 · 🔴 sin ninguna casilla marcada dice «Sin asignar», encima de la lista', async () => {
  const { caja, lectura } = await montar();
  assert.deepEqual(lectura(), ['Sin asignar']);
  assert.deepEqual(caja.hijos.map((h) => h.className), ['doc-asignados-titulo', 'doc-asignados-lectura', 'doc-asignados-lista']);
});

test('SCRUM-2029 · 🔴 con alguien marcado no lo dice, y al marcar o desmarcar cambia en el momento', async () => {
  const { sel, lectura, cuerpos } = await montar({ asignados: [{ id: 1, name: 'Operario QA' }] });
  assert.deepEqual(lectura(), []);
  sel.casillas[0].checked = false;
  await sel.casillas[0].disparar('change');
  assert.deepEqual(lectura(), ['Sin asignar']);
  sel.casillas[1].checked = true;
  await sel.casillas[1].disparar('change');
  assert.deepEqual(lectura(), []);
  assert.deepEqual(cuerpos, [{ assignedUserIds: [] }, { assignedUserIds: [2] }], 'lo que se guarda no cambia');
});

test('SCRUM-2029 · 🔴 si no se guarda, la casilla y el texto vuelven a lo que había', async () => {
  const { sel, lectura, avisos } = await montar({ falla: true });
  sel.casillas[0].checked = true;
  await sel.casillas[0].disparar('change');
  assert.deepEqual(avisos, ['error'], 'SUELO: el fallo no ha llegado a la pantalla');
  assert.equal(sel.casillas[0].checked, false, '🔴 la casilla se queda marcada: dice que se guardó, y no se guardó');
  assert.deepEqual(lectura(), ['Sin asignar']);
});